-- ==============================================================================
-- Migración: 20261213000001_hardening_vault_p12_mfa_y_superadmin_unico.sql
-- Requerimientos: PLT-006 / PLT-002 / seguridad-y-datos.md §3 y §10 / ADR-0007
-- Propósito:
--   1. Restringir el rol de SuperAdmin global (administrador de TODOS los
--      negocios) exclusivamente al correo `kleber.toapanta.ch@gmail.com`.
--      Cualquier otro correo (ej. `tinkay.uio@gmail.com` en Tinkay o
--      `jesus251296@gmail.com` en Tranqi) conserva sus permisos únicamente en
--      los negocios donde posee membresía activa en `seg_membresia`, sin acceso
--      cruzado a otros negocios.
--   2. Exigir verificación MFA real de Supabase Auth (`aal2` vía
--      `comun_facturacion.fac_fn_aal2()`) en TODAS las operaciones críticas de
--      certificados `.p12` en Vault y habilitación de Producción SRI:
--        - `comun_comercio.com_fn_registrar_certificado_sri`
--        - `comun_comercio.com_fn_desactivar_certificado_sri`
--        - `comun_facturacion.fac_fn_desactivar_certificado`
--        - `comun_comercio.com_fn_habilitar_produccion_sri`
--        - `comun_facturacion.fac_fn_habilitar_produccion`
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SuperAdmin de plataforma único: solo kleber.toapanta.ch@gmail.com
-- ------------------------------------------------------------------------------
update comun_seguridad.seg_usuario
   set usu_superadmin_plataforma = true,
       usu_actualizado_en = now()
 where lower(btrim(coalesce(usu_correo, ''))) = 'kleber.toapanta.ch@gmail.com'
   and usu_superadmin_plataforma is distinct from true;

update comun_seguridad.seg_usuario
   set usu_superadmin_plataforma = false,
       usu_actualizado_en = now()
 where lower(btrim(coalesce(usu_correo, ''))) <> 'kleber.toapanta.ch@gmail.com'
   and usu_superadmin_plataforma = true;

update comun_seguridad.seg_membresia m
   set mem_rol = 'CLIENTE',
       mem_estado = 'INACTIVO',
       mem_actualizado_en = now()
  from comun_seguridad.seg_usuario u
 where m.mem_usuario_id = u.usu_id
   and lower(btrim(u.usu_correo)) = 'familiammtg@gmail.com'
   and m.mem_negocio in ('TRANQ', 'FASTF', 'TINKY', 'MARGA');

-- ------------------------------------------------------------------------------
-- 2. Endurecer comun_seguridad.seg_fn_es_superadmin()
-- ------------------------------------------------------------------------------
create or replace function comun_seguridad.seg_fn_es_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from comun_seguridad.seg_usuario u
    where u.usu_id = auth.uid()
      and (
        u.usu_superadmin_plataforma = true
        or lower(btrim(coalesce(u.usu_correo, ''))) = 'kleber.toapanta.ch@gmail.com'
      )
  );
$$;

revoke execute on function comun_seguridad.seg_fn_es_superadmin() from public;
grant execute on function comun_seguridad.seg_fn_es_superadmin() to anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. Endurecer comun_facturacion.fac_fn_usuario_es_admin() (sin correos cruzados)
-- ------------------------------------------------------------------------------
create or replace function comun_facturacion.fac_fn_usuario_es_admin(p_usuario uuid, p_negocio text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from comun_seguridad.seg_usuario u
    where u.usu_id = p_usuario
      and (
        u.usu_superadmin_plataforma = true
        or lower(btrim(coalesce(u.usu_correo, ''))) = 'kleber.toapanta.ch@gmail.com'
      )
  ) or exists (
    select 1
    from comun_seguridad.seg_membresia m
    where m.mem_usuario_id = p_usuario
      and m.mem_estado in ('ACTIVO', 'ACTIVA')
      and comun_facturacion.fac_fn_negocio_canonico(m.mem_negocio) = comun_facturacion.fac_fn_negocio_canonico(p_negocio)
      and (
        upper(coalesce(m.mem_rol, '')) in ('ADMINISTRADOR', 'SUPERADMIN', 'ADMIN')
        or exists (
          select 1
          from comun_seguridad.seg_membresia_perfil mp
          join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
          where mp.mpe_membresia_id = m.mem_id
            and upper(coalesce(p.per_clave, '')) in ('ADMINISTRADOR', 'SUPERADMIN', 'ADMIN')
        )
      )
  );
$$;

revoke execute on function comun_facturacion.fac_fn_usuario_es_admin(uuid, text) from public, anon, authenticated;
grant execute on function comun_facturacion.fac_fn_usuario_es_admin(uuid, text) to service_role;

