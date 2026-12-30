-- ==============================================================================
-- COMENTARIOS DE FACEBOOK / INSTAGRAM (Tinkay): 🌹, WhatsApp y preguntas frecuentes
-- Objetivo en redes: llevar a la web, al WhatsApp de la tienda o que nos dejen su número.
--   1. Plantillas de Tinkay: 🌿 → 🌹; la respuesta pública invita al WhatsApp y a enviar el
--      número por mensaje (no se pide el número en público); el mensaje privado lo pide.
--   2. Preguntas frecuentes con las RESPUESTAS RÁPIDAS del panel: si el comentario coincide con
--      las «preguntas del cliente» de una respuesta rápida (mismo criterio que usa Carolina en
--      WhatsApp, buscarPreguntaFrecuenteCliente), se responde con ese texto aprobado. Así el
--      equipo edita la respuesta en un solo lugar. Se agregan /direcciontienda y /catalogoweb a
--      la categoría «Preguntas frecuentes» (no se recrean si el equipo las borra).
--      Respaldo sin respuesta rápida: textos fijos de ubicación, formas de pago y catálogo.
--   3. Saludo con nombre real: «marisolsanchezpisco» → «Marisol»; sin nombre claro → «¡Hola!».
--   4. Nuevos marcadores {{whatsapp}} y {{direccion}} (configurables en ari_detalle_aria:
--      meta_comentarios_whatsapp, meta_comentarios_direccion, meta_comentarios_respuesta_ubicacion,
--      meta_comentarios_respuesta_pagos, meta_comentarios_respuesta_catalogo).
-- Resto de com_fn_interno_procesar_comentarios_meta idéntico a 20261127000001.
-- ==============================================================================

update comun_configuracion.cfg_aria
   set ari_detalle_aria = coalesce(ari_detalle_aria, '{}'::jsonb) || jsonb_build_object(
         'meta_comentarios_respuesta_corta',
           '¡Hola {{nombre}}! 🌹 Mira modelos y precios y pide en línea 👉 {{url_tienda}} · Escríbenos al WhatsApp {{whatsapp}} o envíanos tu número por mensaje y te contactamos.',
         'meta_comentarios_plantilla_dm',
           '¡Hola {{nombre}}! 🌹 Gracias por escribirnos. Aquí tienes nuestro catálogo con precios y entregas en Quito: {{url_tienda}} ¿Nos dejas tu número de WhatsApp para contactarte? También puedes escribirnos directo: {{whatsapp}}',
         'meta_comentarios_whatsapp', 'https://wa.me/593992922343',
         'meta_comentarios_direccion', 'Av. De los Granados E14-619, frente a Medicity (Quito)'
       ),
       ari_actualizado_en = now()
 where ari_negocio = 'tinkay';

