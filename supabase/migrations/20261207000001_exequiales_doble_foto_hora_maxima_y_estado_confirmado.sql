-- Migración: 20261207000001_exequiales_doble_foto_hora_maxima_y_estado_confirmado.sql
-- Propósito:
--   1. En pedidos Exequiales creados rápido hacia Taller, permitir omitir fallecido/sala/coordinador
--      exigiendo únicamente la hora máxima de entrega (`horaEspecifica`).
--   2. Guardar y exponer doble evidencia fotográfica (`foto_original_url` + `imagenes_evidencia`),
--      y garantizar que toda orden con foto quede automáticamente en estado ENTREGADO (`ENTREGADA_PENDIENTE_INFORME`).
--   3. Soportar estado `Confirmado` (`confirmado_operador`) y auditoría de envío de informe por correo.
-- =============================================================================

-- 1. Crear o actualizar pedido operador (Exequiales sin fallecido obligatorio)
create or replace function comun_comercio.com_fn_crear_o_actualizar_pedido_operador(
  p_negocio text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_uid uuid := auth.uid();
  v_usu_nombre text;
  v_orden_id uuid;
  v_origen text;
  v_clasificacion text;
  v_es_exequiales boolean;
  v_enviar boolean;
  v_fecha_entrega date;
  v_fecha_elab date;
  v_hora text;
  v_franja text;
  v_sala text;
  v_solicita text;
  v_destinatario text;
  v_ubicacion text;
  v_retiro boolean;
  v_resumen text;
  v_items jsonb;
  v_colores text;
  v_extras text;
  v_prioridad integer;
  v_convenio_id uuid;
  v_entrega_id uuid;
  v_codigo text;
  v_fecha_serv_ts timestamptz;
  v_orden comun_comercio.com_orden_taller;
  v_tarjeta_tipo text;
  v_tarjeta_musica_url text;
  v_tarjeta_musica_titulo text;
  v_dedicatoria_nueva text;
  v_meta jsonb;
  v_historial jsonb;
begin
  if not comun_seguridad.seg_fn_es_delivery_o_staff_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para registrar o programar pedidos.');
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Operador')
    into v_usu_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  begin
    v_orden_id := nullif(btrim(coalesce(p_payload->>'ordenId', '')), '')::uuid;
  exception when others then
    v_orden_id := null;
  end;

  v_origen := case
    when upper(coalesce(p_payload->>'origenTipo', '')) = 'EXEQUIALES_LLAMADA' then 'EXEQUIALES_LLAMADA'
    when upper(coalesce(p_payload->>'origenTipo', '')) = 'VENTA_TIENDA' then 'VENTA_TIENDA'
    when upper(coalesce(p_payload->>'origenTipo', '')) = 'PROFORMA_EVENTO' then 'PROFORMA_EVENTO'
    else 'MANUAL_ADMIN'
  end;

  v_retiro := coalesce((p_payload->>'retiroEnLocal')::boolean, false);
  v_sala := nullif(btrim(coalesce(p_payload->>'salaServicio', '')), '');
  v_solicita := coalesce(
    nullif(btrim(coalesce(p_payload->>'clienteSolicita', '')), ''),
    case when v_origen = 'EXEQUIALES_LLAMADA' then 'Exequiales IESS' else 'Cliente' end
  );
  v_resumen := coalesce(
    nullif(btrim(coalesce(p_payload->>'productoResumen', '')), ''),
    case when v_origen = 'EXEQUIALES_LLAMADA' then 'Set condolencias (3 arreglos)' else 'Arreglo floral' end
  );
  v_items := case
    when jsonb_typeof(p_payload->'items') = 'array' and jsonb_array_length(p_payload->'items') > 0 then p_payload->'items'
    else jsonb_build_array(jsonb_build_object('descripcion', v_resumen, 'cantidad', 1))
  end;
  v_colores := nullif(btrim(coalesce(p_payload->>'colores', '')), '');
  v_extras := nullif(btrim(coalesce(p_payload->>'extras', '')), '');
  begin
    v_prioridad := nullif(btrim(coalesce(p_payload->>'prioridadOrden', '')), '')::integer;
  exception when others then
    v_prioridad := null;
  end;

  v_ubicacion := coalesce(
    nullif(btrim(coalesce(p_payload->>'ubicacionEntrega', '')), ''),
    case
      when v_retiro then 'Retiro en Tienda'
      when v_origen = 'EXEQUIALES_LLAMADA' then 'Exequiales'
      else 'Por coordinar'
    end
  );

  v_clasificacion := comun_comercio.com_fn_inferir_clasificacion_pedido(
    p_payload->>'clasificacionPedido',
    v_origen,
    v_retiro,
    v_sala,
    v_resumen,
    v_ubicacion,
    v_items
  );

  v_es_exequiales := (v_clasificacion = 'EXEQUIALES');

  if v_es_exequiales then
    v_retiro := false;
    v_ubicacion := 'Exequiales';
  end if;

  v_destinatario := nullif(btrim(coalesce(p_payload->>'destinatarioFallecido', '')), '');

  if v_es_exequiales and v_destinatario is null then
    v_destinatario := 'Por confirmar (' || coalesce(v_sala, 'Capilla / Oficina') || ')';
  end if;

  if v_destinatario is null then
    v_destinatario := v_solicita;
  end if;

  v_enviar := coalesce((p_payload->>'enviarATaller')::boolean, v_es_exequiales);

  begin
    v_fecha_entrega := coalesce(
      nullif(btrim(coalesce(p_payload->>'fechaEntrega', '')), '')::date,
      (now() at time zone 'America/Guayaquil')::date
    );
  exception when others then
    v_fecha_entrega := (now() at time zone 'America/Guayaquil')::date;
  end;

  begin
    v_fecha_elab := nullif(btrim(coalesce(p_payload->>'fechaElaboracion', '')), '')::date;
  exception when others then
    v_fecha_elab := null;
  end;

  if v_enviar and v_fecha_elab is null then
    v_fecha_elab := (now() at time zone 'America/Guayaquil')::date;
  end if;

  v_hora := nullif(btrim(coalesce(p_payload->>'horaEspecifica', '')), '');
  v_franja := case
    when nullif(btrim(coalesce(p_payload->>'franjaHoraria', '')), '') is not null
      then comun_comercio.com_fn_normalizar_franja_horaria(p_payload->>'franjaHoraria')
    when v_es_exequiales then null
    else 'A) 09:00 - 13:00'
  end;

  v_tarjeta_tipo := case
    when p_payload->>'tarjetaTipo' in ('DIPTICO', 'CONDOLENCIAS_PLANA', 'SOLO_DIGITAL') then p_payload->>'tarjetaTipo'
    when v_clasificacion in ('CONDOLENCIAS', 'EXEQUIALES') then 'CONDOLENCIAS_PLANA'
    else 'DIPTICO'
  end;

  v_tarjeta_musica_url := case
    when v_es_exequiales then null
    else nullif(btrim(coalesce(p_payload->>'tarjetaMusicaUrl', '')), '')
  end;
  v_tarjeta_musica_titulo := case
    when v_es_exequiales then null
    else nullif(btrim(coalesce(p_payload->>'tarjetaMusicaTitulo', '')), '')
  end;
  v_dedicatoria_nueva := case
    when v_es_exequiales then null
    else nullif(btrim(coalesce(p_payload->>'dedicatoria', '')), '')
  end;

  -- Edición de una orden existente
  if v_orden_id is not null then
    select * into v_orden
      from comun_comercio.com_orden_taller
     where ota_id = v_orden_id and ota_negocio = v_negocio;

    if v_orden.ota_id is null then
      return jsonb_build_object('ok', false, 'error', 'No se encontró el pedido para actualizar.');
    end if;

    v_meta := coalesce(v_orden.ota_tarjeta_metadata, '{}'::jsonb);

    if not v_es_exequiales and v_dedicatoria_nueva is distinct from v_orden.ota_dedicatoria then
      v_historial := coalesce(v_meta->'historial_cambios', '[]'::jsonb);
      v_historial := v_historial || jsonb_build_array(jsonb_build_object(
        'autor', v_usu_nombre,
        'rol', 'STAFF_FLORISTERIA',
        'fecha', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'),
        'dedicatoria_anterior', v_orden.ota_dedicatoria,
        'dedicatoria_nueva', v_dedicatoria_nueva
      ));
      v_meta := jsonb_set(v_meta, '{historial_cambios}', v_historial, true);
    end if;

    update comun_comercio.com_orden_taller
       set ota_clasificacion_pedido = v_clasificacion,
           ota_fecha_entrega = v_fecha_entrega,
           ota_fecha_elaboracion = coalesce(v_fecha_elab, ota_fecha_elaboracion),
           ota_franja_horaria = case
             when p_payload ? 'franjaHoraria' then v_franja
             else coalesce(v_franja, ota_franja_horaria)
           end,
           ota_hora_especifica = case
             when p_payload ? 'horaEspecifica' then v_hora
             else ota_hora_especifica
           end,
           ota_producto_resumen = v_resumen,
           ota_items = v_items,
           ota_colores = case when p_payload ? 'colores' then v_colores else ota_colores end,
           ota_extras = case when p_payload ? 'extras' then v_extras else ota_extras end,
           ota_prioridad_orden = case when p_payload ? 'prioridadOrden' then v_prioridad else ota_prioridad_orden end,
           ota_cliente_solicita = v_solicita,
           ota_cliente_telefono = case
             when v_es_exequiales then null
             when p_payload ? 'clienteTelefono' then nullif(btrim(p_payload->>'clienteTelefono'), '')
             else ota_cliente_telefono
           end,
           ota_destinatario_fallecido = v_destinatario,
           ota_sala_servicio = case
             when not v_es_exequiales then null
             when p_payload ? 'salaServicio' then v_sala
             else ota_sala_servicio
           end,
           ota_ubicacion_entrega = case
             when v_es_exequiales then 'Exequiales'
             when p_payload ? 'ubicacionEntrega' then coalesce(nullif(btrim(p_payload->>'ubicacionEntrega'), ''), ota_ubicacion_entrega)
             else ota_ubicacion_entrega
           end,
           ota_enlace_mapa = case
             when v_es_exequiales then null
             when p_payload ? 'enlaceMapa' then nullif(btrim(p_payload->>'enlaceMapa'), '')
             else ota_enlace_mapa
           end,
           ota_retiro_en_local = case
             when v_es_exequiales then false
             when p_payload ? 'retiroEnLocal' then v_retiro
             else ota_retiro_en_local
           end,
           ota_dedicatoria = case
             when v_es_exequiales then null
             when p_payload ? 'dedicatoria' then v_dedicatoria_nueva
             else ota_dedicatoria
           end,
           ota_tarjeta_tipo = coalesce(v_tarjeta_tipo, ota_tarjeta_tipo),
           ota_tarjeta_musica_url = case when v_es_exequiales then null else coalesce(v_tarjeta_musica_url, ota_tarjeta_musica_url) end,
           ota_tarjeta_musica_titulo = case when v_es_exequiales then null else coalesce(v_tarjeta_musica_titulo, ota_tarjeta_musica_titulo) end,
           ota_tarjeta_metadata = v_meta,
           ota_observaciones = case when p_payload ? 'observaciones' then nullif(btrim(p_payload->>'observaciones'), '') else ota_observaciones end,
           ota_estado_taller = case
             when v_enviar and ota_estado_taller = 'PENDIENTE_ENVIO' then 'ENVIADO_TALLER'
             else ota_estado_taller
           end,
           ota_enviado_taller_en = case
             when v_enviar and ota_enviado_taller_en is null then now()
             else ota_enviado_taller_en
           end,
           ota_enviado_por = case when v_enviar then coalesce(ota_enviado_por, v_uid) else ota_enviado_por end,
           ota_enviado_nombre = case when v_enviar then coalesce(ota_enviado_nombre, v_usu_nombre) else ota_enviado_nombre end,
           ota_actualizado_en = now()
     where ota_id = v_orden_id
       and ota_negocio = v_negocio
     returning * into v_orden;

    if v_orden.ota_entrega_id is not null then
      update comun_comercio.com_entrega_evidencia
         set ent_fallecido_destinatario = v_orden.ota_destinatario_fallecido,
             ent_descripcion_servicio = v_orden.ota_producto_resumen,
             ent_sala_servicio = v_orden.ota_sala_servicio,
             ent_coordinador_nombre = v_orden.ota_cliente_solicita,
             ent_hora_solicitada = coalesce(v_orden.ota_hora_especifica, v_orden.ota_franja_horaria),
             ent_ubicacion_nombre = v_orden.ota_ubicacion_entrega,
             ent_clasificacion_pedido = v_orden.ota_clasificacion_pedido,
             ent_actualizado_en = now()
       where ent_id = v_orden.ota_entrega_id;
    end if;

    if v_orden.ota_proforma_id is not null then
      update comun_comercio.com_proforma
         set prf_detalle_proforma = jsonb_set(
               jsonb_set(
                 coalesce(prf_detalle_proforma, '{}'::jsonb)
                   || jsonb_strip_nulls(jsonb_build_object('colores', v_orden.ota_colores, 'extras', v_orden.ota_extras)),
                 '{clasificacion_pedido}',
                 to_jsonb(v_orden.ota_clasificacion_pedido),
                 true
               ),
               '{logistica_entrega}',
               (coalesce(prf_detalle_proforma->'logistica_entrega', '{}'::jsonb) - 'hora_exacta') || jsonb_build_object(
                 'fecha_entrega', to_char(v_orden.ota_fecha_entrega, 'YYYY-MM-DD'),
                 'franja_horaria', coalesce(v_orden.ota_franja_horaria, ''),
                 'hora_exacta', v_orden.ota_hora_especifica,
                 'direccion', coalesce(v_orden.ota_ubicacion_entrega, ''),
                 'enlace_mapa', coalesce(v_orden.ota_enlace_mapa, ''),
                 'retiro_en_local', v_orden.ota_retiro_en_local,
                 'destinatario_nombre', v_orden.ota_destinatario_fallecido,
                 'sala_servicio', v_orden.ota_sala_servicio
               ),
               true
             ),
             prf_actualizado_en = now()
       where prf_id = v_orden.ota_proforma_id;
    end if;

    return jsonb_build_object(
      'ok', true,
      'ordenId', v_orden.ota_id,
      'codigo', v_orden.ota_codigo,
      'clasificacionPedido', v_orden.ota_clasificacion_pedido,
      'estadoTaller', v_orden.ota_estado_taller,
      'tarjetaToken', v_orden.ota_tarjeta_token
    );
  end if;

  -- Creación de orden nueva
  if v_es_exequiales or v_origen = 'EXEQUIALES_LLAMADA' then
    select cve_id into v_convenio_id
    from comun_comercio.com_convenio_entrega
    where cve_negocio = v_negocio and cve_eliminado_en is null
    order by cve_secuencial asc
    limit 1;

    begin
      if v_hora is not null and v_hora ~ '^\d{1,2}:\d{2}' then
        v_fecha_serv_ts := ((v_fecha_entrega::text || ' ' || substring(v_hora from '^\d{1,2}:\d{2}') || ':00')::timestamp at time zone 'America/Guayaquil');
      else
        v_fecha_serv_ts := ((v_fecha_entrega::text || ' 12:00:00')::timestamp at time zone 'America/Guayaquil');
      end if;
    exception when others then
      v_fecha_serv_ts := now();
    end;

    insert into comun_comercio.com_entrega_evidencia (
      ent_uuid_cliente,
      ent_negocio,
      ent_tipo_origen,
      ent_clasificacion_pedido,
      ent_convenio_id,
      ent_entregador_nombre,
      ent_fallecido_destinatario,
      ent_fecha_servicio,
      ent_capturado_en,
      ent_descripcion_servicio,
      ent_sala_servicio,
      ent_hora_solicitada,
      ent_ubicacion_nombre,
      ent_coordinador_nombre,
      ent_recursos_utilizados,
      ent_observaciones,
      ent_detalle_entrega,
      ent_estado
    ) values (
      gen_random_uuid(),
      v_negocio,
      'ORDEN_TRABAJO_CONVENIO',
      'EXEQUIALES',
      v_convenio_id,
      'Por asignar',
      v_destinatario,
      v_fecha_serv_ts,
      now(),
      v_resumen,
      v_sala,
      coalesce(v_hora, v_franja),
      'Exequiales',
      v_solicita,
      'Flores, follaje, bases y oasis',
      nullif(btrim(coalesce(p_payload->>'observaciones', '')), ''),
      jsonb_strip_nulls(jsonb_build_object(
        'sala_servicio', v_sala,
        'hora_solicitada', coalesce(v_hora, v_franja),
        'quien_solicita', v_solicita,
        'clasificacion_pedido', 'EXEQUIALES',
        'colores', v_colores,
        'extras', v_extras
      )),
      'PROGRAMADA'
    )
    returning ent_id, coalesce(ent_codigo_ot, 'OT-' || lpad(ent_secuencial::text, 4, '0'))
    into v_entrega_id, v_codigo;

    update comun_comercio.com_entrega_evidencia
       set ent_codigo_ot = v_codigo
     where ent_id = v_entrega_id
       and ent_codigo_ot is null;
  else
    v_codigo := 'PED-' || to_char(v_fecha_entrega, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
  end if;

  v_meta := jsonb_build_object(
    'origen', case when v_origen = 'MANUAL_ADMIN' then 'OPERADOR_FLORISTERIA' else 'AUTOMATICO_SISTEMA' end,
    'creado_por', v_usu_nombre,
    'historial_cambios', case
      when v_es_exequiales then '[]'::jsonb
      else jsonb_build_array(jsonb_build_object(
        'autor', v_usu_nombre,
        'rol', 'CREADOR',
        'fecha', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'),
        'dedicatoria', v_dedicatoria_nueva
      ))
    end,
    'vistas_cliente', 0,
    'impresiones', 0
  );

  insert into comun_comercio.com_orden_taller (
    ota_negocio,
    ota_codigo,
    ota_origen_tipo,
    ota_clasificacion_pedido,
    ota_entrega_id,
    ota_estado_taller,
    ota_estado_pago,
    ota_metodo_pago,
    ota_fecha_entrega,
    ota_fecha_elaboracion,
    ota_franja_horaria,
    ota_hora_especifica,
    ota_producto_resumen,
    ota_items,
    ota_colores,
    ota_extras,
    ota_prioridad_orden,
    ota_cliente_solicita,
    ota_cliente_telefono,
    ota_destinatario_fallecido,
    ota_sala_servicio,
    ota_ubicacion_entrega,
    ota_enlace_mapa,
    ota_retiro_en_local,
    ota_dedicatoria,
    ota_tarjeta_token,
    ota_tarjeta_tipo,
    ota_tarjeta_musica_url,
    ota_tarjeta_musica_titulo,
    ota_tarjeta_metadata,
    ota_observaciones,
    ota_total_usd,
    ota_enviado_taller_en,
    ota_enviado_por,
    ota_enviado_nombre
  ) values (
    v_negocio,
    v_codigo,
    case when v_es_exequiales then 'EXEQUIALES_LLAMADA' else v_origen end,
    v_clasificacion,
    v_entrega_id,
    case when v_enviar then 'ENVIADO_TALLER' else 'PENDIENTE_ENVIO' end,
    coalesce(nullif(btrim(p_payload->>'estadoPago'), ''), case when v_es_exequiales then 'CONVENIO_IESS' else 'PENDIENTE_PAGO' end),
    coalesce(nullif(btrim(p_payload->>'metodoPago'), ''), case when v_es_exequiales then 'convenio' else 'manual' end),
    v_fecha_entrega,
    v_fecha_elab,
    v_franja,
    v_hora,
    v_resumen,
    v_items,
    v_colores,
    v_extras,
    v_prioridad,
    v_solicita,
    case when v_es_exequiales then null else nullif(btrim(p_payload->>'clienteTelefono'), '') end,
    v_destinatario,
    case when v_es_exequiales then v_sala else null end,
    v_ubicacion,
    case when v_es_exequiales then null else nullif(btrim(p_payload->>'enlaceMapa'), '') end,
    v_retiro,
    v_dedicatoria_nueva,
    substr(replace(gen_random_uuid()::text, '-', ''), 1, 18),
    v_tarjeta_tipo,
    v_tarjeta_musica_url,
    v_tarjeta_musica_titulo,
    v_meta,
    nullif(btrim(p_payload->>'observaciones'), ''),
    coalesce((p_payload->>'totalUsd')::numeric, 0),
    case when v_enviar then now() else null end,
    case when v_enviar then v_uid else null end,
    case when v_enviar then v_usu_nombre else null end
  ) returning * into v_orden;

  if v_entrega_id is not null then
    update comun_comercio.com_entrega_evidencia
       set ent_orden_taller_id = v_orden.ota_id
     where ent_id = v_entrega_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'ordenId', v_orden.ota_id,
    'codigo', v_orden.ota_codigo,
    'entregaId', v_entrega_id,
    'clasificacionPedido', v_orden.ota_clasificacion_pedido,
    'estadoTaller', v_orden.ota_estado_taller,
    'tarjetaToken', v_orden.ota_tarjeta_token
  );
end;
$$;

grant execute on function comun_comercio.com_fn_crear_o_actualizar_pedido_operador(text, jsonb) to authenticated, service_role;

-- 2. Obtener tablero de entregas exponiendo foto original, galería, estado confirmado y auditoría de correos
create or replace function comun_comercio.com_fn_obtener_tablero_entregas(p_negocio text default 'tinkay')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_uid uuid := auth.uid();
  v_rol text := comun_seguridad.seg_fn_obtener_rol_operativo_negocio(v_negocio);
  v_es_admin boolean := (v_rol in ('SUPERADMIN', 'ADMINISTRADOR', 'OPERADOR'));
  v_es_subcontratado boolean := (v_rol = 'DELIVERY_EXTERNO');
  v_es_delivery_interno boolean := (v_rol = 'DELIVERY');
  v_usu_nombre text;
  v_convenios jsonb;
  v_entregas jsonb;
  v_informes jsonb;
  v_pedidos_pendientes jsonb;
begin
  if v_rol not in ('SUPERADMIN', 'ADMINISTRADOR', 'OPERADOR', 'VENTAS', 'DELIVERY', 'DELIVERY_EXTERNO') then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para acceder al módulo de entregas.');
  end if;

  perform comun_comercio.com_fn_sincronizar_ventas_a_ordenes_taller(v_negocio);

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Colaborador')
    into v_usu_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  select coalesce(jsonb_agg(to_jsonb(sub)), '[]'::jsonb)
  into v_convenios
  from (
    select
      c.cve_id as "id",
      c.cve_codigo as "codigo",
      c.cve_nombre as "nombre",
      c.cve_prefijo_informe as "prefijoInforme",
      c.cve_siguiente_numero as "siguienteNumero",
      (case when v_es_admin then c.cve_datos_proveedor else '{}'::jsonb end) as "datosProveedor"
    from comun_comercio.com_convenio_entrega c
    where c.cve_negocio = v_negocio
      and c.cve_activo = true
      and c.cve_eliminado_en is null
    order by c.cve_secuencial asc
  ) sub;

  select coalesce(jsonb_agg(to_jsonb(sub)), '[]'::jsonb)
  into v_entregas
  from (
    select
      e.ent_id as "id",
      e.ent_secuencial as "secuencial",
      e.ent_uuid_cliente as "uuidCliente",
      coalesce(e.ent_codigo_ot, 'OT-' || lpad(e.ent_secuencial::text, 4, '0')) as "codigoOt",
      e.ent_tipo_origen as "tipoOrigen",
      coalesce(
        e.ent_clasificacion_pedido,
        ot.ota_clasificacion_pedido,
        case when e.ent_tipo_origen = 'ORDEN_TRABAJO_CONVENIO' then 'EXEQUIALES'::text else 'DOMICILIO'::text end
      ) as "clasificacionPedido",
      e.ent_convenio_id as "convenioId",
      e.ent_proforma_id as "proformaId",
      coalesce(e.ent_orden_taller_id, ot.ota_id) as "ordenTallerId",
      coalesce(ot.ota_estado_taller, e.ent_detalle_entrega->>'estado_taller') as "estadoTaller",
      coalesce(e.ent_hora_solicitada, ot.ota_hora_especifica, e.ent_detalle_entrega->>'hora_solicitada') as "horaSolicitada",
      e.ent_entregado_por as "entregadoPor",
      e.ent_entregador_nombre as "entregadorNombre",
      coalesce(e.ent_repartidor_asignado_id, ot.ota_repartidor_id) as "repartidorAsignadoId",
      coalesce(e.ent_repartidor_asignado_nombre, ot.ota_repartidor_nombre) as "repartidorAsignadoNombre",
      coalesce(e.ent_repartidor_tipo, ot.ota_repartidor_tipo) as "repartidorTipo",
      (coalesce(e.ent_en_ruta, false) or coalesce(ot.ota_en_ruta, false)) as "enRuta",
      coalesce(e.ent_ruta_latitud, ot.ota_ruta_latitud) as "rutaLatitud",
      coalesce(e.ent_ruta_longitud, ot.ota_ruta_longitud) as "rutaLongitud",
      coalesce(e.ent_ruta_actualizada_en, ot.ota_ruta_actualizada_en) as "rutaActualizadaEn",
      e.ent_fallecido_destinatario as "fallecidoDestinatario",
      e.ent_fecha_servicio as "fechaServicio",
      e.ent_capturado_en as "capturadoEn",
      e.ent_sincronizado_en as "sincronizadoEn",
      e.ent_descripcion_servicio as "descripcionServicio",
      coalesce(e.ent_sala_servicio, ot.ota_sala_servicio, e.ent_detalle_entrega->>'sala_servicio') as "salaServicio",
      e.ent_ubicacion_nombre as "ubicacionNombre",
      coalesce(e.ent_coordinador_nombre, ot.ota_cliente_solicita) as "coordinadorNombre",
      e.ent_recursos_utilizados as "recursosUtilizados",
      e.ent_latitud as "latitud",
      e.ent_longitud as "longitud",
      e.ent_precision_metros as "precisionMetros",
      e.ent_direccion_gps as "direccionGps",
      e.ent_foto_url as "fotoUrl",
      nullif(btrim(coalesce(e.ent_detalle_entrega->>'foto_original_url', '')), '') as "fotoOriginalUrl",
      coalesce(e.ent_detalle_entrega->'imagenes_evidencia', '[]'::jsonb) as "imagenesEvidencia",
      e.ent_mapa_url as "mapaUrl",
      (case when v_es_admin then e.ent_factura_referencia else null::text end) as "facturaReferencia",
      (case when v_es_admin then e.ent_documentos_adjuntos else null::text end) as "documentosAdjuntos",
      e.ent_observaciones as "observaciones",
      e.ent_informe_id as "informeId",
      (case when v_es_admin then i.ife_numero_informe else null::text end) as "numeroInforme",
      coalesce((e.ent_detalle_entrega->>'confirmado_operador')::boolean, false) as "confirmadoOperador",
      e.ent_detalle_entrega->>'confirmado_en' as "confirmadoEn",
      e.ent_detalle_entrega->>'confirmado_por_nombre' as "confirmadoPorNombre",
      e.ent_detalle_entrega->>'ultimo_informe_correo_en' as "ultimoInformeCorreoEn",
      e.ent_detalle_entrega->>'ultimo_informe_correo_para' as "ultimoInformeCorreoPara",
      coalesce((e.ent_detalle_entrega->>'total_envios_correo_informe')::int, 0) as "totalEnviosCorreoInforme",
      case
        when e.ent_estado = 'PROGRAMADA' and nullif(btrim(coalesce(e.ent_foto_url, e.ent_detalle_entrega->>'foto_original_url', '')), '') is not null
          then 'ENTREGADA_PENDIENTE_INFORME'
        else e.ent_estado
      end as "estado"
    from comun_comercio.com_entrega_evidencia e
    left join comun_comercio.com_informe_entregas i on i.ife_id = e.ent_informe_id
    left join comun_comercio.com_orden_taller ot
      on ot.ota_entrega_id = e.ent_id
     and ot.ota_eliminado_en is null
    where e.ent_negocio = v_negocio
      and e.ent_eliminado_en is null
      and (
        (not v_es_subcontratado and not v_es_delivery_interno)
        or (
          v_es_subcontratado
          and (
            coalesce(e.ent_repartidor_asignado_id, ot.ota_repartidor_id) = v_uid
            or e.ent_entregado_por = v_uid
          )
        )
        or (
          v_es_delivery_interno
          and (
            (e.ent_estado = 'PROGRAMADA' and (coalesce(e.ent_repartidor_asignado_id, ot.ota_repartidor_id) is null or coalesce(e.ent_repartidor_asignado_id, ot.ota_repartidor_id) = v_uid))
            or e.ent_entregado_por = v_uid
            or coalesce(e.ent_repartidor_asignado_id, ot.ota_repartidor_id) = v_uid
          )
        )
      )
    order by
      (case when coalesce(e.ent_repartidor_asignado_id, ot.ota_repartidor_id) = v_uid and e.ent_estado = 'PROGRAMADA' then 0 else 1 end) asc,
      (case when e.ent_estado = 'PROGRAMADA' then 0 else 1 end) asc,
      (case when coalesce(ot.ota_estado_taller, '') = 'LISTO_ENTREGA' then 0 else 1 end) asc,
      e.ent_fecha_servicio desc,
      e.ent_creado_en desc
    limit 400
  ) sub;

  if v_es_admin then
    select coalesce(jsonb_agg(to_jsonb(sub)), '[]'::jsonb)
    into v_informes
    from (
      select
        i.ife_id as "id",
        i.ife_secuencial as "secuencial",
        i.ife_convenio_id as "convenioId",
        i.ife_numero_informe as "numeroInforme",
        i.ife_fecha_informe as "fechaInforme",
        i.ife_fecha_inicio as "fechaInicio",
        i.ife_fecha_fin as "fechaFin",
        i.ife_total_entregas as "totalEntregas",
        i.ife_factura_referencia as "facturaReferencia",
        i.ife_documentos_adjuntos as "documentosAdjuntos",
        i.ife_estado as "estado",
        i.ife_pdf_url as "pdfUrl",
        i.ife_generado_nombre as "generadoNombre",
        i.ife_detalle_informe as "detalleInforme",
        i.ife_creado_en as "creadoEn"
      from comun_comercio.com_informe_entregas i
      where i.ife_negocio = v_negocio
        and i.ife_eliminado_en is null
      order by i.ife_creado_en desc
      limit 120
    ) sub;
  else
    v_informes := '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(to_jsonb(sub)), '[]'::jsonb)
  into v_pedidos_pendientes
  from (
    select
      coalesce(o.ota_proforma_id, o.ota_id) as "proformaId",
      o.ota_id as "ordenTallerId",
      o.ota_codigo as "codigoOrden",
      coalesce(
        o.ota_clasificacion_pedido,
        comun_comercio.com_fn_inferir_clasificacion_pedido(
          null, o.ota_origen_tipo, o.ota_retiro_en_local, o.ota_sala_servicio, o.ota_producto_resumen, o.ota_ubicacion_entrega, o.ota_items
        )
      ) as "clasificacionPedido",
      (case when v_es_subcontratado or v_es_delivery_interno then 'VALIDADO'::text else o.ota_estado_pago end) as "estadoPago",
      o.ota_estado_taller as "estadoTaller",
      to_char(o.ota_fecha_entrega, 'YYYY-MM-DD') as "fechaEntrega",
      o.ota_franja_horaria as "franjaHoraria",
      o.ota_cliente_solicita as "compradorNombre",
      coalesce(nullif(o.ota_destinatario_fallecido, ''), o.ota_cliente_solicita) as "destinatarioNombre",
      coalesce(o.ota_cliente_telefono, ''::text) as "destinatarioTelefono",
      coalesce(nullif(o.ota_ubicacion_entrega, ''), 'Retiro / Coordinar dirección'::text) as "direccionEntrega",
      o.ota_enlace_mapa as "enlaceMapa",
      o.ota_producto_resumen as "resumenItems",
      o.ota_repartidor_id as "repartidorAsignadoId",
      o.ota_repartidor_nombre as "repartidorAsignadoNombre",
      o.ota_repartidor_tipo as "repartidorTipo",
      coalesce(o.ota_en_ruta, false) as "enRuta",
      o.ota_ruta_latitud as "rutaLatitud",
      o.ota_ruta_longitud as "rutaLongitud",
      o.ota_ruta_actualizada_en as "rutaActualizadaEn",
      o.ota_creado_en as "creadoEn"
    from comun_comercio.com_orden_taller o
    where o.ota_negocio = v_negocio
      and o.ota_eliminado_en is null
      and o.ota_origen_tipo <> 'EXEQUIALES_LLAMADA'
      and o.ota_estado_taller not in ('ENTREGADO', 'ANULADO')
      and (
        (not v_es_subcontratado and not v_es_delivery_interno)
        or (v_es_subcontratado and o.ota_repartidor_id = v_uid)
        or (
          v_es_delivery_interno
          and o.ota_estado_taller <> 'PENDIENTE_ENVIO'
          and (o.ota_repartidor_id is null or o.ota_repartidor_id = v_uid)
        )
      )
    order by
      (case when o.ota_repartidor_id = v_uid then 0 else 1 end) asc,
      (case when o.ota_estado_taller = 'LISTO_ENTREGA' then 0 when o.ota_estado_taller = 'EN_PREPARACION' then 1 else 2 end) asc,
      o.ota_fecha_entrega asc,
      o.ota_creado_en desc
    limit 120
  ) sub;

  return jsonb_build_object(
    'ok', true,
    'usuarioActualId', v_uid,
    'usuarioActualNombre', coalesce(v_usu_nombre, 'Colaborador'),
    'rolOperativo', v_rol,
    'esAdminOperador', v_es_admin,
    'esSubcontratado', v_es_subcontratado,
    'convenios', v_convenios,
    'entregas', v_entregas,
    'informes', v_informes,
    'pedidosPendientesTienda', v_pedidos_pendientes
  );
end;
$$;

grant execute on function comun_comercio.com_fn_obtener_tablero_entregas(text) to authenticated, service_role;

-- 3. Registrar o sincronizar entrega guardando doble fotografía, hora máxima solicitada y estado ENTREGADO automático
create or replace function comun_comercio.com_fn_registrar_o_sincronizar_entrega(
  p_negocio text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_uid uuid := auth.uid();
  v_usu_nombre text;
  v_uuid_cli uuid;
  v_entrega_id uuid;
  v_tipo_origen text;
  v_convenio_id uuid;
  v_proforma_id uuid;
  v_orden_taller_id uuid;
  v_estado text;
  v_fecha_serv timestamptz;
  v_capturado timestamptz;
  v_lat numeric(10,7);
  v_lng numeric(10,7);
  v_prec numeric(8,2);
  v_sala text;
  v_hora_solicitada text;
  v_fallecido text;
  v_foto_url text;
  v_foto_original_url text;
  v_imagenes_evidencia jsonb;
  v_tiene_foto boolean;
  v_extra_json jsonb;
  v_reg comun_comercio.com_entrega_evidencia;
  v_filas_ota int := 0;
  v_nueva_ota_id uuid;
begin
  if not comun_seguridad.seg_fn_es_delivery_o_staff_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para registrar entregas.');
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Delivery')
    into v_usu_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  begin
    v_uuid_cli := coalesce(nullif(btrim(p_payload->>'uuidCliente'), '')::uuid, gen_random_uuid());
  exception when others then
    v_uuid_cli := gen_random_uuid();
  end;

  begin
    v_entrega_id := nullif(btrim(coalesce(p_payload->>'entregaId', '')), '')::uuid;
  exception when others then
    v_entrega_id := null;
  end;

  v_tipo_origen := case
    when upper(coalesce(p_payload->>'tipoOrigen', '')) = 'PEDIDO_TIENDA' then 'PEDIDO_TIENDA'
    else 'ORDEN_TRABAJO_CONVENIO'
  end;

  v_sala := nullif(btrim(coalesce(p_payload->>'salaServicio', p_payload->'detalleExtra'->>'sala_servicio', '')), '');
  v_hora_solicitada := nullif(btrim(coalesce(p_payload->>'horaSolicitada', '')), '');
  v_fallecido := coalesce(
    nullif(btrim(coalesce(p_payload->>'fallecidoDestinatario', '')), ''),
    case
      when v_sala is not null then 'Por confirmar (' || v_sala || ')'
      else 'Por confirmar (Capilla / Oficina)'
    end
  );

  v_foto_url := nullif(btrim(coalesce(p_payload->>'fotoUrl', '')), '');
  v_foto_original_url := nullif(btrim(coalesce(p_payload->>'fotoOriginalUrl', '')), '');
  v_imagenes_evidencia := case
    when jsonb_typeof(p_payload->'imagenesEvidencia') = 'array' then p_payload->'imagenesEvidencia'
    else null
  end;
  v_tiene_foto := (v_foto_url is not null or v_foto_original_url is not null or coalesce(jsonb_array_length(v_imagenes_evidencia), 0) > 0);

  v_extra_json := coalesce(p_payload->'detalleExtra', '{}'::jsonb)
    || (case when v_sala is not null then jsonb_build_object('sala_servicio', v_sala) else '{}'::jsonb end)
    || (case when v_hora_solicitada is not null then jsonb_build_object('hora_solicitada', v_hora_solicitada) else '{}'::jsonb end)
    || (case when v_foto_original_url is not null then jsonb_build_object('foto_original_url', v_foto_original_url) else '{}'::jsonb end)
    || (case when v_imagenes_evidencia is not null then jsonb_build_object('imagenes_evidencia', v_imagenes_evidencia) else '{}'::jsonb end);

  begin
    v_convenio_id := nullif(btrim(coalesce(p_payload->>'convenioId', '')), '')::uuid;
  exception when others then
    v_convenio_id := null;
  end;

  if v_tipo_origen = 'ORDEN_TRABAJO_CONVENIO' and v_convenio_id is null then
    select cve_id into v_convenio_id
    from comun_comercio.com_convenio_entrega
    where cve_negocio = v_negocio and cve_eliminado_en is null
    order by cve_secuencial asc
    limit 1;
  end if;

  begin
    v_proforma_id := nullif(btrim(coalesce(p_payload->>'proformaId', '')), '')::uuid;
  exception when others then
    v_proforma_id := null;
  end;

  if v_proforma_id is not null and not exists (select 1 from comun_comercio.com_proforma where prf_id = v_proforma_id) then
    v_orden_taller_id := v_proforma_id;
    v_proforma_id := null;
  end if;

  v_estado := coalesce(
    nullif(btrim(coalesce(p_payload->>'estado', '')), ''),
    case
      when v_tipo_origen = 'PEDIDO_TIENDA' then 'ENTREGADO_PEDIDO_REGULAR'
      when not v_tiene_foto and coalesce((p_payload->>'soloProgramarOt')::boolean, false) then 'PROGRAMADA'
      else 'ENTREGADA_PENDIENTE_INFORME'
    end
  );

  begin
    v_fecha_serv := coalesce(nullif(btrim(p_payload->>'fechaServicio'), '')::timestamptz, now());
  exception when others then
    v_fecha_serv := now();
  end;

  begin
    v_capturado := coalesce(nullif(btrim(p_payload->>'capturadoEn'), '')::timestamptz, now());
  exception when others then
    v_capturado := now();
  end;

  begin
    v_lat := nullif(btrim(coalesce(p_payload->>'latitud', '')), '')::numeric(10,7);
    v_lng := nullif(btrim(coalesce(p_payload->>'longitud', '')), '')::numeric(10,7);
    v_prec := nullif(btrim(coalesce(p_payload->>'precisionMetros', '')), '')::numeric(8,2);
  exception when others then
    v_lat := null;
    v_lng := null;
    v_prec := null;
  end;

  if v_entrega_id is not null then
    update comun_comercio.com_entrega_evidencia
       set ent_entregado_por = coalesce(v_uid, ent_entregado_por),
           ent_entregador_nombre = coalesce(nullif(btrim(p_payload->>'entregadorNombre'), ''), v_usu_nombre, ent_entregador_nombre),
           ent_fallecido_destinatario = coalesce(nullif(btrim(p_payload->>'fallecidoDestinatario'), ''), ent_fallecido_destinatario),
           ent_fecha_servicio = coalesce(v_fecha_serv, ent_fecha_servicio),
           ent_capturado_en = v_capturado,
           ent_sincronizado_en = now(),
           ent_descripcion_servicio = coalesce(nullif(btrim(p_payload->>'descripcionServicio'), ''), ent_descripcion_servicio),
           ent_sala_servicio = coalesce(v_sala, ent_sala_servicio),
           ent_hora_solicitada = coalesce(v_hora_solicitada, ent_hora_solicitada),
           ent_ubicacion_nombre = coalesce(nullif(btrim(p_payload->>'ubicacionNombre'), ''), ent_ubicacion_nombre),
           ent_coordinador_nombre = coalesce(nullif(btrim(p_payload->>'coordinadorNombre'), ''), ent_coordinador_nombre),
           ent_recursos_utilizados = coalesce(nullif(btrim(p_payload->>'recursosUtilizados'), ''), ent_recursos_utilizados),
           ent_latitud = coalesce(v_lat, ent_latitud),
           ent_longitud = coalesce(v_lng, ent_longitud),
           ent_precision_metros = coalesce(v_prec, ent_precision_metros),
           ent_direccion_gps = coalesce(nullif(btrim(p_payload->>'direccionGps'), ''), ent_direccion_gps),
           ent_foto_url = coalesce(v_foto_url, v_foto_original_url, ent_foto_url),
           ent_mapa_url = coalesce(nullif(btrim(p_payload->>'mapaUrl'), ''), ent_mapa_url),
           ent_observaciones = coalesce(nullif(btrim(p_payload->>'observaciones'), ''), ent_observaciones),
           ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) || v_extra_json,
           ent_estado = case
             when ent_estado = 'INCLUIDA_EN_INFORME' then 'INCLUIDA_EN_INFORME'
             when v_tiene_foto or nullif(btrim(coalesce(ent_foto_url, '')), '') is not null then 'ENTREGADA_PENDIENTE_INFORME'
             else ent_estado
           end,
           ent_actualizado_en = now()
     where ent_id = v_entrega_id
       and ent_negocio = v_negocio
     returning * into v_reg;
  else
    insert into comun_comercio.com_entrega_evidencia (
      ent_uuid_cliente,
      ent_negocio,
      ent_tipo_origen,
      ent_clasificacion_pedido,
      ent_convenio_id,
      ent_proforma_id,
      ent_orden_taller_id,
      ent_entregado_por,
      ent_entregador_nombre,
      ent_fallecido_destinatario,
      ent_fecha_servicio,
      ent_capturado_en,
      ent_sincronizado_en,
      ent_descripcion_servicio,
      ent_sala_servicio,
      ent_hora_solicitada,
      ent_ubicacion_nombre,
      ent_coordinador_nombre,
      ent_recursos_utilizados,
      ent_latitud,
      ent_longitud,
      ent_precision_metros,
      ent_direccion_gps,
      ent_foto_url,
      ent_mapa_url,
      ent_factura_referencia,
      ent_documentos_adjuntos,
      ent_observaciones,
      ent_detalle_entrega,
      ent_estado
    ) values (
      v_uuid_cli,
      v_negocio,
      v_tipo_origen,
      case when v_tipo_origen = 'ORDEN_TRABAJO_CONVENIO' then 'EXEQUIALES' else null end,
      v_convenio_id,
      v_proforma_id,
      v_orden_taller_id,
      v_uid,
      coalesce(nullif(btrim(p_payload->>'entregadorNombre'), ''), v_usu_nombre, 'Por asignar'),
      v_fallecido,
      v_fecha_serv,
      v_capturado,
      now(),
      coalesce(nullif(btrim(p_payload->>'descripcionServicio'), ''), 'Set condolencias (3 arreglos)'),
      v_sala,
      v_hora_solicitada,
      coalesce(nullif(btrim(p_payload->>'ubicacionNombre'), ''), case when v_tipo_origen = 'ORDEN_TRABAJO_CONVENIO' then 'Exequiales del IESS' else '' end),
      nullif(btrim(coalesce(p_payload->>'coordinadorNombre', '')), ''),
      coalesce(nullif(btrim(p_payload->>'recursosUtilizados'), ''), 'Flores, follaje, bases y oasis'),
      v_lat,
      v_lng,
      v_prec,
      nullif(btrim(coalesce(p_payload->>'direccionGps', '')), ''),
      coalesce(v_foto_url, v_foto_original_url),
      nullif(btrim(coalesce(p_payload->>'mapaUrl', '')), ''),
      nullif(btrim(coalesce(p_payload->>'facturaReferencia', '')), ''),
      nullif(btrim(coalesce(p_payload->>'documentosAdjuntos', '')), ''),
      nullif(btrim(coalesce(p_payload->>'observaciones', '')), ''),
      v_extra_json,
      v_estado
    )
    on conflict (ent_uuid_cliente) do update set
      ent_foto_url = coalesce(excluded.ent_foto_url, comun_comercio.com_entrega_evidencia.ent_foto_url),
      ent_mapa_url = coalesce(excluded.ent_mapa_url, comun_comercio.com_entrega_evidencia.ent_mapa_url),
      ent_sala_servicio = coalesce(excluded.ent_sala_servicio, comun_comercio.com_entrega_evidencia.ent_sala_servicio),
      ent_hora_solicitada = coalesce(excluded.ent_hora_solicitada, comun_comercio.com_entrega_evidencia.ent_hora_solicitada),
      ent_latitud = coalesce(excluded.ent_latitud, comun_comercio.com_entrega_evidencia.ent_latitud),
      ent_longitud = coalesce(excluded.ent_longitud, comun_comercio.com_entrega_evidencia.ent_longitud),
      ent_direccion_gps = coalesce(excluded.ent_direccion_gps, comun_comercio.com_entrega_evidencia.ent_direccion_gps),
      ent_detalle_entrega = coalesce(comun_comercio.com_entrega_evidencia.ent_detalle_entrega, '{}'::jsonb) || excluded.ent_detalle_entrega,
      ent_estado = case
        when comun_comercio.com_entrega_evidencia.ent_estado = 'INCLUIDA_EN_INFORME' then 'INCLUIDA_EN_INFORME'
        when excluded.ent_foto_url is not null then 'ENTREGADA_PENDIENTE_INFORME'
        else comun_comercio.com_entrega_evidencia.ent_estado
      end,
      ent_sincronizado_en = now(),
      ent_actualizado_en = now()
    returning * into v_reg;

    if v_reg.ent_codigo_ot is null then
      update comun_comercio.com_entrega_evidencia
         set ent_codigo_ot = (case when v_tipo_origen = 'PEDIDO_TIENDA' then 'POD-' else 'OT-' end) || lpad(v_reg.ent_secuencial::text, 4, '0')
       where ent_id = v_reg.ent_id
       returning * into v_reg;
    end if;
  end if;

  update comun_comercio.com_orden_taller
     set ota_entrega_id = coalesce(ota_entrega_id, v_reg.ent_id),
         ota_estado_taller = case
           when v_reg.ent_estado <> 'PROGRAMADA' then 'ENTREGADO'
           else ota_estado_taller
         end,
         ota_entregado_en = case
           when v_reg.ent_estado <> 'PROGRAMADA' then coalesce(v_reg.ent_capturado_en, ota_entregado_en, now())
           else ota_entregado_en
         end,
         ota_entregado_por_nombre = coalesce(nullif(btrim(v_reg.ent_entregador_nombre), 'Por asignar'), ota_entregado_por_nombre),
         ota_evidencia_foto_url = coalesce(v_reg.ent_foto_url, ota_evidencia_foto_url),
         ota_evidencia_mapa_url = coalesce(v_reg.ent_mapa_url, ota_evidencia_mapa_url),
         ota_evidencia_latitud = coalesce(v_reg.ent_latitud, ota_evidencia_latitud),
         ota_evidencia_longitud = coalesce(v_reg.ent_longitud, ota_evidencia_longitud),
         ota_evidencia_direccion_gps = coalesce(v_reg.ent_direccion_gps, ota_evidencia_direccion_gps),
         ota_sala_servicio = coalesce(v_reg.ent_sala_servicio, ota_sala_servicio),
         ota_hora_especifica = coalesce(v_reg.ent_hora_solicitada, ota_hora_especifica),
         ota_destinatario_fallecido = coalesce(nullif(v_reg.ent_fallecido_destinatario, ''), ota_destinatario_fallecido),
         ota_cliente_solicita = coalesce(nullif(v_reg.ent_coordinador_nombre, ''), ota_cliente_solicita),
         ota_ubicacion_entrega = coalesce(nullif(btrim(v_reg.ent_ubicacion_nombre), ''), ota_ubicacion_entrega),
         ota_actualizado_en = now()
   where ota_negocio = v_negocio
     and ota_eliminado_en is null
     and (
       ota_entrega_id = v_reg.ent_id
       or (v_reg.ent_orden_taller_id is not null and ota_id = v_reg.ent_orden_taller_id)
       or (v_proforma_id is not null and ota_proforma_id = v_proforma_id)
       or (v_orden_taller_id is not null and ota_id = v_orden_taller_id)
     );

  get diagnostics v_filas_ota = row_count;

  if v_filas_ota = 0 and v_tipo_origen = 'ORDEN_TRABAJO_CONVENIO' then
    insert into comun_comercio.com_orden_taller (
      ota_negocio,
      ota_codigo,
      ota_origen_tipo,
      ota_clasificacion_pedido,
      ota_entrega_id,
      ota_estado_taller,
      ota_estado_pago,
      ota_metodo_pago,
      ota_fecha_pedido,
      ota_fecha_entrega,
      ota_fecha_elaboracion,
      ota_hora_especifica,
      ota_producto_resumen,
      ota_items,
      ota_cliente_solicita,
      ota_destinatario_fallecido,
      ota_sala_servicio,
      ota_ubicacion_entrega,
      ota_tarjeta_token,
      ota_tarjeta_tipo,
      ota_observaciones,
      ota_enviado_taller_en,
      ota_entregado_en,
      ota_entregado_por_nombre,
      ota_evidencia_foto_url,
      ota_evidencia_mapa_url,
      ota_evidencia_latitud,
      ota_evidencia_longitud,
      ota_evidencia_direccion_gps
    ) values (
      v_negocio,
      coalesce(v_reg.ent_codigo_ot, 'OT-' || lpad(v_reg.ent_secuencial::text, 4, '0')),
      'EXEQUIALES_LLAMADA',
      'EXEQUIALES',
      v_reg.ent_id,
      case when v_reg.ent_estado = 'PROGRAMADA' then 'ENVIADO_TALLER' else 'ENTREGADO' end,
      'CONVENIO_IESS',
      'convenio',
      v_reg.ent_creado_en,
      (v_reg.ent_fecha_servicio at time zone 'America/Guayaquil')::date,
      (v_reg.ent_fecha_servicio at time zone 'America/Guayaquil')::date,
      coalesce(v_reg.ent_hora_solicitada, to_char(v_reg.ent_fecha_servicio at time zone 'America/Guayaquil', 'HH24:MI')),
      coalesce(v_reg.ent_descripcion_servicio, 'Set condolencias (3 arreglos)'),
      jsonb_build_array(jsonb_build_object(
        'descripcion', coalesce(v_reg.ent_descripcion_servicio, 'Set condolencias (3 arreglos)'),
        'cantidad', 1
      )),
      coalesce(nullif(btrim(v_reg.ent_coordinador_nombre), ''), 'Exequiales IESS'),
      coalesce(v_reg.ent_fallecido_destinatario, ''),
      v_reg.ent_sala_servicio,
      coalesce(nullif(btrim(v_reg.ent_ubicacion_nombre), ''), 'Exequiales del IESS'),
      substr(replace(gen_random_uuid()::text, '-', ''), 1, 18),
      'CONDOLENCIAS_PLANA',
      v_reg.ent_observaciones,
      v_reg.ent_creado_en,
      case when v_reg.ent_estado <> 'PROGRAMADA' then v_reg.ent_capturado_en else null end,
      nullif(btrim(v_reg.ent_entregador_nombre), 'Por asignar'),
      v_reg.ent_foto_url,
      v_reg.ent_mapa_url,
      v_reg.ent_latitud,
      v_reg.ent_longitud,
      v_reg.ent_direccion_gps
    )
    on conflict do nothing
    returning ota_id into v_nueva_ota_id;

    if v_nueva_ota_id is not null then
      update comun_comercio.com_entrega_evidencia
         set ent_orden_taller_id = v_nueva_ota_id
       where ent_id = v_reg.ent_id;
    end if;
  end if;

  if v_proforma_id is not null and v_reg.ent_estado <> 'PROGRAMADA' then
    update comun_comercio.com_proforma
       set prf_estado = 'ENTREGADO',
           prf_detalle_proforma = coalesce(prf_detalle_proforma, '{}'::jsonb) || jsonb_build_object(
             'entrega_confirmada', true,
             'entrega_evidencia_id', v_reg.ent_id,
             'entrega_foto_url', v_reg.ent_foto_url,
             'entrega_mapa_url', v_reg.ent_mapa_url,
             'entrega_latitud', v_reg.ent_latitud,
             'entrega_longitud', v_reg.ent_longitud,
             'entrega_direccion_gps', v_reg.ent_direccion_gps,
             'entrega_entregador_nombre', v_reg.ent_entregador_nombre,
             'entrega_capturado_en', v_reg.ent_capturado_en,
             'estado_taller', 'ENTREGADO'
           ),
           prf_actualizado_en = now()
     where prf_id = v_proforma_id
       and lower(prf_negocio) = v_negocio;
  end if;

  return jsonb_build_object(
    'ok', true,
    'entregaId', v_reg.ent_id,
    'codigoOt', v_reg.ent_codigo_ot,
    'fotoUrl', v_reg.ent_foto_url,
    'estado', v_reg.ent_estado
  );
end;
$$;

grant execute on function comun_comercio.com_fn_registrar_o_sincronizar_entrega(text, jsonb) to authenticated, service_role;

-- 4. Actualizar entrega/evidencia: galería múltiple, confirmación operador y transición automática a ENTREGADO si hay foto
create or replace function comun_comercio.com_fn_actualizar_entrega_evidencia(
  p_negocio text,
  p_entrega_id uuid,
  p_cambios jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_sala text := nullif(btrim(coalesce(p_cambios->>'salaServicio', '')), '');
  v_reg comun_comercio.com_entrega_evidencia;
  v_detalle_patch jsonb := '{}'::jsonb;
  v_foto_final text;
  v_tiene_foto_final boolean;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Solo administración u operaciones pueden editar registros antes del informe.');
  end if;

  if v_sala is not null then
    v_detalle_patch := v_detalle_patch || jsonb_build_object('sala_servicio', v_sala);
  end if;
  if p_cambios ? 'fotoOriginalUrl' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'foto_original_url', nullif(btrim(coalesce(p_cambios->>'fotoOriginalUrl', '')), '')
    );
  end if;
  if p_cambios ? 'imagenesEvidencia' and jsonb_typeof(p_cambios->'imagenesEvidencia') = 'array' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object('imagenes_evidencia', p_cambios->'imagenesEvidencia');
  end if;
  if p_cambios ? 'confirmadoOperador' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'confirmado_operador', coalesce((p_cambios->>'confirmadoOperador')::boolean, false)
    );
  end if;
  if p_cambios ? 'confirmadoEn' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'confirmado_en', nullif(btrim(coalesce(p_cambios->>'confirmadoEn', '')), '')
    );
  end if;
  if p_cambios ? 'confirmadoPorNombre' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'confirmado_por_nombre', nullif(btrim(coalesce(p_cambios->>'confirmadoPorNombre', '')), '')
    );
  end if;

  update comun_comercio.com_entrega_evidencia
     set ent_fallecido_destinatario = coalesce(nullif(btrim(p_cambios->>'fallecidoDestinatario'), ''), ent_fallecido_destinatario),
         ent_fecha_servicio = coalesce(nullif(btrim(p_cambios->>'fechaServicio'), '')::timestamptz, ent_fecha_servicio),
         ent_descripcion_servicio = coalesce(nullif(btrim(p_cambios->>'descripcionServicio'), ''), ent_descripcion_servicio),
         ent_sala_servicio = case when p_cambios ? 'salaServicio' then v_sala else ent_sala_servicio end,
         ent_hora_solicitada = case
           when p_cambios ? 'horaSolicitada' then nullif(btrim(coalesce(p_cambios->>'horaSolicitada', '')), '')
           else ent_hora_solicitada
         end,
         ent_ubicacion_nombre = coalesce(p_cambios->>'ubicacionNombre', ent_ubicacion_nombre),
         ent_coordinador_nombre = coalesce(p_cambios->>'coordinadorNombre', ent_coordinador_nombre),
         ent_recursos_utilizados = coalesce(nullif(btrim(p_cambios->>'recursosUtilizados'), ''), ent_recursos_utilizados),
         ent_entregador_nombre = coalesce(nullif(btrim(p_cambios->>'entregadorNombre'), ''), ent_entregador_nombre),
         ent_factura_referencia = coalesce(p_cambios->>'facturaReferencia', ent_factura_referencia),
         ent_documentos_adjuntos = coalesce(p_cambios->>'documentosAdjuntos', ent_documentos_adjuntos),
         ent_observaciones = case
           when p_cambios ? 'observaciones' then nullif(btrim(coalesce(p_cambios->>'observaciones', '')), '')
           else ent_observaciones
         end,
         ent_foto_url = case
           when p_cambios ? 'fotoUrl' then nullif(btrim(coalesce(p_cambios->>'fotoUrl', '')), '')
           else ent_foto_url
         end,
         ent_mapa_url = coalesce(nullif(btrim(p_cambios->>'mapaUrl'), ''), ent_mapa_url),
         ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) || v_detalle_patch,
         ent_estado = case
           when coalesce((p_cambios->>'anular')::boolean, false) then 'ANULADA'
           when ent_estado = 'PROGRAMADA' and (
             nullif(btrim(coalesce(
               case when p_cambios ? 'fotoUrl' then p_cambios->>'fotoUrl' else ent_foto_url end,
               ''
             )), '') is not null
             or nullif(btrim(coalesce(
               case when p_cambios ? 'fotoOriginalUrl' then p_cambios->>'fotoOriginalUrl' else ent_detalle_entrega->>'foto_original_url' end,
               ''
             )), '') is not null
             or (
               p_cambios ? 'imagenesEvidencia'
               and jsonb_typeof(p_cambios->'imagenesEvidencia') = 'array'
               and jsonb_array_length(p_cambios->'imagenesEvidencia') > 0
             )
           ) then 'ENTREGADA_PENDIENTE_INFORME'
           else ent_estado
         end,
         ent_actualizado_en = now()
   where ent_id = p_entrega_id
     and ent_negocio = v_negocio
   returning * into v_reg;

  if v_reg.ent_id is not null then
    v_foto_final := nullif(btrim(coalesce(v_reg.ent_foto_url, v_reg.ent_detalle_entrega->>'foto_original_url', '')), '');
    v_tiene_foto_final := v_foto_final is not null or coalesce(jsonb_array_length(v_reg.ent_detalle_entrega->'imagenes_evidencia'), 0) > 0;

    update comun_comercio.com_orden_taller
       set ota_destinatario_fallecido = coalesce(nullif(btrim(v_reg.ent_fallecido_destinatario), ''), ota_destinatario_fallecido),
           ota_producto_resumen = coalesce(nullif(btrim(v_reg.ent_descripcion_servicio), ''), ota_producto_resumen),
           ota_sala_servicio = v_reg.ent_sala_servicio,
           ota_hora_especifica = coalesce(v_reg.ent_hora_solicitada, ota_hora_especifica),
           ota_cliente_solicita = coalesce(nullif(btrim(v_reg.ent_coordinador_nombre), ''), ota_cliente_solicita),
           ota_ubicacion_entrega = coalesce(nullif(btrim(v_reg.ent_ubicacion_nombre), ''), ota_ubicacion_entrega),
           ota_evidencia_foto_url = v_foto_final,
           ota_evidencia_mapa_url = coalesce(v_reg.ent_mapa_url, ota_evidencia_mapa_url),
           ota_entregado_por_nombre = coalesce(nullif(btrim(v_reg.ent_entregador_nombre), 'Por asignar'), ota_entregado_por_nombre),
           ota_estado_taller = case
             when v_reg.ent_estado = 'ANULADA' then 'ANULADO'
             when v_reg.ent_estado <> 'PROGRAMADA' or v_tiene_foto_final then 'ENTREGADO'
             else ota_estado_taller
           end,
           ota_entregado_en = case
             when (v_reg.ent_estado <> 'PROGRAMADA' or v_tiene_foto_final) and ota_entregado_en is null then now()
             else ota_entregado_en
           end,
           ota_actualizado_en = now()
     where ota_negocio = v_negocio
       and (ota_entrega_id = v_reg.ent_id or ota_id = v_reg.ent_orden_taller_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'estado', coalesce(v_reg.ent_estado, '')
  );
