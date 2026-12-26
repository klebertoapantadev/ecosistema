-- =============================================================================
-- Migración: 20261226000002_precios_temporada_por_color.sql
-- Descripción:
--   Precios de temporada por color (San Valentín, Día de las flores amarillas…).
--   1. Tabla `com_precio_temporada`: color(es), porcentaje (+/-), fechas de ENTREGA,
--      repetir cada año y categorías opcionales.
--   2. RPC pública `com_fn_obtener_precios_temporada_tienda`: reglas activas para la
--      tienda, el checkout y Carolina (sin datos internos).
--   3. RPCs de administración: listar, guardar y eliminar (borrado lógico).
--   4. RPC `com_fn_guardar_colores_fotos_producto`: etiquetas de color por foto en
--      `pro_detalle_producto.colores_fotos` ({ "<url>": ["rojo"] }) sin tocar el resto.
-- =============================================================================

create table if not exists comun_comercio.com_precio_temporada (
  pte_id uuid primary key default gen_random_uuid(),
  pte_negocio text not null,
  pte_nombre text not null,
  pte_colores text[] not null,
  pte_porcentaje numeric(6,2) not null,
  pte_fecha_inicio date not null,
  pte_fecha_fin date not null,
  pte_repetir_anual boolean not null default false,
  pte_categorias text[] not null default '{}',
  pte_activa boolean not null default true,
  pte_detalle jsonb not null default '{}'::jsonb,
  pte_creado_en timestamptz not null default now(),
  pte_creado_por uuid,
  pte_actualizado_en timestamptz not null default now(),
  pte_actualizado_por uuid,
  pte_eliminado_en timestamptz,
  constraint ck_pte_porcentaje check (pte_porcentaje <> 0 and pte_porcentaje between -80 and 300),
  constraint ck_pte_colores check (cardinality(pte_colores) > 0),
  -- Una temporada que cruza el año (28 dic → 3 ene) se guarda con la fecha final del año siguiente
  constraint ck_pte_fechas check (pte_fecha_fin >= pte_fecha_inicio and pte_fecha_fin < pte_fecha_inicio + interval '1 year')
);

create index if not exists idx_com_precio_temporada_negocio
  on comun_comercio.com_precio_temporada (pte_negocio)
  where pte_eliminado_en is null;

alter table comun_comercio.com_precio_temporada enable row level security;
-- Sin políticas directas: todo pasa por las funciones de abajo.

-- -----------------------------------------------------------------------------
-- Formato común de una regla
-- -----------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_precio_temporada_json(p comun_comercio.com_precio_temporada)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.pte_id,
    'nombre', p.pte_nombre,
    'colores', to_jsonb(p.pte_colores),
    'porcentaje', p.pte_porcentaje,
    'fechaInicio', to_char(p.pte_fecha_inicio, 'YYYY-MM-DD'),
    'fechaFin', to_char(p.pte_fecha_fin, 'YYYY-MM-DD'),
    'repetirAnual', p.pte_repetir_anual,
    'categorias', to_jsonb(p.pte_categorias),
    'activa', p.pte_activa,
    'actualizadoEn', p.pte_actualizado_en
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. Pública: reglas activas (tienda, checkout, Carolina)
-- -----------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_obtener_precios_temporada_tienda(p_negocio text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(comun_comercio.com_fn_precio_temporada_json(p) order by p.pte_fecha_inicio),
    '[]'::jsonb
  )
    from comun_comercio.com_precio_temporada p
   where p.pte_negocio = comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio)
     and p.pte_eliminado_en is null
     and p.pte_activa
     and (p.pte_repetir_anual or p.pte_fecha_fin >= (now() at time zone 'America/Guayaquil')::date - 1);
$$;

