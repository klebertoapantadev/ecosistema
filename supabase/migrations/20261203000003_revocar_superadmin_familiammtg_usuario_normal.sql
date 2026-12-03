-- ==============================================================================
-- Migración: 20261203000003_revocar_superadmin_familiammtg_usuario_normal.sql
-- Módulo: Identidad y Seguridad Multi-Negocio (PLT-001 / PLT-003 / PLT-011)
-- Propósito:
--   Revocar completamente el rol/flag de SuperAdmin y la protección de cuenta
--   para `familiammtg@gmail.com`, dejándola como un usuario normal (`CLIENTE`)
--   administrable y eliminable en todos los negocios, y retirar cualquier
--   referencia hardcodeada en funciones/triggers de seguridad.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Degradar datos actuales de `familiammtg@gmail.com` a usuario normal (CLIENTE)
-- ------------------------------------------------------------------------------
do $$
declare
  v_usu_id uuid;
  v_per_cliente_id uuid;
  v_mem record;
  v_cfg record;
  v_nuevas_inv jsonb;
  v_ahora timestamptz := now();
begin
  select per_id into v_per_cliente_id
    from comun_seguridad.seg_perfil
   where upper(per_clave) = 'CLIENTE'
   limit 1;

  select usu_id into v_usu_id
    from comun_seguridad.seg_usuario
   where lower(btrim(usu_correo)) = 'familiammtg@gmail.com'
   limit 1;

  if v_usu_id is not null then
    -- Quitar flag de SuperAdmin de plataforma y marca de roles explícitos previos
    update comun_seguridad.seg_usuario
       set usu_superadmin_plataforma = false,
           usu_detalle_usuario = coalesce(usu_detalle_usuario, '{}'::jsonb) - 'roles_explicitos_tinkay',
           usu_actualizado_en = v_ahora
     where usu_id = v_usu_id;

    -- Normalizar todas sus membresías a CLIENTE y limpiar perfiles privilegiados
    for v_mem in
      select mem_id
        from comun_seguridad.seg_membresia
       where mem_usuario_id = v_usu_id
    loop
      update comun_seguridad.seg_membresia
         set mem_rol = 'CLIENTE',
             mem_actualizado_en = v_ahora
       where mem_id = v_mem.mem_id;

      delete from comun_seguridad.seg_membresia_perfil mp
       using comun_seguridad.seg_perfil p
       where mp.mpe_membresia_id = v_mem.mem_id
         and mp.mpe_perfil_id = p.per_id
         and upper(p.per_clave) <> 'CLIENTE';

      if v_per_cliente_id is not null then
        insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
        values (v_mem.mem_id, v_per_cliente_id)
        on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
      end if;
    end loop;
  end if;

  -- Limpiar invitaciones heredadas para evitar re-promoción automática al volver a iniciar sesión
  for v_cfg in
    select cfg_id, coalesce(cfg_detalle_configuracion, '{}'::jsonb) as det_cfg
      from comun_configuracion.cfg_negocio
     where jsonb_typeof(coalesce(cfg_detalle_configuracion, '{}'::jsonb)->'invitaciones_equipo') = 'array'
  loop
    select coalesce(
      jsonb_agg(elem),
      '[]'::jsonb
    )
    into v_nuevas_inv
    from jsonb_array_elements(v_cfg.det_cfg->'invitaciones_equipo') as elem
    where lower(btrim(coalesce(elem->>'correo', ''))) <> 'familiammtg@gmail.com';

    update comun_configuracion.cfg_negocio
       set cfg_detalle_configuracion = jsonb_set(v_cfg.det_cfg, '{invitaciones_equipo}', v_nuevas_inv, true),
           cfg_actualizado_en = v_ahora
     where cfg_id = v_cfg.cfg_id;
  end loop;
end $$;

-- ------------------------------------------------------------------------------
-- 2. Actualizar helper comun_seguridad.seg_fn_es_superadmin() sin familiammtg
-- ------------------------------------------------------------------------------
create or replace function comun_seguridad.seg_fn_es_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from comun_seguridad.seg_usuario u
    where u.usu_id = auth.uid()
      and (
        u.usu_superadmin_plataforma = true
        or lower(u.usu_correo) in (
          'kleber.toapanta.ch@gmail.com',
          'jesus251296@gmail.com'
        )
      )
  );
$$;

revoke execute on function comun_seguridad.seg_fn_es_superadmin() from public;
grant execute on function comun_seguridad.seg_fn_es_superadmin() to authenticated, anon, service_role;

