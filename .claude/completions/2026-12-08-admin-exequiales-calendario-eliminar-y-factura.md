# Cierre de Tarea — Administración Exequiales: Eliminación, Fechas Anteriores, Ubicación Fija, Calendario y Factura Consolidada

**Fecha:** 2026-12-08
**Producto:** Tinkay Floristería (`tinkay-web` / `@eco/comercio`)
**Requerimiento:** `TNK-005`

## Resumen de Cambios

1. **Ubicación fija y Fecha/Hora de solo lectura (`operaciones-taller.ts`, `WizardEntregaExequial.tsx`, `ConsolaConfirmacionEntregas.tsx`, `acciones-operaciones-taller.ts`, `pdf-informe-iess.ts`):**
   - Exequiales usa siempre como ubicación fija no editable **`Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador`** (`UBICACION_FIJA_EXEQUIALES`) tanto en base de datos, PDF e informes como al estampar GPS manualmente al agregar/reemplazar imágenes.
   - Fecha y hora de entrega se muestran como **solo lectura** dentro de `Ver / Editar Entrega` y se utilizan invariablemente para el estampado GPS de fotos manuales.
   - Al capturar entregas en el Wizard (`/panel/entregas`), el responsable se asigna automáticamente con el **nombre del usuario autenticado**.

2. **Eliminación, Creación con Fechas Anteriores y Coordinadores Editables (`ConsolaConfirmacionEntregas.tsx`, `acciones-operaciones-taller.ts`, `20261208000002`):**
   - Administradores y operadores pueden **eliminar** órdenes exequiales desde la tabla, calendario o modal (`eliminarEntregaExequialAction` / `com_fn_eliminar_entrega_exequial`).
   - Pestaña **`Crear Orden`**: selector libre de fecha (permite **hoy o cualquier fecha anterior**), hora máxima, sala, servicio, fallecido y dropdown de **Coordinadores IESS** con botón **`Editar lista`** persistido en `com_convenio_entrega` (`guardarCoordinadoresConvenioAction`).
   - Pestaña **`Consultas`**: incluye vistas **`Lista`** y **`Calendario mes`** (`agruparEntregasPorDiaMesEcuador`).
   - Modal **`Ver / Editar Entrega`**: simplificado conservando únicamente Sala, Descripción (dropdown único + `Otros`), Fallecido, Coordinador editable, Responsable, Observaciones, Ubicación fija y Fecha/Hora de solo lectura (eliminados los campos tachados).

3. **Factura del Periodo Consolidado (`Informes` + `pdf-informe-iess.ts`, `20261208000002`):**
   - Agregado **`Fecha de Factura`** junto al **`Número de Factura`** en el formulario de emisión consolidada y acción **`Factura`** en el histórico de informes (`actualizarFacturaInformeAction` / `com_fn_actualizar_factura_informe`) para actualizar factura y fecha sobre periodos emitidos y regenerar el PDF oficial.

## Verificación Ejecutada

- `pnpm --filter @eco/comercio test`
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web exec eslint app/panel/entregas/page.tsx app/panel/exequiales-admin/page.tsx`
- `pnpm --filter tinkay-web build`
