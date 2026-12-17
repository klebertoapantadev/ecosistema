# 2026-12-17 — Panel Tinkay: ajustes tras revisar Chats en producción

## Cambios
- `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx` (solo con `disenoCompacto`): pestañas "Compras" y "Respuestas" (nombres cortos), opción "Estadísticas", y el selector "Más…" con ancho fijo (84 px) cuando no hay vista elegida: a 1024 px las pestañas y los iconos caben en una sola línea (verificado inyectando el cambio sobre producción).
- `packages/comercio/src/componentes/ConsolaEnvioPedidosTaller.tsx`: `flexShrink: 0` en el botón "Prioridad y TV" del diseño compacto.
- `apps/tinkay-web/app/globals.css`: el aviso de inventario de rosas queda en una sola franja también en escritorio (antes solo ≤640 px).
- Títulos de pestaña del navegador: "Inicio — Panel Tinkay", "Taller — Tinkay", "Enviar al taller — Tinkay", "Chats — Tinkay".

## Verificación
- Sintaxis TSX validada; vista previa de Chats a 1024 px inyectando los cambios en producción: una sola fila, sin desborde horizontal.