end;
$$;

grant execute on function comun_comercio.com_fn_actualizar_entrega_evidencia(text, uuid, jsonb) to authenticated, service_role;

-- 5. Saneamiento de órdenes existentes que ya tenían foto pero permanecían en estado PROGRAMADA
update comun_comercio.com_entrega_evidencia
   set ent_estado = 'ENTREGADA_PENDIENTE_INFORME',
       ent_actualizado_en = now()
 where ent_estado = 'PROGRAMADA'
   and ent_eliminado_en is null
   and nullif(btrim(coalesce(ent_foto_url, ent_detalle_entrega->>'foto_original_url', '')), '') is not null;

update comun_comercio.com_orden_taller ot
   set ota_estado_taller = 'ENTREGADO',
       ota_entregado_en = coalesce(ot.ota_entregado_en, e.ent_capturado_en, now()),
       ota_evidencia_foto_url = coalesce(ot.ota_evidencia_foto_url, e.ent_foto_url),
       ota_actualizado_en = now()
  from comun_comercio.com_entrega_evidencia e
 where ot.ota_entrega_id = e.ent_id
   and ot.ota_eliminado_en is null
   and e.ent_eliminado_en is null
   and e.ent_estado <> 'PROGRAMADA'
   and e.ent_estado <> 'ANULADA'
   and ot.ota_estado_taller not in ('ENTREGADO', 'ANULADO');

notify pgrst, 'reload schema';
