-- RPC transaccional para borrado lógico de gastos sin conflicto con RLS SELECT (gas_eliminado_en is null)
create or replace function comun_comercio.com_fn_eliminar_gasto(
  p_negocio text,
  p_gasto_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = comun_comercio, comun_seguridad, public
as $$
declare
  v_uid uuid := auth.uid();
  v_autorizado boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'No autenticado');
  end if;

  select (
    exists (
      select 1 from comun_seguridad.seg_usuario u
      where u.usu_id = v_uid and u.usu_superadmin_plataforma = true
    )
    or exists (
      select 1 from comun_seguridad.seg_membresia m
      where m.mem_usuario_id = v_uid
        and m.mem_negocio = lower(trim(p_negocio))
        and m.mem_estado = 'ACTIVO'
        and m.mem_rol in ('OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN')
    )
  ) into v_autorizado;

  if not v_autorizado then
    return jsonb_build_object('ok', false, 'error', 'No autorizado para eliminar gastos');
  end if;

  update comun_comercio.com_gasto
  set
    gas_eliminado_en = now(),
    gas_actualizado_en = now(),
    gas_editado_por = v_uid
  where gas_id = p_gasto_id
    and gas_negocio = lower(trim(p_negocio))
    and gas_eliminado_en is null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function comun_comercio.com_fn_eliminar_gasto(text, uuid) from public, anon;
grant execute on function comun_comercio.com_fn_eliminar_gasto(text, uuid) to authenticated, service_role;
