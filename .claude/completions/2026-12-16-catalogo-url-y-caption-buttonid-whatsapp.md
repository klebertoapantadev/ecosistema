# Completitud — Corrección de enlace de catálogo filtrado y caption/`buttonId` en WhatsApp

- **Fecha:** 2026-12-16
- **Rama:** `master`
- **Negocio:** Tinkay Floristería (`tinkay-web` / `@eco/comercio`)

## Cambios realizados

1. **URL exacta de catálogo según consulta real (`packages/comercio/src/omnicanal.ts`, `acciones-omnicanal.ts`):**
   - Implementada `construirUrlCatalogoFiltradaPorConsulta(...)`: construye automáticamente el enlace web exacto usando únicamente categorías o palabras clave explícitamente mencionadas por el cliente (ej. `/?buscar=cumpleanos&wref=...`, `/categoria/condolencias`, `/categoria/arreglos-florales`), evitando que ARIA invente filtros no solicitados como `?buscar=bouquet+cumpleanos`.
   - Inyectada la URL calculada en WhatsApp, Meta DM, Simulador y en `construirBloquePrioridadEntregaInmediataParaAria` (colocando además `*Nombre* — $XX.XX` en la primera línea y la descripción aparte en la segunda línea).

2. **Limpieza estricta de *captions* y `buttonId` limpio (`supabase/migrations/20261216000002_omnicanal_caption_limpio_y_button_id_producto.sql`, `omnicanal.ts`, `acciones-omnicanal.ts`):**
   - Aplicada migración en Supabase (`oaybbpdxhlxjbpwnoymy`) con:
     - `com_fn_interno_limpiar_texto_whatsapp`: elimina saltos de línea/espacios iniciales y finales y colapsa saltos múltiples.
     - `com_fn_interno_extraer_nombre_producto_boton`: prioriza el nombre limpio de `![Nombre](url)` cuando no es genérico o toma la primera línea antes de `,`/`$` sin cortar palabras ni incluir la descripción en `sel_prod::` / `info_prod::`.
     - Parche integral de `com_fn_interno_despachar_whatsapp_ycloud_linea` (incluyendo limpieza de `body.text`, logging `mensajesEnviados`, soporte de `/categoria/` en cierre automático y protección de fotos `/entrega-inmediata/` también en tarjetas de 1 sola imagen).
   - Implementada `limpiarNombreProductoDesdeBoton(...)` en TypeScript para limpiar defensivamente tanto `autoCompletarDatosVentaDesdeMensajes` como los clics entrantes `sel_prod::` / `info_prod::`.

3. **Pruebas y Gobernanza:**
   - Pruebas unitarias en `packages/comercio/src/omnicanal.test.ts` (`construirUrlCatalogoFiltradaPorConsulta`, `limpiarNombreProductoDesdeBoton`, `construirBloquePrioridadEntregaInmediataParaAria`).
   - Documentado en `gobernanza/productos/tinkay/especificacion-funcional.md`.
