# Ocultar «Mis Proformas» cuando el cliente no tiene proformas

- **Fecha:** 2026-12-03
- **Archivos modificados:**
  - `apps/tinkay-web/modulos/ecommerce/componentes/MarcoEcommerceClienteTinkay.tsx`
  - `apps/tinkay-web/modulos/ecommerce/componentes/EspacioClienteEcommerceTinkay.tsx`
  - `apps/tinkay-web/modulos/ecommerce/componentes/EncabezadoEcommerce.tsx`
- **Cambio:**
  - La opción «Mis Proformas» (píldoras superiores, menú lateral móvil, tarjetas de acceso rápido del portal cliente, pie de página y menú móvil de la tienda) ahora se muestra únicamente cuando el cliente tiene al menos una proforma guardada (`PROFORMA_EVENTO`) o un borrador activo (`cantidadTotalProforma > 0`).
  - Si un cliente sin proformas navega a `/panel?vista=proformas` o elimina su última proforma, el portal cambia automáticamente a `Mis Pedidos` y oculta el texto de proformas en el saludo del hero.
