# Revocación de SuperAdmin y protección para `familiammtg@gmail.com`

- **Fecha:** 2026-12-03
- **Motivo:** `familiammtg@gmail.com` estaba hardcodeado históricamente (desde `20260926000001`) como SuperAdmin de plataforma y cuenta `Protegido` en la UI, funciones SQL y código de las 4 apps. Debe comportarse como un usuario normal (`CLIENTE`), administrable y eliminable.
- **Cambios aplicados:**
  - **UI y lógica compartida (`packages/*`):**
    - `packages/gestion-usuarios/src/componentes/FilaUsuario.tsx` y `ConsultaUsuariosPerfilesWidget.tsx`: eliminada protección hardcodeada de `familiammtg@gmail.com`.
    - `packages/gestion-usuarios/src/consultas.ts` y `acciones.ts`: eliminada elevación a `SUPERADMIN` / nivel 100 por correo y reforzado el tope en `sincronizarAccesoRolTinkayAction` para impedir que usuarios no propietarios reciban `SUPERADMIN` en Tinkay.
    - `packages/identidad/src/acciones.ts` y `packages/configuracion-negocio/src/acciones-smtp.ts`: eliminada excepción por correo.
  - **Apps (`apps/*`):** eliminada excepción de `familiammtg@gmail.com` en `fastfix-web`, `margaritas-web` y `tranqi-web`.
  - **Base de datos (`supabase/migrations/20261203000003_revocar_superadmin_familiammtg_usuario_normal.sql`):**
    - Degrada `familiammtg@gmail.com` (`usu_superadmin_plataforma = false`, membresías/perfiles normalizados a `CLIENTE`, limpieza de invitaciones heredadas en `cfg_negocio`).
    - Actualiza `seg_fn_es_superadmin()`, `seg_fn_es_propietario_tinkay()`, `seg_fn_obtener_rol_operativo_negocio()`, `seg_fn_provisionar_usuario()`, `cfg_fn_guardar_smtp()` y `not_fn_notificar_staff()` sin `familiammtg@gmail.com`.
  - **Gobernanza (`gobernanza/productos/plataforma/`):** actualizadas `especificacion-funcional.md` y `especificacion-tecnica.md`.
