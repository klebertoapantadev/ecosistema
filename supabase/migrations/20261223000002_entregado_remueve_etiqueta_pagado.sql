-- =============================================================================
-- Migración: 20261223000002_entregado_remueve_etiqueta_pagado.sql
-- Propósito:
--   1. Cuando una orden se confirma como ENTREGADO con foto de entrega, además
--      de asignar "Entregado", remueve automáticamente las etiquetas "Pagado" y
--      "Seguimiento" del chat vinculado.
--   2. Evita que el trigger de etiquetas automáticas vuelva a agregar "Pagado" o
--      "Seguimiento" si la conversación ya tiene la etiqueta "Entregado".
--   3. Limpia conversaciones activas que ya tengan "Entregado" junto con "Pagado".
-- =============================================================================

create or replace function comun_comercio.com_fn_etiquetar_chat_entregado_con_foto()
returns trigger
language plpgsql
security definer
set search_path = comun_comercio, comun_agentes, public
as $$
declare
  v_cnv_id uuid;
  v_etq_entregado_id uuid;
begin
  if new.ota_eliminado_en is not null then
    return new;
  end if;

  if upper(coalesce(new.ota_estado_taller, '')) <> 'ENTREGADO'
     or nullif(btrim(coalesce(new.ota_evidencia_foto_url, '')), '') is null then
    return new;
  end if;

  begin
    v_cnv_id := coalesce(
      new.ota_conversacion_id,
      nullif(btrim(coalesce(new.ota_detalle_orden->>'conversacion_id', '')), '')::uuid
    );
  exception when others then
    v_cnv_id := new.ota_conversacion_id;
  end;

  if v_cnv_id is null then
    return new;
  end if;

  select etq_id into v_etq_entregado_id
    from comun_agentes.agc_etiqueta
   where etq_negocio = new.ota_negocio
     and etq_slug = 'entregado'
     and etq_eliminado_en is null
   limit 1;

  if v_etq_entregado_id is null then
    return new;
  end if;

  if not exists (
    select 1 from comun_agentes.agc_conversacion_etiqueta
     where cet_conversacion_id = v_cnv_id
       and cet_etiqueta_id = v_etq_entregado_id
       and cet_eliminado_en is null
  ) then
    insert into comun_agentes.agc_conversacion_etiqueta (
      cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
    ) values (
      new.ota_negocio, v_cnv_id, v_etq_entregado_id,
      jsonb_build_object('origen', 'AUTO_FOTO_ENTREGA', 'ordenCodigo', new.ota_codigo)
    )
    on conflict do nothing;
  end if;

  -- Al confirmar entrega, remover automáticamente "Pagado" y "Seguimiento".
  update comun_agentes.agc_conversacion_etiqueta ce
     set cet_eliminado_en = now(),
         cet_actualizado_en = now()
    from comun_agentes.agc_etiqueta e
   where ce.cet_etiqueta_id = e.etq_id
     and ce.cet_conversacion_id = v_cnv_id
     and ce.cet_eliminado_en is null
     and e.etq_slug in ('pagado', 'seguimiento');

  return new;
exception when others then
  return new;
end;
$$;

create or replace function comun_agentes.agc_fn_sincronizar_etiquetas_automaticas_venta()
returns trigger
language plpgsql
security definer
set search_path = comun_agentes, public
as $$
declare
  v_datos jsonb;
  v_estado_cobro text;
  v_pago_confirmado_en text;
  v_tiene_direccion boolean;
  v_es_pagado boolean;
  v_etq_pagado_id uuid;
  v_etq_seguimiento_id uuid;
