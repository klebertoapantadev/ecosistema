import type { Metadata } from 'next';
import { LandingEcommerceTinkay } from '../modulos/ecommerce/componentes/LandingEcommerceTinkay';
import { generarMetadataEcommerceTinkay } from '../modulos/ecommerce/metadata-ecommerce';
import {
  cargarCatalogoDinamicoTinkay,
  cargarColoresInventarioTinkay,
} from '../modulos/ecommerce/servicio-catalogo-servidor';
import { construirJsonLdNegocio } from '@eco/comercio';
import { DatosEstructurados } from '../modulos/ecommerce/componentes/DatosEstructurados';
import { URL_BASE_TINKAY, cargarDatosNegocioTinkay } from '../modulos/ecommerce/presencia-tinkay';

export const dynamic = 'force-dynamic';

type SearchParamsPromise = Promise<Record<string, string | string[] | undefined>>;

function primerParam(val: string | string[] | undefined): string | undefined {
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && val.length > 0) return val[0];
  return undefined;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParamsPromise;
}): Promise<Metadata> {
  const sp = await searchParams;
  const productoSlug = primerParam(sp.producto) || primerParam(sp.prod) || primerParam(sp.arreglo);
  const categoriaSlug = primerParam(sp.categoria) || primerParam(sp.cat) || primerParam(sp.coleccion);
  const varianteSku = primerParam(sp.variante) || primerParam(sp.sku);
  const busqueda =
    primerParam(sp.buscar) ||
    primerParam(sp.q) ||
    primerParam(sp.busqueda) ||
    primerParam(sp.filtro);

  return generarMetadataEcommerceTinkay({
    categoriaSlug,
    productoSlug,
    varianteSku,
    busqueda,
  });
}

export default async function PaginaEcommerceTinkay({
  searchParams,
}: {
  searchParams: SearchParamsPromise;
}) {
  const [sp, catalogoInicial, inventarioColoresInicial, negocioPublico] = await Promise.all([
    searchParams,
    cargarCatalogoDinamicoTinkay(),
    cargarColoresInventarioTinkay(),
    cargarDatosNegocioTinkay(),
  ]);
  // Datos estructurados: la florería (dirección, horario, zonas) y el buscador del sitio.
  const datosEstructurados = [
    construirJsonLdNegocio(negocioPublico),
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: negocioPublico.nombre,
      url: URL_BASE_TINKAY,
      inLanguage: 'es-EC',
      publisher: { '@id': `${URL_BASE_TINKAY}/#floristeria` },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${URL_BASE_TINKAY}/?buscar={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
  ];
  const productoInicialUrl =
    primerParam(sp.producto) || primerParam(sp.prod) || primerParam(sp.arreglo);
  const categoriaInicialUrl =
    primerParam(sp.categoria) || primerParam(sp.cat) || primerParam(sp.coleccion);
  const varianteInicialUrl = primerParam(sp.variante) || primerParam(sp.sku);
  const busquedaInicialUrl =
    primerParam(sp.buscar) ||
    primerParam(sp.q) ||
    primerParam(sp.busqueda) ||
    primerParam(sp.filtro);

  return (
    <>
    <DatosEstructurados datos={datosEstructurados} />
    <LandingEcommerceTinkay
      categoriaInicialUrl={categoriaInicialUrl}
      productoInicialUrl={productoInicialUrl}
      varianteInicialUrl={varianteInicialUrl}
      busquedaInicialUrl={busquedaInicialUrl}
      productosIniciales={catalogoInicial.productos}
      categoriasIniciales={catalogoInicial.categorias}
      inventarioColoresInicial={inventarioColoresInicial}
    />
    </>
  );
}
