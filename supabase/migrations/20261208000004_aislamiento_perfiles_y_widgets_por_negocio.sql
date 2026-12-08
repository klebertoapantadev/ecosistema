-- ==============================================================================
-- Migración: 20261208000002_aislamiento_perfiles_y_widgets_por_negocio.sql
-- Requerimiento: PLT-003 (Regla 6: Aislamiento estricto de perfiles y widgets por negocio)
-- Descripción:
--   1. Agrega `per_negocios text[]` y `per_nombres_por_negocio jsonb` en `comun_seguridad.seg_perfil`
--      con índice GIN para filtrar estrictamente qué perfiles pertenecen a cada negocio y con qué nombre
--      diferenciado se muestran (ej. "Admin Tranqi" vs "Admin Tinkay").
--   2. Deshabilita asignación de `AUXILIAR` (duplicado histórico de `OPERADOR`) con `per_negocios = '{}'`.
--   3. Crea `comun_seguridad.seg_fn_listar_perfiles_negocio(p_negocio, p_solo_asignables)` y endurece
--      `seg_fn_asignar_perfil`, `seg_fn_asignar_perfil_negocio`, `seg_fn_perfiles`,
--      `seg_fn_perfiles_de` y `seg_fn_listar_usuarios_negocio` para rechazar perfiles ajenos al negocio.
--   4. Desactiva widgets exclusivos de floristería en `tranqi`/`fastfix` y widgets legales en
--      `tinkay`/`fastfix`/`margaritas`, y limpia `seg_rol_widget` de roles ajenos al negocio.
-- ==============================================================================

-- 1. Columnas de aislamiento y etiquetado diferenciado por negocio en comun_seguridad.seg_perfil
alter table comun_seguridad.seg_perfil
  add column if not exists per_negocios text[] not null default array['tranqi', 'tinkay', 'fastfix', 'margaritas'],
  add column if not exists per_nombres_por_negocio jsonb not null default '{}'::jsonb;

create index if not exists idx_seg_perfil_negocios_gin
  on comun_seguridad.seg_perfil using gin (per_negocios);

