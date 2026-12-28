-- =====================================================================================
-- Datos de pago: SIEMPRE desde la respuesta rápida oficial /datospago (28-dic-2026, chat 3b173a1f)
--
-- Problema: el cliente eligió "Vía Transferencia" y Carolina (el modelo) escribió cuentas que no
-- existen (Banco Pichincha cta. cte. 2100224424 / 2100263625, "Tinkay S.A.S.", RUC 1793100662001 /
-- 1793196414001, pagos@tinkay.net). Ninguno de esos datos está en el sistema: los inventó el modelo.
-- El mensaje automático con las cuentas oficiales no salió porque el chat no tenía el arreglo
-- guardado, y la respuesta quedó en manos del modelo.
--
-- Regla del negocio (Kleber): los datos de pago se envían siempre con una respuesta rápida (RR),
-- tanto la IA / automatización como las asesoras.
--
-- 1) comun_comercio.com_fn_interno_datos_pago_oficiales(negocio): devuelve el texto oficial de la
--    RR /datospago (o, si aún no existe, el armado desde la configuración de la tienda).
-- 2) Semilla: crea la RR /datospago ("Datos de pago oficiales") con las cuentas configuradas,
--    si el negocio aún no la tiene. Para cambiar las cuentas se edita esa RR en Respuestas.
-- 3) comun_comercio.com_fn_interno_blindar_datos_pago_respuesta(...): antes de enviar una respuesta
--    de Carolina, reemplaza la etiqueta [DATOS_PAGO] por la RR y, si el modelo escribió números de
--    cuenta, titular, RUC o correos de pago que no son los de la RR, quita esas líneas y pone la RR.
--    Deja una nota interna con lo que el modelo había escrito.
-- 4) Parche en com_fn_omnicanal_responder_whatsapp_con_aria y com_fn_omnicanal_responder_meta_con_aria
--    (sobre la función vigente): llaman a la guarda justo antes de despachar.
-- 5) RPC com_fn_omnicanal_datos_pago_webhook(token): la automatización de WhatsApp ("Vía
--    Transferencia") lee la misma RR.
-- 6) Corrige el parche de enlaces del 21-dic (20261221000002): escapaba el "&" como "\&", que en
--    regexp_replace significa "todo el texto encontrado". Los enlaces ?buscar= salían duplicados:
--    https://www.tinkay.net/?buscar=condolenciashttps://www.tinkay.net/?buscar=condolenciaswref=WA-…
-- Se puede ejecutar más de una vez.
-- =====================================================================================

