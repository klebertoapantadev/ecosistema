import type { Metadata } from "next";
import {
  ConsolaVentasManuales,
  obtenerPanelVentasManualesAction,
} from "@eco/comercio";

export const metadata: Metadata = {
  title: "Ventas y Transferencias — Margaritas Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "margaritas";

export default async function PaginaVentasMargaritas({
  searchParams,
}: {
  searchParams: Promise<{ nuevo?: string; compartido?: string }>;
}) {
  const { nuevo, compartido } = await searchParams;
  let res: Awaited<ReturnType<typeof obtenerPanelVentasManualesAction>> | null = null;
  try {
    res = await obtenerPanelVentasManualesAction(NEGOCIO);
  } catch (err) {
    res = {
      ok: false,
      ventas: [],
      pedidosVinculables: [],
      usuarioActualNombre: "",
      rolActual: "",
      puedeValidar: false,
      puedeEliminar: false,
      error: err instanceof Error ? err.message : "No se pudo cargar el módulo de ventas.",
    };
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
      <div>
        <h1 style={{ fontSize: "1.15rem", fontWeight: 700, margin: 0, color: "#1F1C19" }}>
          Ventas del Local y Transferencias (IA)
        </h1>
        <p style={{ fontSize: "0.84rem", color: "#6B6259", margin: "4px 0 0 0" }}>
          Registra ventas directas del local (modo simple o con foto leída por ARIA), valida transferencias y consulta KPIs.
        </p>
      </div>

      <ConsolaVentasManuales
        negocio={NEGOCIO}
        ventasIniciales={res?.ok ? res.ventas : []}
        pedidosVinculablesIniciales={res?.ok ? res.pedidosVinculables : []}
        usuarioActualNombre={res?.usuarioActualNombre || "Equipo Margaritas"}
        puedeValidar={Boolean(res?.puedeValidar)}
        puedeEliminar={Boolean(res?.puedeEliminar)}
        migracionPendienteInicial={Boolean(res?.migracionPendiente)}
        errorInicial={res?.ok ? undefined : res?.error}
        abrirNuevoInicial={nuevo === "1" || compartido === "1"}
        cargarFotoCompartidaInicial={compartido === "1"}
      />
    </div>
  );
}
