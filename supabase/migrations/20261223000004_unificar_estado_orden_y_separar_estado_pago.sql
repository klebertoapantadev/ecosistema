-- ============================================================================
-- Migración: 20261223000004_unificar_estado_orden_y_separar_estado_pago.sql
-- Propósito:
--   Unificar el Estado de la Orden en un solo flujo cronológico limpio
--   (0. Nuevo / Reserva -> 1. En Taller -> 2. Listo en Taller -> 3. En Ruta
--    -> 4. Entregado -> 5. Confirmado -> 6. Cerrado -> Cancelado)
--   y mantener `ota_estado_pago` estrictamente como Estado del Pago
--   (PAGADO / PENDIENTE_PAGO / CREDITO / CONVENIO_IESS), sin sobrescribirlo
--   cuando cambia el estado operativo de la orden.
-- ============================================================================

create or replace function comun_comercio.com_fn_actualizar_estado_pedido_tienda(
  p_negocio text,
  p_pedido_id uuid,
  p_nuevo_estado text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_negocio text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_rol_actor text := comun_seguridad.seg_fn_obtener_rol_operativo_negocio(v_negocio);
  v_estado text := upper(btrim(coalesce(p_nuevo_estado, '')));
  v_actor_nombre text;
  v_prf record;
  v_det jsonb;
  v_prefijo text;
  v_codigo text;
  v_estado_anterior text;
  v_visible_taller boolean := true;
  v_estado_taller_sync text := null;
  v_repartidor_id uuid := null;
  v_ahora timestamptz := now();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Debes iniciar sesión.');
  end if;

  if v_rol_actor not in ('SUPERADMIN', 'ADMINISTRADOR', 'OPERADOR', 'VENTAS', 'TALLER') then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para actualizar el estado de pedidos.');
  end if;

  if v_estado !~ '^[A-Z0-9_]{2,48}$' then
    return jsonb_build_object('ok', false, 'error', 'Código de estado de pedido no válido: ' || v_estado);
  end if;

  select *
    into v_prf
    from comun_comercio.com_proforma p
   where p.prf_id = p_pedido_id
     and comun_seguridad.seg_fn_normalizar_negocio(p.prf_negocio) = v_negocio
     and p.prf_eliminado_en is null
   for update;

  if v_prf.prf_id is null then
    return jsonb_build_object('ok', false, 'error', 'Pedido no encontrado en este negocio.');
  end if;

  select coalesce(
    nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''),
    split_part(coalesce(u.usu_correo, ''), '@', 1),
    'Equipo'
  )
    into v_actor_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  v_det := coalesce(v_prf.prf_detalle_proforma, '{}'::jsonb);
  v_estado_anterior := upper(coalesce(v_prf.prf_estado, v_det->>'estado', 'NUEVO_POR_CONFIRMAR'));

  v_prefijo := case v_negocio
    when 'tinkay' then 'TNK'
    when 'margaritas' then 'MRG'
    when 'fastfix' then 'FFH'
    else 'TRQ'
  end;

  v_codigo := coalesce(
    nullif(btrim(coalesce(v_det->>'codigo_proforma', '')), ''),
    nullif(btrim(coalesce(v_det->>'codigo_orden', '')), ''),
    v_prefijo || '-' || case when coalesce(v_det->>'tipo_origen', '') = 'PROFORMA_EVENTO' then 'PRF' else 'ORD' end || '-' || lpad(coalesce(v_prf.prf_secuencial, 1)::text, 4, '0')
  );

  v_visible_taller := comun_comercio.com_fn_estado_pedido_visible_en_taller(v_negocio, v_estado);

  if v_estado = 'EN_PREPARACION' then
    v_estado_taller_sync := 'EN_PREPARACION';
  elsif v_estado = 'LISTO_TALLER' then
    v_estado_taller_sync := 'LISTO_ENTREGA';
  elsif v_estado = 'EN_RUTA' then
    v_estado_taller_sync := 'EN_RUTA';
  elsif v_estado = 'ENTREGADO' then
    v_estado_taller_sync := 'ENTREGADO';
  elsif v_estado = 'ENTREGADO_CONFIRMADO' then
    v_estado_taller_sync := 'CONFIRMADO';
  elsif v_estado = 'CERRADO' then
    v_estado_taller_sync := 'CERRADO';
  elsif v_estado in ('CANCELADO', 'NO_ACEPTADA') then
    v_estado_taller_sync := 'ANULADO';
  else
    v_estado_taller_sync := 'PENDIENTE_ENVIO';
  end if;

  v_det := v_det || jsonb_build_object('estado_taller', v_estado_taller_sync);

  update comun_comercio.com_proforma
     set prf_estado = v_estado,
         prf_detalle_proforma = v_det || jsonb_build_object('estado', v_estado),
         prf_actualizado_en = v_ahora
   where prf_id = v_prf.prf_id;

  -- Sincronizar únicamente el estado operativo en com_orden_taller SIN contaminar ota_estado_pago
  if to_regclass('comun_comercio.com_orden_taller') is not null then
    update comun_comercio.com_orden_taller
       set ota_estado_taller = v_estado_taller_sync,
           ota_enviado_taller_en = case when v_estado_taller_sync in ('EN_PREPARACION', 'LISTO_ENTREGA', 'EN_RUTA', 'ENTREGADO', 'CONFIRMADO', 'CERRADO') then coalesce(ota_enviado_taller_en, v_ahora) else ota_enviado_taller_en end,
           ota_preparacion_en = case when v_estado = 'EN_PREPARACION' then coalesce(ota_preparacion_en, v_ahora) else ota_preparacion_en end,
           ota_listo_en = case when v_estado = 'LISTO_TALLER' then coalesce(ota_listo_en, v_ahora) else ota_listo_en end,
           ota_entregado_en = case when v_estado in ('ENTREGADO', 'ENTREGADO_CONFIRMADO', 'CERRADO') then coalesce(ota_entregado_en, v_ahora) else ota_entregado_en end,
           ota_actualizado_en = v_ahora
     where ota_proforma_id = v_prf.prf_id
       and ota_eliminado_en is null
     returning ota_repartidor_id into v_repartidor_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'pedidoId', v_prf.prf_id,
    'codigoOrden', v_codigo,
    'estadoAnterior', v_estado_anterior,
    'nuevoEstado', v_estado,
    'visibleEnTaller', v_visible_taller,
    'compradorNombre', coalesce(v_prf.prf_cliente_nombre, v_det #>> '{comprador,nombreCompleto}', 'Cliente'),
    'totalUsd', coalesce(v_prf.prf_total, 0),
    'clienteUsuarioId', v_prf.prf_cliente_id,
    'repartidorAsignadoId', v_repartidor_id,
    'actorNombre', coalesce(v_actor_nombre, 'Equipo')
  );
