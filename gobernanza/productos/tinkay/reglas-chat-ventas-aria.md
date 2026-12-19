# Tinkay — Reglas Operativas de Chat de Ventas, WhatsApp y Agente ARIA

> **Documento vivo de gobernanza operativa** — Consolida todas las reglas de negocio, atención omnicanal, logística y control de calidad implementadas para **Tinkay Floristería** (`WhatsApp / YCloud`, `Chat Web`, `Meta Facebook/Instagram` y `Consola de Ventas Omnicanal`).
>
> **Última actualización:** 2026-12-19

---

## 1. Saludo inicial, reinicio de conversación y ritmo humano

| Regla | Comportamiento implementado |
| :--- | :--- |
| **Saludo obligatorio en chat nuevo o reiniciado** | Siempre que no existan respuestas activas previas (`BOT_ARIA` o `ASESORA_HUMANA` con `msg_eliminado_en IS NULL`), ARIA saluda cordialmente acorde a la hora real de Ecuador (`America/Guayaquil`: `buenos días` 04:00–11:59, `buenas tardes` 12:00–18:59, `buenas noches` 19:00–03:59) presentándose brevemente (*"Soy Carolina de Tinkay Floristería en Quito"*). |
| **Saludo corto de retorno tras desconexión (>= 3h) o cambio de día** | Si el cliente pausa el chat y retoma después de **3 horas o más** (o al cambiar de fecha en hora Ecuador con al menos 1 hora de pausa, ej. 9:10 p. m. → 4:16 a. m.), tanto el flujo guiado como ARIA y la reanudación tras pausa humana inician obligatoriamente con un saludo corto (**`Muy buenos días 😊`** / **`Muy buenas tardes 😊`** / **`Muy buenas noches 😊`**) antes de continuar con el siguiente paso. |
| **Selección de producto sin repetir preguntas ya hechas (`Listo 👍🏼`)** | Cuando el cliente pulsa **`👆Comprar $XX`** (en tarjeta o en ficha `Más información`) y el mensaje inmediatamente anterior del bot **ya había preguntado el siguiente paso** (ej. `[Hoy | Deseo Reservar]`), el sistema registra producto y precio en **Campos de Venta** y responde únicamente **`Listo 👍🏼`** sin repetir botones ni disparar alerta de repetición. |
| **Reinicio limpio tras borrar un chat** | Al eliminar una conversación desde el panel, se eliminan lógicamente mensajes/etiquetas, se limpian los `datos_venta` obsoletos, se reinician contadores a `0` y se incrementa `reinicio_sesion_aria` (generando un `conversation_id` único `wa-{uuid}-r{n}` para memoria limpia en ARIA). |
| **Indicador "escribiendo..." y ritmo humano** | Antes de responder por WhatsApp (YCloud), se envía el indicador nativo `"escribiendo..."`, se aplica un retardo humano proporcional a la longitud del mensaje (**5 a 10 segundos**) y un intervalo mínimo de **3.2 segundos** entre mensajes consecutivos en envíos múltiples. |
| **Notas de voz** | Si la transcripción de una nota de voz es clara, se muestra etiquetada como **`🎙️ Audio:`** y ARIA responde automáticamente usando ese contenido. Si el audio no es claro, se genera alerta interna para revisión humana y la IA no adivina. |

---

## 2. Recomendación de productos y enlaces a la tienda

