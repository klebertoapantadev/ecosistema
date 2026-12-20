-- =====================================================================================
-- Eventos: Carolina conoce las proformas que el cliente armó en la web (19-dic-2026)
-- Redefine com_fn_omnicanal_pedidos_cliente_chat (de 20261219000005) agregando
-- `proformasEventos`: código, estado, total y token (/proforma/<token>).
-- Requiere 20261219000005. Se puede ejecutar más de una vez.
-- =====================================================================================

create or replace function comun_comercio.com_fn_omnicanal_pedidos_cliente_chat(
  p_negocio text,
  p_conversacion_id uuid,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_cnv comun_agentes.agc_conversacion;
  v_tel9 text;
  v_autorizado boolean := false;
  v_lista jsonb;
  v_proformas jsonb;
begin
  -- Acceso: personal del negocio, o el webhook con su token configurado.
  v_autorizado := comun_seguridad.seg_fn_es_delivery_o_staff_negocio(v_negocio);
  if not v_autorizado and coalesce(btrim(p_token), '') <> '' then
    select true into v_autorizado
      from comun_configuracion.cfg_aria a
     where a.ari_negocio = v_negocio
       and btrim(p_token) in (
         btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')),
         btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', ''))
       )
       and btrim(p_token) <> ''
     limit 1;
  end if;
  if not coalesce(v_autorizado, false) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado.');
  end if;

  select * into v_cnv
    from comun_agentes.agc_conversacion c
   where c.cnv_id = p_conversacion_id
     and c.cnv_negocio = v_negocio
     and c.cnv_eliminado_en is null;
  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  v_tel9 := right(regexp_replace(coalesce(v_cnv.cnv_remitente_telefono, v_cnv.cnv_remitente_id, ''), '\D', '', 'g'), 9);

  select coalesce(jsonb_agg(x.obj order by x.pendiente desc, x.fecha asc), '[]'::jsonb)
    into v_lista
  from (
    select
      (o.ota_estado_taller not in ('ENTREGADO', 'ANULADO')) as pendiente,
      o.ota_fecha_entrega as fecha,
      jsonb_strip_nulls(jsonb_build_object(
        'codigo', o.ota_codigo,
        'producto', o.ota_producto_resumen,
        'fechaEntrega', o.ota_fecha_entrega,
        'franjaHora', o.ota_franja_horaria,
        'ubicacion', nullif(split_part(coalesce(o.ota_ubicacion_entrega, ''), ',', 1), ''),
        'sala', nullif(o.ota_sala_servicio, ''),
        'destinatario', nullif(o.ota_destinatario_fallecido, ''),
        'estadoTaller', o.ota_estado_taller,
        'enRuta', coalesce(o.ota_en_ruta, false),
        'estadoCliente', comun_comercio.com_fn_estado_pedido_cliente_texto(o.ota_estado_taller, o.ota_en_ruta),
        'estadoPago', o.ota_estado_pago,
        'totalUsd', o.ota_total_usd,
        'entregadoEn', o.ota_entregado_en,
        'tokenSeguimiento', o.ota_token_seguimiento,
        'deEsteChat', (o.ota_conversacion_id = v_cnv.cnv_id),
        'pendiente', (o.ota_estado_taller not in ('ENTREGADO', 'ANULADO'))
      )) as obj
    from comun_comercio.com_orden_taller o
    where o.ota_negocio = v_negocio
      and o.ota_eliminado_en is null
      and o.ota_estado_taller <> 'ANULADO'
      and (
        o.ota_conversacion_id = v_cnv.cnv_id
        or (length(v_tel9) = 9
            and right(regexp_replace(coalesce(o.ota_cliente_telefono, ''), '\D', '', 'g'), 9) = v_tel9)
      )
      and (
        o.ota_estado_taller <> 'ENTREGADO'
        or o.ota_entregado_en >= now() - interval '30 days'
      )
    order by o.ota_fecha_entrega desc
    limit 10
  ) x;

  -- Proformas de eventos que el cliente armó en la web (por teléfono o por este chat).
  select coalesce(jsonb_agg(y.obj order by y.creado desc), '[]'::jsonb)
    into v_proformas
  from (
    select
      p.prf_creado_en as creado,
      jsonb_strip_nulls(jsonb_build_object(
        'codigo', coalesce(nullif(p.prf_detalle_proforma->>'codigo_proforma', ''), 'PRF-' || p.prf_secuencial::text),
        'estado', p.prf_estado,
        'totalUsd', p.prf_total,
        'creadoEn', p.prf_creado_en,
        'tokenAprobacion', p.prf_token_aprobacion
      )) as obj
    from comun_comercio.com_proforma p
    where p.prf_negocio = v_negocio
      and p.prf_eliminado_en is null
      and coalesce(p.prf_detalle_proforma->>'tipo_origen', 'PROFORMA_EVENTO') = 'PROFORMA_EVENTO'
      and p.prf_creado_en >= now() - interval '120 days'
      and (
        p.prf_detalle_proforma->>'conversacion_id' = v_cnv.cnv_id::text
        or (length(v_tel9) = 9 and right(regexp_replace(coalesce(
              p.prf_cliente_contacto->>'whatsapp', p.prf_cliente_contacto->>'telefono', ''), '\D', '', 'g'), 9) = v_tel9)
      )
    order by p.prf_creado_en desc
    limit 5
  ) y;

  return jsonb_build_object(
    'ok', true,
    'pedidos', v_lista,
    'proformasEventos', v_proformas,
    'codigoPedidoActual', nullif(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'codigoPedido', '')
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_pedidos_cliente_chat(text, uuid, text) to anon, authenticated, service_role;

-- Respuesta rápida /eventos: invitar a armar la proforma en la web (solo si no fue personalizada).
update comun_agentes.agc_respuesta_rapida
   set rrp_contenido = E'Somos especialistas en decoración floral para eventos ✨🌿 (bodas, ceremonias, bautizos, fiestas, quinceañeras y eventos corporativos).\n\n¿Qué tipo de evento desea decorar?\n\nEn nuestra web puede ver las decoraciones con precios y armar su propia proforma: toque «Agregar a Proforma» en las que le gusten y envíenosla 🔗👉🏼 {{url_catalogo_eventos}}\n\nCon gusto le ayudamos a elegir colores y flores.',
       rrp_actualizado_en = now()
 where rrp_negocio = 'tinkay'
   and lower(rrp_atajo) = '/eventos'
   and rrp_eliminado_en is null
   and rrp_contenido like '%revisar algunos ejemplos de nuestros trabajos%';
