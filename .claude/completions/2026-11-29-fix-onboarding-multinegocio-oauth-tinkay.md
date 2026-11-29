# Cierre: Fix onboarding multinegocio y redirección OAuth expirado (`tinkay.uio@gmail.com`)

**Fecha:** 2026-11-29
**Alcance:** `PLT-001` / `PLT-003` (`@eco/identidad`, `tranqi-web`, migración Supabase)

## Causa raíz identificada en logs y BDD en vivo (`oaybbpdxhlxjbpwnoymy`)
1. **Solicitud inesperada de registro (`/bienvenida`) a una cuenta ya registrada (`tinkay.uio@gmail.com`):**
   - `tinkay.uio@gmail.com` es `SUPERADMIN` activo de `tinkay` desde `2026-10-22` (cuenta legada previa a `registros_negocio`), con `usu_superadmin_plataforma = false`.
   - El `2026-11-27T10:14Z` ingresó a `tranqi`, lo cual escribió `registros_negocio = {"tranqi": ...}` sin preservar `"tinkay"`.
   - Al tener `registros_negocio` no vacío y sin la clave `"tinkay"`, `resolverOnboardingNegocio()` devolvió `false` en los 4 intentos de login móvil del `2026-11-28 16:23–16:27Z`, enviando al usuario a `/bienvenida` en lugar de `/panel`. (Mismo patrón detectado a la inversa en `satcomla.ti@gmail.com`.)
2. **Redirección a Tranqi (`https://www.tranqi24.com`):**
   - Al ver `/bienvenida` y pulsar «Atrás» / reintentar cuenta en Chrome móvil / PWA, el navegador reenvió `state` ya consumido a `/auth/v1/callback` (`6` veces entre `16:24:35Z` y `16:28:09Z`).
   - Supabase GoTrue respondió `HTTP 303` (`400: OAuth state not found or expired`) y, al no poder recuperar el `redirect_to` de un `state` expirado, redirigió al `Site URL` único del proyecto (`https://www.tranqi24.com`).

## Cambios aplicados
- `packages/identidad/src/negocio.ts` + `consultas.ts` + `servidor.ts` + `acciones.ts` + `index.ts` + `negocio.test.ts`:
  - `resolverOnboardingNegocio()` respeta `SUPERADMIN` de negocio y membresías históricas creadas antes del registro en otros negocios.
  - `preservarRegistrosLegadosEnMapa()` rescata automáticamente cuentas legadas activas antes de escribir un segundo negocio en `registros_negocio`.
  - Mensaje claro en `iniciarSesion()` cuando una cuenta creada con Google intenta ingresar con contraseña.
- `packages/identidad/src/componentes/FormularioIngreso.tsx`, `FormularioRegistro.tsx`, `FormularioBienvenida.tsx`:
  - `signInWithOAuth` con `skipBrowserRedirect: true` + `window.location.replace(url)`.
  - Botón y modal de `/bienvenida` adaptados a la marca de Tinkay en lugar de morado de Tranqi.
- `apps/tranqi-web/middleware.ts` + `apps/tranqi-web/app/auth/sesion-expirada/page.tsx`:
  - Intercepta `/?error_code=bad_oauth_state` en el `Site URL` compartido y muestra una pantalla neutral de recuperación con acceso directo en 1 toque a Tinkay, Tranqi, FastFix y Margaritas.
- `supabase/migrations/20261129000002_seg_backfill_registros_negocio_y_reload_pgrst.sql`:
  - Aplicada en vivo en `oaybbpdxhlxjbpwnoymy`: saneó `registros_negocio` de todas las cuentas históricas activas (`tinkay.uio@gmail.com`, `satcomla.ti@gmail.com`, etc.) y recargó caché de PostgREST (`NOTIFY pgrst, 'reload schema'`).

## Verificación
- `npx --yes tsx --test packages/identidad/src/negocio.test.ts` → 5/5 OK.
- `typecheck` en `@eco/identidad`, `tinkay-web`, `tranqi-web`, `fastfix-web`, `margaritas-web` → OK.
- `next build` en `tinkay-web` y `tranqi-web` → OK.