-- 1) Datos de pago oficiales del negocio -----------------------------------------------
create or replace function comun_comercio.com_fn_interno_datos_pago_oficiales(p_negocio text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_neg text := lower(btrim(coalesce(p_negocio, '')));
  v_rr_id uuid;
  v_rr_atajo text;
  v_rr_contenido text;
  v_rr_imagen text;
  v_det jsonb;
  v_tr jsonb;
  v_cta jsonb;
  v_lineas text[] := array[]::text[];
  v_contenido text;
  v_imagen text;
  v_fuente text;
  v_wa_tienda text;
  v_numeros text[] := array[]::text[];
  v_contacto text[] := array[]::text[];
  v_correos text[] := array[]::text[];
begin
  if v_neg = '' then
    return jsonb_build_object('ok', false, 'error', 'Negocio no especificado.');
  end if;

  select r.rrp_id, r.rrp_atajo, r.rrp_contenido,
         nullif(btrim(coalesce(r.rrp_detalle_respuesta->>'imagen_url', '')), '')
    into v_rr_id, v_rr_atajo, v_rr_contenido, v_rr_imagen
    from comun_agentes.agc_respuesta_rapida r
   where lower(r.rrp_negocio) = v_neg
     and lower(btrim(r.rrp_atajo)) = '/datospago'
     and r.rrp_eliminado_en is null
     and r.rrp_activo = true
     and btrim(coalesce(r.rrp_contenido, '')) <> ''
   order by r.rrp_actualizado_en desc
   limit 1;

  select c.cfg_detalle_configuracion
    into v_det
    from comun_configuracion.cfg_negocio c
   where lower(c.cfg_negocio) in (v_neg, v_neg || '_floristeria')
   order by (lower(c.cfg_negocio) = v_neg) desc
   limit 1;
  v_tr := v_det->'tienda_checkout'->'transferencia';
  v_wa_tienda := coalesce(
    nullif(btrim(coalesce(v_det->'tienda_checkout'->>'whatsappTienda', '')), ''),
    nullif(btrim(coalesce(v_det->>'whatsappTienda', '')), '')
  );

  if v_rr_id is not null then
    v_contenido := btrim(v_rr_contenido);
    v_imagen := v_rr_imagen;
    v_fuente := 'RESPUESTA_RAPIDA';
  elsif jsonb_typeof(v_tr) = 'object'
     and coalesce(v_tr->>'habilitada', 'true') <> 'false'
     and jsonb_typeof(v_tr->'cuentas') = 'array'
     and jsonb_array_length(v_tr->'cuentas') > 0 then
    v_lineas := array['Datos para la transferencia:', ''];
    if nullif(btrim(coalesce(v_tr->>'nombreTitular', '')), '') is not null then
      v_lineas := v_lineas || ('Nombre: ' || btrim(v_tr->>'nombreTitular'));
    end if;
    if nullif(btrim(coalesce(v_tr->>'identificacionTitular', '')), '') is not null then
      v_lineas := v_lineas || (
        coalesce(nullif(btrim(coalesce(v_tr->>'tipoIdentificacionTitular', '')), ''), 'Cédula')
        || ': ' || btrim(v_tr->>'identificacionTitular')
      );
    end if;
    if nullif(btrim(coalesce(v_tr->>'correoTitular', '')), '') is not null then
      v_lineas := v_lineas || ('Correo: ' || btrim(v_tr->>'correoTitular'));
    end if;
    for v_cta in select * from jsonb_array_elements(v_tr->'cuentas') loop
      if nullif(btrim(coalesce(v_cta->>'banco', '')), '') is not null
         and nullif(btrim(coalesce(v_cta->>'numeroCuenta', '')), '') is not null then
        v_lineas := v_lineas || array[
          '',
          '🏦 ' || btrim(v_cta->>'banco') || ': '
            || coalesce(nullif(btrim(coalesce(v_cta->>'tipoCuenta', '')), ''), 'Ahorros')
            || ' ' || btrim(v_cta->>'numeroCuenta')
        ];
      end if;
    end loop;
    v_contenido := array_to_string(v_lineas, E'\n');
    v_imagen := nullif(btrim(coalesce(v_tr->>'qrDeunaUrl', '')), '');
    v_fuente := 'CONFIGURACION';
  else
    return jsonb_build_object('ok', false, 'error', 'No hay respuesta rápida /datospago ni cuentas configuradas.');
  end if;

  -- Números de los datos de pago oficiales (cuentas, cédula/RUC del titular).
  select coalesce(array_agg(distinct m[1]), array[]::text[])
    into v_numeros
    from regexp_matches(
      regexp_replace(coalesce(v_contenido, ''), 'https?://\S+', ' ', 'gi')
        || ' ' || coalesce(v_tr->>'identificacionTitular', '')
        || ' ' || coalesce((select string_agg(coalesce(x->>'numeroCuenta', ''), ' ') from jsonb_array_elements(case when jsonb_typeof(v_tr->'cuentas') = 'array' then v_tr->'cuentas' else '[]'::jsonb end) x), ''),
      '([0-9]{6,})', 'g'
    ) as m;

  -- WhatsApp de la tienda: se puede mencionar, pero no es un dato de pago.
  if v_wa_tienda is not null then
    v_wa_tienda := regexp_replace(v_wa_tienda, '[^0-9]', '', 'g');
    if length(v_wa_tienda) >= 9 then
      v_contacto := array[v_wa_tienda, right(v_wa_tienda, 9), '0' || right(v_wa_tienda, 9), '593' || right(v_wa_tienda, 9)];
      v_numeros := array(select x from unnest(v_numeros) x where x <> all (v_contacto));
    end if;
  end if;

  select coalesce(array_agg(distinct lower(m[1])), array[]::text[])
    into v_correos
    from regexp_matches(
      coalesce(v_contenido, '') || ' ' || coalesce(v_tr->>'correoTitular', ''),
      '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g'
    ) as m;

  return jsonb_build_object(
    'ok', true,
    'fuente', v_fuente,
    'atajo', coalesce(v_rr_atajo, '/datospago'),
    'contenido', v_contenido,
    'imagenUrl', v_imagen,
    'numeros', to_jsonb(v_numeros),
    'numerosContacto', to_jsonb(v_contacto),
    'correos', to_jsonb(v_correos)
  );
end;
$$;

revoke all on function comun_comercio.com_fn_interno_datos_pago_oficiales(text) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_interno_datos_pago_oficiales(text) to service_role;

-- 2) Semilla de la RR /datospago con las cuentas configuradas --------------------------
do $do$
declare
  v_neg text;
  v_ofi jsonb;
  v_qr text;
