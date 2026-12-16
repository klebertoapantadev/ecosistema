-- =============================================================================
-- Omnicanal: Flujo ligero para redes sociales (Facebook, Instagram, TikTok)
-- 1) Obtener conteo de respuestas IA previas en el hilo (sin exponer tablas).
-- 2) Enviar respuesta simple directa con redirección a Web + WhatsApp.
-- 3) Escalar silenciosamente a Atención Humana cuando el cliente realiza más
--    consultas o envía preguntas/fotos que requieren un asesor humano.
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_obtener_conteos_hilo_webhook(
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
  v_cnv comun_agentes.agc_conversacion;
  v_resp_ia integer := 0;
  v_resp_hum integer := 0;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false);
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_aria.ari_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false);
  end if;

  select
    count(*) filter (where msg_origen = 'BOT_ARIA'),
    count(*) filter (where msg_origen = 'ASESORA_HUMANA')
  into v_resp_ia, v_resp_hum
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null;

  return jsonb_build_object(
    'ok', true,
    'mensajesIaConteo', coalesce(v_resp_ia, 0),
    'mensajesHumanoConteo', coalesce(v_resp_hum, 0),
    'estadoAtencion', v_cnv.cnv_estado_atencion
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_obtener_conteos_hilo_webhook(
  text, uuid
) to anon, authenticated, service_role;

create or replace function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_red_social(
  p_token text,
  p_conversacion_id uuid,
  p_texto text
)
returns jsonb
language plpgsql
security definer
set search_path to 'extensions', 'pg_temp'
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_texto text := btrim(coalesce(p_texto, ''));
  v_envio jsonb := '{}'::jsonb;
  v_msg_bot comun_agentes.agc_mensaje;
begin
  if v_texto = '' then
    return jsonb_build_object('ok', false, 'error', 'Texto de respuesta vacío.');
  end if;

  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  if v_cnv.cnv_canal in ('facebook', 'instagram') then
    v_envio := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
      v_negocio,
      v_cnv.cnv_canal,
      v_cnv.cnv_remitente_id,
      v_texto,
      null,
      null,
      null,
      v_cnv.cnv_ventana_24h_expira_en,
      false
    );
  else
    v_envio := jsonb_build_object('ok', true);
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Carolina · ARIA'),
    v_texto, 'TEXTO',
    v_envio->>'idExterno',
    case when coalesce((v_envio->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', v_cnv.cnv_canal,
      'origen_respuesta', 'RESPUESTA_SIMPLE_RED_SOCIAL',
      'error_canal', case when not coalesce((v_envio->>'ok')::boolean, false) then v_envio->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_texto, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id
   returning * into v_cnv;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'autorNombre', v_msg_bot.msg_autor_nombre,
    'estadoAtencion', v_cnv.cnv_estado_atencion
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_red_social(
  text, uuid, text
) to anon, authenticated, service_role;

create or replace function comun_comercio.com_fn_omnicanal_escalar_alerta_silenciosa_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_tipo_alerta text default 'SEGUIMIENTO_RED_SOCIAL',
  p_motivo_alerta text default null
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
  v_tipo text := coalesce(nullif(btrim(coalesce(p_tipo_alerta, '')), ''), 'SEGUIMIENTO_RED_SOCIAL');
  v_motivo text := coalesce(
    nullif(btrim(coalesce(p_motivo_alerta, '')), ''),
    'Cliente requiere atención humana en red social.'
  );
  v_det jsonb;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token o conversación inválidos.');
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_det := jsonb_set(
    coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb),
    '{datos_venta}',
    coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
      'alertaAtencionHumana', true,
      'alertaAtencionHumanaTipo', v_tipo,
      'alertaAtencionHumanaMotivo', v_motivo,
      'alertaAtencionHumanaRevisada', false
    ),
    true
  );

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = 'ESCALADO_HUMANO',
         cnv_motivo_escalamiento = v_motivo,
         cnv_detalle_conversacion = v_det,
         cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id
   returning * into v_cnv;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
    '📱 ' || v_motivo, 'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo, 'canal', v_cnv.cnv_canal)
  );

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'estadoAtencion', v_cnv.cnv_estado_atencion
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_escalar_alerta_silenciosa_webhook(
  text, uuid, text, text
) to anon, authenticated, service_role;
