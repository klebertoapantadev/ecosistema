# Cierre: Prioridad e indicador de Entrega Inmediata por categoría

- **Fecha:** 2026-12-15
- **Alcance:** `apps/tinkay-web` (`modulos/ecommerce/*`) y gobernanza (`especificacion-funcional.md`).

## Cambios realizados

1. **`apps/tinkay-web/modulos/ecommerce/tipos.ts` y `servicio-catalogo.ts`**:
   - Propagado `esEntregaInmediata?: boolean` desde `pro_detalle_producto.es_entrega_inmediata` y slug `entrega-inmediata` hacia `ProductoEcommerce`.
2. **`apps/tinkay-web/modulos/ecommerce/filtrado-catalogo.ts`**:
   - Actualizados `esProductoEntregaInmediata` y `obtenerJerarquiaCatalogoTinkay` (nivel `0` antes que destacados) para identificar y priorizar cualquier arreglo de Entrega Inmediata incluso cuando se consulta dentro de categorías específicas.
3. **`apps/tinkay-web/modulos/ecommerce/componentes/VitrinaCatalogoTinkay.tsx`**:
   - Priorizados los productos de Entrega Inmediata primero dentro de cada categoría bajo ordenamiento `recomendados` / `destacados`.
4. **`apps/tinkay-web/modulos/ecommerce/componentes/TarjetaProductoConCarrusel.tsx` y `ModalDetalleProducto.tsx`**:
   - Agregado el indicador **`Disponible en el local, listo para entrega inmediata`** (visible incluso en modo sobrio de Condolencias) debajo del título del arreglo.
5. **`gobernanza/productos/tinkay/especificacion-funcional.md`**:
   - Actualizada la regla de jerarquía en `TNK-002`.

## Verificación

- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
