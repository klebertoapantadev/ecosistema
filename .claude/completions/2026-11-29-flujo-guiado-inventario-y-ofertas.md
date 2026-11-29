# Cierre de Tarea — Flujo Guiado de Nuevo Inventario y Cierre con/sin Ofertas (`TNK-005`)

**Fecha:** 2026-11-29  
**Rama:** `master`

## Objetivo
Reorganizar la experiencia de entrada y cierre en `/panel/inventario-rosas` (`ConsolaInventarioRosas.tsx`) para que:
1. Lo primero visible al ingresar sea crear un **Nuevo Inventario** eligiendo entre **Con Fotos + Edición Manual** (`Tomar Foto` / `Subir Fotos` con conteo IA + ajuste manual) o **Inventario Manual** (`Conteo Manual` directo sin fotos).
2. Al terminar el conteo, el equipo tenga el paso explícito para **registrar/actualizar colores y flores en oferta** (`Con ofertas` → Paso 2 usando el stock recién contado → `Guardar con ofertas`) o **actualizar sin ofertas** (`Sin ofertas`, publicando el corte y desactivando ofertas previas en un solo paso).

## Cambios Realizados
- [`packages/comercio/src/componentes/ConsolaInventarioRosas.tsx`](../../packages/comercio/src/componentes/ConsolaInventarioRosas.tsx):
  - Elevó la tarjeta **Nuevo Inventario** al primer lugar de la pantalla con indicador de 2 pasos (`1. Conteo` → `2. Ofertas`) y aviso compacto de vencimiento `> 15h` con `Notificar equipo`.
  - Agregó el selector inicial de 2 tarjetas táctiles (`Con Fotos + Edición Manual` y `Inventario Manual`) y barra compacta una vez iniciado el conteo.
  - Implementó `handleFinalizarInventario("con_ofertas" | "sin_ofertas")` y `renderSelectorOfertas(...)` reutilizable:
    - En **Paso 2 (`Con ofertas`)**, los chips muestran el stock real del **nuevo conteo en curso** (`stockEnCurso`), avisan con etiqueta `Sin stock` si una oferta previa quedó en `0`, y permiten ajustar `%` individual antes de pulsar **`Guardar con ofertas`** o **`Sin ofertas`**.
    - En **Paso 1** y **Paso 2**, **`Sin ofertas`** publica el nuevo corte y actualiza la tienda desactivando ofertas (`activo: false`, `colores: []`, `descuentosPorColor: {}`).
  - Movió **Último inventario en tienda** a la segunda tarjeta con un resumen compacto de ofertas vigentes y botón desplegable **`Editar ofertas`** para ajustes rápidos entre inventarios.
- [`gobernanza/productos/tinkay/especificacion-funcional.md`](../../gobernanza/productos/tinkay/especificacion-funcional.md):
  - Actualizado `TNK-005` documentando el nuevo flujo guiado de 2 pasos y cierre con/sin ofertas.
