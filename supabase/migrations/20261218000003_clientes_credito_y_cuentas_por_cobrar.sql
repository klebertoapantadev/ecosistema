-- ==============================================================================
-- CLIENTES CON CRÉDITO (VIP / CORPORATIVO / CONVENIO) Y CUENTAS POR COBRAR (CxC)
-- 1) Columnas de crédito en com_cliente + columnas de tracking CxC en com_orden_taller
-- 2) Tablas com_cuenta_cobrar_abono (cca_*) y com_cuenta_cobrar_aplicacion (cap_*)
-- 3) RLS + Auditoría + Storage RLS para comprobantes CxC
-- 4) RPCs transaccionales (configurar crédito, cargo retroactivo, registrar abono)
-- 5) Registro y preconfiguración del widget cuentas_por_cobrar
-- ==============================================================================

-- 1. Extensiones a tablas existentes
alter table comun_comercio.com_cliente
  add column if not exists cli_tiene_credito boolean not null default false,
  add column if not exists cli_etiqueta_credito text;

create index if not exists idx_com_cliente_negocio_credito
  on comun_comercio.com_cliente (cli_negocio, cli_tiene_credito)
  where cli_eliminado_en is null and cli_tiene_credito = true;

alter table comun_comercio.com_orden_taller
  add column if not exists ota_cliente_id uuid references comun_comercio.com_cliente(cli_id),
  add column if not exists ota_monto_pagado_usd numeric(12,2) not null default 0.00,
  add column if not exists ota_pagado_en timestamptz;

create index if not exists idx_com_orden_taller_negocio_cxc
  on comun_comercio.com_orden_taller (ota_negocio, ota_estado_pago, ota_fecha_entrega desc)
  where ota_eliminado_en is null
    and (ota_estado_pago in ('CREDITO_PENDIENTE', 'CREDITO_PARCIAL') or ota_metodo_pago = 'CREDITO');

-- 2. Tabla de abonos / cobros recibidos en Cuentas por Cobrar
create table if not exists comun_comercio.com_cuenta_cobrar_abono (
  cca_id uuid primary key default gen_random_uuid(),
  cca_secuencial bigint generated always as identity,
  cca_negocio text not null,
  cca_tipo_deudor text not null default 'CLIENTE_CREDITO',
  cca_cliente_id uuid references comun_comercio.com_cliente(cli_id),
  cca_convenio_codigo text,
  cca_deudor_nombre text not null,
  cca_fecha_pago date not null,
  cca_monto_total numeric(12,2) not null,
  cca_monto_aplicado numeric(12,2) not null default 0.00,
  cca_metodo_pago text not null default 'TRANSFERENCIA',
  cca_banco_origen text,
  cca_numero_comprobante text,
  cca_comprobante_url text,
  cca_observaciones text,
  cca_registrado_por uuid references comun_seguridad.seg_usuario(usu_id),
  cca_registrado_por_nombre text,
  cca_detalle_abono jsonb not null default '{}'::jsonb,
  cca_creado_en timestamptz not null default now(),
  cca_actualizado_en timestamptz not null default now(),
  cca_eliminado_en timestamptz,
  constraint com_cuenta_cobrar_abono_tipo_check
    check (cca_tipo_deudor in ('CLIENTE_CREDITO', 'CONVENIO_EXEQUIALES')),
  constraint com_cuenta_cobrar_abono_monto_check
    check (cca_monto_total > 0 and cca_monto_aplicado >= 0)
);

create index if not exists idx_com_cxc_abono_negocio_fecha
  on comun_comercio.com_cuenta_cobrar_abono (cca_negocio, cca_fecha_pago desc)
  where cca_eliminado_en is null;

create index if not exists idx_com_cxc_abono_cliente
  on comun_comercio.com_cuenta_cobrar_abono (cca_cliente_id)
  where cca_eliminado_en is null and cca_cliente_id is not null;

