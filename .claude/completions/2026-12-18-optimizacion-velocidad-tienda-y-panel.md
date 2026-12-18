# 2026-12-18 — Optimización de velocidad: tienda pública y panel

## Medición en producción (antes)
- Portada `/`: dinámica en cada visita (`no-store`, Vercel MISS), respuesta 370–760 ms, **HTML 806 KB** (677 iconos SVG en línea por ~50 tarjetas renderizadas + 212 KB de datos del catálogo).
- JS de la portada: **2,3 MB sin comprimir**, incluidos `pdf-lib` (~412 KB, solo para el comprobante PDF del checkout), el checkout con PagoPlux/Supabase (~337 KB) y `fbevents.js` de Meta (~434 KB).
- Panel: 520–1 230 ms por página; `obtenerContextoAccesoTinkay` se ejecutaba 2 veces por solicitud (layout + página).

## Cambios
1. `packages/comercio/src/nombre-producto.ts` (nuevo) + export `./nombre-producto` en `packages/comercio/package.json`: `formatearNombreProductoConVariante` sin depender de pdf-lib. `pdf-pedido-tienda.ts` lo importa y lo re-exporta (compatibilidad).
2. `ModalCheckoutTinkay.tsx`: `generarPdfPedidoTiendaBytes` se importa dinámicamente al pedir el PDF.
3. `LandingEcommerceTinkay.tsx` y `MarcoEcommerceClienteTinkay.tsx`: `ModalDetalleProducto`, `DrawerProformaEvento`, `ModalCheckoutTinkay` y `ChatAriaFlotante` con `next/dynamic` (`ssr: false`).
4. `VitrinaCatalogoTinkay.tsx`: render progresivo (12 tarjetas, +12 al acercarse al final o con "Ver más arreglos"); se reinicia al cambiar de categoría o búsqueda.
5. `modulos/ecommerce/servicio-catalogo-servidor.ts` (nuevo): catálogo (30 s) e inventario de colores (60 s) con `unstable_cache` + tag `catalogo-tinkay`. Lo usan portada, categoría, producto, metadata y el feed de Meta. `servicio-catalogo.ts` no cambia (también lo usa el navegador).
6. `ProveedorMarketingMeta.tsx`: `fbevents.js` se inserta con `requestIdleCallback` (timeout 4 s; respaldo 2,5 s). Los eventos quedan en la cola `fbq.queue`.
7. `app/panel/acceso-tinkay.ts`: `obtenerContextoAccesoTinkay` envuelto en `React.cache` (una vez por solicitud).

## Riesgos y cómo verificarlos
- Cambios del catálogo hechos en el panel tardan hasta 30 s en verse en la tienda (60 s los colores). Si se necesita inmediato, llamar `revalidateTag('catalogo-tinkay')` al guardar productos.
- `unstable_cache` con `fetch(..., { cache: 'no-store' })` dentro: probar con `pnpm build && pnpm start` que la portada carga y que no hay error en el log del servidor.
- Deep link `/?producto=<slug>` debe seguir abriendo el detalle (ahora se carga tras pintar la página).
