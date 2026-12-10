import { NextResponse } from "next/server";
import {
  registrarEventoPuenteOmnicanalPublicoAction,
  resolverLineaWhatsappPorWrefPublicoAction,
} from "@eco/comercio";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const negocio = searchParams.get("negocio") || "tinkay";
    const wref = searchParams.get("wref") || "";
    if (!wref) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const res = await resolverLineaWhatsappPorWrefPublicoAction({ negocio, wref });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    const texto = await request.text();
    if (!texto) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const body = JSON.parse(texto) as Record<string, unknown>;
    const negocio = typeof body.negocio === "string" ? body.negocio : "tinkay";
    const direccion =
      body.direccion === "WHATSAPP_A_WEB" ? "WHATSAPP_A_WEB" : "WEB_A_WHATSAPP";
    const wref = typeof body.wref === "string" ? body.wref : null;

    const [resPuente, resLinea] = await Promise.all([
      registrarEventoPuenteOmnicanalPublicoAction({
        negocio,
        direccion,
        refWeb: typeof body.refWeb === "string" ? body.refWeb : null,
        wref,
        claveHiloWeb: typeof body.claveHiloWeb === "string" ? body.claveHiloWeb : null,
        productoNombre: typeof body.productoNombre === "string" ? body.productoNombre : null,
        productoSlug: typeof body.productoSlug === "string" ? body.productoSlug : null,
        varianteNombre: typeof body.varianteNombre === "string" ? body.varianteNombre : null,
        pvp: typeof body.pvp === "number" ? body.pvp : null,
        urlPagina: typeof body.urlPagina === "string" ? body.urlPagina : null,
        visitanteNombre: typeof body.visitanteNombre === "string" ? body.visitanteNombre : null,
        visitanteCorreo: typeof body.visitanteCorreo === "string" ? body.visitanteCorreo : null,
        visitanteTelefono:
          typeof body.visitanteTelefono === "string" ? body.visitanteTelefono : null,
      }),
      wref && /^WA-[A-Z0-9]{4,10}$/i.test(wref.trim())
        ? resolverLineaWhatsappPorWrefPublicoAction({
            negocio,
            wref,
            visita:
              direccion === "WHATSAPP_A_WEB"
                ? {
                    refWeb: typeof body.refWeb === "string" ? body.refWeb : null,
                    productoNombre:
                      typeof body.productoNombre === "string" ? body.productoNombre : null,
                    productoSlug:
                      typeof body.productoSlug === "string" ? body.productoSlug : null,
                    varianteNombre:
                      typeof body.varianteNombre === "string" ? body.varianteNombre : null,
                    pvp: typeof body.pvp === "number" ? body.pvp : null,
                    urlPagina: typeof body.urlPagina === "string" ? body.urlPagina : null,
                  }
                : null,
          })
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      ok: Boolean(resPuente.ok || resLinea?.ok),
      lineaTelefono: resLinea?.lineaTelefono ?? resPuente.lineaTelefono ?? null,
      lineaNombre: resLinea?.lineaNombre ?? resPuente.lineaNombre ?? null,
      lineaCodigo: resLinea?.lineaCodigo ?? resPuente.lineaCodigo ?? null,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
