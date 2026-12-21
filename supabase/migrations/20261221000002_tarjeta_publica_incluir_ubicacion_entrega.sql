-- ==============================================================================
-- Migración: 20261221000002_tarjeta_publica_incluir_ubicacion_entrega.sql
-- Módulo: comun_comercio
-- Propósito:
--   Actualizar `com_fn_obtener_tarjeta_publica(text, boolean)` para que, cuando
--   se invoca desde el editor de tarjeta autenticado por HMAC (`p_sumar_vista = false`),
--   devuelva también `ubicacionEntrega`, `enlaceMapa`, `entregaConfirmadaEn` y
--   `clienteNombre` (con respaldo a `com_proforma` vinculada y `agc_conversacion`
--   si el pedido aún no copió dirección o mapa).
--   Así `/tarjeta-editar/[token]` muestra siempre la dirección y el pin GPS sin
--   depender de `service_role` en la app web.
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
  v_log_vinc jsonb := '{}'::jsonb;
  v_det_prf_vinc jsonb := '{}'::jsonb;
  v_incluir_entrega boolean := not coalesce(p_sumar_vista, true);
  v_ubicacion text := '';
  v_mapa text := '';
  v_confirmada_en text := null;
  v_cnv_id uuid := null;
  v_dv_chat jsonb := '{}'::jsonb;
  v_tel9 text := '';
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
        select coalesce(prf_detalle_proforma, '{}'::jsonb) into v_det_prf_vinc
          from comun_comercio.com_proforma
         where prf_id = v_orden.ota_proforma_id
         limit 1;
        v_det_prf_vinc := coalesce(v_det_prf_vinc, '{}'::jsonb);
        v_log_vinc := coalesce(v_det_prf_vinc->'logistica_entrega', '{}'::jsonb);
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

      if v_incluir_entrega then
        v_ubicacion := coalesce(
          nullif(btrim(v_orden.ota_ubicacion_entrega), ''),
          nullif(btrim(v_log_vinc->>'direccion'), ''),
          ''
        );
        v_mapa := coalesce(
          nullif(btrim(v_orden.ota_enlace_mapa), ''),
          nullif(btrim(v_log_vinc->>'enlace_mapa'), ''),
          nullif(btrim(v_log_vinc->>'ubicacion_url'), ''),
          ''
        );
        v_confirmada_en := coalesce(
          nullif(btrim(v_det_ota->'confirmacion_entrega_cliente'->>'confirmadoEn'), ''),
          nullif(btrim(v_det_prf_vinc->'confirmacion_entrega_cliente'->>'confirmadoEn'), '')
        );

        -- Respaldo desde el chat vinculado si faltan dirección o mapa
        if (v_ubicacion = '' or v_mapa = '') and to_regclass('comun_agentes.agc_conversacion') is not null then
          begin
            v_cnv_id := v_orden.ota_conversacion_id;
            if v_cnv_id is null and coalesce(v_det_prf_vinc->>'conversacion_id', '') ~* '^[0-9a-f-]{36}$' then
              v_cnv_id := (v_det_prf_vinc->>'conversacion_id')::uuid;
            end if;
            if v_cnv_id is not null then
              select coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) into v_dv_chat
                from comun_agentes.agc_conversacion c
               where c.cnv_id = v_cnv_id and c.cnv_eliminado_en is null
               limit 1;
            else
              v_tel9 := right(regexp_replace(coalesce(v_orden.ota_cliente_telefono, ''), '\D', '', 'g'), 9);
              if length(v_tel9) = 9 then
                select coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) into v_dv_chat
                  from comun_agentes.agc_conversacion c
                 where c.cnv_negocio = v_orden.ota_negocio
                   and c.cnv_eliminado_en is null
                   and (
                     right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '\D', '', 'g'), 9) = v_tel9
                     or right(regexp_replace(coalesce(c.cnv_remitente_id, ''), '\D', '', 'g'), 9) = v_tel9
                   )
                   and (
                     coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'codigoPedido', '') = coalesce(v_orden.ota_codigo, '')
                     or left(coalesce(c.cnv_detalle_conversacion->'datos_venta'->>'fechaEntrega', ''), 10) = to_char(v_orden.ota_fecha_entrega, 'YYYY-MM-DD')
                   )
                 order by c.cnv_actualizado_en desc
                 limit 1;
              end if;
            end if;
            v_dv_chat := coalesce(v_dv_chat, '{}'::jsonb);
            if v_ubicacion = '' then
              v_ubicacion := coalesce(nullif(btrim(v_dv_chat->>'direccionReferencia'), ''), '');
            end if;
            if v_mapa = '' and coalesce(v_dv_chat->>'ubicacionUrl', '') ~* '^https?://' then
              v_mapa := btrim(v_dv_chat->>'ubicacionUrl');
            end if;
          exception when others then
            null;
          end;
        end if;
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
      ) || case when v_incluir_entrega then jsonb_build_object(
        'clienteNombre', nullif(btrim(coalesce(v_orden.ota_cliente_solicita, '')), ''),
        'ubicacionEntrega', nullif(v_ubicacion, ''),
        'enlaceMapa', nullif(v_mapa, ''),
        'entregaConfirmadaEn', v_confirmada_en
      ) else '{}'::jsonb end;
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

      if v_incluir_entrega then
        v_ubicacion := coalesce(nullif(btrim(v_log->>'direccion'), ''), '');
        v_mapa := coalesce(
          nullif(btrim(v_log->>'enlace_mapa'), ''),
          nullif(btrim(v_log->>'ubicacion_url'), ''),
          ''
        );
        v_confirmada_en := nullif(btrim(v_det->'confirmacion_entrega_cliente'->>'confirmadoEn'), '');

        if (v_ubicacion = '' or v_mapa = '') and to_regclass('comun_agentes.agc_conversacion') is not null then
          begin
            if coalesce(v_det->>'conversacion_id', v_det->>'conversacionId', '') ~* '^[0-9a-f-]{36}$' then
              v_cnv_id := coalesce(nullif(v_det->>'conversacion_id', ''), v_det->>'conversacionId')::uuid;
              select coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) into v_dv_chat
                from comun_agentes.agc_conversacion c
               where c.cnv_id = v_cnv_id and c.cnv_eliminado_en is null
               limit 1;
            end if;
            v_dv_chat := coalesce(v_dv_chat, '{}'::jsonb);
            if v_ubicacion = '' then
              v_ubicacion := coalesce(nullif(btrim(v_dv_chat->>'direccionReferencia'), ''), '');
            end if;
            if v_mapa = '' and coalesce(v_dv_chat->>'ubicacionUrl', '') ~* '^https?://' then
              v_mapa := btrim(v_dv_chat->>'ubicacionUrl');
            end if;
          exception when others then
            null;
          end;
        end if;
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
      ) || case when v_incluir_entrega then jsonb_build_object(
        'clienteNombre', nullif(btrim(coalesce(v_prf.prf_cliente_nombre, '')), ''),
        'ubicacionEntrega', nullif(v_ubicacion, ''),
        'enlaceMapa', nullif(v_mapa, ''),
        'entregaConfirmadaEn', v_confirmada_en
      ) else '{}'::jsonb end;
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
      ) || case when v_incluir_entrega then jsonb_build_object(
        'clienteNombre', nullif(btrim(coalesce(v_ent.ent_coordinador_nombre, '')), ''),
        'ubicacionEntrega', nullif(btrim(coalesce(v_ent.ent_ubicacion_nombre, '')), ''),
        'enlaceMapa', nullif(btrim(coalesce(v_ent.ent_mapa_url, '')), ''),
        'entregaConfirmadaEn', null
      ) else '{}'::jsonb end;
    end if;
  end if;

  return jsonb_build_object('ok', false, 'error', 'No se encontró el pedido asociado a esta tarjeta.');
end;
$$;

revoke all on function comun_comercio.com_fn_obtener_tarjeta_publica(text, boolean) from public;
grant execute on function comun_comercio.com_fn_obtener_tarjeta_publica(text, boolean) to anon, authenticated, service_role;
