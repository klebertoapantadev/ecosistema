-- ==============================================================================
-- CARGA IDEMPOTENTE DE COMPROBANTES DEL CHAT WHATSAPP "Gastos Tinkay 2"
-- (Noviembre 2026 y 01-02 Diciembre 2026 + Proveedores nuevos)
-- ==============================================================================

do $$
declare
  v_prov record;
  v_gasto record;
  v_prov_id uuid;
begin
  -- 1. Proveedores nuevos identificados en "Gastos Tinkay 2"
  for v_prov in
    select * from (values
      ('Jose Francisco Alvaro Asimbaya', null, 'Banco Pichincha', '******3944', 'OTROS'),
      ('Solorzano Tuquerres Johanna Cristina', 'Johanna', 'Banco Pichincha', '*** *** 3988', 'FLORES_Y_ROSAS'),
      ('Byron Xavier Castillo Maldonado', 'Byron Entregas', 'Banco Pichincha', '******5058', 'ENTREGAS_Y_TRANSPORTE'),
      ('Yacelga Almeida Leonardo Nicolas', null, 'Banco Pichincha', '*** *** 0473', 'OTROS'),
      ('Valles Ayala Eduardo Alexander', null, 'Banco Pichincha', '*** *** 8436', 'OTROS'),
      ('Alquinga Galarza Betty Lorena', 'Indrive', 'Banco Pichincha', '*** *** 5491', 'ENTREGAS_Y_TRANSPORTE'),
      ('Colcha Torres Carolina Michelle', 'Plan Celular', 'Banco Pichincha', '*** *** 1107', 'SERVICIOS_BASICOS'),
      ('Rivero Trocel Ronald Alexander', 'Ronald Entregas', 'Banco Pichincha', '*** *** 9031', 'ENTREGAS_Y_TRANSPORTE'),
      ('Chicaiza Casa Bertha Soledad', 'Arriendo Tinkay', 'Banco Pichincha', '*** *** 9819', 'SERVICIOS_BASICOS'),
      ('Yadira Aracely Sacan Guacollante', null, 'Deuna / Pichincha', null, 'FLORES_Y_ROSAS'),
      ('Maria Adela Yajamin Tupiza', null, 'Deuna / Pichincha', null, 'FLORES_Y_ROSAS'),
      ('Josselyn Isabel Solorzano Tuquerres', null, 'Deuna / Pichincha', null, 'FLORES_Y_ROSAS'),
      ('Roberto Patricio Andrango Guatemal', null, 'Deuna / Pichincha', null, 'INSUMOS_FLORALES'),
      ('Maria Narcisa Pasto Gaglay', null, 'Deuna / Pichincha', null, 'OTROS'),
      ('Taller / Mantenimiento Furgoneta', 'Furgoneta Tinkay', null, null, 'ENTREGAS_Y_TRANSPORTE')
    ) as t(nombre, alias, banco, cuenta, categoria)
  loop
    if not exists (
      select 1 from comun_comercio.com_proveedor_gasto p
      where p.pvg_negocio = 'tinkay' and lower(p.pvg_nombre) = lower(v_prov.nombre)
    ) then
      insert into comun_comercio.com_proveedor_gasto (
        pvg_negocio, pvg_nombre, pvg_alias, pvg_banco, pvg_numero_cuenta, pvg_categoria_defecto,
        pvg_detalle_proveedor
      ) values (
        'tinkay', v_prov.nombre, v_prov.alias, v_prov.banco, v_prov.cuenta, v_prov.categoria,
        jsonb_build_object('origen', 'WHATSAPP_IMPORT_GASTOS_TINKAY_2')
      );
    end if;
  end loop;

  -- 2. Comprobantes con monto/fecha confirmados de "Gastos Tinkay 2"
  for v_gasto in
    select * from (values
      -- Noviembre 2026 (mensajes con monto y proveedor explícitos en texto/caption)
      ('2026-11-01'::date, 'Lidia Margoth Coro Gomez', 'FLORES_Y_ROSAS', 'Girasoles', 22.50::numeric, 0.00::numeric, 0.00::numeric, 22.50::numeric, 'DEUNA', 'Deuna ******6230', 'GT2-20261101-01'),
      ('2026-11-01'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios', 24.00, 0.00, 0.00, 24.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261101-02'),
      ('2026-11-01'::date, 'Jose Imbaquingo', 'FLORES_Y_ROSAS', 'Don José astromelia', 91.00, 0.00, 0.00, 91.00, 'TRANSFERENCIA', 'Banco Pichincha', 'GT2-20261101-03'),
      ('2026-11-03'::date, 'Lincango Condor Jenny Tatiana', 'FOLLAJE', 'Hojas rojas', 17.75, 0.00, 0.00, 17.75, 'DEUNA', 'Deuna ******6230', 'GT2-20261103-01'),
      ('2026-11-03'::date, 'Lincango Condor Jenny Tatiana', 'FLORES_Y_ROSAS', 'Compra floral', 2.00, 0.00, 0.00, 2.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261103-02'),
      ('2026-11-03'::date, 'Yadira Aracely Sacan Guacollante', 'FLORES_Y_ROSAS', 'Compra floral', 6.00, 0.00, 0.00, 6.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261103-03'),
      ('2026-11-03'::date, 'Maria Adela Yajamin Tupiza', 'FLORES_Y_ROSAS', 'Compra floral', 6.25, 0.00, 0.00, 6.25, 'DEUNA', 'Deuna ******6230', 'GT2-20261103-04'),
      ('2026-11-03'::date, 'Chicaiza Casa Bertha Soledad', 'SERVICIOS_BASICOS', 'Arriendo noviembre', 350.00, 0.00, 0.00, 350.00, 'TRANSFERENCIA', 'Banco Pichincha', 'GT2-20261103-05'),
      ('2026-11-03'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Rosas', 62.40, 0.00, 0.00, 62.40, 'DEUNA', 'Deuna ******6230', 'GT2-20261103-06'),
      ('2026-11-06'::date, 'Lincango Condor Jenny Tatiana', 'FLORES_Y_ROSAS', 'Compra floral', 4.50, 0.00, 0.00, 4.50, 'DEUNA', 'Deuna ******6230', 'GT2-20261106-01'),
      ('2026-11-08'::date, 'Fabian Flores Minango', 'FLORES_Y_ROSAS', 'Girasoles', 18.75, 0.00, 0.00, 18.75, 'DEUNA', 'Deuna ******6230', 'GT2-20261108-01'),
      ('2026-11-08'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Rosas', 62.00, 0.00, 0.00, 62.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261108-02'),
      ('2026-11-08'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios', 12.00, 0.00, 0.00, 12.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261108-03'),
      ('2026-11-08'::date, 'Jose Imbaquingo', 'FLORES_Y_ROSAS', 'Don José astromelias', 77.50, 0.00, 0.00, 77.50, 'TRANSFERENCIA', 'Banco Pichincha', 'GT2-20261108-04'),
      ('2026-11-08'::date, 'Arteaga Santacruz Jose Humberto', 'FLORES_Y_ROSAS', 'Compra floral', 110.00, 0.00, 0.00, 110.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261108-05'),
      ('2026-11-08'::date, 'Josselyn Isabel Solorzano Tuquerres', 'FLORES_Y_ROSAS', 'Compra floral', 16.00, 0.00, 0.00, 16.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261108-06'),
      ('2026-11-13'::date, 'Lasluisa Caiza Diana Cristina', 'INSUMOS_FLORALES', 'Pago Deuna', 0.50, 0.00, 0.00, 0.50, 'DEUNA', 'Deuna ******6230', 'GT2-20261113-01'),
      ('2026-11-13'::date, 'Vinueza Vinueza Johanna Grimaneza', 'FLORES_Y_ROSAS', 'Rosas', 131.25, 0.00, 0.00, 131.25, 'DEUNA', 'Deuna ******6230', 'GT2-20261113-02'),
      ('2026-11-13'::date, 'Roberto Patricio Andrango Guatemal', 'INSUMOS_FLORALES', 'Cañas', 4.00, 0.00, 0.00, 4.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261113-03'),
      ('2026-11-14'::date, 'Maria Narcisa Pasto Gaglay', 'OTROS', 'Compra', 10.00, 0.00, 0.00, 10.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261114-01'),
      ('2026-11-14'::date, 'Lasluisa Caiza Diana Cristina', 'INSUMOS_FLORALES', 'Pago Deuna', 1.75, 0.00, 0.00, 1.75, 'DEUNA', 'Deuna ******6230', 'GT2-20261114-02'),
      ('2026-11-16'::date, 'Fabian Flores Minango', 'FLORES_Y_ROSAS', 'Girasoles', 48.75, 0.00, 0.00, 48.75, 'DEUNA', 'Deuna ******6230', 'GT2-20261116-01'),
      ('2026-11-17'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Rosas Don David', 154.05, 0.00, 0.00, 154.05, 'TRANSFERENCIA', 'Banco Pichincha', 'GT2-20261117-00'),
      ('2026-11-18'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios', 12.00, 0.00, 0.00, 12.00, 'DEUNA', 'Deuna ******6230', 'GT2-20261118-00'),
      ('2026-11-28'::date, 'Taller / Mantenimiento Furgoneta', 'ENTREGAS_Y_TRANSPORTE', 'Arreglo furgoneta (kt)', 300.00, 0.00, 0.00, 300.00, 'OTRO', 'Efectivo / Transferencia', 'GT2-20261128-00'),

      -- 35 Comprobantes inspeccionados en resolución completa (17/11/2026 - 02/12/2026)
      ('2026-11-17'::date, 'Jose Francisco Alvaro Asimbaya', 'OTROS', 'Pago Deuna (comp. 53713099)', 6.00, 0.00, 0.00, 6.00, 'DEUNA', 'Deuna ******6230', '53713099'),
      ('2026-11-17'::date, 'Obando Gallegos Luis Amador', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Don Luis', 91.50, 0.00, 0.00, 91.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '55045224'),
      ('2026-11-18'::date, 'Andrango Condor Consuelo Del Pilar', 'INSUMOS_FLORALES', '5 chocleras (Choclera Tinkay)', 5.00, 0.00, 0.00, 5.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '7356079'),
      ('2026-11-19'::date, 'Andrango Condor Consuelo Del Pilar', 'FLORES_Y_ROSAS', 'Hortensias blancas', 8.00, 0.00, 0.00, 8.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '38245613'),
      ('2026-11-23'::date, 'Solorzano Tuquerres Johanna Cristina', 'FLORES_Y_ROSAS', 'Abono Johanna', 60.00, 0.00, 0.00, 60.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '5997931'),
      ('2026-11-23'::date, 'Vinueza Vinueza Johanna Grimaneza', 'FLORES_Y_ROSAS', 'Rosas Sra Vinueza', 75.00, 0.00, 0.00, 75.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '9562265'),
      ('2026-11-23'::date, 'Jose Imbaquingo', 'FLORES_Y_ROSAS', 'Astromelia', 184.00, 0.36, 0.05, 184.41, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '71347059'),
      ('2026-11-23'::date, 'Arteaga Santacruz Jose Humberto', 'FLORES_Y_ROSAS', 'Compra floral (comp. 71476991)', 125.00, 0.00, 0.00, 125.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '71476991'),
      ('2026-11-24'::date, 'Fabian Flores Minango', 'FLORES_Y_ROSAS', 'Girasoles Sra Estefy', 37.50, 0.00, 0.00, 37.50, 'DEUNA', 'Deuna ******6230', '3454549'),
      ('2026-11-24'::date, 'Byron Xavier Castillo Maldonado', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Floristería Tinkay', 4.50, 0.00, 0.00, 4.50, 'DEUNA', 'Deuna ******6230', '30851122'),
      ('2026-11-25'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Don David rosas', 42.00, 0.00, 0.00, 42.00, 'DEUNA', 'Deuna ******6230', '3755079'),
      ('2026-11-25'::date, 'Obando Gallegos Luis Amador', 'ENTREGAS_Y_TRANSPORTE', 'Don Luis entregas', 39.50, 0.00, 0.00, 39.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '69107587'),
      ('2026-11-26'::date, 'Yacelga Almeida Leonardo Nicolas', 'OTROS', 'Transferencia (comp. 55589500)', 4.00, 0.00, 0.00, 4.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '55589500'),
      ('2026-11-26'::date, 'Toapanta Almache Nelly Valeria', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Valeria', 21.55, 0.00, 0.00, 21.55, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '66554461'),
      ('2026-11-27'::date, 'Valles Ayala Eduardo Alexander', 'OTROS', 'Transferencia (comp. 49088129)', 6.00, 0.00, 0.00, 6.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '49088129'),
      ('2026-11-27'::date, 'Suarez Castillo Silvania Alexandra', 'FLORES_Y_ROSAS', 'Compra floral (comp. 59113519)', 6.00, 0.00, 0.00, 6.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '59113519'),
      ('2026-11-27'::date, 'Vinueza Vinueza Johanna Grimaneza', 'FLORES_Y_ROSAS', 'Rosas', 75.00, 0.00, 0.00, 75.00, 'DEUNA', 'Deuna ******6230', '64259923'),
      ('2026-11-30'::date, 'Lincango Condor Jenny Tatiana', 'FLORES_Y_ROSAS', 'Compra floral (comp. 10679608)', 2.00, 0.00, 0.00, 2.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '10679608'),
      ('2026-11-29'::date, 'Lidia Margoth Coro Gomez', 'FLORES_Y_ROSAS', 'Girasoles', 22.50, 0.00, 0.00, 22.50, 'DEUNA', 'Deuna ******6230', '78890866'),
      ('2026-11-30'::date, 'Jose Imbaquingo', 'FLORES_Y_ROSAS', 'Don José astromelias', 128.00, 0.36, 0.05, 128.41, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '79514677'),
      ('2026-11-29'::date, 'Jonathan Alexander Cachago Gonzalez', 'FLORES_Y_ROSAS', 'Rosas', 9.00, 0.00, 0.00, 9.00, 'DEUNA', 'Deuna ******6230', '79922150'),
      ('2026-11-29'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios Tinkay', 12.00, 0.00, 0.00, 12.00, 'DEUNA', 'Deuna ******6230', '80084249'),
      ('2026-11-30'::date, 'Alquinga Galarza Betty Lorena', 'ENTREGAS_Y_TRANSPORTE', 'Entrega Indrive', 10.00, 0.00, 0.00, 10.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '105720454'),
      ('2026-11-30'::date, 'Arteaga Santacruz Jose Humberto', 'FLORES_Y_ROSAS', 'Compra floral (comp. 198908719)', 140.00, 0.00, 0.00, 140.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '198908719'),
      ('2026-11-30'::date, 'Toapanta Almache Nelly Valeria', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Valeria', 13.92, 0.00, 0.00, 13.92, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '198998800'),
      ('2026-11-30'::date, 'Luis Rodriguez Villa', 'FLORES_Y_ROSAS', 'Lirios', 24.00, 0.00, 0.00, 24.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '199120494'),
      ('2026-11-30'::date, 'Colcha Torres Carolina Michelle', 'SERVICIOS_BASICOS', 'Plan celular', 10.78, 0.00, 0.00, 10.78, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '200758531'),
      ('2026-12-01'::date, 'Rivero Trocel Ronald Alexander', 'ENTREGAS_Y_TRANSPORTE', 'Entrega $4', 4.00, 0.00, 0.00, 4.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '47560247'),
      ('2026-12-02'::date, 'Solorzano Tuquerres Johanna Cristina', 'FLORES_Y_ROSAS', 'Saldo noviembre', 110.00, 0.00, 0.00, 110.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '3773597'),
      ('2026-12-02'::date, 'Obando Gallegos Luis Amador', 'ENTREGAS_Y_TRANSPORTE', 'Entregas Don Luis', 104.80, 0.00, 0.00, 104.80, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '3898094'),
      ('2026-12-02'::date, 'Quinchiguango Sanchez Carolina Alexandra', 'FLORES_Y_ROSAS', 'Don David rosas', 75.50, 0.00, 0.00, 75.50, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '4130401'),
      ('2026-12-02'::date, 'Chicaiza Casa Bertha Soledad', 'SERVICIOS_BASICOS', 'Arriendo diciembre Tinkay', 350.00, 0.00, 0.00, 350.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '4363385'),
      ('2026-12-02'::date, 'Suarez Castillo Silvania Alexandra', 'FLORES_Y_ROSAS', 'Compra floral (comp. 4723739)', 400.00, 0.00, 0.00, 400.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '4723739'),
      ('2026-12-02'::date, 'Fabian Flores Minango', 'FLORES_Y_ROSAS', 'Compra floral Deuna', 37.50, 0.00, 0.00, 37.50, 'DEUNA', 'Deuna ******6230', '469332786001'),
      ('2026-12-02'::date, 'Suarez Castillo Silvania Alexandra', 'FLORES_Y_ROSAS', 'Compra floral (comp. 30470328)', 16.00, 0.00, 0.00, 16.00, 'TRANSFERENCIA', 'Banco Pichincha 220 672 3981', '30470328')
    ) as g(fecha, proveedor_nombre, categoria, descripcion, monto, comision, iva, total, metodo, banco_origen, comprobante)
  loop
    select p.pvg_id into v_prov_id
    from comun_comercio.com_proveedor_gasto p
    where p.pvg_negocio = 'tinkay' and lower(p.pvg_nombre) = lower(v_gasto.proveedor_nombre)
    limit 1;

    if not exists (
      select 1 from comun_comercio.com_gasto cg
      where cg.gas_negocio = 'tinkay'
        and cg.gas_numero_comprobante = v_gasto.comprobante
        and cg.gas_fecha_gasto = v_gasto.fecha
    ) then
      insert into comun_comercio.com_gasto (
        gas_negocio, gas_proveedor_id, gas_fecha_gasto, gas_categoria, gas_descripcion,
        gas_monto, gas_comision_bancaria, gas_iva_comision, gas_monto_total,
        gas_metodo_pago, gas_banco_origen, gas_numero_comprobante,
        gas_estado, gas_origen_registro, gas_detalle_gasto
      ) values (
        'tinkay', v_prov_id, v_gasto.fecha, v_gasto.categoria, v_gasto.descripcion,
        v_gasto.monto, v_gasto.comision, v_gasto.iva, v_gasto.total,
        v_gasto.metodo, v_gasto.banco_origen, v_gasto.comprobante,
        'REGISTRADO', 'WHATSAPP_IMPORT',
        jsonb_build_object('chat_origen', 'Gastos Tinkay 2')
      );
    end if;
  end loop;
end $$;
