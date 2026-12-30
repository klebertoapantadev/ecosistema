---
name: avisos-al-cliente
description: Estándar único para todo mensaje que el panel sugiere enviar al cliente (avisos de cambios, confirmación de pago, preguntas por un dato). Úsalo cada vez que una acción del equipo (guardar datos del pedido, confirmar o validar un pago, pedir un dato, cambiar fecha/horario/precio, etc.) pueda o deba avisarle algo al cliente por el chat.
---

# Avisos al cliente — un solo formato

Todo mensaje que el sistema **sugiere** enviar al cliente como consecuencia de una acción del
equipo se muestra en la misma ventana: `ModalAvisoCliente`
(`packages/comercio/src/componentes/ModalAvisoCliente.tsx`). No se crean casillas «¿enviar
mensaje?», `window.confirm`, ni envíos automáticos nuevos.

## Cómo se ve (no cambiar por pantalla)

- Borde azul, ícono 📣 y título **«¿Le avisamos al cliente?»** (o **«¿Le preguntamos al cliente?»**
  con `tipo="PREGUNTA"`).
- Una línea que explica por qué se sugiere el mensaje (prop `descripcion`).
- El mensaje sugerido en un cuadro **editable** (el asesor puede corregirlo).
- Botones: **«+ Opciones»** (muestra **📤 Enviar al cliente** y, si la IA está pausada,
  **▶ Enviar y reiniciar IA**) y **«No avisar»** (o «Cancelar» en preguntas) como botón visible.
  Enviar nunca es el botón por defecto: hay que abrir Opciones a propósito.

## Flujo obligatorio

1. **Primero se guarda la acción sin escribirle al cliente** (por ejemplo, confirmar pago con
   `enviarMensajeCliente: false`; la RPC `com_fn_omnicanal_confirmar_pago_chat_y_postpago` acepta
   `p_enviar_mensaje := false` y devuelve el texto que habría enviado).
2. Si hay un chat con el cliente, se abre `ModalAvisoCliente` con el texto sugerido.
3. El envío se hace con `enviarAvisoClienteOmnicanal(...)` (mismo archivo): envía como mensaje del
   asesor y deja a Carolina (IA) activa si lo estaba, o la reinicia si se eligió
   «Enviar y reiniciar IA».
4. «No avisar» cierra sin enviar; la acción ya quedó guardada.
5. Notificación final con los mismos textos: «📣 Aviso enviado al cliente.» /
   «▶ Mensaje enviado y Carolina (IA) reanudada.» / «📣 Pregunta enviada al cliente.»

## Dónde se usa hoy

| Acción | Archivo |
|---|---|
| Cambios en datos del pedido (precio, envío, extras, fecha, horario) y pedir un dato | `PanelCamposVentaChat.tsx` |
| Confirmar pago con foto como recibo (detalle del pedido e imagen del chat) | `ModalConfirmarPagoComprobante.tsx` |
| «Validar pago» de la alerta de comprobante en el chat | `ConsolaVentasOmnicanal.tsx` |

## Al agregar un aviso nuevo

- Reutiliza `ModalAvisoCliente` y `enviarAvisoClienteOmnicanal`; no copies el JSX.
- Si el modal se abre dentro de otro modal con `zIndex` alto, pásale `zIndex` mayor (el detalle
  de pedido usa 10050).
- Mensajes en «usted», cortos, con el formato de WhatsApp (`*negrita*`), sin datos bancarios en
  canales públicos (comentarios de FB/IG).
- Los envíos 100 % automáticos (webhook de Plux, respuestas de Carolina) no pasan por esta
  ventana: solo las acciones que hace una persona en el panel.
- Agrega la nueva fila a la tabla «Dónde se usa hoy».
