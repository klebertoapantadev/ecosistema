# Cierre: Botón Editar en tarjetas de Vista Cliente

- **Fecha:** 2026-12-15
- **Alcance:** `@eco/comercio` (`CatalogoProductosComercio.tsx`) y gobernanza (`especificacion-funcional.md`).

## Cambios realizados

1. **`packages/comercio/src/componentes/CatalogoProductosComercio.tsx`**:
   - Reemplazado el enlace `Comprar` / `Personalizar / Comprar` / `Proforma` / `Vista Checkout` en tarjetas de **Vista Cliente** (`modoVista === "cliente"`) por el botón **`Editar`**.
   - Al hacer clic en `Editar`, abre `ModalEditarProducto` directamente en la variante de esa tarjeta cuando el producto tiene múltiples variantes (`variantesRaw.length > 1`), o en el Master si tiene una sola variante.
   - Eliminada la variable sin uso `urlTiendaPublica` dentro de la tarjeta.
2. **`gobernanza/productos/tinkay/especificacion-funcional.md`**:
   - Actualizada la descripción de **Paridad Fiel de "Vista Cliente"** en `TNK-001`.

## Verificación

- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
