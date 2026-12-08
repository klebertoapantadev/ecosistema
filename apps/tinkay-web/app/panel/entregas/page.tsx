import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WizardEntregaExequial, obtenerTableroEntregasAction } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Entregas Exequiales — Tinkay Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaConfirmacionEntregasTinkay() {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("confirmacion_entregas")) {
    redirect("/panel");
  }

  let res: Awaited<ReturnType<typeof obtenerTableroEntregasAction>> | null = null;
  try {
    res = await obtenerTableroEntregasAction(NEGOCIO);
  } catch {
    res = null;
  }

  return (
    <div
      style={{
        maxWidth: "560px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <h1 style={{ fontSize: "1.08rem", fontWeight: 700, margin: 0, color: "#1F1C19" }}>
        Entregas Exequiales
      </h1>

      <WizardEntregaExequial
        negocio={NEGOCIO}
        datosIniciales={res?.ok ? res.datos : null}
        modoRolDelivery={
          ctx.rolPrincipal === "DELIVERY" || ctx.rolPrincipal === "DELIVERY_EXTERNO"
            ? ctx.rolPrincipal
            : null
        }
      />
    </div>
  );
}
