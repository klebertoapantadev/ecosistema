-- ============================================================================
-- Migración: 20261223000002_omnicanal_responder_con_cita_whatsapp.sql
-- Propósito:
--   1) Crear `comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_cita`
--      para enviar respuestas de asesor en WhatsApp (YCloud sendDirectly) con
--      cita nativa `context: { message_id: "<wamid>" }` (trazabilidad nativa
--      en el WhatsApp del cliente), soportando texto, imagen, documento,
--      botones interactivos y CTA URL, con reintento automático sin `context`
--      si YCloud rechaza un wamid antiguo.
--   2) Crear sobrecarga de 12 parámetros (sin DEFAULT en el 12.º para evitar
--      ambigüedad en PostgREST) de `com_fn_omnicanal_enviar_mensaje_asesor`
--      con `p_responder_a_mensaje_id uuid`, y hacer que la firma de 11
--      parámetros delegue a la de 12 con `null::uuid`.
-- Idempotente, cero DROP FUNCTION y cero riesgo de ambigüedad.
-- ============================================================================

create or replace function comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_cita(
  p_negocio text,
  p_destino text,
  p_texto text,
  p_context_message_id text,
  p_imagen_url text default null::text,
  p_documento_url text default null::text,
  p_documento_nombre text default null::text,
  p_linea_whatsapp_id uuid default null::uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'extensions', 'pg_temp'
as $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_ctx_wamid text := nullif(btrim(coalesce(p_context_message_id, '')), '');
  v_api_key text;
  v_emisor text;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_destino_e164 text := comun_agentes.agc_fn_normalizar_telefono_e164(p_destino);
  v_img_url text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_doc_url text := nullif(btrim(coalesce(p_documento_url, '')), '');
  v_doc_nombre text := coalesce(nullif(btrim(coalesce(p_documento_nombre, '')), ''), 'documento.pdf');
  v_texto_limpio text := btrim(coalesce(p_texto, ''));
  v_cta_match text[];
  v_cta_texto text := null;
  v_cta_url text := null;
  v_botones_raw text;
  v_botones_arr jsonb := '[]'::jsonb;
  v_btn_txt text;
  v_btn_idx integer := 0;
  v_img_md text;
  v_cuerpo jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_step_wamid text;
  v_mensajes_enviados jsonb := '[]'::jsonb;
begin
  -- Si no hay wamid válido, delegar al despachador estándar sin cita
  if v_ctx_wamid is null then
    return comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
      p_negocio, p_destino, p_texto, p_imagen_url, p_documento_url, p_documento_nombre, p_linea_whatsapp_id
    );
  end if;

  if v_destino_e164 = '' then
    return jsonb_build_object('ok', false, 'error', 'Número de WhatsApp destino vacío o inválido.');
  end if;

  if p_linea_whatsapp_id is not null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_id = p_linea_whatsapp_id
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

  if v_api_key is null or btrim(v_api_key) = '' then
    return jsonb_build_object(
      'ok', false,
      'error', 'Falta configurar la API Key de YCloud en /panel/aria para despachar mensajes a WhatsApp.'
    );
  end if;

  v_emisor := comun_agentes.agc_fn_normalizar_telefono_e164(v_emisor);

  -- Extraer [BOTON_URL: texto | url]
  v_cta_match := regexp_match(
    v_texto_limpio,
    '\[\s*BOTON_URL\s*:\s*([^|\]]+?)\s*\|\s*(https?://[^\]]+?)\s*\]',
    'i'
  );
  if v_cta_match is not null then
    v_cta_texto := left(coalesce(nullif(btrim(v_cta_match[1]), ''), 'Ver enlace'), 20);
    v_cta_url := btrim(v_cta_match[2]);
    v_texto_limpio := btrim(
      regexp_replace(
        v_texto_limpio,
        '\[\s*BOTON_URL\s*:\s*[^|\]]+\|\s*https?://[^\]]+\]',
        '',
        'gi'
      )
    );
  end if;

  -- Extraer [BOTONES: A | B | C]
  v_botones_raw := substring(v_texto_limpio from '\[\s*BOTONES\s*:\s*([^\]]+)\]');
  if v_botones_raw is not null and btrim(v_botones_raw) <> '' then
    v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'));
    for v_btn_txt in
      select btrim(x) from unnest(string_to_array(v_botones_raw, '|')) as x
    loop
      if v_btn_txt <> '' and v_btn_idx < 3 then
        v_btn_idx := v_btn_idx + 1;
        v_botones_arr := v_botones_arr || jsonb_build_array(
          jsonb_build_object(
            'type', 'reply',
            'reply', jsonb_build_object(
              'id', 'btn_' || v_btn_idx::text,
              'title', left(v_btn_txt, 20)
            )
          )
        );
      end if;
    end loop;
  end if;

  if v_img_url is null and v_doc_url is null then
    v_img_md := substring(v_texto_limpio from '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)');
    if v_img_md is not null then
      v_img_url := v_img_md;
    end if;
  end if;

  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)]+\)', '', 'g'));
  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));
  v_texto_limpio := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(v_texto_limpio);

  if v_doc_url is not null and v_doc_url ~* '^https?://' then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'document',
      'context', jsonb_build_object('message_id', v_ctx_wamid),
      'document', jsonb_strip_nulls(jsonb_build_object(
        'link', v_doc_url,
        'filename', left(v_doc_nombre, 120),
        'caption', case when v_texto_limpio <> '' then left(v_texto_limpio, 1020) else null end
      ))
    );
  elsif v_img_url is not null and v_img_url ~* '^https?://' then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'image',
      'context', jsonb_build_object('message_id', v_ctx_wamid),
      'image', jsonb_strip_nulls(jsonb_build_object(
        'link', v_img_url,
        'caption', case
          when v_texto_limpio <> '' and v_cta_url is not null then left(v_texto_limpio || E'\n\n🔗 👉 ' || v_cta_url, 1020)
          when v_texto_limpio <> '' then left(v_texto_limpio, 1020)
          when v_cta_url is not null then left(v_cta_url, 1020)
          else null
        end
      ))
    );
  elsif jsonb_array_length(v_botones_arr) > 0 then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'interactive',
      'context', jsonb_build_object('message_id', v_ctx_wamid),
      'interactive', jsonb_build_object(
        'type', 'button',
        'body', jsonb_build_object(
          'text', left(coalesce(nullif(v_texto_limpio, ''), 'Seleccione una opción:'), 1020)
        ),
        'action', jsonb_build_object('buttons', v_botones_arr)
      )
    );
  elsif v_cta_url is not null and v_cta_url ~* '^https?://' then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'interactive',
      'context', jsonb_build_object('message_id', v_ctx_wamid),
      'interactive', jsonb_build_object(
        'type', 'cta_url',
        'body', jsonb_build_object(
          'text', left(coalesce(nullif(v_texto_limpio, ''), 'Ver enlace:'), 1020)
        ),
        'action', jsonb_build_object(
          'name', 'cta_url',
          'parameters', jsonb_build_object(
            'display_text', coalesce(nullif(v_cta_texto, ''), 'Ver enlace'),
            'url', v_cta_url
          )
        )
      )
    );
  else
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'text',
      'context', jsonb_build_object('message_id', v_ctx_wamid),
      'text', jsonb_build_object(
        'body', left(coalesce(nullif(v_texto_limpio, ''), p_texto, 'Mensaje'), 4000),
        'preview_url', true
      )
    );
  end if;

  perform pg_catalog.set_config('statement_timeout', '35000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '25');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '8');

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

    -- Si YCloud rechaza el context.message_id (ej. wamid viejo/no reconocido), reintentar sin cita
    if (v_cuerpo ? 'context') and (v_status is null or v_status < 200 or v_status >= 300) then
      v_cuerpo := v_cuerpo - 'context';
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        v_cuerpo::text
      )::extensions.http_request) as h;
    end if;

    -- Fallback CTA URL a texto plano si falla interactivo
    if v_cta_url is not null and v_img_url is null and v_doc_url is null
       and jsonb_array_length(v_botones_arr) = 0
       and (v_status is null or v_status < 200 or v_status >= 300) then
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'text',
        'text', jsonb_build_object(
          'body', left(coalesce(nullif(v_texto_limpio, ''), 'Ver enlace:') || E'\n\n🔗 👉 ' || v_cta_url, 4000),
          'preview_url', true
        )
      );
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        v_cuerpo::text
      )::extensions.http_request) as h;
    end if;
  exception when others then
    return jsonb_build_object(
      'ok', false,
      'error', 'No se pudo conectar con YCloud API (' || sqlerrm || ')'
    );
  end;

  begin
    v_json := v_content::jsonb;
  exception when others then
    v_json := null;
  end;

  if v_status < 200 or v_status >= 300 then
    return jsonb_build_object(
      'ok', false,
      'status', v_status,
      'error', coalesce(
        v_json->'error'->>'message',
        v_json->'error'->'whatsappApiError'->>'message',
        v_json->>'message',
        'YCloud respondió HTTP ' || coalesce(v_status::text, '?')
      )
    );
  end if;

  v_step_wamid := coalesce(v_json->>'wamid', v_json->>'id');
  if v_step_wamid is not null or (v_json->>'id') is not null then
    v_mensajes_enviados := jsonb_build_array(
      jsonb_strip_nulls(jsonb_build_object(
        'wamid', v_json->>'wamid',
        'ycloudId', v_json->>'id',
        'caption', nullif(left(v_texto_limpio, 260), ''),
        'imagenUrl', v_img_url
      ))
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'idExterno', v_step_wamid,
    'ycloudId', v_json->>'id',
    'estado', coalesce(v_json->>'status', 'sent'),
    'emisor', v_emisor,
    'citadoEnWhatsapp', (v_cuerpo ? 'context'),
    'imagenesEnviadas', case when v_img_url is not null then 1 else 0 end,
    'imagenesUrls', case when v_img_url is not null then jsonb_build_array(v_img_url) else '[]'::jsonb end,
    'mensajesEnviados', v_mensajes_enviados
  );
