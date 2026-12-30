# Confirmar pago con foto como recibo + contactos compartidos — 2026-12-30

## Confirmar pago (pedido o imagen del chat)
- Detalle del pedido (Pedidos tienda → Detalle → Valores y Pago): botón «✅ Confirmar pago» cuando el pago
  está pendiente. Pide la foto del comprobante (cámara/galería), N.º de comprobante opcional y la casilla
  «Enviar al cliente la confirmación de pago por WhatsApp» (marcada por defecto; solo si el pedido tiene chat).
- Chat: en el visor de imagen, botón «Confirmar pago» (solo administradores) que usa esa foto como recibo.
- `ModalConfirmarPagoComprobante.tsx` (compartido): sube la imagen con `subirComprobanteTransferenciaAction`
  (comprime > 1,5 MB) y llama `confirmarPagoConComprobanteAction`.
- `acciones-confirmar-pago.ts`: verifica administrador, ubica la orden (id, proforma o chat), adjunta el
  comprobante, marca `ota_estado_pago = PAGADO` (+ pagado_en, monto, método TRANSFERENCIA si estaba vacío,
  `pago_confirmado` en el detalle) y actualiza el chat con `validarPagoTransferenciaAdminOmnicanalAction`.
- `validarPagoTransferenciaAdminOmnicanalAction` acepta `enviarMensajeCliente` y `comprobanteUrl`.
- Migración 20261230000002: `com_fn_omnicanal_confirmar_pago_chat_y_postpago` con `p_enviar_mensaje`
  (default true = comportamiento anterior) y `p_comprobante_url`. Se elimina la firma de 8 parámetros.
  Sin mensaje: deja el chat PAGADO y la nota interna «(Sin mensaje al cliente.)».

## Contactos compartidos
- Ya existía (commit fcd84932): el webhook guarda «👤 Contacto: Nombre · teléfono» y llena «Quién recibe».
- Nuevo en la consola: la burbuja del contacto es una tarjeta con «Usar como quién recibe», «📞 Llamar» y
  «WhatsApp». Los contactos antiguos («Mensaje (contacts)», anteriores al 30-dic) muestran un aviso: el
  dato no llegó al sistema y solo se ve en el celular.
