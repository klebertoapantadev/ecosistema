-- =============================================================================
-- Migración: 20261219000007_reserva_confirmada_y_paso_automatico_a_taller.sql
-- Propósito:
--   Pedidos pagados con fecha de entrega futura quedan como "Reserva Confirmada"
--   (ota_estado_taller = 'PENDIENTE_ENVIO' en com_orden_taller, o
--   prf_estado = 'RESERVA_CONFIRMADA' en com_proforma) y pasan solos al taller
--   en su fecha de elaboración:
--     - el mismo día de la entrega, o
--     - el día anterior si la entrega es en Rango A (9:00 am a 1:00 pm).
--   1. com_fn_fecha_elaboracion_pedido(fecha, franja): regla de la fecha de elaboración.
--   2. com_fn_promover_reservas_a_taller(): pasa al taller las reservas cuya fecha llegó.
--   3. Job pg_cron cada hora (minuto 7) para ejecutarla.
--   Solo toma entregas desde ayer en adelante, para no mover pedidos viejos olvidados.
--   Re-ejecutable.
-- =============================================================================

create or replace function comun_comercio.com_fn_fecha_elaboracion_pedido(
  p_fecha_entrega date,
  p_franja text
)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when p_fecha_entrega is null then null
    when upper(btrim(coalesce(p_franja, ''))) like 'A%'
      or btrim(coalesce(p_franja, '')) ~ '^0?9:00'
      then p_fecha_entrega - 1
    else p_fecha_entrega
  end;
$$;

create or replace function comun_comercio.com_fn_promover_reservas_a_taller()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Guayaquil')::date;
  v_ordenes int := 0;
  v_proformas int := 0;
  v_ids_prf uuid[];
begin
  -- 1. Órdenes de taller pagadas que siguen pendientes de envío y ya llegaron a su fecha de elaboración
  with promovidas as (
    update comun_comercio.com_orden_taller o
       set ota_estado_taller = 'ENVIADO_TALLER',
           ota_enviado_taller_en = coalesce(o.ota_enviado_taller_en, now()),
           ota_enviado_nombre = coalesce(o.ota_enviado_nombre, 'Automático (fecha de elaboración)'),
           ota_fecha_elaboracion = coalesce(
             o.ota_fecha_elaboracion,
             comun_comercio.com_fn_fecha_elaboracion_pedido(o.ota_fecha_entrega, o.ota_franja_horaria)
           ),
           ota_actualizado_en = now()
     where o.ota_eliminado_en is null
       and o.ota_estado_taller = 'PENDIENTE_ENVIO'
       and upper(coalesce(o.ota_estado_pago, '')) in (
         'PAGADO', 'VALIDADO', 'CREDITO_PENDIENTE', 'CREDITO_PARCIAL',
         'NUEVO_CONFIRMADO', 'APROBADA', 'RESERVA_CONFIRMADA', 'CONVENIO_IESS'
       )
       and o.ota_fecha_entrega >= v_hoy - 1
       and coalesce(
             o.ota_fecha_elaboracion,
             comun_comercio.com_fn_fecha_elaboracion_pedido(o.ota_fecha_entrega, o.ota_franja_horaria)
           ) <= v_hoy
    returning o.ota_id, o.ota_proforma_id
  )
  select count(*), array_agg(ota_proforma_id) filter (where ota_proforma_id is not null)
    into v_ordenes, v_ids_prf
  from promovidas;

  -- 2. Proformas en "Reserva Confirmada" (vinculadas a una orden promovida, o por su propia fecha)
  with prf_fechas as (
    select p.prf_id,
           nullif(p.prf_detalle_proforma->>'fecha_elaboracion', '') as elab_txt,
           nullif(p.prf_detalle_proforma->'logistica_entrega'->>'fecha_entrega', '') as entrega_txt,
           p.prf_detalle_proforma->'logistica_entrega'->>'franja_horaria' as franja
      from comun_comercio.com_proforma p
     where p.prf_eliminado_en is null
       and p.prf_estado = 'RESERVA_CONFIRMADA'
  ),
  prf_calc as (
    select f.prf_id,
           case when f.entrega_txt ~ '^\d{4}-\d{2}-\d{2}' then left(f.entrega_txt, 10)::date end as entrega,
           case when f.elab_txt ~ '^\d{4}-\d{2}-\d{2}' then left(f.elab_txt, 10)::date end as elab,
           f.franja
      from prf_fechas f
  ),
  promovidas_prf as (
    update comun_comercio.com_proforma p
       set prf_estado = 'EN_PREPARACION',
           prf_detalle_proforma = coalesce(p.prf_detalle_proforma, '{}'::jsonb) || jsonb_build_object(
             'estado', 'EN_PREPARACION',
             'estado_taller', 'ENVIADO_TALLER',
             'enviado_taller_en', coalesce(p.prf_detalle_proforma->>'enviado_taller_en', now()::text),
             'enviado_taller_automatico', true
           ),
           prf_actualizado_en = now()
      from prf_calc c
     where p.prf_id = c.prf_id
       and (
         p.prf_id = any(coalesce(v_ids_prf, '{}'::uuid[]))
         or (
           c.entrega >= v_hoy - 1
           and coalesce(c.elab, comun_comercio.com_fn_fecha_elaboracion_pedido(c.entrega, c.franja)) <= v_hoy
         )
       )
    returning p.prf_id
  )
  select count(*) into v_proformas from promovidas_prf;

  return jsonb_build_object(
    'ok', true,
    'hoy', v_hoy,
    'ordenesPromovidas', v_ordenes,
    'proformasPromovidas', v_proformas
  );
end;
$$;

revoke all on function comun_comercio.com_fn_promover_reservas_a_taller() from public;
grant execute on function comun_comercio.com_fn_promover_reservas_a_taller() to service_role;
grant execute on function comun_comercio.com_fn_fecha_elaboracion_pedido(date, text) to authenticated, service_role;

-- Job idempotente: cada hora en el minuto 7 (cubre la medianoche de Ecuador y cualquier reintento)
do $$
declare
  v_job_id bigint;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron no está instalado: el paso automático a taller no se programó.';
    return;
  end if;

  select jobid into v_job_id
  from cron.job
  where jobname = 'promover-reservas-a-taller'
  limit 1;

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'promover-reservas-a-taller',
    '7 * * * *',
    'select comun_comercio.com_fn_promover_reservas_a_taller();'
  );
end;
$$;
