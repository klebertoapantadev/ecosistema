import type { ProductoFeedCatalogoMeta } from '@eco/comercio';
import type { ProductoEcommerce } from './tipos';

/**
 * Filas del listado de productos (una por presentación) en el formato que comparten
 * Facebook/Instagram y Google Merchant Center.
 */
export function construirItemsFeedCatalogoTinkay(
  productos: ProductoEcommerce[],
  urlBase: string
): ProductoFeedCatalogoMeta[] {
  const normalizarImg = (u?: string) => {
    const s = (u || '').trim();
    if (!s) return '';
    return s.startsWith('/') ? `${urlBase}${s}` : s;
  };

  const items: ProductoFeedCatalogoMeta[] = [];
  for (const p of productos) {
    if (p.esExtra) continue;
    const slug = (p.slug || p.id || '').trim();
    if (!slug) continue;
    const fotosProd = (p.fotos || []).map(normalizarImg).filter((u) => /^https?:\/\//i.test(u));

    for (const v of p.variantes || []) {
      const sku = (v.sku || '').trim();
      if (!sku || !(v.pvp > 0)) continue;
      const imgPrincipal = normalizarImg(v.foto) || fotosProd[0] || '';
      if (!/^https?:\/\//i.test(imgPrincipal)) continue;

      const galeriaVar = (v.fotos || [])
        .map(normalizarImg)
        .filter((u: string) => /^https?:\/\//i.test(u));
      const tieneDescuento =
        typeof v.precioComparacion === 'number' && v.precioComparacion > v.pvp;

      const titulo =
        v.nombre && v.nombre.toLowerCase() !== p.nombre.toLowerCase() && p.variantes.length > 1
          ? `${p.nombre} — ${v.nombre}`
          : p.nombre;

      items.push({
        idVarianteSku: sku,
        idGrupoProducto: slug,
        titulo,
        descripcion: v.detalle || p.descripcionLarga || p.descripcionCorta || titulo,
        enlaceProducto: `${urlBase}/producto/${encodeURIComponent(slug)}?variante=${encodeURIComponent(sku)}`,
        imagenPrincipalUrl: imgPrincipal,
        imagenesAdicionalesUrls: [...galeriaVar, ...fotosProd],
        precioRegularUsd: tieneDescuento ? Number(v.precioComparacion) : v.pvp,
        precioOfertaUsd: tieneDescuento ? v.pvp : null,
        disponibilidad: 'in stock',
        marca: 'Tinkay Flores y Eventos',
        categoriaTexto: p.categoriaNombre || p.ocasionRecomendada,
      });
    }
  }
  return items;
}
