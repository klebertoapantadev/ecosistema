-- ==============================================================================
-- TINKAY: FACTURA ELECTRÓNICA BAJO DEMANDA DESDE EL PEDIDO (PLT-006)
-- Decisión de negocio (22-dic-2026): en Tinkay la facturación NO es automática. El
-- operador pulsa «Facturar» en el pedido; la factura sale con una sola línea
-- «Flores Naturales», tarifa IVA 0 %, por el valor total del pedido. Es temporal, mientras
-- Tinkay se califica como artesano; para cambiarlo basta otra migración que redefina el
-- concepto por defecto (o la constante CONCEPTO_FACTURA_TINKAY en acciones-comprobantes-sri.ts).
-- No interviene ninguna IA: es una RPC de base de datos y el worker de firma del SRI.
--   1. Apaga la emisión automática al aprobar pagos para el emisor de Tinkay.
--   2. RPC com_fn_facturar_pedido_bajo_demanda: toma el total del pedido en la base
--      (nunca del navegador), impide facturar dos veces el mismo pedido, crea y emite el
--      comprobante y deja el vínculo en ambos lados (cmp_detalle_comprobante.proforma_id y
--      prf_detalle_proforma.factura_sri).
--   3. RPC com_fn_obtener_factura_pedido: estado de la factura de un pedido.
-- ==============================================================================

update comun_facturacion.fac_emisor
   set emi_emision_automatica = false
 where emi_negocio = 'tinkay';

