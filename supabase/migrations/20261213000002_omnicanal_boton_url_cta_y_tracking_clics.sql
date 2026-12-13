-- =============================================================================
-- Migración: 20261213000002_omnicanal_boton_url_cta_y_tracking_clics.sql
-- Propósito:
--   1. Tablas de tracking y auditoría de enlaces CTA URL y uso de respuestas rápidas:
--      - comun_agentes.agc_enlace_rastreable (enr_)
--      - comun_agentes.agc_enlace_clic (ecl_)
--      - comun_agentes.agc_respuesta_rapida_uso (rru_)
--   2. Convertir los 164 álbumes de Tinkay en agc_respuesta_rapida para usar
--      botón interactivo nativo ('Ver ejemplos' + enlace en rrp_detalle_respuesta).
--   3. Soportar botones WhatsApp `interactive.type = 'cta_url'` (estilo ManyChat)
--      en `com_fn_interno_despachar_whatsapp_ycloud_linea` con fallback automático.
--   4. Actualizar RPCs de respuestas rápidas, tablero y envío de asesor, y crear
--      RPCs de tracking de clics (`/r/[codigo]`) y estadísticas de uso/CTR.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tablas en esquema comun_agentes (nomenclatura 3 letras + RLS + auditoría)
-- -----------------------------------------------------------------------------

create table if not exists comun_agentes.agc_enlace_rastreable (
  enr_id uuid primary key default gen_random_uuid(),
  enr_secuencial bigint generated always as identity,
  enr_codigo text not null unique,
  enr_negocio text not null,
  enr_respuesta_rapida_id uuid references comun_agentes.agc_respuesta_rapida(rrp_id),
  enr_conversacion_id uuid references comun_agentes.agc_conversacion(cnv_id),
  enr_mensaje_id uuid references comun_agentes.agc_mensaje(msg_id),
  enr_autor_usuario_id uuid references comun_seguridad.seg_usuario(usu_id),
  enr_titulo text not null,
  enr_boton_texto text not null,
  enr_url_destino text not null,
  enr_clics_conteo integer not null default 0,
  enr_primer_clic_en timestamptz,
  enr_ultimo_clic_en timestamptz,
  enr_detalle_enlace jsonb not null default '{}'::jsonb,
  enr_creado_en timestamptz not null default now(),
  enr_actualizado_en timestamptz not null default now(),
  enr_eliminado_en timestamptz
);

create index if not exists idx_agc_enlace_rastreable_negocio_fecha
  on comun_agentes.agc_enlace_rastreable (enr_negocio, enr_creado_en desc)
  where enr_eliminado_en is null;

create index if not exists idx_agc_enlace_rastreable_rrp
  on comun_agentes.agc_enlace_rastreable (enr_respuesta_rapida_id)
  where enr_eliminado_en is null;

create index if not exists idx_agc_enlace_rastreable_cnv
  on comun_agentes.agc_enlace_rastreable (enr_conversacion_id)
  where enr_eliminado_en is null;

alter table comun_agentes.agc_enlace_rastreable enable row level security;

drop policy if exists agc_enlace_rastreable_equipo on comun_agentes.agc_enlace_rastreable;
create policy agc_enlace_rastreable_equipo on comun_agentes.agc_enlace_rastreable
  for select
  using (comun_seguridad.seg_fn_es_equipo_ventas_negocio(enr_negocio));

drop trigger if exists trg_auditoria_agc_enlace_rastreable on comun_agentes.agc_enlace_rastreable;
create trigger trg_auditoria_agc_enlace_rastreable
  after insert or update or delete on comun_agentes.agc_enlace_rastreable
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

grant select on comun_agentes.agc_enlace_rastreable to authenticated;
grant all on comun_agentes.agc_enlace_rastreable to service_role;


create table if not exists comun_agentes.agc_enlace_clic (
  ecl_id uuid primary key default gen_random_uuid(),
  ecl_secuencial bigint generated always as identity,
  ecl_enlace_id uuid not null references comun_agentes.agc_enlace_rastreable(enr_id),
  ecl_negocio text not null,
  ecl_respuesta_rapida_id uuid references comun_agentes.agc_respuesta_rapida(rrp_id),
  ecl_conversacion_id uuid references comun_agentes.agc_conversacion(cnv_id),
  ecl_es_bot boolean not null default false,
  ecl_user_agent text,
  ecl_referer text,
  ecl_detalle_clic jsonb not null default '{}'::jsonb,
  ecl_creado_en timestamptz not null default now(),
  ecl_actualizado_en timestamptz not null default now(),
  ecl_eliminado_en timestamptz
);

create index if not exists idx_agc_enlace_clic_negocio_fecha
  on comun_agentes.agc_enlace_clic (ecl_negocio, ecl_creado_en desc)
  where ecl_eliminado_en is null;

create index if not exists idx_agc_enlace_clic_rrp_fecha
  on comun_agentes.agc_enlace_clic (ecl_respuesta_rapida_id, ecl_creado_en desc)
  where ecl_eliminado_en is null;

create index if not exists idx_agc_enlace_clic_cnv_fecha
  on comun_agentes.agc_enlace_clic (ecl_conversacion_id, ecl_creado_en desc)
  where ecl_eliminado_en is null;

alter table comun_agentes.agc_enlace_clic enable row level security;

drop policy if exists agc_enlace_clic_equipo on comun_agentes.agc_enlace_clic;
create policy agc_enlace_clic_equipo on comun_agentes.agc_enlace_clic
  for select
  using (comun_seguridad.seg_fn_es_equipo_ventas_negocio(ecl_negocio));

drop trigger if exists trg_auditoria_agc_enlace_clic on comun_agentes.agc_enlace_clic;
create trigger trg_auditoria_agc_enlace_clic
  after insert or update or delete on comun_agentes.agc_enlace_clic
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

grant select on comun_agentes.agc_enlace_clic to authenticated;
grant all on comun_agentes.agc_enlace_clic to service_role;


create table if not exists comun_agentes.agc_respuesta_rapida_uso (
  rru_id uuid primary key default gen_random_uuid(),
  rru_secuencial bigint generated always as identity,
  rru_negocio text not null,
  rru_respuesta_rapida_id uuid not null references comun_agentes.agc_respuesta_rapida(rrp_id),
  rru_conversacion_id uuid references comun_agentes.agc_conversacion(cnv_id),
  rru_mensaje_id uuid references comun_agentes.agc_mensaje(msg_id),
  rru_usuario_id uuid references comun_seguridad.seg_usuario(usu_id),
  rru_atajo text not null,
  rru_titulo text not null,
  rru_categoria text not null,
  rru_detalle_uso jsonb not null default '{}'::jsonb,
  rru_creado_en timestamptz not null default now(),
  rru_actualizado_en timestamptz not null default now(),
  rru_eliminado_en timestamptz
);

create index if not exists idx_agc_respuesta_rapida_uso_negocio_fecha
  on comun_agentes.agc_respuesta_rapida_uso (rru_negocio, rru_creado_en desc)
  where rru_eliminado_en is null;

create index if not exists idx_agc_respuesta_rapida_uso_rrp_fecha
  on comun_agentes.agc_respuesta_rapida_uso (rru_respuesta_rapida_id, rru_creado_en desc)
  where rru_eliminado_en is null;

alter table comun_agentes.agc_respuesta_rapida_uso enable row level security;

drop policy if exists agc_respuesta_rapida_uso_equipo on comun_agentes.agc_respuesta_rapida_uso;
create policy agc_respuesta_rapida_uso_equipo on comun_agentes.agc_respuesta_rapida_uso
  for select
  using (comun_seguridad.seg_fn_es_equipo_ventas_negocio(rru_negocio));

drop trigger if exists trg_auditoria_agc_respuesta_rapida_uso on comun_agentes.agc_respuesta_rapida_uso;
create trigger trg_auditoria_agc_respuesta_rapida_uso
  after insert or update or delete on comun_agentes.agc_respuesta_rapida_uso
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

grant select on comun_agentes.agc_respuesta_rapida_uso to authenticated;
grant all on comun_agentes.agc_respuesta_rapida_uso to service_role;


-- -----------------------------------------------------------------------------
-- 2. Actualizar los 164 álbumes de Tinkay a formato botón interactivo CTA URL
-- -----------------------------------------------------------------------------

update comun_agentes.agc_respuesta_rapida
   set rrp_contenido = 'Le comparto algunos ejemplos de ' || rrp_titulo || ' 👇',
       rrp_detalle_respuesta = coalesce(rrp_detalle_respuesta, '{}'::jsonb) || jsonb_build_object(
         'boton_texto', 'Ver ejemplos',
         'boton_url', coalesce(
           nullif(btrim(rrp_detalle_respuesta->>'boton_url'), ''),
           nullif(btrim(rrp_detalle_respuesta->>'album_url'), ''),
           substring(rrp_contenido from 'https?://[^\s]+')
         )
       ),
       rrp_actualizado_en = now()
 where rrp_negocio = 'tinkay'
   and rrp_categoria = 'Álbumes'
   and rrp_eliminado_en is null
   and coalesce(
     nullif(btrim(rrp_detalle_respuesta->>'boton_url'), ''),
     nullif(btrim(rrp_detalle_respuesta->>'album_url'), ''),
     substring(rrp_contenido from 'https?://[^\s]+')
   ) ~* '^https?://';


-- -----------------------------------------------------------------------------
-- 3. Despacho YCloud con soporte nativo para botón URL interactivo (`cta_url`)
-- -----------------------------------------------------------------------------

create or replace function comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
  p_negocio text,
  p_destino text,
  p_texto text,
  p_imagen_url text default null,
  p_documento_url text default null,
  p_documento_nombre text default null,
  p_linea_whatsapp_id uuid default null,
  p_modo_humano boolean default false,
  p_inbound_message_id text default null,
  p_tiempo_transcurrido_seg numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_api_key text;
  v_emisor text;
  v_linea comun_agentes.agc_linea_whatsapp;
  v_destino_e164 text := comun_agentes.agc_fn_normalizar_telefono_e164(p_destino);
  v_img_url text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_doc_url text := nullif(btrim(coalesce(p_documento_url, '')), '');
  v_doc_nombre text := coalesce(nullif(btrim(coalesce(p_documento_nombre, '')), ''), 'documento.pdf');
  v_texto_limpio text := btrim(coalesce(p_texto, ''));
  v_cta_match text[];
  v_cta_texto text := null;
  v_cta_url text := null;
  v_texto_sin_botones text;
  v_botones_raw text;
  v_botones_arr jsonb := '[]'::jsonb;
  v_btn_txt text;
  v_btn_idx integer := 0;
  v_letra_btn text;
  v_match_label text[];
  v_label_resuelto text;
  v_imgs_encontradas text[];
  v_partes text[];
  v_total_imgs integer := 0;
  v_idx integer;
  v_caption_parte text;
  v_texto_intro text;
  v_texto_cierre text := '';
  v_parrafos text[];
  v_lineas text[];
  v_ultimo_parrafo text;
  v_patron_cierre constant text := '(tinkay\.net|tinkay-web\.vercel\.app|ver m[aá]s|m[aá]s opciones|cat[aá]logo|visitar nuestra web|quedo pendiente|quedo atent[oa]|cualquier consulta|cualquier duda|a las [oó]rdenes|le comparto|te comparto|aqu[ií] puede ver|¿cu[aá]l|¿le gustar[ií]a|¿te gustar[ií]a|¿le interesa|¿te interesa|¿desea|¿para cu[aá]ndo|¿algun[oa])';
  v_ya_envio_alguno boolean := false;
  v_cuerpo jsonb;
  v_status integer;
  v_content text;
  v_json jsonb;
  v_json_step jsonb;
  v_step_wamid text;
  v_mensajes_enviados jsonb := '[]'::jsonb;
  v_imgs_enviadas_urls jsonb := '[]'::jsonb;
  v_precio_match text[];
  v_precio_num text;
  v_precio_etq text;
  v_prod_nombre text;
  v_btn_prod_id text;
  v_btn_prod_titulo text;
  v_es_tarjeta_producto boolean := false;
  v_img_tarjeta_final text;
  v_img_variante text;
  v_objetivo_seg numeric := 0;
  v_espera_restante numeric := 0;
  v_pausa_entre_mensajes constant numeric := 3.2;
