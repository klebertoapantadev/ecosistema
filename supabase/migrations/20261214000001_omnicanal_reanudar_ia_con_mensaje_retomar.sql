-- ============================================================================
-- Migración: 20261214000001_omnicanal_reanudar_ia_con_mensaje_retomar.sql
-- Propósito:
--   Extender `comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen` con
--   `p_mensaje_directo text default null` para que al reactivar la IA el asesor
--   pueda:
--     1. Solo reactivar IA en espera del cliente.
--     2. Hacer que ARIA responda de inmediato lo pendiente (ahora soportando
--        tanto WhatsApp como Facebook Messenger e Instagram Direct).
--     3. Enviar una frase rápida o personalizada para reiniciar la conversación
--        (WhatsApp, Facebook, Instagram o Chat Web) manteniendo la conversación
--        en `BOT_ACTIVO` para que ARIA continúe apenas el cliente responda.
-- ============================================================================

drop function if exists comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  text, uuid, text, text, boolean, text
);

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
  v_msg_directo text := btrim(coalesce(p_mensaje_directo, ''));
  v_envio_canal jsonb := null;
  v_msg_bot comun_agentes.agc_mensaje;
  v_contexto_efectivo text := coalesce(p_contexto_para_aria, '');
  v_error_canal text := null;
begin
  if v_uid is null or not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin autorización para reanudar IA en esta conversación.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_canal := lower(coalesce(v_cnv.cnv_canal, 'whatsapp'));

  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_negocio = v_negocio
    and a.ari_eliminado_en is null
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

  -- Opción A: Enviar frase rápida / personalizada para reiniciar la conversación (mantiene BOT_ACTIVO)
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
      coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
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

  -- Opción B: Invocar a ARIA de inmediato para responder lo pendiente (WhatsApp o Meta FB/IG)
  elsif coalesce(p_responder_pendiente, false)
     and nullif(btrim(coalesce(p_prompt_pendiente, '')), '') is not null then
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
    'respuestaAria', coalesce(case when v_envio_directo then v_msg_directo else null end, v_res_aria->>'respuestaAria'),
    'mensajeAriaId', coalesce(v_msg_bot.msg_id::text, v_res_aria->>'mensajeId'),
    'autorAria', coalesce(v_msg_bot.msg_autor_nombre, v_res_aria->>'autorNombre', v_aria.ari_nombre_agente, 'Mía · ARIA'),
    'errorCanal', v_error_canal
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(text, uuid, text, text, boolean, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(text, uuid, text, text, boolean, text, text) to authenticated, service_role;