create or replace function comun_comercio.com_fn_facturar_pedido_bajo_demanda(
  p_negocio text,
  p_proforma_id uuid,
  p_comprador jsonb,
  p_forma_pago text default '20',
  p_descripcion text default 'Flores Naturales'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_facturacion.fac_fn_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_prf comun_comercio.com_proforma%rowtype;
  v_det jsonb;
  v_total numeric(12,2);
  v_codigo text;
  v_existente record;
  v_forma text := case when p_forma_pago in ('01', '15', '16', '17', '18', '19', '20', '21') then p_forma_pago else '20' end;
  v_descripcion text := left(coalesce(nullif(btrim(p_descripcion), ''), 'Flores Naturales'), 300);
  v_cmp_id uuid;
  v_clave text;
  v_cmp comun_facturacion.fac_comprobante%rowtype;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Solo el equipo de ventas o administración puede facturar.');
  end if;

  select * into v_prf
    from comun_comercio.com_proforma
   where prf_id = p_proforma_id
     and prf_eliminado_en is null
   for update;
  if not found or comun_facturacion.fac_fn_negocio_canonico(v_prf.prf_negocio) <> v_negocio then
    return jsonb_build_object('ok', false, 'error', 'Pedido no encontrado.');
  end if;
  if upper(coalesce(v_prf.prf_estado, '')) in ('CANCELADA', 'CANCELADO', 'ANULADA', 'ANULADO', 'RECHAZADA', 'NO_ACEPTADA') then
    return jsonb_build_object('ok', false, 'error', 'El pedido está cancelado: no se puede facturar.');
  end if;

  v_total := round(coalesce(v_prf.prf_total, 0), 2);
  if v_total <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El pedido no tiene un valor para facturar.');
  end if;
  if coalesce(p_comprador ->> 'tipo_identificacion', '') = '07' and v_total > 50 then
    return jsonb_build_object('ok', false, 'error',
      'El SRI no acepta facturas a consumidor final de más de USD 50: ingresa cédula, RUC o pasaporte.');
  end if;

  -- Una sola factura viva por pedido (se puede volver a facturar si la anterior fue
  -- anulada, no autorizada o descartada).
  select cmp_id, cmp_estado, cmp_establecimiento, cmp_punto_emision, cmp_numero
    into v_existente
    from comun_facturacion.fac_comprobante
   where cmp_negocio = v_negocio
     and cmp_tipo = '01'
     and cmp_detalle_comprobante ->> 'proforma_id' = p_proforma_id::text
     and cmp_estado not in ('ANULADO', 'NO_AUTORIZADO')
   order by cmp_creado_en desc
   limit 1;
  if found then
    return jsonb_build_object(
      'ok', false,
      'error', 'Este pedido ya tiene una factura (' || coalesce(
        v_existente.cmp_establecimiento || '-' || v_existente.cmp_punto_emision || '-' || lpad(v_existente.cmp_numero::text, 9, '0'),
        v_existente.cmp_estado) || ').',
      'comprobante_id', v_existente.cmp_id
    );
  end if;

  v_det := coalesce(v_prf.prf_detalle_proforma, '{}'::jsonb);
  v_codigo := coalesce(nullif(v_det ->> 'codigo_orden', ''), nullif(v_det ->> 'codigo_proforma', ''),
                       'TNK-' || lpad(coalesce(v_prf.prf_secuencial, 0)::text, 4, '0'));

  v_cmp_id := comun_facturacion.fac_fn_crear_comprobante_interno(
    v_negocio,
    '01',
    p_comprador,
    jsonb_build_array(jsonb_build_object(
      'codigo', 'FLORES',
      'descripcion', v_descripcion,
      'cantidad', 1,
      'precio_unitario', v_total,
      'descuento', 0,
      'codigo_iva', '0'
    )),
    jsonb_build_array(jsonb_build_object('forma_pago', v_forma, 'total', null)),
    jsonb_build_array(jsonb_build_object('nombre', 'Pedido', 'valor', v_codigo)),
    null,
    null,
    null,
    null
  );

  update comun_facturacion.fac_comprobante
     set cmp_detalle_comprobante = cmp_detalle_comprobante || jsonb_build_object(
           'proforma_id', p_proforma_id,
           'codigo_orden', v_codigo,
           'origen', 'PEDIDO_BAJO_DEMANDA'),
         cmp_actualizado_en = now()
   where cmp_id = v_cmp_id;

  v_clave := comun_facturacion.fac_fn_emitir_interno(v_cmp_id);
  select * into v_cmp from comun_facturacion.fac_comprobante where cmp_id = v_cmp_id;

  update comun_comercio.com_proforma
     set prf_detalle_proforma = v_det || jsonb_build_object('factura_sri', jsonb_build_object(
           'comprobante_id', v_cmp_id,
           'numero', v_cmp.cmp_establecimiento || '-' || v_cmp.cmp_punto_emision || '-' || lpad(v_cmp.cmp_numero::text, 9, '0'),
           'solicitada_por', auth.uid(),
           'solicitada_en', now())),
         prf_actualizado_en = now()
   where prf_id = p_proforma_id;

  return jsonb_build_object(
    'ok', true,
    'comprobante_id', v_cmp_id,
    'numero', v_cmp.cmp_establecimiento || '-' || v_cmp.cmp_punto_emision || '-' || lpad(v_cmp.cmp_numero::text, 9, '0'),
    'clave_acceso', v_clave,
    'estado', v_cmp.cmp_estado,
    'total', v_total
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_facturar_pedido_bajo_demanda(text, uuid, jsonb, text, text) from public;
grant execute on function comun_comercio.com_fn_facturar_pedido_bajo_demanda(text, uuid, jsonb, text, text) to authenticated;

create or replace function comun_comercio.com_fn_obtener_factura_pedido(
  p_negocio text,
  p_proforma_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_facturacion.fac_fn_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_cmp comun_facturacion.fac_comprobante%rowtype;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permiso.');
  end if;
  select * into v_cmp
    from comun_facturacion.fac_comprobante
   where cmp_negocio = v_negocio
     and cmp_tipo = '01'
     and cmp_detalle_comprobante ->> 'proforma_id' = p_proforma_id::text
   order by cmp_creado_en desc
   limit 1;
  if not found then
    return jsonb_build_object('ok', true, 'factura', null);
  end if;
  return jsonb_build_object('ok', true, 'factura', jsonb_build_object(
    'comprobante_id', v_cmp.cmp_id,
    'estado', v_cmp.cmp_estado,
    'ambiente', v_cmp.cmp_ambiente,
    'numero', case when v_cmp.cmp_numero is null then null
                   else v_cmp.cmp_establecimiento || '-' || v_cmp.cmp_punto_emision || '-' || lpad(v_cmp.cmp_numero::text, 9, '0') end,
    'clave_acceso', v_cmp.cmp_clave_acceso,
    'total', v_cmp.cmp_importe_total,
    'comprador', v_cmp.cmp_comprador,
    'mensajes', v_cmp.cmp_mensajes_sri,
    'ride_ruta', v_cmp.cmp_ride_ruta,
    'xml_ruta', v_cmp.cmp_xml_ruta,
    'creado_en', v_cmp.cmp_creado_en
  ));
end;
$$;

revoke execute on function comun_comercio.com_fn_obtener_factura_pedido(text, uuid) from public;
grant execute on function comun_comercio.com_fn_obtener_factura_pedido(text, uuid) to authenticated;
