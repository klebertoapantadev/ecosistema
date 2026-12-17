import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";
import { SelectorDestinoCompartido } from "./SelectorDestinoCompartido";

export const metadata: Metadata = {
  title: "Compartir a Tinkay — Elegir Destino",
};
export const dynamic = "force-dynamic";

export default async function PaginaCompartirPwa({
  searchParams,
}: {
  searchParams: Promise<{ recibido?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.perfil) {
    redirect("/ingresar");
  }

  const { recibido } = await searchParams;

  return (
    <SelectorDestinoCompartido
      puedeGastos={ctx.clavesAutorizadas.has("gastos_proveedores")}
      puedeVentas={ctx.clavesAutorizadas.has("ventas_manuales")}
      estadoRecibido={recibido || null}
    />
  );
}
