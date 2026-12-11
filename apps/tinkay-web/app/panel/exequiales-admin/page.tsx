import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsolaAdminExequiales, obtenerTableroEntregasAction } from "@eco/comercio";
import { obtenerContextoAccesoTinkay } from "../acceso-tinkay";

export const metadata: Metadata = {
  title: "Administrar Exequiales — Tinkay Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

export default async function PaginaAdminExequialesTinkay({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  const ctx = await obtenerContextoAccesoTinkay();
  if (!ctx.clavesAutorizadas.has("admin_exequiales")) {
    redirect("/panel");
  }

  const { vista } = await searchParams;

  let res: Awaited<ReturnType<typeof obtenerTableroEntregasAction>> | null = null;
  try {
    res = await obtenerTableroEntregasAction(NEGOCIO);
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
      <div>
        <h1 style={{ fontSize: "1.12rem", fontWeight: 600, margin: "0 0 4px 0", color: "#1F1C19" }}>
          Administrar Exequiales e Informes
        </h1>
        <p style={{ margin: 0, fontSize: "0.8rem", color: "#6E6861", lineHeight: 1.5 }}>
          Filtra órdenes por fecha, completa datos faltantes, descarga o reemplaza imágenes y confirma
          órdenes enviando el informe PDF por correo a Tinkay.
        </p>
      </div>

      <ConsolaAdminExequiales
        negocio={NEGOCIO}
        datosIniciales={res?.ok ? res.datos : null}
        vistaInicial={vista}
      />
    </div>
  );
}
