-- =============================================================================
-- Omnicanal: Enlaces compartidos de chat (solo lectura con token revocable)
-- Cumple AGENTS.md: RLS habilitado, aud_fn_auditar_tabla(), nomenclatura enc_*,
-- PK uuid, secuencial legible y columna JSONB enc_detalle_enlace.
-- =============================================================================

create table if not exists comun_agentes.agc_enlace_compartido (
  enc_id uuid primary key default gen_random_uuid(),
  enc_secuencial bigint generated always as identity,
  enc_negocio text not null,
  enc_conversacion_id uuid not null references comun_agentes.agc_conversacion(cnv_id) on delete cascade,
  enc_token text not null unique,
  enc_incluir_notas_internas boolean not null default false,
  enc_ocultar_telefono boolean not null default false,
  enc_expira_en timestamptz null,
  enc_revocado_en timestamptz null,
  enc_creado_por uuid null,
  enc_creado_por_nombre text null,
  enc_accesos_conteo integer not null default 0,
  enc_ultimo_acceso_en timestamptz null,
  enc_detalle_enlace jsonb not null default '{}'::jsonb,
  enc_creado_en timestamptz not null default now(),
  enc_actualizado_en timestamptz not null default now(),
  enc_eliminado_en timestamptz null
);

create index if not exists idx_agc_enlace_compartido_conv_activo
  on comun_agentes.agc_enlace_compartido (enc_negocio, enc_conversacion_id, enc_creado_en desc)
  where enc_revocado_en is null and enc_eliminado_en is null;

alter table comun_agentes.agc_enlace_compartido enable row level security;

drop policy if exists "equipo_ventas_leer_enlaces_compartidos" on comun_agentes.agc_enlace_compartido;
create policy "equipo_ventas_leer_enlaces_compartidos"
  on comun_agentes.agc_enlace_compartido
  for select
  to authenticated
  using (comun_seguridad.seg_fn_es_equipo_ventas_negocio(enc_negocio));

drop policy if exists "equipo_ventas_gestionar_enlaces_compartidos" on comun_agentes.agc_enlace_compartido;
create policy "equipo_ventas_gestionar_enlaces_compartidos"
  on comun_agentes.agc_enlace_compartido
  for all
  to authenticated
  using (comun_seguridad.seg_fn_es_equipo_ventas_negocio(enc_negocio))
  with check (comun_seguridad.seg_fn_es_equipo_ventas_negocio(enc_negocio));

drop trigger if exists trg_auditoria_agc_enlace_compartido on comun_agentes.agc_enlace_compartido;
create trigger trg_auditoria_agc_enlace_compartido
  after insert or update or delete on comun_agentes.agc_enlace_compartido
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

