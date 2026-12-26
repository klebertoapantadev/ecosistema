import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsolaPreciosTemporada } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Precios de temporada — Tinkay Floristería",
};
export const dynamic = "force-dynamic";

export default async function PaginaPreciosTemporadaTinkay({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.perfil) {
    redirect("/ingresar?redirect=/panel/precios-temporada");
  }
  // Quien administra los productos administra también sus precios de temporada
  if (!ctx.clavesAutorizadas.has("catalogo_productos")) {
    redirect("/panel");
  }
  const { vista } = await searchParams;

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", width: "100%", display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
        <h1 style={{ fontSize: "1.2rem", fontWeight: 700, margin: 0, color: "#1F1C19" }}>Precios de temporada</h1>
        <p style={{ margin: 0, fontSize: "0.85rem", color: "#6E6861" }}>
          Precio especial por color de flor en fechas como San Valentín o el Día de las flores amarillas.
        </p>
      </div>
      <ConsolaPreciosTemporada negocio="tinkay" vistaInicial={vista} />
    </div>
  );
}
