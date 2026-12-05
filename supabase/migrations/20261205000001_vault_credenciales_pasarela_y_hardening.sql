-- ==============================================================================
-- Migración: 20261205000001_vault_credenciales_pasarela_y_hardening.sql
-- Requerimientos: PLT-009 / TRQ-ADM-004 / TNK-002 / seguridad-y-datos.md §5 y §7
-- Descripción:
--   1. Migra las credenciales privadas de pasarelas de pago (PLUX: cliente_id,
--      clave_secreta; Payphone: token) desde texto plano en
--      `comun_comercio.com_pasarela_configuracion.psc_credenciales_privadas`
--      hacia cifrado AEAD (libsodium) en Supabase Vault (`vault.secrets`),
--      referenciado por la nueva columna `psc_secreto_id uuid`.
--   2. Instala un trigger `BEFORE INSERT OR UPDATE` que cifra automáticamente
--      en Vault cualquier secreto escrito en `psc_credenciales_privadas` y vacía
--      esa columna a `'{}'::jsonb` ANTES de persistir la fila y ANTES de que
--      corra el trigger de auditoría (`aud_fn_auditar_tabla()`), impidiendo que
--      vuelvan a grabarse secretos en claro en tabla ni en auditoría.
--   3. Actualiza `com_fn_guardar_configuracion_pasarela` y
--      `com_fn_credenciales_webhook_plux` (y agrega
--      `com_fn_credenciales_pasarela_privadas`, solo `service_role`) para leer y
--      escribir secretos exclusivamente desde Supabase Vault.
--   4. Elimina las vistas legadas inseguras `public.com_pasarela_configuracion`
--      y `public.com_transaccion_pago` (creadas sin `security_invoker` en
--      20260906000004) y refuerza permisos por columna en `com_pasarela_configuracion`.
--   5. Redacta en `comun_auditoria.aud_registro` el contenido histórico en claro
--      de `psc_credenciales_privadas` (cumplimiento seguridad-y-datos.md §5).
-- ==============================================================================

create extension if not exists supabase_vault with schema vault;

-- ------------------------------------------------------------------------------
-- 1. Eliminar vistas legadas inseguras en public (evita bypass de RLS/columnas)
-- ------------------------------------------------------------------------------
drop view if exists public.com_pasarela_configuracion;
drop view if exists public.com_transaccion_pago;

-- ------------------------------------------------------------------------------
-- 2. Columna de referencia a Vault y endurecimiento de privilegios por columna
-- ------------------------------------------------------------------------------
alter table comun_comercio.com_pasarela_configuracion
  add column if not exists psc_secreto_id uuid;

revoke all on comun_comercio.com_pasarela_configuracion from anon;
revoke select on comun_comercio.com_pasarela_configuracion from authenticated;

grant select (
  psc_id,
  psc_secuencial,
  psc_negocio,
  psc_pasarela,
  psc_nombre_visible,
  psc_ambiente,
  psc_activo,
  psc_credenciales_publicas,
  psc_comision_porcentaje,
  psc_comision_fija,
  psc_orden_visual,
  psc_detalle_pasarela,
  psc_creado_en,
  psc_actualizado_en,
  psc_eliminado_en
) on comun_comercio.com_pasarela_configuracion to authenticated;

