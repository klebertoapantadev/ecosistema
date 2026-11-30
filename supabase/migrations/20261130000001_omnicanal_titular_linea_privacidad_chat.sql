-- =============================================================================
-- Permitir al dueño/titular de una línea WhatsApp (`lwa_titular_usuario_id`)
-- cambiar sus propios chats y contactos entre Privado (`SOLO_TITULAR` /
-- `IGNORAR_TOTAL`) y Ventas (`EQUIPO_VENTAS`), sin otorgarle acceso a otras
-- líneas ni a chats privados de otros usuarios.
-- =============================================================================

create or replace function comun_comercio.com_fn_omnicanal_marcar_chat_privacidad(
  p_negocio text,
  p_conversacion_id uuid,
  p_accion text,
  p_politica_personal text default 'SOLO_TITULAR'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_es_admin boolean := false;
  v_es_titular_linea boolean := false;
  v_accion text := upper(btrim(coalesce(p_accion, '')));
  v_pol text := upper(btrim(coalesce(p_politica_personal, 'SOLO_TITULAR')));
  v_cnv comun_agentes.agc_conversacion;
  v_e164 text;
  v_u9 text;
  v_cdo_id uuid;
  v_actor text;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para modificar la privacidad de este chat.');
  end if;

  v_es_admin := comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio);

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv.cnv_visibilidad, v_cnv.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'No tienes acceso a esta conversación privada.');
  end if;

  -- Verificar si el usuario autenticado es el titular/dueño de la línea WhatsApp de este chat
  if v_cnv.cnv_linea_whatsapp_id is not null and v_uid is not null then
    select exists (
      select 1
      from comun_agentes.agc_linea_whatsapp lw
      where lw.lwa_id = v_cnv.cnv_linea_whatsapp_id
        and lw.lwa_negocio = v_negocio
        and lw.lwa_eliminado_en is null
        and lw.lwa_titular_usuario_id = v_uid
    ) into v_es_titular_linea;
  end if;

  if v_pol = 'SOLO_ADMIN' then
    v_pol := 'OCULTO_ADMIN';
  end if;
  if v_pol not in ('IGNORAR_TOTAL', 'OCULTO_ADMIN', 'SOLO_TITULAR') then
    v_pol := 'SOLO_TITULAR';
  end if;
  -- Un titular de línea que no es Admin no debe bloquearse a sí mismo con OCULTO_ADMIN
  if not v_es_admin and v_pol = 'OCULTO_ADMIN' then
    v_pol := 'SOLO_TITULAR';
  end if;

  select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo, 'Equipo')
    into v_actor
    from comun_seguridad.seg_usuario u
   where u.usu_id = v_uid;

  v_e164 := comun_agentes.agc_fn_normalizar_telefono_e164(coalesce(v_cnv.cnv_remitente_telefono, v_cnv.cnv_remitente_id));
  v_u9 := comun_agentes.agc_fn_ultimos9_telefono(v_e164);

  if v_accion = 'MARCAR_PERSONAL' then
    if not v_es_admin
       and not v_es_titular_linea
       and v_cnv.cnv_titular_privado_id is distinct from v_uid then
      return jsonb_build_object('ok', false, 'error', 'Solo un Administrador o el dueño de esta línea WhatsApp puede marcar el chat como Personal.');
    end if;

    if v_e164 <> '' and length(v_u9) >= 8 then
      insert into comun_agentes.agc_contacto_directorio (
        cdo_negocio, cdo_telefono_e164, cdo_telefono_ultimos9,
        cdo_nombre_consolidado, cdo_correo,
        cdo_clasificacion, cdo_politica_ia, cdo_visibilidad,
        cdo_titular_usuario_id
      ) values (
        v_negocio, v_e164, v_u9,
        coalesce(nullif(btrim(v_cnv.cnv_remitente_nombre), ''), v_e164), v_cnv.cnv_remitente_correo,
        'PERSONAL', 'SIEMPRE_MANUAL', case when v_pol = 'OCULTO_ADMIN' then 'SOLO_ADMIN' else v_pol end,
        v_uid
      )
      on conflict (cdo_negocio, cdo_telefono_ultimos9) where cdo_eliminado_en is null
      do update set
        cdo_clasificacion = 'PERSONAL',
        cdo_politica_ia = 'SIEMPRE_MANUAL',
        cdo_visibilidad = case when v_pol = 'OCULTO_ADMIN' then 'SOLO_ADMIN' else v_pol end,
        cdo_titular_usuario_id = case when v_pol in ('SOLO_TITULAR', 'IGNORAR_TOTAL') then v_uid else coalesce(comun_agentes.agc_contacto_directorio.cdo_titular_usuario_id, v_uid) end,
        cdo_actualizado_en = now()
      returning cdo_id into v_cdo_id;

      insert into comun_agentes.agc_contacto_fuente (
        cfu_negocio, cfu_contacto_id, cfu_propietario_usuario_id,
        cfu_linea_whatsapp_id, cfu_origen, cfu_nombre_original,
        cfu_clasificacion_origen, cfu_politica_personal
      ) values (
        v_negocio, v_cdo_id, v_uid,
        v_cnv.cnv_linea_whatsapp_id, 'MANUAL_CHAT',
        coalesce(nullif(btrim(v_cnv.cnv_remitente_nombre), ''), v_e164),
        'PERSONAL', v_pol
      )
      on conflict (
        cfu_contacto_id,
        coalesce(cfu_linea_whatsapp_id, '00000000-0000-0000-0000-000000000000'::uuid),
        coalesce(cfu_propietario_usuario_id, '00000000-0000-0000-0000-000000000000'::uuid)
      ) where cfu_eliminado_en is null
      do update set
        cfu_clasificacion_origen = 'PERSONAL',
        cfu_politica_personal = v_pol,
        cfu_actualizado_en = now();
    end if;

    if v_pol = 'IGNORAR_TOTAL' then
      update comun_agentes.agc_conversacion
         set cnv_contacto_directorio_id = coalesce(v_cdo_id, cnv_contacto_directorio_id),
             cnv_ia_bloqueada_permanente = true,
             cnv_estado_atencion = 'EN_ATENCION_ASESORA',
             cnv_asesora_asignada_id = null,
             cnv_visibilidad = 'SOLO_TITULAR',
             cnv_titular_privado_id = v_uid,
             cnv_eliminado_en = now(),
             cnv_actualizado_en = now()
       where cnv_id = p_conversacion_id;
    else
      update comun_agentes.agc_conversacion
         set cnv_contacto_directorio_id = coalesce(v_cdo_id, cnv_contacto_directorio_id),
             cnv_ia_bloqueada_permanente = true,
             cnv_estado_atencion = 'EN_ATENCION_ASESORA',
             cnv_asesora_asignada_id = null,
             cnv_visibilidad = case when v_pol = 'SOLO_TITULAR' then 'SOLO_TITULAR' else 'SOLO_ADMIN' end,
             cnv_titular_privado_id = case when v_pol = 'SOLO_TITULAR' then v_uid else coalesce(cnv_titular_privado_id, v_uid) end,
             cnv_actualizado_en = now()
       where cnv_id = p_conversacion_id;

      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_usuario_id, msg_autor_nombre, msg_contenido, msg_tipo_contenido
      ) values (
        v_negocio, p_conversacion_id, 'SISTEMA', v_uid, v_actor,
        case
          when v_pol = 'SOLO_TITULAR'
            then v_actor || ' convirtió este chat en Personal (Solo yo · oculto a todos los demás usuarios e IA bloqueada).'
          else v_actor || ' marcó este contacto como Personal (oculto a Ventas · visible solo para Administradores).'
        end,
        'TEXTO'
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'accion', 'MARCAR_PERSONAL',
      'politicaPersonal', v_pol,
      'ocultoConsola', (v_pol = 'IGNORAR_TOTAL'),
      'visibilidad', case when v_pol = 'OCULTO_ADMIN' then 'SOLO_ADMIN' else 'SOLO_TITULAR' end,
      'titularPrivadoId', v_uid
    );

  elsif v_accion in ('PASAR_A_VENTAS', 'ACTIVAR_IA_CLIENTE') then
    if not v_es_admin
       and not v_es_titular_linea
       and not (v_cnv.cnv_visibilidad = 'SOLO_TITULAR' and v_cnv.cnv_titular_privado_id = v_uid)
       and v_cnv.cnv_visibilidad <> 'EQUIPO_VENTAS' then
      return jsonb_build_object('ok', false, 'error', 'Solo el titular de la línea o un Administrador puede devolver un chat privado hacia Ventas.');
    end if;

    if v_e164 <> '' and length(v_u9) >= 8 then
      insert into comun_agentes.agc_contacto_directorio (
        cdo_negocio, cdo_telefono_e164, cdo_telefono_ultimos9,
        cdo_nombre_consolidado, cdo_correo,
        cdo_clasificacion, cdo_politica_ia, cdo_visibilidad,
        cdo_titular_usuario_id, cdo_cliente_id, cdo_usuario_id
      ) values (
        v_negocio, v_e164, v_u9,
        coalesce(nullif(btrim(v_cnv.cnv_remitente_nombre), ''), v_e164), v_cnv.cnv_remitente_correo,
        'CLIENTE',
        case when v_accion = 'ACTIVAR_IA_CLIENTE' then 'AUTO_IA' else 'SEGUN_LINEA' end,
        'EQUIPO_VENTAS',
        v_uid, v_cnv.cnv_cliente_id, v_cnv.cnv_usuario_id
      )
      on conflict (cdo_negocio, cdo_telefono_ultimos9) where cdo_eliminado_en is null
      do update set
        cdo_clasificacion = 'CLIENTE',
        cdo_politica_ia = case when v_accion = 'ACTIVAR_IA_CLIENTE' then 'AUTO_IA' else 'SEGUN_LINEA' end,
        cdo_visibilidad = 'EQUIPO_VENTAS',
        cdo_actualizado_en = now()
      returning cdo_id into v_cdo_id;

      -- Sincronizar fuentes del titular/línea para que futuros mensajes no vuelvan a quedar en PERSONAL
      if v_cdo_id is not null then
        update comun_agentes.agc_contacto_fuente
           set cfu_clasificacion_origen = 'CLIENTE',
               cfu_politica_personal = 'EQUIPO_VENTAS',
               cfu_actualizado_en = now()
         where cfu_contacto_id = v_cdo_id
           and cfu_eliminado_en is null
           and (
             v_es_admin
             or cfu_propietario_usuario_id = v_uid
             or (v_cnv.cnv_linea_whatsapp_id is not null and cfu_linea_whatsapp_id = v_cnv.cnv_linea_whatsapp_id)
           );
      end if;
    end if;

    update comun_agentes.agc_conversacion
       set cnv_contacto_directorio_id = coalesce(v_cdo_id, cnv_contacto_directorio_id),
           cnv_ia_bloqueada_permanente = false,
           cnv_visibilidad = 'EQUIPO_VENTAS',
           cnv_titular_privado_id = null,
           cnv_estado_atencion = case when v_accion = 'ACTIVAR_IA_CLIENTE' then 'BOT_ACTIVO' else cnv_estado_atencion end,
           cnv_actualizado_en = now()
     where cnv_id = p_conversacion_id;

    insert into comun_agentes.agc_mensaje (
      msg_negocio, msg_conversacion_id, msg_origen, msg_autor_usuario_id, msg_autor_nombre, msg_contenido, msg_tipo_contenido
    ) values (
      v_negocio, p_conversacion_id, 'SISTEMA', v_uid, v_actor,
      case
        when v_accion = 'ACTIVAR_IA_CLIENTE'
          then v_actor || ' clasificó este contacto como Cliente y activó respuesta automática con ARIA.'
        else v_actor || ' clasificó este contacto como Cliente y lo habilitó para el equipo de Ventas.'
      end,
      'TEXTO'
    );

    return jsonb_build_object(
      'ok', true,
      'accion', v_accion,
      'visibilidad', 'EQUIPO_VENTAS',
      'estadoAtencion', case when v_accion = 'ACTIVAR_IA_CLIENTE' then 'BOT_ACTIVO' else v_cnv.cnv_estado_atencion end
    );
  end if;

  return jsonb_build_object('ok', false, 'error', 'Acción de privacidad no reconocida.');