begin
  for v_neg in
    select distinct lower(a.ari_negocio)
      from comun_configuracion.cfg_aria a
     where a.ari_eliminado_en is null
       and btrim(coalesce(a.ari_negocio, '')) <> ''
  loop
    if exists (
      select 1 from comun_agentes.agc_respuesta_rapida r
       where lower(r.rrp_negocio) = v_neg
         and lower(btrim(r.rrp_atajo)) = '/datospago'
         and r.rrp_eliminado_en is null
    ) then
      continue;
    end if;

    v_ofi := comun_comercio.com_fn_interno_datos_pago_oficiales(v_neg);
    if not coalesce((v_ofi->>'ok')::boolean, false) or v_ofi->>'fuente' <> 'CONFIGURACION' then
      continue;
    end if;

    v_qr := nullif(btrim(coalesce(v_ofi->>'imagenUrl', '')), '');
    if v_qr is not null and v_qr !~* '^https?://' then
      v_qr := case
        when v_neg like 'tinkay%' then 'https://www.tinkay.net' || case when left(v_qr, 1) = '/' then v_qr else '/' || v_qr end
        else null
      end;
    end if;

    insert into comun_agentes.agc_respuesta_rapida (
      rrp_negocio, rrp_atajo, rrp_titulo, rrp_categoria, rrp_contenido, rrp_detalle_respuesta
    ) values (
      v_neg, '/datospago', 'Datos de pago oficiales', 'Pagos', v_ofi->>'contenido',
      jsonb_strip_nulls(jsonb_build_object('imagen_url', v_qr, 'uso_sistema', 'DATOS_PAGO'))
    )
    on conflict (rrp_negocio, rrp_atajo) where rrp_eliminado_en is null do nothing;
    raise notice 'Respuesta rápida /datospago creada para %.', v_neg;
  end loop;
end
$do$;

