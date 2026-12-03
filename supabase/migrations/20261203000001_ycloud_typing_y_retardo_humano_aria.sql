-- ============================================================================
-- Migración: 20261203000001_ycloud_typing_y_retardo_humano_aria.sql
-- Descripción:
--   Humaniza las respuestas de Mía/Carolina (ARIA) en WhatsApp (YCloud API v2):
--   1. Efecto nativo "escribiendo..." (`POST /v2/whatsapp/inboundMessages/{id}/typing`)
--      apenas llega el mensaje del cliente y antes de cada burbuja siguiente.
--   2. Retardo humano de 5 a 10 segundos proporcional a la longitud del mensaje
--      (descontando el tiempo que ARIA ya tardó en responder para evitar esperas excesivas).
--   3. Retardo de al menos 3 segundos (3.2s) entre mensajes cuando ARIA envía
--      múltiples burbujas (varias fotos de arreglos, botones interactivos o texto largo).
--   Nota: Los mensajes enviados manualmente por asesoras humanas conservan
--   envío inmediato (`p_modo_humano = false` por defecto).
-- ============================================================================

create or replace function comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
  p_negocio text,
  p_inbound_message_id text,
  p_linea_whatsapp_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_msg_id text := nullif(btrim(coalesce(p_inbound_message_id, '')), '');
  v_api_key text;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_status integer;
begin
  if v_msg_id is null then
    return false;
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

  if v_linea.lwa_id is not null and v_linea.lwa_ycloud_api_secreto_id is not null then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_linea.lwa_ycloud_api_secreto_id;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' then
    select d.decrypted_secret into v_api_key
    from comun_configuracion.cfg_aria a
    left join vault.decrypted_secrets d on d.id = a.ari_ycloud_api_secreto_id
    where a.ari_negocio = v_negocio
      and a.ari_eliminado_en is null
    limit 1;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' then
    return false;
  end if;

  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '5');
    perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '3');
    select h.status into v_status
    from extensions.http((
      'POST',
      'https://api.ycloud.com/v2/whatsapp/inboundMessages/' || v_msg_id || '/typing',
      array[extensions.http_header('X-API-Key', v_api_key)],
      'application/json',
      '{}'
    )::extensions.http_request) as h;
    return coalesce(v_status, 0) between 200 and 299;
  exception when others then
    return false;
  end;
end;
$$;

drop function if exists comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(text, text, text, text, text, text, uuid);

create or replace function comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
  p_negocio text,
  p_destino text,
  p_texto text,
  p_imagen_url text default null,
  p_documento_url text default null,
  p_documento_nombre text default null,
  p_linea_whatsapp_id uuid default null,
  p_modo_humano boolean default false,
  p_inbound_message_id text default null,
  p_tiempo_transcurrido_seg numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_api_key text;
  v_emisor text;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_destino_e164 text := comun_agentes.agc_fn_normalizar_telefono_e164(p_destino);
  v_img_url text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_doc_url text := nullif(btrim(coalesce(p_documento_url, '')), '');
  v_doc_nombre text := coalesce(nullif(btrim(coalesce(p_documento_nombre, '')), ''), 'documento.pdf');
  v_texto_limpio text := btrim(coalesce(p_texto, ''));
  v_botones_raw text;
  v_botones_arr jsonb := '[]'::jsonb;
  v_btn_txt text;
  v_btn_idx integer := 0;
  v_imgs_encontradas text[];
  v_partes text[];
  v_idx integer;
  v_caption_parte text;
  v_texto_intro text;
  v_cuerpo jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_objetivo_seg numeric := 0;
  v_espera_restante numeric := 0;
  v_pausa_entre_mensajes constant numeric := 3.2;
