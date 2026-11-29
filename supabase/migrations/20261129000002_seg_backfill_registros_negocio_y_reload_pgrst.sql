-- =============================================================================
-- Saneamiento de `usu_detalle_usuario.registros_negocio` para cuentas históricas
-- multinegocio (PLT-001 / PLT-003) + recarga de caché PostgREST.
--
-- Problema:
--   Cuentas creadas antes del aislamiento por `registros_negocio` (ej.
--   `tinkay.uio@gmail.com` SuperAdmin de Tinkay desde 2026-10-22, o
--   `satcomla.ti@gmail.com` Operador de Tranqi desde 2026-09-25) tenían
--   `registros_negocio = {}`. Al iniciar sesión luego en un segundo negocio,
--   solo se escribió el segundo negocio en `registros_negocio`, provocando que
--   `resolverOnboardingNegocio()` devolviera `false` en su negocio original y
--   los enviara de vuelta a `/bienvenida`.
--
-- Solución idempotente:
--   1. Backfill de cada membresía ACTIVA histórica para usuarios que ya tienen
--      `usu_onboarding_completo = true`, sin sobrescribir claves existentes.
--   2. Recargar caché de esquema de PostgREST (`NOTIFY pgrst, 'reload schema'`).
-- =============================================================================

with membresias_canon as (
  select
    m.mem_usuario_id as usu_id,
    case lower(btrim(m.mem_negocio))
      when 'tranqi' then 'tranqi'
      when 'tranq' then 'tranqi'
      when 'legal' then 'tranqi'
      when 'tinkay' then 'tinkay'
      when 'tnk' then 'tinkay'
      when 'tinky' then 'tinkay'
      when 'fastfix' then 'fastfix'
      when 'ffh' then 'fastfix'
      when 'fastf' then 'fastfix'
      when 'margaritas' then 'margaritas'
      when 'mrg' then 'margaritas'
      when 'marga' then 'margaritas'
      else lower(btrim(m.mem_negocio))
    end as negocio_canon,
    min(m.mem_creado_en) as primera_membresia_en
  from comun_seguridad.seg_membresia m
  where m.mem_estado = 'ACTIVO'
    and m.mem_negocio is not null
    and btrim(m.mem_negocio) <> ''
  group by 1, 2
),
faltantes as (
  select
    u.usu_id,
    jsonb_object_agg(
      mc.negocio_canon,
      jsonb_build_object(
        'nombres', u.usu_nombres,
        'apellidos', u.usu_apellidos,
        'onboarding_completo', true,
        'notificado_registro_staff', true,
        'legado_preservado', true,
        'registrado_en', to_jsonb(mc.primera_membresia_en)#>>'{}',
        'actualizado_en', to_jsonb(now())#>>'{}'
      )
    ) as mapa_faltante
  from comun_seguridad.seg_usuario u
  join membresias_canon mc on mc.usu_id = u.usu_id
  where u.usu_onboarding_completo = true
    and not (
      coalesce(
        case
          when jsonb_typeof(u.usu_detalle_usuario->'registros_negocio') = 'object'
            then u.usu_detalle_usuario->'registros_negocio'
          else '{}'::jsonb
        end,
        '{}'::jsonb
      ) ? mc.negocio_canon
    )
  group by u.usu_id
)
update comun_seguridad.seg_usuario u
set
  usu_detalle_usuario = jsonb_set(
    coalesce(u.usu_detalle_usuario, '{}'::jsonb),
    '{registros_negocio}',
    f.mapa_faltante || coalesce(
      case
        when jsonb_typeof(u.usu_detalle_usuario->'registros_negocio') = 'object'
          then u.usu_detalle_usuario->'registros_negocio'
        else '{}'::jsonb
      end,
      '{}'::jsonb
    ),
    true
  ),
  usu_actualizado_en = now()
from faltantes f
where u.usu_id = f.usu_id;

notify pgrst, 'reload schema';
