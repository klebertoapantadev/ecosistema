import { NextRequest } from "next/server";
import {
  generarFeedXmlCatalogoMetaNegocio,
  generarXmlCatalogoMeta,
  obtenerConfiguracionMarketingPublicaAction,
} from "@eco/comercio";
import { cargarCatalogoDinamicoTinkay } from "../../../../modulos/ecommerce/servicio-catalogo-servidor";
import { construirItemsFeedCatalogoTinkay } from "../../../../modulos/ecommerce/feed-productos-tinkay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export async function GET(req: NextRequest) {
  const urlBase = (
    req.nextUrl?.origin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://tinkay-web.vercel.app"
  ).replace(/\/+$/, "");

  const cfgPub = await obtenerConfiguracionMarketingPublicaAction(NEGOCIO);
  if (!cfgPub.catalogoActivo) {
    const xmlInactivo = generarXmlCatalogoMeta({
      tituloTienda: "Tinkay Flores y Eventos — Catálogo",
      descripcionTienda: "Feed de catálogo desactivado temporalmente",
      urlBaseTienda: urlBase,
      items: [],
    });
    return new Response(xmlInactivo, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  }

  // Cargar el catálogo vivo unificado de Tinkay (con variantes, fotos y precios combo resueltos)
  try {
    const { productos } = await cargarCatalogoDinamicoTinkay();
    if (Array.isArray(productos) && productos.length > 0) {
      const items = construirItemsFeedCatalogoTinkay(productos, urlBase);

      if (items.length > 0) {
        const xml = generarXmlCatalogoMeta({
          tituloTienda: "Tinkay Flores y Eventos — Catálogo Oficial",
          descripcionTienda:
            "Arreglos florales, boxes de lujo, ramos coreanos, condolencias y decoración de eventos en Quito.",
          urlBaseTienda: urlBase,
          items,
        });
        return new Response(xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=900, s-maxage=900",
          },
        });
      }
    }
  } catch {
    // Continuar al generador directo desde comun_comercio
  }

  const res = await generarFeedXmlCatalogoMetaNegocio({
    negocio: NEGOCIO,
    urlBaseTienda: urlBase,
  });

  return new Response(res.xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=900, s-maxage=900",
    },
  });
}
