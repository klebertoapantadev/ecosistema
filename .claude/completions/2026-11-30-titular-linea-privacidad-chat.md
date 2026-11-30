# Cierre: Titular de línea WhatsApp puede cambiar chats entre Privado y Ventas

- **Fecha:** 2026-11-30
- **Alcance:** `@eco/comercio` + Supabase `comun_comercio` (proyecto `ecosistema` / `oaybbpdxhlxjbpwnoymy`)
- **Motivación:** Los titulares de una línea WhatsApp en modo coexistencia (ej. Nancy Guerrero en `Nancy · 3280` con rol `VENTAS`) no veían el botón `🔒 Personal` ni el filtro `🔒 Personales` en `Ventas y Chats en Vivo`, quedando la reclasificación Privado/Ventas restringida únicamente a administradores.

## Cambios aplicados

1. **Base de datos (`supabase/migrations/20261130000001_omnicanal_titular_linea_privacidad_chat.sql`, aplicada en vivo):**
   - `comun_comercio.com_fn_omnicanal_marcar_chat_privacidad`: autoriza al titular de la línea WhatsApp (`agc_linea_whatsapp.lwa_titular_usuario_id = auth.uid()`) a marcar chats de su propio número como `SOLO_TITULAR` o `IGNORAR_TOTAL` y devolverlos a `EQUIPO_VENTAS` (`PASAR_A_VENTAS` / `ACTIVAR_IA_CLIENTE`). Mantiene `OCULTO_ADMIN` restringido a administradores, bloquea edición de hilos `SOLO_ADMIN` o de líneas ajenas, y sincroniza `agc_contacto_fuente` al devolver el chat a Ventas.
   - `comun_comercio.com_fn_omnicanal_actualizar_contacto_directorio`: autoriza al propietario del contacto/fuente o titular de la línea a reclasificar sus propios contactos entre `Personal` y `Cliente` en el directorio sin acceso a `SOLO_ADMIN` ni a `SOLO_TITULAR` de otros usuarios.

2. **Servidor (`packages/comercio/src/acciones-omnicanal.ts`):**
   - `marcarChatPrivacidadOmnicanalAction` emite ahora también broadcast Realtime `intervencion_asesor` (`eliminada: false`) cuando un chat vuelve a Ventas/IA Cliente para refrescar de inmediato la bandeja del equipo comercial.

3. **Interfaz (`packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx` y `ConsolaDirectorioContactos.tsx`):**
   - Calcula `lineasWhatsappPropiasIds`, `esTitularDeAlgunaLinea`, `puedeGestionarPrivacidadConversacion` y `puedeVerFiltroPersonales`.
   - Habilita para titulares de línea (móvil 6 botones + bottom sheet, escritorio/tablet y botón rápido de fila) el botón de privacidad `🔒` exclusivamente sobre chats de su propia línea y sobre sus chats `SOLO_TITULAR`, manteniendo `🛡️ Solo Administradores` y el botón de eliminar chat (`Trash2`) exclusivos para administradores.
   - Habilita el filtro `🔒 Personales` y la suscripción al canal Realtime privado para titulares de línea.
   - En `ConsolaDirectorioContactos.tsx`, agrega acción rápida `Solo yo` (`SOLO_TITULAR`) y oculta `Oculto Admin` / `SOLO_ADMIN` a usuarios no administradores.
