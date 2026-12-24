-- =============================================================================
-- Migración: 20261224000004_estado_ia_alerta_fallas.sql
-- Requerimientos: TNK-002 / PLT-009
-- Descripción:
--   Alerta clara cuando la IA (ARIA → LiteLLM → OpenRouter u otro proveedor) deja
--   de funcionar: sin créditos, clave inválida, modelo no disponible, servicio caído
--   o sin configuración.
--   El estado se guarda en `cfg_negocio.cfg_detalle_configuracion->'estado_ia'`
--   (una sola falla vigente por negocio; sin tablas nuevas):
--     { tipo, titulo, queHacer, mientrasTanto, enlace, enlaceTexto, detalle, origen,
--       origenes[], primeraVez, ultimaVez, ocurrencias, resueltoEn, resueltoPor }
--   1. `com_fn_registrar_falla_ia`: registra la falla. Lo llaman el webhook de
--      WhatsApp (con su token) y las acciones del panel (personal autenticado).
--      Devuelve `nueva = true` solo cuando se abre una falla nueva, para avisar a
--      los administradores una sola vez.
--   2. `com_fn_obtener_estado_ia`: el panel consulta si hay una falla activa.
--      Una falla deja de mostrarse sola si pasan 60 minutos sin repetirse.
--   3. `com_fn_marcar_ia_resuelta`: se llama cuando la IA vuelve a responder bien
--      (botón «Probar de nuevo» o un conteo por foto exitoso).
-- =============================================================================

-- Autorización común: token de webhook (YCloud / Meta), personal del negocio o service_role.
create or replace function comun_comercio.com_fn_interno_autorizado_estado_ia(
  p_negocio text,
  p_token_webhook text default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_rol_jwt text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  );
  v_autorizado boolean := false;
begin
  if v_rol_jwt = 'service_role' then
    return true;
  end if;

  if p_token_webhook is not null and btrim(p_token_webhook) <> '' then
    select exists (
      select 1
        from comun_configuracion.cfg_aria a
       where a.ari_negocio = v_negocio
         and a.ari_eliminado_en is null
         and (
           btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')) = btrim(p_token_webhook)
           or btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', '')) = btrim(p_token_webhook)
         )
    ) into v_autorizado;
    if v_autorizado then
      return true;
    end if;
  end if;

  if v_uid is not null then
    select exists (
      select 1
        from comun_seguridad.seg_usuario u
        left join comun_seguridad.seg_membresia m
          on m.mem_usuario_id = u.usu_id
         and m.mem_estado = 'ACTIVO'
         and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = v_negocio
       where u.usu_id = v_uid
         and u.usu_eliminado_en is null
         and (
           u.usu_superadmin_plataforma = true
           or (v_negocio = 'tinkay' and lower(btrim(coalesce(u.usu_correo, ''))) in ('tinkay.uio@gmail.com', 'kleber.toapanta.ch@gmail.com'))
           or upper(coalesce(m.mem_rol, '')) in (
             'SUPERADMIN', 'ADMINISTRADOR', 'ADMIN', 'OPERADOR', 'AUXILIAR', 'TECNICO',
             'VENTAS', 'VENDEDOR', 'ASESOR', 'TALLER', 'FLORISTA', 'DELIVERY', 'DELIVERY_EXTERNO'
           )
         )
    ) into v_autorizado;
  end if;

  return coalesce(v_autorizado, false);
end;
$$;

revoke all on function comun_comercio.com_fn_interno_autorizado_estado_ia(text, text) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_interno_autorizado_estado_ia(text, text) to service_role;

