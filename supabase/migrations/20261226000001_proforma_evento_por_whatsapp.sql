-- =============================================================================
-- Migración: 20261226000001_proforma_evento_por_whatsapp.sql
-- Requerimientos: TNK-002 / TNK-005
-- Descripción:
--   El cliente arma su proforma de evento en la web y, desde el enlace de la
--   proforma, nos la envía por WhatsApp (mensaje con el código TNK-PRF-0012 y el
--   enlace /proforma/<token>). Al llegar ese mensaje, el webhook llama a
--   `com_fn_omnicanal_proforma_evento_whatsapp_webhook`, que:
--     1. Busca la proforma por token o código.
--     2. Pone al chat las etiquetas «Evento», «Proforma Evento» y «Seguimiento»
--        (crea «Proforma Evento» si no existe).
--     3. Vincula el chat con la proforma (en ambos detalles) y devuelve el resumen
--        para la alerta y la nota del chat.
--   La alerta (datos de venta) y la nota interna las registra el webhook con las
--   funciones existentes (fusionar datos de venta / nota interna).
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_proforma_evento_whatsapp_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_token_proforma text default null,
  p_codigo_proforma text default null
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
  v_prf comun_comercio.com_proforma;
  v_det jsonb;
  v_codigo text;
  v_token_prf text := lower(btrim(coalesce(p_token_proforma, '')));
  v_codigo_buscado text := upper(btrim(coalesce(p_codigo_proforma, '')));
  v_ya_vinculada boolean := false;
  v_etq record;
  v_items jsonb;
  v_resumen_items text;
  v_cantidad_items integer := 0;
  v_log jsonb;
