-- ==============================================================================
-- CATEGORÍAS EDITABLES DE GASTOS POR NEGOCIO (TINKAY Y MARGARITAS)
-- ==============================================================================

create table if not exists comun_comercio.com_categoria_gasto (
  cga_id uuid primary key default gen_random_uuid(),
  cga_secuencial bigint generated always as identity,
  cga_negocio text not null,
  cga_codigo text not null,
  cga_nombre text not null,
  cga_orden integer not null default 10,
  cga_activo boolean not null default true,
  cga_detalle_categoria jsonb not null default '{}'::jsonb,
  cga_creado_en timestamptz not null default now(),
  cga_actualizado_en timestamptz not null default now(),
  cga_eliminado_en timestamptz
);

create unique index if not exists uq_com_categoria_gasto_negocio_codigo
  on comun_comercio.com_categoria_gasto (cga_negocio, cga_codigo)
  where cga_eliminado_en is null;

alter table comun_comercio.com_categoria_gasto enable row level security;

drop policy if exists com_categoria_gasto_staff_select on comun_comercio.com_categoria_gasto;
create policy com_categoria_gasto_staff_select
  on comun_comercio.com_categoria_gasto
  for select
  to authenticated
  using (
    cga_eliminado_en is null
    and (
      exists (
        select 1 from comun_seguridad.seg_usuario u
        where u.usu_id = auth.uid() and u.usu_superadmin_plataforma = true
      )
      or exists (
        select 1 from comun_seguridad.seg_membresia m
        where m.mem_usuario_id = auth.uid()
          and m.mem_negocio = cga_negocio
          and m.mem_estado = 'ACTIVO'
          and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
    )
  );

drop policy if exists com_categoria_gasto_staff_insert on comun_comercio.com_categoria_gasto;
create policy com_categoria_gasto_staff_insert
  on comun_comercio.com_categoria_gasto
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
        and m.mem_negocio = cga_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

drop policy if exists com_categoria_gasto_staff_update on comun_comercio.com_categoria_gasto;
create policy com_categoria_gasto_staff_update
  on comun_comercio.com_categoria_gasto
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
        and m.mem_negocio = cga_negocio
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
        and m.mem_negocio = cga_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  );

grant select, insert, update on comun_comercio.com_categoria_gasto to authenticated;

drop trigger if exists trg_auditoria_com_categoria_gasto on comun_comercio.com_categoria_gasto;
create trigger trg_auditoria_com_categoria_gasto
  after insert or update or delete on comun_comercio.com_categoria_gasto
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

-- Semilla inicial de las 8 categorías para Tinkay y Margaritas
insert into comun_comercio.com_categoria_gasto (cga_negocio, cga_codigo, cga_nombre, cga_orden)
select n.negocio, c.codigo, c.nombre, c.orden
from (values ('tinkay'), ('margaritas')) as n(negocio)
cross join (values
  ('FLORES_Y_ROSAS', 'Flores y Rosas', 1),
  ('FOLLAJE', 'Follaje', 2),
  ('INSUMOS_FLORALES', 'Insumos Florales (Oasis, Vinil, Cintas)', 3),
  ('BASES_Y_JARROS', 'Bases, Cajas y Jarros', 4),
  ('ENTREGAS_Y_TRANSPORTE', 'Entregas, Taxi y Transporte', 5),
  ('SERVICIOS_BASICOS', 'Servicios Básicos (Luz, Agua, Internet)', 6),
  ('LIMPIEZA_Y_OPERACION', 'Limpieza y Operación', 7),
  ('OTROS', 'Otros Gastos', 8)
) as c(codigo, nombre, orden)
where not exists (
  select 1 from comun_comercio.com_categoria_gasto cg
  where cg.cga_negocio = n.negocio and cg.cga_codigo = c.codigo and cg.cga_eliminado_en is null
);
