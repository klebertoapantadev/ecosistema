-- =====================================================================================
-- Arreglo rápido (30-dic-2026, PED-261230-30A6, chat de María Guadalupe): en el chat «Quién recibe»
-- pasó a «+593 98 853 9103 - Viviana», pero el pedido seguía con la compradora.
-- Causa: la sincronización chat → pedido, en la ORDEN DE TALLER (lo que ven Pedidos y Taller), solo
-- completaba datos vacíos; al crear el pedido «Quién recibe» se había llenado con la compradora.
--
-- Cambios:
--  a) com_fn_interno_sincronizar_pedido_desde_chat: en la orden de taller se usa la misma regla que
--     en el pedido (com_proforma): un dato que CAMBIÓ en el chat reemplaza el de la orden; si no
--     cambió, solo completa lo vacío. Aplica a dirección, pin de Maps, quién recibe (nombre +
--     teléfono en el detalle), sala, colores, sector de reparto e indicaciones de entrega. Fecha,
--     franja y hora solo mientras la orden no pasó a elaboración. La tarjeta solo si está vacía.
--  b) Corrección de pedidos abiertos cuyo «Quién recibe» quedó con el nombre de la compradora
--     mientras su chat ya tiene otra persona.
-- Se puede ejecutar más de una vez.
-- =====================================================================================

