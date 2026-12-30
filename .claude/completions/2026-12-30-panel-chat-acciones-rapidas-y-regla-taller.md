# Panel del chat: acciones rápidas por sección, un solo «Ver pedido» y regla de 2 días para Taller — 2026-12-30

1. **Regla:** un pedido solo se envía a Taller desde 2 días antes de su entrega (Exequiales va directo).
   `operaciones-taller.ts`: `DIAS_ANTES_ENVIO_TALLER`, `primerDiaEnvioTaller`, `puedeEnviarseATallerHoy`,
   `formatearDiaCorto`. Chat: botón «A Taller desde dd/mm» deshabilitado y validación en `handleEnviarATaller`.
   Pedidos tienda: al pasar a «1. En Taller» antes de tiempo se bloquea con mensaje (antes solo advertía).
   La Reserva Confirmada al validar pago (`enviarSegunFecha`) no cambia.
2. **Un solo «Ver pedido»:** se quitó el de la cabecera «Editando …»; en «Pedidos pendientes» el pedido en edición
   ya no es enlace; «Compras Web Vinculadas» no repite el pedido en edición.
3. **Barra de acciones rápidas** al final de la sección activa (estilo del botón Link Pago):
   - Pedido: Solicitar pago (solo con todos los datos de cierre y sin solicitar), Recordar pago, Link Pago,
     Confirmar pago (ModalConfirmarPagoComprobante + aviso estándar), Ver pedido.
   - Entrega: Pedir fecha / Pedir horario (si faltan), Solicitar pago, Ver pedido.
   - Tarjeta: Enviar link tarjeta, Solicitar pago, Ver pedido.
4. «??» de «Quién recibe» siempre visible (pide o confirma el dato con /QuienRecibe).
