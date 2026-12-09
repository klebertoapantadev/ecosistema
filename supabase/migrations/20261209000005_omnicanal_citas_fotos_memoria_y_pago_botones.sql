-- ============================================================================
-- Migración: 20261209000005_omnicanal_citas_fotos_memoria_y_pago_botones.sql
-- Descripción:
--   Migración consolidada e idempotente (reemplaza 20261209000001..000004):
--   1. `com_fn_omnicanal_eliminar_conversacion`: limpia `datos_venta`, resetea
--      contadores e incrementa `reinicio_sesion_aria`.
--   2. `com_fn_interno_despachar_whatsapp_ycloud_linea`:
--      - Envía cada foto de producto con precio como tarjeta interactiva de WhatsApp
--        (header imagen + caption + botón "Comprar $XX" con `reply.id = sel_prod::Nombre::Precio`),
--        con fallback automático a imagen estándar si Meta/YCloud rechazara el header.
--      - Guarda `mensajesEnviados` con el `wamid`, `caption`, `imagenUrl` y `buttonId`
--        de CADA foto/tarjeta enviada para memoria visual exacta y citas por swipe-reply.
--      - Mantiene limpieza de botones duplicados, sin URL `/producto/...`, máx. 3 fotos y ritmo humano.
--   3. `com_fn_omnicanal_responder_whatsapp_con_aria`:
--      - Persiste `mensajes_enviados` en `agc_mensaje.msg_detalle_mensaje`.
--      - Mantiene sesión limpia `-r{n}`, límite 7500 chars, saludo Ecuador, link tienda único,
--        anti-repetición de catálogo/botones/texto y `[ESCALAR_HUMANO]` silencioso.
--   4. `com_fn_omnicanal_procesar_webhook_ycloud`:
--      - Lee `context.id` (swipe-to-reply en WhatsApp) e `interactive.button_reply.id`
--        (`sel_prod::...`), resuelve contra `msg_id_externo` y `mensajes_enviados`,
--        persiste `respuesta_a` y `button_reply_id` en `agc_mensaje` y los devuelve al webhook.
--   5. `com_fn_omnicanal_enviar_respuesta_sistema_whatsapp`:
--      - Despacha respuestas deterministas del sistema (2 botones de pago `Vía Transferencia |
--        Tarjeta Crédito`, datos bancarios/QR o link Plux) con persistencia completa.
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

-- ============================================================================
-- 2. Despachador WhatsApp (YCloud): Tarjetas con botón "Comprar $XX" + wamid tracking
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
      and char_length(v_texto_limpio) <= 1020
      and v_texto_limpio !~* '(deuna|transferencia|cuenta corriente|cuenta de ahorros|pichincha|guayaquil|produbanco|comprobante|link de pago)'
      and v_img_url !~* '(deuna|qr)'
    );
    v_btn_prod_id := null;
    v_btn_prod_titulo := null;

    if v_es_tarjeta_producto then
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

-- ============================================================================
-- 3. Responder WhatsApp con ARIA (persiste `mensajes_enviados` + anti-repetición)
-- ============================================================================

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

  select
    count(*),
    coalesce(bool_or(msg_contenido ~* '(tinkay\.net|tinkay-web\.vercel\.app)/(\?buscar=|categoria/|#catalogo)'), false)
  into v_respuestas_previas, v_ya_compartio_link_tienda
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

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

revoke all on function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text) to anon, authenticated, service_role;

