# Cierre — Carga histórica de Exequiales IESS (Agosto y Noviembre 2026)

- **Fecha:** 2026-12-18
- **Proyecto Supabase:** `oaybbpdxhlxjbpwnoymy` (`ecosistema`)
- **Migración aplicada:** `supabase/migrations/20261218000001_historico_exequiales_agosto_noviembre_2026.sql`

## Verificación previa contra BDD (deduplicación)
- Al consultar `comun_comercio.com_entrega_evidencia` (`ent_negocio = 'tinkay' AND ent_eliminado_en IS NULL`), solo existían entregas en **2026-09** (46), **2026-10** (47) y **2026-12** (10).
- **2026-08** tenía `0` entregas y **2026-11** tenía `0` entregas activas (solo 1 registro de prueba eliminado `OT-0010`). Por ello se cargaron las 111 órdenes de los 4 archivos `.docx` adjuntos de forma idempotente (`ON CONFLICT (ent_uuid_cliente) DO NOTHING`).

## Detalle cargado
- `INF-IESS-2026-AGO-01` (01–15 ago 2026): **29 entregas**, sin fotografías en el documento original.
- `INF-IESS-2026-AGO-02` (17–30 ago 2026): **18 entregas válidas** (descartadas plantillas vacías #19–#35 del DOCX), sin fotografías en el documento original.
- `INF-IESS-2026-NOV-01` (01–15 nov 2026): **32 entregas**, **45 fotografías extraídas y optimizadas** en `apps/tinkay-web/public/evidencias-historico-nov-2026/nov1-*.jpg`.
- `INF-IESS-2026-NOV-02` (16–30 nov 2026): **32 entregas**, sin fotografías en el documento original.
- Todas las órdenes quedaron en estado `INCLUIDA_EN_INFORME`, ubicación fija de Quito (`Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador`) y marcadas como **Facturada y Pagada** (`pagado: true`, `estadoFacturacion: 'PAGADO'`).

## Totales verificados en Supabase tras la migración
- `2026-08`: 47 activas (0 con foto, 47 en informe, 47 pagadas)
- `2026-09`: 46 activas (21 con foto, 46 en informe, 46 pagadas)
- `2026-10`: 47 activas (47 con foto, 47 en informe, 47 pagadas)
- `2026-11`: 64 activas (32 con foto, 64 en informe, 64 pagadas)
- `2026-12`: 10 activas (8 con foto, 0 en informe, 0 pagadas)
