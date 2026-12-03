import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  TableroEstadisticasEcommerce,
  obtenerEstadisticasEcommerceAction,
} from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Estadísticas E-Commerce — Tinkay Floristería",
};

export default async function PaginaEstadisticasEcommerce() {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.perfil) redirect("/ingresar");
  if (!ctx.esAdminTienda && !ctx.clavesAutorizadas.has("estadisticas_ecommerce")) {
    redirect(ctx.rutaInicioRol || "/panel");
  }

  const resInicial = await obtenerEstadisticasEcommerceAction({
    negocio: "tinkay",
    preset: "7D",
  });

  return (
    <TableroEstadisticasEcommerce
      negocio="tinkay"
      titulo="Estadísticas de Uso del E-Commerce — Tinkay"
      datosIniciales={resInicial.ok ? resInicial.datos : null}
      errorInicial={resInicial.ok ? null : resInicial.error}
    />
  );
}
