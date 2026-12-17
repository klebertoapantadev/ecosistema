-- ============================================================================
-- Migración: Asignación directa de roles operativos, deduplicación de membresías
-- y habilitación segura de carga de firma electrónica .p12 para rol OPERADOR.
-- ============================================================================

-- 1. Deduplicar filas en comun_seguridad.seg_membresia que normalizan al mismo negocio
--    (ej. 'TRANQ' y 'tranqi', 'FFH' y 'fastfix', 'TNK' y 'tinkay', 'MRG' y 'margaritas'),
--    conservando todos los perfiles en seg_membresia_perfil y dejando mem_negocio canónico.
do $$
declare
  v_grp record;
  v_dup record;
  v_keep_id uuid;
  v_per_id uuid;
  v_rol_max text;
begin
  -- 1a. Primero materializar mem_rol actual en seg_membresia_perfil para TODAS las membresías existentes
  for v_dup in
    select m.mem_id, upper(btrim(coalesce(m.mem_rol, ''))) as rol_upper
    from comun_seguridad.seg_membresia m
    where btrim(coalesce(m.mem_rol, '')) <> ''
  loop
    select p.per_id into v_per_id
    from comun_seguridad.seg_perfil p
    where upper(p.per_clave) = v_dup.rol_upper
      and p.per_activo = true
    limit 1;

    if v_per_id is not null then
      insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
      values (v_dup.mem_id, v_per_id)
      on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
    end if;
  end loop;

  -- 1b. Consolidar grupos duplicados por (mem_usuario_id, negocio_canonico)
  for v_grp in
    select
      m.mem_usuario_id,
      comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) as neg_canon
    from comun_seguridad.seg_membresia m
    group by m.mem_usuario_id, comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio)
    having count(*) > 1
  loop
    -- Elegir la membresía canónica (prioriza mem_negocio = neg_canon, luego estado ACTIVO, luego más antigua)
    select m.mem_id into v_keep_id
    from comun_seguridad.seg_membresia m
    where m.mem_usuario_id = v_grp.mem_usuario_id
      and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_grp.neg_canon
    order by
      (m.mem_negocio = v_grp.neg_canon) desc,
      (m.mem_estado = 'ACTIVO') desc,
      m.mem_creado_en asc
    limit 1;

    -- Migrar perfiles de las filas duplicadas hacia la membresía canónica
    insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
    select v_keep_id, mp.mpe_perfil_id, mp.mpe_asignado_por
    from comun_seguridad.seg_membresia m
    join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
    where m.mem_usuario_id = v_grp.mem_usuario_id
      and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_grp.neg_canon
      and m.mem_id <> v_keep_id
    on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;

    -- Eliminar filas duplicadas no canónicas
    delete from comun_seguridad.seg_membresia m
    where m.mem_usuario_id = v_grp.mem_usuario_id
      and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_grp.neg_canon
      and m.mem_id <> v_keep_id;

    -- Asegurar mem_negocio canónico y mem_rol de mayor jerarquía
    select p.per_clave into v_rol_max
    from comun_seguridad.seg_membresia_perfil mp
    join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
    where mp.mpe_membresia_id = v_keep_id
      and p.per_activo = true
    order by p.per_nivel desc
    limit 1;

    update comun_seguridad.seg_membresia
       set mem_negocio = v_grp.neg_canon,
           mem_rol = coalesce(v_rol_max, mem_rol, 'CLIENTE'),
           mem_actualizado_en = now()
     where mem_id = v_keep_id;
  end loop;

  -- 1c. Normalizar mem_negocio restante sin conflicto único
  update comun_seguridad.seg_membresia m
     set mem_negocio = comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio),
         mem_actualizado_en = now()
   where m.mem_negocio <> comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio);
end
$$;

