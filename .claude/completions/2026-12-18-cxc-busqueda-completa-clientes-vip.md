# 2026-12-18 — Búsqueda completa de clientes VIP / Directorio en Cuentas por Cobrar y Nuevo Pedido

## Problema reportado
El cliente **`Cliente Nicolas Custode 2`** (`+593960901724`) existía en `comun_comercio.com_cliente` (y en el directorio omnicanal), pero no aparecía al buscarlo en **Cuentas por Cobrar → Clientes con Crédito**.

## Causa raíz
1. `obtenerPanelCuentasPorCobrarAction` cargaba un bloque fijo de 700 clientes (`limit(700)`) ordenados alfabéticamente por `cli_nombre`, y la búsqueda del tab **Clientes con Crédito** solo filtraba ese subconjunto en memoria. Con **2,174** clientes activos en `tinkay`, los nombres a partir de `Cliente D...`/`E...` en adelante (como `Cliente Nicolas Custode 2`) quedaban fuera del corte inicial.
2. Contactos presentes en `comun_agentes.agc_contacto_directorio` sin `cdo_cliente_id` asignado tampoco eran consultados.
3. `obtenerOpcionesPedidoManualAction` también truncaba `com_cliente` con `limit(600)`.

## Cambios aplicados
1. **Habilitación inmediata en Supabase (`oaybbpdxhlxjbpwnoymy`):**
   - `Cliente Nicolas Custode 2` (`cli_id = 60a49359-63ec-4dd7-b5f7-70126b2ee248`, `+593960901724`) actualizado con `cli_tiene_credito = true` y `cli_etiqueta_credito = 'VIP'`.
2. **Backend y tipos (`@eco/comercio`):**
   - `packages/comercio/src/cuentas-por-cobrar.ts`: campo opcional `directorioId?: string | null` en `ClienteCreditoCxC`.
   - `packages/comercio/src/acciones-cuentas-por-cobrar.ts`:
     - Nueva acción `buscarClientesParaCreditoAction` con búsqueda server-side en `com_cliente` (nombre, teléfono, correo y últimos 9 dígitos sin límite de las 700 filas) + fallback deduplicado hacia `comun_agentes.agc_contacto_directorio` (`cdo_cliente_id IS NULL`).
     - `configurarCreditoClienteAction` soporta habilitar VIP directamente sobre contactos provenientes del directorio (`dir:<cdo_id>`), evitando duplicados por teléfono y vinculando `cdo_cliente_id`.
   - `packages/comercio/src/acciones-operaciones-taller.ts`: `obtenerOpcionesPedidoManualAction` ahora carga todos los clientes en bloques paginados de 1,000 filas (hasta 5,000) con los clientes con crédito primero.
3. **Interfaz (`packages/comercio/src/componentes/ConsolaCuentasPorCobrar.tsx`):**
   - Búsqueda en vivo con debounce de 280 ms contra `buscarClientesParaCreditoAction`, spinner de carga (`Loader2` + `.eco-spin`), insignia `Directorio` para contactos aún no enlazados y mensaje cuando no hay coincidencias.
4. **Gobernanza:**
   - Actualizada la nota de búsqueda completa en `TNK-011` dentro de `gobernanza/productos/tinkay/especificacion-funcional.md`.
