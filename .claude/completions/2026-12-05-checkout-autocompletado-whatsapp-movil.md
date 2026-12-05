# Autocompletado móvil, memoria local y selector de contactos para WhatsApp en checkout

- **Fecha:** 2026-12-05
- **Archivo modificado:** `apps/tinkay-web/modulos/ecommerce/componentes/ModalCheckoutTinkay.tsx`
- **Cambios:**
  - Habilitado autocompletado nativo móvil en el campo de WhatsApp (`autoComplete="on"` en `<form>`, `id="checkout-whatsapp-tel"`, `name="tel"`, `inputMode="tel"`, `autoComplete="tel"` y `<label htmlFor>`).
  - Agregado `extraerPaisYTelefonoLocal` para detectar automáticamente el prefijo internacional (`+593`, `00593`, etc.) cuando el teclado móvil autocompleta o se pega/elige un contacto, ajustando el país sin duplicar el código.
  - Persistencia en `localStorage` (`tinkay_checkout_whatsapp_v1`) + respaldo del teléfono guardado en el chat web (`obtenerContextoVisitanteOmnicanal`) además del perfil autenticado (`seg_usuario.usu_whatsapp`).
  - Botón «Contactos» (`BookUser`, Contact Picker API `navigator.contacts.select(['tel'])`) visible únicamente en navegadores compatibles (Android Chrome / Edge).
