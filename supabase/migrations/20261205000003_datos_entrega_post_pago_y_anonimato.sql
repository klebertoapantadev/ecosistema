-- ==============================================================================
-- Migración: 20261205000003_datos_entrega_post_pago_y_anonimato.sql
-- Módulo: comun_comercio
-- Propósito:
--   1. Actualizar `com_fn_obtener_tarjeta_publica(text, boolean)` para devolver
--      también los datos logísticos y de privacidad del pedido (`franjaHoraria`,
--      `destinatarioTelefono`, `instruccionesEntrega`, `envioAnonimo`,
--      `retiroEnLocal`) necesarios en la edición de tarjeta y post-pago.
--   2. Crear `com_fn_actualizar_entrega_post_pago_publica(text, jsonb)` para que
--      el comprador (invitado o autenticado, tras validar firma HMAC del enlace)
--      pueda confirmar o ajustar fecha/rango de entrega (sin permitir fechas
--      pasadas en hora Ecuador), datos de quien recibe (nombre, contacto e
--      instrucciones adicionales) y privacidad de envío anónimo, sincronizando
--      `com_proforma` y `com_orden_taller` sin alterar jamás la fecha de
--      creación de la orden (`prf_creado_en` / `ota_fecha_pedido`).
-- ==============================================================================