begin
  if p_token is null or btrim(p_token) = '' then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  select * into v_aria
    from comun_configuracion.cfg_aria a
   where a.ari_eliminado_en is null
     and (
       btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = btrim(p_token)
       or btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', '')) = btrim(p_token)
     )
   limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;
  v_negocio := comun_comercio.com_fn_omnicanal_negocio_canonico(v_aria.ari_negocio);

  select * into v_cnv
    from comun_agentes.agc_conversacion
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if v_token_prf = '' and v_codigo_buscado = '' then
    return jsonb_build_object('ok', true, 'encontrada', false);
  end if;

  -- 1. Proforma por token (exacto) o por código (TNK-PRF-0012)
  select p.* into v_prf
    from comun_comercio.com_proforma p
   where p.prf_negocio = v_negocio
     and p.prf_eliminado_en is null
     and (
       (v_token_prf <> '' and lower(p.prf_token_aprobacion) = v_token_prf)
       or (
         v_codigo_buscado <> ''
         and upper(coalesce(
               nullif(p.prf_detalle_proforma->>'codigo_proforma', ''),
               comun_comercio.com_fn_prefijo_negocio(p.prf_negocio) || '-PRF-' || lpad(p.prf_secuencial::text, 4, '0')
             )) = v_codigo_buscado
       )
     )
   order by (v_token_prf <> '' and lower(p.prf_token_aprobacion) = v_token_prf) desc,
            p.prf_creado_en desc
   limit 1;

  if v_prf.prf_id is null then
    return jsonb_build_object('ok', true, 'encontrada', false);
  end if;

  v_det := coalesce(v_prf.prf_detalle_proforma, '{}'::jsonb);
  v_codigo := coalesce(
    nullif(v_det->>'codigo_proforma', ''),
    comun_comercio.com_fn_prefijo_negocio(v_prf.prf_negocio) || '-PRF-' || lpad(v_prf.prf_secuencial::text, 4, '0')
  );
  v_ya_vinculada := coalesce(v_cnv.cnv_detalle_conversacion->'proforma_evento'->>'proforma_id', '') = v_prf.prf_id::text;

  -- 2. Etiquetas del chat: Evento, Proforma Evento y Seguimiento
  insert into comun_agentes.agc_etiqueta (etq_negocio, etq_slug, etq_nombre, etq_color, etq_icono, etq_orden)
  values
    (v_negocio, 'evento', 'Evento', '#2563EB', '🔵', 4),
    (v_negocio, 'proforma-evento', 'Proforma Evento', '#0891B2', '📋', 8),
    (v_negocio, 'seguimiento', 'Seguimiento', '#DB2777', '📢', 1)
  on conflict (etq_negocio, etq_slug) where etq_eliminado_en is null do nothing;

  for v_etq in
    select e.etq_id
      from comun_agentes.agc_etiqueta e
     where e.etq_negocio = v_negocio
       and e.etq_eliminado_en is null
       and e.etq_slug in ('evento', 'proforma-evento', 'seguimiento')
  loop
    insert into comun_agentes.agc_conversacion_etiqueta (cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion)
    values (v_negocio, v_cnv.cnv_id, v_etq.etq_id, jsonb_build_object('origen', 'PROFORMA_EVENTO_WHATSAPP', 'proforma', v_codigo))
    on conflict (cet_conversacion_id, cet_etiqueta_id) do nothing;
  end loop;

  -- 3. Vincular chat ↔ proforma
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = coalesce(cnv_detalle_conversacion, '{}'::jsonb)
           || jsonb_build_object('proforma_evento', jsonb_build_object(
                'proforma_id', v_prf.prf_id,
                'codigo', v_codigo,
                'token', v_prf.prf_token_aprobacion,
                'vinculada_en', coalesce(cnv_detalle_conversacion->'proforma_evento'->>'vinculada_en', now()::text)
              )),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  update comun_comercio.com_proforma
     set prf_detalle_proforma = coalesce(prf_detalle_proforma, '{}'::jsonb)
           || jsonb_build_object(
                'conversacion_whatsapp_id', v_cnv.cnv_id,
                'enviada_por_whatsapp_en', coalesce(prf_detalle_proforma->>'enviada_por_whatsapp_en', now()::text)
              ),
         prf_actualizado_en = now()
   where prf_id = v_prf.prf_id;

  -- Resumen para la alerta, la nota y Carolina
  v_items := case when jsonb_typeof(v_det->'items') = 'array' then v_det->'items' else '[]'::jsonb end;
  v_cantidad_items := jsonb_array_length(v_items);
  select string_agg(
           coalesce((it->>'cantidad'), '1') || 'x ' || coalesce(nullif(it->>'descripcion', ''), it->>'producto_nombre', 'Arreglo'),
           ', ' order by ord
         )
    into v_resumen_items
    from jsonb_array_elements(v_items) with ordinality as x(it, ord)
   where ord <= 8;
  v_log := case when jsonb_typeof(v_det->'logistica_entrega') = 'object' then v_det->'logistica_entrega' else '{}'::jsonb end;

  return jsonb_build_object(
    'ok', true,
    'encontrada', true,
    'yaVinculada', v_ya_vinculada,
    'proformaId', v_prf.prf_id,
    'codigo', v_codigo,
    'token', v_prf.prf_token_aprobacion,
    'estado', v_prf.prf_estado,
    'clienteNombre', coalesce(nullif(v_det->'comprador'->>'nombreCompleto', ''), v_prf.prf_cliente_nombre),
    'clienteWhatsapp', v_det->'comprador'->>'whatsapp',
    'tipoEvento', v_det->'evento'->>'tipoEvento',
    'fechaEvento', v_det->'evento'->>'fechaEvento',
    'horaEvento', v_det->'evento'->>'horaEvento',
    'lugar', nullif(v_log->>'direccion', ''),
    'enlaceMapa', nullif(v_log->>'enlace_mapa', ''),
    'distanciaKm', v_log->'distancia_vial_km',
    'logisticaPorCotizar', coalesce((v_log->>'logistica_por_cotizar')::boolean, false),
    'flete', coalesce((v_det->>'total_flete')::numeric, 0),
    'total', coalesce(v_prf.prf_total, (v_det->>'total_pagar')::numeric, 0),
    'cantidadItems', coalesce(v_cantidad_items, 0),
    'resumenItems', v_resumen_items
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_proforma_evento_whatsapp_webhook(text, uuid, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_proforma_evento_whatsapp_webhook(text, uuid, text, text) to anon, authenticated, service_role;
