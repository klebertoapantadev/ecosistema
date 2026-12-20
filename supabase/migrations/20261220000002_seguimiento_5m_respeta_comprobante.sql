-- =============================================================================
-- Migración: 20261220000002_seguimiento_5m_respeta_comprobante.sql
-- Propósito:
--   El seguimiento automático de 5 minutos ("¿Encontró alguna opción de su agrado...?")
--   no debe enviarse si el cliente ya envió su comprobante de pago (en validación)
--   o si el pago ya fue solicitado/confirmado o es cliente con crédito.
--   Redefine com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m (base: 20261216000004)
--   agregando esas condiciones. Re-ejecutable.
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m()
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_cnv comun_agentes.agc_conversacion;
  v_envio jsonb;
  v_es_condolencias boolean := false;
  v_texto_contexto text := '';
  v_texto_seg text;
  v_enviados integer := 0;
  v_cancelados integer := 0;
  v_canal text;
  v_error_canal text;
begin
  -- Cancelar seguimientos pendientes cuando la charla cambió de estado,
  -- ya tiene producto o pago, venció (>30 min) o el cliente/asesora ya respondió
  -- después de `armadoEn`.
  update comun_agentes.agc_conversacion c
     set cnv_detalle_conversacion = jsonb_set(
           c.cnv_detalle_conversacion,
           '{seguimiento_catalogo_5m,pendiente}',
           'false'::jsonb,
           true
         ),
         cnv_actualizado_en = now()
   where c.cnv_eliminado_en is null
     and coalesce((c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'pendiente')::boolean, false) = true
     and (
       c.cnv_estado_atencion <> 'BOT_ACTIVO'
       or coalesce(c.cnv_ia_bloqueada_permanente, false) = true
       or c.cnv_ultimo_mensaje_origen <> 'BOT_ARIA'
       or btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'producto', '')) <> ''
       or upper(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', '')) in ('PAGADO', 'PAGO_SOLICITADO', 'CREDITO_PENDIENTE')
       or coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'comprobantePendienteValidacion')::boolean, false)
       or (c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'dispararDesde')::timestamptz < now() - interval '30 minutes'
       or exists (
         select 1
         from comun_agentes.agc_mensaje m
         where m.msg_conversacion_id = c.cnv_id
           and m.msg_eliminado_en is null
           and m.msg_origen in ('CLIENTE', 'ASESORA_HUMANA')
           and m.msg_creado_en > coalesce(
             nullif(c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'armadoEn', '')::timestamptz,
             to_timestamp(0)
           )
       )
     );
  get diagnostics v_cancelados = row_count;

  for v_cnv in
    select c.*
    from comun_agentes.agc_conversacion c
    where c.cnv_eliminado_en is null
      and c.cnv_estado_atencion = 'BOT_ACTIVO'
      and coalesce(c.cnv_ia_bloqueada_permanente, false) = false
      and c.cnv_ultimo_mensaje_origen = 'BOT_ARIA'
      and lower(coalesce(c.cnv_canal, '')) in ('whatsapp', 'facebook', 'instagram')
      and coalesce((c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'pendiente')::boolean, false) = true
      and coalesce((c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'enviado')::boolean, false) = false
      and btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'producto', '')) = ''
      and upper(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', '')) not in ('PAGADO', 'PAGO_SOLICITADO', 'CREDITO_PENDIENTE')
      and not coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'comprobantePendienteValidacion')::boolean, false)
      and c.cnv_ultimo_mensaje_en <= now() - interval '4 minutes 30 seconds'
      and (c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'dispararDesde')::timestamptz <= now()
      and (c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'dispararDesde')::timestamptz >= now() - interval '30 minutes'
      and not exists (
        select 1
        from comun_agentes.agc_mensaje m
        where m.msg_conversacion_id = c.cnv_id
          and m.msg_eliminado_en is null
          and m.msg_origen in ('CLIENTE', 'ASESORA_HUMANA')
          and m.msg_creado_en > coalesce(
            nullif(c.cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'armadoEn', '')::timestamptz,
            to_timestamp(0)
          )
      )
    order by c.cnv_ultimo_mensaje_en asc
    limit 20
    for update of c skip locked
  loop
    v_canal := lower(coalesce(v_cnv.cnv_canal, 'whatsapp'));
    v_envio := null;
    v_error_canal := null;

    -- Detectar si el chat corresponde a CONDOLENCIAS para omitir "Hola 😊"
    v_es_condolencias := upper(btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'clasificacionPedido', ''))) in ('CONDOLENCIAS', 'EXEQUIALES');
    if not v_es_condolencias then
      select coalesce(string_agg(m.msg_contenido, ' '), '')
      into v_texto_contexto
      from (
        select msg_contenido
        from comun_agentes.agc_mensaje
        where msg_conversacion_id = v_cnv.cnv_id
          and msg_eliminado_en is null
          and msg_origen in ('CLIENTE', 'BOT_ARIA')
        order by msg_creado_en desc
        limit 6
      ) m;

      v_es_condolencias := (
        coalesce(v_cnv.cnv_ultimo_mensaje_texto, '') || ' ' || coalesce(v_texto_contexto, '')
      ) ~* '(condolencia|funeral|f[uú]nebre|velorio|velaci[oó]n|fallecid[oa]|p[eé]same|sepelio|funeraria|exequial|servicios?\s+funerarios|corona\s*\(?[lmxs]|pedestal\s+floral|abanico\s*/?\s*canasta)';
    end if;

    v_texto_seg := case
      when v_es_condolencias then '¿Encontró alguna opción de su agrado o le podemos ayudar en algo?'
      else 'Hola 😊 ¿Encontró alguna opción de su agrado o le podemos ayudar en algo?'
    end;

    -- Marcar enviado PRIMERO (idempotencia estricta)
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             cnv_detalle_conversacion,
             '{seguimiento_catalogo_5m}',
             coalesce(cnv_detalle_conversacion->'seguimiento_catalogo_5m', '{}'::jsonb) || jsonb_build_object(
               'pendiente', false,
               'enviado', true,
               'enviadoEn', now()
             ),
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    begin
      if v_canal = 'whatsapp' then
        v_envio := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
          v_cnv.cnv_negocio,
          coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
          v_texto_seg,
          null,
          null,
          null,
          v_cnv.cnv_linea_whatsapp_id,
          false,
          null,
          0
        );
      elsif v_canal in ('facebook', 'instagram') then
        v_envio := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
          v_cnv.cnv_negocio,
          v_canal,
          v_cnv.cnv_remitente_id,
          v_texto_seg,
          null,
          null,
          null,
          v_cnv.cnv_ventana_24h_expira_en,
          false
        );
      end if;

      if v_envio is not null and not coalesce((v_envio->>'ok')::boolean, false) then
        v_error_canal := v_envio->>'error';
      end if;
    exception when others then
      v_error_canal := sqlerrm;
    end;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_cnv.cnv_negocio,
      v_cnv.cnv_id,
      'BOT_ARIA',
      'Carolina · Seguimiento 5m',
      v_texto_seg,
      'TEXTO',
      v_envio->>'idExterno',
      case when v_error_canal is null then 'ENVIADO' else 'FALLIDO' end,
      jsonb_strip_nulls(jsonb_build_object(
        'canal', v_canal,
        'origen_respuesta', 'SEGUIMIENTO_CATALOGO_5M',
        'condolencias', v_es_condolencias,
        'error_canal', v_error_canal
      ))
    );

    update comun_agentes.agc_conversacion
       set cnv_ultimo_mensaje_texto = left(v_texto_seg, 280),
           cnv_ultimo_mensaje_origen = 'BOT_ARIA',
           cnv_ultimo_mensaje_en = now(),
           cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    v_enviados := v_enviados + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'enviados', v_enviados,
    'cancelados', v_cancelados
  );
end;
$$;
