-- ============================================================================
-- Migración: 20261210000002_ycloud_separar_cierre_catalogo_de_tercera_foto.sql
-- Propósito:
--   1. Garantizar que el bloque de cierre tras mostrar productos en WhatsApp
--      (ej. "Le comparto nuestro catálogo web en el enlace 🔗👉🏼 https://www.tinkay.net/?buscar=...
--      \n\nQuedo pendiente a cualquier consulta") SIEMPRE se envíe como un
--      mensaje independiente (4to mensaje tras las 3 fotos) y NUNCA quede pegado
--      en el caption de la 3ra foto (ni de una tarjeta de producto única).
--   2. Corrige el bucle de extracción de cierre que se detenía al encontrar
--      "Quedo pendiente a cualquier consulta" al final del texto y dejaba tanto
--      el enlace del catálogo como el cierre dentro de la última foto.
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
  v_lineas text[];
  v_ultimo_parrafo text;
  v_patron_cierre constant text := '(tinkay\.net|tinkay-web\.vercel\.app|ver m[aá]s|m[aá]s opciones|cat[aá]logo|visitar nuestra web|quedo pendiente|quedo atent[oa]|cualquier consulta|cualquier duda|a las [oó]rdenes|le comparto|te comparto|aqu[ií] puede ver|¿cu[aá]l|¿le gustar[ií]a|¿te gustar[ií]a|¿le interesa|¿te interesa|¿desea|¿para cu[aá]ndo|¿algun[oa])';
  v_ya_envio_alguno boolean := false;
  v_cuerpo jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_json_step jsonb;
  v_step_wamid text;
  v_mensajes_enviados jsonb := '[]'::jsonb;
  v_imgs_enviadas_urls jsonb := '[]'::jsonb;
  v_precio_match text[];
  v_precio_num text;
  v_precio_etq text;
  v_prod_nombre text;
  v_btn_prod_id text;
  v_btn_prod_titulo text;
  v_es_tarjeta_producto boolean := false;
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
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'texto', left(v_texto_intro, 260)
                ))
              );
            end if;
          exception when others then
            null;
          end;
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
          -- Separar párrafos de cierre (catálogo web, "Quedo pendiente...", preguntas)
          -- para que la última foto muestre SOLO el producto y sus botones
          v_parrafos := regexp_split_to_array(v_caption_parte, '\r?\n\s*\r?\n');
          while coalesce(array_length(v_parrafos, 1), 0) >= 2 loop
            v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
            if v_ultimo_parrafo = ''
              or v_ultimo_parrafo ~* v_patron_cierre
              or (
                v_parrafos[1] ~ '\$\s*\d+'
                and v_ultimo_parrafo !~ '\$\s*\d+'
              )
            then
              if v_ultimo_parrafo <> '' then
                v_texto_cierre := case
                  when v_texto_cierre = '' then v_ultimo_parrafo
                  else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
                end;
              end if;
              v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
            else
              exit;
            end if;
          end loop;
          v_caption_parte := btrim(array_to_string(v_parrafos, E'\n\n'));

          -- También separar líneas de cierre pegadas con salto simple (\n) tras la descripción del producto
          v_lineas := regexp_split_to_array(v_caption_parte, '\r?\n');
          while coalesce(array_length(v_lineas, 1), 0) >= 2 loop
            v_ultimo_parrafo := btrim(v_lineas[array_length(v_lineas, 1)]);
            if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
              if v_ultimo_parrafo <> '' then
                v_texto_cierre := case
                  when v_texto_cierre = '' then v_ultimo_parrafo
                  else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
                end;
              end if;
              v_lineas := v_lineas[1:(array_length(v_lineas, 1) - 1)];
            else
              exit;
            end if;
          end loop;
          v_caption_parte := btrim(array_to_string(v_lineas, E'\n'));
        end if;

        -- Si la imagen de producto tiene precio ($XX), enviarla como tarjeta interactiva con botón "Comprar $XX"
        v_precio_match := regexp_match(v_caption_parte, '\$\s*(\d+(?:[.,]\d{1,2})?)');
        v_es_tarjeta_producto := (
          v_precio_match is not null
          and v_caption_parte <> ''
          and v_caption_parte !~* '(deuna|transferencia|cuenta corriente|cuenta de ahorros|pichincha|guayaquil|produbanco|comprobante|link de pago)'
          and v_imgs_encontradas[v_idx] !~* '(deuna|qr)'
        );
        v_btn_prod_id := null;
        v_btn_prod_titulo := null;

        if v_es_tarjeta_producto then
          v_precio_num := replace(v_precio_match[1], ',', '.');
          v_precio_etq := regexp_replace(v_precio_num, '\.00$', '');
          v_prod_nombre := btrim(regexp_replace(
            regexp_replace(split_part(v_caption_parte, '$', 1), '[\r\n]+', ' ', 'g'),
            '[*,—–\-:;\s]+$', '', 'g'
          ));
          v_prod_nombre := btrim(regexp_replace(v_prod_nombre, '\*', '', 'g'));
          v_prod_nombre := left(coalesce(nullif(v_prod_nombre, ''), 'Arreglo Floral'), 110);
          v_btn_prod_id := left('sel_prod::' || v_prod_nombre || '::' || v_precio_num, 200);
          v_btn_prod_titulo := left('👆Comprar $' || v_precio_etq, 20);

          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'interactive',
            'interactive', jsonb_build_object(
              'type', 'button',
              'header', jsonb_build_object(
                'type', 'image',
                'image', jsonb_build_object('link', v_imgs_encontradas[v_idx])
              ),
              'body', jsonb_build_object(
                'text', left(
                  coalesce(
                    nullif(
                      btrim(regexp_replace(
                        regexp_replace(
                          v_caption_parte,
                          '(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?',
                          '',
                          'gi'
                        ),
                        '[,;:\-—–\.\s]+$', '', 'g'
                      )),
                      ''
                    ),
                    v_prod_nombre
                  ),
                  1020
                )
              ),
              'action', jsonb_build_object(
                'buttons', jsonb_build_array(
                  jsonb_build_object(
                    'type', 'reply',
                    'reply', jsonb_build_object(
                      'id', v_btn_prod_id,
                      'title', v_btn_prod_titulo
                    )
                  ),
                  jsonb_build_object(
                    'type', 'reply',
                    'reply', jsonb_build_object(
                      'id', left('info_prod::' || v_prod_nombre || '::' || v_precio_num, 200),
                      'title', 'Más información'
                    )
                  )
                )
              )
            )
          );
        else
          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'image',
            'image', jsonb_strip_nulls(jsonb_build_object(
              'link', v_imgs_encontradas[v_idx],
              'caption', case when v_caption_parte <> '' then left(v_caption_parte, 1020) else null end
            ))
          );
        end if;

        v_status := null;
        v_content := null;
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

          -- Fallback automático a imagen estándar si Meta/YCloud rechazara el header interactivo
          if v_es_tarjeta_producto and (v_status is null or v_status < 200 or v_status >= 300) then
            v_cuerpo := jsonb_build_object(
              'from', v_emisor,
              'to', v_destino_e164,
              'type', 'image',
              'image', jsonb_strip_nulls(jsonb_build_object(
                'link', v_imgs_encontradas[v_idx],
                'caption', case when v_caption_parte <> '' then left(v_caption_parte, 1020) else null end
              ))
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

          v_ya_envio_alguno := true;
          v_imgs_enviadas_urls := v_imgs_enviadas_urls || jsonb_build_array(v_imgs_encontradas[v_idx]);
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'caption', nullif(left(v_caption_parte, 260), ''),
                  'imagenUrl', v_imgs_encontradas[v_idx],
                  'buttonId', v_btn_prod_id
                ))
              );
            end if;
          exception when others then
            null;
          end;
        exception when others then
          null;
        end;
      end loop;

      if v_texto_cierre = '' and array_length(v_partes, 1) > (v_total_imgs + 1) then
        v_ultimo_parrafo := btrim(coalesce(v_partes[array_length(v_partes, 1)], ''));
        v_parrafos := regexp_split_to_array(v_ultimo_parrafo, '\r?\n\s*\r?\n');
        while coalesce(array_length(v_parrafos, 1), 0) >= 1 loop
          v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
          if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
            if v_ultimo_parrafo <> '' then
              v_texto_cierre := case
                when v_texto_cierre = '' then v_ultimo_parrafo
                else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
              end;
            end if;
            v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
          else
            exit;
          end if;
        end loop;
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
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'texto', left(v_texto_cierre, 260)
                ))
              );
            end if;
          exception when others then
            null;
          end;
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
        'imagenesEnviadas', v_total_imgs,
        'imagenesUrls', v_imgs_enviadas_urls,
        'mensajesEnviados', v_mensajes_enviados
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
    v_precio_match := regexp_match(v_texto_limpio, '\$\s*(\d+(?:[.,]\d{1,2})?)');
    v_es_tarjeta_producto := (
      jsonb_array_length(v_botones_arr) = 0
      and v_precio_match is not null
      and v_texto_limpio <> ''
      and v_texto_limpio !~* '(deuna|transferencia|cuenta corriente|cuenta de ahorros|pichincha|guayaquil|produbanco|comprobante|link de pago)'
      and v_img_url !~* '(deuna|qr)'
    );
    v_btn_prod_id := null;
    v_btn_prod_titulo := null;

    if v_es_tarjeta_producto then
      -- Separar párrafos o líneas de cierre (catálogo web / "Quedo pendiente...") de una tarjeta de producto única
      v_parrafos := regexp_split_to_array(v_texto_limpio, '\r?\n\s*\r?\n');
      while coalesce(array_length(v_parrafos, 1), 0) >= 2 loop
        v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
        if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
          if v_ultimo_parrafo <> '' then
            v_texto_cierre := case
              when v_texto_cierre = '' then v_ultimo_parrafo
              else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
            end;
          end if;
          v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
        else
          exit;
        end if;
      end loop;
      v_texto_limpio := btrim(array_to_string(v_parrafos, E'\n\n'));

      v_lineas := regexp_split_to_array(v_texto_limpio, '\r?\n');
      while coalesce(array_length(v_lineas, 1), 0) >= 2 loop
        v_ultimo_parrafo := btrim(v_lineas[array_length(v_lineas, 1)]);
        if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
          if v_ultimo_parrafo <> '' then
            v_texto_cierre := case
              when v_texto_cierre = '' then v_ultimo_parrafo
              else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
            end;
          end if;
          v_lineas := v_lineas[1:(array_length(v_lineas, 1) - 1)];
        else
          exit;
        end if;
      end loop;
      v_texto_limpio := btrim(array_to_string(v_lineas, E'\n'));

      if char_length(v_texto_limpio) <= 1020 then
        v_precio_num := replace(v_precio_match[1], ',', '.');
        v_precio_etq := regexp_replace(v_precio_num, '\.00$', '');
        v_prod_nombre := btrim(regexp_replace(
          regexp_replace(split_part(v_texto_limpio, '$', 1), '[\r\n]+', ' ', 'g'),
          '[*,—–\-:;\s]+$', '', 'g'
        ));
        v_prod_nombre := btrim(regexp_replace(v_prod_nombre, '\*', '', 'g'));
        v_prod_nombre := left(coalesce(nullif(v_prod_nombre, ''), 'Arreglo Floral'), 110);
        v_btn_prod_id := left('sel_prod::' || v_prod_nombre || '::' || v_precio_num, 200);
        v_btn_prod_titulo := left('👆Comprar $' || v_precio_etq, 20);

        v_cuerpo := jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'interactive',
          'interactive', jsonb_build_object(
            'type', 'button',
            'header', jsonb_build_object(
              'type', 'image',
              'image', jsonb_build_object('link', v_img_url)
            ),
            'body', jsonb_build_object(
              'text', left(
                coalesce(
                  nullif(
                    btrim(regexp_replace(
                      regexp_replace(
                        v_texto_limpio,
                        '(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?',
                        '',
                        'gi'
                      ),
                      '[,;:\-—–\.\s]+$', '', 'g'
                    )),
                    ''
                  ),
                  v_prod_nombre
                ),
                1020
              )
            ),
            'action', jsonb_build_object(
              'buttons', jsonb_build_array(
                jsonb_build_object(
                  'type', 'reply',
                  'reply', jsonb_build_object(
                    'id', v_btn_prod_id,
                    'title', v_btn_prod_titulo
                  )
                ),
                jsonb_build_object(
                  'type', 'reply',
                  'reply', jsonb_build_object(
                    'id', left('info_prod::' || v_prod_nombre || '::' || v_precio_num, 200),
                    'title', 'Más información'
                  )
                )
              )
            )
          )
        );
      else
        v_es_tarjeta_producto := false;
      end if;
    end if;

    if not v_es_tarjeta_producto then
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'image',
        'image', jsonb_strip_nulls(jsonb_build_object(
          'link', v_img_url,
          'caption', case when v_texto_limpio <> '' then left(v_texto_limpio, 1020) else null end
        ))
      );
    end if;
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

    if v_es_tarjeta_producto and v_img_url is not null and (v_status is null or v_status < 200 or v_status >= 300) then
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'image',
        'image', jsonb_strip_nulls(jsonb_build_object(
          'link', v_img_url,
          'caption', case when v_texto_limpio <> '' then left(v_texto_limpio, 1020) else null end
        ))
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
        'imagenUrl', v_img_url,
        'buttonId', v_btn_prod_id
      ))
    );
  end if;

  if v_texto_cierre <> '' then
    if coalesce(p_modo_humano, false) then
      perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
        v_negocio,
        p_inbound_message_id,
        p_linea_whatsapp_id
      );
      perform pg_sleep(v_pausa_entre_mensajes::double precision);
    end if;

    begin
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'text',
          'text', jsonb_build_object(
            'body', left(v_texto_cierre, 4000),
            'preview_url', true
          )
        )::text
      )::extensions.http_request) as h;
      begin
        v_json_step := v_content::jsonb;
        v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id', v_step_wamid);
        if (v_json_step->>'wamid') is not null or (v_json_step->>'id') is not null then
          v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
            jsonb_strip_nulls(jsonb_build_object(
              'wamid', v_json_step->>'wamid',
              'ycloudId', v_json_step->>'id',
              'texto', left(v_texto_cierre, 260)
            ))
          );
        end if;
      exception when others then
        null;
      end;
    exception when others then
      null;
    end;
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
    'idExterno', v_step_wamid,
    'ycloudId', v_json->>'id',
    'estado', coalesce(v_json->>'status', 'sent'),
    'emisor', v_emisor,
    'imagenesEnviadas', case when v_img_url is not null then 1 else 0 end,
    'imagenesUrls', case when v_img_url is not null then jsonb_build_array(v_img_url) else '[]'::jsonb end,
    'mensajesEnviados', v_mensajes_enviados
  );
end;
$$;
