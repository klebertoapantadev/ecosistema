import { NextResponse, type NextRequest } from "next/server";
import { actualizarSesion } from "@eco/supabase/middleware";

export async function middleware(request: NextRequest) {
  // Supabase Auth comparte un único Site URL a nivel de proyecto (tranqi24.com).
  // Si un usuario de otra app del ecosistema (ej. Tinkay) pulsa «Atrás» durante OAuth
  // y Supabase redirige 303 con `error_code=bad_oauth_state` al Site URL, mostrar una
  // pantalla neutral de recuperación con acceso directo a su app en lugar de la portada de Tranqi.
  if (request.nextUrl.pathname === "/") {
    const errorCode = request.nextUrl.searchParams.get("error_code") || "";
    const errorDesc = request.nextUrl.searchParams.get("error_description") || "";
    if (
      errorCode === "bad_oauth_state" ||
      /oauth state not found|state.*expired/i.test(errorDesc)
    ) {
      const destino = request.nextUrl.clone();
      destino.pathname = "/auth/sesion-expirada";
      destino.search = "";
      return NextResponse.redirect(destino);
    }
  }

  return actualizarSesion(request);
}

// Solo donde hace falta refrescar la sesion. Antes el matcher cubria el sitio
// entero, asi que un fallo hablando con Supabase se llevaba por delante tambien
// la portada, /ingresar y /registro -- paginas que no necesitan sesion para nada.
// Quedan fuera a proposito: "/", /terminos, /vacantes, /ingresar, /registro,
// /recuperar, /restablecer-contrasena, /verificar-correo y /compartir (publica
// por token).
export const config = {
  matcher: [
    "/panel/:path*",
    "/auth/:path*",
    "/api/:path*",
    "/bienvenida/:path*",
    { source: "/", has: [{ type: "query", key: "code" }] },
    { source: "/", has: [{ type: "query", key: "error_code" }] },
    { source: "/", has: [{ type: "query", key: "error_description" }] },
  ],
};
