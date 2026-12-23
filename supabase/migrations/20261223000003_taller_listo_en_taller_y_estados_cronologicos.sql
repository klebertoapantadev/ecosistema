-- ============================================================================
-- Migración: 20261223000003_taller_listo_en_taller_y_estados_cronologicos.sql
-- Propósito:
--   1) Ampliar CHECK constraint `com_orden_taller_ota_estado_taller_check`
--      para soportar el flujo cronológico completo en Taller/Kanban:
--      1. En Taller (EN_PREPARACION) -> 2. Listo en Taller (LISTO_ENTREGA)
--      -> 3. En Ruta (EN_RUTA) -> 4. Entregado (ENTREGADO)
--      -> 5. Confirmado (CONFIRMADO) -> 6. Cerrado (CERRADO).
--   2) Actualizar `com_fn_actualizar_estado_taller` para que al marcar
--      `LISTO_ENTREGA` ("Listo en Taller"), `com_proforma.prf_estado` pase a
--      `LISTO_TALLER` (y NO a `EN_RUTA`), y sincronice los 6 estados 1-a-1.
--   3) Actualizar `com_fn_actualizar_estado_pedido_tienda` para sincronizar
--      `LISTO_TALLER`, `EN_RUTA`, `ENTREGADO`, `ENTREGADO_CONFIRMADO` y
--      `CERRADO` hacia `com_orden_taller.ota_estado_taller`.
--   4) Actualizar el catálogo `estados_pedidos` de `tinkay` en `cfg_negocio`
--      en orden cronológico numerado 1..6.
-- ============================================================================

alter table comun_comercio.com_orden_taller
  drop constraint if exists com_orden_taller_ota_estado_taller_check;

alter table comun_comercio.com_orden_taller
  add constraint com_orden_taller_ota_estado_taller_check
  check (
    ota_estado_taller = any (
      array[
        'PENDIENTE_ENVIO'::text,
        'ENVIADO_TALLER'::text,
        'EN_PREPARACION'::text,
        'LISTO_ENTREGA'::text,
        'EN_RUTA'::text,
        'ENTREGADO'::text,
        'CONFIRMADO'::text,
        'CERRADO'::text,
        'ANULADO'::text
      ]
    )
  );

