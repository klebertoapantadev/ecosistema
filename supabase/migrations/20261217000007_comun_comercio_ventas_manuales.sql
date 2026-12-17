-- ==============================================================================
-- MÓDULO DE VENTAS MANUALES, VENTAS DEL LOCAL Y VALIDACIÓN DE TRANSFERENCIAS
-- Tabla en comun_comercio + RLS + Auditoría + RPCs transaccionales + Storage
-- + Registro de widget seg_widget/seg_rol_widget + Histórico real de WhatsApp
-- ==============================================================================

create table if not exists comun_comercio.com_venta_manual (
  vmn_id uuid primary key default gen_random_uuid(),
  vmn_secuencial bigint generated always as identity,
  vmn_negocio text not null,
  vmn_origen_venta text not null default 'LOCAL_DIRECTO',
  vmn_orden_taller_id uuid references comun_comercio.com_orden_taller(ota_id),
  vmn_codigo_pedido text,
  vmn_fecha_venta date not null,
  vmn_hora_venta text,
  vmn_tipo_arreglo text not null default 'POR_CLASIFICAR',
  vmn_descripcion text not null,
  vmn_cliente_nombre text,
  vmn_monto numeric(12,2) not null,
  vmn_recargo_pasarela numeric(12,2) not null default 0.00,
  vmn_monto_total numeric(12,2) not null,
  vmn_metodo_pago text not null default 'TRANSFERENCIA',
  vmn_banco_origen text,
  vmn_cuenta_destino text,
  vmn_numero_comprobante text,
  vmn_comprobante_url text,
  vmn_estado text not null default 'PENDIENTE_VALIDACION',
  vmn_origen_registro text not null default 'MANUAL',
  vmn_registrado_por uuid references comun_seguridad.seg_usuario(usu_id),
  vmn_registrado_por_nombre text,
  vmn_validado_por uuid references comun_seguridad.seg_usuario(usu_id),
  vmn_validado_por_nombre text,
  vmn_validado_en timestamptz,
  vmn_editado_por uuid references comun_seguridad.seg_usuario(usu_id),
  vmn_detalle_venta jsonb not null default '{}'::jsonb,
  vmn_creado_en timestamptz not null default now(),
  vmn_actualizado_en timestamptz not null default now(),
  vmn_eliminado_en timestamptz
);

create index if not exists idx_com_venta_manual_negocio_fecha
  on comun_comercio.com_venta_manual (vmn_negocio, vmn_fecha_venta desc)
  where vmn_eliminado_en is null;

create index if not exists idx_com_venta_manual_negocio_estado
  on comun_comercio.com_venta_manual (vmn_negocio, vmn_estado)
  where vmn_eliminado_en is null;

create index if not exists idx_com_venta_manual_orden
  on comun_comercio.com_venta_manual (vmn_orden_taller_id)
  where vmn_eliminado_en is null and vmn_orden_taller_id is not null;

create index if not exists idx_com_venta_manual_comprobante
  on comun_comercio.com_venta_manual (vmn_negocio, vmn_numero_comprobante)
  where vmn_eliminado_en is null and vmn_numero_comprobante is not null;

-- ------------------------------------------------------------------------------
-- RLS (100% obligatorio en tablas nuevas)
-- ------------------------------------------------------------------------------
alter table comun_comercio.com_venta_manual enable row level security;

