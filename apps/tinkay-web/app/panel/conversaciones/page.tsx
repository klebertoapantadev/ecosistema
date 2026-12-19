import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsolaVentasOmnicanal, obtenerTableroOmnicanalAction } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Chats — Tinkay",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaConversacionesOmnicanalTinkay({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; pestana?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("consola_chat")) {
    redirect("/panel");
  }

  const { vista, pestana } = await searchParams;

  let datosIniciales: Awaited<ReturnType<typeof obtenerTableroOmnicanalAction>> | null = null;
  let errorCargaSSR: string | null = null;
  try {
    // Sin el directorio completo de clientes: llega solo si se abre Clientes/Estadísticas.
    datosIniciales = await obtenerTableroOmnicanalAction(NEGOCIO, {
      incluirContactos: false,
      incluirPedidos: false,
    });
    if (!datosIniciales.ok) {
      errorCargaSSR = datosIniciales.error;
    }
  } catch (err) {
    errorCargaSSR =
      err instanceof Error
        ? err.message
        : "Error temporal al pre-cargar conversaciones en el servidor.";
  }

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div
        className="ocultar-en-movil"
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: 600, margin: 0,
            color: "#1F1C19",
            letterSpacing: "-0.01em",
          }}
        >
          Chats
        </h1>
        <span style={{ fontSize: "0.875rem", color: "#57524C" }}>
          WhatsApp, web, Facebook e Instagram, con la ayuda de Mía.
        </span>
      </div>

      <ConsolaVentasOmnicanal
        negocio={NEGOCIO}
        datosIniciales={datosIniciales?.ok ? datosIniciales.datos : undefined}
        errorInicial={errorCargaSSR}
        vistaInicial={vista || pestana}
        disenoCompacto
        contactosBajoDemanda
        recargasLigeras
        urlTablero="/api/omnicanal/tablero"
      />
    </div>
  );
}
