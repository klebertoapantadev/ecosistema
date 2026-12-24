-- =====================================================================================
-- Exequiales (convenio IESS): pedidos desde los mensajes de WhatsApp de los coordinadores (24-dic-2026)
--
-- Los coordinadores de Exequiales escriben a la línea de Nancy a cualquier hora («m ayudas con un set
-- de condolencias para la sala#3 a las 14:00», «(+) NOMBRE», «Hombre»…). Con esta migración:
--
--  1) Configuración en cfg_aria.ari_detalle_aria->'exequiales_whatsapp':
--       { activo, confirmacion_automatica, activado_en, contactos: [{ telefono, nombre, saludo }] }
--     Se siembran los dos coordinadores conocidos (no se pisa si ya existe).
--  2) Contexto de sistema de confianza para registrar el pedido con la MISMA función del panel
--     (com_fn_crear_o_actualizar_pedido_operador): seg_fn_es_delivery_o_staff_negocio acepta, solo
--     cuando no hay usuario, la variable de transacción `eco.contexto_sistema_negocio`, que únicamente
--     fija com_fn_omnicanal_exequiales_guardar_orden_webhook tras validar el token del webhook.
--     Los clientes de la API no pueden fijar variables de sesión (solo llaman funciones expuestas).
--  3) Funciones del webhook (token): configuración, tomar la ráfaga de mensajes, guardar el pedido
--     (directo a Taller), responder la confirmación desde la línea y cerrar la ráfaga.
--  4) Funciones del panel: ver si el chat es de un coordinador y marcar/desmarcar (solo administradores).
--  5) Los chats de los coordinadores quedan con la IA bloqueada: Carolina nunca les responde.
--
-- Se puede ejecutar más de una vez.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 2) Permiso de staff con contexto de sistema (solo sin usuario y solo para ese negocio)
-- -------------------------------------------------------------------------------------
create or replace function comun_seguridad.seg_fn_es_delivery_o_staff_negocio(p_negocio text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select comun_seguridad.seg_fn_obtener_rol_operativo_negocio(p_negocio) in (
    'SUPERADMIN',
    'ADMINISTRADOR',
    'OPERADOR',
    'VENTAS',
    'TALLER',
    'DELIVERY',
    'DELIVERY_EXTERNO'
  )
  or (
    auth.uid() is null
    and coalesce(current_setting('eco.contexto_sistema_negocio', true), '') <> ''
    and lower(btrim(current_setting('eco.contexto_sistema_negocio', true))) = lower(btrim(coalesce(p_negocio, '')))
  );
$$;

-- -------------------------------------------------------------------------------------
-- Coordinador por teléfono (interna)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_interno_exequiales_coordinador(
  p_negocio text,
  p_telefono text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tel9 text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 9);
  v_cfg jsonb;
  v_contacto jsonb;
begin
  if length(v_tel9) < 9 then
    return null;
  end if;

  select a.ari_detalle_aria->'exequiales_whatsapp'
    into v_cfg
    from comun_configuracion.cfg_aria a
   where a.ari_negocio = p_negocio
     and a.ari_eliminado_en is null
   limit 1;

  if v_cfg is null or jsonb_typeof(v_cfg) <> 'object' or not coalesce((v_cfg->>'activo')::boolean, true) then
    return null;
  end if;

  select c
    into v_contacto
    from jsonb_array_elements(case when jsonb_typeof(v_cfg->'contactos') = 'array' then v_cfg->'contactos' else '[]'::jsonb end) c
   where right(regexp_replace(coalesce(c->>'telefono', ''), '\D', '', 'g'), 9) = v_tel9
   limit 1;

  if v_contacto is null then
    return null;
  end if;

  return jsonb_build_object(
    'telefono', v_contacto->>'telefono',
    'nombre', nullif(btrim(coalesce(v_contacto->>'nombre', '')), ''),
    'saludo', nullif(btrim(coalesce(v_contacto->>'saludo', '')), ''),
    'confirmacionAutomatica', coalesce((v_cfg->>'confirmacion_automatica')::boolean, true),
    'activadoEn', v_cfg->>'activado_en'
  );
end;
$$;

revoke all on function comun_comercio.com_fn_interno_exequiales_coordinador(text, text) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- 3a) Configuración para el webhook: teléfonos de coordinadores (últimos 9 dígitos)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_config_webhook(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_cfg jsonb;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  v_cfg := v_aria.ari_detalle_aria->'exequiales_whatsapp';
  if v_cfg is null or jsonb_typeof(v_cfg) <> 'object' then
    return jsonb_build_object('ok', true, 'activo', false, 'telefonos', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'ok', true,
    'activo', coalesce((v_cfg->>'activo')::boolean, true),
    'telefonos', coalesce((
      select jsonb_agg(distinct right(regexp_replace(coalesce(c->>'telefono', ''), '\D', '', 'g'), 9))
        from jsonb_array_elements(case when jsonb_typeof(v_cfg->'contactos') = 'array' then v_cfg->'contactos' else '[]'::jsonb end) c
       where length(regexp_replace(coalesce(c->>'telefono', ''), '\D', '', 'g')) >= 9
    ), '[]'::jsonb)
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_config_webhook(text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 3b) Tomar la ráfaga de mensajes del coordinador (gana el último mensaje; un lote a la vez)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_tomar_lote_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_mensaje_id uuid default null,
  p_texto_actual text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_coord jsonb;
  v_estado jsonb;
  v_procesados jsonb;
  v_procesando_desde timestamptz;
  v_activado_en timestamptz;
  v_desde timestamptz;
  v_ultimo_id uuid;
  v_mensajes jsonb;
  v_ids_nuevos jsonb;
  v_abiertas jsonb;
  v_hoy date := (now() at time zone 'America/Guayaquil')::date;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;
  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_eliminado_en is null
   for update;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_coord := comun_comercio.com_fn_interno_exequiales_coordinador(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id)
  );
  if v_coord is null then
    return jsonb_build_object('ok', true, 'esCoordinador', false);
  end if;

  v_estado := case
    when jsonb_typeof(v_cnv.cnv_detalle_conversacion->'exequiales_whatsapp') = 'object'
      then v_cnv.cnv_detalle_conversacion->'exequiales_whatsapp'
    else '{}'::jsonb
  end;

  -- Carolina nunca responde a un coordinador: IA bloqueada en este chat
  if not coalesce(v_cnv.cnv_ia_bloqueada_permanente, false) then
    v_estado := v_estado || jsonb_build_object('ia_bloqueada_por_exequiales', true);
    update comun_agentes.agc_conversacion
       set cnv_ia_bloqueada_permanente = true,
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;
  end if;

  -- Gana el último mensaje: si llegó otro después, ese webhook procesa la ráfaga completa
  select m.msg_id
    into v_ultimo_id
    from comun_agentes.agc_mensaje m
   where m.msg_conversacion_id = v_cnv.cnv_id
     and m.msg_eliminado_en is null
     and m.msg_origen = 'CLIENTE'
   order by m.msg_creado_en desc, m.msg_id desc
   limit 1;

  if p_mensaje_id is not null and v_ultimo_id is distinct from p_mensaje_id then
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(coalesce(cnv_detalle_conversacion, '{}'::jsonb), '{exequiales_whatsapp}', v_estado, true)
     where cnv_id = v_cnv.cnv_id;
    return jsonb_build_object('ok', true, 'esCoordinador', true, 'debeProcesar', false, 'motivo', 'LLEGO_MENSAJE_MAS_RECIENTE');
  end if;

  -- Un lote a la vez (el anterior aún está creando pedidos)
  begin
    v_procesando_desde := nullif(v_estado->>'procesando_desde', '')::timestamptz;
  exception when others then
    v_procesando_desde := null;
  end;
  if v_procesando_desde is not null and v_procesando_desde > now() - interval '40 seconds' then
    return jsonb_build_object('ok', true, 'esCoordinador', true, 'debeProcesar', false, 'motivo', 'OCUPADO');
  end if;

  begin
    v_activado_en := nullif(v_coord->>'activadoEn', '')::timestamptz;
  exception when others then
    v_activado_en := null;
  end;
  v_desde := greatest(now() - interval '20 minutes', coalesce(v_activado_en, '-infinity'::timestamptz));
  v_procesados := case when jsonb_typeof(v_estado->'procesados') = 'array' then v_estado->'procesados' else '[]'::jsonb end;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', m.msg_id,
      'texto', case
        when m.msg_id = p_mensaje_id and nullif(btrim(coalesce(p_texto_actual, '')), '') is not null then p_texto_actual
        else coalesce(m.msg_contenido, '')
      end,
      'tipo', m.msg_tipo_contenido,
      'creadoEn', m.msg_creado_en
    ) order by m.msg_creado_en asc, m.msg_id asc), '[]'::jsonb),
    coalesce(jsonb_agg(to_jsonb(m.msg_id::text)), '[]'::jsonb)
    into v_mensajes, v_ids_nuevos
    from (
      select *
        from comun_agentes.agc_mensaje x
       where x.msg_conversacion_id = v_cnv.cnv_id
         and x.msg_eliminado_en is null
         and x.msg_origen = 'CLIENTE'
         and x.msg_creado_en >= v_desde
         and not (v_procesados ? x.msg_id::text)
       order by x.msg_creado_en asc, x.msg_id asc
       limit 30
    ) m;

  if jsonb_array_length(v_mensajes) = 0 then
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(coalesce(cnv_detalle_conversacion, '{}'::jsonb), '{exequiales_whatsapp}', v_estado, true)
     where cnv_id = v_cnv.cnv_id;
    return jsonb_build_object('ok', true, 'esCoordinador', true, 'debeProcesar', false, 'motivo', 'SIN_PENDIENTES');
  end if;

  -- Marcar los mensajes como tomados (se guardan los últimos 80) y ocupar el lote
  v_procesados := coalesce((
    select jsonb_agg(t.x order by t.i)
      from (
        select x, i
          from jsonb_array_elements(v_procesados || v_ids_nuevos) with ordinality as e(x, i)
         order by i desc
         limit 80
      ) t
  ), '[]'::jsonb);

  v_estado := v_estado || jsonb_build_object('procesados', v_procesados, 'procesando_desde', now());
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(coalesce(cnv_detalle_conversacion, '{}'::jsonb), '{exequiales_whatsapp}', v_estado, true),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  -- Pedidos de Exequiales sin entregar (de hoy a pasado mañana), también los creados a mano
  select coalesce(jsonb_agg(jsonb_build_object(
           'ordenId', o.ota_id,
           'codigo', o.ota_codigo,
           'fechaEntrega', to_char(o.ota_fecha_entrega, 'YYYY-MM-DD'),
           'horaEspecifica', o.ota_hora_especifica,
           'salaServicio', o.ota_sala_servicio,
           'fallecido', o.ota_destinatario_fallecido,
           'observaciones', o.ota_observaciones,
           'productoResumen', o.ota_producto_resumen,
           'creadoEn', o.ota_creado_en,
           'deEsteChat', (o.ota_conversacion_id = v_cnv.cnv_id)
         ) order by o.ota_creado_en asc), '[]'::jsonb)
    into v_abiertas
    from comun_comercio.com_orden_taller o
   where o.ota_negocio = v_negocio
     and o.ota_eliminado_en is null
     and o.ota_clasificacion_pedido = 'EXEQUIALES'
     and upper(coalesce(o.ota_estado_taller, '')) not in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO')
     and o.ota_fecha_entrega between v_hoy and v_hoy + 2;

  return jsonb_build_object(
    'ok', true,
    'esCoordinador', true,
    'debeProcesar', true,
    'coordinador', v_coord,
    'remitenteNombre', v_cnv.cnv_remitente_nombre,
    'mensajes', v_mensajes,
    'ordenesAbiertas', v_abiertas
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_tomar_lote_webhook(text, uuid, uuid, text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 3c) Cerrar la ráfaga (libera el lote y guarda un resumen)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_cerrar_lote_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_resumen jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  update comun_agentes.agc_conversacion c
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(c.cnv_detalle_conversacion, '{}'::jsonb),
           '{exequiales_whatsapp}',
           (case
              when jsonb_typeof(c.cnv_detalle_conversacion->'exequiales_whatsapp') = 'object'
                then c.cnv_detalle_conversacion->'exequiales_whatsapp'
              else '{}'::jsonb
            end - 'procesando_desde')
             || jsonb_build_object(
                  'ultimo_lote',
                  (case when jsonb_typeof(p_resumen) = 'object' then p_resumen else '{}'::jsonb end)
                    || jsonb_build_object('en', now())
                ),
           true
         )
   where c.cnv_id = p_conversacion_id
     and c.cnv_negocio = v_aria.ari_negocio;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_cerrar_lote_webhook(text, uuid, jsonb) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 3d) Crear o actualizar el pedido de Exequiales (directo a Taller) desde el chat del coordinador
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_guardar_orden_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_orden jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_coord jsonb;
  v_solicita text;
  v_hoy date := (now() at time zone 'America/Guayaquil')::date;
  v_orden_id uuid;
  v_ot comun_comercio.com_orden_taller;
  v_producto text;
  v_fallecido text;
  v_payload jsonb;
  v_res jsonb;
  v_id uuid;
  v_detalle_wa jsonb;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null or jsonb_typeof(p_orden) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'Datos inválidos.');
  end if;
  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_coord := comun_comercio.com_fn_interno_exequiales_coordinador(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id)
  );
  if v_coord is null then
    return jsonb_build_object('ok', false, 'error', 'Este chat no es de un coordinador de Exequiales.');
  end if;

  v_solicita := coalesce(
    v_coord->>'nombre',
    nullif(btrim(coalesce(v_cnv.cnv_remitente_nombre, '')), ''),
    'Exequiales IESS'
  );

  begin
    v_orden_id := nullif(btrim(coalesce(p_orden->>'ordenId', '')), '')::uuid;
  exception when others then
    v_orden_id := null;
  end;

  if v_orden_id is not null then
    select * into v_ot
      from comun_comercio.com_orden_taller
     where ota_id = v_orden_id
       and ota_negocio = v_negocio
       and ota_eliminado_en is null;

    if v_ot.ota_id is null
       or coalesce(v_ot.ota_clasificacion_pedido, '') <> 'EXEQUIALES'
       or upper(coalesce(v_ot.ota_estado_taller, '')) in ('ENTREGADO', 'CONFIRMADO', 'CERRADO', 'ANULADO') then
      return jsonb_build_object('ok', false, 'error', 'El pedido ya no se puede actualizar desde WhatsApp.');
    end if;

    -- Se parte del pedido actual: solo cambia lo que llegó por WhatsApp
    v_fallecido := nullif(btrim(coalesce(p_orden->>'destinatarioFallecido', '')), '');
    if v_fallecido is null and coalesce(v_ot.ota_destinatario_fallecido, '') !~* '^\s*(por confirmar)?\s*(\(.*\))?\s*$' then
      v_fallecido := v_ot.ota_destinatario_fallecido;
    end if;
    -- Sin nombre ni sala: «Por confirmar» (el valor por defecto diría «Capilla / Oficina» sin serlo)
    if v_fallecido is null
       and coalesce(nullif(btrim(coalesce(p_orden->>'salaServicio', '')), ''), v_ot.ota_sala_servicio) is null then
      v_fallecido := 'Por confirmar';
    end if;

    v_payload := jsonb_strip_nulls(jsonb_build_object(
      'ordenId', v_ot.ota_id,
      'origenTipo', 'EXEQUIALES_LLAMADA',
      'clasificacionPedido', 'EXEQUIALES',
      'enviarATaller', true,
      'fechaEntrega', coalesce(nullif(btrim(coalesce(p_orden->>'fechaEntrega', '')), ''), to_char(v_ot.ota_fecha_entrega, 'YYYY-MM-DD')),
      'fechaElaboracion', to_char(v_ot.ota_fecha_elaboracion, 'YYYY-MM-DD'),
      'productoResumen', v_ot.ota_producto_resumen,
      'items', v_ot.ota_items,
      'clienteSolicita', v_ot.ota_cliente_solicita,
      'destinatarioFallecido', v_fallecido,
      'salaServicio', coalesce(nullif(btrim(coalesce(p_orden->>'salaServicio', '')), ''), v_ot.ota_sala_servicio),
      'observaciones', case
        when p_orden ? 'observaciones' then coalesce(p_orden->>'observaciones', '')
        else v_ot.ota_observaciones
      end
    ));
    if p_orden ? 'horaEspecifica' then
      v_payload := v_payload || jsonb_build_object(
        'horaEspecifica', nullif(btrim(coalesce(p_orden->>'horaEspecifica', '')), ''),
        'franjaHoraria', nullif(btrim(coalesce(p_orden->>'franjaHoraria', '')), '')
      );
    end if;
  else
    v_producto := coalesce(nullif(btrim(coalesce(p_orden->>'productoResumen', '')), ''), 'Set condolencias (3 arreglos)');
    v_payload := jsonb_strip_nulls(jsonb_build_object(
      'origenTipo', 'EXEQUIALES_LLAMADA',
      'clasificacionPedido', 'EXEQUIALES',
      'enviarATaller', true,
      'fechaEntrega', coalesce(nullif(btrim(coalesce(p_orden->>'fechaEntrega', '')), ''), to_char(v_hoy, 'YYYY-MM-DD')),
      'fechaElaboracion', to_char(v_hoy, 'YYYY-MM-DD'),
      'horaEspecifica', nullif(btrim(coalesce(p_orden->>'horaEspecifica', '')), ''),
      'franjaHoraria', nullif(btrim(coalesce(p_orden->>'franjaHoraria', '')), ''),
      'productoResumen', v_producto,
      'items', jsonb_build_array(jsonb_build_object('descripcion', v_producto, 'cantidad', 1)),
      'clienteSolicita', v_solicita,
      'destinatarioFallecido', coalesce(
        nullif(btrim(coalesce(p_orden->>'destinatarioFallecido', '')), ''),
        case when nullif(btrim(coalesce(p_orden->>'salaServicio', '')), '') is null then 'Por confirmar' end
      ),
      'salaServicio', nullif(btrim(coalesce(p_orden->>'salaServicio', '')), ''),
      'ubicacionEntrega', 'Exequiales',
      'observaciones', nullif(btrim(coalesce(p_orden->>'observaciones', '')), '')
    ));
  end if;

  -- Misma función que el panel, con el contexto de sistema solo durante esta llamada
  perform set_config('eco.contexto_sistema_negocio', v_negocio, true);
  begin
    v_res := comun_comercio.com_fn_crear_o_actualizar_pedido_operador(v_negocio, v_payload);
  exception when others then
    perform set_config('eco.contexto_sistema_negocio', '', true);
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;
  perform set_config('eco.contexto_sistema_negocio', '', true);

  if not coalesce((v_res->>'ok')::boolean, false) then
    return coalesce(v_res, jsonb_build_object('ok', false, 'error', 'No se pudo guardar el pedido.'));
  end if;

  v_id := nullif(v_res->>'ordenId', '')::uuid;
  v_detalle_wa := jsonb_strip_nulls(jsonb_build_object(
    'coordinador', v_solicita,
    'telefono', v_cnv.cnv_remitente_telefono,
    'conversacion_id', v_cnv.cnv_id,
    'mensajes', case when jsonb_typeof(p_orden->'mensajeIds') = 'array' then p_orden->'mensajeIds' else null end,
    'actualizado_en', now()
  ));

  update comun_comercio.com_orden_taller o
     set ota_conversacion_id = coalesce(o.ota_conversacion_id, v_cnv.cnv_id),
         ota_enviado_nombre = coalesce(o.ota_enviado_nombre, 'WhatsApp · ' || v_solicita),
         ota_tarjeta_metadata = case
           when coalesce(o.ota_tarjeta_metadata->>'creado_por', '') = ''
             then jsonb_set(coalesce(o.ota_tarjeta_metadata, '{}'::jsonb), '{creado_por}', to_jsonb('WhatsApp Exequiales (automático)'::text), true)
           else o.ota_tarjeta_metadata
         end,
         ota_detalle_orden = coalesce(o.ota_detalle_orden, '{}'::jsonb)
           || jsonb_build_object(
                'conversacion_id', coalesce(o.ota_detalle_orden->>'conversacion_id', v_cnv.cnv_id::text),
                'whatsapp_exequiales',
                (case when jsonb_typeof(o.ota_detalle_orden->'whatsapp_exequiales') = 'object' then o.ota_detalle_orden->'whatsapp_exequiales' else '{}'::jsonb end)
                  || v_detalle_wa
              )
           || case
                when v_orden_id is null and o.ota_detalle_orden->'creado_por' is null then jsonb_build_object(
                  'creado_por', jsonb_build_object(
                    'nombre', 'WhatsApp Exequiales (automático)',
                    'origen', 'WHATSAPP_EXEQUIALES',
                    'creado_en', now()
                  )
                )
                else '{}'::jsonb
              end,
         ota_actualizado_en = now()
   where o.ota_id = v_id
   returning * into v_ot;

  return v_res || jsonb_build_object(
    'creado', v_orden_id is null,
    'codigo', coalesce(v_ot.ota_codigo, v_res->>'codigo'),
    'fechaEntrega', to_char(v_ot.ota_fecha_entrega, 'YYYY-MM-DD'),
    'horaEspecifica', v_ot.ota_hora_especifica,
    'salaServicio', v_ot.ota_sala_servicio,
    'fallecido', v_ot.ota_destinatario_fallecido,
    'productoResumen', v_ot.ota_producto_resumen,
    'clienteSolicita', v_ot.ota_cliente_solicita
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_guardar_orden_webhook(text, uuid, jsonb) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 3e) Confirmación automática al coordinador desde la línea del chat
--     (aunque el chat esté atendido por una persona; solo para coordinadores)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_responder_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_texto text,
  p_inbound_message_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_coord jsonb;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_texto text := btrim(coalesce(p_texto, ''));
  v_envio_wa jsonb;
  v_msg comun_agentes.agc_mensaje;
  v_ok boolean;