end;
$$;

-- También permitir al dueño de la agenda/fuente o titular de línea editar sus propios contactos en el Directorio
create or replace function comun_comercio.com_fn_omnicanal_actualizar_contacto_directorio(
  p_negocio text,
  p_contacto_id uuid,
  p_nombre text default null,
  p_correo text default null,
  p_clasificacion text default null,
  p_politica_ia text default null,
  p_visibilidad text default null,
  p_notas text default null,
  p_eliminar boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_es_admin boolean := false;
  v_es_aportante_o_titular boolean := false;
  v_prev comun_agentes.agc_contacto_directorio;
  v_clasif text;
  v_pol_ia text;
  v_vis text;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin permisos para modificar contactos.');
  end if;

  v_es_admin := comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio);

  select * into v_prev
  from comun_agentes.agc_contacto_directorio
  where cdo_id = p_contacto_id
    and cdo_negocio = v_negocio
    and cdo_eliminado_en is null;

  if v_prev.cdo_id is null then
    return jsonb_build_object('ok', false, 'error', 'Contacto no encontrado.');
  end if;

  if not v_es_admin then
    -- No permitir que un no-admin altere contactos marcados SOLO_ADMIN o SOLO_TITULAR de otro usuario
    if v_prev.cdo_visibilidad = 'SOLO_ADMIN'
       or (v_prev.cdo_visibilidad = 'SOLO_TITULAR' and v_prev.cdo_titular_usuario_id is distinct from v_uid) then
      return jsonb_build_object('ok', false, 'error', 'No tienes permiso para modificar este contacto privado.');
    end if;

    v_es_aportante_o_titular :=
      (v_prev.cdo_titular_usuario_id = v_uid)
      or exists (
        select 1
        from comun_agentes.agc_contacto_fuente f
        where f.cfu_contacto_id = p_contacto_id
          and f.cfu_eliminado_en is null
          and f.cfu_propietario_usuario_id = v_uid
      )
      or exists (
        select 1
        from comun_agentes.agc_conversacion cv
        join comun_agentes.agc_linea_whatsapp lw on lw.lwa_id = cv.cnv_linea_whatsapp_id
        where cv.cnv_negocio = v_negocio
          and cv.cnv_eliminado_en is null
          and lw.lwa_eliminado_en is null
          and lw.lwa_titular_usuario_id = v_uid
          and (
            cv.cnv_contacto_directorio_id = p_contacto_id
            or comun_agentes.agc_fn_ultimos9_telefono(coalesce(cv.cnv_remitente_telefono, cv.cnv_remitente_id)) = v_prev.cdo_telefono_ultimos9
          )
      );

    if not v_es_aportante_o_titular then
      return jsonb_build_object('ok', false, 'error', 'Solo el titular del contacto, dueño de la línea o un Administrador puede editar este registro.');
    end if;
  end if;

  if coalesce(p_eliminar, false) then
    update comun_agentes.agc_contacto_directorio
       set cdo_eliminado_en = now(),
           cdo_actualizado_en = now()
     where cdo_id = p_contacto_id;
    return jsonb_build_object('ok', true, 'eliminado', true);
  end if;

  v_clasif := upper(coalesce(nullif(btrim(p_clasificacion), ''), v_prev.cdo_clasificacion));
  if v_clasif not in ('PERSONAL', 'CLIENTE', 'PROVEEDOR', 'EQUIPO_INTERNO', 'BLOQUEADO_SPAM') then
    v_clasif := v_prev.cdo_clasificacion;
  end if;

  v_pol_ia := upper(coalesce(nullif(btrim(p_politica_ia), ''), v_prev.cdo_politica_ia));
  if v_pol_ia not in ('SIEMPRE_MANUAL', 'AUTO_IA', 'SEGUN_LINEA') then
    v_pol_ia := v_prev.cdo_politica_ia;
  end if;
  if v_clasif <> 'CLIENTE' then
    v_pol_ia := 'SIEMPRE_MANUAL';
  end if;

  v_vis := upper(coalesce(nullif(btrim(p_visibilidad), ''), v_prev.cdo_visibilidad));
  if v_vis = 'OCULTO_ADMIN' then
    v_vis := 'SOLO_ADMIN';
  end if;
  if v_vis not in ('EQUIPO_VENTAS', 'SOLO_ADMIN', 'SOLO_TITULAR', 'IGNORAR_TOTAL') then
    v_vis := v_prev.cdo_visibilidad;
  end if;
  if not v_es_admin and v_vis = 'SOLO_ADMIN' then
    v_vis := 'SOLO_TITULAR';
  end if;

  update comun_agentes.agc_contacto_directorio
     set cdo_nombre_consolidado = coalesce(nullif(left(btrim(coalesce(p_nombre, '')), 160), ''), cdo_nombre_consolidado),
         cdo_correo = case when p_correo is not null then nullif(lower(left(btrim(p_correo), 160)), '') else cdo_correo end,
         cdo_clasificacion = v_clasif,
         cdo_politica_ia = v_pol_ia,
         cdo_visibilidad = v_vis,
         cdo_titular_usuario_id = case when v_vis in ('SOLO_TITULAR', 'IGNORAR_TOTAL') then v_uid else cdo_titular_usuario_id end,
         cdo_detalle_contacto = case
           when p_notas is not null then jsonb_set(coalesce(cdo_detalle_contacto, '{}'::jsonb), '{notas}', to_jsonb(left(btrim(p_notas), 1000)), true)
           else cdo_detalle_contacto
         end,
         cdo_actualizado_en = now()
   where cdo_id = p_contacto_id;

  -- Sincronizar fuentes del usuario actual para que concuerden con la nueva clasificación
  update comun_agentes.agc_contacto_fuente
     set cfu_clasificacion_origen = v_clasif,
         cfu_politica_personal = case when v_vis = 'SOLO_ADMIN' then 'OCULTO_ADMIN' else v_vis end,
         cfu_actualizado_en = now()
   where cfu_contacto_id = p_contacto_id
     and cfu_eliminado_en is null
     and (v_es_admin or cfu_propietario_usuario_id = v_uid);

  -- Sincronizar el bloqueo IA y visibilidad en conversaciones abiertas asociadas (solo las accesibles por este usuario)
  if v_clasif <> 'CLIENTE' then
    update comun_agentes.agc_conversacion cv
       set cnv_ia_bloqueada_permanente = true,
           cnv_estado_atencion = 'EN_ATENCION_ASESORA',
           cnv_visibilidad = case when v_vis in ('SOLO_TITULAR', 'IGNORAR_TOTAL') then 'SOLO_TITULAR' when v_vis = 'EQUIPO_VENTAS' then 'EQUIPO_VENTAS' else 'SOLO_ADMIN' end,
           cnv_titular_privado_id = case when v_vis in ('SOLO_TITULAR', 'IGNORAR_TOTAL') then v_uid else cnv_titular_privado_id end,
           cnv_eliminado_en = case when v_vis = 'IGNORAR_TOTAL' then coalesce(cnv_eliminado_en, now()) else cnv_eliminado_en end,
           cnv_actualizado_en = now()
     where cv.cnv_negocio = v_negocio
       and cv.cnv_canal = 'whatsapp'
       and cv.cnv_eliminado_en is null
       and (cv.cnv_contacto_directorio_id = p_contacto_id or comun_agentes.agc_fn_ultimos9_telefono(coalesce(cv.cnv_remitente_telefono, cv.cnv_remitente_id)) = v_prev.cdo_telefono_ultimos9)
       and (
         v_es_admin
         or cv.cnv_titular_privado_id = v_uid
         or exists (
           select 1 from comun_agentes.agc_linea_whatsapp lw
           where lw.lwa_id = cv.cnv_linea_whatsapp_id
             and lw.lwa_eliminado_en is null
             and lw.lwa_titular_usuario_id = v_uid
         )
       );
  else
    update comun_agentes.agc_conversacion cv
       set cnv_ia_bloqueada_permanente = (v_pol_ia = 'SIEMPRE_MANUAL'),
           cnv_visibilidad = case when v_vis in ('EQUIPO_VENTAS', 'SOLO_ADMIN', 'SOLO_TITULAR') then v_vis else 'EQUIPO_VENTAS' end,
           cnv_titular_privado_id = case when v_vis = 'EQUIPO_VENTAS' then null else cnv_titular_privado_id end,
           cnv_actualizado_en = now()
     where cv.cnv_negocio = v_negocio
       and cv.cnv_canal = 'whatsapp'
       and cv.cnv_eliminado_en is null
       and (cv.cnv_contacto_directorio_id = p_contacto_id or comun_agentes.agc_fn_ultimos9_telefono(coalesce(cv.cnv_remitente_telefono, cv.cnv_remitente_id)) = v_prev.cdo_telefono_ultimos9)
       and (
         v_es_admin
         or cv.cnv_titular_privado_id = v_uid
         or exists (
           select 1 from comun_agentes.agc_linea_whatsapp lw
           where lw.lwa_id = cv.cnv_linea_whatsapp_id
             and lw.lwa_eliminado_en is null
             and lw.lwa_titular_usuario_id = v_uid
         )
       );
  end if;

  return jsonb_build_object('ok', true, 'clasificacion', v_clasif, 'politicaIa', v_pol_ia, 'visibilidad', v_vis);
end;
$$;
