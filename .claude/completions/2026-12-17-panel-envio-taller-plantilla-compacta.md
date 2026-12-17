# 2026-12-17 — Panel Tinkay: plantilla compacta en Enviar al taller + acciones visibles en Taller

## Cambios
- `packages/comercio/src/componentes/ConsolaEnvioPedidosTaller.tsx`: prop `disenoCompacto` (default `false`). Con ella, la barra de botones-pestaña con emojis se reemplaza por una fila de pestañas subrayadas (Por enviar · Llamada exequiales · Pedido manual · Calendario) + "Prioridad y TV" como acción secundaria. Margaritas sin cambio.
- `packages/comercio/src/componentes/ConsolaTallerFloral.tsx`: con `disenoCompacto`, la columna "Estado y acción" pasa justo después del arreglo, para que "En preparación" / "Listo" se vean sin desplazar la tabla a 1024 px.
- `apps/tinkay-web/app/panel/envio-pedidos/page.tsx`: título "Enviar al taller" + una frase; pasa `disenoCompacto`.

## Verificación
- Sintaxis TSX validada. Falta typecheck/build y prueba en dev.

## Siguiente
- Chats (`ConsolaVentasOmnicanal`): pestañas, filtros y columnas.