| Regla | Comportamiento implementado |
| :--- | :--- |
| **Despacho estructurado multi-producto (WhatsApp)** | **M1:** breve introducción en mensaje aparte → **M2..M4:** máximo **3 productos**, cada foto enviada como **tarjeta interactiva de WhatsApp** con texto limpio del producto (sin precio duplicado ni texto de cierre pegado, ej. `Corona (L)`) y **solo 2 botones directos**: **`👆Comprar $XX`** (`sel_prod::Producto::Precio`) y **`Más información`** (`info_prod::Producto::Precio`) con fallback automático a imagen estándar → **M5 (independiente):** mensaje separado con el enlace del catálogo web (`Le comparto nuestro catálogo web en el enlace 🔗👉🏼 ...`) y `Quedo pendiente a cualquier consulta`. |
| **Botón `Más información` en tarjetas de producto** | Al pulsar **`Más información`**, el sistema consulta el catálogo en vivo (`com_fn_omnicanal_obtener_info_producto_whatsapp`) y responde con la descripción, los **tamaños disponibles listados en líneas independientes** (`📏 Tamaños disponibles:\n  · Opción 1 ($XX)\n  · Opción 2 ($YY)`), el enlace de ficha web, el álbum de Google Photos etiquetado como **`Ejemplos Reales 📸`** y el botón **`👆Comprar $XX`** para continuar de inmediato. |
| **Selección inmediata por botón `Comprar $XX`** | Cuando el cliente toca `Comprar $XX` sobre una foto de producto, el sistema guarda automáticamente el producto y su precio en **Campos de Venta** (sin volver a enviar catálogo). Si ya tiene fecha, horario y ubicación completos, pasa directo a los 2 botones de pago (`Vía Transferencia` / `Tarjeta Crédito`); si faltan datos de entrega, ARIA pide solo lo faltante. |
| **Sin mención repetitiva de envío en opciones** | En las opciones de productos **NO** se incluye *"con entrega incluida"* ni *"entrega a domicilio"* (solo se indica *"entrega en 1 a 2 horas"* si corresponde a un Arreglo Listo de entrega inmediata). |
| **Prohibido URL individual por cada producto** | Nunca se envían enlaces `/producto/{slug}` por cada producto recomendado (ni desde MCP `consultar_catalogo`, ni desde prompts ni desde SQL de despacho). |
| **Link de la tienda con filtros SOLO UNA VEZ por chat + cierre separado** | Luego de compartir opciones de productos, **solo por una única ocasión** en toda la conversación activa, se envía el enlace filtrado con el texto **`Le comparto nuestro catálogo web en el enlace 🔗👉🏼 https://www.tinkay.net/?buscar=<filtro>`** (ej. `?buscar=girasoles+aniversario`, `?buscar=rosas+rojas`, `?buscar=condolencias`) y, en un **mensaje separado** (~2.5 s después), se cierra con **`Quedo pendiente a cualquier consulta.`**. Si ya se compartió una vez en el chat, no se vuelve a enviar. |
| **Categoría Eventos y respuesta rápida `/Eventos` con imagen** | Cuando el cliente solicita decorar un evento (ej. *"Quiero decorar un evento"*, boda, matrimonio, bautizo, quinceañera, ceremonia, arco floral, centros de mesa, mobiliario), el sistema clasifica el chat como **`EVENTOS`**, **NO** ofrece arreglos genéricos de Entrega Inmediata y responde automáticamente (tanto en webhook en vivo como al **Reanudar IA**) con la respuesta rápida editable **`/Eventos`** acompañada de la foto oficial de decoración de eventos (`/img/eventos/decoracion-eventos-tinkay.jpg`), presentándonos como especialistas en decoración floral para eventos, consultando **qué tipo de evento desea decorar**, compartiendo el catálogo web de la categoría Eventos (`https://www.tinkay.net/categoria/eventos?wref=...`) y finalizando invitando a recorrer el catálogo web y quedando atentos a cualquier consulta. |

---

## 3. Horarios de tienda, rangos de entrega y cortes (Hora Ecuador)

### 3.1. Mensaje simplificado de rangos de entrega
Cuando se consulta o coordina horario, el mensaje al cliente debe ser simple y directo, sin texto redundante:

```text
*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*
```

Acompañado directamente de los **botones interactivos vigentes** (sin duplicar la lista de rangos en el cuerpo del texto):
- `9:00am a 1:00pm` (Rango A)
- `1:00pm a 5:00pm` (Rango B)
- `5:00pm a 8:00pm` (Rango C)

