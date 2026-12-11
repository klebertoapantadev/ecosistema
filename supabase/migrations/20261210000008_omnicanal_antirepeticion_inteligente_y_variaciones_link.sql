-- ============================================================================
-- Migración: 20261210000008_omnicanal_antirepeticion_inteligente_y_variaciones_link.sql
-- Propósito:
--   Evitar falsos positivos de bloqueo por repetición en `com_fn_omnicanal_responder_whatsapp_con_aria`:
--   1. Excluir mensajes `RESPUESTA_RAPIDA_SISTEMA` ("Más información", botones guiados,
--      "Quedo pendiente...") de las comparaciones anti-repetición.
--   2. Permitir compartir un nuevo enlace web `?buscar=<otro_filtro>` con variaciones
--      naturales cuando el cliente cambia de ocasión/categoría o pide más ejemplos;
--      solo eliminar el enlace si el MISMO filtro `?buscar=...` ya fue enviado antes.
--   3. Bloquear `CATALOGO_REPETIDO` únicamente cuando TODAS las fotos propuestas ya
--      habían sido enviadas previamente por ARIA (y el prompt no autorizó nuevas opciones).
--   4. Reducir la ventana de comparación de texto/botones duplicados a los últimos 2
--      turnos generados por ARIA (no 4).
-- ============================================================================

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
  v_run_id text;
  v_escala boolean := false;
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
    'prompt', left(btrim(coalesce(p_prompt, '')), 7500),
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

  v_escala := (v_respuesta ~* '(te comunico ahora mismo con una de nuestras asesoras|transferir con una asesora|\[ESCALAR_HUMANO\])');
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[ESCALAR_HUMANO\]', '', 'gi'));

  if v_escala and v_respuesta = '' then
    v_tipo_alerta_dup := 'ESCALADO_IA';
    v_motivo_dup := 'ARIA solicitó intervención de un asesor humano para continuar este chat.';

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
      v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Alerta Atención Humana',
      '⚠️ ' || v_motivo_dup, 'TEXTO', 'ENTREGADO',
      jsonb_build_object('tipo_nota', 'ALERTA_ESCALADO_IA')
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

  -- Regla 1: Nunca incluir URL individual por cada producto (`/producto/...`)
  v_respuesta := regexp_replace(v_respuesta, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));

  select count(*)
  into v_respuestas_previas
  from comun_agentes.agc_mensaje
  where msg_conversacion_id = v_cnv.cnv_id
    and msg_eliminado_en is null
    and msg_origen in ('BOT_ARIA', 'ASESORA_HUMANA');

  -- Regla 2: Solo omitir el link del catálogo web si EXACTAMENTE el mismo filtro (?buscar=...) ya se envió antes
  -- (permite enviar un link distinto cuando el cliente cambia de categoría/ocasión o pide más ejemplos)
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
    select coalesce(array_agg(distinct m[1]), array[]::text[])
    into v_imgs_nuevas
    from regexp_matches(v_respuesta, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    -- Solo marcar catálogo repetido si TODAS las fotos propuestas ya se enviaron antes por ARIA
    -- y el cliente NO pidió explícitamente ver nuevas opciones/categorías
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
      -- Excluir mensajes del sistema ("Más información", botones guiados, "Quedo pendiente...")
      -- y comparar únicamente contra las últimas 2 respuestas generadas por ARIA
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

  update comun_agentes.agc_conversacion
     set cnv_estado_atencion = case when v_escala then 'ESCALADO_HUMANO' else cnv_estado_atencion end,
         cnv_motivo_escalamiento = case when v_escala then 'Mía solicitó transferencia a asesora humana' else cnv_motivo_escalamiento end,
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
