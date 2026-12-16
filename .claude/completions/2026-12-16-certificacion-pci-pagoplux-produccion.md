# 2026-12-16 — Blindaje PCI-DSS SAQ-A PagoPlux y Paquete de Certificación Producción (Tinkay)

## Resumen
Se implementó el blindaje PCI-DSS SAQ-A en 4 capas (navegador, Edge Function, Server Action y trigger/RPC de PostgreSQL) para certificar el paso a **Producción en PagoPlux** de Tinkay Floristería, preservando el 100% de la trazabilidad operativa (estados, montos, impuestos, `id_transaccion`, código de autorización y datos comerciales del cliente) y omitiendo/bloqueando todo dato de tarjeta (PAN, `cardInfo`, CVV, expiración, marca y tipo).

## Cambios aplicados
- **Base de datos (`ecosistema` / `20261216000003_sanitizacion_pci_plux_y_trazabilidad.sql`):**
  - `comun_comercio.com_fn_sanitizar_notificacion_plux(jsonb)` — lista blanca estricta de campos no-PCI.
  - Trigger `BEFORE INSERT OR UPDATE` `com_tr_00_sanitizar_pci_transaccion_pago` en `comun_comercio.com_transaccion_pago` (se ejecuta antes del trigger de auditoría `aud_fn_auditar_tabla()`).
  - `comun_comercio.com_fn_confirmar_pago_plux` actualizada para omitir datos de tarjeta en `com_transaccion_pago` y `com_proforma`.
  - Saneamiento histórico verificado en `com_transaccion_pago`, `com_proforma`, `com_orden_taller`, `seg_usuario` y `comun_auditoria.aud_registro` (`0` registros con datos PCI).
- **Edge Function (`supabase/functions/plux-webhook/index.ts`, v3 desplegada y activa):**
  - Sanitización por lista blanca antes de RPC y `console.log` limpio (solo `{ ok, estado, motivo, repetido, id_transaccion, proforma_id, factura_numero }`).
- **Frontend y Server Actions (`plux.ts`, `plux.test.ts`, `BotonPagoPlux.tsx`, `acciones-plux.ts`, `acciones-logistica.ts`, `ModalCheckoutTinkay.tsx`):**
  - `sanitizarRespuestaPluxNoPci` aplicada en cliente y servidor (10/10 tests en `plux.test.ts`, 197/197 en `@eco/comercio`).
  - Limpieza inmediata de `window.data` / `window.onAuthorize` en `BotonPagoPlux.tsx`.
  - Eliminación de `tinkay_checkout_whatsapp_v1` de `localStorage` en `ModalCheckoutTinkay.tsx`.
- **Entregables de Certificación PagoPlux:**
  - `gobernanza/productos/tinkay/certificaciones/pagoplux/declaracion-no-almacenamiento-pagoplux-tinkay.txt`
  - `gobernanza/productos/tinkay/certificaciones/pagoplux/evidencia-logs-sistema-y-bdd-pagoplux-tinkay.txt`
