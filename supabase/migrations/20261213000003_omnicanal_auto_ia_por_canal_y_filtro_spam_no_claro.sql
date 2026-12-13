-- ============================================================================
-- Migración: 20261213000002_omnicanal_auto_ia_por_canal_y_filtro_spam_no_claro.sql
-- Propósito:
--   1. Habilitar configuración independiente de respuesta automática IA por canal
--      en Meta (`meta_fb_auto_ia` para Facebook Messenger y `meta_ig_auto_ia` para
--      Instagram Direct) dentro de `cfg_fn_guardar_meta_mensajeria` y
--      `com_fn_omnicanal_procesar_webhook_meta`.
--   2. Activar respuesta automática IA en Facebook Messenger e Instagram Direct
--      para Tinkay (`meta_fb_auto_ia = true`, `meta_ig_auto_ia = true`,
--      `meta_modo_manual_defecto = false`).
--   3. Blindar `com_fn_omnicanal_responder_meta_con_aria` y
--      `com_fn_omnicanal_responder_whatsapp_con_aria` para soportar la etiqueta
--      `[SIN_RESPUESTA_HUMANO: <motivo>]` (y `[ESCALAR_HUMANO]` vacío):
--      cuando ARIA detecta publicidad, spam, imagen/audio no claro o contenido
--      ajeno a la venta de flores, NO envía ninguna respuesta al remitente,
--      escala la conversación a `ESCALADO_HUMANO`, marca `alertaAtencionHumana`
--      con tipo `CONTENIDO_NO_RELACIONADO` y registra una nota interna `🚫`.
-- ============================================================================

-- 1. Inicializar claves `meta_fb_auto_ia` y `meta_ig_auto_ia` en cfg_aria
--    y activar respuesta automática IA para Facebook e Instagram en Tinkay
update comun_configuracion.cfg_aria
   set ari_detalle_aria = coalesce(ari_detalle_aria, '{}'::jsonb) || jsonb_build_object(
         'meta_fb_auto_ia', case
           when ari_negocio = 'tinkay' then true
           else coalesce((ari_detalle_aria->>'meta_fb_auto_ia')::boolean, not coalesce((ari_detalle_aria->>'meta_modo_manual_defecto')::boolean, true))
         end,
         'meta_ig_auto_ia', case
           when ari_negocio = 'tinkay' then true
           else coalesce((ari_detalle_aria->>'meta_ig_auto_ia')::boolean, not coalesce((ari_detalle_aria->>'meta_modo_manual_defecto')::boolean, true))
         end,
         'meta_modo_manual_defecto', case
           when ari_negocio = 'tinkay' then false
           else coalesce((ari_detalle_aria->>'meta_modo_manual_defecto')::boolean, true)
         end
       ),
       ari_actualizado_en = now()
 where ari_eliminado_en is null;

-- 2. Actualizar `cfg_fn_guardar_meta_mensajeria` con switches independientes `p_fb_auto_ia` y `p_ig_auto_ia`
drop function if exists comun_configuracion.cfg_fn_guardar_meta_mensajeria(
  text, boolean, boolean, boolean, text, text, text, text, text, text, boolean
);

