-- =====================================================================================
-- Pedidos desde el chat: vínculo pedido ↔ chat, ciclos de pedido y seguimiento público (19-dic-2026)
--
--  1) com_orden_taller guarda el chat de origen (ota_conversacion_id) y un token de seguimiento
--     público (ota_token_seguimiento) para la página /seguimiento/<token>.
--  2) Al confirmar el pago, el pedido se vincula al chat y el cliente recibe su número de pedido
--     y el enlace de seguimiento (redefine com_fn_omnicanal_confirmar_pago_chat_y_postpago, que
--     parte de 20261219000004).
--  3) com_fn_omnicanal_pedidos_cliente_chat: pedidos del cliente (por chat o por teléfono),
--     para el panel y para el contexto de Carolina.
--  4) com_fn_omnicanal_iniciar_nuevo_pedido_chat: el chat pasa a un pedido nuevo; el anterior
--     sigue vinculado y pendiente hasta su entrega.
--  5) Al marcar un pedido como ENTREGADO, si el chat sigue trabajando ese pedido, sus campos de
--     venta se vacían y queda listo para un pedido nuevo.
--  6) com_fn_seguimiento_pedido_publico: datos mínimos y no sensibles del pedido por token.
-- Se puede ejecutar más de una vez.
-- =====================================================================================

alter table comun_comercio.com_orden_taller
  add column if not exists ota_conversacion_id uuid
    references comun_agentes.agc_conversacion(cnv_id) on delete set null,
  add column if not exists ota_token_seguimiento text;

alter table comun_comercio.com_orden_taller
  alter column ota_token_seguimiento set default replace(gen_random_uuid()::text, '-', '');

update comun_comercio.com_orden_taller
   set ota_token_seguimiento = replace(gen_random_uuid()::text, '-', '')
 where ota_token_seguimiento is null;

create unique index if not exists uq_com_orden_taller_token_seguimiento
  on comun_comercio.com_orden_taller (ota_token_seguimiento)
  where ota_token_seguimiento is not null;

create index if not exists idx_com_orden_taller_conversacion
  on comun_comercio.com_orden_taller (ota_conversacion_id)
  where ota_conversacion_id is not null and ota_eliminado_en is null;

create index if not exists idx_com_orden_taller_negocio_telefono
  on comun_comercio.com_orden_taller (ota_negocio, (right(regexp_replace(coalesce(ota_cliente_telefono, ''), '\D', '', 'g'), 9)))
  where ota_eliminado_en is null;

-- -------------------------------------------------------------------------------------
-- Estado del pedido en palabras para el cliente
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
    when upper(coalesce(p_estado_taller, '')) = 'ENTREGADO' then 'Entregado'
    when upper(coalesce(p_estado_taller, '')) = 'ANULADO' then 'Anulado'
    when coalesce(p_en_ruta, false) then 'En camino'
    when upper(coalesce(p_estado_taller, '')) = 'LISTO_ENTREGA' then 'Listo para entrega'
    when upper(coalesce(p_estado_taller, '')) = 'EN_PREPARACION' then 'En preparación'
    else 'Agendado'
  end;
$$;