### 3.2. Reglas de corte, preparación y excepciones
| Regla | Detalle operativo |
| :--- | :--- |
| **Horario de atención tienda** | **09:00 a 18:00** (Quito, Ecuador). |
| **Rango A (`9:00am a 1:00pm`)** | Se recepta para entregas del mismo día hasta las **12:00** (mediodía). Pasadas las 12:00 ya no se ofrece para hoy. |
| **Rango B (`1:00pm a 5:00pm`)** | Se recepta para entregas del mismo día hasta las **16:00** (4:00 PM). Pasadas las 16:00 ya no se ofrece para hoy. |
| **Rango C (`5:00pm a 8:00pm`)** | Se recepta para entregas del mismo día únicamente hasta las **17:30** (5:30 PM). |
| **Corte general del mismo día (17:30)** | Después de las **17:30** (ej. 18:00) **NO** se reciben pedidos regulares para el mismo día; se agenda para el día siguiente. |
| **Excepción Condolencias (hasta 20:00)** | Siempre se mantiene disponibilidad para arreglos de condolencias listos para **entrega inmediata**; se ofrecen únicamente los arreglos disponibles para entrega el mismo día hasta las **20:00**. |
| **Tiempos mínimos de elaboración y entrega** | Pedidos regulares / personalizados requieren **mínimo 2 horas** para elaboración y coordinación de entrega. Arreglos de **entrega inmediata** toman entre **1 y 2 horas**. |
| **Solicitud de horario específico / hora fija** | Si el cliente exige una hora exacta o específica (ej. *"a las 10:30 en punto"*), se genera **alerta de Atención Humana** en el Chat de Ventas para que una asesora lo confirme manualmente. |
| **Feriados 25 de diciembre y 1 de enero** | Solo se aceptan entregas agendadas con **2 días de anticipación mínima** (sin `Hoy` ni Entrega Inmediata; mismas franjas A, B y C). Pedidos fuera de plazo reciben alternativa al día siguiente (`[BOTONES: Sí, el 26 | Otra fecha]`). |
| **Cortes solo aplican al mismo día** | Los cortes de los rangos A (12:00), B (16:00) y C (17:30) aplican **únicamente** cuando `fecha == hoy` en hora `America/Guayaquil`. Para fechas futuras siempre se ofrecen los 3 rangos (y sin fecha no se asume `hoy`). |

---

## 4. Cotización de ubicación, envío y alertas logísticas

| Regla | Comportamiento implementado |
| :--- | :--- |
| **Resolución exacta de enlaces cortos (Google Maps / Plus Code)** | El motor logístico decodifica **Google Plus Codes** offline (ej. `RGH5+5PW`) con referencia de Quito (~20 cm de precisión), ignora el shell IP genérico del servidor en la nube (Vercel Virginia) y utiliza geocodificación progresiva en Pichincha como respaldo. |
| **Inventario de Funerarias Frecuentes en Quito (catálogo editable + tarifa fija opcional)** | Catálogo administrable desde `/panel/logistica` (pre-cargado con las **15 funerarias y camposantos más frecuentes de Quito**: Monteolivo Norte/Sur, Casa Girón 12 de Octubre/Monteolivo/Sur, Memorial Av. América/Río Coca, Los Lirios, Exequiales IESS, Terán, SFN 18 de Septiembre/Salas de Velación/Eloy Alfaro, De la Paz y Vidanova). Cada funeraria permite configurar una **tarifa fija de envío en USD (`$0` = gratis, `$X` = monto fijo, o vacío = cálculo automático GPS)** editable directamente en línea. Cuando el cliente menciona un alias como **`"SFN 18 de septiembre"`** sin enviar enlace GPS, el sistema resuelve automáticamente sus coordenadas verificadas, aplica la tarifa fija configurada (o GPS), completa **Campos de Venta**, inyecta `[DATOS YA CONFIRMADOS EN ESTE CHAT]` a ARIA para **no volver a pedir nunca la dirección** y avanza el flujo guiado. Si menciona solo una marca con varias sedes (ej. `"en la SFN"` o `"Funeraria Memorial"`), envía botones interactivos para elegir la sede exacta. También disponible como selector rápido en la pestaña **Entrega** de la Consola. |
| **Memoria persistente de datos confirmados e ignorar puntuación suelta** | Todos los RPCs del webhook ejecutan con manejo seguro de `PromiseLike` (`ejecutarRpcSeguro`) para persistir `datos_venta` sin pérdidas; cada turno inyecta `[DATOS YA CONFIRMADOS EN ESTE CHAT]` en el prompt de ARIA (producto, fecha, horario, ubicación y costo de envío ya informado) prohibiendo re-solicitar datos ya confirmados; y los mensajes sueltos de solo puntuación (`"?"`, `"!"`, `"..."`) se registran sin disparar una nueva respuesta de ARIA. |
| **Distancia en km estrictamente interna** | **NUNCA** se informa al cliente la distancia en kilómetros (`km`); es información únicamente interna para cálculo tarifario y alertas operativas. |
| **Formato oficial de confirmación de envío al cliente** | - **Envío gratuito:** `A la dirección indicada "<Parroquia / calles / sector>", el servicio de entrega es *gratuito*.`<br>- **Envío con costo (tarifa mínima adicional de $1.00):** `A la dirección indicada "<Parroquia / calles / sector>", el costo de envío es de *$<valor>*.` |
| **Tarifa mínima adicional de envío** | Todo envío pagado (fuera de zona gratuita) aplica una **tarifa mínima adicional de $1.00 USD**. |
| **Alerta automática si supera los 10 km** | Si la dirección entregada supera **10 km** (o queda fuera de cobertura automática), se registra automáticamente una **alerta de Atención Humana** (`⚠️ >10 km`), nota interna y notificación al equipo de ventas. |
| **Actualización siempre al último valor del cliente** | Si el cliente corrige su enlace GPS, fecha o rango horario en mensajes posteriores, **Campos de Venta** se actualiza en tiempo real con el **último** valor entregado por el cliente (reemplazando enlaces previos). |

