import { construirFilasFeedOpenAi } from "@eco/comercio";
import { cargarCatalogoDinamicoTinkay } from "../../../../modulos/ecommerce/servicio-catalogo-servidor";
import {
  URL_BASE_TINKAY,
  cargarDatosNegocioTinkay,
  productosPublicosTinkay,
} from "../../../../modulos/ecommerce/presencia-tinkay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Listado de productos en el formato de OpenAI (una fila JSON por presentación), listo para
 * compartir con ChatGPT cuando aprueben la tienda. Solo búsqueda: la compra se hace en la web.
 */
export async function GET() {
  let filas: Array<Record<string, unknown>> = [];
  try {
    const [{ productos }, negocio] = await Promise.all([
      cargarCatalogoDinamicoTinkay(),
      cargarDatosNegocioTinkay(),
    ]);
    filas = construirFilasFeedOpenAi({
      productos: productosPublicosTinkay(productos ?? []),
      negocio,
      paisDestino: "EC",
      urlPoliticaDevoluciones: `${URL_BASE_TINKAY}/terminos`,
      urlPrivacidad: `${URL_BASE_TINKAY}/terminos`,
      urlTerminos: `${URL_BASE_TINKAY}/terminos`,
    });
  } catch {
    filas = [];
  }
  const cuerpo = filas.map((f) => JSON.stringify(f)).join("\n") + (filas.length ? "\n" : "");
  return new Response(cuerpo, {
    status: 200,
    headers: {
      "Content-Type": "application/jsonl; charset=utf-8",
      "Cache-Control": "public, max-age=900, s-maxage=900",
    },
  });
}