create or replace function comun_configuracion.cfg_fn_guardar_meta_mensajeria(
  p_negocio text,
  p_fb_habilitado boolean default false,
  p_ig_habilitado boolean default false,
  p_modo_manual_defecto boolean default true,
  p_page_id text default null,
  p_ig_account_id text default null,
  p_page_access_token text default null,
  p_ig_access_token text default null,
  p_app_secret text default null,
  p_verify_token text default null,
  p_regenerar_token_url boolean default false,
  p_fb_auto_ia boolean default null,
  p_ig_auto_ia boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_negocio text := lower(btrim(coalesce(p_negocio, '')));
  v_page_id text := regexp_replace(btrim(coalesce(p_page_id, '')), '\s+', '', 'g');
  v_ig_id text := regexp_replace(btrim(coalesce(p_ig_account_id, '')), '\s+', '', 'g');
  v_fila comun_configuracion.cfg_aria;
  v_page_sec_id uuid;
  v_ig_sec_id uuid;
  v_app_sec_id uuid;
  v_token_url text;
  v_verify_token text;
  v_fb_auto_ia boolean;
  v_ig_auto_ia boolean;
  v_modo_manual boolean;
  v_nuevo_detalle jsonb;
begin
  if v_negocio = '' then
    return jsonb_build_object('ok', false, 'error', 'Negocio inválido.');
  end if;

  if not (
    comun_seguridad.seg_fn_es_admin_negocio(v_negocio)
    or comun_seguridad.seg_fn_es_admin_negocio(upper(v_negocio))
    or comun_seguridad.seg_fn_es_superadmin()
  ) then
    return jsonb_build_object('ok', false, 'error', 'Solo el Administrador o SuperAdmin puede configurar Facebook Messenger e Instagram Direct.');
  end if;

  insert into comun_configuracion.cfg_negocio (cfg_negocio, cfg_nombre_comercial)
  values (v_negocio, initcap(v_negocio))
  on conflict (cfg_negocio) do nothing;

  select * into v_fila
  from comun_configuracion.cfg_aria
  where ari_negocio = v_negocio;

  v_page_sec_id := comun_configuracion.cfg_fn_upsert_vault_secreto(
    v_fila.ari_meta_page_token_secreto_id,
    p_page_access_token,
    'meta_page_access_token_' || v_negocio,
    'Meta Page / System User Access Token (Messenger e Instagram) para ' || v_negocio
  );

  v_ig_sec_id := comun_configuracion.cfg_fn_upsert_vault_secreto(
    v_fila.ari_meta_ig_token_secreto_id,
    p_ig_access_token,
    'meta_ig_access_token_' || v_negocio,
    'Meta Instagram Access Token dedicado (opcional) para ' || v_negocio
  );

  v_app_sec_id := comun_configuracion.cfg_fn_upsert_vault_secreto(
    v_fila.ari_meta_app_secret_secreto_id,
    p_app_secret,
    'meta_app_secret_' || v_negocio,
    'Meta App Secret para validación X-Hub-Signature-256 de ' || v_negocio
  );

  if coalesce(p_fb_habilitado, false) and v_page_sec_id is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'Pega tu Page Access Token (o System User Token) de Meta antes de activar Facebook Messenger.'
    );
  end if;

  if coalesce(p_ig_habilitado, false) and v_page_sec_id is null and v_ig_sec_id is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'Pega tu Page Access Token (o Token de Instagram) antes de activar Instagram Direct.'
    );
  end if;

  v_token_url := case
    when coalesce(p_regenerar_token_url, false)
      or coalesce(nullif(btrim(v_fila.ari_detalle_aria->>'meta_webhook_token'), ''), '') = ''
    then encode(extensions.gen_random_bytes(16), 'hex')
    else btrim(v_fila.ari_detalle_aria->>'meta_webhook_token')
  end;

  v_verify_token := coalesce(
    nullif(btrim(coalesce(p_verify_token, '')), ''),
    nullif(btrim(coalesce(v_fila.ari_detalle_aria->>'meta_webhook_verify_token', '')), ''),
    'eco_meta_' || encode(extensions.gen_random_bytes(12), 'hex')
  );

  v_fb_auto_ia := coalesce(p_fb_auto_ia, not coalesce(p_modo_manual_defecto, true));
  v_ig_auto_ia := coalesce(p_ig_auto_ia, not coalesce(p_modo_manual_defecto, true));
  v_modo_manual := not (v_fb_auto_ia or v_ig_auto_ia);

  v_nuevo_detalle := coalesce(v_fila.ari_detalle_aria, '{}'::jsonb) || jsonb_build_object(
    'meta_fb_habilitado', coalesce(p_fb_habilitado, false),
    'meta_ig_habilitado', coalesce(p_ig_habilitado, false),
    'meta_fb_auto_ia', v_fb_auto_ia,
    'meta_ig_auto_ia', v_ig_auto_ia,
    'meta_modo_manual_defecto', v_modo_manual,
    'meta_page_id', v_page_id,
    'meta_ig_account_id', v_ig_id,
    'meta_webhook_token', v_token_url,
    'meta_webhook_verify_token', v_verify_token
  );

  insert into comun_configuracion.cfg_aria (
    ari_negocio,
    ari_base_url,
    ari_meta_page_token_secreto_id,
    ari_meta_ig_token_secreto_id,
    ari_meta_app_secret_secreto_id,
    ari_detalle_aria,
    ari_actualizado_en
  ) values (
    v_negocio,
    coalesce(v_fila.ari_base_url, 'https://aria.midomo.site'),
    v_page_sec_id,
    v_ig_sec_id,
    v_app_sec_id,
    v_nuevo_detalle,
    now()
  )
  on conflict (ari_negocio) do update set
    ari_meta_page_token_secreto_id = excluded.ari_meta_page_token_secreto_id,
    ari_meta_ig_token_secreto_id = excluded.ari_meta_ig_token_secreto_id,
    ari_meta_app_secret_secreto_id = excluded.ari_meta_app_secret_secreto_id,
    ari_detalle_aria = excluded.ari_detalle_aria,
    ari_actualizado_en = now();

  return jsonb_build_object(
    'ok', true,
    'webhookToken', v_token_url,
    'verifyToken', v_verify_token,
    'fbHabilitado', coalesce(p_fb_habilitado, false),
    'igHabilitado', coalesce(p_ig_habilitado, false),
    'fbAutoIa', v_fb_auto_ia,
    'igAutoIa', v_ig_auto_ia,
    'modoManualDefecto', v_modo_manual,
    'tienePageToken', (v_page_sec_id is not null),
    'tieneIgToken', (v_ig_sec_id is not null),
    'tieneAppSecret', (v_app_sec_id is not null)
  );
end;
$$;

