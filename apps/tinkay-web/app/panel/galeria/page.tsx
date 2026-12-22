import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BibliotecaGaleriaMedios } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Galería de imágenes — Tinkay",
  description: "Ver, organizar en álbumes y copiar el link de las imágenes cargadas para el e-commerce",
};
export const dynamic = "force-dynamic";

export default async function PaginaGaleriaImagenesTinkay() {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.perfil) {
    redirect("/ingresar?redirect=/panel/galeria");
  }
  if (!ctx.clavesAutorizadas.has("galeria_medios")) {
    redirect("/panel");
  }

  return <BibliotecaGaleriaMedios negocio="tinkay" rutaCatalogoProductos="/panel/catalogo-productos" />;
}