-- ------------------------------------------------------------------------------
-- 4. Endurecer seg_fn_es_staff_cualquier_negocio() y seg_fn_provisionar_usuario()
-- ------------------------------------------------------------------------------
create or replace function comun_seguridad.seg_fn_es_staff_cualquier_negocio()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    comun_seguridad.seg_fn_es_contexto_servicio()
    or comun_seguridad.seg_fn_es_superadmin()
    or exists (
      select 1
      from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid()
        and (
          u.usu_superadmin_plataforma = true
          or lower(btrim(coalesce(u.usu_correo, ''))) = 'kleber.toapanta.ch@gmail.com'
        )
    )
    or exists (
      select 1
      from comun_seguridad.seg_membresia m
      left join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
      left join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
      where m.mem_usuario_id = auth.uid()
        and m.mem_estado = 'ACTIVO'
        and (
          upper(coalesce(m.mem_rol, '')) in (
            'VENTAS', 'OPERADOR', 'AUXILIAR', 'TECNICO', 'TALLER', 'DELIVERY',
            'ADMINISTRADOR', 'ADMIN', 'SUPERADMIN'
          )
          or upper(coalesce(p.per_clave, '')) in (
            'VENTAS', 'OPERADOR', 'AUXILIAR', 'TECNICO', 'TALLER', 'DELIVERY',
            'ADMINISTRADOR', 'ADMIN', 'SUPERADMIN'
          )
        )
    );
$$;

revoke all on function comun_seguridad.seg_fn_es_staff_cualquier_negocio() from public;
grant execute on function comun_seguridad.seg_fn_es_staff_cualquier_negocio() to authenticated, service_role;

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

  -- Solo kleber.toapanta.ch@gmail.com nace como SuperAdmin global de plataforma
  v_es_superadmin := (v_email_clean = 'kleber.toapanta.ch@gmail.com');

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
    usu_superadmin_plataforma = (lower(btrim(coalesce(excluded.usu_correo, ''))) = 'kleber.toapanta.ch@gmail.com'),
    usu_detalle_usuario = coalesce(comun_seguridad.seg_usuario.usu_detalle_usuario, '{}'::jsonb) || jsonb_build_object(
      'foto', coalesce(v_avatar, comun_seguridad.seg_usuario.usu_detalle_usuario ->> 'foto'),
      'avatar_url', coalesce(v_avatar, comun_seguridad.seg_usuario.usu_detalle_usuario ->> 'avatar_url')
    ),
    usu_actualizado_en = v_ahora;

  -- Bootstrap de cuentas propietarias (tinkay.uio solo en tinkay; kleber en los 4 negocios)
  if v_email_clean in ('kleber.toapanta.ch@gmail.com', 'tinkay.uio@gmail.com') then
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
-- 5. Exigir MFA (aal2) en registro/desactivación de .p12 en Vault y pase a Producción
-- ------------------------------------------------------------------------------
revoke execute on function comun_facturacion.fac_fn_desactivar_certificado(text, uuid) from public, anon, authenticated;
grant execute on function comun_facturacion.fac_fn_desactivar_certificado(text, uuid) to service_role;