create or replace function comun_comercio.com_fn_obtener_tarjeta_publica(
  p_token text,
  p_sumar_vista boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := nullif(btrim(coalesce(p_token, '')), '');
  v_uuid uuid := null;
  v_orden record;
  v_prf record;
  v_ent record;
  v_vistas int;
  v_meta jsonb;
  v_det jsonb;
  v_det_ota jsonb;
  v_tar jsonb;
  v_log jsonb;
  v_primer_ded jsonb;
  v_tipo text;
  v_es_condol boolean;
  v_bloqueado boolean;
  v_prf_vinc record;
  v_log_vinc jsonb := '{}'::jsonb;
begin
  if v_token is null then
    return jsonb_build_object('ok', false, 'error', 'Token de tarjeta no proporcionado.');
  end if;

  begin
    if v_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_uuid := v_token::uuid;
    end if;
  exception when others then
    v_uuid := null;
  end;

  -- A) Buscar en comun_comercio.com_orden_taller
  if to_regclass('comun_comercio.com_orden_taller') is not null then
    select * into v_orden
      from comun_comercio.com_orden_taller o
     where o.ota_eliminado_en is null
       and (
         o.ota_tarjeta_token = v_token
         or (v_uuid is not null and (o.ota_id = v_uuid or o.ota_proforma_id = v_uuid or o.ota_entrega_id = v_uuid))
       )
     limit 1;

    if v_orden.ota_id is not null then
      v_meta := coalesce(v_orden.ota_tarjeta_metadata, '{}'::jsonb);
      v_det_ota := coalesce(v_orden.ota_detalle_orden, '{}'::jsonb);

      if v_orden.ota_proforma_id is not null and to_regclass('comun_comercio.com_proforma') is not null then
        select prf_detalle_proforma->'logistica_entrega' into v_log_vinc
          from comun_comercio.com_proforma
         where prf_id = v_orden.ota_proforma_id
         limit 1;
        v_log_vinc := coalesce(v_log_vinc, '{}'::jsonb);
      end if;

      v_vistas := coalesce((v_meta->>'vistas_cliente')::int, 0);
      if coalesce(p_sumar_vista, true) then
        v_vistas := v_vistas + 1;
        v_meta := jsonb_set(v_meta, '{vistas_cliente}', to_jsonb(v_vistas), true);
        v_meta := jsonb_set(v_meta, '{ultima_vista_en}', to_jsonb(to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF')), true);
        update comun_comercio.com_orden_taller
           set ota_tarjeta_metadata = v_meta
         where ota_id = v_orden.ota_id;
      end if;

      v_tipo := coalesce(v_orden.ota_tarjeta_tipo, 'DIPTICO');
      v_es_condol := (v_tipo = 'CONDOLENCIAS_PLANA');

      return jsonb_build_object(
        'ok', true,
        'ordenId', v_orden.ota_id,
        'codigo', v_orden.ota_codigo,
        'negocio', v_orden.ota_negocio,
        'tokenVista', coalesce(v_orden.ota_tarjeta_token, v_orden.ota_id::text),
        'destinatario', coalesce(nullif(v_orden.ota_destinatario_fallecido, ''), v_log_vinc->>'destinatario_nombre', ''),
        'destinatarioTelefono', coalesce(nullif(v_det_ota->>'destinatario_telefono', ''), v_log_vinc->>'destinatario_telefono', ''),
        'instruccionesEntrega', coalesce(nullif(v_det_ota->>'instrucciones_entrega', ''), nullif(v_log_vinc->>'instrucciones_entrega', ''), nullif(v_orden.ota_observaciones, ''), v_log_vinc->>'referencia', ''),
        'envioAnonimo', coalesce((v_det_ota->>'envio_anonimo')::boolean, (v_log_vinc->>'envio_anonimo')::boolean, false),
        'retiroEnLocal', coalesce(v_orden.ota_retiro_en_local, (v_log_vinc->>'retiro_en_local')::boolean, false),
        'remitente', coalesce(nullif(v_orden.ota_cliente_solicita, ''), ''),
        'dedicatoria', coalesce(v_orden.ota_dedicatoria, ''),
        'tipo', v_tipo,
        'confidencial', case when v_es_condol then false else coalesce((v_meta->>'confidencial_solo_qr')::boolean, false) end,
        'diseno', coalesce(v_meta->'diseno', '{}'::jsonb),
        'musicaUrl', case when v_es_condol then null else v_orden.ota_tarjeta_musica_url end,
        'musicaTitulo', case when v_es_condol then null else v_orden.ota_tarjeta_musica_titulo end,
        'lyrics', case when v_es_condol then '[]'::jsonb else coalesce(v_orden.ota_tarjeta_lyrics, '[]'::jsonb) end,
        'fechaEntrega', to_char(v_orden.ota_fecha_entrega, 'YYYY-MM-DD'),
        'franjaHoraria', coalesce(nullif(v_orden.ota_franja_horaria, ''), v_log_vinc->>'franja_horaria', ''),
        'estadoTaller', v_orden.ota_estado_taller,
        'bloqueadoEdicion', (
          v_orden.ota_estado_taller in ('EN_PREPARACION', 'LISTO_ENTREGA', 'ENTREGADO')
          or coalesce((v_meta->>'impresiones')::int, 0) > 0
        ),
        'vistas', v_vistas
      );
    end if;
  end if;

  -- B) Buscar en comun_comercio.com_proforma
  if to_regclass('comun_comercio.com_proforma') is not null then
    select * into v_prf
      from comun_comercio.com_proforma p
     where p.prf_eliminado_en is null
       and (
         p.prf_token_aprobacion = v_token
         or (v_uuid is not null and p.prf_id = v_uuid)
         or (p.prf_detalle_proforma->'tarjeta'->>'token') = v_token
       )
     limit 1;

    if v_prf.prf_id is not null then
      v_det := coalesce(v_prf.prf_detalle_proforma, '{}'::jsonb);
      v_tar := coalesce(v_det->'tarjeta', '{}'::jsonb);
      v_meta := coalesce(v_tar->'metadata', '{}'::jsonb);
      v_log := coalesce(v_det->'logistica_entrega', '{}'::jsonb);

      select elem->'dedicatoria' into v_primer_ded
        from jsonb_array_elements(
          case when jsonb_typeof(v_det->'items') = 'array' then v_det->'items' else '[]'::jsonb end
        ) as elem
       where coalesce(elem->'dedicatoria'->>'mensaje', '') <> ''
       limit 1;

      v_vistas := coalesce((v_meta->>'vistas_cliente')::int, 0);
      if coalesce(p_sumar_vista, true) then
        v_vistas := v_vistas + 1;
        v_meta := jsonb_set(v_meta, '{vistas_cliente}', to_jsonb(v_vistas), true);
        v_meta := jsonb_set(v_meta, '{ultima_vista_en}', to_jsonb(to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF')), true);
        v_tar := jsonb_set(v_tar, '{metadata}', v_meta, true);
        v_det := jsonb_set(v_det, '{tarjeta}', v_tar, true);
        update comun_comercio.com_proforma
           set prf_detalle_proforma = v_det
         where prf_id = v_prf.prf_id;
      end if;

      v_tipo := coalesce(
        nullif(v_tar->>'tipo', ''),
        case when upper(coalesce(v_det->>'clasificacion_pedido', '')) in ('CONDOLENCIAS', 'EXEQUIALES')
          then 'CONDOLENCIAS_PLANA' else 'DIPTICO' end
      );
      v_es_condol := (v_tipo = 'CONDOLENCIAS_PLANA');
      v_bloqueado := (
        upper(coalesce(v_prf.prf_estado, '')) in ('EN_PREPARACION', 'EN_RUTA', 'ENTREGADO')
        or coalesce((v_meta->>'impresiones')::int, 0) > 0
      );

      return jsonb_build_object(
        'ok', true,
        'ordenId', v_prf.prf_id,
        'codigo', coalesce(v_det->>'codigo_orden', v_det->>'codigo_proforma', 'PEDIDO'),
        'negocio', coalesce(v_prf.prf_negocio, 'tinkay'),
        'tokenVista', coalesce(v_tar->>'token', v_prf.prf_token_aprobacion, v_prf.prf_id::text),
        'destinatario', coalesce(nullif(v_tar->>'para', ''), nullif(v_primer_ded->>'para', ''), v_log->>'destinatario_nombre', ''),
        'destinatarioTelefono', coalesce(v_log->>'destinatario_telefono', ''),
        'instruccionesEntrega', coalesce(nullif(v_log->>'instrucciones_entrega', ''), v_log->>'referencia', ''),
        'envioAnonimo', coalesce((v_log->>'envio_anonimo')::boolean, false),
        'retiroEnLocal', coalesce((v_log->>'retiro_en_local')::boolean, false),
        'remitente', coalesce(nullif(v_tar->>'de', ''), nullif(v_primer_ded->>'de', ''), v_prf.prf_cliente_nombre, ''),
        'dedicatoria', coalesce(v_tar->>'mensaje', v_primer_ded->>'mensaje', ''),
        'tipo', v_tipo,
        'confidencial', case when v_es_condol then false else coalesce((v_tar->>'confidencial')::boolean, (v_meta->>'confidencial_solo_qr')::boolean, false) end,
        'diseno', coalesce(v_tar->'diseno', v_meta->'diseno', '{}'::jsonb),
        'musicaUrl', case when v_es_condol then null else coalesce(v_tar->>'musica_url', v_tar->>'musicaUrl') end,
        'musicaTitulo', case when v_es_condol then null else coalesce(v_tar->>'musica_titulo', v_tar->>'musicaTitulo') end,
        'lyrics', case when v_es_condol then '[]'::jsonb else coalesce(v_tar->'lyrics', '[]'::jsonb) end,
        'fechaEntrega', left(coalesce(v_log->>'fecha_entrega', ''), 10),
        'franjaHoraria', coalesce(v_log->>'franja_horaria', ''),
        'estadoTaller', coalesce(v_det->>'estado_taller', v_prf.prf_estado),
        'bloqueadoEdicion', v_bloqueado,
        'vistas', v_vistas
      );
    end if;
  end if;

  -- C) Buscar en comun_comercio.com_entrega_evidencia
  if v_uuid is not null and to_regclass('comun_comercio.com_entrega_evidencia') is not null then
    select * into v_ent
      from comun_comercio.com_entrega_evidencia e
     where e.ent_id = v_uuid
       and e.ent_eliminado_en is null
     limit 1;

    if v_ent.ent_id is not null then
      v_det := coalesce(v_ent.ent_detalle_entrega, '{}'::jsonb);
      v_tar := coalesce(v_det->'tarjeta', '{}'::jsonb);
      v_meta := coalesce(v_tar->'metadata', '{}'::jsonb);
      return jsonb_build_object(
        'ok', true,
        'ordenId', v_ent.ent_id,
        'codigo', coalesce(v_ent.ent_codigo_ot, 'OT'),
        'negocio', coalesce(v_ent.ent_negocio, 'tinkay'),
        'tokenVista', v_ent.ent_id::text,
        'destinatario', coalesce(nullif(v_tar->>'para', ''), v_ent.ent_fallecido_destinatario, ''),
        'destinatarioTelefono', '',
        'instruccionesEntrega', coalesce(v_ent.ent_observaciones, ''),
        'envioAnonimo', false,
        'retiroEnLocal', false,
        'remitente', coalesce(nullif(v_tar->>'de', ''), v_ent.ent_coordinador_nombre, ''),
        'dedicatoria', coalesce(v_tar->>'mensaje', v_det->>'dedicatoria', ''),
        'tipo', 'CONDOLENCIAS_PLANA',
        'confidencial', false,
        'diseno', coalesce(v_tar->'diseno', v_meta->'diseno', '{}'::jsonb),
        'musicaUrl', null,
        'musicaTitulo', null,
        'lyrics', '[]'::jsonb,
        'fechaEntrega', to_char(v_ent.ent_fecha_servicio at time zone 'America/Guayaquil', 'YYYY-MM-DD'),
        'franjaHoraria', coalesce(v_ent.ent_hora_solicitada, ''),
        'estadoTaller', v_ent.ent_estado,
        'bloqueadoEdicion', (v_ent.ent_estado <> 'PROGRAMADA'),
        'vistas', coalesce((v_meta->>'vistas_cliente')::int, 0)
      );
    end if;
  end if;

  return jsonb_build_object('ok', false, 'error', 'No se encontró el pedido asociado a esta tarjeta.');
end;
$$;

revoke all on function comun_comercio.com_fn_obtener_tarjeta_publica(text, boolean) from public;
grant execute on function comun_comercio.com_fn_obtener_tarjeta_publica(text, boolean) to anon, authenticated, service_role;

-- RPC SECURITY DEFINER para guardar fecha/horario de entrega, datos de quien recibe e
-- instrucciones + anonimato post-pago (invocada desde servidor tras validar firma HMAC).
create or replace function comun_comercio.com_fn_actualizar_entrega_post_pago_publica(
  p_token text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := nullif(btrim(coalesce(p_token, '')), '');
  v_uuid uuid := null;
  v_hoy_ec date := (now() at time zone 'America/Guayaquil')::date;
  v_fecha_txt text := nullif(left(btrim(coalesce(p_payload->>'fechaEntrega', '')), 10), '');
  v_fecha_date date := null;
  v_franja text := nullif(btrim(coalesce(p_payload->>'franjaHoraria', '')), '');
  v_dest_nombre text := nullif(btrim(coalesce(p_payload->>'destinatarioNombre', '')), '');
  v_dest_tel text := nullif(btrim(coalesce(p_payload->>'destinatarioTelefono', '')), '');
  v_instrucciones text := nullif(btrim(coalesce(p_payload->>'instruccionesEntrega', '')), '');
  v_tiene_anon boolean := (p_payload ? 'envioAnonimo');
  v_anon boolean := coalesce((p_payload->>'envioAnonimo')::boolean, false);
  v_prf record;
  v_orden record;
  v_det jsonb;
  v_log jsonb;
  v_tar jsonb;
  v_det_ota jsonb;
  v_actualizado boolean := false;
  v_codigo text := 'PEDIDO';
  v_negocio text := 'tinkay';
begin
  if v_token is null then
    return jsonb_build_object('ok', false, 'error', 'Token de pedido inválido.');
  end if;

  if v_fecha_txt is not null then
    if v_fecha_txt !~ '^\d{4}-\d{2}-\d{2}$' then
      return jsonb_build_object('ok', false, 'error', 'Formato de fecha de entrega no válido.');
    end if;
    v_fecha_date := v_fecha_txt::date;
    if v_fecha_date < v_hoy_ec then
      return jsonb_build_object(
        'ok', false,
        'error', 'La fecha de entrega no puede ser anterior a hoy (' || to_char(v_hoy_ec, 'YYYY-MM-DD') || ').'
      );
    end if;
  end if;

  begin
    if v_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_uuid := v_token::uuid;
    end if;
  exception when others then
    v_uuid := null;
  end;

  -- A) Actualizar com_orden_taller si ya existe orden sincronizada
  if to_regclass('comun_comercio.com_orden_taller') is not null then
    select * into v_orden
      from comun_comercio.com_orden_taller o
     where o.ota_eliminado_en is null
       and (
         o.ota_tarjeta_token = v_token
         or (v_uuid is not null and (o.ota_id = v_uuid or o.ota_proforma_id = v_uuid))
       )
     limit 1;

    if v_orden.ota_id is not null then
      if upper(coalesce(v_orden.ota_estado_taller, '')) in ('EN_PREPARACION', 'LISTO_ENTREGA', 'ENTREGADO') then
        return jsonb_build_object(
          'ok', false,
          'bloqueado', true,
          'error', 'Tu pedido ya se encuentra en preparación o en ruta. Contáctanos por WhatsApp para coordinar cambios.'
        );
      end if;

      v_det_ota := coalesce(v_orden.ota_detalle_orden, '{}'::jsonb);
      if v_dest_tel is not null then
        v_det_ota := jsonb_set(v_det_ota, '{destinatario_telefono}', to_jsonb(v_dest_tel), true);
      end if;
      if v_instrucciones is not null then
        v_det_ota := jsonb_set(v_det_ota, '{instrucciones_entrega}', to_jsonb(v_instrucciones), true);
      end if;
      if v_tiene_anon then
        v_det_ota := jsonb_set(v_det_ota, '{envio_anonimo}', to_jsonb(v_anon), true);
      end if;

      update comun_comercio.com_orden_taller
         set ota_fecha_entrega = coalesce(v_fecha_date, ota_fecha_entrega),
             ota_franja_horaria = coalesce(v_franja, ota_franja_horaria),
             ota_destinatario_fallecido = coalesce(v_dest_nombre, ota_destinatario_fallecido),
             ota_observaciones = coalesce(v_instrucciones, ota_observaciones),
             ota_detalle_orden = v_det_ota,
             ota_actualizado_en = now()
       where ota_id = v_orden.ota_id;

      v_actualizado := true;
      v_codigo := coalesce(v_orden.ota_codigo, v_codigo);
      v_negocio := coalesce(v_orden.ota_negocio, v_negocio);
    end if;
  end if;

  -- B) Actualizar com_proforma (sin tocar jamás prf_creado_en)
  if to_regclass('comun_comercio.com_proforma') is not null then
    select * into v_prf
      from comun_comercio.com_proforma p
     where p.prf_eliminado_en is null
       and (
         p.prf_token_aprobacion = v_token
         or (v_uuid is not null and p.prf_id = v_uuid)
         or (p.prf_detalle_proforma->'tarjeta'->>'token') = v_token
         or (v_orden.ota_proforma_id is not null and p.prf_id = v_orden.ota_proforma_id)
       )
     limit 1;

    if v_prf.prf_id is not null then
      if not v_actualizado and upper(coalesce(v_prf.prf_estado, '')) in ('EN_PREPARACION', 'EN_RUTA', 'ENTREGADO') then
        return jsonb_build_object(
          'ok', false,
          'bloqueado', true,
          'error', 'Tu pedido ya se encuentra en preparación o en ruta. Contáctanos por WhatsApp para coordinar cambios.'
        );
      end if;

      v_det := coalesce(v_prf.prf_detalle_proforma, '{}'::jsonb);
      v_log := coalesce(v_det->'logistica_entrega', '{}'::jsonb);
      v_tar := coalesce(v_det->'tarjeta', '{}'::jsonb);

      if v_fecha_txt is not null then
        v_log := jsonb_set(v_log, '{fecha_entrega}', to_jsonb(v_fecha_txt), true);
      end if;
      if v_franja is not null then
        v_log := jsonb_set(v_log, '{franja_horaria}', to_jsonb(v_franja), true);
      end if;
      if v_dest_nombre is not null then
        v_log := jsonb_set(v_log, '{destinatario_nombre}', to_jsonb(v_dest_nombre), true);
        v_tar := jsonb_set(v_tar, '{para}', to_jsonb(v_dest_nombre), true);
      end if;
      if v_dest_tel is not null then
        v_log := jsonb_set(v_log, '{destinatario_telefono}', to_jsonb(v_dest_tel), true);
      end if;
      if v_instrucciones is not null then
        v_log := jsonb_set(v_log, '{instrucciones_entrega}', to_jsonb(v_instrucciones), true);
        v_log := jsonb_set(v_log, '{referencia}', to_jsonb(v_instrucciones), true);
      end if;
      if v_tiene_anon then
        v_log := jsonb_set(v_log, '{envio_anonimo}', to_jsonb(v_anon), true);
      end if;

      v_det := jsonb_set(v_det, '{logistica_entrega}', v_log, true);
      v_det := jsonb_set(v_det, '{tarjeta}', v_tar, true);

      update comun_comercio.com_proforma
         set prf_detalle_proforma = v_det,
             prf_actualizado_en = now()
       where prf_id = v_prf.prf_id;

      v_actualizado := true;
      v_codigo := coalesce(v_det->>'codigo_orden', v_det->>'codigo_proforma', v_codigo);
      v_negocio := coalesce(v_prf.prf_negocio, v_negocio);
    end if;
  end if;

  if not v_actualizado then
    return jsonb_build_object('ok', false, 'error', 'No se encontró el pedido para actualizar los datos de entrega.');
  end if;

  return jsonb_build_object(
    'ok', true,
    'codigo', v_codigo,
    'negocio', v_negocio,
    'mensaje', 'Datos de entrega y destinatario guardados correctamente.'
  );
end;
$$;

revoke all on function comun_comercio.com_fn_actualizar_entrega_post_pago_publica(text, jsonb) from public;
grant execute on function comun_comercio.com_fn_actualizar_entrega_post_pago_publica(text, jsonb) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