-- 1. Registrar una falla de la IA
create or replace function comun_comercio.com_fn_registrar_falla_ia(
  p_negocio text,
  p_tipo text,
  p_titulo text,
  p_que_hacer text,
  p_mientras_tanto text default null,
  p_enlace text default null,
  p_enlace_texto text default null,
  p_detalle text default null,
  p_origen text default null,
  p_token_webhook text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_tipo text := upper(btrim(coalesce(p_tipo, '')));
  v_origen text := left(lower(btrim(coalesce(p_origen, 'desconocido'))), 40);
  v_actual jsonb;
  v_abierta boolean := false;
  v_nueva boolean := true;
  v_origenes jsonb;
  v_estado jsonb;
  v_primera timestamptz;
begin
  if not comun_comercio.com_fn_interno_autorizado_estado_ia(v_negocio, p_token_webhook) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado');
  end if;

  if v_tipo not in (
    'SIN_CREDITOS', 'CLAVE_INVALIDA', 'LIMITE_USO', 'MODELO_NO_DISPONIBLE',
    'TIEMPO_AGOTADO', 'SERVICIO_CAIDO', 'SIN_CONFIGURACION', 'DESCONOCIDO'
  ) then
    v_tipo := 'DESCONOCIDO';
  end if;

  select n.cfg_detalle_configuracion->'estado_ia'
    into v_actual
    from comun_configuracion.cfg_negocio n
   where n.cfg_negocio = v_negocio
   for update;

  if jsonb_typeof(v_actual) = 'object' then
    begin
      v_abierta := coalesce(v_actual->>'resueltoEn', '') = ''
        and (v_actual->>'ultimaVez')::timestamptz > now() - interval '60 minutes';
    exception when others then
      v_abierta := false;
    end;
  end if;

  v_nueva := not v_abierta or coalesce(v_actual->>'tipo', '') <> v_tipo;

  if v_nueva then
    v_primera := now();
    v_origenes := jsonb_build_array(v_origen);
  else
    begin
      v_primera := coalesce((v_actual->>'primeraVez')::timestamptz, now());
    exception when others then
      v_primera := now();
    end;
    v_origenes := case
      when jsonb_typeof(v_actual->'origenes') = 'array' then v_actual->'origenes'
      else '[]'::jsonb
    end;
    if not (v_origenes ? v_origen) then
      v_origenes := v_origenes || jsonb_build_array(v_origen);
    end if;
  end if;

  v_estado := jsonb_build_object(
    'tipo', v_tipo,
    'titulo', left(coalesce(nullif(btrim(p_titulo), ''), 'La IA devolvió un error'), 200),
    'queHacer', left(coalesce(p_que_hacer, ''), 600),
    'mientrasTanto', left(coalesce(p_mientras_tanto, ''), 400),
    'enlace', nullif(left(btrim(coalesce(p_enlace, '')), 300), ''),
    'enlaceTexto', nullif(left(btrim(coalesce(p_enlace_texto, '')), 120), ''),
    'detalle', left(coalesce(p_detalle, ''), 400),
    'origen', v_origen,
    'origenes', v_origenes,
    'primeraVez', v_primera,
    'ultimaVez', now(),
    'ocurrencias', case when v_nueva then 1 else coalesce((v_actual->>'ocurrencias')::integer, 0) + 1 end,
    'resueltoEn', null,
    'resueltoPor', null
  );

  update comun_configuracion.cfg_negocio
     set cfg_detalle_configuracion = coalesce(cfg_detalle_configuracion, '{}'::jsonb)
                                     || jsonb_build_object('estado_ia', v_estado),
         cfg_actualizado_en = now()
   where cfg_negocio = v_negocio;

  if not found then
    insert into comun_configuracion.cfg_negocio (cfg_negocio, cfg_nombre_comercial, cfg_detalle_configuracion)
    values (v_negocio, initcap(v_negocio), jsonb_build_object('estado_ia', v_estado));
  end if;

  return jsonb_build_object('ok', true, 'nueva', v_nueva, 'estado', v_estado);
end;
$$;

revoke all on function comun_comercio.com_fn_registrar_falla_ia(text, text, text, text, text, text, text, text, text, text) from public;
grant execute on function comun_comercio.com_fn_registrar_falla_ia(text, text, text, text, text, text, text, text, text, text) to anon, authenticated, service_role;

-- 2. Consultar si hay una falla activa (solo personal del negocio)
create or replace function comun_comercio.com_fn_obtener_estado_ia(
  p_negocio text default 'tinkay'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_actual jsonb;
  v_activa boolean := false;
begin
  if auth.uid() is null
     or not comun_comercio.com_fn_interno_autorizado_estado_ia(v_negocio, null) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado');
  end if;

  select n.cfg_detalle_configuracion->'estado_ia'
    into v_actual
    from comun_configuracion.cfg_negocio n
   where n.cfg_negocio = v_negocio
   limit 1;

  if jsonb_typeof(v_actual) = 'object' then
    begin
      v_activa := coalesce(v_actual->>'resueltoEn', '') = ''
        and (v_actual->>'ultimaVez')::timestamptz > now() - interval '60 minutes';
    exception when others then
      v_activa := false;
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'activa', v_activa,
    'estado', case when jsonb_typeof(v_actual) = 'object' then v_actual else null end
  );
end;
$$;

revoke all on function comun_comercio.com_fn_obtener_estado_ia(text) from public, anon;
grant execute on function comun_comercio.com_fn_obtener_estado_ia(text) to authenticated, service_role;

-- 3. Marcar la IA como funcionando otra vez
create or replace function comun_comercio.com_fn_marcar_ia_resuelta(
  p_negocio text default 'tinkay',
  p_motivo text default null,
  p_token_webhook text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(coalesce(p_negocio, 'tinkay'));
  v_uid uuid := auth.uid();
  v_autor text;
  v_actual jsonb;
begin
  if not comun_comercio.com_fn_interno_autorizado_estado_ia(v_negocio, p_token_webhook) then
    return jsonb_build_object('ok', false, 'error', 'No autorizado');
  end if;

  select n.cfg_detalle_configuracion->'estado_ia'
    into v_actual
    from comun_configuracion.cfg_negocio n
   where n.cfg_negocio = v_negocio
   for update;

  -- Nada que resolver: no escribir (se llama también tras cada conteo exitoso).
  if v_actual is null or jsonb_typeof(v_actual) <> 'object' or coalesce(v_actual->>'resueltoEn', '') <> '' then
    return jsonb_build_object('ok', true, 'resuelta', false);
  end if;

  if v_uid is not null then
    select coalesce(nullif(btrim(coalesce(u.usu_nombres, '') || ' ' || coalesce(u.usu_apellidos, '')), ''), u.usu_correo)
      into v_autor
      from comun_seguridad.seg_usuario u
     where u.usu_id = v_uid;
  end if;

  update comun_configuracion.cfg_negocio
     set cfg_detalle_configuracion = jsonb_set(
           cfg_detalle_configuracion,
           '{estado_ia}',
           (cfg_detalle_configuracion->'estado_ia')
             || jsonb_build_object(
                  'resueltoEn', now(),
                  'resueltoPor', coalesce(v_autor, 'Sistema'),
                  'motivoResuelto', left(coalesce(p_motivo, 'La IA volvió a responder'), 200)
                )
         ),
         cfg_actualizado_en = now()
   where cfg_negocio = v_negocio;

  return jsonb_build_object('ok', true, 'resuelta', true);
end;
$$;

revoke all on function comun_comercio.com_fn_marcar_ia_resuelta(text, text, text) from public;
grant execute on function comun_comercio.com_fn_marcar_ia_resuelta(text, text, text) to anon, authenticated, service_role;
