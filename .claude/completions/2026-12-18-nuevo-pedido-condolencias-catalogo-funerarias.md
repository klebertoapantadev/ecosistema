# 2026-12-18 — Selector de catálogo de funerarias o edición manual en Nuevo Pedido (Condolencias)

## Cambio realizado
En `packages/comercio/src/componentes/ModalWizardPedidoAria.tsx`:
- Se carga el catálogo de ubicaciones frecuentes / funerarias activas mediante `obtenerConfiguracionLogisticaAction(negocio)` (con respaldo inicial de `UBICACIONES_FRECUENTES_FUNERARIAS_QUITO` para `tinkay` y `margaritas`).
- Cuando `Clasificación` es **`Condolencias` (`CONDOLENCIAS`)**, el bloque de **Sector / Dirección de Entrega** incorpora los modos **`Del catálogo (N)`** y **`Manual`**:
  - En **`Del catálogo`**, muestra un `SelectConBuscador` para elegir funeraria/camposanto y autocompleta automáticamente **Sector / Dirección de Entrega** y **Enlace Google Maps**, dejando ambos campos editables debajo para añadir sala o precisiones.
  - En **`Manual`**, permite ingresar o modificar libremente la dirección y enlace sin selección del catálogo.
