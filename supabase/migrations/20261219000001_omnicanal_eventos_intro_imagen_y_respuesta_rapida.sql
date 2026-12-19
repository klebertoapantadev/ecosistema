-- =============================================================================
-- Migración: 20261219000001_omnicanal_eventos_intro_imagen_y_respuesta_rapida
-- Fecha: 2026-12-19
-- Propósito:
--   1) Crear/actualizar la respuesta rápida reutilizable `/eventos` en
--      `comun_agentes.agc_respuesta_rapida` para Tinkay con la foto oficial de
--      decoración de eventos, presentación de especialistas, consulta del tipo
--      de evento y enlace directo al catálogo web de la categoría Eventos.
--   2) Extender `comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen` con
--      parámetros opcionales `p_imagen_url` y `p_clasificacion_pedido` para
--      despachar imágenes (como `/eventos`) y persistir la clasificación al
--      reanudar la IA tras una pausa humana.
-- =============================================================================

-- 1) Sembrar / actualizar la respuesta rápida `/eventos` para Tinkay
insert into comun_agentes.agc_respuesta_rapida (
  rrp_negocio, rrp_atajo, rrp_titulo, rrp_categoria, rrp_contenido, rrp_detalle_respuesta
)
values (
  'tinkay',
  '/eventos',
  'Introducción — Decoración Floral de Eventos',
  'Eventos',
  E'Somos especialistas en decoración floral para eventos ✨🌿 (bodas, ceremonias, bautizos, fiestas, quinceañeras y eventos corporativos).\n\n¿Qué tipo de evento desea decorar?\n\nLe invitamos a recorrer nuestro catálogo web para revisar algunos ejemplos de nuestros trabajos 🔗👉🏼 https://www.tinkay.net/categoria/eventos\n\nQuedamos atentos a cualquier consulta.',
  jsonb_build_object(
    'imagen_url', 'https://www.tinkay.net/img/eventos/decoracion-eventos-tinkay.jpg',
    'uso_sistema', 'eventos_intro'
  )
)
on conflict (rrp_negocio, rrp_atajo) where rrp_eliminado_en is null
do update set
  rrp_titulo = excluded.rrp_titulo,
  rrp_categoria = excluded.rrp_categoria,
  rrp_contenido = excluded.rrp_contenido,
  rrp_detalle_respuesta = jsonb_strip_nulls(
    coalesce(comun_agentes.agc_respuesta_rapida.rrp_detalle_respuesta, '{}'::jsonb) || excluded.rrp_detalle_respuesta
  ),
  rrp_activo = true,
  rrp_actualizado_en = now();

-- 2) Reemplazar `com_fn_omnicanal_reanudar_ia_con_resumen` soportando imagen adjunta
--    y clasificación de pedido en envíos directos (sin ambigüedad de sobrecarga)
drop function if exists comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  text, uuid, text, text, boolean, text, text
);

create or replace function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  p_negocio text,
  p_conversacion_id uuid,
  p_contexto_para_aria text,
  p_resumen_ejecutivo text,
  p_responder_pendiente boolean default false,
  p_prompt_pendiente text default null,
  p_mensaje_directo text default null,
  p_imagen_url text default null,
  p_clasificacion_pedido text default null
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
  v_datos_venta_patch jsonb;
  v_texto_nota text;
  v_canal text;
  v_token_wa text;
  v_token_meta text;
  v_res_aria jsonb := null;
  v_respondio boolean := false;
  v_envio_directo boolean := false;
  v_ya_respondido boolean := false;
  v_msg_directo text := btrim(coalesce(p_mensaje_directo, ''));
  v_img_directa text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_clasif text := nullif(upper(btrim(coalesce(p_clasificacion_pedido, ''))), '');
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

  v_datos_venta_patch := jsonb_build_object(
    'alertaAtencionHumanaRevisada', true,
    'alertaRevisionHumanaRevisada', true
  );
  if v_clasif in ('EVENTOS', 'CONDOLENCIAS', 'FLORISTERIA_OCASIONES') then
    v_datos_venta_patch := v_datos_venta_patch || jsonb_build_object('clasificacionPedido', v_clasif);
  end if;

  v_det_nuevo := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);
  v_det_nuevo := jsonb_set(
    v_det_nuevo,
    '{datos_venta}',
    coalesce(v_det_nuevo->'datos_venta', '{}'::jsonb) || v_datos_venta_patch,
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

  if v_ult_cliente_id is not null and (coalesce(p_responder_pendiente, false) or v_msg_directo <> '') then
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

  -- Opción A: Enviar frase directa / respuesta determinística (con imagen opcional; mantiene BOT_ACTIVO)
  if v_msg_directo <> '' then
    if v_canal = 'whatsapp' then
      v_envio_canal := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
        v_negocio,
        coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
        v_msg_directo,
        v_img_directa,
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
        v_img_directa,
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
      case when v_img_directa is not null then 'IMAGEN' else 'TEXTO' end,
      v_envio_canal->>'idExterno',
      case when v_error_canal is null then 'ENVIADO' else 'FALLIDO' end,
      jsonb_strip_nulls(jsonb_build_object(
        'canal', v_canal,
        'imagen_url', v_img_directa,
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

revoke all on function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  text, uuid, text, text, boolean, text, text, text, text
) from public;
grant execute on function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  text, uuid, text, text, boolean, text, text, text, text
) to authenticated, service_role;
