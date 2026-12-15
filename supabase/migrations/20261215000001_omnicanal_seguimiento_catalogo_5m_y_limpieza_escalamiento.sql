-- ============================================================================
-- Migración: 20261215000001_omnicanal_seguimiento_catalogo_5m_y_limpieza_escalamiento.sql
-- Propósito:
--   1. Blindar `com_fn_omnicanal_responder_whatsapp_con_aria` y
--      `com_fn_omnicanal_responder_meta_con_aria`:
--        a) Extraer y eliminar del mensaje visible al cliente cualquier bloque
--           interno tipo `Resumen para la asesora:` / `Nota interna:` (se guarda
--           únicamente como `NOTA_INTERNA` para el equipo).
--        b) Corregir detección de escalamiento (`te|le comunico`, `pase inmediato
--           con el equipo`, `transferir con...`) y activar `alertaAtencionHumana`
--           + `ESCALADO_HUMANO` para que aparezca en el filtro naranja.
--        c) Armar automáticamente el timer `seguimiento_catalogo_5m` (5 minutos)
--           cuando ARIA presenta opciones de catálogo/Entrega Inmediata y el
--           cliente aún no ha seleccionado producto.
--   2. Crear `comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m()`
--      y programarla en `pg_cron` cada minuto (`* * * * *`): si pasaron 5 min sin
--      respuesta del cliente (y la IA sigue activa sin intervención humana ni
--      producto seleccionado), envía automáticamente:
--      "Hola 😊 ¿Encontró alguna opción de su agrado o le podemos ayudar en algo?"
-- ============================================================================

