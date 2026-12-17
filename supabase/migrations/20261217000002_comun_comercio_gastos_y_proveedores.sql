-- ==============================================================================
-- MÓDULO DE GASTOS DIARIOS Y PROVEEDORES (TINKAY Y MARGARITAS)
-- Tablas en comun_comercio + RLS + Auditoría + Widget seg_widget/seg_rol_widget
-- + Carga inicial de los 43 comprobantes de diciembre 2026 extraídos de WhatsApp
-- ==============================================================================

create table if not exists comun_comercio.com_proveedor_gasto (
  pvg_id uuid primary key default gen_random_uuid(),
  pvg_secuencial bigint generated always as identity,
  pvg_negocio text not null,
  pvg_nombre text not null,
  pvg_alias text,
  pvg_ruc_cedula text,
  pvg_telefono text,
  pvg_email text,
  pvg_banco text,
  pvg_numero_cuenta text,
  pvg_categoria_defecto text not null default 'INSUMOS_FLORALES',
  pvg_activo boolean not null default true,
  pvg_detalle_proveedor jsonb not null default '{}'::jsonb,
  pvg_creado_en timestamptz not null default now(),
  pvg_actualizado_en timestamptz not null default now(),
  pvg_eliminado_en timestamptz
);

create index if not exists idx_com_proveedor_gasto_negocio
  on comun_comercio.com_proveedor_gasto (pvg_negocio, pvg_activo)
  where pvg_eliminado_en is null;

create table if not exists comun_comercio.com_gasto (
  gas_id uuid primary key default gen_random_uuid(),
  gas_secuencial bigint generated always as identity,
  gas_negocio text not null,
  gas_proveedor_id uuid references comun_comercio.com_proveedor_gasto(pvg_id),
  gas_fecha_gasto date not null,
  gas_categoria text not null default 'INSUMOS_FLORALES',
  gas_descripcion text not null,
  gas_monto numeric(12,2) not null,
  gas_comision_bancaria numeric(12,2) not null default 0.00,
  gas_iva_comision numeric(12,2) not null default 0.00,
  gas_monto_total numeric(12,2) not null,
  gas_metodo_pago text not null default 'TRANSFERENCIA',
  gas_banco_origen text,
  gas_numero_comprobante text,
  gas_comprobante_url text,
  gas_estado text not null default 'REGISTRADO',
  gas_origen_registro text not null default 'MANUAL',
  gas_registrado_por uuid references comun_seguridad.seg_usuario(usu_id),
  gas_editado_por uuid references comun_seguridad.seg_usuario(usu_id),
  gas_detalle_gasto jsonb not null default '{}'::jsonb,
  gas_creado_en timestamptz not null default now(),
  gas_actualizado_en timestamptz not null default now(),
  gas_eliminado_en timestamptz
);

create index if not exists idx_com_gasto_negocio_fecha
  on comun_comercio.com_gasto (gas_negocio, gas_fecha_gasto desc)
  where gas_eliminado_en is null;

create index if not exists idx_com_gasto_proveedor
  on comun_comercio.com_gasto (gas_proveedor_id)
  where gas_eliminado_en is null;

-- ------------------------------------------------------------------------------
-- RLS (100% obligatorio en tablas nuevas)
-- ------------------------------------------------------------------------------
alter table comun_comercio.com_proveedor_gasto enable row level security;
alter table comun_comercio.com_gasto enable row level security;