-- ------------------------------------------------------------------------------
-- 3. Helpers internos para custodia cifrada en Supabase Vault
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_upsert_pasarela_vault_secreto(
  p_secreto_actual_id uuid,
  p_valor text,
  p_nombre text,
  p_descripcion text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_secreto_actual_id;
begin
  if p_valor is null or btrim(p_valor) = '' then
    return v_id;
  end if;

  if v_id is not null and not exists (select 1 from vault.secrets where id = v_id) then
    v_id := null;
  end if;

  if v_id is null then
    select id into v_id
    from vault.secrets
    where name = p_nombre
    limit 1;
  end if;

  if v_id is null then
    v_id := vault.create_secret(btrim(p_valor), p_nombre, p_descripcion);
  else
    perform vault.update_secret(v_id, btrim(p_valor));
  end if;

  return v_id;
end;
$$;

revoke execute on function comun_comercio.com_fn_upsert_pasarela_vault_secreto(uuid, text, text, text) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_upsert_pasarela_vault_secreto(uuid, text, text, text) to service_role;

create or replace function comun_comercio.com_fn_leer_secreto_pasarela_json(p_secreto_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_texto text;
  v_json jsonb;
begin
  if p_secreto_id is null then
    return '{}'::jsonb;
  end if;

  select d.decrypted_secret
    into v_texto
    from vault.decrypted_secrets d
   where d.id = p_secreto_id
   limit 1;

  if v_texto is null or btrim(v_texto) = '' then
    return '{}'::jsonb;
  end if;

  v_json := v_texto::jsonb;
  if jsonb_typeof(v_json) = 'object' then
    return v_json;
  end if;
  return '{}'::jsonb;
exception when others then
  return '{}'::jsonb;
end;
$$;

revoke execute on function comun_comercio.com_fn_leer_secreto_pasarela_json(uuid) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_leer_secreto_pasarela_json(uuid) to service_role;

-- ------------------------------------------------------------------------------
-- 4. Trigger BEFORE INSERT OR UPDATE: cifra cualquier secreto en Vault y limpia
--    psc_credenciales_privadas ANTES de guardar y ANTES del trigger de auditoría
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_trg_cifrar_credenciales_pasarela()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio_norm text;
  v_pasarela_norm text;
  v_secreto_id uuid;
  v_existente jsonb;
  v_combinado jsonb;
  v_nombre_secreto text;
begin
  if tg_op = 'UPDATE' and new.psc_secreto_id is null and old.psc_secreto_id is not null then
    new.psc_secreto_id := old.psc_secreto_id;
  end if;

  if new.psc_credenciales_privadas is not null
     and jsonb_typeof(new.psc_credenciales_privadas) = 'object'
     and new.psc_credenciales_privadas <> '{}'::jsonb then

    v_negocio_norm := lower(btrim(coalesce(new.psc_negocio, 'tranqi')));
    v_pasarela_norm := lower(btrim(coalesce(new.psc_pasarela, 'plux')));
    v_nombre_secreto := 'com_pasarela_' || v_negocio_norm || '_' || v_pasarela_norm;

    v_existente := comun_comercio.com_fn_leer_secreto_pasarela_json(new.psc_secreto_id);
    v_combinado := v_existente || new.psc_credenciales_privadas;

    v_secreto_id := comun_comercio.com_fn_upsert_pasarela_vault_secreto(
      new.psc_secreto_id,
      v_combinado::text,
      v_nombre_secreto,
      'Credenciales privadas cifradas de pasarela ' || upper(v_pasarela_norm) || ' (' || v_negocio_norm || ')'
    );

    new.psc_secreto_id := v_secreto_id;
    new.psc_credenciales_privadas := '{}'::jsonb;
    new.psc_detalle_pasarela := coalesce(new.psc_detalle_pasarela, '{}'::jsonb)
      || jsonb_build_object('credenciales_en_vault', true);
  else
    new.psc_credenciales_privadas := '{}'::jsonb;
  end if;

  return new;
end;
$$;

revoke execute on function comun_comercio.com_fn_trg_cifrar_credenciales_pasarela() from public, anon, authenticated;

drop trigger if exists trg_com_pasarela_cifrar_credenciales_vault on comun_comercio.com_pasarela_configuracion;
create trigger trg_com_pasarela_cifrar_credenciales_vault
  before insert or update on comun_comercio.com_pasarela_configuracion
  for each row execute function comun_comercio.com_fn_trg_cifrar_credenciales_pasarela();

-- ------------------------------------------------------------------------------
-- 5. Migrar a Vault todas las credenciales privadas ya existentes en la tabla
-- ------------------------------------------------------------------------------
update comun_comercio.com_pasarela_configuracion
   set psc_credenciales_privadas = psc_credenciales_privadas,
       psc_actualizado_en = now()
 where psc_credenciales_privadas is not null
   and psc_credenciales_privadas <> '{}'::jsonb;

-- ------------------------------------------------------------------------------
-- 6. Actualizar RPCs de lectura de secretos (solo service_role) para usar Vault
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_credenciales_webhook_plux(p_negocio text)
returns table (cliente_id text, clave_secreta text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tranqi'));
  v_fila comun_comercio.com_pasarela_configuracion%rowtype;
  v_priv jsonb;
begin
  select *
    into v_fila
    from comun_comercio.com_pasarela_configuracion
   where comun_seguridad.seg_fn_normalizar_negocio(psc_negocio) = v_negocio
     and upper(psc_pasarela) = 'PLUX'
     and psc_activo = true
     and psc_eliminado_en is null
   limit 1;

  if not found then
    return;
  end if;

  v_priv := comun_comercio.com_fn_leer_secreto_pasarela_json(v_fila.psc_secreto_id);
  if v_priv = '{}'::jsonb and v_fila.psc_credenciales_privadas is not null then
    v_priv := v_fila.psc_credenciales_privadas;
  end if;

  return query
  select
    nullif(btrim(v_priv ->> 'cliente_id'), ''),
    nullif(btrim(v_priv ->> 'clave_secreta'), '');
end;
$$;

revoke execute on function comun_comercio.com_fn_credenciales_webhook_plux(text) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_credenciales_webhook_plux(text) to service_role;

create or replace function comun_comercio.com_fn_credenciales_pasarela_privadas(
  p_negocio text,
  p_pasarela text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tranqi'));
  v_pasarela text := upper(btrim(coalesce(p_pasarela, 'PLUX')));
  v_secreto_id uuid;
begin
  select psc_secreto_id
    into v_secreto_id
    from comun_comercio.com_pasarela_configuracion
   where comun_seguridad.seg_fn_normalizar_negocio(psc_negocio) = v_negocio
     and upper(psc_pasarela) = v_pasarela
     and psc_eliminado_en is null
   limit 1;

  return comun_comercio.com_fn_leer_secreto_pasarela_json(v_secreto_id);
end;
$$;

revoke execute on function comun_comercio.com_fn_credenciales_pasarela_privadas(text, text) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_credenciales_pasarela_privadas(text, text) to service_role;

-- ------------------------------------------------------------------------------
-- 7. Actualizar RPC de guardado para custodiar secretos directamente en Vault
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_guardar_configuracion_pasarela(
  p_negocio text,
  p_pasarela text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tinkay'));
  v_pasarela text := upper(btrim(coalesce(p_pasarela, 'PLUX')));
  v_otra text;
  v_ahora timestamptz := now();
  v_nombre_visible text;
  v_ambiente text;
  v_activo boolean;
  v_orden int;
  v_cred_pub jsonb;
  v_cred_priv_nueva jsonb;
  v_detalle jsonb;
  v_secreto_actual_id uuid;
  v_priv_actual jsonb;
  v_priv_final jsonb;
  v_secreto_final_id uuid;
  v_nombre_secreto text;
  v_nombre_comercio text;
  v_alguna_activa boolean := false;
  v_det_cfg jsonb;
  v_tienda_checkout jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Debes iniciar sesión para actualizar la pasarela de pagos.');
  end if;

  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para administrar pasarelas de pago en este negocio.');
  end if;

  if v_pasarela not in ('PLUX', 'PAYPHONE') then
    return jsonb_build_object('ok', false, 'error', 'Pasarela no soportada. Usa PLUX o PAYPHONE.');
  end if;
  v_otra := case when v_pasarela = 'PLUX' then 'PAYPHONE' else 'PLUX' end;

  v_nombre_visible := coalesce(
    nullif(btrim(p_payload->>'nombre_visible'), ''),
    case when v_pasarela = 'PLUX'
      then 'PLUX (Tarjeta de Crédito / Débito)'
      else 'Payphone (Tarjetas Visa / MasterCard / Diners y Saldo)'
    end
  );
  v_ambiente := case
    when upper(btrim(coalesce(p_payload->>'ambiente', 'PRUEBAS'))) = 'PRODUCCION' then 'PRODUCCION'
    else 'PRUEBAS'
  end;
  v_activo := coalesce((p_payload->>'activo')::boolean, false);
  v_orden := coalesce(
    nullif(p_payload->>'orden_visual', '')::int,
    case when v_pasarela = 'PLUX' then 1 else 2 end
  );
  v_cred_pub := case
    when jsonb_typeof(p_payload->'credenciales_publicas') = 'object' then p_payload->'credenciales_publicas'
    else '{}'::jsonb
  end;
  v_cred_priv_nueva := case
    when jsonb_typeof(p_payload->'credenciales_privadas') = 'object' then p_payload->'credenciales_privadas'
    else null
  end;
  v_detalle := case
    when jsonb_typeof(p_payload->'detalle_pasarela') = 'object' then p_payload->'detalle_pasarela'
    else '{}'::jsonb
  end;

  select psc_secreto_id
    into v_secreto_actual_id
    from comun_comercio.com_pasarela_configuracion
   where psc_negocio = v_negocio
     and psc_pasarela = v_pasarela
   limit 1;

  v_secreto_final_id := v_secreto_actual_id;

  if v_cred_priv_nueva is not null and v_cred_priv_nueva <> '{}'::jsonb then
    v_priv_actual := comun_comercio.com_fn_leer_secreto_pasarela_json(v_secreto_actual_id);
    v_priv_final := v_priv_actual || v_cred_priv_nueva;
    v_nombre_secreto := 'com_pasarela_' || lower(v_negocio) || '_' || lower(v_pasarela);

    v_secreto_final_id := comun_comercio.com_fn_upsert_pasarela_vault_secreto(
      v_secreto_actual_id,
      v_priv_final::text,
      v_nombre_secreto,
      'Credenciales privadas cifradas de pasarela ' || v_pasarela || ' (' || v_negocio || ')'
    );
  end if;

  if v_secreto_final_id is not null then
    v_detalle := v_detalle || jsonb_build_object('credenciales_en_vault', true);
  end if;

  insert into comun_comercio.com_pasarela_configuracion (
    psc_negocio,
    psc_pasarela,
    psc_nombre_visible,
    psc_ambiente,
    psc_activo,
    psc_orden_visual,
    psc_credenciales_publicas,
    psc_credenciales_privadas,
    psc_secreto_id,
    psc_detalle_pasarela,
    psc_actualizado_en,
    psc_eliminado_en
  ) values (
    v_negocio,
    v_pasarela,
    v_nombre_visible,
    v_ambiente,
    v_activo,
    v_orden,
    v_cred_pub,
    '{}'::jsonb,
    v_secreto_final_id,
    v_detalle,
    v_ahora,
    null
  )
  on conflict (psc_negocio, psc_pasarela) do update
    set psc_nombre_visible = excluded.psc_nombre_visible,
        psc_ambiente = excluded.psc_ambiente,
        psc_activo = excluded.psc_activo,
        psc_orden_visual = excluded.psc_orden_visual,
        psc_credenciales_publicas = excluded.psc_credenciales_publicas,
        psc_credenciales_privadas = '{}'::jsonb,
        psc_secreto_id = coalesce(excluded.psc_secreto_id, comun_comercio.com_pasarela_configuracion.psc_secreto_id),
        psc_detalle_pasarela = excluded.psc_detalle_pasarela,
        psc_actualizado_en = v_ahora,
        psc_eliminado_en = null;

  if v_activo then
    update comun_comercio.com_pasarela_configuracion
       set psc_activo = false,
           psc_actualizado_en = v_ahora
     where comun_seguridad.seg_fn_normalizar_negocio(psc_negocio) = v_negocio
       and upper(psc_pasarela) = v_otra
       and psc_eliminado_en is null;
  end if;

  select exists (
    select 1
      from comun_comercio.com_pasarela_configuracion
     where comun_seguridad.seg_fn_normalizar_negocio(psc_negocio) = v_negocio
       and upper(psc_pasarela) in ('PLUX', 'PAYPHONE')
       and psc_activo = true
       and psc_eliminado_en is null
  )
    into v_alguna_activa;

  v_nombre_comercio := case v_negocio
    when 'tinkay' then 'Tinkay Floristería'
    when 'margaritas' then 'Margaritas Floristería'
    when 'fastfix' then 'FastFix Home'
    else 'Tranqi'
  end;

  insert into comun_configuracion.cfg_negocio (cfg_negocio, cfg_nombre_comercial)
  values (v_negocio, v_nombre_comercio)
  on conflict (cfg_negocio) do nothing;

  select coalesce(cfg_detalle_configuracion, '{}'::jsonb)
    into v_det_cfg
    from comun_configuracion.cfg_negocio
   where cfg_negocio = v_negocio;

  v_tienda_checkout := case
    when jsonb_typeof(v_det_cfg -> 'tienda_checkout') = 'object' then v_det_cfg -> 'tienda_checkout'
    else '{}'::jsonb
  end;

  v_tienda_checkout := v_tienda_checkout || jsonb_build_object(
    'tarjetaCreditoHabilitada', v_alguna_activa
  );

  update comun_configuracion.cfg_negocio
     set cfg_detalle_configuracion = v_det_cfg || jsonb_build_object('tienda_checkout', v_tienda_checkout),
         cfg_actualizado_en = v_ahora
   where cfg_negocio = v_negocio;

  return jsonb_build_object(
    'ok', true,
    'negocio', v_negocio,
    'pasarela', v_pasarela,
    'activo', v_activo,
    'tarjeta_habilitada', v_alguna_activa,
    'credenciales_en_vault', v_secreto_final_id is not null
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_guardar_configuracion_pasarela(text, text, jsonb) from public;
grant execute on function comun_comercio.com_fn_guardar_configuracion_pasarela(text, text, jsonb) to authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 8. Sanitizar registros históricos de auditoría con secretos en texto plano
-- ------------------------------------------------------------------------------
update comun_auditoria.aud_registro
   set reg_datos_anteriores = case
         when reg_datos_anteriores is not null
           and (reg_datos_anteriores ? 'psc_credenciales_privadas')
           and reg_datos_anteriores -> 'psc_credenciales_privadas' <> '{}'::jsonb
         then jsonb_set(reg_datos_anteriores, '{psc_credenciales_privadas}', '{}'::jsonb, true)
         else reg_datos_anteriores
       end,
       reg_datos_nuevos = case
         when reg_datos_nuevos is not null
           and (reg_datos_nuevos ? 'psc_credenciales_privadas')
           and reg_datos_nuevos -> 'psc_credenciales_privadas' <> '{}'::jsonb
         then jsonb_set(reg_datos_nuevos, '{psc_credenciales_privadas}', '{}'::jsonb, true)
         else reg_datos_nuevos
       end,
       reg_detalle_registro = coalesce(reg_detalle_registro, '{}'::jsonb)
         || jsonb_build_object('psc_credenciales_privadas_redactadas', true)
 where reg_esquema = 'comun_comercio'
   and reg_tabla = 'com_pasarela_configuracion'
   and (
     (reg_datos_anteriores -> 'psc_credenciales_privadas' is not null
      and reg_datos_anteriores -> 'psc_credenciales_privadas' <> '{}'::jsonb)
     or (reg_datos_nuevos -> 'psc_credenciales_privadas' is not null
      and reg_datos_nuevos -> 'psc_credenciales_privadas' <> '{}'::jsonb)
   );

notify pgrst, 'reload schema';