end;
$function$;

-- 2. Firma de 12 parámetros (p_responder_a_mensaje_id SIN default para cero ambigüedad con la de 11)
create or replace function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  p_negocio text,
  p_conversacion_id uuid,
  p_contenido text,
  p_es_nota_interna boolean,
  p_respuesta_rapida_id uuid,
  p_imagen_url text,
  p_documento_url text,
  p_documento_nombre text,
  p_boton_url_texto text,
  p_boton_url_destino text,
  p_boton_url_titulo text,
  p_responder_a_mensaje_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_autor_nombre text;
  v_texto text := btrim(coalesce(p_contenido, ''));
  v_img text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_doc text := nullif(btrim(coalesce(p_documento_url, '')), '');
  v_doc_nom text := nullif(btrim(coalesce(p_documento_nombre, '')), '');
  v_btn_texto text := left(nullif(btrim(coalesce(p_boton_url_texto, '')), ''), 20);
  v_btn_url text := nullif(btrim(coalesce(p_boton_url_destino, '')), '');
  v_btn_titulo text := nullif(btrim(coalesce(p_boton_url_titulo, '')), '');
  v_cta_match text[];
  v_rrp record;
  v_base_url text;
  v_codigo text;
  v_url_rastreable text;
  v_enr_id uuid;
  v_boton_url_json jsonb := null;
  v_texto_despacho text;
  v_origen text := case when coalesce(p_es_nota_interna, false) then 'NOTA_INTERNA' else 'ASESORA_HUMANA' end;
  v_tipo_contenido text;
  v_cnv_prev comun_agentes.agc_conversacion;
  v_msg_cita comun_agentes.agc_mensaje;
  v_cita_wamid text := null;
  v_cita_img text := null;
  v_cita_texto text := null;
  v_cita_autor text := null;
  v_respuesta_a_json jsonb := null;
  v_envio_canal jsonb := null;
  v_estado_entrega text := 'ENVIADO';
  v_id_externo text := null;
  v_msg comun_agentes.agc_mensaje;
  v_cnv comun_agentes.agc_conversacion;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para responder en este negocio.');
  end if;

  if v_btn_url is null then
    v_cta_match := regexp_match(
      v_texto,
      '\[\s*BOTON_URL\s*:\s*([^|\]]+?)\s*\|\s*(https?://[^\]]+?)\s*\]',
      'i'
    );
    if v_cta_match is not null then
      v_btn_texto := left(coalesce(v_btn_texto, nullif(btrim(v_cta_match[1]), ''), 'Ver enlace'), 20);
      v_btn_url := btrim(v_cta_match[2]);
      v_texto := btrim(
        regexp_replace(
          v_texto,
          '\[\s*BOTON_URL\s*:\s*[^|\]]+\|\s*https?://[^\]]+\]',
          '',
          'gi'
        )
      );
    end if;
  end if;

  if v_btn_url is not null and v_btn_url !~* '^https?://' then
    v_btn_url := null;
  end if;

  if v_texto = '' and v_img is null and v_doc is null and v_btn_url is null then
    return jsonb_build_object('ok', false, 'error', 'Escribe un mensaje o selecciona un adjunto antes de enviar.');
  end if;

  select * into v_cnv_prev
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv_prev.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv_prev.cnv_visibilidad, v_cnv_prev.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para responder en esta conversación privada.');
  end if;

  -- Resolver mensaje citado si el asesor respondió sobre un mensaje específico
  if p_responder_a_mensaje_id is not null and not coalesce(p_es_nota_interna, false) then
    select * into v_msg_cita
    from comun_agentes.agc_mensaje
    where msg_id = p_responder_a_mensaje_id
      and msg_conversacion_id = p_conversacion_id
      and msg_negocio = v_negocio
      and msg_eliminado_en is null
    limit 1;

    if v_msg_cita.msg_id is not null then
      v_cita_wamid := coalesce(
        nullif(btrim(coalesce(v_msg_cita.msg_id_externo, '')), ''),
        nullif(btrim(coalesce(v_msg_cita.msg_detalle_mensaje->>'wamid', '')), ''),
        nullif(btrim(coalesce(v_msg_cita.msg_detalle_mensaje->'mensajes_enviados'->0->>'wamid', '')), '')
      );
      v_cita_img := coalesce(
        nullif(btrim(coalesce(v_msg_cita.msg_detalle_mensaje->>'imagen_url', '')), ''),
        substring(coalesce(v_msg_cita.msg_contenido, '') from '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)')
      );
      v_cita_texto := left(
        btrim(regexp_replace(coalesce(v_msg_cita.msg_contenido, ''), '!\s*\[[^\]]*\]\s*\([^)]+\)', '', 'g')),
        240
      );
      if v_cita_texto = '' and v_cita_img is not null then
        v_cita_texto := '📷 Fotografía';
      end if;
      v_cita_autor := coalesce(
        nullif(btrim(coalesce(v_msg_cita.msg_autor_nombre, '')), ''),
        case when v_msg_cita.msg_origen = 'CLIENTE' then v_cnv_prev.cnv_remitente_nombre else 'Equipo' end
      );

      if v_cita_texto <> '' or v_cita_img is not null then
        v_respuesta_a_json := jsonb_strip_nulls(jsonb_build_object(
          'mensaje_id', v_msg_cita.msg_id,
          'wamid', v_cita_wamid,
          'autor', v_cita_autor,
          'texto', nullif(v_cita_texto, ''),
          'imagen_url', v_cita_img
        ));
      end if;
    end if;
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Asesor')
    into v_autor_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  if p_respuesta_rapida_id is not null then
    select rrp_id, rrp_atajo, rrp_titulo, rrp_categoria
      into v_rrp
      from comun_agentes.agc_respuesta_rapida
     where rrp_id = p_respuesta_rapida_id
       and rrp_negocio = v_negocio
       and rrp_eliminado_en is null;
  end if;

  v_tipo_contenido := case
    when v_doc is not null then 'DOCUMENTO'
    when v_img is not null or v_texto ~* '!\s*\[[^\]]*\]\s*\(\s*https?://' then 'IMAGEN'
    else 'TEXTO'
  end;

  if v_texto = '' then
    if v_doc is not null then
      v_texto := '📄 Documento enviado: ' || coalesce(v_doc_nom, 'archivo');
    elsif v_img is not null then
      v_texto := '![Fotografía adjunta](' || v_img || ')';
    elsif v_btn_url is not null then
      v_texto := coalesce(v_btn_titulo, 'Ver enlace 👇');
    end if;
  end if;

  v_texto_despacho := v_texto;

  if not coalesce(p_es_nota_interna, false) and v_btn_url is not null then
    v_btn_texto := coalesce(v_btn_texto, 'Ver ejemplos');
    v_btn_titulo := coalesce(v_btn_titulo, v_rrp.rrp_titulo, v_btn_texto);

    select nullif(btrim(coalesce(cfg_detalle_configuracion->>'url_sitio', '')), '')
      into v_base_url
      from comun_configuracion.cfg_negocio
     where cfg_negocio = v_negocio
       and cfg_eliminado_en is null
     limit 1;

    if v_base_url is null then
      v_base_url := case v_negocio
        when 'tinkay' then 'https://www.tinkay.net'
        when 'margaritas' then 'https://margaritas-web.vercel.app'
        when 'fastfix' then 'https://fastfix-web.vercel.app'
        when 'tranqi' then 'https://tranqi-web.vercel.app'
        else 'https://www.tinkay.net'
      end;
    end if;
    v_base_url := regexp_replace(v_base_url, '/+$', '');

    v_codigo := lower(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 9));
    v_url_rastreable := v_base_url || '/r/' || v_codigo;

    insert into comun_agentes.agc_enlace_rastreable (
      enr_codigo, enr_negocio, enr_respuesta_rapida_id, enr_conversacion_id,
      enr_autor_usuario_id, enr_titulo, enr_boton_texto, enr_url_destino, enr_detalle_enlace
    ) values (
      v_codigo, v_negocio, v_rrp.rrp_id, p_conversacion_id,
      v_uid, left(v_btn_titulo, 180), v_btn_texto, v_btn_url,
      jsonb_strip_nulls(jsonb_build_object(
        'canal', v_cnv_prev.cnv_canal,
        'atajo', v_rrp.rrp_atajo
      ))
    )
    returning enr_id into v_enr_id;

    v_boton_url_json := jsonb_build_object(
      'texto', v_btn_texto,
      'url_destino', v_btn_url,
      'url_rastreable', v_url_rastreable,
      'codigo', v_codigo,
      'enlace_id', v_enr_id,
      'titulo', v_btn_titulo
    );

    if v_cnv_prev.cnv_canal = 'whatsapp' then
      v_texto_despacho := v_texto || E'\n[BOTON_URL: ' || v_btn_texto || ' | ' || v_url_rastreable || ']';
    elsif v_cnv_prev.cnv_canal in ('facebook', 'instagram') then
      v_texto_despacho := v_texto || E'\n\n🔗 ' || v_btn_texto || ': ' || v_url_rastreable;
    end if;
  end if;

  if not coalesce(p_es_nota_interna, false) then
    if v_cnv_prev.cnv_canal = 'whatsapp' then
      if v_cita_wamid is not null then
        v_envio_canal := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_cita(
          v_negocio,
          coalesce(nullif(v_cnv_prev.cnv_remitente_telefono, ''), v_cnv_prev.cnv_remitente_id),
          v_texto_despacho,
          v_cita_wamid,
          v_img,
          v_doc,
          v_doc_nom,
          v_cnv_prev.cnv_linea_whatsapp_id
        );
      else
        v_envio_canal := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
          v_negocio,
          coalesce(nullif(v_cnv_prev.cnv_remitente_telefono, ''), v_cnv_prev.cnv_remitente_id),
          v_texto_despacho,
          v_img,
          v_doc,
          v_doc_nom,
          v_cnv_prev.cnv_linea_whatsapp_id
        );
      end if;
    elsif v_cnv_prev.cnv_canal in ('facebook', 'instagram') then
      v_envio_canal := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
        v_negocio,
        v_cnv_prev.cnv_canal,
        v_cnv_prev.cnv_remitente_id,
        v_texto_despacho,
        v_img,
        v_doc,
        v_doc_nom,
        v_cnv_prev.cnv_ventana_24h_expira_en,
        true
      );
    end if;

    if v_envio_canal is not null then
      if coalesce((v_envio_canal->>'ok')::boolean, false) then
        v_id_externo := v_envio_canal->>'idExterno';
        v_estado_entrega := 'ENVIADO';
      else
        v_estado_entrega := 'FALLIDO';
      end if;
    end if;
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_usuario_id, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, p_conversacion_id, v_origen, v_uid, v_autor_nombre,
    v_texto, v_tipo_contenido, v_id_externo, v_estado_entrega,
    jsonb_strip_nulls(jsonb_build_object(
      'intervencion_humana', (not coalesce(p_es_nota_interna, false)),
      'respuesta_rapida_id', p_respuesta_rapida_id,
      'canal', v_cnv_prev.cnv_canal,
      'emisor', case when v_envio_canal is not null then v_envio_canal->>'emisor' else null end,
      'imagen_url', v_img,
      'documento_url', v_doc,
      'documento_nombre', v_doc_nom,
      'boton_url', v_boton_url_json,
      'respuesta_a', v_respuesta_a_json,
      'error_whatsapp', case when v_cnv_prev.cnv_canal = 'whatsapp' and v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end,
      'error_canal', case when v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end
    ))
  )
  returning * into v_msg;

  if v_enr_id is not null then
    update comun_agentes.agc_enlace_rastreable
       set enr_mensaje_id = v_msg.msg_id,
           enr_actualizado_en = now()
     where enr_id = v_enr_id;
  end if;

  if p_respuesta_rapida_id is not null and not coalesce(p_es_nota_interna, false) then
    update comun_agentes.agc_respuesta_rapida
       set rrp_uso_conteo = rrp_uso_conteo + 1,
           rrp_actualizado_en = now()
     where rrp_id = p_respuesta_rapida_id
       and rrp_negocio = v_negocio;

    if v_rrp.rrp_id is not null then
      insert into comun_agentes.agc_respuesta_rapida_uso (
        rru_negocio, rru_respuesta_rapida_id, rru_conversacion_id, rru_mensaje_id,
        rru_usuario_id, rru_atajo, rru_titulo, rru_categoria
      ) values (
        v_negocio, v_rrp.rrp_id, p_conversacion_id, v_msg.msg_id,
        v_uid, v_rrp.rrp_atajo, v_rrp.rrp_titulo, v_rrp.rrp_categoria
      );
    end if;
  end if;

  if not coalesce(p_es_nota_interna, false) then
    update comun_agentes.agc_conversacion
       set cnv_estado_atencion = 'EN_ATENCION_ASESORA',
           cnv_asesora_asignada_id = coalesce(cnv_asesora_asignada_id, v_uid),
           cnv_atribuido_por = case when cnv_asesora_asignada_id is null then 'MANUAL' else cnv_atribuido_por end,
           cnv_ultimo_mensaje_texto = left(v_texto, 280),
           cnv_ultimo_mensaje_origen = 'ASESORA_HUMANA',
           cnv_ultimo_mensaje_en = now(),
           cnv_no_leidos_asesora = 0,
           cnv_mensajes_humano_conteo = cnv_mensajes_humano_conteo + 1,
           cnv_actualizado_en = now()
     where cnv_id = p_conversacion_id
     returning * into v_cnv;
  else
    select * into v_cnv from comun_agentes.agc_conversacion where cnv_id = p_conversacion_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'canal', v_cnv.cnv_canal,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'asesoraAsignadaId', v_cnv.cnv_asesora_asignada_id,
    'mensajesHumanoConteo', v_cnv.cnv_mensajes_humano_conteo,
    'visibilidad', v_cnv.cnv_visibilidad,
    'avisoWhatsApp', case when v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end,
    'avisoCanal', case when v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end,
    'mensaje', jsonb_build_object(
      'id', v_msg.msg_id,
      'idExterno', v_msg.msg_id_externo,
      'origen', v_msg.msg_origen,
      'autorUsuarioId', v_msg.msg_autor_usuario_id,
      'autorNombre', v_msg.msg_autor_nombre,
      'contenido', v_msg.msg_contenido,
      'tipoContenido', v_msg.msg_tipo_contenido,
      'estadoEntrega', v_msg.msg_estado_entrega,
      'detalle', v_msg.msg_detalle_mensaje,
      'creadoEn', v_msg.msg_creado_en
    )
  );
