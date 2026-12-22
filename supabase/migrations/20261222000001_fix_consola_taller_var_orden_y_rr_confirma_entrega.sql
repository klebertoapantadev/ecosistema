-- =============================================================================
-- Migración: 20261222000001_fix_consola_taller_var_orden_y_rr_confirma_entrega.sql
-- Propósito:
--   1. Corregir com_fn_obtener_consola_taller_y_despacho(text): ordenaba productos
--      por `v.var_orden asc`, columna inexistente en com_variante (causaba error
--      en producción y dejaba vacía la vista Taller para órdenes en com_orden_taller
--      como PED-261222-6B8F). Se reemplaza por `v.var_secuencial asc`.
--   2. Actualizar la respuesta rápida "Confirma entrega" (/confirmacion entrega)
--      para incluir el encabezado dinámico {{saludo_cliente}} (primer nombre solo
--      si está marcado como confirmado; caso contrario "Estimada/o Cliente").
-- =============================================================================

do $do$
declare
  v_def text;
begin
  select pg_catalog.pg_get_functiondef(
    'comun_comercio.com_fn_obtener_consola_taller_y_despacho(text)'::regprocedure
  ) into v_def;
  if position('v.var_orden asc' in v_def) = 0 then
    raise notice 'v.var_orden asc no encontrado en com_fn_obtener_consola_taller_y_despacho';
  else
    execute replace(v_def, 'v.var_orden asc', 'v.var_secuencial asc');
  end if;
end;
$do$;

update comun_agentes.agc_respuesta_rapida
   set rrp_titulo = 'Confirma entrega',
       rrp_categoria = 'Entregas',
       rrp_contenido = E'{{saludo_cliente}}\n\nMil Gracias por su confianza\n\nConfirmo que la entrega fue realizada con éxito\n\nEsperamos poder servirle en futuras ocasiones\n\n💐 Siempre a las órdenes ☺️',
       rrp_actualizado_en = now()
 where rrp_negocio = 'tinkay'
   and rrp_eliminado_en is null
   and rrp_atajo = '/confirmacion entrega';