revoke all on function comun_comercio.com_fn_obtener_precios_temporada_tienda(text) from public;
grant execute on function comun_comercio.com_fn_obtener_precios_temporada_tienda(text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Administración
-- -----------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_listar_precios_temporada(p_negocio text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para ver los precios de temporada.');
  end if;
  return jsonb_build_object(
    'ok', true,
    'reglas', coalesce((
      select jsonb_agg(comun_comercio.com_fn_precio_temporada_json(p) order by p.pte_activa desc, p.pte_fecha_inicio)
        from comun_comercio.com_precio_temporada p
       where p.pte_negocio = v_negocio
         and p.pte_eliminado_en is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function comun_comercio.com_fn_listar_precios_temporada(text) from public, anon;
grant execute on function comun_comercio.com_fn_listar_precios_temporada(text) to authenticated, service_role;

create or replace function comun_comercio.com_fn_guardar_precio_temporada(p_negocio text, p_regla jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_uid uuid := auth.uid();
  v_id uuid;
  v_nombre text := btrim(coalesce(p_regla->>'nombre', ''));
  v_colores text[];
  v_pct numeric;
  v_ini date;
  v_fin date;
  v_anual boolean := coalesce((p_regla->>'repetirAnual')::boolean, false);
  v_cats text[];
  v_activa boolean := coalesce((p_regla->>'activa')::boolean, true);
  v_fila comun_comercio.com_precio_temporada;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para editar precios de temporada.');
  end if;
  if v_nombre = '' then
    return jsonb_build_object('ok', false, 'error', 'Ponle un nombre a la temporada (ej. San Valentín).');
  end if;

  select coalesce(array_agg(distinct lower(btrim(c))), '{}')
    into v_colores
    from jsonb_array_elements_text(coalesce(p_regla->'colores', '[]'::jsonb)) c
   where btrim(c) <> '';
  if cardinality(v_colores) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Elige al menos un color.');
  end if;

  begin
    v_pct := round((p_regla->>'porcentaje')::numeric, 2);
    v_ini := (p_regla->>'fechaInicio')::date;
    v_fin := (p_regla->>'fechaFin')::date;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'Revisa el porcentaje y las fechas.');
  end;
  if v_pct is null or v_pct = 0 or v_pct < -80 or v_pct > 300 then
    return jsonb_build_object('ok', false, 'error', 'El porcentaje debe estar entre -80% y +300% (y no puede ser 0).');
  end if;
  if v_ini is null or v_fin is null then
    return jsonb_build_object('ok', false, 'error', 'Indica desde y hasta qué fecha de entrega aplica.');
  end if;
  if v_fin < v_ini then
    return jsonb_build_object('ok', false, 'error', 'La fecha final no puede ser anterior a la inicial.');
  end if;
  if v_fin >= v_ini + interval '1 year' then
    return jsonb_build_object('ok', false, 'error', 'Una temporada no puede durar un año o más.');
  end if;

  select coalesce(array_agg(distinct btrim(c)), '{}')
    into v_cats
    from jsonb_array_elements_text(coalesce(p_regla->'categorias', '[]'::jsonb)) c
   where btrim(c) <> '';

  begin
    v_id := nullif(p_regla->>'id', '')::uuid;
  exception when others then
    v_id := null;
  end;

  if v_id is not null then
    update comun_comercio.com_precio_temporada
       set pte_nombre = v_nombre,
           pte_colores = v_colores,
           pte_porcentaje = v_pct,
           pte_fecha_inicio = v_ini,
           pte_fecha_fin = v_fin,
           pte_repetir_anual = v_anual,
           pte_categorias = v_cats,
           pte_activa = v_activa,
           pte_actualizado_en = now(),
           pte_actualizado_por = v_uid
     where pte_id = v_id
       and pte_negocio = v_negocio
       and pte_eliminado_en is null
    returning * into v_fila;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'No se encontró la temporada.');
    end if;
  else
    insert into comun_comercio.com_precio_temporada (
      pte_negocio, pte_nombre, pte_colores, pte_porcentaje, pte_fecha_inicio, pte_fecha_fin,
      pte_repetir_anual, pte_categorias, pte_activa, pte_creado_por, pte_actualizado_por
    ) values (
      v_negocio, v_nombre, v_colores, v_pct, v_ini, v_fin, v_anual, v_cats, v_activa, v_uid, v_uid
    )
    returning * into v_fila;
  end if;

  return jsonb_build_object('ok', true, 'regla', comun_comercio.com_fn_precio_temporada_json(v_fila));
end;
$$;

revoke all on function comun_comercio.com_fn_guardar_precio_temporada(text, jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_precio_temporada(text, jsonb) to authenticated, service_role;

create or replace function comun_comercio.com_fn_eliminar_precio_temporada(p_negocio text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para editar precios de temporada.');
  end if;
  update comun_comercio.com_precio_temporada
     set pte_eliminado_en = now(),
         pte_activa = false,
         pte_actualizado_en = now(),
         pte_actualizado_por = auth.uid()
   where pte_id = p_id
     and pte_negocio = v_negocio
     and pte_eliminado_en is null;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'No se encontró la temporada.');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_precio_temporada(text, uuid) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_precio_temporada(text, uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. Etiquetas de color por foto
--    p_colores: { "<url de la foto>": ["rojo", "blanco"] } — reemplaza el mapa completo
--    del producto. Una lista vacía significa «sin color de temporada» (revisada a mano).
-- -----------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_guardar_colores_fotos_producto(
  p_negocio text,
  p_producto_id uuid,
  p_colores jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_limpio jsonb := '{}'::jsonb;
  v_par record;
  v_lista jsonb;
begin
  if not comun_seguridad.seg_fn_es_operador_o_admin_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'No tienes permisos para editar productos.');
  end if;
  if jsonb_typeof(coalesce(p_colores, 'null'::jsonb)) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'Formato de colores inválido.');
  end if;

  for v_par in select key, value from jsonb_each(p_colores) loop
    if btrim(v_par.key) = '' or jsonb_typeof(v_par.value) <> 'array' then
      continue;
    end if;
    select coalesce(jsonb_agg(distinct lower(btrim(c))), '[]'::jsonb)
      into v_lista
      from jsonb_array_elements_text(v_par.value) c
     where btrim(c) <> '';
    v_limpio := v_limpio || jsonb_build_object(btrim(v_par.key), v_lista);
  end loop;

  update comun_comercio.com_producto
     set pro_detalle_producto = coalesce(pro_detalle_producto, '{}'::jsonb)
                                || jsonb_build_object('colores_fotos', v_limpio),
         pro_actualizado_en = now()
   where pro_id = p_producto_id
     and pro_negocio = v_negocio;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'No se encontró el producto.');
  end if;
  return jsonb_build_object('ok', true, 'coloresFotos', v_limpio);
end;
$$;

revoke all on function comun_comercio.com_fn_guardar_colores_fotos_producto(text, uuid, jsonb) from public, anon;
grant execute on function comun_comercio.com_fn_guardar_colores_fotos_producto(text, uuid, jsonb) to authenticated, service_role;
