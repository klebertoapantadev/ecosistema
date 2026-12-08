-- Migración idempotente: Carga histórica real de septiembre 2026 (46 órdenes + 2 informes + 32 fotografías),
-- actualización del RPC de factura con estado Facturado / Pagado y regularización pagada del histórico Sep/Oct 2026.

drop function if exists comun_comercio.com_fn_actualizar_factura_informe(text, uuid, text, date);

create or replace function comun_comercio.com_fn_actualizar_factura_informe(
  p_negocio text,
  p_informe_id uuid,
  p_factura_referencia text,
  p_fecha_factura date default null,
  p_pagado boolean default null,
  p_fecha_pago date default null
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
  v_pagado boolean;
  v_facturado boolean;
  v_estado_facturacion text;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para actualizar la factura del informe.');
  end if;

  select * into v_inf
    from comun_comercio.com_informe_entregas
   where ife_id = p_informe_id
     and ife_negocio = v_negocio
     and ife_eliminado_en is null;

  if v_inf.ife_id is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró el informe quincenal.');
  end if;

  v_pagado := coalesce(p_pagado, (v_inf.ife_detalle_informe->>'pagado')::boolean, false);
  v_facturado := (v_factura is not null) or v_pagado;
  v_estado_facturacion := case when v_pagado then 'PAGADO' when v_facturado then 'FACTURADO' else 'PENDIENTE' end;

  update comun_comercio.com_informe_entregas
     set ife_factura_referencia = v_factura,
         ife_detalle_informe = coalesce(ife_detalle_informe, '{}'::jsonb) ||
           jsonb_build_object(
             'fechaFactura', case when p_fecha_factura is null then null else to_char(p_fecha_factura, 'YYYY-MM-DD') end,
             'facturado', v_facturado,
             'pagado', v_pagado,
             'fechaPago', case when p_fecha_pago is null then null else to_char(p_fecha_pago, 'YYYY-MM-DD') end,
             'estadoFacturacion', v_estado_facturacion
           ),
         ife_actualizado_en = now()
   where ife_id = p_informe_id
     and ife_negocio = v_negocio
     and ife_eliminado_en is null
   returning * into v_inf;

  update comun_comercio.com_entrega_evidencia
     set ent_factura_referencia = v_factura,
         ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) ||
           jsonb_build_object(
             'facturado', v_facturado,
             'pagado', v_pagado,
             'fecha_pago', case when p_fecha_pago is null then null else to_char(p_fecha_pago, 'YYYY-MM-DD') end,
             'estado_facturacion', v_estado_facturacion
           ),
         ent_actualizado_en = now()
   where ent_negocio = v_negocio
     and ent_informe_id = p_informe_id
     and ent_eliminado_en is null;

  return jsonb_build_object(
    'ok', true,
    'informeId', v_inf.ife_id,
    'facturaReferencia', v_factura,
    'fechaFactura', p_fecha_factura,
    'facturado', v_facturado,
    'pagado', v_pagado,
    'fechaPago', p_fecha_pago,
    'estadoFacturacion', v_estado_facturacion
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_actualizar_factura_informe(text, uuid, text, date, boolean, date) from public;
grant execute on function comun_comercio.com_fn_actualizar_factura_informe(text, uuid, text, date, boolean, date) to authenticated, service_role;

do $$
declare
  v_convenio_id uuid;
begin
  select cve_id into v_convenio_id from comun_comercio.com_convenio_entrega where cve_negocio = 'tinkay' and cve_codigo = 'EXEQUIALES_IESS' and cve_eliminado_en is null limit 1;

  if v_convenio_id is not null then
    update comun_comercio.com_convenio_entrega
       set cve_detalle_convenio = coalesce(cve_detalle_convenio, '{}'::jsonb) || jsonb_build_object('coordinadores_iess', jsonb_build_array('Exequiales IESS', 'Cristian Montaluiza', 'Cristina', 'Sonia Posso')),
           cve_actualizado_en = now()
     where cve_id = v_convenio_id;
  end if;

  -- Regularizar informes y órdenes históricas de octubre 2026 como Facturada y Pagada
  update comun_comercio.com_informe_entregas
     set ife_factura_referencia = coalesce(nullif(btrim(ife_factura_referencia), ''), 'Facturada y Pagada (Histórico)'),
         ife_detalle_informe = coalesce(ife_detalle_informe, '{}'::jsonb) || jsonb_build_object('facturado', true, 'pagado', true, 'estadoFacturacion', 'PAGADO'),
         ife_actualizado_en = now()
   where ife_negocio = 'tinkay'
     and ife_numero_informe in ('INF-IESS-2026-OCT-01', 'INF-IESS-2026-OCT-02')
     and ife_eliminado_en is null;

  update comun_comercio.com_entrega_evidencia e
     set ent_factura_referencia = coalesce(nullif(btrim(e.ent_factura_referencia), ''), 'Facturada y Pagada (Histórico)'),
         ent_detalle_entrega = coalesce(e.ent_detalle_entrega, '{}'::jsonb) || jsonb_build_object('facturado', true, 'pagado', true, 'estado_facturacion', 'PAGADO'),
         ent_actualizado_en = now()
    from comun_comercio.com_informe_entregas i
   where e.ent_informe_id = i.ife_id
     and i.ife_negocio = 'tinkay'
     and i.ife_numero_informe in ('INF-IESS-2026-OCT-01', 'INF-IESS-2026-OCT-02')
     and e.ent_eliminado_en is null;

  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_factura_referencia, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-SEP-01', '2026-09-15'::date,
    '2026-09-02'::date, '2026-09-12'::date, 25, 'Facturada y Pagada (Histórico)', 'EMITIDO', 'Carga Histórica Septiembre', '{}'::jsonb
  ) on conflict (ife_id) do update set
    ife_factura_referencia = coalesce(nullif(btrim(comun_comercio.com_informe_entregas.ife_factura_referencia), ''), excluded.ife_factura_referencia),
    ife_total_entregas = excluded.ife_total_entregas,
    ife_actualizado_en = now();

  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_factura_referencia, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-SEP-02', '2026-09-30'::date,
    '2026-09-16'::date, '2026-09-30'::date, 21, 'Facturada y Pagada (Histórico)', 'EMITIDO', 'Carga Histórica Septiembre', '{}'::jsonb
  ) on conflict (ife_id) do update set
    ife_factura_referencia = coalesce(nullif(btrim(comun_comercio.com_informe_entregas.ife_factura_referencia), ''), excluded.ife_factura_referencia),
    ife_total_entregas = excluded.ife_total_entregas,
    ife_actualizado_en = now();

  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '3c2f9489-39ea-ce1a-f502-2af0ac1ac103'::uuid, '2892bd0a-852c-e0a0-889a-6c3b743746dc'::uuid, 'OT-SEP1-01', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rodríguez Navarrete Myrian Graciela', '2026-09-02T09:00:00-05:00'::timestamptz, '2026-09-02T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Funeraria América', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '897d4b70-2ce4-be08-c6bd-89edbc23c0e6'::uuid, 'f5ccac74-6acf-508b-3640-e7c53d332aef'::uuid, 'OT-SEP1-02', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Maggi Garces Guido Mesias', '2026-09-03T09:00:00-05:00'::timestamptz, '2026-09-03T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '67945c9a-b8eb-f0b6-50de-ca1d5e575afc'::uuid, '0cbeb60f-618c-d7c0-7e8a-d3b330cee1d3'::uuid, 'OT-SEP1-03', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Murriagui Valverde Luis Oswaldo', '2026-09-03T09:15:00-05:00'::timestamptz, '2026-09-03T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Funeraria Nova Pichincha', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'd0040af0-00bc-fb22-797d-098e21d5a282'::uuid, 'df16d16a-6d35-0fa8-5565-ab583e7db8ee'::uuid, 'OT-SEP1-04', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Blanca Luz Toscano', '2026-09-03T09:30:00-05:00'::timestamptz, '2026-09-03T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '11a43698-5878-89e6-bc36-e6f217fd4c2b'::uuid, '5be24b7a-77f0-fe40-e688-ea98d52b7eb9'::uuid, 'OT-SEP1-05', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Vallejo Nieto Julio Cesar', '2026-09-03T09:45:00-05:00'::timestamptz, '2026-09-03T09:45:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '1a8dd5b9-91ea-0227-5769-5585e9586949'::uuid, '857e9703-e86d-4423-2482-6099140726d7'::uuid, 'OT-SEP1-06', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Por confirmar (Capilla / Oficina)', '2026-09-03T10:00:00-05:00'::timestamptz, '2026-09-03T10:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '743e7708-90f6-dba3-b401-108ded751b71'::uuid, '5b690af7-929c-a94e-df98-0e04b1fdf93d'::uuid, 'OT-SEP1-07', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Yanez Yanez Lucía Luz', '2026-09-04T09:00:00-05:00'::timestamptz, '2026-09-04T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '885e09b7-ac59-b38c-d519-cdfcce05e2c7'::uuid, '84350dcf-f6be-18a5-525f-942f17be19c1'::uuid, 'OT-SEP1-08', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Asqui Arauz Georgina Donatela', '2026-09-04T09:15:00-05:00'::timestamptz, '2026-09-04T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '5d9052ab-18b6-dc4e-a967-2534f5a28695'::uuid, '2b6e1dcd-db90-2c87-0948-563a706f0bd0'::uuid, 'OT-SEP1-09', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Hidalgo Mejía Gustavo Iván', '2026-09-04T09:30:00-05:00'::timestamptz, '2026-09-04T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'd136802f-1e22-0237-d8d9-bafca25e5463'::uuid, 'c7bfc88e-4c83-a502-ae6e-1cfe2bb6adf6'::uuid, 'OT-SEP1-10', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Asqui Arauz Georgina Donatela', '2026-09-04T09:45:00-05:00'::timestamptz, '2026-09-04T09:45:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'e40a7c89-271a-8597-55be-f088fe15129e'::uuid, 'bc403e62-718e-7b15-5877-408d21c14c3e'::uuid, 'OT-SEP1-11', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Suquillo Suquillo María Magdalena', '2026-09-05T09:00:00-05:00'::timestamptz, '2026-09-05T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '3494941e-0d5a-c68e-aee2-707c3adb4470'::uuid, '1ff24073-0b61-5c47-52b3-0431f2eba7ed'::uuid, 'OT-SEP1-12', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Aladines Loyola Aníbal', '2026-09-06T09:00:00-05:00'::timestamptz, '2026-09-06T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Fecha original en documento: 6/6/2026 (corregida a 06/09/2026)', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'd2de4b56-b9f3-1085-e34a-223943fa98f0'::uuid, 'bc09d3e4-0fc3-893e-8ea7-f1cb17ba69cd'::uuid, 'OT-SEP1-13', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Beltrán Prado Martha', '2026-09-06T09:15:00-05:00'::timestamptz, '2026-09-06T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '1faf5adb-9a5b-38b3-b4b0-9ef1d9919f10'::uuid, '1837e0e5-3a47-a3b4-2426-4a2094996422'::uuid, 'OT-SEP1-14', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Venavídez Moyorga Carmen Leopoldina', '2026-09-06T09:30:00-05:00'::timestamptz, '2026-09-06T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '37b74eb6-ff33-0e13-1613-3f2d7166054a'::uuid, 'e59099e5-5650-b21f-52e1-295ba4c6e13f'::uuid, 'OT-SEP1-15', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Patiño Ron Segudo Manuel', '2026-09-07T09:00:00-05:00'::timestamptz, '2026-09-07T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b82b73ec-1732-8870-31dc-7275a9a0d2b5'::uuid, '87778594-a911-2ec4-7fc7-9fca74d42c76'::uuid, 'OT-SEP1-16', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Quishpe Mónica del Pilar', '2026-09-08T09:00:00-05:00'::timestamptz, '2026-09-08T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'c9a5239a-01d5-be8d-bfe4-520fc0fa4f73'::uuid, '54a0b2f5-326f-7e10-9412-fe03f4877e8b'::uuid, 'OT-SEP1-17', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Gallo Ochoa Carlos Patricio', '2026-09-08T09:15:00-05:00'::timestamptz, '2026-09-08T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b8ab1208-4685-fd64-df41-2beb6f19ceff'::uuid, '8b59a6de-54f0-1945-5f42-9a88a86a523e'::uuid, 'OT-SEP1-18', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rivadeneira Ramírez Olga Gladys', '2026-09-09T09:00:00-05:00'::timestamptz, '2026-09-09T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '33e95bf3-e69e-8bce-d9eb-13a2604543b6'::uuid, '3ed3dec3-257b-d0e3-6164-d7940a5cc13b'::uuid, 'OT-SEP1-19', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rivadeneira Ramírez Olga Gladys', '2026-09-09T09:15:00-05:00'::timestamptz, '2026-09-09T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '830f4915-0e12-7e1b-8be3-4334f4601389'::uuid, 'f6a2bd68-1122-0850-3def-51c033203d7f'::uuid, 'OT-SEP1-20', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Pérez Para Pablo Ramiro', '2026-09-09T09:30:00-05:00'::timestamptz, '2026-09-09T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'f82e1397-6ebb-f3f2-5331-af56420db4e1'::uuid, '93320fbb-e106-4676-23b3-fa65dc6a3d09'::uuid, 'OT-SEP1-21', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Chávez Hidalgo Bolívar Fernando', '2026-09-10T09:00:00-05:00'::timestamptz, '2026-09-10T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b4269391-5833-aac1-faec-75289d47b72d'::uuid, '56c277a6-54b5-18dd-dba7-6cb31c075c33'::uuid, 'OT-SEP1-22', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Soria Julio Cesar', '2026-09-10T09:15:00-05:00'::timestamptz, '2026-09-10T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla guayabamba', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '1ac4ac0d-2117-b8bf-b8d7-c93f1aeec749'::uuid, '0a78380b-d1dc-f903-2377-52c93e401626'::uuid, 'OT-SEP1-23', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Jacome Ballesteros Cesar Augusto', '2026-09-11T09:00:00-05:00'::timestamptz, '2026-09-11T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla sangolqui', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '2ae1f94e-e3fe-e597-d2cb-d8e2f9a975c2'::uuid, '84ae534f-ea23-dee4-0de5-ec1b047af2c4'::uuid, 'OT-SEP1-24', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Erazo Arguello Carlos Vicente', '2026-09-11T09:15:00-05:00'::timestamptz, '2026-09-11T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', null, '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '9e69b7f1-9ebb-b486-832d-275542e83263'::uuid, '04e2e8fa-b5ee-9e2d-b54d-8ae6c294bf4b'::uuid, 'OT-SEP1-25', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Alfaro Neira Anibal Eugenio', '2026-09-12T09:00:00-05:00'::timestamptz, '2026-09-12T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', null, 'Facturada y Pagada (Histórico)', 'Fecha original en documento: 12:00:00 AM (asignada 12/09/2026) · Referencia informe septiembre: Capilla', '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"","imagenes_evidencia":[],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP1","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'a170d8b7-12c5-108b-a859-f74c6d030e74'::uuid, '8b9441de-4dad-1c5a-8690-2c103367372b'::uuid, 'OT-SEP2-01', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Erazo Sánchez Cristofer Santiago', '2026-09-16T09:00:00-05:00'::timestamptz, '2026-09-16T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-01-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-01-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-01-1","url":"/evidencias-historico-sep-2026/sep2-01-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'f7341ae8-77a5-ab3e-f067-14844ddf52ca'::uuid, '4d326964-c56c-d1f0-a59d-e15a4dc9bb0e'::uuid, 'OT-SEP2-02', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Salazar Garrido Angel Leonidas', '2026-09-17T09:00:00-05:00'::timestamptz, '2026-09-17T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-02-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-02-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-02-1","url":"/evidencias-historico-sep-2026/sep2-02-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '2bbda74c-0b45-d2a5-70cf-f86e49479327'::uuid, '174cefd6-e0d1-63f2-ca73-60f1849727a3'::uuid, 'OT-SEP2-03', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Jiménez Gualán Verónica de Jesús', '2026-09-17T09:15:00-05:00'::timestamptz, '2026-09-17T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-03-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla Sangay', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-03-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-03-1","url":"/evidencias-historico-sep-2026/sep2-03-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '1c53e542-93da-662a-b627-6d95391e2c42'::uuid, '96d5f113-3bcc-c8d0-1b39-38a5ba1ad0c7'::uuid, 'OT-SEP2-04', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Suasnavas Redrovan Raul René', '2026-09-18T09:00:00-05:00'::timestamptz, '2026-09-18T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-04-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-04-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-04-1","url":"/evidencias-historico-sep-2026/sep2-04-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b06e1982-f692-17cc-950b-cef1014ee925'::uuid, 'c53912bc-dc81-7e1b-7150-ca06deb0110e'::uuid, 'OT-SEP2-05', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Espinoza Chica Vicente Antonio', '2026-09-18T09:15:00-05:00'::timestamptz, '2026-09-18T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-05-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla Jama', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-05-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-05-1","url":"/evidencias-historico-sep-2026/sep2-05-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '06fad7bc-9822-ad0b-5242-0f655df44f6f'::uuid, 'ca4afd10-2c21-e0f9-fc99-1ab2451d8f1b'::uuid, 'OT-SEP2-06', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Cando Guevara Pablo Segundo', '2026-09-19T09:00:00-05:00'::timestamptz, '2026-09-19T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-06-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla Riobamba', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-06-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-06-1","url":"/evidencias-historico-sep-2026/sep2-06-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-06-2","url":"/evidencias-historico-sep-2026/sep2-06-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '762305aa-e3f0-4dba-de3f-0a501ec41413'::uuid, 'b5f4e8a8-fd4a-88f6-2ac9-8d2209a7bd71'::uuid, 'OT-SEP2-07', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Muñoz Pillajo Jorge', '2026-09-20T09:00:00-05:00'::timestamptz, '2026-09-20T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-07-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-sep-2026/sep2-07-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-07-1","url":"/evidencias-historico-sep-2026/sep2-07-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '95f89d18-828b-79d2-4a79-34d3ab428706'::uuid, '545c902e-09ee-9e7e-13f8-d5a99ccfba6d'::uuid, 'OT-SEP2-08', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Garcia Chicaiza Luis Enrrique', '2026-09-20T09:15:00-05:00'::timestamptz, '2026-09-20T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-08-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla externa', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-08-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-08-1","url":"/evidencias-historico-sep-2026/sep2-08-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'bac9694e-d668-5272-2628-53b90d942fbb'::uuid, '85c8f822-cb34-1123-3ee8-04e3f5ca1cc3'::uuid, 'OT-SEP2-09', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Fernández Flores Jaime Román', '2026-09-20T09:30:00-05:00'::timestamptz, '2026-09-20T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-09-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-sep-2026/sep2-09-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-09-1","url":"/evidencias-historico-sep-2026/sep2-09-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-09-2","url":"/evidencias-historico-sep-2026/sep2-09-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'dbb3ee60-f688-6202-4629-13cf081129ed'::uuid, 'e53e7bd2-49af-6f85-32c7-03141dfd21cf'::uuid, 'OT-SEP2-10', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Conmigo Criollo Segundo Mauel', '2026-09-21T09:00:00-05:00'::timestamptz, '2026-09-21T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-10-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-10-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-10-1","url":"/evidencias-historico-sep-2026/sep2-10-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'a6d76dd9-804f-31d1-8978-6dd884686d3e'::uuid, 'ea565dce-2ed1-4b31-589a-53023f36c421'::uuid, 'OT-SEP2-11', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Espín Noroña Carlos Oswaldo', '2026-09-21T09:15:00-05:00'::timestamptz, '2026-09-21T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-11-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: capilla', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-11-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-11-1","url":"/evidencias-historico-sep-2026/sep2-11-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '13e46cd1-f741-0184-773d-46813d26646d'::uuid, 'b2c05d3e-c946-df0c-9dc0-42a2949838f3'::uuid, 'OT-SEP2-12', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Pasquel Clara Elizabeth', '2026-09-24T09:00:00-05:00'::timestamptz, '2026-09-24T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-12-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-sep-2026/sep2-12-img1.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-12-1","url":"/evidencias-historico-sep-2026/sep2-12-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '19d7c7c8-a87a-faf6-bc61-0e9ad7de476b'::uuid, '762af0cf-50b3-e4db-f426-85128eebd4c0'::uuid, 'OT-SEP2-13', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Ortiz Parra Norberto Ezequiel', '2026-09-24T09:15:00-05:00'::timestamptz, '2026-09-24T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-13-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"/evidencias-historico-sep-2026/sep2-13-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-13-1","url":"/evidencias-historico-sep-2026/sep2-13-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-13-2","url":"/evidencias-historico-sep-2026/sep2-13-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '09351f0b-5cc9-59ee-7fe9-92e5ad034465'::uuid, '1a412934-fbff-1cb3-117b-91df6f5cb2c9'::uuid, 'OT-SEP2-14', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Guerra Mayorga Felisa Clotilde', '2026-09-25T09:00:00-05:00'::timestamptz, '2026-09-25T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Sonia Posso',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-14-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-sep-2026/sep2-14-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-14-1","url":"/evidencias-historico-sep-2026/sep2-14-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-14-2","url":"/evidencias-historico-sep-2026/sep2-14-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '5dac0922-2625-d950-fda8-4a36c4307c3e'::uuid, '45d2507d-ba70-4948-8d01-07d9289bab14'::uuid, 'OT-SEP2-15', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Torres Julia Ruth', '2026-09-27T09:00:00-05:00'::timestamptz, '2026-09-27T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-15-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-sep-2026/sep2-15-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-15-1","url":"/evidencias-historico-sep-2026/sep2-15-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-15-2","url":"/evidencias-historico-sep-2026/sep2-15-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '94198811-45b9-db96-8964-7f7736106c56'::uuid, 'dd6dabed-2109-d8cf-a3a9-f9de6662a31b'::uuid, 'OT-SEP2-16', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Zurita Gallegos Edison Germán', '2026-09-29T09:00:00-05:00'::timestamptz, '2026-09-29T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-16-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-sep-2026/sep2-16-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-16-1","url":"/evidencias-historico-sep-2026/sep2-16-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-16-2","url":"/evidencias-historico-sep-2026/sep2-16-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'c09a44c9-e896-94d3-e880-efe9725f1741'::uuid, '35a85a1c-4b12-7914-dde8-42ea1446aab0'::uuid, 'OT-SEP2-17', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rosero Benitez Lugar Donde Raúl', '2026-09-29T09:15:00-05:00'::timestamptz, '2026-09-29T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-17-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-sep-2026/sep2-17-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-17-1","url":"/evidencias-historico-sep-2026/sep2-17-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-17-2","url":"/evidencias-historico-sep-2026/sep2-17-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'fd1fbc48-9116-20a1-09d4-443d1fe9566c'::uuid, '3a7498e1-4a34-c7ef-e518-5de2138c46fc'::uuid, 'OT-SEP2-18', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Cartagena Norma Costanza', '2026-09-29T09:30:00-05:00'::timestamptz, '2026-09-29T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-18-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"/evidencias-historico-sep-2026/sep2-18-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-18-1","url":"/evidencias-historico-sep-2026/sep2-18-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-18-2","url":"/evidencias-historico-sep-2026/sep2-18-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '93bbc541-ed56-5c7e-521e-7b07535c124e'::uuid, 'f04c8100-927f-01be-ebc0-fbe3557b9423'::uuid, 'OT-SEP2-19', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'López Arieta Leonor Carlota', '2026-09-29T09:45:00-05:00'::timestamptz, '2026-09-29T09:45:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-19-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-sep-2026/sep2-19-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-19-1","url":"/evidencias-historico-sep-2026/sep2-19-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-19-2","url":"/evidencias-historico-sep-2026/sep2-19-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '65a8347a-d7a4-8adc-36b0-438236484b55'::uuid, '45388e28-350c-9e76-8655-66001b45dd8c'::uuid, 'OT-SEP2-20', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Benavides Avila María Adelaida', '2026-09-29T10:00:00-05:00'::timestamptz, '2026-09-29T10:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-20-img1.jpg', 'Facturada y Pagada (Histórico)', 'Referencia informe septiembre: Capilla puengasi', '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-sep-2026/sep2-20-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-20-1","url":"/evidencias-historico-sep-2026/sep2-20-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-20-2","url":"/evidencias-historico-sep-2026/sep2-20-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'a0482307-8584-eef5-693d-f42e68457727'::uuid, '0739463e-cd10-3f58-9cbf-0040c0845cfd'::uuid, 'OT-SEP2-21', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Aguilera Fernándes Arleigh Javier', '2026-09-30T09:00:00-05:00'::timestamptz, '2026-09-30T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-sep-2026/sep2-21-img1.jpg', 'Facturada y Pagada (Histórico)', null, '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-sep-2026/sep2-21-img2.jpg","imagenes_evidencia":[{"id":"sep-OT-SEP2-21-1","url":"/evidencias-historico-sep-2026/sep2-21-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"sep-OT-SEP2-21-2","url":"/evidencias-historico-sep-2026/sep2-21-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Septiembre","origen_historico_docx":"SEP2","facturado":true,"pagado":true,"estado_facturacion":"PAGADO"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;

  update comun_comercio.com_informe_entregas i
     set ife_total_entregas = (select count(*) from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null),
         ife_detalle_informe = jsonb_build_object(
           'datosProveedor', '{"tituloInforme":"INFORME DE SERVICIO PROVEEDORES","nombreProveedor":"Matías Gabriel Toapanta Guerrero","razonSocial":"Floristería Tinkay","ruc":"1760247047001 RIMPE NEGOCIO POPULAR","direccion":"Av. De Los Granados E14-619 y Eloy Alfaro","telefono":"0991444515","correoElectronico":"tinkay.uio@gmail.com","personaContacto":"Carolina Colcha","descripcionServicioDefecto":"Set condolencias (3 arreglos)","recursosDefecto":"Flores, follaje, bases y oasis"}'::jsonb,
           'origenHistoricoDocx', 'SEP1',
           'facturado', true,
           'pagado', true,
           'estadoFacturacion', 'PAGADO',
           'entregas', coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', e.ent_id, 'uuidCliente', e.ent_uuid_cliente, 'codigoOt', e.ent_codigo_ot, 'tipoOrigen', e.ent_tipo_origen,
               'entregadorNombre', e.ent_entregador_nombre, 'fallecidoDestinatario', e.ent_fallecido_destinatario,
               'fechaServicio', e.ent_fecha_servicio, 'capturadoEn', e.ent_capturado_en,
               'descripcionServicio', e.ent_descripcion_servicio, 'salaServicio', e.ent_sala_servicio,
               'ubicacionNombre', e.ent_ubicacion_nombre, 'coordinadorNombre', e.ent_coordinador_nombre,
               'recursosUtilizados', e.ent_recursos_utilizados, 'fotoUrl', e.ent_foto_url,
               'fotoOriginalUrl', nullif(e.ent_detalle_entrega->>'foto_original_url', ''), 'imagenesEvidencia', coalesce(e.ent_detalle_entrega->'imagenes_evidencia', '[]'::jsonb),
               'facturaReferencia', e.ent_factura_referencia, 'facturado', true, 'pagado', true, 'estadoFacturacion', 'PAGADO',
               'observaciones', e.ent_observaciones, 'estado', e.ent_estado, 'confirmadoOperador', true
             ) order by e.ent_fecha_servicio asc)
             from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null
           ), '[]'::jsonb)
         ),
         ife_actualizado_en = now()
   where i.ife_id = '2ec88859-351d-5dd5-1245-0011aeb56d5c'::uuid;

  update comun_comercio.com_informe_entregas i
     set ife_total_entregas = (select count(*) from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null),
         ife_detalle_informe = jsonb_build_object(
           'datosProveedor', '{"tituloInforme":"INFORME DE SERVICIO PROVEEDORES","nombreProveedor":"Matías Gabriel Toapanta Guerrero","razonSocial":"Floristería Tinkay","ruc":"1760247047001 RIMPE NEGOCIO POPULAR","direccion":"Av. De Los Granados E14-619 y Eloy Alfaro","telefono":"0991444515","correoElectronico":"tinkay.uio@gmail.com","personaContacto":"Carolina Colcha","descripcionServicioDefecto":"Set condolencias (3 arreglos)","recursosDefecto":"Flores, follaje, bases y oasis"}'::jsonb,
           'origenHistoricoDocx', 'SEP2',
           'facturado', true,
           'pagado', true,
           'estadoFacturacion', 'PAGADO',
           'entregas', coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', e.ent_id, 'uuidCliente', e.ent_uuid_cliente, 'codigoOt', e.ent_codigo_ot, 'tipoOrigen', e.ent_tipo_origen,
               'entregadorNombre', e.ent_entregador_nombre, 'fallecidoDestinatario', e.ent_fallecido_destinatario,
               'fechaServicio', e.ent_fecha_servicio, 'capturadoEn', e.ent_capturado_en,
               'descripcionServicio', e.ent_descripcion_servicio, 'salaServicio', e.ent_sala_servicio,
               'ubicacionNombre', e.ent_ubicacion_nombre, 'coordinadorNombre', e.ent_coordinador_nombre,
               'recursosUtilizados', e.ent_recursos_utilizados, 'fotoUrl', e.ent_foto_url,
               'fotoOriginalUrl', nullif(e.ent_detalle_entrega->>'foto_original_url', ''), 'imagenesEvidencia', coalesce(e.ent_detalle_entrega->'imagenes_evidencia', '[]'::jsonb),
               'facturaReferencia', e.ent_factura_referencia, 'facturado', true, 'pagado', true, 'estadoFacturacion', 'PAGADO',
               'observaciones', e.ent_observaciones, 'estado', e.ent_estado, 'confirmadoOperador', true
             ) order by e.ent_fecha_servicio asc)
             from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null
           ), '[]'::jsonb)
         ),
         ife_actualizado_en = now()
   where i.ife_id = '7835902e-4ace-0227-237b-7d3fa5eac679'::uuid;
end $$;

notify pgrst, 'reload schema';
