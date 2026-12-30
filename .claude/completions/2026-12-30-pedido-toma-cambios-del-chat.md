# Pedido toma los cambios del chat también en la orden de taller — 2026-12-30

## Problema
PED-261230-30A6 (María Guadalupe): en el chat «Quién recibe» = «+593 98 853 9103 - Viviana», pero
Pedidos/Taller seguían mostrando a la compradora. La sincronización chat → pedido
(`com_fn_interno_sincronizar_pedido_desde_chat`, migración 20261228000002) en la orden de taller solo
completaba datos vacíos, y «Quién recibe» se llena con la compradora al crear el pedido.

## Arreglo rápido (migración 20261230000003)
- En la orden de taller se aplica la misma regla que en la proforma: si el dato CAMBIÓ en el chat, reemplaza;
  si no cambió, solo completa lo vacío. Dirección, pin, quién recibe (nombre + teléfono), sala, colores,
  sector de reparto, indicaciones de entrega; fecha/franja/hora solo si la orden está en PENDIENTE_ENVIO;
  tarjeta solo si está vacía.
- Corrección de pedidos abiertos (entrega desde ayer) con «Quién recibe» igual a la compradora y otra persona
  en su chat.

## Pendiente (acordado con el usuario)
Tabla única de pedidos: el panel del chat edita el pedido directamente (sin copias), selector cuando el cliente
tiene más de un pedido. Por etapas.
