# Habilitar y deshabilitar variantes de forma individual

## Qué se implementó

1. **Server Action `alternarActivoVarianteAction`** ([acciones.ts](file:///c:/IA/Ecosistema/packages/comercio/src/acciones.ts)):
   - Actualiza `comun_comercio.com_variante.var_activo` de forma individual por `var_id` y `var_producto_id` sin alterar las demás variantes del producto, actualiza el caché en memoria y revalida vitrina pública, ficha `/producto/[slug]` y rutas de panel.

2. **Toggle individual por variante en Catálogo Admin y Vista Cliente** ([CatalogoProductosComercio.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/CatalogoProductosComercio.tsx)):
   - En cada fila de variante (modo Configuración) se añadió el botón `Activo` / `Inactivo` con actualización optimista (y rollback si falla en servidor), atenuación visual de variantes inactivas y contador resumen (`Tamaños y variantes (N · M activas)`).
   - En **Vista Cliente** (`modoVista === "cliente"`), las variantes con `var_activo === false` se filtran para reflejar exactamente la tienda pública.

3. **Toggle por variante dentro del Editor de Producto** ([ModalEditarProducto.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ModalEditarProducto.tsx)):
   - Botón `Activo` / `Inactivo` en la cabecera de la variante activa e insignia `Inactiva` + atenuación en el riel superior de pestañas de variantes, persistido al guardar mediante `editarProductoAction`.

4. **Protección en tienda pública** ([servicio-catalogo.ts](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/servicio-catalogo.ts)):
   - Se excluyen de la vitrina pública los productos cuyas variantes configuradas estén todas con `var_activo === false`.

5. **Gobernanza** ([especificacion-funcional.md](file:///c:/IA/Ecosistema/gobernanza/productos/tinkay/especificacion-funcional.md)):
   - Documentado dentro de `TNK-001`.
