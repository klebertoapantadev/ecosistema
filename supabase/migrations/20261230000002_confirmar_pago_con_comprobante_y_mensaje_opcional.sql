-- Confirmar pago desde el pedido o desde la foto del chat, con opción de NO enviar el mensaje
-- de confirmación al cliente, y guardando el comprobante (imagen) como recibo.
-- Agrega p_enviar_mensaje (por defecto true: mismo comportamiento de antes) y p_comprobante_url.
-- La firma cambia: se elimina la versión de 8 parámetros para evitar ambigüedad.

drop function if exists comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean, text, text);

create or replace function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(
  p_negocio text,
  p_conversacion_id uuid default null::uuid,
  p_proforma_id uuid default null::uuid,
  p_metodo text default 'TRANSFERENCIA_ADMIN'::text,
  p_referencia text default null::text,
  p_desde_webhook_plux boolean default false,
  p_url_tarjeta_editable text default null::text,
  p_codigo_pedido text default null::text,
  p_enviar_mensaje boolean default true,
  p_comprobante_url text default null::text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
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
  v_url_tarjeta_editable text := '';
  v_cod_pedido text := '';
  v_msg_postpago text;
  v_msg_tarjeta text := '';
  v_agenda text := '';
  v_fecha_ent date;
  v_franja_txt text;
  v_nota_txt text;
  v_envio_wa jsonb := null;
  v_envio_wa_2 jsonb := null;
  v_msg_bot comun_agentes.agc_mensaje;
  v_msg_bot_2 comun_agentes.agc_mensaje;
  v_ultimo_txt text;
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

  v_dv := v_dv || jsonb_strip_nulls(jsonb_build_object(
    'clasificacionPedido', coalesce(nullif(v_clasif_explicita, ''), v_tipo_venta),
    'estadoCobro', 'PAGADO',
    'pagoConfirmadoEn', now(),
    'pagoMetodoConfirmado', coalesce(nullif(btrim(p_metodo), ''), 'TRANSFERENCIA_ADMIN'),
    'comprobantePendienteValidacion', false,
    'alertaAtencionHumanaRevisada', true,
    'urlTarjetaVirtual', nullif(v_url_tarjeta_editable, ''),
    'codigoPedido', nullif(v_cod_pedido, ''),
    'comprobantePagoUrl', nullif(btrim(coalesce(p_comprobante_url, '')), '')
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
  end
  || case when nullif(btrim(coalesce(p_comprobante_url, '')), '') is not null then ' 📎 Comprobante adjunto al pedido.' else '' end
  || case when not coalesce(p_enviar_mensaje, true) then ' (Sin mensaje al cliente.)' else '' end;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Confirmación de Pago',
    v_nota_txt, 'TEXTO', 'ENTREGADO',
    jsonb_strip_nulls(jsonb_build_object(
      'tipo_nota', 'PAGO_CONFIRMADO', 'metodo', p_metodo, 'tipo_venta', v_tipo_venta,
      'mensaje_enviado', coalesce(p_enviar_mensaje, true),
      'comprobante_url', nullif(btrim(coalesce(p_comprobante_url, '')), ''),
      'imagen_url', nullif(btrim(coalesce(p_comprobante_url, '')), '')
    ))
  );

  v_tiene_sala := btrim(coalesce(v_dv->>'salaServicio', '')) <> '';
  v_tiene_recibe := btrim(coalesce(v_dv->>'quienRecibe', '')) <> '';

  if coalesce(v_dv->>'fechaEntrega', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    v_fecha_ent := (v_dv->>'fechaEntrega')::date;
    v_franja_txt := case upper(left(btrim(coalesce(v_dv->>'franjaHora', '')), 1))
      when 'A' then 'entre 9:00 am y 1:00 pm'
      when 'B' then 'entre 1:00 pm y 5:00 pm'
      when 'C' then 'entre 5:00 pm y 8:00 pm'
      else null
    end;
    v_agenda :=
      'Su pedido queda agendado para el ' ||
      (array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[extract(dow from v_fecha_ent)::int + 1] || ' ' ||
      extract(day from v_fecha_ent)::int || ' de ' ||
      (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from v_fecha_ent)::int] ||
      coalesce(', ' || v_franja_txt, '') || '.';
  end if;

  if v_tipo_venta = 'CONDOLENCIAS' then
    v_faltan_datos := (not v_tiene_recibe) or (not v_tiene_sala);
    v_msg_postpago := btrim('Pago confirmado, muchas gracias por su confianza. ' || v_agenda);

    if v_url_tarjeta_editable <> '' then
      v_msg_tarjeta :=
        '✨ Puede revisar su pedido y editar su tarjeta de condolencias aquí:' || E'\n' ||
        '🔗 ' || v_url_tarjeta_editable;
    elsif not v_tiene_recibe then
      v_msg_postpago := v_msg_postpago ||
        E'\n\nPara coordinar la entrega, ¿me indica el *nombre de la persona fallecida*?';
    elsif not v_tiene_sala then
      v_msg_postpago := v_msg_postpago ||
        E'\n\nPara coordinar la entrega, ¿me indica el *número o nombre de la sala* de velación?';
    end if;

  elsif v_tipo_venta = 'EVENTOS' then
    v_faltan_datos := not v_tiene_recibe;
    if v_agenda <> '' then
      v_msg_postpago := '¡Pago confirmado, gracias por su confianza😊! ' || v_agenda;
    else
      v_msg_postpago := '¡Pago confirmado, gracias por su confianza😊! Nuestro equipo coordinará los detalles de su evento.';
    end if;

    if v_url_tarjeta_editable <> '' then
      v_msg_tarjeta :=
        '✨ Puede revisar su pedido y editar su tarjeta de dedicatoria aquí:' || E'\n' ||
        '🔗 ' || v_url_tarjeta_editable;
    end if;

  else
    v_faltan_datos := not v_tiene_recibe;
    v_msg_postpago := btrim('¡Pago confirmado, gracias por su confianza😊! ' || v_agenda);

    if v_url_tarjeta_editable <> '' then
      v_msg_tarjeta :=
        '✨ Puede revisar su pedido y editar su tarjeta de dedicatoria aquí:' || E'\n' ||
        '🔗 ' || v_url_tarjeta_editable;
    elsif v_faltan_datos then
      v_msg_postpago := v_msg_postpago ||
        E'\n\nPara coordinar la entrega, ¿me indica el *nombre y número de contacto de la persona que recibe*?';
    end if;
  end if;

  -- Mensajes al cliente: solo si el administrador eligió enviarlos
  if coalesce(p_enviar_mensaje, true) then
  -- Mensaje 1: Confirmación de pago y agendamiento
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
    jsonb_build_object('origen_respuesta', 'POST_PAGO_AUTOMATICO', 'tipo_venta', v_tipo_venta, 'parte', 1)
  )
  returning * into v_msg_bot;

  v_ultimo_txt := v_msg_postpago;

  -- Mensaje 2 (independiente): Link para revisar pedido y editar tarjeta
  if v_msg_tarjeta <> '' then
    if lower(coalesce(v_cnv.cnv_canal, '')) = 'whatsapp' then
      v_envio_wa_2 := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
        v_negocio,
        coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
        v_msg_tarjeta,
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
      msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje,
      msg_creado_en
    ) values (
      v_negocio, v_cnv.cnv_id, 'BOT_ARIA', 'Tinkay · Confirmación de Pago',
      v_msg_tarjeta, 'TEXTO', v_envio_wa_2->>'idExterno', 'ENVIADO',
      jsonb_build_object('origen_respuesta', 'POST_PAGO_AUTOMATICO', 'tipo_venta', v_tipo_venta, 'parte', 2),
      now() + interval '10 milliseconds'
    )
    returning * into v_msg_bot_2;

    v_ultimo_txt := v_msg_tarjeta;
  end if;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_ultimo_txt, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'mensajePostPago', v_msg_postpago,
    'mensajeTarjetaId', v_msg_bot_2.msg_id,
    'mensajeTarjeta', nullif(v_msg_tarjeta, ''),
    'faltanDatosPostPago', v_faltan_datos,
    'tipoVenta', v_tipo_venta,
    'urlTarjetaVirtual', nullif(v_url_tarjeta_editable, ''),
    'codigoPedido', nullif(v_cod_pedido, ''),
    'mensajeEnviado', coalesce(p_enviar_mensaje, true)
  );
end;
$function$;


revoke all on function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean, text, text, boolean, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean, text, text, boolean, text) to authenticated, anon, service_role;
