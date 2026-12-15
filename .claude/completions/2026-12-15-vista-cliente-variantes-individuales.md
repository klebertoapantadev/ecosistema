# Cierre: Tarjetas individuales por variante en "Vista Cliente" de Catálogo

- **Fecha:** 2026-12-15
- **Alcance:** `packages/comercio` (`/panel/catalogo-productos`) y gobernanza de Tinkay (`TNK-001`).

## Cambios realizados

1. **`packages/comercio/src/componentes/CatalogoProductosComercio.tsx`**:
   - Agregado `obtenerNombreTarjetaVarianteIndividual` (en paridad con `obtenerNombreProductoIndividual` de `filtrado-catalogo.ts`) para generar el título limpio de cada variante combinando producto y variante sin duplicar prefijos ni mostrar `(Tarifa Estándar)`.
   - Expandido `tarjetasARenderizar` cuando `modoVista === "cliente"`, generando una tarjeta por cada variante activa (`v.var_activo !== false`) ordenada por `orden` y precio, con soporte de filtrado por búsqueda también a nivel de variante (nombre, SKU o detalle) y actualizando `Todas (N)` con `totalTarjetasVistaCliente`.
   - Aislado el carrusel de fotos en tarjetas individuales (`cardKey = `${p.pro_id}__${v.var_id}``) y restringido `fotosDisponibles` en `Vista Cliente` a las fotos propias de esa variante (`portada_url` + `galeria_urls`), usando las fotos del Master únicamente como fallback si la variante no posee fotos propias.
   - Ocultado el bloque selector `TAMAÑO:` / `Opción:` dentro de `Vista Cliente`, manteniendo intacta la vista agrupada con acciones de edición en `Configuración` (`modoVista === "admin"`).
2. **`gobernanza/productos/tinkay/especificacion-funcional.md`**:
   - Documentada en `TNK-001` la separación de variantes activas en tarjetas individuales dentro de `Vista Cliente`.

## Verificación

- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web build`
