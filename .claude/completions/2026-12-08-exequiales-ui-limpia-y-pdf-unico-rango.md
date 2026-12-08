# Cierre: UI Admin Exequiales Depurada y PDF Único Ordenado Solo por Rango

- **Fecha:** 2026-12-08
- **Alcance (`TNK-005`, `tinkay-web` / `@eco/comercio`):**
  1. **Eliminación de cabecera redundante en `/panel/exequiales-admin` (`ConsolaConfirmacionEntregas.tsx`):**
     - En `modoSoloAdmin`, se ocultó la barra superior redundante (`Consultas`, `+ Crear Orden +`, `Informes`, `En línea`, `Actualizar`) y el conmutador interno duplicado, reemplazándolos por **una sola barra superior limpia**: `Lista`, `Calendario mes`, `Informes (N)` y `+ Crear Orden` (más `Sincronizar (N)` únicamente cuando existan capturas offline pendientes).
  2. **Filtros de fecha acotados y descarga masiva de PDF restringida estrictamente a rango de fechas:**
     - En **`Lista`**: se eliminó la opción `Todas fechas` del selector rápido manteniendo exclusivamente `Hoy`, `Ayer`, `Semana (7 días)`, `Este mes` (activo por defecto) y `Rango definido`. El botón consolidado `Descargar PDF (N)` solo aparece cuando está seleccionado `Rango definido` con ambas fechas (`Desde` y `Hasta`); en el resto de filtros solo queda disponible la descarga individual `PDF` por fila.
     - En **`Calendario mes`**: el rango `Desde` / `Hasta` inicia vacío al abrir o cambiar de mes (`navegarCalendarioAMes`), se rellena únicamente si el usuario elige fechas o pulsa `Todo el mes` (`seleccionarTodoElMesEnRango`), incluye botón `Limpiar`, y el botón `Descargar PDF` permanece deshabilitado hasta tener un rango válido con entregas.
     - En **`Informes`**: `Descargar PDF` y `Generar Informe` requieren ambas fechas (`fechaInicioInf` y `fechaFinInf`).
  3. **PDF único consolidado, ordenado cronológicamente y con carátula paginada (`operaciones-taller.ts`, `pdf-informe-iess.ts`):**
     - Nueva función pura `ordenarEntregasPorFechaHoraAsc` para ordenar ascendentemente por fecha y hora de entrega (`fechaServicio`, desempate `capturadoEn` y `codigoOt`).
     - `generarPdfInformeQuincenalIess` ordena internamente las entregas antes de generar la carátula resumen y las fichas oficiales, y pagina automáticamente la tabla de resumen en hojas adicionales cuando el rango supera una página (`dibujarEncabezadoTablaResumen`), evitando cualquier corte de filas.

- **Archivos modificados:**
  - `packages/comercio/src/operaciones-taller.ts`
  - `packages/comercio/src/operaciones-taller.test.ts`
  - `packages/comercio/src/pdf-informe-iess.ts`
  - `packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx`
  - `gobernanza/productos/tinkay/especificacion-funcional.md`
