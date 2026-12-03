# Cierre de Tarea — Estadísticas de Uso del E-Commerce de Tinkay

**Fecha:** 2026-11-29  
**Requerimiento:** `TNK-008` / `PLT-011` (`estadisticas_ecommerce`)

## Resumen de Cambios

1. **Base de Datos y Seguridad (`supabase/migrations/20261129000001_analitica_ecommerce_y_widget_estadisticas.sql`)**
   - Tabla `comun_comercio.com_analitica_evento` (`ana_*`) con RLS habilitado (`SELECT` restringido a `seg_fn_es_admin_negocio`), trigger obligatorio `aud_fn_auditar_tabla()` e índices por negocio/fecha/tipo/visitante.
   - RPC pública `SECURITY DEFINER` `comun_comercio.com_fn_registrar_evento_analitica(...)` (`GRANT EXECUTE` a `anon, authenticated`).
   - RPC administrativa `SECURITY DEFINER` `comun_comercio.com_fn_obtener_estadisticas_ecommerce(p_negocio, p_desde, p_hasta)` que consolida navegación (`PAGE_VIEW`), registros reales (`seg_membresia`), compras reales e ingresos USD (`com_proforma`), redirecciones hacia WhatsApp (`REDIRECCION_WHATSAPP`) y llegadas desde WhatsApp (`LLEGADA_WHATSAPP`), serie diaria en hora Ecuador, embudo, orígenes de tráfico, dispositivos, páginas top, puntos de salida a WhatsApp y actividad reciente.
   - Registro y pre-configuración del widget `estadisticas_ecommerce` en `comun_seguridad.seg_widget` y `seg_rol_widget` para `ADMINISTRADOR` y `SUPERADMIN` en los 4 negocios.

2. **Rastreador First-Party y API**
   - `packages/comercio/src/analitica-ecommerce.ts`: helpers de identidad de visitante/sesión, detección de dispositivo, atribución de origen (`WHATSAPP`, `INSTAGRAM`, `FACEBOOK`, `GOOGLE`, `TIKTOK`, `DIRECTO`, `REFERIDO`) y `registrarRedireccionWhatsappNavegador` con deduplicación (1000ms).
   - `packages/comercio/src/acciones-analitica.ts`: Server Actions `registrarEventoAnaliticaPublicoAction` y `obtenerEstadisticasEcommerceAction`.
   - `packages/comercio/src/componentes/ProveedorAnaliticaEcommerce.tsx`: registra `PAGE_VIEW` (excluyendo `/panel`, `/tv-taller`, `/api`, `/auth`), `LLEGADA_WHATSAPP` (una vez por sesión/`wref`), y captura clics globales a enlaces `wa.me` / `api.whatsapp.com` / `whatsapp.com/send`.
   - `apps/tinkay-web/app/api/analitica/evento/route.ts`: endpoint `POST` ligero para `sendBeacon` / `keepalive`.
   - Instrumentación en `apps/tinkay-web/app/layout.tsx` y `apps/tinkay-web/modulos/ecommerce/puente-omnicanal-cliente.tsx`.

3. **Portal de Administradores de Tinkay**
   - `packages/comercio/src/componentes/TableroEstadisticasEcommerce.tsx`: tablero completo (`TableroEstadisticasEcommerce`) con filtros de periodo (`Hoy`, `Ayer`, `7 días`, `30 días`, `Este mes`, `Todo`, `Rango`), 5 KPIs principales, gráfico diario interactivo, embudo de conversión, orígenes, dispositivos, páginas top, puntos de salida a WhatsApp, tabla diaria, actividad reciente y exportación CSV + tarjeta resumen `ResumenEstadisticasAdminWidget`.
   - `apps/tinkay-web/app/panel/estadisticas/page.tsx`: página protegida para `ADMINISTRADOR` / `SUPERADMIN`.
   - Integración en `apps/tinkay-web/app/panel/acceso-tinkay.ts`, `apps/tinkay-web/app/panel/layout.tsx`, `apps/tinkay-web/app/panel/page.tsx`, `packages/configuracion-negocio/src/componentes/NavegacionPanelLateral.tsx` y `packages/gestion-usuarios/src/componentes/AdministracionPerfilesWidget.tsx`.
   - Actualización de `gobernanza/productos/tinkay/especificacion-funcional.md` (`TNK-008`).

## Verificación
- `pnpm --filter @eco/comercio typecheck` — ✅ 0 errores.
- `pnpm --filter @eco/configuracion-negocio typecheck` — ✅ 0 errores.
- `pnpm --filter @eco/gestion-usuarios typecheck` — ✅ 0 errores.
- `pnpm --filter tinkay-web typecheck` — ✅ 0 errores en los archivos nuevos/modificados (solo 1 error preexistente en `packages/identidad/src/servidor.ts:171`).
- Nota pendiente de despliegue BDD: aplicar la migración `supabase/migrations/20261129000001_analitica_ecommerce_y_widget_estadisticas.sql` en Supabase `ecosistema` (`oaybbpdxhlxjbpwnoymy`).
