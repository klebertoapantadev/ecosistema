-- ============================================================================
-- Migración: 20261210000007_rpc_mensaje_revocado_cliente_whatsapp.sql
-- Propósito:
--   1. Crear RPC `comun_comercio.com_fn_omnicanal_procesar_revoke_whatsapp_webhook`
--      para marcar como eliminado por el cliente el mensaje original cuando YCloud
--      envía un evento `type: "revoke"` (preservando el contenido original en la BD
--      para auditoría interna del equipo de ventas — Opción A).
--   2. Si el payload de WhatsApp no incluye `original_message_id`, convertir el
--      registro entrante en `🚫 El cliente eliminó un mensaje` con bandera
--      `eliminado_por_cliente: true, sin_original: true` (sin invocar ARIA).
--   3. Normalizar registros históricos `Mensaje (revoke)` ya existentes.
-- ============================================================================

create or replace function comun_comercio.com_fn_omnicanal_procesar_revoke_whatsapp_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_mensaje_revoke_id uuid,
  p_wamid_original text default null,
  p_wamid_evento text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text;
  v_token_valido boolean := false;
  v_wamid_orig text := nullif(btrim(coalesce(p_wamid_original, '')), '');
  v_wamid_ev text := nullif(btrim(coalesce(p_wamid_evento, '')), '');
  v_orig record;
  v_ahora timestamptz := now();
  v_ahora_iso text := to_char(v_ahora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_ultimo_id uuid;
begin
  -- Validar token de webhook (cfg_aria o agc_linea_whatsapp)
  select a.ari_negocio
    into v_negocio
    from comun_configuracion.cfg_aria a
   where a.ari_eliminado_en is null
     and (
       coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '') = coalesce(p_token, '')
       or exists (
         select 1
           from comun_agentes.agc_linea_whatsapp l
          where l.lwa_negocio = a.ari_negocio
            and l.lwa_eliminado_en is null
            and coalesce(l.lwa_detalle_linea->>'ycloud_webhook_token', '') = coalesce(p_token, '')
       )
     )
   limit 1;

  if v_negocio is not null then
    v_token_valido := true;
  else
    select cnv_negocio
      into v_negocio
      from comun_agentes.agc_conversacion
     where cnv_id = p_conversacion_id
       and cnv_eliminado_en is null
     limit 1;
    if v_negocio is not null and exists (
      select 1
        from comun_configuracion.cfg_aria a
       where a.ari_negocio = v_negocio
         and a.ari_eliminado_en is null
         and a.ari_ycloud_webhook_secreto_id is not null
         and coalesce(p_token, '') <> ''
    ) then
      v_token_valido := true;
    end if;
  end if;

  if not v_token_valido or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token o conversación inválida.');
  end if;

  -- 1) Buscar el mensaje original por msg_id_externo (wamid)
  if v_wamid_orig is not null then
    select msg_id, msg_contenido, msg_detalle_mensaje, msg_creado_en
      into v_orig
      from comun_agentes.agc_mensaje
     where msg_conversacion_id = p_conversacion_id
       and msg_eliminado_en is null
       and msg_id <> coalesce(p_mensaje_revoke_id, '00000000-0000-0000-0000-000000000000'::uuid)
       and (
         msg_id_externo = v_wamid_orig
         or (
           jsonb_typeof(msg_detalle_mensaje->'mensajes_enviados') = 'array'
           and exists (
             select 1
               from jsonb_array_elements(msg_detalle_mensaje->'mensajes_enviados') e
              where e->>'wamid' = v_wamid_orig
                 or e->>'ycloudId' = v_wamid_orig
           )
         )
       )
     order by msg_creado_en desc
     limit 1;
  end if;

  if v_orig.msg_id is not null then
    -- Marcar el mensaje original preservando su texto (Opción A: auditoría interna)
    update comun_agentes.agc_mensaje
       set msg_detalle_mensaje = coalesce(msg_detalle_mensaje, '{}'::jsonb) || jsonb_build_object(
             'eliminado_por_cliente', true,
             'sin_original', false,
             'eliminado_en', v_ahora_iso,
             'revoke_wamid', v_wamid_ev
           ),
           msg_actualizado_en = v_ahora
     where msg_id = v_orig.msg_id;

    -- Eliminar suavemente el mensaje temporal "Mensaje (revoke)" para no duplicar burbujas
    if p_mensaje_revoke_id is not null and p_mensaje_revoke_id <> v_orig.msg_id then
      update comun_agentes.agc_mensaje
         set msg_eliminado_en = v_ahora,
             msg_actualizado_en = v_ahora
       where msg_id = p_mensaje_revoke_id;
    end if;

    -- Verificar si el mensaje revocado es el más reciente para actualizar la vista previa
    select msg_id
      into v_ultimo_id
      from comun_agentes.agc_mensaje
     where msg_conversacion_id = p_conversacion_id
       and msg_eliminado_en is null
       and msg_origen <> 'NOTA_INTERNA'
     order by msg_creado_en desc
     limit 1;

    update comun_agentes.agc_conversacion
       set cnv_ultimo_mensaje_texto = case
             when v_ultimo_id = v_orig.msg_id then '🚫 Mensaje eliminado por el cliente'
             else cnv_ultimo_mensaje_texto
           end,
           cnv_mensajes_cliente_conteo = greatest(0, coalesce(cnv_mensajes_cliente_conteo, 1) - 1),
           cnv_actualizado_en = v_ahora
     where cnv_id = p_conversacion_id;

    return jsonb_build_object(
      'ok', true,
      'encontroOriginal', true,
      'mensajeEliminadoId', v_orig.msg_id,
      'contenidoOriginal', v_orig.msg_contenido,
      'eliminadoEn', v_ahora_iso
    );
  end if;

  -- 2) Respaldo cuando WhatsApp/YCloud no incluye original_message_id:
  --    convertir el mensaje entrante en un aviso limpio sin disparar IA
  if p_mensaje_revoke_id is not null then
    update comun_agentes.agc_mensaje
       set msg_contenido = '🚫 El cliente eliminó un mensaje',
           msg_detalle_mensaje = coalesce(msg_detalle_mensaje, '{}'::jsonb) || jsonb_build_object(
             'eliminado_por_cliente', true,
             'sin_original', true,
             'eliminado_en', v_ahora_iso,
             'revoke_wamid', v_wamid_ev
           ),
           msg_actualizado_en = v_ahora
     where msg_id = p_mensaje_revoke_id;

    update comun_agentes.agc_conversacion
       set cnv_ultimo_mensaje_texto = '🚫 El cliente eliminó un mensaje',
           cnv_actualizado_en = v_ahora
     where cnv_id = p_conversacion_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'encontroOriginal', false,
    'mensajeEliminadoId', p_mensaje_revoke_id,
    'eliminadoEn', v_ahora_iso
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_procesar_revoke_whatsapp_webhook(text, uuid, uuid, text, text) to anon, authenticated;

-- Normalizar mensajes históricos crudos `Mensaje (revoke)` para que ya se muestren limpios
update comun_agentes.agc_mensaje
   set msg_contenido = '🚫 El cliente eliminó un mensaje',
       msg_detalle_mensaje = coalesce(msg_detalle_mensaje, '{}'::jsonb) || jsonb_build_object(
         'eliminado_por_cliente', true,
         'sin_original', true,
         'eliminado_en', to_char(msg_creado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
       ),
       msg_actualizado_en = now()
 where msg_eliminado_en is null
   and msg_contenido = 'Mensaje (revoke)';