---

## 5. Flujo de cierre de venta, tarjeta y Campos de Venta

| Regla | Comportamiento implementado |
| :--- | :--- |
| **4 datos mínimos para cobrar** | Para concretar la venta y solicitar el pago **solo** se requieren: **1) Producto**, **2) Fecha**, **3) Horario/rango**, **4) Dirección/ubicación**. En cuanto se completan los 4 datos se confirma pedido + lugar/fecha/hora + total y se solicita el pago de inmediato (`[BOTONES: Vía Transferencia | Tarjeta Crédito]`). |
| **Flujo guiado determinista al pulsar botones** | Cada vez que el cliente pulsa un botón de opción o cambia de producto sobre una foto citada, el sistema avanza automáticamente al siguiente dato faltante: **Producto → Fecha (`Hoy / Deseo Reservar`) → Horario (rangos vigentes) → Ubicación → Confirmación y Solicitud de Pago**. |
| **Alerta por imagen no reconocida y urgencia horaria** | Si el cliente responde sobre una imagen que no se logra identificar (`🖼️ Foto sin ID`) o pide una hora fija / urgencia inmediata (*"urgente"*, *"lo antes posible"*, *"ya mismo"*, *"en 30 min"* — `⏰ Hora / Urg.`), se genera alerta inmediata de Atención Humana. |
| **Pregunta automática de reanudación de IA tras respuesta humana** | Cada vez que un asesor envía una respuesta manual en la Consola, aparece un aviso inmediato preguntando si desea **Reanudar IA** (abriendo el resumen de traspaso) o **Seguir Manual**. |
| **Alerta a los 5 minutos sin pago + validación de pago** | Si se solicitó el pago y pasan **5 minutos** sin respuesta del cliente, se activa la alerta visual **`⏱️ Pago 5m`** con botón **`Recordar Pago`** (envío manual `/RecordarPago`). Los pagos con **tarjeta (Plux)** se confirman automáticamente vía webhook; los **comprobantes de transferencia** disparan alerta **`🧾 Validar pago`** exclusiva para **Administrador** (`Validar Pago`). |
| **Validación post-pago individual por los 3 tipos de venta + captura espontánea** | Cada conversación se clasifica automáticamente (y es editable en **Tipo de Pedido**) en **1) Condolencias**, **2) Pedidos en general** o **3) Eventos**. **PROHIBIDO** pedir datos de entrega (fallecido/sala/quién recibe) ni texto de tarjeta **antes** de confirmar el pago; sin embargo, si el cliente los envía espontáneamente en cualquier momento, el sistema los extrae y almacena automáticamente en `datos_venta` para no volver a pedirlos. Una vez confirmado el pago (Plux o validación Admin), los datos faltantes se solicitan **de forma individual (uno a la vez)**:<br>• **Condolencias (`CONDOLENCIAS` / `EXEQUIALES`):** 1) **Nombre de la persona fallecida**, luego 2) **Número o nombre de la sala**; al concretar la venta se genera y comparte el enlace real **`/tarjeta-editar/<token>`** (`CONDOLENCIAS_PLANA`) para revisar/editar la tarjeta hasta momentos antes de coordinar la entrega (nunca pedir "tarjeta de dedicatoria").<br>• **Pedidos en general (`FLORISTERIA_OCASIONES`):** **Nombre y número de contacto de quién recibe el presente**, compartiendo el enlace real **`/tarjeta-editar/<token>`** (`DIPTICO`) para revisar/editar su tarjeta de dedicatoria hasta momentos antes de coordinar la entrega.<br>• **Eventos (`EVENTOS`):** únicamente **lugar, fecha, hora y contacto de coordinación en sitio** (sin tarjeta ni firma). |
| **Sin extras antes de definir pedido y entrega** | Hasta tener producto + lugar + fecha + hora definidos, **no** se ofrecen extras (cintas, globos, chocolates). |
| **Respuesta exacta sobre tarjeta impresa y enlace editable al concretar venta** | Cuando el cliente pregunta si puede incluir un mensaje o tarjeta (antes del pago), el sistema responde exactamente: **`"Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo: <link>"`** (`/tarjeta-ejemplo/condolencias` con medidas `16,8 × 11,3 cm` o `/tarjeta-ejemplo/dedicatoria` con medidas `11,3 × 16,8 cm`), **sin** pedir todavía fallecido, sala, quién recibe ni dedicatoria. Al concretar la venta (confirmación de pago por transferencia o Plux), se genera automáticamente la orden con su enlace personal **`/tarjeta-editar/<token>`** (pre-cargado con cualquier texto que el cliente ya haya enviado) para que pueda revisar y editar su tarjeta hasta momentos antes de coordinar la entrega. |
| **Barra de progreso en Campos de Venta** | Indicador visual en el panel derecho con avance de los 4 datos clave de cierre (`0%–100%`), conteo total de campos (`X/8`), **puntos de estado verde (dato completo) y naranja (dato requerido pendiente)** en pestañas y campos, **indicador de pago solicitado/pendiente** y botones rápidos conectados a plantillas editables (`/SolicitarPago`, `/RecordarPago`, `/FechaEntrega`, `/HorarioEntrega`, `/UbicacionEntrega`, `/ConfirmarDireccion`, `/QuienRecibe`, `/DatosTarjeta`) con editor de respuestas rápidas integrado en 1 clic. |
| **Checkout simplificado por Link de Pago** | Cuando el cliente llega desde un link de pago con tarjeta, no se exige identificación, se usa el teléfono existente, el correo es opcional y se muestra directamente la opción de pago con Plux sin emisión inmediata de factura. |
| **Respuesta rápida de formas de pago con 2 botones (`/ComoPagar`)** | Ante consultas como *"¿Cómo pago?"*, *"¿Cómo realizo el pago?"*, *"¿Cómo hago la compra?"* o al usar `/ComoPagar`, se envía automáticamente un menú con **2 botones interactivos**: **`Vía Transferencia`** y **`Tarjeta Crédito`**. Al presionar **`Vía Transferencia`**, se envían de inmediato los datos bancarios y QR DeUna; al presionar **`Tarjeta Crédito`**, si ya existe un valor definido del producto/pedido, se genera y envía automáticamente el enlace de pago seguro con Plux. |