-- 1. Parchear `com_fn_omnicanal_responder_whatsapp_con_aria` (limpieza de Resumen para asesora,
--    detección de escalamiento en usted/tú + alertaAtencionHumana, y armado de timer 5 min)
create or replace function comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(
  p_token text,
  p_conversacion_id uuid,
  p_prompt text,
  p_imagen_url text default null,
  p_inbound_message_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_base_url text;
  v_agente_id text;
  v_api_key text;
  v_cuerpo_aria jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_respuesta text;
  v_respuesta_sin_saludo text;
  v_resumen_asesora_interno text := null;
  v_run_id text;
  v_escala boolean := false;
  v_es_sin_respuesta boolean := false;
  v_motivo_sin_resp text := null;
  v_envio_wa jsonb;
  v_tiene_img boolean := false;
  v_msg_bot comun_agentes.agc_mensaje;
  v_inicio_ts timestamptz := clock_timestamp();
  v_transcurrido_seg numeric := 0;
  v_respuestas_previas integer := 0;
  v_ya_compartio_mismo_link boolean := false;
  v_filtro_link_nuevo text := null;
  v_permite_nuevas_opciones boolean := false;
  v_botones_nuevos text := null;
  v_texto_norm_nuevo text := '';
  v_imgs_nuevas text[];
  v_imgs_repetidas_conteo integer := 0;
  v_es_catalogo_repetido boolean := false;
  v_es_duplicada boolean := false;
  v_tipo_alerta_dup text := 'PREGUNTA_REPETIDA';
  v_motivo_dup text := 'Respuesta repetida bloqueada automáticamente — requiere atención humana.';
  v_hora_ec integer := 0;
  v_saludo_ec text := 'buenos días';
  v_ya_pagado boolean := false;
  v_wref_prompt text := null;
  v_url_tarjeta_real text := '';
  v_es_presentacion_catalogo boolean := false;
  v_det_actualizado jsonb;
begin
  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  v_negocio := v_aria.ari_negocio;
  v_permite_nuevas_opciones := position('[PERMITIR_NUEVAS_OPCIONES_CATALOGO' in coalesce(p_prompt, '')) > 0;
  v_wref_prompt := nullif(btrim(coalesce(substring(coalesce(p_prompt, '') from '&wref=(WA-[A-Za-z0-9]+)'), '')), '');

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  if v_cnv.cnv_linea_whatsapp_id is not null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_id = v_cnv.cnv_linea_whatsapp_id
      and lwa_eliminado_en is null;
  end if;

  perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
    v_negocio,
    p_inbound_message_id,
    v_cnv.cnv_linea_whatsapp_id
  );

  v_base_url := regexp_replace(btrim(coalesce(v_aria.ari_base_url, 'https://aria.midomo.site')), '/+$', '');
  v_agente_id := coalesce(
    nullif(btrim(coalesce(v_linea.lwa_agente_ia_id, '')), ''),
    nullif(btrim(coalesce(v_aria.ari_detalle_aria->>'whatsapp_agente_id', '')), ''),
    nullif(btrim(coalesce(v_aria.ari_agente_id, '')), '')
  );

  if v_aria.ari_whatsapp_agente_secreto_id is not null then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_whatsapp_agente_secreto_id;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_secreto_id;
  end if;

  if v_agente_id is null or v_api_key is null or btrim(v_api_key) = '' then
    return jsonb_build_object('ok', false, 'error', 'Faltan credenciales del agente ARIA en Vault (/panel/aria).');
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '45');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '10');

  v_cuerpo_aria := jsonb_strip_nulls(jsonb_build_object(
    'prompt', left(btrim(coalesce(p_prompt, '')), 7800),
    'conversation_id', 'wa-' || v_cnv.cnv_id::text || '-r' || coalesce(v_cnv.cnv_detalle_conversacion->>'reinicio_sesion_aria', '0'),
    'image_urls', case when p_imagen_url is not null and btrim(p_imagen_url) <> '' then jsonb_build_array(btrim(p_imagen_url)) else null end
  ));

  begin
    select h.status, h.content
    into v_status, v_content
    from extensions.http((
      'POST',
      v_base_url || '/v1/agents/' || v_agente_id || '/invoke',
      array[extensions.http_header('Authorization', 'Bearer ' || v_api_key)],
      'application/json',
      v_cuerpo_aria::text
    )::extensions.http_request) as h;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'Error invocando ARIA (' || sqlerrm || ')');
  end;

  begin
    v_json := v_content::jsonb;
  exception when others then
    v_json := null;
  end;

  if v_status < 200 or v_status >= 300 then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_json->>'detail', v_json->>'error', 'ARIA respondió HTTP ' || coalesce(v_status::text, '?'))
    );
  end if;

  v_respuesta := btrim(coalesce(v_json->>'response', v_json->>'detail', ''));
  v_run_id := v_json->>'run_id';

  if v_respuesta = '' then
    return jsonb_build_object('ok', false, 'error', 'ARIA devolvió respuesta vacía.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id;

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  v_ya_pagado := upper(btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', ''))) = 'PAGADO';
  v_url_tarjeta_real := btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'urlTarjetaVirtual', ''));

  v_es_sin_respuesta := (v_respuesta ~* '\[\s*SIN_RESPUESTA_HUMANO\b');
  if v_es_sin_respuesta then
    v_motivo_sin_resp := nullif(btrim(coalesce(substring(v_respuesta from '\[\s*SIN_RESPUESTA_HUMANO\s*:\s*([^\]]+)\]'), '')), '');
  end if;

  -- Extraer y retirar cualquier bloque interno "Resumen para la asesora:" / "Nota interna:" para que NUNCA llegue al cliente
  v_resumen_asesora_interno := nullif(btrim(coalesce(
    substring(v_respuesta from '(?is)(?:resumen\s+para\s+(?:la\s+asesora|el\s+asesor|el\s+equipo)|nota\s+interna)\s*:\s*(.+)$'),
    ''
  )), '');
  if v_resumen_asesora_interno is not null then
    v_respuesta := btrim(regexp_replace(
      v_respuesta,
      '(?is)(?:\r?\n)*\s*(?:resumen\s+para\s+(?:la\s+asesora|el\s+asesor|el\s+equipo)|nota\s+interna)\s*:.*$',
      ''
    ));
  end if;

  v_escala := (
    v_respuesta ~* '((?:te|le)\s+comunico\s+ahora\s+mismo\s+con\s+(?:una?\s+de\s+nuestras?\s+asesor|el\s+equipo|un\s+asesor)|pase\s+inmediato\s+con\s+el\s+equipo|transferir(?:le|te)?\s+con\s+(?:una?\s+)?(?:asesor|encargad|administrador)|\[ESCALAR_HUMANO\])'
  );
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[(?:ESCALAR_HUMANO|SIN_RESPUESTA_HUMANO(?:\s*:[^\]]*)?)\]', '', 'gi'));

  if v_es_sin_respuesta or (v_escala and v_respuesta = '') then
    v_tipo_alerta_dup := case when v_es_sin_respuesta then 'CONTENIDO_NO_RELACIONADO' else 'ESCALADO_IA' end;
    v_motivo_dup := coalesce(
      v_motivo_sin_resp,
      v_resumen_asesora_interno,
      case
        when v_es_sin_respuesta then 'Contenido no claro, publicidad o ajeno a la venta de flores — sin respuesta automática; revisar manualmente.'
        else 'ARIA solicitó intervención de un asesor humano para continuar este chat.'
      end
    );

    update comun_agentes.agc_conversacion
       set cnv_estado_atencion = 'ESCALADO_HUMANO',
           cnv_motivo_escalamiento = v_motivo_dup,
           cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
               'alertaAtencionHumana', true,
               'alertaAtencionHumanaTipo', v_tipo_alerta_dup,
               'alertaAtencionHumanaMotivo', v_motivo_dup,
               'alertaAtencionHumanaRevisada', false
             ),
             true
           ),
           cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA',
      case when v_es_sin_respuesta then 'Filtro Anti-Spam / Relevancia' else 'Alerta Atención Humana' end,
      (case when v_es_sin_respuesta then '🚫 ' else '⚠️ ' end) || v_motivo_dup || ' (Sin respuesta automática.)',
      'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo_alerta_dup, 'run_id', v_run_id)
    );

    return jsonb_build_object(
      'ok', true,
      'silenciado', true,
      'alertaAtencionHumana', true,
      'tipoAlerta', v_tipo_alerta_dup,
      'motivoAlerta', v_motivo_dup,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_cnv.cnv_clave_hilo,
      'estadoAtencion', 'ESCALADO_HUMANO'
    );
  end if;

  if v_ya_pagado then
    v_respuesta := regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]*(?:transferencia|tarjeta)[^\]]*\]', '', 'gi');
    v_respuesta := regexp_replace(
      v_respuesta,
      '(?:^|\r?\n)[^\r\n]*(?:realizar el pago|confirmaci[oó]n de pago|datos para realizar el pago|prefiere pagar|c[oó]mo prefiere realizar el pago|v[ií]a transferencia o tarjeta)[^\r\n]*',
      '',
      'gi'
    );
    if v_url_tarjeta_real <> '' and v_url_tarjeta_real ~* '/tarjeta-editar/' then
      v_respuesta := regexp_replace(
        v_respuesta,
        'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/tarjeta-ejemplo/(?:condolencias|dedicatoria|virtual)',
        v_url_tarjeta_real,
        'gi'
      );
    end if;
    v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  v_respuesta := regexp_replace(v_respuesta, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));

  select coalesce(array_agg(distinct m[1]), array[]::text[])
  into v_imgs_nuevas
  from regexp_matches(v_respuesta, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

  if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1
     and v_respuesta ~* 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/\?buscar=' then
    v_respuesta := regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi');
    v_respuesta := regexp_replace(
      v_respuesta,
      '(?:^|\r?\n)[^\r\n]*(?:¿para\s+cu[aá]ndo\s+desea|no\s+manejamos\s+horarios\s+fijos)[^\r\n]*',
      '',
      'gi'
    );
    if v_wref_prompt is not null
       and v_respuesta !~* '[?&]wref=WA-' then
      v_respuesta := regexp_replace(
        v_respuesta,
        '(https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/\?buscar=[^\s)\]]+)',
        '\1&wref=' || v_wref_prompt,
        'gi'
      );
    end if;
    v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  select count(*)
  into v_respuestas_previas
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  v_filtro_link_nuevo := lower(nullif(btrim(coalesce(
    substring(v_respuesta from 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(\?buscar=[^&\s)]+|categoria/[^\s?)]+)'),
    ''
  )), ''));

  if v_filtro_link_nuevo is not null then
    select exists (
      select 1
      from comun_agentes.agc_mensaje
      where msg_conversacion_id = v_cnv.cnv_id
        and msg_eliminado_en is null
        and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA')
        and lower(msg_contenido) like '%' || v_filtro_link_nuevo || '%'
    ) into v_ya_compartio_mismo_link;

    if v_ya_compartio_mismo_link and not v_permite_nuevas_opciones then
      v_respuesta := regexp_replace(
        v_respuesta,
        '(?:[^\r\n]*(?:le comparto|puede ver|ver m[aá]s|m[aá]s opciones|m[aá]s ejemplos|encuentre otras|puede explorar|cat[aá]logo)[^\r\n]*:?\s*\r?\n+)?[^\r\n]*https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/(?:\?buscar=|categoria/|#catalogo)[^\r\n]*',
        '',
        'gi'
      );
      v_respuesta := regexp_replace(
        v_respuesta,
        '^\s*(?:le comparto(?: tambi[eé]n)? m[aá]s opciones|puede ver m[aá]s opciones)\s*:\s*$',
        '',
        'gni'
      );
      v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));
    end if;
  end if;

  if v_respuestas_previas > 0 then
    if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1 and not v_permite_nuevas_opciones then
      select count(*)
      into v_imgs_repetidas_conteo
      from unnest(v_imgs_nuevas) as img_u
      where exists (
        select 1
        from comun_agentes.agc_mensaje prev_m
        where prev_m.msg_conversacion_id = v_cnv.cnv_id
          and prev_m.msg_eliminado_en is null
          and prev_m.msg_origen = 'BOT_ARIA'
          and coalesce(prev_m.msg_detalle_mensaje->>'origen_respuesta', '') <> 'RESPUESTA_RAPIDA_SISTEMA'
          and position(img_u in prev_m.msg_contenido) > 0
      );
      if v_imgs_repetidas_conteo >= array_length(v_imgs_nuevas, 1) then
        v_es_catalogo_repetido := true;
      end if;
    end if;

    v_botones_nuevos := lower(btrim(coalesce(substring(v_respuesta from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), '')));
    v_texto_norm_nuevo := lower(btrim(regexp_replace(
      regexp_replace(
        regexp_replace(v_respuesta, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
        'https?://[^\s)]+', '', 'gi'
      ),
      '[^[:alnum:]áéíóúñ]+', ' ', 'g'
    )));

    if v_es_catalogo_repetido then
      v_es_duplicada := true;
      v_tipo_alerta_dup := 'CATALOGO_REPETIDO';
      v_motivo_dup := 'ARIA intentó reenviar exactamente las mismas fotos ya mostradas al cliente — bloqueado automáticamente para que continúe un humano.';
    elsif not (v_permite_nuevas_opciones and coalesce(array_length(v_imgs_nuevas, 1), 0) >= 1) then
      select exists (
        select 1
        from (
          select msg_contenido
          from comun_agentes.agc_mensaje
          where msg_conversacion_id = v_cnv.cnv_id
            and msg_eliminado_en is null
            and msg_origen = 'BOT_ARIA'
            and coalesce(msg_detalle_mensaje->>'origen_respuesta', '') <> 'RESPUESTA_RAPIDA_SISTEMA'
          order by msg_creado_en desc
          limit 2
        ) ult
        where (
          not v_permite_nuevas_opciones
          and v_botones_nuevos <> ''
          and position('|' in v_botones_nuevos) > 0
          and lower(btrim(coalesce(substring(ult.msg_contenido from '\[\s*BOTONES\s*:\s*([^\]]+)\]'), ''))) = v_botones_nuevos
        )
        or (
          char_length(v_texto_norm_nuevo) >= 35
          and lower(btrim(regexp_replace(
            regexp_replace(
              regexp_replace(ult.msg_contenido, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'),
              'https?://[^\s)]+', '', 'gi'
            ),
            '[^[:alnum:]áéíóúñ]+', ' ', 'g'
          ))) = v_texto_norm_nuevo
        )
      ) into v_es_duplicada;
    end if;

    if v_es_duplicada then
      update comun_agentes.agc_conversacion
         set cnv_detalle_conversacion = jsonb_set(
               coalesce(cnv_detalle_conversacion, '{}'::jsonb),
               '{datos_venta}',
               coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
                 'alertaAtencionHumana', true,
                 'alertaAtencionHumanaTipo', v_tipo_alerta_dup,
                 'alertaAtencionHumanaMotivo', v_motivo_dup,
                 'alertaAtencionHumanaRevisada', false
               ),
               true
             ),
             cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
             cnv_actualizado_en = now()
       where cnv_id = v_cnv.cnv_id;

      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
        msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
      ) values (
        v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
        case when v_tipo_alerta_dup = 'CATALOGO_REPETIDO' then '🖼️ ' else '🔁 ' end || v_motivo_dup,
        'TEXTO', 'ENTREGADO',
        jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo_alerta_dup, 'bloqueado_por', 'sql_antirepeticion')
      );

      return jsonb_build_object(
        'ok', true,
        'silenciado', true,
        'alertaAtencionHumana', true,
        'tipoAlerta', v_tipo_alerta_dup,
        'motivoAlerta', v_motivo_dup,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_cnv.cnv_clave_hilo
      );
    end if;
  end if;

  if v_respuestas_previas = 0
     and v_respuesta !~* '^(¡?\s*hola|buen[oa]s\s+(d[ií]as|tardes|noches)|saludos)' then
    v_hora_ec := extract(hour from (now() at time zone 'America/Guayaquil'))::integer;
    v_saludo_ec := case
      when v_hora_ec >= 5 and v_hora_ec < 12 then 'buenos días'
      when v_hora_ec >= 12 and v_hora_ec < 19 then 'buenas tardes'
      else 'buenas noches'
    end;
    v_respuesta := '¡Hola, ' || v_saludo_ec || '! Soy Carolina de Tinkay Floristería en Quito 🌿' || E'\n\n' || v_respuesta;
  elsif v_respuestas_previas > 0
     and position('[RETORNO TRAS PAUSA' in coalesce(p_prompt, '')) = 0 then
    v_respuesta_sin_saludo := btrim(regexp_replace(
      v_respuesta,
      '^(?:[¡!]?\s*hola(?:\s*,?\s*buen[oa]s\s+(?:d[ií]as|tardes|noches))?[!.,\s]*|buen[oa]s\s+(?:d[ií]as|tardes|noches)[!.,\s]*)(?:soy\s+carolina\s+de\s+tinkay(?:\s+florister[ií]a)?(?:\s+en\s+quito)?[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)?(?:(?:le\s+atiendo\s+con\s+gusto|con\s+gusto\s+le\s+(?:atiendo|ayudo))[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)*',
      '',
      'i'
    ));
    if char_length(v_respuesta_sin_saludo) >= 8 then
      v_respuesta := upper(left(v_respuesta_sin_saludo, 1)) || substring(v_respuesta_sin_saludo from 2);
    end if;
  end if;

  v_transcurrido_seg := greatest(0.0, extract(epoch from (clock_timestamp() - v_inicio_ts)));

  v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
    v_respuesta,
    null,
    null,
    null,
    v_cnv.cnv_linea_whatsapp_id,
    true,
    p_inbound_message_id,
    v_transcurrido_seg
  );

  v_tiene_img := (
    coalesce((v_envio_wa->>'imagenesEnviadas')::integer, 0) > 0
    or v_respuesta ~ '!\s*\[[^\]]*\]\s*\(\s*https?://'
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    v_respuesta, case when v_tiene_img then 'IMAGEN' else 'TEXTO' end,
    v_envio_wa->>'idExterno',
    case when coalesce((v_envio_wa->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'run_id', v_run_id,
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio_wa->>'emisor',
      'imagenes_urls', v_envio_wa->'imagenesUrls',
      'mensajes_enviados', v_envio_wa->'mensajesEnviados',
      'error_whatsapp', case when not coalesce((v_envio_wa->>'ok')::boolean, false) then v_envio_wa->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  -- Si extrajimos un "Resumen para la asesora" interno, registrarlo solo como NOTA_INTERNA
  if v_resumen_asesora_interno is not null then
    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Resumen ARIA para Asesora',
      '📋 ' || v_resumen_asesora_interno, 'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'RESUMEN_ESCALAMIENTO_ARIA', 'run_id', v_run_id)
    );
  end if;

  v_det_actualizado := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);

  -- Si escaló a humano con mensaje de despedida, marcar también alertaAtencionHumana para el filtro naranja
  if v_escala then
    v_det_actualizado := jsonb_set(
      v_det_actualizado,
      '{datos_venta}',
      coalesce(v_det_actualizado->'datos_venta', '{}'::jsonb) || jsonb_build_object(
        'alertaAtencionHumana', true,
        'alertaAtencionHumanaTipo', 'ESCALADO_IA',
        'alertaAtencionHumanaMotivo', coalesce(v_resumen_asesora_interno, 'Mía transfirió el chat a una asesora o administrador.'),
        'alertaAtencionHumanaRevisada', false
      ),
      true
    );
  end if;

  -- Armar timer de seguimiento de 5 minutos cuando presentamos opciones de catálogo / entrega inmediata
  v_es_presentacion_catalogo := (
    not v_escala
    and not v_ya_pagado
    and btrim(coalesce(v_det_actualizado->'datos_venta'->>'producto', '')) = ''
    and (
      v_tiene_img
      or v_respuesta ~* 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/\?buscar='
    )
    and coalesce((v_det_actualizado->'seguimiento_catalogo_5m'->>'enviado')::boolean, false) = false
  );

  if v_es_presentacion_catalogo then
    v_det_actualizado := jsonb_set(
      v_det_actualizado,
      '{seguimiento_catalogo_5m}',
      jsonb_build_object(
        'armadoEn', now(),
        'dispararDesde', now() + interval '5 minutes',
        'ultimoBotMsgId', v_msg_bot.msg_id,
        'pendiente', true,
        'enviado', false
      ),
      true
    );
  end if;

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = case when v_escala then 'ESCALADO_HUMANO' else cnv_estado_atencion end,
         cnv_motivo_escalamiento = case when v_escala then coalesce(v_resumen_asesora_interno, 'Mía solicitó transferencia a asesora humana') else cnv_motivo_escalamiento end,
         cnv_detalle_conversacion = v_det_actualizado,
         cnv_no_leidos_asesora = case when v_escala then greatest(cnv_no_leidos_asesora, 1) else cnv_no_leidos_asesora end,
         cnv_ultimo_mensaje_texto = left(v_respuesta, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id
   returning * into v_cnv;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'respuestaAria', v_respuesta,
    'imagenesUrls', coalesce(v_envio_wa->'imagenesUrls', '[]'::jsonb),
    'autorNombre', v_msg_bot.msg_autor_nombre,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'visibilidad', v_cnv.cnv_visibilidad,
    'titularPrivadoId', v_cnv.cnv_titular_privado_id
  );
end;
$$;

-- 2. Parchear `com_fn_omnicanal_responder_meta_con_aria` (misma limpieza + escalamiento + timer 5 min)
create or replace function comun_comercio.com_fn_omnicanal_responder_meta_con_aria(
  p_token text,
  p_conversacion_id uuid,
  p_prompt text,
  p_imagen_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_cnv comun_agentes.agc_conversacion;
  v_base_url text;
  v_agente_id text;
  v_api_key text;
  v_cuerpo_aria jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_respuesta text;
  v_resumen_asesora_interno text := null;
  v_run_id text;
  v_escala boolean := false;
  v_es_sin_respuesta boolean := false;
  v_motivo_sin_resp text := null;
  v_tipo_alerta text := 'ESCALADO_IA';
  v_motivo_alerta text := '';
  v_envio_meta jsonb;
  v_tiene_img boolean := false;
  v_msg_bot comun_agentes.agc_mensaje;
  v_det_actualizado jsonb;
  v_es_presentacion_catalogo boolean := false;
begin
  v_aria := comun_comercio.com_fn_interno_buscar_aria_por_token_webhook(p_token);
  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook Meta inválido.');
  end if;

  v_negocio := v_aria.ari_negocio;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if v_cnv.cnv_estado_atencion <> 'BOT_ACTIVO' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  v_base_url := regexp_replace(btrim(coalesce(v_aria.ari_base_url, 'https://aria.midomo.site')), '/+$', '');
  v_agente_id := coalesce(
    nullif(btrim(coalesce(v_aria.ari_detalle_aria->>'whatsapp_agente_id', '')), ''),
    nullif(btrim(coalesce(v_aria.ari_agente_id, '')), '')
  );

  if v_aria.ari_whatsapp_agente_secreto_id is not null then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_whatsapp_agente_secreto_id;
  end if;
  if v_api_key is null or btrim(v_api_key) = '' then
    select d.decrypted_secret into v_api_key
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_secreto_id;
  end if;

  if v_agente_id is null or v_api_key is null or btrim(v_api_key) = '' then
    return jsonb_build_object('ok', false, 'error', 'Faltan credenciales del agente ARIA en Vault (/panel/aria).');
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '48');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '10');

  v_cuerpo_aria := jsonb_strip_nulls(jsonb_build_object(
    'prompt', left(btrim(coalesce(p_prompt, '')), 7000),
    'conversation_id', (case when v_cnv.cnv_canal = 'instagram' then 'ig-' else 'fb-' end) || regexp_replace(coalesce(v_cnv.cnv_remitente_id, v_cnv.cnv_id::text), '[^A-Za-z0-9_-]', '', 'g'),
    'image_urls', case when p_imagen_url is not null and btrim(p_imagen_url) <> '' then jsonb_build_array(btrim(p_imagen_url)) else null end
  ));

  begin
    select h.status, h.content into v_status, v_content
    from extensions.http((
      'POST',
      v_base_url || '/v1/agents/' || v_agente_id || '/invoke',
      array[extensions.http_header('Authorization', 'Bearer ' || v_api_key)],
      'application/json',
      v_cuerpo_aria::text
    )::extensions.http_request) as h;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'Error invocando ARIA (' || sqlerrm || ')');
  end;

  begin v_json := v_content::jsonb; exception when others then v_json := null; end;
  if v_status < 200 or v_status >= 300 then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_json->>'detail', v_json->>'error', 'ARIA respondió HTTP ' || coalesce(v_status::text, '?'))
    );
  end if;

  v_respuesta := btrim(coalesce(v_json->>'response', v_json->>'detail', ''));
  v_run_id := v_json->>'run_id';
  if v_respuesta = '' then
    return jsonb_build_object('ok', false, 'error', 'ARIA devolvió respuesta vacía.');
  end if;

  select * into v_cnv from comun_agentes.agc_conversacion where cnv_id = p_conversacion_id;
  if v_cnv.cnv_estado_atencion <> 'BOT_ACTIVO' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  v_es_sin_respuesta := (v_respuesta ~* '\[\s*SIN_RESPUESTA_HUMANO\b');
  if v_es_sin_respuesta then
    v_motivo_sin_resp := nullif(btrim(coalesce(substring(v_respuesta from '\[\s*SIN_RESPUESTA_HUMANO\s*:\s*([^\]]+)\]'), '')), '');
  end if;

  v_resumen_asesora_interno := nullif(btrim(coalesce(
    substring(v_respuesta from '(?is)(?:resumen\s+para\s+(?:la\s+asesora|el\s+asesor|el\s+equipo)|nota\s+interna)\s*:\s*(.+)$'),
    ''
  )), '');
  if v_resumen_asesora_interno is not null then
    v_respuesta := btrim(regexp_replace(
      v_respuesta,
      '(?is)(?:\r?\n)*\s*(?:resumen\s+para\s+(?:la\s+asesora|el\s+asesor|el\s+equipo)|nota\s+interna)\s*:.*$',
      ''
    ));
  end if;

  v_escala := (
    v_respuesta ~* '((?:te|le)\s+comunico\s+ahora\s+mismo\s+con\s+(?:una?\s+de\s+nuestras?\s+asesor|el\s+equipo|un\s+asesor)|pase\s+inmediato\s+con\s+el\s+equipo|transferir(?:le|te)?\s+con\s+(?:una?\s+)?(?:asesor|encargad|administrador)|\[ESCALAR_HUMANO\])'
  );
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[(?:ESCALAR_HUMANO|SIN_RESPUESTA_HUMANO(?:\s*:[^\]]*)?)\]', '', 'gi'));

  if v_es_sin_respuesta or (v_escala and v_respuesta = '') then
    v_tipo_alerta := case when v_es_sin_respuesta then 'CONTENIDO_NO_RELACIONADO' else 'ESCALADO_IA' end;
    v_motivo_alerta := coalesce(
      v_motivo_sin_resp,
      v_resumen_asesora_interno,
      case
        when v_es_sin_respuesta then 'Contenido no claro, publicidad o ajeno a la venta de flores — sin respuesta automática; revisar manualmente.'
        else 'ARIA solicitó intervención de un asesor humano para continuar este chat.'
      end
    );

    update comun_agentes.agc_conversacion
       set cnv_estado_atencion = 'ESCALADO_HUMANO',
           cnv_motivo_escalamiento = v_motivo_alerta,
           cnv_detalle_conversacion = jsonb_set(
             coalesce(cnv_detalle_conversacion, '{}'::jsonb),
             '{datos_venta}',
             coalesce(cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) || jsonb_build_object(
               'alertaAtencionHumana', true,
               'alertaAtencionHumanaTipo', v_tipo_alerta,
               'alertaAtencionHumanaMotivo', v_motivo_alerta,
               'alertaAtencionHumanaRevisada', false
             ),
             true
           ),
           cnv_no_leidos_asesora = greatest(cnv_no_leidos_asesora, 1),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA',
      case when v_es_sin_respuesta then 'Filtro Anti-Spam / Relevancia' else 'Alerta Atención Humana' end,
      (case when v_es_sin_respuesta then '🚫 ' else '⚠️ ' end) || v_motivo_alerta || ' (Sin respuesta automática.)',
      'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'ALERTA_' || v_tipo_alerta, 'canal', v_cnv.cnv_canal, 'run_id', v_run_id)
    );

    return jsonb_build_object(
      'ok', true,
      'silenciado', true,
      'alertaAtencionHumana', true,
      'tipoAlerta', v_tipo_alerta,
      'motivoAlerta', v_motivo_alerta,
      'conversacionId', v_cnv.cnv_id,
      'claveHilo', v_cnv.cnv_clave_hilo,
      'estadoAtencion', 'ESCALADO_HUMANO'
    );
  end if;

  v_envio_meta := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
    v_negocio,
    v_cnv.cnv_canal,
    v_cnv.cnv_remitente_id,
    v_respuesta,
    null,
    null,
    null,
    v_cnv.cnv_ventana_24h_expira_en,
    false
  );

  v_tiene_img := (
    coalesce((v_envio_meta->>'imagenesEnviadas')::integer, 0) > 0
    or v_respuesta ~ '!\s*\[[^\]]*\]\s*\(\s*https?://'
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    v_respuesta, case when v_tiene_img then 'IMAGEN' else 'TEXTO' end,
    v_envio_meta->>'idExterno',
    case when coalesce((v_envio_meta->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', v_cnv.cnv_canal,
      'run_id', v_run_id,
      'imagenes_urls', v_envio_meta->'imagenesUrls',
      'error_canal', case when not coalesce((v_envio_meta->>'ok')::boolean, false) then v_envio_meta->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  if v_resumen_asesora_interno is not null then
    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Resumen ARIA para Asesora',
      '📋 ' || v_resumen_asesora_interno, 'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'RESUMEN_ESCALAMIENTO_ARIA', 'canal', v_cnv.cnv_canal, 'run_id', v_run_id)
    );
  end if;

  v_det_actualizado := coalesce(v_cnv.cnv_detalle_conversacion, '{}'::jsonb);

  if v_escala then
    v_det_actualizado := jsonb_set(
      v_det_actualizado,
      '{datos_venta}',
      coalesce(v_det_actualizado->'datos_venta', '{}'::jsonb) || jsonb_build_object(
        'alertaAtencionHumana', true,
        'alertaAtencionHumanaTipo', 'ESCALADO_IA',
        'alertaAtencionHumanaMotivo', coalesce(v_resumen_asesora_interno, 'Mía transfirió el chat a una asesora o administrador.'),
        'alertaAtencionHumanaRevisada', false
      ),
      true
    );
  end if;

  v_es_presentacion_catalogo := (
    not v_escala
    and upper(btrim(coalesce(v_det_actualizado->'datos_venta'->>'estadoCobro', ''))) <> 'PAGADO'
    and btrim(coalesce(v_det_actualizado->'datos_venta'->>'producto', '')) = ''
    and (
      v_tiene_img
      or v_respuesta ~* 'https?://(?:www\.)?(?:tinkay\.net|tinkay-web\.vercel\.app)/\?buscar='
    )
    and coalesce((v_det_actualizado->'seguimiento_catalogo_5m'->>'enviado')::boolean, false) = false
  );

  if v_es_presentacion_catalogo then
    v_det_actualizado := jsonb_set(
      v_det_actualizado,
      '{seguimiento_catalogo_5m}',
      jsonb_build_object(
        'armadoEn', now(),
        'dispararDesde', now() + interval '5 minutes',
        'ultimoBotMsgId', v_msg_bot.msg_id,
        'pendiente', true,
        'enviado', false
      ),
      true
    );
  end if;

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = case when v_escala then 'ESCALADO_HUMANO' else cnv_estado_atencion end,
         cnv_motivo_escalamiento = case when v_escala then coalesce(v_resumen_asesora_interno, 'Mía solicitó transferencia a asesora humana') else cnv_motivo_escalamiento end,
         cnv_detalle_conversacion = v_det_actualizado,
         cnv_no_leidos_asesora = case when v_escala then greatest(cnv_no_leidos_asesora, 1) else cnv_no_leidos_asesora end,
         cnv_ultimo_mensaje_texto = left(v_respuesta, 280),
         cnv_ultimo_mensaje_origen = 'BOT_ARIA',
         cnv_ultimo_mensaje_en = now(),
         cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
         cnv_actualizado_en = now()
   where cnv_id = v_cnv.cnv_id
   returning * into v_cnv;

  return jsonb_build_object(
    'ok', true,
    'conversacionId', v_cnv.cnv_id,
    'canal', v_cnv.cnv_canal,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'mensajeId', v_msg_bot.msg_id,
    'respuestaAria', v_respuesta,
    'imagenesUrls', coalesce(v_envio_meta->'imagenesUrls', '[]'::jsonb),
    'autorNombre', coalesce(v_aria.ari_nombre_agente, 'Mía · ARIA'),
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'enviadoCanal', coalesce((v_envio_meta->>'ok')::boolean, false),
    'errorCanal', v_envio_meta->>'error'
  );
end;
$$;

-- 3. Job `pg_cron` cada 1 minuto: seguimiento automático a los 5 minutos si el cliente
--    no ha enviado ningún mensaje tras recibir opciones de catálogo / Entrega Inmediata
create or replace function comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m()
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_cnv comun_agentes.agc_conversacion;
  v_envio jsonb;
  v_texto_seg text := 'Hola 😊 ¿Encontró alguna opción de su agrado o le podemos ayudar en algo?';
  v_enviados integer := 0;
  v_cancelados integer := 0;
  v_canal text;
  v_error_canal text;
begin
  -- A. Cancelar timers donde el cliente ya respondió, un humano tomó control, se eligió producto o expiró ventana de 30 min
  update comun_agentes.agc_conversacion
     set cnv_detalle_conversacion = jsonb_set(
           cnv_detalle_conversacion,
           '{seguimiento_catalogo_5m,pendiente}',
           'false'::jsonb,
           true
         ),
         cnv_actualizado_en = now()
   where cnv_eliminado_en is null
     and coalesce((cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'pendiente')::boolean, false) = true
     and (
       cnv_estado_atencion <> 'BOT_ACTIVO'
       or coalesce(cnv_ia_bloqueada_permanente, false) = true
       or cnv_ultimo_mensaje_origen <> 'BOT_ARIA'
       or btrim(coalesce(cnv_detalle_conversacion->'datos_venta'->>'producto', '')) <> ''
       or upper(coalesce(cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', '')) = 'PAGADO'
       or (cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'dispararDesde')::timestamptz < now() - interval '30 minutes'
     );
  get diagnostics v_cancelados = row_count;

  -- B. Disparar seguimiento a conversaciones vencidas (>= 5 minutos sin respuesta del cliente)
  for v_cnv in
    select *
    from comun_agentes.agc_conversacion
    where cnv_eliminado_en is null
      and cnv_estado_atencion = 'BOT_ACTIVO'
      and coalesce(cnv_ia_bloqueada_permanente, false) = false
      and cnv_ultimo_mensaje_origen = 'BOT_ARIA'
      and lower(coalesce(cnv_canal, '')) in ('whatsapp', 'facebook', 'instagram')
      and coalesce((cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'pendiente')::boolean, false) = true
      and coalesce((cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'enviado')::boolean, false) = false
      and btrim(coalesce(cnv_detalle_conversacion->'datos_venta'->>'producto', '')) = ''
      and upper(coalesce(cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', '')) <> 'PAGADO'
      and (cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'dispararDesde')::timestamptz <= now()
      and (cnv_detalle_conversacion->'seguimiento_catalogo_5m'->>'dispararDesde')::timestamptz >= now() - interval '30 minutes'
    order by cnv_ultimo_mensaje_en asc
    limit 20
    for update skip locked
  loop
    v_canal := lower(coalesce(v_cnv.cnv_canal, 'whatsapp'));
    v_envio := null;
    v_error_canal := null;

    -- Marcar enviado PRIMERO (idempotencia estricta: nunca se reenvía dos veces)
    update comun_agentes.agc_conversacion
       set cnv_detalle_conversacion = jsonb_set(
             cnv_detalle_conversacion,
             '{seguimiento_catalogo_5m}',
             coalesce(cnv_detalle_conversacion->'seguimiento_catalogo_5m', '{}'::jsonb) || jsonb_build_object(
               'pendiente', false,
               'enviado', true,
               'enviadoEn', now()
             ),
             true
           ),
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    begin
      if v_canal = 'whatsapp' then
        v_envio := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
          v_cnv.cnv_negocio,
          coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
          v_texto_seg,
          null,
          null,
          null,
          v_cnv.cnv_linea_whatsapp_id,
          false,
          null,
          0
        );
      elsif v_canal in ('facebook', 'instagram') then
        v_envio := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
          v_cnv.cnv_negocio,
          v_canal,
          v_cnv.cnv_remitente_id,
          v_texto_seg,
          null,
          null,
          null,
          v_cnv.cnv_ventana_24h_expira_en,
          false
        );
      end if;

      if v_envio is not null and not coalesce((v_envio->>'ok')::boolean, false) then
        v_error_canal := v_envio->>'error';
      end if;
    exception when others then
      v_error_canal := sqlerrm;
    end;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
      msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
    ) values (
      v_cnv.cnv_negocio,
      v_cnv.cnv_id,
      'BOT_ARIA',
      'Mía · Seguimiento 5m',
      v_texto_seg,
      'TEXTO',
      v_envio->>'idExterno',
      case when v_error_canal is null then 'ENVIADO' else 'FALLIDO' end,
      jsonb_strip_nulls(jsonb_build_object(
        'canal', v_canal,
        'origen_respuesta', 'SEGUIMIENTO_CATALOGO_5M',
        'error_canal', v_error_canal
      ))
    );

    update comun_agentes.agc_conversacion
       set cnv_ultimo_mensaje_texto = left(v_texto_seg, 280),
           cnv_ultimo_mensaje_origen = 'BOT_ARIA',
           cnv_ultimo_mensaje_en = now(),
           cnv_mensajes_ia_conteo = cnv_mensajes_ia_conteo + 1,
           cnv_actualizado_en = now()
     where cnv_id = v_cnv.cnv_id;

    v_enviados := v_enviados + 1;
  end loop;

  return jsonb_build_object('ok', true, 'enviados', v_enviados, 'cancelados', v_cancelados);
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m() from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m() to service_role;

-- Programar job idempotente en pg_cron cada minuto
do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'seguimiento-catalogo-5m'
  limit 1;

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;

  perform cron.schedule(
    'seguimiento-catalogo-5m',
    '* * * * *',
    'select comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m();'
  );
end;
$$;
