-- ============================================================================
-- Migración: 20261211000001_omnicanal_postpago_blindado_tarjeta_y_audio.sql
-- Propósito:
--   1. Actualizar `com_fn_omnicanal_transcribir_y_guardar_nota_voz` para que
--      guarde la nota interna como `🎙️ Audio:` en lugar de `🎙️ Transcripción de nota de voz:`.
--   2. Añadir RPCs SECURITY DEFINER para confirmar pago y gestionar tarjeta editable
--      sin requerir `SUPABASE_SERVICE_ROLE_KEY` en Vercel:
--        - `com_fn_omnicanal_obtener_datos_para_confirmar_pago`
--        - `com_fn_omnicanal_obtener_tarjeta_token_orden`
--        - `com_fn_omnicanal_actualizar_dedicatoria_orden_webhook`
--   3. Extender `com_fn_omnicanal_confirmar_pago_chat_y_postpago` con
--      `p_url_tarjeta_editable` y `p_codigo_pedido` para guardar y compartir
--      siempre el link real `/tarjeta-editar/<token>` al validar transferencia.
--   4. Blindar `com_fn_omnicanal_responder_whatsapp_con_aria`:
--        a) Si el pedido ya está `PAGADO`, eliminar cualquier intento de volver
--           a pedir pago o enviar `[BOTONES: Vía Transferencia | Tarjeta Crédito]`.
--        b) En respuestas de catálogo (2+ fotos + `/?buscar=`), limpiar cualquier
--           bloque colado de fecha/horario (`[BOTONES: Hoy | ...]`, `No manejamos horarios fijos`)
--           y anexar `&wref=WA-...` automáticamente si ARIA lo omitió.
-- ============================================================================

-- 1. Etiqueta corta "🎙️ Audio:" en nota interna de transcripción de nota de voz
do $$
declare
  v_def text;
begin
  select pg_get_functiondef('comun_comercio.com_fn_omnicanal_transcribir_y_guardar_nota_voz(text,uuid,uuid,text,text,text,text)'::regprocedure)
  into v_def;

  if v_def is not null and position('Transcripción de nota de voz' in v_def) > 0 then
    v_def := replace(v_def, '🎙️ Transcripción de nota de voz:', '🎙️ Audio:');
    execute v_def;
  end if;
end;
$$;

-- 2a. Obtener datos de la conversación para generar orden + link editable al confirmar pago (Admin)
create or replace function comun_comercio.com_fn_omnicanal_obtener_datos_para_confirmar_pago(
  p_negocio text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_cnv comun_agentes.agc_conversacion;
  v_dv jsonb := '{}'::jsonb;
  v_cod_pedido text := '';
  v_tarjeta_token text := null;
  v_mensajes jsonb := '[]'::jsonb;
begin
  if v_uid is null or not comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Solo un Administrador puede consultar datos de confirmación de pago.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_dv := coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_cod_pedido := btrim(coalesce(v_dv->>'codigoPedido', ''));

  if v_cod_pedido <> '' then
    select ota_tarjeta_token::text
    into v_tarjeta_token
    from comun_comercio.com_orden_taller
    where ota_negocio = v_negocio
      and ota_codigo = v_cod_pedido
      and ota_eliminado_en is null
    limit 1;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('origen', m.msg_origen, 'contenido', m.msg_contenido)), '[]'::jsonb)
  into v_mensajes
  from (
    select msg_origen, msg_contenido
    from comun_agentes.agc_mensaje
    where msg_conversacion_id = v_cnv.cnv_id
      and msg_eliminado_en is null
      and msg_origen in ('CLIENTE', 'BOT_ARIA', 'ASESORA_HUMANA')
    order by msg_creado_en desc
    limit 18
  ) as m;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'remitenteNombre', v_cnv.cnv_remitente_nombre,
    'remitenteTelefono', v_cnv.cnv_remitente_telefono,
    'datosVenta', v_dv,
    'tarjetaTokenExistente', v_tarjeta_token,
    'mensajesRecientes', v_mensajes
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_obtener_datos_para_confirmar_pago(text, uuid) to authenticated;

