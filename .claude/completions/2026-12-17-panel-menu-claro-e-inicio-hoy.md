# 2026-12-17 — Panel Tinkay: menú claro por tareas e Inicio "Hoy" (fase visual 1)

Maqueta aprobada: lienzo "Tinkay panel: propuesta visual".

## Cambios
- `packages/configuracion-negocio/src/componentes/NavegacionPanelLateral.tsx` y `MarcoPanelLateral.tsx`: colores fijos → `var(--pnav-*, <valor anterior>)`. Sin variables definidas se ve igual que antes (Tranqi, FastFix, Margaritas sin cambio).
- `apps/tinkay-web/app/globals.css`: tema claro del menú (`.panel-nav { --pnav-*… }`), barra móvil blanca, botones de cerrar/hamburguesa claros.
- `apps/tinkay-web/app/panel/layout.tsx`: `CATALOGO_NAV_TINKAY` reorganizado (Pedidos, Ventas, Catálogo, Finanzas, Equipo, Configuración), nombres cortos, sin subítems duplicados con las pestañas internas (mismas `clave`); logo sin invertir; tarjeta de usuario y etiqueta de rol en tonos claros; `CampanaNotificaciones variante="clara"`.
- `apps/tinkay-web/app/panel/page.tsx`: Inicio "Hoy" para el personal (encabezado + "Nuevo pedido", "Requiere atención", "Entregas de hoy", accesos rápidos). Usa `obtenerConsolaTallerYDespachoAction` (en paralelo) y cuenta chats con `obtenerTableroOmnicanalAction` dentro de `<Suspense>` (solo el número llega al navegador). La vista de CLIENTE no cambia.
- `gobernanza/productos/tinkay/sistema-visual.md` §9.1.

## Verificación
- Sintaxis TSX validada (transpileModule). Falta `pnpm --filter tinkay-web typecheck`/`build` y revisar en `pnpm dev` con usuarios SUPERADMIN, OPERADOR, VENTAS, TALLER.
- "Pendiente de pago" = estadoPago en {PENDIENTE, PENDIENTE_PAGO}; revisar con datos reales.

## Siguiente
- Plantilla de página (título + acción, una fila de pestañas, una de filtros) aplicada a Taller, luego Enviar al taller y Chats.
