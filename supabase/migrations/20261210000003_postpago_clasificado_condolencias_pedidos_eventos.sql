-- ============================================================================
-- Migración: 20261210000003_postpago_clasificado_condolencias_pedidos_eventos.sql
-- Propósito:
--   Clasificar automáticamente cada venta omnicanal en uno de los 3 tipos de
--   venta de Tinkay al confirmar el pago (Plux o validación Admin) y solicitar
--   ÚNICAMENTE los datos post-pago que corresponden a ese tipo:
--     1) CONDOLENCIAS (incl. EXEQUIALES):
--        - Número de sala (salaServicio)
--        - Nombre de la persona fallecida (quienRecibe)
--        - Mensaje de pesar y firma/familia para la tarjeta de condolencias
--        (NUNCA pide "tarjeta de dedicatoria" ni "celular de quién recibe el presente")
--     2) FLORISTERIA_OCASIONES (Pedidos en general):
--        - Nombre y número de contacto de quién recibe el presente
--        - Mensaje de dedicatoria para la tarjeta
--        - Confirmación de quién firma la tarjeta
--        - Enlace de tarjeta virtual (/tarjeta-editar/<token> si existe, o
--          /tarjeta-ejemplo/virtual) para revisar cómo quedará la tarjeta impresa
--          y generar la tarjeta virtual para compartir.
--     3) EVENTOS (Decoración / Montaje):
--        - Lugar, fecha, hora y número de contacto para coordinar la decoración
--        (NO pide tarjeta de dedicatoria ni firma ni datos de fallecido/sala)
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(
  p_negocio text,
  p_conversacion_id uuid default null,
  p_proforma_id uuid default null,
  p_metodo text default 'TRANSFERENCIA_ADMIN',
  p_referencia text default null,
  p_desde_webhook_plux boolean default false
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
  v_tiene_tarjeta boolean := false;
  v_tiene_firma boolean := false;
  v_faltantes text[] := array[]::text[];
  v_lista_faltantes text := '';
  v_idx_f integer := 0;
  v_dominio_web text := 'https://www.tinkay.net';
  v_url_tarjeta_virtual text := '';
  v_msg_postpago text;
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

  -- Clasificar tipo de venta: CONDOLENCIAS | EVENTOS | FLORISTERIA_OCASIONES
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

  v_dv := v_dv || jsonb_build_object(
    'clasificacionPedido', coalesce(nullif(v_clasif_explicita, ''), v_tipo_venta),
    'estadoCobro', 'PAGADO',
    'pagoConfirmadoEn', now(),
    'pagoMetodoConfirmado', coalesce(nullif(btrim(p_metodo), ''), 'TRANSFERENCIA_ADMIN'),
    'comprobantePendienteValidacion', false,
    'alertaAtencionHumanaRevisada', true
  );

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
  v_tiene_tarjeta := btrim(coalesce(v_dv->>'dedicatoriaTarjeta', '')) <> '';
  v_tiene_firma := btrim(coalesce(v_dv->>'firmaTarjeta', '')) <> '';

  v_dominio_web := case
    when v_negocio = 'margaritas' then 'https://margaritas-web.vercel.app'
    else 'https://www.tinkay.net'
  end;
  v_url_tarjeta_virtual := coalesce(
    nullif(btrim(coalesce(v_dv->>'urlTarjetaVirtual', '')), ''),
    v_dominio_web || '/tarjeta-ejemplo/virtual'
  );

  if v_tipo_venta = 'CONDOLENCIAS' then
    if not v_tiene_sala then
      v_faltantes := array_append(v_faltantes, 'Número de sala');
    end if;
    if not v_tiene_recibe then
      v_faltantes := array_append(v_faltantes, 'Nombre de la persona fallecida');
    end if;
    if not v_tiene_tarjeta then
      v_faltantes := array_append(v_faltantes, 'Mensaje de pesar y firma/familia para la tarjeta de condolencias 🕊️');
    end if;

    v_faltan_datos := coalesce(array_length(v_faltantes, 1), 0) > 0;

    if v_faltan_datos then
      if array_length(v_faltantes, 1) = 1 then
        v_msg_postpago := '¡Pago confirmado! 🤍 Muchas gracias. Para coordinar la entrega en los servicios exequiales, solo nos falta: ' || v_faltantes[1];
      else
        for v_idx_f in 1..array_length(v_faltantes, 1) loop
          v_lista_faltantes := v_lista_faltantes ||
            case when v_idx_f > 1 then E'\n' else '' end ||
            v_idx_f::text || ') ' || v_faltantes[v_idx_f];
        end loop;
        v_msg_postpago := '¡Pago confirmado! 🤍 Muchas gracias. Para coordinar la entrega en los servicios exequiales, por favor compártenos:' || E'\n' || v_lista_faltantes;
      end if;
    else
      v_msg_postpago := '¡Pago confirmado! 🤍 Ya contamos con todos los datos para coordinar la elaboración y entrega en los servicios exequiales. Le avisaremos apenas salga a ruta. 🙏';
    end if;

  elsif v_tipo_venta = 'EVENTOS' then
    v_faltan_datos := not v_tiene_recibe;
    if v_faltan_datos then
      v_msg_postpago := '¡Pago confirmado! ✨ Muchas gracias. Para coordinar la decoración de su evento (lugar, fecha y hora confirmados), por favor compártenos el nombre y número de contacto de la persona encargada en el lugar del evento. 💐';
    else
      v_msg_postpago := '¡Pago confirmado! ✨ Ya contamos con el lugar, fecha, hora y número de contacto para coordinar la decoración de su evento. Nuestro equipo se pondrá en contacto para el montaje. 💐';
    end if;

  else
    -- FLORISTERIA_OCASIONES (Pedidos en general)
    if not v_tiene_recibe then
      v_faltantes := array_append(v_faltantes, 'Nombre y número de contacto de quién recibe el presente');
    end if;
    if not v_tiene_tarjeta then
      v_faltantes := array_append(v_faltantes, 'Mensaje de dedicatoria para la tarjeta');
    end if;
    if not v_tiene_firma then
      v_faltantes := array_append(v_faltantes, 'Confirmación de quién firma la tarjeta 💌');
    end if;

    v_faltan_datos := coalesce(array_length(v_faltantes, 1), 0) > 0;

    if v_faltan_datos then
      if array_length(v_faltantes, 1) = 1 then
        v_msg_postpago := '¡Pago confirmado! 🌸 Muchas gracias. Para coordinar la entrega de su pedido, solo nos falta: ' || v_faltantes[1];
      else
        for v_idx_f in 1..array_length(v_faltantes, 1) loop
          v_lista_faltantes := v_lista_faltantes ||
            case when v_idx_f > 1 then E'\n' else '' end ||
            v_idx_f::text || ') ' || v_faltantes[v_idx_f];
        end loop;
        v_msg_postpago := '¡Pago confirmado! 🌸 Muchas gracias. Para coordinar la entrega de su pedido, por favor compártenos:' || E'\n' || v_lista_faltantes;
      end if;

      v_msg_postpago := v_msg_postpago || E'\n\n✨ También puede revisar cómo quedará su tarjeta impresa y generar su tarjeta virtual para compartir aquí:\n' || v_url_tarjeta_virtual;
    else
      v_msg_postpago := '¡Pago confirmado! 🌸 Ya contamos con toda la información para coordinar la elaboración y entrega de su pedido. Le avisaremos apenas salga a ruta. 🙏💐' ||
        E'\n\n✨ Revise cómo quedará su tarjeta impresa o genere su tarjeta virtual para compartir aquí:\n' || v_url_tarjeta_virtual;
    end if;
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
    'tipoVenta', v_tipo_venta
  );
end;
$$;
