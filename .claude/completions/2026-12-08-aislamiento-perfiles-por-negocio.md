# Cierre: Aislamiento Estricto de Perfiles y Menús por Negocio (PLT-003)

**Fecha:** 2026-12-08  
**Requerimiento:** PLT-003 Regla 6 (`Aislamiento de Perfiles por Negocio y Nomenclatura Diferenciada`)

## Resumen de Cambios
1. **Base de datos (`supabase/migrations/20261208000004_aislamiento_perfiles_y_widgets_por_negocio.sql`, aplicado en Supabase `oaybbpdxhlxjbpwnoymy`):**
   - Agregadas columnas `per_negocios text[]` (con índice GIN `idx_seg_perfil_negocios_gin`) y `per_nombres_por_negocio jsonb` en `comun_seguridad.seg_perfil`.
   - Definido el catálogo estricto por negocio y nombres diferenciados (`Admin Tranqi` vs `Admin Tinkay` vs `Admin FastFix` vs `Admin Margaritas`, etc.). Deshabilitado `AUXILIAR` (`per_asignable = false`).
   - Creado RPC `comun_seguridad.seg_fn_listar_perfiles_negocio(p_negocio, p_solo_asignables)` y endurecidos `seg_fn_perfiles`, `seg_fn_perfiles_de`, `seg_fn_asignar_perfil`, `seg_fn_asignar_perfil_negocio` y `seg_fn_listar_usuarios_negocio`.
   - Desactivados en `comun_seguridad.seg_widget` y ocultados en `seg_rol_widget` para `tranqi` los widgets florales y de e-commerce/logística/marketing que no aplican a Tranqi (`taller_floral`, `inventario_rosas`, `galeria_inmediata`, `envio_pedidos_taller`, `confirmacion_entregas`, `admin_exequiales`, `configuracion_marketing_meta`, `configuracion_logistica`, `consola_chat`, `directorio_contactos`, `chat_equipo`, `pedidos_tienda`, `testimonios_clientes`, `estadisticas_ecommerce`), manteniéndolos activos en `tinkay`.
   - Limpiados en `seg_rol_widget` todos los roles ajenos a cada negocio.

2. **Paquete compartido (`@eco/gestion-usuarios` y `@eco/db`):**
   - Creado `packages/gestion-usuarios/src/catalogo-perfiles-negocio.ts` como fuente única de verdad cliente/servidor.
   - Actualizados `consultas.ts`, `acciones.ts`, `AdministracionPerfilesWidget.tsx`, `ConsultaUsuariosPerfilesWidget.tsx` y `FormularioInvitacionEquipo.tsx`.
   - Actualizado `packages/db/src/tipos-generados.ts`.

3. **Aplicaciones web (`tranqi-web`, `tinkay-web`, `fastfix-web`, `margaritas-web`):**
   - `tranqi-web/app/panel/cuenta/page.tsx`: pasa `"tranqi"` a `obtenerPerfilesAsignables("tranqi")`.
   - `tranqi-web`: actualizados `roles-sistema.ts`, `layout.tsx`, `page.tsx`, `NavegacionSidebar.tsx`, `PanelConfiguracionModular.tsx`, `PanelAdministrarModular.tsx`, `ConsolaSuperAdminModular.tsx`, `BuscadorModulosGlobal.tsx`, `PanelDinamicoModular.tsx`, `SeccionFavoritosInicio.tsx`, `ModalEditarWidget.tsx` y rutas directas (`marketing-meta`, `logistica`, `conversaciones`, `contactos`, `pedidos`).
   - `tinkay-web`: actualizadas etiquetas diferenciadas en `acceso-tinkay.ts` y `usuarios/page.tsx`.
   - `fastfix-web` y `margaritas-web`: pasan `NEGOCIO` a `obtenerPerfilesAsignables(NEGOCIO)` en `usuarios/page.tsx`.
