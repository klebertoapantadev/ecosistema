-- ==============================================================================
-- CUENTAS POR COBRAR: EDICIÓN, ELIMINACIÓN SEGURA Y FECHA DE PAGO EN ABONOS
-- 1) Permitir 'CONDOLENCIAS' en com_fn_registrar_cargo_retroactivo_credito
-- 2) Actualizar siempre ota_pagado_en (con la fecha real del pago) en com_fn_registrar_abono_cuenta_cobrar
-- 3) RPC com_fn_actualizar_cuenta_cobrar (fecha entrega, valor, servicio, detalle, observaciones)
-- 4) RPC com_fn_eliminar_cuenta_cobrar (borrado lógico seguro si no tiene pagos aplicados)
-- ==============================================================================

-- 1. Cargo retroactivo con soporte para CONDOLENCIAS
create or replace function comun_comercio.com_fn_registrar_cargo_retroactivo_credito(
  p_negocio text,
  p_cliente_id uuid,
  p_fecha_entrega date,
  p_monto_usd numeric,
  p_producto_resumen text,
  p_clasificacion_pedido text default 'DOMICILIO',
  p_observaciones text default null
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_autorizado boolean := false;
  v_cliente record;
  v_nombre_usuario text;
  v_prefijo text;
  v_codigo text;
  v_clasificacion text := upper(trim(coalesce(p_clasificacion_pedido, 'DOMICILIO')));
  v_resumen text := coalesce(nullif(trim(coalesce(p_producto_resumen, '')), ''), 'Arreglo floral a crédito (regularización)');
  v_orden_id uuid;
  v_entregado_en timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  if p_fecha_entrega is null then
    return jsonb_build_object('ok', false, 'error', 'La fecha de entrega es obligatoria.');
  end if;

  if p_monto_usd is null or p_monto_usd <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El valor del cargo debe ser mayor a $0.00.');
  end if;

  if v_clasificacion not in ('DOMICILIO', 'LOCAL', 'CONDOLENCIAS', 'EXEQUIALES', 'EVENTOS', 'MOBILIARIO') then
    v_clasificacion := 'DOMICILIO';
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Operadores o Administradores pueden registrar cargos retroactivos a crédito.');
  end if;

  select cli_id, cli_nombre, cli_telefono, cli_tiene_credito, cli_etiqueta_credito
    into v_cliente
  from comun_comercio.com_cliente
  where cli_id = p_cliente_id
    and cli_negocio = v_negocio
    and cli_eliminado_en is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Cliente no encontrado.');
  end if;

  if not coalesce(v_cliente.cli_tiene_credito, false) then
    return jsonb_build_object('ok', false, 'error', 'El cliente seleccionado no tiene crédito habilitado.');
  end if;

  select nullif(trim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), '')
    into v_nombre_usuario
  from comun_seguridad.seg_usuario u
  where u.usu_id = v_uid;

  v_prefijo := case
    when v_negocio = 'tinkay' then 'TNK'
    when v_negocio = 'margaritas' then 'MRG'
    else upper(left(v_negocio, 3))
  end;

  v_codigo := v_prefijo || '-CRD-' || to_char(p_fecha_entrega, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
  v_entregado_en := ((p_fecha_entrega::text || ' 12:00:00')::timestamp at time zone 'America/Guayaquil');

  insert into comun_comercio.com_orden_taller (
    ota_negocio,
    ota_codigo,
    ota_origen_tipo,
    ota_estado_taller,
    ota_estado_pago,
    ota_metodo_pago,
    ota_fecha_pedido,
    ota_fecha_entrega,
    ota_producto_resumen,
    ota_items,
    ota_cliente_id,
    ota_cliente_solicita,
    ota_cliente_telefono,
    ota_destinatario_fallecido,
    ota_observaciones,
    ota_total_usd,
    ota_monto_pagado_usd,
    ota_enviado_por,
    ota_enviado_nombre,
    ota_entregado_en,
    ota_clasificacion_pedido,
    ota_detalle_orden
  )
  values (
    v_negocio,
    v_codigo,
    'MANUAL_ADMIN',
    'ENTREGADO',
    'CREDITO_PENDIENTE',
    'CREDITO',
    v_entregado_en,
    p_fecha_entrega,
    v_resumen,
    jsonb_build_array(
      jsonb_build_object(
        'nombre', v_resumen,
        'cantidad', 1,
        'precioUnitario', round(p_monto_usd, 2)
      )
    ),
    v_cliente.cli_id,
    coalesce(nullif(trim(v_cliente.cli_nombre), ''), 'Cliente Crédito'),
    v_cliente.cli_telefono,
    '',
    nullif(trim(coalesce(p_observaciones, '')), ''),
    round(p_monto_usd, 2),
    0.00,
    v_uid,
    coalesce(v_nombre_usuario, 'Staff'),
    v_entregado_en,
    v_clasificacion,
    jsonb_build_object(
      'cargo_retroactivo', true,
      'es_cliente_credito', true,
      'etiqueta_credito', coalesce(v_cliente.cli_etiqueta_credito, 'VIP'),
      'registrado_por', v_uid::text,
      'registrado_por_nombre', coalesce(v_nombre_usuario, 'Staff'),
      'observaciones', nullif(trim(coalesce(p_observaciones, '')), '')
    )
  )
  returning ota_id into v_orden_id;

  return jsonb_build_object(
    'ok', true,
    'ordenId', v_orden_id,
    'codigo', v_codigo
  );
end;
$$;

-- 2. Actualizar siempre ota_pagado_en con la fecha del pago (incluso en abonos parciales)
create or replace function comun_comercio.com_fn_registrar_abono_cuenta_cobrar(
  p_negocio text,
  p_tipo_deudor text,
  p_cliente_id uuid,
  p_convenio_codigo text,
  p_deudor_nombre text,
  p_fecha_pago date,
  p_monto_total numeric,
  p_metodo_pago text,
  p_banco_origen text default null,
  p_numero_comprobante text default null,
  p_comprobante_url text default null,
  p_observaciones text default null,
  p_aplicaciones jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_tipo_deudor text := upper(trim(coalesce(p_tipo_deudor, 'CLIENTE_CREDITO')));
  v_autorizado boolean := false;
  v_nombre_usuario text;
  v_abono_id uuid;
  v_suma_aplicada numeric(12,2) := 0.00;
  v_elem jsonb;
  v_item_tipo text;
  v_item_id uuid;
  v_item_monto numeric(12,2);
  v_orden record;
  v_entrega record;
  v_nuevo_pagado numeric(12,2);
  v_nuevo_estado text;
  v_es_pago_total boolean;
  v_aplicaciones_registradas integer := 0;
  v_fecha_pago_ts timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  if v_tipo_deudor not in ('CLIENTE_CREDITO', 'CONVENIO_EXEQUIALES') then
    return jsonb_build_object('ok', false, 'error', 'Tipo de deudor inválido.');
  end if;

  if p_fecha_pago is null then
    return jsonb_build_object('ok', false, 'error', 'La fecha de pago es obligatoria.');
  end if;

  if p_monto_total is null or p_monto_total <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El monto del cobro debe ser mayor a $0.00.');
  end if;

  if p_aplicaciones is null or jsonb_typeof(p_aplicaciones) <> 'array' or jsonb_array_length(p_aplicaciones) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Debe seleccionar al menos un ítem pendiente para aplicar el cobro.');
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Administradores o SuperAdmins pueden registrar cobros de Cuentas por Cobrar.');
  end if;

  select nullif(trim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), '')
    into v_nombre_usuario
  from comun_seguridad.seg_usuario u
  where u.usu_id = v_uid;

  for v_elem in select * from jsonb_array_elements(p_aplicaciones) loop
    v_item_monto := round(coalesce((v_elem->>'monto')::numeric, 0), 2);
    if v_item_monto <= 0 then
      return jsonb_build_object('ok', false, 'error', 'Cada aplicación debe tener un monto mayor a $0.00.');
    end if;
    v_suma_aplicada := v_suma_aplicada + v_item_monto;
  end loop;

  if v_suma_aplicada > round(p_monto_total, 2) + 0.01 then
    return jsonb_build_object('ok', false, 'error', 'La suma aplicada ($' || v_suma_aplicada || ') supera el monto del cobro ($' || round(p_monto_total, 2) || ').');
  end if;

  v_fecha_pago_ts := ((p_fecha_pago::text || ' 12:00:00')::timestamp at time zone 'America/Guayaquil');

  insert into comun_comercio.com_cuenta_cobrar_abono (
    cca_negocio,
    cca_tipo_deudor,
    cca_cliente_id,
    cca_convenio_codigo,
    cca_deudor_nombre,
    cca_fecha_pago,
    cca_monto_total,
    cca_monto_aplicado,
    cca_metodo_pago,
    cca_banco_origen,
    cca_numero_comprobante,
    cca_comprobante_url,
    cca_observaciones,
    cca_registrado_por,
    cca_registrado_por_nombre,
    cca_detalle_abono
  )
  values (
    v_negocio,
    v_tipo_deudor,
    p_cliente_id,
    nullif(trim(coalesce(p_convenio_codigo, '')), ''),
    coalesce(nullif(trim(coalesce(p_deudor_nombre, '')), ''), 'Deudor'),
    p_fecha_pago,
    round(p_monto_total, 2),
    v_suma_aplicada,
    upper(coalesce(nullif(trim(coalesce(p_metodo_pago, '')), ''), 'TRANSFERENCIA')),
    nullif(trim(coalesce(p_banco_origen, '')), ''),
    nullif(trim(coalesce(p_numero_comprobante, '')), ''),
    nullif(trim(coalesce(p_comprobante_url, '')), ''),
    nullif(trim(coalesce(p_observaciones, '')), ''),
    v_uid,
    coalesce(v_nombre_usuario, 'Administrador'),
    jsonb_build_object(
      'cantidad_items', jsonb_array_length(p_aplicaciones),
      'sobrante_no_aplicado', greatest(0, round(p_monto_total, 2) - v_suma_aplicada)
    )
  )
  returning cca_id into v_abono_id;

  for v_elem in select * from jsonb_array_elements(p_aplicaciones) loop
    v_item_tipo := upper(trim(coalesce(v_elem->>'tipo', '')));
    v_item_id := (v_elem->>'id')::uuid;
    v_item_monto := round(coalesce((v_elem->>'monto')::numeric, 0), 2);

    if v_item_tipo = 'ORDEN_TALLER' then
      select ota_id, ota_codigo, ota_total_usd, ota_monto_pagado_usd, ota_estado_pago, ota_detalle_orden
        into v_orden
      from comun_comercio.com_orden_taller
      where ota_id = v_item_id
        and ota_negocio = v_negocio
        and ota_eliminado_en is null
      for update;

      if not found then
        raise exception 'Orden de taller % no encontrada en %', v_item_id, v_negocio;
      end if;

      v_nuevo_pagado := round(coalesce(v_orden.ota_monto_pagado_usd, 0) + v_item_monto, 2);
      if v_nuevo_pagado > coalesce(v_orden.ota_total_usd, 0) + 0.01 then
        raise exception 'El monto aplicado a % supera su saldo total ($%)', v_orden.ota_codigo, v_orden.ota_total_usd;
      end if;

      v_es_pago_total := (v_nuevo_pagado >= coalesce(v_orden.ota_total_usd, 0) - 0.005);
      v_nuevo_estado := case when v_es_pago_total then 'PAGADO' else 'CREDITO_PARCIAL' end;

      update comun_comercio.com_orden_taller
      set
        ota_monto_pagado_usd = least(coalesce(ota_total_usd, v_nuevo_pagado), v_nuevo_pagado),
        ota_estado_pago = v_nuevo_estado,
        ota_pagado_en = v_fecha_pago_ts,
        ota_actualizado_en = now(),
        ota_detalle_orden = coalesce(ota_detalle_orden, '{}'::jsonb) || jsonb_build_object(
          'ultimo_abono_cxc_id', v_abono_id::text,
          'ultimo_pago_cxc_fecha', p_fecha_pago::text,
          'ultimo_pago_cxc_metodo', upper(coalesce(nullif(trim(coalesce(p_metodo_pago, '')), ''), 'TRANSFERENCIA')),
          'ultimo_pago_cxc_comprobante', nullif(trim(coalesce(p_numero_comprobante, '')), '')
        )
      where ota_id = v_orden.ota_id;

      insert into comun_comercio.com_cuenta_cobrar_aplicacion (
        cap_negocio,
        cap_abono_id,
        cap_tipo_origen,
        cap_orden_taller_id,
        cap_monto_aplicado,
        cap_detalle_aplicacion
      )
      values (
        v_negocio,
        v_abono_id,
        'ORDEN_TALLER',
        v_orden.ota_id,
        v_item_monto,
        jsonb_build_object('codigo', v_orden.ota_codigo, 'pago_total', v_es_pago_total)
      );

      v_aplicaciones_registradas := v_aplicaciones_registradas + 1;

    elsif v_item_tipo = 'ENTREGA_EXEQUIAL' then
      select ent_id, ent_codigo_ot, ent_detalle_entrega, ent_factura_referencia
        into v_entrega
      from comun_comercio.com_entrega_evidencia
      where ent_id = v_item_id
        and ent_negocio = v_negocio
        and ent_eliminado_en is null
      for update;

      if not found then
        raise exception 'Entrega exequial % no encontrada en %', v_item_id, v_negocio;
      end if;

      update comun_comercio.com_entrega_evidencia
      set
        ent_factura_referencia = coalesce(nullif(trim(coalesce(p_numero_comprobante, '')), ''), ent_factura_referencia),
        ent_actualizado_en = now(),
        ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) || jsonb_build_object(
          'pagado', true,
          'fecha_pago', p_fecha_pago::text,
          'abono_cxc_id', v_abono_id::text,
          'metodo_pago_cxc', upper(coalesce(nullif(trim(coalesce(p_metodo_pago, '')), ''), 'TRANSFERENCIA')),
          'comprobante_pago_cxc', nullif(trim(coalesce(p_numero_comprobante, '')), '')
        )
      where ent_id = v_entrega.ent_id;

      insert into comun_comercio.com_cuenta_cobrar_aplicacion (
        cap_negocio,
        cap_abono_id,
        cap_tipo_origen,
        cap_entrega_id,
        cap_monto_aplicado,
        cap_detalle_aplicacion
      )
      values (
        v_negocio,
        v_abono_id,
        'ENTREGA_EXEQUIAL',
        v_entrega.ent_id,
        v_item_monto,
        jsonb_build_object('codigo', v_entrega.ent_codigo_ot, 'pago_total', true)
      );

      v_aplicaciones_registradas := v_aplicaciones_registradas + 1;
    else
      raise exception 'Tipo de aplicación inválido: %', v_item_tipo;
    end if;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'abonoId', v_abono_id,
    'aplicaciones', v_aplicaciones_registradas,
    'montoAplicado', v_suma_aplicada
  );
