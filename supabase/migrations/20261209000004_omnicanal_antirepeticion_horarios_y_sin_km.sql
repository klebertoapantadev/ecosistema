-- ============================================================================
-- Migración: 20261209000004_omnicanal_antirepeticion_horarios_y_sin_km.sql
-- Descripción:
--   Migración consolidada e idempotente (reemplaza 20261209000001..000003):
--   1. `com_fn_omnicanal_eliminar_conversacion`: limpia `datos_venta`, resetea
--      contadores e incrementa `reinicio_sesion_aria`.
--   2. `com_fn_interno_despachar_whatsapp_ycloud_linea`:
--      - Limpia líneas duplicadas `a)/b)/c)` y saltos de línea vacíos junto a `[BOTONES: ...]`.
--      - Elimina URLs individuales `/producto/...` en captions de productos.
--      - Mantiene despacho estructurado M1 -> máx. 3 productos -> M_final + ritmo humano.
--   3. `com_fn_omnicanal_responder_whatsapp_con_aria`:
--      - Sesión limpia `-r{reinicio}` y límite de prompt 7500 chars.
--      - Saludo cordial obligatorio según hora de Ecuador cuando `v_respuestas_previas = 0`.
--      - Elimina URLs individuales `/producto/...` y bloquea repetición del link de tienda
--        (`?buscar=` / `/categoria/`) si ya se compartió una vez en este chat.
--      - Anti-repetición en servidor: si ARIA genera el mismo menú de botones (ej. rangos
--        horarios repetidos) o el mismo texto que una de sus últimas 4 respuestas activas,
--        bloquea el envío duplicado, guarda `alertaAtencionHumana` en `datos_venta` y crea
--        nota interna para que un humano revise el chat.
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_eliminar_conversacion(
  p_negocio text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_actor text;
  v_conv record;
  v_ahora timestamptz := now();
  v_msgs_eliminados integer := 0;
begin
  if not comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio) then
    return jsonb_build_object(
      'ok', false,
      'error', 'Permiso denegado: solo un Administrador de la aplicación puede eliminar conversaciones.'
    );
  end if;

  select *
    into v_conv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_canal <> 'interno'
     and cnv_eliminado_en is null;

  if not found then
    return jsonb_build_object(
      'ok', false,
      'error', 'La conversación ya fue eliminada o no existe.'
    );
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Administrador')
    into v_actor
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  update comun_agentes.agc_conversacion_etiqueta
     set cet_eliminado_en = v_ahora
   where cet_conversacion_id = p_conversacion_id
     and cet_eliminado_en is null;

  update comun_agentes.agc_mensaje
     set msg_eliminado_en = v_ahora,
         msg_actualizado_en = v_ahora
   where msg_conversacion_id = p_conversacion_id
     and msg_eliminado_en is null;

  get diagnostics v_msgs_eliminados = row_count;

  update comun_agentes.agc_conversacion
     set cnv_eliminado_en = v_ahora,
         cnv_actualizado_en = v_ahora,
         cnv_no_leidos_asesora = 0,
         cnv_mensajes_cliente_conteo = 0,
         cnv_mensajes_ia_conteo = 0,
         cnv_mensajes_humano_conteo = 0,
         cnv_recordatorio_en = null,
         cnv_recordatorio_nota = null,
         cnv_detalle_conversacion = (coalesce(cnv_detalle_conversacion, '{}'::jsonb) - 'datos_venta') || jsonb_build_object(
           'reinicio_sesion_aria',
           coalesce((cnv_detalle_conversacion->>'reinicio_sesion_aria')::integer, 0) + 1,
           'eliminacion_admin', jsonb_build_object(
             'eliminadoEn', v_ahora,
             'eliminadoPorId', v_uid,
             'eliminadoPorNombre', v_actor,
             'mensajesEliminados', v_msgs_eliminados
           )
         )
   where cnv_id = p_conversacion_id;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', p_conversacion_id,
    'remitenteNombre', v_conv.cnv_remitente_nombre,
    'mensajesEliminados', v_msgs_eliminados
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_eliminar_conversacion(text, uuid) from public;
grant execute on function comun_comercio.com_fn_omnicanal_eliminar_conversacion(text, uuid) to authenticated;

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
  v_texto_sin_botones text;
  v_botones_raw text;
  v_botones_arr jsonb := '[]'::jsonb;
  v_btn_txt text;
  v_btn_idx integer := 0;
  v_letra_btn text;
  v_match_label text[];
  v_label_resuelto text;
  v_imgs_encontradas text[];
  v_partes text[];
  v_total_imgs integer := 0;
  v_idx integer;
  v_caption_parte text;
  v_texto_intro text;
  v_texto_cierre text := '';
  v_parrafos text[];
  v_ultimo_parrafo text;
  v_ya_envio_alguno boolean := false;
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

  -- 1. Extraer botones interactivos `[BOTONES: Opción 1 | Opción 2 | Opción 3]` sin duplicar texto ni dejar huecos
  v_botones_raw := substring(v_texto_limpio from '\[\s*BOTONES\s*:\s*([^\]]+)\]');
  if v_botones_raw is not null and btrim(v_botones_raw) <> '' then
    v_texto_sin_botones := btrim(regexp_replace(v_texto_limpio, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'));

    for v_btn_txt in
      select btrim(x) from unnest(string_to_array(v_botones_raw, '|')) as x
    loop
      if v_btn_txt <> '' and v_btn_idx < 3 then
        v_btn_idx := v_btn_idx + 1;
        v_label_resuelto := v_btn_txt;

        v_letra_btn := upper(substring(v_btn_txt from '^(?:[Rr]ango|[Oo]pci[oó]n)\s*([ABCabc])$'));
        if v_letra_btn is not null and v_letra_btn <> '' then
          v_match_label := regexp_match(v_texto_sin_botones, '^\s*' || v_letra_btn || '\)\s*([^\r\n]+)', 'ni');
          if v_match_label is not null and btrim(coalesce(v_match_label[1], '')) <> '' then
            v_label_resuelto := btrim(v_match_label[1]);
          elsif v_btn_txt ~* '^rango\s*[abc]$' then
            v_label_resuelto := case v_letra_btn
              when 'A' then '9:00am a 1:00pm'
              when 'B' then '1:00pm a 5:00pm'
              when 'C' then '5:00pm a 8:00pm'
              else v_btn_txt
            end;
          end if;
        end if;

        v_botones_arr := v_botones_arr || jsonb_build_array(
          jsonb_build_object(
            'type', 'reply',
            'reply', jsonb_build_object(
              'id', 'btn_' || v_btn_idx::text,
              'title', left(v_label_resuelto, 20)
            )
          )
        );
      end if;
    end loop;

    if jsonb_array_length(v_botones_arr) > 0 and v_texto_sin_botones ~* '(^|\n)\s*[A-Ca-c]\)\s*[^\r\n]+' then
      v_texto_sin_botones := regexp_replace(
        v_texto_sin_botones,
        '^\s*(?:puede\s+elegir|opciones(?:\s+disponibles)?|elija\s+una\s+opci[oó]n)\s*:?\s*\r?\n?',
        '',
        'gni'
      );
      v_texto_sin_botones := regexp_replace(
        v_texto_sin_botones,
        '^\s*[A-Ca-c]\)\s*[^\r\n]*\r?\n?',
        '',
        'gni'
      );
      v_texto_sin_botones := btrim(regexp_replace(v_texto_sin_botones, '(\r?\n){2,}', E'\n', 'g'));
    end if;

    v_texto_limpio := btrim(regexp_replace(v_texto_sin_botones, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '25');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '8');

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

  if v_img_url is null and v_doc_url is null then
    select coalesce(array_agg(m[1]), array[]::text[])
    into v_imgs_encontradas
    from regexp_matches(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    if coalesce(array_length(v_imgs_encontradas, 1), 0) >= 2 then
      v_total_imgs := least(array_length(v_imgs_encontradas, 1), 3);
      v_partes := regexp_split_to_array(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)\s]+\s*\)');

      v_texto_intro := btrim(coalesce(v_partes[1], ''));
      v_texto_intro := btrim(regexp_replace(v_texto_intro, '(\r?\n|\s)+(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));
      v_texto_intro := btrim(regexp_replace(v_texto_intro, '^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));

      if v_texto_intro <> '' then
        v_cuerpo := jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'text',
          'text', jsonb_build_object(
            'body', left(v_texto_intro, 4000),
            'preview_url', false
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
          v_ya_envio_alguno := true;
        exception when others then
          null;
        end;
      end if;

      for v_idx in 1..v_total_imgs loop
        if v_ya_envio_alguno and coalesce(p_modo_humano, false) then
          perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
            v_negocio,
            p_inbound_message_id,
            p_linea_whatsapp_id
          );
          perform pg_sleep(v_pausa_entre_mensajes::double precision);
        end if;

        v_caption_parte := btrim(coalesce(v_partes[v_idx + 1], ''));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(\r?\n|\s)+(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2})\s*\r?\n+', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(\r?\n){3,}', E'\n\n', 'g'));

        if v_idx = v_total_imgs then
          v_parrafos := regexp_split_to_array(v_caption_parte, '\r?\n\s*\r?\n');
          while coalesce(array_length(v_parrafos, 1), 0) >= 2 loop
            v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
            if v_ultimo_parrafo ~* '(tinkay\.net|tinkay-web\.vercel\.app|ver m[aá]s|m[aá]s opciones|cat[aá]logo|visitar nuestra web|¿cu[aá]l|¿le gustar[ií]a|¿te gustar[ií]a|¿le interesa|¿te interesa|¿desea)' then
              v_texto_cierre := case
                when v_texto_cierre = '' then v_ultimo_parrafo
                else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
              end;
              v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
            else
              exit;
            end if;
          end loop;
          v_caption_parte := btrim(array_to_string(v_parrafos, E'\n\n'));
        end if;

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
          v_ya_envio_alguno := true;
        exception when others then
          null;
        end;
      end loop;

      if v_texto_cierre = '' and array_length(v_partes, 1) > (v_total_imgs + 1) then
        v_ultimo_parrafo := btrim(coalesce(v_partes[array_length(v_partes, 1)], ''));
        v_parrafos := regexp_split_to_array(v_ultimo_parrafo, '\r?\n\s*\r?\n');
        if coalesce(array_length(v_parrafos, 1), 0) >= 1 then
          v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
          if v_ultimo_parrafo ~* '(tinkay\.net|tinkay-web\.vercel\.app|ver m[aá]s|m[aá]s opciones|cat[aá]logo|visitar nuestra web|¿cu[aá]l|¿le gustar[ií]a|¿te gustar[ií]a)' then
            v_texto_cierre := v_ultimo_parrafo;
          end if;
        end if;
      end if;

      if jsonb_array_length(v_botones_arr) > 0 or v_texto_cierre <> '' then
        if coalesce(p_modo_humano, false) then
          perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
            v_negocio,
            p_inbound_message_id,
            p_linea_whatsapp_id
          );
          perform pg_sleep(v_pausa_entre_mensajes::double precision);
        end if;

        if jsonb_array_length(v_botones_arr) > 0 then
          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'interactive',
            'interactive', jsonb_build_object(
              'type', 'button',
              'body', jsonb_build_object(
                'text', left(coalesce(nullif(v_texto_cierre, ''), '¿Cuál opción prefiere?'), 1020)
              ),
              'action', jsonb_build_object('buttons', v_botones_arr)
            )
          );
        else
          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'text',
            'text', jsonb_build_object(
              'body', left(v_texto_cierre, 4000),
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
        'imagenesEnviadas', v_total_imgs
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
  v_ya_compartio_link_tienda boolean := false;
  v_botones_nuevos text := null;
  v_texto_norm_nuevo text := '';
  v_imgs_nuevas text[];
  v_es_catalogo_repetido boolean := false;
  v_es_duplicada boolean := false;
  v_tipo_alerta_dup text := 'PREGUNTA_REPETIDA';
  v_motivo_dup text := 'Respuesta repetida bloqueada automáticamente — requiere atención humana.';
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

  v_cuerpo_aria := jsonb_strip_nulls(jsonb_build_object(
    'prompt', left(btrim(coalesce(p_prompt, '')), 7500),
    'conversation_id', 'wa-' || v_cnv.cnv_id::text || '-r' || coalesce(v_cnv.cnv_detalle_conversacion->>'reinicio_sesion_aria', '0'),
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

  -- Si ARIA respondió únicamente [ESCALAR_HUMANO] (sin certeza de cómo continuar), alertar a un humano sin enviar ruido al cliente
  if v_escala and v_respuesta = '' then
    v_tipo_alerta_dup := 'ESCALADO_IA';
    v_motivo_dup := 'ARIA solicitó intervención de un asesor humano para continuar este chat.';

    update comun_agentes.agc_conversacion
       set cnv_estado_atencion = 'ESCALADO_HUMANO',
           cnv_motivo_escalamiento = v_motivo_dup,
           cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
               'alertaAtencionHumana', true,
               'alertaAtencionHumanaTipo', v_tipo_alerta_dup,
               'alertaAtencionHumanaMotivo', v_motivo_dup,
               'alertaAtencionHumanaRevisada', false
             ),
             true
           ),
           cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
      '⚠️ ' || v_motivo_dup, 'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'ALERTA_ESCALADO_IA')
    );

    return jsonb_build_object(
      'ok', true,
      'silenciado', true,
      'alertaAtencionHumana', true,
      'tipoAlerta', v_tipo_alerta_dup,
      'motivoAlerta', v_motivo_dup,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_cnv.cnv_clave_hilo
    );
  end if;

  -- Regla 1: Nunca incluir URL individual por cada producto (`/producto/...`)
  v_respuesta := regexp_replace(v_respuesta, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));

  -- Contar respuestas activas previas y verificar si ya se compartió el link de la tienda una vez en este chat
  select
    count(*),
    coalesce(bool_or(msg_contenido ~* '(tinkay\.net|tinkay-web\.vercel\.app)/(\?buscar=|categoria/|#catalogo)'), false)
  into v_respuestas_previas, v_ya_compartio_link_tienda
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  -- Regla 2: Compartir el link filtrado de la tienda SOLO UNA VEZ en la conversación (eliminando también encabezados huérfanos como "Le comparto más opciones:")
  if v_ya_compartio_link_tienda then
    v_respuesta := regexp_replace(
      v_respuesta,
      '(?:[^\r\n]*(?:le comparto|puede ver|ver m[aá]s|m[aá]s opciones|cat[aá]logo)[^\r\n]*:\s*\r?\n+)?[^\r\n]*https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(?:\?buscar=|categoria/|#catalogo)[^\r\n]*',
      '',
      'gi'
    );
    v_respuesta := regexp_replace(
      v_respuesta,
      '^\s*(?:le comparto(?: tambi[eé]n)? m[aá]s opciones|puede ver m[aá]s opciones)\s*:\s*$',
      '',
      'gni'
    );
    v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  -- Regla 3: Anti-repetición de bot (bloquear reenvío de fotos del catálogo ya enviadas, mismos botones o mismo texto)
  if v_respuestas_previas > 0 then
    select coalesce(array_agg(distinct m[1]), array[]::text[])
    into v_imgs_nuevas
    from regexp_matches(v_respuesta, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1 then
      select exists (
        select 1
        from comun_agentes.agc_mensaje prev_m
        where prev_m.msg_conversacion_id = v_cnv.cnv_id
          and prev_m.msg_eliminado_en is null
          and prev_m.msg_origen = 'BOT_ARIA'
          and exists (
            select 1
            from unnest(v_imgs_nuevas) as img_u
            where position(img_u in prev_m.msg_contenido) > 0
          )
      ) into v_es_catalogo_repetido;
    end if;

    v_botones_nuevos := lower(btrim(coalesce(substring(v_respuesta from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), '')));
    v_texto_norm_nuevo := lower(btrim(regexp_replace(
      regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
      '[^[:alnum:]áéíóúñ]+', ' ', 'g'
    )));

    if v_es_catalogo_repetido then
      v_es_duplicada := true;
      v_tipo_alerta_dup := 'CATALOGO_REPETIDO';
      v_motivo_dup := 'ARIA intentó reenviar catálogo/fotos ya mostradas al cliente — bloqueado automáticamente para que continúe un humano.';
    else
      select exists (
        select 1
        from (
          select msg_contenido
          from comun_agentes.agc_mensaje
          where msg_conversacion_id = v_cnv.cnv_id
            and msg_eliminado_en is null
            and msg_origen = 'BOT_ARIA'
          order by msg_creado_en desc
          limit 4
        ) ult
        where (
          v_botones_nuevos <> ''
          and position('|' in v_botones_nuevos) > 0
          and lower(btrim(coalesce(substring(ult.msg_contenido from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), ''))) = v_botones_nuevos
        )
        or (
          char_length(v_texto_norm_nuevo) >= 18
          and lower(btrim(regexp_replace(
            regexp_replace(ult.msg_contenido, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
            '[^[:alnum:]áéíóúñ]+', ' ', 'g'
          ))) = v_texto_norm_nuevo
        )
      ) into v_es_duplicada;
    end if;

    if v_es_duplicada then
      update comun_agentes.agc_conversacion
         set cnv_detalle_conversacion = jsonb_set(
               coalesce(cnv_detalle_conversacion, '{}'::jsonb),
               '{datos_venta}',
               coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
                 'alertaAtencionHumana', true,
                 'alertaAtencionHumanaTipo', v_tipo_alerta_dup,
                 'alertaAtencionHumanaMotivo', v_motivo_dup,
                 'alertaAtencionHumanaRevisada', false
               ),
               true
             ),
             cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
             cnv_actualizado_en = now()
       where cnv_id = v_cnv.cnv_id;

      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
        msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
      ) values (
        v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
        case when v_tipo_alerta_dup = 'CATALOGO_REPETIDO' then '🖼️ ' else '🔁 ' end || v_motivo_dup,
        'TEXTO', 'ENTREGADO',
        jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo_alerta_dup, 'bloqueado_por', 'sql_antirepeticion')
      );

      return jsonb_build_object(
        'ok', true,
        'silenciado', true,
        'alertaAtencionHumana', true,
        'tipoAlerta', v_tipo_alerta_dup,
        'motivoAlerta', v_motivo_dup,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_cnv.cnv_clave_hilo
      );
    end if;
  end if;

  -- Regla 4: Garantizar saludo cordial según hora de Ecuador en la primera respuesta vigente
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
