-- =====================================================================================
-- Preguntas frecuentes en Respuestas Rápidas (23-dic-2026)
--
--  1) Cada respuesta rápida puede tener "preguntas del cliente" que contesta
--     (rrp_detalle_respuesta.preguntas_cliente, lista de textos). Carolina usa esas respuestas
--     para contestar esas preguntas: directo cuando el mensaje es solo esa pregunta, y como
--     información aprobada en su contexto cuando la pregunta viene mezclada con otros temas.
--  2) com_fn_omnicanal_guardar_respuesta_rapida acepta p_preguntas_cliente (jsonb).
--  3) com_fn_omnicanal_preguntas_frecuentes_webhook(p_token): lista para el webhook.
--  4) Tinkay: categoría "Preguntas frecuentes" con /FormasDePago (transferencia y tarjeta
--     con enlace PagoPlux) y /HorarioAtencion. No se vuelven a crear si el equipo las borra.
-- Se puede ejecutar más de una vez.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1) Guardar respuesta rápida con sus preguntas del cliente
-- -------------------------------------------------------------------------------------
drop function if exists comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text, text);

create or replace function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(
  p_negocio text,
  p_atajo text,
  p_titulo text,
  p_categoria text,
  p_contenido text,
  p_id uuid default null,
  p_boton_texto text default null,
  p_boton_url text default null,
  p_imagen_url text default null,
  p_preguntas_cliente jsonb default null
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
  v_preguntas jsonb;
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

  -- Preguntas del cliente: textos de 3 a 160 caracteres, sin repetir, máximo 15.
  if p_preguntas_cliente is not null and jsonb_typeof(p_preguntas_cliente) = 'array' then
    select coalesce(jsonb_agg(t.p order by t.n), '[]'::jsonb)
      into v_preguntas
      from (
        select d.p, d.n
          from (
            select distinct on (lower(btrim(x.v))) left(btrim(x.v), 160) as p, x.n
              from jsonb_array_elements_text(p_preguntas_cliente) with ordinality as x(v, n)
             where length(btrim(x.v)) >= 3
             order by lower(btrim(x.v)), x.n
          ) d
         order by d.n
         limit 15
      ) t;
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

  if v_rrp.rrp_id is null then
    return jsonb_build_object('ok', false, 'error', 'No se encontró la respuesta rápida.');
  end if;

  -- Solo se tocan las preguntas cuando llegan (null = dejarlas como están; [] = quitarlas).
  if v_preguntas is not null then
    update comun_agentes.agc_respuesta_rapida
       set rrp_detalle_respuesta = case
             when jsonb_array_length(v_preguntas) = 0 then coalesce(rrp_detalle_respuesta, '{}'::jsonb) - 'preguntas_cliente'
             else jsonb_set(coalesce(rrp_detalle_respuesta, '{}'::jsonb), '{preguntas_cliente}', v_preguntas, true)
           end
     where rrp_id = v_rrp.rrp_id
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
      'preguntasCliente', coalesce(v_rrp.rrp_detalle_respuesta->'preguntas_cliente', '[]'::jsonb),
      'clicsConteo', v_clics
    )
  );
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_guardar_respuesta_rapida(text, text, text, text, text, uuid, text, text, text, jsonb) to authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 2) Preguntas frecuentes para el webhook (WhatsApp / Meta)
-- -------------------------------------------------------------------------------------
create or replace function comun_comercio.com_fn_omnicanal_preguntas_frecuentes_webhook(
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
  v_lista jsonb;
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

  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'atajo', r.rrp_atajo,
           'titulo', r.rrp_titulo,
           'contenido', r.rrp_contenido,
           'imagenUrl', nullif(btrim(coalesce(r.rrp_detalle_respuesta->>'imagen_url', '')), ''),
           'preguntas', r.rrp_detalle_respuesta->'preguntas_cliente'
         )) order by r.rrp_uso_conteo desc, r.rrp_atajo), '[]'::jsonb)
    into v_lista
    from comun_agentes.agc_respuesta_rapida r
   where r.rrp_negocio = v_negocio
     and r.rrp_eliminado_en is null
     and r.rrp_activo = true
     and jsonb_typeof(r.rrp_detalle_respuesta->'preguntas_cliente') = 'array'
     and jsonb_array_length(r.rrp_detalle_respuesta->'preguntas_cliente') > 0;

  return jsonb_build_object('ok', true, 'preguntasFrecuentes', v_lista);
end;
$$;

grant execute on function comun_comercio.com_fn_omnicanal_preguntas_frecuentes_webhook(text) to anon, authenticated, service_role;

-- -------------------------------------------------------------------------------------
-- 3) Tinkay: preguntas frecuentes iniciales (no se recrean si el equipo las borró)
-- -------------------------------------------------------------------------------------
insert into comun_agentes.agc_respuesta_rapida (rrp_negocio, rrp_atajo, rrp_titulo, rrp_categoria, rrp_contenido, rrp_detalle_respuesta)
select 'tinkay', s.atajo, s.titulo, 'Preguntas frecuentes', s.contenido, jsonb_build_object('preguntas_cliente', s.preguntas)
  from (values
    (
      '/formasdepago',
      '¿Puedo pagar con tarjeta o transferencia?',
      E'Sí, claro 😊 Puede pagar de dos formas:\n• Transferencia bancaria\n• Tarjeta de crédito o débito, con un enlace de pago seguro (PagoPlux)\n\nCuando su pedido esté listo para confirmar, le envío los datos o el enlace para pagar.',
      '["¿Puedo pagar con tarjeta?", "¿Aceptan tarjeta de crédito o débito?", "¿Se puede pagar con transferencia?", "¿Cuáles son las formas de pago?", "¿Tienen link de pago?"]'::jsonb
    ),
    (
      '/horarioatencion',
      '¿Cuál es su horario de atención?',
      'Nuestro horario de atención es de 9:00 am a 6:00 pm.',
      '["¿Cuál es su horario de atención?", "¿A qué hora abren?", "¿Hasta qué hora atienden?"]'::jsonb
    )
  ) as s(atajo, titulo, contenido, preguntas)
 where not exists (
   select 1 from comun_agentes.agc_respuesta_rapida r
    where r.rrp_negocio = 'tinkay' and lower(r.rrp_atajo) = s.atajo
 );

-- La categoría aparece en la configuración de categorías de Respuestas Rápidas (si existe la lista).
update comun_configuracion.cfg_negocio c
   set cfg_detalle_configuracion = jsonb_set(
         c.cfg_detalle_configuracion,
         '{categorias_respuestas_rapidas}',
         (c.cfg_detalle_configuracion->'categorias_respuestas_rapidas') || jsonb_build_array(jsonb_build_object(
           'nombre', 'Preguntas frecuentes',
           'mostrarEnChat', true,
           'orden', jsonb_array_length(c.cfg_detalle_configuracion->'categorias_respuestas_rapidas') + 1
         )),
         true
       )
 where c.cfg_negocio = 'tinkay'
   and jsonb_typeof(c.cfg_detalle_configuracion->'categorias_respuestas_rapidas') = 'array'
   and not exists (
     select 1 from jsonb_array_elements(c.cfg_detalle_configuracion->'categorias_respuestas_rapidas') e
      where lower(e->>'nombre') = 'preguntas frecuentes'
   );
