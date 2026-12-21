-- =============================================================================
-- WhatsApp: mensaje interactivo tipo LISTA (selector de fechas).
-- Marcador en el texto: [LISTA: Texto del botón | id=Título~Descripción | ...]
--   ej. [LISTA: Elegir fecha | fecha::2026-12-21=Mañana · lun 21 dic | fecha::otra=Otra fecha~La escribo]
-- Hasta 10 filas (título 24, descripción 72, botón 20 caracteres). Si WhatsApp rechaza la lista,
-- se envía el mismo texto con las opciones en viñetas.
-- La respuesta del cliente llega como interactive.list_reply (id y título); el registro del
-- mensaje ya guarda el título como contenido y el webhook lee el id.
-- Se parchea la definición vigente de com_fn_interno_despachar_whatsapp_ycloud_linea.
-- =============================================================================
do $do$
declare
  v_def text;
  v_firma constant regprocedure :=
    'comun_comercio.com_fn_interno_despachar_whatsapp_ycloud_linea(text, text, text, text, text, text, uuid, boolean, text, numeric)'::regprocedure;
  v_anclas text[] := array[
    $a$  v_botones_arr jsonb := '[]'::jsonb;
$a$,
    $a$  v_botones_raw := substring(v_texto_limpio from '\[\s*BOTONES\s*:\s*([^\]]+)\]');
$a$,
    $a$  elsif jsonb_array_length(v_botones_arr) > 0 then
    v_cuerpo := jsonb_build_object($a$,
    $a$    elsif v_cta_url is not null and v_img_url is null and v_doc_url is null and jsonb_array_length(v_botones_arr) = 0
$a$
  ];
  v_ancla text;
  v_n integer;
begin
  select pg_catalog.pg_get_functiondef(v_firma) into v_def;

  if position('v_lista_rows' in v_def) > 0 then
    raise notice 'El despacho ya soporta listas interactivas; no se cambia nada.';
    return;
  end if;

  foreach v_ancla in array v_anclas loop
    v_n := (length(v_def) - length(replace(v_def, v_ancla, ''))) / greatest(length(v_ancla), 1);
    if v_n <> 1 then
      raise exception 'Ancla encontrada % veces (se esperaba 1): %', v_n, left(v_ancla, 80);
    end if;
  end loop;

  -- 1) Variables
  v_def := replace(v_def, v_anclas[1], v_anclas[1] || $a$  v_lista_raw text;
  v_lista_partes text[];
  v_lista_rows jsonb := '[]'::jsonb;
  v_lista_boton text := 'Ver opciones';
  v_lista_item text;
  v_lista_id text;
  v_lista_tit text;
  v_lista_desc text;
  v_lista_idx integer;
$a$);

  -- 2) Extraer `[LISTA: ...]` del texto (antes de los botones)
  v_def := replace(v_def, v_anclas[2], $a$  -- 0. Lista interactiva `[LISTA: Botón | id=Título~Descripción | ...]` (ej. selector de fechas)
  v_lista_raw := substring(v_texto_limpio from '\[\s*LISTA\s*:\s*([^\]]+)\]');
  if v_lista_raw is not null and btrim(v_lista_raw) <> '' then
    v_texto_limpio := btrim(regexp_replace(v_texto_limpio, '\[\s*LISTA\s*:\s*[^\]]+\]', '', 'gi'));
    v_lista_partes := string_to_array(v_lista_raw, '|');
    v_lista_boton := left(coalesce(nullif(btrim(v_lista_partes[1]), ''), 'Ver opciones'), 20);
    for v_lista_idx in 2 .. coalesce(array_length(v_lista_partes, 1), 1) loop
      v_lista_item := btrim(coalesce(v_lista_partes[v_lista_idx], ''));
      continue when v_lista_item = '' or jsonb_array_length(v_lista_rows) >= 10;
      if position('=' in v_lista_item) > 0 then
        v_lista_id := btrim(split_part(v_lista_item, '=', 1));
        v_lista_tit := btrim(substring(v_lista_item from position('=' in v_lista_item) + 1));
      else
        v_lista_id := 'opt_' || v_lista_idx::text;
        v_lista_tit := v_lista_item;
      end if;
      v_lista_desc := nullif(btrim(split_part(v_lista_tit, '~', 2)), '');
      v_lista_tit := btrim(split_part(v_lista_tit, '~', 1));
      continue when v_lista_tit = '';
      v_lista_rows := v_lista_rows || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'id', left(coalesce(nullif(v_lista_id, ''), 'opt_' || v_lista_idx::text), 200),
        'title', left(v_lista_tit, 24),
        'description', left(v_lista_desc, 72)
      )));
    end loop;
  end if;

$a$ || v_anclas[2]);

  -- 3) Armar el mensaje interactivo de lista (antes de los botones)
  v_def := replace(v_def, v_anclas[3], $a$  elsif jsonb_array_length(v_lista_rows) > 0 then
    v_cuerpo := jsonb_build_object(
      'from', v_emisor,
      'to', v_destino_e164,
      'type', 'interactive',
      'interactive', jsonb_build_object(
        'type', 'list',
        'body', jsonb_build_object(
          'text', left(coalesce(nullif(v_texto_limpio, ''), 'Elija una opción:'), 1020)
        ),
        'action', jsonb_build_object(
          'button', v_lista_boton,
          'sections', jsonb_build_array(
            jsonb_build_object('title', 'Opciones', 'rows', v_lista_rows)
          )
        )
      )
    );
$a$ || v_anclas[3]);

  -- 4) Si WhatsApp rechaza la lista: enviar el texto con las opciones en viñetas
  v_def := replace(v_def, v_anclas[4], $a$    elsif jsonb_array_length(v_lista_rows) > 0 and v_img_url is null and v_doc_url is null
          and (v_status is null or v_status < 200 or v_status >= 300) then
      v_cuerpo := jsonb_build_object(
        'from', v_emisor,
        'to', v_destino_e164,
        'type', 'text',
        'text', jsonb_build_object(
          'body', left(
            coalesce(nullif(v_texto_limpio, ''), 'Elija una opción:') || E'\n\n' ||
            coalesce((select string_agg('• ' || (r->>'title'), E'\n') from jsonb_array_elements(v_lista_rows) r), ''),
            4000
          ),
          'preview_url', false
        )
      );
      select h.status, h.content
      into v_status, v_content
      from extensions.http((
        'POST',
        'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
        array[extensions.http_header('X-API-Key', v_api_key)],
        'application/json',
        v_cuerpo::text
      )::extensions.http_request) as h;
$a$ || v_anclas[4]);

  execute v_def;
end;
$do$;

notify pgrst, 'reload schema';
