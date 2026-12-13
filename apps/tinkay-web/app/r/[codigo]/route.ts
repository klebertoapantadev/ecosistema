import { after, NextResponse } from "next/server";
import {
  emitirBroadcastNotaClicEnlace,
  registrarClicEnlaceRastreablePublicoAction,
} from "@eco/comercio";

export const dynamic = "force-dynamic";

const URL_RESPALDO_TINKAY = "https://www.tinkay.net";

export async function GET(
  request: Request,
  context: { params: Promise<{ codigo: string }> }
) {
  try {
    const { codigo } = await context.params;
    const cod = String(codigo || "").trim().toLowerCase();
    if (!/^[a-z0-9]{6,24}$/.test(cod)) {
      return NextResponse.redirect(URL_RESPALDO_TINKAY, { status: 302 });
    }

    const userAgent = request.headers.get("user-agent");
    const referer = request.headers.get("referer");

    const res = await registrarClicEnlaceRastreablePublicoAction({
      codigo: cod,
      userAgent,
      referer,
      emitirBroadcast: false,
    });

    if (res.ok && res.urlDestino && /^https?:\/\//i.test(res.urlDestino)) {
      if (res.mensajeNota && res.conversacionId) {
        after(async () => {
          await emitirBroadcastNotaClicEnlace(res);
        });
      }
      return NextResponse.redirect(res.urlDestino, {
        status: 302,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }
  } catch {
    // Redirigir a portada Tinkay ante cualquier fallo
  }

  return NextResponse.redirect(URL_RESPALDO_TINKAY, { status: 302 });
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ codigo: string }> }
) {
  try {
    const { codigo } = await context.params;
    const cod = String(codigo || "").trim().toLowerCase();
    if (!/^[a-z0-9]{6,24}$/.test(cod)) {
      return NextResponse.redirect(URL_RESPALDO_TINKAY, { status: 302 });
    }

    const res = await registrarClicEnlaceRastreablePublicoAction({
      codigo: cod,
      // Marca como bot para que comprobadores HEAD no inflen clics reales ni emitan nota
      userAgent: "WhatsApp-Link-Head-Check/1.0",
      referer: request.headers.get("referer"),
      emitirBroadcast: false,
    });

    if (res.ok && res.urlDestino && /^https?:\/\//i.test(res.urlDestino)) {
      return NextResponse.redirect(res.urlDestino, {
        status: 302,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }
  } catch {
    // Ignorar error en HEAD
  }

  return NextResponse.redirect(URL_RESPALDO_TINKAY, { status: 302 });
}
