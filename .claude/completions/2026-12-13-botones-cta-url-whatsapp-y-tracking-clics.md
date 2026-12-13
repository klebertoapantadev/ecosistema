# Cierre de tarea — Botones CTA URL WhatsApp (`cta_url`), Tracking de Clics (`/r/`) y Estadísticas de Respuestas Rápidas

- **Fecha:** 2026-12-13
- **Alcance:** Despacho interactivo estilo ManyChat con botón nativo `cta_url` en WhatsApp (YCloud), redirección rastreable propia `www.tinkay.net/r/[codigo]`, notificación interna en vivo dentro del chat cuando el cliente abre un enlace y tablero de métricas (`Usos`, `Botones`, `Clics reales`, `CTR %`).

## Cambios realizados

1. **Base de datos y RPCs ([`20261213000002_omnicanal_boton_url_cta_y_tracking_clics.sql`](../../supabase/migrations/20261213000002_omnicanal_boton_url_cta_y_tracking_clics.sql)):**
   - Nuevas tablas con RLS y triggers de auditoría en `comun_agentes`: `agc_enlace_rastreable` (`enr_`), `agc_enlace_clic` (`ecl_`) y `agc_respuesta_rapida_uso` (`rru_`).
   - Conversión de los `164` álbumes de Tinkay (`rrp_categoria = 'Álbumes'`) al formato corto con botón interactivo `Ver ejemplos` + URL pública.
   - Despacho YCloud actualizado (`com_fn_interno_despachar_whatsapp_ycloud_linea`) para `interactive.type = 'cta_url'` con fallback automático a texto con preview.
   - Nuevas/actualizadas RPCs: `com_fn_omnicanal_guardar_respuesta_rapida`, `com_fn_omnicanal_obtener_tablero`, `com_fn_omnicanal_enviar_mensaje_asesor`, `com_fn_omnicanal_registrar_clic_enlace` y `com_fn_omnicanal_estadisticas_respuestas_y_clics`.

2. **Lógica pura, Server Actions y Endpoint `/r/[codigo]`:**
   - Helpers `extraerBotonUrlMensaje` y `esUserAgentBotPreview` en [`packages/comercio/src/omnicanal.ts`](../../packages/comercio/src/omnicanal.ts) + pruebas unitarias en [`packages/comercio/src/omnicanal.test.ts`](../../packages/comercio/src/omnicanal.test.ts).
   - Server Actions y broadcast en tiempo real en [`packages/comercio/src/acciones-omnicanal.ts`](../../packages/comercio/src/acciones-omnicanal.ts).
   - Redirección pública `GET`/`HEAD` (`302`) en [`apps/tinkay-web/app/r/[codigo]/route.ts`](../../apps/tinkay-web/app/r/%5Bcodigo%5D/route.ts) con emisión en segundo plano vía `after()`.

3. **Consola de chat y estadísticas:**
   - [`ConsolaVentasOmnicanal.tsx`](../../packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx): adjunto visual de botón URL en el compositor, renderizado estilo botón CTA en burbujas, soporte para `/Confianza` (`Nuestros Clientes`) y álbumes, píldora interna en vivo (`🔗 El cliente abrió «...»`), campos de botón en editor de respuestas rápidas y badges de usos/clics.
   - [`PanelEstadisticasUsoChats.tsx`](../../packages/comercio/src/componentes/PanelEstadisticasUsoChats.tsx): KPIs (`Respuestas enviadas`, `Botones URL enviados`, `Clics reales`, `CTR %`), Top respuestas/álbumes y feed de últimos clics con salto directo al chat (`Ver chat`).

4. **Gobernanza:**
   - Actualizada especificación en [`gobernanza/productos/tinkay/especificacion-funcional.md`](../../gobernanza/productos/tinkay/especificacion-funcional.md).

## Verificación

- Migración y RPCs verificadas en Supabase (`oaybbpdxhlxjbpwnoymy`).
- `pnpm --filter @eco/comercio test src/omnicanal.test.ts src/configuracion-tienda-checkout.test.ts` (`35/35` pruebas).
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
