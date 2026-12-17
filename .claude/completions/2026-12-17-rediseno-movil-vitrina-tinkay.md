# 2026-12-17 — Rediseño móvil de la vitrina Tinkay

**Objetivo:** tinkay.net optimizado para celular (la home medía ~49 pantallas; 1 producto por pantalla).

## Cambios
- `apps/tinkay-web/modulos/ecommerce/estilos-ecommerce.css`: bloque final "REDISEÑO MÓVIL 2026-12" (solo media queries ≤768/≤640 px; escritorio sin cambios).
- `EncabezadoEcommerce.tsx`: carrito siempre visible; estado `cabeceraOcultaMovil` (oculta al bajar, muestra al subir, solo ≤768 px, nunca con menú/filtros abiertos o escribiendo); placeholder corto.
- `TarjetaProductoConCarrusel.tsx`: clases `tarjeta-composicion-floral`, `tarjeta-colores-preferencia`; texto corto "Listo en 1–2 h" para el badge de entrega inmediata.
- `CarruselHeroDestacados.tsx`: `h1` estable (sr-only) + título de slide como `h2`.
- `gobernanza/productos/tinkay/sistema-visual.md` §10.

## Verificación
- Sintaxis TSX validada con `ts.transpileModule` (el VM no resuelve los junctions de `node_modules` de Windows; falta `pnpm --filter tinkay-web typecheck` en la máquina).
- CSS inyectado sobre producción en viewport 375 px: alto de página 39 821 → ~17 400 px; tarjeta ~740 → ~390 px; sin desborde horizontal.

## Pendiente
- Revisar en local (`pnpm --filter tinkay-web dev`) y commit/push.
- Siguiente fase: barra inferior con Aria integrada, categorías con foto, optimización de imágenes (transformaciones de Supabase / `srcset`).
