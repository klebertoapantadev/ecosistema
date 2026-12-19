-- =============================================================================
-- Migración: 20261219000003_omnicanal_multiples_lineas_solo_alerta_sin_detener_ia
-- Fecha: 2026-12-19
-- Propósito:
--   1) Garantizar que cuando un cliente escribe a más de un número de WhatsApp
--      se emita ÚNICAMENTE una alerta informativa (sin pausar, escalar ni detener
--      la IA en ninguno de los chats).
--   2) Evitar alertas repetidas en cada mensaje tras marcar "Revisado" o reanudar
--      IA registrando `alertaMultiplesLineasNotificada` en `datos_venta` por
--      combinación de líneas detectadas.
-- =============================================================================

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
  v_ya_notificada boolean := false;
  v_parcial jsonb;
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = btrim(coalesce(p_token, ''))
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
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

  -- Evitar repetir la alerta para la misma combinación de líneas una vez emitida o revisada
  v_ya_notificada := (
    coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaMultiplesLineasNotificada', '') = v_nombres_lineas
    or (
      coalesce((v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumana')::boolean, false) = true
      and coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaTipo', '') = 'MULTIPLES_LINEAS_WHATSAPP'
    )
  );

  if v_ya_notificada then
    return jsonb_build_object(
      'ok', true,
      'multiple', true,
      'alertaNueva', false,
      'totalLineas', v_total_lineas,
      'lineas', v_nombres_lineas
    );
  end if;

  v_motivo := format(
    'Este contacto escribió a %s números de WhatsApp (%s) — alerta informativa; la IA continúa atendiendo en ambos chats.',
    v_total_lineas,
    v_nombres_lineas
  );

  v_parcial := jsonb_build_object(
    'alertaAtencionHumana', true,
    'alertaAtencionHumanaTipo', 'MULTIPLES_LINEAS_WHATSAPP',
    'alertaAtencionHumanaMotivo', v_motivo,
    'alertaAtencionHumanaRevisada', false,
    'alertaMultiplesLineasNotificada', v_nombres_lineas
  );

  -- SOLO marca datos_venta (NUNCA modifica cnv_estado_atencion ni cnv_ia_bloqueada_permanente)
  -- y nunca sobrescribe alertas críticas pendientes sin revisar.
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

  -- Asegurar que al menos se registre la marca `alertaMultiplesLineasNotificada` en las conversaciones
  -- que tenían alerta crítica previa, para evitar re-insertar notas duplicadas en cada turno.
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{datos_venta,alertaMultiplesLineasNotificada}',
           to_jsonb(v_nombres_lineas),
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = any(v_ids_conversaciones)
     and coalesce(cnv_detalle_conversacion->'datos_venta'->>'alertaMultiplesLineasNotificada', '') <> v_nombres_lineas;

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

grant execute on function comun_comercio.com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook(
  text, uuid
) to anon, authenticated, service_role;
