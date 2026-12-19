import { NextResponse } from "next/server";
import { obtenerTableroOmnicanalAction } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../../../panel/acceso-tinkay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

/**
 * Tablero de Chats para las recargas de la consola (prop `urlTablero`).
 * Es una ruta GET y no una Server Action a propósito: Next.js ejecuta las Server
 * Actions de una en una, y una recarga lenta del tablero bloqueaba abrir chats,
 * enviar mensajes o asignar. Mismos permisos que la página /panel/conversaciones.
 */
export async function GET() {
  const inicio = Date.now();
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("consola_chat")) {
    return NextResponse.json(
      { ok: false, error: "Sin acceso a la consola de chats." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }
  const res = await obtenerTableroOmnicanalAction(NEGOCIO, {
    incluirContactos: false,
    incluirPedidos: false,
  });
  return NextResponse.json(res, {
    headers: {
      "Cache-Control": "no-store",
      "Server-Timing": [
        `tablero;dur=${Date.now() - inicio}`,
        ...Object.entries(res.ok ? res.datos.tiemposMs ?? {} : {}).map(
          ([etapa, ms]) => `${etapa};dur=${ms}`
        ),
      ].join(", "),
    },
  });
}
