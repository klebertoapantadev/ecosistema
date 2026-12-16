-- ============================================================================
-- Migración: Limpieza estricta de captions WhatsApp y extracción limpia de
-- nombre de producto para `buttonId` (`sel_prod::` / `info_prod::`)
-- Fecha: 2026-12-16
-- Descripción:
--   1. Crea `com_fn_interno_limpiar_texto_whatsapp(p_texto)` para eliminar
--      saltos de línea/espacios iniciales y finales (`\nBouquet... \n\n`) y
--      colapsar 3+ saltos en `\n\n`.
--   2. Crea `com_fn_interno_extraer_nombre_producto_boton(p_alt, p_caption)`
--      para priorizar el texto `![Nombre](url)` cuando no es genérico, y en su
--      defecto extraer únicamente la primera línea antes de `,` o `$` (sin
--      meter la descripción ni cortar palabras a la mitad).
--   3. Parchea `com_fn_interno_despachar_whatsapp_ycloud_linea` (verificando
--      cada ancla antes de ejecutar) para usar ambas funciones, limpiar el
--      `body.text` de las tarjetas interactivas, soportar `/categoria/` en
--      `v_texto_cierre`, y proteger también el branch de 1 sola imagen cuando es
--      `/entrega-inmediata/`.
-- ============================================================================