begin
  if new.cnv_eliminado_en is not null then
    return new;
  end if;

  -- Si el chat ya fue marcado como "Entregado", no re-asignar "Pagado" ni "Seguimiento".
  if exists (
    select 1
      from comun_agentes.agc_conversacion_etiqueta ce
      join comun_agentes.agc_etiqueta e on e.etq_id = ce.cet_etiqueta_id
     where ce.cet_conversacion_id = new.cnv_id
       and ce.cet_eliminado_en is null
       and e.etq_slug = 'entregado'
  ) then
    return new;
  end if;

  v_datos := coalesce(new.cnv_detalle_conversacion->'datos_venta', '{}'::jsonb);
  v_estado_cobro := upper(btrim(coalesce(v_datos->>'estadoCobro', '')));
  v_pago_confirmado_en := nullif(btrim(coalesce(v_datos->>'pagoConfirmadoEn', '')), '');
  v_es_pagado := (v_estado_cobro = 'PAGADO') or (v_pago_confirmado_en is not null);
  v_tiene_direccion := (
    nullif(btrim(coalesce(v_datos->>'ubicacionUrl', '')), '') is not null
    or nullif(btrim(coalesce(v_datos->>'direccionReferencia', '')), '') is not null
    or nullif(btrim(coalesce(v_datos->>'sector', '')), '') is not null
  );

  if not v_es_pagado and not v_tiene_direccion then
    return new;
  end if;

  select etq_id into v_etq_pagado_id
    from comun_agentes.agc_etiqueta
   where etq_negocio = new.cnv_negocio
     and etq_slug = 'pagado'
     and etq_eliminado_en is null
   limit 1;

  select etq_id into v_etq_seguimiento_id
    from comun_agentes.agc_etiqueta
   where etq_negocio = new.cnv_negocio
     and etq_slug = 'seguimiento'
     and etq_eliminado_en is null
   limit 1;

  if v_es_pagado and v_etq_pagado_id is not null then
    if not exists (
      select 1 from comun_agentes.agc_conversacion_etiqueta
       where cet_conversacion_id = new.cnv_id
         and cet_etiqueta_id = v_etq_pagado_id
         and cet_eliminado_en is null
    ) then
      insert into comun_agentes.agc_conversacion_etiqueta (
        cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
      ) values (
        new.cnv_negocio, new.cnv_id, v_etq_pagado_id,
        jsonb_build_object('origen', 'AUTO_PAGO_CONFIRMADO')
      )
      on conflict do nothing;
    end if;

    if v_etq_seguimiento_id is not null then
      update comun_agentes.agc_conversacion_etiqueta
         set cet_eliminado_en = now(),
             cet_actualizado_en = now()
       where cet_conversacion_id = new.cnv_id
         and cet_etiqueta_id = v_etq_seguimiento_id
         and cet_eliminado_en is null
         and coalesce(cet_detalle_asignacion->>'origen', '') = 'AUTO_DIRECCION';
    end if;
  elsif v_tiene_direccion and not v_es_pagado and v_etq_seguimiento_id is not null then
    if not exists (
      select 1 from comun_agentes.agc_conversacion_etiqueta
       where cet_conversacion_id = new.cnv_id
         and cet_etiqueta_id = v_etq_seguimiento_id
         and cet_eliminado_en is null
    ) then
      insert into comun_agentes.agc_conversacion_etiqueta (
        cet_negocio, cet_conversacion_id, cet_etiqueta_id, cet_detalle_asignacion
      ) values (
        new.cnv_negocio, new.cnv_id, v_etq_seguimiento_id,
        jsonb_build_object('origen', 'AUTO_DIRECCION')
      )
      on conflict do nothing;
    end if;
  end if;

  return new;
exception when others then
  return new;
end;
$$;

-- Limpieza inmediata: quitar "Pagado" / "Seguimiento" de chats que ya tienen "Entregado".
update comun_agentes.agc_conversacion_etiqueta ce
   set cet_eliminado_en = now(),
       cet_actualizado_en = now()
  from comun_agentes.agc_etiqueta e
 where ce.cet_etiqueta_id = e.etq_id
   and ce.cet_eliminado_en is null
   and e.etq_slug in ('pagado', 'seguimiento')
   and exists (
     select 1
       from comun_agentes.agc_conversacion_etiqueta ce2
       join comun_agentes.agc_etiqueta e2 on e2.etq_id = ce2.cet_etiqueta_id
      where ce2.cet_conversacion_id = ce.cet_conversacion_id
        and ce2.cet_eliminado_en is null
        and e2.etq_slug = 'entregado'
   );
