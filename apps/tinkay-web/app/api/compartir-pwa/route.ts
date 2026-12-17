import { NextResponse } from "next/server";

/**
 * Respaldo del destino Web Share Target (`/api/compartir-pwa`).
 * En condiciones normales el Service Worker (`sw-operaciones.js`) intercepta el POST,
 * guarda la foto en Cache Storage y redirige a `/panel/compartir?recibido=1`.
 * Si el Service Worker aún no está activo, redirige indicando estado pendiente.
 */
export async function POST(request: Request) {
  return NextResponse.redirect(
    new URL("/panel/compartir?recibido=sw_pendiente", request.url),
    303
  );
}

export async function GET(request: Request) {
  return NextResponse.redirect(new URL("/panel/compartir", request.url), 303);
}
