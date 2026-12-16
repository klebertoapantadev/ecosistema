-- =============================================================================
-- Omnicanal:
-- 1) Debounce >= 5s y consolidación atómica de ráfagas de mensajes del cliente
--    (`com_fn_omnicanal_reclamar_rafaga_cliente_webhook`) con FOR UPDATE.
-- 2) Protección anti-doble disparo en `com_fn_omnicanal_reanudar_ia_con_resumen`
--    (no re-invoca a ARIA si el último mensaje real ya fue respondido).
-- 3) Prioridad de alertas en `com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook`
--    para nunca sobrescribir alertas críticas como `VALIDAR_COMPROBANTE_PAGO`.
-- 4) Preservar `clasificacion_pedido` (`CONDOLENCIAS` vs `FLORISTERIA_OCASIONES`)
--    al generar enlaces de pago desde `com_fn_omnicanal_crear_link_pago_webhook`.
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_reclamar_rafaga_cliente_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_mensaje_id uuid,
  p_espera_minima_seg numeric default 4.5
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_ult_real record;
  v_ultima_resp_en timestamptz := '-infinity'::timestamptz;
  v_ya_reclamado text;
  v_segundos_desde_ult numeric := 0;
  v_rafaga jsonb := '[]'::jsonb;
  v_texto_consolidado text := '';
  v_cant integer := 0;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null or p_mensaje_id is null then
    return jsonb_build_object('ok', false, 'debeProcesar', false, 'motivo', 'PARAMETROS_INVALIDOS');
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null
  for update;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'debeProcesar', false, 'motivo', 'CONVERSACION_NO_ENCONTRADA');
  end if;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion <> 'BOT_ACTIVO' then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'IA_PAUSADA_DURANTE_ESPERA');
  end if;

  -- Verificar el último mensaje real del hilo (cliente, bot o asesora humana)
  select msg_id, msg_origen, msg_creado_en
    into v_ult_real
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('CLIENTE', 'BOT_ARIA', 'ASESORA_HUMANA')
  order by msg_creado_en desc, msg_id desc
  limit 1;

  if v_ult_real.msg_id is null then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'SIN_MENSAJES');
  end if;

  if v_ult_real.msg_origen <> 'CLIENTE' then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'YA_RESPONDIDO');
  end if;

  if v_ult_real.msg_id <> p_mensaje_id then
    return jsonb_build_object(
      'ok', true,
      'debeProcesar', false,
      'motivo', 'LLEGO_MENSAJE_MAS_RECIENTE',
      'ultimoMensajeId', v_ult_real.msg_id
    );
  end if;

  v_ya_reclamado := coalesce(v_cnv.cnv_detalle_conversacion->>'ultimo_msg_cliente_reclamado_id', '');
  if v_ya_reclamado = p_mensaje_id::text then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'YA_RECLAMADO');
  end if;

  v_segundos_desde_ult := extract(epoch from (now() - v_ult_real.msg_creado_en));
  if coalesce(p_espera_minima_seg, 0) > 0 and v_segundos_desde_ult < (p_espera_minima_seg - 0.35) then
    return jsonb_build_object(
      'ok', true,
      'debeProcesar', false,
      'motivo', 'ESPERA_MINIMA_NO_CUMPLIDA',
      'segundosTranscurridos', round(v_segundos_desde_ult::numeric, 2)
    );
  end if;

  -- Buscar fecha de la última respuesta del bot o asesora humana
  select coalesce(max(msg_creado_en), '-infinity'::timestamptz)
    into v_ultima_resp_en
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  -- Recolectar TODOS los mensajes consecutivos del cliente de esta ráfaga (orden cronológico ASC)
  with msgs_rafaga as (
    select
      m.msg_id,
      btrim(coalesce(m.msg_contenido, '')) as contenido,
      m.msg_tipo_contenido as tipo_contenido,
      coalesce(m.msg_detalle_mensaje, '{}'::jsonb) as detalle,
      m.msg_creado_en as creado_en
    from comun_agentes.agc_mensaje m
    where m.msg_conversacion_id = v_cnv.cnv_id
      and m.msg_eliminado_en is null
      and m.msg_origen = 'CLIENTE'
      and m.msg_creado_en > v_ultima_resp_en
      and m.msg_creado_en >= (v_ult_real.msg_creado_en - interval '15 minutes')
    order by m.msg_creado_en asc, m.msg_id asc
    limit 12
  )
  select
    count(*)::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', r.msg_id,
          'contenido', r.contenido,
          'tipoContenido', r.tipo_contenido,
          'imagenUrl', nullif(btrim(coalesce(r.detalle->>'imagen_url', '')), ''),
          'creadoEn', r.creado_en
        )
        order by r.creado_en asc, r.msg_id asc
      ),
      '[]'::jsonb
    ),
    coalesce(
      string_agg(
        nullif(r.contenido, ''),
        E'\n' order by r.creado_en asc, r.msg_id asc
      ),
      ''
    )
    into v_cant, v_rafaga, v_texto_consolidado
  from msgs_rafaga r;

  -- Marcar atómicamente este mensaje como reclamado para evitar respuestas duplicadas
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{ultimo_msg_cliente_reclamado_id}',
           to_jsonb(p_mensaje_id::text),
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  return jsonb_build_object(
    'ok', true,
    'debeProcesar', true,
    'cantidadMensajes', coalesce(v_cant, 0),
    'mensajesRafaga', v_rafaga,
    'textoConsolidado', v_texto_consolidado,
    'ultimoMensajeId', p_mensaje_id
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_reclamar_rafaga_cliente_webhook(
  text, uuid, uuid, numeric
) to anon, authenticated, service_role;

-- 2) Protección anti-doble disparo en `com_fn_omnicanal_reanudar_ia_con_resumen`
create or replace function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  p_negocio text,
  p_conversacion_id uuid,
  p_contexto_para_aria text,
  p_resumen_ejecutivo text,
  p_responder_pendiente boolean default false,
  p_prompt_pendiente text default null,
  p_mensaje_directo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_cnv comun_agentes.agc_conversacion;
  v_aria comun_configuracion.cfg_aria;
  v_det_nuevo jsonb;
  v_texto_nota text;
  v_canal text;
  v_token_wa text;
  v_token_meta text;
  v_res_aria jsonb := null;
  v_respondio boolean := false;
  v_envio_directo boolean := false;
  v_ya_respondido boolean := false;
  v_msg_directo text := btrim(coalesce(p_mensaje_directo, ''));
  v_envio_canal jsonb := null;
  v_msg_bot comun_agentes.agc_mensaje;
  v_contexto_efectivo text := coalesce(p_contexto_para_aria, '');
  v_error_canal text := null;
  v_ult_origen text := null;
  v_ult_cliente_id uuid := null;
