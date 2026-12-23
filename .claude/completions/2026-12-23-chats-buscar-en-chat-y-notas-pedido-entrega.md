# Chats Tinkay — buscar texto en el chat y notas del pedido / de la entrega — 2026-12-23

## Selección de varios chats
Ya existía (commit 0763cc37): botón «Seleccionar» arriba a la derecha de la lista → casillas en
cada chat y barra con Abrir, Cerrar (con motivo), Reiniciar IA, No leído y Etiquetar. Sin cambios.

## Buscar texto en el chat (`ConsolaVentasOmnicanal.tsx`)
- Botón 🔍 en la fila de «Participación» (junto a Resumen, Compartir y Copiar JSON).
- Barra con campo de búsqueda (sin distinguir tildes ni mayúsculas, mínimo 2 letras), contador
  «n de m», ↑/↓ (Enter = anterior, Shift+Enter = siguiente), Esc o ✕ para cerrar.
- Salta a la coincidencia más reciente y la resalta con el mecanismo existente
  (`mensajeResaltadoId` + `data-msg-id`). Se cierra al cambiar de chat. No busca en eventos de sistema.

## Notas del pedido y notas de la entrega
- `DatosVentaConversacion`: `notasPedido` (para el taller) y `notasEntrega` (para el repartidor).
- `PanelCamposVentaChat.tsx`: pestaña Pedido → «Colores y tallos» (antes «Colores, tallos y notas
  Taller») + «Notas del pedido (para el taller)»; pestaña Entrega → «Notas de la entrega (para el repartidor)».
- Al crear el pedido (A Taller, validación de transferencia, pago PLUX vinculado):
  observaciones = `componerObservacionesTallerDatosVenta` («Colores y tallos: … / Notas del pedido: …»)
  y `instruccionesEntrega` → `logistica_entrega.instrucciones_entrega` (nuevo parámetro de
  `crearOActualizarPedidoOperadorAction`).
- Sincronización chat → orden existente: notas de la entrega → `ota_detalle_orden.instrucciones_entrega`;
  notas del pedido → `ota_observaciones` solo si cambiaron; ambos quedan en el historial de cambios.

## Cotizar envío con enlaces cortos de Google Maps (`logistica.ts`)
Caso TNK-LNK-0074: `https://maps.app.goo.gl/ty4B5fCCjwNVGgXe7?g_st=awb` daba «No pudimos ubicar
esa dirección». En el navegador el enlace abre «Clínica de la Mujer y la Familia»
(-0.1696979, -78.4842909) con el pin en la URL (!3d…!4d…), así que el problema está en cómo el
servidor sigue el enlace (página de consentimiento con la URL codificada o página genérica).
`resolverEnlaceMapaACoordenadas` ahora sigue primero las redirecciones una a una leyendo la
cabecera Location (y el parámetro `continue` decodificado) y solo después carga la página;
también decodifica la URL final antes de buscar el pin.
No se pudo reproducir desde aquí la respuesta que recibe Vercel: verificar en producción.