-- 2. Endurecer seg_fn_asignar_perfil_negocio y seg_fn_quitar_perfil_negocio:
--    - Permitir SuperAdmin en todos los negocios
--    - Conservar todos los perfiles existentes y recalcular mem_rol con el mayor per_nivel
create or replace function comun_seguridad.seg_fn_asignar_perfil_negocio(
  p_usuario_id uuid,
  p_negocio text,
  p_perfil text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tranqi'));
  v_rol text := upper(btrim(coalesce(p_perfil, '')));
  v_nivel_gestor integer := comun_seguridad.seg_fn_nivel_maximo(v_neg);
  v_perfil record;
  v_nombre_negocio text;
  v_mem_id uuid;
  v_per_cliente_id uuid;
  v_rol_maximo text;
  v_correo_target text;
  v_cfg_id uuid;
  v_det_cfg jsonb;
  v_nuevas_inv jsonb;
  v_ahora timestamptz := now();
  v_ahora_iso text := to_jsonb(now())#>>'{}';
begin
  if v_nivel_gestor < 30 then
    if comun_seguridad.seg_fn_es_superadmin() then
      v_nivel_gestor := 100;
    else
      return jsonb_build_object('ok', false, 'error', 'No tienes permisos para asignar perfiles en este negocio.');
    end if;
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
      set mem_estado = 'ACTIVO',
          mem_actualizado_en = v_ahora
    returning mem_id into v_mem_id;
  else
    -- Materializar el mem_rol previo en seg_membresia_perfil antes de agregar el nuevo
    insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
    select v_mem_id, p_prev.per_id, v_uid
      from comun_seguridad.seg_membresia m_prev
      join comun_seguridad.seg_perfil p_prev on upper(p_prev.per_clave) = upper(coalesce(m_prev.mem_rol, ''))
     where m_prev.mem_id = v_mem_id
       and p_prev.per_activo = true
       and v_neg = any(p_prev.per_negocios)
    on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
  end if;

  select per_id into v_per_cliente_id from comun_seguridad.seg_perfil where per_clave = 'CLIENTE';
  if v_per_cliente_id is not null then
    insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
    values (v_mem_id, v_per_cliente_id, v_uid)
    on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
  end if;

  insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id, mpe_asignado_por)
  values (v_mem_id, v_perfil.per_id, v_uid)
  on conflict (mpe_membresia_id, mpe_perfil_id) do update
    set mpe_asignado_por = v_uid,
        mpe_actualizado_en = v_ahora;

  -- Conservar el rol de mayor jerarquía en mem_rol (ej. ABOGADO nivel 50 sobre OPERADOR nivel 30)
  select p.per_clave into v_rol_maximo
    from comun_seguridad.seg_membresia_perfil mp
    join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
   where mp.mpe_membresia_id = v_mem_id
     and p.per_activo = true
     and v_neg = any(p.per_negocios)
   order by p.per_nivel desc
   limit 1;

  update comun_seguridad.seg_membresia
     set mem_negocio = v_neg,
         mem_rol = coalesce(v_rol_maximo, v_rol),
         mem_estado = 'ACTIVO',
         mem_actualizado_en = v_ahora
   where mem_id = v_mem_id;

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
$function$;