-- 3) Guarda de datos de pago para las respuestas de Carolina ---------------------------
create or replace function comun_comercio.com_fn_interno_blindar_datos_pago_respuesta(
  p_negocio text,
  p_conversacion_id uuid,
  p_respuesta text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text := coalesce(p_respuesta, '');
  v_marca constant text := '§§DATOS_PAGO§§';
  v_re_etiqueta constant text := '\[\s*DATOS[\s_-]*(?:DE[\s_-]*)?(?:PAGO|TRANSFERENCIA)\s*\]';
  v_re_linea_banco constant text := '(\mbanco\M|produbanco|pichincha|cuenta\s+(?:corriente|de\s+ahorros?|ahorros?)\M|n[uú]mero\s+de\s+cuenta|tipo\s+de\s+cuenta|a\s+nombre\s+de|\mtitular\M|deuna)';
  v_re_etiqueta_valor constant text := '^\s*[-–]?\s*(ruc|c[eé]dula|ci|correo(?:\s+electr[oó]nico)?|e-?mail|nombre|raz[oó]n\s+social|banco|cuenta|tipo\s+de\s+cuenta|titular|identificaci[oó]n)\s*:\s*\S';
  v_sin_urls text;
  v_tiene_etiqueta boolean;
  v_contexto boolean;
  v_ofi jsonb;
  v_contenido text;
  v_permitidos text[] := array[]::text[];
  v_oficiales text[] := array[]::text[];
  v_correos_ok text[] := array[]::text[];
  v_desconocidos text[] := array[]::text[];
  v_correos_mal text[] := array[]::text[];
  v_con_oficiales boolean := false;
  v_reemplazar boolean := false;
  v_lineas text[];
  v_quitar boolean[];
  v_n int;
  v_i int;
  v_pasada int;
  v_linea text;
  v_norm text;
  v_num text;
  v_primera int := null;
  v_salida text[] := array[]::text[];
  v_tel text;
  v_dv jsonb;
  v_total numeric;
  v_motivo text;
  v_sin_fuente boolean := false;
begin
  if btrim(v_texto) = '' then
    return jsonb_build_object('cambio', false, 'texto', v_texto);
  end if;

  v_tiene_etiqueta := v_texto ~* v_re_etiqueta;
  v_sin_urls := regexp_replace(v_texto, 'https?://\S+', ' ', 'gi');
  v_contexto := v_sin_urls ~* '(banco|produbanco|pichincha|cuenta\s+(?:corriente|de\s+ahorros?|ahorros?|bancaria|oficial)|\mahorros\M|\mcorriente\M|a\s+nombre\s+de|\mtitular\M|transferencia|dep[oó]sito|deuna|\mruc\M)';

  if not v_tiene_etiqueta and not v_contexto then
    return jsonb_build_object('cambio', false, 'texto', v_texto);
  end if;

  v_ofi := comun_comercio.com_fn_interno_datos_pago_oficiales(p_negocio);
  if coalesce((v_ofi->>'ok')::boolean, false) then
    v_contenido := nullif(btrim(coalesce(v_ofi->>'contenido', '')), '');
    select coalesce(array_agg(x), array[]::text[]) into v_oficiales
      from jsonb_array_elements_text(coalesce(v_ofi->'numeros', '[]'::jsonb)) x;
    select coalesce(array_agg(lower(x)), array[]::text[]) into v_correos_ok
      from jsonb_array_elements_text(coalesce(v_ofi->'correos', '[]'::jsonb)) x;
  end if;

  select regexp_replace(coalesce(nullif(c.cnv_remitente_telefono, ''), c.cnv_remitente_id, ''), '[^0-9]', '', 'g'),
         c.cnv_detalle_conversacion->'datos_venta'
    into v_tel, v_dv
    from comun_agentes.agc_conversacion c
   where c.cnv_id = p_conversacion_id;

  if v_contexto then
    -- Números que sí puede repetir: los oficiales, los que escribió el cliente y su teléfono.
    select coalesce(array_agg(distinct m[1]), array[]::text[])
      into v_permitidos
      from comun_agentes.agc_mensaje msg,
           regexp_matches(regexp_replace(coalesce(msg.msg_contenido, ''), 'https?://\S+', ' ', 'gi'), '([0-9]{6,})', 'g') as m
     where msg.msg_conversacion_id = p_conversacion_id
       and msg.msg_origen = 'CLIENTE'
       and msg.msg_eliminado_en is null;

    if length(coalesce(v_tel, '')) >= 9 then
      v_permitidos := v_permitidos || array[v_tel, right(v_tel, 9), '0' || right(v_tel, 9), '593' || right(v_tel, 9)];
    end if;
    select v_permitidos || coalesce(array_agg(x), array[]::text[]) into v_permitidos
      from jsonb_array_elements_text(coalesce(v_ofi->'numerosContacto', '[]'::jsonb)) x;

    select coalesce(array_agg(distinct lower(m[1])), array[]::text[])
      into v_correos_mal
      from regexp_matches(v_sin_urls, '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') as m
     where lower(m[1]) <> all (v_correos_ok)
       and not exists (
         select 1 from comun_agentes.agc_mensaje msg
          where msg.msg_conversacion_id = p_conversacion_id
            and msg.msg_origen = 'CLIENTE'
            and msg.msg_eliminado_en is null
            and position(lower(m[1]) in lower(coalesce(msg.msg_contenido, ''))) > 0
       );

    for v_num in select distinct m[1] from regexp_matches(v_sin_urls, '([0-9]{8,})', 'g') as m loop
      if v_num = any (v_permitidos) then
        continue;
      elsif v_num = any (v_oficiales) then
        v_con_oficiales := true;
      else
        v_desconocidos := v_desconocidos || v_num;
      end if;
    end loop;

    -- El modelo nunca escribe datos de pago: si los inventó, o si copió los oficiales a mano,
    -- se reemplazan por el texto exacto de la respuesta rápida.
    v_reemplazar := coalesce(array_length(v_desconocidos, 1), 0) > 0
      or coalesce(array_length(v_correos_mal, 1), 0) > 0
      or v_con_oficiales;
  end if;

  if not v_tiene_etiqueta and not v_reemplazar then
    return jsonb_build_object('cambio', false, 'texto', v_texto);
  end if;

  v_texto := regexp_replace(v_texto, v_re_etiqueta, v_marca, 'gi');

  if v_reemplazar then
    v_lineas := regexp_split_to_array(v_texto, E'\r?\n');
    v_n := coalesce(array_length(v_lineas, 1), 0);
    v_quitar := array_fill(false, array[greatest(v_n, 1)]);

    for v_i in 1..v_n loop
      v_linea := v_lineas[v_i];
      if position(v_marca in v_linea) > 0 then
        continue;
      end if;
      v_norm := regexp_replace(v_linea, 'https?://\S+', ' ', 'gi');
      if v_norm ~* v_re_linea_banco then
        v_quitar[v_i] := true;
        continue;
      end if;
      for v_num in select distinct m[1] from regexp_matches(v_norm, '([0-9]{8,})', 'g') as m loop
        if v_num = any (v_oficiales) or v_num = any (v_desconocidos) then
          v_quitar[v_i] := true;
        end if;
      end loop;
      if not v_quitar[v_i] then
        for v_num in select distinct lower(m[1]) from regexp_matches(v_norm, '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') as m loop
          if v_num = any (v_correos_mal) or v_num = any (v_correos_ok) then
            v_quitar[v_i] := true;
          end if;
        end loop;
      end if;
    end loop;

    -- Líneas "Correo: …", "RUC: …", "Nombre: …" pegadas al bloque bancario también salen.
    for v_pasada in 1..3 loop
      for v_i in 1..v_n loop
        if v_quitar[v_i] or position(v_marca in v_lineas[v_i]) > 0 then
          continue;
        end if;
        v_norm := regexp_replace(v_lineas[v_i], '[*_`•]', '', 'g');
        if v_norm ~* v_re_etiqueta_valor
           and ((v_i > 1 and v_quitar[v_i - 1]) or (v_i < v_n and v_quitar[v_i + 1])) then
          v_quitar[v_i] := true;
        end if;
      end loop;
    end loop;

    for v_i in 1..v_n loop
      if v_quitar[v_i] then
        if v_primera is null and position(v_marca in v_texto) = 0 then
          v_primera := v_i;
          v_salida := v_salida || v_marca;
        end if;
      else
        v_salida := v_salida || v_lineas[v_i];
      end if;
    end loop;
    v_texto := array_to_string(v_salida, E'\n');
  end if;

  if v_contenido is null then
    v_sin_fuente := true;
    v_contenido := 'En un momento le confirmo los datos para la transferencia.';
  else
    -- Variables de la respuesta rápida
    v_total := case
      when coalesce(v_dv->>'totalManual', '') ~ '^[0-9]+(\.[0-9]+)?$' and (v_dv->>'totalManual')::numeric > 0 then (v_dv->>'totalManual')::numeric
      when coalesce(v_dv->>'totalUsd', '') ~ '^[0-9]+(\.[0-9]+)?$' and (v_dv->>'totalUsd')::numeric > 0 then (v_dv->>'totalUsd')::numeric
      else null
    end;
    v_contenido := replace(v_contenido, '{{total}}', coalesce(to_char(v_total, 'FM999999990.00'), ''));
    v_contenido := replace(v_contenido, '{{producto}}', coalesce(v_dv->>'producto', ''));
    v_contenido := replace(v_contenido, '{{nombre}}', coalesce(split_part(btrim(coalesce(v_dv->>'nombreCliente', '')), ' ', 1), ''));
    v_contenido := regexp_replace(v_contenido, '\{\{[^}]*\}\}', '', 'g');
  end if;

  -- Una sola vez, en su propio párrafo.
  v_i := position(v_marca in v_texto);
  if v_i > 0 then
    v_texto := left(v_texto, v_i - 1)
      || E'\n' || v_contenido || E'\n'
      || replace(substring(v_texto from v_i + length(v_marca)), v_marca, '');
  end if;
  v_texto := regexp_replace(v_texto, '[ \t]+\n', E'\n', 'g');
  v_texto := btrim(regexp_replace(v_texto, '\n{3,}', E'\n\n', 'g'), E' \t\r\n');

  v_motivo := case
    when coalesce(array_length(v_desconocidos, 1), 0) > 0 or coalesce(array_length(v_correos_mal, 1), 0) > 0 then 'DATOS_INVENTADOS'
    when v_reemplazar then 'DATOS_ESCRITOS_POR_IA'
    else 'ETIQUETA'
  end;

  return jsonb_build_object(
    'cambio', true,
    'texto', v_texto,
    'motivo', v_motivo,
    'original', p_respuesta,
    'fuente', v_ofi->>'fuente',
    'sinFuente', v_sin_fuente,
    'numerosNoOficiales', to_jsonb(v_desconocidos),
    'correosNoOficiales', to_jsonb(v_correos_mal)
  );
end;
$$;

revoke all on function comun_comercio.com_fn_interno_blindar_datos_pago_respuesta(text, uuid, text) from public, anon, authenticated;
grant execute on function comun_comercio.com_fn_interno_blindar_datos_pago_respuesta(text, uuid, text) to service_role;

-- 4) Parche: Carolina pasa por la guarda antes de despachar (WhatsApp y Meta) -----------
do $do$
declare
  v_firmas text[] := array[
    'comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text)',
    'comun_comercio.com_fn_omnicanal_responder_meta_con_aria(text, uuid, text, text)'
  ];
  v_firma text;
  v_oid oid;
  v_def text;
  v_ancla_decl constant text := $a$  v_resumen_asesora_interno text := null;$a$;
  v_ancla_wa constant text := $a$  v_transcurrido_seg := greatest(0.0, extract(epoch from (clock_timestamp() - v_inicio_ts)));$a$;
  v_ancla_meta constant text := $a$  v_envio_meta := comun_comercio.com_fn_interno_despachar_meta_mensajeria($a$;
  v_ancla_envio text;
  v_guarda constant text := $a$  -- Datos de pago: solo el texto de la respuesta rápida oficial (/datospago), nunca escritos por el modelo.
  v_blindaje_pago := comun_comercio.com_fn_interno_blindar_datos_pago_respuesta(v_negocio, v_cnv.cnv_id, v_respuesta);
  if coalesce((v_blindaje_pago->>'cambio')::boolean, false) then
    v_respuesta := coalesce(nullif(v_blindaje_pago->>'texto', ''), v_respuesta);
    if v_blindaje_pago->>'motivo' = 'DATOS_INVENTADOS' or coalesce((v_blindaje_pago->>'sinFuente')::boolean, false) then
      insert into comun_agentes.agc_mensaje (
        msg_negocio, msg_conversacion_id, msg_origen, msg_autor_nombre,
        msg_contenido, msg_tipo_contenido, msg_estado_entrega, msg_detalle_mensaje
      ) values (
        v_negocio, v_cnv.cnv_id, 'NOTA_INTERNA', 'Guarda de Datos de Pago',
        case
          when coalesce((v_blindaje_pago->>'sinFuente')::boolean, false)
            then '🛡️ Carolina iba a enviar datos de pago, pero no existe la respuesta rápida /datospago. Envíe los datos manualmente con la respuesta rápida y créela en Respuestas.'
          else '🛡️ Carolina escribió datos bancarios que NO son los oficiales; se reemplazaron por la respuesta rápida /datospago antes de enviar. Lo que había escrito: '
            || left(coalesce(v_blindaje_pago->>'original', ''), 1200)
        end,
        'TEXTO', 'ENTREGADO',
        jsonb_strip_nulls(jsonb_build_object(
          'tipo_nota', 'GUARDA_DATOS_PAGO',
          'motivo', v_blindaje_pago->>'motivo',
          'numeros_no_oficiales', v_blindaje_pago->'numerosNoOficiales',
          'correos_no_oficiales', v_blindaje_pago->'correosNoOficiales'
        ))
      );
    end if;
  end if;

$a$;
  v_ancla text;
  v_n int;
begin
  foreach v_firma in array v_firmas loop
    v_oid := to_regprocedure(v_firma);
    if v_oid is null then
      raise notice 'No existe %, se omite.', v_firma;
      continue;
    end if;

    select pg_catalog.pg_get_functiondef(v_oid) into v_def;
    if position('com_fn_interno_blindar_datos_pago_respuesta' in v_def) > 0 then
      raise notice '% ya tenía la guarda de datos de pago, se omite.', v_firma;
      continue;
    end if;

    v_ancla_envio := case when position('responder_whatsapp' in v_firma) > 0 then v_ancla_wa else v_ancla_meta end;
    foreach v_ancla in array array[v_ancla_decl, v_ancla_envio] loop
      v_n := (length(v_def) - length(replace(v_def, v_ancla, ''))) / greatest(length(v_ancla), 1);
      if v_n <> 1 then
        raise exception 'Ancla no encontrada (o repetida: %) en %: %', v_n, v_firma, v_ancla;
      end if;
    end loop;

    v_def := replace(v_def, v_ancla_decl, v_ancla_decl || $a$
  v_blindaje_pago jsonb := null;$a$);
    v_def := replace(v_def, v_ancla_envio, v_guarda || v_ancla_envio);

    execute v_def;
    raise notice 'Guarda de datos de pago aplicada en %.', v_firma;
  end loop;
end
$do$;

-- 5) RPC para la automatización de WhatsApp (botón "Vía Transferencia") -----------------
create or replace function comun_comercio.com_fn_omnicanal_datos_pago_webhook(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := btrim(coalesce(p_token, ''));
  v_negocio text;
begin
  if v_token = '' then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  select a.ari_negocio into v_negocio
    from comun_configuracion.cfg_aria a
   where a.ari_eliminado_en is null
     and v_token in (
       btrim(coalesce(a.ari_detalle_aria->>'ycloud_webhook_token', '')),
       btrim(coalesce(a.ari_detalle_aria->>'meta_webhook_token', ''))
     )
   limit 1;

  if v_negocio is null then
    return jsonb_build_object('ok', false, 'error', 'Token de webhook inválido.');
  end if;

  return comun_comercio.com_fn_interno_datos_pago_oficiales(v_negocio) - 'numeros' - 'numerosContacto' - 'correos';
end;
$$;

revoke all on function comun_comercio.com_fn_omnicanal_datos_pago_webhook(text) from public;
grant execute on function comun_comercio.com_fn_omnicanal_datos_pago_webhook(text) to anon, authenticated, service_role;

-- 6) Enlaces ?buscar= duplicados por el "\&" del parche del 21-dic ----------------------
do $do$
declare
  v_oid oid := to_regprocedure('comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text)');
  v_def text;
  v_malo constant text := $a$replace(replace(v_url_nueva, '\', '\\'), '&', '\&')$a$;
  v_bueno constant text := $a$replace(v_url_nueva, '\', '\\')$a$;
begin
  if v_oid is null then
    raise notice 'No existe com_fn_omnicanal_responder_whatsapp_con_aria, se omite.';
    return;
  end if;
  select pg_catalog.pg_get_functiondef(v_oid) into v_def;
  if position(v_malo in v_def) = 0 then
    raise notice 'El reemplazo de enlaces ya estaba corregido (o no existe), se omite.';
    return;
  end if;
  v_def := replace(v_def, v_malo, v_bueno);
  execute v_def;
  raise notice 'Enlaces con wref corregidos.';
end
$do$;

-- Verificación: las dos funciones deben devolver guarda_datos_pago = true y enlace_corregido = true.
select p.proname,
       position('com_fn_interno_blindar_datos_pago_respuesta' in pg_get_functiondef(p.oid)) > 0 as guarda_datos_pago,
       position($a$'&', '\&'$a$ in pg_get_functiondef(p.oid)) = 0 as enlace_corregido
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'comun_comercio'
   and p.proname in ('com_fn_omnicanal_responder_whatsapp_con_aria', 'com_fn_omnicanal_responder_meta_con_aria');

select r.rrp_negocio, r.rrp_atajo, r.rrp_titulo, left(r.rrp_contenido, 120) as contenido
  from comun_agentes.agc_respuesta_rapida r
 where lower(btrim(r.rrp_atajo)) = '/datospago'
   and r.rrp_eliminado_en is null;
