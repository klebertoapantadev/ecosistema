-- ==============================================================================
-- Migración: 20261216000003_sanitizacion_pci_plux_y_trazabilidad.sql
-- Requerimientos: PLT-009 / TNK-002 / TRQ-ADM-004 / Certificación Producción PagoPlux
-- Descripción:
--   Garantiza cumplimiento PCI-DSS SAQ-A en la base de datos preservando 100% la
--   trazabilidad operativa (estados, montos, impuestos, ID de transacción, código
--   de autorización, fechas y datos comerciales del cliente), omitiendo y bloqueando
--   cualquier dato de tarjeta (PAN, dígitos parciales/cardInfo, CVV, expiración,
--   marca/tipo de tarjeta, payload raw de pasarela):
--     1. `com_fn_sanitizar_notificacion_plux(jsonb)`: lista blanca estricta de
--        campos no-PCI para conciliación (id_transaccion, token, extras, state,
--        amount, taxes, fecha, acquirer, mid, tid, deferred, paymentType).
--     2. Trigger `BEFORE INSERT OR UPDATE` `com_tr_00_sanitizar_pci_transaccion_pago`
--        en `comun_comercio.com_transaccion_pago` (ejecuta ANTES de auditoría) que
--        anula columnas `pag_tarjeta_*` y sanitiza cualquier payload webhook/paybox.
--     3. Actualiza `com_fn_confirmar_pago_plux` para omitir campos PCI en
--        `com_transaccion_pago` y `com_proforma.prf_detalle_proforma.ultimo_pago_plux`.
--     4. Limpia registros históricos de pruebas sandbox en `com_transaccion_pago`,
--        `com_proforma`, `com_orden_taller`, `seg_usuario` y `comun_auditoria.aud_registro`
--        sin perder estados, montos, IDs de transacción ni datos del cliente.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Lista blanca estricta de campos no-PCI para notificaciones PLUX
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_sanitizar_notificacion_plux(p_payload jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_src jsonb;
  v_out jsonb := '{}'::jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    return '{}'::jsonb;
  end if;

  v_src := case
    when jsonb_typeof(p_payload->'detail') = 'object' then p_payload || (p_payload->'detail')
    else p_payload
  end;

  -- Solo campos estrictamente no-PCI para trazabilidad y conciliación contable.
  -- Se excluyen explícitamente: cardInfo, cardNumber, pan, cvv, cvc, expDate,
  -- expiration, expiry, cardIssuer, cardType, track1, track2 y datos crudos de tarjeta.
  if v_src ? 'id_transaccion' then
    v_out := v_out || jsonb_build_object('id_transaccion', v_src->'id_transaccion');
  elsif v_src ? 'idTransaction' then
    v_out := v_out || jsonb_build_object('id_transaccion', v_src->'idTransaction');
  end if;

  if v_src ? 'token' then v_out := v_out || jsonb_build_object('token', v_src->'token'); end if;
  if v_src ? 'extras' then v_out := v_out || jsonb_build_object('extras', v_src->'extras'); end if;
  if v_src ? 'state' then v_out := v_out || jsonb_build_object('state', v_src->'state'); end if;
  if v_src ? 'status' then v_out := v_out || jsonb_build_object('status', v_src->'status'); end if;
  if v_src ? 'amount' then v_out := v_out || jsonb_build_object('amount', v_src->'amount'); end if;
  if v_src ? 'amountAuthorized' then v_out := v_out || jsonb_build_object('amountAuthorized', v_src->'amountAuthorized'); end if;
  if v_src ? 'amountWoTaxes' then v_out := v_out || jsonb_build_object('amountWoTaxes', v_src->'amountWoTaxes'); end if;
  if v_src ? 'amountWTaxes' then v_out := v_out || jsonb_build_object('amountWTaxes', v_src->'amountWTaxes'); end if;
  if v_src ? 'taxesValue' then v_out := v_out || jsonb_build_object('taxesValue', v_src->'taxesValue'); end if;
  if v_src ? 'porcentajeImpuesto' then v_out := v_out || jsonb_build_object('porcentajeImpuesto', v_src->'porcentajeImpuesto'); end if;
  if v_src ? 'deferred' then v_out := v_out || jsonb_build_object('deferred', v_src->'deferred'); end if;
  if v_src ? 'interests' then v_out := v_out || jsonb_build_object('interests', v_src->'interests'); end if;
  if v_src ? 'interestValue' then v_out := v_out || jsonb_build_object('interestValue', v_src->'interestValue'); end if;
  if v_src ? 'paymentType' then v_out := v_out || jsonb_build_object('paymentType', v_src->'paymentType'); end if;
  if v_src ? 'tipoPago' then v_out := v_out || jsonb_build_object('tipoPago', v_src->'tipoPago'); end if;
  if v_src ? 'acquirer' then v_out := v_out || jsonb_build_object('acquirer', v_src->'acquirer'); end if;
  if v_src ? 'mid' then v_out := v_out || jsonb_build_object('mid', v_src->'mid'); end if;
  if v_src ? 'tid' then v_out := v_out || jsonb_build_object('tid', v_src->'tid'); end if;
  if v_src ? 'fecha' then v_out := v_out || jsonb_build_object('fecha', v_src->'fecha'); end if;
  if v_src ? 'description' then v_out := v_out || jsonb_build_object('description', v_src->'description'); end if;

  return v_out;
end;
$$;

-- ------------------------------------------------------------------------------
-- 2. Trigger BEFORE INSERT OR UPDATE en com_transaccion_pago (bloqueo PCI en BDD)
--    Nombre con prefijo `00_` para ejecutarse antes de cualquier otro trigger y
--    estrictamente antes de `aud_fn_auditar_tabla()` (AFTER).
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_trigger_sanitizar_pci_transaccion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_det jsonb;
begin
  -- Nunca persistir datos de tarjeta en columnas ni en JSONB de transacciones
  new.pag_tarjeta_tipo := null;
  new.pag_tarjeta_marca := null;
  new.pag_tarjeta_ultimos_digitos := null;

  v_det := coalesce(new.pag_detalle_transaccion, '{}'::jsonb);
  if jsonb_typeof(v_det) = 'object' then
    -- Eliminar claves PCI si alguna capa intentó escribirlas en raíz
    v_det := v_det
      - 'cardInfo' - 'cardNumber' - 'pan' - 'cvv' - 'cvc' - 'cvv2'
      - 'expDate' - 'expiration' - 'expiry' - 'cardExpMonth' - 'cardExpYear'
      - 'cardIssuer' - 'cardType' - 'track1' - 'track2' - 'respuesta_raw';

    if v_det ? 'webhook' and jsonb_typeof(v_det->'webhook') = 'object' then
      v_det := jsonb_set(
        v_det,
        '{webhook}',
        comun_comercio.com_fn_sanitizar_notificacion_plux(v_det->'webhook'),
        true
      );
    end if;

    if v_det ? 'paybox_on_authorize' and jsonb_typeof(v_det->'paybox_on_authorize') = 'object' then
      v_det := jsonb_set(
        v_det,
        '{paybox_on_authorize}',
        comun_comercio.com_fn_sanitizar_notificacion_plux(v_det->'paybox_on_authorize'),
        true
      );
    end if;

    new.pag_detalle_transaccion := v_det;
  end if;

  return new;
end;
$$;

drop trigger if exists com_tr_00_sanitizar_pci_transaccion_pago on comun_comercio.com_transaccion_pago;
create trigger com_tr_00_sanitizar_pci_transaccion_pago
  before insert or update on comun_comercio.com_transaccion_pago
  for each row
  execute function comun_comercio.com_fn_trigger_sanitizar_pci_transaccion();

-- ------------------------------------------------------------------------------
-- 3. Actualizar com_fn_confirmar_pago_plux (trazabilidad completa, cero PCI)
-- ------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_confirmar_pago_plux(p_negocio text, p_notificacion jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_facturacion.fac_fn_negocio_canonico(coalesce(p_negocio, 'tranqi'));
  v_payload jsonb;
  v_webhook_limpio jsonb;
  v_pago comun_comercio.com_transaccion_pago%rowtype;
  v_variante comun_comercio.com_variante%rowtype;
  v_prf comun_comercio.com_proforma%rowtype;
  v_prf_id uuid;
  v_modalidad text;
  v_nuevo_abonado numeric(12,2);
  v_saldo numeric(12,2);
  v_nuevo_estado_prf text;
  v_visible_taller boolean := true;
  v_estado_raw text;
  v_estado text;
  v_motivo text;
  v_monto numeric;
  v_frecuencia text;
  v_suscripcion uuid;
  v_id_trx text;
  v_autorizacion text;
  v_factura_snap jsonb;
begin
  v_payload := case
    when jsonb_typeof(p_notificacion->'detail') = 'object' then p_notificacion || (p_notificacion->'detail')
    else coalesce(p_notificacion, '{}'::jsonb)
  end;

  select * into v_pago
  from comun_comercio.com_transaccion_pago
  where pag_negocio = v_negocio
    and pag_identificador_cliente = v_payload->>'extras'
    and pag_pasarela = 'PLUX'
    and pag_eliminado_en is null
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'PAGO_DESCONOCIDO');
  end if;

  if v_pago.pag_estado <> 'PENDIENTE' then
    return jsonb_build_object(
      'ok', true,
      'repetido', true,
      'estado', v_pago.pag_estado,
      'id_transaccion', v_pago.pag_transaccion_pasarela_id,
      'autorizacion', v_pago.pag_autorizacion_codigo,
      'factura_electronica', v_pago.pag_detalle_transaccion->'factura_electronica'
    );
  end if;

  v_monto := case
    when coalesce(v_payload->>'amount', '') ~ '^[0-9]+(\.[0-9]+)?$' then (v_payload->>'amount')::numeric
    else v_pago.pag_monto_total
  end;

  v_estado_raw := upper(trim(coalesce(v_payload->>'state', v_payload->>'estado', v_payload->>'status', '')));

  if v_estado_raw not in ('PAGADO', 'APROBADO', 'SUCCEEDED', 'SUCCEDED') then
    v_estado := 'RECHAZADO';
    v_motivo := coalesce(nullif(v_estado_raw, ''), 'SIN_ESTADO');
  elsif v_monto is null or abs(v_monto - v_pago.pag_monto_total) >= 0.005 then
    v_estado := 'RECHAZADO';
    v_motivo := 'MONTO_DISTINTO';
  else
    v_estado := 'APROBADO';
  end if;

  v_id_trx := coalesce(v_payload->>'id_transaccion', v_payload->>'idTransaction', v_payload->>'token');
  v_autorizacion := coalesce(v_payload->>'token', v_id_trx);
  v_webhook_limpio := comun_comercio.com_fn_sanitizar_notificacion_plux(v_payload);

  update comun_comercio.com_transaccion_pago
     set pag_estado = v_estado,
         pag_transaccion_pasarela_id = v_id_trx,
         pag_autorizacion_codigo = v_autorizacion,
         pag_tarjeta_tipo = null,
         pag_tarjeta_marca = null,
         pag_tarjeta_ultimos_digitos = null,
         pag_confirmado_en = case when v_estado = 'APROBADO' then now() end,
         pag_detalle_transaccion = pag_detalle_transaccion
           || jsonb_build_object('webhook', v_webhook_limpio, 'motivo', v_motivo),
         pag_actualizado_en = now()
   where pag_id = v_pago.pag_id;

  if v_estado <> 'APROBADO' then
    return jsonb_build_object(
      'ok', true,
      'estado', v_estado,
      'motivo', v_motivo,
      'id_transaccion', v_id_trx
    );
  end if;

  -- A) Si corresponde a variante de suscripción
  if (v_pago.pag_detalle_transaccion ? 'variante_id') and (v_pago.pag_detalle_transaccion->>'variante_id') ~* '^[0-9a-f-]{36}$' then
    select * into v_variante
    from comun_comercio.com_variante
    where var_id = (v_pago.pag_detalle_transaccion->>'variante_id')::uuid;

    if found and v_pago.pag_cliente_id is not null
       and (v_variante.var_tipo_oferta like 'RECURRENTE%' or v_variante.var_frecuencia_recurrencia is not null) then
      v_frecuencia := coalesce(v_variante.var_frecuencia_recurrencia,
                               case when v_variante.var_tipo_oferta = 'RECURRENTE_ANUAL' then 'ANUAL' else 'MENSUAL' end);

      update comun_comercio.com_suscripcion
         set sub_estado = 'CANCELADA',
             sub_cancelado_en = now(),
             sub_actualizado_en = now()
       where sub_negocio = v_pago.pag_negocio
         and sub_cliente_id = v_pago.pag_cliente_id
         and sub_estado = 'ACTIVA'
         and sub_eliminado_en is null;

      insert into comun_comercio.com_suscripcion (
        sub_negocio, sub_cliente_id, sub_variante_id, sub_estado, sub_frecuencia,
        sub_monto_periodo, sub_proximo_cobro_en, sub_ultimo_cobro_en, sub_detalle_suscripcion
      )
      values (
        v_pago.pag_negocio, v_pago.pag_cliente_id, v_variante.var_id, 'ACTIVA', v_frecuencia,
        v_pago.pag_monto_total,
        now() + case v_frecuencia
                  when 'SEMANAL' then interval '7 days'
                  when 'QUINCENAL' then interval '15 days'
                  when 'ANUAL' then interval '1 year'
                  else interval '1 month'
                end,
        now(),
        jsonb_build_object('pago_id', v_pago.pag_id, 'pasarela', 'PLUX', 'id_transaccion', v_id_trx)
      )
      returning sub_id into v_suscripcion;

      update comun_comercio.com_transaccion_pago
         set pag_referencia_id = v_suscripcion
       where pag_id = v_pago.pag_id;
    end if;
  end if;

  -- B) Si corresponde a Pedido de Tienda o Proforma de Evento
  v_prf_id := coalesce(
    v_pago.pag_referencia_id,
    case
      when (v_pago.pag_detalle_transaccion->>'proforma_id') ~* '^[0-9a-f-]{36}$'
      then (v_pago.pag_detalle_transaccion->>'proforma_id')::uuid
      else null
    end
  );

  if v_prf_id is not null then
    select * into v_prf
    from comun_comercio.com_proforma
    where prf_id = v_prf_id and prf_negocio = v_pago.pag_negocio
    for update;

    if found then
      v_modalidad := upper(coalesce(v_pago.pag_detalle_transaccion->>'modalidad_cobro', 'TOTAL_100'));
      v_nuevo_abonado := round((coalesce((v_prf.prf_detalle_proforma->>'monto_abonado_usd')::numeric, 0) + v_pago.pag_monto_total)::numeric, 2);
      v_saldo := greatest(0, round((v_prf.prf_total - v_nuevo_abonado)::numeric, 2));
      v_nuevo_estado_prf := case
        when v_saldo > 0.02 and v_modalidad = 'RESERVA_70' then 'RESERVADA_70'
        when coalesce(v_prf.prf_detalle_proforma->>'tipo_origen', '') = 'PROFORMA_EVENTO' then 'APROBADA'
        else 'NUEVO_CONFIRMADO'
      end;
      v_visible_taller := comun_comercio.com_fn_estado_pedido_visible_en_taller(v_prf.prf_negocio, v_nuevo_estado_prf);

      update comun_comercio.com_proforma
         set prf_estado = v_nuevo_estado_prf,
             prf_detalle_proforma = coalesce(prf_detalle_proforma, '{}'::jsonb) || jsonb_build_object(
               'estado', v_nuevo_estado_prf,
               'metodo_pago', 'plux',
               'modalidad_ultimo_cobro', v_modalidad,
               'monto_abonado_usd', v_nuevo_abonado,
               'saldo_pendiente_usd', v_saldo,
               'ultimo_pago_plux', jsonb_build_object(
                 'pago_id', v_pago.pag_id,
                 'identificador', v_pago.pag_identificador_cliente,
                 'id_transaccion', v_id_trx,
                 'autorizacion', v_autorizacion,
                 'estado', v_estado,
                 'monto_usd', v_pago.pag_monto_total,
                 'confirmado_en', now(),
                 'resumen_plux', v_webhook_limpio
               ),
               'variacion_aceptada', true
             ),
             prf_actualizado_en = now()
       where prf_id = v_prf.prf_id;

      if to_regclass('comun_comercio.com_orden_taller') is not null then
        update comun_comercio.com_orden_taller
           set ota_estado_pago = v_nuevo_estado_prf,
               ota_estado_taller = case
                 when v_visible_taller and ota_estado_taller = 'PENDIENTE_ENVIO' then 'ENVIADO_TALLER'
                 else ota_estado_taller
               end,
               ota_enviado_taller_en = case
                 when v_visible_taller then coalesce(ota_enviado_taller_en, now())
                 else ota_enviado_taller_en
               end,
               ota_actualizado_en = now()
         where ota_proforma_id = v_prf.prf_id
           and ota_eliminado_en is null;
      end if;

      if nullif(trim(v_prf.prf_detalle_proforma->>'grupo_proforma_id'), '') is not null then
        update comun_comercio.com_proforma
           set prf_estado = 'NO_ACEPTADA',
               prf_detalle_proforma = coalesce(prf_detalle_proforma, '{}'::jsonb) || jsonb_build_object(
                 'estado', 'NO_ACEPTADA',
                 'descartada_por_pago_id', v_prf.prf_id
               ),
               prf_actualizado_en = now()
         where prf_negocio = v_prf.prf_negocio
           and prf_eliminado_en is null
           and prf_id <> v_prf.prf_id
           and prf_estado in ('ENVIADA', 'PENDIENTE_PAGO')
           and coalesce(prf_detalle_proforma->>'grupo_proforma_id', '') = (v_prf.prf_detalle_proforma->>'grupo_proforma_id');
      end if;
    end if;
  end if;

  select pag_detalle_transaccion->'factura_electronica'
  into v_factura_snap
  from comun_comercio.com_transaccion_pago
  where pag_id = v_pago.pag_id;

  return jsonb_build_object(
    'ok', true,
    'estado', v_estado,
    'id_transaccion', v_id_trx,
    'autorizacion', v_autorizacion,
    'suscripcion_id', v_suscripcion,
    'proforma_id', v_prf_id,
    'factura_electronica', v_factura_snap
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_confirmar_pago_plux(text, jsonb) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_confirmar_pago_plux(text, jsonb) to service_role;

-- ------------------------------------------------------------------------------
-- 4. Saneamiento histórico de registros de pruebas sandbox (preservando estados,
--    montos, IDs de transacción, códigos de autorización y datos de cliente)
-- ------------------------------------------------------------------------------

-- 4a) com_transaccion_pago: el trigger BEFORE UPDATE sanitiza automáticamente
--     `pag_tarjeta_*`, `webhook`, `paybox_on_authorize` y `respuesta_raw`.
update comun_comercio.com_transaccion_pago
   set pag_tarjeta_tipo = null,
       pag_tarjeta_marca = null,
       pag_tarjeta_ultimos_digitos = null,
       pag_actualizado_en = pag_actualizado_en
 where pag_tarjeta_tipo is not null
    or pag_tarjeta_marca is not null
    or pag_tarjeta_ultimos_digitos is not null
    or pag_detalle_transaccion::text ~* '(cardInfo|cardIssuer|cardType|cardNumber|respuesta_raw)';

