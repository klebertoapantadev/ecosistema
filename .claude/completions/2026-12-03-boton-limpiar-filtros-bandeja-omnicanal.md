# Ícono limpiar filtros en bandeja omnicanal (`ConsolaVentasOmnicanal`)

- **Fecha:** 2026-12-03
- **Archivo modificado:** `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx`
- **Cambio:**
  - Se calculan `cantidadFiltrosAvanzadosInbox`, `cantidadFiltrosInboxActivos` y `hayFiltrosInboxActivos` cubriendo todos los filtros activos de la bandeja (búsqueda, canal, vista/estado, línea WhatsApp, no leído, personales, etiqueta y asesor).
  - Se agrega `limpiarFiltrosInbox` que restablece todos los filtros al estado base (`Abiertos`, `Todos` los canales, sin búsqueda/etiqueta/asesor/línea/no leído).
  - En móvil, se muestra el ícono `FunnelX` inmediatamente a la derecha del botón `Filtros` (junto con el contador de filtros avanzados en el botón `Filtros`) siempre que haya al menos un filtro aplicado.
  - En escritorio/tablet, se muestra el mismo ícono `FunnelX` junto a los selectores de filtros cuando hay algún filtro aplicado, y en el estado vacío (`Sin conversaciones en este filtro`) se ofrece la acción rápida `Limpiar filtros`.
