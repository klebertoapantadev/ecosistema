-- Analítica de uso E-Commerce (navegación, registros, compras, redirecciones a WhatsApp y llegadas desde WhatsApp)
-- + Registro y pre-configuración del widget `estadisticas_ecommerce` para Administradores y SuperAdmin.

create table if not exists comun_comercio.com_analitica_evento (
  ana_id uuid primary key default gen_random_uuid(),
  ana_secuencial bigint generated always as identity,
  ana_negocio text not null,
  ana_tipo_evento text not null check (
    ana_tipo_evento in (
      'PAGE_VIEW',
      'LLEGADA_WHATSAPP',
      'REDIRECCION_WHATSAPP',
      'REGISTRO',
      'COMPRA',
      'VER_PRODUCTO',
      'INICIO_CHECKOUT'
    )
  ),
  ana_visitante_id text not null,
  ana_sesion_id text not null,
  ana_usuario_id uuid references comun_seguridad.seg_usuario(usu_id) on delete set null,
  ana_ruta text not null default '/',
  ana_origen text not null default 'DIRECTO' check (
    ana_origen in ('WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'TIKTOK', 'DIRECTO', 'REFERIDO')
  ),
  ana_utm_source text,
  ana_utm_medium text,
  ana_utm_campaign text,
  ana_wref text,
  ana_ref_web text,
  ana_dispositivo text not null default 'DESCONOCIDO' check (
    ana_dispositivo in ('MOVIL', 'TABLET', 'ESCRITORIO', 'DESCONOCIDO')
  ),
  ana_detalle_analitica jsonb not null default '{}'::jsonb,
  ana_creado_en timestamptz not null default now(),
  ana_actualizado_en timestamptz not null default now()
);

create index if not exists idx_com_analitica_evento_negocio_fecha
  on comun_comercio.com_analitica_evento (ana_negocio, ana_creado_en desc);

create index if not exists idx_com_analitica_evento_negocio_tipo_fecha
  on comun_comercio.com_analitica_evento (ana_negocio, ana_tipo_evento, ana_creado_en desc);

create index if not exists idx_com_analitica_evento_negocio_visitante
  on comun_comercio.com_analitica_evento (ana_negocio, ana_visitante_id, ana_creado_en desc);

alter table comun_comercio.com_analitica_evento enable row level security;

drop policy if exists com_analitica_evento_admin_select on comun_comercio.com_analitica_evento;
create policy com_analitica_evento_admin_select
  on comun_comercio.com_analitica_evento
  for select
  to authenticated
  using (comun_seguridad.seg_fn_es_admin_negocio(ana_negocio));

drop trigger if exists trg_auditoria_com_analitica_evento on comun_comercio.com_analitica_evento;
create trigger trg_auditoria_com_analitica_evento
  after insert or update or delete on comun_comercio.com_analitica_evento
  for each row execute function comun_auditoria.aud_fn_auditar_tabla();

grant usage on schema comun_comercio to anon, authenticated;
grant select on comun_comercio.com_analitica_evento to authenticated;

-- RPC pública SECURITY DEFINER para registrar eventos de navegación, llegadas y redirecciones WhatsApp
create or replace function comun_comercio.com_fn_registrar_evento_analitica(
  p_negocio text,
  p_tipo_evento text,
  p_visitante_id text,
  p_sesion_id text,
  p_ruta text default '/',
  p_origen text default 'DIRECTO',
  p_utm_source text default null,
  p_utm_medium text default null,
  p_utm_campaign text default null,
  p_wref text default null,
  p_ref_web text default null,
  p_dispositivo text default 'DESCONOCIDO',
  p_detalle jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text;
  v_tipo text;
  v_visitante text;
  v_sesion text;
  v_ruta text;
  v_origen text;
  v_dispositivo text;
  v_uid uuid;
  v_usuario_valido uuid;
  v_id uuid;
begin
  v_negocio := lower(btrim(coalesce(p_negocio, '')));
  if v_negocio not in ('tinkay', 'tranqi', 'fastfix', 'margaritas') then
    raise exception 'Negocio no válido';
  end if;

  v_tipo := upper(btrim(coalesce(p_tipo_evento, '')));
  if v_tipo not in (
    'PAGE_VIEW',
    'LLEGADA_WHATSAPP',
    'REDIRECCION_WHATSAPP',
    'REGISTRO',
    'COMPRA',
    'VER_PRODUCTO',
    'INICIO_CHECKOUT'
  ) then
    raise exception 'Tipo de evento no válido';
  end if;

  v_visitante := left(btrim(coalesce(p_visitante_id, '')), 120);
  if v_visitante = '' then
    raise exception 'Visitante requerido';
  end if;

  v_sesion := left(btrim(coalesce(p_sesion_id, v_visitante)), 120);
  v_ruta := left(coalesce(nullif(btrim(coalesce(p_ruta, '')), ''), '/'), 500);

  v_origen := upper(btrim(coalesce(p_origen, 'DIRECTO')));
  if v_origen not in ('WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'TIKTOK', 'DIRECTO', 'REFERIDO') then
    v_origen := 'DIRECTO';
  end if;

  v_dispositivo := upper(btrim(coalesce(p_dispositivo, 'DESCONOCIDO')));
  if v_dispositivo not in ('MOVIL', 'TABLET', 'ESCRITORIO', 'DESCONOCIDO') then
    v_dispositivo := 'DESCONOCIDO';
  end if;

  v_uid := auth.uid();
  if v_uid is not null then
    select u.usu_id
      into v_usuario_valido
      from comun_seguridad.seg_usuario u
     where u.usu_id = v_uid
     limit 1;
  end if;

  insert into comun_comercio.com_analitica_evento (
    ana_negocio,
    ana_tipo_evento,
    ana_visitante_id,
    ana_sesion_id,
    ana_usuario_id,
    ana_ruta,
    ana_origen,
    ana_utm_source,
    ana_utm_medium,
    ana_utm_campaign,
    ana_wref,
    ana_ref_web,
    ana_dispositivo,
    ana_detalle_analitica
  )
  values (
    v_negocio,
    v_tipo,
    v_visitante,
    v_sesion,
    v_usuario_valido,
    v_ruta,
    v_origen,
    nullif(left(btrim(coalesce(p_utm_source, '')), 100), ''),
    nullif(left(btrim(coalesce(p_utm_medium, '')), 100), ''),
    nullif(left(btrim(coalesce(p_utm_campaign, '')), 160), ''),
    nullif(left(upper(btrim(coalesce(p_wref, ''))), 32), ''),
    nullif(left(upper(btrim(coalesce(p_ref_web, ''))), 32), ''),
    v_dispositivo,
    coalesce(p_detalle, '{}'::jsonb)
  )
  returning ana_id into v_id;

  return v_id;
end;
$$;

grant execute on function comun_comercio.com_fn_registrar_evento_analitica(
  text, text, text, text, text, text, text, text, text, text, text, text, jsonb
) to anon, authenticated;

-- RPC administrativa SECURITY DEFINER para consultar estadísticas consolidadas del e-commerce
create or replace function comun_comercio.com_fn_obtener_estadisticas_ecommerce(
  p_negocio text,
  p_desde timestamptz default null,
  p_hasta timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text;
  v_desde timestamptz;
  v_hasta timestamptz;
  v_serie_desde date;
  v_serie_hasta date;
  v_es_admin boolean;
  v_visitantes_unicos bigint := 0;
  v_sesiones bigint := 0;
  v_vistas_pagina bigint := 0;
  v_usuarios_registrados bigint := 0;
  v_registros_historicos bigint := 0;
  v_compradores_unicos bigint := 0;
  v_compras_totales bigint := 0;
  v_compras_confirmadas bigint := 0;
  v_ingresos_usd numeric(12,2) := 0;
  v_wa_salida_clicks bigint := 0;
  v_wa_salida_usuarios bigint := 0;
  v_wa_llegada_visitas bigint := 0;
  v_wa_llegada_usuarios bigint := 0;
  v_resumen jsonb;
  v_serie_diaria jsonb;
  v_origenes jsonb;
  v_dispositivos jsonb;
  v_paginas_top jsonb;
  v_productos_wa_top jsonb;
  v_actividad_reciente jsonb;
begin
  v_negocio := lower(btrim(coalesce(p_negocio, '')));
  if v_negocio not in ('tinkay', 'tranqi', 'fastfix', 'margaritas') then
    raise exception 'Negocio no válido';
  end if;

  v_es_admin := comun_seguridad.seg_fn_es_admin_negocio(v_negocio);
  if not coalesce(v_es_admin, false) then
    raise exception 'Acceso restringido a Administradores del negocio';
  end if;

  v_hasta := coalesce(p_hasta, now());
  v_desde := coalesce(p_desde, date_trunc('day', v_hasta at time zone 'America/Guayaquil') at time zone 'America/Guayaquil' - interval '6 days');

  -- 1. Navegación (PAGE_VIEW)
  select
    count(distinct e.ana_visitante_id),
    count(distinct e.ana_sesion_id),
    count(*)
    into v_visitantes_unicos, v_sesiones, v_vistas_pagina
    from comun_comercio.com_analitica_evento e
   where e.ana_negocio = v_negocio
     and e.ana_tipo_evento = 'PAGE_VIEW'
     and e.ana_creado_en >= v_desde
     and e.ana_creado_en <= v_hasta;

  -- 2. Registros reales de clientes en el periodo + acumulado histórico
  select count(distinct m.mem_usuario_id)
    into v_usuarios_registrados
    from comun_seguridad.seg_membresia m
   where m.mem_negocio = v_negocio
     and upper(coalesce(m.mem_rol, '')) = 'CLIENTE'
     and coalesce(m.mem_creado_en, m.mem_fecha_registro) >= v_desde
     and coalesce(m.mem_creado_en, m.mem_fecha_registro) <= v_hasta;

  select count(distinct m.mem_usuario_id)
    into v_registros_historicos
    from comun_seguridad.seg_membresia m
   where m.mem_negocio = v_negocio
     and upper(coalesce(m.mem_rol, '')) = 'CLIENTE';

  -- 3. Compras reales en com_proforma (excluyendo canceladas/descartadas)
  select
    count(distinct coalesce(
      p.prf_cliente_id::text,
      nullif(regexp_replace(coalesce(p.prf_cliente_contacto->>'telefono', p.prf_cliente_contacto->>'whatsapp', ''), '[^0-9]', '', 'g'), ''),
      nullif(lower(btrim(coalesce(p.prf_cliente_contacto->>'correo', p.prf_cliente_contacto->>'email', ''))), ''),
      p.prf_id::text
    )),
    count(*),
    count(*) filter (
      where upper(coalesce(p.prf_estado, '')) in (
        'NUEVO_CONFIRMADO', 'PAGADO', 'ORDEN_CONFIRMADA', 'EN_PREPARACION',
        'LISTO_ENTREGA', 'EN_RUTA', 'DESPACHADO', 'ENTREGADO', 'FACTURADA',
        'RESERVADA_70', 'APROBADA'
      )
    ),
    coalesce(sum(coalesce(p.prf_total, 0)), 0)::numeric(12,2)
    into v_compradores_unicos, v_compras_totales, v_compras_confirmadas, v_ingresos_usd
    from comun_comercio.com_proforma p
   where p.prf_negocio = v_negocio
     and p.prf_eliminado_en is null
     and upper(coalesce(p.prf_estado, '')) not in ('CANCELADO', 'ANULADO', 'ELIMINADO', 'DESCARTADA', 'BORRADOR')
     and p.prf_creado_en >= v_desde
     and p.prf_creado_en <= v_hasta;

  -- 4. Redirecciones hacia WhatsApp (Web -> WhatsApp)
  select
    count(*),
    count(distinct e.ana_visitante_id)
    into v_wa_salida_clicks, v_wa_salida_usuarios
    from comun_comercio.com_analitica_evento e
   where e.ana_negocio = v_negocio
     and e.ana_tipo_evento = 'REDIRECCION_WHATSAPP'
     and e.ana_creado_en >= v_desde
     and e.ana_creado_en <= v_hasta;

  -- 5. Llegadas desde WhatsApp (WhatsApp -> Web)
  select
    count(*),
    count(distinct e.ana_visitante_id)
    into v_wa_llegada_visitas, v_wa_llegada_usuarios
    from comun_comercio.com_analitica_evento e
   where e.ana_negocio = v_negocio
     and e.ana_tipo_evento = 'LLEGADA_WHATSAPP'
     and e.ana_creado_en >= v_desde
     and e.ana_creado_en <= v_hasta;

  select to_jsonb(r)
    into v_resumen
    from (
      select
        v_visitantes_unicos as "visitantesUnicos",
        v_sesiones as "sesiones",
        v_vistas_pagina as "vistasPagina",
        v_usuarios_registrados as "usuariosRegistrados",
        v_registros_historicos as "registrosHistoricosTotal",
        v_compradores_unicos as "compradoresUnicos",
        v_compras_totales as "comprasTotales",
        v_compras_confirmadas as "comprasConfirmadas",
        v_ingresos_usd as "ingresosUsd",
        v_wa_salida_clicks as "redireccionesWhatsappClicks",
        v_wa_salida_usuarios as "redireccionesWhatsappUsuarios",
        v_wa_llegada_visitas as "llegadasDesdeWhatsappVisitas",
        v_wa_llegada_usuarios as "llegadasDesdeWhatsappUsuarios",
        case when v_visitantes_unicos > 0
          then round((v_usuarios_registrados::numeric / v_visitantes_unicos::numeric) * 100, 1)
          else 0
        end as "tasaRegistroPct",
        case when v_visitantes_unicos > 0
          then round((v_compradores_unicos::numeric / v_visitantes_unicos::numeric) * 100, 1)
          else 0
        end as "tasaCompraPct",
        case when v_visitantes_unicos > 0
          then round((v_wa_salida_usuarios::numeric / v_visitantes_unicos::numeric) * 100, 1)
          else 0
        end as "tasaWhatsappSalidaPct"
    ) r;

  -- 6. Serie diaria (hora Ecuador, máximo últimos 60 días para visualización)
  v_serie_hasta := (v_hasta at time zone 'America/Guayaquil')::date;
  v_serie_desde := greatest(
    (v_desde at time zone 'America/Guayaquil')::date,
    v_serie_hasta - 59
  );

  with dias as (
    select generate_series(v_serie_desde, v_serie_hasta, interval '1 day')::date as dia
  ),
  ev_dia as (
    select
      (e.ana_creado_en at time zone 'America/Guayaquil')::date as dia,
      count(distinct e.ana_visitante_id) filter (where e.ana_tipo_evento = 'PAGE_VIEW') as navegan,
      count(*) filter (where e.ana_tipo_evento = 'PAGE_VIEW') as vistas,
      count(distinct e.ana_visitante_id) filter (where e.ana_tipo_evento = 'REDIRECCION_WHATSAPP') as a_whatsapp,
      count(distinct e.ana_visitante_id) filter (where e.ana_tipo_evento = 'LLEGADA_WHATSAPP') as desde_whatsapp
    from comun_comercio.com_analitica_evento e
    where e.ana_negocio = v_negocio
      and e.ana_creado_en >= v_desde
      and e.ana_creado_en <= v_hasta
    group by 1
  ),
  reg_dia as (
    select
      (coalesce(m.mem_creado_en, m.mem_fecha_registro) at time zone 'America/Guayaquil')::date as dia,
      count(distinct m.mem_usuario_id) as registrados
    from comun_seguridad.seg_membresia m
    where m.mem_negocio = v_negocio
      and upper(coalesce(m.mem_rol, '')) = 'CLIENTE'
      and coalesce(m.mem_creado_en, m.mem_fecha_registro) >= v_desde
      and coalesce(m.mem_creado_en, m.mem_fecha_registro) <= v_hasta
    group by 1
  ),
  cmp_dia as (
    select
      (p.prf_creado_en at time zone 'America/Guayaquil')::date as dia,
      count(*) as compran,
      coalesce(sum(coalesce(p.prf_total, 0)), 0)::numeric(12,2) as ingresos_usd
    from comun_comercio.com_proforma p
    where p.prf_negocio = v_negocio
      and p.prf_eliminado_en is null
      and upper(coalesce(p.prf_estado, '')) not in ('CANCELADO', 'ANULADO', 'ELIMINADO', 'DESCARTADA', 'BORRADOR')
      and p.prf_creado_en >= v_desde
      and p.prf_creado_en <= v_hasta
    group by 1
  )
  select coalesce(jsonb_agg(to_jsonb(s) order by s."fecha"), '[]'::jsonb)
    into v_serie_diaria
    from (
      select
        to_char(d.dia, 'YYYY-MM-DD') as "fecha",
        coalesce(ev.navegan, 0) as "navegan",
        coalesce(ev.vistas, 0) as "vistas",
        coalesce(rg.registrados, 0) as "registrados",
        coalesce(cm.compran, 0) as "compran",
        coalesce(ev.a_whatsapp, 0) as "aWhatsapp",
        coalesce(ev.desde_whatsapp, 0) as "desdeWhatsapp",
        coalesce(cm.ingresos_usd, 0) as "ingresosUsd"
      from dias d
      left join ev_dia ev on ev.dia = d.dia
      left join reg_dia rg on rg.dia = d.dia
      left join cmp_dia cm on cm.dia = d.dia
    ) s;

  -- 7. Orígenes de tráfico
  select coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb)
    into v_origenes
    from (
      select
        e.ana_origen as "origen",
        count(distinct e.ana_visitante_id) as "visitantes",
        count(*) as "vistas"
      from comun_comercio.com_analitica_evento e
      where e.ana_negocio = v_negocio
        and e.ana_tipo_evento = 'PAGE_VIEW'
        and e.ana_creado_en >= v_desde
        and e.ana_creado_en <= v_hasta
      group by e.ana_origen
      order by count(distinct e.ana_visitante_id) desc, count(*) desc
    ) o;

  -- 8. Dispositivos
  select coalesce(jsonb_agg(to_jsonb(dv)), '[]'::jsonb)
    into v_dispositivos
    from (
      select
        e.ana_dispositivo as "dispositivo",
        count(distinct e.ana_visitante_id) as "visitantes",
        count(*) as "vistas"
      from comun_comercio.com_analitica_evento e
      where e.ana_negocio = v_negocio
        and e.ana_tipo_evento = 'PAGE_VIEW'
        and e.ana_creado_en >= v_desde
        and e.ana_creado_en <= v_hasta
      group by e.ana_dispositivo
      order by count(distinct e.ana_visitante_id) desc
    ) dv;

  -- 9. Páginas más visitadas
  select coalesce(jsonb_agg(to_jsonb(pg)), '[]'::jsonb)
    into v_paginas_top
    from (
      select
        e.ana_ruta as "ruta",
        count(distinct e.ana_visitante_id) as "visitantes",
        count(*) as "vistas"
      from comun_comercio.com_analitica_evento e
      where e.ana_negocio = v_negocio
        and e.ana_tipo_evento = 'PAGE_VIEW'
        and e.ana_creado_en >= v_desde
        and e.ana_creado_en <= v_hasta
      group by e.ana_ruta
      order by count(distinct e.ana_visitante_id) desc, count(*) desc
      limit 10
    ) pg;

  -- 10. Productos / Puntos que más redirigen a WhatsApp
  select coalesce(jsonb_agg(to_jsonb(pw)), '[]'::jsonb)
    into v_productos_wa_top
    from (
      select
        coalesce(
          nullif(btrim(e.ana_detalle_analitica->>'productoNombre'), ''),
          nullif(btrim(e.ana_detalle_analitica->>'ubicacion'), ''),
          e.ana_ruta
        ) as "etiqueta",
        e.ana_ruta as "ruta",
        count(*) as "clicks",
        count(distinct e.ana_visitante_id) as "usuarios"
      from comun_comercio.com_analitica_evento e
      where e.ana_negocio = v_negocio
        and e.ana_tipo_evento = 'REDIRECCION_WHATSAPP'
        and e.ana_creado_en >= v_desde
        and e.ana_creado_en <= v_hasta
      group by 1, 2
      order by count(*) desc
      limit 10
    ) pw;

  -- 11. Actividad reciente relevante (llegadas WA, salidas WA, vistas recientes)
  select coalesce(jsonb_agg(to_jsonb(act)), '[]'::jsonb)
    into v_actividad_reciente
    from (
      select
        e.ana_id as "id",
        e.ana_tipo_evento as "tipoEvento",
        e.ana_ruta as "ruta",
        e.ana_origen as "origen",
        e.ana_dispositivo as "dispositivo",
        e.ana_wref as "wref",
        e.ana_ref_web as "refWeb",
        coalesce(
          nullif(btrim(e.ana_detalle_analitica->>'productoNombre'), ''),
          nullif(btrim(e.ana_detalle_analitica->>'ubicacion'), '')
        ) as "contexto",
        e.ana_creado_en as "creadoEn"
      from comun_comercio.com_analitica_evento e
      where e.ana_negocio = v_negocio
        and e.ana_tipo_evento in ('LLEGADA_WHATSAPP', 'REDIRECCION_WHATSAPP', 'REGISTRO', 'COMPRA')
        and e.ana_creado_en >= v_desde
        and e.ana_creado_en <= v_hasta
      order by e.ana_creado_en desc
      limit 25
    ) act;

  return jsonb_build_object(
    'negocio', v_negocio,
    'desde', v_desde,
    'hasta', v_hasta,
    'resumen', v_resumen,
    'serieDiaria', v_serie_diaria,
    'origenesTrafico', v_origenes,
    'dispositivos', v_dispositivos,
    'paginasTop', v_paginas_top,
    'productosWhatsappTop', v_productos_wa_top,
    'actividadReciente', v_actividad_reciente
  );
end;
$$;

grant execute on function comun_comercio.com_fn_obtener_estadisticas_ecommerce(
  text, timestamptz, timestamptz
) to authenticated;

-- Registro del widget `estadisticas_ecommerce` en los 4 negocios y pre-configuración para ADMINISTRADOR y SUPERADMIN
do $$
declare
  v_neg text;
  v_wid uuid;
  v_rol text;
begin
  foreach v_neg in array array['tinkay', 'tranqi', 'fastfix', 'margaritas'] loop
    insert into comun_seguridad.seg_widget (
      wdg_negocio,
      wdg_clave,
      wdg_nombre,
      wdg_activo,
      wdg_detalle_widget
    )
    values (
      v_neg,
      'estadisticas_ecommerce',
      'Estadísticas E-Commerce',
      true,
      jsonb_build_object(
        'descripcion', 'Analítica en tiempo real del uso del e-commerce: visitantes, registros, compras, redirecciones a WhatsApp y llegadas desde WhatsApp.',
        'categoria', 'Operación',
        'ruta', '/panel/estadisticas',
        'panel_defecto', 'panel_administrar',
        'icono', 'estadisticas'
      )
    )
    on conflict (wdg_negocio, wdg_clave) do update
      set wdg_nombre = excluded.wdg_nombre,
          wdg_activo = true,
          wdg_detalle_widget = excluded.wdg_detalle_widget,
          wdg_actualizado_en = now()
    returning wdg_id into v_wid;

    foreach v_rol in array array['ADMINISTRADOR', 'SUPERADMIN'] loop
      insert into comun_seguridad.seg_rol_widget (
        rlw_negocio,
        rlw_rol,
        rlw_widget_id,
        rlw_visible
      )
      values (v_neg, v_rol, v_wid, true)
      on conflict (rlw_negocio, rlw_rol, rlw_widget_id) do update
        set rlw_visible = true,
            rlw_actualizado_en = now();
    end loop;
  end loop;
end $$;
