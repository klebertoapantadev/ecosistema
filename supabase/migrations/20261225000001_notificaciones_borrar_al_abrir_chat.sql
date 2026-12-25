-- =============================================================================
-- Migración: 20261225000001_notificaciones_borrar_al_abrir_chat.sql
-- Requerimientos: TNK-002 / PLT-009
-- Descripción:
--   Cuando alguien abre la notificación de un chat (push, campana o aviso) o abre
--   ese chat en la consola, sus notificaciones dejan de ocupar la campana:
--     · Mensajes del cliente (clave `msg-…`, no son alertas) → se BORRAN por
--       completo (fila IN_APP y su gemela PUSH).
--     · Alertas del chat (clave `alerta-…`: atención humana, audio, spam, etc.)
--       → se marcan como ELIMINADAS (quedan en la pestaña «Eliminadas»).
--   Solo afecta a las notificaciones del usuario que abre (auth.uid()).
--   Nueva función: `comun_seguridad.seg_fn_borrar_notificaciones_al_abrir(
--     p_negocio, p_identificador, p_conversacion_id)`.
-- =============================================================================

create or replace function comun_seguridad.seg_fn_borrar_notificaciones_al_abrir(
  p_negocio text default 'tinkay',
  p_identificador text default null,
  p_conversacion_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_neg text := comun_seguridad.seg_fn_normalizar_negocio(coalesce(p_negocio, 'tinkay'));
  v_codigo_corto text := comun_seguridad.seg_fn_codigo_notificacion_negocio(coalesce(p_negocio, 'tinkay'));
  v_ident text := btrim(coalesce(p_identificador, ''));
  v_base text;
  v_uuid uuid := null;
  v_conv text := btrim(coalesce(p_conversacion_id, ''));
  v_patron_chat text := null;
  v_ahora_iso text := to_jsonb(now()) #>> '{}';
  v_borradas integer := 0;
  v_marcadas integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Sesión no válida');
  end if;
  if v_ident = '' and v_conv = '' then
    return jsonb_build_object('ok', true, 'borradas', 0, 'marcadas', 0);
  end if;

  -- Identificador: uuid de la fila o clave (`inapp-msg-wa-…`, `push-…`, `msg-wa-…`)
  v_base := regexp_replace(v_ident, '^(inapp-|push-)', '');
  begin
    v_uuid := nullif(v_ident, '')::uuid;
  exception when others then
    v_uuid := null;
  end;

  -- Conversación: solo ids seguros (uuid o claves simples) para armar el patrón de la URL
  if v_conv <> '' and v_conv ~ '^[A-Za-z0-9:_.-]{6,120}$' then
    v_patron_chat := '[?&]chat=' || regexp_replace(v_conv, '([.:-])', '\\\1', 'g') || '(&|$)';
  end if;

  with objetivo as (
    select r.not_id,
           regexp_replace(coalesce(r.not_detalles->>'clave_original', ''), '^(inapp-|push-)', '') as clave_base
      from comun_notificacion.not_registro r
     where r.not_usuario_id = v_uid
       and (
         upper(r.not_negocio) = upper(v_codigo_corto)
         or comun_seguridad.seg_fn_normalizar_negocio(r.not_negocio) = v_neg
         or coalesce(r.not_detalles->>'negocio_canon', '') = v_neg
       )
       and (
         (v_uuid is not null and r.not_id = v_uuid)
         or (
           v_ident <> ''
           and coalesce(r.not_detalles->>'clave_original', '') in (
             v_ident, 'inapp-' || v_base, 'push-' || v_base, v_base
           )
         )
         or (v_patron_chat is not null and coalesce(r.not_url_accion, '') ~ v_patron_chat)
       )
  ),
  borradas as (
    delete from comun_notificacion.not_registro r
     using objetivo o
     where r.not_id = o.not_id
       and o.clave_base ~ '^msg-'
    returning 1
  ),
  marcadas as (
    update comun_notificacion.not_registro r
       set not_leido_en = coalesce(r.not_leido_en, now()),
           not_detalles = coalesce(r.not_detalles, '{}'::jsonb)
                          || jsonb_build_object('eliminada', true, 'eliminada_en', v_ahora_iso)
      from objetivo o
     where r.not_id = o.not_id
       and o.clave_base !~ '^msg-'
       and coalesce((r.not_detalles->>'eliminada')::boolean, false) = false
    returning 1
  )
  select (select count(*) from borradas), (select count(*) from marcadas)
    into v_borradas, v_marcadas;

  return jsonb_build_object('ok', true, 'borradas', v_borradas, 'marcadas', v_marcadas);
end;
$$;

revoke all on function comun_seguridad.seg_fn_borrar_notificaciones_al_abrir(text, text, text) from public, anon;
grant execute on function comun_seguridad.seg_fn_borrar_notificaciones_al_abrir(text, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
