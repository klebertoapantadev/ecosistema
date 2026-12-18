-- Migración idempotente: Carga histórica real de agosto y noviembre 2026 (111 órdenes + 4 informes + 45 fotografías)
-- Fuentes: INFORME_DE_SERVICIO_PROVEEDORES_AGOSTO_1.docx (29), AGOSTO_2.docx (18), NOVIEMBRE__1_con_fotos.docx (32 + 45 fotos), NOV_2.docx (32).

do $$
declare
  v_convenio_id uuid;
  v_ubicacion constant text := 'Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador';
  v_inf record;
begin
  select cve_id into v_convenio_id
    from comun_comercio.com_convenio_entrega
   where cve_negocio = 'tinkay'
     and cve_codigo = 'EXEQUIALES_IESS'
     and cve_eliminado_en is null
   limit 1;

  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_factura_referencia, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    '483dc755-7aa8-cd65-0a78-e863960d8aa2'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-AGO-01', '2026-08-15'::date,
    '2026-08-01'::date, '2026-08-15'::date, 29, 'Facturada y Pagada (Histórico)', 'EMITIDO', 'Carga Histórica Agosto', '{}'::jsonb
  ) on conflict (ife_id) do update set
    ife_factura_referencia = coalesce(nullif(btrim(comun_comercio.com_informe_entregas.ife_factura_referencia), ''), excluded.ife_factura_referencia),
    ife_total_entregas = excluded.ife_total_entregas,
    ife_actualizado_en = now();
  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_factura_referencia, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    'ef41eb57-9188-3bf8-e2e7-2a6c203230b1'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-AGO-02', '2026-08-31'::date,
    '2026-08-17'::date, '2026-08-30'::date, 18, 'Facturada y Pagada (Histórico)', 'EMITIDO', 'Carga Histórica Agosto', '{}'::jsonb
  ) on conflict (ife_id) do update set
    ife_factura_referencia = coalesce(nullif(btrim(comun_comercio.com_informe_entregas.ife_factura_referencia), ''), excluded.ife_factura_referencia),
    ife_total_entregas = excluded.ife_total_entregas,
    ife_actualizado_en = now();
  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_factura_referencia, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    'ad673fb2-73c7-5d73-ab0f-0b335cbc1922'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-NOV-01', '2026-11-15'::date,
    '2026-11-01'::date, '2026-11-15'::date, 32, 'Facturada y Pagada (Histórico)', 'EMITIDO', 'Carga Histórica Noviembre', '{}'::jsonb
  ) on conflict (ife_id) do update set
    ife_factura_referencia = coalesce(nullif(btrim(comun_comercio.com_informe_entregas.ife_factura_referencia), ''), excluded.ife_factura_referencia),
    ife_total_entregas = excluded.ife_total_entregas,
    ife_actualizado_en = now();
  insert into comun_comercio.com_informe_entregas (
    ife_id, ife_negocio, ife_convenio_id, ife_numero_informe, ife_fecha_informe,
    ife_fecha_inicio, ife_fecha_fin, ife_total_entregas, ife_factura_referencia, ife_estado, ife_generado_nombre, ife_detalle_informe
  ) values (
    'eb9f7a9f-f70a-3f51-a2f3-1711ff097897'::uuid, 'tinkay', v_convenio_id, 'INF-IESS-2026-NOV-02', '2026-11-30'::date,
    '2026-11-16'::date, '2026-11-30'::date, 32, 'Facturada y Pagada (Histórico)', 'EMITIDO', 'Carga Histórica Noviembre', '{}'::jsonb
  ) on conflict (ife_id) do update set
    ife_factura_referencia = coalesce(nullif(btrim(comun_comercio.com_informe_entregas.ife_factura_referencia), ''), excluded.ife_factura_referencia),
    ife_total_entregas = excluded.ife_total_entregas,
    ife_actualizado_en = now();

  -- AGO1 (29 entregas)
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  )
  select
    md5('tinkay-hist-ent-' || v.ot)::uuid,
    md5('tinkay-hist-cli-' || v.ot)::uuid,
    v.ot, 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', v.fall, v.ts, v.ts,
    'Set condolencias (3 arreglos)', v.sala, v_ubicacion, v.coord,
    'Flores, follaje, bases y oasis', v.f1, 'Facturada y Pagada (Histórico)', v.obs, '483dc755-7aa8-cd65-0a78-e863960d8aa2'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES',
    jsonb_build_object(
      'sala_servicio', v.sala,
      'foto_original_url', coalesce(v.f2, v.f1, ''),
      'imagenes_evidencia', case
        when v.f1 is null then '[]'::jsonb
        when v.f2 is null then jsonb_build_array(jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'))
        else jsonb_build_array(
          jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'),
          jsonb_build_object('id', 'nov-' || v.ot || '-2', 'url', v.f2, 'tipo', 'ORIGINAL', 'etiqueta', 'Evidencia adicional / Original')
        )
      end,
      'confirmado_operador', true,
      'confirmado_por_nombre', 'Carga Histórica Agosto',
      'origen_historico_docx', 'AGO1',
      'facturado', true,
      'pagado', true,
      'estado_facturacion', 'PAGADO'
    )
  from (values
    ('OT-AGO1-01', 'Mena Guerrero Néstor Fabián', '2026-08-01T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla', null::text, null::text),
    ('OT-AGO1-02', 'Miranda Alarcón Marco Antonio', '2026-08-02T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-03', 'Shinin García Luis Eduardo', '2026-08-02T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Riobamba', null::text, null::text),
    ('OT-AGO1-04', 'Méndez Perugachi Rafael', '2026-08-02T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Calderón', null::text, null::text),
    ('OT-AGO1-05', 'Quispe Loachamin Luis', '2026-08-03T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Sala externa', null::text, null::text),
    ('OT-AGO1-06', 'Velasco Llugcha Victor Hugo', '2026-08-03T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Quitumbe', null::text, null::text),
    ('OT-AGO1-07', 'Vizcaíno Riofrio Darwin Reinaldo', '2026-08-05T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-08', 'Dueñas Yepez Lauro Juventino', '2026-08-05T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Sala Externa', null::text, null::text),
    ('OT-AGO1-09', 'Pérez Mibelli Carlos Ignacio', '2026-08-06T09:00:00-05:00'::timestamptz, 'Sala 2', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO1-10', 'Vengas Venegas Mario Fernando', '2026-08-07T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla Tanicuchin', null::text, null::text),
    ('OT-AGO1-11', 'Laguna Luisa Luis Alfredo', '2026-08-07T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla ardiente', null::text, null::text),
    ('OT-AGO1-12', 'Gallegos Llerena Carlos Absalón', '2026-08-08T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla Esmeraldas', null::text, null::text),
    ('OT-AGO1-13', 'Vega Portilla Segundo Alfonso', '2026-08-09T09:00:00-05:00'::timestamptz, 'Sala 3', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO1-14', 'Andino García Karina de los Angeles', '2026-08-09T09:15:00-05:00'::timestamptz, 'Sala 2', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO1-15', 'Morales Oña Segundo Galo', '2026-08-09T09:30:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-16', 'Paredes Jurado Laura Irene', '2026-08-10T09:00:00-05:00'::timestamptz, 'Sala 1', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-17', 'Zuñiga Garces Inés Ninfa', '2026-08-10T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: capilla', null::text, null::text),
    ('OT-AGO1-18', 'Anrrango Guaman María Cristina', '2026-08-11T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-19', 'Paguay Salazar Luis Ernesto', '2026-08-11T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: capilla caluma', null::text, null::text),
    ('OT-AGO1-20', 'Alvarez Jaime Bolívar', '2026-08-12T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-21', 'Garzón Cisneros Normita del Carmen', '2026-08-12T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Machachi', null::text, null::text),
    ('OT-AGO1-22', 'Chugchilan Pilatasig Miguel Ángel', '2026-08-12T09:30:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-23', 'Solórzano Soledispa Angela Maria', '2026-08-13T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO1-24', 'Riofrío Riofrío Zoila Rosa', '2026-08-14T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla Nuevos Horizontes', null::text, null::text),
    ('OT-AGO1-25', 'Bone Madera Víctor Jofre', '2026-08-14T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla Quininde', null::text, null::text),
    ('OT-AGO1-26', 'Villavicencio Velasquez María Yolanda', '2026-08-14T09:30:00-05:00'::timestamptz, 'Sala 3', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO1-27', 'Aguilar María Celia', '2026-08-14T09:45:00-05:00'::timestamptz, 'Sala 2', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO1-28', 'Avila Carlos Alfonso', '2026-08-14T10:00:00-05:00'::timestamptz, 'Sala 4', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO1-29', 'Durán Castro Pablo Germán', '2026-08-15T09:00:00-05:00'::timestamptz, 'Sala 1', 'Sonia Posso', null::text, null::text, null::text)
  ) as v(ot, fall, ts, sala, coord, obs, f1, f2)
  on conflict (ent_uuid_cliente) do nothing;

  -- AGO2 (18 entregas)
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  )
  select
    md5('tinkay-hist-ent-' || v.ot)::uuid,
    md5('tinkay-hist-cli-' || v.ot)::uuid,
    v.ot, 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', v.fall, v.ts, v.ts,
    'Set condolencias (3 arreglos)', v.sala, v_ubicacion, v.coord,
    'Flores, follaje, bases y oasis', v.f1, 'Facturada y Pagada (Histórico)', v.obs, 'ef41eb57-9188-3bf8-e2e7-2a6c203230b1'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES',
    jsonb_build_object(
      'sala_servicio', v.sala,
      'foto_original_url', coalesce(v.f2, v.f1, ''),
      'imagenes_evidencia', case
        when v.f1 is null then '[]'::jsonb
        when v.f2 is null then jsonb_build_array(jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'))
        else jsonb_build_array(
          jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'),
          jsonb_build_object('id', 'nov-' || v.ot || '-2', 'url', v.f2, 'tipo', 'ORIGINAL', 'etiqueta', 'Evidencia adicional / Original')
        )
      end,
      'confirmado_operador', true,
      'confirmado_por_nombre', 'Carga Histórica Agosto',
      'origen_historico_docx', 'AGO2',
      'facturado', true,
      'pagado', true,
      'estado_facturacion', 'PAGADO'
    )
  from (values
    ('OT-AGO2-01', 'Muela Cárdenas Luis Manuel', '2026-08-17T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla ardiente Otavalo', null::text, null::text),
    ('OT-AGO2-02', 'Valdiviezo Yanez Jorge Giuliano', '2026-08-18T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO2-03', 'Flores Tapia Ernestina', '2026-08-19T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO2-04', 'Esperanza Boada García', '2026-08-19T09:15:00-05:00'::timestamptz, 'Sala 1', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO2-05', 'Catucuamba Cachipuendo Alejandro', '2026-08-20T09:00:00-05:00'::timestamptz, 'Sala 4', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO2-06', 'Calle Genovez Clara Rebeca', '2026-08-20T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla Sucua', null::text, null::text),
    ('OT-AGO2-07', 'Romero Vinicio Tejada Lopez', '2026-08-22T09:00:00-05:00'::timestamptz, 'Sala 3', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO2-08', 'Merchan Sarango Silvia Patricia', '2026-08-22T09:15:00-05:00'::timestamptz, 'Sala 2', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO2-09', 'Sarzosa Vega Hilda Ines', '2026-08-24T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Tumbaco', null::text, null::text),
    ('OT-AGO2-10', 'Gonzalo Chuquiguanca Asterio Celestino', '2026-08-24T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Quitumbe', null::text, null::text),
    ('OT-AGO2-11', 'Rodrígues Xavier Paulo', '2026-08-25T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Capilla Latacunga', null::text, null::text),
    ('OT-AGO2-12', 'Rocha Toapanta Carmita Yolanda', '2026-08-26T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe agosto: Sala Externa', null::text, null::text),
    ('OT-AGO2-13', 'Román Hidalgo Yolanda Judith', '2026-08-28T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Funeraria America', null::text, null::text),
    ('OT-AGO2-14', 'Villacis Lagos Segundo Ernesto Neptali', '2026-08-28T09:15:00-05:00'::timestamptz, 'Sala 3', 'Sonia Posso', null::text, null::text, null::text),
    ('OT-AGO2-15', 'Gallegos Gonzales Franklin Ecuador', '2026-08-28T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Capilla', null::text, null::text),
    ('OT-AGO2-16', 'Cacha Venegas Dolores Patricia', '2026-08-29T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Sonia Posso', 'Referencia informe agosto: Funeraria Nova Pichincha', null::text, null::text),
    ('OT-AGO2-17', 'Martínez Rivera Mauro Gilberto', '2026-08-30T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-AGO2-18', 'Herrera Arizala Francisco Javier', '2026-08-30T09:15:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text)
  ) as v(ot, fall, ts, sala, coord, obs, f1, f2)
  on conflict (ent_uuid_cliente) do nothing;

  -- NOV1 (32 entregas)
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  )
  select
    md5('tinkay-hist-ent-' || v.ot)::uuid,
    md5('tinkay-hist-cli-' || v.ot)::uuid,
    v.ot, 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', v.fall, v.ts, v.ts,
    'Set condolencias (3 arreglos)', v.sala, v_ubicacion, v.coord,
    'Flores, follaje, bases y oasis', v.f1, 'Facturada y Pagada (Histórico)', v.obs, 'ad673fb2-73c7-5d73-ab0f-0b335cbc1922'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES',
    jsonb_build_object(
      'sala_servicio', v.sala,
      'foto_original_url', coalesce(v.f2, v.f1, ''),
      'imagenes_evidencia', case
        when v.f1 is null then '[]'::jsonb
        when v.f2 is null then jsonb_build_array(jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'))
        else jsonb_build_array(
          jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'),
          jsonb_build_object('id', 'nov-' || v.ot || '-2', 'url', v.f2, 'tipo', 'ORIGINAL', 'etiqueta', 'Evidencia adicional / Original')
        )
      end,
      'confirmado_operador', true,
      'confirmado_por_nombre', 'Carga Histórica Noviembre',
      'origen_historico_docx', 'NOV1',
      'facturado', true,
      'pagado', true,
      'estado_facturacion', 'PAGADO'
    )
  from (values
    ('OT-NOV1-01', 'Trujillo Guillermo', '2026-11-01T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-01-img1.jpg', '/evidencias-historico-nov-2026/nov1-01-img2.jpg'),
    ('OT-NOV1-02', 'Ridriguez Hilda Mriana de jesus', '2026-11-01T09:15:00-05:00'::timestamptz, 'Sala 4', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-02-img1.jpg', '/evidencias-historico-nov-2026/nov1-02-img2.jpg'),
    ('OT-NOV1-03', 'Escobar Lafuente Juan Eduardo', '2026-11-02T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-03-img1.jpg', null::text),
    ('OT-NOV1-04', 'Morales Tóxicas Floresmilo Lorenzo', '2026-11-02T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: capilla externa', '/evidencias-historico-nov-2026/nov1-04-img1.jpg', '/evidencias-historico-nov-2026/nov1-04-img2.jpg'),
    ('OT-NOV1-05', 'CHiluisa Chinsiguano Blanca Piedad', '2026-11-02T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: capilla externa', '/evidencias-historico-nov-2026/nov1-05-img1.jpg', '/evidencias-historico-nov-2026/nov1-05-img2.jpg'),
    ('OT-NOV1-06', 'Cando Caiza Segundo Mauel Crisanto', '2026-11-02T09:45:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: capilla Aloag', '/evidencias-historico-nov-2026/nov1-06-img1.jpg', null::text),
    ('OT-NOV1-07', 'Arrata Echevería Luis Mauricio', '2026-11-03T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-07-img1.jpg', null::text),
    ('OT-NOV1-08', 'Mosquera Yela María Primitiva', '2026-11-05T09:00:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-08-img1.jpg', '/evidencias-historico-nov-2026/nov1-08-img2.jpg'),
    ('OT-NOV1-09', 'Arteaga Escobar Aura Mercedes', '2026-11-06T09:00:00-05:00'::timestamptz, 'Sala 1', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-09-img1.jpg', '/evidencias-historico-nov-2026/nov1-09-img2.jpg'),
    ('OT-NOV1-10', 'Simbaña Amaya Olga María', '2026-11-07T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-10-img1.jpg', null::text),
    ('OT-NOV1-11', 'Guerron Segundo', '2026-11-08T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: capilla externa', '/evidencias-historico-nov-2026/nov1-11-img1.jpg', null::text),
    ('OT-NOV1-12', 'Yepez Leon Raul Cristobal', '2026-11-08T09:15:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-12-img1.jpg', '/evidencias-historico-nov-2026/nov1-12-img2.jpg'),
    ('OT-NOV1-13', 'Patiño Blanca Inés', '2026-11-08T09:30:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-13-img1.jpg', '/evidencias-historico-nov-2026/nov1-13-img2.jpg'),
    ('OT-NOV1-14', 'Toscano Garzoón Teresa de jesús', '2026-11-09T09:00:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-14-img1.jpg', '/evidencias-historico-nov-2026/nov1-14-img2.jpg'),
    ('OT-NOV1-15', 'Carvajal Jiménez Elizabeth Angéla', '2026-11-09T09:15:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-15-img1.jpg', '/evidencias-historico-nov-2026/nov1-15-img2.jpg'),
    ('OT-NOV1-16', 'Heres Collaguazo Carmen Amelia', '2026-11-10T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: capilla aloag', '/evidencias-historico-nov-2026/nov1-16-img1.jpg', null::text),
    ('OT-NOV1-17', 'Terán Cueva Segundo Aníbal', '2026-11-10T09:15:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-17-img1.jpg', null::text),
    ('OT-NOV1-18', 'López Torres María Dorinda', '2026-11-10T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: capilla shell', '/evidencias-historico-nov-2026/nov1-18-img1.jpg', null::text),
    ('OT-NOV1-19', 'Alarcón Aguirre Carlos Eduardo', '2026-11-10T09:45:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-19-img1.jpg', null::text),
    ('OT-NOV1-20', 'Sánchez Michelena Pedro Medardo', '2026-11-10T10:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: Capilla Tumbaco', '/evidencias-historico-nov-2026/nov1-20-img1.jpg', null::text),
    ('OT-NOV1-21', 'Cabezas Cuesta Ángel Oswaldo', '2026-11-10T10:15:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-21-img1.jpg', null::text),
    ('OT-NOV1-22', 'Cisneros Cevallos Diógenes Raúl', '2026-11-10T10:30:00-05:00'::timestamptz, 'Sala 1', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-22-img1.jpg', '/evidencias-historico-nov-2026/nov1-22-img2.jpg'),
    ('OT-NOV1-23', 'Gallo Larrea Juana Sofía', '2026-11-11T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, '/evidencias-historico-nov-2026/nov1-23-img1.jpg', null::text),
    ('OT-NOV1-24', 'Valencia Maria del carmen', '2026-11-11T09:15:00-05:00'::timestamptz, 'Sala 1', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-24-img1.jpg', null::text),
    ('OT-NOV1-25', 'Salazar Marina Ercilia', '2026-11-12T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: capilla', '/evidencias-historico-nov-2026/nov1-25-img1.jpg', null::text),
    ('OT-NOV1-26', 'Tapia Carlos Alberto', '2026-11-13T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', '/evidencias-historico-nov-2026/nov1-26-img1.jpg', null::text),
    ('OT-NOV1-27', 'Haro Oñate Juan Carlos', '2026-11-14T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-27-img1.jpg', '/evidencias-historico-nov-2026/nov1-27-img2.jpg'),
    ('OT-NOV1-28', 'Pérez Pasquel Fanny Teresa', '2026-11-14T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: capilla', '/evidencias-historico-nov-2026/nov1-28-img1.jpg', null::text),
    ('OT-NOV1-29', 'Guacala Celso Polivio', '2026-11-14T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Fecha original en documento: 14/11/202 (corregida a 14/11/2026) · Referencia informe noviembre: capilla', '/evidencias-historico-nov-2026/nov1-29-img1.jpg', null::text),
    ('OT-NOV1-30', 'Pachar Lucio Patricio Rafael', '2026-11-15T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: capilla', '/evidencias-historico-nov-2026/nov1-30-img1.jpg', null::text),
    ('OT-NOV1-31', 'Godoy Tipan Rosario', '2026-11-15T09:15:00-05:00'::timestamptz, 'Sala 2', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-31-img1.jpg', null::text),
    ('OT-NOV1-32', 'Dávila González Victor', '2026-11-15T09:30:00-05:00'::timestamptz, 'Sala 1', 'Cristina', null::text, '/evidencias-historico-nov-2026/nov1-32-img1.jpg', '/evidencias-historico-nov-2026/nov1-32-img2.jpg')
  ) as v(ot, fall, ts, sala, coord, obs, f1, f2)
  on conflict (ent_uuid_cliente) do nothing;

  -- NOV2 (32 entregas)
  insert into comun_comercio.com_entrega_evidencia (
    ent_id, ent_uuid_cliente, ent_codigo_ot, ent_negocio, ent_tipo_origen, ent_convenio_id,
    ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en,
    ent_descripcion_servicio, ent_sala_servicio, ent_ubicacion_nombre, ent_coordinador_nombre,
    ent_recursos_utilizados, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_informe_id, ent_estado,
    ent_clasificacion_pedido, ent_detalle_entrega
  )
  select
    md5('tinkay-hist-ent-' || v.ot)::uuid,
    md5('tinkay-hist-cli-' || v.ot)::uuid,
    v.ot, 'tinkay', 'ORDEN_TRABAJO_CONVENIO', v_convenio_id,
    '', v.fall, v.ts, v.ts,
    'Set condolencias (3 arreglos)', v.sala, v_ubicacion, v.coord,
    'Flores, follaje, bases y oasis', v.f1, 'Facturada y Pagada (Histórico)', v.obs, 'eb9f7a9f-f70a-3f51-a2f3-1711ff097897'::uuid, 'INCLUIDA_EN_INFORME',
    'EXEQUIALES',
    jsonb_build_object(
      'sala_servicio', v.sala,
      'foto_original_url', coalesce(v.f2, v.f1, ''),
      'imagenes_evidencia', case
        when v.f1 is null then '[]'::jsonb
        when v.f2 is null then jsonb_build_array(jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'))
        else jsonb_build_array(
          jsonb_build_object('id', 'nov-' || v.ot || '-1', 'url', v.f1, 'tipo', 'GPS', 'etiqueta', 'Evidencia principal'),
          jsonb_build_object('id', 'nov-' || v.ot || '-2', 'url', v.f2, 'tipo', 'ORIGINAL', 'etiqueta', 'Evidencia adicional / Original')
        )
      end,
      'confirmado_operador', true,
      'confirmado_por_nombre', 'Carga Histórica Noviembre',
      'origen_historico_docx', 'NOV2',
      'facturado', true,
      'pagado', true,
      'estado_facturacion', 'PAGADO'
    )
  from (values
    ('OT-NOV2-01', 'Cepeda Jaramillo Janet Guadalupe', '2026-11-16T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-02', 'Guevara de los Reyes Edith Cecilia de los Angueles', '2026-11-16T09:15:00-05:00'::timestamptz, 'Sala 4', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-03', 'Tufiño Pullas Ubaldiña', '2026-11-16T09:30:00-05:00'::timestamptz, 'Sala 2', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-04', 'Cuichan Cuichan María Clemencia', '2026-11-17T09:00:00-05:00'::timestamptz, 'Sala 1', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-05', 'Morales Burbano Jesus Armando', '2026-11-18T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: Capilla', null::text, null::text),
    ('OT-NOV2-06', 'Tituaña Quijia Nidia Madelma', '2026-11-18T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: Capilla', null::text, null::text),
    ('OT-NOV2-07', 'Pazmiño Godoy Eulalia', '2026-11-18T09:30:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-08', 'Tupiza Simbaña Juan Manuel', '2026-11-19T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-09', 'Ruales Estrella Flavio Eduardo', '2026-11-21T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: Capilla', null::text, null::text),
    ('OT-NOV2-10', 'Aguas Paez Humberto', '2026-11-22T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-11', 'Cazco Logroño Juan Eliceo', '2026-11-22T09:15:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-12', 'Almeida Cevallos Gloria Olimpia', '2026-11-22T09:30:00-05:00'::timestamptz, 'Sala 1', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-13', 'Simbaña Amaya Olga María', '2026-11-23T09:00:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-14', 'Guañuna Quinga Carlos Guillermo', '2026-11-23T09:15:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-15', 'Reyes Sanchez Laura Piedad', '2026-11-24T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: Capilla 8am', null::text, null::text),
    ('OT-NOV2-16', 'Acero Farinango Jose Bentura', '2026-11-24T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristian Montaluiza', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-17', 'Terán Briceño Cesar', '2026-11-25T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Sin sala especificada en informe noviembre', null::text, null::text),
    ('OT-NOV2-18', 'Narváez Erazo Jaime Gabriel', '2026-11-25T09:15:00-05:00'::timestamptz, 'Sala 3', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-19', 'Zabala Acero Farinango Jose Bentura', '2026-11-25T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-20', 'Nicolalde Centeno Cesar Enrique', '2026-11-26T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-21', 'Aguilar Iza Pedro Pablo', '2026-11-26T09:15:00-05:00'::timestamptz, 'Sala 4', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-22', 'Garcia Garcia Fausto', '2026-11-26T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-23', 'Vascones Ruales Carlos Augusto', '2026-11-27T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-24', 'Villanueva Benalcazar Ramon Estuardo', '2026-11-27T09:15:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-25', 'Moreno Sisa Diego Rolando', '2026-11-27T09:30:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-26', 'Jurado Flores Norberto Vicente', '2026-11-28T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: Capilla', null::text, null::text),
    ('OT-NOV2-27', 'Bolaños Guevara Oswaldo Anibal', '2026-11-29T09:00:00-05:00'::timestamptz, 'Capilla / Oficina', 'Cristina', 'Referencia informe noviembre: oficina', null::text, null::text),
    ('OT-NOV2-28', 'Sarabia Paez Galo Gonzalo', '2026-11-29T09:15:00-05:00'::timestamptz, 'Sala 1', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-29', 'Campaña Moreno Victor Anibal', '2026-11-29T09:30:00-05:00'::timestamptz, 'Sala 3', 'Cristina', null::text, null::text, null::text),
    ('OT-NOV2-30', 'Proaño CHiriboga Elvia', '2026-11-29T09:45:00-05:00'::timestamptz, 'Sala 4', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-31', 'CHávez Escudero Dora', '2026-11-30T09:00:00-05:00'::timestamptz, 'Sala 2', 'Cristian Montaluiza', null::text, null::text, null::text),
    ('OT-NOV2-32', 'Valenzuela Escobar Victoria Maria', '2026-11-30T09:15:00-05:00'::timestamptz, 'Sala 3', 'Cristian Montaluiza', null::text, null::text, null::text)
  ) as v(ot, fall, ts, sala, coord, obs, f1, f2)
  on conflict (ent_uuid_cliente) do nothing;

  for v_inf in
    select * from (values
      ('483dc755-7aa8-cd65-0a78-e863960d8aa2'::uuid, 'AGO1'),
      ('ef41eb57-9188-3bf8-e2e7-2a6c203230b1'::uuid, 'AGO2'),
      ('ad673fb2-73c7-5d73-ab0f-0b335cbc1922'::uuid, 'NOV1'),
      ('eb9f7a9f-f70a-3f51-a2f3-1711ff097897'::uuid, 'NOV2')
    ) as t(id, orig)
  loop
    update comun_comercio.com_informe_entregas i
       set ife_total_entregas = (select count(*) from comun_comercio.com_entrega_evidencia e where e.ent_informe_id = i.ife_id and e.ent_eliminado_en is null),
           ife_detalle_informe = jsonb_build_object(
             'datosProveedor', '{"tituloInforme":"INFORME DE SERVICIO PROVEEDORES","nombreProveedor":"Matías Gabriel Toapanta Guerrero","razonSocial":"Floristería Tinkay","ruc":"1760247047001 RIMPE NEGOCIO POPULAR","direccion":"Av. De Los Granados E14-619 y Eloy Alfaro","telefono":"0991444515","correoElectronico":"tinkay.uio@gmail.com","personaContacto":"Carolina Colcha","descripcionServicioDefecto":"Set condolencias (3 arreglos)","recursosDefecto":"Flores, follaje, bases y oasis"}'::jsonb,
             'origenHistoricoDocx', v_inf.orig,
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
     where i.ife_id = v_inf.id;
  end loop;
end $$;

notify pgrst, 'reload schema';
