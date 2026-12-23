-- =====================================================================================
-- Carolina es el único vendedor del chat (21-dic-2026, chat b9d9b8b8)
--
-- Problema: al pasar el chat al equipo, el modelo escribió
--   "Con gusto, le comunico ahora mismo con una de nuestras asesoras… *Asesora:* El cliente desea…"
-- y TODO llegó al cliente por WhatsApp (la nota para el equipo y la frase de traspaso).
--
-- Cambios en com_fn_omnicanal_responder_whatsapp_con_aria y com_fn_omnicanal_responder_meta_con_aria
-- (parche sobre la función vigente, sin reescribirla):
--  1) Toda nota para el equipo ("*Asesora:* …", "Asesor: …", "Para el equipo: …", "[NOTA_INTERNA: …]")
--     se retira del mensaje y se guarda como nota interna del chat (📋). Si hay nota, el chat se
--     marca para atención humana.
--  2) Si la respuesta pasa el chat al equipo, la frase de traspaso ("le comunico con una asesora",
--     "le transfiero", "una asesora le escribirá"…) se reemplaza por la voz de un único vendedor:
--       09:00–18:00  "Permítame revisarlo con mis compañeros del taller y en unos minutos le confirmo."
--       antes 09:00  "… le confirmo más tarde, a partir de las 9:00 am."
--       desde 18:00  "… le confirmo mañana a primera hora."
-- Se puede ejecutar más de una vez (si ya está aplicado, no hace nada).
-- Corrección 22-dic-2026: la variable de hora se llama v_hora_coordinar (v_hora_ec ya existía en la
-- función de WhatsApp y la primera versión fallaba con "duplicate declaration").
-- =====================================================================================

