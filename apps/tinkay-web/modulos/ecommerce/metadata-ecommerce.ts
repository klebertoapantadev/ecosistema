import type { Metadata } from 'next';
import { cargarCatalogoDinamicoTinkay } from './servicio-catalogo-servidor';
import {
  calcularRelevanciaBusquedaProducto,
  esProductoExtraOComplemento,
  obtenerClasificacionPrincipalPorId,
  obtenerNombreProductoIndividual,
  obtenerVarianteActivaProducto,
  productoCoincideConCategoria,
  resolverCategoriaPorIdentificador,
  resolverProductoPorIdentificador,
} from './filtrado-catalogo';

const URL_BASE_TINKAY = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://www.tinkay.net'
).replace(/\/+$/, '');

function normalizarUrlImagenAbsoluta(urlFoto?: string): string | undefined {
  if (!urlFoto || !urlFoto.trim()) {
    return undefined;
  }
  if (/^https?:\/\//i.test(urlFoto)) {
    return urlFoto.trim();
  }
  return `${URL_BASE_TINKAY}${urlFoto.startsWith('/') ? '' : '/'}${urlFoto.trim()}`;
}

function construirUrlOgTinkay(params: {
  titulo: string;
  subtitulo: string;
  etiqueta?: string;
  precio?: string;
  foto?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set('titulo', params.titulo.slice(0, 72));
  qs.set('subtitulo', params.subtitulo.slice(0, 130));
  if (params.etiqueta) qs.set('etiqueta', params.etiqueta.slice(0, 48));
  if (params.precio) qs.set('precio', params.precio.slice(0, 24));
  if (params.foto) qs.set('foto', params.foto);
  return `${URL_BASE_TINKAY}/api/og?${qs.toString()}`;
}

function crearMetadataSocial(params: {
  tituloPagina: string;
  tituloTarjeta: string;
  descripcion: string;
  etiqueta?: string;
  precio?: string;
  foto?: string;
  canonicalUrl?: string;
  noindex?: boolean;
}): Metadata {
  const ogImageUrl = construirUrlOgTinkay({
    titulo: params.tituloTarjeta,
    subtitulo: params.descripcion,
    etiqueta: params.etiqueta,
    precio: params.precio,
    foto: params.foto,
  });

  return {
    title: params.tituloPagina,
    description: params.descripcion,
    ...(params.canonicalUrl ? { alternates: { canonical: params.canonicalUrl } } : {}),
    ...(params.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: params.tituloPagina,
      description: params.descripcion,
      ...(params.canonicalUrl ? { url: params.canonicalUrl } : {}),
      siteName: 'Tinkay Floristería',
      locale: 'es_EC',
      type: 'website',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: params.tituloTarjeta,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: params.tituloPagina,
      description: params.descripcion,
      images: [ogImageUrl],
    },
  };
}

function capitalizarBusquedaVisible(raw: string): string {
  return raw
    .replace(/[+_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ');
}

export async function generarMetadataEcommerceTinkay(opciones: {
  categoriaSlug?: string;
  productoSlug?: string;
  varianteSku?: string;
  busqueda?: string;
}): Promise<Metadata> {
  const tituloBase = 'Tinkay — Flores y Eventos en Quito y Valles';
  const descripcionBase =
    'Arreglos florales frescos, bouquets estilo coreano, condolencias y detalles con entrega a domicilio en Quito y Valles.';

  try {
    const { productos, categorias } = await cargarCatalogoDinamicoTinkay();

    // 1. Producto específico
    if (opciones.productoSlug) {
      const prod = resolverProductoPorIdentificador(
        opciones.productoSlug,
        productos,
        opciones.varianteSku
      );
      if (prod) {
        const varActiva = obtenerVarianteActivaProducto(prod);
        const nombreMostrar = varActiva
          ? obtenerNombreProductoIndividual(prod.nombreBase || prod.nombre, varActiva.nombre)
          : prod.nombre;
        const precioTxt = varActiva ? `$${varActiva.pvp.toFixed(2)}` : undefined;
        const tituloProd = `${nombreMostrar}${precioTxt ? ` — ${precioTxt}` : ''} | Tinkay Flores y Eventos`;
        const descProd =
          prod.descripcionCorta || prod.descripcionLarga || descripcionBase;
        const fotoPrincipal = normalizarUrlImagenAbsoluta(
          varActiva?.foto || varActiva?.fotos?.[0] || prod.fotos[0]
        );

        const slugProd = (prod.slug || prod.id || opciones.productoSlug).trim();
        const canonicalProd =
          opciones.varianteSku && varActiva?.sku && (prod.variantes?.length ?? 0) > 1
            ? `${URL_BASE_TINKAY}/producto/${encodeURIComponent(slugProd)}?variante=${encodeURIComponent(varActiva.sku)}`
            : `${URL_BASE_TINKAY}/producto/${encodeURIComponent(slugProd)}`;

        return crearMetadataSocial({
          tituloPagina: tituloProd,
          tituloTarjeta: nombreMostrar,
          descripcion: descProd,
          etiqueta: prod.categoriaNombre || 'TINKAY FLORISTERÍA',
          precio: precioTxt,
          foto: fotoPrincipal,
          canonicalUrl: canonicalProd,
        });
      }
    }

    // 2. Búsqueda filtrada (?buscar=condolencias, ?buscar=girasoles+aniversario, etc.)
    const busquedaLimpia = (opciones.busqueda || '').trim();
    if (busquedaLimpia) {
      const coincidencias = productos
        .filter((p) => !esProductoExtraOComplemento(p))
        .map((p) => ({
          p,
          score: calcularRelevanciaBusquedaProducto(p, busquedaLimpia, categorias),
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score);

      const destacadoMatch =
        coincidencias.find((x) => Boolean(x.p.fotos?.[0]))?.p ??
        productos.find((p) => !esProductoExtraOComplemento(p) && Boolean(p.fotos?.[0]));
      const fotoMatch = normalizarUrlImagenAbsoluta(destacadoMatch?.fotos?.[0]);

      const esCondolencias = /(condolen|funeral|duelo|pesame|p[eé]same|luto|corona|pedestal)/i.test(
        busquedaLimpia
      );
      const terminoBonito = capitalizarBusquedaVisible(busquedaLimpia);

      if (esCondolencias) {
        return crearMetadataSocial({
          tituloPagina: 'Arreglos de Condolencias | Tinkay Floristería',
          tituloTarjeta: 'Arreglos Florales para Condolencias',
          descripcion:
            'Coronas, pedestales, abanicos y detalles florales sobrios para condolencias con entrega en Quito y Valles.',
          etiqueta: 'CONDOLENCIAS · ENTREGA PRIORITARIA',
          foto: fotoMatch,
          canonicalUrl: `${URL_BASE_TINKAY}/categoria/condolencias`,
          noindex: true,
        });
      }

      return crearMetadataSocial({
        tituloPagina: `${terminoBonito} | Tinkay Floristería`,
        tituloTarjeta: `Catálogo: ${terminoBonito}`,
        descripcion: `Explora nuestras opciones de ${terminoBonito.toLowerCase()} disponibles en Tinkay Floristería con entrega a domicilio en Quito y Valles.`,
        etiqueta: 'CATÁLOGO FILTRADO · TINKAY',
        foto: fotoMatch,
        canonicalUrl: `${URL_BASE_TINKAY}/`,
        noindex: true,
      });
    }

    // 3. Categoría o clasificación principal
    if (opciones.categoriaSlug) {
      const catId = resolverCategoriaPorIdentificador(opciones.categoriaSlug, categorias);
      const clasifPrincipal = obtenerClasificacionPrincipalPorId(catId);
      const catObj = categorias.find((c) => c.id === catId || c.slug === catId);

      if (
        catId === 'grupo-ofertas' ||
        catId === 'grupo-entrega-inmediata' ||
        catId === 'grupo-favoritos'
      ) {
        const metaEspecial = {
          'grupo-ofertas': {
            titulo: 'Ofertas y Descuentos Activos | Tinkay Flores y Eventos',
            tarjeta: 'Ofertas y Descuentos Activos',
            etiqueta: 'OFERTAS VIGENTES',
            desc: 'Arreglos florales y detalles seleccionados con descuento especial vigente en Quito y Valles.',
          },
          'grupo-entrega-inmediata': {
            titulo: 'Entrega Inmediata | Tinkay Flores y Eventos',
            tarjeta: 'Arreglos Listos para Entrega Inmediata',
            etiqueta: 'ENTREGA EN 1 A 2 HORAS',
            desc: 'Arreglos florales listos para entrega rápida el mismo día en Quito y Valles.',
          },
          'grupo-favoritos': {
            titulo: 'Mis Favoritos | Tinkay Flores y Eventos',
            tarjeta: 'Tus Arreglos Favoritos',
            etiqueta: 'TINKAY FLORISTERÍA',
            desc: 'Revisa los arreglos florales que marcaste con Me gusta en Tinkay Floristería.',
          },
        } as const;
        const elegido = metaEspecial[catId];
        const primerProdCat = productos.find(
          (p) => productoCoincideConCategoria(p, catId, categorias) && Boolean(p.fotos?.[0])
        );
        const fotoCat = normalizarUrlImagenAbsoluta(primerProdCat?.fotos?.[0]);

        return crearMetadataSocial({
          tituloPagina: elegido.titulo,
          tituloTarjeta: elegido.tarjeta,
          descripcion: elegido.desc,
          etiqueta: elegido.etiqueta,
          foto: fotoCat,
          canonicalUrl: `${URL_BASE_TINKAY}/categoria/${encodeURIComponent(opciones.categoriaSlug)}`,
          ...(catId === 'grupo-favoritos' ? { noindex: true } : {}),
        });
      }

      if (clasifPrincipal) {
        const primerProdCat = productos.find(
          (p) =>
            productoCoincideConCategoria(p, clasifPrincipal.id, categorias) && Boolean(p.fotos?.[0])
        );
        const fotoCat = normalizarUrlImagenAbsoluta(primerProdCat?.fotos?.[0]);

        return crearMetadataSocial({
          tituloPagina: `${clasifPrincipal.tituloVitrina} | Tinkay Flores y Eventos`,
          tituloTarjeta: clasifPrincipal.tituloVitrina,
          descripcion: clasifPrincipal.descripcionVitrina,
          etiqueta: 'COLECCIÓN TINKAY',
          foto: fotoCat,
          canonicalUrl: `${URL_BASE_TINKAY}/categoria/${encodeURIComponent(clasifPrincipal.slug)}`,
        });
      }

      if (catObj && catObj.id !== 'cat-todos') {
        const primerProdCat = productos.find(
          (p) => productoCoincideConCategoria(p, catObj.id, categorias) && Boolean(p.fotos?.[0])
        );
        const fotoCat = normalizarUrlImagenAbsoluta(primerProdCat?.fotos?.[0]);

        return crearMetadataSocial({
          tituloPagina: `${catObj.nombre} | Tinkay Flores y Eventos`,
          tituloTarjeta: catObj.nombre,
          descripcion:
            catObj.descripcion ||
            `Explora nuestra colección de ${catObj.nombre} en Tinkay Flores y Eventos.`,
          etiqueta: 'CATÁLOGO TINKAY',
          foto: fotoCat,
          canonicalUrl: `${URL_BASE_TINKAY}/categoria/${encodeURIComponent(catObj.slug || opciones.categoriaSlug)}`,
        });
      }
    }

    // 4. Portada general (logo Tinkay + producto floral destacado del catálogo)
    const prodDestacado =
      productos.find(
        (p) => p.destacado && !esProductoExtraOComplemento(p) && Boolean(p.fotos?.[0])
      ) ??
      productos.find((p) => !esProductoExtraOComplemento(p) && Boolean(p.fotos?.[0]));
    const fotoDestacada = normalizarUrlImagenAbsoluta(prodDestacado?.fotos?.[0]);

    return crearMetadataSocial({
      tituloPagina: tituloBase,
      tituloTarjeta: 'Flores y Eventos en Quito y Valles',
      descripcion: descripcionBase,
      etiqueta: 'CATÁLOGO EN LÍNEA · QUITO Y VALLES',
      foto: fotoDestacada,
      canonicalUrl: `${URL_BASE_TINKAY}/`,
    });
  } catch {
    // Fallback seguro si falla la consulta en build/edge
  }

  return crearMetadataSocial({
    tituloPagina: tituloBase,
    tituloTarjeta: 'Flores y Eventos en Quito y Valles',
    descripcion: descripcionBase,
    etiqueta: 'CATÁLOGO EN LÍNEA · QUITO Y VALLES',
    canonicalUrl: `${URL_BASE_TINKAY}/`,
  });
}
