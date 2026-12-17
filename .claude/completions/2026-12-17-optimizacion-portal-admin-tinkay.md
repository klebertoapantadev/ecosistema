# 2026-12-17 — Optimización del portal administrativo Tinkay (fase 1)

## Diagnóstico (producción, sesión superadmin, solo lectura)
- `/panel/estadisticas`: "Could not find the function comun_comercio.com_fn_obtener_estadisticas_ecommerce(p_desde, p_hasta, p_negocio) in the schema cache". La migración `20261129000001_analitica_ecommerce_y_widget_estadisticas.sql` no está aplicada (o PostgREST no recargó). **Pendiente: aplicar en la BD.**
- Chunk JS de ~3,2 MB (sin comprimir) con casi todo `@eco/comercio` cargado en TODAS las páginas, incluida la tienda pública. Causa: barrel `export *` sin `sideEffects`.
- `/panel/conversaciones` pesa 2,2 MB de HTML: serializa ~2 280 clientes completos (correo, teléfono, identificación, montos). Pendiente fase 2.
- El menú lateral precargaba 8–25 páginas force-dynamic en cada vista (0,4–0,75 s de servidor cada una).
- Aviso de inventario ocupaba ~25 % de la pantalla en celular.
- Login/registro con el violeta de Tranqi (#5000BA).

## Cambios
- `apps/tinkay-web/next.config.mjs`: `experimental.optimizePackageImports: ["@eco/comercio", "@eco/datagrid"]`.
- `packages/{comercio,datagrid,configuracion-negocio,notificaciones,identidad,gestion-usuarios,agentes-ia,primitivas}/package.json`: `"sideEffects": ["*.css"]` (verificado: no hay imports solo-por-efecto; el único CSS es identidad/estilos-base.css).
- `packages/configuracion-negocio/.../NavegacionPanelLateral.tsx` y `MarcoPanelLateral.tsx`: `prefetch={false}` en los Links (afecta a las 4 apps).
- `apps/tinkay-web/app/panel/loading.tsx` (nuevo) + clase `.esqueleto-panel-tinkay` en globals.css.
- `packages/comercio/.../AlertaInventarioRosasBanner.tsx`: clases `alerta-inv-rosas*`, versión corta (oculta por defecto) y `prefetch={false}`; en Tinkay ≤640 px se muestra en una franja (globals.css). Margaritas sin cambio visual.
- `packages/identidad/.../FormularioIngreso.tsx` y `FormularioRegistro.tsx`: botón primario verde botánico para Tinkay (mismo patrón que FormularioBienvenida); otros negocios sin cambio.
- `apps/tinkay-web/app/{ingresar,registro,recuperar,restablecer-contrasena}/page.tsx`: logo en imagen; `.pagina-auth { --ct-5000ba: #2D4A37 }`.

## Verificación
- Sintaxis TSX/JSON/config validada en el VM (no resuelve node_modules de Windows). Falta `pnpm typecheck` y `pnpm build` en la máquina, y comparar tamaño de chunks antes/después.

## Fase 2 (pendiente)
- Chat Ventas: cargar clientes bajo demanda / paginados (rendimiento + LOPDP).
- Dividir `ConsolaVentasOmnicanal.tsx` (14,6k líneas) por vista con `next/dynamic`.
