# 2026-12-18 — Directorio de Contactos: payload compacto, reintentos y spinner

## Problema reportado
- Al buscar `+593 98 370 1385` en `/panel/contactos?tab=directorio`, todos los contadores mostraban `0`, aparecía `"Vista protegida"` y `"Sin resultados."`, sin error ni spinner visible.

## Diagnóstico confirmado
1. **El contacto sí existe en BDD** (`comun_agentes.agc_contacto_directorio`):
   - `Gaby Chaves` (`+593983701385`), clasificado como `PERSONAL` / `SIEMPRE_MANUAL` / `IGNORAR_TOTAL`.
   - Titular: Kleber Manuel Toapanta Chancusi (`tinkay.uio@gmail.com`).
   - 3 fuentes (`VCF`, `GOOGLE_CONTACTS` ×2) y una conversación previa (`EN_ATENCION_ASESORA`, 2026-11-18).
2. **Payload excesivo en `listarDirectorioContactosAction`**:
   - La RPC `com_fn_omnicanal_listar_directorio_contactos('tinkay')` devuelve 3 603 contactos con 5 096 objetos `fuentes` verbosos (**4,85 MB**) más `crmSemilla` (**553 KB**) = **~5,4 MB** sin comprimir en una sola Server Action (por encima del límite de 4,5 MB de Vercel Functions).
3. **Falla silenciosa y sin indicador de carga en `ConsolaDirectorioContactos.tsx`**:
   - `cargarDirectorio` no tenía `try/catch`, ni timeout, ni reintentos; tampoco mostraba un spinner dentro de la pestaña `Directorio`.

## Cambios realizados
- `packages/comercio/src/acciones-omnicanal.ts`:
  - `listarDirectorioContactosAction` acepta `opciones?: { incluirSemillaCrm?: boolean; soloSemillaCrm?: boolean }` y devuelve `totalCrmSemilla`.
  - Compacta `contactos` (solo campos usados por la UI; `detalle` solo con `alias`, `notas`, `etiquetaGoogle`, `fotoUrl` válidos) y `fuentes` (sin IDs/timestamps/campos vacíos).
- `packages/comercio/src/componentes/ConsolaDirectorioContactos.tsx`:
  - `cargarDirectorio` usa `try/catch`, timeout de `25 s`, hasta 3 intentos (`1,5 s` entre reintentos) y guarda contra respuestas obsoletas (`solicitudDirectorioRef`).
  - `crmSemilla` se carga bajo demanda en la pestaña `Extraer & Join/Merge` (`soloSemillaCrm: true`), sin sobrescribir `contactosGuardados` ni `lineasWhatsapp`.
  - `Actualizar` anima `RefreshCw` (`eco-spin`) y cambia a `"Cargando…"`.
  - La pestaña `Directorio` muestra `"Cargando directorio de contactos…"` con spinner mientras carga sin datos, `"Actualizando…"` al refrescar con datos, y tarjeta de error con botón `"Reintentar"` si falla.
  - La tarjeta de CRM usa `crmSemilla.length || totalCrmSemilla` y spinner `Loader2` cuando `cargandoCrm` está activo.
  - Sin clases de Tailwind CSS (Regla #17 de `AGENTS.md`).
