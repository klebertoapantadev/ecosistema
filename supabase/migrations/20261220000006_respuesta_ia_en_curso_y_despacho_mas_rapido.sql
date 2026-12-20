-- =============================================================================
-- Omnicanal: respuestas de Carolina que se cortan cuando el cliente escribe mientras
-- ella todavía envía fotos y textos (chat f77d1cc1).
--
-- Causa: la RPC que llama a ARIA y despacha los mensajes corre en una sola transacción con
-- statement_timeout de 45 s (rol). Con ARIA lento + 5 mensajes con pausas de 3,2 s, se pasaba de
-- 45 s: Postgres cancelaba y deshacía el registro del mensaje del bot, pero WhatsApp ya había
-- recibido los mensajes. Además, el mensaje nuevo del cliente se procesaba en paralelo.
--
-- 1) Pausa entre mensajes 3,2 s -> 1,8 s (la respuesta completa entra holgada en el tiempo).
-- 2) `com_fn_omnicanal_reclamar_rafaga_cliente_webhook`: marca `ia_respondiendo_desde` al reclamar
--    y, si llega otro mensaje mientras Carolina responde, devuelve RESPUESTA_EN_CURSO para que el
--    webhook espere y responda lo nuevo después (con la respuesta anterior ya en el historial).
-- =============================================================================

-- 1) Pausa entre mensajes del despacho (se parchea la definición vigente, sin copiarla entera).
do $do$
declare
  v_def text;
begin
  select pg_catalog.pg_get_functiondef(
    'comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(text, text, text, text, text, text, uuid, boolean, text, numeric)'::regprocedure
  ) into v_def;
  if position('v_pausa_entre_mensajes constant numeric := 1.8;' in v_def) > 0 then
    raise notice 'Pausa entre mensajes ya estaba en 1.8 s.';
  elsif position('v_pausa_entre_mensajes constant numeric := 3.2;' in v_def) = 0 then
    raise exception 'No se encontró la pausa 3.2 en com_fn_interno_despachar_whatsapp_ycloud_linea; revisar antes de aplicar.';
  else
    execute replace(
      v_def,
      'v_pausa_entre_mensajes constant numeric := 3.2;',
      'v_pausa_entre_mensajes constant numeric := 1.8;'
    );
  end if;
end;
$do$;

-- 2) Reclamar ráfaga respetando una respuesta en curso.
drop function if exists comun_comercio.com_fn_omnicanal_reclamar_rafaga_cliente_webhook(text, uuid, uuid, numeric);