-- 1. RPC autenticado para obtener, crear/renovar o revocar el enlace externo de una conversación
create or replace function comun_comercio.com_fn_omnicanal_gestionar_enlace_compartido(
  p_negocio text,
  p_conversacion_id uuid,
  p_accion text default 'OBTENER',
  p_expira_horas integer default 168,
  p_incluir_notas_internas boolean default false,
  p_ocultar_telefono boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path to 'extensions', 'pg_temp'
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_accion text := upper(btrim(coalesce(p_accion, 'OBTENER')));
  v_cnv comun_agentes.agc_conversacion;
  v_enlace comun_agentes.agc_enlace_compartido;
  v_uid uuid := auth.uid();
  v_nombre_creador text;
  v_token text;
  v_expira timestamptz;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Sin autorización para compartir esta conversación.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = p_conversacion_id
    and cnv_negocio = v_negocio
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'Conversación no encontrada.');
  end if;

  if not comun_agentes.agc_fn_puede_ver_conversacion(v_negocio, v_cnv.cnv_visibilidad, v_cnv.cnv_titular_privado_id, null) then
    return jsonb_build_object('ok', false, 'error', 'Conversación privada restringida a Administradores o titular.');
  end if;

  if v_accion = 'REVOCAR' then
    update comun_agentes.agc_enlace_compartido
       set enc_revocado_en = now(),
           enc_actualizado_en = now()
     where enc_negocio = v_negocio
       and enc_conversacion_id = v_cnv.cnv_id
       and enc_revocado_en is null
       and enc_eliminado_en is null;

    return jsonb_build_object('ok', true, 'enlace', null, 'revocado', true);
  end if;

  if v_accion = 'CREAR_O_RENOVAR' then
    -- Revocar cualquier enlace activo previo para mantener un único token vigente por chat
    update comun_agentes.agc_enlace_compartido
       set enc_revocado_en = now(),
           enc_actualizado_en = now()
     where enc_negocio = v_negocio
       and enc_conversacion_id = v_cnv.cnv_id
       and enc_revocado_en is null
       and enc_eliminado_en is null;

    if v_uid is not null then
      select nullif(btrim(coalesce(usu_nombres, '') || ' ' || coalesce(usu_apellidos, '')), '')
        into v_nombre_creador
        from comun_seguridad.seg_usuario
       where usu_id = v_uid;
    end if;

    v_token := encode(extensions.gen_random_bytes(24), 'hex');
    if p_expira_horas is not null and p_expira_horas > 0 then
      v_expira := now() + make_interval(hours => least(p_expira_horas, 8760));
    else
      v_expira := null;
    end if;

    insert into comun_agentes.agc_enlace_compartido (
      enc_negocio,
      enc_conversacion_id,
      enc_token,
      enc_incluir_notas_internas,
      enc_ocultar_telefono,
      enc_expira_en,
      enc_creado_por,
      enc_creado_por_nombre,
      enc_detalle_enlace
    ) values (
      v_negocio,
      v_cnv.cnv_id,
      v_token,
      coalesce(p_incluir_notas_internas, false),
      coalesce(p_ocultar_telefono, false),
      v_expira,
      v_uid,
      coalesce(v_nombre_creador, 'Equipo de Ventas'),
      jsonb_build_object('canal', v_cnv.cnv_canal, 'expira_horas', p_expira_horas)
    )
    returning * into v_enlace;
  else
    select * into v_enlace
    from comun_agentes.agc_enlace_compartido
    where enc_negocio = v_negocio
      and enc_conversacion_id = v_cnv.cnv_id
      and enc_revocado_en is null
      and enc_eliminado_en is null
      and (enc_expira_en is null or enc_expira_en > now())
    order by enc_creado_en desc
    limit 1;
  end if;

  if v_enlace.enc_id is null then
    return jsonb_build_object('ok', true, 'enlace', null);
  end if;

  return jsonb_build_object(
    'ok', true,
    'enlace', jsonb_build_object(
      'id', v_enlace.enc_id,
      'token', v_enlace.enc_token,
      'incluirNotasInternas', v_enlace.enc_incluir_notas_internas,
      'ocultarTelefono', v_enlace.enc_ocultar_telefono,
      'expiraEn', v_enlace.enc_expira_en,
      'creadoEn', v_enlace.enc_creado_en,
      'creadoPorNombre', v_enlace.enc_creado_por_nombre,
      'accesosConteo', v_enlace.enc_accesos_conteo,
      'ultimoAccesoEn', v_enlace.enc_ultimo_acceso_en
    )
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_gestionar_enlace_compartido(
  text, uuid, text, integer, boolean, boolean
) to authenticated, service_role;

-- 2. RPC público de solo lectura por token seguro (sin exponer tablas ni notas internas salvo configuración)
create or replace function comun_comercio.com_fn_omnicanal_obtener_chat_compartido_publico(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_enlace comun_agentes.agc_enlace_compartido;
  v_cnv comun_agentes.agc_conversacion;
  v_mensajes jsonb;
  v_tel_mostrar text;
  v_dv jsonb;
begin
  if length(v_token) < 24 then
    return jsonb_build_object('ok', false, 'error', 'Enlace de chat no válido.');
  end if;

  select * into v_enlace
  from comun_agentes.agc_enlace_compartido
  where enc_token = v_token
    and enc_eliminado_en is null
  limit 1;

  if v_enlace.enc_id is null then
    return jsonb_build_object('ok', false, 'error', 'Este enlace compartido no existe.');
  end if;

  if v_enlace.enc_revocado_en is not null then
    return jsonb_build_object('ok', false, 'error', 'Este enlace compartido fue revocado por el equipo.');
  end if;

  if v_enlace.enc_expira_en is not null and v_enlace.enc_expira_en <= now() then
    return jsonb_build_object('ok', false, 'error', 'Este enlace compartido ha expirado.');
  end if;

  select * into v_cnv
  from comun_agentes.agc_conversacion
  where cnv_id = v_enlace.enc_conversacion_id
    and cnv_eliminado_en is null;

  if v_cnv.cnv_id is null then
    return jsonb_build_object('ok', false, 'error', 'La conversación ya no está disponible.');
  end if;

  update comun_agentes.agc_enlace_compartido
     set enc_accesos_conteo = enc_accesos_conteo + 1,
         enc_ultimo_acceso_en = now()
   where enc_id = v_enlace.enc_id;

  if v_enlace.enc_ocultar_telefono then
    v_tel_mostrar := null;
  else
    v_tel_mostrar := nullif(btrim(coalesce(v_cnv.cnv_remitente_telefono, '')), '');
  end if;

  v_dv := coalesce(v_cnv.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', m.msg_id,
      'origen', m.msg_origen,
      'autorNombre', m.msg_autor_nombre,
      'contenido', m.msg_contenido,
      'tipoContenido', m.msg_tipo_contenido,
      'estadoEntrega', m.msg_estado_entrega,
      'creadoEn', m.msg_creado_en,
      'imagenUrl', nullif(btrim(coalesce(m.msg_detalle_mensaje->>'imagen_url', '')), ''),
      'imagenesUrls', coalesce(m.msg_detalle_mensaje->'imagenes_urls', '[]'::jsonb),
      'audioUrl', nullif(btrim(coalesce(m.msg_detalle_mensaje->>'audio_url', '')), ''),
      'documentoUrl', nullif(btrim(coalesce(m.msg_detalle_mensaje->>'documento_url', '')), ''),
      'documentoNombre', nullif(btrim(coalesce(m.msg_detalle_mensaje->>'documento_nombre', '')), '')
    ) order by m.msg_creado_en asc
  ), '[]'::jsonb)
  into v_mensajes
  from comun_agentes.agc_mensaje m
  where m.msg_conversacion_id = v_cnv.cnv_id
    and m.msg_eliminado_en is null
    and (v_enlace.enc_incluir_notas_internas or m.msg_origen <> 'NOTA_INTERNA');

  return jsonb_build_object(
    'ok', true,
    'enlace', jsonb_build_object(
      'expiraEn', v_enlace.enc_expira_en,
      'creadoEn', v_enlace.enc_creado_en,
      'creadoPorNombre', v_enlace.enc_creado_por_nombre,
      'incluirNotasInternas', v_enlace.enc_incluir_notas_internas,
      'ocultarTelefono', v_enlace.enc_ocultar_telefono
    ),
    'conversacion', jsonb_build_object(
      'id', v_cnv.cnv_id,
      'negocio', v_cnv.cnv_negocio,
      'canal', v_cnv.cnv_canal,
      'remitenteNombre', coalesce(nullif(btrim(v_cnv.cnv_remitente_nombre), ''), 'Cliente'),
      'remitenteTelefono', v_tel_mostrar,
      'estadoAtencion', v_cnv.cnv_estado_atencion,
      'creadoEn', v_cnv.cnv_creado_en,
      'ultimoMensajeEn', v_cnv.cnv_ultimo_mensaje_en,
      'resumenPedido', jsonb_strip_nulls(jsonb_build_object(
        'producto', nullif(btrim(coalesce(v_dv->>'producto', '')), ''),
        'fechaEntrega', nullif(btrim(coalesce(v_dv->>'fechaEntrega', '')), ''),
        'franjaHora', nullif(btrim(coalesce(v_dv->>'franjaHora', '')), ''),
        'sector', nullif(btrim(coalesce(v_dv->>'sector', '')), ''),
        'estadoCobro', nullif(btrim(coalesce(v_dv->>'estadoCobro', '')), ''),
        'codigoPedido', nullif(btrim(coalesce(v_dv->>'codigoPedido', '')), '')
      ))
    ),
    'mensajes', v_mensajes
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_obtener_chat_compartido_publico(
  text
) to anon, authenticated, service_role;
