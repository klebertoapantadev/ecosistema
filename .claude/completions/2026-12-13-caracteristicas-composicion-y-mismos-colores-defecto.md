# Composición floral en características y "Mismos colores de la foto" por defecto

## Qué se implementó

1. **Helpers de lista y deduplicación** ([personalizacionFloral.ts](file:///c:/IA/Ecosistema/packages/comercio/src/utils/personalizacionFloral.ts)):
   - `obtenerCaracteristicasComposicionCliente`: convierte la receta floral, follaje, envoltorio/base/base de cristal, cinta dedicatoria y tarjeta impresa en ítems individuales listos para viñetas.
   - `combinarCaracteristicasConBeneficios`: antepone las características de la composición y deduplica textos redundantes de los beneficios heredados (como `"Incluye tarjeta de dedicatoria."`, follaje o cinta).

2. **Tienda pública — Modal de producto** ([ModalDetalleProducto.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx)):
   - `mismosColoresFoto` inicia en `true` por defecto (tanto al inicializar el estado como al abrir/cambiar producto) con insignia verde **`✓ Como la foto`**, permitiendo cambiar en un clic a **`Elegir mis colores`**.
   - **`Beneficios / ¿Qué incluye?`** lista la composición floral configurada por tamaño/variante sin repetirla debajo de `Descripción`.

3. **Catálogo Admin y Vista Cliente** ([CatalogoProductosComercio.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/CatalogoProductosComercio.tsx)):
   - **`¿Qué incluye este arreglo?`** incorpora cada componente de la composición floral como viñeta y reserva el recuadro separado solo para recetas legacy (`receta_bom`).

4. **Pruebas y gobernanza** ([personalizacionFloral.test.ts](file:///c:/IA/Ecosistema/packages/comercio/src/utils/personalizacionFloral.test.ts), [especificacion-funcional.md](file:///c:/IA/Ecosistema/gobernanza/productos/tinkay/especificacion-funcional.md)).
