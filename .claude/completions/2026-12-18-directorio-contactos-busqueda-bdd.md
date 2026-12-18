# 2026-12-18 — Directorio de Contactos: búsqueda y filtros directos en BDD

## Solicitud
- Al ingresar un filtro de consulta en `/panel/contactos?tab=directorio`, ir directo a la base de datos y retornar únicamente las filas filtradas (en vez de descargar los ~3 600+ contactos al navegador).

## Cambios realizados
- `supabase/migrations/20261218000007_directorio_contactos_busqueda_servidor.sql` (aplicada en Supabase `oaybbpdxhlxjbpwnoymy`):
  - Nueva RPC `comun_comercio.com_fn_omnicanal_buscar_directorio_contactos(p_negocio, p_busqueda, p_clasificacion, p_letra, p_limite, p_offset)` (`SECURITY DEFINER`, `search_path = ''`, acceso restringido al equipo de ventas del negocio y permisos por titular/admin).
  - Búsqueda insensible a mayúsculas y tildes (`translate`) sobre nombre consolidado, correo, teléfono E.164, notas, etiqueta Google, alias y nombre original de fuentes (`agc_contacto_fuente`).
  - Coincidencia telefónica por dígitos (ignora espacios/`+593`/`0` inicial; ej. `98 370 1385` encuentra `+593983701385`).
  - Retorna únicamente la página filtrada (`LIMIT/OFFSET`, defecto `200`, máximo `500`), `totalFiltrado`, KPIs reales sobre todo lo visible (`kpis`), `lineasWhatsapp` y `totalCrmSemilla`.
- `packages/comercio/src/acciones-omnicanal.ts`:
  - Helper compartido `compactarContactoDirectorio` + nueva Server Action `buscarDirectorioContactosAction`.
- `packages/datagrid/src/DataGrid.tsx`:
  - Prop opcional `ocultarBuscador?: boolean` (default `false`) para evitar doble barra de búsqueda cuando el filtrado vive en servidor.
- `packages/comercio/src/componentes/ConsolaDirectorioContactos.tsx`:
  - `cargarDirectorio` consulta ahora `buscarDirectorioContactosAction`.
  - Barra de búsqueda directa en BDD (debounce `300 ms`, envío inmediato con Enter, botón limpiar `×`, spinner `Loader2`), pestañas de clasificación con KPIs reales del servidor, índice alfabético `A–Z / #` que consulta directo en BDD y contador `X de Y resultado(s)`.

## Verificación
- Prueba SQL en Supabase para `98 370 1385` → devuelve exactamente 1 fila (`Gaby Chaves`, `+593983701385`, `PERSONAL`, `IGNORAR_TOTAL`).
- `pnpm --filter @eco/datagrid typecheck`, `pnpm --filter @eco/comercio typecheck`, `pnpm --filter tinkay-web typecheck` → OK (exit 0).
- `pnpm --filter tinkay-web build` → OK (exit 0).
