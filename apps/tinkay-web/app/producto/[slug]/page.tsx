import type { Metadata } from 'next';
import { LandingEcommerceTinkay } from '../../../modulos/ecommerce/componentes/LandingEcommerceTinkay';
import { generarMetadataEcommerceTinkay } from '../../../modulos/ecommerce/metadata-ecommerce';
import {
  cargarCatalogoDinamicoTinkay,
  cargarColoresInventarioTinkay,
} from '../../../modulos/ecommerce/servicio-catalogo-servidor';
import {
  construirJsonLdMigas,
  construirJsonLdProducto,
  rangoCostoEnvioZonas,
} from '@eco/comercio';
import { DatosEstructurados } from '../../../modulos/ecommerce/componentes/DatosEstructurados';
import {
  resolverCategoriaPorIdentificador,
  resolverProductoPorIdentificador,
} from '../../../modulos/ecommerce/filtrado-catalogo';
import {
  URL_BASE_TINKAY,
  cargarConfiguracionLogisticaTinkay,
  cargarDatosNegocioTinkay,
  productosPublicosTinkay,
} from '../../../modulos/ecommerce/presencia-tinkay';

export const dynamic = 'force-dynamic';

type ParamsPromise = Promise<{ slug: string }>;
type SearchParamsPromise = Promise<Record<string, string | string[] | undefined>>;

function primerParam(val: string | string[] | undefined): string | undefined {
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && val.length > 0) return val[0];
  return undefined;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: ParamsPromise;
  searchParams: SearchParamsPromise;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const varianteSku = primerParam(sp.variante) || primerParam(sp.sku);
  return generarMetadataEcommerceTinkay({
    productoSlug: decodeURIComponent(slug || ''),
    varianteSku,
  });
}

export default async function PaginaProductoTinkay({
  params,
  searchParams,
}: {
  params: ParamsPromise;
  searchParams: SearchParamsPromise;
}) {
  const [{ slug }, sp, catalogoInicial, inventarioColoresInicial, negocioPublico, configEnvio] =
    await Promise.all([
      params,
      searchParams,
      cargarCatalogoDinamicoTinkay(),
      cargarColoresInventarioTinkay(),
      cargarDatosNegocioTinkay(),
      cargarConfiguracionLogisticaTinkay(),
    ]);
  const varianteSku = primerParam(sp.variante) || primerParam(sp.sku);

  // Datos estructurados del producto (precio por presentación, envío) y su ruta de navegación.
  const datosEstructurados: unknown[] = [];
  try {
    const prod = resolverProductoPorIdentificador(
      decodeURIComponent(slug || ''),
      catalogoInicial.productos,
      varianteSku
    );
    const publico = prod ? productosPublicosTinkay([prod])[0] : null;
    if (prod && publico) {
      const skuActivo =
        varianteSku && publico.variantes.some((v) => v.sku.toLowerCase() === varianteSku.toLowerCase())
          ? varianteSku
          : prod.varianteInicialSku || null;
      const jsonProducto = construirJsonLdProducto({
        producto: publico,
        negocio: negocioPublico,
        skuActivo,
        envio: rangoCostoEnvioZonas(configEnvio),
      });
      if (jsonProducto) datosEstructurados.push(jsonProducto);
      const catId = prod.categoriaPrincipal
        ? resolverCategoriaPorIdentificador(prod.categoriaPrincipal, catalogoInicial.categorias)
        : null;
      const cat = catalogoInicial.categorias.find((c) => c.id === catId || c.slug === catId);
      datosEstructurados.push(
        construirJsonLdMigas([
          { nombre: 'Inicio', url: `${URL_BASE_TINKAY}/` },
          ...(cat?.slug
            ? [{ nombre: cat.nombre, url: `${URL_BASE_TINKAY}/categoria/${encodeURIComponent(cat.slug)}` }]
            : []),
          { nombre: publico.nombre, url: publico.url },
        ])
      );
    }
  } catch {
    // Sin datos estructurados no se bloquea la página
  }

  return (
    <>
    <DatosEstructurados datos={datosEstructurados} />
    <LandingEcommerceTinkay
      productoInicialUrl={decodeURIComponent(slug || '')}
      varianteInicialUrl={varianteSku}
      productosIniciales={catalogoInicial.productos}
      categoriasIniciales={catalogoInicial.categorias}
      inventarioColoresInicial={inventarioColoresInicial}
    />
    </>
  );
}

