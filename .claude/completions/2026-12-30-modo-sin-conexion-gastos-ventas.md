# Modo sin conexión: gastos y ventas (fase 1 y 2) — 2026-12-30

## Pedido
Registrar gastos y ventas (ingresos) sin internet. Solo creación, sin edición. Se guarda en el
celular con foto, hora, responsable y valor (obligatorio). Al volver la conexión, Aria lee la
foto, completa los campos y se sincroniza.

## Qué se hizo
- `packages/comercio/src/sin-conexion.ts` (navegador): cola IndexedDB `eco_sin_conexion_db/registros`,
  sesión local `eco_sesion_sin_conexion` (usuario, nombre, permisos), compresión de foto (1600 px, JPEG 0.7).
- `packages/comercio/src/acciones-sin-conexion.ts` ("use server"): `sincronizarGastoSinConexionAction` y
  `sincronizarVentaSinConexionAction`. Idempotentes por `detalle->>uuid_offline`. Aria analiza la foto;
  el monto guardado es SIEMPRE el que ingresó el usuario; si Aria lee otro valor se anota "⚠️ Revisar".
  Detalle: `registrado_sin_conexion`, `capturado_en`, `responsable_sin_conexion`.
- `registrarGastoAction` y `registrarVentaManualAction` aceptan `detalleExtra` (se mezcla en el JSON de detalle).
- `componentes/PanelSinConexion.tsx`: pantalla con estado en línea/sin conexión, formularios y lista de pendientes.
- `componentes/PrepararSinConexion.tsx`: en el layout del panel guarda la sesión local, pide al SW precachear
  `/sin-conexion` y sube pendientes al volver internet; aviso flotante "N registros sin subir".
- `apps/tinkay-web/app/sin-conexion/page.tsx` (estática, fuera de /panel) + matcher del middleware.
- `public/sw-operaciones.js` v12: navegaciones a `/panel/*` y `/sin-conexion` son network-first; si fallan
  sirve `/sin-conexion` desde la caché `eco-sin-conexion-v1` (se conserva entre versiones). Mensaje
  `PREPARAR_SIN_CONEXION` precachea la página y sus `/_next/static`.
- Manifest: acceso directo "Sin conexión".

## Pendiente
- Fase 3: reportar entrega exequial sin conexión (requiere la lista del día cacheada). Hoy el botón
  enlaza a /panel/entregas, que ya tiene cola offline propia cuando la página está abierta.
- Requisito de uso: abrir el panel con internet al menos una vez en cada celular.

## Ajuste 2 (mismo día): no abría en modo avión + indicadores
- SW v13: toda navegación a `/`, `/panel/*` o `/sin-conexion` intenta la red (con límite de 9 s; 4 s para
  /sin-conexion) y, si no hay internet, REDIRIGE a `/sin-conexion` (así la dirección coincide con la página
  guardada y Next hidrata bien). Si todavía no hay copia guardada, muestra una página propia que explica
  qué hacer. Responde al panel con `ESTADO_SIN_CONEXION {listo, archivos}` (MessageChannel).
- `/sin-conexion` muestra una pantalla de arranque «Abriendo el modo sin conexión…» antes de cargar.
- Panel: aviso único «✅ Listo para usar sin conexión en este celular», franja «📴 Sin conexión» con
  acceso a registrar, y `loading.tsx` dice «Cargando módulo…» / «La conexión está lenta…» o advierte sin conexión.
