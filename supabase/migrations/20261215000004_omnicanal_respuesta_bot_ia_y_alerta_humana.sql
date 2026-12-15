-- =============================================================================
-- Omnicanal: RPC atómico para enviar respuesta del sistema (WhatsApp o Meta
-- FB/IG), activar alerta visual de Atención Humana y escalar el chat a humano.
-- Caso principal: cliente pregunta si somos un chatbot / IA / robot -> responde
-- que somos un equipo de ventas con herramientas de automatización y ofrece
-- contacto telefónico, dejando alerta visual (CONSULTA_BOT_O_IA) y pausando IA.
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_responder_y_escalar_sistema_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_texto text,
  p_tipo_alerta text default 'CONSULTA_BOT_O_IA',
  p_motivo_alerta text default null,
  p_inbound_message_id text default null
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
  v_linea comun_agentes.agc_linea_whatsapp;
  v_texto text := btrim(coalesce(p_texto, ''));
  v_envio jsonb := '{}'::jsonb;
  v_msg_bot comun_agentes.agc_mensaje;
  v_det_actualizado jsonb;
  v_tipo_alerta text := coalesce(nullif(btrim(coalesce(p_tipo_alerta, '')), ''), 'CONSULTA_BOT_O_IA');
  v_motivo_alerta text := coalesce(
    nullif(btrim(coalesce(p_motivo_alerta, '')), ''),
    'El cliente preguntó si somos un chatbot/IA — se respondió que somos un equipo de ventas con herramientas de automatización y se ofreció contacto telefónico.'
  );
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

  if v_cnv.cnv_canal = 'whatsapp' then
    if v_cnv.cnv_linea_whatsapp_id is not null then
      select * into v_linea
      from comun_agentes.agc_linea_whatsapp
      where lwa_id = v_cnv.cnv_linea_whatsapp_id
        and lwa_eliminado_en is null;
    end if;

    v_envio := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
      v_negocio,
      coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
      v_texto,
      null,
      null,
      null,
      v_cnv.cnv_linea_whatsapp_id,
      true,
      p_inbound_message_id,
      2.5
    );
  elsif v_cnv.cnv_canal in ('facebook', 'instagram') then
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
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    v_texto, 'TEXTO',
    v_envio->>'idExterno',
    case when coalesce((v_envio->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', v_cnv.cnv_canal,
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio->>'emisor',
      'mensajes_enviados', v_envio->'mensajesEnviados',
      'origen_respuesta', 'RESPUESTA_RAPIDA_SISTEMA',
      'escalado_humano', true,
      'tipo_alerta', v_tipo_alerta,
      'error_canal', case when not coalesce((v_envio->>'ok')::boolean, false) then v_envio->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  v_det_actualizado := jsonb_set(
    coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb),
    '{datos_venta}',
    coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
      'alertaAtencionHumana', true,
      'alertaAtencionHumanaTipo', v_tipo_alerta,
      'alertaAtencionHumanaMotivo', v_motivo_alerta,
      'alertaAtencionHumanaRevisada', false
    ),
    true
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
    '📞 ' || v_motivo_alerta, 'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo_alerta, 'canal', v_cnv.cnv_canal)
  );

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = 'ESCALADO_HUMANO',
         cnv_motivo_escalamiento = v_motivo_alerta,
         cnv_detalle_conversacion = v_det_actualizado,
         cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
         cnv_ultimo_mensaje_texto = left(v_texto, 280),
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
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'visibilidad', v_cnv.cnv_visibilidad,
    'titularPrivadoId', v_cnv.cnv_titular_privado_id
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_responder_y_escalar_sistema_webhook(
  text, uuid, text, text, text, text
) to anon, authenticated, service_role;
