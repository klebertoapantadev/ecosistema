-- 1) Incluir idExterno (wamid) en com_fn_omnicanal_obtener_mensajes para salto exacto de citas y reacciones
-- 2) Nueva RPC com_fn_omnicanal_reaccionar_mensaje para reaccionar con emoji a mensajes (despachando reacción real por WhatsApp/YCloud y guardándola en msg_detalle_mensaje->'reacciones')

create or replace function comun_comercio.com_fn_omnicanal_obtener_mensajes(
  p_negocio text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_cnv comun_agentes.agc_conversacion;
  v_mensajes jsonb;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin autorización para leer esta conversación.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv.cnv_visibilidad, v_cnv.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'Conversación privada restringida a Administradores o titular.');
  end if;

  update comun_agentes.agc_conversacion
     set cnv_no_leidos_asesora = 0
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and coalesce(cnv_no_leidos_asesora, 0) <> 0;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', m.msg_id,
      'idExterno', m.msg_id_externo,
      'origen', m.msg_origen,
      'autorUsuarioId', m.msg_autor_usuario_id,
      'autorNombre', m.msg_autor_nombre,
      'contenido', m.msg_contenido,
      'tipoContenido', m.msg_tipo_contenido,
      'estadoEntrega', m.msg_estado_entrega,
      'detalle', m.msg_detalle_mensaje,
      'creadoEn', m.msg_creado_en
    ) order by m.msg_creado_en asc
  ), '[]'::jsonb)
  into v_mensajes
  from comun_agentes.agc_mensaje m
  where m.msg_conversacion_id = p_conversacion_id
    and m.msg_negocio = v_negocio
    and m.msg_eliminado_en is null;

  return jsonb_build_object('ok', true, 'mensajes', v_mensajes);
end;
$function$;