create or replace function comun_comercio.com_fn_interno_sincronizar_pedido_desde_chat(
  p_negocio text,
  p_conversacion_id uuid,
  p_dv jsonb,
  p_dv_anterior jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dv jsonb := coalesce(p_dv, '{}'::jsonb);
  v_ant jsonb;
  v_cod text := upper(btrim(coalesce(p_dv->>'codigoPedido', '')));
  v_prf_id uuid;
  v_prf_estado text;
  v_det jsonb;
  v_det_orig jsonb;
  v_log jsonb;
  v_tar jsonb;
  v_val text;
  v_mapa text;
  v_lat numeric;
  v_lng numeric;
  v_recibe text;
  v_recibe_tel text;
  v_recibe_nom text;
  v_sin_taller boolean;
  v_fecha_cambio boolean := false;
  v_ota record;
  v_ota_det jsonb;
  v_ota_cambios int := 0;
  v_ota_sin_elaborar boolean;
  v_ota_ubic text;
  v_ota_mapa text;
  v_ota_recibe text;
  v_ota_sala text;
  v_ota_colores text;
  v_ota_fecha text;
  v_ota_franja text;
  v_ota_hora text;
begin
  if v_cod = '' or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'SIN_PEDIDO');
  end if;

  -- Si el chat acaba de cambiar de pedido, solo se completan datos vacíos.
  v_ant := case
    when upper(btrim(coalesce(p_dv_anterior->>'codigoPedido', ''))) = v_cod then coalesce(p_dv_anterior, '{}'::jsonb)
    else v_dv
  end;

  -- Quién recibe: "Estefany Jimenez / liceth ortega 099 519 0886" → nombre y teléfono.
  v_recibe := nullif(btrim(regexp_replace(coalesce(v_dv->>'quienRecibe', ''), '\s+', ' ', 'g')), '');
  if v_recibe is not null then
    v_recibe_tel := (
      select regexp_replace(m[1], '[^0-9+]', '', 'g')
        from regexp_matches(v_recibe, '(\+?[0-9][0-9 .-]{6,}[0-9])', 'g') as m
       limit 1
    );
    v_recibe_nom := btrim(
      regexp_replace(
        case when v_recibe_tel is not null then regexp_replace(v_recibe, '\+?[0-9][0-9 .-]{6,}[0-9]', ' ', 'g') else v_recibe end,
        '\s+', ' ', 'g'
      ),
      E' \t\r\n,;:/·-'
    );
  end if;

  v_mapa := case when coalesce(v_dv->>'ubicacionUrl', '') ~* '^https?://' then btrim(v_dv->>'ubicacionUrl') end;

  -- 1) Pedido (com_proforma): lo que ven Pedidos tienda, la ficha y la tarjeta.
  select p.prf_id, p.prf_estado, coalesce(p.prf_detalle_proforma, '{}'::jsonb)
    into v_prf_id, v_prf_estado, v_det
    from comun_comercio.com_proforma p
   where p.prf_eliminado_en is null
     and lower(p.prf_negocio) = lower(p_negocio)
     and v_cod in (
       upper(btrim(coalesce(p.prf_detalle_proforma->>'codigo_orden', ''))),
       upper(btrim(coalesce(p.prf_detalle_proforma->>'codigo_proforma', '')))
     )
     and coalesce(p.prf_detalle_proforma->>'conversacion_id', '') in ('', p_conversacion_id::text)
   order by p.prf_creado_en desc
   limit 1;

  if v_prf_id is not null
     and upper(coalesce(v_prf_estado, '')) not in ('ENTREGADO', 'CANCELADO', 'ANULADO', 'RECHAZADA', 'RECHAZADO', 'ELIMINADO')
     and upper(coalesce(v_det->>'estado_taller', '')) not in ('ENTREGADO', 'ENTREGADO_CONFIRMADO') then
    v_det_orig := v_det;
    v_log := case when jsonb_typeof(v_det->'logistica_entrega') = 'object' then v_det->'logistica_entrega' else '{}'::jsonb end;
    v_tar := case when jsonb_typeof(v_det->'tarjeta') = 'object' then v_det->'tarjeta' else '{}'::jsonb end;
    v_sin_taller := coalesce(nullif(upper(btrim(v_det->>'estado_taller')), ''), 'PENDIENTE_ENVIO') = 'PENDIENTE_ENVIO';

    -- Datos viejos del enlace de pago ('entrega'), por si el chat ya no los tiene.
    if jsonb_typeof(v_det->'entrega') = 'object' then
      if coalesce(btrim(v_log->>'fecha_entrega'), '') = '' and coalesce(v_det->'entrega'->>'fecha', '') ~ '^\d{4}-\d{2}-\d{2}' then
        v_log := v_log || jsonb_build_object('fecha_entrega', left(v_det->'entrega'->>'fecha', 10));
      end if;
      if coalesce(btrim(v_log->>'franja_horaria'), '') = '' and nullif(btrim(v_det->'entrega'->>'franja'), '') is not null then
        v_log := v_log || jsonb_build_object('franja_horaria', btrim(v_det->'entrega'->>'franja'));
      end if;
    end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'direccionReferencia', v_ant->>'direccionReferencia', v_log->>'direccion');
    if v_val is not null then v_log := v_log || jsonb_build_object('direccion', v_val); end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(
      v_mapa,
      case when coalesce(v_ant->>'ubicacionUrl', '') ~* '^https?://' then v_ant->>'ubicacionUrl' end,
      v_log->>'enlace_mapa'
    );
    if v_val is not null then
      v_log := v_log || jsonb_build_object('enlace_mapa', v_val);
      v_lat := nullif(substring(v_val from '[?&](?:q|query|ll)=(-?[0-9]{1,2}\.[0-9]+),\s*-?[0-9]{1,3}\.[0-9]+'), '')::numeric;
      v_lng := nullif(substring(v_val from '[?&](?:q|query|ll)=-?[0-9]{1,2}\.[0-9]+,\s*(-?[0-9]{1,3}\.[0-9]+)'), '')::numeric;
      if v_lat is not null and v_lng is not null then
        v_log := v_log || jsonb_build_object('lat', v_lat, 'lng', v_lng);
      end if;
      if coalesce(v_dv->>'distanciaVialKm', '') ~ '^[0-9]+(\.[0-9]+)?$' then
        v_log := v_log || jsonb_build_object('distancia_vial_km', (v_dv->>'distanciaVialKm')::numeric);
      end if;
    end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'sectorReparto', v_ant->>'sectorReparto', v_log->>'sector_reparto');
    if v_val is not null then v_log := v_log || jsonb_build_object('sector_reparto', v_val); end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'sector', v_ant->>'sector', v_log->>'zona_detectada');
    if v_val is not null then v_log := v_log || jsonb_build_object('zona_detectada', v_val); end if;

    -- Fecha y hora: solo mientras el pedido no pasó al taller (después se coordinan a mano).
    if v_sin_taller or coalesce(btrim(v_log->>'fecha_entrega'), '') = '' then
      v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(
        case when coalesce(v_dv->>'fechaEntrega', '') ~ '^\d{4}-\d{2}-\d{2}$' then v_dv->>'fechaEntrega' end,
        v_ant->>'fechaEntrega',
        v_log->>'fecha_entrega'
      );
      if v_val is not null and v_val is distinct from v_log->>'fecha_entrega' then
        v_log := v_log || jsonb_build_object('fecha_entrega', v_val);
        v_fecha_cambio := true;
      end if;
    end if;
    if v_sin_taller or coalesce(btrim(v_log->>'franja_horaria'), '') = '' then
      v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'franjaHora', v_ant->>'franjaHora', v_log->>'franja_horaria');
      if v_val is not null and v_val is distinct from v_log->>'franja_horaria' then
        v_log := v_log || jsonb_build_object('franja_horaria', v_val);
        v_fecha_cambio := true;
      end if;
      v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'horaExacta', v_ant->>'horaExacta', v_log->>'hora_exacta');
      if v_val is not null then v_log := v_log || jsonb_build_object('hora_exacta', v_val); end if;
    end if;
    -- Si cambió la fecha de una reserva, se recalcula el día de elaboración.
    if v_fecha_cambio and v_sin_taller and nullif(btrim(v_det->>'fecha_elaboracion'), '') is not null
       and coalesce(v_log->>'fecha_entrega', '') ~ '^\d{4}-\d{2}-\d{2}' then
      v_det := v_det || jsonb_build_object(
        'fecha_elaboracion',
        to_char(comun_comercio.com_fn_fecha_elaboracion_pedido(left(v_log->>'fecha_entrega', 10)::date, v_log->>'franja_horaria'), 'YYYY-MM-DD')
      );
    end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'salaServicio', v_ant->>'salaServicio', v_log->>'sala_servicio');
    if v_val is not null then v_log := v_log || jsonb_build_object('sala_servicio', v_val); end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_recibe, v_ant->>'quienRecibe', v_log->>'destinatario_nombre');
    if v_val is not null then
      v_log := v_log || jsonb_build_object('destinatario_nombre', coalesce(nullif(v_recibe_nom, ''), v_recibe));
      if v_recibe_tel is not null then
        v_log := v_log || jsonb_build_object('destinatario_telefono', v_recibe_tel);
      end if;
    end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'notasEntrega', v_ant->>'notasEntrega', v_log->>'instrucciones_entrega');
    if v_val is not null then v_log := v_log || jsonb_build_object('instrucciones_entrega', v_val); end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'preferenciasDetalle', v_ant->>'preferenciasDetalle', v_det->>'colores');
    if v_val is not null then v_det := v_det || jsonb_build_object('colores', v_val); end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'extras', v_ant->>'extras', v_det->>'extras');
    if v_val is not null then v_det := v_det || jsonb_build_object('extras', v_val); end if;

    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'notasPedido', v_ant->>'notasPedido', v_det->>'notas_taller');
    if v_val is not null then v_det := v_det || jsonb_build_object('notas_taller', v_val); end if;

    if coalesce(v_det->>'foto_referencia_url', '') = '' and coalesce(v_dv->>'fotoReferenciaUrl', '') ~* '^https?://' then
      v_det := v_det || jsonb_build_object('foto_referencia_url', btrim(v_dv->>'fotoReferenciaUrl'));
    end if;

    -- Tarjeta: solo se completa si está vacía (la que escribió el cliente en su enlace manda).
    if coalesce(btrim(v_tar->>'mensaje'), '') = '' and nullif(btrim(coalesce(v_dv->>'dedicatoriaTarjeta', '')), '') is not null then
      v_tar := v_tar || jsonb_build_object('mensaje', btrim(v_dv->>'dedicatoriaTarjeta'));
    end if;
    if coalesce(btrim(v_tar->>'de'), '') = '' and nullif(btrim(coalesce(v_dv->>'firmaTarjeta', '')), '') is not null then
      v_tar := v_tar || jsonb_build_object('de', btrim(v_dv->>'firmaTarjeta'));
    end if;

    v_det := v_det || jsonb_build_object('logistica_entrega', v_log);
    if v_tar <> '{}'::jsonb then
      v_det := v_det || jsonb_build_object('tarjeta', v_tar);
    end if;
    if coalesce(v_det->>'conversacion_id', '') = '' then
      v_det := v_det || jsonb_build_object('conversacion_id', p_conversacion_id::text);
    end if;

    if v_det is distinct from v_det_orig then
      update comun_comercio.com_proforma
         set prf_detalle_proforma = v_det || jsonb_build_object('datos_chat_sincronizados_en', now()),
             prf_actualizado_en = now()
       where prf_id = v_prf_id;
    end if;
  end if;

  -- 2) Orden de taller (lo que ven Pedidos y Taller): misma regla que el pedido. Un dato que
  --    CAMBIÓ en el chat reemplaza el de la orden; si no cambió, solo se completa lo vacío.
  --    Fecha y franja solo mientras la orden no pasó a elaboración. La tarjeta, solo si está vacía.
  for v_ota in
    select o.ota_id, o.ota_estado_taller, o.ota_ubicacion_entrega, o.ota_enlace_mapa,
           o.ota_destinatario_fallecido, o.ota_sala_servicio, o.ota_colores, o.ota_fecha_entrega,
           o.ota_franja_horaria, o.ota_hora_especifica, o.ota_dedicatoria,
           coalesce(o.ota_detalle_orden, '{}'::jsonb) as det
      from comun_comercio.com_orden_taller o
     where o.ota_eliminado_en is null
       and lower(o.ota_negocio) = lower(p_negocio)
       and (upper(o.ota_codigo) = v_cod or (v_prf_id is not null and o.ota_proforma_id = v_prf_id))
       and upper(coalesce(o.ota_estado_taller, '')) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO')
     limit 3
  loop
    v_ota_det := v_ota.det;
    v_ota_sin_elaborar := upper(coalesce(v_ota.ota_estado_taller, '')) in ('', 'PENDIENTE_ENVIO', 'PENDIENTE', 'NUEVO');

    v_ota_ubic := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'direccionReferencia', v_ant->>'direccionReferencia', v_ota.ota_ubicacion_entrega);
    v_ota_mapa := comun_comercio.com_fn_interno_valor_chat_para_pedido(
      v_mapa,
      case when coalesce(v_ant->>'ubicacionUrl', '') ~* '^https?://' then v_ant->>'ubicacionUrl' end,
      v_ota.ota_enlace_mapa
    );
    v_ota_recibe := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_recibe, v_ant->>'quienRecibe', v_ota.ota_destinatario_fallecido);
    v_ota_sala := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'salaServicio', v_ant->>'salaServicio', v_ota.ota_sala_servicio);
    v_ota_colores := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'preferenciasDetalle', v_ant->>'preferenciasDetalle', v_ota.ota_colores);
    v_ota_fecha := null;
    v_ota_franja := null;
    v_ota_hora := null;
    if v_ota_sin_elaborar or v_ota.ota_fecha_entrega is null then
      v_ota_fecha := comun_comercio.com_fn_interno_valor_chat_para_pedido(
        case when coalesce(v_dv->>'fechaEntrega', '') ~ '^\d{4}-\d{2}-\d{2}$' then v_dv->>'fechaEntrega' end,
        v_ant->>'fechaEntrega',
        v_ota.ota_fecha_entrega::text
      );
    end if;
    if v_ota_sin_elaborar or coalesce(btrim(v_ota.ota_franja_horaria), '') = '' then
      v_ota_franja := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'franjaHora', v_ant->>'franjaHora', v_ota.ota_franja_horaria);
      v_ota_hora := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'horaExacta', v_ant->>'horaExacta', v_ota.ota_hora_especifica);
    end if;

    -- Detalle de la orden: sector, teléfono de quien recibe e indicaciones de entrega
    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'sectorReparto', v_ant->>'sectorReparto', v_ota_det->>'sector_reparto');
    if v_val is not null then v_ota_det := v_ota_det || jsonb_build_object('sector_reparto', v_val); end if;
    if v_ota_recibe is not null then
      v_ota_det := v_ota_det || jsonb_build_object('destinatario_nombre', coalesce(nullif(v_recibe_nom, ''), v_recibe));
      if v_recibe_tel is not null then
        v_ota_det := v_ota_det || jsonb_build_object('destinatario_telefono', v_recibe_tel);
      end if;
    end if;
    v_val := comun_comercio.com_fn_interno_valor_chat_para_pedido(v_dv->>'notasEntrega', v_ant->>'notasEntrega', v_ota_det->>'instrucciones_entrega');
    if v_val is not null then v_ota_det := v_ota_det || jsonb_build_object('instrucciones_entrega', v_val); end if;

    update comun_comercio.com_orden_taller o
       set ota_ubicacion_entrega = coalesce(v_ota_ubic, o.ota_ubicacion_entrega),
           ota_enlace_mapa = coalesce(v_ota_mapa, o.ota_enlace_mapa),
           ota_destinatario_fallecido = coalesce(case when v_ota_recibe is not null then coalesce(nullif(v_recibe_nom, ''), v_recibe) end, o.ota_destinatario_fallecido),
           ota_sala_servicio = coalesce(v_ota_sala, o.ota_sala_servicio),
           ota_colores = coalesce(v_ota_colores, o.ota_colores),
           ota_fecha_entrega = coalesce(v_ota_fecha::date, o.ota_fecha_entrega),
           ota_franja_horaria = coalesce(v_ota_franja, o.ota_franja_horaria),
           ota_hora_especifica = coalesce(v_ota_hora, o.ota_hora_especifica),
           ota_dedicatoria = case
             when coalesce(btrim(o.ota_dedicatoria), '') = '' and nullif(btrim(coalesce(v_dv->>'dedicatoriaTarjeta', '')), '') is not null
               then btrim(v_dv->>'dedicatoriaTarjeta')
             else o.ota_dedicatoria
           end,
           ota_detalle_orden = v_ota_det,
           ota_actualizado_en = now()
     where o.ota_id = v_ota.ota_id
       and (
         (v_ota_ubic is not null and v_ota_ubic is distinct from o.ota_ubicacion_entrega)
         or (v_ota_mapa is not null and v_ota_mapa is distinct from o.ota_enlace_mapa)
         or (v_ota_recibe is not null and coalesce(nullif(v_recibe_nom, ''), v_recibe) is distinct from o.ota_destinatario_fallecido)
         or (v_ota_sala is not null and v_ota_sala is distinct from o.ota_sala_servicio)
         or (v_ota_colores is not null and v_ota_colores is distinct from o.ota_colores)
         or (v_ota_fecha is not null and v_ota_fecha::date is distinct from o.ota_fecha_entrega)
         or (v_ota_franja is not null and v_ota_franja is distinct from o.ota_franja_horaria)
         or (v_ota_hora is not null and v_ota_hora is distinct from o.ota_hora_especifica)
         or (coalesce(btrim(o.ota_dedicatoria), '') = '' and nullif(btrim(coalesce(v_dv->>'dedicatoriaTarjeta', '')), '') is not null)
         or v_ota_det is distinct from v_ota.det
       );
    if found then
      v_ota_cambios := v_ota_cambios + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'proformaId', v_prf_id, 'ordenesActualizadas', v_ota_cambios);
