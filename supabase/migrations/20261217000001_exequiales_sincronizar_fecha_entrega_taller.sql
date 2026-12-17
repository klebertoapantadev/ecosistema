-- =============================================================================
-- Exequiales / Entregas: Al editar la fecha de entrega (`fechaServicio`) en
-- `com_fn_actualizar_entrega_evidencia`, sincronizar también `ota_fecha_entrega`
-- en la orden vinculada de `com_orden_taller` (zona horaria America/Guayaquil).
-- =============================================================================

create or replace function comun_comercio.com_fn_actualizar_entrega_evidencia(
  p_negocio text,
  p_entrega_id uuid,
  p_cambios jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_sala text := nullif(btrim(coalesce(p_cambios->>'salaServicio', '')), '');
  v_reg comun_comercio.com_entrega_evidencia;
  v_detalle_patch jsonb := '{}'::jsonb;
  v_foto_final text;
  v_tiene_foto_final boolean;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Solo administración u operaciones pueden editar registros antes del informe.');
  end if;

  if v_sala is not null then
    v_detalle_patch := v_detalle_patch || jsonb_build_object('sala_servicio', v_sala);
  end if;
  if p_cambios ? 'fotoOriginalUrl' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'foto_original_url', nullif(btrim(coalesce(p_cambios->>'fotoOriginalUrl', '')), '')
    );
  end if;
  if p_cambios ? 'imagenesEvidencia' and jsonb_typeof(p_cambios->'imagenesEvidencia') = 'array' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object('imagenes_evidencia', p_cambios->'imagenesEvidencia');
  end if;
  if p_cambios ? 'confirmadoOperador' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'confirmado_operador', coalesce((p_cambios->>'confirmadoOperador')::boolean, false)
    );
  end if;
  if p_cambios ? 'confirmadoEn' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'confirmado_en', nullif(btrim(coalesce(p_cambios->>'confirmadoEn', '')), '')
    );
  end if;
  if p_cambios ? 'confirmadoPorNombre' then
    v_detalle_patch := v_detalle_patch || jsonb_build_object(
      'confirmado_por_nombre', nullif(btrim(coalesce(p_cambios->>'confirmadoPorNombre', '')), '')
    );
  end if;

  update comun_comercio.com_entrega_evidencia
     set ent_fallecido_destinatario = coalesce(nullif(btrim(p_cambios->>'fallecidoDestinatario'), ''), ent_fallecido_destinatario),
         ent_fecha_servicio = coalesce(nullif(btrim(p_cambios->>'fechaServicio'), '')::timestamptz, ent_fecha_servicio),
         ent_descripcion_servicio = coalesce(nullif(btrim(p_cambios->>'descripcionServicio'), ''), ent_descripcion_servicio),
         ent_sala_servicio = case when p_cambios ? 'salaServicio' then v_sala else ent_sala_servicio end,
         ent_hora_solicitada = case
           when p_cambios ? 'horaSolicitada' then nullif(btrim(coalesce(p_cambios->>'horaSolicitada', '')), '')
           else ent_hora_solicitada
         end,
         ent_ubicacion_nombre = coalesce(p_cambios->>'ubicacionNombre', ent_ubicacion_nombre),
         ent_coordinador_nombre = coalesce(p_cambios->>'coordinadorNombre', ent_coordinador_nombre),
         ent_recursos_utilizados = coalesce(nullif(btrim(p_cambios->>'recursosUtilizados'), ''), ent_recursos_utilizados),
         ent_entregador_nombre = coalesce(nullif(btrim(p_cambios->>'entregadorNombre'), ''), ent_entregador_nombre),
         ent_factura_referencia = coalesce(p_cambios->>'facturaReferencia', ent_factura_referencia),
         ent_documentos_adjuntos = coalesce(p_cambios->>'documentosAdjuntos', ent_documentos_adjuntos),
         ent_observaciones = case
           when p_cambios ? 'observaciones' then nullif(btrim(coalesce(p_cambios->>'observaciones', '')), '')
           else ent_observaciones
         end,
         ent_foto_url = case
           when p_cambios ? 'fotoUrl' then nullif(btrim(coalesce(p_cambios->>'fotoUrl', '')), '')
           else ent_foto_url
         end,
         ent_mapa_url = coalesce(nullif(btrim(p_cambios->>'mapaUrl'), ''), ent_mapa_url),
         ent_detalle_entrega = coalesce(ent_detalle_entrega, '{}'::jsonb) || v_detalle_patch,
         ent_estado = case
           when coalesce((p_cambios->>'anular')::boolean, false) then 'ANULADA'
           when ent_estado = 'PROGRAMADA' and (
             nullif(btrim(coalesce(
               case when p_cambios ? 'fotoUrl' then p_cambios->>'fotoUrl' else ent_foto_url end,
               ''
             )), '') is not null
             or nullif(btrim(coalesce(
               case when p_cambios ? 'fotoOriginalUrl' then p_cambios->>'fotoOriginalUrl' else ent_detalle_entrega->>'foto_original_url' end,
               ''
             )), '') is not null
             or (
               p_cambios ? 'imagenesEvidencia'
               and jsonb_typeof(p_cambios->'imagenesEvidencia') = 'array'
               and jsonb_array_length(p_cambios->'imagenesEvidencia') > 0
             )
           ) then 'ENTREGADA_PENDIENTE_INFORME'
           else ent_estado
         end,
         ent_actualizado_en = now()
   where ent_id = p_entrega_id
     and ent_negocio = v_negocio
   returning * into v_reg;

  if v_reg.ent_id is not null then
    v_foto_final := nullif(btrim(coalesce(v_reg.ent_foto_url, v_reg.ent_detalle_entrega->>'foto_original_url', '')), '');
    v_tiene_foto_final := v_foto_final is not null or coalesce(jsonb_array_length(v_reg.ent_detalle_entrega->'imagenes_evidencia'), 0) > 0;

    update comun_comercio.com_orden_taller
       set ota_destinatario_fallecido = coalesce(nullif(btrim(v_reg.ent_fallecido_destinatario), ''), ota_destinatario_fallecido),
           ota_fecha_entrega = coalesce((v_reg.ent_fecha_servicio at time zone 'America/Guayaquil')::date, ota_fecha_entrega),
           ota_producto_resumen = coalesce(nullif(btrim(v_reg.ent_descripcion_servicio), ''), ota_producto_resumen),
           ota_sala_servicio = v_reg.ent_sala_servicio,
           ota_hora_especifica = coalesce(v_reg.ent_hora_solicitada, ota_hora_especifica),
           ota_cliente_solicita = coalesce(nullif(btrim(v_reg.ent_coordinador_nombre), ''), ota_cliente_solicita),
           ota_ubicacion_entrega = coalesce(nullif(btrim(v_reg.ent_ubicacion_nombre), ''), ota_ubicacion_entrega),
           ota_evidencia_foto_url = v_foto_final,
           ota_evidencia_mapa_url = coalesce(v_reg.ent_mapa_url, ota_evidencia_mapa_url),
           ota_entregado_por_nombre = coalesce(nullif(btrim(v_reg.ent_entregador_nombre), 'Por asignar'), ota_entregado_por_nombre),
           ota_estado_taller = case
             when v_reg.ent_estado = 'ANULADA' then 'ANULADO'
             when v_reg.ent_estado <> 'PROGRAMADA' or v_tiene_foto_final then 'ENTREGADO'
             else ota_estado_taller
           end,
           ota_entregado_en = case
             when (v_reg.ent_estado <> 'PROGRAMADA' or v_tiene_foto_final) and ota_entregado_en is null then now()
             else ota_entregado_en
           end,
           ota_actualizado_en = now()
     where ota_negocio = v_negocio
       and (ota_entrega_id = v_reg.ent_id or ota_id = v_reg.ent_orden_taller_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'estado', coalesce(v_reg.ent_estado, '')
  );
end;
$$;

grant execute on function comun_comercio.com_fn_actualizar_entrega_evidencia(text, uuid, jsonb) to authenticated, service_role;
