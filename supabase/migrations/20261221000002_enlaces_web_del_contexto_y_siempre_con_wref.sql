-- =====================================================================================
-- Enlaces a la web en las respuestas de Carolina por WhatsApp (21-dic-2026, chat 4490326e)
--
-- Problema: el contexto le dio "https://www.tinkay.net/categoria/arreglos-florales?wref=WA-…",
-- pero el modelo escribió su propio enlace "https://www.tinkay.net/?buscar=entrega+inmediata",
-- sin el código del chat (wref). Sin wref la web no sabe que el cliente viene de WhatsApp y no
-- muestra "Comprar" por WhatsApp (muestra el pago web).
--
-- Cambio en com_fn_omnicanal_responder_whatsapp_con_aria (parche sobre la función vigente):
--  1) Un enlace de catálogo (tinkay.net/?buscar=… o /categoria/…) que NO estaba en el contexto se
--     reemplaza por el enlace de catálogo que sí le dimos.
--  2) Todo enlace a tinkay.net (catálogo, producto, categoría, tarjeta de ejemplo, clientes,
--     políticas) sale con el código del chat (?wref=WA-…), tomado del contexto.
-- Se puede ejecutar más de una vez (si ya está aplicado, no hace nada).
-- =====================================================================================

do $do$
declare
  v_oid oid := to_regprocedure('comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text)');
  v_def text;
  v_ancla_decl constant text := $a$  v_wref_prompt text := null;$a$;
  v_ancla_prod constant text := $a$  v_respuesta := regexp_replace(v_respuesta, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi');$a$;
  v_ancla text;
  v_n int;
begin
  if v_oid is null then
    raise exception 'No existe com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text).';
  end if;
  select pg_catalog.pg_get_functiondef(v_oid) into v_def;
  if position('v_url_catalogo_ctx' in v_def) > 0 then
    raise notice 'El parche de enlaces ya estaba aplicado.';
    return;
  end if;

  foreach v_ancla in array array[v_ancla_decl, v_ancla_prod] loop
    v_n := (length(v_def) - length(replace(v_def, v_ancla, ''))) / greatest(length(v_ancla), 1);
    if v_n <> 1 then
      raise exception 'Ancla no encontrada (o repetida: %): %', v_n, v_ancla;
    end if;
  end loop;

  v_def := replace(v_def, v_ancla_decl, v_ancla_decl || $a$
  v_wref_chat text := null;
  v_url_catalogo_ctx text := null;
  v_url_resp text := null;
  v_url_nueva text := null;$a$);

  v_def := replace(v_def, v_ancla_prod, v_ancla_prod || $a$

  -- Enlaces a la web: solo los de catálogo que le dimos en el contexto y siempre con el código del chat.
  v_wref_chat := substring(coalesce(p_prompt, '') from '[?&]wref=(WA-[A-Za-z0-9]+)');
  v_url_catalogo_ctx := substring(
    coalesce(p_prompt, '')
    from '(https?://(?:www\.)?tinkay\.net/(?:categoria/[A-Za-z0-9\-]+|\?buscar=[^\s"''\]\)<>&]+)(?:[?&]wref=WA-[A-Za-z0-9]+)?)'
  );
  if v_url_catalogo_ctx is not null then
    for v_url_resp in
      select distinct m[1]
        from regexp_matches(
          v_respuesta,
          '(https?://(?:www\.)?tinkay\.net/(?:\?buscar=|categoria/)[^\s"''\]\)<>]*[^\s"''\]\)<>.,;:!?])',
          'gi'
        ) as m
    loop
      if position(regexp_replace(v_url_resp, '[?&]wref=[^&#\s]*', '', 'gi') in coalesce(p_prompt, '')) = 0 then
        v_respuesta := replace(v_respuesta, v_url_resp, v_url_catalogo_ctx);
      end if;
    end loop;
  end if;
  if v_wref_chat is not null then
    for v_url_resp in
      select distinct m[1]
        from regexp_matches(
          v_respuesta,
          '(https?://(?:www\.)?tinkay\.net(?:/(?:\?|categoria/|producto/|tarjeta-ejemplo/|nuestros-clientes|politicas-entrega)(?:[^\s"''\]\)<>]*[^\s"''\]\)<>.,;:!?])?)?)',
          'gi'
        ) as m
    loop
      if v_url_resp !~* '[?&]wref=' then
        v_url_nueva := v_url_resp || case when position('?' in v_url_resp) > 0 then '&' else '?' end || 'wref=' || v_wref_chat;
        -- Reemplazo exacto (que no tome como prefijo un enlace más largo).
        v_respuesta := regexp_replace(
          v_respuesta,
          regexp_replace(v_url_resp, '([.*+?^${}()|\[\]\\])', '\\\1', 'g') || '(?![^\s"''\]\)<>.,;:!?])',
          replace(replace(v_url_nueva, '\', '\\'), '&', '\&'),
          'g'
        );
      end if;
    end loop;
  end if;$a$);

  execute v_def;
  raise notice 'Parche de enlaces aplicado.';
end
$do$;

-- Verificación: debe devolver true.
select position('v_url_catalogo_ctx' in pg_get_functiondef(
  'comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text)'::regprocedure
)) > 0 as parche_enlaces_web;