end;
$function$;

-- 3. Mantener firma de 11 parámetros delegando a la de 12 (compatibilidad total con despliegues en curso)
create or replace function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  p_negocio text,
  p_conversacion_id uuid,
  p_contenido text,
  p_es_nota_interna boolean default false,
  p_respuesta_rapida_id uuid default null::uuid,
  p_imagen_url text default null::text,
  p_documento_url text default null::text,
  p_documento_nombre text default null::text,
  p_boton_url_texto text default null::text,
  p_boton_url_destino text default null::text,
  p_boton_url_titulo text default null::text
)
returns jsonb
language sql
security definer
set search_path to ''
as $function$
  select comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
    p_negocio,
    p_conversacion_id,
    p_contenido,
    p_es_nota_interna,
    p_respuesta_rapida_id,
    p_imagen_url,
    p_documento_url,
    p_documento_nombre,
    p_boton_url_texto,
    p_boton_url_destino,
    p_boton_url_titulo,
    null::uuid
  );
$function$;

revoke all on function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  text, uuid, text, boolean, uuid, text, text, text, text, text, text, uuid
) from public;

grant execute on function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  text, uuid, text, boolean, uuid, text, text, text, text, text, text, uuid
) to authenticated, service_role;

revoke all on function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  text, uuid, text, boolean, uuid, text, text, text, text, text, text
) from public;

grant execute on function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  text, uuid, text, boolean, uuid, text, text, text, text, text, text
) to authenticated, service_role;
