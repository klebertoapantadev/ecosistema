import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TarjetaDedicatoriaDigitalInteractiva } from "@eco/comercio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ejemplo de Tarjeta de Condolencias — Tinkay Flores y Eventos",
  description:
    "Así luce nuestra tarjeta preimpresa de condolencias incluida con los arreglos fúnebres y de pésame de Tinkay.",
  openGraph: {
    title: "Ejemplo de Tarjeta de Condolencias — Tinkay",
    description:
      "Tarjeta preimpresa con «Nuestras sentidas condolencias» y tu mensaje de acompañamiento.",
  },
};

export default function TarjetaEjemploCondolenciasPage() {
  return (
    <TarjetaDedicatoriaDigitalInteractiva
      token="demo-condolencias"
      datosIniciales={{
        ordenId: "demo-condolencias",
        codigo: "EJEMPLO-CONDOLENCIAS",
        negocio: "tinkay",
        destinatario: "Familia",
        remitente: "Con respeto y afecto",
        dedicatoria:
          "Acompañamos a su familia en este momento de profundo dolor, deseándoles paz, consuelo y fortaleza.",
        tipo: "CONDOLENCIAS_PLANA",
        diseno: {
          mostrarFirma: true,
        },
      }}
      accionesInferiores={
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            textAlign: "center",
            maxWidth: "420px",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "0.78rem",
              lineHeight: 1.45,
              color: "rgba(228, 228, 231, 0.82)",
            }}
          >
            Nuestros arreglos de condolencias incluyen esta tarjeta preimpresa (16,8 × 11,3 cm) con «Nuestras sentidas condolencias» y tu mensaje personalizado. Podrás editarla en línea hasta momentos antes de coordinar la entrega.
          </p>
          <Link
            href="/?buscar=condolencias"
            style={{
              padding: "9px 18px",
              borderRadius: "999px",
              background: "#F3EFE6",
              color: "#18181B",
              textDecoration: "none",
              fontSize: "0.8rem",
              fontWeight: 700,
            }}
          >
            Ver arreglos de condolencias
          </Link>
        </div>
      }
    />
  );
}
