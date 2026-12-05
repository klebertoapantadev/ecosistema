# 2026-12-05 — Cifrado en Supabase Vault de Credenciales de Pasarelas y Hardening

## Resumen
Se migraron las credenciales privadas de pasarelas de pago (`PLUX` y `PAYPHONE`) desde texto plano en `comun_comercio.com_pasarela_configuracion.psc_credenciales_privadas` hacia cifrado AEAD en **Supabase Vault (`vault.secrets`)**, se eliminaron las vistas públicas legadas inseguras y se redactaron los 24 registros históricos de auditoría que contenían secretos en claro.

## Cambios aplicados
- `supabase/migrations/20261205000001_vault_credenciales_pasarela_y_hardening.sql`:
  - `DROP VIEW IF EXISTS public.com_pasarela_configuracion, public.com_transaccion_pago`.
  - Columna `psc_secreto_id uuid` + revocación total para `anon` y `SELECT` restringido por columna para `authenticated` (sin `psc_credenciales_privadas` ni `psc_secreto_id`).
  - Helpers `com_fn_upsert_pasarela_vault_secreto` y `com_fn_leer_secreto_pasarela_json` (solo `service_role`).
  - Trigger `BEFORE INSERT OR UPDATE` (`trg_com_pasarela_cifrar_credenciales_vault`) que cifra automáticamente cualquier secreto en Vault y vacía `psc_credenciales_privadas` a `'{}'::jsonb` antes de persistir y antes de `aud_fn_auditar_tabla()`.
  - Migración automática de filas existentes a `vault.secrets`.
  - Actualización de `com_fn_credenciales_webhook_plux`, `com_fn_guardar_configuracion_pasarela` y creación de `com_fn_credenciales_pasarela_privadas` (solo `service_role`).
  - Redacción de registros históricos en `comun_auditoria.aud_registro`.
- `packages/comercio/src/acciones.ts` y `apps/tranqi-web/modulos/comercio/acciones.ts`:
  - Eliminados respaldos legados a vistas `public.com_pasarela_configuracion` y `public.com_transaccion_pago`.
  - `obtenerConfiguracionPasarelaAction` proyecta únicamente columnas públicas (nunca retorna tokens al cliente).
  - Pagos reales Payphone en servidor leen el token desde Vault vía `com_fn_credenciales_pasarela_privadas`.
- `packages/db/src/tipos-generados.ts`, `supabase/tests/comun_comercio_pago_plux.sql`, `supabase/functions/README.md`, `gobernanza/politicas/seguridad-y-datos.md`: actualizados conforme a Regla 8 de `AGENTS.md`.