create or replace function comun_seguridad.seg_fn_quitar_perfil_negocio(
  p_usuario_id uuid,
  p_negocio text,
  p_perfil text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tranqi'));
  v_rol text := upper(btrim(coalesce(p_perfil, '')));
  v_nivel_gestor integer := comun_seguridad.seg_fn_nivel_maximo(v_neg);
  v_nivel_perfil integer;
  v_mem_id uuid;
  v_rol_remanente text := 'CLIENTE';
begin
  if v_nivel_gestor < 30 then
    if comun_seguridad.seg_fn_es_superadmin() then
      v_nivel_gestor := 100;
    else
      return jsonb_build_object('ok', false, 'error', 'No tienes permisos para revocar perfiles en este negocio.');
    end if;
  end if;

  if v_rol = 'CLIENTE' then
    return jsonb_build_object('ok', false, 'error', 'CLIENTE es el perfil base y no se puede retirar (PLT-003 regla 2).');
  end if;

  select per_nivel into v_nivel_perfil from comun_seguridad.seg_perfil where per_clave = v_rol;
  if v_nivel_perfil is not null and v_nivel_perfil > v_nivel_gestor then
    return jsonb_build_object('ok', false, 'error', 'No puedes revocar un perfil de jerarquía superior a la tuya.');
  end if;

  select m.mem_id into v_mem_id
    from comun_seguridad.seg_membresia m
   where m.mem_usuario_id = p_usuario_id
     and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_neg
   order by (m.mem_negocio = v_neg) desc, m.mem_creado_en asc
   limit 1;

  if v_mem_id is not null then
    delete from comun_seguridad.seg_membresia_perfil mp
    using comun_seguridad.seg_perfil p
    where mp.mpe_membresia_id = v_mem_id
      and mp.mpe_perfil_id = p.per_id
      and upper(p.per_clave) = v_rol;

    select coalesce(
      (
        select p.per_clave
        from comun_seguridad.seg_membresia_perfil mp
        join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
        where mp.mpe_membresia_id = v_mem_id
          and p.per_activo = true
          and v_neg = any(p.per_negocios)
        order by p.per_nivel desc
        limit 1
      ),
      'CLIENTE'
    ) into v_rol_remanente;

    update comun_seguridad.seg_membresia
       set mem_rol = v_rol_remanente,
           mem_actualizado_en = now()
     where mem_id = v_mem_id;
  end if;

  return jsonb_build_object('ok', true, 'rolRemanente', v_rol_remanente);
end;
$function$;

-- 3. Habilitar carga de certificado .p12 en Vault para rol OPERADOR con principio de mínimo privilegio
--    (mantiene MFA aal2 obligatorio; administración de RUC/secuenciales/Producción sigue siendo exclusiva Admin/SuperAdmin)
create or replace function comun_facturacion.fac_fn_usuario_puede_cargar_certificado(
  p_usuario uuid,
  p_negocio text
)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select comun_facturacion.fac_fn_usuario_es_admin(p_usuario, p_negocio)
    or exists (
      select 1
      from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = p_usuario
        and m.mem_estado in ('ACTIVO', 'ACTIVA')
        and comun_facturacion.fac_fn_negocio_canonico(m.mem_negocio) = comun_facturacion.fac_fn_negocio_canonico(p_negocio)
        and (
          upper(coalesce(m.mem_rol, '')) = 'OPERADOR'
          or exists (
            select 1
            from comun_seguridad.seg_membresia_perfil mp
            join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
            where mp.mpe_membresia_id = m.mem_id
              and p.per_activo = true
              and upper(coalesce(p.per_clave, '')) = 'OPERADOR'
          )
        )
    );
$$;

create or replace function comun_facturacion.fac_fn_puede_cargar_certificado(p_negocio text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select comun_facturacion.fac_fn_usuario_puede_cargar_certificado(auth.uid(), p_negocio);
$$;

revoke execute on function comun_facturacion.fac_fn_usuario_puede_cargar_certificado(uuid, text) from public;
grant execute on function comun_facturacion.fac_fn_usuario_puede_cargar_certificado(uuid, text) to authenticated, service_role;

revoke execute on function comun_facturacion.fac_fn_puede_cargar_certificado(text) from public;
grant execute on function comun_facturacion.fac_fn_puede_cargar_certificado(text) to authenticated, service_role;

create or replace function comun_facturacion.fac_fn_registrar_certificado(
  p_negocio text,
  p_usuario uuid,
  p_metadatos jsonb,
  p_p12_base64 text,
  p_clave text,
  p_asignar boolean default true
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_huella text := upper(p_metadatos ->> 'huella_sha1');
  v_id uuid;
  v_p12 uuid;
  v_clave uuid;
begin
  if not comun_facturacion.fac_fn_usuario_puede_cargar_certificado(p_usuario, p_negocio) then
    raise exception 'No autorizado';
  end if;
  if (p_metadatos ->> 'valido_hasta')::timestamptz <= now() then
    raise exception 'El certificado esta caducado';
  end if;
  if (p_metadatos ->> 'valido_desde')::timestamptz > now() then
    raise exception 'El certificado todavia no esta vigente';
  end if;

  select cer_id, cer_p12_secreto_id, cer_clave_secreto_id into v_id, v_p12, v_clave
    from comun_facturacion.fac_certificado
   where cer_negocio = p_negocio and cer_huella_sha1 = v_huella
   for update;

  if v_p12 is null then
    v_p12 := vault.create_secret(p_p12_base64, 'fac_p12_' || p_negocio || '_' || v_huella, 'Certificado .p12 SRI de ' || p_negocio);
  else
    perform vault.update_secret(v_p12, p_p12_base64);
  end if;
  if v_clave is null then
    v_clave := vault.create_secret(p_clave, 'fac_clave_' || p_negocio || '_' || v_huella, 'Clave del .p12 SRI de ' || p_negocio);
  else
    perform vault.update_secret(v_clave, p_clave);
  end if;

  insert into comun_facturacion.fac_certificado as c (
    cer_negocio, cer_titular, cer_identificacion, cer_emisor, cer_serial, cer_huella_sha1,
    cer_valido_desde, cer_valido_hasta, cer_cadena_verificada, cer_p12_secreto_id, cer_clave_secreto_id,
    cer_activo, cer_subido_por, cer_detalle_certificado
  )
  values (
    p_negocio, p_metadatos ->> 'titular', p_metadatos ->> 'identificacion', p_metadatos ->> 'emisor',
    p_metadatos ->> 'serial', v_huella, (p_metadatos ->> 'valido_desde')::timestamptz,
    (p_metadatos ->> 'valido_hasta')::timestamptz, (p_metadatos ->> 'cadena_verificada')::boolean,
    v_p12, v_clave, true, p_usuario,
    jsonb_build_object('identificaciones_candidatas', coalesce(p_metadatos -> 'identificaciones_candidatas', '[]'::jsonb))
  )
  on conflict (cer_negocio, cer_huella_sha1) do update set
    cer_p12_secreto_id = excluded.cer_p12_secreto_id,
    cer_clave_secreto_id = excluded.cer_clave_secreto_id,
    cer_activo = true,
    cer_subido_por = excluded.cer_subido_por,
    cer_actualizado_en = now()
  returning cer_id into v_id;

  if p_asignar then
    update comun_facturacion.fac_emisor
       set emi_certificado_id = v_id, emi_actualizado_en = now()
     where emi_negocio = p_negocio;
  end if;
  return v_id;
end;
$function$;

create or replace function comun_facturacion.fac_fn_desactivar_certificado(
  p_negocio text,
  p_certificado uuid
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_cer comun_facturacion.fac_certificado%rowtype;
begin
  if not (comun_seguridad.seg_fn_es_contexto_servicio() or comun_facturacion.fac_fn_puede_cargar_certificado(p_negocio)) then
    raise exception 'No autorizado';
  end if;
  select * into v_cer from comun_facturacion.fac_certificado
   where cer_id = p_certificado and cer_negocio = p_negocio for update;
  if not found then
    raise exception 'Certificado no encontrado';
  end if;

  update comun_facturacion.fac_emisor
     set emi_certificado_id = null,
         emi_ambiente = 1,
         emi_actualizado_en = now()
   where emi_negocio = p_negocio and emi_certificado_id = p_certificado;
  update comun_facturacion.fac_certificado
     set cer_activo = false, cer_p12_secreto_id = null, cer_clave_secreto_id = null, cer_actualizado_en = now()
   where cer_id = p_certificado;
  delete from vault.secrets where id in (v_cer.cer_p12_secreto_id, v_cer.cer_clave_secreto_id);
end;
$function$;

create or replace function comun_comercio.com_fn_registrar_certificado_sri(
  p_negocio text,
  p_p12_base64 text,
  p_clave_p12 text,
  p_metadatos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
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
    if not comun_facturacion.fac_fn_puede_cargar_certificado(v_negocio) then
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
$function$;

-- 4. Pre-configurar el widget configuracion_facturacion_sri para OPERADOR en Tranqi (Regla 15 AGENTS.md)
insert into comun_seguridad.seg_rol_widget (rlw_negocio, rlw_rol, rlw_widget_id, rlw_visible)
select 'tranqi', 'OPERADOR', w.wdg_id, true
from comun_seguridad.seg_widget w
where w.wdg_negocio = 'tranqi'
  and w.wdg_clave = 'configuracion_facturacion_sri'
on conflict (rlw_negocio, rlw_rol, rlw_widget_id)
do update set
  rlw_visible = true,
  rlw_actualizado_en = now();

do $$
declare
  v_det jsonb;
  v_w1 jsonb;
  v_w2 jsonb;
begin
  select cfg_detalle_configuracion into v_det
  from comun_configuracion.cfg_negocio
  where cfg_negocio = 'tranqi'
  for update;

  if v_det is not null
     and v_det #> '{perfiles_navegacion,OPERADOR}' is not null then
    v_w1 := coalesce(v_det #> '{perfiles_navegacion,OPERADOR,widgetsPorPanel,panel_configuracion}', '[]'::jsonb);
    if not (v_w1 @> '["configuracion_facturacion_sri"]'::jsonb) then
      v_det := jsonb_set(
        v_det,
        '{perfiles_navegacion,OPERADOR,widgetsPorPanel,panel_configuracion}',
        v_w1 || '["configuracion_facturacion_sri"]'::jsonb,
        true
      );
    end if;

    v_w2 := coalesce(v_det #> '{perfiles_navegacion,OPERADOR,widgetsAsignadosPorPanel,panel_configuracion}', '[]'::jsonb);
    if not (v_w2 @> '["configuracion_facturacion_sri"]'::jsonb) then
      v_det := jsonb_set(
        v_det,
        '{perfiles_navegacion,OPERADOR,widgetsAsignadosPorPanel,panel_configuracion}',
        v_w2 || '["configuracion_facturacion_sri"]'::jsonb,
        true
      );
    end if;

    update comun_configuracion.cfg_negocio
       set cfg_detalle_configuracion = v_det,
           cfg_actualizado_en = now()
     where cfg_negocio = 'tranqi';
  end if;
end
$$;

-- 5. Asignar el rol OPERADOR a mchiribogalex@live.com en Tranqi preservando CLIENTE y ABOGADO
do $$
declare
  v_usu_id uuid := '10db03d0-5563-49e4-b6a6-202f4a2e4f35';
  v_mem_id uuid;
  v_per_cliente uuid;
  v_per_operador uuid;
  v_per_abogado uuid;
begin
  select mem_id into v_mem_id
  from comun_seguridad.seg_membresia
  where mem_usuario_id = v_usu_id
    and comun_seguridad.seg_fn_normalizar_negocio(mem_negocio) = 'tranqi'
  limit 1;

  if v_mem_id is not null then
    select per_id into v_per_cliente from comun_seguridad.seg_perfil where per_clave = 'CLIENTE';
    select per_id into v_per_operador from comun_seguridad.seg_perfil where per_clave = 'OPERADOR';
    select per_id into v_per_abogado from comun_seguridad.seg_perfil where per_clave = 'ABOGADO';

    if v_per_cliente is not null then
      insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
      values (v_mem_id, v_per_cliente)
      on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
    end if;
    if v_per_abogado is not null then
      insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
      values (v_mem_id, v_per_abogado)
      on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
    end if;
    if v_per_operador is not null then
      insert into comun_seguridad.seg_membresia_perfil (mpe_membresia_id, mpe_perfil_id)
      values (v_mem_id, v_per_operador)
      on conflict (mpe_membresia_id, mpe_perfil_id) do nothing;
    end if;

    update comun_seguridad.seg_membresia
       set mem_negocio = 'tranqi',
           mem_rol = 'ABOGADO',
           mem_estado = 'ACTIVO',
           mem_actualizado_en = now()
     where mem_id = v_mem_id;
  end if;
end
$$;
