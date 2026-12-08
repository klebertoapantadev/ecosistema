# 2026-12-08 — Vista informativa de Crédito y Pagos Diferidos (Tranqi)

## Resumen
Se reemplazó la vista genérica «Próximamente Disponible» del widget `financiamiento` en `tranqi-web` por una pantalla informativa activa con simulador referencial de pagos diferidos con tarjeta de crédito a **3, 6, 9 y 12 meses** para **servicios profesionales y trámites jurídicos**.

## Cambios realizados
- **Componente principal:** creado `apps/tranqi-web/app/panel/WidgetFinanciamientoCredito.tsx` con estilos en línea React + variables CSS nativas (cero Tailwind CSS), selector interactivo de monto y tarjetas interactivas de 3, 6, 9 y 12 meses.
- **Cableado e inventarios:** actualizados `PanelDinamicoModular.tsx`, `page.tsx`, `BuscadorModulosGlobal.tsx`, `ConsolaSuperAdminModular.tsx`, `ModalEditarWidget.tsx`, `SeccionFavoritosInicio.tsx` y `packages/gestion-usuarios/src/componentes/AdministracionPerfilesWidget.tsx`.
- **Base de datos (`ecosistema`):** creada y aplicada la migración `supabase/migrations/20261208000005_widget_credito_diferido_tranqi.sql` actualizando `comun_seguridad.seg_widget` y `seg_rol_widget` para `tranqi`.
- **Gobernanza:** actualizada la sección del inicio del cliente en `gobernanza/productos/tranqi/especificacion-funcional.md`.
