-- =====================================================================================
-- Pedidos del chat: estado unificado, ciclo de pedidos y datos para evitar duplicados (23-dic-2026)
--
--  1) com_fn_estado_pedido_cliente_texto: usa el estado unificado de la orden
--     (0 Nuevo/Reserva -> 1 En Taller -> 2 Listo en Taller -> 3 En Ruta -> 4 Entregado
--      -> 5 Confirmado -> 6 Cerrado). Confirmado y Cerrado cuentan como entregados.
--  2) com_fn_omnicanal_pedidos_cliente_chat: un pedido Confirmado/Cerrado ya no aparece como
--     pendiente, y cada pedido trae su id, hora, tarjeta y fecha de creación (para editarlo desde
--     el chat y para avisar de pedidos parecidos). Parte de 20261219000006 (proformas de eventos).
--  3) com_fn_omnicanal_iniciar_nuevo_pedido_chat y el disparador de pedido entregado marcan
--     `pedidoIniciadoEn` en los campos de venta: los mensajes anteriores son de otro pedido y ya
--     no vuelven a llenar los campos del pedido nuevo.
--  4) El disparador de entrega también se activa cuando la orden pasa directo a Confirmado o Cerrado.
-- Se puede ejecutar más de una vez.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1) Estado del pedido en palabras para el cliente
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_estado_pedido_cliente_texto(
  p_estado_taller text,
  p_en_ruta boolean
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when upper(coalesce(p_estado_taller, '')) in ('ANULADO', 'CANCELADO') then 'Anulado'
    when upper(coalesce(p_estado_taller, '')) in ('ENTREGADO', 'CONFIRMADO', 'ENTREGADO_CONFIRMADO', 'CERRADO') then 'Entregado'
    when upper(coalesce(p_estado_taller, '')) = 'EN_RUTA' or coalesce(p_en_ruta, false) then 'En ruta'
    when upper(coalesce(p_estado_taller, '')) in ('LISTO_ENTREGA', 'LISTO_TALLER') then 'Listo en el taller'
    when upper(coalesce(p_estado_taller, '')) in ('ENVIADO_TALLER', 'EN_PREPARACION') then 'En preparación'
    else 'Agendado'
  end;
$$;

grant execute on function comun_comercio.com_fn_estado_pedido_cliente_texto(text, boolean) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 2) Pedidos del cliente de un chat (vinculados al chat o con el mismo teléfono)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_pedidos_cliente_chat(
  p_negocio text,
  p_conversacion_id uuid,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_cnv comun_agentes.agc_conversacion;
  v_tel9 text;
  v_autorizado boolean := false;
  v_lista jsonb;
  v_proformas jsonb;
begin
  -- Acceso: personal del negocio, o el webhook con su token configurado.
  v_autorizado := comun_seguridad.seg_fn_es_delivery_o_staff_negocio(v_negocio);
  if not v_autorizado and coalesce(btrim(p_token), '') <> '' then
    select true into v_autorizado
      from comun_configuracion.cfg_aria a
     where a.ari_negocio = v_negocio
       and btrim(p_token) in (
         btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')),
         btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', ''))
       )
       and btrim(p_token) <> ''
     limit 1;
  end if;
  if not coalesce(v_autorizado, false) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  select * into v_cnv
    from comun_agentes.agc_conversacion c
   where c.cnv_id = p_conversacion_id
     and c.cnv_negocio = v_negocio
     and c.cnv_eliminado_en is null;
  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_tel9 := right(regexp_replace(coalesce(v_cnv.cnv_remitente_telefono, v_cnv.cnv_remitente_id, ''), '\D', '', 'g'), 9);

  select coalesce(jsonb_agg(x.obj order by x.pendiente desc, x.fecha asc), '[]'::jsonb)
    into v_lista
  from (
    select
      (upper(o.ota_estado_taller) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO')) as pendiente,
      o.ota_fecha_entrega as fecha,
      jsonb_strip_nulls(jsonb_build_object(
        'ordenId', o.ota_id,
        'codigo', o.ota_codigo,
        'producto', o.ota_producto_resumen,
        'fechaEntrega', o.ota_fecha_entrega,
        'franjaHora', o.ota_franja_horaria,
        'horaEspecifica', nullif(o.ota_hora_especifica, ''),
        'ubicacion', nullif(split_part(coalesce(o.ota_ubicacion_entrega, ''), ',', 1), ''),
        'sala', nullif(o.ota_sala_servicio, ''),
        'destinatario', nullif(o.ota_destinatario_fallecido, ''),
        'dedicatoria', nullif(left(coalesce(o.ota_dedicatoria, ''), 160), ''),
        'retiroEnLocal', coalesce(o.ota_retiro_en_local, false),
        'estadoTaller', o.ota_estado_taller,
        'enRuta', coalesce(o.ota_en_ruta, false),
        'estadoCliente', comun_comercio.com_fn_estado_pedido_cliente_texto(o.ota_estado_taller, o.ota_en_ruta),
        'estadoPago', o.ota_estado_pago,
        'totalUsd', o.ota_total_usd,
        'entregadoEn', o.ota_entregado_en,
        'creadoEn', o.ota_creado_en,
        'tokenSeguimiento', o.ota_token_seguimiento,
        'deEsteChat', (o.ota_conversacion_id = v_cnv.cnv_id),
        'pendiente', (upper(o.ota_estado_taller) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO'))
      )) as obj
    from comun_comercio.com_orden_taller o
    where o.ota_negocio = v_negocio
      and o.ota_eliminado_en is null
      and o.ota_estado_taller <> 'ANULADO'
      and (
        o.ota_conversacion_id = v_cnv.cnv_id
        or (length(v_tel9) = 9
            and right(regexp_replace(coalesce(o.ota_cliente_telefono, ''), '\D', '', 'g'), 9) = v_tel9)
      )
      and (
        upper(o.ota_estado_taller) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO')
        or coalesce(o.ota_entregado_en, o.ota_actualizado_en) >= now() - interval '30 days'
      )
    -- Primero los pendientes, para que nunca queden fuera del límite
    order by (upper(o.ota_estado_taller) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO')) desc,
             o.ota_fecha_entrega desc
    limit 12
  ) x;

  -- Proformas de eventos que el cliente armó en la web (por teléfono o por este chat).
  select coalesce(jsonb_agg(y.obj order by y.creado desc), '[]'::jsonb)
    into v_proformas
  from (
    select
      p.prf_creado_en as creado,
      jsonb_strip_nulls(jsonb_build_object(
        'codigo', coalesce(nullif(p.prf_detalle_proforma->>'codigo_proforma', ''), 'PRF-' || p.prf_secuencial::text),
        'estado', p.prf_estado,
        'totalUsd', p.prf_total,
        'creadoEn', p.prf_creado_en,
        'tokenAprobacion', p.prf_token_aprobacion
      )) as obj
    from comun_comercio.com_proforma p
    where p.prf_negocio = v_negocio
      and p.prf_eliminado_en is null
      and coalesce(p.prf_detalle_proforma->>'tipo_origen', 'PROFORMA_EVENTO') = 'PROFORMA_EVENTO'
      and p.prf_creado_en >= now() - interval '120 days'
      and (
        p.prf_detalle_proforma->>'conversacion_id' = v_cnv.cnv_id::text
        or (length(v_tel9) = 9 and right(regexp_replace(coalesce(
              p.prf_cliente_contacto->>'whatsapp', p.prf_cliente_contacto->>'telefono', ''), '\D', '', 'g'), 9) = v_tel9)
      )
    order by p.prf_creado_en desc
    limit 5
  ) y;

  return jsonb_build_object(
    'ok', true,
    'pedidos', v_lista,
    'proformasEventos', v_proformas,
    'codigoPedidoActual', nullif(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'codigoPedido', '')
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_pedidos_cliente_chat(text, uuid, text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 3) Iniciar un pedido nuevo en el chat (el anterior queda vinculado y pendiente)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_iniciar_nuevo_pedido_chat(
  p_negocio text,
  p_conversacion_id uuid,
  p_token text default null,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_cnv comun_agentes.agc_conversacion;
  v_dv jsonb;
  v_dv_nuevo jsonb;
  v_cod_anterior text;
  v_autorizado boolean := false;
begin
  v_autorizado := comun_seguridad.seg_fn_es_delivery_o_staff_negocio(v_negocio);
  if not v_autorizado and coalesce(btrim(p_token), '') <> '' then
    select true into v_autorizado
      from comun_configuracion.cfg_aria a
     where a.ari_negocio = v_negocio
       and btrim(p_token) in (
         btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')),
         btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', ''))
       )
       and btrim(p_token) <> ''
     limit 1;
  end if;
  if not coalesce(v_autorizado, false) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  select * into v_cnv
    from comun_agentes.agc_conversacion c
   where c.cnv_id = p_conversacion_id
     and c.cnv_negocio = v_negocio
     and c.cnv_eliminado_en is null
   for update;
  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_dv := coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_cod_anterior := coalesce(
    nullif(btrim(coalesce(v_dv->>'codigoPedido', '')), ''),
    nullif(btrim(coalesce(v_dv->>'pedidoAnteriorCodigo', '')), '')
  );

  -- Se conserva solo lo que identifica al cliente y a la línea; el resto empieza en blanco.
  v_dv_nuevo := jsonb_strip_nulls(jsonb_build_object(
    'nombreCliente', v_dv->>'nombreCliente',
    'alertaMultiplesLineasNotificada', v_dv->'alertaMultiplesLineasNotificada',
    'pedidoAnteriorCodigo', v_cod_anterior,
    'pedidoIniciadoEn', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'alertaAtencionHumanaRevisada', true,
    'alertaRevisionHumanaRevisada', true
  ));

  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb), '{datos_venta}', v_dv_nuevo, true
         ),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Nuevo pedido',
    '🆕 Se inició un pedido nuevo en este chat.' ||
      case when v_cod_anterior is not null
        then ' El pedido ' || v_cod_anterior || ' sigue vinculado al cliente hasta su entrega.'
        else '' end ||
      case when coalesce(btrim(p_motivo), '') <> '' then ' Motivo: ' || btrim(p_motivo) else '' end,
    'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'NUEVO_PEDIDO_CHAT', 'pedido_anterior', v_cod_anterior)
  );

  return jsonb_build_object('ok', true, 'pedidoAnteriorCodigo', v_cod_anterior, 'datosVenta', v_dv_nuevo);
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_iniciar_nuevo_pedido_chat(text, uuid, text, text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 4) Al entregar (o confirmar / cerrar): el chat que seguía trabajando ese pedido queda listo
--    para uno nuevo
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_trg_orden_taller_entregada_libera_chat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dv jsonb;
begin
  if new.ota_conversacion_id is null
     or upper(coalesce(new.ota_estado_taller, '')) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO')
     or upper(coalesce(old.ota_estado_taller, '')) in ('ENTREGADO', 'CONFIRMADO', 'CERRADO') then
    return new;
  end if;

  select coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb)
    into v_dv
    from comun_agentes.agc_conversacion c
   where c.cnv_id = new.ota_conversacion_id;

  if v_dv is null then
    return new;
  end if;

  if btrim(coalesce(v_dv->>'codigoPedido', '')) = new.ota_codigo then
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             jsonb_strip_nulls(jsonb_build_object(
               'nombreCliente', v_dv->>'nombreCliente',
               'alertaMultiplesLineasNotificada', v_dv->'alertaMultiplesLineasNotificada',
               'ultimoPedidoEntregadoCodigo', new.ota_codigo,
               'pedidoIniciadoEn', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
               'alertaAtencionHumanaRevisada', true,
               'alertaRevisionHumanaRevisada', true
             )),
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = new.ota_conversacion_id;
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    new.ota_negocio, new.ota_conversacion_id, 'NOTA_INTERNA', 'Pedido entregado',
    '📦 Pedido ' || new.ota_codigo || ' entregado.' ||
      case when btrim(coalesce(v_dv->>'codigoPedido', '')) = new.ota_codigo
        then ' El chat quedó listo para un pedido nuevo.' else '' end,
    'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'PEDIDO_ENTREGADO', 'codigo', new.ota_codigo)
  );

  return new;
end;
$$;

drop trigger if exists trg_orden_taller_entregada_libera_chat on comun_comercio.com_orden_taller;
create trigger trg_orden_taller_entregada_libera_chat
  after update of ota_estado_taller on comun_comercio.com_orden_taller
  for each row
  execute function comun_comercio.com_fn_trg_orden_taller_entregada_libera_chat();
