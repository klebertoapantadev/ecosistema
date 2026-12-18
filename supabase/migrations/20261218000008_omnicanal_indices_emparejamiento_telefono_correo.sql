-- ==============================================================================
-- OMNICANAL: ÍNDICES PARA EMPAREJAR CONVERSACIONES CON CLIENTES
-- com_fn_omnicanal_obtener_tablero vincula cada conversación (hasta 250) con su
-- cliente por id, usuario, últimos 9 dígitos del teléfono o correo. Sin índice para
-- el teléfono, Postgres recorre toda com_cliente por cada conversación y calcula
-- agc_fn_ultimos9_telefono() fila por fila (~250 × 2 400 evaluaciones en Tinkay).
-- El directorio también cruza seg_usuario por lower(usu_correo) sin índice.
--
-- agc_fn_ultimos9_telefono es IMMUTABLE, así que puede usarse en un índice.
-- Solo agrega índices: no cambia datos ni la firma de ninguna función.
-- ==============================================================================

create index if not exists idx_com_cliente_negocio_tel_ultimos9
  on comun_comercio.com_cliente (cli_negocio, (comun_agentes.agc_fn_ultimos9_telefono(cli_telefono)))
  where cli_eliminado_en is null and cli_telefono is not null;

create index if not exists idx_seg_usuario_correo_lower
  on comun_seguridad.seg_usuario (lower(usu_correo))
  where usu_correo is not null;

analyze comun_comercio.com_cliente;
analyze comun_seguridad.seg_usuario;
