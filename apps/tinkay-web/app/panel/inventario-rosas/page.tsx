import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsolaInventarioRosas, obtenerInventarioRosasAction } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Inventario de flores — Tinkay Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaInventarioRosasTinkay({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("inventario_rosas")) {
    redirect("/panel");
  }

  const { vista } = await searchParams;

  let res: Awaited<ReturnType<typeof obtenerInventarioRosasAction>> | null = null;
  try {
    res = await obtenerInventarioRosasAction(NEGOCIO);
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
        gap: "16px",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
        <h1 style={{ fontSize: "1.2rem", fontWeight: 700, margin: 0, color: "#1F1C19" }}>
          Inventario de flores
        </h1>
        <p style={{ margin: 0, fontSize: "0.85rem", color: "#6E6861" }}>
          Lo que guardes aquí es lo que la tienda en línea muestra como disponible.
        </p>
      </div>

      <ConsolaInventarioRosas
        negocio={NEGOCIO}
        ultimoCorteInicial={res?.ok ? res.ultimoCorte : null}
        historialInicial={res?.ok ? res.historial : []}
        migracionPendienteInicial={Boolean(res?.ok && res.migracionPendiente)}
        vistaInicial={vista}
      />
    </div>
  );
}