-- 4b) com_proforma: quitar marca/ultimos_digitos/respuesta_raw dentro de ultimo_pago_plux,
--     evidencias->respuesta_plux y pagos_plux manteniendo id_transaccion, autorizacion, monto y estado.
update comun_comercio.com_proforma
   set prf_detalle_proforma = (
     case
       when jsonb_typeof(prf_detalle_proforma->'ultimo_pago_plux') = 'object' then
         jsonb_set(
           prf_detalle_proforma,
           '{ultimo_pago_plux}',
           (prf_detalle_proforma->'ultimo_pago_plux')
             - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw'
             - 'cardInfo' - 'cardIssuer' - 'cardType',
           true
         )
       else prf_detalle_proforma
     end
   )
 where jsonb_typeof(prf_detalle_proforma->'ultimo_pago_plux') = 'object'
   and (
     (prf_detalle_proforma->'ultimo_pago_plux') ?| array['marca','marca_tarjeta','ultimos_digitos','respuesta_raw','cardInfo','cardIssuer','cardType']
   );

update comun_comercio.com_proforma
   set prf_detalle_proforma = jsonb_set(
         prf_detalle_proforma,
         '{evidencias,respuesta_plux}',
         (prf_detalle_proforma->'evidencias'->'respuesta_plux')
           - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw'
           - 'cardInfo' - 'cardIssuer' - 'cardType',
         true
       )
 where jsonb_typeof(prf_detalle_proforma->'evidencias'->'respuesta_plux') = 'object'
   and (
     (prf_detalle_proforma->'evidencias'->'respuesta_plux') ?| array['marca','marca_tarjeta','ultimos_digitos','respuesta_raw','cardInfo','cardIssuer','cardType']
   );

