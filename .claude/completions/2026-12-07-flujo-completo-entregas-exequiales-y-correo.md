# Cierre de Tarea — Flujo Completo Exequiales (Salas, Doble Foto, Galería, Confirmado e Informe por Correo)

**Fecha:** 2026-12-07
**Producto:** Tinkay Floristería (`tinkay-web` / `@eco/comercio`)
**Requerimiento:** `TNK-005`

## Resumen de Cambios

1. **Orden Exequial Directo a Taller (`ConsolaEnvioPedidosTaller.tsx`, `ConsolaConfirmacionEntregas.tsx`, `acciones-operaciones-taller.ts`, `20261207000001`):**
   - Único campo requerido al crear la orden Exequial: **Hora máxima de entrega** (`HH:MM`), con botones rápidos `+1h`, `+2h`, `+3h`.
   - Sala (opcional; sin sala aparece en `Capilla / Oficina`), Persona Fallecida y Coordinador pasaron a ser opcionales.
   - Respaldo resiliente ante RPC legado si aún no se aplica la migración `20261207000001`.

2. **Pantalla de Captura en `/panel/entregas` (`ConsolaConfirmacionEntregas.tsx`, `operaciones-taller.ts`, `evidenciaImagenGps.ts`):**
   - Visualización directa de las 5 salas (`Sala 1` a `Sala 4` y `Capilla / Oficina`) con sus órdenes pendientes dentro de cada sala; las órdenes sin sala se muestran en `Capilla / Oficina` (único espacio que permite `N` órdenes pendientes).
   - Modo **`Solo Fotografía`**: toma/adjunta la foto, genera **Original + Georreferenciada** y habilita compartir ambas por WhatsApp sin crear orden.
   - Al registrar o actualizar con foto (online u offline con `fotoOriginalDataUrl` + `fotoDataUrl`), siempre se guardan ambas imágenes, la orden pasa automáticamente a estado **`Entregado`** (`ENTREGADA_PENDIENTE_INFORME` / taller `ENTREGADO`, corrigiendo casos como `OT-0010` bloqueados en `PROGRAMADA`), y se habilita el botón de WhatsApp adjuntando **Original + Georreferenciada**.

3. **Ver / Editar, Galería de Imágenes, Filtros, Estado `Confirmado` e Informe PDF por Correo:**
   - Filtros de estado en `Órdenes Exequiales`: **`Todas`**, **`Pendientes`**, **`Entregadas`**, **`Confirmadas`** y **`Por completar`**.
   - Modal **`Ver / Editar Entrega`**: galería **`Imágenes Cargadas`** con acciones para **Descargar**, **Agregar**, **Reemplazar**, **Quitar** y **Reenviar por WhatsApp** ambas fotografías.
   - Botón **`Confirmar Orden`**: valida datos completos, cambia el estado a **`Confirmado`** (`confirmado_operador = true`), genera el informe PDF individual y lo envía por correo electrónico a Tinkay con el número de orden, fecha y sala de entrega.
   - Edición de órdenes ya confirmadas (**`Guardar y Reenviar`**): actualiza la orden, regenera el PDF y reenvía automáticamente el correo actualizado a Tinkay.

## Archivos Modificados

- `supabase/migrations/20261207000001_exequiales_doble_foto_hora_maxima_y_estado_confirmado.sql`
- `packages/comercio/src/operaciones-taller.ts`
- `packages/comercio/src/operaciones-taller.test.ts`
- `packages/comercio/src/utils/evidenciaImagenGps.ts`
- `packages/comercio/src/acciones-operaciones-taller.ts`
- `packages/comercio/src/componentes/ConsolaEnvioPedidosTaller.tsx`
- `packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx`
- `gobernanza/productos/tinkay/especificacion-funcional.md`

## Verificación Ejecutada

- `pnpm --filter @eco/comercio test` (24 archivos, 156 pruebas aprobadas)
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web exec eslint app/panel/page.tsx app/panel/layout.tsx app/panel/entregas/page.tsx`
- `pnpm --filter tinkay-web build`
