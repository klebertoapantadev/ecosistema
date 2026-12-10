import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TarjetaDedicatoriaDigitalInteractiva } from "@eco/comercio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ejemplo de Tarjeta de Dedicatoria — Tinkay Flores y Eventos",
  description:
    "Así luce tu tarjeta impresa y digital interactiva incluida con cada arreglo floral de Tinkay.",
  openGraph: {
    title: "Ejemplo de Tarjeta de Dedicatoria — Tinkay",
    description:
      "Toca para abrir el díptico interactivo y conocer cómo presentamos tu dedicatoria.",
  },
};

export default function TarjetaEjemploDedicatoriaPage() {
  return (
    <TarjetaDedicatoriaDigitalInteractiva
      token="demo-dedicatoria"
      datosIniciales={{
        ordenId: "demo-dedicatoria",
        codigo: "EJEMPLO-DEDICATORIA",
        negocio: "tinkay",
        destinatario: "",
        remitente: "Con todo mi cariño",
        dedicatoria:
          "Cada detalle lleva un mensaje único impreso especialmente para ti.\n\nGracias por iluminar mis días con tu sonrisa.",
        tipo: "DIPTICO",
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
            maxWidth: "360px",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "0.78rem",
              lineHeight: 1.45,
              color: "rgba(226, 232, 240, 0.82)",
            }}
          >
            Tu arreglo incluye esta tarjeta impresa en el interior (11,3 × 16,8 cm abierta) con el mensaje de tu preferencia. Podrás editarla en línea hasta momentos antes de coordinar la entrega.
          </p>
          <Link
            href="/"
            style={{
              padding: "9px 18px",
              borderRadius: "999px",
              background: "#F5EFE6",
              color: "#1C1917",
              textDecoration: "none",
              fontSize: "0.8rem",
              fontWeight: 700,
            }}
          >
            Volver a Tinkay
          </Link>
        </div>
      }
    />
  );
}
