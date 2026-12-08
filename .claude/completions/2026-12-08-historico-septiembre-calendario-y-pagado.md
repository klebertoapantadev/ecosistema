# Cierre: Histórico Septiembre 2026, Calendario con Rango y Alertas, y Estado Facturada/Pagada

- **Fecha:** 2026-12-08
- **Alcance (`TNK-005`, `tinkay-web` / `@eco/comercio`):**
  1. **Importación histórica Septiembre 2026 (`supabase/migrations/20261208000004_historico_septiembre_2026_y_facturado_pagado.sql`):**
     - `INF-IESS-2026-SEP-01`: 25 órdenes (`OT-SEP1-01`..`OT-SEP1-25`) parseadas desde `INFORME_DE_SERVICIO_PROVEEDORES_septiembre1.docx` (omitidas 10 secciones en blanco de plantilla, regularizado registro `#6` con fallecido `"Por confirmar (Capilla / Oficina)"` y fechas `#12`/`#25`).
     - `INF-IESS-2026-SEP-02`: 21 órdenes (`OT-SEP2-01`..`OT-SEP2-21`) + 32 evidencias JPEG optimizadas en `apps/tinkay-web/public/evidencias-historico-sep-2026/` parseadas desde `INFORME_DE_SERVICIO_PROVEEDORES_SEPTIEMBRE_2_con_fotos.docx`.
     - Coordinadora `"Sonia Posso"` incorporada a `COORDINADORES_IESS_DEFECTO` y `coordinadores_iess`.
  2. **Estado `Facturada y Pagada` para todo el histórico (Septiembre y Octubre 2026):**
     - Actualización en Supabase (`INF-IESS-2026-SEP-01`, `SEP-02`, `OCT-01`, `OCT-02` y sus 93 órdenes históricas) con `facturado = true`, `pagado = true` y etiqueta `"Facturada y Pagada (Histórico)"`.
     - Ampliación de `com_fn_actualizar_factura_informe` y `actualizarFacturaInformeAction` con soporte para `pagado` y `fechaPago`, reflejado en badges `✅ Pagada` / `🧾 Facturada` en `Lista`, `Calendario mes` e `Informes`, además del checkbox `Factura pagada` en el modal `Factura del Periodo`.
  3. **Mejoras en `Calendario mes`, `Lista` y descarga masiva de PDF con alertas (`ConsolaConfirmacionEntregas.tsx`, `operaciones-taller.ts`):**
     - Barra **`Meses con órdenes`** (`obtenerMesesConEntregasEcuador`) con salto directo a `Sep 2026 (46)`, `Oct 2026 (47)`, `Dic 2026 (...)` e indicador de faltantes `⚠`.
     - Selector **`Rango PDF`** (`Desde`, `Hasta`, `Todo el mes`, `Desde aquí`, `Hasta aquí`) integrado en `Calendario mes` + botón `Descargar PDF (N)` unificado en `Calendario mes`, `Lista` e `Informes`.
     - **Modal de alertas (`evaluarAlertasInformesExequiales`):** Antes de descargar un lote de informes en rango, verifica cada orden e informa qué órdenes tienen datos o foto faltante (`Nombre de fallecido`, `Fotografía de evidencia`, `Sala de entrega`, `Coordinador`), permitiendo saltar en 1 clic a `Editar` o continuar con `Descargar igual (N)`.

- **Archivos modificados / creados:**
  - `apps/tinkay-web/public/evidencias-historico-sep-2026/` (32 archivos JPEG)
  - `supabase/migrations/20261208000004_historico_septiembre_2026_y_facturado_pagado.sql`
  - `packages/comercio/src/operaciones-taller.ts`
  - `packages/comercio/src/operaciones-taller.test.ts`
  - `packages/comercio/src/acciones-operaciones-taller.ts`
  - `packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx`
  - `gobernanza/productos/tinkay/especificacion-funcional.md`
