# Cierre: Doble Clic/Toque para Editar en Grid Exequiales y Retorno con Atrás en Móvil

- **Fecha:** 2026-12-08
- **Alcance (`TNK-005`, `@eco/datagrid`, `@eco/comercio`, `tinkay-web`):**
  1. **Edición por doble clic / doble toque en `DataGrid` (`packages/datagrid/src/DataGrid.tsx`):**
     - Nueva propiedad opcional `alHacerDobleClickFila?: (fila: T) => void` en `DataGridProps<T>`.
     - Soporta tanto `onDoubleClick` en escritorio como doble toque rápido (`<= 360 ms` en `onTouchEnd`, cancelado si hubo `onTouchMove` de desplazamiento) en móviles, ignorando clics sobre controles interactivos internos (`button`, `a`, `input`, `select`, `textarea`, `label`).
     - Cableada en los grids de órdenes exequiales e histórico de `ConsolaConfirmacionEntregas.tsx` (`abrirModalEdicionEntrega`) para roles administrador/operador.
  2. **Botón Atrás del móvil regresa al grid y no al menú principal (`ConsolaConfirmacionEntregas.tsx`):**
     - Al abrir `Ver / Editar Entrega`, `abrirModalEdicionEntrega` registra un estado temporal en el historial (`window.history.pushState({ ...state, __exequialEditModal: id }, "")`).
     - Un listener `popstate` intercepta el botón Atrás físico/gestual de Android/navegador mientras el modal está abierto y lo cierra regresando directamente al grid de pedidos en lugar de navegar atrás a `/panel`.
     - Cerrar el modal mediante `Cancelar`, clic fuera del formulario, `Guardar` o `Eliminar` (`cerrarModalEdicionEntrega`) sincroniza y limpia ese estado temporal del historial con `window.history.back()`.

- **Archivos modificados:**
  - `packages/datagrid/src/DataGrid.tsx`
  - `packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx`
  - `gobernanza/productos/tinkay/especificacion-funcional.md`
