# Cierre — Clientes con Crédito (VIP / Convenios), Despacho sin Pago Previo y Cuentas por Cobrar (`TNK-011`)

- **Fecha:** 2026-12-18
- **Rama:** `master`
- **Estado:** Implementado, probado (`35/35` unit tests, `typecheck` y `build` de `tinkay-web` y `margaritas-web` exitosos) y aplicado en Supabase (`oaybbpdxhlxjbpwnoymy`).

## Qué se implementó

1. **Base de Datos y RPCs (`supabase/migrations/20261218000003` y `20261218000004`):**
   - `comun_comercio.com_cliente`: columnas `cli_tiene_credito` y `cli_etiqueta_credito`.
   - `comun_comercio.com_orden_taller`: columnas `ota_cliente_id`, `ota_monto_pagado_usd` y `ota_pagado_en`.
   - Nuevas tablas `comun_comercio.com_cuenta_cobrar_abono` (`cca_*`) y `comun_comercio.com_cuenta_cobrar_aplicacion` (`cap_*`) con RLS estricto, triggers `aud_fn_auditar_tabla()` y política de Storage para `cxc-comprobantes/%`.
   - RPCs `SECURITY DEFINER`:
     - `com_fn_configurar_credito_cliente` (solo `ADMINISTRADOR` / `SUPERADMIN`)
     - `com_fn_registrar_cargo_retroactivo_credito` (`OPERADOR` / `ADMINISTRADOR` / `SUPERADMIN`, crea órdenes históricas ya entregadas `ENTREGADO` + `CREDITO_PENDIENTE`)
     - `com_fn_registrar_abono_cuenta_cobrar` (solo `ADMINISTRADOR` / `SUPERADMIN`, 1 cobro → N órdenes VIP o entregas Exequiales `>= 2026-12-01`)
   - RPCs omnicanal actualizados: `com_fn_omnicanal_obtener_tablero` y `com_fn_omnicanal_obtener_contexto_webhook_whatsapp` devuelven `tieneCredito`, `etiquetaCredito` y `clienteId`.
   - Preconfiguración de widget `cuentas_por_cobrar` en `seg_widget` y `seg_rol_widget` (`VENTAS`, `OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN`) para `tinkay` y `margaritas`.

2. **Flujo Omnicanal WhatsApp (ARIA) y Consola (`@eco/comercio`):**
   - `omnicanal.ts` y `acciones-omnicanal.ts`: soporte de `CREDITO_PENDIENTE` y detección `esClienteCredito` para coordinar fecha, horario, GPS y receptor/fallecido+sala sin pedir pago ni emitir botones de pago.
   - `ModalFichaClienteOmnicanal.tsx`: toggle Admin para habilitar/revocar crédito (`VIP`, `Corporativo`, `Convenio`) y vista de solo lectura para otros roles.
   - `ConsolaVentasOmnicanal.tsx`, `PanelCamposVentaChat.tsx`, `acciones-operaciones-taller.ts` y `ConsolaEnvioPedidosTaller.tsx`: badges `★ VIP · Crédito`, selección de cliente con crédito y despacho directo a Taller con `estadoPago = CREDITO_PENDIENTE` y `metodoPago = CREDITO`.

3. **Módulo Cuentas por Cobrar y Sincronización con `/panel/ventas`:**
   - `cuentas-por-cobrar.ts`, `acciones-cuentas-por-cobrar.ts` y `ConsolaCuentasPorCobrar.tsx`:
     - Cartera consolidada de clientes VIP/crédito + entregas de Exequiales IESS desde `2026-12-01` a `$19.50` c/u (todo hasta `2026-11-30` queda liquidado según corte confirmado).
     - Estado de cuenta copiable para WhatsApp, cargos retroactivos y cobros consolidados/parciales con respaldo fotográfico.
   - `ventas-manuales.ts`, `acciones-ventas-manuales.ts` y `ConsolaVentasManuales.tsx`: proyección en vivo `esCreditoAuto` sin doble conteo al cobrar en CxC.
   - Registro completo del widget `cuentas_por_cobrar` en `tinkay-web`, `margaritas-web` y `@eco/gestion-usuarios`.