create or replace function comun_comercio.com_fn_omnicanal_reaccionar_mensaje(
  p_negocio text,
  p_conversacion_id uuid,
  p_mensaje_id uuid,
  p_emoji text
)
returns jsonb
language plpgsql
security definer
set search_path to 'extensions', 'pg_temp'
as $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_autor_nombre text := 'Asesora';
  v_cnv comun_agentes.agc_conversacion;
  v_msg comun_agentes.agc_mensaje;
  v_emoji_req text := btrim(coalesce(p_emoji, ''));
  v_emoji_enviar text;
  v_reacciones_prev jsonb;
  v_ya_tenia_misma boolean := false;
  v_reacciones_nuevas jsonb := '[]'::jsonb;
  v_target_wamid text;
  v_destino_e164 text;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_api_key text;
  v_emisor text;
  v_cuerpo jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_enviado_wa boolean := false;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para reaccionar en esta conversación.');
  end if;

  if v_uid is not null then
    select coalesce(
      nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''),
      u.usu_correo,
      'Asesora'
    )
    into v_autor_nombre
    from comun_seguridad.seg_usuario u
    where u.usu_id = v_uid;
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv.cnv_visibilidad, v_cnv.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'Conversación privada restringida.');
  end if;

  select * into v_msg
  from comun_agentes.agc_mensaje
  where msg_id = p_mensaje_id
    and msg_conversacion_id = v_cnv.cnv_id
    and msg_negocio = v_negocio
    and msg_eliminado_en is null;

  if v_msg.msg_id is null then
    return jsonb_build_object('ok', false, 'error', 'Mensaje no encontrado.');
  end if;

  v_reacciones_prev := case
    when jsonb_typeof(coalesce(v_msg.msg_detalle_mensaje->'reacciones', '[]'::jsonb)) = 'array'
      then coalesce(v_msg.msg_detalle_mensaje->'reacciones', '[]'::jsonb)
    else '[]'::jsonb
  end;

  if v_emoji_req <> '' then
    select exists(
      select 1
      from jsonb_array_elements(v_reacciones_prev) as r
      where coalesce(r->>'origen', 'STAFF') = 'STAFF'
        and coalesce(r->>'autorId', '') = coalesce(v_uid::text, '')
        and btrim(coalesce(r->>'emoji', '')) = v_emoji_req
    ) into v_ya_tenia_misma;
  end if;

  v_emoji_enviar := case when v_ya_tenia_misma then '' else v_emoji_req end;

  v_target_wamid := coalesce(
    nullif(btrim(coalesce(v_msg.msg_id_externo, '')), ''),
    nullif(btrim(coalesce(v_msg.msg_detalle_mensaje->>'wamid', '')), ''),
    nullif(btrim(coalesce(v_msg.msg_detalle_mensaje->'mensajes_enviados'->0->>'wamid', '')), '')
  );

  if lower(coalesce(v_cnv.cnv_canal, '')) = 'whatsapp' and v_target_wamid is not null then
    v_destino_e164 := comun_agentes.agc_fn_normalizar_telefono_e164(
      coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id)
    );

    if v_cnv.cnv_linea_whatsapp_id is not null then
      select * into v_linea
      from comun_agentes.agc_linea_whatsapp
      where lwa_id = v_cnv.cnv_linea_whatsapp_id
        and lwa_negocio = v_negocio
        and lwa_eliminado_en is null;
    else
      select * into v_linea
      from comun_agentes.agc_linea_whatsapp
      where lwa_negocio = v_negocio
        and lwa_es_principal = true
        and lwa_eliminado_en is null
      limit 1;
    end if;

    if v_linea.lwa_id is not null then
      v_emisor := v_linea.lwa_numero_e164;
      if v_linea.lwa_ycloud_api_secreto_id is not null then
        select d.decrypted_secret into v_api_key
        from vault.decrypted_secrets d
        where d.id = v_linea.lwa_ycloud_api_secreto_id;
      end if;
    end if;

    if v_api_key is null or btrim(v_api_key) = '' or v_emisor is null or btrim(v_emisor) = '' then
      select
        coalesce(nullif(btrim(v_api_key), ''), d.decrypted_secret),
        coalesce(nullif(btrim(v_emisor), ''), nullif(btrim(a.ari_detalle_aria->>'ycloud_numero_emisor'), ''), '+593996438873')
      into v_api_key, v_emisor
      from comun_configuracion.cfg_aria a
      left join vault.decrypted_secrets d on d.id = a.ari_ycloud_api_secreto_id
      where a.ari_negocio = v_negocio
        and a.ari_eliminado_en is null
      limit 1;
    end if;

    if v_api_key is not null and btrim(v_api_key) <> '' and v_destino_e164 <> '' then
      v_emisor := comun_agentes.agc_fn_normalizar_telefono_e164(v_emisor);
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'reaction',
        'reaction', jsonb_build_object(
          'message_id', v_target_wamid,
          'emoji', v_emoji_enviar
        )
      );

      perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '15');
      perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '6');

      begin
        select h.status, h.content
        into v_status, v_content
        from extensions.http((
          'POST',
          'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
          array[extensions.http_header('X-API-Key', v_api_key)],
          'application/json',
          v_cuerpo::text
        )::extensions.http_request) as h;

        begin
          v_json := v_content::jsonb;
        exception when others then
          v_json := null;
        end;

        if v_status >= 200 and v_status < 300 then
          v_enviado_wa := true;
        else
          return jsonb_build_object(
            'ok', false,
            'error', coalesce(
              v_json->'error'->>'message',
              v_json->'error'->'whatsappApiError'->>'message',
              v_json->>'message',
              'No se pudo enviar la reacción por WhatsApp (HTTP ' || coalesce(v_status::text, '?') || ').'
            )
          );
        end if;
      exception when others then
        return jsonb_build_object(
          'ok', false,
          'error', 'Error enviando reacción a WhatsApp: ' || sqlerrm
        );
      end;
    end if;
  end if;

  select coalesce(jsonb_agg(r), '[]'::jsonb)
  into v_reacciones_nuevas
  from jsonb_array_elements(v_reacciones_prev) as r
  where not (
    coalesce(r->>'origen', 'STAFF') = 'STAFF'
    and coalesce(r->>'autorId', '') = coalesce(v_uid::text, '')
  );

  if v_emoji_enviar <> '' then
    v_reacciones_nuevas := v_reacciones_nuevas || jsonb_build_array(
      jsonb_build_object(
        'emoji', v_emoji_enviar,
        'autor', v_autor_nombre,
        'autorId', v_uid,
        'origen', 'STAFF',
        'creadoEn', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      )
    );
  end if;

  update comun_agentes.agc_mensaje
     set msg_detalle_mensaje = jsonb_set(
           coalesce(msg_detalle_mensaje, '{}'::jsonb),
           '{reacciones}',
           v_reacciones_nuevas,
           true
         )
   where msg_id = v_msg.msg_id;

  return jsonb_build_object(
    'ok', true,
    'mensajeId', v_msg.msg_id,
    'emoji', v_emoji_enviar,
    'reacciones', v_reacciones_nuevas,
    'enviadoWhatsapp', v_enviado_wa
  );
end;
$function$;

grant execute on function comun_comercio.com_fn_omnicanal_reaccionar_mensaje(text, uuid, uuid, text) to authenticated;