-- 3. Tabla de aplicaciones (1 cobro -> N órdenes o entregas exequiales)
create table if not exists comun_comercio.com_cuenta_cobrar_aplicacion (
  cap_id uuid primary key default gen_random_uuid(),
  cap_secuencial bigint generated always as identity,
  cap_negocio text not null,
  cap_abono_id uuid not null references comun_comercio.com_cuenta_cobrar_abono(cca_id),
  cap_tipo_origen text not null,
  cap_orden_taller_id uuid references comun_comercio.com_orden_taller(ota_id),
  cap_entrega_id uuid references comun_comercio.com_entrega_evidencia(ent_id),
  cap_monto_aplicado numeric(12,2) not null,
  cap_detalle_aplicacion jsonb not null default '{}'::jsonb,
  cap_creado_en timestamptz not null default now(),
  cap_eliminado_en timestamptz,
  constraint com_cxc_aplicacion_origen_check
    check (cap_tipo_origen in ('ORDEN_TALLER', 'ENTREGA_EXEQUIAL')),
  constraint com_cxc_aplicacion_monto_check
    check (cap_monto_aplicado > 0)
);

create index if not exists idx_com_cxc_aplicacion_abono
  on comun_comercio.com_cuenta_cobrar_aplicacion (cap_abono_id)
  where cap_eliminado_en is null;

create index if not exists idx_com_cxc_aplicacion_orden
  on comun_comercio.com_cuenta_cobrar_aplicacion (cap_orden_taller_id)
  where cap_eliminado_en is null and cap_orden_taller_id is not null;

create index if not exists idx_com_cxc_aplicacion_entrega
  on comun_comercio.com_cuenta_cobrar_aplicacion (cap_entrega_id)
  where cap_eliminado_en is null and cap_entrega_id is not null;

-- 4. RLS obligatorio en ambas tablas nuevas
alter table comun_comercio.com_cuenta_cobrar_abono enable row level security;
alter table comun_comercio.com_cuenta_cobrar_aplicacion enable row level security;