begin
  if v_uid is null or not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin autorización para reanudar IA en esta conversación.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null
  for update;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_canal := lower(coalesce(v_cnv.cnv_canal, 'whatsapp'));

  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_negocio = v_negocio
    and a.ari_eliminado_en is null
  limit 1;

  -- Comprobar el último mensaje real para evitar re-invocar ARIA si ya se respondió el pendiente
  select msg_origen, case when msg_origen = 'CLIENTE' then msg_id else null end
    into v_ult_origen, v_ult_cliente_id
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('CLIENTE', 'BOT_ARIA', 'ASESORA_HUMANA')
  order by msg_creado_en desc, msg_id desc
  limit 1;

  if v_msg_directo <> '' then
    v_contexto_efectivo := v_contexto_efectivo || E'\n' ||
      '[MENSAJE DE REACTIVACIÓN RECIÉN ENVIADO AL CLIENTE: "' || left(v_msg_directo, 300) ||
      '". Cuando el cliente responda, continúa con naturalidad a partir de esta pregunta sin repetir saludos ni catálogo.]';
  end if;

  v_det_nuevo := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);
  v_det_nuevo := jsonb_set(
    v_det_nuevo,
    '{datos_venta}',
    coalesce(v_det_nuevo->'datos_venta', '{}'::jsonb) || jsonb_build_object(
      'alertaAtencionHumanaRevisada', true,
      'alertaRevisionHumanaRevisada', true
    ),
    true
  );
  v_det_nuevo := jsonb_set(
    v_det_nuevo,
    '{contexto_reanudacion_ia}',
    jsonb_build_object(
      'contexto', v_contexto_efectivo,
      'resumen', coalesce(p_resumen_ejecutivo, ''),
      'reanudadoEn', now(),
      'reanudadoPorId', v_uid,
      'consumido', false
    ),
    true
  );

  if v_ult_cliente_id is not null and coalesce(p_responder_pendiente, false) then
    v_det_nuevo := jsonb_set(
      v_det_nuevo,
      '{ultimo_msg_cliente_reclamado_id}',
      to_jsonb(v_ult_cliente_id::text),
      true
    );
  end if;

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = 'BOT_ACTIVO',
         cnv_ia_bloqueada_permanente = false,
         cnv_detalle_conversacion = v_det_nuevo,
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  v_texto_nota := '▶ IA reanudada tras revisión humana.' || E'\n' || coalesce(p_resumen_ejecutivo, '');
  if v_msg_directo <> '' then
    v_texto_nota := v_texto_nota || E'\n• Mensaje enviado para retomar: "' || left(v_msg_directo, 180) || '"';
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Traspaso a IA · Resumen',
    v_texto_nota, 'TEXTO', 'ENTREGADO',
    jsonb_build_object(
      'tipo_nota', 'REANUDACION_IA_RESUMEN',
      'envio_mensaje_retomar', (v_msg_directo <> '')
    )
  );

  -- Opción A: Enviar frase directa / respuesta determinística (mantiene BOT_ACTIVO)
  if v_msg_directo <> '' then
    if v_canal = 'whatsapp' then
      v_envio_canal := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
        v_negocio,
        coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
        v_msg_directo,
        null,
        null,
        null,
        v_cnv.cnv_linea_whatsapp_id,
        false,
        null,
        0
      );
      if not coalesce((v_envio_canal->>'ok')::boolean, false) then
        v_error_canal := v_envio_canal->>'error';
      end if;
    elsif v_canal in ('facebook', 'instagram') then
      v_envio_canal := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
        v_negocio,
        v_canal,
        v_cnv.cnv_remitente_id,
        v_msg_directo,
        null,
        null,
        null,
        v_cnv.cnv_ventana_24h_expira_en,
        false
      );
      if not coalesce((v_envio_canal->>'ok')::boolean, false) then
        v_error_canal := v_envio_canal->>'error';
      end if;
    end if;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio,
      v_cnv.cnv_id,
      'BOT_ARIA',
      coalesce(v_aria.ari_nombre_agente, 'Carolina · ARIA'),
      v_msg_directo,
      'TEXTO',
      v_envio_canal->>'idExterno',
      case when v_error_canal is null then 'ENVIADO' else 'FALLIDO' end,
      jsonb_strip_nulls(jsonb_build_object(
        'canal', v_canal,
        'origen_respuesta', 'REACTIVACION_CONVERSACION',
        'error_canal', v_error_canal
      ))
    )
    returning * into v_msg_bot;

    update comun_agentes.agc_conversacion
       set cnv_ultimo_mensaje_texto = left(v_msg_directo, 280),
           cnv_ultimo_mensaje_origen = 'BOT_ARIA',
           cnv_ultimo_mensaje_en = now(),
           cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    v_envio_directo := true;

  -- Opción B: Invocar a ARIA de inmediato SOLO si el último mensaje real sigue siendo del cliente
  elsif coalesce(p_responder_pendiente, false)
     and nullif(btrim(coalesce(p_prompt_pendiente, '')), '') is not null then
    if v_ult_origen is distinct from 'CLIENTE' then
      v_ya_respondido := true;
    else
      if v_canal = 'whatsapp' then
        v_token_wa := btrim(coalesce(v_aria.ari_detalle_aria->>'ycloud_webhook_token', ''));
        if v_token_wa <> '' then
          v_res_aria := comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(
            v_token_wa,
            v_cnv.cnv_id,
            p_prompt_pendiente,
            null,
            null
          );
        end if;
      elsif v_canal in ('facebook', 'instagram') then
        v_token_meta := btrim(coalesce(v_aria.ari_detalle_aria->>'meta_webhook_token', ''));
        if v_token_meta <> '' then
          v_res_aria := comun_comercio.com_fn_omnicanal_responder_meta_con_aria(
            v_token_meta,
            v_cnv.cnv_id,
            p_prompt_pendiente,
            null
          );
        end if;
      end if;

      if coalesce((v_res_aria->>'ok')::boolean, false) and not coalesce((v_res_aria->>'silenciado')::boolean, false) then
        v_respondio := true;
        update comun_agentes.agc_conversacion
           set cnv_detalle_conversacion = jsonb_set(
                 coalesce(cnv_detalle_conversacion, '{}'::jsonb),
                 '{contexto_reanudacion_ia,consumido}',
                 'true'::jsonb,
                 true
               )
         where cnv_id = v_cnv.cnv_id;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'canal', v_cnv.cnv_canal,
    'visibilidad', v_cnv.cnv_visibilidad,
    'remitenteNombre', v_cnv.cnv_remitente_nombre,
    'remitenteTelefono', v_cnv.cnv_remitente_telefono,
    'respondioPendiente', (v_respondio or v_envio_directo),
    'envioMensajeDirecto', v_envio_directo,
    'yaRespondido', v_ya_respondido,
    'respuestaAria', coalesce(case when v_envio_directo then v_msg_directo else null end, v_res_aria->>'respuestaAria'),
    'mensajeAriaId', coalesce(v_msg_bot.msg_id::text, v_res_aria->>'mensajeId'),
    'autorAria', coalesce(v_msg_bot.msg_autor_nombre, v_res_aria->>'autorNombre', v_aria.ari_nombre_agente, 'Carolina · ARIA'),
    'errorCanal', v_error_canal
  );