drop policy if exists com_venta_manual_staff_select on comun_comercio.com_venta_manual;
create policy com_venta_manual_staff_select
  on comun_comercio.com_venta_manual
  for select
  to authenticated
  using (
    vmn_eliminado_en is null
    and (
      exists (
        select 1 from comun_seguridad.seg_usuario u
        where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
      )
      or exists (
        select 1 from comun_seguridad.seg_membresia m
        where m.mem_usuario_id = auth.uid()
          and m.mem_negocio = vmn_negocio
          and m.mem_estado = 'ACTIVO'
          and m.mem_rol in ('VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
    )
  );

drop policy if exists com_venta_manual_staff_insert on comun_comercio.com_venta_manual;
create policy com_venta_manual_staff_insert
  on comun_comercio.com_venta_manual
  for insert
  to authenticated
  with check (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = auth.uid()
        and m.mem_negocio = vmn_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

drop policy if exists com_venta_manual_staff_update on comun_comercio.com_venta_manual;
create policy com_venta_manual_staff_update
  on comun_comercio.com_venta_manual
  for update
  to authenticated
  using (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = auth.uid()
        and m.mem_negocio = vmn_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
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
        and m.mem_negocio = vmn_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('VENTAS', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

grant select, insert, update on comun_comercio.com_venta_manual to authenticated;

-- ------------------------------------------------------------------------------
-- Auditoría automática
-- ------------------------------------------------------------------------------
drop trigger if exists trg_auditoria_com_venta_manual on comun_comercio.com_venta_manual;
create trigger trg_auditoria_com_venta_manual
  after insert or update or delete on comun_comercio.com_venta_manual
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

-- ------------------------------------------------------------------------------
-- RPCs transaccionales (Validar / Anular / Borrado lógico)
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_cambiar_estado_venta_manual(
  p_negocio text,
  p_venta_id uuid,
  p_nuevo_estado text,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_autorizado boolean := false;
  v_nombre_usuario text;
  v_estado_limpio text := upper(trim(coalesce(p_nuevo_estado, '')));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  if v_estado_limpio not in ('PENDIENTE_VALIDACION', 'VALIDADA', 'ANULADA') then
    return jsonb_build_object('ok', false, 'error', 'Estado inválido para venta manual');
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = lower(trim(p_negocio))
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Operadores o Administradores pueden validar o anular ventas');
  end if;

  select nullif(trim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), '')
    into v_nombre_usuario
  from comun_seguridad.seg_usuario u
  where u.usu_id = v_uid;

  update comun_comercio.com_venta_manual
  set
    vmn_estado = v_estado_limpio,
    vmn_validado_por = case when v_estado_limpio = 'PENDIENTE_VALIDACION' then null else v_uid end,
    vmn_validado_por_nombre = case when v_estado_limpio = 'PENDIENTE_VALIDACION' then null else coalesce(v_nombre_usuario, 'Staff') end,
    vmn_validado_en = case when v_estado_limpio = 'PENDIENTE_VALIDACION' then null else now() end,
    vmn_editado_por = v_uid,
    vmn_actualizado_en = now(),
    vmn_detalle_venta = case
      when nullif(trim(coalesce(p_motivo, '')), '') is not null
        then coalesce(vmn_detalle_venta, '{}'::jsonb) || jsonb_build_object('motivo_estado', trim(p_motivo))
      else vmn_detalle_venta
    end
  where vmn_id = p_venta_id
    and vmn_negocio = lower(trim(p_negocio))
    and vmn_eliminado_en is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Venta no encontrada');
  end if;

  return jsonb_build_object('ok', true, 'estado', v_estado_limpio);
end;
$$;

revoke all on function comun_comercio.com_fn_cambiar_estado_venta_manual(text, uuid, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_cambiar_estado_venta_manual(text, uuid, text, text) to authenticated, service_role;

create or replace function comun_comercio.com_fn_eliminar_venta_manual(
  p_negocio text,
  p_venta_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_autorizado boolean := false;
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
        and m.mem_negocio = lower(trim(p_negocio))
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar ventas manuales');
  end if;

  update comun_comercio.com_venta_manual
  set
    vmn_eliminado_en = now(),
    vmn_actualizado_en = now(),
    vmn_editado_por = v_uid
  where vmn_id = p_venta_id
    and vmn_negocio = lower(trim(p_negocio))
    and vmn_eliminado_en is null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_venta_manual(text, uuid) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_venta_manual(text, uuid) to authenticated, service_role;

-- ------------------------------------------------------------------------------
-- Storage RLS para comprobantes de ventas manuales en comun-publico
-- ------------------------------------------------------------------------------
drop policy if exists "ventas_comprobantes_insert_autenticado" on storage.objects;
create policy "ventas_comprobantes_insert_autenticado"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'comun-publico'
    and (
      name like 'ventas-comprobantes/%'
      or name like 'tinkay/ventas-comprobantes/%'
      or name like 'margaritas/ventas-comprobantes/%'
    )
  );

-- ------------------------------------------------------------------------------
-- Registro y preconfiguración del widget ventas_manuales
-- ------------------------------------------------------------------------------
insert into comun_seguridad.seg_widget (wdg_negocio, wdg_clave, wdg_nombre, wdg_activo, wdg_detalle_widget)
select n.negocio, 'ventas_manuales', 'Ventas y Transferencias', true, jsonb_build_object(
  'descripcion', 'Registro de ventas directas del local, transferencias con lectura IA, validación bancaria, enlace a pedidos y KPIs.',
  'categoria', 'Finanzas y Ventas',
  'ruta', '/panel/ventas',
  'panel_defecto', 'panel_administrar',
  'icono', 'receipt'
)
from (values ('tinkay'), ('margaritas'), ('tranqi'), ('fastfix')) as n(negocio)
where not exists (
  select 1 from comun_seguridad.seg_widget w
  where w.wdg_negocio = n.negocio and w.wdg_clave = 'ventas_manuales'
);

insert into comun_seguridad.seg_rol_widget (rlw_negocio, rlw_rol, rlw_widget_id, rlw_visible)
select w.wdg_negocio, r.rol, w.wdg_id, true
from comun_seguridad.seg_widget w
cross join (values ('VENTAS'), ('OPERADOR'), ('ADMINISTRADOR'), ('SUPERADMIN')) as r(rol)
where w.wdg_clave = 'ventas_manuales'
  and w.wdg_negocio in ('tinkay', 'margaritas')
  and not exists (
    select 1 from comun_seguridad.seg_rol_widget rw
    where rw.rlw_negocio = w.wdg_negocio
      and rw.rlw_rol = r.rol
      and rw.rlw_widget_id = w.wdg_id
  );

-- ------------------------------------------------------------------------------
-- Carga inicial idempotente de 28 transferencias reales legibles (08/12 - 17/12/2026)
-- Extraídas de los grupos WhatsApp "Validar transferencias" y "Validación de transferencias 2"
-- ------------------------------------------------------------------------------
insert into comun_comercio.com_venta_manual (
  vmn_negocio,
  vmn_origen_venta,
  vmn_fecha_venta,
  vmn_hora_venta,
  vmn_tipo_arreglo,
  vmn_descripcion,
  vmn_cliente_nombre,
  vmn_monto,
  vmn_recargo_pasarela,
  vmn_monto_total,
  vmn_metodo_pago,
  vmn_banco_origen,
  vmn_cuenta_destino,
  vmn_numero_comprobante,
  vmn_estado,
  vmn_origen_registro,
  vmn_registrado_por_nombre,
  vmn_validado_por_nombre,
  vmn_validado_en,
  vmn_detalle_venta
)
select
  'tinkay',
  v.origen_venta,
  v.fecha_venta::date,
  v.hora_venta,
  v.tipo_arreglo,
  v.descripcion,
  v.cliente_nombre,
  v.monto::numeric(12,2),
  v.recargo::numeric(12,2),
  v.monto_total::numeric(12,2),
  v.metodo_pago,
  v.banco_origen,
  v.cuenta_destino,
  v.numero_comprobante,
  v.estado,
  'WHATSAPP_IMPORT',
  v.reportado_por,
  case when v.estado = 'VALIDADA' then 'Validación WhatsApp (👍)' else null end,
  case when v.estado = 'VALIDADA' then (v.fecha_venta || 'T' || coalesce(v.hora_venta, '12:00') || ':00-05:00')::timestamptz else null end,
  jsonb_build_object(
    'referencia_importacion', v.ref_id,
    'fuente_whatsapp', v.grupo_wa,
    'notas', v.notas
  )
from (
  values
    ('wa_validaciones_20261217_1557_silvi_5', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-17', '15:57', 'POR_CLASIFICAR', 'Venta local DeUna! (foto mostrador)', 'Dylan David', 5.00, 0.00, 5.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '7602112', 'VALIDADA', '~SILVI', 'Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261217_1203_johanna_40', 'Validar transferencias', 'PEDIDO', '2026-12-17', '11:58', 'ARREGLO_FLORAL', 'Pago Arreglo Jose Saa', 'Jose Ignacio Saa', 40.00, 0.00, 40.00, 'TRANSFERENCIA', 'Produbanco', 'Produbanco 1*******119 (Kleber Toapanta)', '128573014', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Motivo app: Pago Arreglo Jose Saa'),
    ('wa_validaciones_20261217_0841_johanna_47', 'Validar transferencias', 'PEDIDO', '2026-12-17', '08:41', 'POR_CLASIFICAR', 'Transferencia Banco Pichincha', 'Cahueñas Perez Carlos Giovanni', 47.00, 0.00, 47.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '9065502', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Cuenta origen 210 0218950'),
    ('wa_validaciones_20261217_0817_silvi_60', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-17', '08:17', 'POR_CLASIFICAR', 'Venta DeUna! $60.00', 'Yaniceli Sosa Avalos', 60.00, 0.00, 60.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '7738058', 'PENDIENTE_VALIDACION', '~SILVI', 'Origen ***9294'),
    ('wa_validaciones_20261216_1747_johanna_47', 'Validar transferencias', 'PEDIDO', '2026-12-16', '17:47', 'RAMO', 'Ramo Pronta Recuperación', 'Abad Arevalo Inova Candy', 47.00, 0.00, 47.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '67637532', 'VALIDADA', 'Johanna Solórzano', 'Motivo app: Ramo Pronta Recuperac... (tinkay.uio@gmail.com)'),
    ('wa_validaciones_20261216_1131_johanna_42', 'Validar transferencias', 'PEDIDO', '2026-12-16', '11:24', 'POR_CLASIFICAR', 'Cobro PayPhone Tinkay G&F (base $40 + recargo $2)', null, 40.00, 2.00, 42.00, 'TARJETA_PAYPHONE', 'PayPhone', 'PayPhone Tinkay G&F', '94903197 / W94903197', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Trans. 94903197 · Aut. W94903197'),
    ('wa_validaciones_20261216_1119_silvi_20', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-16', '11:16', 'POR_CLASIFICAR', 'Transferencia interbancaria / DeUna! $20.00', null, 20.00, 0.00, 20.00, 'DEUNA', 'DeUna! / Interbancaria', 'DeUna! ***6230 (Kleber Toapanta)', '025905118', 'PENDIENTE_VALIDACION', '~SILVI', 'Detalle de movimiento en foto celular'),
    ('wa_validaciones_20261216_1110_jossy_46', 'Validar transferencias', 'PEDIDO', '2026-12-16', '11:10', 'POR_CLASIFICAR', 'Transferencia Banco Pichincha', 'Siguenza Ochoa Jaime Ismael', 46.00, 0.00, 46.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '24007221', 'PENDIENTE_VALIDACION', 'Jossy', 'Origen 220 679 9426'),
    ('wa_validaciones_20261215_1155_silvi_10', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-15', '11:55', 'POR_CLASIFICAR', 'Venta local DeUna! $10.00', 'M. Fernanda', 10.00, 0.00, 10.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '852', 'PENDIENTE_VALIDACION', '~SILVI', 'Comprobante parcial en foto'),
    ('wa_validaciones_20261215_1125_silvi_25', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-15', '11:12', 'POR_CLASIFICAR', 'Venta local DeUna! QR d! $25.00', null, 25.00, 0.00, 25.00, 'DEUNA', 'DeUna! QR', 'DeUna! ***6230 (Tinkay Floristeria)', null, 'VALIDADA', '~SILVI', 'Interfaz morada d! · Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261215_1114_silvi_20', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-15', '11:14', 'POR_CLASIFICAR', 'Venta local DeUna! $20.00', 'Maria Alejandra Ma...', 20.00, 0.00, 20.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '246', 'PENDIENTE_VALIDACION', '~SILVI', 'Comprobante parcial en foto'),
    ('wa_validaciones_20261215_0942_jossy_34', 'Validar transferencias', 'PEDIDO', '2026-12-15', '09:42', 'POR_CLASIFICAR', 'Transferencia Banco Pichincha', 'Marco Steeven Toscano Alvarez', 34.00, 0.00, 34.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '15541950', 'PENDIENTE_VALIDACION', 'Jossy', 'Origen 220 944 9931'),
    ('wa_validaciones_20261215_0858_silvi_25', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-15', '08:58', 'POR_CLASIFICAR', 'Venta local DeUna! $25.00', 'Cruz Lizeth Macias Cedeño', 25.00, 0.00, 25.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '10728797', 'VALIDADA', '~SILVI', 'Origen ***5170 · Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261214_1212_johanna_33', 'Validar transferencias', 'PEDIDO', '2026-12-14', '11:37', 'POR_CLASIFICAR', 'Cobro PayPhone Tinkay G&F (base $30 + recargo $3)', null, 30.00, 3.00, 33.00, 'TARJETA_PAYPHONE', 'PayPhone', 'PayPhone Tinkay G&F', '94811533 / W94811533', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Trans. 94811533 · Aut. W94811533'),
    ('wa_validaciones_20261214_1154_johanna_39', 'Validar transferencias', 'PEDIDO', '2026-12-14', '11:54', 'POR_CLASIFICAR', 'Transferencia Banco Pichincha', 'Montaguano Esteves Brandon Andres', 39.00, 0.00, 39.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '149437705', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Correo tinkay.uio@gmail.com'),
    ('wa_validaciones_20261214_0853_silvi_5', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-14', '08:53', 'POR_CLASIFICAR', 'Venta local DeUna! $5.00', 'Paola Quiroga Ortiz', 5.00, 0.00, 5.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '5208', 'VALIDADA', '~SILVI', 'Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261213_1211_nancy_50', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-13', '11:40', 'PEDESTAL', 'Vendido el pedestal · Arreglo Floral', 'Carolina Nicole Coba', 50.00, 0.00, 50.00, 'TRANSFERENCIA', 'Produbanco', 'Produbanco 1*******119 (Kleber Toapanta)', '128106293', 'PENDIENTE_VALIDACION', 'Nancy Guerrero', 'Nota WhatsApp: Vendido el pedestal'),
    ('wa_validaciones_20261212_1512_johanna_50', 'Validar transferencias', 'PEDIDO', '2026-12-12', '15:12', 'CONDOLENCIAS', 'Ofrenda de Condolencias', 'Andino Peñafiel Karla Estefania', 50.00, 0.00, 50.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '37075075', 'VALIDADA', 'Johanna Solórzano', 'Fecha contable app: 14 dic 2026 · Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261212_1302_johanna_36', 'Validar transferencias', 'PEDIDO', '2026-12-12', '12:56', 'POR_CLASIFICAR', 'Pago DeUna! directo a cuenta Pichincha', 'Ronny Marco Bravo Herrera', 36.00, 0.00, 36.00, 'DEUNA', 'DeUna!', 'Banco Pichincha ***9080 (Kleber Toapanta)', '26838233', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Interfaz morada d! desde ******7458'),
    ('wa_validaciones_20261211_2301_johanna_57', 'Validar transferencias', 'PEDIDO', '2026-12-11', '23:01', 'POR_CLASIFICAR', 'Transferencia Banco Pichincha', 'Leiton Haro Jimmy Alejandro', 57.00, 0.00, 57.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '88074077', 'VALIDADA', 'Johanna Solórzano', 'Origen 633 804 9400 · Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261211_1735_silvi_48', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-11', '17:35', 'POR_CLASIFICAR', 'Venta local DeUna! QR d! $48.00', null, 48.00, 0.00, 48.00, 'DEUNA', 'DeUna! QR', 'DeUna! ***6230 (Tinkay Floristeria)', null, 'VALIDADA', '~SILVI', 'Foto en mostrador · Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261211_0959_johanna_55', 'Validar transferencias', 'PEDIDO', '2026-12-11', '09:46', 'POR_CLASIFICAR', 'Transferencia interbancaria Banco del Austro', 'Castanier Jaramillo Xavier Homero', 55.00, 0.00, 55.00, 'TRANSFERENCIA', 'Banco del Austro', 'Banco Pichincha ***9080 (Kleber Toapanta)', '10436', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Comisión interbancaria $0.41'),
    ('wa_validaciones_20261211_0857_silvi_10', 'Validar transferencias', 'LOCAL_DIRECTO', '2026-12-11', '08:57', 'POR_CLASIFICAR', 'Venta local DeUna! $10.00', 'Cristian Antony Bolaños Encalada', 10.00, 0.00, 10.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '6177589', 'VALIDADA', '~SILVI', 'Origen ***7261 · Reacción 👍 en WhatsApp'),
    ('wa_validaciones_20261210_1055_nancy_18', 'Validación de transferencias 2', 'LOCAL_DIRECTO', '2026-12-10', '10:55', 'POR_CLASIFICAR', 'Venta DeUna! $18.00', 'Christian Enrique Paredes Jacome', 18.00, 0.00, 18.00, 'DEUNA', 'DeUna!', 'DeUna! ***6230 (Kleber Toapanta)', '22251579', 'VALIDADA', 'Nancy Guerrero', 'Reportado en grupo 1 y grupo 2 · Reacción 👍'),
    ('wa_validaciones_20261209_0945_johanna_77', 'Validar transferencias', 'PEDIDO', '2026-12-09', '09:45', 'POR_CLASIFICAR', 'Transferencia interbancaria Banco Bolivariano', null, 77.00, 0.00, 77.00, 'TRANSFERENCIA', 'Banco Bolivariano', 'Banco Pichincha ***9080 (Kleber Toapanta)', null, 'VALIDADA', 'Johanna Solórzano', '24online pago directo · Cargo $0.41 · Reacción 👍'),
    ('wa_validaciones_20261209_0900_johanna_52', 'Validar transferencias', 'PEDIDO', '2026-12-09', '09:00', 'POR_CLASIFICAR', 'Collage doble Banco Pichincha ($50.00 + $2.00)', 'Balcazar Balcazar Mary Yolanda / Angela Gabriela', 52.00, 0.00, 52.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '88754904 / 10161477', 'VALIDADA', 'Johanna Solórzano', 'Collage de 2 comprobantes ($50 del 08/12 + $2 del 09/12) · Reacción 👍'),
    ('wa_validaciones_20261208_1536_johanna_52', 'Validar transferencias', 'PEDIDO', '2026-12-08', '15:36', 'POR_CLASIFICAR', 'Collage doble Banco Pichincha ($50.00 + $2.00)', 'Perez Pernia Jesus Alfonso / Pluas Carranza Maholy Milena', 52.00, 0.00, 52.00, 'TRANSFERENCIA', 'Banco Pichincha', 'Banco Pichincha ***9080 (Kleber Toapanta)', '53928015 / 55675758', 'VALIDADA', 'Johanna Solórzano', 'Collage de 2 comprobantes ($50 + $2) · Reacción 👍'),
    ('wa_validaciones_20261208_1350_johanna_47', 'Validar transferencias', 'PEDIDO', '2026-12-08', '13:40', 'CONDOLENCIAS', 'Arreglo Floral Condolencias (Notificación Produbanco)', 'ENDARA BECERRA XIMENA DE LOS REMEDIOS', 47.00, 0.00, 47.00, 'TRANSFERENCIA', 'Produbanco', 'Produbanco 1*******119 (Kleber Toapanta)', '127611363', 'PENDIENTE_VALIDACION', 'Johanna Solórzano', 'Captura correo Gmail Produbanco · canal Página Web')
) as v(
  ref_id,
  grupo_wa,
  origen_venta,
  fecha_venta,
  hora_venta,
  tipo_arreglo,
  descripcion,
  cliente_nombre,
  monto,
  recargo,
  monto_total,
  metodo_pago,
  banco_origen,
  cuenta_destino,
  numero_comprobante,
  estado,
  reportado_por,
  notas
)
where not exists (
  select 1
  from comun_comercio.com_venta_manual vm
  where vm.vmn_negocio = 'tinkay'
    and vm.vmn_detalle_venta->>'referencia_importacion' = v.ref_id
);
