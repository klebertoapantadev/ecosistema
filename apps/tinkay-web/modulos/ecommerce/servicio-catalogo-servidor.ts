import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import {
  cargarCatalogoDinamicoTinkay as cargarCatalogoSinCache,
  cargarColoresInventarioTinkay as cargarColoresSinCache,
} from './servicio-catalogo';

/**
 * Versiones con caché del catálogo para las páginas del servidor.
 *
 * Antes, cada visita a la tienda (portada, categoría, producto) consultaba Supabase
 * de nuevo: el catálogo y el inventario de colores son iguales para todos los
 * visitantes, así que se guardan unos segundos en la caché de datos de Next.js.
 * Un cambio hecho en el panel se ve en la tienda en ≤ 30 s (catálogo) y ≤ 60 s
 * (colores). `servicio-catalogo.ts` queda intacto porque también lo usa el navegador.
 */
export const CLAVE_CACHE_CATALOGO_TINKAY = 'catalogo-tinkay';

export const cargarCatalogoDinamicoTinkay = cache(
  unstable_cache(async () => cargarCatalogoSinCache(), ['tinkay-catalogo-dinamico-v1'], {
    revalidate: 30,
    tags: [CLAVE_CACHE_CATALOGO_TINKAY],
  })
);

export const cargarColoresInventarioTinkay = cache(
  unstable_cache(async () => cargarColoresSinCache(), ['tinkay-colores-inventario-v1'], {
    revalidate: 60,
    tags: [CLAVE_CACHE_CATALOGO_TINKAY],
  })
);