begin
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

  -- 1. Extraer botones interactivos `[BOTONES: Opción 1 | Opción 2 | Opción 3]`
  v_botones_raw := substring(v_texto_limpio from '\[\s*BOTONES\s*:\s*([^\]]+)\]');
  if v_botones_raw is not null and btrim(v_botones_raw) <> '' then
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
    v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'));
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '25');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '8');

  -- 1.5. Ritmo humano de escritura (5 a 10 segundos proporcional a longitud del mensaje)
  if coalesce(p_modo_humano, false) then
    v_objetivo_seg := least(10.0, greatest(5.0, 5.0 + (char_length(v_texto_limpio)::numeric / 65.0)));
    v_espera_restante := greatest(0.0, v_objetivo_seg - greatest(0.0, coalesce(p_tiempo_transcurrido_seg, 0)));
    if v_espera_restante >= 0.5 then
      perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
        v_negocio,
        p_inbound_message_id,
        p_linea_whatsapp_id
      );
      perform pg_sleep(v_espera_restante::double precision);
    end if;
  end if;

  -- 2. Si NO hay documento/imagen explícita pero el texto trae MÚLTIPLES imágenes markdown (2..4 opciones),
  --    despachar 1 mensaje de imagen por cada opción con pausa humana >= 3s entre mensajes.
  if v_img_url is null and v_doc_url is null then
    select coalesce(array_agg(m[1]), array[]::text[])
    into v_imgs_encontradas
    from regexp_matches(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    if coalesce(array_length(v_imgs_encontradas, 1), 0) >= 2 then
      v_partes := regexp_split_to_array(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)\s]+\s*\)');
      v_texto_intro := btrim(coalesce(v_partes[1], ''));

      for v_idx in 1..least(array_length(v_imgs_encontradas, 1), 4) loop
        -- Pausa humana de al menos 3 segundos + "escribiendo..." entre cada mensaje consecutivo
        if v_idx > 1 and coalesce(p_modo_humano, false) then
          perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
            v_negocio,
            p_inbound_message_id,
            p_linea_whatsapp_id
          );
          perform pg_sleep(v_pausa_entre_mensajes::double precision);
        end if;

        v_caption_parte := btrim(coalesce(v_partes[v_idx + 1], ''));
        if v_idx = 1 and v_texto_intro <> '' then
          v_caption_parte := btrim(v_texto_intro || E'\n\n' || v_caption_parte);
        end if;
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));

        v_cuerpo := jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'image',
          'image', jsonb_strip_nulls(jsonb_build_object(
            'link', v_imgs_encontradas[v_idx],
            'caption', case when v_caption_parte <> '' then left(v_caption_parte, 1020) else null end
          ))
        );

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
        exception when others then
          null;
        end;
      end loop;

      -- Si además había botones al final, enviar el bloque interactivo tras pausa humana >= 3s
      if jsonb_array_length(v_botones_arr) > 0 then
        if coalesce(p_modo_humano, false) then
          perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
            v_negocio,
            p_inbound_message_id,
            p_linea_whatsapp_id
          );
          perform pg_sleep(v_pausa_entre_mensajes::double precision);
        end if;

        v_cuerpo := jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'interactive',
          'interactive', jsonb_build_object(
            'type', 'button',
            'body', jsonb_build_object('text', '¿Cuál opción prefiere?'),
            'action', jsonb_build_object('buttons', v_botones_arr)
          )
        );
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
        exception when others then
          null;
        end;
      end if;

      begin
        v_json := v_content::jsonb;
      exception when others then
        v_json := null;
      end;

      return jsonb_build_object(
        'ok', true,
        'idExterno', coalesce(v_json->>'wamid', v_json->>'id'),
        'ycloudId', v_json->>'id',
        'estado', coalesce(v_json->>'status', 'sent'),
        'emisor', v_emisor,
        'imagenesEnviadas', least(array_length(v_imgs_encontradas, 1), 4)
      );
    end if;

    v_img_url := v_imgs_encontradas[1];
  end if;

  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)]+\)', '', 'g'));
  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));

  if v_doc_url is not null and v_doc_url ~* '^https?://' then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'document',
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
      'image', jsonb_strip_nulls(jsonb_build_object(
        'link', v_img_url,
        'caption', case when v_texto_limpio <> '' then left(v_texto_limpio, 1020) else null end
      ))
    );
  elsif jsonb_array_length(v_botones_arr) > 0 then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'interactive',
      'interactive', jsonb_build_object(
        'type', 'button',
        'body', jsonb_build_object(
          'text', left(coalesce(nullif(v_texto_limpio, ''), 'Seleccione una opción:'), 1020)
        ),
        'action', jsonb_build_object(
          'buttons', v_botones_arr
        )
      )
    );
  else
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'text',
      'text', jsonb_build_object(
        'body', left(coalesce(nullif(v_texto_limpio, ''), p_texto, 'Mensaje'), 4000),
        'preview_url', true
      )
    );
  end if;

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

  -- Si además se envía un segundo mensaje con el resto del texto (> 1020 chars) o botones tras imagen única,
  -- esperar al menos 3 segundos con indicador "escribiendo..."
  if (v_img_url is not null or v_doc_url is not null) and char_length(v_texto_limpio) > 1020 then
    if coalesce(p_modo_humano, false) then
      perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
        v_negocio,
        p_inbound_message_id,
        p_linea_whatsapp_id
      );
      perform pg_sleep(v_pausa_entre_mensajes::double precision);
    end if;

    begin
      perform extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'text',
          'text', jsonb_build_object(
            'body', substring(v_texto_limpio from 1021 for 3000),
            'preview_url', true
          )
        )::text
      )::extensions.http_request);
    exception when others then
      null;
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'idExterno', coalesce(v_json->>'wamid', v_json->>'id'),
    'ycloudId', v_json->>'id',
    'estado', coalesce(v_json->>'status', 'sent'),
    'emisor', v_emisor
  );
