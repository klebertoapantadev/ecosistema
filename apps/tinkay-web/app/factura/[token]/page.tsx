import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FormularioFacturacionCliente, obtenerFormularioFacturacionAction } from "@eco/comercio";

export const dynamic = "force-dynamic";

interface PropsPage {
  params: Promise<{ token: string }>;
}

export const metadata: Metadata = {
  title: "Datos para su factura — Tinkay Floristería",
  description: "Complete sus datos para emitir la factura electrónica de su pedido.",
  robots: { index: false, follow: false },
};

export default async function FacturaClientePage({ params }: PropsPage) {
  const { token } = await params;
  const res = await obtenerFormularioFacturacionAction(token);

  if (!res.ok) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#FAF6EE",
          color: "#221E1B",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          textAlign: "center",
          fontFamily: "'Inter', system-ui, sans-serif",
        }}
      >
        <span aria-hidden="true" style={{ fontSize: "2.6rem", marginBottom: "10px" }}>
          🔒
        </span>
        <h1 style={{ fontSize: "1.3rem", margin: "0 0 8px", color: "#2D4734" }}>Enlace no válido</h1>
        <p style={{ color: "#57524C", maxWidth: "420px", fontSize: "0.92rem", margin: "0 0 18px", lineHeight: 1.5 }}>
          {res.error} Pida un enlace nuevo por WhatsApp.
        </p>
        <Link
          href="/"
          style={{
            padding: "10px 20px",
            borderRadius: "999px",
            background: "#2D4734",
            color: "#FFFFFF",
            textDecoration: "none",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          Ir a Tinkay
        </Link>
      </main>
    );
  }

  return <FormularioFacturacionCliente token={token} formulario={res.formulario} />;
}
