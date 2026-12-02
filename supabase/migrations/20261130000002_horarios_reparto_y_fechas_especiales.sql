-- ============================================================================
-- Migración: 20261130000002_horarios_reparto_y_fechas_especiales.sql
-- Descripción:
--   1. Crea la tabla comun_comercio.com_horario_especial_reparto para definir
--      calendarios de horarios diferenciados en fechas pico (ej. 14 de Febrero
--      San Valentín, Día de la Madre, Navidad) con RLS y trigger de auditoría.
--   2. Extiende comun_comercio.com_fn_guardar_logistica_negocio para persistir
--      horarios por defecto (franjas A/B/C, política de hora exacta, corte) y
--      sincronizar las fechas especiales.
--   3. Crea el RPC comun_comercio.com_fn_horarios_reparto_fecha(p_negocio, p_fecha)
--      consumible por Checkout Web y por el servidor MCP de Carolina (ARIA).
--   4. Siembra el horario por defecto de Tinkay (A: 09:00-13:00, B: 13:00-17:00,
--      C: 17:00-20:00) y dos fechas especiales base editables (San Valentín y
--      Día de la Madre).
-- ============================================================================

create table if not exists comun_comercio.com_horario_especial_reparto (
  her_id uuid primary key default gen_random_uuid(),
  her_secuencial bigint generated always as identity,
  her_negocio text not null,
  her_codigo text not null,
  her_nombre text not null,
  her_tipo_recurrencia text not null default 'FECHA_EXACTA'
    check (her_tipo_recurrencia in ('FECHA_EXACTA', 'ANUAL_MES_DIA')),
  her_fecha_inicio date,
  her_fecha_fin date,
  her_mes_dia text check (her_mes_dia is null or her_mes_dia ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  her_cerrado_total boolean not null default false,
  her_permitir_hora_exacta boolean not null default false,
  her_franjas jsonb not null default '[]'::jsonb,
  her_nota_cliente text,
  her_activo boolean not null default true,
  her_detalle_horario jsonb not null default '{}'::jsonb,
  her_creado_en timestamptz not null default now(),
  her_actualizado_en timestamptz not null default now(),
  her_eliminado_en timestamptz,
  constraint com_horario_especial_negocio_codigo_uq unique (her_negocio, her_codigo)
);

create index if not exists com_horario_especial_reparto_negocio_idx
  on comun_comercio.com_horario_especial_reparto (her_negocio, her_activo)
  where her_eliminado_en is null;

-- RLS obligatorio (Regla 1 AGENTS.md)
alter table comun_comercio.com_horario_especial_reparto enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'comun_comercio'
      and tablename = 'com_horario_especial_reparto'
      and policyname = 'Lectura pública horarios especiales activos'
  ) then
    create policy "Lectura pública horarios especiales activos"
      on comun_comercio.com_horario_especial_reparto
      for select
      using (her_eliminado_en is null and her_activo = true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'comun_comercio'
      and tablename = 'com_horario_especial_reparto'
      and policyname = 'Admin negocio gestiona horarios especiales'
  ) then
    create policy "Admin negocio gestiona horarios especiales"
      on comun_comercio.com_horario_especial_reparto
      for all
      using (
        comun_seguridad.seg_fn_es_admin_negocio(her_negocio)
        or comun_seguridad.seg_fn_es_admin_negocio(upper(her_negocio))
        or comun_seguridad.seg_fn_es_superadmin()
      )
      with check (
        comun_seguridad.seg_fn_es_admin_negocio(her_negocio)
        or comun_seguridad.seg_fn_es_admin_negocio(upper(her_negocio))
        or comun_seguridad.seg_fn_es_superadmin()
      );
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname = 'trg_aud_com_horario_especial_reparto'
  ) then
    create trigger trg_aud_com_horario_especial_reparto
      after insert or update or delete on comun_comercio.com_horario_especial_reparto
      for each row execute function comun_auditoria.aud_fn_auditar_tabla();
  end if;
end;
$$;

