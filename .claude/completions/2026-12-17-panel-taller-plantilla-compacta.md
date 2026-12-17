# 2026-12-17 — Panel Tinkay: plantilla de página en Taller + ajustes del Inicio

## Cambios
- `packages/comercio/src/componentes/ConsolaTallerFloral.tsx`: nueva prop `disenoCompacto` (default `false`). Con ella, la barra de horizontes, el botón de históricos, la fila de 6 botones y la barra Cola/Calendario se reemplazan por UNA fila: pestañas Hoy · Activos · Próximos · Todos · Calendario + acciones secundarias (Activar alertas, Control TV, Pantalla TV, Actualizar; Inventario y Entrega inmediata solo para rol TALLER). Se oculta el título "Cola de Producción del Taller (n)". Margaritas no pasa la prop: sin cambios.
- `apps/tinkay-web/app/panel/taller/page.tsx`: título "Taller" + una frase; pasa `disenoCompacto`.
- `apps/tinkay-web/app/panel/page.tsx`: tarjetas "Requiere atención" con mínimo 168 px (4 en una fila a 1024 px); accesos rápidos con nombres nuevos.
- `gobernanza/productos/tinkay/sistema-visual.md` §9.1: plantilla de página.

## Verificación
- Sintaxis TSX validada. Falta typecheck/build y revisar en dev: pestañas cambian de vista, "Todos" muestra entregados, Calendario abre, roles TALLER y SUPERADMIN.

## Siguiente
- Misma plantilla en Enviar al taller (ConsolaEnvioPedidosTaller) y Chats (ConsolaVentasOmnicanal).
