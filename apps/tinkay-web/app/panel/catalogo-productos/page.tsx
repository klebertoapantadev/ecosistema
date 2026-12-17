import { redirect } from "next/navigation";
import { CatalogoProductosComercio } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Productos — Tinkay",
  description: "Arreglos florales, bouquets coreanos, variantes y cross-selling con IVA 15% desglozado",
};

export default async function PaginaCatalogoProductosTinkay() {
  const ctx = await obtenerContextoAccesoTinkay();

  if (!ctx.perfil) {
    redirect("/ingresar?redirect=/panel/catalogo-productos");
  }
  if (!ctx.clavesAutorizadas.has("catalogo_productos")) {
    redirect("/panel");
  }

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", width: "100%" }}>
      <CatalogoProductosComercio negocio="tinkay" />
    </div>
  );
}
