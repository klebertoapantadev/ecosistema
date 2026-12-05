-- ==============================================================================
-- Migración: 20261205000002_hardening_seguridad_integral_produccion.sql
-- Módulos: comun_seguridad, comun_comercio, comun_notificacion, comun_reclutamiento,
--          comun_agenda, comun_tareas, tranqui_legal, storage, public
-- Propósito: Endurecimiento integral de seguridad de base de datos previo a
--            paso a producción (auditoría 2026-12-05 sobre 132 tablas, 5 vistas
--            y 358 funciones):
--   1. Cerrar escritura anónima/sin RLS en vistas public.com_categoria,
--      public.com_producto y public.com_variante (REVOKE + security_invoker).
--   2. Corregir escalamiento horizontal por seg_fn_es_miembro_negocio (que
--      incluía a clientes finales) en comun_notificacion, comun_reclutamiento,
--      tranqui_legal.trq_contacto_empresa y seg_fn_monitoreo_notificaciones.
--   3. Cerrar fuga de PII (USING true) en com_beneficiario_empresa y
--      com_convenio_empresa.
--   4. Revocar permiso EXECUTE implícito a PUBLIC/anon en funciones internas
--      (cron comun_tareas, com_fn_devolver_derecho, com_fn_sincronizar_ventas_a_ordenes_taller,
--      trq_fn_crear_carpetas_estandar_caso, not_fn_notificar_staff).
--   5. Endurecer RPCs administrativas SECURITY DEFINER de catálogo, campañas,
--      convenios B2B, compliance, agenda, derechos, suscripciones, push VAPID,
--      CRM y reserva de citas (validación de pago real, pertenencia de cuenta,
--      aislamiento multi-negocio y SET search_path = '').
--   6. Agregar triggers de auditoría obligatorios (AGENTS.md Regla 2) en las
--      4 tablas de negocio que carecían de aud_fn_auditar_tabla().
--   7. Restringir escritura/borrado en Storage (catalogo y prefijos internos
--      de comun-publico) exclusivamente a personal staff autorizado.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. HELPERS DE AUTORIZACIÓN CENTRALIZADOS
-- ------------------------------------------------------------------------------

-- Determina de forma confiable si la invocación actual corresponde a
-- service_role (PostgREST con JWT service_role o API key secreta sb_secret_*)
-- o a ejecución directa de superusuario (migraciones, SQL Editor, pg_cron).
-- Nunca devuelve true para PostgREST anon ni authenticated.
create or replace function comun_seguridad.seg_fn_es_contexto_servicio()
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_jwt_role text;
  v_claims_raw text;
  v_claims jsonb;
  v_role_setting text;
begin
  v_jwt_role := nullif(current_setting('request.jwt.claim.role', true), '');
  if v_jwt_role is null then
    v_claims_raw := nullif(current_setting('request.jwt.claims', true), '');
    if v_claims_raw is not null then
      begin
        v_claims := v_claims_raw::jsonb;
        v_jwt_role := nullif(v_claims ->> 'role', '');
      exception when others then
        v_jwt_role := null;
      end;
    end if;
  end if;

  if v_jwt_role = 'service_role' then
    return true;
  end if;

  if v_jwt_role is not null then
    return false;
  end if;

  v_role_setting := coalesce(nullif(current_setting('role', true), ''), 'none');
  if v_role_setting = 'service_role' then
    return true;
  end if;

  if session_user in ('postgres', 'supabase_admin')
     and v_role_setting in ('none', 'postgres', 'supabase_admin') then
    return true;
  end if;

  return false;
end;
$$;

revoke all on function comun_seguridad.seg_fn_es_contexto_servicio() from public;
grant execute on function comun_seguridad.seg_fn_es_contexto_servicio() to anon, authenticated, service_role;

-- Determina si el usuario actual es staff (operativo/admin/superadmin) en algún
-- negocio del ecosistema. Útil para políticas de Storage con prefijos compartidos.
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
          or lower(btrim(coalesce(u.usu_correo, ''))) in (
            'tinkay.uio@gmail.com',
            'kleber.toapanta.ch@gmail.com'
          )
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

-- Determina si el usuario actual puede gestionar un convenio corporativo B2B
-- (service_role, staff/admin del negocio dueño del convenio, o administrador
-- activo de esa empresa en com_convenio_administrador).
create or replace function comun_comercio.com_fn_es_gestor_convenio(p_convenio_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text;
begin
  if comun_seguridad.seg_fn_es_contexto_servicio() then
    return true;
  end if;

  if p_convenio_id is null or auth.uid() is null then
    return false;
  end if;

  select cve_negocio into v_negocio
  from comun_comercio.com_convenio_empresa
  where cve_id = p_convenio_id;

  if v_negocio is null then
    return false;
  end if;

  if comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return true;
  end if;

  return exists (
    select 1
    from comun_comercio.com_convenio_administrador a
    where a.cva_convenio_id = p_convenio_id
      and a.cva_usuario_id = auth.uid()
      and a.cva_activo = true
      and a.cva_eliminado_en is null
  );
end;
$$;

revoke all on function comun_comercio.com_fn_es_gestor_convenio(uuid) from public;
grant execute on function comun_comercio.com_fn_es_gestor_convenio(uuid) to authenticated, service_role;


-- ------------------------------------------------------------------------------
-- BLOQUE 1: VISTAS PÚBLICAS DE CATÁLOGO (SOLO LECTURA + security_invoker = true)
-- ------------------------------------------------------------------------------
-- 20260906000004 concedió INSERT, UPDATE, DELETE a anon/authenticated sobre estas
-- vistas sin security_invoker, y migraciones posteriores solo ejecutaron GRANT SELECT
-- sin revocar los privilegios de escritura heredados.
revoke all on public.com_categoria from public, anon, authenticated;
revoke all on public.com_producto from public, anon, authenticated;
revoke all on public.com_variante from public, anon, authenticated;

create or replace view public.com_categoria
  with (security_invoker = true, security_barrier = true) as
  select * from comun_comercio.com_categoria;

create or replace view public.com_producto
  with (security_invoker = true, security_barrier = true) as
  select * from comun_comercio.com_producto;

create or replace view public.com_variante
  with (security_invoker = true, security_barrier = true) as
  select * from comun_comercio.com_variante;

grant select on public.com_categoria to anon, authenticated, service_role;
grant select on public.com_producto to anon, authenticated, service_role;
grant select on public.com_variante to anon, authenticated, service_role;


-- ------------------------------------------------------------------------------
-- BLOQUE 2: CORRECCIÓN DE ESCALAMIENTO HORIZONTAL Y FUGAS DE PII EN RLS
-- ------------------------------------------------------------------------------

-- 2.1 comun_notificacion.not_campana (solo staff/admin del negocio, no CLIENTE)
drop policy if exists not_campana_select_miembros on comun_notificacion.not_campana;
create policy not_campana_select_miembros on comun_notificacion.not_campana
  for select to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(cmp_negocio)
  );

drop policy if exists not_campana_insert_admin on comun_notificacion.not_campana;
create policy not_campana_insert_admin on comun_notificacion.not_campana
  for insert to authenticated
  with check (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(cmp_negocio)
  );

-- 2.2 comun_notificacion.not_registro (usuario propio o staff/admin, nunca otro CLIENTE)
drop policy if exists not_registro_select_propio on comun_notificacion.not_registro;
drop policy if exists not_registro_select_admin on comun_notificacion.not_registro;
create policy not_registro_select_admin on comun_notificacion.not_registro
  for select to authenticated
  using (
    not_usuario_id = auth.uid()
    or comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(not_negocio)
  );

drop policy if exists not_registro_update_propio on comun_notificacion.not_registro;
drop policy if exists not_registro_update_admin on comun_notificacion.not_registro;
create policy not_registro_update_admin on comun_notificacion.not_registro
  for update to authenticated
  using (
    not_usuario_id = auth.uid()
    or comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(not_negocio)
  )
  with check (
    not_usuario_id = auth.uid()
    or comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(not_negocio)
  );

drop policy if exists not_registro_insert_admin on comun_notificacion.not_registro;
create policy not_registro_insert_admin on comun_notificacion.not_registro
  for insert to authenticated
  with check (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(not_negocio)
  );

-- 2.3 comun_notificacion.not_fn_emitir_campana (solo staff/admin + search_path = '')
create or replace function comun_notificacion.not_fn_emitir_campana(
  p_negocio varchar,
  p_tipo_audiencia varchar,
  p_roles_jsonb jsonb,
  p_usuarios_jsonb jsonb,
  p_canales_jsonb jsonb,
  p_asunto text,
  p_cuerpo_html text,
  p_cuerpo_markdown text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campana_id uuid;
  v_emisor_id uuid;
  v_target_usuario_id uuid;
  v_enviados_count int := 0;
begin
  v_emisor_id := auth.uid();

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(p_negocio) then
    raise exception 'Acceso denegado: Se requiere rol operativo o administrador en % para emitir campañas', p_negocio
      using errcode = '42501';
  end if;

  insert into comun_notificacion.not_campana (
    cmp_negocio, cmp_emisor_id, cmp_tipo_audiencia, cmp_roles_jsonb,
    cmp_usuarios_jsonb, cmp_canales_jsonb, cmp_asunto, cmp_cuerpo_html, cmp_cuerpo_markdown
  ) values (
    p_negocio, v_emisor_id, p_tipo_audiencia, p_roles_jsonb,
    p_usuarios_jsonb, p_canales_jsonb, p_asunto, p_cuerpo_html, p_cuerpo_markdown
  ) returning cmp_id into v_campana_id;

  for v_target_usuario_id in
    select distinct m.mem_usuario_id
    from comun_seguridad.seg_membresia m
    where m.mem_negocio = p_negocio
      and m.mem_estado = 'ACTIVO'
      and (
        p_tipo_audiencia = 'TODOS'
        or (p_tipo_audiencia = 'POR_ROL' and exists (
              select 1
              from comun_seguridad.seg_membresia_perfil mp
              join comun_seguridad.seg_perfil pf on pf.per_id = mp.mpe_perfil_id
              where mp.mpe_membresia_id = m.mem_id
                and upper(pf.per_clave) = any(array(
                      select upper(x) from jsonb_array_elements_text(p_roles_jsonb) as x))))
        or (p_tipo_audiencia = 'POR_USUARIOS' and m.mem_usuario_id::text = any(array(select jsonb_array_elements_text(p_usuarios_jsonb))))
      )
  loop
    if not exists (
      select 1 from comun_seguridad.seg_preferencia_notificacion
      where pfn_usuario_id = v_target_usuario_id
        and pfn_negocio = p_negocio
        and pfn_silenciado_hasta > now()
    ) then
      insert into comun_notificacion.not_registro (
        not_campana_id, not_usuario_id, not_negocio, not_canal, not_titulo, not_contenido_html
      ) values (
        v_campana_id, v_target_usuario_id, p_negocio, 'IN_APP', p_asunto, p_cuerpo_html
      );
      v_enviados_count := v_enviados_count + 1;
    end if;
  end loop;

  update comun_notificacion.not_campana
  set cmp_metricas_jsonb = jsonb_build_object(
    'total_enviados', v_enviados_count,
    'total_leidos', 0,
    'total_fallidos', 0
  )
  where cmp_id = v_campana_id;

  return v_campana_id;
end;
$$;

revoke all on function comun_notificacion.not_fn_emitir_campana(varchar, varchar, jsonb, jsonb, jsonb, text, text, text) from public, anon;
grant execute on function comun_notificacion.not_fn_emitir_campana(varchar, varchar, jsonb, jsonb, jsonb, text, text, text) to authenticated, service_role;

-- 2.4 comun_seguridad.seg_fn_monitoreo_notificaciones (solo staff/admin/superadmin)
create or replace function comun_seguridad.seg_fn_monitoreo_notificaciones(
  p_negocio text default 'TRANQ',
  p_usuario_id uuid default null
)
returns table (
  not_id uuid,
  usuario_id uuid,
  usuario_nombre text,
  usuario_correo text,
  emisor_id uuid,
  emisor_nombre text,
  emisor_correo text,
  emisor_tipo text,
  not_negocio varchar,
  not_canal varchar,
  not_titulo text,
  not_contenido_html text,
  not_url_accion text,
  not_leido_en timestamptz,
  not_pospuesta_hasta text,
  not_pospuesta_horas integer,
  not_eliminada boolean,
  not_eliminada_en text,
  not_creado_en timestamptz,
  not_detalles jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_es_autorizado boolean;
begin
  v_es_autorizado :=
    comun_seguridad.seg_fn_es_contexto_servicio()
    or comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(coalesce(p_negocio, 'TRANQ'));

  if not v_es_autorizado then
    raise exception 'Acceso denegado: Se requiere rol operativo, Administrador o SuperAdmin para auditar notificaciones.'
      using errcode = '42501';
  end if;

  return query
  select
    r.not_id,
    r.not_usuario_id as usuario_id,
    coalesce(trim(concat(u_dest.usu_nombres, ' ', u_dest.usu_apellidos)), u_dest.usu_correo, 'Usuario') as usuario_nombre,
    coalesce(u_dest.usu_correo, '—') as usuario_correo,
    coalesce(
      (r.not_detalles->'emisor'->>'id')::uuid,
      c.cmp_emisor_id,
      null
    ) as emisor_id,
    coalesce(
      r.not_detalles->'emisor'->>'nombre',
      trim(concat(u_emisor.usu_nombres, ' ', u_emisor.usu_apellidos)),
      u_emisor.usu_correo,
      'Sistema ' || p_negocio
    ) as emisor_nombre,
    coalesce(
      r.not_detalles->'emisor'->>'correo',
      u_emisor.usu_correo,
      'notificaciones@' || lower(p_negocio) || '24.com'
    ) as emisor_correo,
    coalesce(
      r.not_detalles->'emisor'->>'tipo',
      case when c.cmp_emisor_id is not null then 'ADMINISTRADOR' else 'SISTEMA' end
    ) as emisor_tipo,
    r.not_negocio,
    r.not_canal,
    r.not_titulo,
    r.not_contenido_html,
    r.not_url_accion,
    r.not_leido_en,
    r.not_detalles->>'pospuesta_hasta' as not_pospuesta_hasta,
    (r.not_detalles->>'pospuesta_horas')::integer as not_pospuesta_horas,
    coalesce((r.not_detalles->>'eliminada')::boolean, false) as not_eliminada,
    r.not_detalles->>'eliminada_en' as not_eliminada_en,
    r.not_creado_en,
    r.not_detalles
  from comun_notificacion.not_registro r
  left join comun_seguridad.seg_usuario u_dest on u_dest.usu_id = r.not_usuario_id
  left join comun_notificacion.not_campana c on c.cmp_id = r.not_campana_id
  left join comun_seguridad.seg_usuario u_emisor on u_emisor.usu_id = c.cmp_emisor_id
  where
    (p_negocio is null or r.not_negocio ilike p_negocio or r.not_negocio ilike concat(p_negocio, '%'))
    and (
      p_usuario_id is null
      or r.not_usuario_id = p_usuario_id
      or (r.not_detalles->'emisor'->>'id')::uuid = p_usuario_id
      or c.cmp_emisor_id = p_usuario_id
    )
  order by r.not_creado_en desc
  limit 500;
end;
$$;

revoke all on function comun_seguridad.seg_fn_monitoreo_notificaciones(text, uuid) from public, anon;
grant execute on function comun_seguridad.seg_fn_monitoreo_notificaciones(text, uuid) to authenticated, service_role;

-- 2.5 comun_reclutamiento.rec_vacante & rec_postulacion (proteger CVs y LOPDP de postulantes)
drop policy if exists rec_vacante_select_admin on comun_reclutamiento.rec_vacante;
create policy rec_vacante_select_admin on comun_reclutamiento.rec_vacante
  for select to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(vac_negocio)
  );

drop policy if exists rec_vacante_insert_admin on comun_reclutamiento.rec_vacante;
create policy rec_vacante_insert_admin on comun_reclutamiento.rec_vacante
  for insert to authenticated
  with check (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(vac_negocio)
  );

drop policy if exists rec_vacante_update_admin on comun_reclutamiento.rec_vacante;
create policy rec_vacante_update_admin on comun_reclutamiento.rec_vacante
  for update to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(vac_negocio)
  )
  with check (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(vac_negocio)
  );

