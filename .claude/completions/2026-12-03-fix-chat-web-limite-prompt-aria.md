# Cierre de tarea — Corrección Chat Web de Tinkay (límite 1000 caracteres en ARIA)

**Fecha:** 2026-12-03  
**Rama:** `master` (Trunk-Based Development)

## Causa raíz identificada

Al consultar en vivo `POST https://www.tinkay.net/api/chat`, devolvía `HTTP 502`:
`{"error":"El mensaje supera el máximo permitido (1000 caracteres)"}`

`apps/tinkay-web/app/api/chat/route.ts` concatenaba siempre en `promptParaAria` la guía extensa de enlaces de tienda + hasta 6 arreglos de Entrega Inmediata con URLs completas de Storage + atribución publicitaria + cotización GPS, superando los `1000` caracteres permitidos por `comun_configuracion.cfg_fn_invocar_aria` incluso en mensajes cortos como `"hola"` o `"⚡ Entrega Inmediata (1-2h)"`.

## Corrección en 2 capas

1. **`apps/tinkay-web/app/api/chat/route.ts`:**
   - Inyecta el bloque compacto de `Entrega Inmediata` únicamente cuando la consulta del cliente menciona entrega inmediata/hoy/urgente (hasta 3 ítems compactos sin duplicar URLs de imagen de Storage).
   - Compacta la guía de enlaces y el bloque GPS, y aplica un presupuestador garantizado (`construirPromptAcotadoParaAria`, `LIMITE_SEGURO_PROMPT_ARIA = 960`) para asegurar que el chat funcione de inmediato en producción incluso antes de aplicar la migración SQL.
2. **`supabase/migrations/20261203000002_cfg_fn_invocar_aria_ampliar_limite_prompt.sql` + `supabase/functions/invocar-aria/index.ts`:**
   - Amplía el límite de `cfg_fn_invocar_aria` y `LARGO_MAXIMO_PUBLICO` de `1000` a `4000` caracteres, alineado con `cfg_fn_invocar_aria_multimodal` y WhatsApp ARIA.