revoke all on function comun_configuracion.cfg_fn_guardar_meta_mensajeria(
  text, boolean, boolean, boolean, text, text, text, text, text, text, boolean, boolean, boolean
) from public, anon;
grant execute on function comun_configuracion.cfg_fn_guardar_meta_mensajeria(
  text, boolean, boolean, boolean, text, text, text, text, text, text, boolean, boolean, boolean
) to authenticated, service_role;

-- 3. Actualizar `com_fn_omnicanal_procesar_webhook_meta` para resolver auto-IA por canal (FB vs IG)
create or replace function comun_comercio.com_fn_omnicanal_procesar_webhook_meta(
  p_token text default null,
  p_firma_sha256 text default null,
  p_cuerpo_raw text default null,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_objeto text := lower(btrim(coalesce(p_payload->>'object', '')));
  v_canal text;
  v_primer_entry_id text := btrim(coalesce(p_payload->'entry'->0->>'id', ''));
  v_aria comun_configuracion.cfg_aria;
  v_negocio text;
  v_app_secret text := null;
  v_firma_limpia text := lower(regexp_replace(btrim(coalesce(p_firma_sha256, '')), '^sha256=', '', 'i'));
  v_hmac text;
  v_page_id text := '';
  v_ig_id text := '';
  v_canal_habilitado boolean := false;
  v_auto_ia_canal boolean := false;
  v_modo_manual boolean := true;
  v_token_api text := null;
  v_page_token text := null;
  v_ig_token text := null;
  v_etq_canal_id uuid := null;
  v_entry jsonb;
  v_ev jsonb;
  v_msg jsonb;
  v_postback jsonb;
  v_referral jsonb;
  v_att jsonb;
  v_att_tipo text;
  v_att_url text;
  v_sender_id text;
  v_recipient_id text;
  v_es_eco boolean;
  v_cliente_ext_id text;
  v_id_ext text;
  v_texto text;
  v_tipo_bd text;
  v_imagen_url text;
  v_audio_url text;
  v_audio_mime text;
  v_doc_url text;
  v_doc_nombre text;
  v_lat numeric;
  v_lng numeric;
  v_clave_hilo text;
  v_nombre_perfil text;
  v_cnv_existente comun_agentes.agc_conversacion;
  v_cnv comun_agentes.agc_conversacion;
  v_msg_ins comun_agentes.agc_mensaje;
  v_pide_humano boolean;
  v_es_despedida_corta boolean;
  v_conteo_despedidas integer;
  v_accion text;
  v_prof_status integer;
  v_prof_content text;
  v_prof_json jsonb;
  v_eventos jsonb := '[]'::jsonb;
  v_comentarios jsonb := '[]'::jsonb;
begin
  if v_objeto = 'instagram' then
    v_canal := 'instagram';
  elsif v_objeto = 'page' then
    v_canal := 'facebook';
  else
    return jsonb_build_object('ok', true, 'accion', 'EVENTO_IGNORADO', 'objeto', v_objeto, 'eventos', '[]'::jsonb, 'comentarios', '[]'::jsonb);
  end if;

  if v_token <> '' then
    select * into v_aria
    from comun_configuracion.cfg_aria a
    where a.ari_eliminado_en is null
      and btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', '')) = v_token
    limit 1;
  elsif v_primer_entry_id <> '' then
    select * into v_aria
    from comun_configuracion.cfg_aria a
    where a.ari_eliminado_en is null
      and (
        btrim(coalesce(a.ari_detalle_aria->>'meta_page_id', '')) = v_primer_entry_id
        or btrim(coalesce(a.ari_detalle_aria->>'meta_ig_account_id', '')) = v_primer_entry_id
      )
    limit 1;
  end if;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'status', 401, 'error', 'Webhook Meta no reconocido para ningún negocio.');
  end if;

  v_negocio := v_aria.ari_negocio;
  v_page_id := btrim(coalesce(v_aria.ari_detalle_aria->>'meta_page_id', ''));
  v_ig_id := btrim(coalesce(v_aria.ari_detalle_aria->>'meta_ig_account_id', ''));
  v_canal_habilitado := case
    when v_canal = 'instagram' then coalesce((v_aria.ari_detalle_aria->>'meta_ig_habilitado')::boolean, false)
    else coalesce((v_aria.ari_detalle_aria->>'meta_fb_habilitado')::boolean, false)
  end;
  v_auto_ia_canal := case
    when v_canal = 'instagram' then coalesce(
      (v_aria.ari_detalle_aria->>'meta_ig_auto_ia')::boolean,
      not coalesce((v_aria.ari_detalle_aria->>'meta_modo_manual_defecto')::boolean, true)
    )
    else coalesce(
      (v_aria.ari_detalle_aria->>'meta_fb_auto_ia')::boolean,
      not coalesce((v_aria.ari_detalle_aria->>'meta_modo_manual_defecto')::boolean, true)
    )
  end;
  v_modo_manual := not v_auto_ia_canal;

  if v_aria.ari_meta_app_secret_secreto_id is not null then
    select d.decrypted_secret into v_app_secret
    from vault.decrypted_secrets d
    where d.id = v_aria.ari_meta_app_secret_secreto_id;

    if v_app_secret is not null and btrim(v_app_secret) <> '' then
      if v_firma_limpia = '' or p_cuerpo_raw is null then
        return jsonb_build_object('ok', false, 'status', 401, 'error', 'Cabecera X-Hub-Signature-256 requerida.');
      end if;
      v_hmac := encode(extensions.hmac(p_cuerpo_raw, btrim(v_app_secret), 'sha256'), 'hex');
      if v_hmac <> v_firma_limpia then
        return jsonb_build_object('ok', false, 'status', 401, 'error', 'Firma X-Hub-Signature-256 inválida.');
      end if;
    end if;
  end if;

  -- A. Procesar comentarios públicos en Posts/Reels si vienen en entry[].changes[]
  v_comentarios := comun_comercio.com_fn_interno_procesar_comentarios_meta(v_aria, v_canal, p_payload);

  -- B. Procesar mensajes directos (entry[].messaging[])
  if v_aria.ari_meta_page_token_secreto_id is not null then
    select d.decrypted_secret into v_page_token
    from vault.decrypted_secrets d where d.id = v_aria.ari_meta_page_token_secreto_id;
  end if;
  if v_aria.ari_meta_ig_token_secreto_id is not null then
    select d.decrypted_secret into v_ig_token
    from vault.decrypted_secrets d where d.id = v_aria.ari_meta_ig_token_secreto_id;
  end if;
  v_token_api := case
    when v_canal = 'instagram' then coalesce(nullif(btrim(v_ig_token), ''), nullif(btrim(v_page_token), ''))
    else nullif(btrim(v_page_token), '')
  end;

  select etq_id into v_etq_canal_id
  from comun_agentes.agc_etiqueta
  where etq_negocio = v_negocio
    and etq_slug = case when v_canal = 'instagram' then 'origen-instagram' else 'origen-facebook' end
    and etq_eliminado_en is null
  limit 1;

  for v_entry in select value from jsonb_array_elements(coalesce(p_payload->'entry', '[]'::jsonb)) loop
    for v_ev in select value from jsonb_array_elements(coalesce(v_entry->'messaging', '[]'::jsonb)) loop
      v_msg := v_ev->'message';
      v_postback := v_ev->'postback';
      v_referral := coalesce(v_ev->'referral', v_postback->'referral', v_msg->'referral');

      if v_msg is null and v_postback is null then
        continue;
      end if;

      if coalesce((v_msg->>'is_deleted')::boolean, false) or coalesce((v_msg->>'is_unsupported')::boolean, false) then
        continue;
      end if;

      v_sender_id := btrim(coalesce(v_ev->'sender'->>'id', ''));
      v_recipient_id := btrim(coalesce(v_ev->'recipient'->>'id', ''));
      if v_sender_id = '' then
        continue;
      end if;

      v_es_eco := (
        coalesce((v_msg->>'is_echo')::boolean, false)
        or (v_page_id <> '' and v_sender_id = v_page_id)
        or (v_ig_id <> '' and v_sender_id = v_ig_id)
      );

      v_cliente_ext_id := case when v_es_eco then v_recipient_id else v_sender_id end;
      if v_cliente_ext_id = '' then
        continue;
      end if;

      v_id_ext := nullif(btrim(coalesce(v_msg->>'mid', v_postback->>'mid', '')), '');
      if v_id_ext is not null and exists (
        select 1 from comun_agentes.agc_mensaje
        where msg_negocio = v_negocio
          and msg_id_externo = v_id_ext
          and msg_eliminado_en is null
      ) then
        continue;
      end if;

      v_texto := '';
      v_tipo_bd := 'TEXTO';
      v_imagen_url := null;
      v_audio_url := null;
      v_audio_mime := null;
      v_doc_url := null;
      v_doc_nombre := null;
      v_lat := null;
      v_lng := null;

      if v_msg is not null then
        v_texto := btrim(coalesce(v_msg->>'text', ''));
        if v_texto = '' and v_msg->'quick_reply' is not null then
          v_texto := btrim(coalesce(v_msg->'quick_reply'->>'payload', ''));
        end if;

        if jsonb_typeof(v_msg->'attachments') = 'array' and jsonb_array_length(v_msg->'attachments') > 0 then
          v_att := v_msg->'attachments'->0;
          v_att_tipo := lower(coalesce(v_att->>'type', ''));
          v_att_url := nullif(btrim(coalesce(v_att->'payload'->>'url', '')), '');

          if v_att_tipo = 'image' then
            v_tipo_bd := 'IMAGEN';
            v_imagen_url := v_att_url;
            if v_texto = '' then
              v_texto := case
                when v_imagen_url is not null then '![Foto enviada por el cliente](' || v_imagen_url || ')'
                else '📷 Imagen recibida por ' || initcap(v_canal)
              end;
            elsif v_imagen_url is not null then
              v_texto := v_texto || E'\n![Foto enviada por el cliente](' || v_imagen_url || ')';
            end if;
          elsif v_att_tipo = 'audio' then
            v_tipo_bd := 'AUDIO';
            v_audio_url := v_att_url;
            v_audio_mime := 'audio/mp4';
            if v_texto = '' then
              v_texto := '🎤 Nota de voz recibida por ' || initcap(v_canal);
            end if;
          elsif v_att_tipo = 'file' then
            v_tipo_bd := 'DOCUMENTO';
            v_doc_url := v_att_url;
            v_doc_nombre := 'archivo-meta';
            if v_texto = '' then
              v_texto := '📄 Documento recibido por ' || initcap(v_canal);
            end if;
          elsif v_att_tipo = 'location' then
            v_tipo_bd := 'UBICACION';
            begin
              v_lat := (v_att->'payload'->'coordinates'->>'lat')::numeric;
              v_lng := (v_att->'payload'->'coordinates'->>'long')::numeric;
            exception when others then
              v_lat := null; v_lng := null;
            end;
            if v_lat is not null and v_lng is not null then
              v_texto := btrim(coalesce(nullif(v_texto, '') || ' ', '') || '📍 Ubicación compartida (https://www.google.com/maps?q=' || v_lat::text || ',' || v_lng::text || ')');
            end if;
          elsif v_att_tipo in ('story_mention', 'share', 'ig_reel', 'video') then
            if v_texto = '' then
              v_texto := case v_att_tipo
                when 'story_mention' then '✨ Mención en historia de Instagram'
                when 'ig_reel' then '🎬 Reel compartido por el cliente'
                when 'video' then '🎬 Video enviado por el cliente'
                else '🔗 Publicación compartida por el cliente'
              end || case when v_att_url is not null then ': ' || v_att_url else '' end;
            end if;
          end if;
        end if;
      elsif v_postback is not null then
        v_texto := btrim(coalesce(nullif(v_postback->>'title', ''), nullif(v_postback->>'payload', ''), 'Botón seleccionado'));
      end if;

      if v_texto = '' then
        continue;
      end if;

      v_clave_hilo := case when v_canal = 'instagram' then 'ig:' else 'fb:' end || v_cliente_ext_id;

      if v_es_eco then
        insert into comun_agentes.agc_conversacion (
          cnv_negocio, cnv_canal, cnv_clave_hilo, cnv_remitente_id, cnv_remitente_nombre,
          cnv_estado_atencion, cnv_ultimo_mensaje_texto, cnv_ultimo_mensaje_origen,
          cnv_ultimo_mensaje_en, cnv_mensajes_humano_conteo
        ) values (
          v_negocio, v_canal, v_clave_hilo, v_cliente_ext_id,
          case when v_canal = 'instagram' then 'Instagram ' else 'Facebook ' end || right(v_cliente_ext_id, 6),
          'EN_ATENCION_ASESORA', left(v_texto, 280), 'ASESORA_HUMANA', now(), 1
        )
        on conflict (cnv_negocio, cnv_canal, cnv_clave_hilo) where cnv_eliminado_en is null
        do update set
          cnv_estado_atencion = 'EN_ATENCION_ASESORA',
          cnv_ultimo_mensaje_texto = left(v_texto, 280),
          cnv_ultimo_mensaje_origen = 'ASESORA_HUMANA',
          cnv_ultimo_mensaje_en = now(),
          cnv_mensajes_humano_conteo = comun_agentes.agc_conversacion.cnv_mensajes_humano_conteo + 1,
          cnv_actualizado_en = now()
        returning * into v_cnv;

        insert into comun_agentes.agc_mensaje (
          msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
          msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
        ) values (
          v_negocio, v_cnv.cnv_id, 'ASESORA_HUMANA',
          case when v_canal = 'instagram' then 'Instagram App Tienda' else 'Facebook Inbox Tienda' end,
          v_texto, v_tipo_bd, v_id_ext, 'ENVIADO',
          jsonb_strip_nulls(jsonb_build_object(
            'canal', v_canal,
            'eco_meta', true,
            'imagen_url', v_imagen_url,
            'audio_url', v_audio_url,
            'audio_mime', v_audio_mime,
            'documento_url', v_doc_url,
            'documento_nombre', v_doc_nombre
          ))
        )
        on conflict (msg_negocio, msg_id_externo) where msg_id_externo is not null and msg_eliminado_en is null
        do nothing
        returning * into v_msg_ins;

        if v_msg_ins.msg_id is not null then
          v_eventos := v_eventos || jsonb_build_array(jsonb_build_object(
            'accion', 'ECO_MOVIL_REGISTRADO',
            'canal', v_canal,
            'conversacionId', v_cnv.cnv_id,
            'claveHilo', v_clave_hilo,
            'mensajeId', v_msg_ins.msg_id,
            'contenido', v_texto,
            'tipoMensaje', v_tipo_bd,
            'imagenUrl', v_imagen_url,
            'audioUrl', v_audio_url,
            'audioMime', v_audio_mime,
            'documentoUrl', v_doc_url,
            'documentoNombre', v_doc_nombre,
            'remitenteNombre', v_cnv.cnv_remitente_nombre,
            'estadoAtencion', v_cnv.cnv_estado_atencion
          ));
        end if;
        continue;
      end if;

      select * into v_cnv_existente
      from comun_agentes.agc_conversacion
      where cnv_negocio = v_negocio
        and cnv_canal = v_canal
        and cnv_clave_hilo = v_clave_hilo
        and cnv_eliminado_en is null
      limit 1;

      v_nombre_perfil := case
        when v_cnv_existente.cnv_id is not null
          and v_cnv_existente.cnv_remitente_nombre not like 'Facebook %'
          and v_cnv_existente.cnv_remitente_nombre not like 'Instagram %'
        then v_cnv_existente.cnv_remitente_nombre
        else null
      end;

      if v_nombre_perfil is null and v_token_api is not null then
        begin
          perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '4');
          perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '3');
          select h.status, h.content into v_prof_status, v_prof_content
          from extensions.http((
            'GET',
            case when v_token_api like 'IG%'
              then 'https://graph.instagram.com/v21.0/' || v_cliente_ext_id || '?fields=name,username'
              else 'https://graph.facebook.com/v21.0/' || v_cliente_ext_id || '?fields=name,first_name,last_name,username'
            end,
            array[extensions.http_header('Authorization', 'Bearer ' || v_token_api)],
            null,
            null
          )::extensions.http_request) as h;

          if v_prof_status >= 200 and v_prof_status < 300 and v_prof_content is not null then
            v_prof_json := v_prof_content::jsonb;
            v_nombre_perfil := coalesce(
              nullif(btrim(coalesce(v_prof_json->>'name', '')), ''),
              nullif(btrim(coalesce(v_prof_json->>'first_name', '') || ' ' || coalesce(v_prof_json->>'last_name', '')), ''),
              case when nullif(btrim(coalesce(v_prof_json->>'username', '')), '') is not null
                then '@' || btrim(v_prof_json->>'username')
                else null
              end
            );
          end if;
        exception when others then
          v_nombre_perfil := null;
        end;
      end if;

      if v_nombre_perfil is null or btrim(v_nombre_perfil) = '' then
        v_nombre_perfil := case when v_canal = 'instagram' then 'Instagram ' else 'Facebook ' end || right(v_cliente_ext_id, 6);
      end if;

      v_pide_humano := (v_texto ~* '(hablar con (un |una )?(asesor|humano|persona|vendedor)|atenci[oó]n humana|reclamo|queja)');

      insert into comun_agentes.agc_conversacion (
        cnv_negocio, cnv_canal, cnv_clave_hilo, cnv_remitente_id, cnv_remitente_nombre,
        cnv_estado_atencion, cnv_motivo_escalamiento, cnv_ultimo_mensaje_texto,
        cnv_ultimo_mensaje_origen, cnv_ultimo_mensaje_en, cnv_no_leidos_asesora,
        cnv_mensajes_cliente_conteo, cnv_ventana_24h_expira_en
      ) values (
        v_negocio, v_canal, v_clave_hilo, v_cliente_ext_id, v_nombre_perfil,
        case
          when v_pide_humano then 'ESCALADO_HUMANO'
          when v_modo_manual or not v_canal_habilitado then 'EN_ATENCION_ASESORA'
          else 'BOT_ACTIVO'
        end,
        case when v_pide_humano then 'Solicitud directa de atención humana en ' || initcap(v_canal) else null end,
        left(v_texto, 280), 'CLIENTE', now(), 1, 1, now() + interval '24 hours'
      )
      on conflict (cnv_negocio, cnv_canal, cnv_clave_hilo) where cnv_eliminado_en is null
      do update set
        cnv_remitente_nombre = case
          when comun_agentes.agc_conversacion.cnv_remitente_nombre like 'Facebook %'
            or comun_agentes.agc_conversacion.cnv_remitente_nombre like 'Instagram %'
          then excluded.cnv_remitente_nombre
          else comun_agentes.agc_conversacion.cnv_remitente_nombre
        end,
        cnv_estado_atencion = case
          when v_pide_humano then 'ESCALADO_HUMANO'
          when comun_agentes.agc_conversacion.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
            case
              -- Si el hilo entró previamente en modo manual por defecto sin intervención humana ni asignación,
              -- y el canal ahora tiene auto-IA activa, promoverlo automáticamente a BOT_ACTIVO
              when not v_modo_manual
                and v_canal_habilitado
                and not coalesce(comun_agentes.agc_conversacion.cnv_ia_bloqueada_permanente, false)
                and comun_agentes.agc_conversacion.cnv_asesora_asignada_id is null
                and coalesce(comun_agentes.agc_conversacion.cnv_mensajes_humano_conteo, 0) = 0
                and coalesce(comun_agentes.agc_conversacion.cnv_mensajes_ia_conteo, 0) = 0
              then 'BOT_ACTIVO'
              else 'EN_ATENCION_ASESORA'
            end
          when comun_agentes.agc_conversacion.cnv_estado_atencion = 'CERRADO' then
            case when v_modo_manual or not v_canal_habilitado then 'EN_ATENCION_ASESORA' else 'BOT_ACTIVO' end
          else comun_agentes.agc_conversacion.cnv_estado_atencion
        end,
        cnv_motivo_escalamiento = case
          when v_pide_humano then 'Solicitud directa de atención humana en ' || initcap(v_canal)
          else comun_agentes.agc_conversacion.cnv_motivo_escalamiento
        end,
        cnv_ultimo_mensaje_texto = left(v_texto, 280),
        cnv_ultimo_mensaje_origen = 'CLIENTE',
        cnv_ultimo_mensaje_en = now(),
        cnv_no_leidos_asesora = comun_agentes.agc_conversacion.cnv_no_leidos_asesora + 1,
        cnv_mensajes_cliente_conteo = comun_agentes.agc_conversacion.cnv_mensajes_cliente_conteo + 1,
        cnv_ventana_24h_expira_en = now() + interval '24 hours',
        cnv_actualizado_en = now()
      returning * into v_cnv;

      if v_etq_canal_id is not null then
        insert into comun_agentes.agc_conversacion_etiqueta (cet_negocio, cet_conversacion_id, cet_etiqueta_id)
        values (v_negocio, v_cnv.cnv_id, v_etq_canal_id)
        on conflict (cet_conversacion_id, cet_etiqueta_id) do update set cet_eliminado_en = null;
      end if;

      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
        msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
      ) values (
        v_negocio, v_cnv.cnv_id, 'CLIENTE', v_cnv.cnv_remitente_nombre,
        v_texto, v_tipo_bd, v_id_ext, 'ENTREGADO',
        jsonb_strip_nulls(jsonb_build_object(
          'canal', v_canal,
          'imagen_url', v_imagen_url,
          'audio_url', v_audio_url,
          'audio_mime', v_audio_mime,
          'documento_url', v_doc_url,
          'documento_nombre', v_doc_nombre,
          'latitud', v_lat,
          'longitud', v_lng,
          'referral_meta', v_referral
        ))
      )
      on conflict (msg_negocio, msg_id_externo) where msg_id_externo is not null and msg_eliminado_en is null
      do nothing
      returning * into v_msg_ins;

      if v_msg_ins.msg_id is null then
        continue;
      end if;

      if not v_canal_habilitado then
        v_accion := 'CANAL_SOLO_MONITOREO';
      elsif v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
        v_accion := 'SILENCIADO_HUMANO';
      elsif v_cnv.cnv_estado_atencion = 'ESCALADO_HUMANO' then
        v_accion := 'ESCALADO_HUMANO';
      elsif v_cnv.cnv_estado_atencion <> 'BOT_ACTIVO' then
        v_accion := 'SILENCIADO_HUMANO';
      else
        v_es_despedida_corta := (
          v_tipo_bd = 'TEXTO'
          and char_length(v_texto) <= 160
          and v_texto ~* '(hasta luego|hasta pronto|que tengas un (buen|excelente) d[ií]a|quedo a la orden|buena tarde)'
          and v_texto !~* '(\?|precio|cu[aá]nto|ramo|arreglo|flores|pedido|enviar|comprar|direcci[oó]n)'
        );
        v_accion := 'INVOCAR_ARIA';
        if v_es_despedida_corta then
          select count(*) into v_conteo_despedidas
          from comun_agentes.agc_mensaje m
          where m.msg_conversacion_id = v_cnv.cnv_id
            and m.msg_origen = 'BOT_ARIA'
            and m.msg_creado_en >= now() - interval '5 minutes'
            and m.msg_contenido ~* '(hasta luego|hasta pronto|excelente d[ií]a|buena tarde)';
          if v_conteo_despedidas >= 1 then
            v_accion := 'CORTE_BUCLE_DESPEDIDA';
          end if;
        end if;
      end if;

      v_eventos := v_eventos || jsonb_build_array(jsonb_build_object(
        'accion', v_accion,
        'canal', v_canal,
        'conversacionId', v_cnv.cnv_id,
        'claveHilo', v_clave_hilo,
        'mensajeId', v_msg_ins.msg_id,
        'contenido', v_texto,
        'tipoMensaje', v_tipo_bd,
        'imagenUrl', v_imagen_url,
        'audioUrl', v_audio_url,
        'audioMime', v_audio_mime,
        'documentoUrl', v_doc_url,
        'documentoNombre', v_doc_nombre,
        'latitud', v_lat,
        'longitud', v_lng,
        'referralMeta', v_referral,
        'remitenteId', v_cliente_ext_id,
        'remitenteNombre', v_cnv.cnv_remitente_nombre,
        'estadoAtencion', v_cnv.cnv_estado_atencion
      ));
    end loop;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'negocio', v_negocio,
    'canal', v_canal,
    'tokenWebhook', coalesce(nullif(btrim(v_aria.ari_detalle_aria->>'meta_webhook_token'), ''), v_token),
    'eventos', v_eventos,
    'comentarios', v_comentarios
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_procesar_webhook_meta(text, text, text, jsonb) from public;
grant execute on function comun_comercio.com_fn_omnicanal_procesar_webhook_meta(text, text, text, jsonb) to anon, authenticated, service_role;

