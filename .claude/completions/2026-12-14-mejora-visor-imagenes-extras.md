# Cierre: Mejora del Visor de Imágenes en Extras (2026-12-14)

## Cambios realizados

- **Estilos ([estilos-ecommerce.css](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/estilos-ecommerce.css#L2218-L2378))**:
  - `.modal-card-preview-extra` pasó a diseño de **2 columnas en escritorio** (`max-width: 820px`) y 1 columna deslizable en móvil (`<= 767px`).
  - `.visor-foto-grande-extra` incorpora `aspect-ratio: 1 / 1` (`4 / 3` en móvil) y `flex-shrink: 0` para impedir que Flexbox aplaste la fotografía.
  - `.imagen-grande-extra` utiliza `object-fit: contain` para mostrar siempre el extra completo sin recortes.
  - `.tira-miniaturas-extra` se movió fuera del visor (debajo de la imagen principal) con miniaturas de `54px × 54px` (`46px` en móvil) y se añadió `.badge-contador-foto-extra`.

- **Lógica ([ModalDetalleProducto.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx))**:
  - Agregado `obtenerFotosExtraInspeccion(extra)` unificando fotos del producto extra, `fotosModal` y fotos de sus variantes, sincronizando automáticamente la foto mostrada al abrir o cambiar variante del extra.