-- Nombre para saludar en una respuesta de redes. Facebook trae nombre y apellidos («Ana Luisa
-- Vega» → «Ana»); Instagram trae el usuario («marisolsanchezpisco» → «Marisol», buscando el
-- nombre más largo de la lista al inicio del usuario). Si no hay un nombre claro devuelve ''
-- y la respuesta queda «¡Hola! 🌹». No usa IA: es inmediato y nunca inventa un nombre.
create or replace function comun_comercio.com_fn_nombre_para_saludo(p_nombre text)
returns text
language plpgsql
immutable
set search_path = ''
as $fn$
declare
  v_nombres text[] := array['Abigail','Adela','Adolfo','Adrián','Adriana','Agustín','Aida','Alan','Alba','Alberto','Alejandra','Alejandro','Alex','Alexandra','Alexis','Alfonso','Alfredo','Alicia','Alison','Álvaro','Amanda','Amparo','Ana','Anabel','Andrea','Andrés','Ángela','Angélica','Ángel','Anita','Antonella','Antonia','Antonio','Ariana','Ariel','Armando','Arturo','Aurora','Beatriz','Belén','Benjamín','Bernardo','Blanca','Brenda','Bryan','Camila','Camilo','Carla','Carlos','Carmen','Carolina','Catalina','Cecilia','Celia','César','Christian','Cinthia','Clara','Claudia','Concepción','Consuelo','Cristian','Cristina','Cristóbal','Daniel','Daniela','Danilo','David','Débora','Denisse','Diana','Diego','Dolores','Domenica','Doménica','Dora','Edgar','Eduardo','Elena','Elisa','Elizabeth','Eloísa','Elsa','Emilia','Emilio','Enrique','Erika','Ernesto','Esperanza','Estefanía','Esteban','Estela','Ester','Eugenia','Eva','Evelyn','Fabián','Fabiola','Fanny','Fátima','Federico','Felipe','Fernanda','Fernando','Francisca','Francisco','Gabriel','Gabriela','Galo','Genesis','Gerardo','Germán','Gina','Gisela','Glenda','Gonzalo','Graciela','Guadalupe','Guillermo','Gustavo','Héctor','Hernán','Hilda','Hugo','Ignacio','Inés','Irene','Iris','Isabel','Isabela','Isaac','Ismael','Iván','Ivonne','Jacqueline','Jaime','Janeth','Javier','Jazmín','Jéssica','Jhon','Jimena','Joaquín','Johanna','Jorge','José','Josefina','Josué','Juan','Juana','Julia','Julián','Juliana','Julio','Karen','Karina','Karla','Katherine','Kevin','Laura','Leonardo','Leticia','Liliana','Lilian','Lisbeth','Lorena','Lourdes','Lucía','Luciana','Lucy','Luis','Luisa','Magdalena','Manuel','Manuela','Marcela','Marcelo','Marco','Marcos','Margarita','María','Mariana','Maribel','Marina','Mario','Marisol','Marlene','Marta','Martha','Martín','Mateo','Matías','Mauricio','Mayra','Melissa','Mercedes','Micaela','Miguel','Milena','Miriam','Mirian','Mónica','Myriam','Natalia','Nathaly','Nelly','Nicolás','Nicole','Noemí','Norma','Olga','Óscar','Pablo','Paola','Patricia','Patricio','Paúl','Paula','Paulina','Pedro','Priscila','Rafael','Ramiro','Ramón','Raquel','Raúl','Rebeca','Ricardo','Roberto','Rocío','Rodrigo','Rolando','Romina','Rosario','Rubén','Ruth','Samanta','Samuel','Sandra','Santiago','Sara','Sebastián','Sergio','Silvia','Simón','Sofía','Sonia','Susana','Tamara','Tatiana','Teresa','Tomás','Valentina','Valeria','Vanessa','Verónica','Víctor','Victoria','Viviana','Wilson','Ximena','Xavier','Yadira','Yolanda','Zoila'];
  -- Palabras que también son nombres pero en una floristería suelen ser parte de una cuenta
  -- («rosaseternas», «florecitas»): solo cuentan si el usuario es exactamente esa palabra.
  v_ambiguos text[] := array['rosa','flor','sol','luz','mar','paz','cielo','perla','estrella','gloria','dulce'];
  v_no_nombres text[] := array['floristeria','distribuidora','tienda','comercial','grupo','eventos','decoraciones','importadora','empresa'];
  v_crudo text := btrim(regexp_replace(coalesce(p_nombre, ''), '^@+', ''));
  v_tok text;
  v_norm text;
  v_seg text;
  v_n text;
  v_nn text;
  v_mejor text := '';
  v_mejor_norm text := '';