end;
$$;

-- 3. RPC: Actualizar cuenta por cobrar (fecha de entrega, monto, servicio, detalle y observaciones)
create or replace function comun_comercio.com_fn_actualizar_cuenta_cobrar(
  p_negocio text,
  p_orden_id uuid,
  p_fecha_entrega date,
  p_monto_usd numeric,
  p_producto_resumen text,
  p_clasificacion_pedido text default 'DOMICILIO',
  p_observaciones text default null
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_autorizado boolean := false;
  v_orden record;
  v_monto numeric(12,2);
  v_pagado numeric(12,2);
  v_nuevo_estado text;
  v_clasificacion text := upper(trim(coalesce(p_clasificacion_pedido, 'DOMICILIO')));
  v_resumen text := trim(coalesce(p_producto_resumen, ''));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  if p_fecha_entrega is null then
    return jsonb_build_object('ok', false, 'error', 'La fecha de entrega es obligatoria.');
  end if;

  if p_monto_usd is null or p_monto_usd <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El valor debe ser mayor a $0.00.');
  end if;

  if v_resumen = '' then
    return jsonb_build_object('ok', false, 'error', 'El detalle del arreglo o servicio es obligatorio.');
  end if;

  if v_clasificacion not in ('DOMICILIO', 'LOCAL', 'CONDOLENCIAS', 'EXEQUIALES', 'EVENTOS', 'MOBILIARIO') then
    v_clasificacion := 'DOMICILIO';
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Operadores o Administradores pueden editar Cuentas por Cobrar.');
  end if;

  select ota_id, ota_codigo, ota_monto_pagado_usd, ota_detalle_orden, ota_items
    into v_orden
  from comun_comercio.com_orden_taller
  where ota_id = p_orden_id
    and ota_negocio = v_negocio
    and ota_eliminado_en is null
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Cuenta por cobrar no encontrada.');
  end if;

  v_monto := round(p_monto_usd, 2);
  v_pagado := round(coalesce(v_orden.ota_monto_pagado_usd, 0), 2);

  if v_monto < v_pagado - 0.005 then
    return jsonb_build_object(
      'ok', false,
      'error', 'El nuevo valor ($' || v_monto || ') no puede ser menor al monto ya abonado ($' || v_pagado || ').'
    );
  end if;

  v_nuevo_estado := case
    when v_pagado >= v_monto - 0.005 then 'PAGADO'
    when v_pagado > 0.005 then 'CREDITO_PARCIAL'
    else 'CREDITO_PENDIENTE'
  end;

  update comun_comercio.com_orden_taller
  set
    ota_fecha_entrega = p_fecha_entrega,
    ota_total_usd = v_monto,
    ota_estado_pago = v_nuevo_estado,
    ota_producto_resumen = v_resumen,
    ota_clasificacion_pedido = v_clasificacion,
    ota_observaciones = nullif(trim(coalesce(p_observaciones, '')), ''),
    ota_items = case
      when coalesce(v_orden.ota_detalle_orden->>'cargo_retroactivo', '') = 'true' then
        jsonb_build_array(
          jsonb_build_object(
            'nombre', v_resumen,
            'cantidad', 1,
            'precioUnitario', v_monto
          )
        )
      else v_orden.ota_items
    end,
    ota_actualizado_en = now(),
    ota_detalle_orden = coalesce(ota_detalle_orden, '{}'::jsonb) || jsonb_build_object(
      'editado_cxc_por', v_uid::text,
      'editado_cxc_en', now()
    )
  where ota_id = v_orden.ota_id;

  return jsonb_build_object(
    'ok', true,
    'ordenId', v_orden.ota_id,
    'codigo', v_orden.ota_codigo,
    'estadoPago', v_nuevo_estado
  );
end;
$$;

revoke all on function comun_comercio.com_fn_actualizar_cuenta_cobrar(text, uuid, date, numeric, text, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_actualizar_cuenta_cobrar(text, uuid, date, numeric, text, text, text) to authenticated, service_role;

-- 4. RPC: Eliminar cuenta por cobrar (borrado lógico, bloqueado si ya tiene abonos aplicados)
create or replace function comun_comercio.com_fn_eliminar_cuenta_cobrar(
  p_negocio text,
  p_orden_id uuid,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_autorizado boolean := false;
  v_orden record;
  v_tiene_abonos boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = v_negocio
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'Solo Operadores o Administradores pueden eliminar Cuentas por Cobrar.');
  end if;

  select ota_id, ota_codigo, ota_monto_pagado_usd
    into v_orden
  from comun_comercio.com_orden_taller
  where ota_id = p_orden_id
    and ota_negocio = v_negocio
    and ota_eliminado_en is null
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Cuenta por cobrar no encontrada o ya eliminada.');
  end if;

  select exists (
    select 1 from comun_comercio.com_cuenta_cobrar_aplicacion
    where cap_orden_taller_id = p_orden_id
      and cap_eliminado_en is null
  ) into v_tiene_abonos;

  if coalesce(v_orden.ota_monto_pagado_usd, 0) > 0.005 or v_tiene_abonos then
    return jsonb_build_object(
      'ok', false,
      'error', 'Esta cuenta por cobrar ya tiene abonos registrados y no puede eliminarse.'
    );
  end if;

  update comun_comercio.com_orden_taller
  set
    ota_eliminado_en = now(),
    ota_estado_taller = 'ANULADO',
    ota_actualizado_en = now(),
    ota_detalle_orden = coalesce(ota_detalle_orden, '{}'::jsonb) || jsonb_build_object(
      'eliminado_cxc_por', v_uid::text,
      'eliminado_cxc_en', now(),
      'eliminado_cxc_motivo', nullif(trim(coalesce(p_motivo, '')), '')
    )
  where ota_id = v_orden.ota_id;

  return jsonb_build_object(
    'ok', true,
    'ordenId', v_orden.ota_id,
    'codigo', v_orden.ota_codigo
  );
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_cuenta_cobrar(text, uuid, text) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_cuenta_cobrar(text, uuid, text) to authenticated, service_role;
