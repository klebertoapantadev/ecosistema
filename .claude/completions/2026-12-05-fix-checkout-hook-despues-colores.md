# Cierre: Fix bloqueo de pago en Tinkay tras elegir colores (React error #310)

- **Fecha:** 2026-12-05
- **Aplicación:** `apps/tinkay-web`
- **Causa raíz:** En el commit `70093394`, `const horariosPostPago = useMemo(...)` quedó declarado en la línea 1390 de `ModalCheckoutTinkay.tsx`, **después** del retorno temprano `if (!checkoutAbierto) return null;` (línea 821). Al elegir colores y pulsar «Comprar ahora», `checkoutAbierto` cambiaba de `false` a `true`, provocando una violación de `react-hooks/rules-of-hooks` (Minified React error `#310`: *Rendered more hooks than during the previous render*) que abortaba la apertura de la Caja de Pago Rápido.
- **Cambios aplicados:**
  1. `apps/tinkay-web/modulos/ecommerce/componentes/ModalCheckoutTinkay.tsx`: movido `horariosPostPago = useMemo(...)` antes del `if (!checkoutAbierto) return null;` y tipado `catch (err: unknown)` (0 errores ESLint en el archivo).
  2. `apps/tinkay-web/modulos/ecommerce/contexto-carrito.tsx`: memorizado `actualizarEntregaUnificada` con `React.useCallback` para estabilizar las dependencias de los `useEffect` de fechas/horarios en `ModalCheckoutTinkay`.
  3. `apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx`: añadido aviso inline `role="alert"` de `errorPersonalizacion` justo encima del botón sticky «Comprar ahora» para que en móvil el cliente vea de inmediato si falta elegir color de Base o Papel.
- **Verificación:**
  - `pnpm --filter tinkay-web exec eslint ...`: 0 errores.
  - `pnpm --filter tinkay-web typecheck`: OK.
  - `pnpm --filter tinkay-web build`: OK (Next.js 15.5.29).
  - Prueba E2E en Chrome headless contra build local (`next start`): selección solo rosa muestra aviso inline -> selección rosa + base abre Paso 1 (`Pedido`) -> Paso 2 (`Entrega`) -> Paso 3 (`Contacto`) -> Paso 4 (`Pago`) con **0 errores en runtime/consola**.
