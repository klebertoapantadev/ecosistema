-- Migración idempotente: Carga histórica real de octubre 2026 (47 órdenes + 2 informes + 78 fotografías reales).
do $$
declare
  v_convenio_id uuid;
begin
  select cve_id into v_convenio_id from comun_comercio.com_convenio_entrega where cve_negocio = 'tinkay' and cve_codigo = 'EXEQUIALES_IESS' and cve_eliminado_en is null limit 1;

  if v_convenio_id is not null then
    update comun_comercio.com_convenio_entrega
       set cve_detalle_convenio = coalesce(cve_detalle_convenio, '{}'::jsonb) || jsonb_build_object('coordinadores_iess', jsonb_build_array('Exequiales IESS', 'Cristian Montaluiza', 'Cristina')),
           cve_actualizado_en = now()
     where cve_id = v_convenio_id;
  end if;

  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-OCT-01', '2026-10-15'::date,
    '2026-10-03'::date, '2026-10-15'::date, 20, 'EMITIDO', 'Carga Histórica Octubre', '{}'::jsonb
  ) on conflict (ife_id) do nothing;

  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-OCT-02', '2026-10-31'::date,
    '2026-10-16'::date, '2026-10-31'::date, 27, 'EMITIDO', 'Carga Histórica Octubre', '{}'::jsonb
  ) on conflict (ife_id) do nothing;

  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'bd2b227a-e48c-d95f-8c34-032761c14f67'::uuid, '8529c3e9-4460-a070-93f4-929916ce63c1'::uuid, 'OT-OCT1-01', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Galarraga Rodríguez Carlos Ernesto', '2026-10-03T09:00:00-05:00'::timestamptz, '2026-10-03T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-01-img1.jpg', 'Referencia informe octubre: Capilla', 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct1-01-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-01-1","url":"/evidencias-historico-oct-2026/oct1-01-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-01-2","url":"/evidencias-historico-oct-2026/oct1-01-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '8fa91fb0-4e4b-902f-cc12-f48e0757b598'::uuid, 'd33cacfc-fedd-2301-a7aa-4afd24d99de9'::uuid, 'OT-OCT1-02', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Klerque Varela Niña Magdalena', '2026-10-04T09:00:00-05:00'::timestamptz, '2026-10-04T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-02-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-02-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-02-1","url":"/evidencias-historico-oct-2026/oct1-02-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-02-2","url":"/evidencias-historico-oct-2026/oct1-02-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '184fe691-0c76-8cd6-2c0a-f4928c9abbe3'::uuid, '8e1099fc-eae8-629e-6326-2042cf643f5c'::uuid, 'OT-OCT1-03', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Lara Lara Iralda Marlit', '2026-10-05T09:00:00-05:00'::timestamptz, '2026-10-05T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-03-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-oct-2026/oct1-03-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-03-1","url":"/evidencias-historico-oct-2026/oct1-03-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-03-2","url":"/evidencias-historico-oct-2026/oct1-03-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '335823d2-0b48-4fd4-4f9d-1b920e4a1016'::uuid, '0e254782-f799-7746-c693-da45138aae7b'::uuid, 'OT-OCT1-04', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Nicolalde Saavedra Morelli Rosana', '2026-10-05T09:15:00-05:00'::timestamptz, '2026-10-05T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-04-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"/evidencias-historico-oct-2026/oct1-04-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-04-1","url":"/evidencias-historico-oct-2026/oct1-04-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-04-2","url":"/evidencias-historico-oct-2026/oct1-04-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '1d5d51b0-394a-7d08-52b2-e6b205d7548f'::uuid, 'fc8c383f-2696-dc3f-3264-f00102f1f6d0'::uuid, 'OT-OCT1-05', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Tonzo Balseca Maria Margarita', '2026-10-05T09:30:00-05:00'::timestamptz, '2026-10-05T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-05-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct1-05-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-05-1","url":"/evidencias-historico-oct-2026/oct1-05-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-05-2","url":"/evidencias-historico-oct-2026/oct1-05-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'e63930ab-3e3a-1ecb-8068-a34c7232ff52'::uuid, 'a7b88cd8-0346-7413-71ef-3327bed732eb'::uuid, 'OT-OCT1-06', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Flores Luis Alonso', '2026-10-05T09:45:00-05:00'::timestamptz, '2026-10-05T09:45:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-06-img1.jpg', 'Referencia informe octubre: Funeraria Externa', 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct1-06-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-06-1","url":"/evidencias-historico-oct-2026/oct1-06-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-06-2","url":"/evidencias-historico-oct-2026/oct1-06-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'f8124861-3331-cd0b-2107-f96fbf6745a4'::uuid, 'ffd9354d-517b-a910-d06b-e2ac59f4e51e'::uuid, 'OT-OCT1-07', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Zeidan Zeidan Carmen Biatriz', '2026-10-05T10:00:00-05:00'::timestamptz, '2026-10-05T10:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-07-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-07-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-07-1","url":"/evidencias-historico-oct-2026/oct1-07-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-07-2","url":"/evidencias-historico-oct-2026/oct1-07-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '41485592-ebda-3baa-3ccd-6512d1d220f5'::uuid, '1a1a53ee-6091-674f-fa70-f334466f0cf8'::uuid, 'OT-OCT1-08', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Mera Loor Jhonson Fernando', '2026-10-06T09:00:00-05:00'::timestamptz, '2026-10-06T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-08-img1.jpg', 'Referencia informe octubre: Capilla la con concordia', 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct1-08-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-08-1","url":"/evidencias-historico-oct-2026/oct1-08-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-08-2","url":"/evidencias-historico-oct-2026/oct1-08-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '8074b00d-b180-1273-5934-bbe839193b29'::uuid, 'b0129afb-b66a-d03c-129e-394a58a0933e'::uuid, 'OT-OCT1-09', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rojas Rueda Victor Julio', '2026-10-07T09:00:00-05:00'::timestamptz, '2026-10-07T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-09-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct1-09-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-09-1","url":"/evidencias-historico-oct-2026/oct1-09-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-09-2","url":"/evidencias-historico-oct-2026/oct1-09-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '39462e63-ff34-f197-f148-85a9acdf430d'::uuid, '65c82b06-95ff-d9df-e4d6-53bb73bb7052'::uuid, 'OT-OCT1-10', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Ranguel Carlos Efrain Rosa Germania', '2026-10-08T09:00:00-05:00'::timestamptz, '2026-10-08T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-10-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-10-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-10-1","url":"/evidencias-historico-oct-2026/oct1-10-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'ec023c83-94d2-fc4e-9cfd-17ff002d1f35'::uuid, '22e3fd71-fd63-d4f9-396d-17ab8a0c7772'::uuid, 'OT-OCT1-11', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Romero Saveedra', '2026-10-09T09:00:00-05:00'::timestamptz, '2026-10-09T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-11-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-oct-2026/oct1-11-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-11-1","url":"/evidencias-historico-oct-2026/oct1-11-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-11-2","url":"/evidencias-historico-oct-2026/oct1-11-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'ff028e46-4cde-1d6b-1324-fc2706fc4302'::uuid, '2d6896ac-b4fd-36e8-490e-b5bac5795776'::uuid, 'OT-OCT1-12', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Dosduves José Alfredo', '2026-10-09T09:15:00-05:00'::timestamptz, '2026-10-09T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-12-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"/evidencias-historico-oct-2026/oct1-12-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-12-1","url":"/evidencias-historico-oct-2026/oct1-12-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '0630a666-9493-ba30-0f91-64a913a81c5f'::uuid, 'd3e7d7f0-d76b-d084-a151-ff46468e2940'::uuid, 'OT-OCT1-13', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Aguilar Espinosa Jorge Enrique', '2026-10-09T09:30:00-05:00'::timestamptz, '2026-10-09T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-13-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-13-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-13-1","url":"/evidencias-historico-oct-2026/oct1-13-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-13-2","url":"/evidencias-historico-oct-2026/oct1-13-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '8396d4bd-fa1a-39c0-0a52-925abba9a840'::uuid, '9a6690e9-2074-ce93-7f42-76721786f2c0'::uuid, 'OT-OCT1-14', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Cruz Luis Alberto', '2026-10-11T09:00:00-05:00'::timestamptz, '2026-10-11T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-14-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-14-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-14-1","url":"/evidencias-historico-oct-2026/oct1-14-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-14-2","url":"/evidencias-historico-oct-2026/oct1-14-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '569b6c47-bc98-2ba9-d934-fca47daab7bb'::uuid, '0930cd61-2132-7104-f374-43178cc59f79'::uuid, 'OT-OCT1-15', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Armas Ushiña María Claudina', '2026-10-12T09:00:00-05:00'::timestamptz, '2026-10-12T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-15-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct1-15-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-15-1","url":"/evidencias-historico-oct-2026/oct1-15-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-15-2","url":"/evidencias-historico-oct-2026/oct1-15-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'd293bf79-aa1f-a43f-f0d5-74ac8cdb702b'::uuid, '76696443-5c66-dd86-31d9-8cfdc4b57862'::uuid, 'OT-OCT1-16', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Hidalgo Romero Jorgue Arturo', '2026-10-12T09:15:00-05:00'::timestamptz, '2026-10-12T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-16-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-16-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-16-1","url":"/evidencias-historico-oct-2026/oct1-16-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-16-2","url":"/evidencias-historico-oct-2026/oct1-16-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'e220ae4c-70a2-4d08-b553-733eee134330'::uuid, '662ca822-b86b-884c-cbe2-5c1e83560d49'::uuid, 'OT-OCT1-17', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Molina Molina Nésor Ignacio', '2026-10-12T09:30:00-05:00'::timestamptz, '2026-10-12T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-17-img1.jpg', 'Referencia informe octubre: Capilla yupsiloma', 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct1-17-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-17-1","url":"/evidencias-historico-oct-2026/oct1-17-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-17-2","url":"/evidencias-historico-oct-2026/oct1-17-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b3c97249-8735-c09c-291c-e5d03db5135c'::uuid, 'be376398-0e71-7383-b60d-5790e29648f7'::uuid, 'OT-OCT1-18', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Chalco Lema Rosario del Carmen', '2026-10-13T09:00:00-05:00'::timestamptz, '2026-10-13T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-18-img1.jpg', 'Referencia informe octubre: sala externa', 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct1-18-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-18-1","url":"/evidencias-historico-oct-2026/oct1-18-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT1-18-2","url":"/evidencias-historico-oct-2026/oct1-18-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '029849c2-55fe-600f-0173-111e6e2a1cbf'::uuid, 'baecd9a1-8fd5-6eae-afc5-5ec1fe0f7d95'::uuid, 'OT-OCT1-19', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Barrera Lomas Marco Efrain', '2026-10-14T09:00:00-05:00'::timestamptz, '2026-10-14T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-19-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct1-19-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-19-1","url":"/evidencias-historico-oct-2026/oct1-19-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'd612ab56-57be-ef97-52ad-6ece19ae456f'::uuid, '9cf3ea34-7495-5361-f21a-e5199163ea66'::uuid, 'OT-OCT1-20', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Gallegos Mera Elvira', '2026-10-15T09:00:00-05:00'::timestamptz, '2026-10-15T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct1-20-img1.jpg', null, 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-oct-2026/oct1-20-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT1-20-1","url":"/evidencias-historico-oct-2026/oct1-20-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT1"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '9029ffd4-0546-bbec-bf93-3ff863e8326c'::uuid, '38060980-70ac-ea6d-577a-501ecad598b3'::uuid, 'OT-OCT2-01', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Galo Rosendo Aillon', '2026-10-16T09:00:00-05:00'::timestamptz, '2026-10-16T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-01-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct2-01-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-01-1","url":"/evidencias-historico-oct-2026/oct2-01-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '61a910a6-bc2d-76e7-a91a-910d4bb090b8'::uuid, '9c3f523f-4576-7b7c-d154-ecddd65a8f61'::uuid, 'OT-OCT2-02', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Vega Raúl Aníbal', '2026-10-16T09:15:00-05:00'::timestamptz, '2026-10-16T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-02-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct2-02-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-02-1","url":"/evidencias-historico-oct-2026/oct2-02-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '578fbe59-4b5d-1471-221d-14c4c863331b'::uuid, '824b2d14-b21e-eb99-26e0-aa7513f8d099'::uuid, 'OT-OCT2-03', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Sánchez CHango Luis Alfonso', '2026-10-16T09:30:00-05:00'::timestamptz, '2026-10-16T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-03-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"/evidencias-historico-oct-2026/oct2-03-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-03-1","url":"/evidencias-historico-oct-2026/oct2-03-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '7897b114-604e-67aa-ab4e-1c9612336143'::uuid, '18ffc81a-a7af-5394-9cdb-897af185874b'::uuid, 'OT-OCT2-04', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'LLangari Paguay Silvia Soledad', '2026-10-17T09:00:00-05:00'::timestamptz, '2026-10-17T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-04-img1.jpg', 'Referencia informe octubre: capilla', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-04-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-04-1","url":"/evidencias-historico-oct-2026/oct2-04-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '61b6682f-bb44-398b-6958-22b52771722f'::uuid, 'd696a732-32be-be2f-a893-519038d40d2e'::uuid, 'OT-OCT2-05', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Enrriquez Julio César', '2026-10-18T09:00:00-05:00'::timestamptz, '2026-10-18T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-05-img1.jpg', 'Referencia informe octubre: capilla', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-05-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-05-1","url":"/evidencias-historico-oct-2026/oct2-05-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '20c66a63-8c30-7b83-43d9-ae8807c92376'::uuid, '02a7bf89-b134-d67a-9b76-198de505d4b9'::uuid, 'OT-OCT2-06', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Correa Segundo Raúl Claudio', '2026-10-18T09:15:00-05:00'::timestamptz, '2026-10-18T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-06-img1.jpg', 'Referencia informe octubre: capilla', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-06-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-06-1","url":"/evidencias-historico-oct-2026/oct2-06-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-06-2","url":"/evidencias-historico-oct-2026/oct2-06-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '340f98f1-9425-f834-ac96-2b968f505623'::uuid, '6da01d7b-e9a4-ee92-da32-2af68ff8dfe0'::uuid, 'OT-OCT2-07', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Delgado Mera María Yolanda', '2026-10-19T09:00:00-05:00'::timestamptz, '2026-10-19T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-07-img1.jpg', 'Referencia informe octubre: sala externa', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-07-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-07-1","url":"/evidencias-historico-oct-2026/oct2-07-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '100388b5-fd74-78db-a513-232e8be8ac68'::uuid, 'c9135fa6-8209-5371-c4dc-1f52d185e811'::uuid, 'OT-OCT2-08', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Marchan Fajardo Ramiro Antonio', '2026-10-20T09:00:00-05:00'::timestamptz, '2026-10-20T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-08-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct2-08-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-08-1","url":"/evidencias-historico-oct-2026/oct2-08-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '093f5a17-74e6-bce9-6375-1b1419947a9a'::uuid, '82973a66-6618-6c59-faa4-06a3528d6b13'::uuid, 'OT-OCT2-09', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Paladines Seas Oscar Romel', '2026-10-20T09:15:00-05:00'::timestamptz, '2026-10-20T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-09-img1.jpg', 'Referencia informe octubre: capilla Lago Agrio', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-09-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-09-1","url":"/evidencias-historico-oct-2026/oct2-09-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-09-2","url":"/evidencias-historico-oct-2026/oct2-09-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b187e779-84aa-be64-be44-d9b1a04d62d6'::uuid, '70a84842-12f8-35c3-76eb-426ac8446faf'::uuid, 'OT-OCT2-10', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Flores Arteaga Carlos Jaime', '2026-10-20T09:30:00-05:00'::timestamptz, '2026-10-20T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-10-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-oct-2026/oct2-10-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-10-1","url":"/evidencias-historico-oct-2026/oct2-10-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-10-2","url":"/evidencias-historico-oct-2026/oct2-10-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'cff90075-8176-9cf0-68f6-d1deb59ee23f'::uuid, '4cf55ea2-7eed-dce2-2334-7bc551413da6'::uuid, 'OT-OCT2-11', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Guevara Luis Bolivar', '2026-10-21T09:00:00-05:00'::timestamptz, '2026-10-21T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-11-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct2-11-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-11-1","url":"/evidencias-historico-oct-2026/oct2-11-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-11-2","url":"/evidencias-historico-oct-2026/oct2-11-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'c9cd8e3d-e471-137c-4dad-551ec2e2a6cb'::uuid, 'e5f2838c-96c3-f7ab-ff88-1b70baf36ca9'::uuid, 'OT-OCT2-12', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rojas Bonilla Mario Vicente', '2026-10-21T09:15:00-05:00'::timestamptz, '2026-10-21T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-12-img1.jpg', 'Referencia informe octubre: sala externa', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-12-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-12-1","url":"/evidencias-historico-oct-2026/oct2-12-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-12-2","url":"/evidencias-historico-oct-2026/oct2-12-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '332b6f6d-b3cb-492a-3d8a-8273d38c7148'::uuid, '3b38340c-e8c7-ad0d-5ec3-b44b2c9d397d'::uuid, 'OT-OCT2-13', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Navarrete Padilla Rosa Celeste', '2026-10-22T09:00:00-05:00'::timestamptz, '2026-10-22T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 1', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-13-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 1","foto_original_url":"/evidencias-historico-oct-2026/oct2-13-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-13-1","url":"/evidencias-historico-oct-2026/oct2-13-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-13-2","url":"/evidencias-historico-oct-2026/oct2-13-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '066e8698-8926-368d-5db4-f8dc2a061f3d'::uuid, 'aeec6859-f7e9-7df7-8eec-8378c120388d'::uuid, 'OT-OCT2-14', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Tonato Fernández Ernesto Oswaldo', '2026-10-24T09:00:00-05:00'::timestamptz, '2026-10-24T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-14-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct2-14-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-14-1","url":"/evidencias-historico-oct-2026/oct2-14-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-14-2","url":"/evidencias-historico-oct-2026/oct2-14-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '221b5dd8-83c2-2e75-ed06-13222df10c77'::uuid, '4c3f2fc6-42e2-dcda-848f-05ec09c873df'::uuid, 'OT-OCT2-15', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Ramos Pumayugra Pablo Danilo', '2026-10-25T09:00:00-05:00'::timestamptz, '2026-10-25T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-15-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct2-15-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-15-1","url":"/evidencias-historico-oct-2026/oct2-15-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '8b723670-b5c0-60ca-6432-9360ca4e7c54'::uuid, '6c7ba076-991c-abec-d9c0-3395f5b03cd6'::uuid, 'OT-OCT2-16', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Zaldumbide Cevallos Enrique Lenin Camilo', '2026-10-25T09:15:00-05:00'::timestamptz, '2026-10-25T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 4', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-16-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 4","foto_original_url":"/evidencias-historico-oct-2026/oct2-16-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-16-1","url":"/evidencias-historico-oct-2026/oct2-16-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '59307992-d7fd-bd6f-9fec-fe8a574cd489'::uuid, '8ff6abe4-ad73-006e-67d6-5d52f18f3369'::uuid, 'OT-OCT2-17', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Guatumillo Taipe Leonardo Fabricio', '2026-10-25T09:30:00-05:00'::timestamptz, '2026-10-25T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-17-img1.jpg', 'Referencia informe octubre: Capilla Quitumbe', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-17-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-17-1","url":"/evidencias-historico-oct-2026/oct2-17-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-17-2","url":"/evidencias-historico-oct-2026/oct2-17-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '34d9c40e-f2a0-ae25-dcd3-0de4b53c7cf9'::uuid, '9b92dc5c-49f6-ff60-acf8-196f51a6a9d3'::uuid, 'OT-OCT2-18', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Condor Loachamin Maria Rosario', '2026-10-25T09:45:00-05:00'::timestamptz, '2026-10-25T09:45:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-18-img1.jpg', 'Referencia informe octubre: Capilla Inca', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-18-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-18-1","url":"/evidencias-historico-oct-2026/oct2-18-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'cf3a31c3-9d9c-f2b1-0dc8-7f83efbbcc2a'::uuid, 'a844e63e-45fa-3a45-374b-66232074870d'::uuid, 'OT-OCT2-19', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Rivadeneira Léon Fernando', '2026-10-26T09:00:00-05:00'::timestamptz, '2026-10-26T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-19-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct2-19-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-19-1","url":"/evidencias-historico-oct-2026/oct2-19-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '17e0756c-1018-77d3-348c-052c607068cb'::uuid, '037aed35-84bb-1bf6-5923-f331f14eded4'::uuid, 'OT-OCT2-20', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Lascano Miguel Angel', '2026-10-27T09:00:00-05:00'::timestamptz, '2026-10-27T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-20-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct2-20-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-20-1","url":"/evidencias-historico-oct-2026/oct2-20-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-20-2","url":"/evidencias-historico-oct-2026/oct2-20-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '2576ffb9-d02e-fb2d-9c6d-0618df5d91c1'::uuid, '0c114911-e2f3-dd56-6aa2-5103746bf158'::uuid, 'OT-OCT2-21', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Redrovan Brito Rosario', '2026-10-28T09:00:00-05:00'::timestamptz, '2026-10-28T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-21-img1.jpg', 'Referencia informe octubre: sala externa', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-21-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-21-1","url":"/evidencias-historico-oct-2026/oct2-21-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-21-2","url":"/evidencias-historico-oct-2026/oct2-21-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '4895c621-6341-1140-dcc1-bf57d214b309'::uuid, '6e6937f3-0d1f-f98c-8641-2a27e902592d'::uuid, 'OT-OCT2-22', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Viragucha Carlos', '2026-10-29T09:00:00-05:00'::timestamptz, '2026-10-29T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-22-img1.jpg', 'Referencia informe octubre: capilla', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-22-img1.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-22-1","url":"/evidencias-historico-oct-2026/oct2-22-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '14eb5b78-8d12-8bbe-c000-f91a8d719176'::uuid, '23883a17-5296-e0db-a731-db137be8b27c'::uuid, 'OT-OCT2-23', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Vazcones Adriana Noemí', '2026-10-29T09:15:00-05:00'::timestamptz, '2026-10-29T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 2', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-23-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 2","foto_original_url":"/evidencias-historico-oct-2026/oct2-23-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-23-1","url":"/evidencias-historico-oct-2026/oct2-23-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-23-2","url":"/evidencias-historico-oct-2026/oct2-23-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '447f1776-bb05-f1f5-1249-8f983ba748bd'::uuid, '3315bd33-7212-e874-00c2-e1ee9a7bece6'::uuid, 'OT-OCT2-24', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Fernández Quito Herma', '2026-10-29T09:30:00-05:00'::timestamptz, '2026-10-29T09:30:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-24-img1.jpg', 'Referencia informe octubre: sala externa', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-24-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-24-1","url":"/evidencias-historico-oct-2026/oct2-24-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-24-2","url":"/evidencias-historico-oct-2026/oct2-24-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '232459a4-1073-b4c1-d6d5-3a58b29596fa'::uuid, '1e3fae9a-adb5-1663-cf34-bb75cc081902'::uuid, 'OT-OCT2-25', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Gualotuña Feliciano', '2026-10-30T09:00:00-05:00'::timestamptz, '2026-10-30T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Capilla / Oficina', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristian Montaluiza',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-25-img1.jpg', 'Referencia informe octubre: sala externa', '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Capilla / Oficina","foto_original_url":"/evidencias-historico-oct-2026/oct2-25-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-25-1","url":"/evidencias-historico-oct-2026/oct2-25-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-25-2","url":"/evidencias-historico-oct-2026/oct2-25-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    'b7845422-8631-61c3-6e86-65cdb2a9ef6d'::uuid, 'f144ab0f-6e5f-6f7b-2e0d-25fcb212478d'::uuid, 'OT-OCT2-26', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Nieto Julio', '2026-10-30T09:15:00-05:00'::timestamptz, '2026-10-30T09:15:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-26-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct2-26-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-26-1","url":"/evidencias-historico-oct-2026/oct2-26-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-26-2","url":"/evidencias-historico-oct-2026/oct2-26-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  ) values (
    '68597792-e9e2-7e02-ea11-6ca122c1edf3'::uuid, 'f2bbd929-5d34-a992-5536-06792b100487'::uuid, 'OT-OCT2-27', 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', 'Tamayo Corella Santiago', '2026-10-31T09:00:00-05:00'::timestamptz, '2026-10-31T09:00:00-05:00'::timestamptz,
    'Set condolencias (3 arreglos)', 'Sala 3', 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador', 'Cristina',
    'Flores, follaje, bases y oasis', '/evidencias-historico-oct-2026/oct2-27-img1.jpg', null, '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES', '{"sala_servicio":"Sala 3","foto_original_url":"/evidencias-historico-oct-2026/oct2-27-img2.jpg","imagenes_evidencia":[{"id":"oct-OT-OCT2-27-1","url":"/evidencias-historico-oct-2026/oct2-27-img1.jpg","tipo":"GPS","etiqueta":"Evidencia principal"},{"id":"oct-OT-OCT2-27-2","url":"/evidencias-historico-oct-2026/oct2-27-img2.jpg","tipo":"ORIGINAL","etiqueta":"Evidencia adicional / Original"}],"confirmado_operador":true,"confirmado_por_nombre":"Carga Histórica Octubre","origen_historico_docx":"OCT2"}'::jsonb
  ) on conflict (ent_uuid_cliente) do nothing;

  update comun_comercio.com_informe_entregas i
     set ife_total_entregas = (select count(*) from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null),
         ife_detalle_informe = jsonb_build_object(
           'datosProveedor', '{"tituloInforme":"INFORME DE SERVICIO PROVEEDORES","nombreProveedor":"Matías Gabriel Toapanta Guerrero","razonSocial":"Floristería Tinkay","ruc":"1760247047001 RIMPE NEGOCIO POPULAR","direccion":"Av. De Los Granados E14-619 y Eloy Alfaro","telefono":"0991444515","correoElectronico":"tinkay.uio@gmail.com","personaContacto":"Carolina Colcha","descripcionServicioDefecto":"Set condolencias (3 arreglos)","recursosDefecto":"Flores, follaje, bases y oasis"}'::jsonb,
           'origenHistoricoDocx', 'OCT1',
           'entregas', coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', e.ent_id, 'uuidCliente', e.ent_uuid_cliente, 'codigoOt', e.ent_codigo_ot, 'tipoOrigen', e.ent_tipo_origen,
               'entregadorNombre', e.ent_entregador_nombre, 'fallecidoDestinatario', e.ent_fallecido_destinatario,
               'fechaServicio', e.ent_fecha_servicio, 'capturadoEn', e.ent_capturado_en,
               'descripcionServicio', e.ent_descripcion_servicio, 'salaServicio', e.ent_sala_servicio,
               'ubicacionNombre', e.ent_ubicacion_nombre, 'coordinadorNombre', e.ent_coordinador_nombre,
               'recursosUtilizados', e.ent_recursos_utilizados, 'fotoUrl', e.ent_foto_url,
               'fotoOriginalUrl', e.ent_detalle_entrega->>'foto_original_url', 'imagenesEvidencia', coalesce(e.ent_detalle_entrega->'imagenes_evidencia', '[]'::jsonb),
               'observaciones', e.ent_observaciones, 'estado', e.ent_estado, 'confirmadoOperador', true
             ) order by e.ent_fecha_servicio asc)
             from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null
           ), '[]'::jsonb)
         ),
         ife_actualizado_en = now()
   where i.ife_id = 'e7856823-40cb-281c-0a4d-127889d059a6'::uuid;

  update comun_comercio.com_informe_entregas i
     set ife_total_entregas = (select count(*) from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null),
         ife_detalle_informe = jsonb_build_object(
           'datosProveedor', '{"tituloInforme":"INFORME DE SERVICIO PROVEEDORES","nombreProveedor":"Matías Gabriel Toapanta Guerrero","razonSocial":"Floristería Tinkay","ruc":"1760247047001 RIMPE NEGOCIO POPULAR","direccion":"Av. De Los Granados E14-619 y Eloy Alfaro","telefono":"0991444515","correoElectronico":"tinkay.uio@gmail.com","personaContacto":"Carolina Colcha","descripcionServicioDefecto":"Set condolencias (3 arreglos)","recursosDefecto":"Flores, follaje, bases y oasis"}'::jsonb,
           'origenHistoricoDocx', 'OCT2',
           'entregas', coalesce((
             select jsonb_agg(jsonb_build_object(
               'id', e.ent_id, 'uuidCliente', e.ent_uuid_cliente, 'codigoOt', e.ent_codigo_ot, 'tipoOrigen', e.ent_tipo_origen,
               'entregadorNombre', e.ent_entregador_nombre, 'fallecidoDestinatario', e.ent_fallecido_destinatario,
               'fechaServicio', e.ent_fecha_servicio, 'capturadoEn', e.ent_capturado_en,
               'descripcionServicio', e.ent_descripcion_servicio, 'salaServicio', e.ent_sala_servicio,
               'ubicacionNombre', e.ent_ubicacion_nombre, 'coordinadorNombre', e.ent_coordinador_nombre,
               'recursosUtilizados', e.ent_recursos_utilizados, 'fotoUrl', e.ent_foto_url,
               'fotoOriginalUrl', e.ent_detalle_entrega->>'foto_original_url', 'imagenesEvidencia', coalesce(e.ent_detalle_entrega->'imagenes_evidencia', '[]'::jsonb),
               'observaciones', e.ent_observaciones, 'estado', e.ent_estado, 'confirmadoOperador', true
             ) order by e.ent_fecha_servicio asc)
             from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null
           ), '[]'::jsonb)
         ),
         ife_actualizado_en = now()
   where i.ife_id = '942db526-9b4b-bb63-7a18-de90b9895e84'::uuid;
end $$;

notify pgrst, 'reload schema';