-- ============================================================================
-- 4. Webhook YCloud: captura `context.id` (citas a fotos) y `button_reply.id`
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_procesar_webhook_ycloud(
  p_token text,
  p_firma text default null,
  p_cuerpo_raw text default null,
  p_payload jsonb default '{}'::jsonb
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
  v_webhook_secret text;
  v_t text;
  v_s text;
  v_hmac text;
  v_tipo_evento text := coalesce(p_payload->>'type', '');
  v_msg_obj jsonb;
  v_in jsonb;
  v_id_ext text;
  v_from_digitos text;
  v_to_digitos text;
  v_from_u9 text;
  v_to_u9 text;
  v_emisor_u9 text;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_contacto comun_agentes.agc_contacto_directorio;
  v_fuente_linea comun_agentes.agc_contacto_fuente;
  v_clasif_efectiva text := 'DESCONOCIDO';
  v_politica_personal_efectiva text := 'IGNORAR_TOTAL';
  v_visibilidad_efectiva text := 'EQUIPO_VENTAS';
  v_ia_activa_por_regla boolean := true;
  v_ia_bloqueada_contacto boolean := false;
  v_titular_privado uuid := null;
  v_nombre_perfil text;
  v_msg_tipo text;
  v_texto text := '';
  v_tipo_bd text := 'TEXTO';
  v_imagen_url text := null;
  v_audio_url text := null;
  v_audio_mime text := null;
  v_doc_url text := null;
  v_doc_nombre text := null;
  v_lat numeric := null;
  v_lng numeric := null;
  v_clave_hilo text;
  v_usu_id uuid := null;
  v_cli_id uuid := null;
  v_pide_humano boolean := false;
  v_cnv comun_agentes.agc_conversacion;
  v_msg_ins comun_agentes.agc_mensaje;
  v_etq_wa_id uuid;
  v_habilitado boolean := false;
  v_lista_blanca text := '';
  v_autorizado_ia boolean := true;
  v_conteo_despedidas int := 0;
  v_es_despedida_corta boolean := false;
  v_estado_upd text;
  v_reply_wamid text := null;
  v_button_reply_id text := null;
  v_reply_texto text := null;
  v_reply_imagen_url text := null;
  v_reply_autor text := null;
  v_respuesta_a_json jsonb := null;
  v_cand record;
  v_sub_elem jsonb;
begin
  if v_token = '' then
    return jsonb_build_object('ok', false, 'status', 401, 'error', 'Token de webhook ausente.');
  end if;

  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'status', 401, 'error', 'Token de webhook no reconocido.');
  end if;

  v_negocio := v_aria.ari_negocio;

  if v_aria.ari_ycloud_webhook_secreto_id is not null then
    select d.decrypted_secret into v_webhook_secret
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_ycloud_webhook_secreto_id;

    if v_webhook_secret is not null and btrim(v_webhook_secret) <> '' then
      v_t := substring(coalesce(p_firma, '') from 't=([0-9]+)');
      v_s := lower(substring(coalesce(p_firma, '') from 's=([0-9a-fA-F]+)'));
      if v_t is null or v_s is null or p_cuerpo_raw is null then
        return jsonb_build_object('ok', false, 'status', 401, 'error', 'Firma YCloud-Signature requerida.');
      end if;
      v_hmac := encode(extensions.hmac(v_t || '.' || p_cuerpo_raw, v_webhook_secret, 'sha256'), 'hex');
      if v_hmac <> v_s then
        return jsonb_build_object('ok', false, 'status', 401, 'error', 'Firma YCloud-Signature inválida.');
      end if;
    end if;
  end if;

  -- CASO A: Actualización de estado de entrega/lectura (y parcheo asíncrono de wamid en mensajes_enviados)
  if v_tipo_evento = 'whatsapp.message.updated' then
    v_msg_obj := coalesce(p_payload->'whatsappMessage', '{}'::jsonb);
    v_id_ext := coalesce(nullif(v_msg_obj->>'wamid', ''), nullif(v_msg_obj->>'id', ''));
    v_estado_upd := case lower(coalesce(v_msg_obj->>'status', ''))
      when 'delivered' then 'ENTREGADO'
      when 'read' then 'LEIDO'
      when 'failed' then 'FALLIDO'
      else 'ENVIADO'
    end;

    if v_id_ext is not null then
      update comun_agentes.agc_mensaje
         set msg_estado_entrega = v_estado_upd,
             msg_id_externo = coalesce(nullif(v_msg_obj->>'wamid', ''), msg_id_externo),
             msg_actualizado_en = now()
       where msg_negocio = v_negocio
         and (
           msg_id_externo = v_id_ext
           or (nullif(v_msg_obj->>'id', '') is not null and msg_id_externo = v_msg_obj->>'id')
         );
    end if;

    -- Si YCloud devolvió solo `id` en sendDirectly y ahora llega el `wamid` real, parchearlo en `mensajes_enviados`
    if nullif(v_msg_obj->>'id', '') is not null and nullif(v_msg_obj->>'wamid', '') is not null then
      update comun_agentes.agc_mensaje m
         set msg_detalle_mensaje = jsonb_set(
               coalesce(m.msg_detalle_mensaje, '{}'::jsonb),
               '{mensajes_enviados}',
               coalesce((
                 select jsonb_agg(
                   case
                     when (elem->>'ycloudId') = (v_msg_obj->>'id')
                       then elem || jsonb_build_object('wamid', v_msg_obj->>'wamid')
                     else elem
                   end
                 )
                 from jsonb_array_elements(m.msg_detalle_mensaje->'mensajes_enviados') as elem
               ), m.msg_detalle_mensaje->'mensajes_enviados'),
               true
             ),
             msg_actualizado_en = now()
       where m.msg_negocio = v_negocio
         and m.msg_eliminado_en is null
         and m.msg_creado_en >= now() - interval '24 hours'
         and jsonb_typeof(m.msg_detalle_mensaje->'mensajes_enviados') = 'array'
         and exists (
           select 1
           from jsonb_array_elements(m.msg_detalle_mensaje->'mensajes_enviados') as e2
           where e2->>'ycloudId' = (v_msg_obj->>'id')
             and coalesce(e2->>'wamid', '') <> (v_msg_obj->>'wamid')
         );
    end if;

    return jsonb_build_object('ok', true, 'accion', 'ESTADO_ACTUALIZADO');
  end if;

  -- CASO B: Eco desde la App Móvil de WhatsApp Business (Coexistencia SMB)
  if v_tipo_evento = 'whatsapp.smb.message.echoes' then
    v_msg_obj := coalesce(p_payload->'whatsappMessage', '{}'::jsonb);
    v_id_ext := coalesce(nullif(v_msg_obj->>'wamid', ''), nullif(v_msg_obj->>'id', ''), nullif(p_payload->>'id', ''));
    v_from_digitos := regexp_replace(coalesce(v_msg_obj->>'from', ''), '\D', '', 'g');
    v_to_digitos := regexp_replace(coalesce(v_msg_obj->>'to', ''), '\D', '', 'g');
    v_from_u9 := comun_agentes.agc_fn_ultimos9_telefono(v_from_digitos);
    v_to_u9 := comun_agentes.agc_fn_ultimos9_telefono(v_to_digitos);

    if v_to_digitos = '' then
      return jsonb_build_object('ok', true, 'accion', 'IGNORADO_VACIO');
    end if;

    if length(v_from_u9) >= 8 then
      select * into v_linea
      from comun_agentes.agc_linea_whatsapp
      where lwa_negocio = v_negocio
        and lwa_numero_ultimos9 = v_from_u9
        and lwa_eliminado_en is null
      limit 1;
    end if;
    if v_linea.lwa_id is null then
      select * into v_linea
      from comun_agentes.agc_linea_whatsapp
      where lwa_negocio = v_negocio
        and lwa_es_principal = true
        and lwa_eliminado_en is null
      limit 1;
    end if;

    if length(v_to_u9) >= 8 and exists (
      select 1 from comun_agentes.agc_linea_whatsapp
      where lwa_negocio = v_negocio
        and lwa_numero_ultimos9 = v_to_u9
        and lwa_eliminado_en is null
    ) then
      return jsonb_build_object('ok', true, 'accion', 'IGNORADO_LINEA_INTERNA');
    end if;

    if length(v_to_u9) >= 8 then
      select * into v_contacto
      from comun_agentes.agc_contacto_directorio
      where cdo_negocio = v_negocio
        and cdo_telefono_ultimos9 = v_to_u9
        and cdo_eliminado_en is null
      limit 1;

      if v_contacto.cdo_id is not null and v_linea.lwa_id is not null then
        select * into v_fuente_linea
        from comun_agentes.agc_contacto_fuente
        where cfu_contacto_id = v_contacto.cdo_id
          and cfu_linea_whatsapp_id = v_linea.lwa_id
          and cfu_eliminado_en is null
        limit 1;
      end if;

      v_clasif_efectiva := coalesce(v_fuente_linea.cfu_clasificacion_origen, v_contacto.cdo_clasificacion, 'DESCONOCIDO');
      if v_clasif_efectiva in ('PERSONAL', 'EQUIPO_INTERNO', 'PROVEEDOR', 'BLOQUEADO_SPAM') then
        v_politica_personal_efectiva := coalesce(
          nullif(v_fuente_linea.cfu_politica_personal, 'EQUIPO_VENTAS'),
          nullif(v_contacto.cdo_visibilidad, 'EQUIPO_VENTAS'),
          v_linea.lwa_politica_personales,
          'IGNORAR_TOTAL'
        );
        if v_politica_personal_efectiva = 'IGNORAR_TOTAL' then
          return jsonb_build_object('ok', true, 'accion', 'IGNORADO_CONTACTO_PERSONAL');
        end if;
        v_visibilidad_efectiva := case when v_politica_personal_efectiva = 'SOLO_TITULAR' then 'SOLO_TITULAR' else 'SOLO_ADMIN' end;
        v_ia_bloqueada_contacto := true;
        v_titular_privado := coalesce(v_linea.lwa_titular_usuario_id, v_contacto.cdo_titular_usuario_id);
      else
        v_visibilidad_efectiva := coalesce(
          case when v_contacto.cdo_visibilidad in ('EQUIPO_VENTAS', 'SOLO_ADMIN', 'SOLO_TITULAR') then v_contacto.cdo_visibilidad else null end,
          v_linea.lwa_visibilidad_clientes,
          'EQUIPO_VENTAS'
        );
        v_titular_privado := v_linea.lwa_titular_usuario_id;
      end if;
    end if;

    v_msg_tipo := lower(coalesce(v_msg_obj->>'type', 'text'));
    if v_msg_tipo = 'image' then
      v_tipo_bd := 'IMAGEN';
      v_imagen_url := nullif(btrim(coalesce(v_msg_obj->'image'->>'link', '')), '');
      v_texto := btrim(coalesce(
        nullif(v_msg_obj->'image'->>'caption', ''),
        case when v_imagen_url is not null then '![Imagen enviada desde WhatsApp Móvil](' || v_imagen_url || ')' else '📷 Imagen enviada desde WhatsApp Móvil' end
      ));
    elsif v_msg_tipo in ('audio', 'voice') then
      v_tipo_bd := 'AUDIO';
      v_audio_url := nullif(btrim(coalesce(v_msg_obj->'audio'->>'link', v_msg_obj->'voice'->>'link', '')), '');
      v_texto := '🎤 Nota de voz enviada desde WhatsApp Móvil';
    elsif v_msg_tipo = 'document' then
      v_tipo_bd := 'DOCUMENTO';
      v_doc_url := nullif(btrim(coalesce(v_msg_obj->'document'->>'link', '')), '');
      v_doc_nombre := coalesce(nullif(btrim(coalesce(v_msg_obj->'document'->>'filename', '')), ''), 'documento');
      v_texto := '📄 Documento enviado desde WhatsApp Móvil: ' || v_doc_nombre;
    else
      v_texto := btrim(coalesce(v_msg_obj->'text'->>'body', v_msg_obj->'image'->>'caption', ''));
    end if;

    if v_texto = '' then
      return jsonb_build_object('ok', true, 'accion', 'IGNORADO_VACIO');
    end if;

    if v_id_ext is not null and exists (
      select 1 from comun_agentes.agc_mensaje
      where msg_negocio = v_negocio and msg_id_externo = v_id_ext and msg_eliminado_en is null
    ) then
      return jsonb_build_object('ok', true, 'accion', 'DUPLICADO');
    end if;

    v_clave_hilo := case
      when v_linea.lwa_id is null or v_linea.lwa_es_principal then 'wa:' || v_to_digitos
      else 'wa:' || v_linea.lwa_codigo || ':' || v_to_digitos
    end;

    insert into comun_agentes.agc_conversacion (
      cnv_negocio, cnv_canal, cnv_clave_hilo, cnv_remitente_id, cnv_remitente_nombre,
      cnv_remitente_telefono, cnv_linea_whatsapp_id, cnv_visibilidad, cnv_titular_privado_id,
      cnv_contacto_directorio_id, cnv_ia_bloqueada_permanente,
      cnv_estado_atencion, cnv_ultimo_mensaje_texto,
      cnv_ultimo_mensaje_origen, cnv_ultimo_mensaje_en, cnv_mensajes_humano_conteo
    ) values (
      v_negocio, 'whatsapp', v_clave_hilo, '+' || v_to_digitos,
      coalesce(v_contacto.cdo_nombre_consolidado, 'WhatsApp +' || v_to_digitos),
      '+' || v_to_digitos, v_linea.lwa_id, v_visibilidad_efectiva, v_titular_privado,
      v_contacto.cdo_id, v_ia_bloqueada_contacto,
      'EN_ATENCION_ASESORA', left(v_texto, 280),
      'ASESORA_HUMANA', now(), 1
    )
    on conflict (cnv_negocio, cnv_canal, cnv_clave_hilo) where cnv_eliminado_en is null
    do update set
      cnv_linea_whatsapp_id = coalesce(comun_agentes.agc_conversacion.cnv_linea_whatsapp_id, excluded.cnv_linea_whatsapp_id),
      cnv_visibilidad = case
        when excluded.cnv_visibilidad in ('SOLO_ADMIN', 'SOLO_TITULAR') then excluded.cnv_visibilidad
        else comun_agentes.agc_conversacion.cnv_visibilidad
      end,
      cnv_ia_bloqueada_permanente = comun_agentes.agc_conversacion.cnv_ia_bloqueada_permanente or excluded.cnv_ia_bloqueada_permanente,
      cnv_estado_atencion = 'EN_ATENCION_ASESORA',
      cnv_ultimo_mensaje_texto = left(v_texto, 280),
      cnv_ultimo_mensaje_origen = 'ASESORA_HUMANA',
      cnv_ultimo_mensaje_en = now(),
      cnv_mensajes_humano_conteo = comun_agentes.agc_conversacion.cnv_mensajes_humano_conteo + 1,
      cnv_actualizado_en = now()
    returning * into v_cnv;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'ASESORA_HUMANA',
      coalesce(v_linea.lwa_nombre, 'WhatsApp Móvil Tienda'),
      v_texto, v_tipo_bd, v_id_ext, 'ENVIADO',
      jsonb_strip_nulls(jsonb_build_object(
        'canal', 'whatsapp',
        'linea_codigo', v_linea.lwa_codigo,
        'imagen_url', v_imagen_url,
        'audio_url', v_audio_url,
        'documento_url', v_doc_url,
        'documento_nombre', v_doc_nombre
      ))
    )
    on conflict (msg_negocio, msg_id_externo) where msg_id_externo is not null and msg_eliminado_en is null
    do nothing
    returning * into v_msg_ins;

    return jsonb_build_object(
      'ok', true,
      'accion', 'ECO_MOVIL_REGISTRADO',
      'negocio', v_negocio,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_clave_hilo,
      'mensajeId', v_msg_ins.msg_id,
      'contenido', v_texto,
      'tipoMensaje', v_tipo_bd,
      'imagenUrl', v_imagen_url,
      'audioUrl', v_audio_url,
      'documentoUrl', v_doc_url,
      'documentoNombre', v_doc_nombre,
      'remitenteNombre', v_cnv.cnv_remitente_nombre,
      'remitenteTelefono', v_cnv.cnv_remitente_telefono,
      'estadoAtencion', v_cnv.cnv_estado_atencion,
      'visibilidad', v_cnv.cnv_visibilidad,
      'titularPrivadoId', v_cnv.cnv_titular_privado_id,
      'lineaWhatsappId', v_linea.lwa_id,
      'lineaWhatsappNombre', v_linea.lwa_nombre,
      'lineaWhatsappCodigo', v_linea.lwa_codigo,
      'lineaWhatsappColor', v_linea.lwa_color_badge
    );
  end if;

  -- CASO C: Mensaje Entrante del Cliente (whatsapp.inbound_message.received)
  if v_tipo_evento <> 'whatsapp.inbound_message.received' and not (p_payload ? 'whatsappInboundMessage') then
    return jsonb_build_object('ok', true, 'accion', 'EVENTO_IGNORADO', 'tipo', v_tipo_evento);
  end if;

  v_in := coalesce(p_payload->'whatsappInboundMessage', '{}'::jsonb);
  v_id_ext := coalesce(nullif(v_in->>'wamid', ''), nullif(v_in->>'id', ''), nullif(p_payload->>'id', ''));
  v_from_digitos := regexp_replace(coalesce(v_in->>'from', ''), '\D', '', 'g');
  v_to_digitos := regexp_replace(coalesce(v_in->>'to', ''), '\D', '', 'g');
  v_from_u9 := comun_agentes.agc_fn_ultimos9_telefono(v_from_digitos);
  v_to_u9 := comun_agentes.agc_fn_ultimos9_telefono(v_to_digitos);
  v_emisor_u9 := comun_agentes.agc_fn_ultimos9_telefono(v_aria.ari_detalle_aria->>'ycloud_numero_emisor');

  if v_from_digitos = '' or (v_emisor_u9 <> '' and v_from_u9 = v_emisor_u9) then
    return jsonb_build_object('ok', true, 'accion', 'IGNORADO_EMISOR_PROPIO');
  end if;

  if length(v_from_u9) >= 8 and exists (
    select 1 from comun_agentes.agc_linea_whatsapp
    where lwa_negocio = v_negocio
      and lwa_numero_ultimos9 = v_from_u9
      and lwa_eliminado_en is null
  ) then
    return jsonb_build_object('ok', true, 'accion', 'IGNORADO_LINEA_INTERNA');
  end if;

  if length(v_to_u9) >= 8 then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_negocio = v_negocio
      and lwa_numero_ultimos9 = v_to_u9
      and lwa_eliminado_en is null
    limit 1;
  end if;
  if v_linea.lwa_id is null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_negocio = v_negocio
      and lwa_es_principal = true
      and lwa_eliminado_en is null
    limit 1;
  end if;

  if v_linea.lwa_id is not null and not v_linea.lwa_habilitado then
    return jsonb_build_object('ok', true, 'accion', 'LINEA_DESHABILITADA');
  end if;

  if length(v_from_u9) >= 8 then
    select * into v_contacto
    from comun_agentes.agc_contacto_directorio
    where cdo_negocio = v_negocio
      and cdo_telefono_ultimos9 = v_from_u9
      and cdo_eliminado_en is null
    limit 1;

    if v_contacto.cdo_id is not null and v_linea.lwa_id is not null then
      select * into v_fuente_linea
      from comun_agentes.agc_contacto_fuente
      where cfu_contacto_id = v_contacto.cdo_id
        and cfu_linea_whatsapp_id = v_linea.lwa_id
        and cfu_eliminado_en is null
      limit 1;
    end if;
  end if;

  v_clasif_efectiva := coalesce(
    v_fuente_linea.cfu_clasificacion_origen,
    v_contacto.cdo_clasificacion,
    'DESCONOCIDO'
  );

  if v_clasif_efectiva in ('PERSONAL', 'EQUIPO_INTERNO', 'PROVEEDOR', 'BLOQUEADO_SPAM') then
    v_politica_personal_efectiva := coalesce(
      nullif(v_fuente_linea.cfu_politica_personal, 'EQUIPO_VENTAS'),
      nullif(v_contacto.cdo_visibilidad, 'EQUIPO_VENTAS'),
      v_linea.lwa_politica_personales,
      'IGNORAR_TOTAL'
    );

    if v_politica_personal_efectiva = 'IGNORAR_TOTAL' then
      return jsonb_build_object(
        'ok', true,
        'accion', 'IGNORADO_CONTACTO_PERSONAL',
        'negocio', v_negocio,
        'clasificacion', v_clasif_efectiva
      );
    end if;

    v_visibilidad_efectiva := case when v_politica_personal_efectiva = 'SOLO_TITULAR' then 'SOLO_TITULAR' else 'SOLO_ADMIN' end;
    v_ia_bloqueada_contacto := true;
    v_ia_activa_por_regla := false;
    v_titular_privado := coalesce(v_linea.lwa_titular_usuario_id, v_contacto.cdo_titular_usuario_id);
  else
    v_visibilidad_efectiva := coalesce(
      case when v_contacto.cdo_visibilidad in ('EQUIPO_VENTAS', 'SOLO_ADMIN', 'SOLO_TITULAR') then v_contacto.cdo_visibilidad else null end,
      v_linea.lwa_visibilidad_clientes,
      'EQUIPO_VENTAS'
    );
    v_titular_privado := v_linea.lwa_titular_usuario_id;

    if v_contacto.cdo_id is not null and v_contacto.cdo_politica_ia = 'SIEMPRE_MANUAL' then
      v_ia_activa_por_regla := false;
      v_ia_bloqueada_contacto := true;
    elsif v_contacto.cdo_id is not null and v_contacto.cdo_politica_ia = 'AUTO_IA' then
      v_ia_activa_por_regla := true;
    elsif v_clasif_efectiva = 'CLIENTE' then
      v_ia_activa_por_regla := coalesce(
        v_linea.lwa_ia_clientes_activa,
        not coalesce((v_aria.ari_detalle_aria->>'ycloud_modo_manual_defecto')::boolean, false)
      );
    else
      v_ia_activa_por_regla := coalesce(
        v_linea.lwa_ia_desconocidos_activa,
        not coalesce((v_aria.ari_detalle_aria->>'ycloud_modo_manual_defecto')::boolean, false)
      );
    end if;
  end if;

  if v_id_ext is not null and exists (
    select 1 from comun_agentes.agc_mensaje
    where msg_negocio = v_negocio and msg_id_externo = v_id_ext and msg_eliminado_en is null
  ) then
    return jsonb_build_object('ok', true, 'accion', 'DUPLICADO');
  end if;

  v_nombre_perfil := coalesce(
    nullif(btrim(coalesce(v_contacto.cdo_nombre_consolidado, '')), ''),
    nullif(btrim(coalesce(v_in->'customerProfile'->>'name', '')), ''),
    'WhatsApp +' || v_from_digitos
  );
  v_msg_tipo := lower(coalesce(v_in->>'type', 'text'));
  v_reply_wamid := nullif(btrim(coalesce(v_in->'context'->>'id', '')), '');
  v_button_reply_id := nullif(btrim(coalesce(v_in->'interactive'->'button_reply'->>'id', '')), '');

  if v_msg_tipo = 'text' then
    v_texto := btrim(coalesce(v_in->'text'->>'body', ''));
  elsif v_msg_tipo = 'interactive' then
    v_texto := btrim(coalesce(
      v_in->'interactive'->'button_reply'->>'title',
      v_in->'interactive'->'list_reply'->>'title',
      v_in->'interactive'->>'body',
      'Selección interactiva'
    ));
  elsif v_msg_tipo = 'button' then
    v_texto := btrim(coalesce(v_in->'button'->>'text', v_in->'button'->>'payload', 'Botón'));
  elsif v_msg_tipo = 'location' then
    v_tipo_bd := 'UBICACION';
    begin
      v_lat := (v_in->'location'->>'latitude')::numeric;
      v_lng := (v_in->'location'->>'longitude')::numeric;
    exception when others then
      v_lat := null; v_lng := null;
    end;
    v_texto := btrim(
      '📍 Ubicación compartida: ' ||
      coalesce(nullif(v_in->'location'->>'name', '') || ' - ', '') ||
      coalesce(nullif(v_in->'location'->>'address', '') || ' ', '') ||
      case when v_lat is not null and v_lng is not null
        then '(https://www.google.com/maps?q=' || v_lat::text || ',' || v_lng::text || ')'
        else ''
      end
    );
  elsif v_msg_tipo = 'image' then
    v_tipo_bd := 'IMAGEN';
    v_imagen_url := nullif(btrim(coalesce(v_in->'image'->>'link', '')), '');
    v_texto := btrim(coalesce(
      nullif(v_in->'image'->>'caption', ''),
      case when v_imagen_url is not null then '![Imagen adjunta](' || v_imagen_url || ')' else '📷 Imagen adjunta por el cliente' end
    ));
  elsif v_msg_tipo in ('audio', 'voice') then
    v_tipo_bd := 'AUDIO';
    v_audio_url := nullif(btrim(coalesce(v_in->'audio'->>'link', v_in->'voice'->>'link', '')), '');
    v_audio_mime := nullif(btrim(coalesce(v_in->'audio'->>'mime_type', v_in->'voice'->>'mime_type', '')), '');
    v_texto := '🎤 Nota de voz recibida por WhatsApp';
  elsif v_msg_tipo = 'document' then
    v_tipo_bd := 'DOCUMENTO';
    v_doc_url := nullif(btrim(coalesce(v_in->'document'->>'link', '')), '');
    v_doc_nombre := coalesce(nullif(btrim(coalesce(v_in->'document'->>'filename', '')), ''), 'archivo');
    v_texto := '📄 Documento recibido: ' || v_doc_nombre;
  else
    v_texto := btrim(coalesce(v_in->'text'->>'body', 'Mensaje (' || v_msg_tipo || ')'));
  end if;

  if v_texto = '' then
    return jsonb_build_object('ok', true, 'accion', 'IGNORADO_VACIO');
  end if;

  v_clave_hilo := case
    when v_linea.lwa_id is null or v_linea.lwa_es_principal then 'wa:' || v_from_digitos
    else 'wa:' || v_linea.lwa_codigo || ':' || v_from_digitos
  end;

  select u.usu_id into v_usu_id
  from comun_seguridad.seg_usuario u
  where comun_agentes.agc_fn_ultimos9_telefono(u.usu_whatsapp) = v_from_u9
  limit 1;

  select c.cli_id into v_cli_id
  from comun_comercio.com_cliente c
  where c.cli_negocio = v_negocio
    and c.cli_eliminado_en is null
    and comun_agentes.agc_fn_ultimos9_telefono(c.cli_telefono) = v_from_u9
  order by c.cli_actualizado_en desc
  limit 1;

  v_pide_humano := (v_texto ~* '(hablar con (un |una )?(asesor|humano|persona|vendedor)|atenci[oó]n humana|reclamo|queja)');

  insert into comun_agentes.agc_conversacion (
    cnv_negocio, cnv_canal, cnv_clave_hilo, cnv_remitente_id, cnv_remitente_nombre,
    cnv_remitente_telefono, cnv_usuario_id, cnv_cliente_id,
    cnv_linea_whatsapp_id, cnv_visibilidad, cnv_titular_privado_id,
    cnv_contacto_directorio_id, cnv_ia_bloqueada_permanente,
    cnv_estado_atencion, cnv_motivo_escalamiento,
    cnv_ultimo_mensaje_texto, cnv_ultimo_mensaje_origen, cnv_ultimo_mensaje_en,
    cnv_no_leidos_asesora, cnv_mensajes_cliente_conteo, cnv_ventana_24h_expira_en
  ) values (
    v_negocio, 'whatsapp', v_clave_hilo, '+' || v_from_digitos, v_nombre_perfil,
    '+' || v_from_digitos, coalesce(v_contacto.cdo_usuario_id, v_usu_id), coalesce(v_contacto.cdo_cliente_id, v_cli_id),
    v_linea.lwa_id, v_visibilidad_efectiva, v_titular_privado,
    v_contacto.cdo_id, v_ia_bloqueada_contacto,
    case
      when v_ia_bloqueada_contacto or not v_ia_activa_por_regla then 'EN_ATENCION_ASESORA'
      when v_pide_humano then 'ESCALADO_HUMANO'
      else 'BOT_ACTIVO'
    end,
    case when v_pide_humano and v_ia_activa_por_regla then 'Solicitud directa de atención humana en WhatsApp' else null end,
    left(v_texto, 280), 'CLIENTE', now(),
    1, 1, now() + interval '24 hours'
  )
  on conflict (cnv_negocio, cnv_canal, cnv_clave_hilo) where cnv_eliminado_en is null
  do update set
    cnv_remitente_nombre = case
      when comun_agentes.agc_conversacion.cnv_remitente_nombre like 'WhatsApp +%' then excluded.cnv_remitente_nombre
      else comun_agentes.agc_conversacion.cnv_remitente_nombre
    end,
    cnv_usuario_id = coalesce(comun_agentes.agc_conversacion.cnv_usuario_id, excluded.cnv_usuario_id),
    cnv_cliente_id = coalesce(comun_agentes.agc_conversacion.cnv_cliente_id, excluded.cnv_cliente_id),
    cnv_linea_whatsapp_id = coalesce(comun_agentes.agc_conversacion.cnv_linea_whatsapp_id, excluded.cnv_linea_whatsapp_id),
    cnv_contacto_directorio_id = coalesce(excluded.cnv_contacto_directorio_id, comun_agentes.agc_conversacion.cnv_contacto_directorio_id),
    cnv_ia_bloqueada_permanente = comun_agentes.agc_conversacion.cnv_ia_bloqueada_permanente or excluded.cnv_ia_bloqueada_permanente,
    cnv_visibilidad = case
      when excluded.cnv_visibilidad in ('SOLO_ADMIN', 'SOLO_TITULAR') then excluded.cnv_visibilidad
      else comun_agentes.agc_conversacion.cnv_visibilidad
    end,
    cnv_estado_atencion = case
      when comun_agentes.agc_conversacion.cnv_ia_bloqueada_permanente or excluded.cnv_ia_bloqueada_permanente then 'EN_ATENCION_ASESORA'
      when comun_agentes.agc_conversacion.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then 'EN_ATENCION_ASESORA'
      when v_pide_humano then 'ESCALADO_HUMANO'
      when comun_agentes.agc_conversacion.cnv_estado_atencion = 'CERRADO' then
        case when v_ia_activa_por_regla then 'BOT_ACTIVO' else 'EN_ATENCION_ASESORA' end
      else comun_agentes.agc_conversacion.cnv_estado_atencion
    end,
    cnv_motivo_escalamiento = case
      when v_pide_humano then 'Solicitud directa de atención humana en WhatsApp'
      else comun_agentes.agc_conversacion.cnv_motivo_escalamiento
    end,
    cnv_ultimo_mensaje_texto = left(v_texto, 280),
    cnv_ultimo_mensaje_origen = 'CLIENTE',
    cnv_ultimo_mensaje_en = now(),
    cnv_no_leidos_asesora = comun_agentes.agc_conversacion.cnv_no_leidos_asesora + 1,
    cnv_mensajes_cliente_conteo = comun_agentes.agc_conversacion.cnv_mensajes_cliente_conteo + 1,
    cnv_ventana_24h_expira_en = now() + interval '24 hours',
    cnv_actualizado_en = now()
  returning * into v_cnv;

  -- Resolver cita / swipe-to-reply en WhatsApp (`context.id`) o botón de tarjeta de producto (`sel_prod::...`)
  if v_reply_wamid is not null then
    for v_cand in
      select msg_id_externo, msg_contenido, msg_autor_nombre, msg_detalle_mensaje
      from comun_agentes.agc_mensaje
      where msg_conversacion_id = v_cnv.cnv_id
        and msg_eliminado_en is null
      order by msg_creado_en desc
      limit 30
    loop
      if jsonb_typeof(v_cand.msg_detalle_mensaje->'mensajes_enviados') = 'array' then
        select e into v_sub_elem
        from jsonb_array_elements(v_cand.msg_detalle_mensaje->'mensajes_enviados') as e
        where e->>'wamid' = v_reply_wamid
           or e->>'ycloudId' = v_reply_wamid
        limit 1;
        if v_sub_elem is not null then
          v_reply_texto := nullif(btrim(coalesce(v_sub_elem->>'caption', v_sub_elem->>'texto', '')), '');
          v_reply_imagen_url := nullif(btrim(coalesce(v_sub_elem->>'imagenUrl', v_sub_elem->>'imagen_url', '')), '');
          v_reply_autor := coalesce(nullif(v_cand.msg_autor_nombre, ''), 'Tinkay');
          exit;
        end if;
      end if;

      if v_cand.msg_id_externo = v_reply_wamid then
        v_reply_texto := nullif(left(btrim(regexp_replace(coalesce(v_cand.msg_contenido, ''), '!\s*\[[^\]]*\]\s*\([^)]+\)', '', 'g')), 220), '');
        v_reply_imagen_url := coalesce(
          nullif(btrim(coalesce(v_cand.msg_detalle_mensaje->>'imagen_url', '')), ''),
          case when jsonb_typeof(v_cand.msg_detalle_mensaje->'imagenes_urls') = 'array'
            then nullif(btrim(coalesce(v_cand.msg_detalle_mensaje->'imagenes_urls'->>0, '')), '')
            else null
          end
        );
        v_reply_autor := coalesce(nullif(v_cand.msg_autor_nombre, ''), 'Tinkay');
        exit;
      end if;
    end loop;
  end if;

  if v_reply_texto is null and v_button_reply_id is not null and v_button_reply_id like 'sel_prod::%' then
    v_reply_texto := split_part(v_button_reply_id, '::', 2) ||
      case when nullif(split_part(v_button_reply_id, '::', 3), '') is not null
        then ', $' || split_part(v_button_reply_id, '::', 3)
        else ''
      end;
    v_reply_autor := 'Catálogo';
  end if;

  if v_reply_texto is not null or v_reply_imagen_url is not null then
    v_respuesta_a_json := jsonb_strip_nulls(jsonb_build_object(
      'wamid', v_reply_wamid,
      'texto', v_reply_texto,
      'imagen_url', v_reply_imagen_url,
      'autor', v_reply_autor
    ));
  end if;

  select etq_id into v_etq_wa_id
  from comun_agentes.agc_etiqueta
  where etq_negocio = v_negocio and etq_slug = 'origen-whatsapp' and etq_eliminado_en is null
  limit 1;

  if v_etq_wa_id is not null then
    insert into comun_agentes.agc_conversacion_etiqueta (cet_negocio, cet_conversacion_id, cet_etiqueta_id)
    values (v_negocio, v_cnv.cnv_id, v_etq_wa_id)
    on conflict (cet_conversacion_id, cet_etiqueta_id) do update set cet_eliminado_en = null;
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'CLIENTE', v_cnv.cnv_remitente_nombre,
    v_texto, v_tipo_bd, v_id_ext, 'ENTREGADO',
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'linea_codigo', v_linea.lwa_codigo,
      'linea_nombre', v_linea.lwa_nombre,
      'imagen_url', v_imagen_url,
      'audio_url', v_audio_url,
      'audio_mime', v_audio_mime,
      'documento_url', v_doc_url,
      'documento_nombre', v_doc_nombre,
      'latitud', v_lat,
      'longitud', v_lng,
      'button_reply_id', v_button_reply_id,
      'respuesta_a', v_respuesta_a_json
    ))
  )
  returning * into v_msg_ins;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object(
      'ok', true,
      'accion', case when v_ia_bloqueada_contacto then 'SILENCIADO_CONTACTO_PERSONAL' else 'SILENCIADO_HUMANO' end,
      'negocio', v_negocio,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_clave_hilo,
      'mensajeId', v_msg_ins.msg_id,
      'contenido', v_texto,
      'tipoMensaje', v_tipo_bd,
      'imagenUrl', v_imagen_url,
      'audioUrl', v_audio_url,
      'audioMime', v_audio_mime,
      'documentoUrl', v_doc_url,
      'documentoNombre', v_doc_nombre,
      'replyToWamid', v_reply_wamid,
      'replyToTexto', v_reply_texto,
      'replyToImagenUrl', v_reply_imagen_url,
      'replyToAutor', v_reply_autor,
      'buttonReplyId', v_button_reply_id,
      'remitenteNombre', v_cnv.cnv_remitente_nombre,
      'remitenteTelefono', v_cnv.cnv_remitente_telefono,
      'estadoAtencion', v_cnv.cnv_estado_atencion,
      'visibilidad', v_cnv.cnv_visibilidad,
      'titularPrivadoId', v_cnv.cnv_titular_privado_id,
      'lineaWhatsappId', v_linea.lwa_id,
      'lineaWhatsappNombre', v_linea.lwa_nombre,
      'lineaWhatsappCodigo', v_linea.lwa_codigo,
      'lineaWhatsappColor', v_linea.lwa_color_badge,
      'clasificacionContacto', v_clasif_efectiva
    );
  end if;

  v_habilitado := coalesce((v_aria.ari_detalle_aria->>'ycloud_habilitado')::boolean, false);
  if not v_habilitado then
    return jsonb_build_object(
      'ok', true,
      'accion', 'CANAL_SOLO_MONITOREO',
      'negocio', v_negocio,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_clave_hilo,
      'mensajeId', v_msg_ins.msg_id,
      'contenido', v_texto,
      'tipoMensaje', v_tipo_bd,
      'imagenUrl', v_imagen_url,
      'audioUrl', v_audio_url,
      'audioMime', v_audio_mime,
      'documentoUrl', v_doc_url,
      'documentoNombre', v_doc_nombre,
      'replyToWamid', v_reply_wamid,
      'replyToTexto', v_reply_texto,
      'replyToImagenUrl', v_reply_imagen_url,
      'replyToAutor', v_reply_autor,
      'buttonReplyId', v_button_reply_id,
      'remitenteNombre', v_cnv.cnv_remitente_nombre,
      'remitenteTelefono', v_cnv.cnv_remitente_telefono,
      'estadoAtencion', v_cnv.cnv_estado_atencion,
      'visibilidad', v_cnv.cnv_visibilidad,
      'titularPrivadoId', v_cnv.cnv_titular_privado_id,
      'lineaWhatsappId', v_linea.lwa_id,
      'lineaWhatsappNombre', v_linea.lwa_nombre,
      'lineaWhatsappCodigo', v_linea.lwa_codigo,
      'lineaWhatsappColor', v_linea.lwa_color_badge,
      'clasificacionContacto', v_clasif_efectiva
    );
  end if;

  v_lista_blanca := regexp_replace(coalesce(v_aria.ari_detalle_aria->>'ycloud_numeros_permitidos', ''), '[^0-9,;|\n]+', '', 'g');
  if btrim(regexp_replace(v_lista_blanca, '[,;|\n]', '', 'g')) <> '' then
    v_autorizado_ia := exists (
      select 1
      from regexp_split_to_table(coalesce(v_aria.ari_detalle_aria->>'ycloud_numeros_permitidos', ''), '[,;|\n]+') as item_num
      where length(regexp_replace(item_num, '\D', '', 'g')) >= 8
        and right(v_from_digitos, 9) = right(regexp_replace(item_num, '\D', '', 'g'), 9)
    );
    if not v_autorizado_ia then
      return jsonb_build_object(
        'ok', true,
        'accion', 'FUERA_LISTA_BLANCA',
        'negocio', v_negocio,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_clave_hilo,
        'mensajeId', v_msg_ins.msg_id,
        'contenido', v_texto,
        'tipoMensaje', v_tipo_bd,
        'imagenUrl', v_imagen_url,
        'audioUrl', v_audio_url,
        'audioMime', v_audio_mime,
        'documentoUrl', v_doc_url,
        'documentoNombre', v_doc_nombre,
        'replyToWamid', v_reply_wamid,
        'replyToTexto', v_reply_texto,
        'replyToImagenUrl', v_reply_imagen_url,
        'replyToAutor', v_reply_autor,
        'buttonReplyId', v_button_reply_id,
        'remitenteNombre', v_cnv.cnv_remitente_nombre,
        'remitenteTelefono', v_cnv.cnv_remitente_telefono,
        'estadoAtencion', v_cnv.cnv_estado_atencion,
        'visibilidad', v_cnv.cnv_visibilidad,
        'titularPrivadoId', v_cnv.cnv_titular_privado_id,
        'lineaWhatsappId', v_linea.lwa_id,
        'lineaWhatsappNombre', v_linea.lwa_nombre,
        'lineaWhatsappCodigo', v_linea.lwa_codigo,
        'lineaWhatsappColor', v_linea.lwa_color_badge
      );
    end if;
  end if;

  v_es_despedida_corta := (
    v_tipo_bd = 'TEXTO'
    and char_length(v_texto) <= 160
    and v_texto ~* '(hasta luego|hasta pronto|que tengas un (buen|excelente) d[ií]a|quedo a la orden|buena tarde)'
    and v_texto !~* '(\?|precio|cu[aá]nto|ramo|arreglo|flores|pedido|enviar|comprar|direcci[oó]n)'
  );

  if v_es_despedida_corta then
    select count(*) into v_conteo_despedidas
    from comun_agentes.agc_mensaje m
    where m.msg_conversacion_id = v_cnv.cnv_id
      and m.msg_origen = 'BOT_ARIA'
      and m.msg_creado_en >= now() - interval '5 minutes'
      and m.msg_contenido ~* '(hasta luego|hasta pronto|excelente d[ií]a|buena tarde)';

    if v_conteo_despedidas >= 1 then
      return jsonb_build_object(
        'ok', true,
        'accion', 'CORTE_BUCLE_DESPEDIDA',
        'negocio', v_negocio,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_clave_hilo,
        'mensajeId', v_msg_ins.msg_id,
        'contenido', v_texto,
        'remitenteNombre', v_cnv.cnv_remitente_nombre,
        'remitenteTelefono', v_cnv.cnv_remitente_telefono,
        'estadoAtencion', v_cnv.cnv_estado_atencion,
        'visibilidad', v_cnv.cnv_visibilidad,
        'titularPrivadoId', v_cnv.cnv_titular_privado_id,
        'lineaWhatsappId', v_linea.lwa_id,
        'lineaWhatsappNombre', v_linea.lwa_nombre,
        'lineaWhatsappCodigo', v_linea.lwa_codigo,
        'lineaWhatsappColor', v_linea.lwa_color_badge
      );
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'accion', 'INVOCAR_ARIA',
    'negocio', v_negocio,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_clave_hilo,
    'mensajeId', v_msg_ins.msg_id,
    'contenido', v_texto,
    'tipoMensaje', v_tipo_bd,
    'imagenUrl', v_imagen_url,
    'audioUrl', v_audio_url,
    'audioMime', v_audio_mime,
    'documentoUrl', v_doc_url,
    'documentoNombre', v_doc_nombre,
    'latitud', v_lat,
    'longitud', v_lng,
    'replyToWamid', v_reply_wamid,
    'replyToTexto', v_reply_texto,
    'replyToImagenUrl', v_reply_imagen_url,
    'replyToAutor', v_reply_autor,
    'buttonReplyId', v_button_reply_id,
    'remitenteNombre', v_cnv.cnv_remitente_nombre,
    'remitenteTelefono', v_cnv.cnv_remitente_telefono,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'visibilidad', v_cnv.cnv_visibilidad,
    'titularPrivadoId', v_cnv.cnv_titular_privado_id,
    'lineaWhatsappId', v_linea.lwa_id,
    'lineaWhatsappNombre', v_linea.lwa_nombre,
    'lineaWhatsappCodigo', v_linea.lwa_codigo,
    'lineaWhatsappRol', v_linea.lwa_rol_linea,
    'lineaWhatsappColor', v_linea.lwa_color_badge,
    'clasificacionContacto', v_clasif_efectiva
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_procesar_webhook_ycloud(text, text, text, jsonb) from public;
grant execute on function comun_comercio.com_fn_omnicanal_procesar_webhook_ycloud(text, text, text, jsonb) to anon, authenticated, service_role;

