# Cierre de tarea: Histórico Exequiales Octubre 2026, Descargas PDF y Confirmación Escrita en Eliminaciones

**Fecha:** 2026-12-08  
**Rama:** `master`  
**Alcance:** Supabase (`ecosistema`), `@eco/primitivas`, `@eco/comercio`, `@eco/configuracion-negocio`, `@eco/gestion-usuarios`, `apps/tinkay-web`, `apps/tranqi-web`, `gobernanza/`.

## Cambios realizados

1. **Carga histórica real de Octubre 2026 (`TNK-005`):**
   - Procesados `INFORME_DE_SERVICIO_PROVEEDORES_OCTUBRE_1_con_fotos.docx` (20 órdenes, 36 fotos) e `INFORME_DE_SERVICIO_PROVEEDORES_OCTUBRE_2_con_fotos.docx` (27 órdenes, 42 fotos).
   - Imágenes optimizadas a JPEG en `apps/tinkay-web/public/evidencias-historico-oct-2026/` (`2.74 MB` totales).
   - Migración idempotente aplicada: `supabase/migrations/20261208000003_semilla_historico_exequiales_octubre_2026.sql` (`47` órdenes confirmadas + informes `INF-IESS-2026-OCT-01` e `INF-IESS-2026-OCT-02`).

2. **Mejoras operativas en Administración Exequiales (`ConsolaConfirmacionEntregas.tsx`, `operaciones-taller.ts`, `pdf-informe-iess.ts`):**
   - `Responsable de Entrega` ahora es opcional (`Entregador (Opcional)`): no bloquea confirmar órdenes ni emitir informes PDF y omite `"Por asignar"` en el grid, informes y PDF.
   - Grid de Admin simplificado con columna **`Sala / Coordinador`** (eliminada la repetición de la ubicación fija).
   - Descarga **PDF individual** por orden desde la fila, calendario, detalle e informes, y descarga **PDF por rango de fechas** (`Descargar PDF (N)`), con resolución automática de rutas relativas en `pdf-informe-iess.ts`.
   - Eliminado el botón de basura de las filas y tarjetas de calendario en Admin Exequiales; permanece dentro de `Ver / Editar Entrega`.

3. **Estándar transversal de confirmación escrita al eliminar (`@eco/primitivas`):**
   - Creado `ModalConfirmarEliminacion` y `validarTextoConfirmacionEliminacion` en `packages/primitivas/src/ModalConfirmarEliminacion.tsx`.
   - Cableada confirmación escrita (`"Eliminar"` o ID/código del registro) en todas las pantallas destructivas de `@eco/comercio`, `@eco/configuracion-negocio`, `@eco/gestion-usuarios`, `apps/tinkay-web` y `apps/tranqi-web`.

4. **Gobernanza:**
   - Actualizados `gobernanza/productos/tinkay/especificacion-funcional.md` (`TNK-005`) y `gobernanza/estandares/01-convenciones-codificacion.md` (§10).

## Verificación

- `pnpm --filter @eco/primitivas typecheck` ✅
- `pnpm --filter @eco/comercio test` ✅
- `pnpm --filter @eco/comercio typecheck` ✅
- `pnpm --filter @eco/configuracion-negocio typecheck` ✅
- `pnpm --filter @eco/gestion-usuarios typecheck` ✅
- `pnpm --filter tinkay-web typecheck` ✅
- `pnpm --filter tranqi-web typecheck` ✅
- `pnpm --filter tinkay-web build` ✅
