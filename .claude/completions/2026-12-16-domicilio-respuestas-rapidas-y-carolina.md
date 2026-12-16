# Completitud — Respuestas Rápidas de Domicilio con Auto de Reparto e Identidad Carolina

- **Fecha:** 2026-12-16
- **Rama:** `master`
- **Negocio:** Tinkay Floristería (`tinkay-web` / `@eco/comercio`)

## Cambios realizados

1. **Activos públicos del auto de reparto (`apps/tinkay-web/public/img/entregas/`):**
   - `auto-reparto-arreglos.jpg`: furgoneta Tinkay + florista con box de rosas rojas y globo.
   - `auto-reparto-condolencias.jpg`: furgoneta Tinkay + pedestal de condolencias.

2. **Migración SQL (`supabase/migrations/20261216000001_respuestas_rapidas_imagen_domicilio_y_carolina.sql`) aplicada en `oaybbpdxhlxjbpwnoymy`:**
   - Actualizada `com_fn_omnicanal_guardar_respuesta_rapida` con `p_imagen_url` (persistido en `rrp_detalle_respuesta->>'imagen_url'`).
   - Actualizada `com_fn_omnicanal_obtener_tablero` para exponer `imagenUrl` en `respuestasRapidas`.
   - Agregada `com_fn_omnicanal_obtener_respuesta_rapida_webhook(p_token, p_atajo)` para que el webhook de WhatsApp lea texto e imagen personalizados vigentes.
   - Actualizada `com_fn_omnicanal_enviar_respuesta_sistema_whatsapp` usando `'Carolina — Asesora Floral'` como respaldo.
   - Actualizado `comun_configuracion.cfg_aria` (`ari_nombre_agente = 'Carolina — Asesora Floral'` para `tinkay`).
   - Sembradas/actualizadas las respuestas rápidas `/domicilio` (auto + box) y `/domiciliocondolencias` (auto + pedestal) en `comun_agentes.agc_respuesta_rapida`.

3. **Lógica pura, Webhook WhatsApp y Chat Web (`packages/comercio/src/omnicanal.ts`, `acciones-omnicanal.ts`, `apps/tinkay-web/app/api/chat/route.ts`):**
   - Implementadas `detectarPreguntaServicioDomicilio` y `construirRespuestaServicioDomicilioChat`: ante consultas de envío a domicilio, responde de forma genérica indicando que sí hay servicio a domicilio gratuito en el Centro-Norte de Quito, solicitando ubicación de entrega y adjuntando automáticamente la foto del auto acorde al tipo de arreglo (`/DomicilioCondolencias` para condolencias, `/Domicilio` para el resto).
   - Eliminada la palabra `"funeraria"` de las respuestas genéricas y prompts de solicitud de ubicación/domicilio.
   - Unificada la identidad a **Carolina** (reemplazando `"Mía"` en config DB, Chat Web `ChatAriaFlotante.tsx`, API `/api/chat`, webhook WhatsApp, `comisiones.ts`, `marketing-meta.ts`, `SimuladorChatAriaPanel.tsx` y `ConsolaVentasOmnicanal.tsx`).

4. **UI de Respuestas Rápidas en `ConsolaVentasOmnicanal.tsx`:**
   - Soporte de `imagenUrl` en el formulario del tab y modal de edición, vista previa miniatura + badge `📷 Foto` / `📷 Con imagen`, y auto-adjuntado de imagen al invocar una plantilla con `/` o desde Campos de Venta.

5. **Pruebas unitarias y gobernanza:**
   - Agregados casos en `packages/comercio/src/omnicanal.test.ts`.
   - Actualizada `gobernanza/productos/tinkay/especificacion-funcional.md`.
