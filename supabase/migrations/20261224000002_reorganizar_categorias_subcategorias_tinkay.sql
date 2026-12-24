-- ==============================================================================
-- TINKAY: REORGANIZACIÓN JERÁRQUICA DE CATEGORÍAS Y SUBCATEGORÍAS (24-dic-2026)
-- ==============================================================================
-- Estructura objetivo (comun_comercio.com_categoria usando ctg_padre_id):
--   1. Condolencias
--   2. Eventos
--      - Decoración
--      - Renta mobiliario
--   3. Arreglos Florales
--      - Para florero
--      - Coreano
--      - Box
--      - Orquídeas
--      - Frutales
--   4. ⚡ Entrega Inmediata (colección transversal: cada producto mantiene su
--      categoría/subcategoría base en com_producto_categoria)
--   5. Extras (asignables a categorías y/o subcategorías)
--
-- Idempotente: se puede ejecutar más de una vez sin duplicar filas ni perder productos.
-- ==============================================================================

do $$
declare
  v_cat_condolencias uuid := '0cea67f6-5fc0-4051-ada6-e3dcdcf0122e';
  v_cat_eventos      uuid := '8fc1830d-79da-4954-9bc9-a3fda85202e8';
  v_cat_arreglos     uuid := '7952c476-3388-42ca-98ac-ee8643a2e9fb';
  v_cat_inmediata    uuid := '2e8148af-c960-458a-9849-de1fe1f451be';
  v_cat_extras       uuid := '488cac91-28dc-42ad-9f14-c394d351c49e';

  v_sub_florero      uuid := 'aff93265-99c9-4598-8696-e97cf5ddb465';
  v_sub_coreano      uuid := '4657731c-0524-4cb8-a6e1-0e4c78c0129a';
  v_sub_box          uuid := 'f81f47ad-a7f0-470d-a115-10c75611908c';

  v_sub_decoracion   uuid;
  v_sub_mobiliario   uuid;
  v_sub_orquideas    uuid;
  v_sub_frutales     uuid;