grant execute on function comun_comercio.com_fn_estado_pedido_cliente_texto(text, boolean) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- Pedidos del cliente de un chat (vinculados al chat o con el mismo teléfono)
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
      (o.ota_estado_taller not in ('ENTREGADO', 'ANULADO')) as pendiente,
      o.ota_fecha_entrega as fecha,
      jsonb_strip_nulls(jsonb_build_object(
        'codigo', o.ota_codigo,
        'producto', o.ota_producto_resumen,
        'fechaEntrega', o.ota_fecha_entrega,
        'franjaHora', o.ota_franja_horaria,
        'ubicacion', nullif(split_part(coalesce(o.ota_ubicacion_entrega, ''), ',', 1), ''),
        'sala', nullif(o.ota_sala_servicio, ''),
        'destinatario', nullif(o.ota_destinatario_fallecido, ''),
        'estadoTaller', o.ota_estado_taller,
        'enRuta', coalesce(o.ota_en_ruta, false),
        'estadoCliente', comun_comercio.com_fn_estado_pedido_cliente_texto(o.ota_estado_taller, o.ota_en_ruta),
        'estadoPago', o.ota_estado_pago,
        'totalUsd', o.ota_total_usd,
        'entregadoEn', o.ota_entregado_en,
        'tokenSeguimiento', o.ota_token_seguimiento,
        'deEsteChat', (o.ota_conversacion_id = v_cnv.cnv_id),
        'pendiente', (o.ota_estado_taller not in ('ENTREGADO', 'ANULADO'))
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
        o.ota_estado_taller <> 'ENTREGADO'
        or o.ota_entregado_en >= now() - interval '30 days'
      )
    order by o.ota_fecha_entrega desc
    limit 10
  ) x;

  return jsonb_build_object(
    'ok', true,
    'pedidos', v_lista,
    'codigoPedidoActual', nullif(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'codigoPedido', '')
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_pedidos_cliente_chat(text, uuid, text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- Iniciar un pedido nuevo en el chat (el anterior queda vinculado y pendiente)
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
  v_cod_anterior := nullif(btrim(coalesce(v_dv->>'codigoPedido', '')), '');

  -- Se conserva solo lo que identifica al cliente y a la línea; el resto empieza en blanco.
  v_dv_nuevo := jsonb_strip_nulls(jsonb_build_object(
    'nombreCliente', v_dv->>'nombreCliente',
    'alertaMultiplesLineasNotificada', v_dv->>'alertaMultiplesLineasNotificada',
    'pedidoAnteriorCodigo', v_cod_anterior,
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
-- Al entregar: el chat que seguía trabajando ese pedido queda listo para uno nuevo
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
     or new.ota_estado_taller <> 'ENTREGADO'
     or coalesce(old.ota_estado_taller, '') = 'ENTREGADO' then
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
               'alertaMultiplesLineasNotificada', v_dv->>'alertaMultiplesLineasNotificada',
               'ultimoPedidoEntregadoCodigo', new.ota_codigo,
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

-- -------------------------------------------------------------------------------------
-- Seguimiento público por token (solo datos no sensibles)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_seguimiento_pedido_publico(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o comun_comercio.com_orden_taller;
  v_linea_tel text;
begin
  if coalesce(btrim(p_token), '') !~ '^[0-9a-f]{24,64}$' then
    return jsonb_build_object('ok', false, 'error', 'Enlace no válido.');
  end if;

  select * into v_o
    from comun_comercio.com_orden_taller o
   where o.ota_token_seguimiento = btrim(p_token)
     and o.ota_eliminado_en is null;
  if v_o.ota_id is null then
    return jsonb_build_object('ok', false, 'error', 'No encontramos este pedido.');
  end if;

  -- Número de la línea de WhatsApp del chat de origen (para "Escribirnos por WhatsApp").
  begin
    select nullif(regexp_replace(coalesce(l.lwa_numero_e164, ''), '\D', '', 'g'), '')
      into v_linea_tel
      from comun_agentes.agc_conversacion c
      join comun_agentes.agc_linea_whatsapp l on l.lwa_id = c.cnv_linea_whatsapp_id
     where c.cnv_id = v_o.ota_conversacion_id;
  exception when others then
    v_linea_tel := null;
  end;

  return jsonb_build_object(
    'ok', true,
    'negocio', v_o.ota_negocio,
    'codigo', v_o.ota_codigo,
    'producto', v_o.ota_producto_resumen,
    'fechaEntrega', v_o.ota_fecha_entrega,
    'franjaHora', v_o.ota_franja_horaria,
    'retiroEnLocal', v_o.ota_retiro_en_local,
    'lugar', nullif(split_part(coalesce(v_o.ota_ubicacion_entrega, ''), ',', 1), ''),
    'estadoTaller', v_o.ota_estado_taller,
    'enRuta', coalesce(v_o.ota_en_ruta, false),
    'estadoCliente', comun_comercio.com_fn_estado_pedido_cliente_texto(v_o.ota_estado_taller, v_o.ota_en_ruta),
    'entregadoEn', v_o.ota_entregado_en,
    'fotoEntregaUrl', case when v_o.ota_estado_taller = 'ENTREGADO' then v_o.ota_evidencia_foto_url end,
    'whatsappLinea', v_linea_tel,
    -- Para el comprobante PDF (la página es privada: solo quien tiene el enlace la ve).
    'clienteNombre', nullif(btrim(v_o.ota_cliente_solicita), ''),
    'totalUsd', v_o.ota_total_usd,
    'estadoPago', v_o.ota_estado_pago,
    'metodoPago', v_o.ota_metodo_pago,
    'creadoEn', v_o.ota_fecha_pedido
  );
end;
$$;

grant execute on function comun_comercio.com_fn_seguimiento_pedido_publico(text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- Número de la línea de WhatsApp por la que llegó el pedido (para "Volver a WhatsApp")
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_whatsapp_linea_de_orden(p_orden_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tel text;
begin
  select nullif(regexp_replace(coalesce(l.lwa_numero_e164, ''), '\D', '', 'g'), '')
    into v_tel
    from comun_comercio.com_orden_taller o
    join comun_agentes.agc_conversacion c on c.cnv_id = o.ota_conversacion_id
    join comun_agentes.agc_linea_whatsapp l on l.lwa_id = c.cnv_linea_whatsapp_id
   where o.ota_id = p_orden_id
     and o.ota_eliminado_en is null;
  return v_tel;
end;
$$;

grant execute on function comun_comercio.com_fn_whatsapp_linea_de_orden(uuid) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- Confirmación de pago (vincula pedido, agrega número y enlace de seguimiento)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(
  p_negocio text,
  p_conversacion_id uuid default null,
  p_proforma_id uuid default null,
  p_metodo text default 'TRANSFERENCIA_ADMIN',
  p_referencia text default null,
  p_desde_webhook_plux boolean default false,
  p_url_tarjeta_editable text default null,
  p_codigo_pedido text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_conv_id uuid := p_conversacion_id;
  v_prf comun_comercio.com_proforma;
  v_cnv comun_agentes.agc_conversacion;
  v_dv jsonb := '{}'::jsonb;
  v_clasif_explicita text := '';
  v_tipo_venta text := 'FLORISTERIA_OCASIONES';
  v_texto_contexto text := '';
  v_mensajes_hist text := '';
  v_tiene_sala boolean := false;
  v_tiene_recibe boolean := false;
  v_dominio_web text := 'https://www.tinkay.net';
  v_url_tarjeta_editable text := '';
  v_cod_pedido text := '';
  v_msg_postpago text;
  v_agenda text := '';
  v_token_seg text;
  v_fecha_ent date;
  v_franja_txt text;
  v_lugar_txt text;
  v_nota_txt text;
  v_envio_wa jsonb := null;
  v_msg_bot comun_agentes.agc_mensaje;
  v_faltan_datos boolean := false;
begin
  if not coalesce(p_desde_webhook_plux, false) then
    if v_uid is null or not comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio) then
      return jsonb_build_object(
        'ok', false,
        'error', 'Solo un Administrador puede validar recibos de pago por transferencia.'
      );
    end if;
  end if;

  if v_conv_id is null and p_proforma_id is not null then
    select * into v_prf
    from comun_comercio.com_proforma
    where prf_id = p_proforma_id
      and prf_eliminado_en is null
    limit 1;
    if v_prf.prf_id is not null
       and coalesce(v_prf.prf_detalle_proforma->>'conversacion_id', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_conv_id := (v_prf.prf_detalle_proforma->>'conversacion_id')::uuid;
      v_negocio := comun_comercio.com_fn_omnicanal_negocio_canonico(v_prf.prf_negocio);
    end if;
  end if;

  if v_conv_id is null then
    return jsonb_build_object('ok', false, 'error', 'No hay conversación vinculada a este pago.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = v_conv_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_dv := coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);

  v_clasif_explicita := upper(btrim(coalesce(v_dv->>'clasificacionPedido', '')));
  if v_clasif_explicita in ('CONDOLENCIAS', 'EXEQUIALES') then
    v_tipo_venta := 'CONDOLENCIAS';
  elsif v_clasif_explicita = 'EVENTOS' then
    v_tipo_venta := 'EVENTOS';
  elsif v_clasif_explicita = 'FLORISTERIA_OCASIONES' then
    v_tipo_venta := 'FLORISTERIA_OCASIONES';
  else
    select coalesce(string_agg(m.msg_contenido, E'\n'), '')
    into v_mensajes_hist
    from (
      select msg_contenido
      from comun_agentes.agc_mensaje
      where msg_conversacion_id = v_cnv.cnv_id
        and msg_eliminado_en is null
        and msg_origen in ('CLIENTE', 'BOT_ARIA')
      order by msg_creado_en desc
      limit 18
    ) as m;

    v_texto_contexto := lower(
      coalesce(v_dv->>'producto', '') || ' ' ||
      coalesce(v_dv->>'direccionReferencia', '') || ' ' ||
      coalesce(v_dv->>'sector', '') || ' ' ||
      coalesce(v_dv->>'salaServicio', '') || ' ' ||
      coalesce(v_mensajes_hist, '')
    );

    if v_texto_contexto ~* '(condolencia|funeral|f[uú]nebre|velorio|velaci[oó]n|fallecid[oa]|falleci[oó]|p[eé]same|sepelio|entierro|cementerio|camposanto|funeraria|exequial|servicios?\s+exequiales|sala\s+de\s+velaci[oó]n|monteolivo|casa\s+gir[oó]n|funeraria\s+memorial|\bsfn\b|parque\s+de\s+la\s+paz|vidanova|los\s+lirios|corona\s*\(?[lmxs]|pedestal\s+floral|abanico\s*/?\s*canasta|cruz\s+floral|cinta\s+condolencia)' then
      v_tipo_venta := 'CONDOLENCIAS';
    elsif v_texto_contexto ~* '(decoraci[oó]n\s+de\s+evento|decoraci[oó]n\s+(?:de\s+)?(?:boda|iglesia|recepci[oó]n|sal[oó]n|fiesta|matrimonio|quincea[ñn]era|bautizo|graduaci[oó]n)|para\s+(?:un\s+)?evento\b|para\s+(?:una\s+)?boda\b|matrimonio|quincea[ñn]era|15\s+a[ñn]os|primera\s+comuni[oó]n|arco\s+floral|centros?\s+de\s+mesa|montaje\s+(?:floral|de\s+evento)|mobiliario|cotizaci[oó]n\s+de\s+evento)' then
      v_tipo_venta := 'EVENTOS';
    else
      v_tipo_venta := 'FLORISTERIA_OCASIONES';
    end if;
  end if;

  v_url_tarjeta_editable := coalesce(
    nullif(btrim(coalesce(p_url_tarjeta_editable, '')), ''),
    nullif(btrim(coalesce(v_dv->>'urlTarjetaVirtual', '')), ''),
    ''
  );
  v_cod_pedido := coalesce(
    nullif(btrim(coalesce(p_codigo_pedido, '')), ''),
    nullif(btrim(coalesce(v_dv->>'codigoPedido', '')), ''),
    ''
  );

  -- Vincular el pedido (orden de taller) con este chat y asegurar su token de seguimiento.
  if v_cod_pedido <> '' then
    update comun_comercio.com_orden_taller
       set ota_conversacion_id = v_cnv.cnv_id,
           ota_cliente_telefono = coalesce(nullif(btrim(ota_cliente_telefono), ''), v_cnv.cnv_remitente_telefono),
           ota_token_seguimiento = coalesce(ota_token_seguimiento, replace(gen_random_uuid()::text, '-', '')),
           ota_actualizado_en = now()
     where ota_negocio = v_negocio
       and ota_codigo = v_cod_pedido
       and ota_eliminado_en is null
    returning ota_token_seguimiento into v_token_seg;
  end if;

  v_dv := v_dv || jsonb_strip_nulls(jsonb_build_object(
    'clasificacionPedido', coalesce(nullif(v_clasif_explicita, ''), v_tipo_venta),
    'estadoCobro', 'PAGADO',
    'pagoConfirmadoEn', now(),
    'pagoMetodoConfirmado', coalesce(nullif(btrim(p_metodo), ''), 'TRANSFERENCIA_ADMIN'),
    'comprobantePendienteValidacion', false,
    'alertaAtencionHumanaRevisada', true,
    'urlTarjetaVirtual', nullif(v_url_tarjeta_editable, ''),
    'codigoPedido', nullif(v_cod_pedido, '')
  ));

  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{datos_venta}',
           v_dv,
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  v_nota_txt := case
    when coalesce(p_desde_webhook_plux, false) then
      '💳 Pago con tarjeta confirmado automáticamente (Plux' ||
      case when nullif(btrim(coalesce(p_referencia, '')), '') is not null then ' · Ref. ' || btrim(p_referencia) else '' end || ').'
    else
      '✅ Pago por transferencia validado por Administrador' ||
      case when nullif(btrim(coalesce(p_referencia, '')), '') is not null then ' · Ref. ' || btrim(p_referencia) else '' end || '.'
  end;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Confirmación de Pago',
    v_nota_txt, 'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'PAGO_CONFIRMADO', 'metodo', p_metodo, 'tipo_venta', v_tipo_venta)
  );

  v_tiene_sala := btrim(coalesce(v_dv->>'salaServicio', '')) <> '';
  v_tiene_recibe := btrim(coalesce(v_dv->>'quienRecibe', '')) <> '';

  v_dominio_web := case
    when v_negocio = 'margaritas' then 'https://margaritas-web.vercel.app'
    else 'https://www.tinkay.net'
  end;

  -- Resumen natural de lo agendado: "Su pedido queda agendado para el domingo 20 de diciembre,
  -- entre 9:00 am y 1:00 pm, en Casa Girón Funeraria."
  if coalesce(v_dv->>'fechaEntrega', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    v_fecha_ent := (v_dv->>'fechaEntrega')::date;
    v_franja_txt := case upper(left(btrim(coalesce(v_dv->>'franjaHora', '')), 1))
      when 'A' then 'entre 9:00 am y 1:00 pm'
      when 'B' then 'entre 1:00 pm y 5:00 pm'
      when 'C' then 'entre 5:00 pm y 8:00 pm'
      else null
    end;
    v_lugar_txt := nullif(btrim(split_part(coalesce(nullif(btrim(v_dv->>'direccionReferencia'), ''), v_dv->>'sector', ''), ',', 1)), '');
    v_agenda :=
      'Su pedido queda agendado para el ' ||
      (array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[extract(dow from v_fecha_ent)::int + 1] || ' ' ||
      extract(day from v_fecha_ent)::int || ' de ' ||
      (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from v_fecha_ent)::int] ||
      coalesce(', ' || v_franja_txt, '') ||
      coalesce(', en ' || v_lugar_txt, '') || '.';
  end if;

  if v_tipo_venta = 'CONDOLENCIAS' then
    -- Condolencias: tono sobrio y sin emojis.
    if not v_tiene_recibe then
      v_faltan_datos := true;
      v_msg_postpago := btrim('Pago confirmado, muchas gracias. ' || v_agenda) ||
        E'\n\nPara coordinar la entrega, ¿me indica el *nombre de la persona fallecida*?';
    elsif not v_tiene_sala then
      v_faltan_datos := true;
      v_msg_postpago := btrim('Pago confirmado, muchas gracias. ' || v_agenda) ||
        E'\n\nPara coordinar la entrega, ¿me indica el *número o nombre de la sala* de velación?';
    else
      v_faltan_datos := false;
      v_msg_postpago := btrim('Pago confirmado, muchas gracias. ' || v_agenda) ||
        ' Ya tenemos todos los datos para la entrega; le avisaremos cuando el arreglo salga a ruta.';
    end if;

    if v_url_tarjeta_editable <> '' then
      v_msg_postpago := v_msg_postpago ||
        E'\n\nAquí puede revisar o editar el texto de la tarjeta (hasta antes de la entrega):\n' ||
        v_url_tarjeta_editable;
    end if;

  elsif v_tipo_venta = 'EVENTOS' then
    v_faltan_datos := not v_tiene_recibe;
    if v_faltan_datos then
      v_msg_postpago := '¡Pago confirmado, muchas gracias! ✨ Para coordinar la decoración, ¿me indica el *nombre y número de contacto de la persona encargada* en el lugar del evento?';
    else
      v_msg_postpago := '¡Pago confirmado! ✨ Ya contamos con el lugar, fecha, hora y número de contacto para coordinar la decoración de su evento. Nuestro equipo se pondrá en contacto para el montaje. 💐';
    end if;

  else
    v_faltan_datos := not v_tiene_recibe;
    if v_faltan_datos then
      v_msg_postpago := btrim('¡Pago confirmado, muchas gracias! 🌸 ' || v_agenda) ||
        E'\n\nPara coordinar la entrega, ¿me indica el *nombre y número de contacto de la persona que recibe*?';
    else
      v_msg_postpago := btrim('¡Pago confirmado, muchas gracias! 🌸 ' || v_agenda) ||
        ' Ya tenemos los datos de entrega; le avisaremos cuando su pedido salga a ruta.';
    end if;

    if v_url_tarjeta_editable <> '' then
      v_msg_postpago := v_msg_postpago ||
        E'\n\n✨ Puede revisar y editar su tarjeta de dedicatoria aquí (editable hasta momentos antes de coordinar la entrega):\n' ||
        v_url_tarjeta_editable;
    end if;
  end if;

  -- Número de pedido y enlace de seguimiento para el cliente.
  if v_cod_pedido <> '' then
    v_msg_postpago := v_msg_postpago || E'\n\nSu número de pedido es *' || v_cod_pedido || '*' ||
      case
        when coalesce(v_token_seg, '') <> '' then
          E'. Puede ver su estado aquí:\n' || v_dominio_web || '/seguimiento/' || v_token_seg
        else '.'
      end;
  end if;

  if lower(coalesce(v_cnv.cnv_canal, '')) = 'whatsapp' then
    v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
      v_negocio,
      coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
      v_msg_postpago,
      null,
      null,
      null,
      v_cnv.cnv_linea_whatsapp_id,
      false,
      null,
      0
    );
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', 'Tinkay · Confirmación de Pago',
    v_msg_postpago, 'TEXTO', v_envio_wa->>'idExterno', 'ENVIADO',
    jsonb_build_object('origen_respuesta', 'POST_PAGO_AUTOMATICO', 'tipo_venta', v_tipo_venta)
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_msg_postpago, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'mensajePostPago', v_msg_postpago,
    'faltanDatosPostPago', v_faltan_datos,
    'tipoVenta', v_tipo_venta,
    'urlTarjetaVirtual', nullif(v_url_tarjeta_editable, ''),
    'codigoPedido', nullif(v_cod_pedido, ''),
    'tokenSeguimiento', v_token_seg
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean, text, text) to authenticated, anon;

