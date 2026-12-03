import { NextResponse } from "next/server";
import {
  registrarEventoAnaliticaPublicoAction,
  type DispositivoAnalitica,
  type OrigenTraficoAnalitica,
  type TipoEventoAnalitica,
} from "@eco/comercio";

const TIPOS_VALIDOS = new Set<TipoEventoAnalitica>([
  "PAGE_VIEW",
  "LLEGADA_WHATSAPP",
  "REDIRECCION_WHATSAPP",
  "REGISTRO",
  "COMPRA",
  "VER_PRODUCTO",
  "INICIO_CHECKOUT",
]);

export async function POST(request: Request) {
  try {
    const texto = await request.text();
    if (!texto) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const body = JSON.parse(texto) as Record<string, unknown>;
    const tipoEvento = String(body.tipoEvento || "").toUpperCase() as TipoEventoAnalitica;
    const visitanteId = typeof body.visitanteId === "string" ? body.visitanteId.trim() : "";
    const sesionId = typeof body.sesionId === "string" ? body.sesionId.trim() : visitanteId;

    if (!TIPOS_VALIDOS.has(tipoEvento) || !visitanteId) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const res = await registrarEventoAnaliticaPublicoAction({
      negocio: typeof body.negocio === "string" ? body.negocio : "tinkay",
      tipoEvento,
      visitanteId,
      sesionId,
      ruta: typeof body.ruta === "string" ? body.ruta : "/",
      origen:
        typeof body.origen === "string"
          ? (body.origen.toUpperCase() as OrigenTraficoAnalitica)
          : "DIRECTO",
      utmSource: typeof body.utmSource === "string" ? body.utmSource : null,
      utmMedium: typeof body.utmMedium === "string" ? body.utmMedium : null,
      utmCampaign: typeof body.utmCampaign === "string" ? body.utmCampaign : null,
      wref: typeof body.wref === "string" ? body.wref : null,
      refWeb: typeof body.refWeb === "string" ? body.refWeb : null,
      dispositivo:
        typeof body.dispositivo === "string"
          ? (body.dispositivo.toUpperCase() as DispositivoAnalitica)
          : "DESCONOCIDO",
      detalle:
        body.detalle && typeof body.detalle === "object" && !Array.isArray(body.detalle)
          ? (body.detalle as Record<string, unknown>)
          : {},
    });

    return NextResponse.json({ ok: res.ok });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