begin
  -- 1. Renombrar y ordenar las 5 categorías principales
  update comun_comercio.com_categoria
     set ctg_nombre = 'Condolencias',
         ctg_padre_id = null,
         ctg_orden = 1,
         ctg_actualizado_en = now()
   where ctg_id = v_cat_condolencias;

  update comun_comercio.com_categoria
     set ctg_nombre = 'Eventos',
         ctg_padre_id = null,
         ctg_orden = 2,
         ctg_actualizado_en = now()
   where ctg_id = v_cat_eventos;

  update comun_comercio.com_categoria
     set ctg_nombre = 'Arreglos Florales',
         ctg_padre_id = null,
         ctg_orden = 3,
         ctg_actualizado_en = now()
   where ctg_id = v_cat_arreglos;

  update comun_comercio.com_categoria
     set ctg_nombre = '⚡ Entrega Inmediata',
         ctg_padre_id = null,
         ctg_orden = 4,
         ctg_actualizado_en = now()
   where ctg_id = v_cat_inmediata;

  update comun_comercio.com_categoria
     set ctg_nombre = 'Extras',
         ctg_padre_id = null,
         ctg_orden = 5,
         ctg_actualizado_en = now()
   where ctg_id = v_cat_extras;

  -- 2. Subcategorías existentes bajo Arreglos Florales
  update comun_comercio.com_categoria
     set ctg_nombre = 'Para florero',
         ctg_padre_id = v_cat_arreglos,
         ctg_orden = 1,
         ctg_actualizado_en = now()
   where ctg_id = v_sub_florero;

  update comun_comercio.com_categoria
     set ctg_nombre = 'Coreano',
         ctg_padre_id = v_cat_arreglos,
         ctg_orden = 2,
         ctg_actualizado_en = now()
   where ctg_id = v_sub_coreano;

  update comun_comercio.com_categoria
     set ctg_nombre = 'Box',
         ctg_padre_id = v_cat_arreglos,
         ctg_orden = 3,
         ctg_actualizado_en = now()
   where ctg_id = v_sub_box;

  -- 3. Crear subcategorías nuevas si no existen: Orquídeas, Frutales, Decoración, Renta mobiliario
  select ctg_id into v_sub_orquideas
    from comun_comercio.com_categoria
   where lower(ctg_negocio) = 'tinkay' and ctg_slug = 'arreglos-orquideas' and ctg_eliminado_en is null
   limit 1;
  if v_sub_orquideas is null then
    insert into comun_comercio.com_categoria (ctg_negocio, ctg_nombre, ctg_slug, ctg_padre_id, ctg_tipo, ctg_orden, ctg_activo)
    values ('tinkay', 'Orquídeas', 'arreglos-orquideas', v_cat_arreglos, 'COLECCION', 4, true)
    returning ctg_id into v_sub_orquideas;
  else
    update comun_comercio.com_categoria
       set ctg_nombre = 'Orquídeas', ctg_padre_id = v_cat_arreglos, ctg_orden = 4, ctg_activo = true, ctg_actualizado_en = now()
     where ctg_id = v_sub_orquideas;
  end if;

  select ctg_id into v_sub_frutales
    from comun_comercio.com_categoria
   where lower(ctg_negocio) = 'tinkay' and ctg_slug = 'arreglos-frutales' and ctg_eliminado_en is null
   limit 1;
  if v_sub_frutales is null then
    insert into comun_comercio.com_categoria (ctg_negocio, ctg_nombre, ctg_slug, ctg_padre_id, ctg_tipo, ctg_orden, ctg_activo)
    values ('tinkay', 'Frutales', 'arreglos-frutales', v_cat_arreglos, 'COLECCION', 5, true)
    returning ctg_id into v_sub_frutales;
  else
    update comun_comercio.com_categoria
       set ctg_nombre = 'Frutales', ctg_padre_id = v_cat_arreglos, ctg_orden = 5, ctg_activo = true, ctg_actualizado_en = now()
     where ctg_id = v_sub_frutales;
  end if;

  select ctg_id into v_sub_decoracion
    from comun_comercio.com_categoria
   where lower(ctg_negocio) = 'tinkay' and ctg_slug = 'eventos-decoracion' and ctg_eliminado_en is null
   limit 1;
  if v_sub_decoracion is null then
    insert into comun_comercio.com_categoria (ctg_negocio, ctg_nombre, ctg_slug, ctg_padre_id, ctg_tipo, ctg_orden, ctg_activo)
    values ('tinkay', 'Decoración', 'eventos-decoracion', v_cat_eventos, 'COLECCION', 1, true)
    returning ctg_id into v_sub_decoracion;
  else
    update comun_comercio.com_categoria
       set ctg_nombre = 'Decoración', ctg_padre_id = v_cat_eventos, ctg_orden = 1, ctg_activo = true, ctg_actualizado_en = now()
     where ctg_id = v_sub_decoracion;
  end if;

  select ctg_id into v_sub_mobiliario
    from comun_comercio.com_categoria
   where lower(ctg_negocio) = 'tinkay' and ctg_slug = 'eventos-renta-mobiliario' and ctg_eliminado_en is null
   limit 1;
  if v_sub_mobiliario is null then
    insert into comun_comercio.com_categoria (ctg_negocio, ctg_nombre, ctg_slug, ctg_padre_id, ctg_tipo, ctg_orden, ctg_activo)
    values ('tinkay', 'Renta mobiliario', 'eventos-renta-mobiliario', v_cat_eventos, 'COLECCION', 2, true)
    returning ctg_id into v_sub_mobiliario;
  else
    update comun_comercio.com_categoria
       set ctg_nombre = 'Renta mobiliario', ctg_padre_id = v_cat_eventos, ctg_orden = 2, ctg_activo = true, ctg_actualizado_en = now()
     where ctg_id = v_sub_mobiliario;
  end if;

  -- 4. Reubicar productos en sus subcategorías correspondientes (conservando todos los productos)
  update comun_comercio.com_producto
     set pro_categoria_principal_id = v_sub_orquideas, pro_actualizado_en = now()
   where pro_id = '4e755e9b-a5a5-4c36-aa15-7ff02c415dd8'; -- Orquídeas

  update comun_comercio.com_producto
     set pro_categoria_principal_id = v_sub_frutales, pro_actualizado_en = now()
   where pro_id = '338b248b-c352-4092-834c-322e52de2149'; -- Arreglo Frutal

  update comun_comercio.com_producto
     set pro_categoria_principal_id = v_sub_florero, pro_actualizado_en = now()
   where pro_id = '79aa44e0-a951-4f79-9800-04142aa6cb37'; -- Bouquet de Girasoles

  update comun_comercio.com_producto
     set pro_categoria_principal_id = v_sub_box, pro_actualizado_en = now()
   where pro_id in (
     '5a7eddae-f927-4cfd-8a15-05ee0dd88fd1', -- Cilindro de Girasoles
     '7f37da21-4afc-4732-93a6-8009e5c897bd'  -- Corazón
   );

  -- Eventos -> Renta mobiliario
  update comun_comercio.com_producto
     set pro_categoria_principal_id = v_sub_mobiliario, pro_actualizado_en = now()
   where pro_id in (
     'ef1fbdd1-7a80-4b8c-ab6c-d276417874ae', -- Estructura Aro Eventos
     '27827e90-2fa2-44bc-aca5-355beefd6dc3', -- Números de Luces
     '884e21fb-3e6b-4748-9fee-bf1ac3cbb722', -- Pedestal Dorado
     '90f05f6e-b64c-4302-98b1-9926e381bc0b'  -- Set 4 Pedestales
   );

  -- Eventos -> Decoración (los demás productos que estaban en Eventos)
  update comun_comercio.com_producto
     set pro_categoria_principal_id = v_sub_decoracion, pro_actualizado_en = now()
   where pro_categoria_principal_id = v_cat_eventos
     and pro_eliminado_en is null;
end;
$$;
