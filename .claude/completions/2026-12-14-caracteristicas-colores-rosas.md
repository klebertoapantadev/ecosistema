# Cierre: Indicación de Colores de Rosas en Características del Arreglo (2026-12-14)

## Cambio realizado
- En [personalizacionFloral.ts](file:///c:/IA/Ecosistema/packages/comercio/src/utils/personalizacionFloral.ts), `obtenerCaracteristicasComposicionCliente` ahora agrega el detalle de selección de colores al componente `rosas` cuando `habilitada !== false`:
  - Si `maxColoresRosas > 1`: `"puedes combinar hasta N colores de rosas"`.
  - Si `maxColoresRosas === 1`: `"selecciona el color de rosas de tu preferencia"`.
- Reflejado automáticamente en `¿Qué incluye este arreglo?` (`CatalogoProductosComercio.tsx`) y en `Beneficios / ¿Qué incluye?` (`ModalDetalleProducto.tsx`), y cubierto con pruebas unitarias en `personalizacionFloral.test.ts`.
