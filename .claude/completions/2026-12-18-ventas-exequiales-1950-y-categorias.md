# Cierre — Ventas individuales de Exequiales ($19.50) y Categorías de Venta

- **Fecha:** 2026-12-18
- **Proyecto Supabase:** `oaybbpdxhlxjbpwnoymy` (`ecosistema`)
- **Migración aplicada:** `supabase/migrations/20261218000002_ventas_categoria_y_tarifa_exequiales.sql`

## Cambios realizados
1. **Base de datos (`20261218000002`):**
   - Agregada columna `vmn_categoria_venta` (`default 'FLORISTERIA_OCASIONES'`) e índice parcial `idx_com_venta_manual_negocio_categoria` en `comun_comercio.com_venta_manual`, con backfill de los 29 registros existentes (26 `FLORISTERIA_OCASIONES`, 3 `CONDOLENCIAS`).
   - Configurado `precio_unitario_usd: 19.50` en `comun_comercio.com_convenio_entrega.cve_detalle_convenio` para `tinkay` / `EXEQUIALES_IESS`.
2. **Proyección en vivo de Exequiales (`$19.50` individual):**
   - `obtenerPanelVentasManualesAction` en `packages/comercio/src/acciones-ventas-manuales.ts` proyecta en vivo cada entrega de `com_entrega_evidencia` en estado `ENTREGADA_PENDIENTE_INFORME` o `INCLUIDA_EN_INFORME` como venta individual de `$19.50` en categoría `EXEQUIALES` (`VALIDADA` si `pagado = true`, `PENDIENTE_VALIDACION` si falta cobro/facturación), evitando duplicidad de datos.
3. **UI y KPIs por Categoría (`/panel/ventas`):**
   - Columnas, chips rápidos con conteo, selector de filtro, selector de categoría en modos Simple y Con Foto (IA) con auto-sincronización por tipo de arreglo y tarjeta `Ventas por Categoría` en `Estadísticas y KPIs` dentro de `packages/comercio/src/componentes/ConsolaVentasManuales.tsx`.
   - Filas de Exequiales protegidas contra edición/duplicado manual, con enlace directo `Exequiales` hacia `/panel/exequiales-admin` y detalle expandible con OT, sala, coordinador y facturación.
