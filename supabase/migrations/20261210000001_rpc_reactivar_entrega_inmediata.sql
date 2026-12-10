-- =============================================================================
-- RPC transaccional para reactivar productos de Entrega Inmediata ocultos/vendidos
-- Permite volver a publicarlos con stock disponible sin requerir permisos Service Role.
-- Autorizado para SUPERADMIN, ADMINISTRADOR y OPERADOR activo del negocio.
-- =============================================================================

create or replace function comun_comercio.com_fn_reactivar_entrega_inmediata(
  p_negocio text,
  p_producto_id uuid,
  p_stock integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio text := comun_comercio.com_fn_omnicanal_negocio_canonico(p_negocio);
  v_es_service boolean := coalesce(auth.role(), '') = 'service_role';
  v_autorizado boolean := false;
  v_prod comun_comercio.com_producto;
  v_stock integer := greatest(1, coalesce(p_stock, 1));
begin
  if p_producto_id is null then
    return jsonb_build_object('ok', false, 'error', 'Identificador de producto inválido.');
  end if;

  if not v_es_service then
    if auth.uid() is null then
      return jsonb_build_object('ok', false, 'error', 'Debes iniciar sesión para reactivar productos.');
    end if;

    v_autorizado := coalesce(comun_seguridad.seg_fn_es_superadmin(), false)
      or coalesce(comun_seguridad.seg_fn_es_admin_negocio(v_negocio), false)
      or coalesce(comun_seguridad.seg_fn_es_admin_negocio(upper(v_negocio)), false);

    if not v_autorizado then
      select exists (
        select 1
        from comun_seguridad.seg_membresia m
        left join comun_seguridad.seg_membresia_perfil mp on mp.mpe_membresia_id = m.mem_id
        left join comun_seguridad.seg_perfil p on p.per_id = mp.mpe_perfil_id
        where m.mem_usuario_id = auth.uid()
          and comun_seguridad.seg_fn_normalizar_negocio(m.mem_negocio) = comun_seguridad.seg_fn_normalizar_negocio(v_negocio)
          and m.mem_estado = 'ACTIVO'
          and (
            upper(coalesce(m.mem_rol, '')) in ('OPERADOR', 'ADMINISTRADOR', 'ADMIN', 'SUPERADMIN', 'TALLER', 'VENTAS')
            or upper(coalesce(p.per_clave, '')) in ('OPERADOR', 'ADMINISTRADOR', 'ADMIN', 'SUPERADMIN', 'TALLER', 'VENTAS')
          )
      ) into v_autorizado;
    end if;

    if not v_autorizado then
      return jsonb_build_object(
        'ok', false,
        'error', 'No tienes permisos para reactivar este arreglo de entrega inmediata.'
      );
    end if;
  end if;

  select * into v_prod
  from comun_comercio.com_producto
  where pro_id = p_producto_id
    and comun_seguridad.seg_fn_normalizar_negocio(pro_negocio) = comun_seguridad.seg_fn_normalizar_negocio(v_negocio)
    and pro_eliminado_en is null;

  if v_prod.pro_id is null then
    return jsonb_build_object('ok', false, 'error', 'El arreglo no existe o ya fue eliminado definitivamente.');
  end if;

  update comun_comercio.com_producto
     set pro_activo = true,
         pro_detalle_producto = (coalesce(pro_detalle_producto, '{}'::jsonb) - 'motivo_baja_inmediata' - 'baja_inmediata_en')
           || jsonb_build_object('pro_activo', true, 'reactivado_en', now()),
         pro_actualizado_en = now()
   where pro_id = v_prod.pro_id;

  update comun_comercio.com_variante
     set var_activo = true,
         var_detalle_variante = coalesce(var_detalle_variante, '{}'::jsonb)
           || jsonb_build_object('stock_inmediato', v_stock),
         var_actualizado_en = now()
   where var_producto_id = v_prod.pro_id
     and var_eliminado_en is null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function comun_comercio.com_fn_reactivar_entrega_inmediata(text, uuid, integer) from public, anon;
grant execute on function comun_comercio.com_fn_reactivar_entrega_inmediata(text, uuid, integer) to authenticated, service_role;

notify pgrst, 'reload schema';
