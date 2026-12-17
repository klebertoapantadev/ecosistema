import type { Metadata } from "next";
import { cookies } from "next/headers";
import { obtenerPerfilActual, obtenerPerfiles } from "@eco/identidad";
import {
  obtenerConfiguracionNegocio,
  obtenerSmtpNegocio,
  obtenerAriaNegocio,
} from "@eco/configuracion-negocio/consultas";
import { PanelConfiguracionModular } from "./PanelConfiguracionModular";

export const metadata: Metadata = { title: "Configuración & Preferencias — tranqi" };

const NEGOCIO = "tranqi";

export default async function PaginaConfiguracion() {
  const perfil = await obtenerPerfilActual();
  const perfiles = await obtenerPerfiles(NEGOCIO);
  const cookieStore = await cookies();
  const modoCookie = cookieStore.get("tranqi_modo_rol")?.value
    || cookieStore.get("tranqi_rol_favorito")?.value;

  const perfilesUpper = perfiles.map((p) => p.toUpperCase().trim());
  const esSuperadmin = Boolean(perfil?.usu_superadmin_plataforma);
  const modoCookieNorm = modoCookie?.toLowerCase().trim() || "";
  const modoCookieValidoParaUsuario = Boolean(
    modoCookieNorm &&
      (esSuperadmin ||
        ((modoCookieNorm === "admin" || modoCookieNorm === "administrador") && perfilesUpper.includes("ADMINISTRADOR")) ||
        (modoCookieNorm === "operador" && perfilesUpper.includes("OPERADOR")) ||
        ((modoCookieNorm === "abogado" || modoCookieNorm === "socio") && perfilesUpper.includes("ABOGADO")) ||
        modoCookieNorm === "cliente")
  );
  const modo = modoCookieValidoParaUsuario
    ? modoCookieNorm
    : perfilesUpper.includes("ADMINISTRADOR")
      ? "admin"
      : perfilesUpper.includes("OPERADOR")
        ? "operador"
        : perfilesUpper.includes("ABOGADO")
          ? "abogado"
          : "cliente";

  const esAdmin = modo === "admin" || modo === "administrador" || esSuperadmin;
  const esOperador = modo === "operador" || (!esAdmin && perfilesUpper.includes("OPERADOR"));

  const configuracion = (esAdmin || esSuperadmin) ? await obtenerConfiguracionNegocio(NEGOCIO) : null;
  const smtp = (esAdmin || esSuperadmin) ? await obtenerSmtpNegocio(NEGOCIO) : null;
  const aria = (esAdmin || esSuperadmin) ? await obtenerAriaNegocio(NEGOCIO) : null;

  return (
    <div style={{ width: "100%" }}>
      <PanelConfiguracionModular
        esAdmin={esAdmin}
        esSuperadmin={esSuperadmin}
        esOperador={esOperador}
        configuracion={configuracion}
        smtp={smtp}
        aria={aria}
        negocio={NEGOCIO}
      />
    </div>
  );
}