-- ============================================================================
-- 5. Envío de respuesta rápida determinista del sistema en WhatsApp
--    (2 botones de pago `Vía Transferencia | Tarjeta Crédito`, datos bancarios o link Plux)
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_whatsapp(
  p_token text,
  p_conversacion_id uuid,
  p_texto text,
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
  v_texto text := btrim(coalesce(p_texto, ''));
  v_img text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_envio_wa jsonb;
  v_msg_bot comun_agentes.agc_mensaje;
begin
  if v_texto = '' then
    return jsonb_build_object('ok', false, 'error', 'Texto de respuesta vacío.');
  end if;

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

  v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
    v_texto,
    v_img,
    null,
    null,
    v_cnv.cnv_linea_whatsapp_id,
    true,
    p_inbound_message_id,
    2.5
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    v_texto, case when v_img is not null then 'IMAGEN' else 'TEXTO' end,
    v_envio_wa->>'idExterno',
    case when coalesce((v_envio_wa->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio_wa->>'emisor',
      'imagen_url', v_img,
      'mensajes_enviados', v_envio_wa->'mensajesEnviados',
      'origen_respuesta', 'RESPUESTA_RAPIDA_SISTEMA',
      'error_whatsapp', case when not coalesce((v_envio_wa->>'ok')::boolean, false) then v_envio_wa->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_texto, 280),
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

revoke all on function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_whatsapp(text, uuid, text, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_whatsapp(text, uuid, text, text, text) to anon, authenticated, service_role;

-- ============================================================================
-- 6. RPCs seguras en `comun_comercio` para contexto webhook, notas internas y
--    reanudación de IA con resumen (evita acceso directo a esquema `comun_agentes`
--    que no está expuesto en PostgREST)
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_obtener_contexto_webhook_whatsapp(
  p_token text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_cnv comun_agentes.agc_conversacion;
  v_msgs jsonb := '[]'::jsonb;
  v_ctx_rean jsonb := null;
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_aria.ari_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_ctx_rean := v_cnv.cnv_detalle_conversacion->'contexto_reanudacion_ia';
  if v_ctx_rean is not null and coalesce((v_ctx_rean->>'consumido')::boolean, false) = false then
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{contexto_reanudacion_ia,consumido}',
             'true'::jsonb,
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'msg_id', sub.msg_id,
      'msg_origen', sub.msg_origen,
      'msg_autor_nombre', sub.msg_autor_nombre,
      'msg_contenido', sub.msg_contenido,
      'msg_detalle_mensaje', sub.msg_detalle_mensaje,
      'msg_creado_en', sub.msg_creado_en
    ) order by sub.msg_creado_en asc
  ), '[]'::jsonb)
  into v_msgs
  from (
    select msg_id, msg_origen, msg_autor_nombre, msg_contenido, msg_detalle_mensaje, msg_creado_en
    from comun_agentes.agc_mensaje
    where msg_conversacion_id = v_cnv.cnv_id
      and msg_eliminado_en is null
      and msg_origen in ('CLIENTE', 'BOT_ARIA', 'ASESORA_HUMANA')
    order by msg_creado_en desc
    limit 60
  ) sub;

  return jsonb_build_object(
    'ok', true,
    'datosVenta', coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb),
    'contextoReanudacionIa', v_ctx_rean,
    'mensajes', v_msgs
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_obtener_contexto_webhook_whatsapp(text, uuid) from public;
grant execute on function comun_comercio.com_fn_omnicanal_obtener_contexto_webhook_whatsapp(text, uuid) to anon, authenticated, service_role;

create or replace function comun_comercio.com_fn_omnicanal_registrar_nota_interna_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_autor text,
  p_contenido text,
  p_detalle jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_msg_id uuid;
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_aria.ari_negocio, p_conversacion_id, 'NOTA_INTERNA',
    coalesce(nullif(btrim(p_autor), ''), 'Alerta Atención Humana'),
    btrim(coalesce(p_contenido, '')), 'TEXTO', 'ENTREGADO',
    coalesce(p_detalle, '{}'::jsonb)
  )
  returning msg_id into v_msg_id;

  return jsonb_build_object('ok', true, 'mensajeId', v_msg_id);
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_registrar_nota_interna_webhook(text, uuid, text, text, jsonb) from public;
grant execute on function comun_comercio.com_fn_omnicanal_registrar_nota_interna_webhook(text, uuid, text, text, jsonb) to anon, authenticated, service_role;

