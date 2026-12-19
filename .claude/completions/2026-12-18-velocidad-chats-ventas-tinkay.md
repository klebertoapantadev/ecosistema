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

## Segunda vuelta (2026-12-19): ciclo sin fin y cola de Server Actions
Medición en producción tras e7a783f9: el tablero ya pesa 228 KB (antes ~680), pero:
- La consola recargaba el tablero cada ~11 s sin parar, y cada recarga tardaba 11–25 s.
- Causa raíz: `com_fn_omnicanal_obtener_mensajes` hace `UPDATE agc_conversacion set
  cnv_no_leidos_asesora = 0` en CADA lectura (aunque ya sea 0) → Realtime
  (`postgres_changes` en agc_conversacion) → la consola relee mensajes y recarga el
  tablero → nuevo UPDATE… Con varias personas en Chats, la base queda ocupada todo el
  tiempo (también por eso la página de Chats tardaba 25 s y el Inicio 18 s).
- Además Next.js ejecuta las Server Actions de una en una: abrir un chat o enviar un
  mensaje esperaba detrás de la recarga del tablero (hasta 25 s).

Cambios:
- `supabase/migrations/20261219000001_omnicanal_leer_mensajes_sin_update_innecesario.sql`:
  el UPDATE solo corre si hay no leídos (único cambio en la función).
- `ConsolaVentasOmnicanal.tsx`: ignora el eco Realtime de la propia lectura (5 s, misma
  conversación); con `recargasLigeras`: tablero como máximo cada 20 s, nada con la pestaña
  oculta y suscripción de `agc_mensaje` filtrada por `msg_negocio`. Prop nueva `urlTablero`:
  recargas por fetch a una ruta GET en vez de Server Action.
- `apps/tinkay-web/app/api/omnicanal/tablero/route.ts` (nuevo): GET con los mismos permisos
  que la página (`consola_chat`) y cabecera `Server-Timing`.
- `apps/tinkay-web/app/panel/conversaciones/page.tsx`: pasa `urlTablero="/api/omnicanal/tablero"`.
