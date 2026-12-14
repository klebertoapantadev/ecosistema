# Destacado individual por variante

## Qué se implementó

1. **Server Action `alternarDestacadoVarianteAction`** ([acciones.ts](file:///c:/IA/Ecosistema/packages/comercio/src/acciones.ts)):
   - Actualiza `comun_comercio.com_variante.var_detalle_variante.destacado` individualmente por `var_id` y `var_producto_id` sin alterar las demás variantes ni el `pro_destacado` del producto padre; actualiza memoria y revalida `/`, `/panel/catalogo-productos`, `/panel` y `/producto/[slug]`.

2. **Catálogo Admin y Modal de Edición** ([CatalogoProductosComercio.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/CatalogoProductosComercio.tsx), [ModalEditarProducto.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ModalEditarProducto.tsx)):
   - Botón `Destacado` / `Destacar` por variante junto a `Activo` / `Inactivo` y `Editar` en la tarjeta del producto, más actualización optimista y rollback.
   - Botón `Destacado` / `Destacar` en la cabecera de la variante activa e ícono `Sparkles` en la pestaña correspondiente de `ModalEditarProducto`.
   - En Vista Cliente y en el filtro/contador de destacados del catálogo admin se respeta `v.var_detalle_variante.destacado` (con fallback a `pro_destacado`).

3. **Tienda Pública (`tinkay-web`)** ([tipos.ts](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/tipos.ts), [servicio-catalogo.ts](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/servicio-catalogo.ts), [filtrado-catalogo.ts](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/filtrado-catalogo.ts), [CarruselProductosDestacados.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/CarruselProductosDestacados.tsx)):
   - `expandirProductosVitrina` prioriza `v.destacado` sobre `p.destacado` tanto en vitrina general (`VitrinaCatalogoTinkay`) como en el carrusel de destacados (`CarruselProductosDestacados`).