begin
  if v_crudo = '' then
    return '';
  end if;

  -- Nombre con espacios (Facebook): primera palabra si son solo letras
  if v_crudo ~ '\s' then
    v_tok := split_part(v_crudo, ' ', 1);
    if v_tok !~ '^[A-Za-zÁÉÍÓÚÑáéíóúñÜü]{2,15}$' then
      return '';
    end if;
    v_norm := translate(lower(v_tok), 'áéíóúüñ', 'aeiouun');
    if v_norm = any(v_no_nombres) then
      return '';
    end if;
    foreach v_n in array v_nombres loop
      if translate(lower(v_n), 'áéíóúüñ', 'aeiouun') = v_norm then
        return v_n;
      end if;
    end loop;
    return upper(left(v_tok, 1)) || lower(substr(v_tok, 2));
  end if;

  -- Usuario sin espacios (Instagram): primer tramo de letras y el nombre más largo al inicio
  v_seg := split_part(btrim(regexp_replace(translate(lower(v_crudo), 'áéíóúüñ', 'aeiouun'), '[^a-z]+', ' ', 'g')), ' ', 1);
  if v_seg = '' then
    return '';
  end if;
  foreach v_n in array v_nombres loop
    v_nn := translate(lower(v_n), 'áéíóúüñ', 'aeiouun');
    if length(v_nn) > length(v_mejor_norm) and left(v_seg, length(v_nn)) = v_nn then
      v_mejor := v_n;
      v_mejor_norm := v_nn;
    end if;
  end loop;
  if v_mejor = '' and v_seg = any(v_ambiguos) then
    return upper(left(v_seg, 1)) || substr(v_seg, 2);
  end if;
  return v_mejor;
end;
$fn$;

grant execute on function comun_comercio.com_fn_nombre_para_saludo(text) to authenticated, service_role;

-- Palabras clave de un texto para comparar con las preguntas del cliente de una respuesta
-- rápida. Igual que palabrasClavePreguntaFrecuente() en packages/comercio/src/omnicanal.ts.
create or replace function comun_comercio.com_fn_faq_palabras_clave(p_texto text)
returns text[]
language plpgsql
immutable
set search_path = ''
as $fn$
declare
  v_norm text;
  v_p text;
  v_r text;
  v_out text[] := '{}';
  v_vacias text[] := array[
    'de','del','la','el','los','las','un','una','unos','unas','y','o','a','al','en','con',
    'por','para','que','q','se','me','mi','mis','su','sus','lo','le','les','es','son','esta',
    'este','eso','hola','buenas','buenos','buen','dia','dias','tardes','noches','favor','porfa',
    'porfavor','xfa','gracias','disculpe','disculpa','consulta','pregunta','quisiera','saber',
    'ustedes','usted','uds','ud','si','tambien','ademas','entonces','bueno','ok','oye',
    'senor','senora','senorita','estimado','estimada','como','cual','cuales','cuanto','ahi','aqui'];
begin
  v_norm := translate(lower(coalesce(p_texto, '')), 'áàäâãéèëêíìïîóòöôõúùüûç', 'aaaaaeeeeiiiiooooouuuuc');
  v_norm := btrim(regexp_replace(regexp_replace(v_norm, '[^a-z0-9ñ\s]', ' ', 'g'), '\s+', ' ', 'g'));
  if v_norm = '' then
    return v_out;
  end if;
  foreach v_p in array string_to_array(v_norm, ' ') loop
    continue when v_p = '' or v_p = any(v_vacias);
    v_r := case
      when v_p ~ '^pag(o|os|ar|ue|an|amos|arle|arlo|ando)$' then 'pagar'
      when v_p ~ '^(acept|recib|admit|manej)[a-z0-9ñ]*$' then 'aceptar'
      when v_p ~ '^(tarjetas?|tc|tdc|visa|mastercard)$' then 'tarjeta'
      when v_p ~ '^(transferencias?|transferir|deposito|depositos|depositar)$' then 'transferencia'
      when v_p ~ '^(horarios?|hora|horas|abren|abiertos?|atienden|atencion|cierran)$' then 'horario'
      when v_p ~ '^(ubicad[oa]s?|ubicacion|direccion|local|tienda|quedan|encuentran)$' then 'ubicacion'
      when v_p ~ '^(puedo|podria|puede|pueden|podemos|posible)$' then 'poder'
      when length(v_p) > 4 and right(v_p, 1) = 's' then left(v_p, -1)
      else v_p
    end;
    if not (v_r = any(v_out)) then
      v_out := v_out || v_r;
    end if;
  end loop;
  return v_out;
end;
$fn$;

grant execute on function comun_comercio.com_fn_faq_palabras_clave(text) to authenticated, service_role;

