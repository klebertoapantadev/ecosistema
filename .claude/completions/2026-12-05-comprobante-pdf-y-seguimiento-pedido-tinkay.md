# 2026-12-05 — Confirmación mínima post-pago, comprobante PDF clicable y página de estado en Tinkay

## Resumen
Se simplificó la pantalla de confirmación de compra de Tinkay para mostrar solo los datos mínimos esenciales sin recortes en móvil, se añadió descarga directa de comprobante PDF completo (con enlaces clicables para consultar estado en tienda y editar tarjeta) y se habilitó la página pública de seguimiento `/pedido/[token]`.

## Cambios realizados
- **`packages/comercio/src/pdf-pedido-tienda.ts`** (exportado como `@eco/comercio/pdf-pedido-tienda`):
  - Generador isomórfico en `pdf-lib` puro con encabezado Tinkay, datos de cliente/pago/entrega, tabla de ítems sin duplicar variante (`formatearNombreProductoConVariante`), desglose transparente de totales (Productos + Envío + Horario exacto + IVA referencial = Total) y anotaciones PDF URI clicables (`/Subtype /Link`) para `/pedido/{token}` y `/tarjeta-editar/{token}`.
- **`packages/comercio/src/acciones-logistica.ts`**:
  - Enriquecido `ProformaEventoPublica` y `mapearProformaPublicaDesdeFila` con `metodoPago`, `recargoHorarioExacto`, `estadoTaller`, `tokenEdicionTarjeta`, `obsequioBienvenida`, `entregaDetalle` y metadatos de personalización/dedicatoria por ítem.
- **`apps/tinkay-web/app/pedido/[token]/page.tsx`** y **`apps/tinkay-web/app/api/pedido/[token]/pdf/route.ts`**:
  - Nueva página pública de seguimiento en tienda con línea de tiempo de estado del pedido, desglose transparente, descarga PDF, acceso a edición de tarjeta y WhatsApp.
- **`apps/tinkay-web/modulos/ecommerce/componentes/ModalCheckoutTinkay.tsx`** y **`estilos-ecommerce.css`**:
  - Corregido el recorte superior en móvil (`justify-content: flex-start` + `scrollTop = 0`).
  - Rediseñada la confirmación post-pago con tarjeta mínima de 4 campos (Total con mini-desglose, Pedido sin variante duplicada, Entrega, Pago/Autorización) y acciones claras (`Descargar PDF`, `Editar tarjeta`, `Ver estado`, `WhatsApp`, `Volver a tienda`).
- **`packages/comercio/src/pdf-pedido-tienda.test.ts`**: pruebas unitarias verificando deduplicación de variantes y presencia de anotaciones URI clicables en el PDF generado.
