# 2026-12-05 — Verificación PLUX Tinkay y Fix de Apertura del Modal Paybox

## Resumen
Se validó la configuración multiempresa de PagoPlux (Sandbox) para Tinkay y se corrigió el error `PLUX_MODAL_NO_ABRIO` reportado al pulsar el botón oficial de PLUX en móvil.

## Verificaciones realizadas en vivo
- `comun_comercio.com_fn_obtener_pasarelas_activas('tinkay')`: activo en `PRUEBAS`, `remail = tinkay.uio@gmail.com`, `nombre_comercio = Tinkay Floristería`.
- `POST https://oaybbpdxhlxjbpwnoymy.supabase.co/functions/v1/plux-webhook?negocio=tinkay` sin credenciales devolvió `401 No autorizado` (confirma Edge Function desplegada y credenciales privadas `cliente_id` + `clave_secreta` guardadas para `tinkay`).
- `apipre.pagoplux.com` (`/secv1/session/token` y `/estv1/establishment/getEstablishmentByEmailPayboxResource`) respondió `code: 0`, `id: 1246`, `"Tinkay Flores & Eventos"`, `isServiceAvailable: 1`, `Access-Control-Allow-Origin: *`, pero el primer arranque en frío (AWS Lambda) superó los **10 segundos**.

## Cambios aplicados
- `packages/comercio/src/componentes/BotonPagoPlux.tsx`:
  - Espera real de inicialización del `#iframePaybox` (`postMessage` `buttonVisible` + evento `load` + respaldo de 4.5 s) antes de habilitar el clic en `#pay`, evitando que el `postMessage` inicial se pierda en móvil.
  - Incremento de timeout de apertura del modal de 5.4 s (`36 × 150ms`) a 18 s (`120 × 150ms`) para soportar arranques en frío de `apipre.pagoplux.com` y redes móviles.
  - `onClickCapture` restringido únicamente al botón `#pay` / `.paybox_modal__trigger` (evita falsos `PLUX_MODAL_NO_ABRIO` al tocar el margen o cerrar el modal).
  - Detección directa de `modalOpen`, `modalclose` y `error` desde `postMessage`, y captura de respuestas HTTP 200 con `code !== 0` vía `ajaxSuccess`.
  - Limpieza de `#ButtonPaybox` previo a `trigger("load")` para evitar inyección duplicada de `#pay`/`#paybox_modal`, y uso del ambiente efectivo retornado por el servidor.
- `packages/comercio/src/acciones-plux.ts`:
  - Fallback de correo anónimo de Consumidor Final cambiado de `tinkay.uio@gmail.com` a `consumidor.final@tinkay.ec` para evitar colisión `PayboxSendmail === PayboxRemail`.
- `packages/comercio/src/componentes/ConfiguracionPasarelaPayphone.tsx`:
  - Corrección de etiqueta `Nombre Comercial (PayboxRename) *`.