begin
  if v_destino_e164 = '' then
    return jsonb_build_object('ok', false, 'error', 'Número de WhatsApp destino vacío o inválido.');
  end if;

  if p_linea_whatsapp_id is not null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_id = p_linea_whatsapp_id
      and lwa_negocio = v_negocio
      and lwa_eliminado_en is null;
  else
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_negocio = v_negocio
      and lwa_es_principal = true
      and lwa_eliminado_en is null
    limit 1;
  end if;

  if v_linea.lwa_id is not null then
    v_emisor := v_linea.lwa_numero_e164;
    if v_linea.lwa_ycloud_api_secreto_id is not null then
      select d.decrypted_secret into v_api_key
      from vault.decrypted_secrets d
      where d.id = v_linea.lwa_ycloud_api_secreto_id;
    end if;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' or v_emisor is null or btrim(v_emisor) = '' then
    select
      coalesce(nullif(btrim(v_api_key), ''), d.decrypted_secret),
      coalesce(nullif(btrim(v_emisor), ''), nullif(btrim(a.ari_detalle_aria->>'ycloud_numero_emisor'), ''), '+593996438873')
    into v_api_key, v_emisor
    from comun_configuracion.cfg_aria a
    left join vault.decrypted_secrets d on d.id = a.ari_ycloud_api_secreto_id
    where a.ari_negocio = v_negocio
      and a.ari_eliminado_en is null
    limit 1;
  end if;

  if v_api_key is null or btrim(v_api_key) = '' then
    return jsonb_build_object(
      'ok', false,
      'error', 'Falta configurar la API Key de YCloud en /panel/aria para despachar mensajes a WhatsApp.'
    );
  end if;

  v_emisor := comun_agentes.agc_fn_normalizar_telefono_e164(v_emisor);

  -- 0. Extraer botón interactivo de URL `[BOTON_URL: Texto | https://...]`
  v_cta_match := regexp_match(
    v_texto_limpio,
    '\[\s*BOTON_URL\s*:\s*([^|\]]+?)\s*\|\s*(https?://[^\]]+?)\s*\]',
    'i'
  );
  if v_cta_match is not null then
    v_cta_texto := left(coalesce(nullif(btrim(v_cta_match[1]), ''), 'Ver enlace'), 20);
    v_cta_url := btrim(v_cta_match[2]);
    v_texto_limpio := btrim(
      regexp_replace(
        v_texto_limpio,
        '\[\s*BOTON_URL\s*:\s*[^|\]]+\|\s*https?://[^\]]+\]',
        '',
        'gi'
      )
    );
  end if;

  -- 1. Extraer botones interactivos `[BOTONES: Opción 1 | Opción 2 | Opción 3]`
  v_botones_raw := substring(v_texto_limpio from '\[\s*BOTONES\s*:\s*([^\]]+)\]');
  if v_botones_raw is not null and btrim(v_botones_raw) <> '' then
    v_texto_sin_botones := btrim(regexp_replace(v_texto_limpio, '\[\s*BOTONES\s*:\s*[^\]]+\]', '', 'gi'));

    for v_btn_txt in
      select btrim(x) from unnest(string_to_array(v_botones_raw, '|')) as x
    loop
      if v_btn_txt <> '' and v_btn_idx < 3 then
        v_btn_idx := v_btn_idx + 1;
        v_label_resuelto := v_btn_txt;

        v_letra_btn := upper(substring(v_btn_txt from '^(?:[Rr]ango|[Oo]pci[oó]n)\s*([ABCabc])$'));
        if v_letra_btn is not null and v_letra_btn <> '' then
          v_match_label := regexp_match(v_texto_sin_botones, '^\s*' || v_letra_btn || '\)\s*([^\r\n]+)', 'ni');
          if v_match_label is not null and btrim(coalesce(v_match_label[1], '')) <> '' then
            v_label_resuelto := btrim(v_match_label[1]);
          elsif v_btn_txt ~* '^rango\s*[abc]$' then
            v_label_resuelto := case v_letra_btn
              when 'A' then '9:00am a 1:00pm'
              when 'B' then '1:00pm a 5:00pm'
              when 'C' then '5:00pm a 8:00pm'
              else v_btn_txt
            end;
          end if;
        end if;

        v_botones_arr := v_botones_arr || jsonb_build_array(
          jsonb_build_object(
            'type', 'reply',
            'reply', jsonb_build_object(
              'id', 'btn_' || v_btn_idx::text,
              'title', left(v_label_resuelto, 20)
            )
          )
        );
      end if;
    end loop;

    if jsonb_array_length(v_botones_arr) > 0 and v_texto_sin_botones ~* '(^|\n)\s*[A-Ca-c]\)\s*[^\r\n]+' then
      v_texto_sin_botones := regexp_replace(
        v_texto_sin_botones,
        '^\s*(?:puede\s+elegir|opciones(?:\s+disponibles)?|elija\s+una\s+opci[oó]n)\s*:?\s*\r?\n?',
        '',
        'gni'
      );
      v_texto_sin_botones := regexp_replace(
        v_texto_sin_botones,
        '^\s*[A-Ca-c]\)\s*[^\r\n]*\r?\n?',
        '',
        'gni'
      );
      v_texto_sin_botones := btrim(regexp_replace(v_texto_sin_botones, '(\r?\n){2,}', E'\n', 'g'));
    end if;

    v_texto_limpio := btrim(regexp_replace(v_texto_sin_botones, '(\r?\n){3,}', E'\n\n', 'g'));
  end if;

  perform pg_catalog.set_config('statement_timeout', '55000', true);
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '25');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT', '8');

  if coalesce(p_modo_humano, false) then
    v_objetivo_seg := least(10.0, greatest(5.0, 5.0 + (char_length(v_texto_limpio)::numeric / 65.0)));
    v_espera_restante := greatest(0.0, v_objetivo_seg - greatest(0.0, coalesce(p_tiempo_transcurrido_seg, 0)));
    if v_espera_restante >= 0.5 then
      perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
        v_negocio,
        p_inbound_message_id,
        p_linea_whatsapp_id
      );
      perform pg_sleep(v_espera_restante::double precision);
    end if;
  end if;

  if v_img_url is null and v_doc_url is null then
    select coalesce(array_agg(m[1]), array[]::text[])
    into v_imgs_encontradas
    from regexp_matches(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)', 'g') as m;

    if coalesce(array_length(v_imgs_encontradas, 1), 0) >= 2 then
      v_total_imgs := least(array_length(v_imgs_encontradas, 1), 3);
      v_partes := regexp_split_to_array(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)\s]+\s*\)');

      v_texto_intro := btrim(coalesce(v_partes[1], ''));
      v_texto_intro := btrim(regexp_replace(v_texto_intro, '(\r?\n|\s)+(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));
      v_texto_intro := btrim(regexp_replace(v_texto_intro, '^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));

      if v_texto_intro <> '' then
        v_cuerpo := jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'text',
          'text', jsonb_build_object(
            'body', left(v_texto_intro, 4000),
            'preview_url', false
          )
        );
        begin
          select h.status, h.content
          into v_status, v_content
          from extensions.http((
            'POST',
            'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
            array[extensions.http_header('X-API-Key', v_api_key)],
            'application/json',
            v_cuerpo::text
          )::extensions.http_request) as h;
          v_ya_envio_alguno := true;
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'texto', left(btrim(v_texto_intro), 260)
                ))
              );
            end if;
          exception when others then
            null;
          end;
        exception when others then
          null;
        end;
      end if;

      for v_idx in 1..v_total_imgs loop
        if v_ya_envio_alguno and coalesce(p_modo_humano, false) then
          perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
            v_negocio,
            p_inbound_message_id,
            p_linea_whatsapp_id
          );
          perform pg_sleep(v_pausa_entre_mensajes::double precision);
        end if;

        v_caption_parte := btrim(coalesce(v_partes[v_idx + 1], ''));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '\[[^\]]*\]\(\s*https?://[^\s)]*/producto/[^\s)]*\)', '', 'gi'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(?:ver\s+(?:aqu[ií]|producto|m[aá]s)|link|enlace)\s*:?\s*https?://[^\s)]*/producto/[^\s)]*', '', 'gi'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, 'https?://[^\s)]*/producto/[^\s)]*', '', 'gi'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(\r?\n|\s)+(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2})\s*\r?\n+', '', 'g'));
        v_caption_parte := btrim(regexp_replace(v_caption_parte, '(\r?\n){3,}', E'\n\n', 'g'));

        if v_idx = v_total_imgs then
          v_parrafos := regexp_split_to_array(v_caption_parte, '\r?\n\s*\r?\n');
          while coalesce(array_length(v_parrafos, 1), 0) >= 2 loop
            v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
            if v_ultimo_parrafo = ''
              or v_ultimo_parrafo ~* v_patron_cierre
              or (
                v_parrafos[1] ~ '\$\s*\d+'
                and v_ultimo_parrafo !~ '\$\s*\d+'
              )
            then
              if v_ultimo_parrafo <> '' then
                v_texto_cierre := case
                  when v_texto_cierre = '' then v_ultimo_parrafo
                  else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
                end;
              end if;
              v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
            else
              exit;
            end if;
          end loop;
          v_caption_parte := btrim(array_to_string(v_parrafos, E'\n\n'));

          v_lineas := regexp_split_to_array(v_caption_parte, '\r?\n');
          while coalesce(array_length(v_lineas, 1), 0) >= 2 loop
            v_ultimo_parrafo := btrim(v_lineas[array_length(v_lineas, 1)]);
            if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
              if v_ultimo_parrafo <> '' then
                v_texto_cierre := case
                  when v_texto_cierre = '' then v_ultimo_parrafo
                  else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
                end;
              end if;
              v_lineas := v_lineas[1:(array_length(v_lineas, 1) - 1)];
            else
              exit;
            end if;
          end loop;
          v_caption_parte := btrim(array_to_string(v_lineas, E'\n'));
        end if;

        v_precio_match := regexp_match(v_caption_parte, '\$\s*(\d+(?:[.,]\d{1,2})?)');
        v_es_tarjeta_producto := (
          v_precio_match is not null
          and v_caption_parte <> ''
          and v_caption_parte !~* '(deuna|transferencia|cuenta corriente|cuenta de ahorros|pichincha|guayaquil|produbanco|comprobante|link de pago)'
          and v_imgs_encontradas[v_idx] !~* '(deuna|qr)'
        );
        v_btn_prod_id := null;
        v_btn_prod_titulo := null;
        v_img_tarjeta_final := v_imgs_encontradas[v_idx];

        if v_es_tarjeta_producto then
          v_precio_num := replace(v_precio_match[1], ',', '.');
          v_precio_etq := regexp_replace(v_precio_num, '\.00$', '');
          v_prod_nombre := btrim(regexp_replace(
            regexp_replace(split_part(v_caption_parte, '$', 1), '[\r\n]+', ' ', 'g'),
            '[*,—–\-:;\s]+$', '', 'g'
          ));
          v_prod_nombre := btrim(regexp_replace(v_prod_nombre, '\*', '', 'g'));
          v_prod_nombre := left(coalesce(nullif(v_prod_nombre, ''), 'Arreglo Floral'), 110);
          v_btn_prod_id := left('sel_prod::' || v_prod_nombre || '::' || v_precio_num, 200);
          v_btn_prod_titulo := left('👆Comprar $' || v_precio_etq, 20);

          v_img_variante := null;
          begin
            select nullif(btrim(coalesce(v.var_detalle_variante->>'portada_url', '')), '')
            into v_img_variante
            from comun_comercio.com_variante v
            join comun_comercio.com_producto p on p.pro_id = v.var_producto_id
            where p.pro_negocio = v_negocio
              and p.pro_activo = true
              and p.pro_eliminado_en is null
              and v.var_activo = true
              and v.var_eliminado_en is null
              and coalesce(v.var_detalle_variante->>'portada_url', '') ~* '^https?://'
              and (
                lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))
                or (
                  abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) < 0.50
                  and (
                    lower(btrim(v.var_nombre)) like '%' || lower(btrim(v_prod_nombre)) || '%'
                    or lower(btrim(v_prod_nombre)) like '%' || lower(btrim(v.var_nombre)) || '%'
                  )
                )
              )
            order by
              (lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))) desc,
              abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) asc
            limit 1;
          exception when others then
            v_img_variante := null;
          end;
          if v_img_variante is not null then
            v_img_tarjeta_final := v_img_variante;
          end if;

          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'interactive',
            'interactive', jsonb_build_object(
              'type', 'button',
              'header', jsonb_build_object(
                'type', 'image',
                'image', jsonb_build_object('link', v_img_tarjeta_final)
              ),
              'body', jsonb_build_object(
                'text', left(
                  coalesce(
                    nullif(
                      btrim(regexp_replace(
                        regexp_replace(
                          v_caption_parte,
                          '(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?',
                          '',
                          'gi'
                        ),
                        '[,;:\-—–\.\s]+$', '', 'g'
                      )),
                      ''
                    ),
                    v_prod_nombre
                  ),
                  1020
                )
              ),
              'action', jsonb_build_object(
                'buttons', jsonb_build_array(
                  jsonb_build_object(
                    'type', 'reply',
                    'reply', jsonb_build_object(
                      'id', v_btn_prod_id,
                      'title', v_btn_prod_titulo
                    )
                  ),
                  jsonb_build_object(
                    'type', 'reply',
                    'reply', jsonb_build_object(
                      'id', left('info_prod::' || v_prod_nombre || '::' || v_precio_num, 200),
                      'title', 'Más información'
                    )
                  )
                )
              )
            )
          );
        else
          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'image',
            'image', jsonb_strip_nulls(jsonb_build_object(
              'link', v_img_tarjeta_final,
              'caption', case when v_caption_parte <> '' then left(v_caption_parte, 1020) else null end
            ))
          );
        end if;

        v_status := null;
        v_content := null;
        begin
          select h.status, h.content
          into v_status, v_content
          from extensions.http((
            'POST',
            'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
            array[extensions.http_header('X-API-Key', v_api_key)],
            'application/json',
            v_cuerpo::text
          )::extensions.http_request) as h;

          if v_es_tarjeta_producto and (v_status is null or v_status < 200 or v_status >= 300) then
            v_cuerpo := jsonb_build_object(
              'from', v_emisor,
              'to', v_destino_e164,
              'type', 'image',
              'image', jsonb_strip_nulls(jsonb_build_object(
                'link', v_img_tarjeta_final,
                'caption', case when v_caption_parte <> '' then left(v_caption_parte, 1020) else null end
              ))
            );
            select h.status, h.content
            into v_status, v_content
            from extensions.http((
              'POST',
              'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
              array[extensions.http_header('X-API-Key', v_api_key)],
              'application/json',
              v_cuerpo::text
            )::extensions.http_request) as h;
          end if;

          v_ya_envio_alguno := true;
          v_imgs_enviadas_urls := v_imgs_enviadas_urls || jsonb_build_array(v_img_tarjeta_final);
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'caption', nullif(left(btrim(v_caption_parte), 260), ''),
                  'imagenUrl', v_img_tarjeta_final,
                  'buttonId', v_btn_prod_id
                ))
              );
            end if;
          exception when others then
            null;
          end;
        exception when others then
          null;
        end;
      end loop;

      if v_texto_cierre = '' and array_length(v_partes, 1) > (v_total_imgs + 1) then
        v_ultimo_parrafo := btrim(coalesce(v_partes[array_length(v_partes, 1)], ''));
        v_parrafos := regexp_split_to_array(v_ultimo_parrafo, '\r?\n\s*\r?\n');
        while coalesce(array_length(v_parrafos, 1), 0) >= 1 loop
          v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
          if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
            if v_ultimo_parrafo <> '' then
              v_texto_cierre := case
                when v_texto_cierre = '' then v_ultimo_parrafo
                else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
              end;
            end if;
            v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
          else
            exit;
          end if;
        end loop;
      end if;

      if jsonb_array_length(v_botones_arr) > 0 or v_texto_cierre <> '' then
        if coalesce(p_modo_humano, false) then
          perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
            v_negocio,
            p_inbound_message_id,
            p_linea_whatsapp_id
          );
          perform pg_sleep(v_pausa_entre_mensajes::double precision);
        end if;

        if jsonb_array_length(v_botones_arr) > 0 then
          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'interactive',
            'interactive', jsonb_build_object(
              'type', 'button',
              'body', jsonb_build_object(
                'text', left(coalesce(nullif(v_texto_cierre, ''), '¿Cuál opción prefiere?'), 1020)
              ),
              'action', jsonb_build_object('buttons', v_botones_arr)
            )
          );
        else
          v_cuerpo := jsonb_build_object(
            'from', v_emisor,
            'to', v_destino_e164,
            'type', 'text',
            'text', jsonb_build_object(
              'body', left(v_texto_cierre, 4000),
              'preview_url', true
            )
          );
        end if;

        begin
          select h.status, h.content
          into v_status, v_content
          from extensions.http((
            'POST',
            'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
            array[extensions.http_header('X-API-Key', v_api_key)],
            'application/json',
            v_cuerpo::text
          )::extensions.http_request) as h;
          begin
            v_json_step := v_content::jsonb;
            v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id');
            if v_step_wamid is not null or (v_json_step->>'id') is not null then
              v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                jsonb_strip_nulls(jsonb_build_object(
                  'wamid', v_json_step->>'wamid',
                  'ycloudId', v_json_step->>'id',
                  'texto', left(btrim(v_texto_cierre), 260)
                ))
              );
            end if;
          exception when others then
            null;
          end;
        exception when others then
          null;
        end;

        if jsonb_array_length(v_botones_arr) = 0
           and v_texto_cierre ~* '(tinkay\.net|tinkay-web\.vercel\.app)/\?buscar='
           and v_texto_cierre !~* 'quedo\s+pendiente\s+a\s+cualquier\s+consulta' then
          if coalesce(p_modo_humano, false) then
            perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
              v_negocio,
              p_inbound_message_id,
              p_linea_whatsapp_id
            );
            perform pg_sleep(v_pausa_entre_mensajes::double precision);
          end if;

          begin
            select h.status, h.content
            into v_status, v_content
            from extensions.http((
              'POST',
              'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
              array[extensions.http_header('X-API-Key', v_api_key)],
              'application/json',
              jsonb_build_object(
                'from', v_emisor,
                'to', v_destino_e164,
                'type', 'text',
                'text', jsonb_build_object(
                  'body', 'Quedo pendiente a cualquier consulta.',
                  'preview_url', false
                )
              )::text
            )::extensions.http_request) as h;
            begin
              v_json_step := v_content::jsonb;
              if (v_json_step->>'wamid') is not null or (v_json_step->>'id') is not null then
                v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
                  jsonb_strip_nulls(jsonb_build_object(
                    'wamid', v_json_step->>'wamid',
                    'ycloudId', v_json_step->>'id',
                    'texto', 'Quedo pendiente a cualquier consulta.'
                  ))
                );
              end if;
            exception when others then
              null;
            end;
          exception when others then
            null;
          end;
        end if;
      end if;

      begin
        v_json := v_content::jsonb;
      exception when others then
        v_json := null;
      end;

      return jsonb_build_object(
        'ok', true,
        'idExterno', coalesce(v_json->>'wamid', v_json->>'id'),
        'ycloudId', v_json->>'id',
        'estado', coalesce(v_json->>'status', 'sent'),
        'emisor', v_emisor,
        'imagenesEnviadas', v_total_imgs,
        'imagenesUrls', v_imgs_enviadas_urls,
        'mensajesEnviados', v_mensajes_enviados
      );
    end if;

    v_img_url := v_imgs_encontradas[1];
  end if;

  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '!\s*\[[^\]]*\]\s*\(\s*https?://[^)]+\)', '', 'g'));
  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)', '', 'g'));

  if v_doc_url is not null and v_doc_url ~* '^https?://' then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'document',
      'document', jsonb_strip_nulls(jsonb_build_object(
        'link', v_doc_url,
        'filename', left(v_doc_nombre, 120),
        'caption', case when v_texto_limpio <> '' then left(v_texto_limpio, 1020) else null end
      ))
    );
  elsif v_img_url is not null and v_img_url ~* '^https?://' then
    v_precio_match := regexp_match(v_texto_limpio, '\$\s*(\d+(?:[.,]\d{1,2})?)');
    v_es_tarjeta_producto := (
      jsonb_array_length(v_botones_arr) = 0
      and v_precio_match is not null
      and v_texto_limpio <> ''
      and v_texto_limpio !~* '(deuna|transferencia|cuenta corriente|cuenta de ahorros|pichincha|guayaquil|produbanco|comprobante|link de pago)'
      and v_img_url !~* '(deuna|qr)'
    );
    v_btn_prod_id := null;
    v_btn_prod_titulo := null;

    if v_es_tarjeta_producto then
      v_parrafos := regexp_split_to_array(v_texto_limpio, '\r?\n\s*\r?\n');
      while coalesce(array_length(v_parrafos, 1), 0) >= 2 loop
        v_ultimo_parrafo := btrim(v_parrafos[array_length(v_parrafos, 1)]);
        if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
          if v_ultimo_parrafo <> '' then
            v_texto_cierre := case
              when v_texto_cierre = '' then v_ultimo_parrafo
              else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
            end;
          end if;
          v_parrafos := v_parrafos[1:(array_length(v_parrafos, 1) - 1)];
        else
          exit;
        end if;
      end loop;
      v_texto_limpio := btrim(array_to_string(v_parrafos, E'\n\n'));

      v_lineas := regexp_split_to_array(v_texto_limpio, '\r?\n');
      while coalesce(array_length(v_lineas, 1), 0) >= 2 loop
        v_ultimo_parrafo := btrim(v_lineas[array_length(v_lineas, 1)]);
        if v_ultimo_parrafo = '' or v_ultimo_parrafo ~* v_patron_cierre then
          if v_ultimo_parrafo <> '' then
            v_texto_cierre := case
              when v_texto_cierre = '' then v_ultimo_parrafo
              else v_ultimo_parrafo || E'\n\n' || v_texto_cierre
            end;
          end if;
          v_lineas := v_lineas[1:(array_length(v_lineas, 1) - 1)];
        else
          exit;
        end if;
      end loop;
      v_texto_limpio := btrim(array_to_string(v_lineas, E'\n'));

      if char_length(v_texto_limpio) <= 1020 then
        v_precio_num := replace(v_precio_match[1], ',', '.');
        v_precio_etq := regexp_replace(v_precio_num, '\.00$', '');
        v_prod_nombre := btrim(regexp_replace(
          regexp_replace(split_part(v_texto_limpio, '$', 1), '[\r\n]+', ' ', 'g'),
          '[*,—–\-:;\s]+$', '', 'g'
        ));
        v_prod_nombre := btrim(regexp_replace(v_prod_nombre, '\*', '', 'g'));
        v_prod_nombre := left(coalesce(nullif(v_prod_nombre, ''), 'Arreglo Floral'), 110);
        v_btn_prod_id := left('sel_prod::' || v_prod_nombre || '::' || v_precio_num, 200);
        v_btn_prod_titulo := left('👆Comprar $' || v_precio_etq, 20);

        v_img_variante := null;
        begin
          select nullif(btrim(coalesce(v.var_detalle_variante->>'portada_url', '')), '')
          into v_img_variante
          from comun_comercio.com_variante v
          join comun_comercio.com_producto p on p.pro_id = v.var_producto_id
          where p.pro_negocio = v_negocio
            and p.pro_activo = true
            and p.pro_eliminado_en is null
            and v.var_activo = true
            and v.var_eliminado_en is null
            and coalesce(v.var_detalle_variante->>'portada_url', '') ~* '^https?://'
            and (
              lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))
              or (
                abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) < 0.50
                and (
                  lower(btrim(v.var_nombre)) like '%' || lower(btrim(v_prod_nombre)) || '%'
                  or lower(btrim(v_prod_nombre)) like '%' || lower(btrim(v.var_nombre)) || '%'
                )
              )
            )
          order by
            (lower(btrim(v.var_nombre)) = lower(btrim(v_prod_nombre))) desc,
            abs(coalesce(v.var_precio, 0) - v_precio_num::numeric) asc
          limit 1;
        exception when others then
          v_img_variante := null;
        end;
        if v_img_variante is not null then
          v_img_url := v_img_variante;
        end if;

        v_cuerpo := jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'interactive',
          'interactive', jsonb_build_object(
            'type', 'button',
            'header', jsonb_build_object(
              'type', 'image',
              'image', jsonb_build_object('link', v_img_url)
            ),
            'body', jsonb_build_object(
              'text', left(
                coalesce(
                  nullif(
                    btrim(regexp_replace(
                      regexp_replace(
                        v_texto_limpio,
                        '(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?',
                        '',
                        'gi'
                      ),
                      '[,;:\-—–\.\s]+$', '', 'g'
                    )),
                    ''
                  ),
                  v_prod_nombre
                ),
                1020
              )
            ),
            'action', jsonb_build_object(
              'buttons', jsonb_build_array(
                jsonb_build_object(
                  'type', 'reply',
                  'reply', jsonb_build_object(
                    'id', v_btn_prod_id,
                    'title', v_btn_prod_titulo
                  )
                ),
                jsonb_build_object(
                  'type', 'reply',
                  'reply', jsonb_build_object(
                    'id', left('info_prod::' || v_prod_nombre || '::' || v_precio_num, 200),
                    'title', 'Más información'
                  )
                )
              )
            )
          )
        );
      else
        v_es_tarjeta_producto := false;
      end if;
    end if;

    if not v_es_tarjeta_producto then
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'image',
        'image', jsonb_strip_nulls(jsonb_build_object(
          'link', v_img_url,
          'caption', case
            when v_texto_limpio <> '' and v_cta_url is not null then left(v_texto_limpio || E'\n\n🔗 👉 ' || v_cta_url, 1020)
            when v_texto_limpio <> '' then left(v_texto_limpio, 1020)
            when v_cta_url is not null then left(v_cta_url, 1020)
            else null
          end
        ))
      );
    end if;
  elsif jsonb_array_length(v_botones_arr) > 0 then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'interactive',
      'interactive', jsonb_build_object(
        'type', 'button',
        'body', jsonb_build_object(
          'text', left(coalesce(nullif(v_texto_limpio, ''), 'Seleccione una opción:'), 1020)
        ),
        'action', jsonb_build_object(
          'buttons', v_botones_arr
        )
      )
    );
  elsif v_cta_url is not null and v_cta_url ~* '^https?://' then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'interactive',
      'interactive', jsonb_build_object(
        'type', 'cta_url',
        'body', jsonb_build_object(
          'text', left(coalesce(nullif(v_texto_limpio, ''), 'Ver enlace:'), 1020)
        ),
        'action', jsonb_build_object(
          'name', 'cta_url',
          'parameters', jsonb_build_object(
            'display_text', coalesce(nullif(v_cta_texto, ''), 'Ver enlace'),
            'url', v_cta_url
          )
        )
      )
    );
  else
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'text',
      'text', jsonb_build_object(
        'body', left(coalesce(nullif(v_texto_limpio, ''), p_texto, 'Mensaje'), 4000),
        'preview_url', true
      )
    );
  end if;

  begin
    select h.status, h.content
    into v_status, v_content
    from extensions.http((
      'POST',
      'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
      array[extensions.http_header('X-API-Key', v_api_key)],
      'application/json',
      v_cuerpo::text
    )::extensions.http_request) as h;

    if v_es_tarjeta_producto and v_img_url is not null and (v_status is null or v_status < 200 or v_status >= 300) then
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'image',
        'image', jsonb_strip_nulls(jsonb_build_object(
          'link', v_img_url,
          'caption', case when v_texto_limpio <> '' then left(v_texto_limpio, 1020) else null end
        ))
      );
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        v_cuerpo::text
      )::extensions.http_request) as h;
    elsif v_cta_url is not null and v_img_url is null and v_doc_url is null and jsonb_array_length(v_botones_arr) = 0
          and (v_status is null or v_status < 200 or v_status >= 300) then
      -- Fallback automático a mensaje de texto con preview si YCloud/WhatsApp rechaza `cta_url`
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'text',
        'text', jsonb_build_object(
          'body', left(coalesce(nullif(v_texto_limpio, ''), 'Ver enlace:') || E'\n\n🔗 👉 ' || v_cta_url, 4000),
          'preview_url', true
        )
      );
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        v_cuerpo::text
      )::extensions.http_request) as h;
    end if;
  exception when others then
    return jsonb_build_object(
      'ok', false,
      'error', 'No se pudo conectar con YCloud API (' || sqlerrm || ')'
    );
  end;

  begin
    v_json := v_content::jsonb;
  exception when others then
    v_json := null;
  end;

  if v_status < 200 or v_status >= 300 then
    return jsonb_build_object(
      'ok', false,
      'status', v_status,
      'error', coalesce(
        v_json->'error'->>'message',
        v_json->'error'->'whatsappApiError'->>'message',
        v_json->>'message',
        'YCloud respondió HTTP ' || coalesce(v_status::text, '?')
      )
    );
  end if;

  v_step_wamid := coalesce(v_json->>'wamid', v_json->>'id');
  if v_step_wamid is not null or (v_json->>'id') is not null then
    v_mensajes_enviados := jsonb_build_array(
      jsonb_strip_nulls(jsonb_build_object(
        'wamid', v_json->>'wamid',
        'ycloudId', v_json->>'id',
        'caption', nullif(left(btrim(v_texto_limpio), 260), ''),
        'imagenUrl', v_img_url,
        'buttonId', v_btn_prod_id
      ))
    );
  end if;

  if v_texto_cierre <> '' then
    if coalesce(p_modo_humano, false) then
      perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
        v_negocio,
        p_inbound_message_id,
        p_linea_whatsapp_id
      );
      perform pg_sleep(v_pausa_entre_mensajes::double precision);
    end if;

    begin
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'text',
          'text', jsonb_build_object(
            'body', left(v_texto_cierre, 4000),
            'preview_url', true
          )
        )::text
      )::extensions.http_request) as h;
      begin
        v_json_step := v_content::jsonb;
        v_step_wamid := coalesce(v_json_step->>'wamid', v_json_step->>'id', v_step_wamid);
        if (v_json_step->>'wamid') is not null or (v_json_step->>'id') is not null then
          v_mensajes_enviados := v_mensajes_enviados || jsonb_build_array(
            jsonb_strip_nulls(jsonb_build_object(
              'wamid', v_json_step->>'wamid',
              'ycloudId', v_json_step->>'id',
              'texto', left(btrim(v_texto_cierre), 260)
            ))
          );
        end if;
      exception when others then
        null;
      end;
    exception when others then
      null;
    end;
  end if;

  if (v_img_url is not null or v_doc_url is not null) and char_length(v_texto_limpio) > 1020 then
    if coalesce(p_modo_humano, false) then
      perform comun_comercio.com_fn_interno_indicar_escribiendo_whatsapp_ycloud(
        v_negocio,
        p_inbound_message_id,
        p_linea_whatsapp_id
      );
      perform pg_sleep(v_pausa_entre_mensajes::double precision);
    end if;

    begin
      perform extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        jsonb_build_object(
          'from', v_emisor,
          'to', v_destino_e164,
          'type', 'text',
          'text', jsonb_build_object(
            'body', substring(v_texto_limpio from 1021 for 3000),
            'preview_url', true
          )
        )::text
      )::extensions.http_request);
    exception when others then
      null;
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'idExterno', v_step_wamid,
    'ycloudId', v_json->>'id',
    'estado', coalesce(v_json->>'status', 'sent'),
    'emisor', v_emisor,
    'imagenesEnviadas', case when v_img_url is not null then 1 else 0 end,
    'imagenesUrls', case when v_img_url is not null then jsonb_build_array(v_img_url) else '[]'::jsonb end,
    'mensajesEnviados', v_mensajes_enviados
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 4. RPC com_fn_omnicanal_guardar_respuesta_rapida con soporte de botón URL
-- -----------------------------------------------------------------------------

