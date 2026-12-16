-- ============================================================================
-- Migración: Imagen adjunta en respuestas rápidas, plantillas de domicilio con
-- auto de reparto y unificación de identidad de agente a Carolina
-- Fecha: 2026-12-16
-- Descripción:
--   1. Actualiza `com_fn_omnicanal_guardar_respuesta_rapida` para aceptar `p_imagen_url`
--      (9no parámetro opcional) y almacenarlo en `rrp_detalle_respuesta->>'imagen_url'`.
--   2. Actualiza `com_fn_omnicanal_obtener_tablero` para exponer `imagenUrl` en
--      `respuestasRapidas`.
--   3. Actualiza `com_fn_omnicanal_enviar_respuesta_sistema_whatsapp` para usar
--      `'Carolina — Asesora Floral'` como respaldo cuando no haya nombre configurado.
--   4. Agrega `com_fn_omnicanal_obtener_respuesta_rapida_webhook(p_token, p_atajo)`
--      para que el webhook de WhatsApp lea el texto y la imagen vigentes editados
--      en Respuestas Rápidas (`/domicilio` y `/domiciliocondolencias`).
--   5. Actualiza `comun_configuracion.cfg_aria` de Tinkay a `'Carolina — Asesora Floral'`.
--   6. Inserta/actualiza las respuestas rápidas `/domicilio` (auto + box) y
--      /domiciliocondolencias (auto + pedestal) para Tinkay.
-- ============================================================================

-- -----------------------------------------------------------------------------
-- 1. Actualizar com_fn_omnicanal_guardar_respuesta_rapida con p_imagen_url
-- -----------------------------------------------------------------------------

drop function if exists comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text);

create or replace function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(
  p_negocio text,
  p_atajo text,
  p_titulo text,
  p_categoria text,
  p_contenido text,
  p_id uuid default null,
  p_boton_texto text default null,
  p_boton_url text default null,
  p_imagen_url text default null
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
  v_imagen_url text := nullif(btrim(coalesce(p_imagen_url, '')), '');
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

  if v_imagen_url is not null and v_imagen_url !~* '^https?://' then
    return jsonb_build_object('ok', false, 'error', 'La URL de la imagen debe iniciar con https:// o http://');
  end if;

  v_detalle_patch := jsonb_build_object(
    'boton_texto', case when v_boton_url is not null then coalesce(v_boton_texto, 'Ver ejemplos') else null end,
    'boton_url', v_boton_url,
    'imagen_url', v_imagen_url
  );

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
      'imagenUrl', nullif(btrim(coalesce(v_rrp.rrp_detalle_respuesta->>'imagen_url', '')), ''),
      'clicsConteo', v_clics
    )
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text, text) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 2. Actualizar com_fn_omnicanal_obtener_tablero para exponer imagenUrl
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
      'imagenUrl', nullif(btrim(coalesce(r.rrp_detalle_respuesta->>'imagen_url', '')), ''),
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

