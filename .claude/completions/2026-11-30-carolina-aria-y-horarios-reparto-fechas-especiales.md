# Cierre: Agente Carolina (ARIA WhatsApp) + Horarios de Reparto y Calendario de Fechas Especiales

**Fecha:** 2026-11-30  
**Alcance:** `supabase/`, `packages/comercio`, `packages/agentes-ia`, `apps/tinkay-web`, `apps/margaritas-web`, `consola.aria.midomo.site`, `gobernanza/productos/tinkay/agente-aria-whatsapp-ycloud.md`

## Cambios realizados

1. **Base de datos (`comun_comercio`) — Migración aplicada en `ecosistema` (`oaybbpdxhlxjbpwnoymy`):**
   - `supabase/migrations/20261130000002_horarios_reparto_y_fechas_especiales.sql`
   - Nueva tabla `comun_comercio.com_horario_especial_reparto` con RLS habilitado y trigger `aud_fn_auditar_tabla()`.
   - Extensión de `comun_comercio.com_fn_guardar_logistica_negocio` para persistir `horariosReparto` y sincronizar fechas especiales.
   - Nuevo RPC `comun_comercio.com_fn_horarios_reparto_fecha(p_negocio, p_fecha)` verificado para día normal (3 rangos), San Valentín `02-14` (2 rangos, sin hora exacta) y Día de la Madre `2027-05-09` (2 rangos, sin hora exacta).

2. **Dominio, Server Actions y UI de Logística (`packages/comercio`):**
   - `packages/comercio/src/logistica.ts`: tipos (`FranjaHorarioReparto`, `FechaEspecialReparto`, `ConfiguracionHorariosReparto`, `ResultadoHorariosRepartoFecha`), fábrica por defecto y `resolverHorariosRepartoParaFecha` (prioridad `FECHA_EXACTA` > `ANUAL_MES_DIA` > defecto, con filtrado automático de franjas vencidas si es hoy en hora Ecuador).
   - `packages/comercio/src/acciones-logistica.ts`: validación Zod, hidratación desde `com_horario_especial_reparto` y nueva acción `consultarHorariosRepartoFechaAction`.
   - `packages/comercio/src/componentes/EditorHorariosReparto.tsx` montado en `FormularioLogisticaCobertura.tsx` (100% estilos inline React, cero Tailwind).

3. **Checkout Web y MCP (`packages/agentes-ia`, `apps/tinkay-web`, `apps/margaritas-web`):**
   - Nueva herramienta MCP `consultar_horarios_entrega(fecha)` en `packages/agentes-ia/src/mcp-catalogo.ts`, conectada en `/api/mcp/catalogo` de `tinkay-web` y `margaritas-web`.
   - `ModalCheckoutTinkay.tsx` conectado a `resolverHorariosRepartoParaFecha` para poblar los rangos dinámicamente según fecha y mostrar aviso en fechas especiales.

4. **Consola ARIA (`consola.aria.midomo.site`):**
   - Agente `tinkay-mia-whatsapp` renombrado a **`Carolina · Tinkay WhatsApp`** (slug preservado).
   - Prompt Principal y las 7 Secciones de Sistema actualizadas: trato obligatorio de **usted**, respuestas cortas/humanizadas/directas, manejo de órdenes web `TNK-ORD-xxxx`, integración de `consultar_horarios_entrega` y `cotizar_envio_domicilio`.
   - Endurecimiento de seguridad: desactivadas las 5 builtin tools peligrosas (`fetch_web`, `web_search`, `read_file`, `write_file`, `run_command`), memoria en `16` turnos / `6000` caracteres, y presupuesto acotado (`$1/h`, `$5/día`, `$20/sem`).

## Verificación
- Pruebas unitarias Vitest: `@eco/comercio` (147/147) y `@eco/agentes-ia` (66/66).
- RPC `com_fn_horarios_reparto_fecha` verificado directamente en Supabase (`ecosistema`).
- `PATCH /v1/agents/c717f44a-028e-4e9c-a190-4eb0b774c588` verificado con HTTP 200 en ARIA.
