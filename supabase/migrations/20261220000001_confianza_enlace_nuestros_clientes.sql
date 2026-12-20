-- =============================================================================
-- Migración: 20261220000001_confianza_enlace_nuestros_clientes.sql
-- Propósito:
--   Las respuestas rápidas guardadas (ej. /Confianza) apuntaban a https://www.tinkay.net/#testimonios,
--   que abre la página principal y no siempre baja a los testimonios. Ahora apuntan a la página
--   directa /nuestros-clientes (abre los testimonios arriba y ofrece "Volver a WhatsApp").
--   Actualiza el texto y el botón URL. Re-ejecutable.
-- =============================================================================

update comun_agentes.agc_respuesta_rapida
   set rrp_contenido = regexp_replace(
         rrp_contenido,
         '(https?://(?:www\.)?tinkay\.net)/?#(?:testimonios|nuestros-clientes)',
         '\1/nuestros-clientes',
         'gi'
       ),
       rrp_detalle_respuesta = case
         when coalesce(rrp_detalle_respuesta->>'boton_url', '') ~* 'tinkay\.net/?#(testimonios|nuestros-clientes)'
           then rrp_detalle_respuesta || jsonb_build_object(
             'boton_url',
             regexp_replace(
               rrp_detalle_respuesta->>'boton_url',
               '(https?://(?:www\.)?tinkay\.net)/?#(?:testimonios|nuestros-clientes)',
               '\1/nuestros-clientes',
               'gi'
             )
           )
         else rrp_detalle_respuesta
       end,
       rrp_actualizado_en = now()
 where rrp_negocio = 'tinkay'
   and rrp_eliminado_en is null
   and (
     coalesce(rrp_contenido, '') ~* 'tinkay\.net/?#(testimonios|nuestros-clientes)'
     or coalesce(rrp_detalle_respuesta->>'boton_url', '') ~* 'tinkay\.net/?#(testimonios|nuestros-clientes)'
   );
