# 2026-12-18 — Edición/eliminación de CxC, venta en fecha de pago (incl. abonos parciales) e informe PDF

## Cambios realizados
1. **Migración SQL (`supabase/migrations/20261218000006_cxc_edicion_eliminacion_y_fecha_pago.sql`, aplicada en `oaybbpdxhlxjbpwnoymy`):**
   - `com_fn_registrar_cargo_retroactivo_credito`: admite clasificación `CONDOLENCIAS`.
   - `com_fn_registrar_abono_cuenta_cobrar`: actualiza `ota_pagado_en` con la fecha del pago (`p_fecha_pago`) tanto en abonos parciales (`CREDITO_PARCIAL`) como totales (`PAGADO`), manteniendo intacta `ota_fecha_entrega`.
   - `com_fn_actualizar_cuenta_cobrar`: permite editar fecha de entrega, valor (`>= montoPagado`), tipo de servicio, detalle y observaciones recalculando `ota_estado_pago`.
   - `com_fn_eliminar_cuenta_cobrar`: borrado lógico seguro en `com_orden_taller`, bloqueado si ya tiene abonos aplicados.
2. **Ventas en fecha de pago y abonos parciales (`packages/comercio/src/ventas-manuales.ts`, `acciones-ventas-manuales.ts`, `ConsolaVentasManuales.tsx`):**
   - Nueva categoría/origen `COBRO_CXC` (**`Cobro Valores Pendientes`**).
   - `obtenerPanelVentasManualesAction` excluye órdenes de crédito impagas de `ventasDesdePedidos` y proyecta cada cobro de `com_cuenta_cobrar_abono` (`CLIENTE_CREDITO`) en su `cca_fecha_pago` por el monto efectivamente abonado (p. ej. abono de `$50` sobre deuda de `$100` registra venta de `$50` y conserva `$50` pendiente en CxC).
3. **Informe PDF y UI de CxC (`pdf-informe-cxc.ts`, `cuentas-por-cobrar.ts`, `acciones-cuentas-por-cobrar.ts`, `ConsolaCuentasPorCobrar.tsx`):**
   - Generador `generarPdfInformeCuentasPorCobrar` con `pdf-lib` para descarga global/filtrada (`Informe PDF` en cabecera) o individual por cliente/convenio (`PDF` en cada tarjeta).
   - En `Detalle Pendientes`: visualización de `Últ. pago`, monto abonado vs. total, botón **`Abonar`**, **`Editar`** y **`Eliminar`** (con confirmación escrita `Eliminar` o código del ítem vía `validarTextoConfirmacionEliminacion`).
   - En modal **`Registrar Cobro`**: campo rápido `Monto a Abonar (USD)` con atajos `Abono 50%` y `Pago Total` repartiendo FIFO con `distribuirAbonoFifo`, más vista en vivo de `Venta a registrar el <fecha>` y `Saldo pendiente restante`.
4. **Pruebas y gobernanza:**
   - `packages/comercio/src/cuentas-por-cobrar.test.ts` y actualización de `TNK-011` en `gobernanza/productos/tinkay/especificacion-funcional.md`.
