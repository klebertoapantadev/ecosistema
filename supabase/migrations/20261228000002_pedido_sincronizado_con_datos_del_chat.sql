-- =====================================================================================
-- El pedido toma los datos que el chat ya recolectó (28-dic-2026, pedido TNK-LNK-0077, chat 27c509f0)
--
-- Problema: en "Datos recolectados" del chat estaba todo (dirección, pin de Maps, sector Norte,
-- fecha y hora), pero el pedido salió con "Sin dirección", "Sin ubicación de Google Maps" y
-- "Sector: Por asignar".
--  1) El pedido se crea al tocar "Vía Transferencia" (com_fn_omnicanal_crear_link_pago_webhook) y
--     guarda la dirección en prf_detalle_proforma->'entrega', que Pedidos, Taller y la ficha no leen
--     (leen 'logistica_entrega').
--  2) Lo que el chat recoge DESPUÉS de crear el pedido (quién recibe, notas, cambios de dirección)
--     no se copiaba al pedido: solo se copiaba al guardar a mano desde el panel, y solo si el pedido
--     ya estaba en el taller.
--  3) Al llegar el pin de Maps, la dirección escrita por el cliente ("edificio Centro financiero,
--     Amazonas y Pereira") se reemplazaba por la del mapa y se perdía.
--
-- Cambios:
--  a) comun_comercio.com_fn_interno_sincronizar_pedido_desde_chat(...): copia al pedido del chat
--     (datos_venta.codigoPedido) la dirección, el pin, el sector de reparto, fecha/hora (si aún no
--     pasó al taller), sala, quién recibe, notas de entrega, colores y extras. Un dato se copia si
--     cambió en el chat o si el pedido no lo tiene; la tarjeta solo se completa si está vacía (la que
--     escribió el cliente en su enlace no se toca). En la orden de taller solo completa lo vacío.
--  b) Trigger AFTER UPDATE en agc_conversacion: corre cada vez que cambian los datos del chat.
--  c) Trigger BEFORE UPDATE: cuando el pin reemplaza una dirección escrita, esa dirección queda en
--     "Notas de entrega" como "Indicación del cliente: …".
--  d) Carga inicial: completa los pedidos abiertos (entrega desde ayer) con lo que tiene su chat.
-- Se puede ejecutar más de una vez.
-- =====================================================================================

-- Valor del chat que corresponde copiar: si cambió en este guardado o si el pedido no lo tiene.
create or replace function comun_comercio.com_fn_interno_valor_chat_para_pedido(
  p_nuevo text,
  p_anterior text,
  p_actual text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when nullif(btrim(coalesce(p_nuevo, '')), '') is null then null
    when btrim(p_nuevo) is distinct from nullif(btrim(coalesce(p_anterior, '')), '') then btrim(p_nuevo)
    when nullif(btrim(coalesce(p_actual, '')), '') is null then btrim(p_nuevo)
    else null
  end;
$$;

-- a) Copiar los datos del chat al pedido vinculado ----------------------------------------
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

  -- 2) Orden de taller: solo se completan los datos que le faltan (lo demás lo maneja el taller).
  for v_ota in
    select o.ota_id, o.ota_ubicacion_entrega, o.ota_enlace_mapa, o.ota_destinatario_fallecido,
           o.ota_sala_servicio, o.ota_colores, coalesce(o.ota_detalle_orden, '{}'::jsonb) as det
      from comun_comercio.com_orden_taller o
     where o.ota_eliminado_en is null
       and lower(o.ota_negocio) = lower(p_negocio)
       and (upper(o.ota_codigo) = v_cod or (v_prf_id is not null and o.ota_proforma_id = v_prf_id))
       and upper(coalesce(o.ota_estado_taller, '')) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO')
     limit 3
  loop
    v_ota_det := v_ota.det;
    if coalesce(btrim(v_ota_det->>'sector_reparto'), '') = '' and nullif(btrim(coalesce(v_dv->>'sectorReparto', '')), '') is not null then
      v_ota_det := v_ota_det || jsonb_build_object('sector_reparto', btrim(v_dv->>'sectorReparto'));
    end if;
    update comun_comercio.com_orden_taller o
       set ota_ubicacion_entrega = coalesce(nullif(btrim(o.ota_ubicacion_entrega), ''), nullif(btrim(coalesce(v_dv->>'direccionReferencia', '')), '')),
           ota_enlace_mapa = coalesce(nullif(btrim(o.ota_enlace_mapa), ''), v_mapa),
           ota_destinatario_fallecido = coalesce(nullif(btrim(o.ota_destinatario_fallecido), ''), v_recibe),
           ota_sala_servicio = coalesce(nullif(btrim(o.ota_sala_servicio), ''), nullif(btrim(coalesce(v_dv->>'salaServicio', '')), '')),
           ota_colores = coalesce(nullif(btrim(o.ota_colores), ''), nullif(btrim(coalesce(v_dv->>'preferenciasDetalle', '')), '')),
           ota_detalle_orden = v_ota_det,
           ota_actualizado_en = now()
     where o.ota_id = v_ota.ota_id
       and (
         (coalesce(btrim(o.ota_ubicacion_entrega), '') = '' and nullif(btrim(coalesce(v_dv->>'direccionReferencia', '')), '') is not null)
         or (coalesce(btrim(o.ota_enlace_mapa), '') = '' and v_mapa is not null)
         or (coalesce(btrim(o.ota_destinatario_fallecido), '') = '' and v_recibe is not null)
         or (coalesce(btrim(o.ota_sala_servicio), '') = '' and nullif(btrim(coalesce(v_dv->>'salaServicio', '')), '') is not null)
         or (coalesce(btrim(o.ota_colores), '') = '' and nullif(btrim(coalesce(v_dv->>'preferenciasDetalle', '')), '') is not null)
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

-- b) Trigger: cada cambio de los datos del chat llega a su pedido ---------------------------
create or replace function comun_comercio.com_fn_trg_conversacion_sincronizar_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(btrim(new.cnv_detalle_conversacion->'datos_venta'->>'codigoPedido'), '') = '' then
    return null;
  end if;
  begin
    perform comun_comercio.com_fn_interno_sincronizar_pedido_desde_chat(
      new.cnv_negocio,
      new.cnv_id,
      new.cnv_detalle_conversacion->'datos_venta',
      old.cnv_detalle_conversacion->'datos_venta'
    );
  exception when others then
    -- Nunca bloquear el chat por la copia al pedido.
    raise warning 'No se pudo copiar los datos del chat % a su pedido: %', new.cnv_id, sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists trg_agc_conversacion_sincronizar_pedido on comun_agentes.agc_conversacion;
