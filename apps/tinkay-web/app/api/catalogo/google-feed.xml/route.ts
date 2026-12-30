import { generarXmlCatalogoMeta } from "@eco/comercio";
import { cargarCatalogoDinamicoTinkay } from "../../../../modulos/ecommerce/servicio-catalogo-servidor";
import { construirItemsFeedCatalogoTinkay } from "../../../../modulos/ecommerce/feed-productos-tinkay";
import { URL_BASE_TINKAY } from "../../../../modulos/ecommerce/presencia-tinkay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Listado de productos para Google Merchant Center (fichas gratuitas en Google Shopping).
 * Mismo formato que el de Facebook, con `identifier_exists = no` (arreglos hechos a mano, sin
 * código de barras). El envío a Ecuador se configura en Merchant Center.
 */
export async function GET() {
  let items: ReturnType<typeof construirItemsFeedCatalogoTinkay> = [];
  try {
    const { productos } = await cargarCatalogoDinamicoTinkay();
    items = construirItemsFeedCatalogoTinkay(productos ?? [], URL_BASE_TINKAY);
  } catch {
    items = [];
  }
  const xml = generarXmlCatalogoMeta({
    tituloTienda: "Tinkay Flores y Eventos — Catálogo",
    descripcionTienda:
      "Arreglos florales, bouquets estilo coreano, cajas de rosas, condolencias y decoración de eventos con entrega en Quito y los valles.",
    urlBaseTienda: URL_BASE_TINKAY,
    items,
    extrasGoogle: true,
  });
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=900, s-maxage=900",
    },
  });
}