-- 2b. Leer `ota_tarjeta_token` de una orden recién creada (Admin)
create or replace function comun_comercio.com_fn_omnicanal_obtener_tarjeta_token_orden(
  p_negocio text,
  p_orden_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_token text;
  v_codigo text;
begin
  if v_uid is null or not comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  select ota_tarjeta_token::text, ota_codigo
  into v_token, v_codigo
  from comun_comercio.com_orden_taller
  where ota_id = p_orden_id
    and ota_negocio = v_negocio
    and ota_eliminado_en is null
  limit 1;

  if v_token is null or btrim(v_token) = '' then
    return jsonb_build_object('ok', false, 'error', 'Orden o token de tarjeta no encontrado.');
  end if;

  return jsonb_build_object('ok', true, 'tarjetaToken', v_token, 'codigo', v_codigo);
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_obtener_tarjeta_token_orden(text, uuid) to authenticated;

-- 2c. Sincronizar dedicatoria dictada por WhatsApp hacia `com_orden_taller` (Webhook autenticado por token)
create or replace function comun_comercio.com_fn_omnicanal_actualizar_dedicatoria_orden_webhook(
  p_token text,
  p_codigo_pedido text,
  p_dedicatoria text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_cod text := btrim(coalesce(p_codigo_pedido, ''));
  v_ded text := btrim(coalesce(p_dedicatoria, ''));
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  if v_cod = '' or v_ded = '' then
    return jsonb_build_object('ok', false, 'error', 'Código de pedido o dedicatoria vacíos.');
  end if;

  update comun_comercio.com_orden_taller
     set ota_dedicatoria = left(v_ded, 600),
         ota_actualizado_en = now()
   where ota_negocio = v_aria.ari_negocio
     and ota_codigo = v_cod
     and ota_eliminado_en is null;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_actualizar_dedicatoria_orden_webhook(text, text, text) to anon, authenticated;

-- 3. Actualizar `com_fn_omnicanal_confirmar_pago_chat_y_postpago` con `p_url_tarjeta_editable` y `p_codigo_pedido`
drop function if exists comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean);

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

  if v_tipo_venta = 'CONDOLENCIAS' then
    if not v_tiene_recibe then
      v_faltan_datos := true;
      v_msg_postpago := '¡Pago confirmado! 🤍 Muchas gracias. Para coordinar la entrega en los servicios exequiales, por favor compártenos el *nombre de la persona fallecida*.';
    elsif not v_tiene_sala then
      v_faltan_datos := true;
      v_msg_postpago := '¡Pago confirmado! 🤍 Muchas gracias. Para coordinar la entrega en los servicios exequiales, por favor indícanos el *número o nombre de la sala* donde se realiza la velación.';
    else
      v_faltan_datos := false;
      v_msg_postpago := '¡Pago confirmado! 🤍 Ya contamos con todos los datos de entrega (persona fallecida y sala) para coordinar la elaboración y envío en los servicios exequiales. Le avisaremos apenas salga a ruta. 🙏';
    end if;

    if v_url_tarjeta_editable <> '' then
      v_msg_postpago := v_msg_postpago ||
        E'\n\n✏️ Puede revisar y editar su tarjeta de condolencias aquí (editable hasta momentos antes de coordinar la entrega):\n' ||
        v_url_tarjeta_editable;
    end if;

  elsif v_tipo_venta = 'EVENTOS' then
    v_faltan_datos := not v_tiene_recibe;
    if v_faltan_datos then
      v_msg_postpago := '¡Pago confirmado! ✨ Muchas gracias. Para coordinar la decoración de su evento (lugar, fecha y hora confirmados), por favor compártenos el *nombre y número de contacto de la persona encargada* en el lugar del evento. 💐';
    else
      v_msg_postpago := '¡Pago confirmado! ✨ Ya contamos con el lugar, fecha, hora y número de contacto para coordinar la decoración de su evento. Nuestro equipo se pondrá en contacto para el montaje. 💐';
    end if;

  else
    v_faltan_datos := not v_tiene_recibe;
    if v_faltan_datos then
      v_msg_postpago := '¡Pago confirmado! 🌸 Muchas gracias. Para coordinar la entrega de su pedido, por favor compártenos el *nombre y número de contacto de la persona que recibe* el presente.';
    else
      v_msg_postpago := '¡Pago confirmado! 🌸 Ya contamos con los datos de entrega confirmados para coordinar la elaboración y envío de su pedido. Le avisaremos apenas salga a ruta. 🙏💐';
    end if;

    if v_url_tarjeta_editable <> '' then
      v_msg_postpago := v_msg_postpago ||
        E'\n\n✨ Puede revisar y editar su tarjeta de dedicatoria aquí (editable hasta momentos antes de coordinar la entrega):\n' ||
        v_url_tarjeta_editable;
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
    'tipoVenta', v_tipo_venta,
    'urlTarjetaVirtual', nullif(v_url_tarjeta_editable, ''),
    'codigoPedido', nullif(v_cod_pedido, '')
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_confirmar_pago_chat_y_postpago(text, uuid, uuid, text, text, boolean, text, text) to authenticated, anon;

-- 4. Blindar `com_fn_omnicanal_responder_whatsapp_con_aria`:
--    - Nunca volver a cobrar si `estadoCobro = 'PAGADO'`
--    - Limpiar botones/horarios colados en envíos de catálogo (2+ fotos + `/?buscar=`)
--    - Anexar `&wref=WA-...` automáticamente si ARIA lo omitió en `/?buscar=...`
create or replace function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(
  p_token text,
  p_conversacion_id uuid,
  p_prompt text,
  p_imagen_url text default null,
  p_inbound_message_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_base_url text;
  v_agente_id text;
  v_api_key text;
  v_cuerpo_aria jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_respuesta text;
  v_respuesta_sin_saludo text;
  v_run_id text;
  v_escala boolean := false;
  v_envio_wa jsonb;
  v_tiene_img boolean := false;
  v_msg_bot comun_agentes.agc_mensaje;
  v_inicio_ts timestamptz := clock_timestamp();
  v_transcurrido_seg numeric := 0;
  v_respuestas_previas integer := 0;
  v_ya_compartio_mismo_link boolean := false;
  v_filtro_link_nuevo text := null;
  v_permite_nuevas_opciones boolean := false;
  v_botones_nuevos text := null;
  v_texto_norm_nuevo text := '';
  v_imgs_nuevas text[];
  v_imgs_repetidas_conteo integer := 0;
  v_es_catalogo_repetido boolean := false;
  v_es_duplicada boolean := false;
  v_tipo_alerta_dup text := 'PREGUNTA_REPETIDA';
  v_motivo_dup text := 'Respuesta repetida bloqueada automáticamente — requiere atención humana.';
  v_hora_ec integer := 0;
  v_saludo_ec text := 'buenos días';
  v_ya_pagado boolean := false;
  v_wref_prompt text := null;
  v_url_tarjeta_real text := '';
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  v_negocio := v_aria.ari_negocio;
  v_permite_nuevas_opciones := position('[PERMITIR_NUEVAS_OPCIONES_CATALOGO' in coalesce(p_prompt, '')) > 0;
  v_wref_prompt := nullif(btrim(coalesce(substring(coalesce(p_prompt, '') from '&wref=(WA-[A-Za-z0-9]+)'), '')), '');

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  if v_cnv.cnv_linea_whatsapp_id is not null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_id = v_cnv.cnv_linea_whatsapp_id
      and lwa_eliminado_en is null;
  end if;

  perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
    v_negocio,
    p_inbound_message_id,
    v_cnv.cnv_linea_whatsapp_id
  );

  v_base_url := regexp_replace(btrim(coalesce(v_aria.ari_base_url, 'https://aria.midomo.site')), '/+$', '');
  v_agente_id := coalesce(
    nullif(btrim(coalesce(v_linea.lwa_agente_ia_id, '')), ''),
    nullif(btrim(coalesce(v_aria.ari_detalle_aria->>'whatsapp_agente_id', '')), ''),
    nullif(btrim(coalesce(v_aria.ari_agente_id, '')), '')
  );

  if v_aria.ari_whatsapp_agente_secreto_id is not null then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_whatsapp_agente_secreto_id;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_secreto_id;
  end if;

  if v_agente_id is null or v_api_key is null or btrim(v_api_key) = '' then
    return jsonb_build_object('ok', false, 'error', 'Faltan credenciales del agente ARIA en Vault (/panel/aria).');
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '45');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '10');

  v_cuerpo_aria := jsonb_strip_nulls(jsonb_build_object(
    'prompt', left(btrim(coalesce(p_prompt, '')), 7500),
    'conversation_id', 'wa-' || v_cnv.cnv_id::text || '-r' || coalesce(v_cnv.cnv_detalle_conversacion->>'reinicio_sesion_aria', '0'),
    'image_urls', case when p_imagen_url is not null and btrim(p_imagen_url) <> '' then jsonb_build_array(btrim(p_imagen_url)) else null end
  ));

  begin
    select h.status, h.content
    into v_status, v_content
    from extensions.http((
      'POST',
      v_base_url || '/v1/agents/' || v_agente_id || '/invoke',
      array[extensions.http_header('Authorization', 'Bearer ' || v_api_key)],
      'application/json',
      v_cuerpo_aria::text
    )::extensions.http_request) as h;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'Error invocando ARIA (' || sqlerrm || ')');
  end;

  begin
    v_json := v_content::jsonb;
  exception when others then
    v_json := null;
  end;

  if v_status < 200 or v_status >= 300 then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_json->>'detail', v_json->>'error', 'ARIA respondió HTTP ' || coalesce(v_status::text, '?'))
    );
  end if;

  v_respuesta := btrim(coalesce(v_json->>'response', v_json->>'detail', ''));
  v_run_id := v_json->>'run_id';

  if v_respuesta = '' then
    return jsonb_build_object('ok', false, 'error', 'ARIA devolvió respuesta vacía.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  v_ya_pagado := upper(btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', ''))) = 'PAGADO';
  v_url_tarjeta_real := btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'urlTarjetaVirtual', ''));

  v_escala := (v_respuesta ~* '(te comunico ahora mismo con una de nuestras asesoras|transferir con una asesora|\[ESCALAR_HUMANO\])');
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[ESCALAR_HUMANO\]', '', 'gi'));

  if v_escala and v_respuesta = '' then
    v_tipo_alerta_dup := 'ESCALADO_IA';
    v_motivo_dup := 'ARIA solicitó intervención de un asesor humano para continuar este chat.';

    update comun_agentes.agc_conversacion
       set cnv_estado_atencion = 'ESCALADO_HUMANO',
           cnv_motivo_escalamiento = v_motivo_dup,
           cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
               'alertaAtencionHumana', true,
               'alertaAtencionHumanaTipo', v_tipo_alerta_dup,
               'alertaAtencionHumanaMotivo', v_motivo_dup,
               'alertaAtencionHumanaRevisada', false
             ),
             true
           ),
           cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
      '⚠️ ' || v_motivo_dup, 'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'ALERTA_ESCALADO_IA')
    );

    return jsonb_build_object(
      'ok', true,
      'silenciado', true,
      'alertaAtencionHumana', true,
      'tipoAlerta', v_tipo_alerta_dup,
      'motivoAlerta', v_motivo_dup,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_cnv.cnv_clave_hilo
    );
  end if;

  -- Blindaje A: Si el pedido YA está PAGADO, nunca permitir botones ni preguntas de cobro
  -- y reemplazar cualquier link `/tarjeta-ejemplo/...` por el link editable real `/tarjeta-editar/<token>` si existe.
  if v_ya_pagado then
    v_respuesta := regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]*(?:transferencia|tarjeta)[^\]]*\]', '', 'gi');
    v_respuesta := regexp_replace(
      v_respuesta,
      '(?:^|\r?\n)[^\r\n]*(?:realizar el pago|confirmaci[oó]n de pago|datos para realizar el pago|prefiere pagar|c[oó]mo prefiere realizar el pago|v[ií]a transferencia o tarjeta)[^\r\n]*',
      '',
      'gi'
    );
    if v_url_tarjeta_real <> '' and v_url_tarjeta_real ~* '/tarjeta-editar/' then
      v_respuesta := regexp_replace(
        v_respuesta,
        'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/tarjeta-ejemplo/(?:condolencias|dedicatoria|virtual)',
        v_url_tarjeta_real,
        'gi'
      );
    end if;
    v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  -- Regla 1: Nunca incluir URL individual por cada producto (`/producto/...`)
  v_respuesta := regexp_replace(v_respuesta, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));

  -- Blindaje B: Si ARIA envió opciones de catálogo (2+ fotos Markdown) con link `/?buscar=`:
  -- 1) Quitar botones de fecha/horario y texto "No manejamos horarios fijos" colados debajo del catálogo
  -- 2) Garantizar `&wref=WA-...` en el enlace de la tienda si ARIA lo omitió
  select coalesce(array_agg(distinct m[1]), array[]::text[])
  into v_imgs_nuevas
  from regexp_matches(v_respuesta, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

  if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 2
     and v_respuesta ~* 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/\?buscar=' then
    v_respuesta := regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi');
    v_respuesta := regexp_replace(
      v_respuesta,
      '(?:^|\r?\n)[^\r\n]*(?:¿para\s+cu[aá]ndo\s+desea|no\s+manejamos\s+horarios\s+fijos)[^\r\n]*',
      '',
      'gi'
    );
    if v_wref_prompt is not null
       and v_respuesta !~* '[?&]wref=WA-' then
      v_respuesta := regexp_replace(
        v_respuesta,
        '(https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/\?buscar=[^\s)\]]+)',
        '\1&wref=' || v_wref_prompt,
        'gi'
      );
    end if;
    v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  select count(*)
  into v_respuestas_previas
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  v_filtro_link_nuevo := lower(nullif(btrim(coalesce(
    substring(v_respuesta from 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(\?buscar=[^&\s)]+|categoria/[^\s?)]+)'),
    ''
  )), ''));

  if v_filtro_link_nuevo is not null then
    select exists (
      select 1
      from comun_agentes.agc_mensaje
      where msg_conversacion_id = v_cnv.cnv_id
        and msg_eliminado_en is null
        and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA')
        and lower(msg_contenido) like '%' || v_filtro_link_nuevo || '%'
    ) into v_ya_compartio_mismo_link;

    if v_ya_compartio_mismo_link and not v_permite_nuevas_opciones then
      v_respuesta := regexp_replace(
        v_respuesta,
        '(?:[^\r\n]*(?:le comparto|puede ver|ver m[aá]s|m[aá]s opciones|m[aá]s ejemplos|encuentre otras|puede explorar|cat[aá]logo)[^\r\n]*:?\s*\r?\n+)?[^\r\n]*https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(?:\?buscar=|categoria/|#catalogo)[^\r\n]*',
        '',
        'gi'
      );
      v_respuesta := regexp_replace(
        v_respuesta,
        '^\s*(?:le comparto(?: tambi[eé]n)? m[aá]s opciones|puede ver m[aá]s opciones)\s*:\s*$',
        '',
        'gni'
      );
      v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
    end if;
  end if;

  if v_respuestas_previas > 0 then
    if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1 and not v_permite_nuevas_opciones then
      select count(*)
      into v_imgs_repetidas_conteo
      from unnest(v_imgs_nuevas) as img_u
      where exists (
        select 1
        from comun_agentes.agc_mensaje prev_m
        where prev_m.msg_conversacion_id = v_cnv.cnv_id
          and prev_m.msg_eliminado_en is null
          and prev_m.msg_origen = 'BOT_ARIA'
          and coalesce(prev_m.msg_detalle_mensaje->>'origen_respuesta', '') <> 'RESPUESTA_RAPIDA_SISTEMA'
          and position(img_u in prev_m.msg_contenido) > 0
      );
      if v_imgs_repetidas_conteo >= array_length(v_imgs_nuevas, 1) then
        v_es_catalogo_repetido := true;
      end if;
    end if;

    v_botones_nuevos := lower(btrim(coalesce(substring(v_respuesta from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), '')));
    v_texto_norm_nuevo := lower(btrim(regexp_replace(
      regexp_replace(
        regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
        'https?://[^\s)]+', '', 'gi'
      ),
      '[^[:alnum:]áéíóúñ]+', ' ', 'g'
    )));

    if v_es_catalogo_repetido then
      v_es_duplicada := true;
      v_tipo_alerta_dup := 'CATALOGO_REPETIDO';
      v_motivo_dup := 'ARIA intentó reenviar exactamente las mismas fotos ya mostradas al cliente — bloqueado automáticamente para que continúe un humano.';
    elsif not (v_permite_nuevas_opciones and coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1) then
      select exists (
        select 1
        from (
          select msg_contenido
          from comun_agentes.agc_mensaje
          where msg_conversacion_id = v_cnv.cnv_id
            and msg_eliminado_en is null
            and msg_origen = 'BOT_ARIA'
            and coalesce(msg_detalle_mensaje->>'origen_respuesta', '') <> 'RESPUESTA_RAPIDA_SISTEMA'
          order by msg_creado_en desc
          limit 2
        ) ult
        where (
          not v_permite_nuevas_opciones
          and v_botones_nuevos <> ''
          and position('|' in v_botones_nuevos) > 0
          and lower(btrim(coalesce(substring(ult.msg_contenido from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), ''))) = v_botones_nuevos
        )
        or (
          char_length(v_texto_norm_nuevo) >= 35
          and lower(btrim(regexp_replace(
            regexp_replace(
              regexp_replace(ult.msg_contenido, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
              'https?://[^\s)]+', '', 'gi'
            ),
            '[^[:alnum:]áéíóúñ]+', ' ', 'g'
          ))) = v_texto_norm_nuevo
        )
      ) into v_es_duplicada;
    end if;

    if v_es_duplicada then
      update comun_agentes.agc_conversacion
         set cnv_detalle_conversacion = jsonb_set(
               coalesce(cnv_detalle_conversacion, '{}'::jsonb),
               '{datos_venta}',
               coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
                 'alertaAtencionHumana', true,
                 'alertaAtencionHumanaTipo', v_tipo_alerta_dup,
                 'alertaAtencionHumanaMotivo', v_motivo_dup,
                 'alertaAtencionHumanaRevisada', false
               ),
               true
             ),
             cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
             cnv_actualizado_en = now()
       where cnv_id = v_cnv.cnv_id;

      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
        msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
      ) values (
        v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
        case when v_tipo_alerta_dup = 'CATALOGO_REPETIDO' then '🖼️ ' else '🔁 ' end || v_motivo_dup,
        'TEXTO', 'ENTREGADO',
        jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo_alerta_dup, 'bloqueado_por', 'sql_antirepeticion')
      );

      return jsonb_build_object(
        'ok', true,
        'silenciado', true,
        'alertaAtencionHumana', true,
        'tipoAlerta', v_tipo_alerta_dup,
        'motivoAlerta', v_motivo_dup,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_cnv.cnv_clave_hilo
      );
    end if;
  end if;

  if v_respuestas_previas = 0
     and v_respuesta !~* '^(¡?\s*hola|buen[oa]s\s+(d[ií]as|tardes|noches)|saludos)' then
    v_hora_ec := extract(hour from (now() at time zone 'America/Guayaquil'))::integer;
    v_saludo_ec := case
      when v_hora_ec >= 5 and v_hora_ec < 12 then 'buenos días'
      when v_hora_ec >= 12 and v_hora_ec < 19 then 'buenas tardes'
      else 'buenas noches'
    end;
    v_respuesta := '¡Hola, ' || v_saludo_ec || '! Soy Carolina de Tinkay Floristería en Quito 🌿' || E'\n\n' || v_respuesta;
  elsif v_respuestas_previas > 0
     and position('[RETORNO TRAS PAUSA' in coalesce(p_prompt, '')) = 0 then
    v_respuesta_sin_saludo := btrim(regexp_replace(
      v_respuesta,
      '^(?:[¡!]?\s*hola(?:\s*,?\s*buen[oa]s\s+(?:d[ií]as|tardes|noches))?[!.,\s]*|buen[oa]s\s+(?:d[ií]as|tardes|noches)[!.,\s]*)(?:soy\s+carolina\s+de\s+tinkay(?:\s+florister[ií]a)?(?:\s+en\s+quito)?[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)?(?:(?:le\s+atiendo\s+con\s+gusto|con\s+gusto\s+le\s+(?:atiendo|ayudo))[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)*',
      '',
      'i'
    ));
    if char_length(v_respuesta_sin_saludo) >= 8 then
      v_respuesta := upper(left(v_respuesta_sin_saludo, 1)) || substring(v_respuesta_sin_saludo from 2);
    end if;
  end if;

  v_transcurrido_seg := greatest(0.0, extract(epoch from (clock_timestamp() - v_inicio_ts)));

  v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
    v_respuesta,
    null,
    null,
    null,
    v_cnv.cnv_linea_whatsapp_id,
    true,
    p_inbound_message_id,
    v_transcurrido_seg
  );

  v_tiene_img := (
    coalesce((v_envio_wa->>'imagenesEnviadas')::integer, 0) > 0
    or v_respuesta ~ '!\s*\[[^\]]*\]\s*\(\s*https?://'
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    v_respuesta, case when v_tiene_img then 'IMAGEN' else 'TEXTO' end,
    v_envio_wa->>'idExterno',
    case when coalesce((v_envio_wa->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'run_id', v_run_id,
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio_wa->>'emisor',
      'imagenes_urls', v_envio_wa->'imagenesUrls',
      'mensajes_enviados', v_envio_wa->'mensajesEnviados',
      'error_whatsapp', case when not coalesce((v_envio_wa->>'ok')::boolean, false) then v_envio_wa->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = case when v_escala then 'ESCALADO_HUMANO' else cnv_estado_atencion end,
         cnv_motivo_escalamiento = case when v_escala then 'Mía solicitó transferencia a asesora humana' else cnv_motivo_escalamiento end,
         cnv_ultimo_mensaje_texto = left(v_respuesta, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id
   returning * into v_cnv;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'respuestaAria', v_respuesta,
    'imagenesUrls', coalesce(v_envio_wa->'imagenesUrls', '[]'::jsonb),
    'autorNombre', v_msg_bot.msg_autor_nombre,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'visibilidad', v_cnv.cnv_visibilidad,
    'titularPrivadoId', v_cnv.cnv_titular_privado_id
  );
end;
$$;