create trigger trg_agc_conversacion_sincronizar_pedido
  after update of cnv_detalle_conversacion on comun_agentes.agc_conversacion
  for each row
  when ((old.cnv_detalle_conversacion->'datos_venta') is distinct from (new.cnv_detalle_conversacion->'datos_venta'))
  execute function comun_comercio.com_fn_trg_conversacion_sincronizar_pedido();

-- c) La dirección escrita por el cliente no se pierde cuando llega el pin ------------------
create or replace function comun_comercio.com_fn_trg_conversacion_conservar_direccion_escrita()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ant jsonb := coalesce(old.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_nue jsonb := coalesce(new.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_txt text := nullif(btrim(coalesce(v_ant->>'direccionReferencia', '')), '');
begin
  if v_txt is not null
     and length(v_txt) >= 6
     and coalesce(btrim(v_ant->>'ubicacionUrl'), '') = ''
     and coalesce(v_nue->>'ubicacionUrl', '') ~* '^https?://'
     and nullif(btrim(coalesce(v_nue->>'direccionReferencia', '')), '') is distinct from v_txt
     and coalesce(btrim(v_nue->>'notasEntrega'), '') = ''
     and v_txt !~* 'https?://'
     and v_txt !~* '^pin\s+gps'
     and jsonb_typeof(new.cnv_detalle_conversacion->'datos_venta') = 'object' then
    new.cnv_detalle_conversacion := jsonb_set(
      new.cnv_detalle_conversacion,
      '{datos_venta,notasEntrega}',
      to_jsonb('Indicación del cliente: ' || left(v_txt, 220)),
      true
    );
  end if;
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists trg_agc_conversacion_conservar_direccion_escrita on comun_agentes.agc_conversacion;
create trigger trg_agc_conversacion_conservar_direccion_escrita
  before update of cnv_detalle_conversacion on comun_agentes.agc_conversacion
  for each row
  when ((old.cnv_detalle_conversacion->'datos_venta'->>'ubicacionUrl') is distinct from (new.cnv_detalle_conversacion->'datos_venta'->>'ubicacionUrl'))
  execute function comun_comercio.com_fn_trg_conversacion_conservar_direccion_escrita();

-- d) Carga inicial: pedidos abiertos con entrega desde ayer (solo completa lo vacío) --------
do $do$
declare
  r record;
  v_res jsonb;
  v_n int := 0;
  v_desde text := to_char((now() at time zone 'America/Guayaquil')::date - 1, 'YYYY-MM-DD');
begin
  for r in
    select c.cnv_id, c.cnv_negocio, c.cnv_detalle_conversacion->'datos_venta' as dv
      from comun_agentes.agc_conversacion c
     where c.cnv_eliminado_en is null
       and coalesce(btrim(c.cnv_detalle_conversacion->'datos_venta'->>'codigoPedido'), '') <> ''
       and coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'fechaEntrega', '') >= v_desde
  loop
    begin
      v_res := comun_comercio.com_fn_interno_sincronizar_pedido_desde_chat(r.cnv_negocio, r.cnv_id, r.dv, r.dv);
      if v_res->>'proformaId' is not null then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise warning 'Carga inicial chat %: %', r.cnv_id, sqlerrm;
    end;
  end loop;
  raise notice 'Pedidos revisados con los datos de su chat: %', v_n;
end
$do$;

-- Verificación: el pedido del chat 27c509f0 (TNK-LNK-0077) debe tener dirección, mapa y sector.
select p.prf_detalle_proforma->>'codigo_orden' as codigo,
       p.prf_detalle_proforma->'logistica_entrega'->>'direccion' as direccion,
       p.prf_detalle_proforma->'logistica_entrega'->>'enlace_mapa' as mapa,
       p.prf_detalle_proforma->'logistica_entrega'->>'sector_reparto' as sector
  from comun_comercio.com_proforma p
 where p.prf_detalle_proforma->>'codigo_orden' = 'TNK-LNK-0077';
