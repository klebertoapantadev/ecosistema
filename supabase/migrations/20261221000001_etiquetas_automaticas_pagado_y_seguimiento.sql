-- =============================================================================
-- Migración: 20261221000001_etiquetas_automaticas_pagado_y_seguimiento.sql
-- Propósito:
--   1. Actualizar el color de la etiqueta "Seguimiento" a amarillo (#CA8A04)
--      para distinguirla visualmente de "Pagado" (verde #16A34A) y chat activo (celeste).
--   2. Trigger automático en comun_agentes.agc_conversacion:
--      - Si datos_venta tiene pago confirmado (estadoCobro = 'PAGADO' o pagoConfirmadoEn),
--        asigna automáticamente la etiqueta "Pagado" (origen = 'AUTO_PAGO_CONFIRMADO')
--        y retira "Seguimiento" si fue asignada automáticamente.
--      - Si NO está pagado y el cliente ya envió dirección/ubicación
--        (ubicacionUrl, direccionReferencia o sector), asigna automáticamente la etiqueta
--        "Seguimiento" (origen = 'AUTO_DIRECCION').
--   3. Carga inicial (backfill) idempotente sobre conversaciones activas.
-- =============================================================================

update comun_agentes.agc_etiqueta
   set etq_color = '#CA8A04',
       etq_actualizado_en = now()
 where etq_slug = 'seguimiento'
   and etq_eliminado_en is null;

create or replace function comun_agentes.agc_fn_sincronizar_etiquetas_automaticas_venta()
returns trigger
language plpgsql
security definer
set search_path = comun_agentes, public
as $$
declare
  v_datos jsonb;
  v_estado_cobro text;
  v_pago_confirmado_en text;
  v_tiene_direccion boolean;
  v_es_pagado boolean;
  v_etq_pagado_id uuid;
  v_etq_seguimiento_id uuid;
begin
  if new.cnv_eliminado_en is not null then
    return new;
  end if;

  v_datos := coalesce(new.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_estado_cobro := upper(btrim(coalesce(v_datos->>'estadoCobro', '')));
  v_pago_confirmado_en := nullif(btrim(coalesce(v_datos->>'pagoConfirmadoEn', '')), '');
  v_es_pagado := (v_estado_cobro = 'PAGADO') or (v_pago_confirmado_en is not null);
  v_tiene_direccion := (
    nullif(btrim(coalesce(v_datos->>'ubicacionUrl', '')), '') is not null
    or nullif(btrim(coalesce(v_datos->>'direccionReferencia', '')), '') is not null
    or nullif(btrim(coalesce(v_datos->>'sector', '')), '') is not null
  );

  if not v_es_pagado and not v_tiene_direccion then
    return new;
  end if;

  select etq_id into v_etq_pagado_id
    from comun_agentes.agc_etiqueta
   where etq_negocio = new.cnv_negocio
     and etq_slug = 'pagado'
     and etq_eliminado_en is null
   limit 1;

  select etq_id into v_etq_seguimiento_id
    from comun_agentes.agc_etiqueta
   where etq_negocio = new.cnv_negocio
     and etq_slug = 'seguimiento'
     and etq_eliminado_en is null
   limit 1;

  if v_es_pagado and v_etq_pagado_id is not null then
    if not exists (
      select 1 from comun_agentes.agc_conversacion_etiqueta
       where cet_conversacion_id = new.cnv_id
         and cet_etiqueta_id = v_etq_pagado_id
         and cet_eliminado_en is null
    ) then
      insert into comun_agentes.agc_conversacion_etiqueta (
        cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
      ) values (
        new.cnv_negocio, new.cnv_id, v_etq_pagado_id,
        jsonb_build_object('origen', 'AUTO_PAGO_CONFIRMADO')
      )
      on conflict do nothing;
    end if;

    -- Si tenía "Seguimiento" automático por dirección, se limpia al pasar a "Pagado".
    if v_etq_seguimiento_id is not null then
      update comun_agentes.agc_conversacion_etiqueta
         set cet_eliminado_en = now(),
             cet_actualizado_en = now()
       where cet_conversacion_id = new.cnv_id
         and cet_etiqueta_id = v_etq_seguimiento_id
         and cet_eliminado_en is null
         and coalesce(cet_detalle_asignacion->>'origen', '') = 'AUTO_DIRECCION';
    end if;
  elsif v_tiene_direccion and not v_es_pagado and v_etq_seguimiento_id is not null then
    if not exists (
      select 1 from comun_agentes.agc_conversacion_etiqueta
       where cet_conversacion_id = new.cnv_id
         and cet_etiqueta_id = v_etq_seguimiento_id
         and cet_eliminado_en is null
    ) then
      insert into comun_agentes.agc_conversacion_etiqueta (
        cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
      ) values (
        new.cnv_negocio, new.cnv_id, v_etq_seguimiento_id,
        jsonb_build_object('origen', 'AUTO_DIRECCION')
      )
      on conflict do nothing;
    end if;
  end if;

  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_agc_conv_etiquetas_auto_venta on comun_agentes.agc_conversacion;
create trigger trg_agc_conv_etiquetas_auto_venta
  after insert or update of cnv_detalle_conversacion on comun_agentes.agc_conversacion
  for each row
  execute function comun_agentes.agc_fn_sincronizar_etiquetas_automaticas_venta();

-- Backfill idempotente para conversaciones activas con pago confirmado.
insert into comun_agentes.agc_conversacion_etiqueta (
  cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
)
select
  c.cnv_negocio,
  c.cnv_id,
  e.etq_id,
  jsonb_build_object('origen', 'AUTO_PAGO_CONFIRMADO')
from comun_agentes.agc_conversacion c
join comun_agentes.agc_etiqueta e
  on e.etq_negocio = c.cnv_negocio
 and e.etq_slug = 'pagado'
 and e.etq_eliminado_en is null
where c.cnv_eliminado_en is null
  and (
    upper(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', ''))) = 'PAGADO'
    or nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'pagoConfirmadoEn', '')), '') is not null
  )
  and not exists (
    select 1 from comun_agentes.agc_conversacion_etiqueta ce
     where ce.cet_conversacion_id = c.cnv_id
       and ce.cet_etiqueta_id = e.etq_id
       and ce.cet_eliminado_en is null
  )
on conflict do nothing;

-- Backfill idempotente para conversaciones activas con dirección enviada y sin pago confirmado.
insert into comun_agentes.agc_conversacion_etiqueta (
  cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
)
select
  c.cnv_negocio,
  c.cnv_id,
  e.etq_id,
  jsonb_build_object('origen', 'AUTO_DIRECCION')
from comun_agentes.agc_conversacion c
join comun_agentes.agc_etiqueta e
  on e.etq_negocio = c.cnv_negocio
 and e.etq_slug = 'seguimiento'
 and e.etq_eliminado_en is null
where c.cnv_eliminado_en is null
  and upper(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', ''))) <> 'PAGADO'
  and nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'pagoConfirmadoEn', '')), '') is null
  and (
    nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'ubicacionUrl', '')), '') is not null
    or nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'direccionReferencia', '')), '') is not null
    or nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'sector', '')), '') is not null
  )
  and not exists (
    select 1 from comun_agentes.agc_conversacion_etiqueta ce
     where ce.cet_conversacion_id = c.cnv_id
       and ce.cet_etiqueta_id = e.etq_id
       and ce.cet_eliminado_en is null
  )
on conflict do nothing;
