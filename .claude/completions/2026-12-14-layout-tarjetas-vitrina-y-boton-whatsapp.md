# Cierre: Fix Layout Tarjetas Vitrina y Botón WhatsApp Más Info (2026-12-14)

## Cambios realizados

1. **Fix de layout en pie de tarjeta de vitrina (`apps/tinkay-web/modulos/ecommerce/estilos-ecommerce.css`)**:
   - `.fila-precio-accion` pasa a distribución vertical apilada (`flex-direction: column`, `margin-top: auto`, `padding-top: 12px`, `border-top` sutil) para evitar que el precio tachado + porcentaje de descuento aplasten o recorten los botones al borde derecho de la tarjeta, y para alinear todos los pies de tarjeta al fondo de cada columna.
   - `.precios-agrupados` incorpora `flex-wrap: wrap` y `.acciones-tarjeta` ocupa `width: 100%` con botones proporcionados.

2. **Botón de consulta directa por WhatsApp (`TarjetaProductoConCarrusel.tsx`, `puente-omnicanal-cliente.tsx`, `ModalDetalleProducto.tsx`)**:
   - Se añadió el botón `Más info` (`.btn-whatsapp-info-tarjeta`, responsive a solo ícono en móvil `<= 640px`) en cada tarjeta de vitrina usando `abrirWhatsappTiendaConPuenteOmnicanal` con el número configurado en `configTiendaCheckout.whatsappTienda` (o línea `wref` activa).
   - Se enriqueció el mensaje prellenado de `abrirWhatsappTiendaConPuenteOmnicanal` con `composicionResumen` (`🌸 Incluye: ...`) además del nombre del producto, variante limpia, precio USD y URL con referencia omnicanal.
