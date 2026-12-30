# Comentarios Facebook / Instagram (Tinkay): 🌹, WhatsApp y preguntas frecuentes — 2026-12-29

## Pedido
Respuestas a comentarios con 🌹 en lugar de 🌿, pedir el WhatsApp del cliente y llevarlo a la
web, al WhatsApp de la tienda o a dejar su contacto. Responder preguntas frecuentes: dónde
están, si aceptan tarjeta, catálogo.

## Cambios
- `supabase/migrations/20261229000002_tinkay_comentarios_meta_rosa_whatsapp_y_faq.sql`:
  plantillas de Tinkay actualizadas (pública: web + WhatsApp + «envíanos tu número por mensaje»;
  privada: pide el número de WhatsApp). `com_fn_interno_procesar_comentarios_meta` reconoce
  FAQ_UBICACION, FAQ_PAGOS y FAQ_CATALOGO y admite `{{whatsapp}}` y `{{direccion}}`.
  WhatsApp por defecto: https://wa.me/593992922343; dirección: Av. De los Granados E14-619,
  frente a Medicity (Quito).
- `packages/configuracion-negocio`: textos por defecto del formulario con 🌹 y marcadores nuevos.
- `packages/comercio/src/logistica.ts`: vuelve la corrección de cotizar con enlaces cortos de
  Google Maps (2026-12-23), que no llegó a publicarse.

## Pendiente fuera del código
Instagram: «(#200) … permisos de Instagram para la respuesta privada». El token de la app de
Meta no tiene el permiso de mensajes de Instagram (instagram_manage_messages /
instagram_business_manage_messages) o falta aprobarlo en la revisión de la app.

## Respuestas rápidas (RR) como fuente de las respuestas en redes
- Si el comentario coincide con las «preguntas del cliente» de una respuesta rápida activa
  (mismo criterio que Carolina en WhatsApp: `buscarPreguntaFrecuenteCliente`, portado a SQL en
  `comun_comercio.com_fn_faq_palabras_clave`), se responde «¡Hola {nombre}! 🌹 » + texto de la RR
  + «Catálogo 👉 … · WhatsApp …». Regla registrada: `RESPUESTA_RAPIDA /atajo`; suma 1 al uso de la RR.
- Orden: condolencias → eventos → respuesta rápida → textos de respaldo (ubicación, pagos,
  catálogo) → respuesta general.
- Nuevas RR en «Preguntas frecuentes» (no se recrean si se borran): /direcciontienda y /catalogoweb.
  /formasdepago suma la pregunta «¿Aceptan tarjeta?».
- Prueba del criterio: «¿Aceptan tarjeta?» → /formasdepago; «Dónde están?» → /direcciontienda;
  «Precios» → /catalogoweb; «Me puede dar información» → respuesta general.

## Nombre en el saludo
`comun_comercio.com_fn_nombre_para_saludo(nombre)`: Facebook → primera palabra del nombre
(«Ana Luisa Vega» → «Ana», «MARIA JOSE» → «María»); Instagram → nombre más largo de una lista
de 265 nombres al inicio del usuario («marisolsanchezpisco» → «Marisol», «andres.lopez_93» →
«Andrés»). Cuentas sin nombre claro («floresyeventos_quito», «universoledambato») → «¡Hola! 🌹».
Sin IA: es inmediato y no inventa nombres.
