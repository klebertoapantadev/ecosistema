-- =============================================================================
-- Migración: 20261222000002_etiqueta_auto_entregado_foto.sql
-- Propósito:
--   Cuando una orden de taller se confirma como ENTREGADO con foto de entrega
--   (`ota_evidencia_foto_url`), asignar automáticamente la etiqueta "Entregado"
--   a la conversación vinculada en comun_agentes.agc_conversacion_etiqueta.
-- =============================================================================

create or replace function comun_comercio.com_fn_etiquetar_chat_entregado_con_foto()
returns trigger
language plpgsql
security definer
set search_path = comun_comercio, comun_agentes, public
as $$
declare
  v_cnv_id uuid;
  v_etq_entregado_id uuid;
begin
  if new.ota_eliminado_en is not null then
    return new;
  end if;

  if upper(coalesce(new.ota_estado_taller, '')) <> 'ENTREGADO'
     or nullif(btrim(coalesce(new.ota_evidencia_foto_url, '')), '') is null then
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

  select etq_id into v_etq_entregado_id
    from comun_agentes.agc_etiqueta
   where etq_negocio = new.ota_negocio
     and etq_slug = 'entregado'
     and etq_eliminado_en is null
   limit 1;

  if v_etq_entregado_id is null then
    return new;
  end if;

  if not exists (
    select 1 from comun_agentes.agc_conversacion_etiqueta
     where cet_conversacion_id = v_cnv_id
       and cet_etiqueta_id = v_etq_entregado_id
       and cet_eliminado_en is null
  ) then
    insert into comun_agentes.agc_conversacion_etiqueta (
      cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
    ) values (
      new.ota_negocio, v_cnv_id, v_etq_entregado_id,
      jsonb_build_object('origen', 'AUTO_FOTO_ENTREGA', 'ordenCodigo', new.ota_codigo)
    )
    on conflict do nothing;
  end if;

  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_com_orden_taller_auto_etiqueta_entregado on comun_comercio.com_orden_taller;
create trigger trg_com_orden_taller_auto_etiqueta_entregado
  after insert or update of ota_estado_taller, ota_evidencia_foto_url, ota_conversacion_id
  on comun_comercio.com_orden_taller
  for each row
  execute function comun_comercio.com_fn_etiquetar_chat_entregado_con_foto();
