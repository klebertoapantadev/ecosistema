# Cierre de Tarea — Dos Pantallas Independientes para Exequiales (Wizard Campo + Consola Admin)

**Fecha:** 2026-12-08
**Producto:** Tinkay Floristería (`tinkay-web` / `@eco/comercio`)
**Requerimiento:** `TNK-005` / `PLT-011`

## Resumen de Cambios

1. **Pantalla 1 — Wizard Móvil de Entregas (`/panel/entregas` — `WizardEntregaExequial.tsx`):**
   - Eliminada la barra de pestañas superiores, tablas y acciones Ver/Editar órdenes.
   - Pantalla inicial simple con dos opciones principales: **`Salas`** y **`Solo Foto`** (más acceso discreto `Pedidos Tienda` solo cuando hay entregas pendientes de tienda).
   - **`Solo Foto`**: toma/adjunta foto -> genera **Original + Georreferenciada** -> botón **`Enviar WhatsApp`** sin crear órdenes en base de datos.
   - **`Salas`**: cuadrícula `Sala #1`–`Sala #4` y `Capilla / Oficina` con indicador cuando existe orden pendiente; al seleccionar una sala alerta si hay órdenes pendientes (con opción para reportar sobre la orden generada o elegir **`Sin orden`**), muestra selección rápida de servicio (`Set condolencias (3 arreglos)`, `Cubre cofre`, `Otros`), y al tomar la foto guarda automáticamente (online u offline) pasando a pantalla final con **`Enviar WhatsApp`** adjuntando ambas imágenes.

2. **Pantalla 2 — Administración Exequiales e Informes (`/panel/exequiales-admin` — `ConsolaAdminExequiales.tsx`, widget `admin_exequiales`):**
   - Ruta independiente autorizada exclusivamente para `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN` (`DELIVERY`, `DELIVERY_EXTERNO` y `TALLER` no ven esta pantalla).
   - Inicia directo en gestión administrativa (ocultando la pestaña de captura en campo), agrega filtros por fecha (`Todas fechas`, `Hoy`, `Ayer`, `Este mes`, `Rango`), modal **`Fecha Previa`** para entregas del mes en curso, modal **`Ver / Editar`** con descarga/reemplazo/agregado/eliminación de fotos, **`Confirmar Orden`** (PDF individual enviado por correo a Tinkay), **`Guardar y Reenviar`** y emisión de informes quincenales IESS.

3. **Registro 10-Puntos del Widget `admin_exequiales` (`AGENTS.md` Regla 15):**
   - Registrado en migración `20261208000001_widget_admin_exequiales_independiente.sql`, `AdministracionPerfilesWidget.tsx`, `matriz-roles.ts`, `ConsolaSuperAdminModular.tsx`, `apps/tinkay-web/app/panel/{page,layout,acceso-tinkay,exequiales-admin/page}.tsx`, `PanelDinamicoModular.tsx`, `ModalEditarWidget.tsx`, `SeccionFavoritosInicio.tsx`, `NavegacionSidebar.tsx` y `BuscadorModulosGlobal.tsx`.

## Verificación Ejecutada

- `pnpm --filter @eco/comercio test`
- `pnpm --filter @eco/comercio typecheck`
- `pnpm --filter tinkay-web typecheck`
- `pnpm --filter tinkay-web exec eslint app/panel/page.tsx app/panel/layout.tsx app/panel/entregas/page.tsx app/panel/exequiales-admin/page.tsx`
- `pnpm --filter tinkay-web build`
