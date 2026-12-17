# Cierre: Recepción de fotos compartidas por PWA (Web Share Target) en Tinkay

- **Fecha:** 2026-12-17
- **Alcance:** `packages/comercio` y `apps/tinkay-web`

## Qué se implementó
1. **Utilidades Web Share Target (`packages/comercio/src/utils/compartirPwa.ts`):**
   - Manejo de Cache Storage (`eco-share-target-v1`) con claves `/__share-target/archivo` y `/__share-target/meta` para leer, limpiar, consumir y guardar manualmente fotos compartidas.
2. **Manifest PWA y Service Worker (`apps/tinkay-web`):**
   - `app/manifest.ts`: añadido `share_target` (`POST /api/compartir-pwa`, `multipart/form-data`, imágenes) y `shortcuts` (`Registrar Gasto`, `Chat Ventas`).
   - `public/sw-operaciones.js` (`eco-portal-operaciones-v10`): preservación de `eco-share-target-v1` durante `activate`, intercepción de `POST /api/compartir-pwa` guardando la imagen recibida + metadatos en Cache Storage y redirección `303` a `/panel/compartir?recibido=1`.
   - `app/api/compartir-pwa/route.ts`: Route Handler de respaldo si el Service Worker aún no interceptó la petición.
3. **Selector extensible de destino (`/panel/compartir`):**
   - `app/panel/compartir/page.tsx` + `SelectorDestinoCompartido.tsx`: vista previa de la foto recibida, lista declarativa de destinos con **Registrar Gasto** activo (`/panel/gastos?nuevo=1&compartido=1`) y **Registrar Venta** preparado como próximo módulo (`Próximamente`), además de selección manual de respaldo y botón de descarte.
4. **Consumo automático en Gastos (`/panel/gastos` + `ConsolaGastosProveedores.tsx`):**
   - Al llegar con `?compartido=1`, consume la foto compartida, abre el modal **Nuevo Gasto**, comprime la imagen y ejecuta automáticamente la lectura del comprobante con ARIA.