create or replace function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(
  p_negocio text,
  p_conversacion_id uuid,
  p_contexto_para_aria text,
  p_resumen_ejecutivo text,
  p_responder_pendiente boolean default false,
  p_prompt_pendiente text default null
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
  v_token_wa text;
  v_res_aria jsonb := null;
  v_respondio boolean := false;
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
      'contexto', coalesce(p_contexto_para_aria, ''),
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
  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Traspaso a IA · Resumen',
    v_texto_nota, 'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'REANUDACION_IA_RESUMEN')
  );

  if coalesce(p_responder_pendiente, false)
     and lower(coalesce(v_cnv.cnv_canal, '')) = 'whatsapp'
     and nullif(btrim(coalesce(p_prompt_pendiente, '')), '') is not null then
    select * into v_aria
    from comun_configuracion.cfg_aria a
    where a.ari_negocio = v_negocio
      and a.ari_eliminado_en is null
    limit 1;

    v_token_wa := btrim(coalesce(v_aria.ari_detalle_aria->>'ycloud_webhook_token', ''));
    if v_token_wa <> '' then
      v_res_aria := comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(
        v_token_wa,
        v_cnv.cnv_id,
        p_prompt_pendiente,
        null,
        null
      );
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
    'respondioPendiente', v_respondio,
    'respuestaAria', v_res_aria->>'respuestaAria',
    'mensajeAriaId', v_res_aria->>'mensajeId',
    'autorAria', v_res_aria->>'autorNombre'
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(text, uuid, text, text, boolean, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(text, uuid, text, text, boolean, text) to authenticated, service_role;

-- ============================================================================
-- 7. RPC segura para generar link de pago (`/pagar/{token}`) desde webhook WA
--    cuando el cliente presiona "Tarjeta Crédito" y ya existe valor del producto
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_crear_link_pago_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_monto_total numeric,
  p_concepto text default 'Pedido floral Tinkay',
  p_costo_envio numeric default 0,
  p_cliente_nombre text default 'Cliente WhatsApp',
  p_cliente_telefono text default '',
  p_fecha_entrega text default null,
  p_franja_hora text default null,
  p_direccion_entrega text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_wh text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_total numeric(12,2);
  v_flete numeric(12,2);
  v_base0_centavos integer;
  v_concepto text;
  v_cliente_nombre text;
  v_cliente_tel text;
  v_prefijo text;
  v_token_pago text;
  v_prf_id uuid;
  v_prf_secuencial bigint;
  v_codigo text;
  v_comprador jsonb;
  v_detalle jsonb;
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token_wh
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  v_negocio := comun_comercio.com_fn_omnicanal_negocio_canonico(v_aria.ari_negocio);
  v_total := round(coalesce(p_monto_total, 0)::numeric, 2);
  v_flete := greatest(0, round(coalesce(p_costo_envio, 0)::numeric, 2));
  if v_total < 0.50 or v_total > 50000 then
    return jsonb_build_object('ok', false, 'error', 'El monto debe estar entre $0.50 y $50,000.00 USD.');
  end if;

  v_base0_centavos := round(v_total * 100)::integer;
  v_concepto := left(coalesce(nullif(btrim(p_concepto), ''), 'Pedido floral personalizado'), 240);
  v_cliente_nombre := left(coalesce(nullif(btrim(p_cliente_nombre), ''), 'Cliente WhatsApp'), 160);
  v_cliente_tel := left(coalesce(nullif(btrim(p_cliente_telefono), ''), ''), 40);

  v_prefijo := case v_negocio
    when 'tinkay' then 'TNK'
    when 'margaritas' then 'MRG'
    when 'fastfix' then 'FFH'
    else 'TRQ'
  end;

  v_token_pago := replace(gen_random_uuid()::text, '-', '');

  v_comprador := jsonb_build_object(
    'nombreCompleto', v_cliente_nombre,
    'nombre', v_cliente_nombre,
    'identificacion', '9999999999999',
    'correo', '',
    'whatsapp', v_cliente_tel,
    'telefono', v_cliente_tel,
    'autorizaWhatsapp', true
  );

  v_detalle := jsonb_build_object(
    'tipo_origen', 'LINK_PAGO_CHAT',
    'estado', 'PENDIENTE_PAGO',
    'concepto', v_concepto,
    'conversacion_id', p_conversacion_id,
    'generado_desde', 'BOTON_TARJETA_WHATSAPP',
    'metodo_pago_preferido', 'tarjeta',
    'comprador', v_comprador,
    'entrega', jsonb_strip_nulls(jsonb_build_object(
      'fecha', nullif(btrim(coalesce(p_fecha_entrega, '')), ''),
      'franja', nullif(btrim(coalesce(p_franja_hora, '')), ''),
      'direccion', nullif(btrim(coalesce(p_direccion_entrega, '')), '')
    )),
    'subtotal_base_imponible', v_total,
    'total_iva', 0,
    'total_flete', v_flete,
    'total_pagar', v_total,
    'base_iva_0_centavos', v_base0_centavos,
    'base_iva_gravada_centavos', 0,
    'monto_abonado_usd', 0,
    'saldo_pendiente_usd', v_total,
    'items', jsonb_build_array(
      jsonb_build_object(
        'descripcion', v_concepto,
        'producto_nombre', v_concepto,
        'cantidad', 1,
        'precio_unitario', v_total,
        'impuesto', 'IVA_0',
        'total_linea', v_total
      )
    )
  );

  insert into comun_comercio.com_proforma (
    prf_negocio,
    prf_cliente_nombre,
    prf_cliente_contacto,
    prf_estado,
    prf_subtotal,
    prf_descuento,
    prf_iva,
    prf_total,
    prf_token_aprobacion,
    prf_vigencia_dias,
    prf_observaciones,
    prf_detalle_proforma
  ) values (
    v_negocio,
    v_cliente_nombre,
    v_comprador,
    'PENDIENTE_PAGO',
    v_total,
    0,
    0,
    v_total,
    v_token_pago,
    7,
    v_concepto,
    v_detalle
  )
  returning prf_id, prf_secuencial, prf_token_aprobacion
  into v_prf_id, v_prf_secuencial, v_token_pago;

  v_codigo := v_prefijo || '-LNK-' || lpad(v_prf_secuencial::text, 4, '0');

  update comun_comercio.com_proforma
     set prf_detalle_proforma = prf_detalle_proforma || jsonb_build_object(
       'codigo_proforma', v_codigo,
       'codigo_orden', v_codigo,
       'grupo_proforma_id', v_prf_id::text
     ),
         prf_actualizado_en = now()
   where prf_id = v_prf_id;

  insert into comun_comercio.com_proforma_item (
    pfi_negocio,
    pfi_proforma_id,
    pfi_es_item_libre,
    pfi_descripcion,
    pfi_cantidad,
    pfi_precio_unitario,
    pfi_descuento,
    pfi_impuesto,
    pfi_total_linea,
    pfi_detalle_item
  ) values (
    v_negocio,
    v_prf_id,
    true,
    v_concepto,
    1,
    v_total,
    0,
    'IVA_0',
    v_total,
    jsonb_build_object('origen', 'LINK_PAGO_CHAT', 'iva_porcentaje', 0)
  );

  if p_conversacion_id is not null then
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
               'codigoPedido', v_codigo,
               'estadoCobro', 'PENDIENTE_PAGO'
             ),
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = p_conversacion_id
       and cnv_negocio = v_negocio;
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_prf_id,
    'codigo', v_codigo,
    'tokenAprobacion', v_token_pago,
    'total', v_total
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_crear_link_pago_webhook(text, uuid, numeric, text, numeric, text, text, text, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_crear_link_pago_webhook(text, uuid, numeric, text, numeric, text, text, text, text, text) to anon, authenticated, service_role;

-- ============================================================================
-- 8. Confirmación de pago en chat (webhook Plux tarjeta o validación Admin transferencia)
--    + solicitud automática de datos post-pago (quién recibe + dedicatoria) o confirmación final
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(
  p_negocio text,
  p_conversacion_id uuid default null,
  p_proforma_id uuid default null,
  p_metodo text default 'TRANSFERENCIA_ADMIN',
  p_referencia text default null,
  p_desde_webhook_plux boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_conv_id uuid := p_conversacion_id;
  v_prf comun_comercio.com_proforma;
  v_cnv comun_agentes.agc_conversacion;
  v_dv jsonb := '{}'::jsonb;
  v_tiene_recibe boolean := false;
  v_tiene_tarjeta boolean := false;
  v_msg_postpago text;
  v_nota_txt text;
  v_envio_wa jsonb := null;
  v_msg_bot comun_agentes.agc_mensaje;
begin
  if not coalesce(p_desde_webhook_plux, false) then
    if v_uid is null or not comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio) then
      return jsonb_build_object(
        'ok', false,
        'error', 'Solo un Administrador puede validar recibos de pago por transferencia.'
      );
    end if;
  end if;

  if v_conv_id is null and p_proforma_id is not null then
    select * into v_prf
    from comun_comercio.com_proforma
    where prf_id = p_proforma_id
      and prf_eliminado_en is null
    limit 1;
    if v_prf.prf_id is not null
       and coalesce(v_prf.prf_detalle_proforma->>'conversacion_id', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_conv_id := (v_prf.prf_detalle_proforma->>'conversacion_id')::uuid;
      v_negocio := comun_comercio.com_fn_omnicanal_negocio_canonico(v_prf.prf_negocio);
    end if;
  end if;

  if v_conv_id is null then
    return jsonb_build_object('ok', false, 'error', 'No hay conversación vinculada a este pago.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = v_conv_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_dv := coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_dv := v_dv || jsonb_build_object(
    'estadoCobro', 'PAGADO',
    'pagoConfirmadoEn', now(),
    'pagoMetodoConfirmado', coalesce(nullif(btrim(p_metodo), ''), 'TRANSFERENCIA_ADMIN'),
    'comprobantePendienteValidacion', false,
    'alertaAtencionHumanaRevisada', true
  );

  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{datos_venta}',
           v_dv,
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  v_nota_txt := case
    when coalesce(p_desde_webhook_plux, false) then
      '💳 Pago con tarjeta confirmado automáticamente (Plux' ||
      case when nullif(btrim(coalesce(p_referencia, '')), '') is not null then ' · Ref. ' || btrim(p_referencia) else '' end || ').'
    else
      '✅ Pago por transferencia validado por Administrador' ||
      case when nullif(btrim(coalesce(p_referencia, '')), '') is not null then ' · Ref. ' || btrim(p_referencia) else '' end || '.'
  end;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Confirmación de Pago',
    v_nota_txt, 'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'PAGO_CONFIRMADO', 'metodo', p_metodo)
  );

  v_tiene_recibe := btrim(coalesce(v_dv->>'quienRecibe', '')) <> '';
  v_tiene_tarjeta := btrim(coalesce(v_dv->>'dedicatoriaTarjeta', '')) <> '';

  if not v_tiene_recibe and not v_tiene_tarjeta then
    v_msg_postpago := '¡Pago confirmado! 🌸 Muchas gracias. Para coordinar la entrega de su pedido, por favor compártenos:' || E'\n' ||
      '1) Nombre y número celular de quién recibe el arreglo' || E'\n' ||
      '2) Mensaje y firma para la tarjeta de dedicatoria 💌';
  elsif not v_tiene_recibe then
    v_msg_postpago := '¡Pago confirmado! 🌸 Solo nos falta el nombre y número celular de quién recibe el arreglo para coordinar la entrega. 💐';
  elsif not v_tiene_tarjeta then
    v_msg_postpago := '¡Pago confirmado! 🌸 Solo nos falta el mensaje y la firma para imprimir en la tarjeta de dedicatoria. 💌';
  else
    v_msg_postpago := '¡Pago confirmado! 🌸 Ya contamos con toda la información para coordinar la elaboración y entrega de su pedido. Le avisaremos apenas salga a ruta. 🙏💐';
  end if;

  if lower(coalesce(v_cnv.cnv_canal, '')) = 'whatsapp' then
    v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
      v_negocio,
      coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
      v_msg_postpago,
      null,
      null,
      null,
      v_cnv.cnv_linea_whatsapp_id,
      false,
      null,
      0
    );
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', 'Tinkay · Confirmación de Pago',
    v_msg_postpago, 'TEXTO', v_envio_wa->>'idExterno', 'ENVIADO',
    jsonb_build_object('origen_respuesta', 'POST_PAGO_AUTOMATICO')
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_msg_postpago, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'mensajePostPago', v_msg_postpago,
    'faltanDatosPostPago', (not v_tiene_recibe or not v_tiene_tarjeta)
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean) from public;
grant execute on function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean) to anon, authenticated, service_role;

