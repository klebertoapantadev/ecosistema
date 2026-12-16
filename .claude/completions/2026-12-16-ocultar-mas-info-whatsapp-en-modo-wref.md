# Cierre — Ocultar botón duplicado de WhatsApp al llegar desde `?wref=`

- **Fecha:** 2026-12-16
- **Alcance:** `tinkay-web` (`TarjetaProductoConCarrusel.tsx`) y `gobernanza/productos/tinkay/especificacion-funcional.md`.

## Cambio realizado
- En `apps/tinkay-web/modulos/ecommerce/componentes/TarjetaProductoConCarrusel.tsx`, se condicionó el renderizado del botón secundario `Más info` (`.btn-whatsapp-info-tarjeta`) a `!modoWhatsapp.activo`, de modo que cuando el visitante llega desde WhatsApp (`?wref=` / sesión puente activa) no aparezcan dos botones de WhatsApp seguidos y se muestre únicamente el botón verde **`Comprar`**.
- Actualizada la documentación funcional en `gobernanza/productos/tinkay/especificacion-funcional.md`.

## Verificación
- `pnpm --filter tinkay-web typecheck`: 0 errores.
- `pnpm --filter tinkay-web build`: exitoso.
