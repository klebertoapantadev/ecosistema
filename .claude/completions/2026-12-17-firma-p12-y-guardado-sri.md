# PLT-006 — Firma .p12 y guardado de parámetros SRI

- **Guardado sin permiso:** `guardarConfiguracionFacturacionSriAction` y las acciones de secuencial, ambiente y producción escribían en `cfg_negocio` con la clave de servicio aunque la RPC rechazara la operación (las dos primeras, siempre; las otras, solo si la RPC no existía). Ahora un rechazo corta la acción y se muestra.
- **Lectura:** `obtenerConfiguracionFacturacionSriAction` devolvía un respaldo a cualquiera; ahora devuelve el error de la RPC.
- **Firma:** exige emisor guardado (sin él quedaba en Vault sin asignar) y que el `.p12` traiga la clave privada del certificado elegido, con el mismo criterio que el worker.
- **Pantalla:** lista de tres pasos para facturar, aviso de RUC de ejemplo y subida bloqueada hasta verificar MFA.
- **Pendiente:** RUC reales y `.p12` de cada contribuyente; después, `FACTURACION_PERMITIR_PRODUCCION=true`.
