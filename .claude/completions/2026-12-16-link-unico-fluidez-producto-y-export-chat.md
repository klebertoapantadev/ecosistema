# Completitud — Link Único Independiente, Fluidez Hoy/Rango, Producto Limpio y Exportación JSON Aislada

- **Fecha:** 2026-12-16
- **Rama:** `master`
- **Negocio:** Tinkay Floristería (`@eco/comercio`, `tinkay-web`)

## Cambios realizados

1. **Link Único de Pago con Tarjeta independiente (`configuracion-tienda-checkout.ts`, `VistaLinkPagoCliente.tsx`):**
   - `esLinkUnicoPagoTarjetaActivo` ya no se bloquea cuando `tarjetaCreditoHabilitada === false`: siempre que `linkUnicoPagoTarjeta.habilitado` esté en `true` con URL válida, el webhook de WhatsApp despacha el Link Único + imagen guía (`/api/pago-link-unico/guia`) y `/pagar/[token]` mantiene habilitada la opción de tarjeta.

2. **Saneamiento de nombre de producto (`omnicanal.ts`, `acciones-omnicanal.ts`):**
   - Creada `limpiarNombreProductoConversacional` reutilizada en `extraerProductoYPrecioDeTexto`, `autoCompletarDatosVentaDesdeMensajes`, `resolverSiguientePasoFlujoGuiadoChat` y en los conceptos enviados al pago (`Vía Transferencia` / `Tarjeta Crédito`), removiendo `"Hola, deseo comprar:"` y `*` rotos.

3. **Fluidez fecha/horario y resumen natural de cobro (`omnicanal.ts`, `acciones-omnicanal.ts`):**
   - Cuando el cliente consulta por entrega el mismo día (ej. *"hasta el mediodía"*), el bot confirma para hoy y luego pulsa un rango horario vigente (ej. `9:00am a 1:00pm`), tanto `autoCompletarDatosVentaDesdeMensajes` como el webhook de WhatsApp infieren `fechaEntrega = hoy` y avanzan directo a **Ubicación** sin retroceder a `¿Para cuándo desea realizar su pedido?`.
   - `resolverSiguientePasoFlujoGuiadoChat` genera un mensaje de cobro natural con desglose transparente cuando existe envío o extras (`Resumen: *Producto* ($23) + envío ($1.50) = *$24.50 USD*.`).

4. **Aislamiento de mensajes por conversación y exportación JSON (`ConsolaVentasOmnicanal.tsx`):**
   - Al cambiar `conversacionActivaId` se limpia de inmediato `mensajesActivos`, `cargarMensajesConversacion` descarta respuestas obsoletas si cambió el hilo activo, los eventos Realtime incluyen `conversacionId` y `handleCopiarChatJson` recarga y filtra los mensajes exactos de `conversacionActiva.id` recalculando `participacion` y `datosPedido`.

5. **Pruebas y Gobernanza:**
   - Actualizado `configuracion-tienda-checkout.test.ts` y agregadas pruebas en `omnicanal.test.ts`.
   - Actualizada `gobernanza/productos/tinkay/especificacion-funcional.md`.
