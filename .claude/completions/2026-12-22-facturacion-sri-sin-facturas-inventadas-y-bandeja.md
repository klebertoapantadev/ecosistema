# PLT-006 — Facturación SRI: sin facturas inventadas y bandeja «Facturas por atender» — 2026-12-22

## Revisión (producción, 22-dic-2026)
- **Tranqi:** RUC real 1793240965001, TRANQI S.A.S., obligado a contabilidad, firma .p12 activa
  (Security Data, vence 12-nov-2028), ambiente 1 (pruebas), próxima factura 001-001-000000015.
  Su «Historial de pagos» mostraba facturas 001-001-000000101…111 «SRI: AUTORIZADO» que no
  existen: se armaban en pantalla desde las citas (RUC de ejemplo 1790016919001, VISA ••4500,
  $25/$40 fijos). Las filas de pago inventadas siguen (ver «Pendiente»); ya sin factura.
- **Tinkay:** RUC de ejemplo 1790016935001, sin .p12, «Obligado a llevar contabilidad = NO»
  (es S.A.S.), emisión automática activa, ambiente 1, facturas 010 y 011 en modo SIMULACIÓN.
  El checkout no pide cédula/RUC (se quitó el 23-nov): ≤ USD 50 sale a consumidor final y
  > USD 50 queda en BORRADOR, que el panel no permitía emitir. Las ventas de prueba muestran
  IVA 0 % incluso en chocolates (tarifa IVA de cada variante del catálogo).

## Riesgo corregido
El código inventaba facturas «AUTORIZADO» con número y clave de acceso que el SRI nunca recibió,
y las guardaba en `pag_detalle_transaccion.factura_electronica` y las mostraba al cliente:
- `asegurarFacturaElectronicaParaPago` (paso 3, número = pag_secuencial),
- `registrarPagoManualOperadorAction` y `liquidarValorPendienteOperadorAction` (número aleatorio 105–994),
- `confirmarPagoPluxAction` (respaldo «determinístico» derivado del identificador PLUX),
- historial de Tranqi (citas sin pago).
Ahora solo se muestra un comprobante real de `comun_facturacion.fac_comprobante`, con su estado
real; los resúmenes guardados sin `comprobante_id` uuid se ignoran.

## Nuevo
- `packages/comercio/src/acciones-comprobantes-sri.ts`: listar comprobantes por atender, emitir
  borrador con datos del comprador (`fac_fn_emitir`), reintentar devuelto/error
  (`fac_fn_reintentar`), descartar borrador (`fac_fn_descartar_borrador`). Las RPC validan rol.
- `packages/comercio/src/componentes/BandejaComprobantesSri.tsx` y montaje en
  `apps/tinkay-web/app/panel/facturacion/page.tsx` (solo operador/admin).

## Pendiente
- Configuración del emisor Tinkay (RUC, razón social, contabilidad, régimen, dirección) y .p12.
- Tarifa IVA por producto del catálogo de Tinkay (decisión del contador).
- Decidir si el checkout vuelve a pedir datos de facturación opcionales.
- Tranqi: quitar las filas de pago sintéticas desde citas y el forzado a APROBADO por cercanía de 30 min.
- Notas de crédito / anulación desde el panel (las RPC existen; falta pantalla).

## Tinkay: factura bajo demanda (decisión del negocio, 22-dic-2026)
La facturación de Tinkay NO es automática: se emite desde el pedido, con una sola línea
«Flores Naturales», IVA 0 %, por el valor total del pedido.
- `supabase/migrations/20261222000003_tinkay_factura_bajo_demanda_flores_naturales.sql`:
  `emi_emision_automatica = false` para tinkay; RPC `com_fn_facturar_pedido_bajo_demanda`
  (total tomado de `com_proforma.prf_total`, una factura viva por pedido, vínculo en
  `cmp_detalle_comprobante.proforma_id` y `prf_detalle_proforma.factura_sri`, forma de pago SRI);
  RPC `com_fn_obtener_factura_pedido`.
- `acciones-comprobantes-sri.ts`: `facturarPedidoBajoDemandaAction`, `obtenerFacturaPedidoAction`
  (enlaces firmados de 10 min al RIDE y XML del bucket `facturacion`, solo tras validar el rol).
- `SeccionFacturaPedidoSri.tsx` en `ModalDetallePedidoCompleto` (prop `facturacionBajoDemanda`),
  pasada por `BandejaPedidosTienda` desde `apps/tinkay-web/app/panel/pedidos/page.tsx`.
- Consumidor final solo hasta USD 50 (regla SRI); por encima se exige cédula, RUC o pasaporte.

- Regla temporal mientras Tinkay se califica como artesano: siempre un solo detalle «Flores Naturales», sin IVA. Sin IA en ningún paso.
