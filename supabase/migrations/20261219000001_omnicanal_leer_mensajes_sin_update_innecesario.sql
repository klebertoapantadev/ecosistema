-- ==============================================================================
-- OMNICANAL: NO REESCRIBIR LA CONVERSACIÓN AL LEER MENSAJES SI YA ESTÁ LEÍDA
-- com_fn_omnicanal_obtener_mensajes ponía cnv_no_leidos_asesora = 0 en CADA lectura,
-- aunque ya fuera 0. Ese UPDATE dispara Realtime (postgres_changes en
-- agc_conversacion), la consola vuelve a leer los mensajes y recarga el tablero, y
-- la lectura vuelve a hacer el UPDATE: un ciclo sin fin mientras haya un chat abierto
-- (medido en producción el 2026-12-19: recarga completa del tablero cada ~11 s por
-- cada persona con Chats abierto).
-- Único cambio respecto de 20261126000009: el UPDATE solo corre si hay no leídos.
-- ==============================================================================

create or replace function comun_comercio.com_fn_omnicanal_obtener_mensajes(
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
  v_cnv comun_agentes.agc_conversacion;
  v_mensajes jsonb;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin autorización para leer esta conversación.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv.cnv_visibilidad, v_cnv.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'Conversación privada restringida a Administradores o titular.');
  end if;

  update comun_agentes.agc_conversacion
     set cnv_no_leidos_asesora = 0
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_negocio
     and coalesce(cnv_no_leidos_asesora, 0) <> 0;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', m.msg_id,
      'origen', m.msg_origen,
      'autorUsuarioId', m.msg_autor_usuario_id,
      'autorNombre', m.msg_autor_nombre,
      'contenido', m.msg_contenido,
      'tipoContenido', m.msg_tipo_contenido,
      'estadoEntrega', m.msg_estado_entrega,
      'detalle', m.msg_detalle_mensaje,
      'creadoEn', m.msg_creado_en
    ) order by m.msg_creado_en asc
  ), '[]'::jsonb)
  into v_mensajes
  from comun_agentes.agc_mensaje m
  where m.msg_conversacion_id = p_conversacion_id
    and m.msg_negocio = v_negocio
    and m.msg_eliminado_en is null;

  return jsonb_build_object('ok', true, 'mensajes', v_mensajes);
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_obtener_mensajes(text, uuid) from public;
grant execute on function comun_comercio.com_fn_omnicanal_obtener_mensajes(text, uuid) to authenticated, service_role;
