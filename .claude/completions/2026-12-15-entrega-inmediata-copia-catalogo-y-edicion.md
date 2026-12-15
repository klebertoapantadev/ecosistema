# Cierre: Copia temporal del catálogo, edición y rebaja de precios en Entrega Inmediata

- **Fecha:** 2026-12-15
- **Alcance:** `@eco/comercio` (`operaciones-taller.ts`, `acciones-operaciones-taller.ts`, `ConsolaEntregaInmediata.tsx`, `operaciones-taller.test.ts`), `tinkay-web` (`servicio-catalogo.ts`) y gobernanza (`especificacion-funcional.md`).

## Cambios realizados

1. **`packages/comercio/src/operaciones-taller.ts`**:
   - Extendido `ArregloEntregaInmediata` con `beneficios`, `categoriaOrigenId`, `categoriaOrigenSlug`, `categoriaOrigenNombre`, `productoOrigenId` y `varianteOrigenId`.
   - Agregados `normalizarCaracteristicasEntregaInmediata`, `calcularPrecioRebajadoEntregaInmediata` e `inferirSugerenciasIaDesdeCatalogo`.
2. **`packages/comercio/src/acciones-operaciones-taller.ts`**:
   - En `listarEntregaInmediataAction`: hidratación desde `com_producto.pro_detalle_producto` de `beneficios`, categoría origen/copiada y referencia opcional al origen.
   - En `publicarEntregaInmediataAction`: persistencia de `beneficios`, `usos`, `etiquetas`, `categoria_origen_*`, `categorias_secundarias`, `personalizacion_floral.habilitada = false` (venta exacta por fotografía) y sincronización de categoría secundaria en `com_producto_categoria` sin modificar el producto original ni el vínculo principal de `entrega-inmediata`.
3. **`apps/tinkay-web/modulos/ecommerce/servicio-catalogo.ts`**:
   - Propagación de `detalle.categorias_secundarias` y `detalle.categoria_origen_slug` en `catsSecundarias` para mostrar la copia temporal también en su categoría de origen mientras exista.
4. **`packages/comercio/src/componentes/ConsolaEntregaInmediata.tsx`**:
   - Selector `SelectConBuscador` agrupado con **`Catálogo existente (copia temporal)`** y **`Atajos rápidos`**.
   - Prellenado automático de nombre, categoría adicional, `Antes ($)` (precio normal del catálogo), precio de venta, descripción, características (`¿Qué incluye?`) y sugerencias IA.
   - Botones de **rebaja rápida** (`-$5`, `-$10`, `-10%`, `-20%`) e insignia `-% OFF`.
   - Modo **Editar** completo desde cada tarjeta activa (`Editar` -> `Guardar Cambios`) y **Eliminar** definitivo con confirmación (`ModalConfirmarEliminacion`).
5. **`packages/comercio/src/operaciones-taller.test.ts`** y **`gobernanza/productos/tinkay/especificacion-funcional.md`**:
   - Pruebas unitarias y actualización de `TNK-005`.

## Verificación

- `pnpm --filter @eco/comercio test -- src/operaciones-taller.test.ts`
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
