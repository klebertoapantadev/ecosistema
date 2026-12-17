-- Permitir a usuarios autenticados subir comprobantes de gastos al bucket comun-publico
drop policy if exists "gastos_comprobantes_insert_autenticado" on storage.objects;
create policy "gastos_comprobantes_insert_autenticado"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'comun-publico'
    and (
      name like 'gastos-comprobantes/%'
      or name like 'tinkay/gastos-comprobantes/%'
      or name like 'margaritas/gastos-comprobantes/%'
    )
  );
