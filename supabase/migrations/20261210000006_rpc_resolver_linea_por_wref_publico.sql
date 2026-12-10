-- ============================================================================
-- Migración: 20261210000006_rpc_resolver_linea_por_wref_publico.sql
-- Propósito:
--   1. Implementar `comun_comercio.com_fn_generar_wref_whatsapp(text)` idéntico
--      bit a bit a `generarCodigoRefWhatsapp` en TypeScript (FNV-1a 32-bit + base36).
--   2. Exponer RPC público `SECURITY DEFINER` `com_fn_omnicanal_resolver_linea_por_wref`
--      (solo devuelve datos públicos de la línea comercial de WhatsApp: número E.164
--      y nombre de línea, NUNCA PII del cliente) para que la Tienda Web transforme
--      el botón "Comprar" en "Comprar [WhatsApp]" apuntando a la línea exacta del chat
--      y registre la visita del puente omnicanal aunque el visitante sea anónimo.
-- ============================================================================

create or replace function comun_comercio.com_fn_base36_uint32(p_val bigint)
returns text
language plpgsql
immutable
as $$
declare
  v_chars constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_n bigint := greatest(0, p_val);
  v_out text := '';
  v_rem integer;
begin
  if v_n = 0 then
    return '0';
  end if;
  while v_n > 0 loop
    v_rem := (v_n % 36)::integer;
    v_out := substr(v_chars, v_rem + 1, 1) || v_out;
    v_n := v_n / 36;
  end loop;
  return v_out;
end;
$$;

create or replace function comun_comercio.com_fn_generar_wref_whatsapp(p_conversacion_id text)
returns text
language plpgsql
immutable
as $$
declare
  v_txt text := btrim(coalesce(p_conversacion_id, 'eco'));
  v_len integer;
  v_i integer;
  v_ch bigint;
  v_h1 bigint := 2166136261; -- 0x811c9dc5
  v_h2 bigint := 16777619;   -- 0x01000193
  v_comb text;
