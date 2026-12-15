# Cierre: Mostrar Trípode/Pedestal y configuración floral en características sin cantidades numéricas de flores

- **Fecha:** 2026-12-15
- **Alcance:** `@eco/comercio` (`personalizacionFloral.ts`, `EditorPersonalizacionFloralProducto.tsx`, `CatalogoProductosComercio.tsx`, `personalizacionFloral.test.ts`) y gobernanza (`especificacion-funcional.md`).

## Causa raíz identificada
En `Corona`, todas las cantidades de la sección **Composición / Receta del Producto** estaban en `0`. Como `obtenerCaracteristicasComposicionCliente` y `formatearComposicionCompletaCliente` devolvían `[]` / `""` apenas la receta numérica estaba vacía, omitían `Trípode/Pedestal de madera`, `Follaje natural de temporada`, `Cinta de condolencias` e `Incluye tarjeta "Nota de Pesar" personalizada.` — además, `combinarCaracteristicasConBeneficios` filtraba cualquier beneficio personalizado que contuviera la palabra `follaje`.

## Cambios realizados
1. **`packages/comercio/src/utils/personalizacionFloral.ts`**:
   - Agregado `tieneConfiguracionComposicionSinReceta(config)` para habilitar características/composición cuando existe base/envoltorio (`tripode_pedestal_madera`, `base`, `base_cristal`, `papel_envoltorio`), cinta o tarjeta de condolencias aun sin cantidades numéricas de flores, sin contaminar Extras/Renta/otros negocios (`no_aplica`).
   - Actualizados `formatearComposicionCompletaCliente` (capitalizando la primera letra cuando no inicia con flores) y `obtenerCaracteristicasComposicionCliente`.
   - Refinada la deduplicación de `follaje` y `trípode/pedestal` en `combinarCaracteristicasConBeneficios` para omitir solo viñetas redundantes simples sin descartar textos descriptivos completos (como `"Corona de crisantemos blancos ... y follaje natural."`).
2. **`packages/comercio/src/componentes/EditorPersonalizacionFloralProducto.tsx`**:
   - Ajustado el texto informativo debajo de la vista previa cuando no existen cantidades numéricas de flores.
3. **`packages/comercio/src/componentes/CatalogoProductosComercio.tsx`**:
   - Protegida la generación automática de composición/características para aplicar únicamente en productos florales (no renta).
4. **`packages/comercio/src/utils/personalizacionFloral.test.ts`** y **`gobernanza/productos/tinkay/especificacion-funcional.md`**:
   - Agregados tests unitarios y actualizada la documentación de `TNK-001`.

## Verificación
- `pnpm --filter @eco/comercio test -- src/utils/personalizacionFloral.test.ts`
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
