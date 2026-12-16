-- ============================================================================
-- Migración: 20261216000004_omnicanal_trazabilidad_wref_y_seguimiento_5m_carolina.sql
-- Propósito:
--   1. Cancelar automáticamente el seguimiento de catálogo 5m cuando el cliente
--      (o una asesora humana) ya respondió después de presentarse las opciones
--      (`armadoEn`), y exigir al menos 4m 30s de inactividad real desde el último
--      mensaje antes de enviar el recordatorio.
--   2. Actualizar la firma del autor del seguimiento de 'Mía · Seguimiento 5m'
--      a 'Carolina · Seguimiento 5m'.
--   3. Registrar nota interna `NOTA_INTERNA` (`tipo_nota = 'CLIC_ENLACE'`) con
--      deduplicación de 10 minutos cuando `com_fn_omnicanal_resolver_linea_por_wref`
--      recibe visitas web al catálogo (`?buscar=...` / `/categoria/...`) o producto.
-- ============================================================================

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
       or upper(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', '')) = 'PAGADO'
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
      and upper(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', '')) <> 'PAGADO'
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

create or replace function comun_comercio.com_fn_omnicanal_resolver_linea_por_wref(
  p_negocio text,
  p_wref text,
  p_visita jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_wref text := upper(btrim(coalesce(p_wref, '')));
  v_cnv record;
  v_lwa record;
  v_det jsonb;
  v_puente jsonb;
  v_hist jsonb;
  v_prod_slug text;
  v_prod_nom text;
  v_var_nom text;
  v_url_pag text;
  v_buscar text;
  v_cat text;
  v_nota text;
  v_ahora text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if v_wref !~ '^WA-[A-Z0-9]{4,10}$' then
    return jsonb_build_object('ok', false, 'error', 'Código wref inválido.');
  end if;

  -- Buscar conversación WhatsApp más reciente que coincida por puente guardado o por hash wref
  select
    c.cnv_id,
    c.cnv_linea_whatsapp_id,
    c.cnv_detalle_conversacion,
    l.lwa_numero_e164,
    l.lwa_nombre,
    l.lwa_codigo
  into v_cnv
  from (
    select
      cnv_id,
      cnv_linea_whatsapp_id,
      cnv_detalle_conversacion,
      cnv_ultimo_mensaje_en
    from comun_agentes.agc_conversacion
    where cnv_negocio = v_negocio
      and cnv_canal = 'whatsapp'
      and cnv_eliminado_en is null
    order by cnv_ultimo_mensaje_en desc
    limit 400
  ) c
  left join comun_agentes.agc_linea_whatsapp l
    on l.lwa_id = c.cnv_linea_whatsapp_id
   and l.lwa_eliminado_en is null
  where upper(coalesce(c.cnv_detalle_conversacion->'puente_omnicanal'->>'wref', '')) = v_wref
     or comun_comercio.com_fn_generar_wref_whatsapp(c.cnv_id::text) = v_wref
  order by c.cnv_ultimo_mensaje_en desc
  limit 1;

  if v_cnv.cnv_id is not null then
    -- Registrar visita web en el puente de la conversación y dejar nota interna deduplicada
    if p_visita is not null and jsonb_typeof(p_visita) = 'object' then
      v_det := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);
      v_puente := coalesce(v_det->'puente_omnicanal', '{}'::jsonb);
      v_hist := coalesce(v_puente->'historialVisitasWeb', '[]'::jsonb);
      v_prod_nom := nullif(btrim(coalesce(p_visita->>'productoNombre', '')), '');
      v_prod_slug := nullif(btrim(coalesce(p_visita->>'productoSlug', '')), '');
      v_var_nom := nullif(btrim(coalesce(p_visita->>'varianteNombre', '')), '');
      v_url_pag := nullif(btrim(coalesce(p_visita->>'urlPagina', '')), '');

      v_puente := v_puente || jsonb_build_object(
        'wref', v_wref,
        'origenInicial', coalesce(nullif(v_puente->>'origenInicial', ''), 'WHATSAPP_A_WEB'),
        'vinculadoEn', coalesce(nullif(v_puente->>'vinculadoEn', ''), v_ahora)
      );

      if nullif(btrim(coalesce(p_visita->>'refWeb', '')), '') is not null then
        v_puente := v_puente || jsonb_build_object('refWeb', upper(btrim(p_visita->>'refWeb')));
      end if;

      if v_prod_nom is not null then
        v_puente := v_puente || jsonb_build_object(
          'ultimoProductoVistoWeb',
          jsonb_build_object(
            'productoNombre', left(v_prod_nom, 160),
            'productoSlug', left(coalesce(v_prod_slug, ''), 160),
            'varianteNombre', nullif(left(coalesce(v_var_nom, ''), 120), ''),
            'pvp', case when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$' then (p_visita->>'pvp')::numeric else null end,
            'urlPagina', left(coalesce(v_url_pag, ''), 500),
            'vistoEn', v_ahora
          )
        );
      end if;

      update comun_agentes.agc_conversacion
         set cnv_detalle_conversacion = jsonb_set(v_det, '{puente_omnicanal}', v_puente, true),
             cnv_actualizado_en = now()
       where cnv_id = v_cnv.cnv_id;

      if v_prod_nom is not null then
        v_nota := '🛍️ El cliente vio en la Tienda Web: ' || left(v_prod_nom, 160)
          || case
               when v_var_nom is not null and position(lower(v_var_nom) in lower(v_prod_nom)) = 0
                 then ' (' || left(v_var_nom, 120) || ')'
               else ''
             end
          || case
               when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$'
                 then ' — $' || to_char((p_visita->>'pvp')::numeric, 'FM999990.00')
               else ''
             end;
      elsif v_url_pag is not null then
        v_buscar := nullif(btrim(replace(coalesce((regexp_match(v_url_pag, '[?&]buscar=([^&#]+)'))[1], ''), '+', ' ')), '');
        v_cat := nullif(btrim(regexp_replace(coalesce((regexp_match(v_url_pag, '/categoria/([^/?#]+)'))[1], ''), '[-_]+', ' ', 'g')), '');
        if v_buscar is not null then
          v_nota := '🔗 El cliente abrió el catálogo web (búsqueda: "' || left(v_buscar, 80) || '")';
        elsif v_cat is not null then
          v_nota := '🔗 El cliente abrió el catálogo web (categoría: ' || left(v_cat, 80) || ')';
        else
          v_nota := '🔗 El cliente abrió el catálogo web';
        end if;
      else
        v_nota := null;
      end if;

      if v_nota is not null and not exists (
        select 1
        from comun_agentes.agc_mensaje m
        where m.msg_conversacion_id = v_cnv.cnv_id
          and m.msg_origen = 'NOTA_INTERNA'
          and m.msg_contenido = v_nota
          and m.msg_creado_en >= now() - interval '10 minutes'
          and m.msg_eliminado_en is null
      ) then
        insert into comun_agentes.agc_mensaje (
          msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
          msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
        ) values (
          v_negocio,
          v_cnv.cnv_id,
          'NOTA_INTERNA',
          'Enlace',
          v_nota,
          'TEXTO',
          'ENTREGADO',
          jsonb_strip_nulls(jsonb_build_object(
            'tipo_nota', 'CLIC_ENLACE',
            'tipo', 'visita_web_desde_whatsapp',
            'wref', v_wref,
            'url_destino', v_url_pag
          ))
        );
      end if;
    end if;

    if nullif(btrim(coalesce(v_cnv.lwa_numero_e164, '')), '') is not null then
      return jsonb_build_object(
        'ok', true,
        'encontrado', true,
        'wref', v_wref,
        'lineaTelefono', v_cnv.lwa_numero_e164,
        'lineaNombre', coalesce(v_cnv.lwa_nombre, 'WhatsApp'),
        'lineaCodigo', coalesce(v_cnv.lwa_codigo, 'principal')
      );
    end if;
  end if;

  -- Respaldo: línea principal activa del negocio
  select lwa_numero_e164, lwa_nombre, lwa_codigo
  into v_lwa
  from comun_agentes.agc_linea_whatsapp
  where lwa_negocio = v_negocio
    and lwa_eliminado_en is null
    and coalesce(lwa_activo, true) = true
  order by coalesce(lwa_es_principal, false) desc, lwa_creado_en asc
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'encontrado', (v_cnv.cnv_id is not null),
    'wref', v_wref,
    'lineaTelefono', coalesce(v_lwa.lwa_numero_e164, null),
    'lineaNombre', coalesce(v_lwa.lwa_nombre, null),
    'lineaCodigo', coalesce(v_lwa.lwa_codigo, null)
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_resolver_linea_por_wref(text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