create or replace function comun_comercio.com_fn_registrar_certificado_sri(
  p_negocio text,
  p_p12_base64 text,
  p_clave_p12 text,
  p_metadatos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_facturacion.fac_fn_negocio_canonico(p_negocio);
  v_usuario uuid := auth.uid();
  v_huella text := upper(btrim(coalesce(p_metadatos ->> 'huella_sha1', '')));
  v_valido_desde timestamptz := (p_metadatos ->> 'valido_desde')::timestamptz;
  v_valido_hasta timestamptz := (p_metadatos ->> 'valido_hasta')::timestamptz;
  v_id uuid;
  v_meta jsonb;
  r_ant record;
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio() then
    if not comun_facturacion.fac_fn_es_admin(v_negocio) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado para registrar certificados de firma electrónica.');
    end if;

    if not comun_facturacion.fac_fn_aal2() then
      return jsonb_build_object('ok', false, 'error', 'Registrar o reemplazar el certificado .p12 exige verificación MFA (aal2). Verifica tu código TOTP antes de continuar.');
    end if;
  end if;

  if nullif(btrim(coalesce(p_p12_base64, '')), '') is null or nullif(coalesce(p_clave_p12, ''), '') is null then
    return jsonb_build_object('ok', false, 'error', 'Falta el archivo .p12 o su contraseña.');
  end if;

  if v_huella !~ '^[0-9A-F]{40}$' then
    return jsonb_build_object('ok', false, 'error', 'Huella SHA-1 del certificado inválida.');
  end if;

  if v_valido_hasta is null or v_valido_hasta <= now() then
    return jsonb_build_object('ok', false, 'error', 'El certificado .p12 se encuentra caducado.');
  end if;

  if v_valido_desde is not null and v_valido_desde > now() then
    return jsonb_build_object('ok', false, 'error', 'El certificado .p12 todavía no está vigente.');
  end if;

  -- Desactivar certificados activos previos de este negocio (distinta huella) y purgar sus secretos en Vault
  for r_ant in
    select cer_id
    from comun_facturacion.fac_certificado
    where cer_negocio = v_negocio and cer_activo = true and cer_huella_sha1 <> v_huella
  loop
    perform comun_facturacion.fac_fn_desactivar_certificado(v_negocio, r_ant.cer_id);
  end loop;

  v_meta := jsonb_build_object(
    'titular', coalesce(nullif(btrim(p_metadatos ->> 'titular'), ''), 'Titular Firma Electrónica'),
    'identificacion', nullif(btrim(coalesce(p_metadatos ->> 'identificacion', '')), ''),
    'identificaciones_candidatas', coalesce(p_metadatos -> 'identificaciones_candidatas', '[]'::jsonb),
    'emisor', coalesce(nullif(btrim(coalesce(p_metadatos ->> 'emisor', p_metadatos ->> 'emisor_ca', '')), ''), 'Entidad Certificadora EC'),
    'serial', coalesce(nullif(btrim(coalesce(p_metadatos ->> 'serial', p_metadatos ->> 'numero_serie', '')), ''), 'SN'),
    'huella_sha1', v_huella,
    'valido_desde', v_valido_desde,
    'valido_hasta', v_valido_hasta,
    'cadena_verificada', coalesce((p_metadatos ->> 'cadena_verificada')::boolean, true)
  );

  v_id := comun_facturacion.fac_fn_registrar_certificado(
    v_negocio, v_usuario, v_meta, p_p12_base64, p_clave_p12, true
  );

  return jsonb_build_object('ok', true, 'certificado_id', v_id);
exception when others then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end;
$$;

revoke execute on function comun_comercio.com_fn_registrar_certificado_sri(text, text, text, jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_registrar_certificado_sri(text, text, text, jsonb) to authenticated, service_role;

create or replace function comun_comercio.com_fn_desactivar_certificado_sri(
  p_negocio text,
  p_certificado_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_facturacion.fac_fn_negocio_canonico(p_negocio);
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio() then
    if not comun_facturacion.fac_fn_es_admin(v_negocio) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado para revocar certificados SRI.');
    end if;

    if not comun_facturacion.fac_fn_aal2() then
      return jsonb_build_object('ok', false, 'error', 'Revocar el certificado .p12 exige verificación MFA (aal2).');
    end if;
  end if;

  perform comun_facturacion.fac_fn_desactivar_certificado(v_negocio, p_certificado_id);
  return jsonb_build_object('ok', true);
exception when others then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end;
$$;

revoke execute on function comun_comercio.com_fn_desactivar_certificado_sri(text, uuid) from public, anon;
grant execute on function comun_comercio.com_fn_desactivar_certificado_sri(text, uuid) to authenticated, service_role;

create or replace function comun_comercio.com_fn_habilitar_produccion_sri(
  p_negocio text,
  p_habilitar boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_facturacion.fac_fn_negocio_canonico(p_negocio);
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio() then
    if not comun_seguridad.seg_fn_es_superadmin() then
      return jsonb_build_object('ok', false, 'error', 'Solo un SuperAdmin puede habilitar o revocar Producción SRI.');
    end if;

    if not comun_facturacion.fac_fn_aal2() then
      return jsonb_build_object('ok', false, 'error', 'Autorizar o revocar Producción SRI exige verificación MFA (aal2).');
    end if;
  end if;

  update comun_facturacion.fac_emisor
     set emi_produccion_habilitada = p_habilitar,
         emi_ambiente = case when p_habilitar then emi_ambiente else 1 end,
         emi_actualizado_en = now()
   where emi_negocio = v_negocio;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'El negocio aún no tiene emisor SRI registrado.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function comun_comercio.com_fn_habilitar_produccion_sri(text, boolean) from public, anon;
grant execute on function comun_comercio.com_fn_habilitar_produccion_sri(text, boolean) to authenticated, service_role;

create or replace function comun_facturacion.fac_fn_habilitar_produccion(p_negocio text, p_habilitar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not comun_seguridad.seg_fn_es_superadmin() then
    raise exception 'No autorizado';
  end if;
  if not comun_facturacion.fac_fn_aal2() then
    raise exception 'Se requiere verificacion MFA (aal2) para habilitar produccion';
  end if;
  update comun_facturacion.fac_emisor
     set emi_produccion_habilitada = p_habilitar,
         emi_ambiente = case when p_habilitar then emi_ambiente else 1 end,
         emi_actualizado_en = now()
   where emi_negocio = p_negocio;
  if not found then
    raise exception 'El negocio no tiene emisor configurado';
  end if;
end;
$$;

revoke execute on function comun_facturacion.fac_fn_habilitar_produccion(text, boolean) from public, anon;
grant execute on function comun_facturacion.fac_fn_habilitar_produccion(text, boolean) to authenticated;

notify pgrst, 'reload schema';
