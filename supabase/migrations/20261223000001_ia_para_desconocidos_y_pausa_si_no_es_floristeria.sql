-- =====================================================================================
-- IA para números desconocidos y pausa de la IA cuando el chat no es de la floristería
-- (22-dic-2026, pedido de Kleber tras el chat c6ecd16f)
--
-- 1) Todas las líneas de WhatsApp de Tinkay responden con Carolina a números desconocidos
--    (lwa_ia_desconocidos_activa = true). Los contactos personales y los marcados
--    "Siempre manual" siguen igual.
--
-- 2) RPC comun_comercio.com_fn_omnicanal_pausar_ia_webhook: pasa el chat a atención de una
--    persona (EN_ATENCION_ASESORA = IA en pausa, como cuando alguien toma el chat), con la
--    alerta en el panel. Se usa cuando el mensaje es publicidad, proveedor, empleo, número
--    equivocado u otro tema ajeno a la floristería.
--
-- 3) Parche en com_fn_omnicanal_responder_whatsapp_con_aria y com_fn_omnicanal_responder_meta_con_aria
--    (sobre la función vigente, sin reescribirla): cuando el modelo marca
--    [SIN_RESPUESTA_HUMANO: motivo] por un tema ajeno a la floristería, el chat queda con la IA
--    EN PAUSA (antes quedaba "Escalado" y la IA seguía contestando los mensajes siguientes).
--    Si el motivo es solo que el mensaje no es claro (audio/imagen ilegible), se mantiene
--    como antes (Escalado, sin pausar).
-- Se puede ejecutar más de una vez.
-- =====================================================================================

-- 1) IA para números desconocidos en todas las líneas de Tinkay
update comun_agentes.agc_linea_whatsapp
   set lwa_ia_desconocidos_activa = true,
       lwa_actualizado_en = now()
 where lower(lwa_negocio) = 'tinkay'
   and lwa_eliminado_en is null
   and lwa_ia_desconocidos_activa is distinct from true;

-- 2) Pausar la IA desde el webhook
create or replace function comun_comercio.com_fn_omnicanal_pausar_ia_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_motivo text default null,
  p_tipo_alerta text default 'CONTENIDO_NO_RELACIONADO'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_motivo text;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token inválido o conversación no especificada.');
  end if;

  v_motivo := coalesce(
    nullif(btrim(coalesce(p_motivo, '')), ''),
    'El chat no es sobre la floristería — IA en pausa; revisar manualmente.'
  );

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = 'EN_ATENCION_ASESORA',
         cnv_motivo_escalamiento = v_motivo,
         cnv_detalle_conversacion = jsonb_set(
           coalesce(cnv_detalle_conversacion, '{}'::jsonb),
           '{datos_venta}',
           coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
             'alertaAtencionHumana', true,
             'alertaAtencionHumanaTipo', coalesce(nullif(btrim(coalesce(p_tipo_alerta, '')), ''), 'CONTENIDO_NO_RELACIONADO'),
             'alertaAtencionHumanaMotivo', v_motivo,
             'alertaAtencionHumanaRevisada', false
           ),
           true
         ),
         cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
         cnv_actualizado_en = now()
   where cnv_id = p_conversacion_id
     and cnv_negocio = v_aria.ari_negocio
     and cnv_eliminado_en is null;

  return jsonb_build_object('ok', true, 'estadoAtencion', 'EN_ATENCION_ASESORA', 'motivo', v_motivo);
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_pausar_ia_webhook(text, uuid, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_omnicanal_pausar_ia_webhook(text, uuid, text, text) to authenticated, service_role;

-- 3) Pausar la IA cuando el modelo marca un tema ajeno a la floristería
do $do$
declare
  v_firmas text[] := array[
    'comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text)',
    'comun_comercio.com_fn_omnicanal_responder_meta_con_aria(text, uuid, text, text)'
  ];
  v_firma text;
  v_oid oid;
  v_def text;
  v_mot text;
  v_ancla_estado text;
  v_ancla_nota text;
  v_ancla_retorno text;
  v_ancla text;
  v_n int;
  -- true cuando el motivo es un tema ajeno (no solo un mensaje poco claro)
  v_cond constant text := $c$(v_es_sin_respuesta and coalesce(v_motivo_sin_resp, '') !~* '(no\s+(es\s+)?clar|poco\s+clar|ininteligible|ilegible|borros|no\s+se\s+(entiende|escucha|ve\b)|sin\s+transcrip)')$c$;
begin
  foreach v_firma in array v_firmas loop
    v_oid := to_regprocedure(v_firma);
    if v_oid is null then
      raise notice 'No existe %, se omite.', v_firma;
      continue;
    end if;

    select pg_catalog.pg_get_functiondef(v_oid) into v_def;
    if position('IA en pausa: el chat no es sobre la floristería' in v_def) > 0 then
      raise notice '% ya tenía el parche, se omite.', v_firma;
      continue;
    end if;

    v_mot := case when position('v_motivo_dup' in v_def) > 0 then 'v_motivo_dup' else 'v_motivo_alerta' end;
    v_ancla_estado := format(E'       set cnv_estado_atencion = \'ESCALADO_HUMANO\',\n           cnv_motivo_escalamiento = %s,', v_mot);
    v_ancla_nota := format(E'      (case when v_es_sin_respuesta then \'🚫 \' else \'⚠️ \' end) || %s || \' (Sin respuesta automática.)\',', v_mot);
    v_ancla_retorno := format(E'      \'motivoAlerta\', %s,\n      \'conversacionId\', v_cnv.cnv_id,\n      \'claveHilo\', v_cnv.cnv_clave_hilo,\n      \'estadoAtencion\', \'ESCALADO_HUMANO\'', v_mot);

    foreach v_ancla in array array[v_ancla_estado, v_ancla_nota, v_ancla_retorno] loop
      v_n := (length(v_def) - length(replace(v_def, v_ancla, ''))) / greatest(length(v_ancla), 1);
      if v_n <> 1 then
        raise exception 'Ancla no encontrada (o repetida: %) en %: %', v_n, v_firma, v_ancla;
      end if;
    end loop;

    v_def := replace(v_def, v_ancla_estado, format(
      E'       set cnv_estado_atencion = case when %s then \'EN_ATENCION_ASESORA\' else \'ESCALADO_HUMANO\' end,\n           cnv_motivo_escalamiento = %s,',
      v_cond, v_mot
    ));
    v_def := replace(v_def, v_ancla_nota, format(
      E'      (case when v_es_sin_respuesta then \'🚫 \' else \'⚠️ \' end) || %s || (case when %s then \' — IA en pausa: el chat no es sobre la floristería. Revíselo y reanude la IA si corresponde.\' else \' (Sin respuesta automática.)\' end),',
      v_mot, v_cond
    ));
    v_def := replace(v_def, v_ancla_retorno, format(
      E'      \'motivoAlerta\', %s,\n      \'conversacionId\', v_cnv.cnv_id,\n      \'claveHilo\', v_cnv.cnv_clave_hilo,\n      \'iaPausada\', %s,\n      \'estadoAtencion\', case when %s then \'EN_ATENCION_ASESORA\' else \'ESCALADO_HUMANO\' end',
      v_mot, v_cond, v_cond
    ));

    execute v_def;
    raise notice '% actualizada: pausa la IA cuando el tema no es de la floristería.', v_firma;
  end loop;
end
$do$;
