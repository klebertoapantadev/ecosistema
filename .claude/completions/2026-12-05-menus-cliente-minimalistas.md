# 2026-12-05 — Menús de cliente minimalistas (ocultar Mis Pedidos y Mi Carrito vacíos)

## Resumen
Se aplicó la regla minimalista condicional en **todos los menús de cliente** de `tinkay-web` para que **`Mis Pedidos`**, **`Mi Carrito`** (incluido el botón de carrito en cabecera) y **`Mis Proformas`** aparezcan **únicamente cuando el cliente posee al menos un elemento**, evitando estados vacíos y desbordes en móvil.

## Cambios realizados
- [`packages/comercio/src/acciones-logistica.ts`](../../packages/comercio/src/acciones-logistica.ts): se añadió `tienePagoOComprobante` a `ResumenMiProformaEvento` para detectar con precisión pedidos confirmados o con comprobante.
- [`apps/tinkay-web/modulos/ecommerce/estado-cliente.ts`](../../apps/tinkay-web/modulos/ecommerce/estado-cliente.ts): helper único `esPedidoClienteActivo` y `contarPedidosYProformasCliente` (incluyendo `NUEVO_CONFIRMADO`, `NUEVO_POR_CONFIRMAR` y `PEDIDO_TIENDA`) compartido por layout, encabezado, espacio cliente y proformas.
- [`apps/tinkay-web/app/panel/layout.tsx`](../../apps/tinkay-web/app/panel/layout.tsx) y [`apps/tinkay-web/app/panel/AccionesProformaPanelCliente.tsx`](../../apps/tinkay-web/app/panel/AccionesProformaPanelCliente.tsx): conteo exacto unificado para `conteoPedidosInicial` y compras personales.
- [`apps/tinkay-web/modulos/ecommerce/componentes/MarcoEcommerceClienteTinkay.tsx`](../../apps/tinkay-web/modulos/ecommerce/componentes/MarcoEcommerceClienteTinkay.tsx): `Mis Pedidos`, `Mi Carrito`, botón superior de carrito y enlaces del pie se ocultan cuando su conteo es 0; actualización reactiva con `eco:refrescar-notificaciones` y fallback automático de pestaña activa.
- [`apps/tinkay-web/modulos/ecommerce/componentes/EspacioClienteEcommerceTinkay.tsx`](../../apps/tinkay-web/modulos/ecommerce/componentes/EspacioClienteEcommerceTinkay.tsx): pestañas `Mis Pedidos` y `Mi Carrito` condicionales; la grilla de pestañas se oculta por completo si el cliente no tiene pedidos, carrito ni proformas (mostrando directamente `Promociones` y CTA `Ver Catálogo`).
- [`apps/tinkay-web/modulos/ecommerce/componentes/EncabezadoEcommerce.tsx`](../../apps/tinkay-web/modulos/ecommerce/componentes/EncabezadoEcommerce.tsx): el botón `Carrito` de la cabecera de tienda y los enlaces `Mis Pedidos` / `Mi Carrito` del menú hamburguesa solo se renderizan cuando tienen elementos (`> 0`).
- [`gobernanza/productos/tinkay/especificacion-funcional.md`](../../gobernanza/productos/tinkay/especificacion-funcional.md): documentada la regla de menús minimalistas condicionales en `TNK-002`.