drop function if exists comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid);

create or replace function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(
  p_negocio text,
  p_atajo text,
  p_titulo text,
  p_categoria text,
  p_contenido text,
  p_id uuid default null,
  p_boton_texto text default null,
  p_boton_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_atajo text := case
    when left(btrim(coalesce(p_atajo, '')), 1) = '/' then lower(btrim(p_atajo))
    else '/' || lower(btrim(coalesce(p_atajo, '')))
  end;
  v_boton_url text := nullif(btrim(coalesce(p_boton_url, '')), '');
  v_boton_texto text := left(nullif(btrim(coalesce(p_boton_texto, '')), ''), 20);
  v_detalle_patch jsonb;
  v_rrp record;
  v_clics integer := 0;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para guardar respuestas rápidas.');
  end if;

  if length(v_atajo) < 2 or length(btrim(coalesce(p_contenido, ''))) < 3 then
    return jsonb_build_object('ok', false, 'error', 'Completa el atajo (ej. /saludo) y el texto del mensaje.');
  end if;

  if v_boton_url is not null and v_boton_url !~* '^https?://' then
    return jsonb_build_object('ok', false, 'error', 'La URL del botón debe iniciar con https:// o http://');
  end if;

  if v_boton_url is not null then
    v_detalle_patch := jsonb_build_object(
      'boton_texto', coalesce(v_boton_texto, 'Ver ejemplos'),
      'boton_url', v_boton_url
    );
  else
    v_detalle_patch := jsonb_build_object(
      'boton_texto', null,
      'boton_url', null
    );
  end if;

  if p_id is not null then
    update comun_agentes.agc_respuesta_rapida
       set rrp_atajo = v_atajo,
           rrp_titulo = btrim(coalesce(p_titulo, v_atajo)),
           rrp_categoria = coalesce(nullif(btrim(p_categoria), ''), 'Ventas'),
           rrp_contenido = btrim(p_contenido),
           rrp_detalle_respuesta = jsonb_strip_nulls(coalesce(rrp_detalle_respuesta, '{}'::jsonb) || v_detalle_patch),
           rrp_actualizado_en = now()
     where rrp_id = p_id and rrp_negocio = v_negocio
     returning * into v_rrp;
  else
    insert into comun_agentes.agc_respuesta_rapida (
      rrp_negocio, rrp_atajo, rrp_titulo, rrp_categoria, rrp_contenido, rrp_detalle_respuesta
    )
    values (
      v_negocio,
      v_atajo,
      btrim(coalesce(p_titulo, v_atajo)),
      coalesce(nullif(btrim(p_categoria), ''), 'Ventas'),
      btrim(p_contenido),
      jsonb_strip_nulls(v_detalle_patch)
    )
    on conflict (rrp_negocio, rrp_atajo) where rrp_eliminado_en is null
    do update set
      rrp_titulo = excluded.rrp_titulo,
      rrp_categoria = excluded.rrp_categoria,
      rrp_contenido = excluded.rrp_contenido,
      rrp_detalle_respuesta = jsonb_strip_nulls(coalesce(comun_agentes.agc_respuesta_rapida.rrp_detalle_respuesta, '{}'::jsonb) || v_detalle_patch),
      rrp_activo = true,
      rrp_actualizado_en = now()
    returning * into v_rrp;
  end if;

  select coalesce(sum(e.enr_clics_conteo), 0)::integer
    into v_clics
    from comun_agentes.agc_enlace_rastreable e
   where e.enr_respuesta_rapida_id = v_rrp.rrp_id
     and e.enr_eliminado_en is null;

  return jsonb_build_object(
    'ok', true,
    'respuesta', jsonb_build_object(
      'id', v_rrp.rrp_id,
      'atajo', v_rrp.rrp_atajo,
      'titulo', v_rrp.rrp_titulo,
      'categoria', v_rrp.rrp_categoria,
      'contenido', v_rrp.rrp_contenido,
      'usoConteo', v_rrp.rrp_uso_conteo,
      'botonTexto', nullif(btrim(coalesce(v_rrp.rrp_detalle_respuesta->>'boton_texto', '')), ''),
      'botonUrl', nullif(btrim(coalesce(v_rrp.rrp_detalle_respuesta->>'boton_url', '')), ''),
      'clicsConteo', v_clics
    )
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 5. Actualizar com_fn_omnicanal_obtener_tablero(p_negocio) con botonUrl y clics
-- -----------------------------------------------------------------------------

create or replace function comun_comercio.com_fn_omnicanal_obtener_tablero(p_negocio text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_es_admin_etiquetas boolean := false;
  v_es_admin_aplicacion boolean := false;
  v_etiquetas jsonb;
  v_respuestas jsonb;
  v_equipo jsonb;
  v_lineas jsonb;
  v_conversaciones jsonb;
  v_usuarios_web jsonb;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Acceso restringido al equipo de ventas y administración.');
  end if;

  v_es_admin_etiquetas := comun_seguridad.seg_fn_es_admin_u_operador_etiquetas(v_negocio);
  v_es_admin_aplicacion := comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', e.etq_id,
      'slug', e.etq_slug,
      'nombre', e.etq_nombre,
      'color', e.etq_color,
      'icono', e.etq_icono,
      'orden', e.etq_orden
    ) order by e.etq_orden asc, e.etq_nombre asc
  ), '[]'::jsonb)
  into v_etiquetas
  from comun_agentes.agc_etiqueta e
  where e.etq_negocio = v_negocio
    and e.etq_activo = true
    and e.etq_eliminado_en is null
    and e.etq_slug not in ('origen-whatsapp', 'origen-web');

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.rrp_id,
      'atajo', r.rrp_atajo,
      'titulo', r.rrp_titulo,
      'categoria', r.rrp_categoria,
      'contenido', r.rrp_contenido,
      'usoConteo', r.rrp_uso_conteo,
      'botonTexto', nullif(btrim(coalesce(r.rrp_detalle_respuesta->>'boton_texto', '')), ''),
      'botonUrl', nullif(btrim(coalesce(r.rrp_detalle_respuesta->>'boton_url', '')), ''),
      'clicsConteo', coalesce((
        select sum(e.enr_clics_conteo)::integer
        from comun_agentes.agc_enlace_rastreable e
        where e.enr_respuesta_rapida_id = r.rrp_id
          and e.enr_eliminado_en is null
      ), 0)
    ) order by r.rrp_categoria asc, r.rrp_atajo asc
  ), '[]'::jsonb)
  into v_respuestas
  from comun_agentes.agc_respuesta_rapida r
  where r.rrp_negocio = v_negocio
    and r.rrp_activo = true
    and r.rrp_eliminado_en is null;

  select coalesce(jsonb_agg(to_jsonb(lw) order by lw."esPrincipal" desc, lw."nombre" asc), '[]'::jsonb)
  into v_lineas
  from (
    select
      l.lwa_id as "id",
      l.lwa_codigo as "codigo",
      l.lwa_nombre as "nombre",
      l.lwa_rol_linea as "rolLinea",
      l.lwa_numero_e164 as "numeroE164",
      l.lwa_titular_usuario_id as "titularUsuarioId",
      l.lwa_es_principal as "esPrincipal",
      l.lwa_habilitado as "habilitado",
      l.lwa_ia_desconocidos_activa as "iaDesconocidosActiva",
      l.lwa_ia_clientes_activa as "iaClientesActiva",
      l.lwa_politica_personales as "politicaPersonales",
      l.lwa_visibilidad_clientes as "visibilidadClientes",
      l.lwa_color_badge as "colorBadge"
    from comun_agentes.agc_linea_whatsapp l
    where l.lwa_negocio = v_negocio
      and l.lwa_eliminado_en is null
  ) lw;

  select coalesce(jsonb_agg(sub.miembro order by sub.nombre asc), '[]'::jsonb)
  into v_equipo
  from (
    select distinct on (u.usu_id)
      u.usu_id,
      coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo) as nombre,
      jsonb_build_object(
        'usuarioId', u.usu_id,
        'nombre', coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo),
        'correo', u.usu_correo,
        'avatarUrl', u.usu_detalle_usuario->>'foto',
        'rol', case
          when u.usu_superadmin_plataforma or (v_negocio = 'tinkay' and lower(btrim(coalesce(u.usu_correo, ''))) = 'tinkay.uio@gmail.com') then 'SUPERADMIN'
          else coalesce(p.per_clave, m.mem_rol, 'VENTAS')
        end,
        'chatsActivos', (
          select count(*)
          from comun_agentes.agc_conversacion ca
          where ca.cnv_negocio = v_negocio
            and ca.cnv_canal <> 'interno'
            and ca.cnv_asesora_asignada_id = u.usu_id
            and ca.cnv_estado_atencion <> 'CERRADO'
            and ca.cnv_eliminado_en is null
            and comun_agentes.agc_fn_puede_ver_conversacion(ca.cnv_negocio, ca.cnv_visibilidad, ca.cnv_titular_privado_id, null)
        )
      ) as miembro
    from comun_seguridad.seg_membresia m
    join comun_seguridad.seg_usuario u on u.usu_id = m.mem_usuario_id
    left join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
    left join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
    where m.mem_estado = 'ACTIVO'
      and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_negocio
      and (
        u.usu_superadmin_plataforma
        or (v_negocio = 'tinkay' and lower(btrim(coalesce(u.usu_correo, ''))) = 'tinkay.uio@gmail.com')
        or upper(coalesce(p.per_clave, '')) in ('VENTAS', 'VENDEDOR', 'ASESOR', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
        or upper(coalesce(m.mem_rol, '')) in ('VENTAS', 'VENDEDOR', 'ASESOR', 'OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
      )
  ) sub;

  select coalesce(jsonb_agg(
    to_jsonb(sub) order by
      case when sub."estadoAtencion" = 'ESCALADO_HUMANO' then 0 else 1 end asc,
      sub."ultimoMensajeEn" desc
  ), '[]'::jsonb)
  into v_conversaciones
  from (
    select
      c.cnv_id as "id",
      c.cnv_secuencial as "secuencial",
      c.cnv_negocio as "negocio",
      c.cnv_canal as "canal",
      c.cnv_clave_hilo as "claveHilo",
      c.cnv_remitente_id as "remitenteId",
      c.cnv_remitente_nombre as "remitenteNombre",
      c.cnv_remitente_correo as "remitenteCorreo",
      c.cnv_remitente_telefono as "remitenteTelefono",
      coalesce(
        nullif(btrim(coalesce(cd.cdo_detalle_contacto->>'fotoUrl', '')), ''),
        nullif(btrim(coalesce(c.cnv_detalle_conversacion->>'foto_contacto_url', '')), ''),
        nullif(btrim(coalesce(u_rem.usu_detalle_usuario->>'foto', '')), '')
      ) as "remitenteFotoUrl",
      c.cnv_usuario_id as "usuarioId",
      c.cnv_cliente_id as "clienteId",
      c.cnv_estado_atencion as "estadoAtencion",
      c.cnv_asesora_asignada_id as "asesoraAsignadaId",
      (
        select btrim(coalesce(ua.usu_nombres, '') || ' ' || coalesce(ua.usu_apellidos, ''))
        from comun_seguridad.seg_usuario ua
        where ua.usu_id = c.cnv_asesora_asignada_id
      ) as "asesoraNombre",
      c.cnv_ultimo_mensaje_texto as "ultimoMensajeTexto",
      c.cnv_ultimo_mensaje_origen as "ultimoMensajeOrigen",
      c.cnv_ultimo_mensaje_en as "ultimoMensajeEn",
      c.cnv_no_leidos_asesora as "noLeidosAsesora",
      c.cnv_mensajes_cliente_conteo as "mensajesClienteConteo",
      c.cnv_mensajes_ia_conteo as "mensajesIaConteo",
      c.cnv_mensajes_humano_conteo as "mensajesHumanoConteo",
      c.cnv_motivo_escalamiento as "motivoEscalamiento",
      c.cnv_recordatorio_en as "recordatorioEn",
      c.cnv_recordatorio_nota as "recordatorioNota",
      c.cnv_ventana_24h_expira_en as "ventana24hExpiraEn",
      c.cnv_creado_en as "creadoEn",
      c.cnv_linea_whatsapp_id as "lineaWhatsappId",
      lw.lwa_codigo as "lineaWhatsappCodigo",
      lw.lwa_nombre as "lineaWhatsappNombre",
      lw.lwa_rol_linea as "lineaWhatsappRol",
      lw.lwa_color_badge as "lineaWhatsappColor",
      lw.lwa_numero_e164 as "lineaWhatsappNumero",
      c.cnv_visibilidad as "visibilidad",
      c.cnv_titular_privado_id as "titularPrivadoId",
      c.cnv_ia_bloqueada_permanente as "iaBloqueadaPermanente",
      cd.cdo_clasificacion as "contactoClasificacion",
      cd.cdo_politica_ia as "contactoPoliticaIa",
      coalesce(c.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb) as "datosVenta",
      coalesce(c.cnv_detalle_conversacion->'cierre', 'null'::jsonb) as "cierre",
      coalesce(c.cnv_detalle_conversacion->'ficha_cliente', 'null'::jsonb) as "fichaCliente",
      coalesce(c.cnv_detalle_conversacion->'puente_omnicanal', 'null'::jsonb) as "puenteOmnicanal",
      coalesce((
        select jsonb_agg(ce.cet_etiqueta_id)
        from comun_agentes.agc_conversacion_etiqueta ce
        join comun_agentes.agc_etiqueta et on et.etq_id = ce.cet_etiqueta_id
        where ce.cet_conversacion_id = c.cnv_id
          and ce.cet_eliminado_en is null
          and et.etq_activo = true
          and et.etq_eliminado_en is null
          and et.etq_slug not in ('origen-whatsapp', 'origen-web')
      ), '[]'::jsonb) as "etiquetasIds"
    from (
      select *
      from comun_agentes.agc_conversacion
      where cnv_negocio = v_negocio
        and cnv_canal <> 'interno'
        and cnv_eliminado_en is null
        and comun_agentes.agc_fn_puede_ver_conversacion(cnv_negocio, cnv_visibilidad, cnv_titular_privado_id, null)
      order by
        case when cnv_estado_atencion = 'ESCALADO_HUMANO' then 0 else 1 end asc,
        cnv_ultimo_mensaje_en desc
      limit 250
    ) c
    left join comun_agentes.agc_linea_whatsapp lw on lw.lwa_id = c.cnv_linea_whatsapp_id
    left join lateral (
      select d.*
      from comun_agentes.agc_contacto_directorio d
      where d.cdo_negocio = c.cnv_negocio
        and d.cdo_eliminado_en is null
        and (
          (c.cnv_contacto_directorio_id is not null and d.cdo_id = c.cnv_contacto_directorio_id)
          or (
            c.cnv_canal = 'whatsapp'
            and length(comun_agentes.agc_fn_ultimos9_telefono(coalesce(c.cnv_remitente_telefono, c.cnv_remitente_id))) >= 8
            and d.cdo_telefono_ultimos9 = comun_agentes.agc_fn_ultimos9_telefono(coalesce(c.cnv_remitente_telefono, c.cnv_remitente_id))
          )
        )
      order by case when d.cdo_id = c.cnv_contacto_directorio_id then 0 else 1 end asc
      limit 1
    ) cd on true
    left join comun_seguridad.seg_usuario u_rem on u_rem.usu_id = c.cnv_usuario_id
  ) sub;

  select coalesce(jsonb_agg(item order by creado_en desc), '[]'::jsonb)
  into v_usuarios_web
  from (
    select
      u.usu_creado_en as creado_en,
      jsonb_build_object(
        'claveUnica', 'usu:' || u.usu_id::text,
        'usuarioId', u.usu_id,
        'clienteId', cl.cli_id,
        'tipoCuenta', 'USUARIO_REGISTRADO',
        'nombre', coalesce(
          nullif(btrim(coalesce(cl.cli_detalle_cliente->'ficha_cliente'->>'nombrePersonalizado', '')), ''),
          nullif(btrim(coalesce(u.usu_detalle_usuario->'registros_negocio'->v_negocio->>'nombres', u.usu_nombres, '') || ' ' || coalesce(u.usu_detalle_usuario->'registros_negocio'->v_negocio->>'apellidos', u.usu_apellidos, '')), ''),
          u.usu_correo
        ),
        'correo', u.usu_correo,
        'telefono', coalesce(
          nullif(btrim(coalesce(u.usu_detalle_usuario->'registros_negocio'->v_negocio->>'whatsapp', '')), ''),
          nullif(btrim(coalesce(u.usu_whatsapp, '')), ''),
          cl.cli_telefono
        ),
        'identificacion', coalesce(cl.cli_identificacion, u.usu_cedula),
        'autorizaWhatsapp', coalesce(
          case
            when lower(btrim(coalesce(u.usu_detalle_usuario->'registros_negocio'->v_negocio->>'autorizacion_whatsapp', ''))) in ('true', 't', '1', 'si', 'yes') then true
            when lower(btrim(coalesce(u.usu_detalle_usuario->'registros_negocio'->v_negocio->>'autorizacion_whatsapp', ''))) in ('false', 'f', '0', 'no') then false
            else null
          end,
          u.usu_autorizacion_whatsapp,
          false
        ),
        'rolNegocio', coalesce(m.mem_rol, 'CLIENTE'),
        'totalCompras', coalesce(cl.cli_total_compras, 0),
        'montoAcumulado', coalesce(cl.cli_monto_acumulado, 0),
        'ultimaCompraEn', cl.cli_ultima_compra_en,
        'creadoEn', coalesce(m.mem_creado_en, u.usu_creado_en),
        'calificacionEstrellas', (cl.cli_detalle_cliente->'ficha_cliente'->>'calificacionEstrellas')::integer,
        'notasCliente', cl.cli_detalle_cliente->'ficha_cliente'->>'notasCliente',
        'etiquetasIds', coalesce((
          select jsonb_agg(cle.cle_etiqueta_id)
          from comun_comercio.com_cliente_etiqueta cle
          where cl.cli_id is not null and cle.cle_cliente_id = cl.cli_id and cle.cle_eliminado_en is null
        ), '[]'::jsonb)
      ) as item
    from comun_seguridad.seg_membresia m
    join comun_seguridad.seg_usuario u on u.usu_id = m.mem_usuario_id
    left join lateral (
      select c.*
      from comun_comercio.com_cliente c
      where c.cli_negocio = v_negocio
        and c.cli_eliminado_en is null
        and (c.cli_usuario_id = u.usu_id or (u.usu_correo is not null and lower(c.cli_correo) = lower(u.usu_correo)))
      order by c.cli_actualizado_en desc
      limit 1
    ) cl on true
    where m.mem_estado = 'ACTIVO'
      and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_negocio

    union all

    select
      c.cli_creado_en as creado_en,
      jsonb_build_object(
        'claveUnica', 'cli:' || c.cli_id::text,
        'usuarioId', null,
        'clienteId', c.cli_id,
        'tipoCuenta', 'INVITADO_NO_REGISTRADO',
        'nombre', coalesce(nullif(btrim(coalesce(c.cli_detalle_cliente->'ficha_cliente'->>'nombrePersonalizado', '')), ''), c.cli_nombre),
        'correo', c.cli_correo,
        'telefono', c.cli_telefono,
        'identificacion', c.cli_identificacion,
        'autorizaWhatsapp', (
          lower(btrim(coalesce(c.cli_detalle_cliente->'datos_capturados'->>'autorizaWhatsapp', ''))) in ('true', 't', '1', 'si', 'yes')
        ),
        'rolNegocio', 'INVITADO',
        'totalCompras', c.cli_total_compras,
        'montoAcumulado', c.cli_monto_acumulado,
        'ultimaCompraEn', c.cli_ultima_compra_en,
        'creadoEn', c.cli_creado_en,
        'calificacionEstrellas', (c.cli_detalle_cliente->'ficha_cliente'->>'calificacionEstrellas')::integer,
        'notasCliente', c.cli_detalle_cliente->'ficha_cliente'->>'notasCliente',
        'etiquetasIds', coalesce((
          select jsonb_agg(cle.cle_etiqueta_id)
          from comun_comercio.com_cliente_etiqueta cle
          where cle.cle_cliente_id = c.cli_id and cle.cle_eliminado_en is null
        ), '[]'::jsonb)
      ) as item
    from comun_comercio.com_cliente c
    where c.cli_negocio = v_negocio
      and c.cli_eliminado_en is null
      and c.cli_usuario_id is null
      and not exists (
        select 1
        from comun_seguridad.seg_usuario u2
        join comun_seguridad.seg_membresia m2 on m2.mem_usuario_id = u2.usu_id
        where c.cli_correo is not null
          and lower(u2.usu_correo) = lower(c.cli_correo)
          and comun_seguridad.seg_fn_normalizar_negocio(m2.mem_negocio) = v_negocio
          and m2.mem_estado = 'ACTIVO'
      )
  ) directorio;

  return jsonb_build_object(
    'ok', true,
    'esAdminEtiquetas', v_es_admin_etiquetas,
    'esAdminAplicacion', v_es_admin_aplicacion,
    'conversaciones', v_conversaciones,
    'etiquetas', v_etiquetas,
    'respuestasRapidas', v_respuestas,
    'equipo', v_equipo,
    'lineasWhatsapp', v_lineas,
    'usuariosYClientes', v_usuarios_web
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 6. Actualizar com_fn_omnicanal_enviar_mensaje_asesor (CTA URL + rastreo + usos)
-- -----------------------------------------------------------------------------

drop function if exists comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(text, uuid, text, boolean, uuid, text, text, text);

create or replace function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(
  p_negocio text,
  p_conversacion_id uuid,
  p_contenido text,
  p_es_nota_interna boolean default false,
  p_respuesta_rapida_id uuid default null,
  p_imagen_url text default null,
  p_documento_url text default null,
  p_documento_nombre text default null,
  p_boton_url_texto text default null,
  p_boton_url_destino text default null,
  p_boton_url_titulo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_autor_nombre text;
  v_texto text := btrim(coalesce(p_contenido, ''));
  v_img text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_doc text := nullif(btrim(coalesce(p_documento_url, '')), '');
  v_doc_nom text := nullif(btrim(coalesce(p_documento_nombre, '')), '');
  v_btn_texto text := left(nullif(btrim(coalesce(p_boton_url_texto, '')), ''), 20);
  v_btn_url text := nullif(btrim(coalesce(p_boton_url_destino, '')), '');
  v_btn_titulo text := nullif(btrim(coalesce(p_boton_url_titulo, '')), '');
  v_cta_match text[];
  v_rrp record;
  v_base_url text;
  v_codigo text;
  v_url_rastreable text;
  v_enr_id uuid;
  v_boton_url_json jsonb := null;
  v_texto_despacho text;
  v_origen text := case when coalesce(p_es_nota_interna, false) then 'NOTA_INTERNA' else 'ASESORA_HUMANA' end;
  v_tipo_contenido text;
  v_cnv_prev comun_agentes.agc_conversacion;
  v_envio_canal jsonb := null;
  v_estado_entrega text := 'ENVIADO';
  v_id_externo text := null;
  v_msg comun_agentes.agc_mensaje;
  v_cnv comun_agentes.agc_conversacion;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para responder en este negocio.');
  end if;

  if v_btn_url is null then
    v_cta_match := regexp_match(
      v_texto,
      '\[\s*BOTON_URL\s*:\s*([^|\]]+?)\s*\|\s*(https?://[^\]]+?)\s*\]',
      'i'
    );
    if v_cta_match is not null then
      v_btn_texto := left(coalesce(v_btn_texto, nullif(btrim(v_cta_match[1]), ''), 'Ver enlace'), 20);
      v_btn_url := btrim(v_cta_match[2]);
      v_texto := btrim(
        regexp_replace(
          v_texto,
          '\[\s*BOTON_URL\s*:\s*[^|\]]+\|\s*https?://[^\]]+\]',
          '',
          'gi'
        )
      );
    end if;
  end if;

  if v_btn_url is not null and v_btn_url !~* '^https?://' then
    v_btn_url := null;
  end if;

  if v_texto = '' and v_img is null and v_doc is null and v_btn_url is null then
    return jsonb_build_object('ok', false, 'error', 'Escribe un mensaje o selecciona un adjunto antes de enviar.');
  end if;

  select * into v_cnv_prev
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv_prev.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv_prev.cnv_visibilidad, v_cnv_prev.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para responder en esta conversación privada.');
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Asesor')
    into v_autor_nombre
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  if p_respuesta_rapida_id is not null then
    select rrp_id, rrp_atajo, rrp_titulo, rrp_categoria
      into v_rrp
      from comun_agentes.agc_respuesta_rapida
     where rrp_id = p_respuesta_rapida_id
       and rrp_negocio = v_negocio
       and rrp_eliminado_en is null;
  end if;

  v_tipo_contenido := case
    when v_doc is not null then 'DOCUMENTO'
    when v_img is not null or v_texto ~* '!\s*\[[^\]]*\]\s*\(\s*https?://' then 'IMAGEN'
    else 'TEXTO'
  end;

  if v_texto = '' then
    if v_doc is not null then
      v_texto := '📄 Documento enviado: ' || coalesce(v_doc_nom, 'archivo');
    elsif v_img is not null then
      v_texto := '![Fotografía adjunta](' || v_img || ')';
    elsif v_btn_url is not null then
      v_texto := coalesce(v_btn_titulo, 'Ver enlace 👇');
    end if;
  end if;

  v_texto_despacho := v_texto;

  if not coalesce(p_es_nota_interna, false) and v_btn_url is not null then
    v_btn_texto := coalesce(v_btn_texto, 'Ver ejemplos');
    v_btn_titulo := coalesce(v_btn_titulo, v_rrp.rrp_titulo, v_btn_texto);

    select nullif(btrim(coalesce(cfg_detalle_configuracion->>'url_sitio', '')), '')
      into v_base_url
      from comun_configuracion.cfg_negocio
     where cfg_negocio = v_negocio
       and cfg_eliminado_en is null
     limit 1;

    if v_base_url is null then
      v_base_url := case v_negocio
        when 'tinkay' then 'https://www.tinkay.net'
        when 'margaritas' then 'https://margaritas-web.vercel.app'
        when 'fastfix' then 'https://fastfix-web.vercel.app'
        when 'tranqi' then 'https://tranqi-web.vercel.app'
        else 'https://www.tinkay.net'
      end;
    end if;
    v_base_url := regexp_replace(v_base_url, '/+$', '');

    v_codigo := lower(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 9));
    v_url_rastreable := v_base_url || '/r/' || v_codigo;

    insert into comun_agentes.agc_enlace_rastreable (
      enr_codigo, enr_negocio, enr_respuesta_rapida_id, enr_conversacion_id,
      enr_autor_usuario_id, enr_titulo, enr_boton_texto, enr_url_destino, enr_detalle_enlace
    ) values (
      v_codigo, v_negocio, v_rrp.rrp_id, p_conversacion_id,
      v_uid, left(v_btn_titulo, 180), v_btn_texto, v_btn_url,
      jsonb_strip_nulls(jsonb_build_object(
        'canal', v_cnv_prev.cnv_canal,
        'atajo', v_rrp.rrp_atajo
      ))
    )
    returning enr_id into v_enr_id;

    v_boton_url_json := jsonb_build_object(
      'texto', v_btn_texto,
      'url_destino', v_btn_url,
      'url_rastreable', v_url_rastreable,
      'codigo', v_codigo,
      'enlace_id', v_enr_id,
      'titulo', v_btn_titulo
    );

    if v_cnv_prev.cnv_canal = 'whatsapp' then
      v_texto_despacho := v_texto || E'\n[BOTON_URL: ' || v_btn_texto || ' | ' || v_url_rastreable || ']';
    elsif v_cnv_prev.cnv_canal in ('facebook', 'instagram') then
      v_texto_despacho := v_texto || E'\n\n🔗 ' || v_btn_texto || ': ' || v_url_rastreable;
    end if;
  end if;

  if not coalesce(p_es_nota_interna, false) then
    if v_cnv_prev.cnv_canal = 'whatsapp' then
      v_envio_canal := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
        v_negocio,
        coalesce(nullif(v_cnv_prev.cnv_remitente_telefono, ''), v_cnv_prev.cnv_remitente_id),
        v_texto_despacho,
        v_img,
        v_doc,
        v_doc_nom,
        v_cnv_prev.cnv_linea_whatsapp_id
      );
    elsif v_cnv_prev.cnv_canal in ('facebook', 'instagram') then
      v_envio_canal := comun_comercio.com_fn_interno_despachar_meta_mensajeria(
        v_negocio,
        v_cnv_prev.cnv_canal,
        v_cnv_prev.cnv_remitente_id,
        v_texto_despacho,
        v_img,
        v_doc,
        v_doc_nom,
        v_cnv_prev.cnv_ventana_24h_expira_en,
        true
      );
    end if;

    if v_envio_canal is not null then
      if coalesce((v_envio_canal->>'ok')::boolean, false) then
        v_id_externo := v_envio_canal->>'idExterno';
        v_estado_entrega := 'ENVIADO';
      else
        v_estado_entrega := 'FALLIDO';
      end if;
    end if;
  end if;

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_usuario_id, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, p_conversacion_id, v_origen, v_uid, v_autor_nombre,
    v_texto, v_tipo_contenido, v_id_externo, v_estado_entrega,
    jsonb_strip_nulls(jsonb_build_object(
      'intervencion_humana', (not coalesce(p_es_nota_interna, false)),
      'respuesta_rapida_id', p_respuesta_rapida_id,
      'canal', v_cnv_prev.cnv_canal,
      'emisor', case when v_envio_canal is not null then v_envio_canal->>'emisor' else null end,
      'imagen_url', v_img,
      'documento_url', v_doc,
      'documento_nombre', v_doc_nom,
      'boton_url', v_boton_url_json,
      'error_whatsapp', case when v_cnv_prev.cnv_canal = 'whatsapp' and v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end,
      'error_canal', case when v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end
    ))
  )
  returning * into v_msg;

  if v_enr_id is not null then
    update comun_agentes.agc_enlace_rastreable
       set enr_mensaje_id = v_msg.msg_id,
           enr_actualizado_en = now()
     where enr_id = v_enr_id;
  end if;

  if p_respuesta_rapida_id is not null and not coalesce(p_es_nota_interna, false) then
    update comun_agentes.agc_respuesta_rapida
       set rrp_uso_conteo = rrp_uso_conteo + 1,
           rrp_actualizado_en = now()
     where rrp_id = p_respuesta_rapida_id
       and rrp_negocio = v_negocio;

    if v_rrp.rrp_id is not null then
      insert into comun_agentes.agc_respuesta_rapida_uso (
        rru_negocio, rru_respuesta_rapida_id, rru_conversacion_id, rru_mensaje_id,
        rru_usuario_id, rru_atajo, rru_titulo, rru_categoria
      ) values (
        v_negocio, v_rrp.rrp_id, p_conversacion_id, v_msg.msg_id,
        v_uid, v_rrp.rrp_atajo, v_rrp.rrp_titulo, v_rrp.rrp_categoria
      );
    end if;
  end if;

  if not coalesce(p_es_nota_interna, false) then
    update comun_agentes.agc_conversacion
       set cnv_estado_atencion = 'EN_ATENCION_ASESORA',
           cnv_asesora_asignada_id = coalesce(cnv_asesora_asignada_id, v_uid),
           cnv_atribuido_por = case when cnv_asesora_asignada_id is null then 'MANUAL' else cnv_atribuido_por end,
           cnv_ultimo_mensaje_texto = left(v_texto, 280),
           cnv_ultimo_mensaje_origen = 'ASESORA_HUMANA',
           cnv_ultimo_mensaje_en = now(),
           cnv_no_leidos_asesora = 0,
           cnv_mensajes_humano_conteo = cnv_mensajes_humano_conteo + 1,
           cnv_actualizado_en = now()
     where cnv_id = p_conversacion_id
     returning * into v_cnv;
  else
    select * into v_cnv from comun_agentes.agc_conversacion where cnv_id = p_conversacion_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'canal', v_cnv.cnv_canal,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'asesoraAsignadaId', v_cnv.cnv_asesora_asignada_id,
    'mensajesHumanoConteo', v_cnv.cnv_mensajes_humano_conteo,
    'visibilidad', v_cnv.cnv_visibilidad,
    'avisoWhatsApp', case when v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end,
    'avisoCanal', case when v_envio_canal is not null and not coalesce((v_envio_canal->>'ok')::boolean, false) then v_envio_canal->>'error' else null end,
    'mensaje', jsonb_build_object(
      'id', v_msg.msg_id,
      'origen', v_msg.msg_origen,
      'autorUsuarioId', v_msg.msg_autor_usuario_id,
      'autorNombre', v_msg.msg_autor_nombre,
      'contenido', v_msg.msg_contenido,
      'tipoContenido', v_msg.msg_tipo_contenido,
      'estadoEntrega', v_msg.msg_estado_entrega,
      'detalle', v_msg.msg_detalle_mensaje,
      'creadoEn', v_msg.msg_creado_en
    )
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(text, uuid, text, boolean, uuid, text, text, text, text, text, text) from public, anon;
grant execute on function comun_comercio.com_fn_omnicanal_enviar_mensaje_asesor(text, uuid, text, boolean, uuid, text, text, text, text, text, text) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 7. RPC pública com_fn_omnicanal_registrar_clic_enlace (`/r/[codigo]`)
-- -----------------------------------------------------------------------------