-- ------------------------------------------------------------------------------
-- 3. Asegurar seg_fn_es_propietario_tinkay y seg_fn_obtener_rol_operativo_negocio
-- ------------------------------------------------------------------------------
create or replace function comun_seguridad.seg_fn_es_propietario_tinkay(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from comun_seguridad.seg_usuario u
    where u.usu_id = coalesce(p_uid, auth.uid())
      and lower(btrim(coalesce(u.usu_correo, ''))) in ('tinkay.uio@gmail.com', 'kleber.toapanta.ch@gmail.com')
  );
$$;

revoke execute on function comun_seguridad.seg_fn_es_propietario_tinkay(uuid) from public;
grant execute on function comun_seguridad.seg_fn_es_propietario_tinkay(uuid) to anon, authenticated, service_role;

create or replace function comun_seguridad.seg_fn_obtener_rol_operativo_negocio(p_negocio text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(p_negocio);
  v_explicito_tinkay boolean := false;
  v_roles text[];
begin
  if v_uid is null then
    return 'ANONIMO';
  end if;

  if v_neg = 'tinkay' then
    if comun_seguridad.seg_fn_es_propietario_tinkay(v_uid) then
      return 'SUPERADMIN';
    end if;

    select coalesce((u.usu_detalle_usuario->>'roles_explicitos_tinkay')::boolean, false)
      into v_explicito_tinkay
      from comun_seguridad.seg_usuario u
     where u.usu_id = v_uid;
  else
    if comun_seguridad.seg_fn_es_superadmin() then
      return 'SUPERADMIN';
    end if;
  end if;

  select coalesce(
    array_agg(distinct upper(r.clave)) filter (where r.clave is not null and btrim(r.clave) <> ''),
    array[]::text[]
  )
  into v_roles
  from (
    select m.mem_rol as clave
      from comun_seguridad.seg_membresia m
     where m.mem_usuario_id = v_uid
       and m.mem_estado = 'ACTIVO'
       and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_neg
    union all
    select p.per_clave as clave
      from comun_seguridad.seg_membresia m
      join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
      join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
     where m.mem_usuario_id = v_uid
       and m.mem_estado = 'ACTIVO'
       and p.per_activo = true
       and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_neg
  ) r;

  if v_neg = 'tinkay' and not coalesce(v_explicito_tinkay, false) then
    v_roles := array_remove(array_remove(array_remove(v_roles, 'SUPERADMIN'), 'ADMINISTRADOR'), 'ADMIN');
  elsif v_neg = 'tinkay' then
    v_roles := array_remove(v_roles, 'SUPERADMIN');
  end if;

  if v_roles && array['SUPERADMIN'] then
    return 'SUPERADMIN';
  elsif v_roles && array['ADMINISTRADOR', 'ADMIN'] then
    return 'ADMINISTRADOR';
  elsif v_roles && array['OPERADOR', 'AUXILIAR', 'TECNICO'] then
    return 'OPERADOR';
  elsif v_roles && array['VENTAS', 'VENDEDOR', 'ASESOR'] then
    return 'VENTAS';
  elsif v_roles && array['TALLER', 'FLORISTA'] then
    return 'TALLER';
  elsif v_roles && array['DELIVERY', 'REPARTIDOR'] then
    return 'DELIVERY';
  elsif v_roles && array['DELIVERY_EXTERNO', 'SUBCONTRATADO'] then
    return 'DELIVERY_EXTERNO';
  end if;

  return 'CLIENTE';
end;
$$;

grant execute on function comun_seguridad.seg_fn_obtener_rol_operativo_negocio(text) to authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. Actualizar trigger seg_fn_provisionar_usuario() sin familiammtg
-- ------------------------------------------------------------------------------
create or replace function comun_seguridad.seg_fn_provisionar_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombres text;
  v_apellidos text;
  v_avatar text;
  v_es_superadmin boolean;
  v_email_clean text;
  v_nombre_completo text;
  v_terminos_version text;
  v_proveedor text;
  v_correo_verificado_en timestamptz;
  v_mem_id uuid;
  v_per_superadmin_id uuid;
  v_per_admin_id uuid;
  v_per_cliente_id uuid;
  v_per_rol_id uuid;
  v_negocio text;
  v_negocios_objetivo text[];
  v_cfg record;
  v_inv_arr jsonb;
  v_inv_match jsonb;
  v_rol_inv text;
  v_nombre_inv text;
  v_nuevas_inv jsonb;
  v_ahora timestamptz := now();
  v_ahora_iso text := to_jsonb(now())#>>'{}';
begin
  v_email_clean := lower(btrim(coalesce(new.email, '')));
  v_proveedor := lower(coalesce(new.raw_app_meta_data ->> 'provider', 'email'));

  if new.email_confirmed_at is not null or v_proveedor <> 'email' then
    v_correo_verificado_en := coalesce(new.email_confirmed_at, v_ahora);
  else
    v_correo_verificado_en := null;
  end if;

  v_es_superadmin := (v_email_clean in (
    'jesus251296@gmail.com',
    'kleber.toapanta.ch@gmail.com'
  ));

  v_nombres := coalesce(
    new.raw_user_meta_data ->> 'given_name',
    new.raw_user_meta_data ->> 'nombres'
  );

  v_apellidos := coalesce(
    new.raw_user_meta_data ->> 'family_name',
    new.raw_user_meta_data ->> 'apellidos'
  );

  v_terminos_version := new.raw_user_meta_data ->> 'terminos_version';

  if v_nombres is null and v_apellidos is null then
    v_nombre_completo := trim(coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', v_email_clean));
    if v_nombre_completo is not null and v_nombre_completo <> '' then
      v_nombres := split_part(v_nombre_completo, ' ', 1);
      v_apellidos := nullif(trim(substring(v_nombre_completo from length(v_nombres) + 1)), '');
    end if;
  end if;

  v_avatar := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture',
    null
  );

  insert into comun_seguridad.seg_usuario (
    usu_id,
    usu_correo,
    usu_nombres,
    usu_apellidos,
    usu_correo_verificado_en,
    usu_superadmin_plataforma,
    usu_terminos_aceptados_en,
    usu_terminos_version,
    usu_detalle_usuario
  )
  values (
    new.id,
    new.email,
    v_nombres,
    v_apellidos,
    v_correo_verificado_en,
    v_es_superadmin,
    case when v_terminos_version is not null or v_proveedor <> 'email' then v_ahora else null end,
    coalesce(v_terminos_version, case when v_proveedor <> 'email' then '1.0' else null end),
    jsonb_build_object(
      'nombres', v_nombres,
      'apellidos', v_apellidos,
      'foto', v_avatar,
      'avatar_url', v_avatar,
      'proveedor_auth', v_proveedor,
      'creado_via', 'auth_trigger_provisionamiento',
      'email_confirmado_en', coalesce(new.email_confirmed_at, v_correo_verificado_en)
    )
  )
  on conflict (usu_id) do update set
    usu_correo = excluded.usu_correo,
    usu_nombres = coalesce(comun_seguridad.seg_usuario.usu_nombres, excluded.usu_nombres),
    usu_apellidos = coalesce(comun_seguridad.seg_usuario.usu_apellidos, excluded.usu_apellidos),
    usu_correo_verificado_en = coalesce(
      comun_seguridad.seg_usuario.usu_correo_verificado_en,
      excluded.usu_correo_verificado_en
    ),
    usu_superadmin_plataforma = case
      when lower(excluded.usu_correo) in ('satcomla.ti@gmail.com', 'tinkay.uio@gmail.com', 'familiammtg@gmail.com') then false
      when v_es_superadmin then true
      else comun_seguridad.seg_usuario.usu_superadmin_plataforma
    end,
    usu_detalle_usuario = coalesce(comun_seguridad.seg_usuario.usu_detalle_usuario, '{}'::jsonb) || jsonb_build_object(
      'foto', coalesce(v_avatar, comun_seguridad.seg_usuario.usu_detalle_usuario ->> 'foto'),
      'avatar_url', coalesce(v_avatar, comun_seguridad.seg_usuario.usu_detalle_usuario ->> 'avatar_url')
    ),
    usu_actualizado_en = v_ahora;

  if v_email_clean in ('kleber.toapanta.ch@gmail.com', 'jesus251296@gmail.com', 'tinkay.uio@gmail.com') then
    select per_id into v_per_superadmin_id from comun_seguridad.seg_perfil where upper(per_clave) = 'SUPERADMIN';
    select per_id into v_per_admin_id from comun_seguridad.seg_perfil where upper(per_clave) = 'ADMINISTRADOR';

    if v_email_clean = 'tinkay.uio@gmail.com' then
      v_negocios_objetivo := array['tinkay'];
    else
      v_negocios_objetivo := array['tinkay', 'tranqi', 'fastfix', 'margaritas'];
    end if;

    foreach v_negocio in array v_negocios_objetivo loop
      insert into comun_seguridad.seg_membresia (mem_usuario_id, mem_negocio, mem_rol, mem_estado)
      values (new.id, v_negocio, 'SUPERADMIN', 'ACTIVO')
      on conflict (mem_usuario_id, mem_negocio) do update set
        mem_rol = 'SUPERADMIN',
        mem_estado = 'ACTIVO',
        mem_actualizado_en = v_ahora
      returning mem_id into v_mem_id;

      if v_per_superadmin_id is not null then
        insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
        values (v_mem_id, v_per_superadmin_id, new.id)
        on conflict do nothing;
      end if;

      if v_per_admin_id is not null then
        insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
        values (v_mem_id, v_per_admin_id, new.id)
        on conflict do nothing;
      end if;
    end loop;
  end if;

  begin
    select per_id into v_per_cliente_id from comun_seguridad.seg_perfil where per_clave = 'CLIENTE';

    for v_cfg in
      select cfg_id,
             comun_seguridad.seg_fn_normalizar_negocio(cfg_negocio) as neg_canon,
             coalesce(cfg_detalle_configuracion, '{}'::jsonb) as det_cfg
      from comun_configuracion.cfg_negocio
      where jsonb_typeof(coalesce(cfg_detalle_configuracion, '{}'::jsonb)->'invitaciones_equipo') = 'array'
    loop
      v_inv_arr := v_cfg.det_cfg->'invitaciones_equipo';
      v_inv_match := null;

      select elem
        into v_inv_match
        from jsonb_array_elements(v_inv_arr) as elem
       where lower(btrim(coalesce(elem->>'correo', ''))) = v_email_clean
       limit 1;

      if v_inv_match is not null then
        v_rol_inv := upper(btrim(coalesce(v_inv_match->>'rol', 'VENTAS')));
        v_nombre_inv := nullif(btrim(coalesce(v_inv_match->>'nombre', '')), '');
        select per_id into v_per_rol_id from comun_seguridad.seg_perfil where per_clave = v_rol_inv;

        insert into comun_seguridad.seg_membresia (mem_usuario_id, mem_negocio, mem_rol, mem_estado)
        values (new.id, v_cfg.neg_canon, v_rol_inv, 'ACTIVO')
        on conflict (mem_usuario_id, mem_negocio) do update set
          mem_rol = v_rol_inv,
          mem_estado = 'ACTIVO',
          mem_actualizado_en = v_ahora
        returning mem_id into v_mem_id;

        if v_per_cliente_id is not null and v_mem_id is not null then
          insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
          values (v_mem_id, v_per_cliente_id)
          on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
        end if;

        if v_per_rol_id is not null and v_mem_id is not null then
          insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
          values (v_mem_id, v_per_rol_id)
          on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
        end if;

        update comun_seguridad.seg_usuario
           set usu_nombres = coalesce(nullif(btrim(usu_nombres), ''), v_nombre_inv),
               usu_detalle_usuario = coalesce(usu_detalle_usuario, '{}'::jsonb) ||
                 case when v_cfg.neg_canon = 'tinkay' then jsonb_build_object('roles_explicitos_tinkay', true) else '{}'::jsonb end,
               usu_actualizado_en = v_ahora
         where usu_id = new.id;

        select coalesce(
          jsonb_agg(
            case
              when lower(btrim(coalesce(elem->>'correo', ''))) = v_email_clean
                then elem || jsonb_build_object('estado', 'ACEPTADA', 'aceptadoEn', v_ahora_iso)
              else elem
            end
          ),
          '[]'::jsonb
        )
        into v_nuevas_inv
        from jsonb_array_elements(v_inv_arr) as elem;

        update comun_configuracion.cfg_negocio
           set cfg_detalle_configuracion = jsonb_set(v_cfg.det_cfg, '{invitaciones_equipo}', v_nuevas_inv, true),
               cfg_actualizado_en = v_ahora
         where cfg_id = v_cfg.cfg_id;
      end if;
    end loop;
  exception when others then
    null;
  end;

  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 5. Actualizar cfg_fn_guardar_smtp() sin familiammtg
-- ------------------------------------------------------------------------------
create or replace function comun_configuracion.cfg_fn_guardar_smtp(
  p_negocio text,
  p_host text,
  p_puerto integer,
  p_seguro boolean,
  p_usuario text,
  p_remitente_nombre text,
  p_activo boolean,
  p_contrasena text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secreto_id uuid;
  v_es_autorizado boolean := false;
  v_contrasena_limpia text;
begin
  if p_contrasena is not null then
    v_contrasena_limpia := regexp_replace(p_contrasena, '\s+', '', 'g');
  else
    v_contrasena_limpia := null;
  end if;

  if auth.role() = 'service_role'
     or comun_seguridad.seg_fn_es_superadmin()
     or comun_seguridad.seg_fn_es_superadmin_negocio(p_negocio)
     or comun_seguridad.seg_fn_es_admin_negocio(p_negocio)
     or exists (
       select 1
       from comun_seguridad.seg_membresia m
       left join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
       left join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
       where m.mem_usuario_id = auth.uid()
         and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = comun_seguridad.seg_fn_normalizar_negocio(p_negocio)
         and m.mem_estado = 'ACTIVO'
         and (
           upper(coalesce(m.mem_rol, '')) in ('ADMINISTRADOR', 'SUPERADMIN', 'OPERADOR')
           or upper(coalesce(p.per_clave, '')) in ('ADMINISTRADOR', 'SUPERADMIN', 'OPERADOR')
         )
     )
     or exists (
       select 1
       from comun_seguridad.seg_usuario u
       where u.usu_id = auth.uid()
         and lower(u.usu_correo) in ('kleber.toapanta.ch@gmail.com', 'tinkay.uio@gmail.com', 'jesus251296@gmail.com')
     )
  then
    v_es_autorizado := true;
  end if;

  if not v_es_autorizado then
    raise exception 'No autorizado';
  end if;

  if p_puerto is null or p_puerto < 1 or p_puerto > 65535 then
    raise exception 'Puerto invalido';
  end if;

  select smt_secreto_id into v_secreto_id
  from comun_configuracion.cfg_smtp
  where smt_negocio = p_negocio;

  if v_contrasena_limpia is not null and v_contrasena_limpia <> '' then
    if v_secreto_id is null then
      v_secreto_id := vault.create_secret(
        v_contrasena_limpia,
        'smtp_' || p_negocio,
        'Contrasena SMTP del negocio ' || p_negocio
      );
    else
      perform vault.update_secret(v_secreto_id, v_contrasena_limpia);
    end if;
  end if;

  insert into comun_configuracion.cfg_smtp as s (
    smt_negocio, smt_host, smt_puerto, smt_seguro, smt_usuario,
    smt_remitente_nombre, smt_activo, smt_secreto_id
  )
  values (
    p_negocio, nullif(p_host, ''), p_puerto, p_seguro, nullif(p_usuario, ''),
    nullif(p_remitente_nombre, ''), p_activo, v_secreto_id
  )
  on conflict (smt_negocio) do update set
    smt_host = excluded.smt_host,
    smt_puerto = excluded.smt_puerto,
    smt_seguro = excluded.smt_seguro,
    smt_usuario = excluded.smt_usuario,
    smt_remitente_nombre = excluded.smt_remitente_nombre,
    smt_activo = excluded.smt_activo,
    smt_secreto_id = coalesce(v_secreto_id, s.smt_secreto_id),
    smt_actualizado_en = now();
end;
$$;

grant execute on function comun_configuracion.cfg_fn_guardar_smtp to authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 6. Actualizar not_fn_notificar_staff() sin familiammtg
-- ------------------------------------------------------------------------------
create or replace function comun_notificacion.not_fn_notificar_staff(
  p_negocio text,
  p_titulo text,
  p_contenido_html text,
  p_url_accion text,
  p_excluir_usuario_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_contador integer := 0;
begin
  for r in (
    select distinct u.usu_id, u.usu_correo
    from comun_seguridad.seg_usuario u
    left join comun_seguridad.seg_membresia m
      on m.mem_usuario_id = u.usu_id
      and (m.mem_negocio ilike p_negocio or m.mem_negocio ilike concat(p_negocio, 'I'))
    left join comun_seguridad.seg_membresia_perfil mp
      on mp.mpe_membresia_id = m.mem_id
    left join comun_seguridad.seg_perfil p
      on p.per_id = mp.mpe_perfil_id
    where
      (p_excluir_usuario_id is null or u.usu_id <> p_excluir_usuario_id)
      and (
        u.usu_superadmin_plataforma = true
        or lower(u.usu_correo) in ('kleber.toapanta.ch@gmail.com', 'jesus251296@gmail.com')
        or m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN', 'AUXILIAR')
        or p.per_clave in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN', 'AUXILIAR')
      )
  ) loop
    insert into comun_notificacion.not_registro (
      not_usuario_id, not_negocio, not_canal, not_titulo, not_contenido_html, not_url_accion, not_creado_en
    ) values
      (r.usu_id, p_negocio, 'IN_APP', p_titulo, p_contenido_html, p_url_accion, now()),
      (r.usu_id, p_negocio, 'PUSH', p_titulo, p_contenido_html, p_url_accion, now());
    v_contador := v_contador + 1;
  end loop;

  return v_contador;
end;
$$;

grant execute on function comun_notificacion.not_fn_notificar_staff(text, text, text, text, uuid) to authenticated, service_role, anon;