revoke all on function comun_comercio.com_fn_omnicanal_obtener_tablero(text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_obtener_tablero(text) to authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 3. Actualizar respaldo de nombre a Carolina en com_fn_omnicanal_enviar_respuesta_sistema_whatsapp
-- -----------------------------------------------------------------------------

create or replace function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_whatsapp(
  p_token text,
  p_conversacion_id uuid,
  p_texto text,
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
  v_texto text := btrim(coalesce(p_texto, ''));
  v_img text := nullif(btrim(coalesce(p_imagen_url, '')), '');
  v_envio_wa jsonb;
  v_msg_bot comun_agentes.agc_mensaje;
begin
  if v_texto = '' then
    return jsonb_build_object('ok', false, 'error', 'Texto de respuesta vacío.');
  end if;

  select * into v_aria
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_aria.ari_id is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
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

  if v_cnv.cnv_ia_bloqueada_permanente or v_cnv.cnv_estado_atencion = 'EN_ATENCION_ASESORA' then
    return jsonb_build_object('ok', true, 'silenciado', true);
  end if;

  if v_cnv.cnv_linea_whatsapp_id is not null then
    select * into v_linea
    from comun_agentes.agc_linea_whatsapp
    where lwa_id = v_cnv.cnv_linea_whatsapp_id
      and lwa_eliminado_en is null;
  end if;

  v_envio_wa := comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(
    v_negocio,
    coalesce(nullif(v_cnv.cnv_remitente_telefono, ''), v_cnv.cnv_remitente_id),
    v_texto,
    v_img,
    null,
    null,
    v_cnv.cnv_linea_whatsapp_id,
    true,
    p_inbound_message_id,
    2.5
  );

  insert into comun_agentes.agc_mensaje (
    msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
    msg_contenido, msg_tipo_contenido, msg_id_externo, msg_estado_entrega, msg_detalle_mensaje
  ) values (
    v_negocio, v_cnv.cnv_id, 'BOT_ARIA', coalesce(nullif(btrim(v_aria.ari_nombre_agente), ''), 'Carolina — Asesora Floral'),
    v_texto, case when v_img is not null then 'IMAGEN' else 'TEXTO' end,
    v_envio_wa->>'idExterno',
    case when coalesce((v_envio_wa->>'ok')::boolean, false) then 'ENVIADO' else 'FALLIDO' end,
    jsonb_strip_nulls(jsonb_build_object(
      'canal', 'whatsapp',
      'linea_codigo', v_linea.lwa_codigo,
      'emisor', v_envio_wa->>'emisor',
      'imagen_url', v_img,
      'mensajes_enviados', v_envio_wa->'mensajesEnviados',
      'origen_respuesta', 'RESPUESTA_RAPIDA_SISTEMA',
      'error_whatsapp', case when not coalesce((v_envio_wa->>'ok')::boolean, false) then v_envio_wa->>'error' else null end
    ))
  )
  returning * into v_msg_bot;

  update comun_agentes.agc_conversacion
     set cnv_ultimo_mensaje_texto = left(v_texto, 280),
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
    'autorNombre', v_msg_bot.msg_autor_nombre,
    'estadoAtencion', v_cnv.cnv_estado_atencion,
    'visibilidad', v_cnv.cnv_visibilidad,
    'titularPrivadoId', v_cnv.cnv_titular_privado_id
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_whatsapp(text, uuid, text, text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_enviar_respuesta_sistema_whatsapp(text, uuid, text, text, text) to anon, authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 4. RPC auxiliar para leer una respuesta rápida desde el webhook de WhatsApp
-- -----------------------------------------------------------------------------

create or replace function comun_comercio.com_fn_omnicanal_obtener_respuesta_rapida_webhook(
  p_token text,
  p_atajo text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_atajo text := case
    when left(btrim(coalesce(p_atajo, '')), 1) = '/' then lower(btrim(p_atajo))
    else '/' || lower(btrim(coalesce(p_atajo, '')))
  end;
  v_negocio text;
  v_rrp record;
begin
  select a.ari_negocio into v_negocio
  from comun_configuracion.cfg_aria a
  where a.ari_eliminado_en is null
    and btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = v_token
  limit 1;

  if v_negocio is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  select * into v_rrp
  from comun_agentes.agc_respuesta_rapida r
  where r.rrp_negocio = v_negocio
    and r.rrp_eliminado_en is null
    and r.rrp_activo = true
    and lower(btrim(r.rrp_atajo)) = v_atajo
  limit 1;

  if v_rrp.rrp_id is null then
    return jsonb_build_object('ok', true, 'encontrada', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'encontrada', true,
    'id', v_rrp.rrp_id,
    'atajo', v_rrp.rrp_atajo,
    'titulo', v_rrp.rrp_titulo,
    'categoria', v_rrp.rrp_categoria,
    'contenido', v_rrp.rrp_contenido,
    'imagenUrl', nullif(btrim(coalesce(v_rrp.rrp_detalle_respuesta->>'imagen_url', '')), ''),
    'botonTexto', nullif(btrim(coalesce(v_rrp.rrp_detalle_respuesta->>'boton_texto', '')), ''),
    'botonUrl', nullif(btrim(coalesce(v_rrp.rrp_detalle_respuesta->>'boton_url', '')), '')
  );
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_obtener_respuesta_rapida_webhook(text, text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_obtener_respuesta_rapida_webhook(text, text) to anon, authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 5. Unificar identidad del agente de Tinkay como Carolina
-- -----------------------------------------------------------------------------

update comun_configuracion.cfg_aria
   set ari_nombre_agente = 'Carolina — Asesora Floral',
       ari_actualizado_en = now()
 where ari_negocio = 'tinkay'
   and ari_eliminado_en is null;


-- -----------------------------------------------------------------------------
-- 6. Crear/actualizar respuestas rápidas reutilizables de domicilio con fotos del auto
-- -----------------------------------------------------------------------------

insert into comun_agentes.agc_respuesta_rapida (
  rrp_negocio, rrp_atajo, rrp_titulo, rrp_categoria, rrp_contenido, rrp_detalle_respuesta
)
values
  (
    'tinkay',
    '/domicilio',
    'Servicio a Domicilio — Arreglos y Box',
    'Logística',
    E'¡Sí! Contamos con servicio a domicilio propio en Quito y alrededores 🚐💐. El envío es *gratuito* en el Centro-Norte de la ciudad (para otros sectores se calcula según la ubicación).\n\n¿Podría compartirme la ubicación de entrega (enlace de Google Maps, dirección o sector) para coordinar su pedido? 📍😊',
    jsonb_build_object(
      'imagen_url', 'https://www.tinkay.net/img/entregas/auto-reparto-arreglos.jpg',
      'uso_sistema', 'domicilio_general'
    )
  ),
  (
    'tinkay',
    '/domiciliocondolencias',
    'Servicio a Domicilio — Condolencias',
    'Logística',
    E'Sí, contamos con servicio a domicilio propio en Quito y alrededores 🤍. El envío es *gratuito* en el Centro-Norte de la ciudad (para otros sectores se calcula según la ubicación).\n\nPor favor compárteme la ubicación de entrega (enlace de Google Maps, dirección o sector) para coordinar oportunamente su pedido. 📍',
    jsonb_build_object(
      'imagen_url', 'https://www.tinkay.net/img/entregas/auto-reparto-condolencias.jpg',
      'uso_sistema', 'domicilio_condolencias'
    )
  )
on conflict (rrp_negocio, rrp_atajo) where rrp_eliminado_en is null
do update set
  rrp_titulo = excluded.rrp_titulo,
  rrp_categoria = excluded.rrp_categoria,
  rrp_contenido = excluded.rrp_contenido,
  rrp_detalle_respuesta = jsonb_strip_nulls(
    coalesce(comun_agentes.agc_respuesta_rapida.rrp_detalle_respuesta, '{}'::jsonb) || excluded.rrp_detalle_respuesta
  ),
  rrp_activo = true,
  rrp_actualizado_en = now();
