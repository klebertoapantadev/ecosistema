-- ==============================================================================
-- VENTAS: Categoría de venta (`vmn_categoria_venta`) + Tarifa oficial Exequiales ($19.50)
-- ==============================================================================

alter table comun_comercio.com_venta_manual
  add column if not exists vmn_categoria_venta text not null default 'FLORISTERIA_OCASIONES';

create index if not exists idx_com_venta_manual_negocio_categoria
  on comun_comercio.com_venta_manual (vmn_negocio, vmn_categoria_venta)
  where vmn_eliminado_en is null;

-- Backfill idempotente según tipo de arreglo y descripción existentes
update comun_comercio.com_venta_manual
   set vmn_categoria_venta = case
         when vmn_tipo_arreglo in ('CONDOLENCIAS', 'PEDESTAL', 'CORONA')
           or coalesce(vmn_descripcion, '') ~* '(condolencia|pedestal|corona|f[uú]nebre|p[eé]same)'
           then 'CONDOLENCIAS'
         when vmn_tipo_arreglo = 'EVENTO_DECORACION'
           or coalesce(vmn_descripcion, '') ~* '(evento|decoraci[oó]n|boda|matrimonio|quincea[ñn]era)'
           then 'EVENTOS'
         when vmn_tipo_arreglo = 'EXEQUIALES'
           or coalesce(vmn_descripcion, '') ~* '(exequial|iess|set condolencias)'
           then 'EXEQUIALES'
         else 'FLORISTERIA_OCASIONES'
       end,
       vmn_actualizado_en = now()
 where vmn_eliminado_en is null
   and vmn_categoria_venta = 'FLORISTERIA_OCASIONES';

-- Tarifa unitaria oficial de Exequiales IESS ($19.50) en el convenio de entregas
update comun_comercio.com_convenio_entrega
   set cve_detalle_convenio = coalesce(cve_detalle_convenio, '{}'::jsonb) || jsonb_build_object('precio_unitario_usd', 19.50),
       cve_actualizado_en = now()
 where cve_negocio = 'tinkay'
   and cve_codigo = 'EXEQUIALES_IESS'
   and cve_eliminado_en is null;

notify pgrst, 'reload schema';
