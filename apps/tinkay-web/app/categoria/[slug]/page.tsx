import type { Metadata } from 'next';
import { LandingEcommerceTinkay } from '../../../modulos/ecommerce/componentes/LandingEcommerceTinkay';
import { generarMetadataEcommerceTinkay } from '../../../modulos/ecommerce/metadata-ecommerce';
import {
  cargarCatalogoDinamicoTinkay,
  cargarColoresInventarioTinkay,
} from '../../../modulos/ecommerce/servicio-catalogo-servidor';
import { construirJsonLdListaProductos, construirJsonLdMigas } from '@eco/comercio';
import { DatosEstructurados } from '../../../modulos/ecommerce/componentes/DatosEstructurados';
import {
  obtenerClasificacionPrincipalPorId,
  productoCoincideConCategoria,
  resolverCategoriaPorIdentificador,
} from '../../../modulos/ecommerce/filtrado-catalogo';
import { URL_BASE_TINKAY, productosPublicosTinkay } from '../../../modulos/ecommerce/presencia-tinkay';

export const dynamic = 'force-dynamic';

type ParamsPromise = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: ParamsPromise;
}): Promise<Metadata> {
  const { slug } = await params;
  return generarMetadataEcommerceTinkay({
    categoriaSlug: decodeURIComponent(slug || ''),
  });
}

export default async function PaginaCategoriaTinkay({
  params,
}: {
  params: ParamsPromise;
}) {
  const [{ slug }, catalogoInicial, inventarioColoresInicial] = await Promise.all([
    params,
    cargarCatalogoDinamicoTinkay(),
    cargarColoresInventarioTinkay(),
  ]);

  // Datos estructurados: lista de productos de la colección y ruta de navegación.
  const datosEstructurados: unknown[] = [];
  try {
    const slugLimpio = decodeURIComponent(slug || '');
    const catId = resolverCategoriaPorIdentificador(slugLimpio, catalogoInicial.categorias);
    const clasif = obtenerClasificacionPrincipalPorId(catId);
    const cat = catalogoInicial.categorias.find((c) => c.id === catId || c.slug === catId);
    const nombre = clasif?.tituloVitrina || cat?.nombre;
    if (catId && nombre && catId !== 'cat-todos' && catId !== 'grupo-favoritos') {
      const url = `${URL_BASE_TINKAY}/categoria/${encodeURIComponent(slugLimpio)}`;
      const productos = productosPublicosTinkay(
        catalogoInicial.productos.filter((p) =>
          productoCoincideConCategoria(p, catId, catalogoInicial.categorias)
        )
      ).slice(0, 40);
      if (productos.length > 0) {
        datosEstructurados.push(
          construirJsonLdListaProductos({
            nombre,
            url,
            productos: productos.map((p) => ({ nombre: p.nombre, url: p.url })),
          }),
          construirJsonLdMigas([
            { nombre: 'Inicio', url: `${URL_BASE_TINKAY}/` },
            { nombre, url },
          ])
        );
      }
    }
  } catch {
    // Sin datos estructurados no se bloquea la página
  }

  return (
    <>
    <DatosEstructurados datos={datosEstructurados} />
    <LandingEcommerceTinkay
      categoriaInicialUrl={decodeURIComponent(slug || '')}
      productosIniciales={catalogoInicial.productos}
      categoriasIniciales={catalogoInicial.categorias}
      inventarioColoresInicial={inventarioColoresInicial}
    />
    </>
  );
}