end;
$$;

revoke all on function comun_comercio.com_fn_interno_sincronizar_pedido_desde_chat(text, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_interno_sincronizar_pedido_desde_chat(text, uuid, jsonb, jsonb) to service_role;


-- b) Corregir pedidos abiertos con «Quién recibe» = compradora y otra persona en el chat --------
do $$
declare
  r record;
  v_recibe text;
  v_tel text;
  v_nom text;
begin
  for r in
    select o.ota_id, o.ota_destinatario_fallecido, coalesce(o.ota_detalle_orden, '{}'::jsonb) as det,
           c.cnv_detalle_conversacion->'datos_venta' as dv
      from comun_comercio.com_orden_taller o
      join comun_agentes.agc_conversacion c on c.cnv_id = o.ota_conversacion_id
     where o.ota_eliminado_en is null
       and upper(coalesce(o.ota_estado_taller, '')) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO')
       and o.ota_fecha_entrega >= (now() at time zone 'America/Guayaquil')::date - 1
       and nullif(btrim(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'quienRecibe', '')), '') is not null
       and (
         coalesce(btrim(o.ota_destinatario_fallecido), '') = ''
         or lower(btrim(o.ota_destinatario_fallecido)) = lower(btrim(coalesce(o.ota_cliente_solicita, '')))
       )
  loop
    v_recibe := btrim(regexp_replace(r.dv->>'quienRecibe', '\s+', ' ', 'g'));
    v_tel := (
      select regexp_replace(m[1], '[^0-9+]', '', 'g')
        from regexp_matches(v_recibe, '(\+?[0-9][0-9 .-]{6,}[0-9])', 'g') as m
       limit 1
    );
    v_nom := btrim(
      regexp_replace(
        case when v_tel is not null then regexp_replace(v_recibe, '\+?[0-9][0-9 .-]{6,}[0-9]', ' ', 'g') else v_recibe end,
        '\s+', ' ', 'g'
      ),
      E' \t\r\n,;:/·-'
    );
    v_nom := coalesce(nullif(v_nom, ''), v_recibe);
    if lower(v_nom) is distinct from lower(btrim(coalesce(r.ota_destinatario_fallecido, ''))) then
      update comun_comercio.com_orden_taller
         set ota_destinatario_fallecido = v_nom,
             ota_detalle_orden = r.det
               || jsonb_build_object('destinatario_nombre', v_nom)
               || case when v_tel is not null then jsonb_build_object('destinatario_telefono', v_tel) else '{}'::jsonb end,
             ota_actualizado_en = now()
       where ota_id = r.ota_id;
    end if;
  end loop;
end $$;
