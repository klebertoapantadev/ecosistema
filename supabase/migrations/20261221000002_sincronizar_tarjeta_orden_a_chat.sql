-- =============================================================================
-- Migración: 20261221000002_sincronizar_tarjeta_orden_a_chat.sql
-- Propósito:
--   Cuando el cliente guarda su tarjeta en /tarjeta-editar/[token] (o el staff la edita),
--   los cambios se guardaban solo en comun_comercio.com_orden_taller (ota_dedicatoria,
--   ota_cliente_solicita) pero NO se reflejaban en el panel lateral del chat
--   (comun_agentes.agc_conversacion.cnv_detalle_conversacion->'datos_venta').
--   Este trigger sincroniza automáticamente dedicatoriaTarjeta y firmaTarjeta hacia
--   la conversación vinculada, e incluye carga inicial (backfill) para pedidos existentes.
-- =============================================================================

create or replace function comun_comercio.com_fn_sincronizar_tarjeta_orden_a_chat()
returns trigger
language plpgsql
security definer
set search_path = comun_comercio, comun_agentes, public
as $$
declare
  v_cnv_id uuid;
  v_dedicatoria text;
  v_firma text;
  v_patch jsonb := '{}'::jsonb;
begin
  if new.ota_eliminado_en is not null then
    return new;
  end if;

  begin
    v_cnv_id := coalesce(
      new.ota_conversacion_id,
      nullif(btrim(coalesce(new.ota_detalle_orden->>'conversacion_id', '')), '')::uuid
    );
  exception when others then
    v_cnv_id := new.ota_conversacion_id;
  end;

  if v_cnv_id is null then
    return new;
  end if;

  v_dedicatoria := nullif(btrim(coalesce(new.ota_dedicatoria, '')), '');
  v_firma := nullif(btrim(coalesce(new.ota_cliente_solicita, '')), '');

  if v_dedicatoria is null then
    return new;
  end if;

  v_patch := jsonb_build_object('dedicatoriaTarjeta', v_dedicatoria);
  if v_firma is not null then
    v_patch := v_patch || jsonb_build_object('firmaTarjeta', v_firma);
  end if;

  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{datos_venta}',
           coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || v_patch,
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv_id
     and cnv_eliminado_en is null;

  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_com_orden_taller_sync_tarjeta_chat on comun_comercio.com_orden_taller;
create trigger trg_com_orden_taller_sync_tarjeta_chat
  after insert or update of ota_dedicatoria, ota_cliente_solicita, ota_tarjeta_metadata, ota_conversacion_id
  on comun_comercio.com_orden_taller
  for each row
  execute function comun_comercio.com_fn_sincronizar_tarjeta_orden_a_chat();

-- Carga inicial (backfill) para pedidos existentes con dedicatoria guardada y sin reflejar en chat.
update comun_agentes.agc_conversacion c
   set cnv_detalle_conversacion = jsonb_set(
         coalesce(c.cnv_detalle_conversacion, '{}'::jsonb),
         '{datos_venta}',
         coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb)
           || jsonb_build_object('dedicatoriaTarjeta', btrim(o.ota_dedicatoria))
           || case
                when nullif(btrim(coalesce(o.ota_cliente_solicita, '')), '') is not null
                  then jsonb_build_object('firmaTarjeta', btrim(o.ota_cliente_solicita))
                else '{}'::jsonb
              end,
         true
       ),
       cnv_actualizado_en = now()
  from (
    select distinct on (
      coalesce(
        ota_conversacion_id,
        case
          when coalesce(ota_detalle_orden->>'conversacion_id', '') ~ '^[0-9a-fA-F-]{36}$'
            then (ota_detalle_orden->>'conversacion_id')::uuid
          else null
        end
      )
    )
      coalesce(
        ota_conversacion_id,
        case
          when coalesce(ota_detalle_orden->>'conversacion_id', '') ~ '^[0-9a-fA-F-]{36}$'
            then (ota_detalle_orden->>'conversacion_id')::uuid
          else null
        end
      ) as conversacion_id,
      ota_dedicatoria,
      ota_cliente_solicita
    from comun_comercio.com_orden_taller
    where ota_eliminado_en is null
      and nullif(btrim(coalesce(ota_dedicatoria, '')), '') is not null
    order by 1, ota_actualizado_en desc nulls last
  ) o
 where c.cnv_id = o.conversacion_id
   and c.cnv_eliminado_en is null
   and (
     nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'dedicatoriaTarjeta', '')), '') is null
     or (
       nullif(btrim(coalesce(o.ota_cliente_solicita, '')), '') is not null
       and nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'firmaTarjeta', '')), '') is null
     )
   );