-- 4. Actualizar `com_fn_omnicanal_responder_meta_con_aria` con silencio total ante
--    `[SIN_RESPUESTA_HUMANO: <motivo>]` o `[ESCALAR_HUMANO]` vacío (alerta humana sin responder al cliente)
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
  v_run_id text;
  v_escala boolean := false;
  v_es_sin_respuesta boolean := false;
  v_motivo_sin_resp text := null;
  v_tipo_alerta text := 'ESCALADO_IA';
  v_motivo_alerta text := '';
  v_envio_meta jsonb;
  v_tiene_img boolean := false;
  v_msg_bot comun_agentes.agc_mensaje;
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
    'prompt', left(btrim(coalesce(p_prompt, '')), 6500),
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

  -- Doble verificación por si una asesora pausó la IA mientras ARIA generaba la respuesta
  select * into v_cnv from comun_agentes.agc_conversacion where cnv_id = p_conversacion_id;
  if v_cnv.cnv_estado_atencion <> 'BOT_ACTIVO' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  -- Detectar silencio obligatorio por publicidad / contenido no claro / fuera de tema
  v_es_sin_respuesta := (v_respuesta ~* '\[\s*SIN_RESPUESTA_HUMANO\b');
  if v_es_sin_respuesta then
    v_motivo_sin_resp := nullif(btrim(coalesce(substring(v_respuesta from '\[\s*SIN_RESPUESTA_HUMANO\s*:\s*([^\]]+)\]'), '')), '');
  end if;

  v_escala := (v_respuesta ~* '(te comunico ahora mismo con una de nuestras asesoras|transferir con una asesora|\[ESCALAR_HUMANO\])');
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[(?:ESCALAR_HUMANO|SIN_RESPUESTA_HUMANO(?:\s*:[^\]]*)?)\]', '', 'gi'));

  if v_es_sin_respuesta or (v_escala and v_respuesta = '') then
    v_tipo_alerta := case when v_es_sin_respuesta then 'CONTENIDO_NO_RELACIONADO' else 'ESCALADO_IA' end;
    v_motivo_alerta := coalesce(
      v_motivo_sin_resp,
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

revoke all on function comun_comercio.com_fn_omnicanal_responder_meta_con_aria(text, uuid, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_responder_meta_con_aria(text, uuid, text, text) to anon, authenticated, service_role;

-- 5. Blindar también `com_fn_omnicanal_responder_whatsapp_con_aria` para `[SIN_RESPUESTA_HUMANO: <motivo>]`
--    (silencio total + alerta humana sin enviar respuesta al remitente)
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

  v_ya_pagado := upper(btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'estadoCobro', ''))) = 'PAGADO';
  v_url_tarjeta_real := btrim(coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta'->>'urlTarjetaVirtual', ''));

  v_es_sin_respuesta := (v_respuesta ~* '\[\s*SIN_RESPUESTA_HUMANO\b');
  if v_es_sin_respuesta then
    v_motivo_sin_resp := nullif(btrim(coalesce(substring(v_respuesta from '\[\s*SIN_RESPUESTA_HUMANO\s*:\s*([^\]]+)\]'), '')), '');
  end if;

  v_escala := (v_respuesta ~* '(te comunico ahora mismo con una de nuestras asesoras|transferir con una asesora|\[ESCALAR_HUMANO\])');
  v_respuesta := btrim(regexp_replace(v_respuesta, '\[(?:ESCALAR_HUMANO|SIN_RESPUESTA_HUMANO(?:\s*:[^\]]*)?)\]', '', 'gi'));

  if v_es_sin_respuesta or (v_escala and v_respuesta = '') then
    v_tipo_alerta_dup := case when v_es_sin_respuesta then 'CONTENIDO_NO_RELACIONADO' else 'ESCALADO_IA' end;
    v_motivo_dup := coalesce(
      v_motivo_sin_resp,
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

  -- Blindaje A: Si el pedido YA está PAGADO, nunca permitir botones ni preguntas de cobro
  -- y reemplazar cualquier link `/tarjeta-ejemplo/...` por el link editable real `/tarjeta-editar/<token>` si existe.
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

  -- Regla 1: Nunca incluir URL individual por cada producto (`/producto/...`)
  v_respuesta := regexp_replace(v_respuesta, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := regexp_replace(v_respuesta, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi');
  v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'));

  -- Blindaje B: Si ARIA envió opciones de catálogo (2+ fotos Markdown) con link `/?buscar=`:
  -- 1) Quitar botones de fecha/horario y texto "No manejamos horarios fijos" colados debajo del catálogo
  -- 2) Garantizar `&wref=WA-...` en el enlace de la tienda si ARIA lo omitió
  select coalesce(array_agg(distinct m[1]), array[]::text[])
  into v_imgs_nuevas
  from regexp_matches(v_respuesta, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

  if coalesce(array_length(v_imgs_nuevas, 1), 0) >= 2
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