-- Preguntas frecuentes de redes que faltaban (el equipo puede editarlas o borrarlas)
insert into comun_agentes.agc_respuesta_rapida (rrp_negocio, rrp_atajo, rrp_titulo, rrp_categoria, rrp_contenido, rrp_detalle_respuesta)
select 'tinkay', s.atajo, s.titulo, 'Preguntas frecuentes', s.contenido, jsonb_build_object('preguntas_cliente', s.preguntas)
  from (values
    (
      '/direcciontienda',
      '¿Dónde están ubicados?',
      'Estamos en Av. De los Granados E14-619, frente a Medicity (Quito). Hacemos entregas a domicilio en Quito 🚚',
      '["¿Dónde están ubicados?", "¿Cuál es su dirección?", "¿Dónde queda la tienda?", "¿Tienen local físico?", "¿Dónde se encuentran?"]'::jsonb
    ),
    (
      '/catalogoweb',
      '¿Tienen catálogo?',
      'Aquí puede ver todos nuestros arreglos con precios actualizados y pedir en línea: https://www.tinkay.net 🌹',
      '["¿Tienen catálogo?", "¿Me pasa el catálogo?", "¿Qué modelos tienen?", "¿Cuáles son los precios?", "¿Precios?"]'::jsonb
    )
  ) as s(atajo, titulo, contenido, preguntas)
 where not exists (
   select 1 from comun_agentes.agc_respuesta_rapida r
    where r.rrp_negocio = 'tinkay' and lower(r.rrp_atajo) = s.atajo
 );

-- «¿Aceptan tarjeta?» es la pregunta más común en redes: se suma a /formasdepago si no está
update comun_agentes.agc_respuesta_rapida
   set rrp_detalle_respuesta = jsonb_set(
         rrp_detalle_respuesta,
         '{preguntas_cliente}',
         (rrp_detalle_respuesta->'preguntas_cliente') || '["¿Aceptan tarjeta?"]'::jsonb
       )
 where rrp_negocio = 'tinkay'
   and lower(rrp_atajo) = '/formasdepago'
   and rrp_eliminado_en is null
   and jsonb_typeof(rrp_detalle_respuesta->'preguntas_cliente') = 'array'
   and not (rrp_detalle_respuesta->'preguntas_cliente' @> '["¿Aceptan tarjeta?"]'::jsonb);

