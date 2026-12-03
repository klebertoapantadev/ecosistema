# Cierre de tarea — Mapa de clientes muestra solo la zona gratuita

**Fecha:** 2026-12-03  
**Rama:** `master` (Trunk-Based Development)

## Resumen de cambios

- **`packages/comercio/src/componentes/SelectorUbicacionEntrega.tsx`:**
  - El mapa de selección de entrega (tanto vista compacta como modal ampliado `Seleccionar Ubicación de Entrega`) ahora filtra siempre las zonas dibujadas a **únicamente las zonas activas gratuitas** (`z.activo && z.modoCobro === "GRATIS"`), independientemente de si el usuario autenticado tiene rol staff o cliente (con prop opcional `mostrarTodasLasZonasEnMapa` en `false` por defecto).
  - Todas las demás zonas configuradas (`Entrega 5km`..`24km`, valles, tarifas fijas y cálculo por km) permanecen intactas en `config.zonas` y siguen cotizando automáticamente en `cotizarEnvioDesdeEntradaAction` y siendo visibles/editables en `/panel/logistica` (`FormularioLogisticaCobertura.tsx`).
- **`packages/comercio/src/componentes/MapaCoberturaPichincha.tsx`:**
  - Agregada prop opcional `mostrarVerticesResaltada` (`true` por defecto para administración en `/panel/logistica`; `false` desde `SelectorUbicacionEntrega.tsx` para ocultar los puntos blancos de edición de vértices en el mapa del cliente).
- **Gobernanza:** Actualizada la sección `TNK-002` en `gobernanza/productos/tinkay/especificacion-funcional.md`.