drop policy if exists rec_postulacion_select_admin on comun_reclutamiento.rec_postulacion;
create policy rec_postulacion_select_admin on comun_reclutamiento.rec_postulacion
  for select to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(pos_negocio)
  );

drop policy if exists rec_postulacion_update_admin on comun_reclutamiento.rec_postulacion;
create policy rec_postulacion_update_admin on comun_reclutamiento.rec_postulacion
  for update to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(pos_negocio)
  )
  with check (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(pos_negocio)
  );

-- 2.6 tranqui_legal.trq_contacto_empresa (leads B2B solo visibles/editables para staff Tranqi)
drop policy if exists trq_contacto_empresa_select_staff on tranqui_legal.trq_contacto_empresa;
create policy trq_contacto_empresa_select_staff on tranqui_legal.trq_contacto_empresa
  for select to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio('tranqi')
  );

drop policy if exists trq_contacto_empresa_update_staff on tranqui_legal.trq_contacto_empresa;
create policy trq_contacto_empresa_update_staff on tranqui_legal.trq_contacto_empresa
  for update to authenticated
  using (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio('tranqi')
  )
  with check (
    comun_seguridad.seg_fn_es_superadmin()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio('tranqi')
  );

-- 2.7 com_beneficiario_empresa y com_convenio_empresa (eliminar USING (true) sobre nómina/contratos B2B)
revoke select on comun_comercio.com_beneficiario_empresa from anon;
revoke select on comun_comercio.com_convenio_empresa from anon;

drop policy if exists com_beneficiario_lectura_autenticada on comun_comercio.com_beneficiario_empresa;
create policy com_beneficiario_lectura_autenticada on comun_comercio.com_beneficiario_empresa
  for select to authenticated
  using (
    bnf_usuario_vinculado_id = auth.uid()
    or comun_comercio.com_fn_es_gestor_convenio(bnf_convenio_id)
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(bnf_negocio)
  );

drop policy if exists com_convenio_lectura_autenticada on comun_comercio.com_convenio_empresa;
create policy com_convenio_lectura_autenticada on comun_comercio.com_convenio_empresa
  for select to authenticated
  using (
    comun_seguridad.seg_fn_es_operador_o_admin_negocio(cve_negocio)
    or comun_comercio.com_fn_es_gestor_convenio(cve_id)
    or exists (
      select 1
      from comun_comercio.com_beneficiario_empresa b
      where b.bnf_convenio_id = com_convenio_empresa.cve_id
        and b.bnf_usuario_vinculado_id = auth.uid()
        and b.bnf_eliminado_en is null
    )
  );

-- Eliminar auto-recursión RLS en com_convenio_administrador usando helper SECURITY DEFINER
drop policy if exists pol_convenio_admin_select on comun_comercio.com_convenio_administrador;
create policy pol_convenio_admin_select on comun_comercio.com_convenio_administrador
  for select to authenticated
  using (
    cva_usuario_id = auth.uid()
    or comun_comercio.com_fn_es_gestor_convenio(cva_convenio_id)
  );


-- ------------------------------------------------------------------------------
-- BLOQUE 3: REVOCACIÓN DE EXECUTE IMPLÍCITO A PUBLIC/ANON EN FUNCIONES INTERNAS
-- ------------------------------------------------------------------------------
do $$
declare
  v_sig text;
  v_internas text[] := array[
    'comun_tareas.tar_fn_despachar()',
    'comun_tareas.tar_fn_despachar(text)',
    'comun_tareas.tar_fn_recordatorios_cita()',
    'comun_tareas.tar_fn_reactivar_pospuestas()',
    'comun_tareas.tar_fn_alertas_caducidad_documento()',
    'comun_tareas.tar_fn_expirar_bonos()',
    'comun_tareas.tar_fn_podar_bitacora()',
    'comun_comercio.com_fn_devolver_derecho(uuid)',
    'comun_comercio.com_fn_sincronizar_ventas_a_ordenes_taller(text)',
    'tranqui_legal.trq_fn_crear_carpetas_estandar_caso(uuid)'
  ];
begin
  foreach v_sig in array v_internas loop
    if to_regprocedure(v_sig) is not null then
      execute format('revoke all on function %s from public, anon, authenticated', v_sig);
      execute format('grant execute on function %s to service_role', v_sig);
    end if;
  end loop;
end $$;

-- 3.1 comun_notificacion.not_fn_notificar_staff (prohibir llamadas anónimas)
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
  if not comun_seguridad.seg_fn_es_contexto_servicio() and auth.uid() is null then
    raise exception 'No autorizado: sesión requerida para emitir notificaciones al staff'
      using errcode = '42501';
  end if;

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
      (r.usu_id, p_negocio, 'IN_APP', left(coalesce(p_titulo, ''), 300), coalesce(p_contenido_html, ''), left(coalesce(p_url_accion, '/panel'), 300), now()),
      (r.usu_id, p_negocio, 'PUSH', left(coalesce(p_titulo, ''), 300), coalesce(p_contenido_html, ''), left(coalesce(p_url_accion, '/panel'), 300), now());
    v_contador := v_contador + 1;
  end loop;

  return v_contador;
end;
$$;

revoke all on function comun_notificacion.not_fn_notificar_staff(text, text, text, text, uuid) from public, anon;
grant execute on function comun_notificacion.not_fn_notificar_staff(text, text, text, text, uuid) to authenticated, service_role;