create or replace function comun_comercio.com_fn_interno_procesar_comentarios_meta(
  p_aria comun_configuracion.cfg_aria,
  p_canal text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = extensions, pg_temp
as $$
declare
  v_negocio text := p_aria.ari_negocio;
  v_det jsonb := coalesce(p_aria.ari_detalle_aria, '{}'::jsonb);
  v_habilitado boolean := coalesce((v_det->>'meta_comentarios_habilitado')::boolean, false);
  v_modo text := upper(coalesce(nullif(btrim(v_det->>'meta_comentarios_modo'), ''), 'PALABRAS_CLAVE'));
  v_solo_raiz boolean := coalesce((v_det->>'meta_comentarios_solo_raiz')::boolean, true);
  v_palabras text := coalesce(nullif(btrim(v_det->>'meta_comentarios_palabras_clave'), ''), 'precio, info, catalogo, cuanto, necesito, corona, condolencias, boda, evento, ?');
  v_url_tienda text := regexp_replace(coalesce(nullif(btrim(v_det->>'meta_comentarios_url_tienda'), ''), 'https://www.tinkay.net'), '/+$', '');
  v_tpl_general text := coalesce(nullif(btrim(v_det->>'meta_comentarios_respuesta_corta'), ''), '¡Hola {{nombre}}! 🌹 Mira modelos y precios y pide en línea 👉 {{url_tienda}} · Escríbenos al WhatsApp {{whatsapp}} o envíanos tu número por mensaje y te contactamos.');
  v_whatsapp text := coalesce(nullif(btrim(v_det->>'meta_comentarios_whatsapp'), ''), 'https://wa.me/593992922343');
  v_direccion text := coalesce(nullif(btrim(v_det->>'meta_comentarios_direccion'), ''), 'Av. De los Granados E14-619, frente a Medicity (Quito)');
  v_tpl_ubic text := coalesce(nullif(btrim(v_det->>'meta_comentarios_respuesta_ubicacion'), ''), '¡Hola {{nombre}}! 🌹 Estamos en {{direccion}}. Hacemos entregas a domicilio en Quito. Catálogo 👉 {{url_tienda}} · WhatsApp {{whatsapp}}');
  v_tpl_pagos text := coalesce(nullif(btrim(v_det->>'meta_comentarios_respuesta_pagos'), ''), '¡Hola {{nombre}}! 🌹 Sí, aceptamos tarjeta de crédito y débito (pago seguro en línea), transferencia y DeUna. Pide aquí 👉 {{url_tienda}} o por WhatsApp {{whatsapp}}');
  v_tpl_catalogo text := coalesce(nullif(btrim(v_det->>'meta_comentarios_respuesta_catalogo'), ''), '¡Hola {{nombre}}! 🌹 Este es nuestro catálogo con precios actualizados 👉 {{url_tienda}} · ¿Te ayudamos por WhatsApp? {{whatsapp}}');
  v_tpl_cond text := coalesce(nullif(btrim(v_det->>'meta_comentarios_respuesta_condolencias'), ''), v_tpl_general);
  v_tpl_ev text := coalesce(nullif(btrim(v_det->>'meta_comentarios_respuesta_eventos'), ''), v_tpl_general);
  v_enviar_dm boolean := coalesce((v_det->>'meta_comentarios_enviar_dm')::boolean, false);
  v_tpl_dm text := coalesce(nullif(btrim(v_det->>'meta_comentarios_plantilla_dm'), ''), '');
  v_tpl_dm_cond text := 'Hola {{nombre}}, con todo respeto te compartimos nuestros arreglos de condolencias y entregas prioritarias en Quito: {{url_tienda}}/categoria/condolencias. Si necesitas ayuda personalizada, escríbenos por aquí y una asesora te atenderá de inmediato.';
  v_page_id text := btrim(coalesce(v_det->>'meta_page_id', ''));
  v_ig_id text := btrim(coalesce(v_det->>'meta_ig_account_id', ''));
  v_entry jsonb;
  v_chg jsonb;
  v_field text;
  v_val jsonb;
  v_comm_id text;
  v_post_id text;
  v_parent_id text;
  v_autor_id text;
  v_autor_nombre text;
  v_primer_nombre text;
  v_texto text;
  v_es_subcomentario boolean;
  v_es_condolencias boolean;
  v_es_eventos boolean;
  v_es_ubicacion boolean;
  v_es_pagos boolean;
  v_es_catalogo boolean;
  -- Respuesta rápida que contesta el comentario (preguntas del cliente)
  v_rr record;
  v_preg text;
  v_claves_msg text[];
  v_claves_p text[];
  v_comunes integer;
  v_cobertura numeric;
  v_precision numeric;
  v_cob_min numeric;
  v_puntaje numeric;
  v_mejor_puntaje numeric;
  v_rr_id uuid;
  v_rr_atajo text;
  v_rr_contenido text;
  v_coincide boolean;
  v_regla text;
  v_resp_pub text;
  v_resp_dm text;
  v_tpl_dm_activo text;
  v_estado text;
  v_despacho jsonb;
  v_cmm comun_agentes.agc_comentario_meta;
  v_resultados jsonb := '[]'::jsonb;
begin
  for v_entry in select value from jsonb_array_elements(coalesce(p_payload->'entry', '[]'::jsonb)) loop
    for v_chg in select value from jsonb_array_elements(coalesce(v_entry->'changes', '[]'::jsonb)) loop
      v_field := lower(coalesce(v_chg->>'field', ''));
      v_val := coalesce(v_chg->'value', '{}'::jsonb);
      v_comm_id := '';
      v_post_id := null;
      v_parent_id := null;
      v_autor_id := '';
      v_autor_nombre := '';
      v_texto := '';

      if p_canal = 'facebook' and v_field = 'feed' then
        if lower(coalesce(v_val->>'item', '')) <> 'comment'
           or lower(coalesce(v_val->>'verb', '')) <> 'add' then
          continue;
        end if;
        v_comm_id := btrim(coalesce(v_val->>'comment_id', ''));
        v_post_id := nullif(btrim(coalesce(v_val->>'post_id', '')), '');
        v_parent_id := nullif(btrim(coalesce(v_val->>'parent_id', '')), '');
        v_autor_id := btrim(coalesce(v_val->'from'->>'id', ''));
        v_autor_nombre := btrim(coalesce(v_val->'from'->>'name', ''));
        v_texto := btrim(coalesce(v_val->>'message', ''));
        v_es_subcomentario := (v_parent_id is not null and v_post_id is not null and v_parent_id <> v_post_id);
      elsif p_canal = 'instagram' and v_field = 'comments' then
        v_comm_id := btrim(coalesce(v_val->>'id', ''));
        v_post_id := nullif(btrim(coalesce(v_val->'media'->>'id', '')), '');
        v_parent_id := nullif(btrim(coalesce(v_val->>'parent_id', '')), '');
        v_autor_id := btrim(coalesce(v_val->'from'->>'id', ''));
        v_autor_nombre := btrim(coalesce(v_val->'from'->>'username', v_val->'from'->>'name', ''));
        v_texto := btrim(coalesce(v_val->>'text', ''));
        v_es_subcomentario := (v_parent_id is not null);
      else
        continue;
      end if;

      if v_comm_id = '' or v_texto = '' then
        continue;
      end if;

      -- Anti-bucle estricto: jamás responder comentarios propios de la Página o cuenta IG
      if (v_page_id <> '' and v_autor_id = v_page_id)
         or (v_ig_id <> '' and v_autor_id = v_ig_id) then
        continue;
      end if;

      -- Deduplicación idempotente por (negocio, comentario_externo_id)
      if exists (
        select 1 from comun_agentes.agc_comentario_meta
        where cmm_negocio = v_negocio
          and cmm_comentario_externo_id = v_comm_id
          and cmm_eliminado_en is null
      ) then
        continue;
      end if;

      v_primer_nombre := comun_comercio.com_fn_nombre_para_saludo(v_autor_nombre);
      v_regla := null;
      v_resp_pub := null;
      v_resp_dm := null;
      v_estado := 'IGNORADO';

      if not v_habilitado then
        v_regla := 'DESHABILITADO';
      elsif v_solo_raiz and v_es_subcomentario then
        v_regla := 'IGNORADO_SUBCOMENTARIO';
      else
        v_es_condolencias := (v_texto ~* '(condolencia|corona|velaci[oó]n|velorio|funeral|p[eé]same|fallec|f[uú]nebre|exequi)');
        v_es_eventos := (v_texto ~* '(evento|boda|matrimonio|decoraci[oó]n|proforma|corporativo|quincea[ñn])');
        -- Preguntas frecuentes en redes: dónde están, formas de pago, catálogo / precios
        v_es_ubicacion := (v_texto ~* '(d[oó]nde\s+(est[aá]n|quedan|se\s+ubican|los\s+encuentro)|direcci[oó]n|ubicaci[oó]n|ubicados|local\s+f[ií]sico|tienda\s+f[ií]sica|c[oó]mo\s+llego)');
        v_es_pagos := (v_texto ~* '(tarjeta|formas?\s+de\s+pago|c[oó]mo\s+(se\s+)?pag|aceptan|transferencia|deuna|cr[eé]dito|d[eé]bito)');
        v_es_catalogo := (v_texto ~* '(cat[aá]logo|modelos|precios?|cu[aá]nto\s+(cuesta|vale|est[aá])|valor|costo)');

        -- ¿El comentario es una de las preguntas frecuentes de las respuestas rápidas?
        v_rr_id := null;
        v_rr_atajo := null;
        v_rr_contenido := null;
        v_mejor_puntaje := 0;
        v_claves_msg := comun_comercio.com_fn_faq_palabras_clave(v_texto);
        if char_length(v_texto) <= 160 and cardinality(v_claves_msg) between 1 and 9 then
          for v_rr in
            select r.rrp_id, r.rrp_atajo, r.rrp_contenido, r.rrp_detalle_respuesta->'preguntas_cliente' as preguntas
              from comun_agentes.agc_respuesta_rapida r
             where r.rrp_negocio = v_negocio
               and r.rrp_eliminado_en is null
               and r.rrp_activo = true
               and btrim(coalesce(r.rrp_contenido, '')) <> ''
               and jsonb_typeof(r.rrp_detalle_respuesta->'preguntas_cliente') = 'array'
          loop
            for v_preg in select jsonb_array_elements_text(v_rr.preguntas) loop
              v_claves_p := comun_comercio.com_fn_faq_palabras_clave(v_preg);
              continue when cardinality(v_claves_p) = 0;
              select count(*) into v_comunes from unnest(v_claves_p) k where k = any(v_claves_msg);
              v_cobertura := v_comunes::numeric / cardinality(v_claves_p);
              v_precision := v_comunes::numeric / cardinality(v_claves_msg);
              v_cob_min := case when cardinality(v_claves_p) <= 2 then 1
                                else (cardinality(v_claves_p) - 1)::numeric / cardinality(v_claves_p) end;
              continue when v_cobertura < v_cob_min or v_precision < 0.6;
              v_puntaje := v_cobertura * 0.6 + v_precision * 0.4;
              if v_puntaje > v_mejor_puntaje then
                v_mejor_puntaje := v_puntaje;
                v_rr_id := v_rr.rrp_id;
                v_rr_atajo := v_rr.rrp_atajo;
                v_rr_contenido := v_rr.rrp_contenido;
              end if;
            end loop;
          end loop;
        end if;

        if v_es_condolencias or v_es_eventos or v_rr_id is not null or v_es_ubicacion or v_es_pagos or v_es_catalogo then
          v_coincide := true;
        elsif v_modo = 'TODOS' then
          v_coincide := (char_length(v_texto) >= 2);
        else
          v_coincide := exists (
            select 1
            from regexp_split_to_table(v_palabras, '[,;\n]+') as kw
            where btrim(kw) <> ''
              and strpos(lower(v_texto), lower(btrim(kw))) > 0
          );
        end if;

        if not v_coincide then
          v_regla := 'SIN_PALABRA_CLAVE';
        else
          if v_es_condolencias then
            v_regla := 'CONDOLENCIAS';
            v_resp_pub := v_tpl_cond;
          elsif v_es_eventos then
            v_regla := 'EVENTOS';
            v_resp_pub := v_tpl_ev;
          elsif v_rr_id is not null then
            -- Texto aprobado de la respuesta rápida (sin marcas de botones del chat)
            v_regla := 'RESPUESTA_RAPIDA ' || v_rr_atajo;
            v_resp_pub := '¡Hola {{nombre}}! 🌹 '
              || btrim(regexp_replace(v_rr_contenido, '\[(BOTONES|BOTON_URL|LISTA)[^\]]*\]', '', 'g'))
              || E'\n\nCatálogo 👉 {{url_tienda}} · WhatsApp {{whatsapp}}';
            update comun_agentes.agc_respuesta_rapida
               set rrp_uso_conteo = rrp_uso_conteo + 1
             where rrp_id = v_rr_id;
          elsif v_es_ubicacion then
            v_regla := 'FAQ_UBICACION';
            v_resp_pub := v_tpl_ubic;
          elsif v_es_pagos then
            v_regla := 'FAQ_PAGOS';
            v_resp_pub := v_tpl_pagos;
          elsif v_es_catalogo then
            v_regla := 'FAQ_CATALOGO';
            v_resp_pub := v_tpl_catalogo;
          else
            v_regla := case when v_modo = 'TODOS' then 'GENERAL_TODOS' else 'PALABRA_CLAVE' end;
            v_resp_pub := v_tpl_general;
          end if;

          v_resp_pub := replace(replace(replace(replace(v_resp_pub, '{{nombre}}', v_primer_nombre), '{{url_tienda}}', v_url_tienda), '{{whatsapp}}', v_whatsapp), '{{direccion}}', v_direccion);
          v_resp_pub := regexp_replace(v_resp_pub, '¡Hola\s+!', '¡Hola!', 'g');
          v_resp_pub := regexp_replace(v_resp_pub, 'Hola\s+,', 'Hola,', 'g');
          v_resp_pub := btrim(regexp_replace(v_resp_pub, '[ \t]{2,}', ' ', 'g'));

          if v_enviar_dm then
            v_tpl_dm_activo := case when v_es_condolencias then v_tpl_dm_cond else v_tpl_dm end;
            if v_tpl_dm_activo <> '' then
              v_resp_dm := replace(replace(replace(replace(v_tpl_dm_activo, '{{nombre}}', v_primer_nombre), '{{url_tienda}}', v_url_tienda), '{{whatsapp}}', v_whatsapp), '{{direccion}}', v_direccion);
              v_resp_dm := regexp_replace(v_resp_dm, '¡Hola\s+!', '¡Hola!', 'g');
              v_resp_dm := regexp_replace(v_resp_dm, 'Hola\s+,', 'Hola,', 'g');
              v_resp_dm := btrim(regexp_replace(v_resp_dm, '\s{2,}', ' ', 'g'));
            end if;
          end if;
        end if;
      end if;

      insert into comun_agentes.agc_comentario_meta (
        cmm_negocio, cmm_canal, cmm_comentario_externo_id, cmm_post_id,
        cmm_autor_id, cmm_autor_nombre, cmm_texto_comentario,
        cmm_regla_aplicada, cmm_respuesta_publica, cmm_respuesta_dm,
        cmm_estado, cmm_detalle_comentario
      ) values (
        v_negocio, p_canal, v_comm_id, v_post_id,
        nullif(v_autor_id, ''), nullif(v_autor_nombre, ''), v_texto,
        v_regla, v_resp_pub, v_resp_dm,
        case when v_resp_pub is not null then 'RECIBIDO' else 'IGNORADO' end,
        jsonb_strip_nulls(jsonb_build_object(
          'parent_id', v_parent_id,
          'es_subcomentario', v_es_subcomentario,
          'field', v_field
        ))
      )
      on conflict (cmm_negocio, cmm_comentario_externo_id) where cmm_eliminado_en is null
      do nothing
      returning * into v_cmm;

      if v_cmm.cmm_id is null then
        continue;
      end if;

      if v_resp_pub is not null then
        v_despacho := comun_comercio.com_fn_interno_despachar_respuesta_comentario_meta(
          v_negocio,
          p_canal,
          v_comm_id,
          v_resp_pub,
          v_resp_dm
        );

        v_estado := case when coalesce((v_despacho->>'ok')::boolean, false) then 'RESPONDIDO' else 'ERROR' end;

        update comun_agentes.agc_comentario_meta
           set cmm_estado = v_estado,
               cmm_respuesta_publica_id = v_despacho->>'replyId',
               cmm_detalle_comentario = coalesce(cmm_detalle_comentario, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
                 'dm_enviado', v_despacho->'dmEnviado',
                 'dm_error', v_despacho->>'dmError',
                 'error_meta', case when v_estado = 'ERROR' then v_despacho->>'error' else null end
               )),
               cmm_actualizado_en = now()
         where cmm_id = v_cmm.cmm_id;
      end if;

      v_resultados := v_resultados || jsonb_build_array(jsonb_build_object(
        'comentarioId', v_cmm.cmm_id,
        'comentarioExternoId', v_comm_id,
        'canal', p_canal,
        'autorNombre', coalesce(nullif(v_autor_nombre, ''), 'Usuario'),
        'texto', v_texto,
        'regla', v_regla,
        'estado', v_estado,
        'respuestaPublica', v_resp_pub,
        'dmEnviado', coalesce((v_despacho->>'dmEnviado')::boolean, false)
      ));
    end loop;
  end loop;

  return v_resultados;
end;
$$;


revoke all on function comun_comercio.com_fn_interno_procesar_comentarios_meta(comun_configuracion.cfg_aria, text, jsonb) from public, anon, authenticated;