-- 2. Actualizar catálogo canónico de perfiles con negocios permitidos y nombres diferenciados
update comun_seguridad.seg_perfil
   set per_nombre = 'Cliente',
       per_negocios = array['tranqi', 'tinkay', 'fastfix', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tranqi', 'Cliente Tranqi',
         'tinkay', 'Cliente Tinkay',
         'fastfix', 'Cliente FastFix',
         'margaritas', 'Cliente Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'CLIENTE';

update comun_seguridad.seg_perfil
   set per_nombre = 'Operador',
       per_negocios = array['tranqi', 'tinkay', 'fastfix', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tranqi', 'Operador Tranqi',
         'tinkay', 'Operador Tinkay',
         'fastfix', 'Operador FastFix',
         'margaritas', 'Operador Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'OPERADOR';

update comun_seguridad.seg_perfil
   set per_nombre = 'Administrador',
       per_negocios = array['tranqi', 'tinkay', 'fastfix', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tranqi', 'Admin Tranqi',
         'tinkay', 'Admin Tinkay',
         'fastfix', 'Admin FastFix',
         'margaritas', 'Admin Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'ADMINISTRADOR';

update comun_seguridad.seg_perfil
   set per_nombre = 'SuperAdmin de Plataforma',
       per_negocios = array['tranqi', 'tinkay', 'fastfix', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tranqi', 'SuperAdmin de Plataforma',
         'tinkay', 'SuperAdmin de Plataforma',
         'fastfix', 'SuperAdmin de Plataforma',
         'margaritas', 'SuperAdmin de Plataforma'
       ),
       per_asignable = false,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'SUPERADMIN';

update comun_seguridad.seg_perfil
   set per_nombre = 'Abogado Tranqi',
       per_negocios = array['tranqi'],
       per_nombres_por_negocio = jsonb_build_object('tranqi', 'Abogado Tranqi'),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'ABOGADO';

update comun_seguridad.seg_perfil
   set per_nombre = 'Técnico FastFix',
       per_negocios = array['fastfix'],
       per_nombres_por_negocio = jsonb_build_object('fastfix', 'Técnico FastFix'),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'TECNICO';

update comun_seguridad.seg_perfil
   set per_nombre = 'Ventas',
       per_negocios = array['tinkay', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tinkay', 'Ventas Tinkay',
         'margaritas', 'Ventas Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'VENTAS';

update comun_seguridad.seg_perfil
   set per_nombre = 'Taller Floral',
       per_negocios = array['tinkay', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tinkay', 'Taller Floral Tinkay',
         'margaritas', 'Taller Floral Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'TALLER';

update comun_seguridad.seg_perfil
   set per_nombre = 'Delivery Interno',
       per_negocios = array['tinkay', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tinkay', 'Delivery Interno Tinkay',
         'margaritas', 'Delivery Interno Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'DELIVERY';

update comun_seguridad.seg_perfil
   set per_nombre = 'Delivery Subcontratado',
       per_negocios = array['tinkay', 'margaritas'],
       per_nombres_por_negocio = jsonb_build_object(
         'tinkay', 'Delivery Subcontratado Tinkay',
         'margaritas', 'Delivery Subcontratado Margaritas'
       ),
       per_asignable = true,
       per_activo = true,
       per_actualizado_en = now()
 where upper(per_clave) = 'DELIVERY_EXTERNO';

-- Retirar AUXILIAR del catálogo asignable para evitar duplicación con OPERADOR
update comun_seguridad.seg_perfil
   set per_negocios = array[]::text[],
       per_nombres_por_negocio = '{}'::jsonb,
       per_asignable = false,
       per_actualizado_en = now()
 where upper(per_clave) = 'AUXILIAR';

-- 3. RPC para listar perfiles estrictamente por negocio con su nombre diferenciado
create or replace function comun_seguridad.seg_fn_listar_perfiles_negocio(
  p_negocio text,
  p_solo_asignables boolean default true
)
returns table (
  per_clave text,
  per_nombre text,
  per_nivel integer,
  per_asignable boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.per_clave,
    coalesce(p.per_nombres_por_negocio ->> comun_seguridad.seg_fn_normalizar_negocio(p_negocio), p.per_nombre) as per_nombre,
    p.per_nivel,
    p.per_asignable
  from comun_seguridad.seg_perfil p
  where p.per_activo = true
    and (not coalesce(p_solo_asignables, true) or p.per_asignable = true)
    and comun_seguridad.seg_fn_normalizar_negocio(p_negocio) = any(p.per_negocios)
  order by p.per_nivel asc, p.per_clave asc;
$$;

revoke execute on function comun_seguridad.seg_fn_listar_perfiles_negocio(text, boolean) from public;
grant execute on function comun_seguridad.seg_fn_listar_perfiles_negocio(text, boolean) to authenticated, service_role;

-- 4. Endurecer seg_fn_perfiles, seg_fn_perfiles_de, seg_fn_asignar_perfil, seg_fn_asignar_perfil_negocio y seg_fn_listar_usuarios_negocio
create or replace function comun_seguridad.seg_fn_perfiles(p_negocio text)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select p.per_clave
  from comun_seguridad.seg_membresia m
  join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
  join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
  where m.mem_usuario_id = auth.uid()
    and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = comun_seguridad.seg_fn_normalizar_negocio(p_negocio)
    and comun_seguridad.seg_fn_normalizar_negocio(p_negocio) = any(p.per_negocios)
    and m.mem_estado = 'ACTIVO'
    and p.per_activo = true;
$$;

revoke execute on function comun_seguridad.seg_fn_perfiles(text) from public;
grant execute on function comun_seguridad.seg_fn_perfiles(text) to authenticated;

create or replace function comun_seguridad.seg_fn_perfiles_de(p_usuario_id uuid, p_negocio text)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select p.per_clave
  from comun_seguridad.seg_membresia m
  join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
  join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
  where m.mem_usuario_id = p_usuario_id
    and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = comun_seguridad.seg_fn_normalizar_negocio(p_negocio)
    and comun_seguridad.seg_fn_normalizar_negocio(p_negocio) = any(p.per_negocios)
    and m.mem_estado = 'ACTIVO'
    and p.per_activo = true
    and (p_usuario_id = auth.uid() or comun_seguridad.seg_fn_es_admin_negocio(comun_seguridad.seg_fn_normalizar_negocio(p_negocio)));
$$;

revoke execute on function comun_seguridad.seg_fn_perfiles_de(uuid, text) from public;
grant execute on function comun_seguridad.seg_fn_perfiles_de(uuid, text) to authenticated;

create or replace function comun_seguridad.seg_fn_asignar_perfil(
  p_usuario_id uuid,
  p_negocio text,
  p_perfil text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(p_negocio);
  v_nivel_gestor integer;
  v_perfil record;
  v_membresia_id uuid;
  v_rol_maximo text;
begin
  select per_id, per_nivel, per_activo, per_clave, per_asignable, per_negocios
    into v_perfil
    from comun_seguridad.seg_perfil
   where upper(per_clave) = upper(p_perfil);

  if v_perfil.per_id is null or not v_perfil.per_activo then
    raise exception 'Perfil desconocido o inactivo: %', p_perfil;
  end if;

  if not v_perfil.per_asignable then
    raise exception '% no es asignable como perfil de negocio', p_perfil;
  end if;

  if not (v_neg = any(v_perfil.per_negocios)) then
    raise exception 'El perfil % no pertenece al negocio %', v_perfil.per_clave, v_neg;
  end if;

  v_nivel_gestor := comun_seguridad.seg_fn_nivel_maximo(v_neg);
  if v_nivel_gestor < 30 then
    if comun_seguridad.seg_fn_es_superadmin() then
      v_nivel_gestor := 100;
    else
      raise exception 'No autorizado para asignar perfiles en este negocio (Nivel actual: %)', v_nivel_gestor;
    end if;
  end if;

  if v_perfil.per_nivel > v_nivel_gestor then
    raise exception 'No puedes asignar un perfil de jerarquía superior a la tuya (% > %)', v_perfil.per_nivel, v_nivel_gestor;
  end if;

  select mem_id into v_membresia_id
    from comun_seguridad.seg_membresia
   where mem_usuario_id = p_usuario_id
     and comun_seguridad.seg_fn_normalizar_negocio(mem_negocio) = v_neg
   order by (mem_negocio = v_neg) desc, mem_creado_en asc
   limit 1;

  if v_membresia_id is null then
    insert into comun_seguridad.seg_membresia (mem_usuario_id, mem_negocio, mem_rol, mem_estado)
    values (p_usuario_id, v_neg, upper(v_perfil.per_clave), 'ACTIVO')
    returning mem_id into v_membresia_id;
  end if;

  insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
  values (v_membresia_id, v_perfil.per_id, auth.uid())
  on conflict (mpe_membresia_id, mpe_perfil_id) do update
    set mpe_asignado_por = auth.uid(), mpe_actualizado_en = now();

  select p.per_clave into v_rol_maximo
    from comun_seguridad.seg_membresia_perfil mp
    join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
   where mp.mpe_membresia_id = v_membresia_id
     and v_neg = any(p.per_negocios)
   order by p.per_nivel desc
   limit 1;

  update comun_seguridad.seg_membresia
     set mem_rol = coalesce(v_rol_maximo, upper(v_perfil.per_clave)),
         mem_estado = 'ACTIVO',
         mem_actualizado_en = now()
   where mem_id = v_membresia_id;
end;
$$;

revoke execute on function comun_seguridad.seg_fn_asignar_perfil(uuid, text, text) from public;
grant execute on function comun_seguridad.seg_fn_asignar_perfil(uuid, text, text) to authenticated;

create or replace function comun_seguridad.seg_fn_asignar_perfil_negocio(
  p_usuario_id uuid,
  p_negocio text,
  p_perfil text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tinkay'));
  v_rol text := upper(btrim(coalesce(p_perfil, '')));
  v_nivel_gestor integer := comun_seguridad.seg_fn_nivel_maximo(v_neg);
  v_perfil record;
  v_nombre_negocio text;
  v_mem_id uuid;
  v_per_cliente_id uuid;
  v_correo_target text;
  v_cfg_id uuid;
  v_det_cfg jsonb;
  v_nuevas_inv jsonb;
  v_ahora timestamptz := now();
  v_ahora_iso text := to_jsonb(now())#>>'{}';
begin
  if v_nivel_gestor < 30 then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para asignar perfiles en este negocio.');
  end if;

  select per_id, per_nombre, per_nivel, per_asignable, per_negocios, per_nombres_por_negocio
    into v_perfil
    from comun_seguridad.seg_perfil
   where per_clave = v_rol
     and per_activo = true;

  if v_perfil.per_id is null then
    return jsonb_build_object('ok', false, 'error', 'Perfil no encontrado: ' || v_rol);
  end if;

  if not v_perfil.per_asignable then
    return jsonb_build_object('ok', false, 'error', 'El perfil ' || v_rol || ' no es asignable.');
  end if;

  if not (v_neg = any(v_perfil.per_negocios)) then
    return jsonb_build_object('ok', false, 'error', 'El perfil ' || v_rol || ' no pertenece al negocio ' || v_neg || '.');
  end if;

  if v_perfil.per_nivel > v_nivel_gestor then
    return jsonb_build_object('ok', false, 'error', 'No puedes asignar un perfil de jerarquía superior a la tuya.');
  end if;

  v_nombre_negocio := coalesce(v_perfil.per_nombres_por_negocio ->> v_neg, v_perfil.per_nombre);

  select m.mem_id into v_mem_id
    from comun_seguridad.seg_membresia m
   where m.mem_usuario_id = p_usuario_id
     and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_neg
   order by (m.mem_negocio = v_neg) desc, m.mem_creado_en asc
   limit 1;

  if v_mem_id is null then
    insert into comun_seguridad.seg_membresia (mem_usuario_id, mem_negocio, mem_rol, mem_estado)
    values (p_usuario_id, v_neg, v_rol, 'ACTIVO')
    on conflict (mem_usuario_id, mem_negocio) do update
      set mem_rol = v_rol,
          mem_estado = 'ACTIVO',
          mem_actualizado_en = v_ahora
    returning mem_id into v_mem_id;
  else
    update comun_seguridad.seg_membresia
       set mem_negocio = v_neg,
           mem_rol = v_rol,
           mem_estado = 'ACTIVO',
           mem_actualizado_en = v_ahora
     where mem_id = v_mem_id;
  end if;

  select per_id into v_per_cliente_id from comun_seguridad.seg_perfil where per_clave = 'CLIENTE';
  if v_per_cliente_id is not null then
    insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
    values (v_mem_id, v_per_cliente_id, v_uid)
    on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
  end if;

  insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
  values (v_mem_id, v_perfil.per_id, v_uid)
  on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;

  update comun_seguridad.seg_usuario
     set usu_detalle_usuario = coalesce(usu_detalle_usuario, '{}'::jsonb) ||
         case when v_neg = 'tinkay' then jsonb_build_object('roles_explicitos_tinkay', true) else '{}'::jsonb end,
         usu_actualizado_en = v_ahora
   where usu_id = p_usuario_id
   returning lower(btrim(usu_correo)) into v_correo_target;

  if v_correo_target is not null then
    select cfg_id, coalesce(cfg_detalle_configuracion, '{}'::jsonb)
      into v_cfg_id, v_det_cfg
      from comun_configuracion.cfg_negocio
     where cfg_negocio = v_neg;

    if v_cfg_id is not null and jsonb_typeof(v_det_cfg->'invitaciones_equipo') = 'array' then
      select coalesce(
        jsonb_agg(
          case
            when lower(btrim(coalesce(elem->>'correo', ''))) = v_correo_target
              then elem || jsonb_build_object('rol', v_rol, 'estado', 'ACEPTADA', 'aceptadoEn', v_ahora_iso)
            else elem
          end
        ),
        '[]'::jsonb
      )
      into v_nuevas_inv
      from jsonb_array_elements(v_det_cfg->'invitaciones_equipo') as elem;

      update comun_configuracion.cfg_negocio
         set cfg_detalle_configuracion = jsonb_set(v_det_cfg, '{invitaciones_equipo}', v_nuevas_inv, true),
             cfg_actualizado_en = v_ahora
       where cfg_id = v_cfg_id;
    end if;
  end if;

  return jsonb_build_object('ok', true, 'rolNombre', v_nombre_negocio);
end;
$$;

revoke execute on function comun_seguridad.seg_fn_asignar_perfil_negocio(uuid, text, text) from public;
grant execute on function comun_seguridad.seg_fn_asignar_perfil_negocio(uuid, text, text) to authenticated, service_role;

create or replace function comun_seguridad.seg_fn_listar_usuarios_negocio(
  p_negocio text,
  p_consulta text default ''
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tinkay'));
  v_nivel integer := comun_seguridad.seg_fn_nivel_maximo(v_neg);
  v_q text := btrim(coalesce(p_consulta, ''));
  v_lista jsonb;
begin
  if v_nivel < 30 then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para consultar usuarios de este negocio.');
  end if;

  select coalesce(jsonb_agg(sub.item order by sub.creado_en desc), '[]'::jsonb)
    into v_lista
    from (
      select distinct on (u.usu_id)
        u.usu_creado_en as creado_en,
        jsonb_build_object(
          'usu_id', u.usu_id,
          'usu_nombres', coalesce(u.usu_detalle_usuario #>> array['registros_negocio', v_neg, 'nombres'], u.usu_nombres),
          'usu_apellidos', coalesce(u.usu_detalle_usuario #>> array['registros_negocio', v_neg, 'apellidos'], u.usu_apellidos),
          'usu_correo', u.usu_correo,
          'usu_superadmin_plataforma', u.usu_superadmin_plataforma,
          'roles_explicitos_tinkay', coalesce((u.usu_detalle_usuario->>'roles_explicitos_tinkay')::boolean, false),
          'mem_rol', m.mem_rol,
          'mem_estado', coalesce(m.mem_estado, 'ACTIVO'),
          'perfiles_db', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'clave', p.per_clave,
                'nombre', coalesce(p.per_nombres_por_negocio ->> v_neg, p.per_nombre),
                'nivel', p.per_nivel
              ) order by p.per_nivel desc
            )
            from comun_seguridad.seg_membresia_perfil mp
            join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
            where mp.mpe_membresia_id = m.mem_id
              and p.per_activo = true
              and v_neg = any(p.per_negocios)
          ), '[]'::jsonb)
        ) as item
      from comun_seguridad.seg_membresia m
      join comun_seguridad.seg_usuario u on u.usu_id = m.mem_usuario_id
      where comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_neg
        and (
          v_q = ''
          or coalesce(u.usu_nombres, '') ilike '%' || v_q || '%'
          or coalesce(u.usu_apellidos, '') ilike '%' || v_q || '%'
          or coalesce(u.usu_correo, '') ilike '%' || v_q || '%'
        )
      order by u.usu_id, (m.mem_negocio = v_neg) desc, m.mem_creado_en asc
      limit 100
    ) sub;

  return jsonb_build_object('ok', true, 'usuarios', v_lista);
end;
$$;

revoke execute on function comun_seguridad.seg_fn_listar_usuarios_negocio(text, text) from public;
grant execute on function comun_seguridad.seg_fn_listar_usuarios_negocio(text, text) to authenticated, service_role;

-- 5. Limpiar widgets exclusivos de otro dominio en seg_widget y roles cruzados en seg_rol_widget
update comun_seguridad.seg_widget
   set wdg_activo = false
 where wdg_clave in (
   'taller_floral',
   'inventario_rosas',
   'galeria_inmediata',
   'envio_pedidos_taller',
   'confirmacion_entregas',
   'admin_exequiales'
 )
   and comun_seguridad.seg_fn_normalizar_negocio(wdg_negocio) in ('tranqi', 'fastfix');

update comun_seguridad.seg_widget
   set wdg_activo = false
 where wdg_clave in (
   'configuracion_marketing_meta',
   'configuracion_logistica',
   'consola_chat',
   'directorio_contactos',
   'chat_equipo',
   'pedidos_tienda',
   'testimonios_clientes',
   'estadisticas_ecommerce'
 )
   and comun_seguridad.seg_fn_normalizar_negocio(wdg_negocio) = 'tranqi';

update comun_seguridad.seg_widget
   set wdg_activo = false
 where wdg_clave in (
   'socios',
   'solicitud_socio',
   'paquete_beneficios_abogados',
   'configuracion_contrato_abogado',
   'gestion_red_abogados',
   'mi_perfil_abogado',
   'disponibilidad_abogados',
   'compliance_score_legal',
   'legal_hr_laboral',
   'billetera_documentos',
   'firma_documentos_pdf'
 )
   and comun_seguridad.seg_fn_normalizar_negocio(wdg_negocio) in ('tinkay', 'fastfix', 'margaritas');

-- Eliminar asignaciones en seg_rol_widget de roles que NO pertenecen al negocio
delete from comun_seguridad.seg_rol_widget
 where (
   comun_seguridad.seg_fn_normalizar_negocio(rlw_negocio) = 'tranqi'
   and upper(rlw_rol) not in ('CLIENTE', 'OPERADOR', 'ABOGADO', 'ADMINISTRADOR', 'SUPERADMIN')
 )
 or (
   comun_seguridad.seg_fn_normalizar_negocio(rlw_negocio) in ('tinkay', 'margaritas')
   and upper(rlw_rol) not in ('CLIENTE', 'DELIVERY_EXTERNO', 'DELIVERY', 'TALLER', 'VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
 )
 or (
   comun_seguridad.seg_fn_normalizar_negocio(rlw_negocio) = 'fastfix'
   and upper(rlw_rol) not in ('CLIENTE', 'OPERADOR', 'TECNICO', 'ADMINISTRADOR', 'SUPERADMIN')
 );

-- Ocultar en seg_rol_widget los widgets desactivados por dominio
update comun_seguridad.seg_rol_widget rw
   set rlw_visible = false
  from comun_seguridad.seg_widget w
 where w.wdg_id = rw.rlw_widget_id
   and w.wdg_activo = false
   and rw.rlw_visible = true;