end;
$function$;

-- Limpiar catálogo único de estados de orden de Tinkay (8 estados limpios, sin mezcla de estados de pago)
update comun_configuracion.cfg_negocio
   set cfg_detalle_configuracion = jsonb_set(
     coalesce(cfg_detalle_configuracion, '{}'::jsonb),
     '{estados_pedidos}',
     '[
       {"valor":"NUEVO_POR_CONFIRMAR","etiqueta":"0. Nuevo / Reserva","colorFondo":"#FEF3C7","colorTexto":"#92400E","orden":5,"activo":true,"visibleEnTaller":false},
       {"valor":"EN_PREPARACION","etiqueta":"1. En Taller","colorFondo":"#E0F2FE","colorTexto":"#0369A1","orden":50,"activo":true,"visibleEnTaller":true},
       {"valor":"LISTO_TALLER","etiqueta":"2. Listo en Taller","colorFondo":"#D1FAE5","colorTexto":"#065F46","orden":55,"activo":true,"visibleEnTaller":true},
       {"valor":"EN_RUTA","etiqueta":"3. En Ruta","colorFondo":"#E0E7FF","colorTexto":"#3730A3","orden":60,"activo":true,"visibleEnTaller":true},
       {"valor":"ENTREGADO","etiqueta":"4. Entregado","colorFondo":"#F0FDF4","colorTexto":"#15803D","orden":70,"activo":true,"visibleEnTaller":true},
       {"valor":"ENTREGADO_CONFIRMADO","etiqueta":"5. Confirmado","colorFondo":"#ECFDF5","colorTexto":"#065F46","orden":75,"activo":true,"visibleEnTaller":false},
       {"valor":"CERRADO","etiqueta":"6. Cerrado","colorFondo":"#E2E8F0","colorTexto":"#334155","orden":80,"activo":true,"visibleEnTaller":false},
       {"valor":"CANCELADO","etiqueta":"Cancelado","colorFondo":"#FEE2F2","colorTexto":"#991B1B","orden":100,"activo":true,"visibleEnTaller":false}
     ]'::jsonb,
     true
   ),
   cfg_actualizado_en = now()
 where cfg_negocio = 'tinkay';

-- Reparar filas de com_orden_taller donde ota_estado_pago se había contaminado con un estado operativo
update comun_comercio.com_orden_taller
   set ota_estado_pago = case
         when lower(coalesce(ota_metodo_pago, '')) like '%convenio%' or ota_origen_tipo = 'EXEQUIALES_LLAMADA' then 'CONVENIO_IESS'
         when upper(coalesce(ota_metodo_pago, '')) = 'CREDITO' then 'CREDITO_PENDIENTE'
         else 'PAGADO'
       end,
       ota_actualizado_en = now()
 where ota_negocio = 'tinkay'
   and ota_eliminado_en is null
   and upper(coalesce(ota_estado_pago, '')) in (
     'EN_PREPARACION',
     'LISTO_TALLER',
     'LISTO_ENTREGA',
     'EN_RUTA',
     'ENTREGADO',
     'ENTREGADO_CONFIRMADO',
     'CONFIRMADO',
     'CERRADO'
   );
