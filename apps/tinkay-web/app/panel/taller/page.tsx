import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ConsolaTallerFloral,
  obtenerConsolaTallerYDespachoAction,
} from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Taller Floral — Producción y Elaboración — Tinkay",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaTallerFloralTinkay({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("taller_floral")) {
    redirect("/panel");
  }

  const { vista } = await searchParams;

  let res: Awaited<ReturnType<typeof obtenerConsolaTallerYDespachoAction>> | null = null;
  try {
    res = await obtenerConsolaTallerYDespachoAction(NEGOCIO);
  } catch {
    res = null;
  }

  return (
    <div
      style={{
        maxWidth: "1360px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: "0 0 4px 0", color: "#1F1C19", letterSpacing: "-0.01em" }}>
          Taller
        </h1>
        <p style={{ margin: 0, fontSize: "0.875rem", color: "#57524C", lineHeight: 1.5 }}>
          Arreglos por armar hoy y los próximos días.
        </p>
      </div>

      <ConsolaTallerFloral
        negocio={NEGOCIO}
        datosIniciales={res?.ok ? res.datos : null}
        modoSoloTaller={ctx.rolPrincipal === "TALLER"}
        vistaInicial={vista}
        disenoCompacto
      />
    </div>
  );
}
