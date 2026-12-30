import type { MetadataRoute } from 'next';
import { SECTORES_ENTREGA_QUITO } from '@eco/comercio';
import { cargarCatalogoDinamicoTinkay } from '../modulos/ecommerce/servicio-catalogo-servidor';
import {
  CLASIFICACIONES_PRINCIPALES_TINKAY,
  esProductoExtraOComplemento,
  productoCoincideConCategoria,
} from '../modulos/ecommerce/filtrado-catalogo';
import { URL_BASE_TINKAY, urlProductoTinkay } from '../modulos/ecommerce/presencia-tinkay';

export const revalidate = 3600;

/** sitemap.xml: portada, colecciones, productos (y cada presentación), zonas de entrega y ayuda. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ahora = new Date();
  const entradas: MetadataRoute.Sitemap = [
    { url: `${URL_BASE_TINKAY}/`, lastModified: ahora, changeFrequency: 'daily', priority: 1 },
    { url: `${URL_BASE_TINKAY}/entregas`, lastModified: ahora, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${URL_BASE_TINKAY}/preguntas-frecuentes`, lastModified: ahora, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${URL_BASE_TINKAY}/politicas-entrega`, lastModified: ahora, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${URL_BASE_TINKAY}/nuestros-clientes`, lastModified: ahora, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${URL_BASE_TINKAY}/terminos`, lastModified: ahora, changeFrequency: 'yearly', priority: 0.2 },
    ...SECTORES_ENTREGA_QUITO.map((s) => ({
      url: `${URL_BASE_TINKAY}/entregas/${s.slug}`,
      lastModified: ahora,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];

  try {
    const { productos, categorias } = await cargarCatalogoDinamicoTinkay();
    const vistos = new Set<string>();
    const agregar = (url: string, prioridad: number, frecuencia: 'daily' | 'weekly') => {
      if (vistos.has(url)) return;
      vistos.add(url);
      entradas.push({ url, lastModified: ahora, changeFrequency: frecuencia, priority: prioridad });
    };

    for (const c of CLASIFICACIONES_PRINCIPALES_TINKAY) {
      agregar(`${URL_BASE_TINKAY}/categoria/${encodeURIComponent(c.slug)}`, 0.8, 'daily');
    }
    for (const cat of categorias) {
      if (!cat.slug || cat.id === 'cat-todos' || cat.slug === 'todos') continue;
      if (!productos.some((p) => productoCoincideConCategoria(p, cat.id, categorias))) continue;
      agregar(`${URL_BASE_TINKAY}/categoria/${encodeURIComponent(cat.slug)}`, 0.7, 'daily');
    }
    for (const p of productos) {
      if (esProductoExtraOComplemento(p)) continue;
      const slug = (p.slug || p.id || '').trim();
      if (!slug) continue;
      agregar(urlProductoTinkay(slug), 0.8, 'daily');
      const variantes = (p.variantes || []).filter((v) => (v.sku || '').trim() && v.pvp > 0);
      if (variantes.length > 1) {
        for (const v of variantes) agregar(urlProductoTinkay(slug, v.sku.trim()), 0.6, 'weekly');
      }
    }
  } catch {
    // Sin catálogo (falla puntual): se publican solo las páginas fijas
  }
  return entradas;
}
