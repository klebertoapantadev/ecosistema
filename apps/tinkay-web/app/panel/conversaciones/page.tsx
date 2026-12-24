import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsolaVentasOmnicanal } from "@eco/comercio";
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

  // Cada vista (Chats, Compras, Clientes, Respuestas…) se abre desde el menú lateral con ?vista=.
  const { vista, pestana } = await searchParams;
  // La página ya no espera al tablero en el servidor: se pinta al instante con los chats
  // guardados en el navegador (si son de este mismo usuario) y la consola los actualiza
  // con /api/omnicanal/tablero en segundo plano.
  const usuarioActualId = (ctx.perfil as { usu_id?: string } | null)?.usu_id;

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <ConsolaVentasOmnicanal
        negocio={NEGOCIO}
        usuarioActualId={usuarioActualId}
        vistaInicial={vista || pestana}
        disenoCompacto
        vistasEnMenuLateral
        contactosBajoDemanda
        recargasLigeras
        urlTablero="/api/omnicanal/tablero"
        urlMensajes="/api/omnicanal/mensajes"
      />
    </div>
  );
}
