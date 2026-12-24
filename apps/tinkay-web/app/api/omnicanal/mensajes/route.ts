import { NextResponse, type NextRequest } from "next/server";
import { obtenerMensajesConversacionAction } from "@eco/comercio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

/**
 * Mensajes de un chat para la consola (prop `urlMensajes`). Es una ruta GET y no una Server
 * Action a propósito: Next.js ejecuta las Server Actions de una en una, y abrir un chat quedaba
 * esperando a otras acciones (pedidos del cliente, guardar campos, enviar).
 *
 * Permisos: los aplica la base en com_fn_omnicanal_obtener_mensajes (solo el equipo de ventas
 * del negocio, y los chats privados solo para su titular o administradores), con la sesión del
 * usuario. Es la misma función que usaba la Server Action, sin pasos de acceso extra que
 * harían más lento abrir cada chat.
 */
export async function GET(request: NextRequest) {
  const inicio = Date.now();
  const conversacionId = String(request.nextUrl.searchParams.get("conversacion") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(conversacionId)) {
    return NextResponse.json(
      { ok: false, error: "Conversación no válida." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
  const res = await obtenerMensajesConversacionAction(NEGOCIO, conversacionId);
  return NextResponse.json(res, {
    status: res.ok ? 200 : 403,
    headers: {
      "Cache-Control": "no-store",
      "Server-Timing": `mensajes;dur=${Date.now() - inicio}`,
    },
  });
}
