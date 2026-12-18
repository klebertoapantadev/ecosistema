# 2026-12-18 — `Base cerámica` e identificación de características (`Receta`, `Heredado`, `Manual`) en configuración del catálogo

## Cambios realizados

1. **`Base cerámica` (`base_ceramica`) en 3. Tipo de Envoltorio / Base:**
   - `packages/comercio/src/utils/personalizacionFloral.ts`: añadido `"base_ceramica"` a `TipoEnvoltorioFloral`, `OPCIONES_TIPO_ENVOLTORIO_FLORAL`, `obtenerEtiquetaTipoEnvoltorio`, `inferirTipoEnvoltorioPorNombre`, normalización (`mostrarColorBase = false`, `coloresBaseDisponibles = []`), composición/características (`"Base cerámica"`) y deduplicación de bullets equivalentes.
   - `packages/comercio/src/utils/catalogoMasivo.ts`: soporte en `parsearTipoEnvoltorioFlexible` para `base_ceramica` / `ceramica` (y `tripode`/`pedestal`).
   - `packages/comercio/src/componentes/EditorPersonalizacionFloralProducto.tsx`: botón selector en sección 3 y aviso informativo de inclusión fija sin selección de color de base.
   - `apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx`: exclusión de `base_ceramica` junto a `no_aplica` y `tripode_pedestal_madera` para evitar exigir color de base y alinear tipos con `TipoEnvoltorioSeleccionado`.
   - `packages/comercio/src/utils/personalizacionFloral.test.ts`: prueba unitaria de normalización, composición y deduplicación para `base_ceramica`.

2. **Identificación visual de origen (`Receta`, `Heredado`, `Manual`) en la configuración:**
   - `packages/comercio/src/componentes/CatalogoProductosComercio.tsx`: muestra las etiquetas de origen (**`Receta`** verde, **`Heredado`** azul, **`Manual`** ámbar) y la leyenda superior tanto en vista de administración como en la vista **"Como Cliente"** dentro de `/panel/catalogo-productos` (renombrando `"Config."` a `"Receta"`).
   - `packages/comercio/src/componentes/ModalEditarProducto.tsx`: incorpora `VistaPreviaCaracteristicasClasificadas` en el Paso 3 del **Master** (`Beneficios / ¿Qué incluye?`) y en la sección **4. Beneficios y Contenido** de cada **Variante** (colapsada y expandida), diferenciando en vivo cada viñeta como **`Receta`**, **`Heredado`** o **`Manual`**.