create or replace function comun_comercio.com_fn_omnicanal_reclamar_rafaga_cliente_webhook(
  p_token text,
  p_conversacion_id uuid,
  p_mensaje_id uuid,
  p_espera_minima_seg numeric default 4.5,
  p_ignorar_en_curso boolean default false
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
  v_ult_real record;
  v_ultima_resp_en timestamptz := '-infinity'::timestamptz;
  v_ya_reclamado text;
  v_segundos_desde_ult numeric := 0;
  v_rafaga jsonb := '[]'::jsonb;
  v_texto_consolidado text := '';
  v_cant integer := 0;
  v_en_curso_desde timestamptz;
  v_resp_desde_en_curso boolean := false;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null or p_conversacion_id is null or p_mensaje_id is null then
    return jsonb_build_object('ok', false, 'debeProcesar', false, 'motivo', 'PARAMETROS_INVALIDOS');
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null
  for update;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'debeProcesar', false, 'motivo', 'CONVERSACION_NO_ENCONTRADA');
  end if;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion <> 'BOT_ACTIVO' then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'IA_PAUSADA_DURANTE_ESPERA');
  end if;

  -- Carolina todavía está enviando una respuesta (fotos + textos): esperar a que termine para
  -- responder lo nuevo con esa respuesta ya en el historial y sin mezclar mensajes.
  begin
    v_en_curso_desde := nullif(v_cnv.cnv_detalle_conversacion->>'ia_respondiendo_desde', '')::timestamptz;
  exception when others then
    v_en_curso_desde := null;
  end;
  if not coalesce(p_ignorar_en_curso, false)
     and v_en_curso_desde is not null
     and v_en_curso_desde > now() - interval '75 seconds' then
    select exists (
      select 1
      from comun_agentes.agc_mensaje r
      where r.msg_conversacion_id = v_cnv.cnv_id
        and r.msg_eliminado_en is null
        and r.msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA')
        and r.msg_creado_en >= v_en_curso_desde
    ) into v_resp_desde_en_curso;
    if not v_resp_desde_en_curso then
      return jsonb_build_object(
        'ok', true,
        'debeProcesar', false,
        'motivo', 'RESPUESTA_EN_CURSO',
        'enCursoDesde', v_en_curso_desde
      );
    end if;
  end if;

  -- Verificar el último mensaje real del hilo (cliente, bot o asesora humana)
  select msg_id, msg_origen, msg_creado_en
    into v_ult_real
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('CLIENTE', 'BOT_ARIA', 'ASESORA_HUMANA')
  order by msg_creado_en desc, msg_id desc
  limit 1;

  if v_ult_real.msg_id is null then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'SIN_MENSAJES');
  end if;

  if v_ult_real.msg_origen <> 'CLIENTE' then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'YA_RESPONDIDO');
  end if;

  if v_ult_real.msg_id <> p_mensaje_id then
    return jsonb_build_object(
      'ok', true,
      'debeProcesar', false,
      'motivo', 'LLEGO_MENSAJE_MAS_RECIENTE',
      'ultimoMensajeId', v_ult_real.msg_id
    );
  end if;

  v_ya_reclamado := coalesce(v_cnv.cnv_detalle_conversacion->>'ultimo_msg_cliente_reclamado_id', '');
  if v_ya_reclamado = p_mensaje_id::text then
    return jsonb_build_object('ok', true, 'debeProcesar', false, 'motivo', 'YA_RECLAMADO');
  end if;

  v_segundos_desde_ult := extract(epoch from (now() - v_ult_real.msg_creado_en));
  if coalesce(p_espera_minima_seg, 0) > 0 and v_segundos_desde_ult < (p_espera_minima_seg - 0.35) then
    return jsonb_build_object(
      'ok', true,
      'debeProcesar', false,
      'motivo', 'ESPERA_MINIMA_NO_CUMPLIDA',
      'segundosTranscurridos', round(v_segundos_desde_ult::numeric, 2)
    );
  end if;

  -- Buscar fecha de la última respuesta del bot o asesora humana
  select coalesce(max(msg_creado_en), '-infinity'::timestamptz)
    into v_ultima_resp_en
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  -- Recolectar TODOS los mensajes consecutivos del cliente de esta ráfaga (orden cronológico ASC)
  with msgs_rafaga as (
    select
      m.msg_id,
      btrim(coalesce(m.msg_contenido, '')) as contenido,
      m.msg_tipo_contenido as tipo_contenido,
      coalesce(m.msg_detalle_mensaje, '{}'::jsonb) as detalle,
      m.msg_creado_en as creado_en
    from comun_agentes.agc_mensaje m
    where m.msg_conversacion_id = v_cnv.cnv_id
      and m.msg_eliminado_en is null
      and m.msg_origen = 'CLIENTE'
      and m.msg_creado_en > v_ultima_resp_en
      and m.msg_creado_en >= (v_ult_real.msg_creado_en - interval '15 minutes')
    order by m.msg_creado_en asc, m.msg_id asc
    limit 12
  )
  select
    count(*)::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', r.msg_id,
          'contenido', r.contenido,
          'tipoContenido', r.tipo_contenido,
          'imagenUrl', nullif(btrim(coalesce(r.detalle->>'imagen_url', '')), ''),
          'creadoEn', r.creado_en
        )
        order by r.creado_en asc, r.msg_id asc
      ),
      '[]'::jsonb
    ),
    coalesce(
      string_agg(
        nullif(r.contenido, ''),
        E'\n' order by r.creado_en asc, r.msg_id asc
      ),
      ''
    )
    into v_cant, v_rafaga, v_texto_consolidado
  from msgs_rafaga r;

  -- Marcar atómicamente este mensaje como reclamado para evitar respuestas duplicadas
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{ultimo_msg_cliente_reclamado_id}',
             to_jsonb(p_mensaje_id::text),
             true
           ),
           '{ia_respondiendo_desde}',
           to_jsonb(now()),
           true
         ),
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id;

  return jsonb_build_object(
    'ok', true,
    'debeProcesar', true,
    'cantidadMensajes', coalesce(v_cant, 0),
    'mensajesRafaga', v_rafaga,
    'textoConsolidado', v_texto_consolidado,
    'ultimoMensajeId', p_mensaje_id
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_reclamar_rafaga_cliente_webhook(
  text, uuid, uuid, numeric, boolean
) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