create or replace function comun_comercio.com_fn_interno_limpiar_texto_whatsapp(
  p_texto text
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_res text := coalesce(p_texto, '');
begin
  v_res := replace(v_res, E'\r\n', E'\n');
  v_res := replace(v_res, E'\r', E'\n');
  v_res := regexp_replace(v_res, E'[ \t]+\n', E'\n', 'g');
  v_res := regexp_replace(v_res, E'\n{3,}', E'\n\n', 'g');
  v_res := btrim(v_res, E' \t\r\n');
  return v_res;
end;
$$;

revoke all on function comun_comercio.com_fn_interno_limpiar_texto_whatsapp(text) from public;
grant execute on function comun_comercio.com_fn_interno_limpiar_texto_whatsapp(text) to service_role;


create or replace function comun_comercio.com_fn_interno_extraer_nombre_producto_boton(
  p_alt text,
  p_caption text
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_alt text := '';
  v_cap text := '';
  v_linea text := '';
  v_base text := '';
  v_antes_coma text := '';
  v_cand text := '';
  v_corte text := '';
  v_idx_espacio integer := 0;
begin
  v_alt := btrim(regexp_replace(coalesce(p_alt, ''), '\*', '', 'g'), E' \t\r\n');
  v_alt := regexp_replace(v_alt, '\s+', ' ', 'g');
  v_alt := btrim(regexp_replace(v_alt, '[*,—–\-:;\s]+$', '', 'g'), E' \t\r\n');

  if char_length(v_alt) between 2 and 80
     and lower(v_alt) !~ '^(foto|fotograf[ií]a(\s+adjunta)?|imagen|img|producto|arreglo(\s+floral)?|opci[oó]n|muestra|cat[aá]logo)$' then
    v_cand := v_alt;
  end if;

  if v_cand = '' then
    v_cap := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(p_caption);
    v_linea := split_part(v_cap, E'\n', 1);
    if btrim(v_linea) = '' then
      v_linea := v_cap;
    end if;
    v_base := split_part(v_linea, '$', 1);
    v_base := regexp_replace(v_base, '\*', '', 'g');
    v_base := regexp_replace(v_base, '[\r\n]+', ' ', 'g');
    v_base := btrim(v_base, E' \t\r\n');

    if position(',' in v_base) > 0 then
      v_antes_coma := btrim(split_part(v_base, ',', 1), E' \t\r\n');
      if char_length(v_antes_coma) >= 3 then
        v_base := v_antes_coma;
      end if;
    end if;

    v_cand := regexp_replace(v_base, '^[\s•\-–—*]+', '', 'g');
    v_cand := regexp_replace(v_cand, '[*,—–\-:;\s]+$', '', 'g');
    v_cand := btrim(v_cand, E' \t\r\n');
  end if;

  if char_length(v_cand) > 75 then
    v_corte := left(v_cand, 75);
    v_idx_espacio := char_length(v_corte) - position(' ' in reverse(v_corte)) + 1;
    if v_idx_espacio > 35 and v_idx_espacio < char_length(v_corte) then
      v_cand := btrim(left(v_corte, v_idx_espacio - 1), E' \t\r\n,;:—–-');
    else
      v_cand := btrim(v_corte, E' \t\r\n,;:—–-');
    end if;
  end if;

  return coalesce(nullif(v_cand, ''), 'Arreglo Floral');
end;
$$;

revoke all on function comun_comercio.com_fn_interno_extraer_nombre_producto_boton(text, text) from public;
grant execute on function comun_comercio.com_fn_interno_extraer_nombre_producto_boton(text, text) to service_role;


do $$
declare
  v_oid oid;
  v_def text;

  v_decl_old text := '  v_imgs_encontradas text[];';
  v_decl_new text := '  v_alts_encontrados text[];
  v_imgs_encontradas text[];';

  v_match_old text := '    select coalesce(array_agg(m[1]), array[]::text[])
    into v_imgs_encontradas
    from regexp_matches(v_texto_limpio, ''!\s*\[[^\]]*\]\s*\(\s*(https?://[^)\s]+)\s*\)'', ''g'') as m;';
  v_match_new text := '    select
      coalesce(array_agg(m[1]), array[]::text[]),
      coalesce(array_agg(m[2]), array[]::text[])
    into v_alts_encontrados, v_imgs_encontradas
    from regexp_matches(v_texto_limpio, ''!\s*\[([^\]]*)\]\s*\(\s*(https?://[^)\s]+)\s*\)'', ''g'') as m;';

  v_intro_old text := '      v_texto_intro := btrim(regexp_replace(v_texto_intro, ''^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$'', '''', ''g''));';
  v_intro_new text := '      v_texto_intro := btrim(regexp_replace(v_texto_intro, ''^\s*(\*{0,2}\d+[\.\)\-:]?\*{0,2}|[•\-])\s*$'', '''', ''g''));
      v_texto_intro := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(v_texto_intro);';

  v_cap_multi_old text := '        v_caption_parte := btrim(regexp_replace(v_caption_parte, ''(\r?\n){3,}'', E''\n\n'', ''g''));';
  v_cap_multi_new text := '        v_caption_parte := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(v_caption_parte);';

  v_cap_multi_p1_old text := '          v_caption_parte := btrim(array_to_string(v_parrafos, E''\n\n''));';
  v_cap_multi_p1_new text := '          v_caption_parte := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(array_to_string(v_parrafos, E''\n\n''));';

  v_cap_multi_p2_old text := '          v_caption_parte := btrim(array_to_string(v_lineas, E''\n''));';
  v_cap_multi_p2_new text := '          v_caption_parte := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(array_to_string(v_lineas, E''\n''));';

  v_prod_multi_old text := '          v_prod_nombre := btrim(regexp_replace(
            regexp_replace(split_part(v_caption_parte, ''$'', 1), ''[\r\n]+'', '' '', ''g''),
            ''[*,—–\-:;\s]+$'', '''', ''g''
          ));
          v_prod_nombre := btrim(regexp_replace(v_prod_nombre, ''\*'', '''', ''g''));
          v_prod_nombre := left(coalesce(nullif(v_prod_nombre, ''''), ''Arreglo Floral''), 110);';
  v_prod_multi_new text := '          v_prod_nombre := comun_comercio.com_fn_interno_extraer_nombre_producto_boton(v_alts_encontrados[v_idx], v_caption_parte);';

  v_body_multi_old text := '                    nullif(
                      btrim(regexp_replace(
                        regexp_replace(
                          v_caption_parte,
                          ''(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?'',
                          '''',
                          ''gi''
                        ),
                        ''[,;:\-—–\.\s]+$'', '''', ''g''
                      )),
                      ''''
                    ),';
  v_body_multi_new text := '                    nullif(
                      comun_comercio.com_fn_interno_limpiar_texto_whatsapp(
                        regexp_replace(
                          regexp_replace(
                            regexp_replace(
                              v_caption_parte,
                              ''(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?'',
                              '''',
                              ''gi''
                            ),
                            ''[,;:\-—–\.\s]+$'', '''', ''g''
                          ),
                          '' {2,}'', '' '', ''g''
                        )
                      ),
                      ''''
                    ),';

  v_log_cap_multi_old text := '''caption'', nullif(left(btrim(v_caption_parte), 260), ''''),';
  v_log_cap_multi_new text := '''caption'', nullif(left(comun_comercio.com_fn_interno_limpiar_texto_whatsapp(v_caption_parte), 260), ''''),';

  v_cierre_regex_old text := 'and v_texto_cierre ~* ''(tinkay\.net|tinkay-web\.vercel\.app)/\?buscar=''';
  v_cierre_regex_new text := 'and v_texto_cierre ~* ''(tinkay\.net|tinkay-web\.vercel\.app)/(\?buscar=|categoria/)''';

  v_limpio_doc_old text := '  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, ''📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)'', '''', ''g''));';
  v_limpio_doc_new text := '  v_texto_limpio := btrim(regexp_replace(v_texto_limpio, ''📄\s*\[[^\]]+\]\(\s*https?://[^)]+\)'', '''', ''g''));
  v_texto_limpio := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(v_texto_limpio);';

  v_limpio_p1_old text := '      v_texto_limpio := btrim(array_to_string(v_parrafos, E''\n\n''));';
  v_limpio_p1_new text := '      v_texto_limpio := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(array_to_string(v_parrafos, E''\n\n''));';

  v_limpio_p2_old text := '      v_texto_limpio := btrim(array_to_string(v_lineas, E''\n''));';
  v_limpio_p2_new text := '      v_texto_limpio := comun_comercio.com_fn_interno_limpiar_texto_whatsapp(array_to_string(v_lineas, E''\n''));';

  v_prod_single_old text := '        v_prod_nombre := btrim(regexp_replace(
          regexp_replace(split_part(v_texto_limpio, ''$'', 1), ''[\r\n]+'', '' '', ''g''),
          ''[*,—–\-:;\s]+$'', '''', ''g''
        ));
        v_prod_nombre := btrim(regexp_replace(v_prod_nombre, ''\*'', '''', ''g''));
        v_prod_nombre := left(coalesce(nullif(v_prod_nombre, ''''), ''Arreglo Floral''), 110);';
  v_prod_single_new text := '        v_prod_nombre := comun_comercio.com_fn_interno_extraer_nombre_producto_boton(v_alts_encontrados[1], v_texto_limpio);';

  v_inm_single_old text := '        v_img_variante := null;
        begin
          select nullif(btrim(coalesce(v.var_detalle_variante->>''portada_url'', '''')), '''')
          into v_img_variante';
  v_inm_single_new text := '        v_img_variante := null;
        if coalesce(v_img_url, '''') !~* ''/entrega-inmediata/'' then
        begin
          select nullif(btrim(coalesce(v.var_detalle_variante->>''portada_url'', '''')), '''')
          into v_img_variante';

  v_inm_single_end_old text := '        if v_img_variante is not null then
          v_img_url := v_img_variante;
        end if;

        v_cuerpo := jsonb_build_object(';
  v_inm_single_end_new text := '        if v_img_variante is not null then
          v_img_url := v_img_variante;
        end if;
        end if;

        v_cuerpo := jsonb_build_object(';

  v_body_single_old text := '                  nullif(
                    btrim(regexp_replace(
                      regexp_replace(
                        v_texto_limpio,
                        ''(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?'',
                        '''',
                        ''gi''
                      ),
                      ''[,;:\-—–\.\s]+$'', '''', ''g''
                    )),
                    ''''
                  ),';
  v_body_single_new text := '                  nullif(
                    comun_comercio.com_fn_interno_limpiar_texto_whatsapp(
                      regexp_replace(
                        regexp_replace(
                          regexp_replace(
                            v_texto_limpio,
                            ''(?:,\s*|\s*[-—–:]\s*|\s+(?:a|por|en)\s+|\s+)?\$\s*\d+(?:[.,]\d{1,2})?(?:\s*USD)?\.?'',
                            '''',
                            ''gi''
                          ),
                          ''[,;:\-—–\.\s]+$'', '''', ''g''
                        ),
                        '' {2,}'', '' '', ''g''
                      )
                    ),
                    ''''
                  ),';

  v_log_cap_single_old text := '''caption'', nullif(left(btrim(v_texto_limpio), 260), ''''),';
  v_log_cap_single_new text := '''caption'', nullif(left(comun_comercio.com_fn_interno_limpiar_texto_whatsapp(v_texto_limpio), 260), ''''),';
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'comun_comercio'
    and p.proname = 'com_fn_interno_despachar_whatsapp_ycloud_linea'
  limit 1;

  if v_oid is null then
    raise exception 'No existe com_fn_interno_despachar_whatsapp_ycloud_linea';
  end if;

  v_def := pg_get_functiondef(v_oid);

  if position('com_fn_interno_extraer_nombre_producto_boton' in v_def) = 0 then
    if position(v_decl_old in v_def) = 0
       or position(v_match_old in v_def) = 0
       or position(v_intro_old in v_def) = 0
       or position(v_cap_multi_old in v_def) = 0
       or position(v_prod_multi_old in v_def) = 0
       or position(v_body_multi_old in v_def) = 0
       or position(v_log_cap_multi_old in v_def) = 0
       or position(v_cierre_regex_old in v_def) = 0
       or position(v_limpio_doc_old in v_def) = 0
       or position(v_prod_single_old in v_def) = 0
       or position(v_inm_single_old in v_def) = 0
       or position(v_inm_single_end_old in v_def) = 0
       or position(v_body_single_old in v_def) = 0
       or position(v_log_cap_single_old in v_def) = 0 then
      raise exception 'Ancla esperada no encontrada en com_fn_interno_despachar_whatsapp_ycloud_linea';
    end if;

    v_def := replace(v_def, v_decl_old, v_decl_new);
    v_def := replace(v_def, v_match_old, v_match_new);
    v_def := replace(v_def, v_intro_old, v_intro_new);
    v_def := replace(v_def, v_cap_multi_old, v_cap_multi_new);
    v_def := replace(v_def, v_cap_multi_p1_old, v_cap_multi_p1_new);
    v_def := replace(v_def, v_cap_multi_p2_old, v_cap_multi_p2_new);
    v_def := replace(v_def, v_prod_multi_old, v_prod_multi_new);
    v_def := replace(v_def, v_body_multi_old, v_body_multi_new);
    v_def := replace(v_def, v_log_cap_multi_old, v_log_cap_multi_new);
    v_def := replace(v_def, v_cierre_regex_old, v_cierre_regex_new);
    v_def := replace(v_def, v_limpio_doc_old, v_limpio_doc_new);
    v_def := replace(v_def, v_limpio_p1_old, v_limpio_p1_new);
    v_def := replace(v_def, v_limpio_p2_old, v_limpio_p2_new);
    v_def := replace(v_def, v_prod_single_old, v_prod_single_new);
    v_def := replace(v_def, v_inm_single_old, v_inm_single_new);
    v_def := replace(v_def, v_inm_single_end_old, v_inm_single_end_new);
    v_def := replace(v_def, v_body_single_old, v_body_single_new);
    v_def := replace(v_def, v_log_cap_single_old, v_log_cap_single_new);

    execute v_def;
  end if;
end;
$$;
