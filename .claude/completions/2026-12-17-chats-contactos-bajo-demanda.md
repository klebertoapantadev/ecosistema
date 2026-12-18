# 2026-12-17 — Chats Tinkay: directorio de clientes bajo demanda (rendimiento + privacidad)

## Problema (medido en producción)
- `/panel/conversaciones` pesaba ~2,2 MB de HTML: serializaba ~2 280 contactos completos (nombre, correo, teléfono, identificación, montos, notas) para cualquier rol con acceso a Chats.
- La consola guardaba ese tablero completo en `localStorage` (`eco_omnicanal_tablero_<negocio>`) de cada navegador.

## Cambios
- `packages/comercio/src/acciones-omnicanal.ts`:
  - `obtenerTableroOmnicanalAction(negocio, { incluirContactos?: boolean })`. Con `incluirContactos: false`: `usuariosYClientes: []`, `totalContactos` y cada conversación con su `contactoVinculado` (mismo criterio que la consola: usuarioId → clienteId → correo). Sin la opción: igual que antes (FastFix, Margaritas).
  - Nueva `obtenerContactosOmnicanalAction(negocio)`: directorio completo, mismos permisos.
  - La lógica anterior pasa a `obtenerTableroOmnicanalCompleto` (interna, sin cambios).
- `packages/comercio/src/omnicanal.ts`: `ConversacionOmnicanal.contactoVinculado?`.
- `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx`: prop `contactosBajoDemanda` (default `false`): recarga sin directorio y conserva el ya pedido; pide el directorio solo al abrir Clientes o Estadísticas; la caché local nunca guarda contactos (y la de antes se sobrescribe); el contacto de la conversación activa sale de `contactoVinculado`; la pestaña Clientes muestra `totalContactos`.
- `apps/tinkay-web/app/panel/conversaciones/page.tsx`: SSR con `{ incluirContactos: false }` + `contactosBajoDemanda`.
- `apps/tinkay-web/app/panel/page.tsx`: SIN cambios en esta entrega (la tarjeta de chats del Inicio corre solo en el servidor; puede pasar `{ incluirContactos: false }` más adelante, ya es compatible).

## Verificación pendiente
- typecheck/build; medir el HTML de /panel/conversaciones antes/después; revisar Clientes, Estadísticas, ficha del cliente en un chat y localStorage.

## Siguiente (opcional)
- Búsqueda y paginación del directorio en el servidor (hoy, al abrir Clientes, aún llega completo).
