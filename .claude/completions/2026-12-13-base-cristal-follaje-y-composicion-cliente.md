# Base de cristal, follaje por defecto, composición completa al cliente y simplificación de colores (Opción A)

## Qué se implementó

1. **Nuevo tipo de envoltorio `Base de cristal` (`base_cristal`)**:
   - Agregado a `TipoEnvoltorioFloral`, `TipoEnvoltorioSeleccionado`, `OPCIONES_TIPO_ENVOLTORIO_FLORAL`, `OPCIONES_BASE_CRISTAL` (`Florero Grande de cristal` y `Base tipo pecera`), `normalizarColorParaTipoEnvoltorio`, `validarSeleccionPersonalizacionFloral`, `formatearResumenPersonalizacionFloral` y `parsearTipoEnvoltorioFlexible` (`catalogoMasivo.ts`).
   - En tienda (`ModalDetalleProducto.tsx`) solicita **`Tipo de Base de cristal *`** cuando aplica.

2. **Follaje natural de temporada y Tarjeta impresa por defecto**:
   - Nuevos campos opcionales `incluyeFollaje?: boolean` e `incluyeTarjetaImpresa?: boolean` en `ConfiguracionPersonalizacionFloral` (por defecto `true` tanto en creación como en normalización de productos existentes).
   - Nueva función `formatearComposicionCompletaCliente(config)` usada en la vista previa del editor (`EditorPersonalizacionFloralProducto.tsx`), tarjetas y modal de tienda (`TarjetaProductoConCarrusel.tsx`, `ModalDetalleProducto.tsx`, `servicio-catalogo.ts`) y Vista Cliente del catálogo admin (`CatalogoProductosComercio.tsx`).

3. **Opción A — Eliminación de sección duplicada de colores de rosas (`EditorPersonalizacionFloralProducto.tsx`)**:
   - Se eliminó la sección duplicada `2. Colores de Rosas Disponibles (por defecto 1 color)` cuando existe receta configurada (`Composición / Receta del Producto`).
   - La restricción opcional de colores específicos (`Colores: Todos (limitar)`) vive ahora colapsada dentro de la tarjeta `Rosas`, manteniendo `1..N` como única fuente de verdad; la sección de Orquídeas y Tipo de Envoltorio pasan a `2.` y `3.`.

## Verificación

- `pnpm --filter @eco/comercio test src/utils/personalizacionFloral.test.ts src/utils/recetaProducto.test.ts src/utils/catalogoMasivo.test.ts`
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
