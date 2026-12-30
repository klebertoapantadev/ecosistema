-- =============================================================================
-- 1) WhatsApp: leer tarjetas de contacto y mensajes editados del cliente.
-- 2) Clientes VIP: recordatorio cuando nadie les responde (al final del archivo).
--
-- Antes, un contacto compartido (vCard) quedaba como "Mensaje (contacts)": se
-- perdían el nombre y el teléfono de la persona que recibe. Un mensaje editado
-- quedaba como "Mensaje (edit)" y un contenido no compatible como
-- "Mensaje (unsupported)". Ahora se guardan así:
--   👤 Contacto: Kelly Rivera · +593 98 479 5897
--   ✏️ Mensaje editado: <texto nuevo>
--   ⚠️ El cliente envió un contenido que no se puede ver aquí (...)
-- Solo cambia el bloque final (else) del webhook entrante de YCloud.
-- =============================================================================

create or replace function comun_comercio.com_fn_interno_texto_contactos_whatsapp(p_contactos jsonb)
returns text
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  with c as (
    select
      e.ord,
      coalesce(
        nullif(btrim(e.val->'name'->>'formatted_name'), ''),
        nullif(btrim(concat_ws(' ', e.val->'name'->>'first_name', e.val->'name'->>'last_name')), ''),
        nullif(btrim(e.val->'org'->>'company'), ''),
        'Sin nombre'
      ) as nombre,
      (
        select string_agg(
          coalesce(nullif(btrim(p->>'phone'), ''), '+' || nullif(btrim(p->>'wa_id'), '')),
          ' / '
        )
        from jsonb_array_elements(
          case when jsonb_typeof(e.val->'phones') = 'array' then e.val->'phones' else '[]'::jsonb end
        ) p
        where coalesce(nullif(btrim(p->>'phone'), ''), nullif(btrim(p->>'wa_id'), '')) is not null
      ) as telefonos
    from jsonb_array_elements(
      case when jsonb_typeof(p_contactos) = 'array' then p_contactos else '[]'::jsonb end
    ) with ordinality as e(val, ord)
  )
  select coalesce(
    (select string_agg('👤 Contacto: ' || nombre || coalesce(' · ' || telefonos, ''), E'\n' order by ord) from c),
    '👤 Contacto compartido'
  );
$$;

create or replace function comun_comercio.com_fn_interno_texto_edicion_whatsapp(p_in jsonb)
returns text
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  with m as (
    select coalesce(p_in->'edit'->'message', p_in->'edit', '{}'::jsonb) as msg
  )
  select case
    when btrim(coalesce(
      m.msg->'text'->>'body',
      m.msg->(m.msg->>'type')->>'caption',
      m.msg->'image'->>'caption',
      m.msg->'video'->>'caption',
      ''
    )) <> ''
      then '✏️ Mensaje editado: ' || btrim(coalesce(
        m.msg->'text'->>'body',
        m.msg->(m.msg->>'type')->>'caption',
        m.msg->'image'->>'caption',
        m.msg->'video'->>'caption'
      ))
    else '✏️ El cliente editó un mensaje anterior (revíselo en el celular).'
  end
  from m;
$$;

do $$
declare
  v_def text;
  v_buscar text := $s$  else
    v_texto := btrim(coalesce(v_in->'text'->>'body', 'Mensaje (' || v_msg_tipo || ')'));
  end if;$s$;
  v_reemplazo text := $s$  elsif v_msg_tipo = 'contacts' then
    v_texto := comun_comercio.com_fn_interno_texto_contactos_whatsapp(v_in->'contacts');
  elsif v_msg_tipo = 'edit' or (v_msg_tipo = 'unsupported' and lower(coalesce(v_in->'unsupported'->>'type', '')) = 'edit') then
    v_texto := comun_comercio.com_fn_interno_texto_edicion_whatsapp(v_in);
  elsif v_msg_tipo = 'unsupported' then
    v_texto := '⚠️ El cliente envió un contenido que no se puede ver aquí ('
      || coalesce(nullif(btrim(v_in->'unsupported'->>'type'), ''), 'no compatible')
      || '). Revíselo en el celular.';
  else
    v_texto := btrim(coalesce(v_in->'text'->>'body', 'Mensaje (' || v_msg_tipo || ')'));
  end if;$s$;
begin
  select pg_get_functiondef('comun_comercio.com_fn_omnicanal_procesar_webhook_ycloud(text,text,text,jsonb)'::regprocedure)
    into v_def;
  v_def := replace(v_def, E'\r\n', E'\n');

  if position('com_fn_interno_texto_contactos_whatsapp' in v_def) > 0 then
    return; -- ya aplicada
  end if;
  if position(v_buscar in v_def) = 0 then
    raise exception 'No se encontró el bloque final (else) del mensaje entrante en com_fn_omnicanal_procesar_webhook_ycloud';
  end if;
  if (length(v_def) - length(replace(v_def, v_buscar, ''))) / length(v_buscar) <> 1 then
    raise exception 'El bloque final del mensaje entrante aparece más de una vez: revisar antes de aplicar';
  end if;
  v_def := replace(v_def, v_buscar, v_reemplazo);
  execute v_def;
end $$;

