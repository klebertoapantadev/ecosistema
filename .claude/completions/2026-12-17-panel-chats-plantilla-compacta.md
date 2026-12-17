# 2026-12-17 — Panel Tinkay: plantilla compacta en Chats

## Cambios
- `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx`: prop `disenoCompacto` (default `false`). Con ella:
  - Barra superior: pestañas subrayadas Chats · Compras web · Clientes · Respuestas rápidas + selector "Más…" (Chat del equipo, Simulador IA, Ventas y comisiones, Estadísticas de uso). Sin la tira de cifras ARIA/Humanas/Ventas Web. Fotos de Google y Actualizar como iconos.
  - Bandeja: en escritorio, la fila de selects (vista, línea WA, no leído, personales, atención humana, etiquetas, equipo) queda plegada detrás del botón "Filtros" (el mismo que ya existía en celular). Buscador, canales y Alertadas/Abiertas/Cerradas siguen visibles.
  - FastFix y Margaritas no pasan la prop: sin cambios.
- `apps/tinkay-web/app/panel/conversaciones/page.tsx`: título "Chats" + una frase; pasa `disenoCompacto`.

## Verificación
- Sintaxis TSX validada. Falta typecheck/build y prueba en dev (todas las pestañas, "Más…", filtros, enviar mensaje).
