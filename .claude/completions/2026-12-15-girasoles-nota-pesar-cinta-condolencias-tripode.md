# Cierre: Girasoles+Rosas (Límite N), Nota de Pesar, Cinta Condolencias y Trípode de Madera (2026-12-15)

## Cambios realizados

1. **Combinación Girasoles y Rosas con límite `N` ([personalizacionFloral.ts](file:///c:/IA/Ecosistema/packages/comercio/src/utils/personalizacionFloral.ts), [ModalDetalleProducto.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx))**:
   - Se agregó `obtenerMaxColoresRosasParaModo(config, modo)`: cuando `modo === "girasoles_y_rosas"` y `maxColoresRosas > 1` (ej. `3`), los girasoles ocupan 1 cupo dejando al cliente elegir `Solo Girasoles`, `1 color de rosas + girasoles` o hasta `N - 1` (ej. `2`) colores de rosas + girasoles.
   - `obtenerModosFlorDisponibles` siempre expone `Solo Girasoles` cuando `permiteGirasolesYRosas` está activo, y en el modal de tienda se añadieron accesos rápidos y etiquetas claras (`1/3`, `🌻 + 1 color`, `🌻 + 2 colores`).

2. **"Nota de Pesar" y `Cinta Condolencias` mutuamente excluyente con `Cinta Dedicatoria`**:
   - Se reemplazó `"Tarjeta de condolencias"` / `"tarjeta de condolencias"` por `'Incluye tarjeta "Nota de Pesar" personalizada.'` en composición y características (con deduplicación de beneficios manuales).
   - Se agregó `incluyeCintaCondolencias` (mutuamente excluyente con `incluyeCintaDedicatoria` tanto en UI de [EditorPersonalizacionFloralProducto.tsx](file:///c:/IA/Ecosistema/packages/comercio/src/componentes/EditorPersonalizacionFloralProducto.tsx) como al normalizar en `personalizacionFloral.ts`), enlazada con las frases de condolencias de [ModalDetalleProducto.tsx](file:///c:/IA/Ecosistema/apps/tinkay-web/modulos/ecommerce/componentes/ModalDetalleProducto.tsx).

3. **Nueva base `Trípode/Pedestal de madera`**:
   - Agregada como `tripode_pedestal_madera` en `TipoEnvoltorioFloral` y `OPCIONES_TIPO_ENVOLTORIO_FLORAL`, incluida en el editor administrativo y en composición/características del cliente sin requerir selector de color al comprar.
