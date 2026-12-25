-- =============================================================================
-- Migración: 20261224000005_colores_rosas_azul_negro_dorado.sql
-- Permite que el color `azul` se mantenga independiente (en lugar de colapsarse
-- a `tinturado`) en `comun_comercio.com_fn_obtener_colores_inventario_tienda`,
-- junto con `negro` y `dorado`.
-- =============================================================================

do $$
declare
  v_def text;
  v_nueva text;
begin
  select pg_get_functiondef('comun_comercio.com_fn_obtener_colores_inventario_tienda(text)'::regprocedure)
    into v_def;

  v_nueva := replace(
    v_def,
    E'if v_clave = ''azul'' then\n            v_clave := ''tinturado'';\n          elsif v_clave = ''rosa'' then',
    E'if v_clave = ''rosa'' then'
  );
  v_nueva := replace(
    v_nueva,
    E'if v_clave = ''azul'' then v_clave := ''tinturado'';\n      elsif v_clave = ''rosa'' then',
    E'if v_clave = ''rosa'' then'
  );
  v_nueva := replace(
    v_nueva,
    E'elsif v_clave = ''azul'' then\n          v_clave := ''tinturado'';\n        elsif v_clave = ''rosa'' then',
    E'elsif v_clave = ''rosa'' then'
  );
  v_nueva := replace(
    v_nueva,
    E'when lower(btrim(coalesce(i.ins_detalle_insumo->>''color_clave'', ''''))) = ''azul'' then ''tinturado''\n            ',
    ''
  );

  if v_nueva <> v_def then
    execute v_nueva;
  end if;
end $$;
