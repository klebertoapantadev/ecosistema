# Velocidad de Chats de ventas (Tinkay) — 2026-12-18

## Diagnóstico (producción, consola abierta 40 s)
- 3 recargas completas del tablero en 40 s: ~680 KB y ~8 s cada una (2 054 KB, 24 s en total).
- Causa 1: cada INSERT en `comun_agentes.agc_mensaje` (de cualquier conversación) disparaba
  `recargarTablero(true)` a los 900 ms, sin control de peticiones en curso: se encadenaban
  recargas completas en paralelo.
- Causa 2: cada recarga traía los 215 pedidos web completos (~520 KB) aunque la bandeja solo
  usa las compras de la conversación abierta y unos contadores.
- Causa 3: la RPC `com_fn_omnicanal_obtener_tablero` empareja cada conversación (hasta 250)
  con `com_cliente` por `agc_fn_ultimos9_telefono(cli_telefono)` sin índice (recorrido
  completo por conversación). El directorio cruza `seg_usuario` por `lower(usu_correo)` sin índice.
- Además los pedidos se pedían ANTES de la RPC (tiempos sumados).

## Cambios
- `packages/comercio/src/acciones-omnicanal.ts`
  - `obtenerTableroOmnicanalAction(negocio, { incluirPedidos: false })`: sin la lista de
    pedidos; cada conversación trae `comprasVinculadas` y el tablero `resumenPedidosWeb`
    (total, registrados, monto). Sin la opción, igual que antes (otras marcas).
  - Nueva `obtenerPedidosWebOmnicanalAction(negocio)` para pedir la lista bajo demanda.
  - Pedidos y RPC del tablero ahora en paralelo.
- `packages/comercio/src/omnicanal.ts`: campo opcional `comprasVinculadas` en `ConversacionOmnicanal`.
- `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx`
  - Para todas las marcas: una sola recarga del tablero a la vez; los pedidos que llegan
    mientras tanto se juntan en una recarga extra.
  - Prop nueva `recargasLigeras` (solo Tinkay): tablero sin pedidos; la lista se pide al abrir
    Compras, Estadísticas o la ficha de cliente; métricas desde `resumenPedidosWeb`; mensajes
    entrantes refrescan el chat abierto a los 900 ms y el tablero completo como máximo cada 12 s.
- `apps/tinkay-web/app/panel/conversaciones/page.tsx`: SSR con `incluirPedidos: false` y prop `recargasLigeras`.
- `supabase/migrations/20261218000008_omnicanal_indices_emparejamiento_telefono_correo.sql`:
  índice de expresión `(cli_negocio, agc_fn_ultimos9_telefono(cli_telefono))` (la función es
  IMMUTABLE) e índice `lower(usu_correo)`. Solo índices, sin cambios de datos.

## Pendiente sugerido
- Parámetro `p_incluir_directorio` en la RPC para no construir el directorio cuando se descarta.
- Filtrar la suscripción `postgres_changes` de `agc_mensaje` por negocio (hoy escucha todos).
- Inicio del panel (`app/panel/page.tsx`) llama al tablero completo solo para contar chats pendientes.
