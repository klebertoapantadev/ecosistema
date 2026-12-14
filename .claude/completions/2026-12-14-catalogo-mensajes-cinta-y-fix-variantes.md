# Cierre: Fix Visual de Variantes y Catálogo de Mensajes para Cinta (2026-12-14)

## Cambios realizados

1. **Fix layout de tarjetas de variantes en `/panel/catalogo-productos` (`packages/comercio/src/componentes/CatalogoProductosComercio.tsx`)**:
   - Se reorganizó cada fila de variante en 3 bloques apilados (`flexDirection: "column"`): encabezado (nombre + SKU a la izquierda y precio/descuento a la derecha), composición a ancho completo sin compresión lateral, y barra inferior de acciones (`Activo`/`Inactivo`, `Destacado`/`Destacar`, `Editar`).

2. **Catálogo de mensajes para cintas (`packages/comercio/src/utils/mensajesCinta.ts`, `acciones-mensajes-cinta.ts`, `ModalGestionMensajesCinta.tsx`)**:
   - **Cinta Dedicatoria**: `"Feliz Cumpleaños"`, `"Feliz Aniversario"`, `"La graduada más Bonita"`, `"Te Amo"` + `Personalizada` (máx. **4 palabras**).
   - **Cinta Condolencias**: `"DESCANSA EN PAZ"` + `Personalizada` (máx. **4 palabras**).
   - Persistido en `comun_configuracion.cfg_negocio.cfg_detalle_configuracion.catalogo_mensajes_cinta` y expuesto vía `obtenerConfiguracionTiendaCheckoutAction`.
   - Modal administrador (`ModalGestionMensajesCinta`) accesible desde el botón `Mensajes Cinta` en `CatalogoProductosComercio` y desde `Editar frases` en `EditorPersonalizacionFloralProducto` (con confirmación escribiendo `"Eliminar"` para dar de baja una frase).

3. **Integración en compra y carrito (`personalizacionFloral.ts`, `ModalDetalleProducto.tsx`)**:
   - Productos/variantes con `incluyeCintaDedicatoria: true` muestran el selector de frases (dedicatoria o condolencias según el arreglo) y campo personalizado con contador vivo `N/4 palabras` tanto con `"Mismos colores de la foto"` como al elegir colores manualmente, propagando `Cinta: "..."` al resumen, carrito, checkout y pedido.
   - Los extras de cinta (`esProductoExtraCinta`) muestran el mismo selector al inspeccionarse o agregarse al pedido.