begin
  if v_texto = '' then
    return jsonb_build_object('ok', false, 'error', 'Texto vacío.');
  end if;

  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;
  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_coord := comun_comercio.com_fn_interno_exequiales_coordinador(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id)
  );
  if v_coord is null then
    return jsonb_build_object('ok', false, 'error', 'Este chat no es de un coordinador de Exequiales.');
  end if;
  if not coalesce((v_coord->>'confirmacionAutomatica')::boolean, true) then
    return jsonb_build_object('ok', true, 'enviado', false, 'motivo', 'CONFIRMACION_DESACTIVADA');
  end if;

  if v_cnv.cnv_linea_whatsapp_id is not null then
    select * into v_linea
      from comun_agentes.agc_linea_whatsapp
     where lwa_id = v_cnv.cnv_linea_whatsapp_id
       and lwa_eliminado_en is null;
  end if;

  v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
    v_texto,
    null,
    null,
    null,
    v_cnv.cnv_linea_whatsapp_id,
    true,
    p_inbound_message_id,
    2.5
  );
  v_ok := coalesce((v_envio_wa->>'ok')::boolean, false);

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', 'Confirmación automática · Exequiales',
    v_texto, 'TEXTO', v_envio_wa->>'idExterno',
    case when v_ok then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio_wa->>'emisor',
      'mensajes_enviados', v_envio_wa->'mensajesEnviados',
      'origen_respuesta', 'CONFIRMACION_EXEQUIALES',
      'error_whatsapp', case when not v_ok then v_envio_wa->>'error' else null end
    ))
  )
  returning * into v_msg;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_texto, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id
   returning * into v_cnv;

  return jsonb_build_object(
    'ok', true,
    'enviado', v_ok,
    'error', case when not v_ok then v_envio_wa->>'error' else null end,
    'mensajeId', v_msg.msg_id,
    'autorNombre', v_msg.msg_autor_nombre,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'estadoAtencion', v_cnv.cnv_estado_atencion
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_responder_webhook(text, uuid, text, text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 4a) Panel: ¿este chat es de un coordinador de Exequiales?
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_estado_coordinador(
  p_negocio text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_cnv comun_agentes.agc_conversacion;
  v_coord jsonb;
begin
  if not (
    comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio)
    or comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio)
  ) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos.');
  end if;

  select * into v_cnv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_coord := comun_comercio.com_fn_interno_exequiales_coordinador(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id)
  );

  return jsonb_build_object(
    'ok', true,
    'esCoordinador', v_coord is not null,
    'nombre', v_coord->>'nombre',
    'saludo', v_coord->>'saludo',
    'confirmacionAutomatica', coalesce((v_coord->>'confirmacionAutomatica')::boolean, true),
    'esWhatsapp', coalesce(v_cnv.cnv_canal, 'whatsapp') = 'whatsapp' and length(regexp_replace(coalesce(v_cnv.cnv_remitente_telefono, ''), '\D', '', 'g')) >= 9,
    'puedeEditar', comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio)
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_estado_coordinador(text, uuid) to authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 4b) Panel: marcar o quitar un chat como coordinador de Exequiales (solo administradores)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_exequiales_marcar_coordinador(
  p_negocio text,
  p_conversacion_id uuid,
  p_activo boolean,
  p_nombre text default null,
  p_saludo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_uid uuid := auth.uid();
  v_usu_nombre text;
  v_cnv comun_agentes.agc_conversacion;
  v_tel text;
  v_tel9 text;
  v_aria comun_configuracion.cfg_aria;
  v_cfg jsonb;
  v_contactos jsonb;
begin
  if not comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Solo un administrador puede cambiar los coordinadores de Exequiales.');
  end if;

  select * into v_cnv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_tel := coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id);
  v_tel9 := right(regexp_replace(coalesce(v_tel, ''), '\D', '', 'g'), 9);
  if length(v_tel9) < 9 then
    return jsonb_build_object('ok', false, 'error', 'El chat no tiene un número de WhatsApp válido.');
  end if;

  select * into v_aria
    from comun_configuracion.cfg_aria
   where ari_negocio = v_negocio
     and ari_eliminado_en is null
   limit 1
   for update;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Falta la configuración de WhatsApp del negocio.');
  end if;

  v_cfg := case
    when jsonb_typeof(v_aria.ari_detalle_aria->'exequiales_whatsapp') = 'object' then v_aria.ari_detalle_aria->'exequiales_whatsapp'
    else jsonb_build_object('activo', true, 'confirmacion_automatica', true, 'activado_en', now())
  end;

  select coalesce(jsonb_agg(c), '[]'::jsonb)
    into v_contactos
    from jsonb_array_elements(case when jsonb_typeof(v_cfg->'contactos') = 'array' then v_cfg->'contactos' else '[]'::jsonb end) c
   where right(regexp_replace(coalesce(c->>'telefono', ''), '\D', '', 'g'), 9) <> v_tel9;

  if coalesce(p_activo, false) then
    v_contactos := v_contactos || jsonb_build_array(jsonb_build_object(
      'telefono', v_tel,
      'nombre', coalesce(nullif(btrim(coalesce(p_nombre, '')), ''), ''),
      'saludo', coalesce(nullif(btrim(coalesce(p_saludo, '')), ''), '')
    ));
  end if;

  update comun_configuracion.cfg_aria
     set ari_detalle_aria = jsonb_set(
           coalesce(ari_detalle_aria, '{}'::jsonb),
           '{exequiales_whatsapp}',
           v_cfg || jsonb_build_object('contactos', v_contactos),
           true
         ),
         ari_actualizado_en = now()
   where ari_id = v_aria.ari_id;

  if coalesce(p_activo, false) then
    -- Carolina nunca responde a un coordinador
    update comun_agentes.agc_conversacion c
       set cnv_ia_bloqueada_permanente = true,
           cnv_detalle_conversacion = jsonb_set(
             coalesce(c.cnv_detalle_conversacion, '{}'::jsonb),
             '{exequiales_whatsapp}',
             (case when jsonb_typeof(c.cnv_detalle_conversacion->'exequiales_whatsapp') = 'object'
                then c.cnv_detalle_conversacion->'exequiales_whatsapp' else '{}'::jsonb end)
               || jsonb_build_object('ia_bloqueada_por_exequiales', true, 'activado_en', now()),
             true
           ),
           cnv_actualizado_en = now()
     where c.cnv_negocio = v_negocio
       and c.cnv_eliminado_en is null
       and not coalesce(c.cnv_ia_bloqueada_permanente, false)
       and right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '\D', '', 'g'), 9) = v_tel9;
  else
    -- Solo se libera la IA si la bloqueó esta función
    update comun_agentes.agc_conversacion c
       set cnv_ia_bloqueada_permanente = false,
           cnv_detalle_conversacion = jsonb_set(
             c.cnv_detalle_conversacion,
             '{exequiales_whatsapp}',
             (c.cnv_detalle_conversacion->'exequiales_whatsapp') - 'ia_bloqueada_por_exequiales',
             true
           ),
           cnv_actualizado_en = now()
     where c.cnv_negocio = v_negocio
       and c.cnv_eliminado_en is null
       and coalesce((c.cnv_detalle_conversacion->'exequiales_whatsapp'->>'ia_bloqueada_por_exequiales')::boolean, false)
       and right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '\D', '', 'g'), 9) = v_tel9;
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Administrador')
    into v_usu_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Exequiales por WhatsApp',
    case when coalesce(p_activo, false)
      then '🕯️ ' || coalesce(v_usu_nombre, 'Un administrador') || ' marcó este contacto como coordinador de Exequiales: sus mensajes crean los pedidos directo a Taller y Carolina no le responde.'
      else '🕯️ ' || coalesce(v_usu_nombre, 'Un administrador') || ' quitó a este contacto de coordinadores de Exequiales.'
    end,
    'TEXTO', 'ENTREGADO',
    jsonb_build_object('tipo_nota', 'EXEQUIALES_COORDINADOR', 'activo', coalesce(p_activo, false))
  );

  return jsonb_build_object('ok', true, 'esCoordinador', coalesce(p_activo, false));
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_exequiales_marcar_coordinador(text, uuid, boolean, text, text) to authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 1) y 5) Coordinadores conocidos (no se pisa una configuración existente) e IA bloqueada en sus chats
-- -------------------------------------------------------------------------------------
update comun_configuracion.cfg_aria a
   set ari_detalle_aria = coalesce(a.ari_detalle_aria, '{}'::jsonb) || jsonb_build_object(
         'exequiales_whatsapp', jsonb_build_object(
           'activo', true,
           'confirmacion_automatica', true,
           'activado_en', now(),
           'contactos', jsonb_build_array(
             jsonb_build_object('telefono', '+593969524175', 'nombre', 'Cristian Montaluisa', 'saludo', 'Cris'),
             jsonb_build_object('telefono', '+593995379606', 'nombre', '', 'saludo', '')
           )
         )
       ),
       ari_actualizado_en = now()
 where a.ari_negocio = 'tinkay'
   and a.ari_eliminado_en is null
   and jsonb_typeof(coalesce(a.ari_detalle_aria, '{}'::jsonb)->'exequiales_whatsapp') is distinct from 'object';

