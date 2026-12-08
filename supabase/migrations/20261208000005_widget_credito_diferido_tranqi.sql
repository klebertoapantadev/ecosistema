-- ==============================================================================
-- Migración: 20261208000005_widget_credito_diferido_tranqi.sql
-- Implementa:
--   Actualiza/registra el widget "financiamiento" para Tranqi como
--   "Crédito y Pagos Diferidos" (3, 6, 9 y 12 meses con tarjeta de crédito)
--   y garantiza su visibilidad en seg_rol_widget (Regla 15 AGENTS.md).
-- ==============================================================================

insert into comun_seguridad.seg_widget (wdg_negocio, wdg_clave, wdg_nombre, wdg_activo, wdg_detalle_widget)
values (
  'tranqi',
  'financiamiento',
  'Crédito y Pagos Diferidos',
  true,
  '{"descripcion": "Difiere servicios profesionales y trámites jurídicos a 3, 6, 9 o 12 meses con tarjeta de crédito", "categoria": "Comercio & Clientes", "ruta": "/panel/herramientas?widget=financiamiento", "panel_defecto": "panel_herramientas", "icono": "CreditCard"}'::jsonb
)
on conflict (wdg_negocio, wdg_clave) do update set
  wdg_nombre = excluded.wdg_nombre,
  wdg_activo = true,
  wdg_detalle_widget = excluded.wdg_detalle_widget;

insert into comun_seguridad.seg_rol_widget (rlw_negocio, rlw_rol, rlw_widget_id, rlw_visible)
select w.wdg_negocio, r.rol, w.wdg_id, true
from comun_seguridad.seg_widget w
cross join (values ('CLIENTE'), ('ABOGADO'), ('OPERADOR'), ('ADMINISTRADOR'), ('SUPERADMIN')) as r(rol)
where w.wdg_negocio = 'tranqi'
  and w.wdg_clave = 'financiamiento'
on conflict (rlw_negocio, rlw_rol, rlw_widget_id) do update set rlw_visible = true;