-- ============================================================================
-- 9. Información detallada de producto + enlace web + "Ejemplos Reales 📸" (Google Photos)
--    al pulsar el botón "Más información" en tarjetas de producto de WhatsApp
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_obtener_info_producto_whatsapp(
  p_token text,
  p_nombre_busqueda text,
  p_precio_hint numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_q text := lower(btrim(coalesce(p_nombre_busqueda, '')));
  v_q_base text := lower(btrim(regexp_replace(coalesce(p_nombre_busqueda, ''), '\s*[\(,—–\-].*$', '')));
  v_rec record;
  v_album text;
  v_otras jsonb := '[]'::jsonb;
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token inválido.');
  end if;

  v_negocio := comun_comercio.com_fn_omnicanal_negocio_canonico(v_aria.ari_negocio);

  select
    p.pro_id,
    p.pro_nombre,
    p.pro_slug,
    p.pro_descripcion,
    p.pro_detalle_producto,
    v.var_id,
    v.var_nombre,
    v.var_sku,
    v.var_precio,
    v.var_detalle_variante,
    (
      (case when lower(p.pro_nombre) = v_q then 200 else 0 end) +
      (case when lower(p.pro_nombre || ' (' || coalesce(v.var_nombre, '') || ')') = v_q then 260 else 0 end) +
      (case when v_q <> '' and lower(p.pro_nombre || ' ' || coalesce(v.var_nombre, '')) like '%' || v_q || '%' then 140 else 0 end) +
      (case when v_q_base <> '' and length(v_q_base) >= 3 and lower(p.pro_nombre) like '%' || v_q_base || '%' then 100 else 0 end) +
      (case when v_q <> '' and length(p.pro_nombre) >= 3 and v_q like '%' || lower(p.pro_nombre) || '%' then 95 else 0 end) +
      (case when v_q <> '' and v.var_nombre is not null and v.var_nombre <> '' and v_q like '%' || lower(v.var_nombre) || '%' then 45 else 0 end) +
      (case when p_precio_hint is not null and p_precio_hint > 0 and abs(coalesce(v.var_precio, 0) - p_precio_hint) <= 1.0 then 80 else 0 end)
    ) as score
  into v_rec
  from comun_comercio.com_producto p
  left join comun_comercio.com_variante v
    on v.var_producto_id = p.pro_id
   and v.var_eliminado_en is null
   and coalesce(v.var_activo, true) = true
  where p.pro_negocio = v_negocio
    and p.pro_eliminado_en is null
    and coalesce(p.pro_activo, true) = true
  order by score desc, p.pro_destacado desc nulls last, v.var_precio asc nulls last
  limit 1;

  if v_rec.pro_id is null or coalesce(v_rec.score, 0) < 40 then
    return jsonb_build_object('ok', false, 'error', 'Producto no encontrado.');
  end if;

  v_album := coalesce(
    nullif(btrim(coalesce(v_rec.var_detalle_variante->>'album_url', '')), ''),
    nullif(btrim(coalesce(v_rec.var_detalle_variante->>'album_fotos_url', '')), ''),
    nullif(btrim(coalesce(v_rec.pro_detalle_producto->>'album_fotos_url', '')), ''),
    nullif(btrim(coalesce(v_rec.pro_detalle_producto->>'album_url', '')), '')
  );

  select coalesce(jsonb_agg(
    jsonb_build_object('nombre', v2.var_nombre, 'precio', v2.var_precio)
    order by v2.var_precio asc nulls last
  ), '[]'::jsonb)
  into v_otras
  from comun_comercio.com_variante v2
  where v2.var_producto_id = v_rec.pro_id
    and v2.var_eliminado_en is null
    and coalesce(v2.var_activo, true) = true;

  return jsonb_build_object(
    'ok', true,
    'nombre', v_rec.pro_nombre,
    'varianteNombre', v_rec.var_nombre,
    'sku', v_rec.var_sku,
    'slug', v_rec.pro_slug,
    'precio', coalesce(v_rec.var_precio, p_precio_hint),
    'descripcionCorta', nullif(btrim(coalesce(v_rec.pro_detalle_producto->>'descripcion_corta', '')), ''),
    'descripcionLarga', nullif(btrim(coalesce(v_rec.pro_descripcion, '')), ''),
    'detalleVariante', nullif(btrim(coalesce(v_rec.var_detalle_variante->>'detalle', '')), ''),
    'albumFotosUrl', v_album,
    'variantes', v_otras
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_obtener_info_producto_whatsapp(text, text, numeric) from public;
grant execute on function comun_comercio.com_fn_omnicanal_obtener_info_producto_whatsapp(text, text, numeric) to anon, authenticated, service_role;