create or replace function comun_comercio.com_fn_actualizar_estado_taller(
  p_negocio text,
  p_orden_id uuid,
  p_nuevo_estado text,
  p_notas_taller text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_uid uuid := auth.uid();
  v_usu_nombre text;
  v_estado text := upper(btrim(coalesce(p_nuevo_estado, '')));
  v_orden comun_comercio.com_orden_taller;
begin
  if not comun_seguridad.seg_fn_es_delivery_o_staff_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para actualizar el estado en Taller.');
  end if;

  -- Alias amigable por si algún cliente envía LISTO_TALLER o ENTREGADO_CONFIRMADO
  if v_estado = 'LISTO_TALLER' then
    v_estado := 'LISTO_ENTREGA';
  elsif v_estado = 'ENTREGADO_CONFIRMADO' then
    v_estado := 'CONFIRMADO';
  end if;

  if v_estado not in (
    'PENDIENTE_ENVIO',
    'ENVIADO_TALLER',
    'EN_PREPARACION',
    'LISTO_ENTREGA',
    'EN_RUTA',
    'ENTREGADO',
    'CONFIRMADO',
    'CERRADO',
    'ANULADO'
  ) then
    return jsonb_build_object('ok', false, 'error', 'Estado de Taller no válido: ' || v_estado);
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Taller')
    into v_usu_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  update comun_comercio.com_orden_taller
     set ota_estado_taller = v_estado,
         ota_preparacion_en = case when v_estado = 'EN_PREPARACION' then coalesce(ota_preparacion_en, now()) else ota_preparacion_en end,
         ota_listo_en = case when v_estado = 'LISTO_ENTREGA' then now() else ota_listo_en end,
         ota_entregado_en = case when v_estado in ('ENTREGADO', 'CONFIRMADO', 'CERRADO') then coalesce(ota_entregado_en, now()) else ota_entregado_en end,
         ota_actualizado_taller_nombre = v_usu_nombre,
         ota_observaciones = case
           when nullif(btrim(coalesce(p_notas_taller, '')), '') is not null then btrim(p_notas_taller)
           else ota_observaciones
         end,
         ota_actualizado_en = now()
   where ota_id = p_orden_id
     and ota_negocio = v_negocio
   returning * into v_orden;

  if v_orden.ota_id is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró la orden de taller.');
  end if;

  if v_orden.ota_proforma_id is not null then
    update comun_comercio.com_proforma
       set prf_estado = case
             when v_estado in ('ENVIADO_TALLER', 'EN_PREPARACION') then 'EN_PREPARACION'
             when v_estado = 'LISTO_ENTREGA' then 'LISTO_TALLER'
             when v_estado = 'EN_RUTA' then 'EN_RUTA'
             when v_estado = 'ENTREGADO' then 'ENTREGADO'
             when v_estado = 'CONFIRMADO' then 'ENTREGADO_CONFIRMADO'
             when v_estado = 'CERRADO' then 'CERRADO'
             when v_estado = 'ANULADO' then 'CANCELADO'
             else prf_estado
           end,
           prf_detalle_proforma = coalesce(prf_detalle_proforma, '{}'::jsonb) || jsonb_build_object(
             'estado', case
               when v_estado in ('ENVIADO_TALLER', 'EN_PREPARACION') then 'EN_PREPARACION'
               when v_estado = 'LISTO_ENTREGA' then 'LISTO_TALLER'
               when v_estado = 'EN_RUTA' then 'EN_RUTA'
               when v_estado = 'ENTREGADO' then 'ENTREGADO'
               when v_estado = 'CONFIRMADO' then 'ENTREGADO_CONFIRMADO'
               when v_estado = 'CERRADO' then 'CERRADO'
               when v_estado = 'ANULADO' then 'CANCELADO'
               else prf_estado
             end,
             'estado_taller', v_estado,
             'actualizado_taller_por', v_usu_nombre,
             'actualizado_taller_en', now()
           ),
           prf_actualizado_en = now()
     where prf_id = v_orden.ota_proforma_id;
  end if;

  if v_orden.ota_entrega_id is not null then
    update comun_comercio.com_entrega_evidencia
       set ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) || jsonb_build_object(
             'estado_taller', v_estado,
             'actualizado_taller_por', v_usu_nombre
           ),
           ent_actualizado_en = now()
     where ent_id = v_orden.ota_entrega_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'ordenId', v_orden.ota_id,
    'codigo', v_orden.ota_codigo,
    'estadoTaller', v_orden.ota_estado_taller,
    'productoResumen', v_orden.ota_producto_resumen,
    'salaServicio', v_orden.ota_sala_servicio,
    'destinatarioFallecido', v_orden.ota_destinatario_fallecido
  );
end;
$function$;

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
  v_estado_anterior := upper(coalesce(v_prf.prf_estado, v_det->>'estado', 'PENDIENTE_PAGO'));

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
  elsif not v_visible_taller then
    v_estado_taller_sync := 'PENDIENTE_ENVIO';
  else
    v_estado_taller_sync := 'ENVIADO_TALLER';
  end if;

  v_det := v_det || jsonb_build_object('estado_taller', v_estado_taller_sync);

  update comun_comercio.com_proforma
     set prf_estado = v_estado,
         prf_detalle_proforma = v_det || jsonb_build_object('estado', v_estado),
         prf_actualizado_en = v_ahora
   where prf_id = v_prf.prf_id;

  if to_regclass('comun_comercio.com_orden_taller') is not null then
    update comun_comercio.com_orden_taller
       set ota_estado_pago = v_estado,
           ota_estado_taller = case
             when v_estado_taller_sync = 'ENVIADO_TALLER' and ota_estado_taller in ('EN_PREPARACION', 'LISTO_ENTREGA', 'EN_RUTA', 'ENTREGADO', 'CONFIRMADO', 'CERRADO') then ota_estado_taller
             else v_estado_taller_sync
           end,
           ota_enviado_taller_en = case when v_visible_taller then coalesce(ota_enviado_taller_en, v_ahora) else ota_enviado_taller_en end,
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