create or replace function comun_comercio.com_fn_omnicanal_registrar_clic_enlace(
  p_codigo text,
  p_es_bot boolean default false,
  p_user_agent text default null,
  p_referer text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cod text := lower(btrim(coalesce(p_codigo, '')));
  v_enr comun_agentes.agc_enlace_rastreable;
  v_es_bot boolean := coalesce(p_es_bot, false);
  v_existe_reciente boolean := false;
  v_nota comun_agentes.agc_mensaje;
  v_cnv comun_agentes.agc_conversacion;
  v_texto_nota text;
  v_mensaje_json jsonb := null;
begin
  if v_cod = '' then
    return jsonb_build_object('ok', false, 'error', 'Código vacío');
  end if;

  select * into v_enr
    from comun_agentes.agc_enlace_rastreable
   where lower(enr_codigo) = v_cod
     and enr_eliminado_en is null
   limit 1;

  if v_enr.enr_id is null then
    return jsonb_build_object('ok', false, 'error', 'Enlace no encontrado');
  end if;

  insert into comun_agentes.agc_enlace_clic (
    ecl_enlace_id, ecl_negocio, ecl_respuesta_rapida_id, ecl_conversacion_id,
    ecl_es_bot, ecl_user_agent, ecl_referer
  ) values (
    v_enr.enr_id, v_enr.enr_negocio, v_enr.enr_respuesta_rapida_id, v_enr.enr_conversacion_id,
    v_es_bot, left(nullif(btrim(coalesce(p_user_agent, '')), ''), 400), left(nullif(btrim(coalesce(p_referer, '')), ''), 400)
  );

  if not v_es_bot then
    update comun_agentes.agc_enlace_rastreable
       set enr_clics_conteo = enr_clics_conteo + 1,
           enr_primer_clic_en = coalesce(enr_primer_clic_en, now()),
           enr_ultimo_clic_en = now(),
           enr_actualizado_en = now()
     where enr_id = v_enr.enr_id
     returning * into v_enr;

    if v_enr.enr_conversacion_id is not null then
      select * into v_cnv
        from comun_agentes.agc_conversacion
       where cnv_id = v_enr.enr_conversacion_id
         and cnv_eliminado_en is null;

      select exists (
        select 1
          from comun_agentes.agc_mensaje m
         where m.msg_conversacion_id = v_enr.enr_conversacion_id
           and m.msg_origen = 'NOTA_INTERNA'
           and m.msg_detalle_mensaje->>'tipo_nota' = 'CLIC_ENLACE'
           and m.msg_detalle_mensaje->>'enlace_id' = v_enr.enr_id::text
           and m.msg_creado_en >= now() - interval '60 seconds'
      ) into v_existe_reciente;

      if not v_existe_reciente then
        v_texto_nota := case
          when v_enr.enr_clics_conteo > 1 then '🔗 El cliente volvió a abrir «' || v_enr.enr_titulo || '» (clic #' || v_enr.enr_clics_conteo || ')'
          else '🔗 El cliente abrió «' || v_enr.enr_titulo || '»'
        end;

        insert into comun_agentes.agc_mensaje (
          msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
          msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
        ) values (
          v_enr.enr_negocio, v_enr.enr_conversacion_id, 'NOTA_INTERNA', 'Enlace',
          v_texto_nota, 'TEXTO', 'ENVIADO',
          jsonb_strip_nulls(jsonb_build_object(
            'tipo_nota', 'CLIC_ENLACE',
            'enlace_id', v_enr.enr_id,
            'codigo', v_enr.enr_codigo,
            'respuesta_rapida_id', v_enr.enr_respuesta_rapida_id,
            'titulo', v_enr.enr_titulo,
            'boton_texto', v_enr.enr_boton_texto,
            'url_destino', v_enr.enr_url_destino,
            'clic_numero', v_enr.enr_clics_conteo
          ))
        )
        returning * into v_nota;

        v_mensaje_json := jsonb_build_object(
          'id', v_nota.msg_id,
          'origen', v_nota.msg_origen,
          'autorUsuarioId', null,
          'autorNombre', v_nota.msg_autor_nombre,
          'contenido', v_nota.msg_contenido,
          'tipoContenido', v_nota.msg_tipo_contenido,
          'estadoEntrega', v_nota.msg_estado_entrega,
          'detalle', v_nota.msg_detalle_mensaje,
          'creadoEn', v_nota.msg_creado_en
        );
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'urlDestino', v_enr.enr_url_destino,
    'negocio', v_enr.enr_negocio,
    'conversacionId', v_enr.enr_conversacion_id,
    'claveHilo', v_cnv.cnv_clave_hilo,
    'remitenteNombre', v_cnv.cnv_remitente_nombre,
    'mensajeNota', v_mensaje_json
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_registrar_clic_enlace(text, boolean, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_registrar_clic_enlace(text, boolean, text, text) to anon, authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 8. RPC de estadísticas de uso de respuestas rápidas, clics y CTR
-- -----------------------------------------------------------------------------

create or replace function comun_comercio.com_fn_omnicanal_estadisticas_respuestas_y_clics(
  p_negocio text,
  p_dias integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_inicio_hoy_ec timestamptz;
  v_umbral timestamptz := null;
  v_usos_totales integer := 0;
  v_enlaces_enviados integer := 0;
  v_clics_reales integer := 0;
  v_enlaces_con_clic integer := 0;
  v_ctr numeric := 0;
  v_top_respuestas jsonb := '[]'::jsonb;
  v_ultimos_clics jsonb := '[]'::jsonb;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Acceso restringido al equipo de ventas y administración.');
  end if;

  if p_dias is not null then
    v_inicio_hoy_ec := (date_trunc('day', now() at time zone 'America/Guayaquil')) at time zone 'America/Guayaquil';
    v_umbral := v_inicio_hoy_ec - (greatest(0, p_dias) * interval '1 day');
  end if;

  select count(*)::integer
    into v_enlaces_enviados
    from comun_agentes.agc_enlace_rastreable e
   where e.enr_negocio = v_negocio
     and e.enr_eliminado_en is null
     and (v_umbral is null or e.enr_creado_en >= v_umbral);

  select
    count(*)::integer,
    count(distinct c.ecl_enlace_id)::integer
    into v_clics_reales, v_enlaces_con_clic
    from comun_agentes.agc_enlace_clic c
   where c.ecl_negocio = v_negocio
     and c.ecl_eliminado_en is null
     and c.ecl_es_bot = false
     and (v_umbral is null or c.ecl_creado_en >= v_umbral);

  with por_respuesta as (
    select
      r.rrp_id as id,
      r.rrp_atajo as atajo,
      r.rrp_titulo as titulo,
      r.rrp_categoria as categoria,
      r.rrp_detalle_respuesta->>'boton_texto' as boton_texto,
      r.rrp_detalle_respuesta->>'boton_url' as boton_url,
      case
        when v_umbral is null then greatest(
          coalesce(r.rrp_uso_conteo, 0),
          coalesce((
            select count(*)::integer
            from comun_agentes.agc_respuesta_rapida_uso u
            where u.rru_respuesta_rapida_id = r.rrp_id
              and u.rru_eliminado_en is null
          ), 0)
        )
        else coalesce((
          select count(*)::integer
          from comun_agentes.agc_respuesta_rapida_uso u
          where u.rru_respuesta_rapida_id = r.rrp_id
            and u.rru_eliminado_en is null
            and u.rru_creado_en >= v_umbral
        ), 0)
      end as usos,
      coalesce((
        select count(*)::integer
        from comun_agentes.agc_enlace_rastreable e
        where e.enr_respuesta_rapida_id = r.rrp_id
          and e.enr_eliminado_en is null
          and (v_umbral is null or e.enr_creado_en >= v_umbral)
      ), 0) as botones_enviados,
      coalesce((
        select count(*)::integer
        from comun_agentes.agc_enlace_clic c
        where c.ecl_respuesta_rapida_id = r.rrp_id
          and c.ecl_eliminado_en is null
          and c.ecl_es_bot = false
          and (v_umbral is null or c.ecl_creado_en >= v_umbral)
      ), 0) as clics,
      coalesce((
        select count(distinct c.ecl_enlace_id)::integer
        from comun_agentes.agc_enlace_clic c
        where c.ecl_respuesta_rapida_id = r.rrp_id
          and c.ecl_eliminado_en is null
          and c.ecl_es_bot = false
          and (v_umbral is null or c.ecl_creado_en >= v_umbral)
      ), 0) as enlaces_con_clic
    from comun_agentes.agc_respuesta_rapida r
    where r.rrp_negocio = v_negocio
      and r.rrp_activo = true
      and r.rrp_eliminado_en is null
  )
  select
    coalesce(sum(pr.usos), 0)::integer,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', x.id,
          'atajo', x.atajo,
          'titulo', x.titulo,
          'categoria', x.categoria,
          'botonTexto', x.boton_texto,
          'botonUrl', x.boton_url,
          'usos', x.usos,
          'botonesEnviados', x.botones_enviados,
          'clics', x.clics,
          'ctrPorcentaje', case
            when x.botones_enviados > 0 then least(100.0, round((x.enlaces_con_clic::numeric / x.botones_enviados::numeric) * 100, 1))
            else 0
          end
        )
      )
      from (
        select *
        from por_respuesta
        where (usos + botones_enviados + clics) > 0
        order by clics desc, usos desc, botones_enviados desc, titulo asc
        limit 40
      ) x
    ), '[]'::jsonb)
  into v_usos_totales, v_top_respuestas
  from por_respuesta pr;

  v_ctr := case
    when v_enlaces_enviados > 0 then least(100.0, round((v_enlaces_con_clic::numeric / v_enlaces_enviados::numeric) * 100, 1))
    else 0
  end;

  select coalesce(jsonb_agg(item), '[]'::jsonb)
    into v_ultimos_clics
    from (
      select
        jsonb_build_object(
          'id', c.ecl_id,
          'enlaceId', e.enr_id,
          'conversacionId', c.ecl_conversacion_id,
          'clienteNombre', coalesce(cnv.cnv_remitente_nombre, 'Cliente'),
          'titulo', e.enr_titulo,
          'botonTexto', e.enr_boton_texto,
          'urlDestino', e.enr_url_destino,
          'creadoEn', c.ecl_creado_en
        ) as item
      from comun_agentes.agc_enlace_clic c
      join comun_agentes.agc_enlace_rastreable e on e.enr_id = c.ecl_enlace_id
      left join comun_agentes.agc_conversacion cnv on cnv.cnv_id = c.ecl_conversacion_id
      where c.ecl_negocio = v_negocio
        and c.ecl_eliminado_en is null
        and c.ecl_es_bot = false
        and (v_umbral is null or c.ecl_creado_en >= v_umbral)
      order by c.ecl_creado_en desc
      limit 30
    ) lc;

  return jsonb_build_object(
    'ok', true,
    'totales', jsonb_build_object(
      'usosTotales', v_usos_totales,
      'enlacesEnviados', v_enlaces_enviados,
      'clicsReales', v_clics_reales,
      'enlacesConClic', v_enlaces_con_clic,
      'ctrPorcentaje', v_ctr
    ),
    'topRespuestas', v_top_respuestas,
    'ultimosClics', v_ultimos_clics
  );
end;
$$;

revoke execute on function comun_comercio.com_fn_omnicanal_estadisticas_respuestas_y_clics(text, integer) from public, anon;
grant execute on function comun_comercio.com_fn_omnicanal_estadisticas_respuestas_y_clics(text, integer) to authenticated, service_role;
