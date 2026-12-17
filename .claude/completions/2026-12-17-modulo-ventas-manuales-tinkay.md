# Cierre: Módulo de Ventas Manuales, Ventas del Local y Validación de Transferencias

- **Fecha:** 2026-12-17
- **Alcance:** `supabase/migrations`, `packages/comercio`, `packages/gestion-usuarios`, `apps/tinkay-web`, `apps/margaritas-web`

## Qué se implementó
1. **Base de datos (`supabase/migrations/20261217000007_comun_comercio_ventas_manuales.sql`):**
   - Tabla `comun_comercio.com_venta_manual` (prefijo `vmn_`), índices parciales, RLS por rol (`VENTAS`, `OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN`) y trigger de auditoría `trg_auditoria_com_venta_manual`.
   - RPCs transaccionales `com_fn_cambiar_estado_venta_manual` (validar 👍 / anular / reabrir) y `com_fn_eliminar_venta_manual` (borrado lógico).
   - Política de Storage `ventas_comprobantes_insert_autenticado` en `comun-publico`.
   - Registro y preconfiguración del widget `ventas_manuales` en `seg_widget` y `seg_rol_widget`.
   - Carga inicial idempotente de 28 transferencias/ventas reales extraídas de los grupos WhatsApp *Validar transferencias* y *Validación de transferencias 2* (08/12–17/12/2026).
2. **Dominio, Server Actions e IA (`packages/comercio`):**
   - `ventas-manuales.ts`: catálogos (`TIPOS_ARREGLO_VENTA`, `METODOS_PAGO_VENTA`, `CUENTAS_DESTINO_VENTA`, `ORIGENES_VENTA`, `ESTADOS_VENTA_MANUAL`).
   - `acciones-ventas-manuales.ts`: lectura, alta con detección de duplicados, enlace a `com_orden_taller`, edición, validación/anulación vía RPC, eliminación vía RPC y análisis multimodal con ARIA Visión (`analizarComprobanteVentaIaAction`), incluyendo casos borde detectados en WhatsApp (collages de 2 comprobantes, correos Gmail Produbanco `MM/DD/YYYY`, PayPhone `Tinkay G&F` con base + recargo).
   - `ConsolaVentasManuales.tsx`: consola móvil-first con `@eco/datagrid`, KPIs reactivos, filtros, chips rápidos de tipo de arreglo, flujo `Venta Local` vs `Desde Pedido`, validación 👍 en 1 clic, confirmación de borrado escribiendo `ELIMINAR` y pestaña completa **Estadísticas y KPIs** (por tipo de arreglo, por cuenta/método, por responsable, por franja horaria y evolución diaria).
3. **Activación PWA Share Target y Registro End-to-End:**
   - Habilitado destino **Registrar Venta** en `/panel/compartir` (`SelectorDestinoCompartido.tsx`) y shortcut en `manifest.ts`.
   - Rutas `/panel/ventas` en `tinkay-web` y `margaritas-web`.
   - Preconfiguración completa en `catalogo-perfiles-negocio.ts`, `AdministracionPerfilesWidget.tsx`, `acceso-tinkay.ts`, `tinkay-web/app/panel/layout.tsx`, `tinkay-web/app/panel/page.tsx` y `margaritas-web/app/panel/layout.tsx`.
