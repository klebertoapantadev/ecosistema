-- RPC en esquema expuesto `comun_comercio` para cerrar, reabrir o eliminar hilos
-- de comentarios públicos de Facebook / Instagram (`comun_agentes.agc_comentario_meta`),
-- ya que `comun_agentes` no está expuesto directamente en PostgREST (devolvía HTTP 406).

create or replace function comun_comercio.com_fn_omnicanal_gestionar_comentario_meta(
  p_negocio text,
  p_clave_grupo text,
  p_accion text,
  p_detalle jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_clave text := lower(btrim(coalesce(p_clave_grupo, '')));
  v_accion text := upper(btrim(coalesce(p_accion, '')));
  v_ahora timestamptz := now();
  v_afectados integer := 0;
begin
  if v_clave = '' then
    return jsonb_build_object('ok', false, 'error', 'Identificador de hilo de comentario vacío.');
  end if;

  if v_accion = 'ELIMINAR' then
    if not (
      comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio)
      or comun_seguridad.seg_fn_es_admin_negocio(v_negocio)
      or comun_seguridad.seg_fn_es_superadmin()
    ) then
      return jsonb_build_object(
        'ok', false,
        'error', 'Permiso denegado: solo un Administrador puede eliminar comentarios.'
      );
    end if;

    update comun_agentes.agc_comentario_meta
       set cmm_eliminado_en = v_ahora,
           cmm_actualizado_en = v_ahora
     where cmm_negocio = v_negocio
       and cmm_eliminado_en is null
       and (
         (case when cmm_canal = 'instagram' then 'instagram' else 'facebook' end)
         || ':' ||
         regexp_replace(
           lower(btrim(coalesce(nullif(cmm_autor_nombre, ''), cmm_comentario_externo_id, cmm_id::text))),
           '\s+',
           '-',
           'g'
         )
       ) = v_clave;

    get diagnostics v_afectados = row_count;
    return jsonb_build_object('ok', true, 'afectados', v_afectados);
  elsif v_accion = 'ACTUALIZAR' then
    if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
      return jsonb_build_object(
        'ok', false,
        'error', 'Sin permisos para actualizar comentarios.'
      );
    end if;

    update comun_agentes.agc_comentario_meta
       set cmm_detalle_comentario = coalesce(cmm_detalle_comentario, '{}'::jsonb) || coalesce(p_detalle, '{}'::jsonb),
           cmm_actualizado_en = v_ahora
     where cmm_negocio = v_negocio
       and cmm_eliminado_en is null
       and (
         (case when cmm_canal = 'instagram' then 'instagram' else 'facebook' end)
         || ':' ||
         regexp_replace(
           lower(btrim(coalesce(nullif(cmm_autor_nombre, ''), cmm_comentario_externo_id, cmm_id::text))),
           '\s+',
           '-',
           'g'
         )
       ) = v_clave;

    get diagnostics v_afectados = row_count;
    return jsonb_build_object('ok', true, 'afectados', v_afectados);
  else
    return jsonb_build_object('ok', false, 'error', 'Acción no válida: ' || v_accion);
  end if;
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_gestionar_comentario_meta(text, text, text, jsonb) from public;
grant execute on function comun_comercio.com_fn_omnicanal_gestionar_comentario_meta(text, text, text, jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