end;
$$;

drop function if exists comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text);

create or replace function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(
  p_token text,
  p_conversacion_id uuid,
  p_prompt text,
  p_imagen_url text default null,
  p_inbound_message_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_base_url text;
  v_agente_id text;
  v_api_key text;
  v_cuerpo_aria jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_respuesta text;
  v_run_id text;
  v_escala boolean := false;
  v_envio_wa jsonb;
  v_tiene_img boolean := false;
  v_msg_bot comun_agentes.agc_mensaje;
  v_inicio_ts timestamptz := clock_timestamp();
  v_transcurrido_seg numeric := 0;
  v_respuestas_previas integer := 0;
  v_hora_ec integer := 0;
  v_saludo_ec text := 'buenos días';
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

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

  if v_cnv.cnv_linea_whatsapp_id is not null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_id = v_cnv.cnv_linea_whatsapp_id
      and lwa_eliminado_en is null;
  end if;

  -- Activar indicador nativo "escribiendo..." en WhatsApp de inmediato mientras ARIA elabora la respuesta
  perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
    v_negocio,
    p_inbound_message_id,
    v_cnv.cnv_linea_whatsapp_id
  );

  v_base_url := regexp_replace(btrim(coalesce(v_aria.ari_base_url, 'https://aria.midomo.site')), '/+$', '');
  v_agente_id := coalesce(
    nullif(btrim(coalesce(v_linea.lwa_agente_ia_id, '')), ''),
    nullif(btrim(coalesce(v_aria.ari_detalle_aria->>'whatsapp_agente_id', '')), ''),
    nullif(btrim(coalesce(v_aria.ari_agente_id, '')), '')
  );

  if v_aria.ari_whatsapp_agente_secreto_id is not null then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_whatsapp_agente_secreto_id;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_secreto_id;
  end if;

  if v_agente_id is null or v_api_key is null or btrim(v_api_key) = '' then
    return jsonb_build_object('ok', false, 'error', 'Faltan credenciales del agente ARIA en Vault (/panel/aria).');
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '45');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '10');

  -- Usar `v_cnv.cnv_id` (UUID único de este hilo) para que al eliminar un chat y volver a escribir
  -- el cliente, ARIA inicie una memoria limpia sin arrastrar el historial del chat borrado.
  v_cuerpo_aria := jsonb_strip_nulls(jsonb_build_object(
    'prompt', left(btrim(coalesce(p_prompt, '')), 3800),
    'conversation_id', 'wa-' || v_cnv.cnv_id::text,
    'image_urls', case when p_imagen_url is not null and btrim(p_imagen_url) <> '' then jsonb_build_array(btrim(p_imagen_url)) else null end
  ));

  begin
    select h.status, h.content
    into v_status, v_content
    from extensions.http((
      'POST',
      v_base_url || '/v1/agents/' || v_agente_id || '/invoke',
      array[extensions.http_header('Authorization', 'Bearer ' || v_api_key)],
      'application/json',
      v_cuerpo_aria::text
    )::extensions.http_request) as h;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'Error invocando ARIA (' || sqlerrm || ')');
  end;

  begin
    v_json := v_content::jsonb;
  exception when others then
    v_json := null;
  end;

  if v_status < 200 or v_status >= 300 then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_json->>'detail', v_json->>'error', 'ARIA respondió HTTP ' || coalesce(v_status::text, '?'))
    );
  end if;

  v_respuesta := btrim(coalesce(v_json->>'response', v_json->>'detail', ''));
  v_run_id := v_json->>'run_id';

  if v_respuesta = '' then
    return jsonb_build_object('ok', false, 'error', 'ARIA devolvió respuesta vacía.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  v_escala := (v_respuesta ~* '(te comunico ahora mismo con una de nuestras asesoras|transferir con una asesora|\[ESCALAR_HUMANO\])');
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[ESCALAR_HUMANO\]', '', 'gi'));

  -- Garantizar saludo cordial según hora de Ecuador en la primera respuesta de un chat nuevo o reiniciado
  select count(*) into v_respuestas_previas
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  if v_respuestas_previas = 0
     and v_respuesta !~* '^(¡?\s*hola|buen[oa]s\s+(d[ií]as|tardes|noches)|saludos)' then
    v_hora_ec := extract(hour from (now() at time zone 'America/Guayaquil'))::integer;
    v_saludo_ec := case
      when v_hora_ec >= 5 and v_hora_ec < 12 then 'buenos días'
      when v_hora_ec >= 12 and v_hora_ec < 19 then 'buenas tardes'
      else 'buenas noches'
    end;
    v_respuesta := '¡Hola, ' || v_saludo_ec || '! Soy Carolina de Tinkay Floristería en Quito 🌿' || E'\n\n' || v_respuesta;
  end if;

  v_transcurrido_seg := greatest(0.0, extract(epoch from (clock_timestamp() - v_inicio_ts)));

  v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
    v_respuesta,
    null,
    null,
    null,
    v_cnv.cnv_linea_whatsapp_id,
    true,
    p_inbound_message_id,
    v_transcurrido_seg
  );

  v_tiene_img := (
    coalesce((v_envio_wa->>'imagenesEnviadas')::integer, 0) > 0
    or v_respuesta ~ '!\s*\[[^\]]*\]\s*\(\s*https?://'
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    v_respuesta, case when v_tiene_img then 'IMAGEN' else 'TEXTO' end,
    v_envio_wa->>'idExterno',
    case when coalesce((v_envio_wa->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'run_id', v_run_id,
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio_wa->>'emisor',
      'imagenes_urls', v_envio_wa->'imagenesUrls',
      'error_whatsapp', case when not coalesce((v_envio_wa->>'ok')::boolean, false) then v_envio_wa->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = case when v_escala then 'ESCALADO_HUMANO' else cnv_estado_atencion end,
         cnv_motivo_escalamiento = case when v_escala then 'Mía solicitó transferencia a asesora humana' else cnv_motivo_escalamiento end,
         cnv_ultimo_mensaje_texto = left(v_respuesta, 280),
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
    'respuestaAria', v_respuesta,
    'imagenesUrls', coalesce(v_envio_wa->'imagenesUrls', '[]'::jsonb),
    'autorNombre', v_msg_bot.msg_autor_nombre,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'visibilidad', v_cnv.cnv_visibilidad,
    'titularPrivadoId', v_cnv.cnv_titular_privado_id
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text) to anon, authenticated, service_role;