update comun_comercio.com_proforma
   set prf_detalle_proforma = jsonb_set(
         prf_detalle_proforma,
         '{pagos_plux}',
         coalesce(
           (
             select jsonb_agg(
               elem - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw'
                    - 'cardInfo' - 'cardIssuer' - 'cardType'
             )
             from jsonb_array_elements(prf_detalle_proforma->'pagos_plux') as elem
           ),
           '[]'::jsonb
         ),
         true
       )
 where jsonb_typeof(prf_detalle_proforma->'pagos_plux') = 'array'
   and (prf_detalle_proforma->'pagos_plux')::text ~* '(ultimos_digitos|marca_tarjeta|respuesta_raw|cardInfo|cardIssuer|cardType)';

-- 4c) com_orden_taller: misma limpieza en evidencias PLUX si existe
do $$
begin
  if to_regclass('comun_comercio.com_orden_taller') is not null then
    update comun_comercio.com_orden_taller
       set ota_detalle_orden = jsonb_set(
             ota_detalle_orden,
             '{ultimo_pago_plux}',
             (ota_detalle_orden->'ultimo_pago_plux')
               - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw'
               - 'cardInfo' - 'cardIssuer' - 'cardType',
             true
           )
     where jsonb_typeof(ota_detalle_orden->'ultimo_pago_plux') = 'object'
       and (ota_detalle_orden->'ultimo_pago_plux') ?| array['marca','marca_tarjeta','ultimos_digitos','respuesta_raw','cardInfo','cardIssuer','cardType'];

    update comun_comercio.com_orden_taller
       set ota_detalle_orden = jsonb_set(
             ota_detalle_orden,
             '{evidencias,respuesta_plux}',
             (ota_detalle_orden->'evidencias'->'respuesta_plux')
               - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw'
               - 'cardInfo' - 'cardIssuer' - 'cardType',
             true
           )
     where jsonb_typeof(ota_detalle_orden->'evidencias'->'respuesta_plux') = 'object'
       and (ota_detalle_orden->'evidencias'->'respuesta_plux') ?| array['marca','marca_tarjeta','ultimos_digitos','respuesta_raw','cardInfo','cardIssuer','cardType'];
  end if;
