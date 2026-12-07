# Cierre de tarea — Menú Principal y Controles de Entregas Exequiales (Tinkay)

**Fecha:** 2026-12-07  
**Rama:** `master` (Trunk-Based Development)

## Resumen de cambios

1. **Menú Principal de accesos rápidos (`/panel` — `apps/tinkay-web`):**
   - `apps/tinkay-web/app/panel/layout.tsx`: renombrados ítems de navegación a `"Menú Principal"`, `"Chat Ventas"` y `"Entregas Exequiales"` manteniendo `"Taller"`.
   - `apps/tinkay-web/app/panel/page.tsx`: vista inicial protagonista **"Menú Principal — Accesos Rápidos"** para `SUPERADMIN`, `ADMINISTRADOR` y `OPERADOR` con tarjetas directas hacia **Chat Ventas** (`/panel/conversaciones`), **Entregas Exequiales** (`/panel/entregas`) y **Taller** (`/panel/taller`), dejando módulos secundarios y configuración agrupados debajo en bloque colapsable `<details>`.
   - `apps/tinkay-web/app/panel/entregas/page.tsx`: título y descripción actualizados a *Entregas Exequiales e Informes*.

2. **Reglas de negocio puras y zona horaria Ecuador (`packages/comercio/src/operaciones-taller.ts` y `operaciones-taller.test.ts`):**
   - Constante `RESPONSABLE_ENTREGA_POR_ASIGNAR = "Por asignar"`.
   - Helpers de fechas Ecuador (`America/Guayaquil`): `obtenerFechaYmdEcuador`, `obtenerRangoMesActualEcuador`, `obtenerFechaHoraLocalEcuadorInput`, `construirIsoFechaEcuador`, `esFechaDentroDeMesActualEcuador`.
   - Helpers de control y completado: `esSalaOficinaSinRestriccion`, `esServicioSetCondolencias`, `esResponsableEntregaPendiente`, `entregaTieneDatosPendientes`, `evaluarControlDiarioSetCondolencias`.
   - Pruebas unitarias en `packages/comercio/src/operaciones-taller.test.ts` validando límite diario por sala, excepción en `Capilla / Oficina`, detección de pendientes y rango del mes actual en Ecuador.

3. **Controles operativos en `ConsolaConfirmacionEntregas.tsx`:**
   - **Control diario de `Set condolencias` por sala:** evalúa online + cola offline para la fecha seleccionada; en `Capilla / Oficina` permite múltiples entregas sin restricción; en `Sala 1` a `Sala 4` muestra badge de registros del día, aviso preventivo y modal de confirmación explícita antes de guardar un adicional.
   - **Reporte rápido sin nombres ni responsable:** formulario Exequial enfocado en fecha, sala, servicio y foto; campos complementarios colapsables por defecto con chip opcional `Usar mi nombre`. Sin responsable guarda `"Por asignar"` (sin sobrescribir con el usuario autenticado ni estampar `"Por asignar"` sobre la foto).
   - **Completado posterior por administrador:** badge `Datos pendientes`, filtro `Por completar (N)` en `Órdenes Exequiales` e `Histórico`, botón `Completar` en tablas e informe previo, limpieza de placeholders al abrir modal de edición y corrección de `datetime-local` a hora Ecuador.
   - **Registro retroactivo de entregas previas del mes en curso:** selector `Hoy` / `Fecha previa (mes)` limitado al mes calendario en curso en Ecuador, con carga directa de imagen sin exigir GPS en vivo y opción configurable de estampar o conservar la imagen original.

4. **Gobernanza:**
   - Actualizado `gobernanza/productos/tinkay/especificacion-funcional.md` (`TNK-005`).

## Verificación ejecutada
- `pnpm --filter @eco/comercio test`: 24 archivos, 155 pruebas en verde.
- `pnpm --filter @eco/comercio typecheck`: `tsc --noEmit` sin errores.
- `pnpm --filter tinkay-web typecheck`: `tsc --noEmit` sin errores.
- `pnpm --filter tinkay-web exec eslint app/panel/page.tsx app/panel/layout.tsx app/panel/entregas/page.tsx`: 0 errores.
- `pnpm --filter tinkay-web build`: `next build` completado sin errores (17 rutas estáticas + rutas dinámicas).
- Verificación sin clases Tailwind en archivos TSX modificados: únicamente `style={{ ... }}` inline y clases nativas existentes.
