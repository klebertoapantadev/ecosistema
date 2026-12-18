-- ==============================================================================
-- DIRECTORIO DE CONTACTOS: BÚSQUEDA, FILTRO Y PAGINACIÓN DIRECTA EN BASE DE DATOS
-- Evita descargar los ~3 600+ contactos al navegador: cada filtro/búsqueda consulta
-- únicamente las filas coincidentes + KPIs reales + líneas WhatsApp.
-- ==============================================================================

create or replace function comun_comercio.com_fn_omnicanal_buscar_directorio_contactos(
  p_negocio text,
  p_busqueda text default null,
  p_clasificacion text default null,
  p_letra text default null,
  p_limite integer default 200,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_es_admin boolean := false;

  v_busqueda_raw text := btrim(coalesce(p_busqueda, ''));
  v_busqueda_norm text := translate(
    lower(btrim(coalesce(p_busqueda, ''))),
    'áàäâãéèëêíìïîóòöôõúùüûñç',
    'aaaaaeeeeiiiiooooouuuunc'
  );
  v_digitos_q text := regexp_replace(coalesce(p_busqueda, ''), '\D', '', 'g');
  v_digitos_match text := '';

  v_clasif text := upper(btrim(coalesce(p_clasificacion, '')));
  v_letra text := upper(btrim(coalesce(p_letra, '')));
  v_limite integer := greatest(1, least(coalesce(p_limite, 200), 500));
  v_offset integer := greatest(0, coalesce(p_offset, 0));

  v_kpis jsonb;
  v_total_filtrado integer := 0;
  v_contactos jsonb;
  v_lineas jsonb;
  v_total_crm_semilla integer := 0;
begin
  if not comun_seguridad.seg_fn_es_equipo_ventas_negocio(v_negocio) then
    return jsonb_build_object('ok', false, 'error', 'Acceso restringido al equipo del negocio.');
  end if;

  v_es_admin := comun_seguridad.seg_fn_es_admin_negocio_omnicanal(v_negocio);

  if length(v_digitos_q) >= 4 then
    if v_digitos_q like '593%' and length(v_digitos_q) > 5 then
      v_digitos_match := regexp_replace(substring(v_digitos_q from 4), '^0+', '');
    elsif v_digitos_q like '0%' and length(v_digitos_q) >= 9 then
      v_digitos_match := regexp_replace(v_digitos_q, '^0+', '');
    elsif v_busqueda_raw like '+%' and length(v_digitos_q) >= 10 then
      v_digitos_match := right(v_digitos_q, 9);
    else
      v_digitos_match := v_digitos_q;
    end if;
  end if;

  -- KPIs reales sobre todos los contactos visibles para este usuario
  select jsonb_build_object(
    'total', count(*)::integer,
    'personales', (count(*) filter (where c.cdo_clasificacion = 'PERSONAL'))::integer,
    'ignorarTotal', (count(*) filter (where c.cdo_visibilidad = 'IGNORAR_TOTAL'))::integer,
    'clientes', (count(*) filter (where c.cdo_clasificacion = 'CLIENTE'))::integer,
    'proveedores', (count(*) filter (where c.cdo_clasificacion = 'PROVEEDOR'))::integer,
    'equipo', (count(*) filter (where c.cdo_clasificacion = 'EQUIPO_INTERNO'))::integer
  )
  into v_kpis
  from comun_agentes.agc_contacto_directorio c
  where c.cdo_negocio = v_negocio
    and c.cdo_eliminado_en is null
    and (
      v_es_admin
      or c.cdo_titular_usuario_id = v_uid
      or exists (
        select 1 from comun_agentes.agc_contacto_fuente f2
        where f2.cfu_contacto_id = c.cdo_id
          and f2.cfu_propietario_usuario_id = v_uid
          and f2.cfu_eliminado_en is null
      )
      or (c.cdo_clasificacion = 'CLIENTE' and c.cdo_visibilidad = 'EQUIPO_VENTAS')
    );

  -- Conteo filtrado y página de resultados
  with filtrados as (
    select
      c.cdo_id,
      c.cdo_telefono_e164,
      c.cdo_telefono_ultimos9,
      c.cdo_nombre_consolidado,
      c.cdo_correo,
      c.cdo_clasificacion,
      c.cdo_politica_ia,
      c.cdo_visibilidad,
      c.cdo_titular_usuario_id,
      c.cdo_cliente_id,
      c.cdo_detalle_contacto,
      c.cdo_actualizado_en
    from comun_agentes.agc_contacto_directorio c
    where c.cdo_negocio = v_negocio
      and c.cdo_eliminado_en is null
      and (
        v_es_admin
        or c.cdo_titular_usuario_id = v_uid
        or exists (
          select 1 from comun_agentes.agc_contacto_fuente f2
          where f2.cfu_contacto_id = c.cdo_id
            and f2.cfu_propietario_usuario_id = v_uid
            and f2.cfu_eliminado_en is null
        )
        or (c.cdo_clasificacion = 'CLIENTE' and c.cdo_visibilidad = 'EQUIPO_VENTAS')
      )
      and (
        v_clasif = ''
        or v_clasif = 'TODOS'
        or c.cdo_clasificacion = v_clasif
      )
      and (
        v_busqueda_norm <> ''
        or v_letra = ''
        or v_letra = 'TODAS'
        or (
          v_letra = '#'
          and upper(left(translate(lower(btrim(coalesce(c.cdo_nombre_consolidado, ''))), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), 1)) !~ '^[A-Z]$'
        )
        or (
          v_letra ~ '^[A-Z]$'
          and upper(left(translate(lower(btrim(coalesce(c.cdo_nombre_consolidado, ''))), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), 1)) = v_letra
        )
      )
      and (
        v_busqueda_norm = ''
        or translate(lower(coalesce(c.cdo_nombre_consolidado, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') like '%' || v_busqueda_norm || '%'
        or translate(lower(coalesce(c.cdo_correo, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') like '%' || v_busqueda_norm || '%'
        or lower(coalesce(c.cdo_telefono_e164, '')) like '%' || v_busqueda_norm || '%'
        or translate(lower(coalesce(c.cdo_detalle_contacto->>'notas', '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') like '%' || v_busqueda_norm || '%'
        or translate(lower(coalesce(c.cdo_detalle_contacto->>'etiquetaGoogle', '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') like '%' || v_busqueda_norm || '%'
        or translate(lower(coalesce((c.cdo_detalle_contacto->'alias')::text, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') like '%' || v_busqueda_norm || '%'
        or (
          v_digitos_match <> ''
          and length(v_digitos_match) >= 4
          and (
            coalesce(c.cdo_telefono_ultimos9, '') like '%' || v_digitos_match || '%'
            or regexp_replace(coalesce(c.cdo_telefono_e164, ''), '\D', '', 'g') like '%' || v_digitos_match || '%'
            or regexp_replace(coalesce(c.cdo_telefono_e164, ''), '\D', '', 'g') like '%' || v_digitos_q || '%'
          )
        )
        or exists (
          select 1 from comun_agentes.agc_contacto_fuente fb
          where fb.cfu_contacto_id = c.cdo_id
            and fb.cfu_eliminado_en is null
            and (v_es_admin or fb.cfu_propietario_usuario_id = v_uid)
            and translate(lower(coalesce(fb.cfu_nombre_original, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc') like '%' || v_busqueda_norm || '%'
        )
      )
  ),
  pagina as (
    select
      c.cdo_id as "id",
      c.cdo_telefono_e164 as "telefonoE164",
      c.cdo_telefono_ultimos9 as "telefonoUltimos9",
      c.cdo_nombre_consolidado as "nombreConsolidado",
      c.cdo_correo as "correo",
      c.cdo_clasificacion as "clasificacion",
      c.cdo_politica_ia as "politicaIa",
      c.cdo_visibilidad as "visibilidad",
      coalesce(
        nullif(btrim(coalesce(ut.usu_nombres, '') || ' ' || coalesce(ut.usu_apellidos, '')), ''),
        ut.usu_correo
      ) as "titularNombre",
      coalesce(cl.cli_total_compras, 0) as "totalComprasCrm",
      coalesce(cl.cli_monto_acumulado, 0) as "montoAcumuladoCrm",
      coalesce(c.cdo_detalle_contacto, '{}'::jsonb) as "detalle",
      coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'origen', f.cfu_origen,
            'nombreOriginal', f.cfu_nombre_original,
            'clasificacionOrigen', f.cfu_clasificacion_origen,
            'politicaPersonal', f.cfu_politica_personal,
            'lineaNombre', lw.lwa_nombre,
            'propietarioNombre', coalesce(
              nullif(btrim(coalesce(up.usu_nombres, '') || ' ' || coalesce(up.usu_apellidos, '')), ''),
              up.usu_correo
            )
          ) order by f.cfu_actualizado_en desc
        )
        from comun_agentes.agc_contacto_fuente f
        left join comun_agentes.agc_linea_whatsapp lw on lw.lwa_id = f.cfu_linea_whatsapp_id
        left join comun_seguridad.seg_usuario up on up.usu_id = f.cfu_propietario_usuario_id
        where f.cfu_contacto_id = c.cdo_id
          and f.cfu_eliminado_en is null
          and (v_es_admin or f.cfu_propietario_usuario_id = v_uid)
      ), '[]'::jsonb) as "fuentes",
      c.cdo_actualizado_en as "actualizadoEn"
    from filtrados c
    left join comun_seguridad.seg_usuario ut on ut.usu_id = c.cdo_titular_usuario_id
    left join comun_comercio.com_cliente cl on cl.cli_id = c.cdo_cliente_id
    order by c.cdo_actualizado_en desc
    limit v_limite
    offset v_offset
  )
  select
    (select count(*)::integer from filtrados),
    coalesce((select jsonb_agg(to_jsonb(p) order by p."actualizadoEn" desc) from pagina p), '[]'::jsonb)
  into v_total_filtrado, v_contactos;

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
      l.lwa_ia_desconocidos_activa as "iaDesconocidosActiva",
      l.lwa_ia_clientes_activa as "iaClientesActiva",
      l.lwa_politica_personales as "politicaPersonales",
      l.lwa_visibilidad_clientes as "visibilidadClientes",
      l.lwa_color_badge as "colorBadge"
    from comun_agentes.agc_linea_whatsapp l
    where l.lwa_negocio = v_negocio
      and l.lwa_eliminado_en is null
  ) lw;

  select count(*)::integer
  into v_total_crm_semilla
  from comun_comercio.com_cliente cl
  where cl.cli_negocio = v_negocio
    and cl.cli_eliminado_en is null
    and length(comun_agentes.agc_fn_ultimos9_telefono(cl.cli_telefono)) >= 8;

  return jsonb_build_object(
    'ok', true,
    'esAdmin', v_es_admin,
    'usuarioActualId', v_uid,
    'contactos', v_contactos,
    'totalFiltrado', v_total_filtrado,
    'kpis', v_kpis,
    'lineasWhatsapp', v_lineas,
    'totalCrmSemilla', v_total_crm_semilla
  );
end;
$function$;

revoke all on function comun_comercio.com_fn_omnicanal_buscar_directorio_contactos(text, text, text, text, integer, integer) from public, anon;
grant execute on function comun_comercio.com_fn_omnicanal_buscar_directorio_contactos(text, text, text, text, integer, integer) to authenticated;
