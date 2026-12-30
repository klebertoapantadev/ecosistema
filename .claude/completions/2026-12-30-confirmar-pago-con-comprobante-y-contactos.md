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

## Ajuste: un solo formato para avisos al cliente
- Nuevo `componentes/ModalAvisoCliente.tsx` (ventana «📣 ¿Le avisamos al cliente?» + `enviarAvisoClienteOmnicanal`),
  extraído tal cual de `PanelCamposVentaChat.tsx`, que ahora lo usa.
- Confirmar pago (pedido y foto del chat): se quitó la casilla; el pago se confirma sin mensaje y luego se abre
  la ventana estándar con el texto de confirmación sugerido (editable).
- «Validar pago» de la alerta del chat: ya no envía automático; usa `confirmarPagoConComprobanteAction`
  (ahora también deja el PEDIDO en PAGADO) y la ventana estándar. El comprobante es opcional en esa acción.
- Skill `.claude/skills/avisos-al-cliente/SKILL.md` y regla 18 en AGENTS.md.

## «Usar como tarjeta» (imagen del cliente)
- Visor de imagen del chat: botón «💌 Usar como tarjeta». El navegador lee la imagen (proxy de medios),
  mide su proporción y la envía a `usarImagenComoTarjetaChatAction` (`acciones-tarjeta-imagen.ts`):
  la guarda con `subirImagenTarjetaAction`, la centra en la tarjeta del pedido del chat (113×168 mm, o
  168×113 en condolencias, margen 6 mm) con id `ID_IMAGEN_TARJETA_CLIENTE`, y guarda con
  `guardarEdicionPedidoYTarjetaAction` conservando música y letra. Aria transcribe mensaje y firma.
- Mientras esa imagen esté en el diseño no se dibujan textos encima (`tieneImagenTarjetaCliente`) en
  impresión (ModalImprimirTarjetaTaller), editor (LienzoDisenadorTarjeta) y tarjeta digital. Si se quita la
  imagen en el editor, vuelven los textos.
- El chat completa «Mensaje» y «Firma» solo si estaban vacíos y guarda `tarjetaImagenUrl`.
- Si el chat aún no tiene pedido, avisa: primero enviarlo a Taller.