---

## 5.1. Memoria visual, citas de fotos en WhatsApp y reanudación inteligente de IA

| Regla | Comportamiento implementado |
| :--- | :--- |
| **Memoria de fotos enviadas y citas (swipe-to-reply)** | Cada foto/tarjeta despachada por WhatsApp guarda su `wamid`, texto/caption, URL y botón (`mensajes_enviados`). Cuando el cliente responde citando una foto (ej. desliza sobre `Corona (L), $70.00.` y escribe *"Quiero este. ¿Cómo pago?"*), el sistema resuelve `context.id`, muestra la vista previa citada con miniatura en la burbuja de la Consola, auto-completa producto y precio en **Campos de Venta** e inyecta el contexto visual exacto a ARIA. También se conserva memoria de fotos enviadas por el cliente junto con la identificación realizada. |
| **Reanudación de IA con resumen y confirmación tras pausa humana** | Al reactivar la IA (`Activar IA`) luego de una pausa humana o escalamiento, la Consola **re-lee todo el historial del chat**, genera un **resumen ejecutivo** (producto, monto estimado, fecha, horario, ubicación, faltantes y si existe un mensaje pendiente del cliente sin responder) y lo presenta al vendedor en un modal de confirmación. El vendedor puede elegir **Confirmar y Activar** o **Activar y Responder** (para contestar automáticamente el mensaje pendiente con el contexto actualizado). |
| **Resumen rápido bajo demanda para agentes de ventas** | En la barra de acciones de cada conversación existe el botón de ícono **`Resumen del chat`** (`ClipboardList`) que genera al instante el estado completo de la conversación (producto, monto, datos de entrega, faltantes, último mensaje pendiente del cliente y última intervención humana), con opciones directas para **`Copiar`** y **`Tomar Chat`** y continuar la atención sin perder contexto. |