end $$;

-- 4d) comun_seguridad.seg_usuario: quitar metadatos de tarjeta en pagos_plux_confirmados
update comun_seguridad.seg_usuario
   set usu_detalle_usuario = jsonb_set(
         usu_detalle_usuario,
         '{pagos_plux_confirmados}',
         coalesce(
           (
             select jsonb_agg(
               elem - 'tarjeta_tipo' - 'tarjeta_marca' - 'tarjeta_ultimos_digitos'
                    - 'marca' - 'ultimos_digitos' - 'cardInfo' - 'cardIssuer' - 'cardType'
             )
             from jsonb_array_elements(usu_detalle_usuario->'pagos_plux_confirmados') as elem
           ),
           '[]'::jsonb
         ),
         true
       )
 where jsonb_typeof(usu_detalle_usuario->'pagos_plux_confirmados') = 'array'
   and (usu_detalle_usuario->'pagos_plux_confirmados')::text ~* '(tarjeta_ultimos_digitos|tarjeta_marca|tarjeta_tipo|cardInfo)';

-- 4e) comun_auditoria.aud_registro: redactar campos PCI heredados de pruebas sandbox
--     preservando íntegramente fechas, tablas, operaciones, estados, montos, IDs y cliente.
create or replace function comun_comercio.com_fn_redactar_snapshot_pci(p_snap jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v jsonb := p_snap;
  v_det jsonb;
begin
  if v is null or jsonb_typeof(v) <> 'object' then
    return p_snap;
  end if;

  -- Columnas de tarjeta en snapshots de com_transaccion_pago
  if v ? 'pag_tarjeta_tipo' then v := jsonb_set(v, '{pag_tarjeta_tipo}', 'null'::jsonb, false); end if;
  if v ? 'pag_tarjeta_marca' then v := jsonb_set(v, '{pag_tarjeta_marca}', 'null'::jsonb, false); end if;
  if v ? 'pag_tarjeta_ultimos_digitos' then v := jsonb_set(v, '{pag_tarjeta_ultimos_digitos}', 'null'::jsonb, false); end if;

  if jsonb_typeof(v->'pag_detalle_transaccion') = 'object' then
    v_det := (v->'pag_detalle_transaccion')
      - 'cardInfo' - 'cardNumber' - 'pan' - 'cvv' - 'cvc' - 'cvv2'
      - 'expDate' - 'expiration' - 'expiry' - 'cardIssuer' - 'cardType' - 'respuesta_raw';
    if jsonb_typeof(v_det->'webhook') = 'object' then
      v_det := jsonb_set(v_det, '{webhook}', comun_comercio.com_fn_sanitizar_notificacion_plux(v_det->'webhook'), true);
    end if;
    if jsonb_typeof(v_det->'paybox_on_authorize') = 'object' then
      v_det := jsonb_set(v_det, '{paybox_on_authorize}', comun_comercio.com_fn_sanitizar_notificacion_plux(v_det->'paybox_on_authorize'), true);
    end if;
    v := jsonb_set(v, '{pag_detalle_transaccion}', v_det, false);
  end if;

  if jsonb_typeof(v->'prf_detalle_proforma') = 'object' then
    v_det := v->'prf_detalle_proforma';
    if jsonb_typeof(v_det->'ultimo_pago_plux') = 'object' then
      v_det := jsonb_set(
        v_det,
        '{ultimo_pago_plux}',
        (v_det->'ultimo_pago_plux') - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw' - 'cardInfo' - 'cardIssuer' - 'cardType',
        true
      );
    end if;
    if jsonb_typeof(v_det->'evidencias'->'respuesta_plux') = 'object' then
      v_det := jsonb_set(
        v_det,
        '{evidencias,respuesta_plux}',
        (v_det->'evidencias'->'respuesta_plux') - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw' - 'cardInfo' - 'cardIssuer' - 'cardType',
        true
      );
    end if;
    v := jsonb_set(v, '{prf_detalle_proforma}', v_det, false);
  end if;

  if jsonb_typeof(v->'ota_detalle_orden') = 'object' then
    v_det := v->'ota_detalle_orden';
    if jsonb_typeof(v_det->'ultimo_pago_plux') = 'object' then
      v_det := jsonb_set(
        v_det,
        '{ultimo_pago_plux}',
        (v_det->'ultimo_pago_plux') - 'marca' - 'marca_tarjeta' - 'ultimos_digitos' - 'respuesta_raw' - 'cardInfo' - 'cardIssuer' - 'cardType',
        true
      );
    end if;
    v := jsonb_set(v, '{ota_detalle_orden}', v_det, false);
  end if;

  return v;
end;
$$;

update comun_auditoria.aud_registro
   set reg_datos_anteriores = comun_comercio.com_fn_redactar_snapshot_pci(reg_datos_anteriores),
       reg_datos_nuevos = comun_comercio.com_fn_redactar_snapshot_pci(reg_datos_nuevos)
 where reg_tabla in ('com_transaccion_pago', 'com_proforma', 'com_orden_taller')
   and (
     coalesce(reg_datos_anteriores::text, '') ~* '(cardInfo|cardIssuer|cardType|pag_tarjeta_ultimos_digitos|ultimos_digitos|respuesta_raw)'
     or coalesce(reg_datos_nuevos::text, '') ~* '(cardInfo|cardIssuer|cardType|pag_tarjeta_ultimos_digitos|ultimos_digitos|respuesta_raw)'
   );
