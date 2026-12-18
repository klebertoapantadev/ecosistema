-- Agregar estado ENTREGADO_CONFIRMADO ("Entregado - Confirmado") a los negocios
-- que ya tienen una configuración persistida de estados_pedidos en cfg_negocio.
-- visibleEnTaller = false porque no debe mostrarse en el tablero del taller.

UPDATE comun_configuracion.cfg_negocio
SET cfg_detalle_configuracion = jsonb_set(
  cfg_detalle_configuracion,
  '{estados_pedidos}',
  (cfg_detalle_configuracion->'estados_pedidos') || jsonb_build_array(
    jsonb_build_object(
      'valor', 'ENTREGADO_CONFIRMADO',
      'etiqueta', 'Entregado - Confirmado',
      'colorFondo', '#ECFDF5',
      'colorTexto', '#065F46',
      'orden', 75,
      'activo', true,
      'visibleEnTaller', false
    )
  ),
  true
)
WHERE cfg_detalle_configuracion ? 'estados_pedidos'
  AND jsonb_typeof(cfg_detalle_configuracion->'estados_pedidos') = 'array'
  AND NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(cfg_detalle_configuracion->'estados_pedidos') AS elem
    WHERE elem->>'valor' = 'ENTREGADO_CONFIRMADO'
  );
