-- ==============================================================================
-- AGREGAR CATEGORÍAS COMISIONES Y SERVICIOS PROFESIONALES A GASTOS
-- ==============================================================================

insert into comun_comercio.com_categoria_gasto (cga_negocio, cga_codigo, cga_nombre, cga_orden)
select n.negocio, c.codigo, c.nombre, c.orden
from (values ('tinkay'), ('margaritas')) as n(negocio)
cross join (values
  ('COMISIONES', 'Comisiones', 9),
  ('SERVICIOS_PROFESIONALES', 'Servicios Profesionales', 10)
) as c(codigo, nombre, orden)
where not exists (
  select 1 from comun_comercio.com_categoria_gasto cg
  where cg.cga_negocio = n.negocio and cg.cga_codigo = c.codigo and cg.cga_eliminado_en is null
);
