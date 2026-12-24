-- =============================================================================
-- Migración: 20261224000003_inventario_imagenes_muestra_tienda.sql
-- Agrega `orquideasImagenesPorColor` y `rosasImagenesPorColor` a
-- `comun_comercio.com_fn_obtener_colores_inventario_tienda(text)` desde
-- `com_variedad_rosa` para que la tienda pública muestre la foto real de
-- muestra del inventario en colores de rosas y orquídeas.
-- =============================================================================

CREATE OR REPLACE FUNCTION comun_comercio.com_fn_obtener_colores_inventario_tienda(
  p_negocio text DEFAULT 'tinkay'::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_corte record;
  v_tiene_inventario boolean := false;
  v_fecha_corte timestamptz := null;
  v_colores_en_stock text[] := array[]::text[];
  v_girasoles_en_stock integer := 0;
  v_orquideas_en_stock text[] := array[]::text[];
  v_orquideas_unidades jsonb := '{}'::jsonb;
  v_orquideas_imagenes jsonb := '{}'::jsonb;
  v_rosas_imagenes jsonb := '{}'::jsonb;
  v_colores_catalogo text[] := array[]::text[];
  v_categorias_colores jsonb := '{}'::jsonb;
  v_oferta_raw jsonb := '{}'::jsonb;
  v_oferta_activa boolean := false;
  v_oferta_pct numeric := 10;
  v_colores_oferta text[] := array[]::text[];
  v_descuentos_por_color jsonb := '{}'::jsonb;
  v_par record;
  v_var record;
  v_cant numeric;
  v_clave text;
  v_clave_orq text;
  v_prev_orq integer;
  v_item_oferta text;
  v_pct_item numeric;
  v_foto jsonb;
  v_item_var jsonb;
  v_flores_foto integer;
  v_orq_fotos_unidades jsonb := '{}'::jsonb;
begin
  select c.icr_fecha_corte, c.icr_resumen_colores, c.icr_detalle_corte
    into v_corte
    from comun_comercio.com_inventario_corte c
   where c.icr_negocio = v_negocio
     and c.icr_eliminado_en is null
   order by c.icr_fecha_corte desc
   limit 1;

  if found then
    v_tiene_inventario := true;
    v_fecha_corte := v_corte.icr_fecha_corte;

    if jsonb_typeof(coalesce(v_corte.icr_detalle_corte->'fotos', '[]'::jsonb)) = 'array' then
      for v_foto in select jsonb_array_elements(coalesce(v_corte.icr_detalle_corte->'fotos', '[]'::jsonb)) loop
        if jsonb_typeof(coalesce(v_foto->'itemsVariedad', '[]'::jsonb)) = 'array' then
          for v_item_var in select jsonb_array_elements(coalesce(v_foto->'itemsVariedad', '[]'::jsonb)) loop
            if lower(coalesce(v_item_var->>'tipoFlor', '')) = 'orquidea' then
              v_clave_orq := lower(btrim(coalesce(v_item_var->>'colorClave', '')));
              if v_clave_orq = 'amarillo' then v_clave_orq := 'amarilla';
              elsif v_clave_orq in ('crema', 'champagne') then v_clave_orq := 'beige';
              elsif v_clave_orq in ('lavanda', 'morado', 'rosado', 'vino', 'bicolor') then v_clave_orq := 'lila';
              end if;
              begin
                v_flores_foto := greatest(
                  0,
                  coalesce(
                    nullif(btrim(coalesce(v_item_var->>'numeroFlores', '')), '')::integer,
                    nullif(btrim(coalesce(v_item_var->>'cantidad', '')), '')::integer,
                    0
                  )
                );
              exception when others then
                v_flores_foto := 0;
              end;
              if v_clave_orq <> '' and v_flores_foto > 0 then
                v_prev_orq := coalesce((v_orq_fotos_unidades->>v_clave_orq)::integer, 0);
                v_orq_fotos_unidades := v_orq_fotos_unidades || jsonb_build_object(v_clave_orq, v_prev_orq + v_flores_foto);
              end if;
            end if;
          end loop;
        end if;
      end loop;
    end if;

    for v_par in
      select key, value
        from jsonb_each_text(coalesce(v_corte.icr_resumen_colores, '{}'::jsonb))
    loop
      begin
        v_cant := coalesce(nullif(btrim(v_par.value), '')::numeric, 0);
      exception when others then
        v_cant := 0;
      end;

      if v_cant > 0 then
        v_clave := lower(btrim(coalesce(v_par.key, '')));
        if v_clave in ('girasol', 'girasoles') then
          v_girasoles_en_stock := v_girasoles_en_stock + round(v_cant)::integer;
        elsif v_clave like 'orquidea_%' then
          v_clave_orq := btrim(substring(v_clave from 10));
          if v_clave_orq = 'amarillo' then
            v_clave_orq := 'amarilla';
          elsif v_clave_orq in ('crema', 'champagne') then
            v_clave_orq := 'beige';
          elsif v_clave_orq in ('lavanda', 'morado', 'rosado', 'vino', 'bicolor') then
            v_clave_orq := 'lila';
          end if;
          if v_clave_orq <> '' then
            if not (v_clave_orq = any(v_orquideas_en_stock)) then
              v_orquideas_en_stock := array_append(v_orquideas_en_stock, v_clave_orq);
            end if;
            v_prev_orq := coalesce((v_orquideas_unidades->>v_clave_orq)::integer, 0);
            v_orquideas_unidades := v_orquideas_unidades || jsonb_build_object(
              v_clave_orq,
              v_prev_orq + round(v_cant)::integer
            );
          end if;
        else
          if v_clave = 'azul' then
            v_clave := 'tinturado';
          elsif v_clave = 'rosa' then
            v_clave := 'rosado';
          elsif v_clave in ('lila', 'morado') then
            v_clave := 'lavanda';
          end if;

          if v_clave <> ''
             and v_clave not in ('multicolor', 'surtido', 'mix')
             and not (v_clave = any(v_colores_en_stock)) then
            v_colores_en_stock := array_append(v_colores_en_stock, v_clave);
          end if;
        end if;
      end if;
    end loop;

    if v_orq_fotos_unidades <> '{}'::jsonb then
      for v_par in select key, value from jsonb_each_text(v_orq_fotos_unidades) loop
        if not (v_par.key = any(v_orquideas_en_stock)) then
          v_orquideas_en_stock := array_append(v_orquideas_en_stock, v_par.key);
        end if;
        v_orquideas_unidades := v_orquideas_unidades || jsonb_build_object(v_par.key, (v_par.value)::integer);
      end loop;
    end if;
  else
    if exists (
      select 1
        from comun_comercio.com_insumo i
        join comun_comercio.com_inventario inv on inv.inv_insumo_id = i.ins_id
       where i.ins_negocio = v_negocio
         and i.ins_activo = true
         and coalesce(i.ins_detalle_insumo->>'categoria_operativa', '') in ('BONCHE_ROSAS', 'GIRASOLES', 'ORQUIDEAS')
    ) then
      v_tiene_inventario := true;

      select max(inv.inv_actualizado_en)
        into v_fecha_corte
        from comun_comercio.com_insumo i
        join comun_comercio.com_inventario inv on inv.inv_insumo_id = i.ins_id
       where i.ins_negocio = v_negocio
         and i.ins_activo = true
         and coalesce(i.ins_detalle_insumo->>'categoria_operativa', '') in ('BONCHE_ROSAS', 'GIRASOLES', 'ORQUIDEAS');

      select coalesce(
        array_agg(distinct
          case
            when lower(btrim(coalesce(i.ins_detalle_insumo->>'color_clave', ''))) = 'azul' then 'tinturado'
            when lower(btrim(coalesce(i.ins_detalle_insumo->>'color_clave', ''))) = 'rosa' then 'rosado'
            when lower(btrim(coalesce(i.ins_detalle_insumo->>'color_clave', ''))) in ('lila', 'morado') then 'lavanda'
            else lower(btrim(coalesce(i.ins_detalle_insumo->>'color_clave', '')))
          end
        ),
        array[]::text[]
      )
        into v_colores_en_stock
        from comun_comercio.com_insumo i
        join comun_comercio.com_inventario inv on inv.inv_insumo_id = i.ins_id
       where i.ins_negocio = v_negocio
         and i.ins_activo = true
         and coalesce(i.ins_detalle_insumo->>'categoria_operativa', '') = 'BONCHE_ROSAS'
         and coalesce(inv.inv_stock_actual, 0) > 0
         and lower(btrim(coalesce(i.ins_detalle_insumo->>'color_clave', ''))) not in ('', 'multicolor', 'surtido', 'mix', 'girasol', 'girasoles')
         and lower(btrim(coalesce(i.ins_detalle_insumo->>'color_clave', ''))) not like 'orquidea_%';

      select coalesce(sum(greatest(0, round(inv.inv_stock_actual)::integer)), 0)
        into v_girasoles_en_stock
        from comun_comercio.com_insumo i
        join comun_comercio.com_inventario inv on inv.inv_insumo_id = i.ins_id
       where i.ins_negocio = v_negocio
         and i.ins_activo = true
         and coalesce(i.ins_detalle_insumo->>'categoria_operativa', '') = 'GIRASOLES'
         and coalesce(inv.inv_stock_actual, 0) > 0;
    end if;
  end if;

  select coalesce(
    array_agg(distinct lower(btrim(v.vro_color_clave)) order by lower(btrim(v.vro_color_clave))),
    array[]::text[]
  )
    into v_colores_catalogo
    from comun_comercio.com_variedad_rosa v
   where v.vro_negocio = v_negocio
     and v.vro_activo = true
     and v.vro_eliminado_en is null
     and position(':' in coalesce(v.vro_color_clave, '')) = 0
     and lower(btrim(coalesce(v.vro_color_clave, ''))) not in ('', 'multicolor', 'surtido', 'mix');

  -- Fotos de muestra del catálogo maestro de inventario (Rosas y Orquídeas)
  for v_var in
    select lower(btrim(coalesce(v.vro_color_clave, ''))) as color_clave,
           btrim(coalesce(v.vro_imagen_url, '')) as imagen_url
      from comun_comercio.com_variedad_rosa v
     where v.vro_negocio = v_negocio
       and v.vro_activo = true
       and v.vro_eliminado_en is null
       and btrim(coalesce(v.vro_imagen_url, '')) <> ''
     order by v.vro_es_defecto desc, v.vro_orden asc, v.vro_creado_en asc
  loop
    if v_var.color_clave like 'orquidea:%' then
      v_clave_orq := btrim(substring(v_var.color_clave from 10));
      if v_clave_orq = 'amarillo' then v_clave_orq := 'amarilla';
      elsif v_clave_orq in ('crema', 'champagne') then v_clave_orq := 'beige';
      elsif v_clave_orq in ('lavanda', 'morado', 'rosado', 'vino', 'bicolor') then v_clave_orq := 'lila';
      end if;
      if v_clave_orq <> '' and not (v_orquideas_imagenes ? v_clave_orq) then
        v_orquideas_imagenes := v_orquideas_imagenes || jsonb_build_object(v_clave_orq, v_var.imagen_url);
      end if;
    elsif position(':' in v_var.color_clave) = 0 then
      v_clave := v_var.color_clave;
      if v_clave = 'azul' then v_clave := 'tinturado';
      elsif v_clave = 'rosa' then v_clave := 'rosado';
      elsif v_clave in ('lila', 'morado') then v_clave := 'lavanda';
      end if;
      if v_clave <> '' and v_clave not in ('multicolor', 'surtido', 'mix') and not (v_rosas_imagenes ? v_clave) then
        v_rosas_imagenes := v_rosas_imagenes || jsonb_build_object(v_clave, v_var.imagen_url);
      end if;
    end if;
  end loop;

  select coalesce(n.cfg_detalle_configuracion->'categorias_colores_rosas', '{}'::jsonb),
         coalesce(n.cfg_detalle_configuracion->'colores_rosas_oferta', '{}'::jsonb)
    into v_categorias_colores, v_oferta_raw
    from comun_configuracion.cfg_negocio n
   where n.cfg_negocio = v_negocio
   limit 1;

  if jsonb_typeof(v_oferta_raw) = 'object' then
    begin
      v_oferta_pct := round(
        greatest(
          0,
          least(80, coalesce(nullif(btrim(coalesce(v_oferta_raw->>'porcentajeDescuento', '')), '')::numeric, 10))
        ),
        2
      );
    exception when others then
      v_oferta_pct := 10;
    end;

    if jsonb_typeof(coalesce(v_oferta_raw->'descuentosPorColor', '{}'::jsonb)) = 'object' then
      for v_par in select key, value from jsonb_each_text(coalesce(v_oferta_raw->'descuentosPorColor', '{}'::jsonb)) loop
        v_clave := lower(btrim(coalesce(v_par.key, '')));
        if v_clave in ('girasoles', 'girasol') then
          v_clave := 'girasol';
        elsif v_clave like 'orquidea_%' then
          v_clave_orq := btrim(substring(v_clave from 10));
          if v_clave_orq = 'amarillo' then v_clave_orq := 'amarilla';
          elsif v_clave_orq in ('crema', 'champagne') then v_clave_orq := 'beige';
          elsif v_clave_orq in ('lavanda', 'morado', 'rosado', 'vino', 'bicolor') then v_clave_orq := 'lila';
          end if;
          v_clave := case when v_clave_orq <> '' then 'orquidea_' || v_clave_orq else '' end;
        elsif v_clave = 'azul' then
          v_clave := 'tinturado';
        elsif v_clave = 'rosa' then
          v_clave := 'rosado';
        elsif v_clave in ('lila', 'morado') then
          v_clave := 'lavanda';
        end if;

        begin
          v_pct_item := round(greatest(0, least(80, coalesce(nullif(btrim(v_par.value), '')::numeric, 0))), 2);
        exception when others then
          v_pct_item := 0;
        end;

        if v_clave <> '' and v_clave not in ('multicolor', 'surtido', 'mix') and v_pct_item > 0 then
          v_descuentos_por_color := v_descuentos_por_color || jsonb_build_object(v_clave, v_pct_item);
          if not (v_clave = any(v_colores_oferta)) then
            v_colores_oferta := array_append(v_colores_oferta, v_clave);
          end if;
        end if;
      end loop;
    end if;

    if jsonb_typeof(coalesce(v_oferta_raw->'colores', '[]'::jsonb)) = 'array' then
      for v_item_oferta in select jsonb_array_elements_text(coalesce(v_oferta_raw->'colores', '[]'::jsonb)) loop
        v_clave := lower(btrim(coalesce(v_item_oferta, '')));
        if v_clave in ('girasoles', 'girasol') then
          v_clave := 'girasol';
        elsif v_clave like 'orquidea_%' then
          v_clave_orq := btrim(substring(v_clave from 10));
          if v_clave_orq = 'amarillo' then v_clave_orq := 'amarilla';
          elsif v_clave_orq in ('crema', 'champagne') then v_clave_orq := 'beige';
          elsif v_clave_orq in ('lavanda', 'morado', 'rosado', 'vino', 'bicolor') then v_clave_orq := 'lila';
          end if;
          v_clave := case when v_clave_orq <> '' then 'orquidea_' || v_clave_orq else '' end;
        elsif v_clave = 'azul' then
          v_clave := 'tinturado';
        elsif v_clave = 'rosa' then
          v_clave := 'rosado';
        elsif v_clave in ('lila', 'morado') then
          v_clave := 'lavanda';
        end if;

        if v_clave <> '' and v_clave not in ('multicolor', 'surtido', 'mix') then
          if not (v_clave = any(v_colores_oferta)) then
            v_colores_oferta := array_append(v_colores_oferta, v_clave);
          end if;
          if not (v_descuentos_por_color ? v_clave) and v_oferta_pct > 0 then
            v_descuentos_por_color := v_descuentos_por_color || jsonb_build_object(v_clave, v_oferta_pct);
          end if;
        end if;
      end loop;
    end if;

    v_oferta_activa :=
      coalesce((v_oferta_raw->>'activo')::boolean, false)
      and coalesce(array_length(v_colores_oferta, 1), 0) > 0
      and v_descuentos_por_color <> '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'ok', true,
    'negocio', v_negocio,
    'tieneInventarioRegistrado', v_tiene_inventario,
    'fechaUltimoCorte', v_fecha_corte,
    'coloresEnStock', to_jsonb(coalesce(v_colores_en_stock, array[]::text[])),
    'girasolesEnStock', v_girasoles_en_stock,
    'orquideasEnStock', to_jsonb(coalesce(v_orquideas_en_stock, array[]::text[])),
    'orquideasUnidadesPorColor', v_orquideas_unidades,
    'orquideasImagenesPorColor', v_orquideas_imagenes,
    'rosasImagenesPorColor', v_rosas_imagenes,
    'coloresCatalogo', to_jsonb(coalesce(v_colores_catalogo, array[]::text[])),
    'categoriasColores', coalesce(v_categorias_colores, '{}'::jsonb),
    'ofertaColoresActiva', v_oferta_activa,
    'porcentajeDescuentoOferta', v_oferta_pct,
    'coloresEnOferta', to_jsonb(coalesce(v_colores_oferta, array[]::text[])),
    'descuentosPorColor', v_descuentos_por_color
  );
end;
$function$;
