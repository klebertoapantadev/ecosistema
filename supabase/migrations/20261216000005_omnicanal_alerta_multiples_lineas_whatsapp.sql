-- =============================================================================
-- Omnicanal: Alerta de atención humana cuando un mismo contacto escribe por
-- WhatsApp a más de un número/línea del negocio (ej. Nan + Kleber).
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook(
  p_token text,
  p_conversacion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_ult9 text;
  v_total_lineas integer := 0;
  v_nombres_lineas text := '';
  v_ids_conversaciones uuid[];
  v_motivo text;
  v_parcial jsonb;
  v_ya_activa boolean := false;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false);
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_canal = 'whatsapp'
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null or v_cnv.cnv_linea_whatsapp_id is null then
    return jsonb_build_object('ok', true, 'multiple', false);
  end if;

  v_ult9 := right(regexp_replace(coalesce(v_cnv.cnv_remitente_telefono, ''), '[^0-9]', '', 'g'), 9);
  if length(v_ult9) < 8 then
    return jsonb_build_object('ok', true, 'multiple', false);
  end if;

  select
    count(distinct c.cnv_linea_whatsapp_id)::integer,
    array_agg(distinct c.cnv_id)
  into v_total_lineas, v_ids_conversaciones
  from comun_agentes.agc_conversacion c
  where c.cnv_negocio = v_negocio
    and c.cnv_canal = 'whatsapp'
    and c.cnv_eliminado_en is null
    and c.cnv_estado_atencion <> 'CERRADO'
    and c.cnv_linea_whatsapp_id is not null
    and right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '[^0-9]', '', 'g'), 9) = v_ult9;

  if coalesce(v_total_lineas, 0) <= 1 or v_ids_conversaciones is null then
    return jsonb_build_object('ok', true, 'multiple', false);
  end if;

  select coalesce(string_agg(nl.nombre_linea, ', ' order by nl.nombre_linea), '')
  into v_nombres_lineas
  from (
    select distinct
      coalesce(nullif(btrim(l.lwa_nombre), ''), nullif(btrim(l.lwa_codigo), ''), 'WhatsApp') as nombre_linea
    from comun_agentes.agc_conversacion c
    left join comun_agentes.agc_linea_whatsapp l on l.lwa_id = c.cnv_linea_whatsapp_id
    where c.cnv_id = any(v_ids_conversaciones)
  ) nl;

  v_ya_activa := (
    coalesce((v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumana')::boolean, false) = true
    and coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaTipo', '') = 'MULTIPLES_LINEAS_WHATSAPP'
    and coalesce((v_cnv.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaRevisada')::boolean, false) = false
  );

  if v_ya_activa then
    return jsonb_build_object(
      'ok', true,
      'multiple', true,
      'alertaNueva', false,
      'totalLineas', v_total_lineas,
      'lineas', v_nombres_lineas
    );
  end if;

  v_motivo := format(
    'Este contacto escribió a %s números de WhatsApp (%s) — coordinar entre asesoras para no duplicar la atención.',
    v_total_lineas,
    v_nombres_lineas
  );

  v_parcial := jsonb_build_object(
    'alertaAtencionHumana', true,
    'alertaAtencionHumanaTipo', 'MULTIPLES_LINEAS_WHATSAPP',
    'alertaAtencionHumanaMotivo', v_motivo,
    'alertaAtencionHumanaRevisada', false
  );

  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{datos_venta}',
           coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || v_parcial,
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = any(v_ids_conversaciones);

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio,
    v_cnv.cnv_id,
    'NOTA_INTERNA',
    'Alerta Multi-WhatsApp',
    '⚠️ ' || v_motivo,
    'TEXTO',
    'ENTREGADO',
    jsonb_build_object(
      'tipo_nota', 'ALERTA_MULTIPLES_LINEAS_WHATSAPP',
      'total_lineas', v_total_lineas,
      'lineas', v_nombres_lineas,
      'conversaciones_ids', to_jsonb(v_ids_conversaciones)
    )
  );

  return jsonb_build_object(
    'ok', true,
    'multiple', true,
    'alertaNueva', true,
    'totalLineas', v_total_lineas,
    'lineas', v_nombres_lineas,
    'motivo', v_motivo,
    'conversacionesIds', to_jsonb(v_ids_conversaciones)
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook(
  text, uuid
) to anon, authenticated, service_role;

-- Marcado retroactivo en conversaciones WhatsApp abiertas existentes con > 1 línea distinta
do $$
declare
  rec record;
  v_motivo text;
  v_parcial jsonb;
  v_conv_principal uuid;
begin
  for rec in
    select
      c.cnv_negocio as negocio,
      right(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '[^0-9]', '', 'g'), 9) as ult9,
      count(distinct c.cnv_linea_whatsapp_id)::integer as total_lineas,
      array_agg(distinct c.cnv_id) as conv_ids
    from comun_agentes.agc_conversacion c
    where c.cnv_canal = 'whatsapp'
      and c.cnv_eliminado_en is null
      and c.cnv_estado_atencion <> 'CERRADO'
      and c.cnv_linea_whatsapp_id is not null
      and length(regexp_replace(coalesce(c.cnv_remitente_telefono, ''), '[^0-9]', '', 'g')) >= 8
    group by 1, 2
    having count(distinct c.cnv_linea_whatsapp_id) > 1
  loop
    select string_agg(nl.nombre_linea, ', ' order by nl.nombre_linea)
    into v_motivo
    from (
      select distinct
        coalesce(nullif(btrim(l.lwa_nombre), ''), nullif(btrim(l.lwa_codigo), ''), 'WhatsApp') as nombre_linea
      from comun_agentes.agc_conversacion c
      left join comun_agentes.agc_linea_whatsapp l on l.lwa_id = c.cnv_linea_whatsapp_id
      where c.cnv_id = any(rec.conv_ids)
    ) nl;

    v_motivo := format(
      'Este contacto escribió a %s números de WhatsApp (%s) — coordinar entre asesoras para no duplicar la atención.',
      rec.total_lineas,
      coalesce(v_motivo, 'varias líneas')
    );

    v_parcial := jsonb_build_object(
      'alertaAtencionHumana', true,
      'alertaAtencionHumanaTipo', 'MULTIPLES_LINEAS_WHATSAPP',
      'alertaAtencionHumanaMotivo', v_motivo,
      'alertaAtencionHumanaRevisada', false
    );

    update comun_agentes.agc_conversacion c
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(c.cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || v_parcial,
             true
           ),
           cnv_actualizado_en = now()
     where c.cnv_id = any(rec.conv_ids)
       and coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumana')::boolean, false) = false
       and coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaRevisada')::boolean, false) = false;

    select c.cnv_id into v_conv_principal
    from comun_agentes.agc_conversacion c
    where c.cnv_id = any(rec.conv_ids)
    order by c.cnv_ultimo_mensaje_en desc nulls last
    limit 1;

    if v_conv_principal is not null and not exists (
      select 1 from comun_agentes.agc_mensaje m
      where m.msg_conversacion_id = v_conv_principal
        and m.msg_eliminado_en is null
        and m.msg_detalle_mensaje->>'tipo_nota' = 'ALERTA_MULTIPLES_LINEAS_WHATSAPP'
    ) then
      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
        msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
      ) values (
        rec.negocio,
        v_conv_principal,
        'NOTA_INTERNA',
        'Alerta Multi-WhatsApp',
        '⚠️ ' || v_motivo,
        'TEXTO',
        'ENTREGADO',
        jsonb_build_object(
          'tipo_nota', 'ALERTA_MULTIPLES_LINEAS_WHATSAPP',
          'total_lineas', rec.total_lineas,
          'conversaciones_ids', to_jsonb(rec.conv_ids),
          'retroactivo', true
        )
      );
    end if;
  end loop;
end $$;
