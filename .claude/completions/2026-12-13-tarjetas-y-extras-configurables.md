# Tipos de tarjeta (Impresa, Digital y Condolencias) y extras configurables por producto, variante y pedido

## Qué se implementó

1. **Modelo de configuración en catálogo** ([personalizacionFloral.ts](file:///c:/IA/Ecosistema/packages/comercio/src/utils/personalizacionFloral.ts)):
   - Agregados `incluyeTarjetaDigital`, `incluyeTarjetaCondolencias`, `extrasModo` (`"automatico" | "seleccionados" | "ninguno"`) y `extrasDisponiblesIds`.
   - `resolverPersonalizacionFloralEfectiva` y `normalizarConfiguracionPersonalizacionFloral` aceptan `esCondolenciasPorDefecto`.
   - Actualizados `formatearComposicionCompletaCliente` y `obtenerCaracteristicasComposicionCliente` para reflejar la tarjeta configurada.

2. **Editor de Producto y Variante** ([EditorPersonalizacionFloralProducto.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/EditorPersonalizacionFloralProducto.tsx), [ModalEditarProducto.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ModalEditarProducto.tsx), [ModalCrearProducto.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ModalCrearProducto.tsx)):
   - Bloque `Tarjetas disponibles` con las 3 opciones: `Tarjeta Dedicatoria Impresa`, `Tarjeta Dedicatoria Digital` (combinable con impresa) y `Tarjeta Condolencias` (excluyente).
   - Sección `4. Extras / Complementos Disponibles` con selector de modo (`Automático`, `Seleccionar extras`, `Sin extras`) y selección multi-extra desde el catálogo mediante `extraerExtrasCatalogoParaEditor`.

3. **Regla `"Para:"` en portada e interfaz de Tienda Pública** ([TarjetaDedicatoriaDigitalInteractiva.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/TarjetaDedicatoriaDigitalInteractiva.tsx), [ModalDetalleProducto.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx), [tipos.ts](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/tipos.ts), [ModalCheckoutTinkay.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/ModalCheckoutTinkay.tsx)):
   - `TarjetaDedicatoriaDigitalInteractiva` oculta `"Para:"` en la portada externa para tarjetas impresas básicas y condolencias, y lo muestra solo en tarjeta digital (o cuando `mostrarParaEnPortada` es `true`).
   - `ModalDetalleProducto` filtra extras según `extrasModo`/`extrasDisponiblesIds`, permite elegir entre las opciones de tarjeta habilitadas (capturando `"Para:"`, enlace de música y lyric opcional únicamente en modo Digital/Impresa+Digital), y muestra pestañas `Impresa (sin "Para:")` vs `Digital (con "Para:", música y lyric)` en el ejemplo interactivo.

4. **Pedidos y Taller** ([acciones-logistica.ts](file:///c:/IA/Ecosistema/packages/comercio/src/acciones-logistica.ts), [acciones-operaciones-taller.ts](file:///c:/IA/Ecosistema/packages/comercio/src/acciones-operaciones-taller.ts), [ModalImprimirTarjetaTaller.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ModalImprimirTarjetaTaller.tsx), [ConsolaEnvioPedidosTaller.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/ConsolaEnvioPedidosTaller.tsx)):
   - Persistencia de `tipoTarjeta`, `musicaUrl`, `musicaTitulo` y `lyricsTexto` desde el checkout hacia la orden.
   - En `ModalImprimirTarjetaTaller` y creación manual de pedido en `ConsolaEnvioPedidosTaller`, selector unificado para los 3 tipos (`Impresa`, `Digital`, `Condolencias`) y eliminación de `"Para:"` / `"En memoria"` en Condolencias para igualar el comportamiento de la impresa.

5. **Pruebas y gobernanza** ([personalizacionFloral.test.ts](file:///c:/IA/Ecosistema/packages/comercio/src/utils/personalizacionFloral.test.ts), [especificacion-funcional.md](file:///c:/IA/Ecosistema/gobernanza/productos/tinkay/especificacion-funcional.md)).