end;
$$;

-- 3) Prioridad de alertas en `com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook`
--    Nunca sobrescribir alertas críticas sin revisar (comprobante de pago, bot/IA, hora fija, >10km).
create or replace function comun_comercio.com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook(
  p_token text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_ult9 text;
  v_total_lineas integer := 0;
  v_nombres_lineas text := '';
  v_ids_conversaciones uuid[];
  v_ids_marcables uuid[];
  v_motivo text;
  v_parcial jsonb;
  v_ya_activa boolean := false;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false);
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_canal = 'whatsapp'
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null or v_cnv.cnv_linea_whatsapp_id is null then
    return jsonb_build_object('ok', true, 'multiple', false);
  end if;

  v_ult9 := right(regexp_replace(coalesce(v_cnv.cnv_remitente_telefono, ''), '[^0-9]', '', 'g'), 9);
  if length(v_ult9) < 8 then
    return jsonb_build_object('ok', true, 'multiple', false);
  end if;

  select
    count(distinct c.cnv_linea_whatsapp_id)::integer,
    array_agg(distinct c.cnv_id)
  into v_total_lineas, v_ids_conversaciones
  from comun_agentes.agc_conversacion c
  where c.cnv_negocio = v_negocio
    and c.cnv_canal = 'whatsapp'
    and c.cnv_eliminado_en is null
    and c.cnv_estado_atencion <> 'CERRADO'
    and c.cnv_linea_whatsapp_id is not null
    and right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '[^0-9]', '', 'g'), 9) = v_ult9;

  if coalesce(v_total_lineas, 0) <= 1 or v_ids_conversaciones is null then
    return jsonb_build_object('ok', true, 'multiple', false);
  end if;

  select coalesce(string_agg(nl.nombre_linea, ', ' order by nl.nombre_linea), '')
  into v_nombres_lineas
  from (
    select distinct
      coalesce(nullif(btrim(l.lwa_nombre), ''), nullif(btrim(l.lwa_codigo), ''), 'WhatsApp') as nombre_linea
    from comun_agentes.agc_conversacion c
    left join comun_agentes.agc_linea_whatsapp l on l.lwa_id = c.cnv_linea_whatsapp_id
    where c.cnv_id = any(v_ids_conversaciones)
  ) nl;

  v_ya_activa := (
    coalesce((v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumana')::boolean, false) = true
    and coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaTipo', '') = 'MULTIPLES_LINEAS_WHATSAPP'
    and coalesce((v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaRevisada')::boolean, false) = false
  );

  if v_ya_activa then
    return jsonb_build_object(
      'ok', true,
      'multiple', true,
      'alertaNueva', false,
      'totalLineas', v_total_lineas,
      'lineas', v_nombres_lineas
    );
  end if;

  v_motivo := format(
    'Este contacto escribió a %s números de WhatsApp (%s) — coordinar entre asesoras para no duplicar la atención.',
    v_total_lineas,
    v_nombres_lineas
  );

  v_parcial := jsonb_build_object(
    'alertaAtencionHumana', true,
    'alertaAtencionHumanaTipo', 'MULTIPLES_LINEAS_WHATSAPP',
    'alertaAtencionHumanaMotivo', v_motivo,
    'alertaAtencionHumanaRevisada', false
  );

  -- Actualizar únicamente conversaciones que NO tengan una alerta crítica pendiente sin revisar
  with actualizadas as (
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || v_parcial,
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = any(v_ids_conversaciones)
       and not (
         coalesce((cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumana')::boolean, false) = true
         and coalesce((cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaRevisada')::boolean, false) = false
         and coalesce(cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaTipo', '') in (
           'VALIDAR_COMPROBANTE_PAGO',
           'CONSULTA_BOT_O_IA',
           'HORARIO_ESPECIFICO',
           'EXCEDE_DISTANCIA_KM',
           'SIN_RESPUESTA_PAGO'
         )
       )
     returning cnv_id
  )
  select coalesce(array_agg(cnv_id), array[]::uuid[]) into v_ids_marcables
  from actualizadas;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio,
    v_cnv.cnv_id,
    'NOTA_INTERNA',
    'Alerta Multi-WhatsApp',
    '⚠️ ' || v_motivo,
    'TEXTO',
    'ENTREGADO',
    jsonb_build_object(
      'tipo_nota', 'ALERTA_MULTIPLES_LINEAS_WHATSAPP',
      'total_lineas', v_total_lineas,
      'lineas', v_nombres_lineas,
      'conversaciones_ids', to_jsonb(v_ids_conversaciones)
    )
  );

  return jsonb_build_object(
    'ok', true,
    'multiple', true,
    'alertaNueva', true,
    'totalLineas', v_total_lineas,
    'lineas', v_nombres_lineas,
    'motivo', v_motivo,
    'conversacionesIds', to_jsonb(v_ids_marcables)
  );
end;
$$;

-- 4) Preservar `clasificacion_pedido` (ej. CONDOLENCIAS) al crear link de pago desde WhatsApp
create or replace function comun_comercio.com_fn_omnicanal_crear_link_pago_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_monto_total numeric,
  p_concepto text default 'Pedido floral Tinkay',
  p_costo_envio numeric default 0,
  p_cliente_nombre text default 'Cliente WhatsApp',
  p_cliente_telefono text default '',
  p_fecha_entrega text default null,
  p_franja_hora text default null,
  p_direccion_entrega text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_wh text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_total numeric(12,2);
  v_flete numeric(12,2);
  v_base0_centavos integer;
  v_concepto text;
  v_cliente_nombre text;
  v_cliente_tel text;
  v_prefijo text;
  v_token_pago text;
  v_prf_id uuid;
  v_prf_secuencial bigint;
  v_codigo text;
  v_comprador jsonb;
  v_detalle jsonb;
  v_clasificacion text := 'FLORISTERIA_OCASIONES';
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token_wh
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  v_negocio := comun_comercio.com_fn_omnicanal_negocio_canonico(v_aria.ari_negocio);
  v_total := round(coalesce(p_monto_total, 0)::numeric, 2);
  v_flete := greatest(0, round(coalesce(p_costo_envio, 0)::numeric, 2));
  if v_total < 0.50 or v_total > 50000 then
    return jsonb_build_object('ok', false, 'error', 'El monto debe estar entre $0.50 y $50,000.00 USD.');
  end if;

  v_base0_centavos := round(v_total * 100)::integer;
  v_concepto := left(coalesce(nullif(btrim(p_concepto), ''), 'Pedido floral personalizado'), 240);
  v_cliente_nombre := left(coalesce(nullif(btrim(p_cliente_nombre), ''), 'Cliente WhatsApp'), 160);
  v_cliente_tel := left(coalesce(nullif(btrim(p_cliente_telefono), ''), ''), 40);

  if p_conversacion_id is not null then
    select coalesce(
      nullif(btrim(cnv_detalle_conversacion->'datos_venta'->>'clasificacionPedido'), ''),
      'FLORISTERIA_OCASIONES'
    )
    into v_clasificacion
    from comun_agentes.agc_conversacion
    where cnv_id = p_conversacion_id
      and cnv_negocio = v_negocio
    limit 1;
  end if;

  if v_clasificacion = 'FLORISTERIA_OCASIONES'
     and (coalesce(v_concepto, '') || ' ' || coalesce(p_direccion_entrega, '')) ~* '(corona|pedestal|abanico|condolencia|funerar|camposanto|monteolivo|memorial|velorio|exequi)' then
    v_clasificacion := 'CONDOLENCIAS';
  end if;

  v_prefijo := case v_negocio
    when 'tinkay' then 'TNK'
    when 'margaritas' then 'MRG'
    when 'fastfix' then 'FFH'
    else 'TRQ'
  end;

  v_token_pago := replace(gen_random_uuid()::text, '-', '');

  v_comprador := jsonb_build_object(
    'nombreCompleto', v_cliente_nombre,
    'nombre', v_cliente_nombre,
    'identificacion', '9999999999999',
    'correo', '',
    'whatsapp', v_cliente_tel,
    'telefono', v_cliente_tel,
    'autorizaWhatsapp', true
  );

  v_detalle := jsonb_build_object(
    'tipo_origen', 'LINK_PAGO_CHAT',
    'estado', 'PENDIENTE_PAGO',
    'clasificacion_pedido', v_clasificacion,
    'concepto', v_concepto,
    'conversacion_id', p_conversacion_id,
    'generado_desde', 'BOTON_TARJETA_WHATSAPP',
    'metodo_pago_preferido', 'tarjeta',
    'comprador', v_comprador,
    'entrega', jsonb_strip_nulls(jsonb_build_object(
      'fecha', nullif(btrim(coalesce(p_fecha_entrega, '')), ''),
      'franja', nullif(btrim(coalesce(p_franja_hora, '')), ''),
      'direccion', nullif(btrim(coalesce(p_direccion_entrega, '')), '')
    )),
    'subtotal_base_imponible', v_total,
    'total_iva', 0,
    'total_flete', v_flete,
    'total_pagar', v_total,
    'base_iva_0_centavos', v_base0_centavos,
    'base_iva_gravada_centavos', 0,
    'monto_abonado_usd', 0,
    'saldo_pendiente_usd', v_total,
    'items', jsonb_build_array(
      jsonb_build_object(
        'descripcion', v_concepto,
        'producto_nombre', v_concepto,
        'cantidad', 1,
        'precio_unitario', v_total,
        'impuesto', 'IVA_0',
        'total_linea', v_total
      )
    )
  );

  insert into comun_comercio.com_proforma (
    prf_negocio,
    prf_cliente_nombre,
    prf_cliente_contacto,
    prf_estado,
    prf_subtotal,
    prf_descuento,
    prf_iva,
    prf_total,
    prf_token_aprobacion,
    prf_vigencia_dias,
    prf_observaciones,
    prf_detalle_proforma
  ) values (
    v_negocio,
    v_cliente_nombre,
    v_comprador,
    'PENDIENTE_PAGO',
    v_total,
    0,
    0,
    v_total,
    v_token_pago,
    7,
    v_concepto,
    v_detalle
  )
  returning prf_id, prf_secuencial, prf_token_aprobacion
  into v_prf_id, v_prf_secuencial, v_token_pago;

  v_codigo := v_prefijo || '-LNK-' || lpad(v_prf_secuencial::text, 4, '0');

  update comun_comercio.com_proforma
     set prf_detalle_proforma = prf_detalle_proforma || jsonb_build_object(
       'codigo_proforma', v_codigo,
       'codigo_orden', v_codigo,
       'grupo_proforma_id', v_prf_id::text
     ),
         prf_actualizado_en = now()
   where prf_id = v_prf_id;

  insert into comun_comercio.com_proforma_item (
    pfi_negocio,
    pfi_proforma_id,
    pfi_es_item_libre,
    pfi_descripcion,
    pfi_cantidad,
    pfi_precio_unitario,
    pfi_descuento,
    pfi_impuesto,
    pfi_total_linea,
    pfi_detalle_item
  ) values (
    v_negocio,
    v_prf_id,
    true,
    v_concepto,
    1,
    v_total,
    0,
    'IVA_0',
    v_total,
    jsonb_build_object('origen', 'LINK_PAGO_CHAT', 'iva_porcentaje', 0)
  );

  if p_conversacion_id is not null then
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
               'codigoPedido', v_codigo,
               'estadoCobro', 'PENDIENTE_PAGO',
               'clasificacionPedido', v_clasificacion
             ),
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = p_conversacion_id
       and cnv_negocio = v_negocio;
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_prf_id,
    'codigo', v_codigo,
    'tokenAprobacion', v_token_pago,
    'total', v_total,
    'clasificacionPedido', v_clasificacion
  );
end;
$$;