drop policy if exists com_cxc_abono_staff_select on comun_comercio.com_cuenta_cobrar_abono;
create policy com_cxc_abono_staff_select
  on comun_comercio.com_cuenta_cobrar_abono
  for select
  to authenticated
  using (
    cca_eliminado_en is null
    and (
      exists (
        select 1 from comun_seguridad.seg_usuario u
        where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
      )
      or exists (
        select 1 from comun_seguridad.seg_membresia m
        where m.mem_usuario_id = auth.uid()
          and m.mem_negocio = cca_negocio
          and m.mem_estado = 'ACTIVO'
          and m.mem_rol in ('VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
    )
  );

drop policy if exists com_cxc_abono_admin_write on comun_comercio.com_cuenta_cobrar_abono;
create policy com_cxc_abono_admin_write
  on comun_comercio.com_cuenta_cobrar_abono
  for all
  to authenticated
  using (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = auth.uid()
        and m.mem_negocio = cca_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  )
  with check (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = auth.uid()
        and m.mem_negocio = cca_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  );

drop policy if exists com_cxc_aplicacion_staff_select on comun_comercio.com_cuenta_cobrar_aplicacion;
create policy com_cxc_aplicacion_staff_select
  on comun_comercio.com_cuenta_cobrar_aplicacion
  for select
  to authenticated
  using (
    cap_eliminado_en is null
    and (
      exists (
        select 1 from comun_seguridad.seg_usuario u
        where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
      )
      or exists (
        select 1 from comun_seguridad.seg_membresia m
        where m.mem_usuario_id = auth.uid()
          and m.mem_negocio = cap_negocio
          and m.mem_estado = 'ACTIVO'
          and m.mem_rol in ('VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
    )
  );

drop policy if exists com_cxc_aplicacion_admin_write on comun_comercio.com_cuenta_cobrar_aplicacion;
create policy com_cxc_aplicacion_admin_write
  on comun_comercio.com_cuenta_cobrar_aplicacion
  for all
  to authenticated
  using (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = auth.uid()
        and m.mem_negocio = cap_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  )
  with check (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = auth.uid()
        and m.mem_negocio = cap_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  );

grant select, insert, update on comun_comercio.com_cuenta_cobrar_abono to authenticated;
grant select, insert, update on comun_comercio.com_cuenta_cobrar_aplicacion to authenticated;

-- 5. Auditoría automática obligatoria
drop trigger if exists trg_auditoria_com_cuenta_cobrar_abono on comun_comercio.com_cuenta_cobrar_abono;
create trigger trg_auditoria_com_cuenta_cobrar_abono
  after insert or update or delete on comun_comercio.com_cuenta_cobrar_abono
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

drop trigger if exists trg_auditoria_com_cuenta_cobrar_aplicacion on comun_comercio.com_cuenta_cobrar_aplicacion;
create trigger trg_auditoria_com_cuenta_cobrar_aplicacion
  after insert or update or delete on comun_comercio.com_cuenta_cobrar_aplicacion
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

-- 6. Storage RLS para comprobantes de abonos CxC
drop policy if exists "cxc_comprobantes_insert_autenticado" on storage.objects;
create policy "cxc_comprobantes_insert_autenticado"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'comun-publico'
    and (
      name like 'cxc-comprobantes/%'
      or name like 'tinkay/cxc-comprobantes/%'
      or name like 'margaritas/cxc-comprobantes/%'
    )
  );

-- 7. RPC: Configurar cliente con crédito (Solo ADMINISTRADOR / SUPERADMIN)
create or replace function comun_comercio.com_fn_configurar_credito_cliente(
  p_negocio text,
  p_cliente_id uuid,
  p_tiene_credito boolean,
  p_etiqueta_credito text default 'VIP'
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_autorizado boolean := false;
  v_etiqueta text := nullif(trim(coalesce(p_etiqueta_credito, '')), '');
  v_nombre text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Administradores o SuperAdmins pueden habilitar o revocar crédito a clientes.');
  end if;

  update comun_comercio.com_cliente
  set
    cli_tiene_credito = coalesce(p_tiene_credito, false),
    cli_etiqueta_credito = case
      when coalesce(p_tiene_credito, false) then coalesce(v_etiqueta, 'VIP')
      else null
    end,
    cli_actualizado_en = now(),
    cli_detalle_cliente = coalesce(cli_detalle_cliente, '{}'::jsonb) || jsonb_build_object(
      'credito_actualizado_por', v_uid::text,
      'credito_actualizado_en', now()
    )
  where cli_id = p_cliente_id
    and cli_negocio = v_negocio
    and cli_eliminado_en is null
  returning cli_nombre into v_nombre;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Cliente no encontrado en este negocio.');
  end if;

  return jsonb_build_object(
    'ok', true,
    'clienteId', p_cliente_id,
    'nombre', v_nombre,
    'tieneCredito', coalesce(p_tiene_credito, false),
    'etiquetaCredito', case when coalesce(p_tiene_credito, false) then coalesce(v_etiqueta, 'VIP') else null end
  );
end;
$$;

revoke all on function comun_comercio.com_fn_configurar_credito_cliente(text, uuid, boolean, text) from public, anon;
grant execute on function comun_comercio.com_fn_configurar_credito_cliente(text, uuid, boolean, text) to authenticated, service_role;

-- 8. RPC: Registrar cargo retroactivo a cliente con crédito (OPERADOR / ADMINISTRADOR / SUPERADMIN)
create or replace function comun_comercio.com_fn_registrar_cargo_retroactivo_credito(
  p_negocio text,
  p_cliente_id uuid,
  p_fecha_entrega date,
  p_monto_usd numeric,
  p_producto_resumen text,
  p_clasificacion_pedido text default 'DOMICILIO',
  p_observaciones text default null
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_autorizado boolean := false;
  v_cliente record;
  v_nombre_usuario text;
  v_prefijo text;
  v_codigo text;
  v_clasificacion text := upper(trim(coalesce(p_clasificacion_pedido, 'DOMICILIO')));
  v_resumen text := coalesce(nullif(trim(coalesce(p_producto_resumen, '')), ''), 'Arreglo floral a crédito (regularización)');
  v_orden_id uuid;
  v_entregado_en timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  if p_fecha_entrega is null then
    return jsonb_build_object('ok', false, 'error', 'La fecha de entrega es obligatoria.');
  end if;

  if p_monto_usd is null or p_monto_usd <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El valor del cargo debe ser mayor a $0.00.');
  end if;

  if v_clasificacion not in ('DOMICILIO', 'LOCAL', 'EXEQUIALES', 'EVENTOS', 'MOBILIARIO') then
    v_clasificacion := 'DOMICILIO';
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Operadores o Administradores pueden registrar cargos retroactivos a crédito.');
  end if;

  select cli_id, cli_nombre, cli_telefono, cli_tiene_credito, cli_etiqueta_credito
    into v_cliente
  from comun_comercio.com_cliente
  where cli_id = p_cliente_id
    and cli_negocio = v_negocio
    and cli_eliminado_en is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Cliente no encontrado.');
  end if;

  if not coalesce(v_cliente.cli_tiene_credito, false) then
    return jsonb_build_object('ok', false, 'error', 'El cliente seleccionado no tiene crédito habilitado.');
  end if;

  select nullif(trim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), '')
    into v_nombre_usuario
  from comun_seguridad.seg_usuario u
  where u.usu_id = v_uid;

  v_prefijo := case
    when v_negocio = 'tinkay' then 'TNK'
    when v_negocio = 'margaritas' then 'MRG'
    else upper(left(v_negocio, 3))
  end;

  v_codigo := v_prefijo || '-CRD-' || to_char(p_fecha_entrega, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
  v_entregado_en := ((p_fecha_entrega::text || ' 12:00:00')::timestamp at time zone 'America/Guayaquil');

  insert into comun_comercio.com_orden_taller (
    ota_negocio,
    ota_codigo,
    ota_origen_tipo,
    ota_estado_taller,
    ota_estado_pago,
    ota_metodo_pago,
    ota_fecha_pedido,
    ota_fecha_entrega,
    ota_producto_resumen,
    ota_items,
    ota_cliente_id,
    ota_cliente_solicita,
    ota_cliente_telefono,
    ota_destinatario_fallecido,
    ota_observaciones,
    ota_total_usd,
    ota_monto_pagado_usd,
    ota_enviado_por,
    ota_enviado_nombre,
    ota_entregado_en,
    ota_clasificacion_pedido,
    ota_detalle_orden
  )
  values (
    v_negocio,
    v_codigo,
    'MANUAL_ADMIN',
    'ENTREGADO',
    'CREDITO_PENDIENTE',
    'CREDITO',
    v_entregado_en,
    p_fecha_entrega,
    v_resumen,
    jsonb_build_array(
      jsonb_build_object(
        'nombre', v_resumen,
        'cantidad', 1,
        'precioUnitario', round(p_monto_usd, 2)
      )
    ),
    v_cliente.cli_id,
    coalesce(nullif(trim(v_cliente.cli_nombre), ''), 'Cliente Crédito'),
    v_cliente.cli_telefono,
    '',
    nullif(trim(coalesce(p_observaciones, '')), ''),
    round(p_monto_usd, 2),
    0.00,
    v_uid,
    coalesce(v_nombre_usuario, 'Staff'),
    v_entregado_en,
    v_clasificacion,
    jsonb_build_object(
      'cargo_retroactivo', true,
      'es_cliente_credito', true,
      'etiqueta_credito', coalesce(v_cliente.cli_etiqueta_credito, 'VIP'),
      'registrado_por', v_uid::text,
      'registrado_por_nombre', coalesce(v_nombre_usuario, 'Staff'),
      'observaciones', nullif(trim(coalesce(p_observaciones, '')), '')
    )
  )
  returning ota_id into v_orden_id;

  return jsonb_build_object(
    'ok', true,
    'ordenId', v_orden_id,
    'codigo', v_codigo
  );
end;
$$;

revoke all on function comun_comercio.com_fn_registrar_cargo_retroactivo_credito(text, uuid, date, numeric, text, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_registrar_cargo_retroactivo_credito(text, uuid, date, numeric, text, text, text) to authenticated, service_role;

-- 9. RPC: Registrar cobro / abono consolidado o parcial en CxC (Solo ADMINISTRADOR / SUPERADMIN)
create or replace function comun_comercio.com_fn_registrar_abono_cuenta_cobrar(
  p_negocio text,
  p_tipo_deudor text,
  p_cliente_id uuid,
  p_convenio_codigo text,
  p_deudor_nombre text,
  p_fecha_pago date,
  p_monto_total numeric,
  p_metodo_pago text,
  p_banco_origen text default null,
  p_numero_comprobante text default null,
  p_comprobante_url text default null,
  p_observaciones text default null,
  p_aplicaciones jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_tipo_deudor text := upper(trim(coalesce(p_tipo_deudor, 'CLIENTE_CREDITO')));
  v_autorizado boolean := false;
  v_nombre_usuario text;
  v_abono_id uuid;
  v_suma_aplicada numeric(12,2) := 0.00;
  v_elem jsonb;
  v_item_tipo text;
  v_item_id uuid;
  v_item_monto numeric(12,2);
  v_orden record;
  v_entrega record;
  v_nuevo_pagado numeric(12,2);
  v_nuevo_estado text;
  v_es_pago_total boolean;
  v_aplicaciones_registradas integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  if v_tipo_deudor not in ('CLIENTE_CREDITO', 'CONVENIO_EXEQUIALES') then
    return jsonb_build_object('ok', false, 'error', 'Tipo de deudor inválido.');
  end if;

  if p_fecha_pago is null then
    return jsonb_build_object('ok', false, 'error', 'La fecha de pago es obligatoria.');
  end if;

  if p_monto_total is null or p_monto_total <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El monto del cobro debe ser mayor a $0.00.');
  end if;

  if p_aplicaciones is null or jsonb_typeof(p_aplicaciones) <> 'array' or jsonb_array_length(p_aplicaciones) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Debe seleccionar al menos un ítem pendiente para aplicar el cobro.');
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Administradores o SuperAdmins pueden registrar cobros de Cuentas por Cobrar.');
  end if;

  select nullif(trim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), '')
    into v_nombre_usuario
  from comun_seguridad.seg_usuario u
  where u.usu_id = v_uid;

  -- Validar suma de aplicaciones antes de insertar
  for v_elem in select * from jsonb_array_elements(p_aplicaciones) loop
    v_item_monto := round(coalesce((v_elem->>'monto')::numeric, 0), 2);
    if v_item_monto <= 0 then
      return jsonb_build_object('ok', false, 'error', 'Cada aplicación debe tener un monto mayor a $0.00.');
    end if;
    v_suma_aplicada := v_suma_aplicada + v_item_monto;
  end loop;

  if v_suma_aplicada > round(p_monto_total, 2) + 0.01 then
    return jsonb_build_object('ok', false, 'error', 'La suma aplicada ($' || v_suma_aplicada || ') supera el monto del cobro ($' || round(p_monto_total, 2) || ').');
  end if;

  insert into comun_comercio.com_cuenta_cobrar_abono (
    cca_negocio,
    cca_tipo_deudor,
    cca_cliente_id,
    cca_convenio_codigo,
    cca_deudor_nombre,
    cca_fecha_pago,
    cca_monto_total,
    cca_monto_aplicado,
    cca_metodo_pago,
    cca_banco_origen,
    cca_numero_comprobante,
    cca_comprobante_url,
    cca_observaciones,
    cca_registrado_por,
    cca_registrado_por_nombre,
    cca_detalle_abono
  )
  values (
    v_negocio,
    v_tipo_deudor,
    p_cliente_id,
    nullif(trim(coalesce(p_convenio_codigo, '')), ''),
    coalesce(nullif(trim(coalesce(p_deudor_nombre, '')), ''), 'Deudor'),
    p_fecha_pago,
    round(p_monto_total, 2),
    v_suma_aplicada,
    upper(coalesce(nullif(trim(coalesce(p_metodo_pago, '')), ''), 'TRANSFERENCIA')),
    nullif(trim(coalesce(p_banco_origen, '')), ''),
    nullif(trim(coalesce(p_numero_comprobante, '')), ''),
    nullif(trim(coalesce(p_comprobante_url, '')), ''),
    nullif(trim(coalesce(p_observaciones, '')), ''),
    v_uid,
    coalesce(v_nombre_usuario, 'Administrador'),
    jsonb_build_object(
      'cantidad_items', jsonb_array_length(p_aplicaciones),
      'sobrante_no_aplicado', greatest(0, round(p_monto_total, 2) - v_suma_aplicada)
    )
  )
  returning cca_id into v_abono_id;

  -- Aplicar uno a uno sobre com_orden_taller o com_entrega_evidencia
  for v_elem in select * from jsonb_array_elements(p_aplicaciones) loop
    v_item_tipo := upper(trim(coalesce(v_elem->>'tipo', '')));
    v_item_id := (v_elem->>'id')::uuid;
    v_item_monto := round(coalesce((v_elem->>'monto')::numeric, 0), 2);

    if v_item_tipo = 'ORDEN_TALLER' then
      select ota_id, ota_codigo, ota_total_usd, ota_monto_pagado_usd, ota_estado_pago, ota_detalle_orden
        into v_orden
      from comun_comercio.com_orden_taller
      where ota_id = v_item_id
        and ota_negocio = v_negocio
        and ota_eliminado_en is null
      for update;

      if not found then
        raise exception 'Orden de taller % no encontrada en %', v_item_id, v_negocio;
      end if;

      v_nuevo_pagado := round(coalesce(v_orden.ota_monto_pagado_usd, 0) + v_item_monto, 2);
      if v_nuevo_pagado > coalesce(v_orden.ota_total_usd, 0) + 0.01 then
        raise exception 'El monto aplicado a % supera su saldo total ($%)', v_orden.ota_codigo, v_orden.ota_total_usd;
      end if;

      v_es_pago_total := (v_nuevo_pagado >= coalesce(v_orden.ota_total_usd, 0) - 0.005);
      v_nuevo_estado := case when v_es_pago_total then 'PAGADO' else 'CREDITO_PARCIAL' end;

      update comun_comercio.com_orden_taller
      set
        ota_monto_pagado_usd = least(coalesce(ota_total_usd, v_nuevo_pagado), v_nuevo_pagado),
        ota_estado_pago = v_nuevo_estado,
        ota_pagado_en = case when v_es_pago_total then now() else ota_pagado_en end,
        ota_actualizado_en = now(),
        ota_detalle_orden = coalesce(ota_detalle_orden, '{}'::jsonb) || jsonb_build_object(
          'ultimo_abono_cxc_id', v_abono_id::text,
          'ultimo_pago_cxc_fecha', p_fecha_pago::text,
          'ultimo_pago_cxc_metodo', upper(coalesce(nullif(trim(coalesce(p_metodo_pago, '')), ''), 'TRANSFERENCIA')),
          'ultimo_pago_cxc_comprobante', nullif(trim(coalesce(p_numero_comprobante, '')), '')
        )
      where ota_id = v_orden.ota_id;

      insert into comun_comercio.com_cuenta_cobrar_aplicacion (
        cap_negocio,
        cap_abono_id,
        cap_tipo_origen,
        cap_orden_taller_id,
        cap_monto_aplicado,
        cap_detalle_aplicacion
      )
      values (
        v_negocio,
        v_abono_id,
        'ORDEN_TALLER',
        v_orden.ota_id,
        v_item_monto,
        jsonb_build_object('codigo', v_orden.ota_codigo, 'pago_total', v_es_pago_total)
      );

      v_aplicaciones_registradas := v_aplicaciones_registradas + 1;

    elsif v_item_tipo = 'ENTREGA_EXEQUIAL' then
      select ent_id, ent_codigo_ot, ent_detalle_entrega, ent_factura_referencia
        into v_entrega
      from comun_comercio.com_entrega_evidencia
      where ent_id = v_item_id
        and ent_negocio = v_negocio
        and ent_eliminado_en is null
      for update;

      if not found then
        raise exception 'Entrega exequial % no encontrada en %', v_item_id, v_negocio;
      end if;

      update comun_comercio.com_entrega_evidencia
      set
        ent_factura_referencia = coalesce(nullif(trim(coalesce(p_numero_comprobante, '')), ''), ent_factura_referencia),
        ent_actualizado_en = now(),
        ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) || jsonb_build_object(
          'pagado', true,
          'fecha_pago', p_fecha_pago::text,
          'abono_cxc_id', v_abono_id::text,
          'metodo_pago_cxc', upper(coalesce(nullif(trim(coalesce(p_metodo_pago, '')), ''), 'TRANSFERENCIA')),
          'comprobante_pago_cxc', nullif(trim(coalesce(p_numero_comprobante, '')), '')
        )
      where ent_id = v_entrega.ent_id;

      insert into comun_comercio.com_cuenta_cobrar_aplicacion (
        cap_negocio,
        cap_abono_id,
        cap_tipo_origen,
        cap_entrega_id,
        cap_monto_aplicado,
        cap_detalle_aplicacion
      )
      values (
        v_negocio,
        v_abono_id,
        'ENTREGA_EXEQUIAL',
        v_entrega.ent_id,
        v_item_monto,
        jsonb_build_object('codigo', v_entrega.ent_codigo_ot, 'pago_total', true)
      );

      v_aplicaciones_registradas := v_aplicaciones_registradas + 1;
    else
      raise exception 'Tipo de aplicación inválido: %', v_item_tipo;
    end if;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'abonoId', v_abono_id,
    'aplicaciones', v_aplicaciones_registradas,
    'montoAplicado', v_suma_aplicada
  );
end;
$$;

revoke all on function comun_comercio.com_fn_registrar_abono_cuenta_cobrar(text, text, uuid, text, text, date, numeric, text, text, text, text, text, jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_registrar_abono_cuenta_cobrar(text, text, uuid, text, text, date, numeric, text, text, text, text, text, jsonb) to authenticated, service_role;

-- 10. Registro y preconfiguración del widget cuentas_por_cobrar
insert into comun_seguridad.seg_widget (wdg_negocio, wdg_clave, wdg_nombre, wdg_activo, wdg_detalle_widget)
select n.negocio, 'cuentas_por_cobrar', 'Cuentas por Cobrar', true, jsonb_build_object(
  'descripcion', 'Cartera pendiente de clientes con crédito (VIP) y convenio Exequiales IESS, estados de cuenta y registro de cobros.',
  'categoria', 'Finanzas y Ventas',
  'ruta', '/panel/cuentas-por-cobrar',
  'panel_defecto', 'panel_administrar',
  'icono', 'wallet'
)
from (values ('tinkay'), ('margaritas')) as n(negocio)
where not exists (
  select 1 from comun_seguridad.seg_widget w
  where w.wdg_negocio = n.negocio and w.wdg_clave = 'cuentas_por_cobrar'
);

insert into comun_seguridad.seg_rol_widget (rlw_negocio, rlw_rol, rlw_widget_id, rlw_visible)
select w.wdg_negocio, r.rol, w.wdg_id, true
from comun_seguridad.seg_widget w
cross join (values ('VENTAS'), ('OPERADOR'), ('ADMINISTRADOR'), ('SUPERADMIN')) as r(rol)
where w.wdg_clave = 'cuentas_por_cobrar'
  and w.wdg_negocio in ('tinkay', 'margaritas')
  and not exists (
    select 1 from comun_seguridad.seg_rol_widget rw
    where rw.rlw_negocio = w.wdg_negocio
      and rw.rlw_rol = r.rol
      and rw.rlw_widget_id = w.wdg_id
  );