-- 3.2 comun_comercio.com_fn_push_asegurar_claves_vapid (escritura en Vault solo staff o service_role)
create or replace function comun_comercio.com_fn_push_asegurar_claves_vapid(
  p_negocio text,
  p_public_key_propuesta text default null,
  p_private_key_propuesta text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_cfg comun_configuracion.cfg_negocio;
  v_pub text;
  v_sec_id uuid;
begin
  select * into v_cfg
  from comun_configuracion.cfg_negocio
  where cfg_negocio = v_negocio
  limit 1;

  v_pub := nullif(btrim(coalesce(v_cfg.cfg_detalle_configuracion->>'vapid_public_key', '')), '');

  if v_pub is not null and v_cfg.cfg_vapid_secreto_id is not null then
    return jsonb_build_object('ok', true, 'publicKey', v_pub);
  end if;

  if nullif(btrim(coalesce(p_public_key_propuesta, '')), '') is null
     or nullif(btrim(coalesce(p_private_key_propuesta, '')), '') is null then
    return jsonb_build_object('ok', false, 'requiereGenerar', true);
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para registrar claves VAPID.');
  end if;

  if v_cfg.cfg_id is null then
    insert into comun_configuracion.cfg_negocio (cfg_negocio, cfg_nombre_comercial)
    values (v_negocio, initcap(v_negocio))
    on conflict (cfg_negocio) do nothing;

    select * into v_cfg
    from comun_configuracion.cfg_negocio
    where cfg_negocio = v_negocio
    limit 1;
  end if;

  v_sec_id := comun_configuracion.cfg_fn_upsert_vault_secreto(
    v_cfg.cfg_vapid_secreto_id,
    btrim(p_private_key_propuesta),
    'webpush_vapid_priv_' || v_negocio,
    'Clave privada VAPID Web Push del negocio ' || v_negocio
  );

  update comun_configuracion.cfg_negocio
     set cfg_vapid_secreto_id = v_sec_id,
         cfg_detalle_configuracion = coalesce(cfg_detalle_configuracion, '{}'::jsonb) || jsonb_build_object(
           'vapid_public_key', btrim(p_public_key_propuesta)
         ),
         cfg_actualizado_en = now()
   where cfg_id = v_cfg.cfg_id;

  return jsonb_build_object('ok', true, 'publicKey', btrim(p_public_key_propuesta));
end;
$$;

revoke all on function comun_comercio.com_fn_push_asegurar_claves_vapid(text, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_push_asegurar_claves_vapid(text, text, text) to authenticated, service_role;

-- 3.3 comun_comercio.com_fn_push_desactivar_suscripcion (evitar que anon o terceros desactiven push ajenos)
create or replace function comun_comercio.com_fn_push_desactivar_suscripcion(
  p_negocio text,
  p_endpoint text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
begin
  if comun_seguridad.seg_fn_es_contexto_servicio()
     or comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    update comun_seguridad.seg_push_suscripcion
       set psu_activo = false,
           psu_eliminado_en = now(),
           psu_actualizado_en = now()
     where psu_negocio = v_negocio
       and psu_endpoint = btrim(coalesce(p_endpoint, ''));
  elsif auth.uid() is not null then
    update comun_seguridad.seg_push_suscripcion
       set psu_activo = false,
           psu_eliminado_en = now(),
           psu_actualizado_en = now()
     where psu_negocio = v_negocio
       and psu_endpoint = btrim(coalesce(p_endpoint, ''))
       and psu_usuario_id = auth.uid();
  else
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

revoke all on function comun_comercio.com_fn_push_desactivar_suscripcion(text, text) from public, anon;
grant execute on function comun_comercio.com_fn_push_desactivar_suscripcion(text, text) to authenticated, service_role;


-- ------------------------------------------------------------------------------
-- BLOQUE 4: ENDURECIMIENTO DE RPCs ADMINISTRATIVAS Y TRANSACCIONALES
-- ------------------------------------------------------------------------------

-- 4.1 Catálogo: com_fn_guardar_categoria_catalogo (+ wrapper public)
create or replace function comun_comercio.com_fn_guardar_categoria_catalogo(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ctg_id uuid;
  v_ctg_id_raw text;
  v_negocio text;
  v_negocio_existente text;
  v_nombre text;
  v_slug text;
  v_descripcion text;
  v_tipo text;
  v_orden int;
  v_detalle_cat jsonb;
  v_resultado jsonb;
begin
  v_negocio := coalesce(lower(trim(p_datos->>'negocio')), 'tranqi');

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para administrar categorías de este negocio.');
  end if;

  v_nombre := trim(p_datos->>'nombre');
  v_slug := trim(p_datos->>'slug');
  v_descripcion := coalesce(p_datos->>'descripcion', '');
  v_tipo := coalesce(p_datos->>'tipo', 'FORMATO');
  v_orden := coalesce((p_datos->>'orden')::int, 10);
  v_detalle_cat := coalesce(p_datos->'detalle_categoria', '{}'::jsonb);

  if v_nombre is null or v_nombre = '' then
    return jsonb_build_object('ok', false, 'error', 'El nombre de la categoría es obligatorio');
  end if;

  if v_slug is null or v_slug = '' then
    v_slug := lower(regexp_replace(v_nombre, '[^a-zA-Z0-9]+', '-', 'g'));
    v_slug := trim(both '-' from v_slug);
  end if;

  v_ctg_id_raw := p_datos->>'ctg_id';
  if v_ctg_id_raw is not null and v_ctg_id_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_ctg_id := v_ctg_id_raw::uuid;
    select ctg_negocio into v_negocio_existente
    from comun_comercio.com_categoria
    where ctg_id = v_ctg_id;

    if v_negocio_existente is not null
       and not comun_seguridad.seg_fn_es_contexto_servicio()
       and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio_existente) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado para modificar categorías de otro negocio.');
    end if;
  end if;

  if v_ctg_id is not null then
    update comun_comercio.com_categoria
    set
      ctg_nombre = v_nombre,
      ctg_slug = v_slug,
      ctg_descripcion = v_descripcion,
      ctg_tipo = v_tipo,
      ctg_orden = v_orden,
      ctg_activo = true,
      ctg_detalle_categoria = v_detalle_cat,
      ctg_actualizado_en = now()
    where ctg_id = v_ctg_id
      and lower(ctg_negocio) = lower(coalesce(v_negocio_existente, v_negocio));
  end if;

  if v_ctg_id is null or not found then
    insert into comun_comercio.com_categoria (
      ctg_negocio, ctg_nombre, ctg_slug, ctg_descripcion, ctg_tipo,
      ctg_orden, ctg_activo, ctg_detalle_categoria, ctg_actualizado_en
    ) values (
      v_negocio, v_nombre, v_slug, v_descripcion, v_tipo,
      v_orden, true, v_detalle_cat, now()
    )
    on conflict (ctg_negocio, ctg_slug) do update
    set
      ctg_nombre = excluded.ctg_nombre,
      ctg_descripcion = excluded.ctg_descripcion,
      ctg_tipo = excluded.ctg_tipo,
      ctg_orden = excluded.ctg_orden,
      ctg_activo = true,
      ctg_detalle_categoria = excluded.ctg_detalle_categoria,
      ctg_actualizado_en = now()
    returning ctg_id into v_ctg_id;
  end if;

  select jsonb_build_object(
    'ok', true,
    'categoria', jsonb_build_object(
      'ctg_id', c.ctg_id,
      'ctg_negocio', c.ctg_negocio,
      'ctg_nombre', c.ctg_nombre,
      'ctg_slug', c.ctg_slug,
      'ctg_descripcion', c.ctg_descripcion,
      'ctg_tipo', c.ctg_tipo,
      'ctg_orden', c.ctg_orden,
      'ctg_activo', c.ctg_activo,
      'ctg_detalle_categoria', c.ctg_detalle_categoria
    )
  ) into v_resultado
  from comun_comercio.com_categoria c
  where c.ctg_id = v_ctg_id;

  return v_resultado;
exception when others then
  return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

revoke all on function comun_comercio.com_fn_guardar_categoria_catalogo(jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_categoria_catalogo(jsonb) to authenticated, service_role;

create or replace function public.com_fn_guardar_categoria_catalogo(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return comun_comercio.com_fn_guardar_categoria_catalogo(p_datos);
end;
$$;

revoke all on function public.com_fn_guardar_categoria_catalogo(jsonb) from public, anon;
grant execute on function public.com_fn_guardar_categoria_catalogo(jsonb) to authenticated, service_role;

-- 4.2 Catálogo: com_fn_actualizar_canales_producto (+ wrapper public)
create or replace function comun_comercio.com_fn_actualizar_canales_producto(
  p_pro_id uuid,
  p_canales jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_detalle jsonb;
  v_negocio text;
begin
  select coalesce(pro_detalle_producto, '{}'::jsonb), pro_negocio
  into v_detalle, v_negocio
  from comun_comercio.com_producto
  where pro_id = p_pro_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Producto no encontrado');
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para editar canales de este producto.');
  end if;

  v_detalle := jsonb_set(v_detalle, '{canales_visibilidad}', coalesce(p_canales, '[]'::jsonb), true);
  v_detalle := jsonb_set(v_detalle, '{editado_en}', to_jsonb(now()::text), true);

  update comun_comercio.com_producto
  set
    pro_detalle_producto = v_detalle,
    pro_actualizado_en = now()
  where pro_id = p_pro_id;

  return jsonb_build_object('ok', true, 'canales', p_canales);
end;
$$;

revoke all on function comun_comercio.com_fn_actualizar_canales_producto(uuid, jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_actualizar_canales_producto(uuid, jsonb) to authenticated, service_role;

create or replace function public.com_fn_actualizar_canales_producto(p_pro_id uuid, p_canales jsonb)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select comun_comercio.com_fn_actualizar_canales_producto(p_pro_id, p_canales);
$$;

revoke all on function public.com_fn_actualizar_canales_producto(uuid, jsonb) from public, anon;
grant execute on function public.com_fn_actualizar_canales_producto(uuid, jsonb) to authenticated, service_role;

-- 4.3 Catálogo: com_fn_eliminar_categoria_catalogo (+ wrapper public)
create or replace function comun_comercio.com_fn_eliminar_categoria_catalogo(
  p_categoria_id text,
  p_negocio text default 'tinkay'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := coalesce(lower(trim(p_negocio)), 'tinkay');
  v_ctg_id uuid;
  v_cat_record record;
  v_conteo_principales int := 0;
  v_conteo_hijas int := 0;
  v_total_en_uso int := 0;
  v_nombres_ejemplo text[];
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar categorías de este negocio.');
  end if;

  if p_categoria_id is null or trim(p_categoria_id) = '' then
    return jsonb_build_object('ok', false, 'error', 'El identificador de la categoría es obligatorio.');
  end if;

  if p_categoria_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v_cat_record
    from comun_comercio.com_categoria
    where ctg_id = p_categoria_id::uuid
      and ctg_eliminado_en is null;
  else
    select * into v_cat_record
    from comun_comercio.com_categoria
    where (ctg_slug = trim(p_categoria_id) or ctg_id::text = trim(p_categoria_id))
      and ctg_negocio = v_negocio
      and ctg_eliminado_en is null
    limit 1;
  end if;

  if v_cat_record is null or v_cat_record.ctg_id is null then
    return jsonb_build_object(
      'ok', true,
      'en_uso', false,
      'mensaje', 'La categoría no existe en la base de datos o ya ha sido eliminada previamente.'
    );
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_cat_record.ctg_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar categorías de otro negocio.');
  end if;

  v_ctg_id := v_cat_record.ctg_id;

  select count(distinct p.pro_id), array_agg(distinct p.pro_nombre) filter (where p.pro_nombre is not null)
  into v_conteo_principales, v_nombres_ejemplo
  from comun_comercio.com_producto p
  where (
    p.pro_categoria_principal_id = v_ctg_id
    or (p.pro_detalle_producto->>'categoria_id') = v_ctg_id::text
    or (p.pro_categoria_principal_id is null and exists (
      select 1 from comun_comercio.com_producto_categoria pc
      where pc.pct_producto_id = p.pro_id
        and pc.pct_categoria_id = v_ctg_id
        and pc.pct_es_principal = true
        and pc.pct_eliminado_en is null
    ))
  )
  and p.pro_eliminado_en is null
  and p.pro_activo = true;

  select count(*)
  into v_conteo_hijas
  from comun_comercio.com_categoria
  where ctg_padre_id = v_ctg_id
    and ctg_eliminado_en is null
    and ctg_activo = true;

  v_total_en_uso := coalesce(v_conteo_principales, 0);

  if v_total_en_uso > 0 or coalesce(v_conteo_hijas, 0) > 0 then
    return jsonb_build_object(
      'ok', false,
      'en_uso', true,
      'conteo_productos', v_total_en_uso,
      'conteo_subcategorias', coalesce(v_conteo_hijas, 0),
      'ejemplos_productos', coalesce(v_nombres_ejemplo[1:3], array[]::text[]),
      'categoria_nombre', v_cat_record.ctg_nombre,
      'error', 'No se puede eliminar la categoría "' || v_cat_record.ctg_nombre ||
               '" porque está asignada como categoría principal a ' || v_total_en_uso ||
               ' producto(s)' ||
               case when array_length(v_nombres_ejemplo, 1) > 0
                    then ' (ej. "' || array_to_string(v_nombres_ejemplo[1:2], '", "') || '")'
                    else '' end ||
               '. Reasigna o retira los productos asociados antes de eliminarla.'
    );
  end if;

  delete from comun_comercio.com_producto_categoria
  where pct_categoria_id = v_ctg_id;

  update comun_comercio.com_producto
  set pro_detalle_producto = pro_detalle_producto - 'categoria_id' - 'categoria_slug'
  where (pro_detalle_producto->>'categoria_id') = v_ctg_id::text
     or (pro_detalle_producto->>'categoria_slug') = v_cat_record.ctg_slug;

  update comun_comercio.com_categoria
  set
    ctg_activo = false,
    ctg_eliminado_en = now(),
    ctg_actualizado_en = now()
  where ctg_id = v_ctg_id;

  begin
    delete from comun_comercio.com_categoria
    where ctg_id = v_ctg_id;
  exception when foreign_key_violation then
    null;
  end;

  return jsonb_build_object(
    'ok', true,
    'en_uso', false,
    'categoria_id', v_ctg_id,
    'categoria_nombre', v_cat_record.ctg_nombre,
    'mensaje', 'Categoría "' || v_cat_record.ctg_nombre || '" eliminada exitosamente.'
  );
exception when others then
  return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_categoria_catalogo(text, text) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_categoria_catalogo(text, text) to authenticated, service_role;

create or replace function public.com_fn_eliminar_categoria_catalogo(
  p_categoria_id text,
  p_negocio text default 'tinkay'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return comun_comercio.com_fn_eliminar_categoria_catalogo(p_categoria_id, p_negocio);
end;
$$;

revoke all on function public.com_fn_eliminar_categoria_catalogo(text, text) from public, anon;
grant execute on function public.com_fn_eliminar_categoria_catalogo(text, text) to authenticated, service_role;

-- 4.4 Catálogo: com_fn_eliminar_variante_catalogo (+ wrapper public, search_path = '')
create or replace function comun_comercio.com_fn_eliminar_variante_catalogo(
  p_var_id uuid,
  p_pro_id uuid default null,
  p_negocio text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int := 0;
  v_eliminado_fisico boolean := false;
  v_var_negocio text;
begin
  if p_var_id is null then
    return jsonb_build_object('ok', false, 'error', 'Identificador de variante requerido');
  end if;

  select var_negocio into v_var_negocio
  from comun_comercio.com_variante
  where var_id = p_var_id;

  if v_var_negocio is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró la variante a eliminar');
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_var_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar variantes de este negocio.');
  end if;

  begin
    delete from comun_comercio.com_variante
    where var_id = p_var_id
      and (p_pro_id is null or var_producto_id = p_pro_id)
      and (p_negocio is null or var_negocio = p_negocio);
    get diagnostics v_count = row_count;
    v_eliminado_fisico := (v_count > 0);
  exception when foreign_key_violation then
    update comun_comercio.com_variante
    set var_activo = false,
        var_eliminado_en = now(),
        var_actualizado_en = now()
    where var_id = p_var_id
      and (p_pro_id is null or var_producto_id = p_pro_id)
      and (p_negocio is null or var_negocio = p_negocio);
    get diagnostics v_count = row_count;
    v_eliminado_fisico := false;
  end;

  if v_count = 0 then
    return jsonb_build_object('ok', false, 'error', 'No se encontró la variante a eliminar');
  end if;

  return jsonb_build_object(
    'ok', true,
    'var_id', p_var_id,
    'eliminado_fisico', v_eliminado_fisico,
    'mensaje', case when v_eliminado_fisico then 'Variante eliminada permanentemente' else 'Variante desactivada por historial de transacciones' end
  );
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_variante_catalogo(uuid, uuid, text) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_variante_catalogo(uuid, uuid, text) to authenticated, service_role;

create or replace function public.com_fn_eliminar_variante_catalogo(
  p_var_id uuid,
  p_pro_id uuid default null,
  p_negocio text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return comun_comercio.com_fn_eliminar_variante_catalogo(p_var_id, p_pro_id, p_negocio);
end;
$$;

revoke all on function public.com_fn_eliminar_variante_catalogo(uuid, uuid, text) from public, anon;
grant execute on function public.com_fn_eliminar_variante_catalogo(uuid, uuid, text) to authenticated, service_role;

-- 4.5 Catálogo: com_fn_guardar_producto_catalogo (+ wrapper public, combos + escalas + autorización)
create or replace function comun_comercio.com_fn_guardar_producto_catalogo(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pro_id uuid;
  v_negocio text;
  v_negocio_existente text;
  v_nombre text;
  v_slug text;
  v_descripcion text;
  v_categoria_id uuid;
  v_tipo text;
  v_destacado boolean;
  v_pro_activo boolean;
  v_detalle_prod jsonb;
  v_variantes jsonb;
  v_var jsonb;
  v_var_id uuid;
  v_var_id_raw text;
  v_var_sku text;
  v_var_nombre text;
  v_var_precio numeric(12, 4);
  v_var_precio_comp numeric(12, 4);
  v_var_tarifa_iva numeric(5, 2);
  v_var_impuesto text;
  v_var_tipo_oferta text;
  v_var_activo boolean;
  v_var_detalle jsonb;
  v_target_pro_id_raw text;
  v_skus_enviados text[] := array[]::text[];
  v_ids_enviados uuid[] := array[]::uuid[];
  v_es_combo boolean := false;
  v_combo_items jsonb := '[]'::jsonb;
  v_comp jsonb;
  v_comp_prod_id uuid;
  v_comp_var_id uuid;
  v_comp_prod_raw text;
  v_comp_var_raw text;
  v_comp_sku_raw text;
  v_comp_cant integer;
  v_comp_orden integer := 0;
begin
  v_target_pro_id_raw := p_datos->>'pro_id';
  v_negocio       := lower(trim(coalesce(p_datos->>'negocio', 'tranqi')));

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para administrar productos de este negocio.');
  end if;

  v_nombre        := trim(coalesce(p_datos->>'nombre', ''));
  v_slug          := trim(coalesce(p_datos->>'slug', ''));
  v_descripcion   := coalesce(p_datos->>'descripcion', '');
  v_tipo          := upper(coalesce(p_datos->>'tipo', 'FISICO'));
  v_destacado     := coalesce((p_datos->>'destacado')::boolean, false);
  v_pro_activo    := coalesce((p_datos->>'pro_activo')::boolean, true);
  v_detalle_prod  := coalesce(p_datos->'detalle_producto', '{}'::jsonb);
  v_variantes     := coalesce(p_datos->'variantes', '[]'::jsonb);

  if v_nombre = '' then
    return jsonb_build_object('ok', false, 'error', 'El nombre del producto es obligatorio');
  end if;

  if p_datos->>'categoria_id' is not null and (p_datos->>'categoria_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_categoria_id := (p_datos->>'categoria_id')::uuid;
  else
    v_categoria_id := null;
  end if;

  if v_target_pro_id_raw is not null and v_target_pro_id_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_pro_id := v_target_pro_id_raw::uuid;

    select pro_negocio into v_negocio_existente
    from comun_comercio.com_producto
    where pro_id = v_pro_id;

    if v_negocio_existente is not null
       and not comun_seguridad.seg_fn_es_contexto_servicio()
       and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio_existente) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado para modificar productos de otro negocio.');
    end if;

    update comun_comercio.com_producto
    set
      pro_nombre = v_nombre,
      pro_descripcion = v_descripcion,
      pro_tipo = v_tipo,
      pro_destacado = v_destacado,
      pro_categoria_principal_id = coalesce(v_categoria_id, pro_categoria_principal_id),
      pro_detalle_producto = v_detalle_prod,
      pro_activo = v_pro_activo,
      pro_actualizado_en = now()
    where pro_id = v_pro_id
      and lower(pro_negocio) = lower(coalesce(v_negocio_existente, v_negocio));
  else
    if v_slug = '' then
      v_slug := lower(regexp_replace(v_nombre, '[^a-zA-Z0-9]+', '-', 'g'));
      v_slug := trim(both '-' from v_slug);
      v_slug := v_negocio || '-' || v_slug;
    end if;

    insert into comun_comercio.com_producto (
      pro_negocio, pro_nombre, pro_slug, pro_descripcion, pro_tipo,
      pro_destacado, pro_categoria_principal_id, pro_activo, pro_detalle_producto
    ) values (
      v_negocio, v_nombre, v_slug, v_descripcion, v_tipo,
      v_destacado, v_categoria_id, v_pro_activo, v_detalle_prod
    )
    on conflict (pro_negocio, pro_slug) do update set
      pro_nombre = excluded.pro_nombre,
      pro_descripcion = excluded.pro_descripcion,
      pro_tipo = excluded.pro_tipo,
      pro_destacado = excluded.pro_destacado,
      pro_categoria_principal_id = coalesce(excluded.pro_categoria_principal_id, comun_comercio.com_producto.pro_categoria_principal_id),
      pro_detalle_producto = excluded.pro_detalle_producto,
      pro_activo = excluded.pro_activo,
      pro_actualizado_en = now()
    returning pro_id into v_pro_id;
  end if;

  for v_var in select * from jsonb_array_elements(v_variantes)
  loop
    v_var_id_raw := v_var->>'var_id';
    if v_var_id_raw is not null and v_var_id_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_var_id := v_var_id_raw::uuid;
      v_ids_enviados := array_append(v_ids_enviados, v_var_id);
    else
      v_var_id := null;
    end if;

    v_var_sku := trim(v_var->>'var_sku');
    if v_var_sku is null or v_var_sku = '' then
      v_var_sku := upper(substring(v_negocio from 1 for 3)) || '-VAR-' || to_char(now(), 'YYMMDDHH24MISSMS');
    end if;
    v_skus_enviados := array_append(v_skus_enviados, v_var_sku);

    v_var_nombre := coalesce(trim(v_var->>'var_nombre'), 'Variante');
    v_var_precio := coalesce((v_var->>'var_precio')::numeric, 0.0);

    if (v_var->>'var_precio_comparacion') is not null and (v_var->>'var_precio_comparacion') <> '' then
      v_var_precio_comp := (v_var->>'var_precio_comparacion')::numeric;
    else
      v_var_precio_comp := null;
    end if;

    v_var_tarifa_iva := coalesce((v_var->>'var_tarifa_iva_porcentaje')::numeric, 15.00);
    v_var_impuesto := coalesce(v_var->>'var_codigo_impuesto_sri', case when v_var_tarifa_iva > 0 then 'IVA_15' else 'IVA_0' end);
    v_var_tipo_oferta := coalesce(v_var->>'var_tipo_oferta', 'REGULAR');
    v_var_activo := coalesce((v_var->>'var_activo')::boolean, true);
    v_var_detalle := coalesce(v_var->'var_detalle_variante', '{}'::jsonb);

    if v_var_id is not null and exists (
      select 1 from comun_comercio.com_variante where var_id = v_var_id and lower(var_negocio) = lower(coalesce(v_negocio_existente, v_negocio))
    ) then
      update comun_comercio.com_variante
      set
        var_producto_id = v_pro_id,
        var_sku = v_var_sku,
        var_nombre = v_var_nombre,
        var_precio = v_var_precio,
        var_precio_comparacion = v_var_precio_comp,
        var_codigo_impuesto_sri = v_var_impuesto,
        var_tarifa_iva_porcentaje = v_var_tarifa_iva,
        var_tipo_oferta = v_var_tipo_oferta,
        var_activo = v_var_activo,
        var_detalle_variante = v_var_detalle,
        var_actualizado_en = now()
      where var_id = v_var_id
        and lower(var_negocio) = lower(coalesce(v_negocio_existente, v_negocio));
    else
      insert into comun_comercio.com_variante (
        var_producto_id, var_negocio, var_sku, var_nombre, var_precio,
        var_precio_comparacion, var_codigo_impuesto_sri, var_tarifa_iva_porcentaje,
        var_tipo_oferta, var_activo, var_detalle_variante
      ) values (
        v_pro_id, v_negocio, v_var_sku, v_var_nombre, v_var_precio,
        v_var_precio_comp, v_var_impuesto, v_var_tarifa_iva,
        v_var_tipo_oferta, v_var_activo, v_var_detalle
      )
      on conflict (var_negocio, var_sku) do update set
        var_producto_id = excluded.var_producto_id,
        var_nombre = excluded.var_nombre,
        var_precio = excluded.var_precio,
        var_precio_comparacion = excluded.var_precio_comparacion,
        var_codigo_impuesto_sri = excluded.var_codigo_impuesto_sri,
        var_tarifa_iva_porcentaje = excluded.var_tarifa_iva_porcentaje,
        var_tipo_oferta = excluded.var_tipo_oferta,
        var_activo = excluded.var_activo,
        var_detalle_variante = excluded.var_detalle_variante,
        var_actualizado_en = now();
    end if;
  end loop;

  if jsonb_array_length(v_variantes) > 0 then
    begin
      delete from comun_comercio.com_variante
      where var_producto_id = v_pro_id
        and (cardinality(v_ids_enviados) = 0 or var_id != all(v_ids_enviados))
        and (cardinality(v_skus_enviados) = 0 or var_sku != all(v_skus_enviados));
    exception when foreign_key_violation then
      update comun_comercio.com_variante
      set var_activo = false,
          var_eliminado_en = now()
      where var_producto_id = v_pro_id
        and (cardinality(v_ids_enviados) = 0 or var_id != all(v_ids_enviados))
        and (cardinality(v_skus_enviados) = 0 or var_sku != all(v_skus_enviados));
    end;
  end if;

  v_es_combo := coalesce((v_detalle_prod->>'es_combo')::boolean, false);
  delete from comun_comercio.com_combo_componente
  where cbc_producto_combo_id = v_pro_id;

  if v_es_combo and jsonb_typeof(v_detalle_prod->'combo_componentes') = 'array' then
    v_combo_items := v_detalle_prod->'combo_componentes';
    for v_comp in select * from jsonb_array_elements(v_combo_items)
    loop
      v_comp_orden := v_comp_orden + 1;
      v_comp_prod_id := null;
      v_comp_var_id := null;
      v_comp_prod_raw := trim(coalesce(v_comp->>'producto_id', ''));
      v_comp_var_raw := trim(coalesce(v_comp->>'variante_id', ''));
      v_comp_sku_raw := trim(coalesce(v_comp->>'variante_sku', ''));
      v_comp_cant := greatest(1, coalesce((v_comp->>'cantidad_base')::integer, 1));

      if v_comp_prod_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        select p.pro_id into v_comp_prod_id
        from comun_comercio.com_producto p
        where p.pro_id = v_comp_prod_raw::uuid
          and p.pro_negocio = v_negocio
        limit 1;
      end if;

      if v_comp_prod_id is null and coalesce(v_comp->>'producto_slug', '') <> '' then
        select p.pro_id into v_comp_prod_id
        from comun_comercio.com_producto p
        where p.pro_negocio = v_negocio
          and p.pro_slug = trim(v_comp->>'producto_slug')
        limit 1;
      end if;

      if v_comp_var_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        select v.var_id into v_comp_var_id
        from comun_comercio.com_variante v
        where v.var_id = v_comp_var_raw::uuid
          and v.var_negocio = v_negocio
        limit 1;
      elsif v_comp_sku_raw <> '' then
        select v.var_id into v_comp_var_id
        from comun_comercio.com_variante v
        where v.var_negocio = v_negocio
          and v.var_sku = v_comp_sku_raw
        limit 1;
      end if;

      if v_comp_prod_id is not null and v_comp_prod_id <> v_pro_id then
        insert into comun_comercio.com_combo_componente (
          cbc_negocio, cbc_producto_combo_id, cbc_producto_componente_id,
          cbc_variante_default_id, cbc_cantidad_base, cbc_orden, cbc_detalle_componente
        ) values (
          v_negocio, v_pro_id, v_comp_prod_id,
          v_comp_var_id, v_comp_cant, coalesce((v_comp->>'orden')::integer, v_comp_orden), v_comp
        );
      end if;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'pro_id', v_pro_id);
end;
$$;

revoke all on function comun_comercio.com_fn_guardar_producto_catalogo(jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_producto_catalogo(jsonb) to authenticated, service_role;

create or replace function public.com_fn_guardar_producto_catalogo(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return comun_comercio.com_fn_guardar_producto_catalogo(p_datos);
end;
$$;

revoke all on function public.com_fn_guardar_producto_catalogo(jsonb) from public, anon;
grant execute on function public.com_fn_guardar_producto_catalogo(jsonb) to authenticated, service_role;

-- 4.6 Tipos de oferta: com_fn_guardar_tipo_oferta y com_fn_eliminar_tipo_oferta (+ wrappers)
create or replace function comun_comercio.com_fn_guardar_tipo_oferta(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_negocio text := lower(trim(coalesce(p_datos->>'negocio', 'tinkay')));
  v_codigo text := upper(regexp_replace(trim(coalesce(p_datos->>'codigo', '')), '[^A-Za-z0-9_]+', '_', 'g'));
  v_nombre text := trim(coalesce(p_datos->>'nombre', ''));
  v_descripcion text := nullif(trim(coalesce(p_datos->>'descripcion', '')), '');
  v_orden integer := coalesce((p_datos->>'orden')::integer, 10);
  v_detalle jsonb := coalesce(p_datos->'detalle', '{}'::jsonb);
  v_fila comun_comercio.com_tipo_oferta%rowtype;
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para administrar tipos de oferta en este negocio.');
  end if;

  if v_nombre = '' then
    return jsonb_build_object('ok', false, 'error', 'El nombre del tipo de oferta es obligatorio.');
  end if;

  if v_codigo = '' then
    v_codigo := upper(regexp_replace(v_nombre, '[^A-Za-z0-9]+', '_', 'g'));
    v_codigo := trim(both '_' from substring(v_codigo from 1 for 28));
  end if;

  begin
    if (p_datos->>'tof_id') is not null and length(trim(p_datos->>'tof_id')) = 36 then
      v_id := (p_datos->>'tof_id')::uuid;
    end if;
  exception when others then
    v_id := null;
  end;

  if v_id is not null then
    update comun_comercio.com_tipo_oferta
    set
      tof_nombre = v_nombre,
      tof_descripcion = v_descripcion,
      tof_orden = v_orden,
      tof_activo = true,
      tof_detalle_tipo_oferta = coalesce(tof_detalle_tipo_oferta, '{}'::jsonb) || v_detalle,
      tof_actualizado_en = now()
    where tof_id = v_id
      and lower(tof_negocio) = v_negocio
    returning * into v_fila;
  end if;

  if v_fila.tof_id is null then
    insert into comun_comercio.com_tipo_oferta (
      tof_negocio, tof_codigo, tof_nombre, tof_descripcion, tof_orden, tof_es_sistema, tof_activo, tof_detalle_tipo_oferta
    )
    values (
      v_negocio, v_codigo, v_nombre, v_descripcion, v_orden, false, true, v_detalle
    )
    on conflict (tof_negocio, tof_codigo) do update set
      tof_nombre = excluded.tof_nombre,
      tof_descripcion = coalesce(excluded.tof_descripcion, comun_comercio.com_tipo_oferta.tof_descripcion),
      tof_orden = excluded.tof_orden,
      tof_activo = true,
      tof_detalle_tipo_oferta = coalesce(comun_comercio.com_tipo_oferta.tof_detalle_tipo_oferta, '{}'::jsonb) || excluded.tof_detalle_tipo_oferta,
      tof_actualizado_en = now()
    returning * into v_fila;
  end if;

  return jsonb_build_object(
    'ok', true,
    'tipo_oferta', jsonb_build_object(
      'tof_id', v_fila.tof_id,
      'tof_negocio', v_fila.tof_negocio,
      'tof_codigo', v_fila.tof_codigo,
      'tof_nombre', v_fila.tof_nombre,
      'tof_descripcion', v_fila.tof_descripcion,
      'tof_orden', v_fila.tof_orden,
      'tof_es_sistema', v_fila.tof_es_sistema,
      'tof_activo', v_fila.tof_activo,
      'tof_detalle_tipo_oferta', v_fila.tof_detalle_tipo_oferta
    )
  );
end;
$$;

revoke all on function comun_comercio.com_fn_guardar_tipo_oferta(jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_tipo_oferta(jsonb) to authenticated, service_role;
revoke all on function public.com_fn_guardar_tipo_oferta(jsonb) from public, anon;
grant execute on function public.com_fn_guardar_tipo_oferta(jsonb) to authenticated, service_role;

create or replace function comun_comercio.com_fn_eliminar_tipo_oferta(
  p_negocio text,
  p_identificador text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := lower(trim(coalesce(p_negocio, 'tinkay')));
  v_ident text := trim(coalesce(p_identificador, ''));
  v_fila comun_comercio.com_tipo_oferta%rowtype;
  v_conteo integer := 0;
  v_ejemplos jsonb := '[]'::jsonb;
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar tipos de oferta en este negocio.');
  end if;

  if v_ident = '' then
    return jsonb_build_object('ok', false, 'error', 'Identificador de tipo de oferta requerido.');
  end if;

  select * into v_fila
  from comun_comercio.com_tipo_oferta t
  where lower(t.tof_negocio) = v_negocio
    and (t.tof_id::text = v_ident or upper(t.tof_codigo) = upper(v_ident))
  limit 1;

  if v_fila.tof_id is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró el tipo de oferta indicado.');
  end if;

  select count(*)::int, coalesce(jsonb_agg(sub.pro_nombre), '[]'::jsonb)
  into v_conteo, v_ejemplos
  from (
    select p.pro_nombre
    from comun_comercio.com_producto p
    where lower(p.pro_negocio) = v_negocio
      and upper(trim(coalesce(p.pro_tipo, 'FISICO'))) = upper(trim(v_fila.tof_codigo))
      and coalesce(p.pro_activo, true) = true
    order by p.pro_nombre asc
    limit 5
  ) sub;

  if v_conteo > 0 then
    return jsonb_build_object(
      'ok', false, 'en_uso', true, 'conteo', v_conteo, 'ejemplos', v_ejemplos,
      'error', format(
        'No se puede eliminar "%s" porque está asignado a %s producto(s) activo(s). Cambia primero su tipo de oferta.',
        v_fila.tof_nombre, v_conteo
      )
    );
  end if;

  delete from comun_comercio.com_tipo_oferta where tof_id = v_fila.tof_id;

  return jsonb_build_object(
    'ok', true,
    'eliminado_codigo', v_fila.tof_codigo,
    'eliminado_id', v_fila.tof_id
  );
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_tipo_oferta(text, text) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_tipo_oferta(text, text) to authenticated, service_role;
revoke all on function public.com_fn_eliminar_tipo_oferta(text, text) from public, anon;
grant execute on function public.com_fn_eliminar_tipo_oferta(text, text) to authenticated, service_role;

-- 4.7 Campañas informativas: guardar, eliminar, alternar (con autorización + search_path = '')
create or replace function comun_comercio.com_fn_guardar_campana_informativa(p_campana jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_negocio text;
  v_titulo text;
  v_slug text;
  v_subtitulo text;
  v_contenido_md text;
  v_tipo text;
  v_audiencia text[];
  v_ubicaciones text[];
  v_fecha_inicio timestamptz;
  v_fecha_fin timestamptz;
  v_activo boolean;
  v_prioridad text;
  v_detalle jsonb;
  v_reg comun_comercio.com_campana_informativa%rowtype;
begin
  v_negocio := comun_comercio.com_fn_normalizar_negocio_campana(p_campana->>'inf_negocio');

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para administrar campañas informativas en este negocio.');
  end if;

  v_titulo := trim(coalesce(p_campana->>'inf_titulo', ''));
  if v_titulo = '' then
    return jsonb_build_object('ok', false, 'error', 'El título es obligatorio');
  end if;

  v_slug := coalesce(
    nullif(trim(p_campana->>'inf_slug'), ''),
    lower(regexp_replace(v_titulo, '[^a-zA-Z0-9]+', '-', 'g'))
  );
  v_slug := trim(both '-' from v_slug);
  v_subtitulo := nullif(trim(p_campana->>'inf_subtitulo'), '');
  v_contenido_md := nullif(trim(p_campana->>'inf_contenido_md'), '');
  v_tipo := coalesce(nullif(trim(p_campana->>'inf_tipo'), ''), 'COMUNICADO_GENERAL');

  if p_campana ? 'inf_audiencia' and jsonb_typeof(p_campana->'inf_audiencia') = 'array' then
    select array_agg(x) into v_audiencia from jsonb_array_elements_text(p_campana->'inf_audiencia') as x;
  else
    v_audiencia := array['TODOS'];
  end if;

  if p_campana ? 'inf_ubicaciones' and jsonb_typeof(p_campana->'inf_ubicaciones') = 'array' then
    select array_agg(x) into v_ubicaciones from jsonb_array_elements_text(p_campana->'inf_ubicaciones') as x;
  else
    v_ubicaciones := array['PANEL_INICIO'];
  end if;

  v_fecha_inicio := coalesce((p_campana->>'inf_fecha_inicio')::timestamptz, now());
  if p_campana->>'inf_fecha_fin' is not null and p_campana->>'inf_fecha_fin' <> '' then
    v_fecha_fin := (p_campana->>'inf_fecha_fin')::timestamptz;
  else
    v_fecha_fin := null;
  end if;

  v_activo := coalesce((p_campana->>'inf_activo')::boolean, true);
  v_prioridad := coalesce(nullif(trim(p_campana->>'inf_prioridad'), ''), 'MEDIA');
  v_detalle := coalesce(p_campana->'inf_detalle', '{}'::jsonb);

  if p_campana->>'inf_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select inf_id into v_id
    from comun_comercio.com_campana_informativa
    where inf_id = (p_campana->>'inf_id')::uuid
      and comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio
    limit 1;
  else
    select inf_id into v_id
    from comun_comercio.com_campana_informativa
    where comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio
      and inf_slug = v_slug
    limit 1;
  end if;

  if v_id is not null then
    update comun_comercio.com_campana_informativa
    set
      inf_negocio = v_negocio, inf_titulo = v_titulo, inf_slug = v_slug,
      inf_subtitulo = v_subtitulo, inf_contenido_md = v_contenido_md,
      inf_tipo = v_tipo, inf_audiencia = v_audiencia, inf_ubicaciones = v_ubicaciones,
      inf_fecha_inicio = v_fecha_inicio, inf_fecha_fin = v_fecha_fin,
      inf_activo = v_activo, inf_prioridad = v_prioridad,
      inf_detalle = v_detalle, inf_actualizado_en = now()
    where inf_id = v_id
      and comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio
    returning * into v_reg;
  else
    insert into comun_comercio.com_campana_informativa (
      inf_negocio, inf_titulo, inf_slug, inf_subtitulo, inf_contenido_md,
      inf_tipo, inf_audiencia, inf_ubicaciones, inf_fecha_inicio, inf_fecha_fin,
      inf_activo, inf_prioridad, inf_detalle, inf_creado_en, inf_actualizado_en
    ) values (
      v_negocio, v_titulo, v_slug, v_subtitulo, v_contenido_md,
      v_tipo, v_audiencia, v_ubicaciones, v_fecha_inicio, v_fecha_fin,
      v_activo, v_prioridad, v_detalle, now(), now()
    )
    on conflict (inf_negocio, inf_slug) do update set
      inf_titulo = excluded.inf_titulo, inf_subtitulo = excluded.inf_subtitulo,
      inf_contenido_md = excluded.inf_contenido_md, inf_tipo = excluded.inf_tipo,
      inf_audiencia = excluded.inf_audiencia, inf_ubicaciones = excluded.inf_ubicaciones,
      inf_fecha_inicio = excluded.inf_fecha_inicio, inf_fecha_fin = excluded.inf_fecha_fin,
      inf_activo = excluded.inf_activo, inf_prioridad = excluded.inf_prioridad,
      inf_detalle = excluded.inf_detalle, inf_actualizado_en = now()
    returning * into v_reg;
  end if;

  return jsonb_build_object('ok', true, 'campana', to_jsonb(v_reg));
exception when others then
  return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

create or replace function comun_comercio.com_fn_eliminar_campana_informativa(
  p_negocio text,
  p_id_o_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text;
  v_eliminados int;
begin
  v_negocio := comun_comercio.com_fn_normalizar_negocio_campana(p_negocio);

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar campañas de este negocio.');
  end if;

  if p_id_o_slug ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    delete from comun_comercio.com_campana_informativa
    where inf_id = p_id_o_slug::uuid
      and comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio;
  else
    delete from comun_comercio.com_campana_informativa
    where (inf_slug = p_id_o_slug or inf_id::text = p_id_o_slug)
      and comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio;
  end if;

  get diagnostics v_eliminados = row_count;
  return jsonb_build_object('ok', true, 'eliminados', v_eliminados);
exception when others then
  return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

create or replace function comun_comercio.com_fn_alternar_activo_campana(
  p_negocio text,
  p_id_o_slug text,
  p_activo boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text;
  v_actualizados int;
begin
  v_negocio := comun_comercio.com_fn_normalizar_negocio_campana(p_negocio);

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para cambiar estado de campañas de este negocio.');
  end if;

  if p_id_o_slug ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    update comun_comercio.com_campana_informativa
    set inf_activo = p_activo, inf_actualizado_en = now()
    where inf_id = p_id_o_slug::uuid
      and comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio;
  else
    update comun_comercio.com_campana_informativa
    set inf_activo = p_activo, inf_actualizado_en = now()
    where (inf_slug = p_id_o_slug or inf_id::text = p_id_o_slug)
      and comun_comercio.com_fn_normalizar_negocio_campana(inf_negocio) = v_negocio;
  end if;

  get diagnostics v_actualizados = row_count;
  return jsonb_build_object('ok', true, 'actualizados', v_actualizados, 'inf_activo', p_activo);
exception when others then
  return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

revoke all on function comun_comercio.com_fn_guardar_campana_informativa(jsonb) from public, anon;
revoke all on function comun_comercio.com_fn_eliminar_campana_informativa(text, text) from public, anon;
revoke all on function comun_comercio.com_fn_alternar_activo_campana(text, text, boolean) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_campana_informativa(jsonb) to authenticated, service_role;
grant execute on function comun_comercio.com_fn_eliminar_campana_informativa(text, text) to authenticated, service_role;
grant execute on function comun_comercio.com_fn_alternar_activo_campana(text, text, boolean) to authenticated, service_role;

-- 4.8 Convenios B2B y Compliance: autorización estricta + anti-spoofing de correo corporativo
create or replace function comun_comercio.com_fn_guardar_convenio_empresa(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_id_raw text;
  v_negocio text;
  v_negocio_existente text;
  v_nombre text;
  v_ruc text;
  v_dominio text;
  v_monto_bono numeric(12,4);
  v_cupo integer;
  v_activo boolean;
  v_valido_hasta timestamptz;
  v_detalle jsonb;
begin
  v_negocio := coalesce(lower(trim(p_datos->>'negocio')), 'tranqi');

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para administrar convenios corporativos.');
  end if;

  v_nombre := trim(p_datos->>'empresa_nombre');
  v_ruc := coalesce(trim(p_datos->>'empresa_ruc'), '');
  v_dominio := coalesce(trim(p_datos->>'dominio_correo'), '');
  v_monto_bono := coalesce((p_datos->>'monto_bono_inicial')::numeric, 0.00);
  v_activo := coalesce((p_datos->>'activo')::boolean, true);
  v_valido_hasta := (p_datos->>'valido_hasta')::timestamptz;
  v_detalle := coalesce(p_datos->'detalle_convenio', '{}'::jsonb);

  v_cupo := greatest(
    1,
    coalesce(
      (p_datos->>'cupo_colaboradores')::integer,
      (v_detalle->>'cupo_colaboradores_habilitados')::integer,
      50
    )
  );
  v_detalle := jsonb_set(v_detalle, '{cupo_colaboradores_habilitados}', to_jsonb(v_cupo), true);

  if v_nombre is null or v_nombre = '' then
    return jsonb_build_object('ok', false, 'error', 'El nombre de la empresa es obligatorio');
  end if;

  v_id_raw := p_datos->>'cve_id';
  if v_id_raw is not null and v_id_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_id := v_id_raw::uuid;
  else
    v_id := null;
  end if;

  if v_id is not null then
    select cve_negocio into v_negocio_existente
    from comun_comercio.com_convenio_empresa
    where cve_id = v_id;

    if v_negocio_existente is not null
       and not comun_seguridad.seg_fn_es_contexto_servicio()
       and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio_existente) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado para modificar convenios de otro negocio.');
    end if;
  end if;

  if v_id is null or not exists (select 1 from comun_comercio.com_convenio_empresa where cve_id = v_id) then
    select cve_id into v_id
    from comun_comercio.com_convenio_empresa
    where (cve_negocio = v_negocio or (v_negocio = 'tranqi' and cve_negocio in ('tranqi', 'TRANQ', 'TRANQI')))
      and (
        lower(trim(cve_empresa_nombre)) = lower(v_nombre)
        or (v_ruc <> '' and trim(coalesce(cve_empresa_ruc, '')) = v_ruc)
      )
    order by cve_creado_en asc
    limit 1;
  end if;

  if v_id is not null and exists (select 1 from comun_comercio.com_convenio_empresa where cve_id = v_id) then
    update comun_comercio.com_convenio_empresa
    set
      cve_empresa_nombre = v_nombre, cve_empresa_ruc = v_ruc,
      cve_dominio_correo = v_dominio, cve_monto_bono_inicial = v_monto_bono,
      cve_cupo_colaboradores = v_cupo, cve_activo = v_activo,
      cve_valido_hasta = v_valido_hasta, cve_detalle_convenio = v_detalle
    where cve_id = v_id;
  else
    insert into comun_comercio.com_convenio_empresa (
      cve_negocio, cve_empresa_nombre, cve_empresa_ruc, cve_dominio_correo,
      cve_monto_bono_inicial, cve_porcentaje_subsidio, cve_cupo_colaboradores,
      cve_activo, cve_valido_hasta, cve_detalle_convenio
    ) values (
      v_negocio, v_nombre, v_ruc, v_dominio,
      v_monto_bono, 100.00, v_cupo, v_activo, v_valido_hasta, v_detalle
    )
    returning cve_id into v_id;
  end if;

  return jsonb_build_object(
    'ok', true, 'cve_id', v_id, 'empresa_nombre', v_nombre, 'cupo_colaboradores', v_cupo
  );
end;
$$;

create or replace function public.com_fn_guardar_convenio_empresa(p_datos jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_guardar_convenio_empresa(p_datos);
$$;

revoke all on function comun_comercio.com_fn_guardar_convenio_empresa(jsonb) from public, anon;
revoke all on function public.com_fn_guardar_convenio_empresa(jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_convenio_empresa(jsonb) to authenticated, service_role;
grant execute on function public.com_fn_guardar_convenio_empresa(jsonb) to authenticated, service_role;

create or replace function comun_comercio.com_fn_verificar_y_autoafiliar_usuario_convenio(
  p_usuario_id uuid,
  p_correo text,
  p_negocio text default 'tranqi'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := coalesce(lower(trim(p_negocio)), 'tranqi');
  v_correo text := lower(trim(coalesce(p_correo, '')));
  v_correo_real text;
  v_es_privilegiado boolean;
  v_dominio text;
  v_convenio record;
  v_beneficiario record;
  v_paquete jsonb;
  v_cupos_totales int := 2;
  v_frecuencia text := 'ANUAL';
  v_descuento_general int := 15;
  v_excepciones jsonb := '[]'::jsonb;
  v_bono_inicial numeric(12,4) := 0;
  v_cupo_colaboradores int := 50;
  v_registrados_activos int := 0;
  v_nombres_usuario text := '';
  v_recien_afiliado boolean := false;
  v_bienvenida_enviada boolean := false;
  v_bnf_id uuid := null;
begin
  v_es_privilegiado :=
    comun_seguridad.seg_fn_es_contexto_servicio()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio);

  if not v_es_privilegiado then
    if auth.uid() is null or p_usuario_id is distinct from auth.uid() then
      return jsonb_build_object('tiene_convenio', false, 'error', 'No autorizado');
    end if;

    -- Anti-spoofing: usar siempre el correo verificado del propio usuario
    select lower(trim(coalesce(u.usu_correo, au.email, '')))
    into v_correo_real
    from auth.users au
    left join comun_seguridad.seg_usuario u on u.usu_id = au.id
    where au.id = auth.uid();

    if v_correo_real is null or v_correo_real = '' then
      return jsonb_build_object('tiene_convenio', false);
    end if;
    v_correo := v_correo_real;
  end if;

  if v_correo = '' or position('@' in v_correo) = 0 then
    return jsonb_build_object('tiene_convenio', false);
  end if;

  v_dominio := substring(v_correo from position('@' in v_correo));

  select c.*
  into v_convenio
  from comun_comercio.com_beneficiario_empresa b
  join comun_comercio.com_convenio_empresa c on c.cve_id = b.bnf_convenio_id
  where (c.cve_negocio = v_negocio or (v_negocio = 'tranqi' and c.cve_negocio in ('tranqi', 'TRANQ', 'TRANQI')))
    and c.cve_activo = true
    and b.bnf_eliminado_en is null
    and (
      lower(trim(coalesce(b.bnf_correo_corporativo, ''))) = v_correo
      or (p_usuario_id is not null and b.bnf_usuario_vinculado_id = p_usuario_id)
    )
  order by b.bnf_creado_en asc
  limit 1;

  if v_convenio.cve_id is null then
    select *
    into v_convenio
    from comun_comercio.com_convenio_empresa
    where (cve_negocio = v_negocio or (v_negocio = 'tranqi' and cve_negocio in ('tranqi', 'TRANQ', 'TRANQI')))
      and cve_activo = true
      and (
        lower(trim(coalesce(cve_dominio_correo, ''))) = v_dominio
        or lower(trim(coalesce(cve_dominio_correo, ''))) = '@' || v_dominio
        or '@' || ltrim(lower(trim(coalesce(cve_dominio_correo, ''))), '@') = v_dominio
        or coalesce(cve_detalle_convenio->'dominios_autorizados', '[]'::jsonb) @> to_jsonb(v_dominio)
        or coalesce(cve_detalle_convenio->'dominios_autorizados', '[]'::jsonb) @> to_jsonb('@' || ltrim(v_dominio, '@'))
      )
    order by cve_creado_en asc
    limit 1;
  end if;

  if v_convenio.cve_id is null then
    return jsonb_build_object('tiene_convenio', false);
  end if;

  v_cupo_colaboradores := greatest(
    1,
    coalesce(
      v_convenio.cve_cupo_colaboradores,
      (v_convenio.cve_detalle_convenio->>'cupo_colaboradores_habilitados')::int,
      50
    )
  );

  v_paquete := coalesce(v_convenio.cve_detalle_convenio->'paquete_beneficios', '{}'::jsonb);
  v_cupos_totales := coalesce((v_paquete->'bolsa_derechos'->'consultas_telematicas'->>'cupos_incluidos')::int, 2);
  v_frecuencia := coalesce(v_paquete->'bolsa_derechos'->'consultas_telematicas'->>'frecuencia', 'ANUAL');
  v_descuento_general := coalesce((v_paquete->'reglas_descuento'->>'descuento_general_servicios_pct')::int, 15);
  v_excepciones := coalesce(v_paquete->'reglas_descuento'->'excepciones_por_producto', '[]'::jsonb);
  v_bono_inicial := coalesce((v_paquete->>'billetera_bono_inicial')::numeric, v_convenio.cve_monto_bono_inicial, 0);

  select *
  into v_beneficiario
  from comun_comercio.com_beneficiario_empresa
  where bnf_convenio_id = v_convenio.cve_id
    and bnf_eliminado_en is null
    and (
      lower(trim(coalesce(bnf_correo_corporativo, ''))) = v_correo
      or lower(trim(coalesce(bnf_identificacion, ''))) = v_correo
      or (p_usuario_id is not null and bnf_usuario_vinculado_id = p_usuario_id)
    )
  order by bnf_creado_en asc
  limit 1;

  if v_beneficiario.bnf_id is not null and v_beneficiario.bnf_estado = 'INACTIVO' then
    return jsonb_build_object(
      'tiene_convenio', false,
      'cupo_suspendido', true,
      'convenio_id', v_convenio.cve_id,
      'empresa_nombre', v_convenio.cve_empresa_nombre,
      'mensaje', 'Tu afiliación al convenio corporativo de ' || v_convenio.cve_empresa_nombre || ' se encuentra inactiva.'
    );
  end if;

  select count(*)::int
  into v_registrados_activos
  from comun_comercio.com_beneficiario_empresa
  where bnf_convenio_id = v_convenio.cve_id
    and bnf_eliminado_en is null
    and bnf_estado in ('VINCULADO', 'PENDIENTE');

  if p_usuario_id is not null then
    select trim(coalesce(usu_nombres, '') || ' ' || coalesce(usu_apellidos, ''))
    into v_nombres_usuario
    from comun_seguridad.seg_usuario
    where usu_id = p_usuario_id;
  end if;

  if v_beneficiario.bnf_id is null then
    if v_registrados_activos >= v_cupo_colaboradores then
      return jsonb_build_object(
        'tiene_convenio', false,
        'cupo_agotado', true,
        'convenio_id', v_convenio.cve_id,
        'empresa_nombre', v_convenio.cve_empresa_nombre,
        'cupo_colaboradores', v_cupo_colaboradores,
        'colaboradores_registrados', v_registrados_activos,
        'mensaje', 'El convenio corporativo de ' || v_convenio.cve_empresa_nombre || ' ha alcanzado el límite de ' || v_cupo_colaboradores || ' colaboradores habilitados.'
      );
    end if;

    insert into comun_comercio.com_beneficiario_empresa (
      bnf_negocio, bnf_convenio_id, bnf_identificacion, bnf_correo_corporativo,
      bnf_nombres, bnf_usuario_vinculado_id, bnf_estado, bnf_vinculado_en, bnf_detalle_beneficiario
    ) values (
      v_negocio, v_convenio.cve_id, v_correo, v_correo,
      nullif(trim(v_nombres_usuario), ''), p_usuario_id, 'VINCULADO', now(),
      jsonb_build_object(
        'auto_afiliado_por_dominio', v_dominio,
        'fecha_registro', now(),
        'correo_bienvenida_enviado', false
      )
    )
    returning bnf_id into v_bnf_id;

    v_recien_afiliado := true;
    v_bienvenida_enviada := false;
    v_registrados_activos := v_registrados_activos + 1;
  else
    v_bnf_id := v_beneficiario.bnf_id;
    v_bienvenida_enviada := coalesce((v_beneficiario.bnf_detalle_beneficiario->>'correo_bienvenida_enviado')::boolean, false);

    if v_beneficiario.bnf_estado = 'PENDIENTE' then
      v_recien_afiliado := true;
    end if;

    update comun_comercio.com_beneficiario_empresa
    set
      bnf_usuario_vinculado_id = coalesce(p_usuario_id, bnf_usuario_vinculado_id),
      bnf_correo_corporativo = coalesce(nullif(bnf_correo_corporativo, ''), v_correo),
      bnf_nombres = coalesce(nullif(trim(bnf_nombres), ''), nullif(trim(v_nombres_usuario), ''), bnf_nombres),
      bnf_estado = 'VINCULADO',
      bnf_vinculado_en = coalesce(bnf_vinculado_en, now())
    where bnf_id = v_bnf_id;
  end if;

  return jsonb_build_object(
    'tiene_convenio', true, 'beneficiario_id', v_bnf_id,
    'recien_afiliado', v_recien_afiliado, 'requiere_correo_bienvenida', (not v_bienvenida_enviada),
    'convenio_id', v_convenio.cve_id, 'empresa_nombre', v_convenio.cve_empresa_nombre,
    'empresa_ruc', v_convenio.cve_empresa_ruc, 'dominio', v_dominio,
    'cupo_colaboradores', v_cupo_colaboradores, 'colaboradores_registrados', v_registrados_activos,
    'consultas_gratis_total', v_cupos_totales, 'consultas_disponibles', v_cupos_totales,
    'frecuencia_consultas', v_frecuencia, 'descuento_general_pct', v_descuento_general,
    'excepciones_por_producto', v_excepciones, 'billetera_bono_inicial', v_bono_inicial,
    'valido_hasta', v_convenio.cve_valido_hasta
  );
end;
$$;

create or replace function public.com_fn_verificar_y_autoafiliar_usuario_convenio(
  p_usuario_id uuid,
  p_correo text,
  p_negocio text default 'tranqi'
)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_verificar_y_autoafiliar_usuario_convenio(p_usuario_id, p_correo, p_negocio);
$$;

revoke all on function comun_comercio.com_fn_verificar_y_autoafiliar_usuario_convenio(uuid, text, text) from public, anon;
revoke all on function public.com_fn_verificar_y_autoafiliar_usuario_convenio(uuid, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_verificar_y_autoafiliar_usuario_convenio(uuid, text, text) to authenticated, service_role;
grant execute on function public.com_fn_verificar_y_autoafiliar_usuario_convenio(uuid, text, text) to authenticated, service_role;

create or replace function comun_comercio.com_fn_marcar_bienvenida_convenio_enviada(
  p_bnf_id uuid default null,
  p_convenio_id uuid default null,
  p_correo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conv_id uuid := p_convenio_id;
  v_owner_uid uuid;
begin
  if p_bnf_id is not null then
    select bnf_convenio_id, bnf_usuario_vinculado_id
    into v_conv_id, v_owner_uid
    from comun_comercio.com_beneficiario_empresa
    where bnf_id = p_bnf_id;
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_comercio.com_fn_es_gestor_convenio(v_conv_id)
     and not (auth.uid() is not null and v_owner_uid = auth.uid()) then
    -- Permitir al propio usuario autenticado marcar su propia fila por correo verificado
    if auth.uid() is null or not exists (
      select 1
      from comun_comercio.com_beneficiario_empresa b
      where b.bnf_convenio_id = v_conv_id
        and b.bnf_usuario_vinculado_id = auth.uid()
        and (p_correo is null or lower(trim(coalesce(b.bnf_correo_corporativo, ''))) = lower(trim(p_correo)))
    ) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado');
    end if;
  end if;

  if p_bnf_id is not null then
    update comun_comercio.com_beneficiario_empresa
    set bnf_detalle_beneficiario = coalesce(bnf_detalle_beneficiario, '{}'::jsonb) || jsonb_build_object(
      'correo_bienvenida_enviado', true,
      'correo_bienvenida_fecha', now()
    )
    where bnf_id = p_bnf_id;
  elsif p_convenio_id is not null and p_correo is not null then
    update comun_comercio.com_beneficiario_empresa
    set bnf_detalle_beneficiario = coalesce(bnf_detalle_beneficiario, '{}'::jsonb) || jsonb_build_object(
      'correo_bienvenida_enviado', true,
      'correo_bienvenida_fecha', now()
    )
    where bnf_convenio_id = p_convenio_id
      and lower(trim(coalesce(bnf_correo_corporativo, ''))) = lower(trim(p_correo));
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.com_fn_marcar_bienvenida_convenio_enviada(
  p_bnf_id uuid default null,
  p_convenio_id uuid default null,
  p_correo text default null
)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_marcar_bienvenida_convenio_enviada(p_bnf_id, p_convenio_id, p_correo);
$$;

revoke all on function comun_comercio.com_fn_marcar_bienvenida_convenio_enviada(uuid, uuid, text) from public, anon;
revoke all on function public.com_fn_marcar_bienvenida_convenio_enviada(uuid, uuid, text) from public, anon;
grant execute on function comun_comercio.com_fn_marcar_bienvenida_convenio_enviada(uuid, uuid, text) to authenticated, service_role;
grant execute on function public.com_fn_marcar_bienvenida_convenio_enviada(uuid, uuid, text) to authenticated, service_role;

-- Compliance B2B & Administradores de empresa
create or replace function comun_comercio.com_fn_inicializar_compliance_empresa(p_convenio_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int := 0;
  v_item record;
begin
  if not comun_comercio.com_fn_es_gestor_convenio(p_convenio_id) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para inicializar compliance de este convenio.');
  end if;

  if p_convenio_id is null or not exists (select 1 from comun_comercio.com_convenio_empresa where cve_id = p_convenio_id) then
    return jsonb_build_object('ok', false, 'error', 'El convenio o empresa especificada no existe.');
  end if;

  for v_item in
    select cpc_id, cpc_nombre, cpc_entidad, cpc_criticidad
    from comun_comercio.com_compliance_catalogo
    where cpc_activo = true
  loop
    if not exists (
      select 1 from comun_comercio.com_compliance_empresa_item
      where cei_convenio_id = p_convenio_id
        and cei_catalogo_id = v_item.cpc_id
        and cei_eliminado_en is null
    ) then
      insert into comun_comercio.com_compliance_empresa_item (
        cei_convenio_id, cei_catalogo_id, cei_titulo_personalizado,
        cei_entidad, cei_criticidad, cei_estado
      ) values (
        p_convenio_id, v_item.cpc_id, v_item.cpc_nombre,
        v_item.cpc_entidad, v_item.cpc_criticidad, 'PENDIENTE'
      );
      v_count := v_count + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'inicializados', v_count);
end;
$$;

create or replace function comun_comercio.com_fn_guardar_compliance_item(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_convenio_id uuid;
  v_convenio_existente uuid;
  v_titulo text;
  v_entidad text;
  v_criticidad text;
  v_estado text;
  v_emision date;
  v_caducidad date;
  v_doc_url text;
  v_metadata jsonb;
  v_observaciones text;
  v_catalogo_id uuid;
begin
  v_convenio_id := (p_datos->>'cei_convenio_id')::uuid;
  if v_convenio_id is null then
    return jsonb_build_object('ok', false, 'error', 'cei_convenio_id es obligatorio');
  end if;

  if not comun_comercio.com_fn_es_gestor_convenio(v_convenio_id) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para editar obligaciones de compliance de esta empresa.');
  end if;

  if p_datos->>'cei_id' is not null and (p_datos->>'cei_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_id := (p_datos->>'cei_id')::uuid;
    select cei_convenio_id into v_convenio_existente
    from comun_comercio.com_compliance_empresa_item
    where cei_id = v_id;

    if v_convenio_existente is not null and not comun_comercio.com_fn_es_gestor_convenio(v_convenio_existente) then
      return jsonb_build_object('ok', false, 'error', 'No autorizado para modificar un ítem de otro convenio.');
    end if;
  else
    v_id := null;
  end if;

  v_titulo := trim(p_datos->>'cei_titulo_personalizado');
  v_entidad := trim(p_datos->>'cei_entidad');
  v_criticidad := coalesce(p_datos->>'cei_criticidad', 'ALTA');
  v_estado := coalesce(p_datos->>'cei_estado', 'PENDIENTE');
  v_emision := (p_datos->>'cei_fecha_emision')::date;
  v_caducidad := (p_datos->>'cei_fecha_caducidad')::date;
  v_doc_url := p_datos->>'cei_documento_url';
  v_metadata := coalesce(p_datos->'cei_aria_metadata', '{}'::jsonb);
  v_observaciones := p_datos->>'cei_observaciones';

  if p_datos->>'cei_catalogo_id' is not null and (p_datos->>'cei_catalogo_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_catalogo_id := (p_datos->>'cei_catalogo_id')::uuid;
  else
    v_catalogo_id := null;
  end if;

  if v_caducidad is not null then
    if v_caducidad < current_date then
      v_estado := 'VENCIDO';
    elsif v_caducidad <= (current_date + interval '30 days')::date then
      v_estado := 'POR_VENCER';
    else
      v_estado := 'VIGENTE';
    end if;
  end if;

  if v_id is not null and v_convenio_existente is not null then
    update comun_comercio.com_compliance_empresa_item
    set
      cei_titulo_personalizado = coalesce(v_titulo, cei_titulo_personalizado),
      cei_entidad = coalesce(v_entidad, cei_entidad),
      cei_criticidad = v_criticidad,
      cei_estado = v_estado,
      cei_fecha_emision = v_emision,
      cei_fecha_caducidad = v_caducidad,
      cei_documento_url = coalesce(v_doc_url, cei_documento_url),
      cei_aria_metadata = case when v_metadata <> '{}'::jsonb then v_metadata else cei_aria_metadata end,
      cei_observaciones = coalesce(v_observaciones, cei_observaciones),
      cei_actualizado_en = now()
    where cei_id = v_id
      and cei_convenio_id = v_convenio_id;
  else
    insert into comun_comercio.com_compliance_empresa_item (
      cei_convenio_id, cei_catalogo_id, cei_titulo_personalizado,
      cei_entidad, cei_criticidad, cei_estado,
      cei_fecha_emision, cei_fecha_caducidad, cei_documento_url,
      cei_aria_metadata, cei_observaciones
    ) values (
      v_convenio_id, v_catalogo_id, v_titulo,
      v_entidad, v_criticidad, v_estado,
      v_emision, v_caducidad, v_doc_url,
      v_metadata, v_observaciones
    )
    returning cei_id into v_id;
  end if;

  perform comun_comercio.com_fn_calcular_legal_health_score(v_convenio_id);

  return jsonb_build_object('ok', true, 'cei_id', v_id, 'estado', v_estado);
end;
$$;

create or replace function comun_comercio.com_fn_calcular_legal_health_score(p_convenio_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_score numeric(5,2) := 0.00;
  v_suma_puntos numeric(10,4) := 0;
  v_suma_pesos numeric(10,4) := 0;
  v_item record;
  v_peso numeric(4,2);
  v_totales int := 0;
  v_al_dia int := 0;
  v_por_vencer int := 0;
  v_vencidos int := 0;
begin
  if not comun_comercio.com_fn_es_gestor_convenio(p_convenio_id) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para consultar o recalcular el score de esta empresa.');
  end if;

  for v_item in
    select cei_id, cei_estado, cei_criticidad
    from comun_comercio.com_compliance_empresa_item
    where cei_convenio_id = p_convenio_id
      and cei_eliminado_en is null
      and cei_estado <> 'EXENTO'
  loop
    v_totales := v_totales + 1;
    v_peso := case v_item.cei_criticidad
      when 'CRITICA' then 1.5
      when 'ALTA' then 1.0
      else 0.8
    end;

    v_suma_pesos := v_suma_pesos + v_peso;

    if v_item.cei_estado = 'VIGENTE' then
      v_suma_puntos := v_suma_puntos + (v_peso * 1.0);
      v_al_dia := v_al_dia + 1;
    elsif v_item.cei_estado = 'POR_VENCER' then
      v_suma_puntos := v_suma_puntos + (v_peso * 0.6);
      v_por_vencer := v_por_vencer + 1;
    else
      v_vencidos := v_vencidos + 1;
    end if;
  end loop;

  if v_suma_pesos > 0 then
    v_score := round((v_suma_puntos / v_suma_pesos) * 100, 2);
  else
    v_score := 100.00;
  end if;

  insert into comun_comercio.com_compliance_score_historico (
    csh_convenio_id, csh_score, csh_items_totales,
    csh_items_al_dia, csh_items_por_vencer, csh_items_vencidos
  ) values (
    p_convenio_id, v_score, v_totales,
    v_al_dia, v_por_vencer, v_vencidos
  );

  return jsonb_build_object(
    'ok', true, 'score', v_score, 'totales', v_totales,
    'al_dia', v_al_dia, 'por_vencer', v_por_vencer, 'vencidos', v_vencidos
  );
end;
$$;

create or replace function comun_comercio.com_fn_asignar_administrador_empresa(
  p_convenio_id uuid,
  p_usuario_id uuid,
  p_rol text default 'ADMIN_EMPRESA',
  p_permisos jsonb default '{"todos_los_expedientes": true, "expedientes_asignados": []}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_negocio text;
  v_es_admin_empresa boolean := false;
begin
  if p_convenio_id is null or p_usuario_id is null then
    return jsonb_build_object('ok', false, 'error', 'Parámetros requeridos incompletos');
  end if;

  select cve_negocio into v_negocio
  from comun_comercio.com_convenio_empresa
  where cve_id = p_convenio_id;

  if v_negocio is null then
    return jsonb_build_object('ok', false, 'error', 'Convenio no encontrado');
  end if;

  v_es_admin_empresa := exists (
    select 1
    from comun_comercio.com_convenio_administrador a
    where a.cva_convenio_id = p_convenio_id
      and a.cva_usuario_id = auth.uid()
      and a.cva_rol = 'ADMIN_EMPRESA'
      and a.cva_activo = true
      and a.cva_eliminado_en is null
  );

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio)
     and not v_es_admin_empresa then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para asignar administradores en esta empresa.');
  end if;

  insert into comun_comercio.com_convenio_administrador (
    cva_convenio_id, cva_usuario_id, cva_rol, cva_activo, cva_permisos
  ) values (
    p_convenio_id, p_usuario_id, p_rol, true, p_permisos
  )
  on conflict (cva_convenio_id, cva_usuario_id) do update set
    cva_rol = excluded.cva_rol,
    cva_activo = true,
    cva_permisos = excluded.cva_permisos,
    cva_actualizado_en = now(),
    cva_eliminado_en = null
  returning cva_id into v_id;

  return jsonb_build_object('ok', true, 'cva_id', v_id);
end;
$$;

create or replace function comun_comercio.com_fn_listar_administradores_empresa(p_convenio_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admins jsonb;
begin
  if not comun_comercio.com_fn_es_gestor_convenio(p_convenio_id) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para listar administradores de esta empresa.', 'administradores', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'cva_id', a.cva_id,
      'cva_usuario_id', a.cva_usuario_id,
      'cva_rol', a.cva_rol,
      'cva_activo', a.cva_activo,
      'cva_permisos', a.cva_permisos,
      'nombres', u.usu_nombres,
      'apellidos', u.usu_apellidos,
      'correo', u.usu_correo,
      'creado_en', a.cva_creado_en
    ) order by a.cva_creado_en asc
  ), '[]'::jsonb)
  into v_admins
  from comun_comercio.com_convenio_administrador a
  join comun_seguridad.seg_usuario u on u.usu_id = a.cva_usuario_id
  where a.cva_convenio_id = p_convenio_id
    and a.cva_eliminado_en is null;

  return jsonb_build_object('ok', true, 'administradores', v_admins);
end;
$$;

create or replace function public.com_fn_inicializar_compliance_empresa(p_convenio_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_inicializar_compliance_empresa(p_convenio_id);
$$;

create or replace function public.com_fn_guardar_compliance_item(p_datos jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_guardar_compliance_item(p_datos);
$$;

create or replace function public.com_fn_calcular_legal_health_score(p_convenio_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_calcular_legal_health_score(p_convenio_id);
$$;

create or replace function public.com_fn_asignar_administrador_empresa(p_convenio_id uuid, p_usuario_id uuid, p_rol text, p_permisos jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_asignar_administrador_empresa(p_convenio_id, p_usuario_id, p_rol, p_permisos);
$$;

create or replace function public.com_fn_listar_administradores_empresa(p_convenio_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select comun_comercio.com_fn_listar_administradores_empresa(p_convenio_id);
$$;

revoke all on function comun_comercio.com_fn_inicializar_compliance_empresa(uuid) from public, anon;
revoke all on function comun_comercio.com_fn_guardar_compliance_item(jsonb) from public, anon;
revoke all on function comun_comercio.com_fn_calcular_legal_health_score(uuid) from public, anon;
revoke all on function comun_comercio.com_fn_asignar_administrador_empresa(uuid, uuid, text, jsonb) from public, anon;
revoke all on function comun_comercio.com_fn_listar_administradores_empresa(uuid) from public, anon;
revoke all on function public.com_fn_inicializar_compliance_empresa(uuid) from public, anon;
revoke all on function public.com_fn_guardar_compliance_item(jsonb) from public, anon;
revoke all on function public.com_fn_calcular_legal_health_score(uuid) from public, anon;
revoke all on function public.com_fn_asignar_administrador_empresa(uuid, uuid, text, jsonb) from public, anon;
revoke all on function public.com_fn_listar_administradores_empresa(uuid) from public, anon;

grant execute on function comun_comercio.com_fn_inicializar_compliance_empresa(uuid) to authenticated, service_role;
grant execute on function comun_comercio.com_fn_guardar_compliance_item(jsonb) to authenticated, service_role;
grant execute on function comun_comercio.com_fn_calcular_legal_health_score(uuid) to authenticated, service_role;
grant execute on function comun_comercio.com_fn_asignar_administrador_empresa(uuid, uuid, text, jsonb) to authenticated, service_role;
grant execute on function comun_comercio.com_fn_listar_administradores_empresa(uuid) to authenticated, service_role;
grant execute on function public.com_fn_inicializar_compliance_empresa(uuid) to authenticated, service_role;
grant execute on function public.com_fn_guardar_compliance_item(jsonb) to authenticated, service_role;
grant execute on function public.com_fn_calcular_legal_health_score(uuid) to authenticated, service_role;
grant execute on function public.com_fn_asignar_administrador_empresa(uuid, uuid, text, jsonb) to authenticated, service_role;
grant execute on function public.com_fn_listar_administradores_empresa(uuid) to authenticated, service_role;

-- 4.9 Agenda: corregir bypass anónimo en age_fn_guardar_config_negocio
create or replace function comun_agenda.age_fn_guardar_config_negocio(
  p_negocio text,
  p_config jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_max_citas int;
  v_fechas_especiales jsonb;
  v_detalle_entrante jsonb;
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(p_negocio) then
    raise exception 'Solo un operador o administrador de % puede configurar los horarios de atención', p_negocio
      using errcode = '42501';
  end if;

  v_max_citas := greatest(1, least(50, coalesce((p_config->>'max_citas_simultaneas')::int, 1)));
  v_fechas_especiales := coalesce(p_config->'fechas_especiales', '[]'::jsonb);
  v_detalle_entrante := coalesce(p_config->'detalle_config', p_config->'detalle', '{}'::jsonb)
    || jsonb_build_object(
      'materia_defecto_nombre', coalesce(
        p_config->'detalle_config'->>'materia_defecto_nombre',
        p_config->'detalle'->>'materia_defecto_nombre',
        p_config->>'materia_defecto_nombre',
        'Civil'
      ),
      'max_citas_simultaneas', v_max_citas,
      'modo_capacidad', coalesce(p_config->>'modo_capacidad', 'fijo_negocio'),
      'fechas_especiales', v_fechas_especiales
    );

  insert into comun_agenda.age_config_negocio as c (
    cgn_negocio, cgn_zona_horaria, cgn_duracion_cita_min, cgn_holgura_min,
    cgn_antelacion_minima_horas, cgn_horizonte_dias, cgn_permitir_sin_profesional,
    cgn_direccion_presencial, cgn_franjas_virtual, cgn_franjas_presencial,
    cgn_max_citas_simultaneas, cgn_fechas_especiales, cgn_detalle_config, cgn_actualizado_en
  )
  values (
    p_negocio,
    coalesce(p_config->>'zona_horaria', 'America/Guayaquil'),
    greatest(15, least(240, coalesce((p_config->>'duracion_cita_min')::int, 45))),
    greatest(0, least(120, coalesce((p_config->>'holgura_min')::int, 15))),
    greatest(0, least(720, coalesce((p_config->>'antelacion_minima_horas')::int, 2))),
    greatest(1, least(365, coalesce((p_config->>'horizonte_dias')::int, 45))),
    coalesce((p_config->>'permitir_sin_profesional')::boolean, true),
    p_config->>'direccion_presencial',
    coalesce(p_config->'franjas_virtual', '[]'::jsonb),
    coalesce(p_config->'franjas_presencial', '[]'::jsonb),
    v_max_citas,
    v_fechas_especiales,
    v_detalle_entrante,
    now()
  )
  on conflict (cgn_negocio) do update set
    cgn_zona_horaria             = excluded.cgn_zona_horaria,
    cgn_duracion_cita_min        = excluded.cgn_duracion_cita_min,
    cgn_holgura_min              = excluded.cgn_holgura_min,
    cgn_antelacion_minima_horas  = excluded.cgn_antelacion_minima_horas,
    cgn_horizonte_dias           = excluded.cgn_horizonte_dias,
    cgn_permitir_sin_profesional = excluded.cgn_permitir_sin_profesional,
    cgn_direccion_presencial     = excluded.cgn_direccion_presencial,
    cgn_franjas_virtual          = excluded.cgn_franjas_virtual,
    cgn_franjas_presencial       = excluded.cgn_franjas_presencial,
    cgn_max_citas_simultaneas    = excluded.cgn_max_citas_simultaneas,
    cgn_fechas_especiales        = excluded.cgn_fechas_especiales,
    cgn_detalle_config           = coalesce(c.cgn_detalle_config, '{}'::jsonb) || excluded.cgn_detalle_config,
    cgn_actualizado_en           = now(),
    cgn_eliminado_en             = null
  returning c.cgn_id into v_id;

  return v_id;
end;
$$;

revoke all on function comun_agenda.age_fn_guardar_config_negocio(text, jsonb) from public, anon;
grant execute on function comun_agenda.age_fn_guardar_config_negocio(text, jsonb) to authenticated, service_role;

-- 4.10 Derechos y suscripciones: exigir pertenencia o staff/servicio
create or replace function comun_comercio.com_fn_consumir_derecho(
  p_suscripcion_id uuid,
  p_concepto text,
  p_periodo date default null::date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_periodo date := coalesce(p_periodo, comun_comercio.com_fn_periodo_derecho(p_suscripcion_id, p_concepto));
  v_negocio text;
  v_cliente_id uuid;
  v_incluidos int;
  v_id uuid;
begin
  select s.sub_negocio,
         s.sub_cliente_id,
         (select (d->>'incluidos')::int
          from jsonb_array_elements(coalesce(v.var_detalle_variante->'derechos', '[]'::jsonb)) d
          where d->>'concepto' = p_concepto
          limit 1)
    into v_negocio, v_cliente_id, v_incluidos
  from comun_comercio.com_suscripcion s
  join comun_comercio.com_variante v on v.var_id = s.sub_variante_id
  where s.sub_id = p_suscripcion_id
    and s.sub_estado = 'ACTIVA'
    and s.sub_eliminado_en is null;

  if v_negocio is null then
    return null;
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and v_cliente_id is distinct from auth.uid()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    raise exception 'No autorizado para consumir derechos de una suscripción ajena'
      using errcode = '42501';
  end if;

  if v_incluidos is null and not exists (
       select 1
       from comun_comercio.com_suscripcion s
       join comun_comercio.com_variante v on v.var_id = s.sub_variante_id
       cross join lateral jsonb_array_elements(coalesce(v.var_detalle_variante->'derechos','[]'::jsonb)) d
       where s.sub_id = p_suscripcion_id and d->>'concepto' = p_concepto)
  then
    return null;
  end if;

  insert into comun_comercio.com_derecho_consumo (
    der_negocio, der_suscripcion_id, der_concepto, der_periodo, der_incluidos, der_consumidos)
  values (v_negocio, p_suscripcion_id, p_concepto, v_periodo, v_incluidos, 0)
  on conflict (der_suscripcion_id, der_concepto, der_periodo) do nothing;

  update comun_comercio.com_derecho_consumo
     set der_consumidos = der_consumidos + 1,
         der_actualizado_en = now()
   where der_suscripcion_id = p_suscripcion_id
     and der_concepto = p_concepto
     and der_periodo = v_periodo
     and der_eliminado_en is null
     and (der_incluidos is null or der_consumidos < der_incluidos)
  returning der_id into v_id;

  return v_id;
end;
$function$;

revoke all on function comun_comercio.com_fn_consumir_derecho(uuid, text, date) from public, anon;
grant execute on function comun_comercio.com_fn_consumir_derecho(uuid, text, date) to authenticated, service_role;

create or replace function comun_comercio.com_fn_asegurar_suscripcion_gratuita(
  p_usuario_id uuid,
  p_negocio text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_suscripcion_id uuid;
  v_variante_id uuid;
  v_sku_gratuito text;
  v_periodo date := date_trunc('month', now())::date;
begin
  if p_usuario_id is null or p_negocio is null then
    return null;
  end if;

  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and p_usuario_id is distinct from auth.uid()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio(p_negocio) then
    raise exception 'No autorizado para modificar suscripciones de otro usuario'
      using errcode = '42501';
  end if;

  if p_negocio = 'tranqi' then
    v_sku_gratuito := 'TRQ-PLAN-FREE';
  elsif p_negocio = 'tinkay' then
    v_sku_gratuito := 'TNK-PLAN-FREE';
  else
    return null;
  end if;

  select sub_id into v_suscripcion_id
  from comun_comercio.com_suscripcion
  where sub_cliente_id = p_usuario_id
    and sub_negocio = p_negocio
    and sub_estado = 'ACTIVA'
    and sub_eliminado_en is null
  limit 1;

  if v_suscripcion_id is not null then
    return v_suscripcion_id;
  end if;

  select var_id into v_variante_id
  from comun_comercio.com_variante
  where var_negocio = p_negocio
    and var_sku = v_sku_gratuito
    and var_activo = true
  limit 1;

  if v_variante_id is null then
    return null;
  end if;

  insert into comun_comercio.com_suscripcion (
    sub_negocio, sub_cliente_id, sub_variante_id, sub_estado,
    sub_frecuencia, sub_monto_periodo, sub_proximo_cobro_en, sub_detalle_suscripcion
  ) values (
    p_negocio, p_usuario_id, v_variante_id, 'ACTIVA',
    'ANUAL', 0.0000, now() + interval '365 days',
    jsonb_build_object(
      'origen', 'ALTA_AUTOMATICA_GRATUITA',
      'plan_codigo', v_sku_gratuito,
      'activado_en', now()
    )
  )
  returning sub_id into v_suscripcion_id;

  if p_negocio = 'tranqi' and v_suscripcion_id is not null then
    insert into comun_comercio.com_derecho_consumo (
      der_negocio, der_suscripcion_id, der_concepto, der_periodo,
      der_incluidos, der_consumidos, der_detalle_derecho
    ) values (
      'tranqi', v_suscripcion_id, 'CONSULTA_TELEMATICA', v_periodo, 1, 0,
      jsonb_build_object('descripcion', '1 Consulta Virtual Gratuita de Bienvenida')
    )
    on conflict (der_suscripcion_id, der_concepto, der_periodo) do nothing;
  end if;

  return v_suscripcion_id;
end;
$$;

revoke all on function comun_comercio.com_fn_asegurar_suscripcion_gratuita(uuid, text) from public, anon;
grant execute on function comun_comercio.com_fn_asegurar_suscripcion_gratuita(uuid, text) to authenticated, service_role;

-- 4.11 Tranqi: cerrar bypass de pago en tranqui_legal.trq_fn_reservar_cita
create or replace function tranqui_legal.trq_fn_reservar_cita(
  p_materia_id uuid,
  p_inicio_en timestamptz,
  p_variante_id uuid default null,
  p_modalidad text default 'virtual',
  p_motivo text default null,
  p_caso_id uuid default null,
  p_provincia_id uuid default null,
  p_origen text default 'panel',
  p_pago_id uuid default null,
  p_confirmar_inmediato boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cliente uuid := auth.uid();
  v_es_staff boolean :=
    comun_seguridad.seg_fn_es_contexto_servicio()
    or comun_seguridad.seg_fn_es_operador_o_admin_negocio('tranqi');
  v_materia_id uuid := p_materia_id;
  v_materia_defecto_nombre text := 'Civil';
  v_permitir_sin_prof boolean := true;
  v_direccion_defecto text;
  v_zona_horaria text := 'America/Guayaquil';
  v_max_citas int := 1;
  v_fechas_esp jsonb := '[]'::jsonb;
  v_fecha_cita_txt text;
  v_regla_fecha jsonb;
  v_citas_ocupadas int := 0;
  v_dur int;
  v_precio_variante numeric := 0;
  v_fin timestamptz;
  v_candidatos uuid[];
  v_prof uuid;
  v_abogado uuid;
  v_suscripcion uuid;
  v_derecho uuid;
  v_cobertura text := 'pendiente';
  v_estado_cita text := 'propuesta';
  v_confirmada_en timestamptz := null;
  v_asignacion text := 'turno';
  v_reserva uuid := null;
  v_cita uuid;
  v_concepto text;
  v_pago_valido boolean := false;
begin
  if v_cliente is null then
    raise exception 'Sesion no encontrada';
  end if;
  if p_inicio_en <= now() - interval '5 minutes' then
    raise exception 'Esa fecha ya paso. Elige un horario futuro.';
  end if;

  select
    coalesce(cgn_permitir_sin_profesional, true),
    coalesce(cgn_detalle_config->>'materia_defecto_nombre', 'Civil'),
    cgn_direccion_presencial,
    cgn_duracion_cita_min,
    coalesce(cgn_zona_horaria, 'America/Guayaquil'),
    greatest(1, coalesce(cgn_max_citas_simultaneas, (cgn_detalle_config->>'max_citas_simultaneas')::int, 1)),
    coalesce(cgn_fechas_especiales, cgn_detalle_config->'fechas_especiales', '[]'::jsonb)
  into
    v_permitir_sin_prof, v_materia_defecto_nombre, v_direccion_defecto,
    v_dur, v_zona_horaria, v_max_citas, v_fechas_esp
  from comun_agenda.age_config_negocio
  where cgn_negocio = 'tranqi'
    and cgn_eliminado_en is null;

  if v_materia_id is null or not exists (
    select 1 from tranqui_legal.trq_materia where mat_id = v_materia_id and mat_activa = true
  ) then
    select mat_id into v_materia_id
    from tranqui_legal.trq_materia
    where mat_activa = true
      and lower(mat_nombre) = lower(coalesce(v_materia_defecto_nombre, 'Civil'))
    limit 1;

    if v_materia_id is null then
      select mat_id into v_materia_id
      from tranqui_legal.trq_materia
      where mat_activa = true
      order by mat_nombre
      limit 1;
    end if;
  end if;

  select coalesce((v.var_detalle_variante->>'duracion_min')::int, v_dur, 45),
         coalesce(v.var_detalle_variante->>'concepto_derecho', 'CONSULTA_TELEMATICA'),
         coalesce(v.var_precio, 0)
    into v_dur, v_concepto, v_precio_variante
  from comun_comercio.com_variante v
  where v.var_id = p_variante_id;

  v_dur := coalesce(v_dur, 45);
  v_concepto := coalesce(v_concepto, 'CONSULTA_TELEMATICA');
  v_precio_variante := coalesce(v_precio_variante, 0);
  v_fin := p_inicio_en + make_interval(mins => v_dur);

  v_fecha_cita_txt := to_char((p_inicio_en at time zone v_zona_horaria)::date, 'YYYY-MM-DD');
  if jsonb_typeof(v_fechas_esp) = 'array' then
    select e into v_regla_fecha
    from jsonb_array_elements(v_fechas_esp) e
    where (e->>'fecha') = v_fecha_cita_txt
    limit 1;
  end if;

  if v_regla_fecha is not null then
    if coalesce((v_regla_fecha->>'cerrado_total')::boolean, false) then
      raise exception 'No hay atención habilitada en la fecha seleccionada (%).', coalesce(v_regla_fecha->>'nombre', v_fecha_cita_txt);
    end if;
    if p_modalidad = 'presencial' and not coalesce((v_regla_fecha->>'habilitar_presencial')::boolean, false) then
      raise exception 'En esta fecha (%) solo está habilitada la atención por teleconsulta.', coalesce(v_regla_fecha->>'nombre', v_fecha_cita_txt);
    end if;
    if p_modalidad = 'virtual' and not coalesce((v_regla_fecha->>'habilitar_virtual')::boolean, true) then
      raise exception 'En esta fecha (%) no está habilitada la modalidad telemática.', coalesce(v_regla_fecha->>'nombre', v_fecha_cita_txt);
    end if;
    v_max_citas := greatest(1, coalesce((v_regla_fecha->>'max_citas_simultaneas')::int, v_max_citas));
  end if;

  select count(*)::int into v_citas_ocupadas
  from tranqui_legal.trq_cita ct
  where ct.cit_eliminado_en is null
    and ct.cit_estado <> 'cancelada'
    and tstzrange(
      ct.cit_inicio_en,
      coalesce(ct.cit_fin_en, ct.cit_inicio_en + make_interval(mins => v_dur)),
      '[)'
    ) && tstzrange(p_inicio_en, v_fin, '[)');

  if v_citas_ocupadas >= v_max_citas then
    raise exception 'El cupo máximo de citas (%) para esta fecha y hora ya fue reservado. Por favor selecciona otro horario.', v_max_citas;
  end if;

  v_candidatos := tranqui_legal.trq_fn_candidatos_materia(v_materia_id, p_provincia_id);
  if array_length(v_candidatos, 1) is not null then
    v_prof := comun_agenda.age_fn_siguiente_en_turno(v_candidatos, p_inicio_en, v_fin, p_modalidad);
  end if;

  if v_prof is not null then
    select a.abg_id into v_abogado
    from tranqui_legal.trq_abogado a
    join comun_agenda.age_profesional p on p.agp_usuario_id = a.abg_usuario_id
    where p.agp_id = v_prof and a.abg_estado = 'verificado';
    v_asignacion := 'turno';
  else
    if not coalesce(v_permitir_sin_prof, true) then
      raise exception 'No hay abogados con agenda disponible en ese horario. Prueba con otro horario.';
    end if;
    v_abogado := null;
    v_asignacion := 'contingencia';
  end if;

  -- 2. Resolver cobertura y pago con validación estricta en BDD
  if p_pago_id is not null then
    select exists (
      select 1
      from comun_comercio.com_transaccion_pago t
      where t.pag_id = p_pago_id
        and t.pag_estado = 'APROBADO'
        and t.pag_eliminado_en is null
        and (v_es_staff or t.pag_cliente_id = v_cliente)
    ) into v_pago_valido;

    if not v_pago_valido then
      raise exception 'El pago indicado no existe, no está aprobado o no pertenece a tu cuenta.'
        using errcode = '42501';
    end if;

    v_cobertura := 'pagada';
    v_estado_cita := 'confirmada';
    v_confirmada_en := now();
  else
    select s.sub_id into v_suscripcion
    from comun_comercio.com_suscripcion s
    where s.sub_cliente_id = v_cliente
      and s.sub_negocio = 'tranqi'
      and s.sub_estado = 'ACTIVA'
      and s.sub_eliminado_en is null
    order by s.sub_creado_en desc
    limit 1;

    if v_suscripcion is not null then
      v_derecho := comun_comercio.com_fn_consumir_derecho(v_suscripcion, v_concepto, null);
      if v_derecho is not null then
        v_cobertura := 'plan';
        v_estado_cita := 'confirmada';
        v_confirmada_en := now();
      end if;
    end if;

    -- Solo confirmar sin pago ni cupo de plan si es cortesía/gratuita o lo fuerza personal autorizado
    if v_cobertura = 'pendiente' and (p_variante_id is null or v_precio_variante <= 0) then
      v_cobertura := 'cortesia';
      v_estado_cita := 'confirmada';
      v_confirmada_en := now();
    elsif v_cobertura = 'pendiente' and p_confirmar_inmediato and v_es_staff then
      v_cobertura := 'pagada';
      v_estado_cita := 'confirmada';
      v_confirmada_en := now();
    end if;
  end if;

  if v_prof is not null then
    insert into comun_agenda.age_reserva (
      res_profesional_id, res_negocio, res_cliente_id, res_variante_id,
      res_inicio_en, res_fin_en, res_estado, res_modalidad, res_referencia_tabla)
    values (
      v_prof, 'tranqi', v_cliente, p_variante_id,
      p_inicio_en, v_fin, v_estado_cita, p_modalidad, 'tranqui_legal.trq_cita')
    returning res_id into v_reserva;
  end if;

  insert into tranqui_legal.trq_cita (
    cit_caso_id, cit_cliente_id, cit_abogado_id, cit_materia_id,
    cit_inicio_en, cit_fin_en, cit_modalidad, cit_estado, cit_motivo,
    cit_lugar, cit_reserva_id, cit_variante_id, cit_origen, cit_asignacion,
    cit_cobertura, cit_pago_id, cit_derecho_id, cit_confirmada_en)
  values (
    p_caso_id, v_cliente, v_abogado, v_materia_id,
    p_inicio_en, v_fin, p_modalidad, v_estado_cita, p_motivo,
    case when p_modalidad = 'presencial' then v_direccion_defecto else null end,
    v_reserva, p_variante_id, p_origen, v_asignacion,
    v_cobertura, p_pago_id, v_derecho, v_confirmada_en)
  returning cit_id into v_cita;

  if v_reserva is not null then
    update comun_agenda.age_reserva
       set res_referencia_id = v_cita, res_actualizado_en = now()
     where res_id = v_reserva;
  end if;

  return v_cita;
end;
$$;

revoke all on function tranqui_legal.trq_fn_reservar_cita(uuid, timestamptz, uuid, text, text, uuid, uuid, text, uuid, boolean) from public, anon;
grant execute on function tranqui_legal.trq_fn_reservar_cita(uuid, timestamptz, uuid, text, text, uuid, uuid, text, uuid, boolean) to authenticated, service_role;

-- 4.12 Tranqi CRM: trq_fn_sincronizar_leads_crm (solo staff Tranqi o service_role + search_path = '')
create or replace function tranqui_legal.trq_fn_sincronizar_leads_crm()
returns table (
  total_sincronizados int,
  total_existentes int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count int := 0;
  v_exist int := 0;
  v_ident text;
begin
  if not comun_seguridad.seg_fn_es_contexto_servicio()
     and not comun_seguridad.seg_fn_es_operador_o_admin_negocio('tranqi') then
    raise exception 'No autorizado para sincronizar leads CRM'
      using errcode = '42501';
  end if;

  for r in
    select u.usu_id, u.usu_nombres, u.usu_apellidos, u.usu_correo, u.usu_whatsapp, u.usu_cedula
    from comun_seguridad.seg_usuario u
  loop
    if exists (select 1 from tranqui_legal.trq_cliente_perfil where clp_usuario_id = r.usu_id) then
      v_exist := v_exist + 1;
    else
      if r.usu_cedula is not null and trim(r.usu_cedula) <> '' then
        v_ident := trim(r.usu_cedula);
      else
        v_ident := 'WEB-' || upper(substr(r.usu_id::text, 1, 8));
      end if;

      if exists (select 1 from tranqui_legal.trq_cliente_perfil where clp_identificacion = v_ident) then
        v_ident := 'WEB-' || upper(substr(r.usu_id::text, 1, 8));
      end if;

      insert into tranqui_legal.trq_cliente_perfil (
        clp_usuario_id, clp_tipo_personeria, clp_tipo_identificacion, clp_identificacion,
        clp_nombres, clp_apellidos, clp_correo, clp_celular, clp_origen_registro,
        clp_activo, clp_detalle_cliente
      ) values (
        r.usu_id, 'natural', 'cedula', v_ident,
        coalesce(nullif(trim(r.usu_nombres), ''), split_part(r.usu_correo, '@', 1)),
        coalesce(r.usu_apellidos, ''), r.usu_correo, r.usu_whatsapp, 'web', true,
        jsonb_build_object(
          'estado_crm', 'PROSPECTO',
          'auto_lead_web', true,
          'fecha_prospecto', now()
        )
      )
      on conflict (clp_usuario_id) do nothing;

      v_count := v_count + 1;
    end if;
  end loop;

  return query select v_count, v_exist;
end;
$$;

revoke all on function tranqui_legal.trq_fn_sincronizar_leads_crm() from public, anon;
grant execute on function tranqui_legal.trq_fn_sincronizar_leads_crm() to authenticated, service_role;


-- ------------------------------------------------------------------------------
-- BLOQUE 5: FIJAR search_path = '' EN WRAPPERS public.* Y FUNCIONES MCP
-- ------------------------------------------------------------------------------
do $$
declare
  v_sig text;
  v_wrappers text[] := array[
    'public.seg_fn_validar_token_mcp(text, text)',
    'public.seg_fn_listar_tokens_mcp(text)',
    'public.seg_fn_generar_token_mcp(text, text, jsonb, timestamptz)',
    'public.seg_fn_revocar_token_mcp(uuid)',
    'comun_seguridad.seg_fn_validar_token_mcp(text, text)',
    'comun_seguridad.seg_fn_listar_tokens_mcp(text)',
    'comun_seguridad.seg_fn_generar_token_mcp(text, text, jsonb, timestamptz)',
    'comun_seguridad.seg_fn_revocar_token_mcp(uuid)',
    'public.com_fn_obtener_categorias_catalogo(text)',
    'public.com_fn_obtener_catalogo_productos(text, text)',
    'public.com_fn_obtener_categorias_con_uso(text)',
    'public.tnk_fn_buscar_catalogo_conversacional(text, text, numeric, text, text)'
  ];
begin
  foreach v_sig in array v_wrappers loop
    if to_regprocedure(v_sig) is not null then
      execute format('alter function %s set search_path = ''''', v_sig);
    end if;
  end loop;

  -- Revocar PUBLIC/anon en gestión de tokens MCP (solo validar_token_mcp puede ser llamado por anon/server)
  foreach v_sig in array array[
    'public.seg_fn_listar_tokens_mcp(text)',
    'public.seg_fn_generar_token_mcp(text, text, jsonb, timestamptz)',
    'public.seg_fn_revocar_token_mcp(uuid)',
    'comun_seguridad.seg_fn_listar_tokens_mcp(text)',
    'comun_seguridad.seg_fn_generar_token_mcp(text, text, jsonb, timestamptz)',
    'comun_seguridad.seg_fn_revocar_token_mcp(uuid)'
  ] loop
    if to_regprocedure(v_sig) is not null then
      execute format('revoke all on function %s from public, anon', v_sig);
      execute format('grant execute on function %s to authenticated, service_role', v_sig);
    end if;
  end loop;
end $$;


-- ------------------------------------------------------------------------------
-- BLOQUE 6: TRIGGERS DE AUDITORÍA OBLIGATORIOS FALTANTES (AGENTS.md Regla 2)
-- ------------------------------------------------------------------------------
do $$
begin
  if to_regclass('comun_seguridad.seg_dispositivo_push') is not null then
    drop trigger if exists trg_auditoria_seg_dispositivo_push on comun_seguridad.seg_dispositivo_push;
    create trigger trg_auditoria_seg_dispositivo_push
      after insert or update or delete on comun_seguridad.seg_dispositivo_push
      for each row execute function comun_auditoria.aud_fn_auditar_tabla();
  end if;

  if to_regclass('comun_seguridad.seg_preferencia_notificacion') is not null then
    drop trigger if exists trg_auditoria_seg_preferencia_notificacion on comun_seguridad.seg_preferencia_notificacion;
    create trigger trg_auditoria_seg_preferencia_notificacion
      after insert or update or delete on comun_seguridad.seg_preferencia_notificacion
      for each row execute function comun_auditoria.aud_fn_auditar_tabla();
  end if;

  if to_regclass('tranqui_legal.trq_plantilla_contrato') is not null then
    drop trigger if exists trg_auditoria_trq_plantilla_contrato on tranqui_legal.trq_plantilla_contrato;
    create trigger trg_auditoria_trq_plantilla_contrato
      after insert or update or delete on tranqui_legal.trq_plantilla_contrato
      for each row execute function comun_auditoria.aud_fn_auditar_tabla();
  end if;

  if to_regclass('comun_comercio.com_compliance_score_historico') is not null then
    drop trigger if exists trg_auditoria_com_compliance_score_historico on comun_comercio.com_compliance_score_historico;
    create trigger trg_auditoria_com_compliance_score_historico
      after insert or update or delete on comun_comercio.com_compliance_score_historico
      for each row execute function comun_auditoria.aud_fn_auditar_tabla();
  end if;
end $$;


-- ------------------------------------------------------------------------------
-- BLOQUE 7: ENDURECIMIENTO DE POLÍTICAS DE STORAGE (catalogo y comun-publico)
-- ------------------------------------------------------------------------------
-- Evita que clientes autenticados comunes sobrescriban o borren imágenes del
-- catálogo o archivos internos de taller/entregas/chat de equipo.
-- Se mantienen intactas las subidas públicas acotadas de comprobantes de
-- transferencia y medios de tarjetas dedicatorias para checkout de invitados.
drop policy if exists catalogo_imagenes_authenticated_insert on storage.objects;
create policy catalogo_imagenes_authenticated_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'catalogo'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
  );

drop policy if exists catalogo_imagenes_authenticated_update on storage.objects;
create policy catalogo_imagenes_authenticated_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'catalogo'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
  )
  with check (
    bucket_id = 'catalogo'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
  );

drop policy if exists catalogo_imagenes_authenticated_delete on storage.objects;
create policy catalogo_imagenes_authenticated_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'catalogo'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
  );

drop policy if exists "operaciones_taller_y_entregas_insert_autenticado" on storage.objects;
create policy "operaciones_taller_y_entregas_insert_autenticado"
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comun-publico'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
    and (
      name like 'inventario-rosas/%'
      or name like 'entrega-inmediata/%'
      or name like 'evidencias-entregas/%'
      or name like 'informes-entregas/%'
      or name like 'omnicanal-media/%'
      or name like 'chat-equipo/%'
    )
  );

drop policy if exists "operaciones_taller_y_entregas_update_autenticado" on storage.objects;
create policy "operaciones_taller_y_entregas_update_autenticado"
  on storage.objects
  for update to authenticated
  using (
    bucket_id = 'comun-publico'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
    and (
      name like 'inventario-rosas/%'
      or name like 'entrega-inmediata/%'
      or name like 'evidencias-entregas/%'
      or name like 'informes-entregas/%'
      or name like 'omnicanal-media/%'
      or name like 'chat-equipo/%'
    )
  )
  with check (
    bucket_id = 'comun-publico'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
    and (
      name like 'inventario-rosas/%'
      or name like 'entrega-inmediata/%'
      or name like 'evidencias-entregas/%'
      or name like 'informes-entregas/%'
      or name like 'omnicanal-media/%'
      or name like 'chat-equipo/%'
    )
  );

drop policy if exists "variedades_rosas_insert_autenticado" on storage.objects;
create policy "variedades_rosas_insert_autenticado"
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comun-publico'
    and comun_seguridad.seg_fn_es_staff_cualquier_negocio()
    and name like 'variedades-rosas/%'
  );

notify pgrst, 'reload schema';
