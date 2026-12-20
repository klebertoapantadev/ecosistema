-- =============================================================================
-- Reanudar IA: devolver el motivo cuando Carolina no responde lo pendiente.
-- La consola muestra "IA reactivada, pero Carolina no respondió…" con el error de ARIA
-- (ej. servicio no disponible) en vez de un aviso de éxito.
-- Se parchea la definición vigente (10 parámetros) sin copiarla entera.
-- =============================================================================
do $do$
declare
  v_def text;
begin
  select pg_catalog.pg_get_functiondef(
    'comun_comercio.com_fn_omnicanal_reanudar_ia_con_resumen(text, uuid, text, text, boolean, text, text, text, text, boolean)'::regprocedure
  ) into v_def;
  if position('''errorAria''' in v_def) > 0 then
    raise notice 'reanudar_ia_con_resumen ya devuelve errorAria.';
  elsif position('''errorCanal'', v_error_canal' in v_def) = 0 then
    raise exception 'No se encontró ''errorCanal'', v_error_canal en reanudar_ia_con_resumen; revisar antes de aplicar.';
  else
    execute replace(
      v_def,
      '''errorCanal'', v_error_canal',
      '''errorCanal'', v_error_canal,' || chr(10) || '    ''errorAria'', v_res_aria->>''error'''
    );
  end if;
end;
$do$;

notify pgrst, 'reload schema';
