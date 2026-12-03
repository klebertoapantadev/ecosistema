# Optimización vista móvil de Chats Omnicanal (`/panel/conversaciones`)

- **Fecha:** 2026-12-03
- **Archivos modificados:**
  - `packages/configuracion-negocio/src/componentes/MarcoPanelLateral.tsx`
  - `packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx`
  - `apps/tinkay-web/app/globals.css`
  - `packages/identidad/src/estilos-base.css`
- **Cambios:**
  - En móvil (`<= 880px`), en `/panel/conversaciones` se oculta la barra superior oscura (`panel-barra-movil`) y el padding exterior de `panel-contenido`, dejando la pantalla a `100dvh` de borde a borde dedicada exclusivamente a los chats.
  - Se traslada el acceso `Ir a Tienda` al menú lateral móvil (`MarcoPanelLateral`) y se conecta la apertura del menú lateral mediante el evento `eco:abrir-menu-lateral`.
  - Se oculta en celular la barra superior de pestañas (`Chats`, `Equipo`, `Simular IA`, `Compras`, etc.) para enfocar la vista en los chats.
  - Se unifica en una sola fila superior compacta `[ ☰ ] + [ Buscar chat o teléfono… ] + [ ▽ Filtros ] (+ [ ▽× Limpiar ] si hay filtros activos)` con altura uniforme de `36px`.
  - En celular, los filtros por canales (`Todos`, WhatsApp, Web, Facebook, Instagram, Telegram, TikTok) se ubican dentro del panel desplegable de `Filtros` junto con el resto de filtros (y cuentan en el badge del botón `Filtros`).