drop policy if exists com_proveedor_gasto_staff_select on comun_comercio.com_proveedor_gasto;
create policy com_proveedor_gasto_staff_select
  on comun_comercio.com_proveedor_gasto
  for select
  to authenticated
  using (
    pvg_eliminado_en is null
    and (
      exists (
        select 1 from comun_seguridad.seg_usuario u
        where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
      )
      or exists (
        select 1 from comun_seguridad.seg_membresia m
        where m.mem_usuario_id = auth.uid()
          and m.mem_negocio = pvg_negocio
          and m.mem_estado = 'ACTIVO'
          and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
    )
  );

drop policy if exists com_proveedor_gasto_staff_insert on comun_comercio.com_proveedor_gasto;
create policy com_proveedor_gasto_staff_insert
  on comun_comercio.com_proveedor_gasto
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
        and m.mem_negocio = pvg_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

drop policy if exists com_proveedor_gasto_staff_update on comun_comercio.com_proveedor_gasto;
create policy com_proveedor_gasto_staff_update
  on comun_comercio.com_proveedor_gasto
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
        and m.mem_negocio = pvg_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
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
        and m.mem_negocio = pvg_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

drop policy if exists com_gasto_staff_select on comun_comercio.com_gasto;
create policy com_gasto_staff_select
  on comun_comercio.com_gasto
  for select
  to authenticated
  using (
    gas_eliminado_en is null
    and (
      exists (
        select 1 from comun_seguridad.seg_usuario u
        where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
      )
      or exists (
        select 1 from comun_seguridad.seg_membresia m
        where m.mem_usuario_id = auth.uid()
          and m.mem_negocio = gas_negocio
          and m.mem_estado = 'ACTIVO'
          and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
    )
  );

drop policy if exists com_gasto_staff_insert on comun_comercio.com_gasto;
create policy com_gasto_staff_insert
  on comun_comercio.com_gasto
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
        and m.mem_negocio = gas_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

drop policy if exists com_gasto_staff_update on comun_comercio.com_gasto;
create policy com_gasto_staff_update
  on comun_comercio.com_gasto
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
        and m.mem_negocio = gas_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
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
        and m.mem_negocio = gas_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

grant select, insert, update on comun_comercio.com_proveedor_gasto to authenticated;
grant select, insert, update on comun_comercio.com_gasto to authenticated;

-- ------------------------------------------------------------------------------
-- Auditoría automática
-- ------------------------------------------------------------------------------
drop trigger if exists trg_auditoria_com_proveedor_gasto on comun_comercio.com_proveedor_gasto;
create trigger trg_auditoria_com_proveedor_gasto
  after insert or update or delete on comun_comercio.com_proveedor_gasto
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

drop trigger if exists trg_auditoria_com_gasto on comun_comercio.com_gasto;
create trigger trg_auditoria_com_gasto
  after insert or update or delete on comun_comercio.com_gasto
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

-- ------------------------------------------------------------------------------
-- Registro y preconfiguración del widget gastos_proveedores
-- ------------------------------------------------------------------------------
insert into comun_seguridad.seg_widget (wdg_negocio, wdg_clave, wdg_nombre, wdg_activo, wdg_detalle_widget)
select n.negocio, 'gastos_proveedores', 'Gastos y Proveedores', true, jsonb_build_object(
  'descripcion', 'Registro diario de gastos con lectura IA de comprobantes y directorio de proveedores.',
  'categoria', 'Finanzas y Compras',
  'ruta', '/panel/gastos',
  'panel_defecto', 'panel_administrar',
  'icono', 'receipt'
)
from (values ('tinkay'), ('margaritas'), ('tranqi'), ('fastfix')) as n(negocio)
where not exists (
  select 1 from comun_seguridad.seg_widget w
  where w.wdg_negocio = n.negocio and w.wdg_clave = 'gastos_proveedores'
);

insert into comun_seguridad.seg_rol_widget (rlw_negocio, rlw_rol, rlw_widget_id, rlw_visible)
select w.wdg_negocio, r.rol, w.wdg_id, true
from comun_seguridad.seg_widget w
cross join (values ('OPERADOR'), ('ADMINISTRADOR'), ('SUPERADMIN')) as r(rol)
where w.wdg_clave = 'gastos_proveedores'
  and w.wdg_negocio in ('tinkay', 'margaritas')
  and not exists (
    select 1 from comun_seguridad.seg_rol_widget rw
    where rw.rlw_negocio = w.wdg_negocio
      and rw.rlw_rol = r.rol
      and rw.rlw_widget_id = w.wdg_id
  );

-- ------------------------------------------------------------------------------
-- Carga inicial idempotente de Proveedores y Gastos de Diciembre 2026 (Tinkay)
-- Extraídos del grupo WhatsApp "Gastos Tinkay 2026"
-- ------------------------------------------------------------------------------
do $$
declare
  v_prov record;
  v_gasto record;
  v_prov_id uuid;
begin
  -- 1. Proveedores únicos identificados en diciembre 2026
  for v_prov in
    select * from (values
      ('Chango Villa Wilmer Manolo', null, 'Banco Pichincha', '*** *** 7982', 'BASES_Y_JARROS'),
      ('Arteaga Santacruz Jose Humberto', null, 'Banco Pichincha', '*** *** 2100', 'FLORES_Y_ROSAS'),
      ('Vinueza Vinueza Johanna Grimaneza', 'Sra Vinueza', 'Banco Pichincha', '*** *** 2447', 'FLORES_Y_ROSAS'),
      ('Lincango Condor Jenny Tatiana', null, 'Banco Pichincha', '*** *** 7928', 'FLORES_Y_ROSAS'),
      ('Jose Imbaquingo', 'Don José Astromelia', 'Banco Solidario', '*** *** 5103', 'FLORES_Y_ROSAS'),
      ('Fabian Flores Minango', null, 'Banco Pichincha', '******6029', 'FLORES_Y_ROSAS'),
      ('Lidia Margoth Coro Gomez', null, 'Banco Pichincha', '******3111', 'FLORES_Y_ROSAS'),
      ('Lasluisa Caiza Diana Cristina', null, 'Deuna / Pichincha', null, 'INSUMOS_FLORALES'),
      ('Edison Ramiro Llasag Guala', null, 'Banco Pichincha', '******1700', 'FLORES_Y_ROSAS'),
      ('Jonathan Alexander Cachago Gonzalez', null, 'Banco Pichincha', '******4693', 'FLORES_Y_ROSAS'),
      ('Guamarica Vistin Joselito Lenin', 'Don José Entregas', 'Banco Pichincha', '*** *** 0022', 'ENTREGAS_Y_TRANSPORTE'),
      ('Luis Rodriguez Villa', null, 'Banco Pichincha', '******9604', 'FLORES_Y_ROSAS'),
      ('Collaguazo Gualoto Luis Xavier', null, 'Banco Pichincha', '*** *** 8981', 'FLORES_Y_ROSAS'),
      ('Suarez Castillo Silvania Alexandra', null, 'Banco Pichincha', '*** *** 8221', 'FLORES_Y_ROSAS'),
      ('Moran Chacua Edison Adalberto', null, 'Banco Pichincha', '*** *** 2801', 'LIMPIEZA_Y_OPERACION'),
      ('Quinchiguango Sanchez Carolina Alexandra', 'Rosas Don David', 'Banco Pichincha', '*** *** 8110', 'FLORES_Y_ROSAS'),
      ('Pc Corp', null, 'Deuna / Pichincha', '******3759', 'INSUMOS_FLORALES'),
      ('Guerrero Torres Nancy Gioconda', 'Nancy Guerrero', 'Banco Pichincha', '*** *** 6100', 'OTROS'),
      ('Agua Potable Quito (EPMAPS)', 'Agua Potable Quito', 'Banco Pichincha (Servicios)', '99970207869', 'SERVICIOS_BASICOS'),
      ('Empresa Eléctrica Nacional', 'Luz Eléctrica', 'Banco Pichincha (Servicios)', '201020132456', 'SERVICIOS_BASICOS'),
      ('Toaquiza Cabrera Elsa Maria', null, 'Banco Pichincha', '*** *** 3422', 'FOLLAJE'),
      ('Gualoto Morales Maria Clara', null, 'Banco Pichincha', '*** *** 2953', 'INSUMOS_FLORALES'),
      ('Jacome Diaz Myrian Fernanda', null, 'Banco Pichincha', '*** *** 5104', 'INSUMOS_FLORALES'),
      ('Cabascango Puma Melany Lizbeth', null, 'Banco Pichincha', '*** *** 6805', 'FLORES_Y_ROSAS'),
      ('Maritza Lorena Tarapues Diaz', null, 'Banco Pichincha', '******4969', 'FLORES_Y_ROSAS'),
      ('Guerrero Torres Doris Gabriela', null, 'Banco Pichincha', '*** *** 1808', 'BASES_Y_JARROS'),
      ('Toapanta Almache Nelly Valeria', 'Valeria Entregas', 'Banco Pichincha', '*** *** 5600', 'ENTREGAS_Y_TRANSPORTE'),
      ('Pillajo Lamiña Maria Eulalia', 'Sra María Follaje', 'Banco Pichincha', '*** *** 6470', 'FOLLAJE'),
      ('Andrango Condor Consuelo Del Pilar', 'Nayeflor', 'Banco Pichincha', '*** *** 8033', 'FLORES_Y_ROSAS'),
      ('Obando Gallegos Luis Amador', 'Don Luis Entregas', 'Banco Pichincha', '*** *** 4935', 'ENTREGAS_Y_TRANSPORTE')
    ) as t(nombre, alias, banco, cuenta, categoria)
  loop
    if not exists (
      select 1 from comun_comercio.com_proveedor_gasto p
      where p.pvg_negocio = 'tinkay' and lower(p.pvg_nombre) = lower(v_prov.nombre)
    ) then
      insert into comun_comercio.com_proveedor_gasto (
        pvg_negocio, pvg_nombre, pvg_alias, pvg_banco, pvg_numero_cuenta, pvg_categoria_defecto,
        pvg_detalle_proveedor
      ) values (
        'tinkay', v_prov.nombre, v_prov.alias, v_prov.banco, v_prov.cuenta, v_prov.categoria,
        jsonb_build_object('origen', 'WHATSAPP_IMPORT_DIC_2026')
      );
    end if;
  end loop;

  -- 2. Los 43 gastos de diciembre 2026
  for v_gasto in
    select * from (values
      ('2026-12-03'::date, 'Chango Villa Wilmer Manolo', 'BASES_Y_JARROS', 'Bases $3 x 32 docenas', 96.00::numeric, 0.00::numeric, 0.00::numeric, 96.00::numeric, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '8125586'),
      ('2026-12-05'::date, 'Arteaga Santacruz Jose Humberto', 'FLORES_Y_ROSAS', 'Compra floral (comprobante 4209999)', 140.00, 0.00, 0.00, 140.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '4209999'),
      ('2026-12-05'::date, 'Vinueza Vinueza Johanna Grimaneza', 'FLORES_Y_ROSAS', 'Sra Vinueza rosas', 112.50, 0.00, 0.00, 112.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '4285068'),
      ('2026-12-05'::date, 'Lincango Condor Jenny Tatiana', 'FLORES_Y_ROSAS', 'Compra floral (comprobante 6241487)', 16.00, 0.00, 0.00, 16.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '6241487'),
      ('2026-12-05'::date, 'Jose Imbaquingo', 'FLORES_Y_ROSAS', 'Don José astromelia $150', 150.00, 0.36, 0.05, 150.41, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '17643368'),
      ('2026-12-05'::date, 'Fabian Flores Minango', 'FLORES_Y_ROSAS', 'Girasoles', 31.25, 0.00, 0.00, 31.25, 'DEUNA', 'Deuna ******6230', '18164943'),
      ('2026-12-05'::date, 'Lidia Margoth Coro Gomez', 'FLORES_Y_ROSAS', 'Girasoles', 25.50, 0.00, 0.00, 25.50, 'DEUNA', 'Deuna ******6230', '19290015'),
      ('2026-12-05'::date, 'Lasluisa Caiza Diana Cristina', 'INSUMOS_FLORALES', 'Pago Deuna (comprobante 415955230534)', 3.30, 0.00, 0.00, 3.30, 'DEUNA', 'Deuna ******6230', '415955230534'),
      ('2026-12-06'::date, 'Lasluisa Caiza Diana Cristina', 'INSUMOS_FLORALES', 'Pago Deuna (comprobante 141501606006)', 3.50, 0.00, 0.00, 3.50, 'DEUNA', 'Deuna ******6230', '141501606006'),
      ('2026-12-06'::date, 'Edison Ramiro Llasag Guala', 'FLORES_Y_ROSAS', 'Orquídeas', 37.50, 0.00, 0.00, 37.50, 'DEUNA', 'Deuna ******6230', '84906140'),
      ('2026-12-06'::date, 'Jonathan Alexander Cachago Gonzalez', 'FLORES_Y_ROSAS', 'Rosas', 18.00, 0.00, 0.00, 18.00, 'DEUNA', 'Deuna ******6230', '85052420'),
      ('2026-12-06'::date, 'Guamarica Vistin Joselito Lenin', 'ENTREGAS_Y_TRANSPORTE', 'Don José entregas', 24.34, 0.00, 0.00, 24.34, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '85613876'),
      ('2026-12-06'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios Tinkay', 12.00, 0.00, 0.00, 12.00, 'DEUNA', 'Deuna ******6230', '85742872'),
      ('2026-12-06'::date, 'Collaguazo Gualoto Luis Xavier', 'FLORES_Y_ROSAS', 'Pestañas', 8.00, 0.00, 0.00, 8.00, 'DEUNA', 'Deuna ******6230', '85810782'),
      ('2026-12-06'::date, 'Suarez Castillo Silvania Alexandra', 'FLORES_Y_ROSAS', 'Compra floral (comprobante 41776551)', 150.00, 0.00, 0.00, 150.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '41776551'),
      ('2026-12-09'::date, 'Moran Chacua Edison Adalberto', 'LIMPIEZA_Y_OPERACION', 'Desinfectante y jabón de platos', 12.50, 0.00, 0.00, 12.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '3636056'),
      ('2026-12-09'::date, 'Vinueza Vinueza Johanna Grimaneza', 'FLORES_Y_ROSAS', 'Rosas martes 8 de diciembre', 45.00, 0.00, 0.00, 45.00, 'DEUNA', 'Deuna ******6230', '26781032'),
      ('2026-12-09'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Rosas Don David', 33.90, 0.00, 0.00, 33.90, 'DEUNA', 'Deuna ******6230', '73109869'),
      ('2026-12-10'::date, 'Pc Corp', 'INSUMOS_FLORALES', 'Vinil', 14.00, 0.00, 0.00, 14.00, 'DEUNA', 'Deuna ******6377 (Nancy)', '932893742386'),
      ('2026-12-10'::date, 'Guerrero Torres Nancy Gioconda', 'OTROS', 'Reembolso vinil', 14.00, 0.00, 0.00, 14.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '47626887'),
      ('2026-12-11'::date, 'Agua Potable Quito (EPMAPS)', 'SERVICIOS_BASICOS', 'Pago de agua diciembre (cta 99970207869)', 11.25, 0.27, 0.04, 11.56, 'PAGO_SERVICIOS', 'Banco Pichincha 220672XXXX', '0043925095'),
      ('2026-12-11'::date, 'Empresa Eléctrica Nacional', 'SERVICIOS_BASICOS', 'Pago luz diciembre (cta 201020132456)', 18.02, 0.27, 0.04, 18.33, 'PAGO_SERVICIOS', 'Banco Pichincha 220672XXXX', '0044968265'),
      ('2026-12-11'::date, 'Lincango Condor Jenny Tatiana', 'FLORES_Y_ROSAS', 'Alelí mercado', 15.00, 0.00, 0.00, 15.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '58956546'),
      ('2026-12-12'::date, 'Vinueza Vinueza Johanna Grimaneza', 'FLORES_Y_ROSAS', 'Johanna Vinueza 45b', 67.50, 0.00, 0.00, 67.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '7223977'),
      ('2026-12-12'::date, 'Collaguazo Gualoto Luis Xavier', 'FLORES_Y_ROSAS', 'Compra floral (comprobante 7635346)', 84.75, 0.00, 0.00, 84.75, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '7635346'),
      ('2026-12-12'::date, 'Toaquiza Cabrera Elsa Maria', 'FOLLAJE', 'Follaje', 23.00, 0.00, 0.00, 23.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '8741265'),
      ('2026-12-12'::date, 'Gualoto Morales Maria Clara', 'INSUMOS_FLORALES', 'Compra insumos (comprobante 8925538)', 4.50, 0.00, 0.00, 4.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '8925538'),
      ('2026-12-12'::date, 'Jacome Diaz Myrian Fernanda', 'INSUMOS_FLORALES', 'Espuma floral marca oasis (10)', 290.00, 0.00, 0.00, 290.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '37177616'),
      ('2026-12-13'::date, 'Cabascango Puma Melany Lizbeth', 'FLORES_Y_ROSAS', 'Rosas (10) $1,50', 15.00, 0.00, 0.00, 15.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '66695893'),
      ('2026-12-13'::date, 'Fabian Flores Minango', 'FLORES_Y_ROSAS', 'Girasoles', 31.25, 0.00, 0.00, 31.25, 'DEUNA', 'Deuna ******6230', '102224119'),
      ('2026-12-13'::date, 'Maritza Lorena Tarapues Diaz', 'FLORES_Y_ROSAS', '5 rosas rojas', 10.00, 0.00, 0.00, 10.00, 'DEUNA', 'Deuna ******6230', '102344020'),
      ('2026-12-13'::date, 'Jonathan Alexander Cachago Gonzalez', 'FLORES_Y_ROSAS', 'Rosas 20 Sra Vilma', 40.00, 0.00, 0.00, 40.00, 'DEUNA', 'Deuna ******6230', '102427439'),
      ('2026-12-13'::date, 'Arteaga Santacruz Jose Humberto', 'FLORES_Y_ROSAS', 'Compra floral (comprobante 102601411)', 170.00, 0.00, 0.00, 170.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '102601411'),
      ('2026-12-13'::date, 'Jose Imbaquingo', 'FLORES_Y_ROSAS', 'Don José astromelia', 168.00, 0.36, 0.05, 168.41, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '102785384'),
      ('2026-12-13'::date, 'Guerrero Torres Doris Gabriela', 'BASES_Y_JARROS', 'Jarros Tinkay', 48.00, 0.00, 0.00, 48.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '102871181'),
      ('2026-12-13'::date, 'Toapanta Almache Nelly Valeria', 'ENTREGAS_Y_TRANSPORTE', 'Taxi Valeria', 4.82, 0.00, 0.00, 4.82, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '102946592'),
      ('2026-12-13'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios', 12.00, 0.00, 0.00, 12.00, 'DEUNA', 'Deuna ******6230', '103018932'),
      ('2026-12-13'::date, 'Toapanta Almache Nelly Valeria', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Valeria', 10.02, 0.00, 0.00, 10.02, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '103207947'),
      ('2026-12-14'::date, 'Pillajo Lamiña Maria Eulalia', 'FOLLAJE', 'Follaje octubre Sra María', 248.90, 0.00, 0.00, 248.90, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '120549625'),
      ('2026-12-14'::date, 'Pillajo Lamiña Maria Eulalia', 'FOLLAJE', 'Follaje noviembre Sra María', 302.20, 0.00, 0.00, 302.20, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '120559354'),
      ('2026-12-14'::date, 'Andrango Condor Consuelo Del Pilar', 'FLORES_Y_ROSAS', 'Nayeflor cartuchos', 3.00, 0.00, 0.00, 3.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '132485618'),
      ('2026-12-15'::date, 'Obando Gallegos Luis Amador', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Don Luis', 90.15, 0.00, 0.00, 90.15, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '3520687'),
      ('2026-12-15'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Rosas Don David', 44.40, 0.00, 0.00, 44.40, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '3661398')
    ) as g(fecha, proveedor_nombre, categoria, descripcion, monto, comision, iva, total, metodo, banco_origen, comprobante)
  loop
    select p.pvg_id into v_prov_id
    from comun_comercio.com_proveedor_gasto p
    where p.pvg_negocio = 'tinkay' and lower(p.pvg_nombre) = lower(v_gasto.proveedor_nombre)
    limit 1;

    if not exists (
      select 1 from comun_comercio.com_gasto cg
      where cg.gas_negocio = 'tinkay'
        and cg.gas_numero_comprobante = v_gasto.comprobante
        and cg.gas_fecha_gasto = v_gasto.fecha
    ) then
      insert into comun_comercio.com_gasto (
        gas_negocio, gas_proveedor_id, gas_fecha_gasto, gas_categoria, gas_descripcion,
        gas_monto, gas_comision_bancaria, gas_iva_comision, gas_monto_total,
        gas_metodo_pago, gas_banco_origen, gas_numero_comprobante,
        gas_estado, gas_origen_registro, gas_detalle_gasto
      ) values (
        'tinkay', v_prov_id, v_gasto.fecha, v_gasto.categoria, v_gasto.descripcion,
        v_gasto.monto, v_gasto.comision, v_gasto.iva, v_gasto.total,
        v_gasto.metodo, v_gasto.banco_origen, v_gasto.comprobante,
        'REGISTRADO', 'WHATSAPP_IMPORT',
        jsonb_build_object('chat_origen', 'Gastos Tinkay 2026')
      );
    end if;
  end loop;
end $$;
