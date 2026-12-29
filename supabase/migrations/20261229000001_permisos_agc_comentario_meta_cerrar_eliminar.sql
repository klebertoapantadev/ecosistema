-- =============================================================================
-- Migración: 20261229000001_permisos_agc_comentario_meta_cerrar_eliminar.sql
-- Problema: `comun_agentes.agc_comentario_meta` solo tenía `GRANT SELECT` para
-- `authenticated` y ningún GRANT para `service_role`. Al cerrar o eliminar un
-- hilo proyectado de comentario de Facebook/Instagram (`cmm-...`), el UPDATE
-- fallaba por permisos y los chats volvían a aparecer en Abiertas.
-- RLS sigue activo con `agc_comentario_meta_gestion_equipo` (solo equipo ventas).
-- =============================================================================

grant usage on schema comun_agentes to authenticated, service_role;
grant select, insert, update on comun_agentes.agc_comentario_meta to authenticated, service_role;
