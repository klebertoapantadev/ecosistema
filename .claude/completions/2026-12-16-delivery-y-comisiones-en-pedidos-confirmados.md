# Cierre — Delivery y Comisiones Exclusivos sobre Pedidos Confirmados

- **Fecha:** 2026-12-16
- **Alcance:** `@eco/comercio`, `tinkay-web` (`/panel/pedidos` y consola omnicanal `/panel/chats`), `gobernanza/productos/tinkay/especificacion-funcional.md`.

## Cambios realizados

1. **Regla de estado confirmado (`packages/comercio/src/operaciones-taller.ts`):**
   - Agregado y exportado `esEstadoPedidoConfirmado(estadoPedido, estadosConfig)` distinguiendo explícitamente órdenes confirmadas/pagadas/operativas de órdenes pendientes (`NUEVO_POR_CONFIRMAR`, `PENDIENTE_PAGO`, `ENVIADA`), no aceptadas o canceladas.
2. **Acciones de servidor independientes del inbox:**
   - `packages/comercio/src/acciones-omnicanal.ts`: `obtenerDeliveriesRegistradosCascadaAction(negocio)` consolida el catálogo priorizado de repartidores (`DELIVERY_AUTO`, `DELIVERY_MOTO`) desde conversaciones, directorio (`agc_contacto_directorio`), clientes y respaldo sin requerir abrir el chat.
   - `packages/comercio/src/acciones-comisiones.ts`: `obtenerContextoComisionPedidoAction(...)` carga equipo elegible, tasas vigentes, comisión ya registrada para el pedido (por `proformaId` o `codigoOrden` sin restricción de fecha) y mensajes del chat vinculado (`conversacionWebId` o coincidencia telefónica) para calcular participación real.
3. **Adaptación de modales para operar desde pedido confirmado:**
   - `packages/comercio/src/componentes/ModalDespachoDeliveryCascada.tsx`: soporta `pedidoConfirmado` + `deliveriesCatalogo` con precarga de código, fecha/horario, ubicación, mapa GPS e ítems del pedido.
   - `packages/comercio/src/componentes/ModalCierreVentaComision.tsx`: soporta `conversacionIdVinculada`, canal fallback (`tienda_web` cuando no proviene de WhatsApp/chat) e hidratación consistente al cambiar de pedido.
4. **Retiro del chat y cableado en Pedidos Confirmados:**
   - `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx`: eliminados los botones de Delivery (`Car`) y Comisiones (`DollarSign`) del sub-encabezado del chat, eliminados ambos modales del inbox y retirado el disparo modal al cerrar un chat como `VENTA_COMPLETADA`. (Se conserva intacta la pestaña de reporte `Ventas y Comisiones`).
   - `packages/comercio/src/componentes/BandejaPedidosTienda.tsx`: agregados botones `Delivery` y `Comisión` en vistas **Tabla (DataGrid)** y **Kanban** exclusivamente cuando el pedido está activo (no eliminado) y `esEstadoPedidoConfirmado(...) === true`, usando estilos en línea sin Tailwind CSS y microcopia concisa de una palabra con `title` y `aria-label`.
5. **Pruebas y Gobernanza:**
   - Pruebas unitarias en `packages/comercio/src/operaciones-taller.test.ts`.
   - Documentado en `gobernanza/productos/tinkay/especificacion-funcional.md`.
