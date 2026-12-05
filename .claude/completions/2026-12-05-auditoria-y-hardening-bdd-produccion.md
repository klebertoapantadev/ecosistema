# 2026-12-05 — Auditoría integral de seguridad BDD y migración de endurecimiento pre-producción

## Resumen
Se auditó el esquema completo del monorepo (235 migraciones, 132 tablas, 5 vistas, 358 funciones, políticas de Storage, 6 Edge Functions y capa servidor Next.js) y se aplicó endurecimiento integral en SQL, código servidor y gobernanza previo al paso a producción.

## Cambios realizados
- **Migración SQL:** `supabase/migrations/20261205000002_hardening_seguridad_integral_produccion.sql`
  - Helpers centralizados `comun_seguridad.seg_fn_es_contexto_servicio()`, `seg_fn_es_staff_cualquier_negocio()` y `comun_comercio.com_fn_es_gestor_convenio(uuid)`.
  - Vistas `public.com_categoria`, `public.com_producto`, `public.com_variante` recreadas con `WITH (security_invoker = true, security_barrier = true)` y revocados `INSERT/UPDATE/DELETE` a `public, anon, authenticated`.
  - Corregido escalamiento horizontal de `seg_fn_es_miembro_negocio` en `not_campana`, `not_registro`, `not_fn_emitir_campana`, `seg_fn_monitoreo_notificaciones`, `rec_vacante`, `rec_postulacion`, `trq_contacto_empresa`.
  - Cerrada fuga de PII (`USING true`) en `com_beneficiario_empresa` y `com_convenio_empresa`.
  - Revocado `EXECUTE` por defecto a `PUBLIC/anon/authenticated` en funciones internas/cron (`comun_tareas.tar_fn_*`, `com_fn_devolver_derecho`, `com_fn_sincronizar_ventas_a_ordenes_taller`, `trq_fn_crear_carpetas_estandar_caso`).
  - Endurecidas 20+ RPCs `SECURITY DEFINER` (catálogo, campañas, tipos de oferta, convenios B2B con anti-spoofing de correo, compliance, `age_fn_guardar_config_negocio`, `com_fn_consumir_derecho`, `com_fn_asegurar_suscripcion_gratuita`, `trq_fn_reservar_cita` con validación de `pag_estado = 'APROBADO'`, `trq_fn_sincronizar_leads_crm`, `not_fn_notificar_staff`, `com_fn_push_*`).
  - Fijado `SET search_path = ''` en wrappers `public.*` y funciones MCP.
  - Instalado `aud_fn_auditar_tabla()` en las 4 tablas faltantes (`seg_dispositivo_push`, `seg_preferencia_notificacion`, `trq_plantilla_contrato`, `com_compliance_score_historico`).
  - Restringidas políticas de escritura/borrado en Storage (`catalogo` y prefijos internos de `comun-publico`) a staff autorizado.
- **Código servidor:**
  - `packages/supabase/src/server.ts`: eliminada lectura prohibida de `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY` (Regla 3).
  - `packages/comercio/src/acciones-compliance.ts`: exigencia de sesión autenticada (`crearClienteServidor()` + `auth.getUser()`) en lugar de fallback sin autenticar a `crearClienteAdmin()`.
- **Gobernanza:** `gobernanza/politicas/seguridad-y-datos.md` (§10).

## Pendiente operativo antes de producción
1. Ejecutar en Supabase SQL Editor (`ecosistema` / `oaybbpdxhlxjbpwnoymy`) en orden: `20261205000001_vault_credenciales_pasarela_y_hardening.sql` y luego `20261205000002_hardening_seguridad_integral_produccion.sql`.
2. Rotar y retirar la API key de Daily.co codificada en Base64 en `apps/tranqi-web/modulos/agenda/daily-video.ts` (mover a `DAILY_API_KEY` en Vercel).
3. Sacar secretos/datos internos de `cfg_negocio.cfg_detalle_configuracion` (`tokenKiosco`, `integracion_daily.api_key`, respaldos `convenios_b2b`/`beneficiarios_convenio_b2b`).
4. Migrar archivos con datos personales/bancarios de `comun-publico` (`comprobantes-transferencia/`, `omnicanal-media/`, `chat-equipo/`, `evidencias-entregas/`) a un bucket privado con URLs firmadas.
5. Solicitar firma de webhook o API de verificación servidor-a-servidor a PagoPlux, configurar `ARIA_FUNCION_CLAVE`, habilitar MFA (`aal2`) en operaciones admin sensibles y eliminar emails hardcodeados en funciones SQL.
