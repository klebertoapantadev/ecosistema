# Cierre — Alineación e íconos del botón "Ir a Pagar"

- **Fecha:** 2026-12-16
- **Alcance:** `tinkay-web` (`globals.css`, `estilos-ecommerce.css`, `DrawerCarritoFloristeria.tsx`).

## Cambio realizado
- Corregida la regla `.btn` en `apps/tinkay-web/app/globals.css` (`display: inline-flex; align-items: center; justify-content: center; gap: 8px; line-height: 1.2`) que previamente usaba `display: inline-block` y anulaba la alineación flexbox en `.btn-proceder-pago`.
- Reforzada la especificidad de `.btn.btn-proceder-pago` en `estilos-ecommerce.css` y añadidos estilos en línea (`inline-flex`, `alignItems: 'center'`, `gap: '10px'`, `flexShrink: 0` en los íconos) en `DrawerCarritoFloristeria.tsx`.

## Verificación
- `pnpm --filter tinkay-web typecheck`: 0 errores.
- `pnpm --filter tinkay-web build`: exitoso.
