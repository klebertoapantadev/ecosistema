# Cierre — Trazabilidad Web (`?wref=`), Parser Web→WhatsApp con Guiones y Seguimiento 5m (`Carolina`)

- **Fecha:** 2026-12-16
- **Alcance:** `@eco/comercio` (`omnicanal.ts`, `acciones-omnicanal.ts`, `omnicanal.test.ts`), `tinkay-web` (`app/api/omnicanal/puente-web/route.ts`), Supabase (`20261216000004_omnicanal_trazabilidad_wref_y_seguimiento_5m_carolina.sql`), `gobernanza/productos/tinkay/especificacion-funcional.md`.

## Cambios realizados

1. **Trazabilidad en vivo al abrir links `?wref=` desde WhatsApp (`acciones-omnicanal.ts`, `puente-web/route.ts`, `20261216000004`):**
   - Corregido el `insert` en `comun_agentes.agc_mensaje` eliminando columnas inexistentes (`msg_es_nota_interna`) y usando `msg_origen: "NOTA_INTERNA"`, `msg_autor_nombre: "Enlace"` y `msg_detalle_mensaje: { tipo_nota: "CLIC_ENLACE", ... }` para que aparezca como píldora azul en vivo dentro del chat.
   - Agregado `construirNotaVisitaWebDesdeWhatsapp` para registrar tanto aperturas del catálogo (`?buscar=...` / `/categoria/...` / genérico) como vistas de producto específico, con deduplicación de 10 minutos y ejecución secuencial en `/api/omnicanal/puente-web`.
   - Respaldo equivalente dentro del RPC `comun_comercio.com_fn_omnicanal_resolver_linea_por_wref`.
2. **Parser Web→WhatsApp con guiones largos (`omnicanal.ts`):**
   - Actualizado `parsearRetornoCompraWebWhatsapp` para aceptar guiones `—` y `–` dentro de nombres entre `*...*` (ej. `*Bouquet Coreano — Mediano (M) — Disponible Hoy (1–2h)* — $27 💐`).
3. **Seguimiento automático 5m (`20261216000004`):**
   - Actualizado `comun_comercio.com_fn_omnicanal_ejecutar_seguimiento_catalogo_5m()` para cancelarse si el cliente o asesora escribió tras `armadoEn`, exigir `cnv_ultimo_mensaje_en <= now() - interval '4 minutes 30 seconds'` y firmar como `'Carolina · Seguimiento 5m'`.

## Verificación
- Migración `20261216000004` aplicada y verificada en Supabase (`oaybbpdxhlxjbpwnoymy`).
- `pnpm --filter @eco/comercio test`, `pnpm --filter @eco/comercio typecheck`, `pnpm --filter tinkay-web typecheck`, `pnpm --filter tinkay-web build`.
