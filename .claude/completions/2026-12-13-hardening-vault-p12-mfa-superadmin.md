# Cierre de tarea — Endurecimiento Vault `.p12` (MFA `aal2`) y SuperAdmin global único

- **Fecha:** 2026-12-13
- **Requerimientos:** `PLT-006`, `PLT-002`, `seguridad-y-datos.md` §3 y §10, `ADR-0007`

## Qué se implementó y aplicó en producción (`ecosistema` / `oaybbpdxhlxjbpwnoymy`)

1. **SuperAdmin global único (`kleber.toapanta.ch@gmail.com`):**
   - `comun_seguridad.seg_usuario.usu_superadmin_plataforma = true` únicamente para `kleber.toapanta.ch@gmail.com`; revocado en el resto de cuentas (`jesus251296@gmail.com` conserva solo su rol `ADMINISTRADOR` en `tranqi`, `tinkay.uio@gmail.com` conserva solo su rol `SUPERADMIN` en `tinkay`, `familiammtg@gmail.com` queda únicamente como `CLIENTE`).
   - Actualizadas en vivo `seg_fn_es_superadmin()`, `fac_fn_usuario_es_admin()`, `seg_fn_es_staff_cualquier_negocio()` y `seg_fn_provisionar_usuario()`.
2. **MFA nativo (`aal2`) obligatorio en todas las operaciones críticas de `.p12` y Producción SRI:**
   - Exigido `comun_facturacion.fac_fn_aal2()` en `com_fn_registrar_certificado_sri`, `com_fn_desactivar_certificado_sri`, `com_fn_habilitar_produccion_sri` y `fac_fn_habilitar_produccion` (sumado a `com_fn_cambiar_ambiente_sri` y `fac_fn_cambiar_ambiente`).
   - Revocado `EXECUTE` a `authenticated` en `comun_facturacion.fac_fn_desactivar_certificado` (solo `service_role` / delegación interna desde `com_fn_desactivar_certificado_sri`).
3. **Verificación/inscripción MFA (`aal2`) inline en `ConfiguracionFacturacionSri.tsx`:**
   - Panel nativo de Supabase Auth TOTP (`mfa.getAuthenticatorAssuranceLevel`, `listFactors`, `enroll`, `challenge`, `verify`) disponible en las pestañas **Firma .p12** y **Secuenciales** en las 4 apps del ecosistema, sin clases Tailwind.

## Archivos modificados / creados

- `supabase/migrations/20261213000001_hardening_vault_p12_mfa_y_superadmin_unico.sql`
- `packages/comercio/src/acciones-facturacion-sri.ts`
- `packages/comercio/src/componentes/ConfiguracionFacturacionSri.tsx`
- `gobernanza/politicas/seguridad-y-datos.md`
- `gobernanza/productos/plataforma/especificacion-funcional.md`

## Verificación

- Consultas SQL en vivo confirmaron aislamiento exacto por negocio en `fac_fn_usuario_es_admin` y `checks_aal2 = true` en todas las RPCs expuestas a `authenticated`.
- `pnpm --filter @eco/comercio typecheck` ejecutado sin errores.
