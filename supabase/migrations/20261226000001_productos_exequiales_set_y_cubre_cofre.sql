-- =============================================================================
-- Migración: 20261226000001_productos_exequiales_set_y_cubre_cofre.sql
-- Descripción:
--   Crea los 2 productos operativos de Exequiales para Tinkay:
--     1) Set condolencias (3 arreglos)  (SKU: TNK-EXQ-SET)
--     2) Cubre cofre                    (SKU: TNK-EXQ-COFRE)
--   Configurados con `canales_visibilidad: []` para que NO aparezcan en ningún
--   canal público ni chatbot (ECOMMERCE_WEB, APP_CLIENTES, CHATBOT_*, OTROS_API),
--   pero queden disponibles en el panel interno para crear/editar pedidos.
--   Idempotente (se puede ejecutar más de una vez).
-- =============================================================================

do $$
declare
  v_cat_condol_id uuid;
  v_pro_set_id uuid;
  v_pro_cofre_id uuid;
begin
  select ctg_id
    into v_cat_condol_id
    from comun_comercio.com_categoria
   where ctg_negocio = 'tinkay'
     and ctg_eliminado_en is null
     and (ctg_slug = 'cat-ocas-condol' or lower(ctg_nombre) = 'condolencias')
   order by (ctg_slug = 'cat-ocas-condol') desc
   limit 1;

  -- 1) Producto: Set condolencias (3 arreglos)
  select pro_id into v_pro_set_id
    from comun_comercio.com_producto
   where pro_negocio = 'tinkay'
     and pro_slug = 'exequiales-set-condolencias-3-arreglos'
     and pro_eliminado_en is null
   limit 1;

  if v_pro_set_id is null then
    insert into comun_comercio.com_producto (
      pro_negocio,
      pro_categoria_principal_id,
      pro_nombre,
      pro_slug,
      pro_descripcion,
      pro_tipo,
      pro_activo,
      pro_destacado,
      pro_detalle_producto
    ) values (
      'tinkay',
      v_cat_condol_id,
      'Set condolencias (3 arreglos)',
      'exequiales-set-condolencias-3-arreglos',
      'Set exequial de convenio compuesto por 3 arreglos florales de condolencias. Uso interno exclusivo para pedidos Exequiales.',
      'FISICO',
      true,
      false,
      jsonb_build_object(
        'canales_visibilidad', '[]'::jsonb,
        'uso_interno_pedidos', true,
        'clasificacion_exequiales', true,
        'tipo_exequiales', 'SET_CONDOLENCIAS',
        'pro_activo', true
      )
    )
    returning pro_id into v_pro_set_id;
  end if;

  if not exists (
    select 1
      from comun_comercio.com_variante
     where var_producto_id = v_pro_set_id
       and var_eliminado_en is null
  ) then
    insert into comun_comercio.com_variante (
      var_negocio,
      var_producto_id,
      var_sku,
      var_nombre,
      var_precio,
      var_codigo_impuesto_sri,
      var_tarifa_iva_porcentaje,
      var_tipo_oferta,
      var_activo,
      var_detalle_variante
    ) values (
      'tinkay',
      v_pro_set_id,
      'TNK-EXQ-SET',
      'Set condolencias (3 arreglos)',
      0.00,
      'IVA_0',
      0.00,
      'UNICO',
      true,
      jsonb_build_object('orden', 1, 'uso_interno_pedidos', true, 'tipo_exequiales', 'SET_CONDOLENCIAS')
    );
  end if;

  -- 2) Producto: Cubre cofre
  select pro_id into v_pro_cofre_id
    from comun_comercio.com_producto
   where pro_negocio = 'tinkay'
     and pro_slug = 'exequiales-cubre-cofre'
     and pro_eliminado_en is null
   limit 1;

  if v_pro_cofre_id is null then
    insert into comun_comercio.com_producto (
      pro_negocio,
      pro_categoria_principal_id,
      pro_nombre,
      pro_slug,
      pro_descripcion,
      pro_tipo,
      pro_activo,
      pro_destacado,
      pro_detalle_producto
    ) values (
      'tinkay',
      v_cat_condol_id,
      'Cubre cofre',
      'exequiales-cubre-cofre',
      'Arreglo cubre cofre exequial de convenio. Uso interno exclusivo para pedidos Exequiales.',
      'FISICO',
      true,
      false,
      jsonb_build_object(
        'canales_visibilidad', '[]'::jsonb,
        'uso_interno_pedidos', true,
        'clasificacion_exequiales', true,
        'tipo_exequiales', 'CUBRE_COFRE',
        'pro_activo', true
      )
    )
    returning pro_id into v_pro_cofre_id;
  end if;

  if not exists (
    select 1
      from comun_comercio.com_variante
     where var_producto_id = v_pro_cofre_id
       and var_eliminado_en is null
  ) then
    insert into comun_comercio.com_variante (
      var_negocio,
      var_producto_id,
      var_sku,
      var_nombre,
      var_precio,
      var_codigo_impuesto_sri,
      var_tarifa_iva_porcentaje,
      var_tipo_oferta,
      var_activo,
      var_detalle_variante
    ) values (
      'tinkay',
      v_pro_cofre_id,
      'TNK-EXQ-COFRE',
      'Cubre cofre',
      0.00,
      'IVA_0',
      0.00,
      'UNICO',
      true,
      jsonb_build_object('orden', 1, 'uso_interno_pedidos', true, 'tipo_exequiales', 'CUBRE_COFRE')
    );
  end if;
end;
$$;
