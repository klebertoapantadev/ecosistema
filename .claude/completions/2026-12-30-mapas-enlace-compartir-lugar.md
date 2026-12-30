# Cotizar con enlaces «Compartir lugar» de Google Maps — 2026-12-30

## Problema
`https://maps.app.goo.gl/xcPSuvT84K4BUVjHA?g_st=ic` (Toyota Casabaca - Sur) daba «No pudimos ubicar esa
dirección». Antes se había ubicado mal en Pifo (41,5 km): el enlace de «Compartir lugar» redirige a
`maps.google.com/?q=Nombre, dirección&ftid=0x…:0x…` sin coordenadas, la página de Google Maps vista desde
el servidor solo trae la ubicación por IP, y el respaldo geocodificaba la dirección de Google
(«…, y, El Tablon, 170139 Quito»), que Nominatim confunde con El Tablón de Pifo.

## Solución (packages/comercio/src/logistica.ts)
- `extraerConsultaLugarDeUrlMapa(url)`: lee `q` (texto) y `ftid` de cada salto de redirección (y de `continue=`).
- `buscarLugarGoogleMapsPorConsulta(q, ftid, referencia)`: consulta `google.com/search?tbm=map` y toma las
  coordenadas asociadas a ese `ftid` (formas `[null,null,LAT,LNG],"ftid"` y `"ftid",[null,null,LAT,LNG]`);
  sin ftid, el resultado más cercano; descarta > 300 km.
- `resolverEnlaceMapaACoordenadas` lo usa después de seguir las redirecciones; si todo falla, el nombre
  sugerido para geocodificar es solo el nombre del lugar (sin la dirección confusa).
- Verificado en navegador: Toyota Casabaca - Sur → -0.2719861, -78.528511 (Guajaló, sur de Quito).
- Pruebas en logistica.test.ts para `extraerConsultaLugarDeUrlMapa`.
