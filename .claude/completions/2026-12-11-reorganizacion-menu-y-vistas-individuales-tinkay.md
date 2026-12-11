# Cierre: Reorganización del Menú Tinkay y Vistas Individuales por Funcionalidad (`TNK-012`)

- **Fecha:** 2026-12-11
- **Objetivo UX:** Reducir la carga cognitiva en `tinkay-web/panel/*` para operadores y decoradores florales mediante secciones claras en la barra lateral y separación de módulos multi-funcionales en vistas individuales enfocadas, manteniendo el sistema visual sobrio (`#F6F4F0`, `#FFFFFF`, `#F8F7F4`, `#221E1B`, `#2F4737`).

## Cambios realizados
1. **Primitiva compartida de vistas y sincronización URL (`@eco/primitivas`):**
   - Creados `BarraVistasPanel` y `useVistaPanelQuery` en `packages/primitivas/src/BarraVistasPanel.tsx`.
2. **Navegación lateral y consola de configuración (`@eco/configuracion-negocio`):**
   - `NavegacionPanelLateral.tsx`: soporte para `seccion` (grupos colapsables en operación) y `subitems` desplegables con resaltado y cambio instantáneo de `?vista=` / `?tab=`.
   - `ConsolaConfiguracionUnificada.tsx`: modo `modoVistaIndividual` (oculta la barra redundante de 8 pestañas y las píldoras globales en rutas individuales) y reenvío de `vistaInicial`.
3. **Envíos y Cobertura dividido en 4 vistas (`FormularioLogisticaCobertura.tsx`):**
   - `Mapa y Zonas` (`/panel/logistica?vista=mapa`)
   - `Funerarias y Lugares` (`/panel/logistica?vista=ubicaciones` — al pulsar `Cotizar` cambia automáticamente al mapa y muestra la ruta)
   - `Taller y Tarifas` (`/panel/logistica?vista=tarifas`)
   - `Horarios de Reparto` (`/panel/logistica?vista=horarios`)
4. **Resto de configuraciones y módulos operativos en vistas individuales:**
   - `FormularioAria.tsx`: `Agente ARIA` | `WhatsApp YCloud` | `Facebook e IG` | `Comentarios` | `Estudio IA`.
   - `ConfiguracionFacturacionSri.tsx`: `Datos del Emisor` | `Firma .p12` | `Secuenciales`.
   - `ConfiguracionPasarelaPayphone.tsx`: `Tarjetas` | `Transferencia y QR`.
   - `FormularioMarketingMeta.tsx`: `Pixel y CAPI` | `Catálogo Meta` | `Atribución`.
   - `ConsolaTallerFloral.tsx`: `Cola de Producción` | `Calendario Taller`.
   - `ConsolaEntregaInmediata.tsx`: `Galería Activa` | `Publicar Arreglo` (retorna a galería tras publicar).
   - `ConsolaEnvioPedidosTaller.tsx`, `ConsolaInventarioRosas.tsx`, `ConsolaConfirmacionEntregas.tsx` y `ConsolaDirectorioContactos.tsx`: sincronización bidireccional con `?vista=` / `?tab=`.
   - `apps/tinkay-web/app/panel/usuarios/PanelUsuariosTinkay.tsx`: `Equipo` | `Invitar`.
5. **Reorganización del menú lateral e inicio (`apps/tinkay-web/app/panel/layout.tsx`, `page.tsx`, páginas de config y operación):**
   - Barra lateral agrupada en: `Operación Diaria`, `Ventas y Clientes`, `Exequiales IESS`, `Catálogo y Finanzas`, y `Configuración` (con acceso directo por sub-vista).
6. **Buscador en menú lateral y gestión individual de aliases en ubicaciones frecuentes:**
   - `NavegacionPanelLateral.tsx`: barra de búsqueda en vivo (con limpieza rápida, `Escape`, `Enter` directo al primer resultado y filtrado de secciones y sub-vistas).
   - `EditorUbicacionesFrecuentes.tsx`: reemplazo del campo separado por comas por gestor individual de aliases en chips (`Agregar`, quitar `×` uno a uno, y `+ Alias` directo sobre cada tarjeta).
