import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  obtenerChatCompartidoPublicoAction,
  VistaChatCompartidoPublico,
} from "@eco/comercio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chat Compartido — Tinkay Floristería",
  description: "Vista de solo lectura de una conversación compartida.",
  robots: { index: false, follow: false },
};

export default async function PaginaChatCompartidoTinkay({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const res = await obtenerChatCompartidoPublicoAction(token);

  if (!res.ok) {
    return (
      <main
        style={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#FAF8F5",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            padding: "28px",
            borderRadius: "16px",
            background: "#FFFFFF",
            border: "1px solid #E7E5E4",
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: "0 0 8px", fontSize: "1.2rem", color: "#1C1917" }}>
            Enlace de chat no disponible
          </h1>
          <p style={{ margin: "0 0 20px", fontSize: "0.9rem", color: "#57534E", lineHeight: 1.5 }}>
            {res.error || "El enlace puede haber expirado o sido revocado por el equipo."}
          </p>
          <Link
            href="/"
            style={{
              display: "inline-block",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "#2D4734",
              color: "#FFFFFF",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "0.86rem",
            }}
          >
            Ir a Tinkay
          </Link>
        </div>
      </main>
    );
  }

  return <VistaChatCompartidoPublico datos={res.datos} />;
}