begin
  if v_txt = '' then
    v_txt := 'eco';
  end if;
  v_len := char_length(v_txt);
  for v_i in 0..(v_len - 1) loop
    v_ch := ascii(substr(v_txt, v_i + 1, 1))::bigint;
    v_h1 := mod(((v_h1 # v_ch)::numeric * 16777619::numeric), 4294967296::numeric)::bigint;
    v_h2 := mod(((v_h2 # (v_ch + v_i))::numeric * 2246822507::numeric), 4294967296::numeric)::bigint;
  end loop;
  v_comb := comun_comercio.com_fn_base36_uint32(v_h1) || comun_comercio.com_fn_base36_uint32(v_h2);
  return 'WA-' || left(v_comb || '8K4P2M', 6);
end;
$$;

create or replace function comun_comercio.com_fn_omnicanal_resolver_linea_por_wref(
  p_negocio text,
  p_wref text,
  p_visita jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_wref text := upper(btrim(coalesce(p_wref, '')));
  v_cnv record;
  v_lwa record;
  v_det jsonb;
  v_puente jsonb;
  v_hist jsonb;
  v_prod_slug text;
  v_prod_nom text;
  v_ahora text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if v_wref !~ '^WA-[A-Z0-9]{4,10}$' then
    return jsonb_build_object('ok', false, 'error', 'Código wref inválido.');
  end if;

  -- Buscar conversación WhatsApp más reciente que coincida por puente guardado o por hash wref
  select
    c.cnv_id,
    c.cnv_linea_whatsapp_id,
    c.cnv_detalle_conversacion,
    l.lwa_numero_e164,
    l.lwa_nombre,
    l.lwa_codigo
  into v_cnv
  from (
    select
      cnv_id,
      cnv_linea_whatsapp_id,
      cnv_detalle_conversacion,
      cnv_ultimo_mensaje_en
    from comun_agentes.agc_conversacion
    where cnv_negocio = v_negocio
      and cnv_canal = 'whatsapp'
      and cnv_eliminado_en is null
    order by cnv_ultimo_mensaje_en desc
    limit 400
  ) c
  left join comun_agentes.agc_linea_whatsapp l
    on l.lwa_id = c.cnv_linea_whatsapp_id
   and l.lwa_eliminado_en is null
  where upper(coalesce(c.cnv_detalle_conversacion->'puente_omnicanal'->>'wref', '')) = v_wref
     or comun_comercio.com_fn_generar_wref_whatsapp(c.cnv_id::text) = v_wref
  order by c.cnv_ultimo_mensaje_en desc
  limit 1;

  if v_cnv.cnv_id is not null then
    -- Registrar visita web en el puente de la conversación si se envía detalle de visita
    if p_visita is not null and jsonb_typeof(p_visita) = 'object' then
      v_det := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);
      v_puente := coalesce(v_det->'puente_omnicanal', '{}'::jsonb);
      v_hist := coalesce(v_puente->'historialVisitasWeb', '[]'::jsonb);
      v_prod_nom := nullif(btrim(coalesce(p_visita->>'productoNombre', '')), '');
      v_prod_slug := nullif(btrim(coalesce(p_visita->>'productoSlug', '')), '');

      v_puente := v_puente || jsonb_build_object(
        'wref', v_wref,
        'origenInicial', coalesce(nullif(v_puente->>'origenInicial', ''), 'WHATSAPP_A_WEB'),
        'vinculadoEn', coalesce(nullif(v_puente->>'vinculadoEn', ''), v_ahora)
      );

      if nullif(btrim(coalesce(p_visita->>'refWeb', '')), '') is not null then
        v_puente := v_puente || jsonb_build_object('refWeb', upper(btrim(p_visita->>'refWeb')));
      end if;

      if v_prod_nom is not null then
        v_puente := v_puente || jsonb_build_object(
          'ultimoProductoVistoWeb',
          jsonb_build_object(
            'productoNombre', left(v_prod_nom, 160),
            'productoSlug', left(coalesce(v_prod_slug, ''), 160),
            'varianteNombre', nullif(left(btrim(coalesce(p_visita->>'varianteNombre', '')), 120), ''),
            'pvp', case when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$' then (p_visita->>'pvp')::numeric else null end,
            'urlPagina', nullif(left(btrim(coalesce(p_visita->>'urlPagina', '')), 500), ''),
            'vistoEn', v_ahora
          )
        );
      end if;

      update comun_agentes.agc_conversacion
         set cnv_detalle_conversacion = jsonb_set(v_det, '{puente_omnicanal}', v_puente, true),
             cnv_actualizado_en = now()
       where cnv_id = v_cnv.cnv_id;
    end if;

    if nullif(btrim(coalesce(v_cnv.lwa_numero_e164, '')), '') is not null then
      return jsonb_build_object(
        'ok', true,
        'encontrado', true,
        'wref', v_wref,
        'lineaTelefono', v_cnv.lwa_numero_e164,
        'lineaNombre', coalesce(v_cnv.lwa_nombre, 'WhatsApp'),
        'lineaCodigo', coalesce(v_cnv.lwa_codigo, 'principal')
      );
    end if;
  end if;

  -- Respaldo: línea principal activa del negocio
  select lwa_numero_e164, lwa_nombre, lwa_codigo
  into v_lwa
  from comun_agentes.agc_linea_whatsapp
  where lwa_negocio = v_negocio
    and lwa_eliminado_en is null
    and coalesce(lwa_activo, true) = true
  order by coalesce(lwa_es_principal, false) desc, lwa_creado_en asc
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'encontrado', (v_cnv.cnv_id is not null),
    'wref', v_wref,
    'lineaTelefono', coalesce(v_lwa.lwa_numero_e164, null),
    'lineaNombre', coalesce(v_lwa.lwa_nombre, null),
    'lineaCodigo', coalesce(v_lwa.lwa_codigo, null)
  );
end;
$$;

grant execute on function comun_comercio.com_fn_generar_wref_whatsapp(text) to anon, authenticated;
grant execute on function comun_comercio.com_fn_omnicanal_resolver_linea_por_wref(text, text, jsonb) to anon, authenticated;
