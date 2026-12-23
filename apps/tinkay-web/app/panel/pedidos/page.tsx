import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BandejaPedidosTienda, obtenerPedidosTiendaAction } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Pedidos tienda — Tinkay",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaPedidosTinkay() {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("pedidos_tienda")) {
    redirect("/panel");
  }

  const res = await obtenerPedidosTiendaAction(NEGOCIO);

  return (
    <div
      style={{
        maxWidth: "1180px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "20px",
      }}
    >
      <div>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: "0 0 4px 0", color: "#1F1C19", letterSpacing: "-0.01em" }}>
          Pedidos tienda
        </h1>
        <p style={{ margin: 0, fontSize: "0.875rem", color: "#57524C", lineHeight: 1.5 }}>
          Pedidos de la web y de los chats, ordenados por estado.
        </p>
      </div>

      <BandejaPedidosTienda
        negocio={NEGOCIO}
        pedidosIniciales={res.ok ? res.pedidos : undefined}
        facturacionBajoDemanda
      />
    </div>
  );
}

