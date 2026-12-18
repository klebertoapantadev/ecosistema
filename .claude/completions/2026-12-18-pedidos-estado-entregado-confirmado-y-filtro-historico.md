# 2026-12-18 — Estado `Entregado - Confirmado` y filtro de histórico en Pedidos Tienda

## Objetivo
Incorporar el estado **`Entregado - Confirmado` (`ENTREGADO_CONFIRMADO`)** en la consulta operativa de pedidos (`/panel/pedidos`) y ocultar por defecto los pedidos históricos ya cerrados:
- Todos los pedidos en estado **`ENTREGADO_CONFIRMADO`**.
- Todas las entregas de **Exequiales** (`EXEQUIALES` / `EXEQUIALES_LLAMADA`) en estado **`ENTREGADO`**.

El usuario puede habilitarlos en cualquier momento mediante el checkbox **`Incluir entregados`** para consultarlos o buscarlos bajo demanda.

## Cambios realizados
1. **Migración SQL (`supabase/migrations/20261218000005_estado_entregado_confirmado.sql`):**
   - Aplicada en Supabase (`oaybbpdxhlxjbpwnoymy`). Añade `{ valor: "ENTREGADO_CONFIRMADO", etiqueta: "Entregado - Confirmado", colorFondo: "#ECFDF5", colorTexto: "#065F46", orden: 75, activo: true, visibleEnTaller: false }` a los registros de `comun_configuracion.cfg_negocio` que ya persistían `estados_pedidos` (`tinkay`).
2. **Dominio y acciones (`packages/comercio`):**
   - `src/operaciones-taller.ts`: agregado `ENTREGADO_CONFIRMADO` a `ESTADOS_OCULTOS_TALLER_DEFECTO`, `ESTADOS_PEDIDO_DEFECTO`, `ESTADOS_PEDIDO_CONFIRMADO`, inyección automática en `normalizarEstadosPedidosConfig` si existe `ENTREGADO` sin `ENTREGADO_CONFIRMADO`, y nuevo helper `esPedidoHistoricoOcultoPorDefecto`.
   - `src/acciones-logistica.ts`: prioridad en `obtenerPedidosTiendaAction` para leer `ota_estado_pago === "ENTREGADO_CONFIRMADO"` antes de mapear `ota_estado_taller === "ENTREGADO"`, y soporte en `cambiarEstadoPedidoTiendaAction` manteniendo sincronizado `ota_estado_taller = 'ENTREGADO'` y `ota_estado_pago = 'ENTREGADO_CONFIRMADO'`.
   - `src/acciones-ventas-manuales.ts`: agregado `ENTREGADO_CONFIRMADO` en `ESTADOS_PAGO_CONFIRMADOS` para mantener consistencia en la proyección de ventas.
   - `src/operaciones-taller.test.ts`: pruebas unitarias de `normalizarEstadosPedidosConfig`, `esEstadoVisibleEnTaller` y `esPedidoHistoricoOcultoPorDefecto`.
3. **Interfaz de usuario (`packages/comercio/src/componentes/BandejaPedidosTienda.tsx`):**
   - Nuevo estado `incluirHistoricoEntregados` (`false` por defecto) que excluye de `baseActivaPedidos` a los pedidos históricos según `esPedidoHistoricoOcultoPorDefecto`, preservando cualquier acceso directo mediante `pedidoEnfocado`.
   - Checkbox **`Incluir entregados`** con badge de conteo en la barra superior (`.eco-pedidos-resumen-chips`) y dentro del panel **`Opciones`** (incluido en `restablecerOpciones` y en el contador de filtros activos), usando estilos en línea de React sin Tailwind.
4. **Gobernanza:**
   - Actualizada la sección de `pedidos_tienda` en `gobernanza/productos/tinkay/especificacion-funcional.md`.