-- Actualizar estados_pedidos de Tinkay en orden cronológico numerado 1..6
update comun_configuracion.cfg_negocio
   set cfg_detalle_configuracion = jsonb_set(
     coalesce(cfg_detalle_configuracion, '{}'::jsonb),
     '{estados_pedidos}',
     '[
       {"valor":"NUEVO_POR_CONFIRMAR","etiqueta":"Nuevo - Por Confirmar","colorFondo":"#FEF3C7","colorTexto":"#B45309","orden":5,"activo":true,"visibleEnTaller":false},
       {"valor":"NUEVO_CONFIRMADO","etiqueta":"Nuevo - Confirmado","colorFondo":"#DCFCE7","colorTexto":"#166534","orden":8,"activo":true,"visibleEnTaller":true},
       {"valor":"ENVIADA","etiqueta":"Proforma Emitida","colorFondo":"#F3E8FF","colorTexto":"#6B21A8","orden":10,"activo":true,"visibleEnTaller":false},
       {"valor":"PENDIENTE_PAGO","etiqueta":"Pendiente Pago","colorFondo":"#FEF3C7","colorTexto":"#92400E","orden":20,"activo":true,"visibleEnTaller":false},
       {"valor":"RESERVA_CONFIRMADA","etiqueta":"Reserva Confirmada","colorFondo":"#DBEAFE","colorTexto":"#1E40AF","orden":35,"activo":true,"visibleEnTaller":true},
       {"valor":"APROBADA","etiqueta":"Orden Confirmada","colorFondo":"#DCFCE7","colorTexto":"#166534","orden":40,"activo":true,"visibleEnTaller":true},
       {"valor":"EN_PREPARACION","etiqueta":"1. En Taller","colorFondo":"#E0F2FE","colorTexto":"#0369A1","orden":50,"activo":true,"visibleEnTaller":true},
       {"valor":"LISTO_TALLER","etiqueta":"2. Listo en Taller","colorFondo":"#D1FAE5","colorTexto":"#065F46","orden":55,"activo":true,"visibleEnTaller":true},
       {"valor":"EN_RUTA","etiqueta":"3. En Ruta","colorFondo":"#E0E7FF","colorTexto":"#3730A3","orden":60,"activo":true,"visibleEnTaller":true},
       {"valor":"ENTREGADO","etiqueta":"4. Entregado","colorFondo":"#F0FDF4","colorTexto":"#15803D","orden":70,"activo":true,"visibleEnTaller":true},
       {"valor":"ENTREGADO_CONFIRMADO","etiqueta":"5. Confirmado","colorFondo":"#ECFDF5","colorTexto":"#065F46","orden":75,"activo":true,"visibleEnTaller":false},
       {"valor":"CERRADO","etiqueta":"6. Cerrado","colorFondo":"#E2E8F0","colorTexto":"#334155","orden":80,"activo":true,"visibleEnTaller":false},
       {"valor":"NO_ACEPTADA","etiqueta":"No Aceptada","colorFondo":"#F1F5F9","colorTexto":"#64748B","orden":90,"activo":true,"visibleEnTaller":false},
       {"valor":"CANCELADO","etiqueta":"Cancelado","colorFondo":"#FEE2F2","colorTexto":"#991B1B","orden":100,"activo":true,"visibleEnTaller":false}
     ]'::jsonb,
     true
   ),
   cfg_actualizado_en = now()
 where cfg_negocio = 'tinkay';
