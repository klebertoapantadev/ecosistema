-- Migración idempotente:
--   1. RPC com_fn_eliminar_entrega_exequial (eliminación lógica de orden exequial y su orden de taller vinculada)
--   2. RPC com_fn_actualizar_factura_informe (actualizar número y fecha de factura en informe consolidado)
--   3. RPC com_fn_guardar_coordinadores_convenio (lista editable de coordinadores Exequiales IESS)

create or replace function comun_comercio.com_fn_eliminar_entrega_exequial(
  p_negocio text,
  p_entrega_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_row comun_comercio.com_entrega_evidencia;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Solo un operador o administrador puede eliminar órdenes exequiales.');
  end if;

  select *
    into v_row
    from comun_comercio.com_entrega_evidencia e
   where e.ent_id = p_entrega_id
     and e.ent_negocio = v_negocio
     and e.ent_eliminado_en is null;

  if v_row.ent_id is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró la orden exequial o ya fue eliminada.');
  end if;

  update comun_comercio.com_entrega_evidencia
     set ent_estado = 'ANULADA',
         ent_eliminado_en = now(),
         ent_actualizado_en = now()
   where ent_id = p_entrega_id
     and ent_negocio = v_negocio;

  update comun_comercio.com_orden_taller
     set ota_estado_taller = 'ANULADO',
         ota_eliminado_en = now(),
         ota_actualizado_en = now()
   where ota_negocio = v_negocio
     and ota_eliminado_en is null
     and (
       ota_entrega_id = p_entrega_id
       or (v_row.ent_codigo_ot is not null and ota_codigo = v_row.ent_codigo_ot)
     );

  return jsonb_build_object(
    'ok', true,
    'entregaId', p_entrega_id,
    'codigoOt', coalesce(v_row.ent_codigo_ot, 'OT-' || lpad(v_row.ent_secuencial::text, 4, '0'))
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_eliminar_entrega_exequial(text, uuid) from public;
grant execute on function comun_comercio.com_fn_eliminar_entrega_exequial(text, uuid) to authenticated, service_role;

create or replace function comun_comercio.com_fn_actualizar_factura_informe(
  p_negocio text,
  p_informe_id uuid,
  p_factura_referencia text,
  p_fecha_factura date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_factura text := nullif(btrim(coalesce(p_factura_referencia, '')), '');
  v_inf comun_comercio.com_informe_entregas;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para actualizar la factura del informe.');
  end if;

  update comun_comercio.com_informe_entregas
     set ife_factura_referencia = v_factura,
         ife_detalle_informe = coalesce(ife_detalle_informe, '{}'::jsonb) ||
           jsonb_build_object('fechaFactura', case when p_fecha_factura is null then null else to_char(p_fecha_factura, 'YYYY-MM-DD') end),
         ife_actualizado_en = now()
   where ife_id = p_informe_id
     and ife_negocio = v_negocio
     and ife_eliminado_en is null
   returning * into v_inf;

  if v_inf.ife_id is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró el informe quincenal.');
  end if;

  update comun_comercio.com_entrega_evidencia
     set ent_factura_referencia = v_factura,
         ent_actualizado_en = now()
   where ent_negocio = v_negocio
     and ent_informe_id = p_informe_id
     and ent_eliminado_en is null;

  return jsonb_build_object(
    'ok', true,
    'informeId', v_inf.ife_id,
    'facturaReferencia', v_factura,
    'fechaFactura', p_fecha_factura
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_actualizar_factura_informe(text, uuid, text, date) from public;
grant execute on function comun_comercio.com_fn_actualizar_factura_informe(text, uuid, text, date) to authenticated, service_role;

create or replace function comun_comercio.com_fn_guardar_coordinadores_convenio(
  p_negocio text,
  p_coordinadores jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para actualizar coordinadores.');
  end if;

  update comun_comercio.com_convenio_entrega
     set cve_detalle_convenio = coalesce(cve_detalle_convenio, '{}'::jsonb) ||
           jsonb_build_object('coordinadores_iess', coalesce(p_coordinadores, '[]'::jsonb)),
         cve_actualizado_en = now()
   where cve_negocio = v_negocio
     and cve_codigo = 'EXEQUIALES_IESS'
     and cve_eliminado_en is null;

  return jsonb_build_object('ok', true, 'coordinadores', coalesce(p_coordinadores, '[]'::jsonb));
end;
$$;

revoke execute on function comun_comercio.com_fn_guardar_coordinadores_convenio(text, jsonb) from public;
grant execute on function comun_comercio.com_fn_guardar_coordinadores_convenio(text, jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
