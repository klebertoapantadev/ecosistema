-- =============================================================================
-- Omnicanal: Capturar `sticker.link` (WebP estático y animado) desde YCloud
-- tanto en mensajes entrantes del cliente como en ecos desde WhatsApp Móvil.
-- Al guardar `v_tipo_bd = 'IMAGEN'`, `v_imagen_url = sticker.link` y
-- `v_texto = '![Sticker](...)'`, el webhook de Node espeja automáticamente el
-- archivo `.webp` a `comun-publico` y la consola muestra el sticker real.
-- =============================================================================

do $$
declare
  v_def text;
  v_buscar_echo text := $s$    elsif v_msg_tipo = 'document' then
      v_tipo_bd := 'DOCUMENTO';
      v_doc_url := nullif(btrim(coalesce(v_msg_obj->'document'->>'link', '')), '');
      v_doc_nombre := coalesce(nullif(btrim(coalesce(v_msg_obj->'document'->>'filename', '')), ''), 'documento');
      v_texto := '📄 Documento enviado desde WhatsApp Móvil: ' || v_doc_nombre;
    else$s$;
  v_reemplazo_echo text := $s$    elsif v_msg_tipo = 'sticker' then
      v_tipo_bd := 'IMAGEN';
      v_imagen_url := nullif(btrim(coalesce(v_msg_obj->'sticker'->>'link', '')), '');
      v_texto := case
        when v_imagen_url is not null then '![Sticker](' || v_imagen_url || ')'
        else '🏷️ Sticker'
      end;
    elsif v_msg_tipo = 'document' then
      v_tipo_bd := 'DOCUMENTO';
      v_doc_url := nullif(btrim(coalesce(v_msg_obj->'document'->>'link', '')), '');
      v_doc_nombre := coalesce(nullif(btrim(coalesce(v_msg_obj->'document'->>'filename', '')), ''), 'documento');
      v_texto := '📄 Documento enviado desde WhatsApp Móvil: ' || v_doc_nombre;
    else$s$;
  v_buscar_in text := $s$  elsif v_msg_tipo = 'document' then
    v_tipo_bd := 'DOCUMENTO';
    v_doc_url := nullif(btrim(coalesce(v_in->'document'->>'link', '')), '');
    v_doc_nombre := coalesce(nullif(btrim(coalesce(v_in->'document'->>'filename', '')), ''), 'archivo');
    v_texto := '📄 Documento recibido: ' || v_doc_nombre;
  else$s$;
  v_reemplazo_in text := $s$  elsif v_msg_tipo = 'sticker' then
    v_tipo_bd := 'IMAGEN';
    v_imagen_url := nullif(btrim(coalesce(v_in->'sticker'->>'link', '')), '');
    v_texto := case
      when v_imagen_url is not null then '![Sticker](' || v_imagen_url || ')'
      else '🏷️ Sticker'
    end;
  elsif v_msg_tipo = 'document' then
    v_tipo_bd := 'DOCUMENTO';
    v_doc_url := nullif(btrim(coalesce(v_in->'document'->>'link', '')), '');
    v_doc_nombre := coalesce(nullif(btrim(coalesce(v_in->'document'->>'filename', '')), ''), 'archivo');
    v_texto := '📄 Documento recibido: ' || v_doc_nombre;
  else$s$;
begin
  select pg_get_functiondef('comun_comercio.com_fn_omnicanal_procesar_webhook_ycloud(text,text,text,jsonb)'::regprocedure)
    into v_def;

  -- Normalizar CRLF -> LF para reemplazo exacto
  v_def := replace(v_def, E'\r\n', E'\n');

  if position('elsif v_msg_tipo = ''sticker'' then' in v_def) = 0 then
    if position(v_buscar_echo in v_def) = 0 then
      raise exception 'No se encontró el bloque echo document en com_fn_omnicanal_procesar_webhook_ycloud';
    end if;
    if position(v_buscar_in in v_def) = 0 then
      raise exception 'No se encontró el bloque inbound document en com_fn_omnicanal_procesar_webhook_ycloud';
    end if;

    v_def := replace(v_def, v_buscar_echo, v_reemplazo_echo);
    v_def := replace(v_def, v_buscar_in, v_reemplazo_in);
    execute v_def;
  end if;
end $$;
