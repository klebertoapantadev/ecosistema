# Cierre: Hora de Entrega Editable en Edición de Órdenes Exequiales

- **Fecha:** 2026-12-09
- **Alcance (`TNK-005`, `@eco/comercio`, `tinkay-web`):**
  - En el modal `Ver / Editar Entrega` de [ConsolaConfirmacionEntregas.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx), la **Ubicación** y la **Fecha de Entrega (`YYYY-MM-DD`, GMT -05:00)** continúan siendo de solo lectura, mientras que la **Hora de Entrega (`HH:MM`)** pasa a ser editable mediante `<input type="time">` sincronizado con `entregaEditando.fechaServicio` vía `construirIsoFechaEcuador(fechaEntregaYmd, nuevaHora)`.
  - Al pulsar `Guardar` o `Confirmar Orden`, `guardarEdicionEntrega` ya envía `fechaServicio` a `actualizarEntregaEvidenciaAction` y `com_fn_actualizar_entrega_evidencia` persiste `ent_fecha_servicio` en PostgreSQL.
  - Actualizada la especificación funcional `TNK-005` en [especificacion-funcional.md](file:///c:/IA/Ecosistema/gobernanza/productos/tinkay/especificacion-funcional.md).

- **Archivos modificados:**
  - `packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx`
  - `gobernanza/productos/tinkay/especificacion-funcional.md`
