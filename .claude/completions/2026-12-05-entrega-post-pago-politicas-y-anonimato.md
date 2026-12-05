# 2026-12-05 — Control de fecha de entrega, cierre post-pago en 2 partes, política de horarios y anonimato

## Resumen
Se implementó el control estricto de fecha y rangos horarios de entrega (independiente de la fecha de creación/pago de la orden), la página pública `/politicas-entrega` con la política de horarios y entregas redactada dinámicamente desde la configuración logística, el flujo post-pago de 2 partes (1. Fecha/horario configurado + política; 2. Quien recibe, contacto, instrucciones adicionales y envío anónimo vs remitente visible) y su integración en la edición de tarjeta (`/tarjeta-editar/[token]`), el PDF del comprobante, el seguimiento (`/pedido/[token]`) y la bandeja operativa (`/panel/pedidos`).

## Cambios realizados
- **Control estricto de fecha y horarios (`packages/comercio/src/logistica.ts` y `logistica.test.ts`)**:
  - `obtenerPrimeraFechaEntregaDisponible` y `validarFechaYHorarioEntrega`: bloquean fechas pasadas, días marcados como `cerradoTotal`, entregas del mismo día fuera de `horaCorteMismoDia` / `antelacionMinimaMinutos` y franjas no vigentes.
  - `registrarPedidoTiendaAction` normaliza fechas pasadas o cerradas antes de insertar en BDD sin alterar jamás `prf_creado_en` (instante de pago TC o recepción del comprobante).
- **Página de Políticas de Horarios y Entregas (`apps/tinkay-web/app/politicas-entrega/page.tsx`)**:
  - Muestra en vivo los rangos horarios configurados, hora de corte para el mismo día, opción de hora exacta, fechas especiales de alta demanda, reglas de recepción/reprogramación y compromiso de confidencialidad para envíos anónimos.
  - Enlazada desde el pie de página de Tinkay (`LandingEcommerceTinkay.tsx`), el checkout (`ModalCheckoutTinkay.tsx`), el editor de tarjeta (`EditorTarjetaPublicoCliente.tsx`) y `/pedido/[token]`.
- **Acción servidor y migración SQL (`acciones-operaciones-taller.ts`, `supabase/migrations/20261205000003_datos_entrega_post_pago_y_anonimato.sql`)**:
  - `actualizarDatosEntregaPostPagoAction` + RPC `com_fn_actualizar_entrega_post_pago_publica` y actualización de `com_fn_obtener_tarjeta_publica` para persistir `fecha_entrega`, `franja_horaria`, `destinatario_nombre`, `destinatario_telefono`, `instrucciones_entrega` y `envio_anonimo` en `com_proforma` y `com_orden_taller` sin modificar `prf_creado_en`/`ota_fecha_pedido`.
- **Cierre post-pago, edición de tarjeta, PDF y panel operativo**:
  - `ModalCheckoutTinkay.tsx`: selector de fecha/rango siempre visible en Paso 2 (incluso con ubicación ya confirmada) y bloque post-pago de 2 partes con botón `Guardar entrega` que actualiza también el PDF descargable.
  - `EditorTarjetaPublicoCliente.tsx` y `apps/tinkay-web/app/tarjeta-editar/[token]/page.tsx`: bloque completo de fecha/horario, datos de quien recibe, instrucciones y selector `Indicar remitente` vs `Envío anónimo`.
  - `pdf-pedido-tienda.ts`, `/api/pedido/[token]/pdf`, `/api/proforma/[token]/pdf`, `/pedido/[token]/page.tsx` y `BandejaPedidosTienda.tsx`: muestran instrucciones adicionales y la insignia destacada de `Envío anónimo — No revelar remitente`.
