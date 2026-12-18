import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ConsolaVentasManuales,
  obtenerPanelVentasManualesAction,
} from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Ventas y Transferencias — Tinkay Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaVentasTinkay({
  searchParams,
}: {
  searchParams: Promise<{ nuevo?: string; compartido?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("ventas_manuales")) {
    redirect("/panel");
  }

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
      rolActual: ctx.rolPrincipal,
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
          Ventas, Exequiales y Transferencias
        </h1>
        <p style={{ fontSize: "0.84rem", color: "#6B6259", margin: "4px 0 0 0" }}>
          Detalle unificado por categoría (Floristería / Ocasiones, Exequiales $19.50, Condolencias, Eventos), ventas del local y validación bancaria.
        </p>
      </div>

      <ConsolaVentasManuales
        negocio={NEGOCIO}
        ventasIniciales={res?.ok ? res.ventas : []}
        pedidosVinculablesIniciales={res?.ok ? res.pedidosVinculables : []}
        usuarioActualNombre={
          res?.usuarioActualNombre || ctx.perfil?.usu_nombres || "Equipo Tinkay"
        }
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
