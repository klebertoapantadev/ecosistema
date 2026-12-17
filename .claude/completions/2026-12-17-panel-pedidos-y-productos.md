# 2026-12-17 — Panel Tinkay: Pedidos tienda y Productos

## Cambios
- `packages/comercio/src/componentes/BandejaPedidosTienda.tsx`: fondo del botón "Nuevo Pedido" (IA) = `var(--eco-boton-ia-fondo, <degradado violeta anterior>)`.
- `packages/comercio/src/componentes/CatalogoProductosComercio.tsx`: ancho mínimo de tarjeta en modo Configuración = `var(--catalogo-admin-min, 340px)`.
- `packages/comercio/src/componentes/TarjetaBeneficiosCorporativosCliente.tsx`: con `ocultarSiNoTiene`, no muestra "Verificando membresía corporativa y beneficios B2B…" mientras carga (aplica a todas las marcas; solo quita un aviso de carga que luego desaparecía).
- `apps/tinkay-web/app/globals.css`: `.panel-layout { --eco-boton-ia-fondo: #221E1B; --catalogo-admin-min: 220px; }` → botón carbón y 3 productos por fila a 1024 px (4 a 1280 px), verificado inyectando el ancho en producción.
- `apps/tinkay-web/app/panel/pedidos/page.tsx`: título "Pedidos tienda" + una frase; título de pestaña.
- `apps/tinkay-web/app/panel/catalogo-productos/page.tsx`: título de pestaña "Productos — Tinkay"; se quita la "X" de cerrar (el menú lateral ya da la salida).