update comun_agentes.agc_conversacion c
   set cnv_ia_bloqueada_permanente = true,
       cnv_detalle_conversacion = jsonb_set(
         coalesce(c.cnv_detalle_conversacion, '{}'::jsonb),
         '{exequiales_whatsapp}',
         (case when jsonb_typeof(c.cnv_detalle_conversacion->'exequiales_whatsapp') = 'object'
            then c.cnv_detalle_conversacion->'exequiales_whatsapp' else '{}'::jsonb end)
           || jsonb_build_object('ia_bloqueada_por_exequiales', true, 'activado_en', now()),
         true
       ),
       cnv_actualizado_en = now()
 where c.cnv_negocio = 'tinkay'
   and c.cnv_eliminado_en is null
   and not coalesce(c.cnv_ia_bloqueada_permanente, false)
   and right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '\D', '', 'g'), 9) in (
     select right(regexp_replace(coalesce(x->>'telefono', ''), '\D', '', 'g'), 9)
       from comun_configuracion.cfg_aria a,
            jsonb_array_elements(case when jsonb_typeof(a.ari_detalle_aria->'exequiales_whatsapp'->'contactos') = 'array'
                                      then a.ari_detalle_aria->'exequiales_whatsapp'->'contactos' else '[]'::jsonb end) x
      where a.ari_negocio = 'tinkay'
        and a.ari_eliminado_en is null
        and length(regexp_replace(coalesce(x->>'telefono', ''), '\D', '', 'g')) >= 9
   );
