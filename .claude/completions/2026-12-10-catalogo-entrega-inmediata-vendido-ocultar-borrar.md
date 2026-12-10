# Cierre: Marcar Vendidos de Entrega Inmediata con Ocultar, Borrar y Reactivar en Catálogo

- **Fecha:** 2026-12-10
- **Alcance (`TNK-005`, `@eco/comercio`, `tinkay-web`, `supabase`):**
  1. **RPC transaccional de reactivación (`supabase/migrations/20261210000001_rpc_reactivar_entrega_inmediata.sql`):**
     - `comun_comercio.com_fn_reactivar_entrega_inmediata(p_negocio, p_producto_id, p_stock)` habilitado para `SUPERADMIN`, `ADMINISTRADOR`, `OPERADOR`, `TALLER` y `VENTAS` activos; limpia `motivo_baja_inmediata` / `baja_inmediata_en`, reactiva el producto (`pro_activo = true`) y sus variantes (`var_activo = true`, `stock_inmediato >= 1`), aplicada en vivo en Supabase (`oaybbpdxhlxjbpwnoymy`).
  2. **Acciones de servidor (`acciones-operaciones-taller.ts`, `acciones.ts`):**
     - `reactivarEntregaInmediataAction` y `marcarVendidoEntregaInmediataAction` (`"OCULTAR"` vs `"BORRAR"`).
     - `alternarActivoProductoAction` sincroniza automáticamente `com_fn_reactivar_entrega_inmediata` / `com_fn_descartar_entrega_inmediata` y `var_activo` cuando el producto es de Entrega Inmediata.
  3. **Interfaz de Catálogo Comercial y Galería Inmediata (`CatalogoProductosComercio.tsx`, `ConsolaEntregaInmediata.tsx`):**
     - En Catálogo Comercial (`/panel/catalogo-productos`), los productos de Entrega Inmediata activos muestran el botón **`Vendido`**, abriendo el modal de decisión con **`Ocultar`** (marca `VENDIDO_TIENDA`, permite volver a activar si se arma idéntico) o **`Borrar`** (`ModalConfirmarEliminacion` con confirmación escrita).
     - En productos inactivos/vendidos de Entrega Inmediata, el banner muestra `✅ VENDIDO — Oculto` (o `⚪ INACTIVO — Oculto al público`) junto con botones **`Reactivar`** y **`Borrar`**. En `/panel/entrega-inmediata` (`ConsolaEntregaInmediata.tsx`) el historial también incorpora **`Reactivar`**.

- **Archivos creados / modificados:**
  - `supabase/migrations/20261210000001_rpc_reactivar_entrega_inmediata.sql`
  - `packages/comercio/src/acciones-operaciones-taller.ts`
  - `packages/comercio/src/acciones.ts`
  - `packages/comercio/src/componentes/CatalogoProductosComercio.tsx`
  - `packages/comercio/src/componentes/ConsolaEntregaInmediata.tsx`
  - `gobernanza/productos/tinkay/especificacion-funcional.md`
