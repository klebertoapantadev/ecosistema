-- ============================================================================
-- Migración: 20261209000001_ycloud_despacho_estructurado_productos_y_cierre.sql
-- Descripción:
--   Mejora el despacho multi-producto en `com_fn_interno_despachar_whatsapp_ycloud_linea`:
--   1. M1 separado: envía la introducción ("Le muestro algunas opciones...") como
--      mensaje de texto independiente ANTES de las fotos (en lugar de pegarla a Foto 1).
--   2. M2..M4 (MÁXIMO 3 productos): cada foto sale con su texto descriptivo limpio,
--      eliminando números huérfanos ("1.", "2.", "3.") al inicio o final de cada caption.
--   3. M_final separado: extrae el párrafo final de cierre / invitación a la web con
--      filtro (ej. https://www.tinkay.net/?buscar=girasoles) y/o botones interactivos
--      para enviarlo como último mensaje independiente con pausa humana >= 3s.
-- ============================================================================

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

  -- 1. Extraer botones interactivos `[BOTONES: Opción 1 | Opción 2 | Opción 3]`
  --    Si los botones son genéricos ("Rango A", "Opción B") y el texto repite "A) 09:00 - 13:00",
  --    mueve el texto real al botón y limpia la lista duplicada del mensaje.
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
              when 'A' then '09:00 - 13:00'
              when 'B' then '13:00 - 17:00'
              when 'C' then '17:00 - 20:00'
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

    if jsonb_array_length(v_botones_arr) > 0 and v_texto_sin_botones ~* '(^|\n)\s*[A-C]\)\s*[^\r\n]+' then
      v_texto_sin_botones := regexp_replace(
        v_texto_sin_botones,
        '^\s*(?:puede\s+elegir|opciones(?:\s+disponibles)?|elija\s+una\s+opci[oó]n)\s*:?\s*\r?\n?',
        '',
        'gni'
      );
      v_texto_sin_botones := regexp_replace(
        v_texto_sin_botones,
        '^\s*[A-C]\)\s*[^\r\n]*\r?\n?',
        '',
        'gni'
      );
      v_texto_sin_botones := btrim(regexp_replace(v_texto_sin_botones, '(\r?\n){3,}', E'\n\n', 'g'));
    end if;

    v_texto_limpio := v_texto_sin_botones;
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

  -- 2. Si NO hay documento/imagen explícita pero el texto trae MÚLTIPLES imágenes markdown (2..3 productos):
  --    M1 = texto introductorio limpio (separado)
  --    M2..M4 = hasta 3 imágenes, cada una con su descripción limpia (sin "1.", "2.", "3." huérfanos)
  --    M_final = invitación a la web con filtro / cierre y/o botones interactivos
  if v_img_url is null and v_doc_url is null then
    select coalesce(array_agg(m[1]), array[]::text[])
    into v_imgs_encontradas
    from regexp_matches(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    if coalesce(array_length(v_imgs_encontradas, 1), 0) >= 2 then
      v_total_imgs := least(array_length(v_imgs_encontradas, 1), 3);
      v_partes := regexp_split_to_array(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)\s]+\s*\)');

      -- Limpiar texto introductorio (M1): quitar numeración huérfana final ("1.", "1)", "•", "-")
      v_texto_intro := btrim(coalesce(v_partes[1], ''));
      v_texto_intro := btrim(regexp_replace(v_texto_intro, '(\r?\n|\s)+(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));
      v_texto_intro := btrim(regexp_replace(v_texto_intro, '^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));

      -- Enviar M1 (introducción) como mensaje independiente si existe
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

      -- Enviar M2..M4 (máximo 3 productos: imagen + texto descriptivo limpio)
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
        -- Quitar enlaces de documentos inline y numeración huérfana del siguiente ítem ("2.", "3.", "4.")
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(\r?\n|\s)+(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2})\s*\r?\n+', '', 'g'));

        -- En el último producto (tope 3), extraer TODOS los párrafos finales de cierre / invitación web / pregunta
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

      -- Si hubo más de 3 imágenes en la respuesta de ARIA, rescatar el cierre del último bloque real si aún está vacío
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

      -- Enviar M_final (invitación a la web filtrada y/o botones interactivos) tras pausa humana >= 3s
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
