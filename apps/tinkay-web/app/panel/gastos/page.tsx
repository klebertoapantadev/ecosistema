import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ConsolaGastosProveedores,
  obtenerPanelGastosYProveedoresAction,
} from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Gastos y Proveedores — Tinkay Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaGastosTinkay({
  searchParams,
}: {
  searchParams: Promise<{ nuevo?: string; compartido?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("gastos_proveedores")) {
    redirect("/panel");
  }

  const { nuevo, compartido } = await searchParams;

  let res: Awaited<ReturnType<typeof obtenerPanelGastosYProveedoresAction>> | null = null;
  try {
    res = await obtenerPanelGastosYProveedoresAction(NEGOCIO);
  } catch (err) {
    res = {
      ok: false,
      gastos: [],
      proveedores: [],
      error: err instanceof Error ? err.message : "No se pudo cargar el módulo de gastos.",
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
          Gastos Diarios y Proveedores (IA)
        </h1>
        <p style={{ fontSize: "0.84rem", color: "#6B6259", margin: "4px 0 0 0" }}>
          Registra gastos diarios, sube o toma foto del comprobante para que ARIA lo lea y gestiona tus proveedores.
        </p>
      </div>

      <ConsolaGastosProveedores
        negocio={NEGOCIO}
        gastosIniciales={res?.ok ? res.gastos : []}
        proveedoresIniciales={res?.ok ? res.proveedores : []}
        categoriasIniciales={res?.ok ? res.categorias : undefined}
        migracionPendienteInicial={Boolean(res?.migracionPendiente)}
        errorInicial={res?.ok ? undefined : res?.error}
        abrirNuevoInicial={nuevo === "1" || compartido === "1"}
        cargarFotoCompartidaInicial={compartido === "1"}
      />
    </div>
  );
}