grant select on comun_comercio.com_horario_especial_reparto to anon, authenticated, service_role;
grant insert, update, delete on comun_comercio.com_horario_especial_reparto to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Actualizar RPC com_fn_guardar_logistica_negocio para persistir horariosReparto
-- ----------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_guardar_logistica_negocio(
  p_negocio text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := lower(trim(coalesce(p_negocio, '')));
  v_zona jsonb;
  v_codigos_recibidos text[] := array[]::text[];
  v_codigo text;
  v_modo text;
  v_horarios jsonb := p_payload->'horariosReparto';
  v_esp jsonb;
  v_codigos_esp text[] := array[]::text[];
  v_cod_esp text;
  v_tipo_rec text;
  v_detalle_base jsonb;
begin
  if v_negocio = '' then
    raise exception 'Identificador de negocio inválido';
  end if;

  if not (
    comun_seguridad.seg_fn_es_admin_negocio(v_negocio)
    or comun_seguridad.seg_fn_es_admin_negocio(upper(v_negocio))
    or comun_seguridad.seg_fn_es_superadmin()
  ) then
    raise exception 'No autorizado para modificar la logística de este negocio';
  end if;

  v_detalle_base := jsonb_build_object(
    'mostrarKilometrosCliente', coalesce((p_payload->>'mostrarKilometrosCliente')::boolean, true),
    'envioGratisSoloRegistrados', coalesce((p_payload->>'envioGratisSoloRegistrados')::boolean, true),
    'tarifaBaseNoRegistradoUsd', greatest(0, coalesce((p_payload->>'tarifaBaseNoRegistradoUsd')::numeric(12,2), 1.00)),
    'tarifaPorKmNoRegistradoUsd', greatest(0, coalesce((p_payload->>'tarifaPorKmNoRegistradoUsd')::numeric(12,2), 0.50))
  );

  if v_horarios is not null and jsonb_typeof(v_horarios) = 'object' then
    v_detalle_base := v_detalle_base || jsonb_build_object('horariosReparto', v_horarios);
  end if;

  insert into comun_comercio.com_logistica_negocio as l (
    log_negocio,
    log_activo,
    log_origen_nombre,
    log_origen_direccion,
    log_origen_mapa_url,
    log_origen_lat,
    log_origen_lng,
    log_zona_gratis_nombre,
    log_etiqueta_envio_gratis,
    log_tarifa_por_km,
    log_subsidio_base_usd,
    log_recargo_minimo_extra,
    log_tarifa_base_no_incluido,
    log_recargo_hora_exacta,
    log_radio_maximo_km,
    log_factor_vial_respaldo,
    log_permitir_retiro_local,
    log_detalle_logistica,
    log_actualizado_en
  )
  values (
    v_negocio,
    coalesce((p_payload->>'activo')::boolean, true),
    coalesce(nullif(trim(p_payload->>'origenNombre'), ''), 'Taller Matriz'),
    nullif(trim(p_payload->>'origenDireccion'), ''),
    nullif(trim(p_payload->>'origenMapaUrl'), ''),
    coalesce((p_payload->>'origenLat')::numeric(10,7), -0.1648075),
    coalesce((p_payload->>'origenLng')::numeric(10,7), -78.4661750),
    coalesce(nullif(trim(p_payload->>'zonaGratisNombre'), ''), 'Centro-Norte de Quito'),
    coalesce(nullif(trim(p_payload->>'etiquetaEnvioGratis'), ''), '🌸 Envío Gratis en Centro-Norte de Quito'),
    greatest(0, coalesce((p_payload->>'tarifaPorKm')::numeric(12,2), 0.50)),
    greatest(0, coalesce((p_payload->>'subsidioBaseUsd')::numeric(12,2), 3.00)),
    greatest(0, coalesce((p_payload->>'recargoMinimoExtra')::numeric(12,2), 1.00)),
    greatest(0, coalesce((p_payload->>'tarifaBaseNoIncluido')::numeric(12,2), 3.00)),
    greatest(0, coalesce((p_payload->>'recargoHoraExacta')::numeric(12,2), 3.00)),
    greatest(1, coalesce((p_payload->>'radioMaximoKm')::numeric(12,2), 45.00)),
    greatest(1, coalesce((p_payload->>'factorVialRespaldo')::numeric(6,2), 1.32)),
    coalesce((p_payload->>'permitirRetiroLocal')::boolean, true),
    v_detalle_base,
    now()
  )
  on conflict (log_negocio) do update set
    log_activo = excluded.log_activo,
    log_origen_nombre = excluded.log_origen_nombre,
    log_origen_direccion = excluded.log_origen_direccion,
    log_origen_mapa_url = excluded.log_origen_mapa_url,
    log_origen_lat = excluded.log_origen_lat,
    log_origen_lng = excluded.log_origen_lng,
    log_zona_gratis_nombre = excluded.log_zona_gratis_nombre,
    log_etiqueta_envio_gratis = excluded.log_etiqueta_envio_gratis,
    log_tarifa_por_km = excluded.log_tarifa_por_km,
    log_subsidio_base_usd = excluded.log_subsidio_base_usd,
    log_recargo_minimo_extra = excluded.log_recargo_minimo_extra,
    log_tarifa_base_no_incluido = excluded.log_tarifa_base_no_incluido,
    log_recargo_hora_exacta = excluded.log_recargo_hora_exacta,
    log_radio_maximo_km = excluded.log_radio_maximo_km,
    log_factor_vial_respaldo = excluded.log_factor_vial_respaldo,
    log_permitir_retiro_local = excluded.log_permitir_retiro_local,
    log_detalle_logistica = coalesce(l.log_detalle_logistica, '{}'::jsonb) || excluded.log_detalle_logistica,
    log_actualizado_en = now();

  -- Sincronizar zonas de cobertura
  if jsonb_typeof(p_payload->'zonas') = 'array' then
    for v_zona in select * from jsonb_array_elements(p_payload->'zonas') loop
      v_codigo := lower(regexp_replace(coalesce(nullif(trim(v_zona->>'codigo'), ''), trim(v_zona->>'nombre'), 'zona'), '[^a-zA-Z0-9_]+', '_', 'g'));
      v_modo := upper(coalesce(v_zona->>'modoCobro', 'POR_KM'));
      if v_modo not in ('GRATIS', 'TARIFA_FIJA', 'POR_KM') then
        v_modo := 'POR_KM';
      end if;

      v_codigos_recibidos := array_append(v_codigos_recibidos, v_codigo);

      insert into comun_comercio.com_zona_cobertura (
        zon_negocio,
        zon_codigo,
        zon_nombre,
        zon_provincia,
        zon_modo_cobro,
        zon_tarifa_fija,
        zon_prioridad,
        zon_activo,
        zon_poligono,
        zon_detalle_zona,
        zon_actualizado_en,
        zon_eliminado_en
      )
      values (
        v_negocio,
        v_codigo,
        coalesce(nullif(trim(v_zona->>'nombre'), ''), initcap(replace(v_codigo, '_', ' '))),
        coalesce(nullif(trim(v_zona->>'provincia'), ''), 'Pichincha'),
        v_modo,
        greatest(0, coalesce((v_zona->>'tarifaFija')::numeric(12,2), 0.00)),
        coalesce((v_zona->>'prioridad')::integer, 10),
        coalesce((v_zona->>'activo')::boolean, true),
        coalesce(v_zona->'poligono', '[]'::jsonb),
        jsonb_build_object(
          'color', coalesce(v_zona->>'color', '#0284C7'),
          'sectores_referencia', coalesce(v_zona->'sectoresReferencia', '[]'::jsonb)
        ),
        now(),
        null
      )
      on conflict (zon_negocio, zon_codigo) do update set
        zon_nombre = excluded.zon_nombre,
        zon_provincia = excluded.zon_provincia,
        zon_modo_cobro = excluded.zon_modo_cobro,
        zon_tarifa_fija = excluded.zon_tarifa_fija,
        zon_prioridad = excluded.zon_prioridad,
        zon_activo = excluded.zon_activo,
        zon_poligono = excluded.zon_poligono,
        zon_detalle_zona = excluded.zon_detalle_zona,
        zon_actualizado_en = now(),
        zon_eliminado_en = null;
    end loop;

    update comun_comercio.com_zona_cobertura
    set zon_eliminado_en = now(),
        zon_activo = false,
        zon_actualizado_en = now()
    where zon_negocio = v_negocio
      and zon_eliminado_en is null
      and not (zon_codigo = any(v_codigos_recibidos));
  end if;

  -- Sincronizar fechas especiales de reparto
  if v_horarios is not null and jsonb_typeof(v_horarios->'fechasEspeciales') = 'array' then
    for v_esp in select * from jsonb_array_elements(v_horarios->'fechasEspeciales') loop
      v_cod_esp := lower(regexp_replace(
        coalesce(nullif(trim(v_esp->>'id'), ''), nullif(trim(v_esp->>'nombre'), ''), 'especial'),
        '[^a-zA-Z0-9_-]+',
        '_',
        'g'
      ));
      v_tipo_rec := upper(coalesce(v_esp->>'tipoRecurrencia', 'FECHA_EXACTA'));
      if v_tipo_rec not in ('FECHA_EXACTA', 'ANUAL_MES_DIA') then
        v_tipo_rec := 'FECHA_EXACTA';
      end if;

      v_codigos_esp := array_append(v_codigos_esp, v_cod_esp);

      insert into comun_comercio.com_horario_especial_reparto (
        her_negocio,
        her_codigo,
        her_nombre,
        her_tipo_recurrencia,
        her_fecha_inicio,
        her_fecha_fin,
        her_mes_dia,
        her_cerrado_total,
        her_permitir_hora_exacta,
        her_franjas,
        her_nota_cliente,
        her_activo,
        her_actualizado_en,
        her_eliminado_en
      )
      values (
        v_negocio,
        v_cod_esp,
        coalesce(nullif(trim(v_esp->>'nombre'), ''), 'Fecha especial'),
        v_tipo_rec,
        case when nullif(trim(v_esp->>'fechaInicio'), '') is not null then (v_esp->>'fechaInicio')::date else null end,
        case
          when nullif(trim(v_esp->>'fechaFin'), '') is not null then (v_esp->>'fechaFin')::date
          when nullif(trim(v_esp->>'fechaInicio'), '') is not null then (v_esp->>'fechaInicio')::date
          else null
        end,
        nullif(trim(v_esp->>'mesDia'), ''),
        coalesce((v_esp->>'cerradoTotal')::boolean, false),
        coalesce((v_esp->>'permitirHoraExacta')::boolean, false),
        coalesce(v_esp->'franjas', '[]'::jsonb),
        nullif(trim(v_esp->>'notaCliente'), ''),
        coalesce((v_esp->>'activo')::boolean, true),
        now(),
        null
      )
      on conflict (her_negocio, her_codigo) do update set
        her_nombre = excluded.her_nombre,
        her_tipo_recurrencia = excluded.her_tipo_recurrencia,
        her_fecha_inicio = excluded.her_fecha_inicio,
        her_fecha_fin = excluded.her_fecha_fin,
        her_mes_dia = excluded.her_mes_dia,
        her_cerrado_total = excluded.her_cerrado_total,
        her_permitir_hora_exacta = excluded.her_permitir_hora_exacta,
        her_franjas = excluded.her_franjas,
        her_nota_cliente = excluded.her_nota_cliente,
        her_activo = excluded.her_activo,
        her_actualizado_en = now(),
        her_eliminado_en = null;
    end loop;

    update comun_comercio.com_horario_especial_reparto
    set her_eliminado_en = now(),
        her_activo = false,
        her_actualizado_en = now()
    where her_negocio = v_negocio
      and her_eliminado_en is null
      and not (her_codigo = any(v_codigos_esp));
  end if;

  insert into comun_configuracion.cfg_negocio (cfg_negocio, cfg_nombre_comercial, cfg_detalle_configuracion)
  values (v_negocio, initcap(v_negocio), jsonb_build_object('logistica', p_payload))
  on conflict (cfg_negocio) do update set
    cfg_detalle_configuracion = coalesce(comun_configuracion.cfg_negocio.cfg_detalle_configuracion, '{}'::jsonb)
      || jsonb_build_object('logistica', p_payload),
    cfg_actualizado_en = now();

  return jsonb_build_object('ok', true, 'negocio', v_negocio);
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC de consulta de horarios de reparto para una fecha específica
-- ----------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_horarios_reparto_fecha(
  p_negocio text,
  p_fecha date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := lower(trim(coalesce(p_negocio, 'tinkay')));
  v_fecha date := coalesce(p_fecha, (now() at time zone 'America/Guayaquil')::date);
  v_mes_dia text := to_char(v_fecha, 'MM-DD');
  v_log record;
  v_esp record;
  v_horarios jsonb;
  v_franjas_defecto jsonb;
  v_permitir_exacta boolean;
  v_recargo_exacta numeric(12,2);
  v_hora_corte text;
begin
  select
    log_recargo_hora_exacta,
    log_detalle_logistica
  into v_log
  from comun_comercio.com_logistica_negocio
  where log_negocio = v_negocio
  limit 1;

  v_horarios := coalesce(v_log.log_detalle_logistica->'horariosReparto', '{}'::jsonb);
  v_recargo_exacta := coalesce(v_log.log_recargo_hora_exacta, 3.00);
  v_permitir_exacta := coalesce((v_horarios->>'permitirHoraExacta')::boolean, true);
  v_hora_corte := coalesce(nullif(trim(v_horarios->>'horaCorteMismoDia'), ''), '17:00');
  v_franjas_defecto := coalesce(
    v_horarios->'franjasDefecto',
    '[
      {"id":"franja_a","codigo":"A","etiqueta":"A) 09:00 - 13:00","horaInicio":"09:00","horaFin":"13:00","activo":true},
      {"id":"franja_b","codigo":"B","etiqueta":"B) 13:00 - 17:00","horaInicio":"13:00","horaFin":"17:00","activo":true},
      {"id":"franja_c","codigo":"C","etiqueta":"C) 17:00 - 20:00","horaInicio":"17:00","horaFin":"20:00","activo":true}
    ]'::jsonb
  );

  -- Buscar fecha especial (prioridad: FECHA_EXACTA sobre ANUAL_MES_DIA)
  select *
  into v_esp
  from comun_comercio.com_horario_especial_reparto
  where her_negocio = v_negocio
    and her_eliminado_en is null
    and her_activo = true
    and (
      (her_tipo_recurrencia = 'FECHA_EXACTA' and v_fecha between her_fecha_inicio and coalesce(her_fecha_fin, her_fecha_inicio))
      or (her_tipo_recurrencia = 'ANUAL_MES_DIA' and her_mes_dia = v_mes_dia)
    )
  order by case when her_tipo_recurrencia = 'FECHA_EXACTA' then 1 else 2 end asc, her_actualizado_en desc
  limit 1;

  if found then
    return jsonb_build_object(
      'negocio', v_negocio,
      'fecha', to_char(v_fecha, 'YYYY-MM-DD'),
      'es_fecha_especial', true,
      'nombre_fecha_especial', v_esp.her_nombre,
      'cerrado_total', v_esp.her_cerrado_total,
      'permitir_hora_exacta', v_esp.her_permitir_hora_exacta,
      'recargo_hora_exacta_usd', case when v_esp.her_permitir_hora_exacta then v_recargo_exacta else 0 end,
      'hora_corte_mismo_dia', v_hora_corte,
      'nota_cliente', v_esp.her_nota_cliente,
      'franjas', case when v_esp.her_cerrado_total then '[]'::jsonb else coalesce(v_esp.her_franjas, '[]'::jsonb) end
    );
  end if;

  return jsonb_build_object(
    'negocio', v_negocio,
    'fecha', to_char(v_fecha, 'YYYY-MM-DD'),
    'es_fecha_especial', false,
    'nombre_fecha_especial', null,
    'cerrado_total', false,
    'permitir_hora_exacta', v_permitir_exacta,
    'recargo_hora_exacta_usd', case when v_permitir_exacta then v_recargo_exacta else 0 end,
    'hora_corte_mismo_dia', v_hora_corte,
    'nota_cliente', null,
    'franjas', v_franjas_defecto
  );
end;
$$;

grant execute on function comun_comercio.com_fn_horarios_reparto_fecha(text, date) to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Semilla inicial de horarios de reparto y fechas especiales para Tinkay
-- ----------------------------------------------------------------------------
update comun_comercio.com_logistica_negocio
set log_detalle_logistica = coalesce(log_detalle_logistica, '{}'::jsonb) || jsonb_build_object(
  'horariosReparto', jsonb_build_object(
    'permitirHoraExacta', true,
    'antelacionMinimaMinutos', 60,
    'horaCorteMismoDia', '17:00',
    'franjasDefecto', jsonb_build_array(
      jsonb_build_object('id', 'franja_a', 'codigo', 'A', 'etiqueta', 'A) 09:00 - 13:00', 'horaInicio', '09:00', 'horaFin', '13:00', 'activo', true),
      jsonb_build_object('id', 'franja_b', 'codigo', 'B', 'etiqueta', 'B) 13:00 - 17:00', 'horaInicio', '13:00', 'horaFin', '17:00', 'activo', true),
      jsonb_build_object('id', 'franja_c', 'codigo', 'C', 'etiqueta', 'C) 17:00 - 20:00', 'horaInicio', '17:00', 'horaFin', '20:00', 'activo', true)
    )
  )
)
where log_negocio = 'tinkay'
  and not (coalesce(log_detalle_logistica, '{}'::jsonb) ? 'horariosReparto');

insert into comun_comercio.com_horario_especial_reparto (
  her_negocio,
  her_codigo,
  her_nombre,
  her_tipo_recurrencia,
  her_mes_dia,
  her_cerrado_total,
  her_permitir_hora_exacta,
  her_franjas,
  her_nota_cliente,
  her_activo
)
values (
  'tinkay',
  'san_valentin',
  'San Valentín (14 de Febrero)',
  'ANUAL_MES_DIA',
  '02-14',
  false,
  false,
  '[
    {"id":"sv_a","codigo":"A","etiqueta":"A) 08:00 - 13:00","horaInicio":"08:00","horaFin":"13:00","activo":true},
    {"id":"sv_b","codigo":"B","etiqueta":"B) 13:00 - 18:00","horaInicio":"13:00","horaFin":"18:00","activo":true}
  ]'::jsonb,
  'Por alta demanda de San Valentín, trabajamos únicamente en 2 rangos de entrega (sin hora exacta).',
  true
)
on conflict (her_negocio, her_codigo) do nothing;

insert into comun_comercio.com_horario_especial_reparto (
  her_negocio,
  her_codigo,
  her_nombre,
  her_tipo_recurrencia,
  her_fecha_inicio,
  her_fecha_fin,
  her_cerrado_total,
  her_permitir_hora_exacta,
  her_franjas,
  her_nota_cliente,
  her_activo
)
values (
  'tinkay',
  'dia_de_la_madre_2027',
  'Día de la Madre 2027',
  'FECHA_EXACTA',
  '2027-05-09',
  '2027-05-09',
  false,
  false,
  '[
    {"id":"dm_a","codigo":"A","etiqueta":"A) 08:00 - 13:00","horaInicio":"08:00","horaFin":"13:00","activo":true},
    {"id":"dm_b","codigo":"B","etiqueta":"B) 13:00 - 18:00","horaInicio":"13:00","horaFin":"18:00","activo":true}
  ]'::jsonb,
  'Por alta demanda del Día de la Madre, trabajamos únicamente en 2 rangos de entrega (sin hora exacta).',
  true
)
on conflict (her_negocio, her_codigo) do nothing;
