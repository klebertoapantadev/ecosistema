# Cierre — Orden de Checkout (Entrega primero) y Corrección de Cierre de Modal PLUX

- **Fecha:** 2026-12-16
- **Alcance:** `@eco/comercio` (`acciones-logistica.ts`, `BotonPagoPlux.tsx`), `tinkay-web` (`ModalCheckoutTinkay.tsx`), `gobernanza/productos/tinkay/especificacion-funcional.md`.

## Causa raíz identificada en navegador en vivo (`/producto/tinkay-choc-ferrero?variante=TIN-VAR-4`)
- Al pulsar **"Comprar ahora"** o **"Agregar al carrito"** en `/producto/[slug]`, `ModalDetalleProducto` reemplazaba `window.location.href` a `/` mediante `history.replaceState` mientras Next.js 15 conservaba internamente `next-router-state-tree` en `/producto/[slug]`.
- Al pulsar **"Tarjeta (PLUX)"**, `registrarPedidoTiendaAction` invocaba `revalidatePath("/panel/pedidos")` y `revalidatePath("/panel/conversaciones")`, haciendo que la respuesta de Server Action devolviera `x-action-revalidated: [[],1,0]` con el árbol RSC de `app/page.tsx`, provocando que Next.js desmontara `app/producto/[slug]/page.tsx` junto con `ModalCheckoutTinkay` en medio del flujo de pago.
- Además, el `<button id="pay">` inyectado por Paybox carecía de `type="button"` dentro del `<form>` del checkout.

## Cambios realizados

1. **Estabilidad del modal PLUX (`packages/comercio/src/acciones-logistica.ts`, `BotonPagoPlux.tsx`, `ModalCheckoutTinkay.tsx`):**
   - Eliminadas las llamadas a `revalidatePath("/panel/pedidos")` y `revalidatePath("/panel/conversaciones")` dentro de `registrarPedidoTiendaAction` (ambas rutas del panel ya usan `force-dynamic` + Realtime).
   - Añadido `MutationObserver` en `#ButtonPaybox` (`BotonPagoPlux.tsx`) para forzar `type="button"` en cualquier botón inyectado (`#pay` / `.paybox_modal__trigger`).
   - Protegido `handleConfirmarTransferencia` en `ModalCheckoutTinkay.tsx` para ignorar envíos accidentales mientras `ordenPluxPreparada || preparandoOrdenPlux` están activos.
2. **Reordenamiento de pasos en Checkout (`ModalCheckoutTinkay.tsx`):**
   - **Paso 1 (`Entrega`):** Selección obligatoria de `Envío Domicilio` (ubicación GPS / enlace de Google Maps con cotización vial confirmada, limpiando flete previo en 0 al cambiar desde `Retiro Tienda`) o `Retiro Tienda` (`$0.00`), fecha y rango horario.
   - **Paso 2 (`Pedido`):** Revisión y edición de productos junto con el cálculo exacto confirmado del envío y el **Total a pagar** completo (sin la etiqueta ambigua `"Envío estimado"`).
   - Actualizada la validación por paso (`validarPasoActual`), la barra visual de 4 pasos (`Entrega` → `Pedido` → `Contacto` → `Pago`) y el acceso rápido `Editar pedido` en el Paso 4 (`irAlPaso(2)`).

## Verificación
- `pnpm --filter @eco/comercio test`
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
