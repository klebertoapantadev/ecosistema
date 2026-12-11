-- ============================================================================
-- Migración: 20261210000009_omnicanal_foto_variante_y_sin_doble_saludo.sql
-- Propósito:
--   1. Resolver automáticamente la foto oficial por variante (`var_detalle_variante->>'portada_url'`)
--      en `com_fn_interno_despachar_whatsapp_ycloud_linea` cuando ARIA envía tarjetas de
--      producto (evita mostrar la foto del XL en una tarjeta de Abanico/Canasta L).
--   2. Enviar "Quedo pendiente a cualquier consulta." directamente dentro del mismo despacho
--      de catálogo (3.2s tras el enlace `?buscar=`), evitando el retraso de 34s y sin crear
--      una segunda fila `BOT_ARIA` que infle `participacion.mensajesIa`.
--   3. Limpiar en `com_fn_omnicanal_responder_whatsapp_con_aria` cualquier saludo o
--      presentación redundante ("¡Hola, buenas noches! Soy Carolina de Tinkay...") cuando
--      ya hubo una respuesta previa en el mismo chat (salvo retorno tras pausa > 3h).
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
  v_img_tarjeta_final text;
  v_img_variante text;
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
                  'texto', left(btrim(v_texto_intro), 260)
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

        v_precio_match := regexp_match(v_caption_parte, '\$\s*(\d+(?:[.,]\d{1,2})?)');
        v_es_tarjeta_producto := (
          v_precio_match is not null
          and v_caption_parte <> ''
          and v_caption_parte !~* '(deuna|transferencia|cuenta corriente|cuenta de ahorros|pichincha|guayaquil|produbanco|comprobante|link de pago)'
          and v_imgs_encontradas[v_idx] !~* '(deuna|qr)'
        );
        v_btn_prod_id := null;
        v_btn_prod_titulo := null;
        v_img_tarjeta_final := v_imgs_encontradas[v_idx];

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

          -- Resolver portada exacta de la variante (evita mezclar foto XL en tarjeta L)
          v_img_variante := null;
          begin
            select nullif(btrim(coalesce(v.var_detalle_variante->>'portada_url', '')), '')
            into v_img_variante
            from comun_comercio.com_variante v
            join comun_comercio.com_producto p on p.pro_id = v.var_producto_id
            where p.pro_negocio = v_negocio
              and p.pro_activo = true
              and p.pro_eliminado_en is null
              and v.var_activo = true
              and v.var_eliminado_en is null
              and coalesce(v.var_detalle_variante->>'portada_url', '') ~* '^https?://'
              and (
                lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))
                or (
                  abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) < 0.50
                  and (
                    lower(btrim(v.var_nombre)) like '%' || lower(btrim(v_prod_nombre)) || '%'
                    or lower(btrim(v_prod_nombre)) like '%' || lower(btrim(v.var_nombre)) || '%'
                  )
                )
              )
            order by
              (lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))) desc,
              abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) asc
            limit 1;
          exception when others then
            v_img_variante := null;
          end;
          if v_img_variante is not null then
            v_img_tarjeta_final := v_img_variante;
          end if;

          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'interactive',
            'interactive', jsonb_build_object(
              'type', 'button',
              'header', jsonb_build_object(
                'type', 'image',
                'image', jsonb_build_object('link', v_img_tarjeta_final)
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
              'link', v_img_tarjeta_final,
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

          if v_es_tarjeta_producto and (v_status is null or v_status < 200 or v_status >= 300) then
            v_cuerpo := jsonb_build_object(
              'from', v_emisor,
              'to', v_destino_e164,
              'type', 'image',
              'image', jsonb_strip_nulls(jsonb_build_object(
                'link', v_img_tarjeta_final,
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
          v_imgs_enviadas_urls := v_imgs_enviadas_urls || jsonb_build_array(v_img_tarjeta_final);
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'caption', nullif(left(btrim(v_caption_parte), 260), ''),
                  'imagenUrl', v_img_tarjeta_final,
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
                  'texto', left(btrim(v_texto_cierre), 260)
                ))
              );
            end if;
          exception when others then
            null;
          end;
        exception when others then
          null;
        end;

        -- Mensaje separado inmediato "Quedo pendiente a cualquier consulta." dentro del mismo turno
        if jsonb_array_length(v_botones_arr) = 0
           and v_texto_cierre ~* '(tinkay\.net|tinkay-web\.vercel\.app)/\?buscar='
           and v_texto_cierre !~* 'quedo\s+pendiente\s+a\s+cualquier\s+consulta' then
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
                  'body', 'Quedo pendiente a cualquier consulta.',
                  'preview_url', false
                )
              )::text
            )::extensions.http_request) as h;
            begin
              v_json_step := v_content::jsonb;
              if (v_json_step->>'wamid') is not null or (v_json_step->>'id') is not null then
                v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                  jsonb_strip_nulls(jsonb_build_object(
                    'wamid', v_json_step->>'wamid',
                    'ycloudId', v_json_step->>'id',
                    'texto', 'Quedo pendiente a cualquier consulta.'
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

        v_img_variante := null;
        begin
          select nullif(btrim(coalesce(v.var_detalle_variante->>'portada_url', '')), '')
          into v_img_variante
          from comun_comercio.com_variante v
          join comun_comercio.com_producto p on p.pro_id = v.var_producto_id
          where p.pro_negocio = v_negocio
            and p.pro_activo = true
            and p.pro_eliminado_en is null
            and v.var_activo = true
            and v.var_eliminado_en is null
            and coalesce(v.var_detalle_variante->>'portada_url', '') ~* '^https?://'
            and (
              lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))
              or (
                abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) < 0.50
                and (
                  lower(btrim(v.var_nombre)) like '%' || lower(btrim(v_prod_nombre)) || '%'
                  or lower(btrim(v_prod_nombre)) like '%' || lower(btrim(v.var_nombre)) || '%'
                )
              )
            )
          order by
            (lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))) desc,
            abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) asc
          limit 1;
        exception when others then
          v_img_variante := null;
        end;
        if v_img_variante is not null then
          v_img_url := v_img_variante;
        end if;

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
        'caption', nullif(left(btrim(v_texto_limpio), 260), ''),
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
              'texto', left(btrim(v_texto_cierre), 260)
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
  v_respuesta_sin_saludo text;
  v_run_id text;
  v_escala boolean := false;
  v_envio_wa jsonb;
  v_tiene_img boolean := false;
  v_msg_bot comun_agentes.agc_mensaje;
  v_inicio_ts timestamptz := clock_timestamp();
  v_transcurrido_seg numeric := 0;
  v_respuestas_previas integer := 0;
  v_ya_compartio_mismo_link boolean := false;
  v_filtro_link_nuevo text := null;
  v_permite_nuevas_opciones boolean := false;
  v_botones_nuevos text := null;
  v_texto_norm_nuevo text := '';
  v_imgs_nuevas text[];
  v_imgs_repetidas_conteo integer := 0;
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
  v_permite_nuevas_opciones := position('[PERMITIR_NUEVAS_OPCIONES_CATALOGO' in coalesce(p_prompt, '')) > 0;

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

  select count(*)
  into v_respuestas_previas
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  -- Regla 2: Solo omitir el link del catálogo web si EXACTAMENTE el mismo filtro (?buscar=...) ya se envió antes
  v_filtro_link_nuevo := lower(nullif(btrim(coalesce(
    substring(v_respuesta from 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(\?buscar=[^&\s)]+|categoria/[^\s?)]+)'),
    ''
  )), ''));

  if v_filtro_link_nuevo is not null then
    select exists (
      select 1
      from comun_agentes.agc_mensaje
      where msg_conversacion_id = v_cnv.cnv_id
        and msg_eliminado_en is null
        and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA')
        and lower(msg_contenido) like '%' || v_filtro_link_nuevo || '%'
    ) into v_ya_compartio_mismo_link;

    if v_ya_compartio_mismo_link and not v_permite_nuevas_opciones then
      v_respuesta := regexp_replace(
        v_respuesta,
        '(?:[^\r\n]*(?:le comparto|puede ver|ver m[aá]s|m[aá]s opciones|m[aá]s ejemplos|encuentre otras|puede explorar|cat[aá]logo)[^\r\n]*:?\s*\r?\n+)?[^\r\n]*https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(?:\?buscar=|categoria/|#catalogo)[^\r\n]*',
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
  end if;

  if v_respuestas_previas > 0 then
    select coalesce(array_agg(distinct m[1]), array[]::text[])
    into v_imgs_nuevas
    from regexp_matches(v_respuesta, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1 and not v_permite_nuevas_opciones then
      select count(*)
      into v_imgs_repetidas_conteo
      from unnest(v_imgs_nuevas) as img_u
      where exists (
        select 1
        from comun_agentes.agc_mensaje prev_m
        where prev_m.msg_conversacion_id = v_cnv.cnv_id
          and prev_m.msg_eliminado_en is null
          and prev_m.msg_origen = 'BOT_ARIA'
          and coalesce(prev_m.msg_detalle_mensaje->>'origen_respuesta', '') <> 'RESPUESTA_RAPIDA_SISTEMA'
          and position(img_u in prev_m.msg_contenido) > 0
      );
      if v_imgs_repetidas_conteo >= array_length(v_imgs_nuevas, 1) then
        v_es_catalogo_repetido := true;
      end if;
    end if;

    v_botones_nuevos := lower(btrim(coalesce(substring(v_respuesta from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), '')));
    v_texto_norm_nuevo := lower(btrim(regexp_replace(
      regexp_replace(
        regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
        'https?://[^\s)]+', '', 'gi'
      ),
      '[^[:alnum:]áéíóúñ]+', ' ', 'g'
    )));

    if v_es_catalogo_repetido then
      v_es_duplicada := true;
      v_tipo_alerta_dup := 'CATALOGO_REPETIDO';
      v_motivo_dup := 'ARIA intentó reenviar exactamente las mismas fotos ya mostradas al cliente — bloqueado automáticamente para que continúe un humano.';
    elsif not (v_permite_nuevas_opciones and coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1) then
      select exists (
        select 1
        from (
          select msg_contenido
          from comun_agentes.agc_mensaje
          where msg_conversacion_id = v_cnv.cnv_id
            and msg_eliminado_en is null
            and msg_origen = 'BOT_ARIA'
            and coalesce(msg_detalle_mensaje->>'origen_respuesta', '') <> 'RESPUESTA_RAPIDA_SISTEMA'
          order by msg_creado_en desc
          limit 2
        ) ult
        where (
          not v_permite_nuevas_opciones
          and v_botones_nuevos <> ''
          and position('|' in v_botones_nuevos) > 0
          and lower(btrim(coalesce(substring(ult.msg_contenido from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), ''))) = v_botones_nuevos
        )
        or (
          char_length(v_texto_norm_nuevo) >= 35
          and lower(btrim(regexp_replace(
            regexp_replace(
              regexp_replace(ult.msg_contenido, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
              'https?://[^\s)]+', '', 'gi'
            ),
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

  if v_respuestas_previas = 0
     and v_respuesta !~* '^(¡?\s*hola|buen[oa]s\s+(d[ií]as|tardes|noches)|saludos)' then
    v_hora_ec := extract(hour from (now() at time zone 'America/Guayaquil'))::integer;
    v_saludo_ec := case
      when v_hora_ec >= 5 and v_hora_ec < 12 then 'buenos días'
      when v_hora_ec >= 12 and v_hora_ec < 19 then 'buenas tardes'
      else 'buenas noches'
    end;
    v_respuesta := '¡Hola, ' || v_saludo_ec || '! Soy Carolina de Tinkay Floristería en Quito 🌿' || E'\n\n' || v_respuesta;
  elsif v_respuestas_previas > 0
     and position('[RETORNO TRAS PAUSA' in coalesce(p_prompt, '')) = 0 then
    -- Regla anti doble-saludo: si ya saludó previamente en el mismo chat, eliminar saludo/presentación repetida
    v_respuesta_sin_saludo := btrim(regexp_replace(
      v_respuesta,
      '^(?:[¡!]?\s*hola(?:\s*,?\s*buen[oa]s\s+(?:d[ií]as|tardes|noches))?[!.,\s]*|buen[oa]s\s+(?:d[ií]as|tardes|noches)[!.,\s]*)(?:soy\s+carolina\s+de\s+tinkay(?:\s+florister[ií]a)?(?:\s+en\s+quito)?[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)?(?:(?:le\s+atiendo\s+con\s+gusto|con\s+gusto\s+le\s+(?:atiendo|ayudo))[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)*',
      '',
      'i'
    ));
    if char_length(v_respuesta_sin_saludo) >= 8 then
      v_respuesta := upper(left(v_respuesta_sin_saludo, 1)) || substring(v_respuesta_sin_saludo from 2);
    end if;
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
      'mensajes_enviados', v_envio_wa->'mensajesEnviados',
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
