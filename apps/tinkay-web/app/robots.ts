import type { MetadataRoute } from 'next';
import { URL_BASE_TINKAY } from '../modulos/ecommerce/presencia-tinkay';

/**
 * robots.txt: el catálogo, las páginas públicas y los listados de productos quedan abiertos a
 * buscadores y asistentes de IA; el panel, los pagos y los datos de pedidos, no.
 */
export default function robots(): MetadataRoute.Robots {
  const privado = [
    '/panel/',
    '/api/',
    '/auth/',
    '/pagar/',
    '/pedido/',
    '/seguimiento/',
    '/factura/',
    '/proforma/',
    '/tarjeta-editar/',
    '/dedicatoria/',
    '/chat-compartido/',
    '/r/',
    '/ingresar',
    '/registro',
    '/recuperar',
    '/restablecer-contrasena',
    '/verificar-correo',
    '/bienvenida',
    '/tv-taller',
  ];
  const publicoEnApi = ['/api/og', '/api/catalogo/'];
  return {
    rules: [{ userAgent: '*', allow: ['/', ...publicoEnApi], disallow: privado }],
    sitemap: `${URL_BASE_TINKAY}/sitemap.xml`,
    host: URL_BASE_TINKAY,
  };
}
