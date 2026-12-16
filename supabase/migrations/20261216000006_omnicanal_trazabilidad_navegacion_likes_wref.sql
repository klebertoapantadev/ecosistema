-- ============================================================================
-- Migración: 20261216000006_omnicanal_trazabilidad_navegacion_likes_wref.sql
-- Propósito:
--   Ampliar `com_fn_omnicanal_resolver_linea_por_wref` para registrar con `?wref=`
--   toda la actividad web del cliente de WhatsApp:
--     1) Navegación por categorías/secciones (`NAVEGACION_CATEGORIA`)
--     2) Búsquedas en el catálogo (`BUSQUEDA_WEB`)
--     3) Productos inspeccionados en detalle (`PRODUCTO_VISTO`)
--     4) Reacciones "Me gusta" (`ME_GUSTA` + lista `productosMeGustaWeb`)
--     5) Productos añadidos al carrito (`AGREGAR_CARRITO`)
--   Devuelve metadatos para emitir el evento en tiempo real a ConsolaVentas.
-- ============================================================================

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
  v_likes jsonb;
  v_tipo_evento text;
  v_cat_nom text;
  v_termino_busq text;
  v_prod_slug text;
  v_prod_nom text;
  v_var_nom text;
  v_url_pag text;
  v_buscar text;
  v_cat text;
  v_evento_obj jsonb;
  v_nota text;
  v_nota_autor text := 'Enlace';
  v_nota_insertada boolean := false;
  v_ahora text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if v_wref !~ '^WA-[A-Z0-9]{4,10}$' then
    return jsonb_build_object('ok', false, 'error', 'Código wref inválido.');
  end if;

  -- Buscar conversación WhatsApp más reciente que coincida por puente guardado o por hash wref
  select
    c.cnv_id,
    c.cnv_clave_hilo,
    c.cnv_remitente_nombre,
    c.cnv_remitente_telefono,
    c.cnv_estado_atencion,
    c.cnv_linea_whatsapp_id,
    c.cnv_detalle_conversacion,
    l.lwa_numero_e164,
    l.lwa_nombre,
    l.lwa_codigo
  into v_cnv
  from (
    select
      cnv_id,
      cnv_clave_hilo,
      cnv_remitente_nombre,
      cnv_remitente_telefono,
      cnv_estado_atencion,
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
    -- Registrar visita/actividad web en el puente de la conversación y dejar nota interna deduplicada
    if p_visita is not null and jsonb_typeof(p_visita) = 'object' then
      v_det := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);
      v_puente := coalesce(v_det->'puente_omnicanal', '{}'::jsonb);
      v_hist := coalesce(v_puente->'historialVisitasWeb', '[]'::jsonb);
      if jsonb_typeof(v_hist) <> 'array' then
        v_hist := '[]'::jsonb;
      end if;

      v_tipo_evento := upper(btrim(coalesce(p_visita->>'tipoEvento', '')));
      v_cat_nom := nullif(btrim(coalesce(p_visita->>'categoriaNombre', '')), '');
      v_termino_busq := nullif(btrim(coalesce(p_visita->>'terminoBusqueda', '')), '');
      v_prod_nom := nullif(btrim(coalesce(p_visita->>'productoNombre', '')), '');
      v_prod_slug := nullif(btrim(coalesce(p_visita->>'productoSlug', '')), '');
      v_var_nom := nullif(btrim(coalesce(p_visita->>'varianteNombre', '')), '');
      v_url_pag := nullif(btrim(coalesce(p_visita->>'urlPagina', '')), '');

      v_puente := v_puente || jsonb_build_object(
        'wref', v_wref,
        'origenInicial', coalesce(nullif(v_puente->>'origenInicial', ''), 'WHATSAPP_A_WEB'),
        'vinculadoEn', coalesce(nullif(v_puente->>'vinculadoEn', ''), v_ahora)
      );

      if nullif(btrim(coalesce(p_visita->>'refWeb', '')), '') is not null then
        v_puente := v_puente || jsonb_build_object('refWeb', upper(btrim(p_visita->>'refWeb')));
      end if;

      v_evento_obj := jsonb_strip_nulls(jsonb_build_object(
        'tipoEvento', nullif(v_tipo_evento, ''),
        'categoriaNombre', case when v_cat_nom is not null then left(v_cat_nom, 80) else null end,
        'terminoBusqueda', case when v_termino_busq is not null then left(v_termino_busq, 80) else null end,
        'productoNombre', case when v_prod_nom is not null then left(v_prod_nom, 160) else null end,
        'productoSlug', case when v_prod_slug is not null then left(v_prod_slug, 160) else null end,
        'varianteNombre', case when v_var_nom is not null then left(v_var_nom, 120) else null end,
        'pvp', case when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$' then (p_visita->>'pvp')::numeric else null end,
        'urlPagina', case when v_url_pag is not null then left(v_url_pag, 500) else null end,
        'vistoEn', v_ahora
      ));

      if v_prod_nom is not null then
        v_puente := v_puente || jsonb_build_object(
          'ultimoProductoVistoWeb',
          jsonb_build_object(
            'productoNombre', left(v_prod_nom, 160),
            'productoSlug', coalesce(left(v_prod_slug, 160), ''),
            'varianteNombre', nullif(left(coalesce(v_var_nom, ''), 120), ''),
            'pvp', case when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$' then (p_visita->>'pvp')::numeric else null end,
            'urlPagina', coalesce(left(v_url_pag, 500), ''),
            'vistoEn', v_ahora
          )
        );
      end if;

      if v_tipo_evento = 'ME_GUSTA' and v_prod_nom is not null then
        v_likes := coalesce(v_puente->'productosMeGustaWeb', '[]'::jsonb);
        if jsonb_typeof(v_likes) <> 'array' then
          v_likes := '[]'::jsonb;
        end if;
        select coalesce(jsonb_agg(item order by ord), '[]'::jsonb)
        into v_likes
        from (
          select item, ord
          from (
            select v_evento_obj as item, 0::bigint as ord
            union all
            select e.value as item, e.ordinality as ord
            from jsonb_array_elements(v_likes) with ordinality as e(value, ordinality)
            where not (
              (v_prod_slug is not null and lower(coalesce(e.value->>'productoSlug', '')) = lower(v_prod_slug))
              or lower(coalesce(e.value->>'productoNombre', '')) = lower(v_prod_nom)
            )
          ) sub
          order by ord asc
          limit 15
        ) lim;
        v_puente := v_puente || jsonb_build_object('productosMeGustaWeb', v_likes);
      end if;

      if v_evento_obj <> '{}'::jsonb then
        select coalesce(jsonb_agg(item order by ord), '[]'::jsonb)
        into v_hist
        from (
          select item, ord
          from (
            select v_evento_obj as item, 0::bigint as ord
            union all
            select e.value as item, e.ordinality as ord
            from jsonb_array_elements(v_hist) with ordinality as e(value, ordinality)
          ) sub
          order by ord asc
          limit 25
        ) lim;
        v_puente := v_puente || jsonb_build_object('historialVisitasWeb', v_hist);
      end if;

      update comun_agentes.agc_conversacion
         set cnv_detalle_conversacion = jsonb_set(v_det, '{puente_omnicanal}', v_puente, true),
             cnv_actualizado_en = now()
       where cnv_id = v_cnv.cnv_id;

      -- Construir nota interna descriptiva
      if v_tipo_evento = 'ME_GUSTA' and v_prod_nom is not null then
        v_nota_autor := 'Actividad Web';
        v_nota := '❤️ Marcó "Me gusta" en la web: ' || left(v_prod_nom, 160)
          || case
               when v_var_nom is not null and position(lower(v_var_nom) in lower(v_prod_nom)) = 0
                 then ' (' || left(v_var_nom, 120) || ')'
               else ''
             end
          || case
               when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$'
                 then ' — $' || to_char((p_visita->>'pvp')::numeric, 'FM999990.00')
               else ''
             end;
      elsif v_tipo_evento = 'AGREGAR_CARRITO' and v_prod_nom is not null then
        v_nota_autor := 'Actividad Web';
        v_nota := '🛒 Agregó al carrito en la web: ' || left(v_prod_nom, 160)
          || case
               when v_var_nom is not null and position(lower(v_var_nom) in lower(v_prod_nom)) = 0
                 then ' (' || left(v_var_nom, 120) || ')'
               else ''
             end
          || case
               when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$'
                 then ' — $' || to_char((p_visita->>'pvp')::numeric, 'FM999990.00')
               else ''
             end;
      elsif (v_tipo_evento = 'PRODUCTO_VISTO' or v_prod_nom is not null) and v_prod_nom is not null then
        v_nota_autor := 'Actividad Web';
        v_nota := '👀 Vio en la Tienda Web: ' || left(v_prod_nom, 160)
          || case
               when v_var_nom is not null and position(lower(v_var_nom) in lower(v_prod_nom)) = 0
                 then ' (' || left(v_var_nom, 120) || ')'
               else ''
             end
          || case
               when (p_visita->>'pvp') ~ '^[0-9]+(\.[0-9]+)?$'
                 then ' — $' || to_char((p_visita->>'pvp')::numeric, 'FM999990.00')
               else ''
             end;
      elsif v_tipo_evento = 'BUSQUEDA_WEB' and v_termino_busq is not null then
        v_nota_autor := 'Actividad Web';
        v_nota := '🔎 Buscó en la web: "' || left(v_termino_busq, 80) || '"';
      elsif v_tipo_evento = 'NAVEGACION_CATEGORIA' and v_cat_nom is not null then
        v_nota_autor := 'Actividad Web';
        v_nota := '🧭 Navegó en la web a: ' || left(v_cat_nom, 80);
      elsif v_url_pag is not null then
        v_nota_autor := 'Enlace';
        v_buscar := nullif(btrim(replace(coalesce((regexp_match(v_url_pag, '[?&]buscar=([^&#]+)'))[1], ''), '+', ' ')), '');
        v_cat := nullif(btrim(regexp_replace(coalesce((regexp_match(v_url_pag, '/categoria/([^/?#]+)'))[1], ''), '[-_]+', ' ', 'g')), '');
        if v_buscar is not null then
          v_nota := '🔗 El cliente abrió el catálogo web (búsqueda: "' || left(v_buscar, 80) || '")';
        elsif v_cat is not null then
          v_nota := '🔗 El cliente abrió el catálogo web (categoría: ' || left(v_cat, 80) || ')';
        else
          v_nota := '🔗 El cliente abrió el catálogo web';
        end if;
      else
        v_nota := null;
      end if;

      if v_nota is not null and not exists (
        select 1
        from comun_agentes.agc_mensaje m
        where m.msg_conversacion_id = v_cnv.cnv_id
          and m.msg_origen = 'NOTA_INTERNA'
          and m.msg_contenido = v_nota
          and m.msg_creado_en >= now() - interval '10 minutes'
          and m.msg_eliminado_en is null
      ) then
        insert into comun_agentes.agc_mensaje (
          msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
          msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
        ) values (
          v_negocio,
          v_cnv.cnv_id,
          'NOTA_INTERNA',
          v_nota_autor,
          v_nota,
          'TEXTO',
          'ENTREGADO',
          jsonb_strip_nulls(jsonb_build_object(
            'tipo_nota', 'CLIC_ENLACE',
            'tipo', 'visita_web_desde_whatsapp',
            'tipo_evento', nullif(v_tipo_evento, ''),
            'wref', v_wref,
            'url_destino', v_url_pag,
            'categoria', v_cat_nom,
            'busqueda', v_termino_busq
          ))
        );
        v_nota_insertada := true;
      end if;
    end if;

    if nullif(btrim(coalesce(v_cnv.lwa_numero_e164, '')), '') is not null then
      return jsonb_build_object(
        'ok', true,
        'encontrado', true,
        'wref', v_wref,
        'lineaTelefono', v_cnv.lwa_numero_e164,
        'lineaNombre', coalesce(v_cnv.lwa_nombre, 'WhatsApp'),
        'lineaCodigo', coalesce(v_cnv.lwa_codigo, 'principal'),
        'notaInsertada', v_nota_insertada,
        'notaTexto', case when v_nota_insertada then v_nota else null end,
        'notaAutor', case when v_nota_insertada then v_nota_autor else null end,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_cnv.cnv_clave_hilo,
        'remitenteNombre', v_cnv.cnv_remitente_nombre,
        'remitenteTelefono', v_cnv.cnv_remitente_telefono,
        'estadoAtencion', v_cnv.cnv_estado_atencion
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
    'lineaCodigo', coalesce(v_lwa.lwa_codigo, null),
    'notaInsertada', v_nota_insertada,
    'notaTexto', case when v_nota_insertada then v_nota else null end,
    'notaAutor', case when v_nota_insertada then v_nota_autor else null end,
    'conversacionId', case when v_cnv.cnv_id is not null then v_cnv.cnv_id else null end,
    'claveHilo', case when v_cnv.cnv_id is not null then v_cnv.cnv_clave_hilo else null end,
    'remitenteNombre', case when v_cnv.cnv_id is not null then v_cnv.cnv_remitente_nombre else null end,
    'remitenteTelefono', case when v_cnv.cnv_id is not null then v_cnv.cnv_remitente_telefono else null end,
    'estadoAtencion', case when v_cnv.cnv_id is not null then v_cnv.cnv_estado_atencion else null end
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_resolver_linea_por_wref(text, text, jsonb) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
