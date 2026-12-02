-- ============================================================================
-- Migración: 20261202000001_tinkay_zona_economica_sur_valle_4km.sql
-- Descripción:
--   1. Registra la "Zona Económica Sur / Valle" (isodistancia vial real de
--      4 km en auto alrededor del Hub Sur/Valle -0.2382581, -78.4884935,
--      calculada vía OSRM) con tarifa programada de $5.00 USD exclusiva para
--      chats (WhatsApp y Chat Web), sin alterar las tarifas del e-commerce.
--   2. Regla de despacho programado:
--      - Pagos confirmados hasta las 11:59: entrega HOY en Rango C (17:00 - 20:00).
--      - Después de las 12:00: entrega al día siguiente en Rango C (17:00 - 20:00).
--   3. Preserva `soloChat` y `despachoProgramado` en `zon_detalle_zona` dentro
--      de `com_fn_guardar_logistica_negocio`.
-- ============================================================================

insert into comun_comercio.com_zona_cobertura (
  zon_negocio,
  zon_codigo,
  zon_nombre,
  zon_provincia,
  zon_modo_cobro,
  zon_tarifa_fija,
  zon_prioridad,
  zon_activo,
  zon_poligono,
  zon_detalle_zona,
  zon_actualizado_en,
  zon_eliminado_en
)
values (
  'tinkay',
  'zona_economica_sur_valle',
  'Zona Económica Sur / Valle',
  'Pichincha',
  'TARIFA_FIJA',
  5.00,
  50,
  true,
  '[
    [-0.221733,-78.488494],
    [-0.226205,-78.485264],
    [-0.226576,-78.481749],
    [-0.224427,-78.474662],
    [-0.228478,-78.471554],
    [-0.234243,-78.473509],
    [-0.238258,-78.476015],
    [-0.241488,-78.47644],
    [-0.243991,-78.478563],
    [-0.252089,-78.474662],
    [-0.249064,-78.482254],
    [-0.25422,-78.484216],
    [-0.267936,-78.488494],
    [-0.263015,-78.495127],
    [-0.262207,-78.502321],
    [-0.259243,-78.509479],
    [-0.251073,-78.510691],
    [-0.244892,-78.513251],
    [-0.238258,-78.511089],
    [-0.234243,-78.503478],
    [-0.231513,-78.500176],
    [-0.229435,-78.497317],
    [-0.226576,-78.495238],
    [-0.224251,-78.492247]
  ]'::jsonb,
  jsonb_build_object(
    'color', '#7C3AED',
    'sectores_referencia', jsonb_build_array('Puengasí', 'Monjas', 'Edén del Valle', 'Conocoto Cercano', 'Sur-Oriente'),
    'solo_chat', true,
    'centro_hub_lat', -0.2382581,
    'centro_hub_lng', -78.4884935,
    'radio_vial_km', 4,
    'despacho_programado', jsonb_build_object(
      'tarifaUsd', 5.00,
      'horaCorteMismoDia', '11:59',
      'franjaCodigo', 'C',
      'franjaEtiqueta', 'C) 17:00 - 20:00',
      'motivoCliente', 'tenemos otras entregas en el sector'
    )
  ),
  now(),
  null
)
on conflict (zon_negocio, zon_codigo) do update set
  zon_nombre = excluded.zon_nombre,
  zon_modo_cobro = excluded.zon_modo_cobro,
  zon_tarifa_fija = excluded.zon_tarifa_fija,
  zon_activo = true,
  zon_poligono = excluded.zon_poligono,
  zon_detalle_zona = coalesce(comun_comercio.com_zona_cobertura.zon_detalle_zona, '{}'::jsonb) || excluded.zon_detalle_zona,
  zon_actualizado_en = now(),
  zon_eliminado_en = null;
