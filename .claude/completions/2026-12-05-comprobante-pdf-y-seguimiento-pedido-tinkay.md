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
- **`packages/comercio/src/pdf-pedido-tienda.test.ts`**: pruebas unitarias verificando deduplicación de variantes, anotaciones URI clicables y objetos descomprimidos (`useObjectStreams: false`).

## Refinamientos PDF + Corrección de Visibilidad de Pedidos (Cliente y Tienda)
- **PDF con dibujo vectorial de tarjeta editable y enlaces compatibles en móvil**:
  - `packages/comercio/src/pdf-pedido-tienda.ts`: añadidos íconos vectoriales (`dibujarIconoTarjetaEscribir` — tarjeta dedicatoria con corazón, líneas y lápiz inclinado escribiendo — y `dibujarIconoEstadoPedido` — caja de pedido con check), enlaces clicables en todo el bloque con especificación ISO 32000-1 (`/Subtype /Link`, `/F 4`, `/H /I`, `/P`), URL en una sola línea subrayada y `doc.save({ useObjectStreams: false })` para máxima compatibilidad en visores móviles (Android/Xiaomi/Drive/iOS).
  - `apps/tinkay-web/app/api/proforma/[token]/pdf/route.ts`: unificado para emitir el comprobante `generarPdfPedidoTiendaBytes` cuando el documento corresponde a `PEDIDO_TIENDA` / `-ORD-`.
- **Visibilidad en Mis Pedidos (portal cliente)**:
  - `apps/tinkay-web/modulos/ecommerce/componentes/EspacioClienteEcommerceTinkay.tsx`: agregados `NUEVO_CONFIRMADO` y `NUEVO_POR_CONFIRMAR` a `ESTADOS_COMPRA_CONFIRMADA` y badges, incluido `tipoOrigen === 'PEDIDO_TIENDA'` en el filtro `misPedidos` (que antes ocultaba todas las compras de tienda) y botón directo `Editar tarjeta`.
  - `packages/comercio/src/acciones-logistica.ts`: agregados `NUEVO_CONFIRMADO`/`NUEVO_POR_CONFIRMAR` a `ESTADOS_PROFORMA_CON_PEDIDO_O_PAGO`, ampliado el emparejamiento por `creado_por`, normalizado prefijo `-ORD-` y expuesto `tokenEdicionTarjeta`.
  - `apps/tinkay-web/app/panel/page.tsx`: añadido `export const dynamic = "force-dynamic"`.
- **Visibilidad inmediata en bandeja de tienda (`/panel/pedidos`) y fechas caducadas en checkout**:
  - `packages/comercio/src/componentes/BandejaPedidosTienda.tsx`: el filtro por fecha (`Hoy`, `Ayer`, `Esta Semana`, `Semana ±3 días`, `Mes`) ahora incluye pedidos cuya **fecha de creación (hora Ecuador)** O **fecha de entrega** caiga en el rango, evitando que compras recién hechas hoy queden ocultas si su entrega es mañana u otra fecha.
  - `apps/tinkay-web/modulos/ecommerce/contexto-carrito.tsx` y `ModalCheckoutTinkay.tsx`: saneamiento automático al hidratar `localStorage` (avanza fechas pasadas como `2026-11-19` a hoy/mañana) y atributo `min` en inputs de fecha de entrega.
- **Código de orden correcto en notificaciones PLUX**:
  - `packages/comercio/src/acciones-plux.ts` y `packages/notificaciones/src/api-usuario.ts`: lectura de `codigo_orden` además de `codigo_proforma` y reconocimiento de `NUEVO_CONFIRMADO` / `NUEVO_POR_CONFIRMAR` para mostrar `TNK-ORD-xxxx` en lugar de `TNK-PLX-...`.
