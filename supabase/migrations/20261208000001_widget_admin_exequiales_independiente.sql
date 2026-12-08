-- Migración idempotente: registro y pre-configuración del widget independiente `admin_exequiales`
-- (`Administrar Exequiales e Informes`) y actualización descriptiva de `confirmacion_entregas`
-- (`Reportar Entregas`). Cumple AGENTS.md Regla 15 y widget-registration-enforcer.

do $$
declare
  v_negocio text;
  v_widget_id uuid;
begin
  for v_negocio in select unnest(array['tinkay', 'margaritas', 'fastfix', 'tranqi']) loop
    -- Actualizar descripción de `confirmacion_entregas` (Wizard móvil de entregas)
    update comun_seguridad.seg_widget
    set
      wdg_nombre = 'Reportar Entregas Exequiales',
      wdg_detalle_widget = jsonb_build_object(
        'descripcion', 'Wizard móvil simplificado para reportar entregas por sala o solo fotografía GPS y enviar por WhatsApp.',
        'categoria', 'Operación y Logística Floral',
        'ruta', '/panel/entregas',
        'panel_defecto', 'panel_administrar',
        'icono', 'MapPin'
      ),
      wdg_actualizado_en = now()
    where wdg_negocio = v_negocio
      and wdg_clave = 'confirmacion_entregas';

    -- Registrar `admin_exequiales` para los 4 negocios
    insert into comun_seguridad.seg_widget (
      wdg_negocio, wdg_clave, wdg_nombre, wdg_activo, wdg_detalle_widget
    ) values (
      v_negocio,
      'admin_exequiales',
      'Administrar Exequiales e Informes',
      true,
      jsonb_build_object(
        'descripcion', 'Consola independiente de administración Exequiales: filtros por fecha, completar datos, galería de fotos, confirmación con PDF por correo e informes IESS.',
        'categoria', 'Operación y Logística Floral',
        'ruta', '/panel/exequiales-admin',
        'panel_defecto', 'panel_administrar',
        'icono', 'ClipboardList'
      )
    )
    on conflict (wdg_negocio, wdg_clave) do update set
      wdg_nombre = excluded.wdg_nombre,
      wdg_activo = true,
      wdg_detalle_widget = excluded.wdg_detalle_widget,
      wdg_actualizado_en = now()
    returning wdg_id into v_widget_id;

    -- Asignar acceso por defecto exclusivamente a OPERADOR, ADMINISTRADOR y SUPERADMIN
    if v_widget_id is not null then
      insert into comun_seguridad.seg_rol_widget (rlw_negocio, rlw_rol, rlw_widget_id, rlw_visible)
      select v_negocio, r, v_widget_id, true
      from unnest(array['OPERADOR', 'ADMINISTRADOR', 'SUPERADMIN']) as r
      on conflict (rlw_negocio, rlw_rol, rlw_widget_id) do update set
        rlw_visible = true,
        rlw_actualizado_en = now();
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