do $do$
declare
  v_firmas text[] := array[
    'comun_comercio.com_fn_omnicanal_responder_whatsapp_con_aria(text, uuid, text, text, text)',
    'comun_comercio.com_fn_omnicanal_responder_meta_con_aria'
  ];
  v_firma text;
  v_oid oid;
  v_def text;
  v_ancla_decl constant text := $a$  v_resumen_asesora_interno text := null;$a$;
  v_ancla_escala constant text := $a$  v_escala := ($a$;
  v_ancla_tag constant text := $a$  v_respuesta := btrim(regexp_replace(v_respuesta, '\[(?:ESCALAR_HUMANO|SIN_RESPUESTA_HUMANO(?:\s*:[^\]]*)?)\]', '', 'gi'));$a$;
  v_ancla text;
  v_n int;
begin
  foreach v_firma in array v_firmas loop
    if position('(' in v_firma) > 0 then
      v_oid := to_regprocedure(v_firma);
    else
      select p.oid into v_oid
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'comun_comercio' and p.proname = split_part(v_firma, '.', 2)
       order by p.oid desc limit 1;
    end if;
    if v_oid is null then
      raise notice 'No existe %, se omite.', v_firma;
      continue;
    end if;

    select pg_catalog.pg_get_functiondef(v_oid) into v_def;
    if position('v_nota_equipo_modelo' in v_def) > 0 then
      raise notice '% ya tenía el parche, se omite.', v_firma;
      continue;
    end if;

    foreach v_ancla in array array[v_ancla_decl, v_ancla_escala, v_ancla_tag] loop
      v_n := (length(v_def) - length(replace(v_def, v_ancla, ''))) / greatest(length(v_ancla), 1);
      if v_n <> 1 then
        raise exception 'Ancla no encontrada (o repetida: %) en %: %', v_n, v_firma, v_ancla;
      end if;
    end loop;

    -- Variables nuevas
    v_def := replace(v_def, v_ancla_decl, v_ancla_decl || $a$
  v_nota_equipo_modelo text := null;
  v_nota_tmp text := null;
  v_frase_coordinar text := null;
  v_hora_coordinar time := null;$a$);

    -- 1) Notas para el equipo: fuera del mensaje al cliente
    v_def := replace(v_def, v_ancla_escala, $a$  -- Notas para el equipo que escriba el modelo ("*Asesora:* …", "[NOTA_INTERNA: …]"): NUNCA al cliente.
  v_nota_equipo_modelo := nullif(btrim(coalesce(substring(v_respuesta from '(?i)\[NOTA_INTERNA\s*:\s*([^\]]+)\]'), '')), '');
  v_respuesta := regexp_replace(v_respuesta, '(?i)\[NOTA_INTERNA\s*:[^\]]*\]', '', 'g');
  v_nota_tmp := nullif(btrim(coalesce(substring(v_respuesta from '(?i)(?:^|\n)[ \t]*[*_]*[ \t]*(?:para[ \t]+(?:la[ \t]+asesora|el[ \t]+asesor|el[ \t]+equipo)|asesora|asesor|equipo)[ \t]*[*_]*[ \t]*:[ \t]*[*_]*[ \t]*(.+)$'), '')), '');
  if v_nota_tmp is not null then
    v_respuesta := btrim(regexp_replace(v_respuesta, '(?i)(?:^|\n)[ \t]*[*_]*[ \t]*(?:para[ \t]+(?:la[ \t]+asesora|el[ \t]+asesor|el[ \t]+equipo)|asesora|asesor|equipo)[ \t]*[*_]*[ \t]*:.*$', ''));
    v_nota_equipo_modelo := concat_ws(' · ', v_nota_equipo_modelo, v_nota_tmp);
  end if;
  if v_nota_equipo_modelo is not null then
    v_resumen_asesora_interno := concat_ws(' · ', v_resumen_asesora_interno, v_nota_equipo_modelo);
  end if;

$a$ || v_ancla_escala);

    -- 2) Frase de traspaso → voz de un único vendedor que coordina con el taller
    v_def := replace(v_def, v_ancla_tag, v_ancla_tag || $a$

  v_escala := v_escala or (v_nota_equipo_modelo is not null);
  if v_escala and v_respuesta <> '' then
    v_hora_coordinar := (now() at time zone 'America/Guayaquil')::time;
    v_frase_coordinar := case
      when v_hora_coordinar < time '09:00' then 'Permítame coordinarlo con mis compañeros del taller; le confirmo más tarde, a partir de las 9:00 am.'
      when v_hora_coordinar >= time '18:00' then 'Permítame coordinarlo con mis compañeros del taller; le confirmo mañana a primera hora.'
      else 'Permítame revisarlo con mis compañeros del taller y en unos minutos le confirmo.'
    end;
    v_respuesta := regexp_replace(
      v_respuesta,
      '(?i)[^.!?\n]*(?:comunico\s+(?:ahora\s+mismo\s+)?con|pase\s+inmediato\s+con|transfer(?:ir|irle|irte|irlo|ido|imos)\s+(?:con|a)|le\s+paso\s+con|lo\s+paso\s+con|una?\s+de\s+nuestr[oa]s\s+asesor|asesora?\s+humana?|una\s+asesora\s+(?:le|lo|la|se|revisar)|un\s+asesor\s+(?:le|lo|la|se|revisar))[^.!?\n]*[.!?]*[ \t]*(?:🌿|🌸|😊|🙏|💐|✨)*',
      v_frase_coordinar,
      'g'
    );
    v_respuesta := btrim(regexp_replace(v_respuesta, '(\r?\n){3,}', E'\n\n', 'g'), E' \t\r\n');
  end if;$a$);

    execute v_def;
    raise notice 'Parche aplicado en %.', v_firma;
  end loop;
end
$do$;

-- Verificación: debe devolver true en las dos funciones que existan.
select p.proname, position('v_nota_equipo_modelo' in pg_get_functiondef(p.oid)) > 0 as parche_notas_y_traspaso
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'comun_comercio'
   and p.proname in ('com_fn_omnicanal_responder_whatsapp_con_aria', 'com_fn_omnicanal_responder_meta_con_aria');