---

## 6. Control anti-repetición y alerta visual de Atención Humana

| Regla | Comportamiento implementado |
| :--- | :--- |
| **Nunca responder 2 veces la misma pregunta** | El sistema detecta tanto si el cliente repite explícitamente una pregunta ya respondida como si ARIA intenta repetir el mismo mensaje/menú de botones en el chat activo. La respuesta duplicada se bloquea y **no** se envía por segunda vez al cliente. |
| **Prohibido reenviar catálogo o fotos ya mostradas** | Si ARIA ya mostró opciones de catálogo en el chat (y especialmente si el cliente ya consultó o eligió un arreglo), **no** se vuelven a inyectar instrucciones ni fotos de catálogo salvo petición explícita de "otras/más opciones". Además, una compuerta SQL bloquea cualquier intento de reenviar una foto ya enviada en ese chat y escala a un humano (`🖼️ Catálogo rep.`). |
| **Escalamiento por incertidumbre** | Si la IA no tiene certeza de cómo continuar el chat sin repetir información, responde `[ESCALAR_HUMANO]` para alertar de inmediato a un asesor humano sin enviar ruido al cliente. |
| **Espera anti-ráfagas (≥ 5 segundos) y evaluación conjunta** | Cuando un cliente escribe varios mensajes cortos seguidos (ej. `"Saludos"` → `"busco"` → `"algo para cumpleaños"`), WhatsApp, Facebook e Instagram esperan **5.5 segundos** sin que llegue un mensaje nuevo antes de responder. Si entra otro mensaje en esa ventana, el anterior cede el turno atómicamente (`com_fn_omnicanal_reclamar_rafaga_cliente_webhook`) y al cumplirse los ≥ 5 s se **consolidan y evalúan todos en conjunto** en una sola respuesta (los clics de botones interactivos responden de inmediato). |
| **Reanudar IA con contexto unificado y protección anti-doble disparo** | Al reanudar un chat que inició pausado y solicitar que responda lo pendiente, el sistema consolida todos los mensajes pendientes del cliente, aplica las mismas reglas del flujo en vivo (Entrega Inmediata con fotos reales, enlace de catálogo filtrado, reglas de redes sociales, tono de condolencias) y bloquea atómicamente en SQL cualquier re-invocación si el mensaje ya fue respondido. |
| **Prioridad de alertas de Atención Humana** | Las alertas críticas sin revisar (`VALIDAR_COMPROBANTE_PAGO`, `CONSULTA_BOT_O_IA`, `HORARIO_ESPECIFICO`, `EXCEDE_DISTANCIA_KM`, `SIN_RESPUESTA_PAGO`) nunca son sobrescritas por alertas informativas secundarias como `MULTIPLES_LINEAS_WHATSAPP`. |
| **Redes sociales (Facebook, Instagram y TikTok): FAQ simple + redirección Web/WhatsApp (`📱 Red social`)** | En `facebook`, `instagram` y `tiktok`, el bot responde únicamente consultas simples (**ubicación**, **servicio a domicilio**, **pago con tarjeta**, **horarios**, **catálogo/saludo**) sin volcar fotografías masivas, **siempre** redirigiendo al catálogo web (`https://www.tinkay.net`) y compartiendo el número de WhatsApp oficial (`+593 99 292 2343` · `wa.me/593992922343`). Si el cliente realiza más consultas después de esa respuesta, envía una foto/archivo o hace una pregunta específica, el sistema pausa la IA (`ESCALADO_HUMANO`) y dispara la alerta visual **`📱 Red social`** para atención humana. |
| **Consulta si somos un chatbot / IA / robot (`📞 Bot/IA · Llamar`)** | Si el cliente pregunta si está hablando con un chatbot, bot, IA, robot o respuestas automáticas (incluso con errores como `"chatboot"` o combinado con pedir humano), el sistema responde automáticamente en todos los canales (WhatsApp, Facebook, Instagram y Chat Web): **`"No, somos un equipo de ventas con herramientas de automatización. Si me permite, le contacto telefónicamente y coordinamos por esa vía."`**, escala el chat a **`ESCALADO_HUMANO`**, activa la **alerta visual de Atención Humana (`📞 Bot/IA · Llamar`)**, registra nota interna y notifica al equipo de ventas. |
| **Confirmar solo datos realmente guardados + fechas sin año** | Las fechas en español sin año se convierten a su próxima ocurrencia (`America/Guayaquil`, `YYYY-MM-DD`). Si el bot pidió fecha exacta, el webhook la normaliza y guarda directamente (`✅ Fecha`). ARIA tiene guarda de salida para no confirmar fechas no guardadas. |
| **No re-preguntar datos ya respondidos en el flujo guiado** | Antes de volver a preguntar `fechaEntrega`, se revisan los últimos 6 mensajes del cliente; al elegir horario se confirma día de semana, fecha y rango y se avanza directo a **Ubicación**. |
| **Anti-repetición también para respuestas rápidas del sistema** | No se reenvía un menú idéntico (`[BOTONES: ...]`) ya enviado en el chat activo. |
| **Repetición causada por el bot no es "pregunta repetida"** | Si el mensaje del bot inmediatamente anterior repitió una pregunta previa del propio bot, no se silencia la IA ni se culpa al cliente; se deja nota interna `REPETICION_CAUSADA_POR_BOT`. |
| **Mensaje de espera y `ESCALADO_HUMANO` al silenciar la IA** | Al silenciar la IA por alerta de Atención Humana (excepto alertas con respuesta propia), se cambia el estado a `ESCALADO_HUMANO`, se envía una sola vez el mensaje de espera (`"Gracias por su paciencia 🌸 Una de nuestras asesoras revisará su pedido y le escribirá en unos minutos."`) y se notifica por push al equipo de ventas. |
| **Alerta visual de Atención Humana en Chat de Ventas** | Todo chat que requiera revisión humana (**consulta Bot/IA**, **pregunta repetida**, **catálogo repetido**, **solicitud de horario específico**, **entrega >10 km**, **audio no claro** o **escalamiento por IA**) muestra:<br>1. Una **barra vertical naranja** en el borde derecho de la tarjeta del chat en la lista lateral.<br>2. Insignia visible con el motivo (`📞 Bot/IA · Llamar`, `⚠️ Atención humana`, `🔁 Repetida`, `🖼️ Catálogo rep.`, `⏰ Hora fija`, `📍 >10 km`).<br>3. Banner bajo el compositor con botones **`Tomar Chat`** y **`Revisado`**. |

---

## 7. Operación omnicanal, contactos y despacho delivery

- **Agrupación por cliente multicanal:** chats de un mismo teléfono (Web + líneas WhatsApp) se agrupan en una sola ficha manteniendo diferenciados sus canales y líneas.
- **Clasificación de contactos:** `Cliente`, `Proveedor`, `Personal`, `Delivery Auto` y `Delivery Moto` (con prioridad).
- **Despacho Delivery en cascada por pedido:** solicita disponibilidad al delivery prioritario asociado al `#Pedido` con temporizador de 5 minutos y cancelación automática si acepta el siguiente.
- **Botón atrás móvil, alertas bajo el input y compositor auto-expandible:** el botón atrás regresa de la conversación a la lista de chats; la barra de herramientas es deslizable con íconos y opción de copiar historial en JSON; las alertas operativas (`Requiere Atención Humana`, `Reanudar IA`, `Link de pago`) se muestran **debajo** del input de mensajes, y el campo de texto se expande automáticamente al escribir o cargar plantillas `/` de 2 o más líneas.
