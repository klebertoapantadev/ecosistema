-- Agrega el motivo de cierre PROVEEDORES a com_fn_omnicanal_actualizar_conversacion (idempotente).
do $$
declare
  v_oid oid;
  v_def text;
  v_nuevo text;
  v_ancla text := E'when ''SPAM_EQUIVOCADO'' then ''🗑️ Spam / Número equivocado''';
begin
  select oid into v_oid
    from pg_proc
   where pronamespace = 'comun_comercio'::regnamespace
     and proname = 'com_fn_omnicanal_actualizar_conversacion'
   order by oid desc
   limit 1;

  if v_oid is null then
    raise exception 'No se encontró comun_comercio.com_fn_omnicanal_actualizar_conversacion';
  end if;

  v_def := pg_get_functiondef(v_oid);
  if position('PROVEEDORES' in v_def) > 0 then
    return;
  end if;

  if position(v_ancla in v_def) = 0 then
    raise exception 'Ancla SPAM_EQUIVOCADO no encontrada en com_fn_omnicanal_actualizar_conversacion';
  end if;

  v_nuevo := replace(
    v_def,
    v_ancla,
    E'when ''PROVEEDORES'' then ''🚚 Proveedores''\n    ' || v_ancla
  );
  execute v_nuevo;
end;
$$;
