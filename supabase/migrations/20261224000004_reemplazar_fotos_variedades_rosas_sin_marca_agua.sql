-- =============================================================================
-- Migración: 20261224000004_reemplazar_fotos_variedades_rosas_sin_marca_agua.sql
-- Reemplaza todas las URLs externas de `sistema.floraroma.com.ec` (que tenían
-- marca de agua "FLORAROMA S.A.") en `comun_comercio.com_variedad_rosa` por
-- fotografías limpias de estudio alojadas en `https://www.tinkay.net/img/rosas-muestra/`.
-- Idempotente: solo actualiza filas de Tinkay que apunten a floraroma.com.ec.
-- =============================================================================

update comun_comercio.com_variedad_rosa
   set vro_imagen_url = case
         when lower(btrim(vro_color_clave)) = 'rojo' then 'https://www.tinkay.net/img/rosas-muestra/rojo.jpg'
         when lower(btrim(vro_color_clave)) = 'blanco' then 'https://www.tinkay.net/img/rosas-muestra/blanco.jpg'
         when lower(btrim(vro_color_clave)) in ('rosado', 'rosa') then 'https://www.tinkay.net/img/rosas-muestra/rosado.jpg'
         when lower(btrim(vro_color_clave)) = 'fucsia' then 'https://www.tinkay.net/img/rosas-muestra/fucsia.jpg'
         when lower(btrim(vro_color_clave)) = 'amarillo' then 'https://www.tinkay.net/img/rosas-muestra/amarillo.jpg'
         when lower(btrim(vro_color_clave)) = 'durazno' then 'https://www.tinkay.net/img/rosas-muestra/durazno.jpg'
         when lower(btrim(vro_color_clave)) = 'naranja' then 'https://www.tinkay.net/img/rosas-muestra/naranja.jpg'
         when lower(btrim(vro_color_clave)) in ('lavanda', 'lila', 'morado') then 'https://www.tinkay.net/img/rosas-muestra/lavanda.jpg'
         when lower(btrim(vro_color_clave)) = 'novedad' then 'https://www.tinkay.net/img/rosas-muestra/novedad.jpg'
         when lower(btrim(vro_color_clave)) = 'verde' then 'https://www.tinkay.net/img/rosas-muestra/verde.jpg'
         when lower(btrim(vro_color_clave)) in ('tinturado', 'azul') and lower(btrim(vro_nombre)) = 'black' then 'https://www.tinkay.net/img/rosas-muestra/tinturado-black.jpg'
         when lower(btrim(vro_color_clave)) in ('tinturado', 'azul') and lower(btrim(vro_nombre)) = 'gold' then 'https://www.tinkay.net/img/rosas-muestra/tinturado-gold.jpg'
         when lower(btrim(vro_color_clave)) in ('tinturado', 'azul') then 'https://www.tinkay.net/img/rosas-muestra/tinturado-blue.jpg'
         else vro_imagen_url
       end,
       vro_actualizado_en = now()
 where vro_negocio = 'tinkay'
   and vro_eliminado_en is null
   and position(':' in coalesce(vro_color_clave, '')) = 0
   and lower(coalesce(vro_imagen_url, '')) like '%floraroma.com.ec%';
