# Cierre: Navegación de Meses Históricos en Calendario Exequiales (`TNK-005`)

- **Fecha:** 2026-12-08
- **Diagnóstico:**
  - En Supabase (`comun_comercio.com_entrega_evidencia`) las **93 entregas históricas** de septiembre (`46`) y octubre (`47`) más las `3` de diciembre sí estaban cargadas; **noviembre 2026** no tiene órdenes ni informes históricos cargados (`0`).
  - Al pulsar `< Anterior` desde diciembre en móvil, el calendario aterrizaba en un **Noviembre 2026** vacío y la barra de acceso directo `Meses con órdenes` quedaba desplazada arriba de la tarjeta `Rango PDF`, ocultándose visualmente.
- **Solución:**
  1. **`packages/comercio/src/operaciones-taller.ts`:** agregado `obtenerResumenCalendarioMesEcuador` para calcular totales del mes, días con actividad, último día con orden y meses adyacentes con órdenes.
  2. **`packages/comercio/src/componentes/ConsolaConfirmacionEntregas.tsx`:**
     - La barra `Meses con entregas cargadas` (`Sep 2026 (46)`, `Oct 2026 (47)`, `Dic 2026 (3)`) ahora va pegada directamente sobre la cabecera del calendario (`< Anterior | Mes Año | Siguiente >`), moviendo `Rango PDF` debajo de la cuadrícula.
     - Al abrir `🗓️ Calendario mes`, se auto-enfoca el último día con entregas del mes visible si el día actual está vacío.
     - Si el mes visible está vacío (ej. Noviembre 2026), se muestra un aviso claro con botón directo `← Ir a Oct 2026 (47)` y accesos rápidos a todos los meses con informes cargados (tanto en la cabecera como en la tarjeta inferior de detalle).
     - En el detalle inferior se añadió conmutador `Día (X)` / `Mes (Y)` para inspeccionar todas las órdenes del mes visible sin necesidad de tocar día por día.
  3. **`packages/comercio/src/operaciones-taller.test.ts`:** pruebas unitarias para `obtenerResumenCalendarioMesEcuador`.
