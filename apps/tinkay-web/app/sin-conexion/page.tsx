import type { Metadata } from "next";
import { PanelSinConexion } from "@eco/comercio";

export const metadata: Metadata = {
  title: "Sin conexión — Tinkay",
  robots: { index: false, follow: false },
};

// Página estática: el service worker la guarda en el celular y la muestra cuando no hay
// internet. No lee la sesión en el servidor; los registros se suben con la sesión del
// navegador cuando vuelve la conexión.
export const dynamic = "force-static";

export default function PaginaSinConexion() {
  return <PanelSinConexion negocio="tinkay" />;
}