-- =============================================================================
-- 2) Recordatorio "⏰ Cliente VIP esperando respuesta".
--
-- Cuando escribe un cliente VIP (con crédito o etiqueta "Cliente VIP") el webhook
-- deja la alerta CLIENTE_VIP con `vipAlertaEn`. Si en horario de atención
-- (8:00 a 20:00, hora de Quito) ninguna persona le responde, a los 10 minutos y
-- otra vez a los 30 (al menos 20 min después del primero) se deja una nota interna y se actualiza la alerta. La consola
-- muestra el aviso en pantalla y como notificación del sistema.
-- Si escribió fuera de horario, el primer recordatorio sale a las 8:00.
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_recordar_clientes_vip()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  r record;
  v_hora integer := extract(hour from (now() at time zone 'America/Guayaquil'))::integer;
  v_dv jsonb;
  v_rec integer;
  v_min integer;
  v_nombre text;
  v_espera text;
  v_texto text;
  v_total integer := 0;
begin
  if v_hora < 8 or v_hora >= 20 then
    return jsonb_build_object('ok', true, 'recordados', 0, 'fueraDeHorario', true);
  end if;

  for r in
    select
      c.cnv_id,
      c.cnv_negocio,
      c.cnv_remitente_nombre,
      c.cnv_detalle_conversacion,
      (c.cnv_detalle_conversacion->'datos_venta'->>'vipAlertaEn')::timestamptz as alerta_en
    from comun_agentes.agc_conversacion c
    where c.cnv_eliminado_en is null
      and c.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaTipo' = 'CLIENTE_VIP'
      and coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumana')::boolean, false)
      and not coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'alertaAtencionHumanaRevisada')::boolean, false)
      and nullif(c.cnv_detalle_conversacion->'datos_venta'->>'vipAlertaEn', '') is not null
      and (c.cnv_detalle_conversacion->'datos_venta'->>'vipAlertaEn')::timestamptz <= now() - interval '10 minutes'
      and (c.cnv_detalle_conversacion->'datos_venta'->>'vipAlertaEn')::timestamptz >= now() - interval '24 hours'
      and coalesce((c.cnv_detalle_conversacion->'datos_venta'->>'vipRecordatorios')::integer, 0) < 2
    order by c.cnv_ultimo_mensaje_en asc
    limit 30
    for update of c skip locked
  loop
    -- Ya respondió una persona (desde la consola o desde el celular) después de la alerta.
    if exists (
      select 1
      from comun_agentes.agc_mensaje m
      where m.msg_conversacion_id = r.cnv_id
        and m.msg_origen = 'ASESORA_HUMANA'
        and m.msg_eliminado_en is null
        and m.msg_creado_en > r.alerta_en
    ) then
      continue;
    end if;

    v_dv := coalesce(r.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
    v_rec := coalesce((v_dv->>'vipRecordatorios')::integer, 0);
    v_min := floor(extract(epoch from (now() - r.alerta_en)) / 60)::integer;
    -- 1er recordatorio a los 10 min; el 2do a los 30 y al menos 20 min después del 1ro.
    if not (
      (v_rec = 0 and v_min >= 10)
      or (
        v_rec = 1 and v_min >= 30
        and coalesce(nullif(v_dv->>'vipRecordatorioEn', '')::timestamptz, '-infinity'::timestamptz) <= now() - interval '20 minutes'
      )
    ) then
      continue;
    end if;

    v_nombre := coalesce(
      nullif(btrim(regexp_replace(coalesce(r.cnv_remitente_nombre, ''), '^\s*cliente\s+', '', 'i')), ''),
      'El cliente VIP'
    );
    v_espera := case
      when v_min >= 60 then 'a las ' || to_char(r.alerta_en at time zone 'America/Guayaquil', 'HH24:MI')
      else 'hace ' || v_min || ' min'
    end;
    v_texto := '⏰ ' || v_nombre || ' (VIP) escribió ' || v_espera || ' y ninguna persona le ha respondido.';

    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             v_dv || jsonb_build_object(
               'vipRecordatorios', v_rec + 1,
               'vipRecordatorioEn', now(),
               'alertaAtencionHumanaMotivo', v_texto
             ),
             true
           ),
           cnv_no_leidos_asesora = greatest(coalesce(cnv_no_leidos_asesora, 0), 1),
           cnv_actualizado_en = now()
     where cnv_id = r.cnv_id;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      r.cnv_negocio, r.cnv_id, 'NOTA_INTERNA', 'Recordatorio Cliente VIP',
      v_texto, 'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'RECORDATORIO_CLIENTE_VIP', 'minutos', v_min, 'recordatorio', v_rec + 1)
    );
    v_total := v_total + 1;
  end loop;

  return jsonb_build_object('ok', true, 'recordados', v_total);
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_recordar_clientes_vip() from public;
grant execute on function comun_comercio.com_fn_omnicanal_recordar_clientes_vip() to service_role;

-- Job idempotente: cada 2 minutos.
do $$
declare
  v_job_id bigint;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'pg_cron no está instalado: el recordatorio de clientes VIP no se programó.';
    return;
  end if;

  select jobid into v_job_id
  from cron.job
  where jobname = 'recordatorio-clientes-vip'
  limit 1;

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'recordatorio-clientes-vip',
    '*/2 * * * *',
    'select comun_comercio.com_fn_omnicanal_recordar_clientes_vip();'
  );
end;
$$;
