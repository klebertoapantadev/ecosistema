# 2026-12-18 — Chats Tinkay: carga del directorio resistente a refrescos

## Verificación en producción de cef6ed72 (directorio bajo demanda)
- HTML de /panel/conversaciones: 2 195 KB → 1 327 KB.
- localStorage `eco_omnicanal_tablero_tinkay`: 2 283 contactos (1,5 MB) → 0 contactos (718 KB); sigue en 0 después de abrir Clientes.
- 9 conversaciones llegan con `contactoVinculado` resuelto en el servidor; la pestaña Clientes muestra el total (2 393).
- Al abrir /panel/conversaciones?vista=usuarios directo, el directorio carga en ~4 s.

## Problema encontrado
- Al cambiar a la pestaña Clientes, la llamada `obtenerContactosOmnicanalAction` puede quedar abortada (net::ERR_ABORTED) cuando la página se refresca sola (notificación entrante → recarga RSC). Como solo se pedía una vez, la pestaña quedaba en "Todos (0)".

## Cambio
- `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx` (solo con `contactosBajoDemanda`): la carga tiene tiempo límite (25 s), captura el rechazo y reintenta hasta 3 veces; muestra "Cargando el directorio de clientes…" mientras tanto y un error claro si no lo logra.

## Pendiente (siguiente)
- El HTML sigue en ~1,3 MB por `pedidosWeb` (215 pedidos, ~520 KB, incluye el token público de cada pedido). Candidato a cargar bajo demanda en la pestaña Compras.
- En la consola del navegador aparecen errores previos: React #418 (diferencia de texto servidor/cliente) y algunos 502 de Vercel.
