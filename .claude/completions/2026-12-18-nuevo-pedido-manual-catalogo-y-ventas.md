# Cierre — Creación de Nuevos Pedidos (Manual / Exequiales Rápido / ManyChat) y Proyección en Ventas

- **Fecha:** 2026-12-18
- **Rama:** `master`
- **Estado:** Implementado y verificado (`37/37` unit tests, `typecheck` y `build` de `tinkay-web` y `margaritas-web` exitosos).

## Cambios realizados

1. **`packages/comercio/src/utils/parsearPedidoAria.ts` y `packages/comercio/src/acciones-operaciones-taller.ts`:**
   - Nueva Server Action `obtenerOpcionesNuevoPedidoAction(negocio)` que devuelve catálogo activo (`com_variante` + `com_producto`), clientes (`com_cliente`, priorizando clientes VIP/crédito) y tarifa vigente de `EXEQUIALES_IESS` (`$19.50`).
   - Actualizada `crearPedidoDesdeMensajeAriaAction` para exigir valor (`totalUsd > 0` o tarifa `$19.50` en Exequiales), soportar selección de cliente del catálogo (`ota_cliente_id`), estado `Pago confirmado` (`NUEVO_CONFIRMADO` → Taller) vs `Pago pendiente` (`CREDITO_PENDIENTE` / `CREDITO` si el cliente tiene crédito → Taller + CxC, o `NUEVO_POR_CONFIRMAR`).

2. **`packages/comercio/src/componentes/ModalWizardPedidoAria.tsx`:**
   - Conmutador superior de **3 modos**: `1) Manual`, `2) Exequiales Rápido` y `3) Mensaje ManyChat` (análisis con ARIA).
   - Selector de producto `Del catálogo` (`SelectConBuscador`, autocompleta detalle y PVP) o `Texto simple`.
   - Selector de cliente `Del catálogo` (`SelectConBuscador` con indicador `★ VIP` en clientes con crédito) o `Manual`.
   - Conmutador explícito `Pago confirmado` vs `Pago pendiente` + campo obligatorio `Valor del Pedido (USD) *`.

3. **`packages/comercio/src/ventas-manuales.ts`, `acciones-ventas-manuales.ts` y `ConsolaVentasManuales.tsx`:**
   - Proyección automática de todos los pedidos activos no-Exequiales con `ota_total_usd > 0` en `/panel/ventas` (`esPedidoAuto: true` / `PEDIDO_AUTO`, además de `esCreditoAuto`), deduplicados por `vmn_orden_taller_id` y `vmn_codigo_pedido` para evitar doble conteo.
