import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TarjetaDedicatoriaDigitalInteractiva } from "@eco/comercio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ejemplo de Tarjeta Virtual con Música y Letra — Tinkay Flores y Eventos",
  description:
    "Conoce la tarjeta virtual interactiva 3D de Tinkay: portada personalizada «Para:», dedicatoria, canción de fondo y letra sincronizada.",
  openGraph: {
    title: "Ejemplo de Tarjeta Virtual con Música y Letra — Tinkay",
    description:
      "Toca para abrir el díptico interactivo y escuchar cómo luce tu tarjeta virtual con «Para:», audio y lyric.",
  },
};

export default function TarjetaEjemploVirtualPage() {
  return (
    <TarjetaDedicatoriaDigitalInteractiva
      token="demo-virtual"
      datosIniciales={{
        ordenId: "demo-virtual",
        codigo: "EJEMPLO-VIRTUAL",
        negocio: "tinkay",
        destinatario: "Alguien muy especial",
        remitente: "Con todo mi cariño",
        dedicatoria:
          "Cada detalle lleva una canción y un mensaje pensado especialmente para ti.\n\nGracias por iluminar mis días con tu sonrisa.",
        tipo: "DIPTICO",
        diseno: {
          mostrarFirma: true,
        },
        musicaUrl: "https://www.youtube.com/watch?v=cNGjD0VG4R8",
        musicaTitulo: "Ed Sheeran — Perfect",
        lyrics: [
          { tiempo: 2, texto: "I found a love for me" },
          { tiempo: 15, texto: "Darling, just dive right in" },
          { tiempo: 18, texto: "And follow my lead" },
          { tiempo: 22, texto: "Well, I found a girl, beautiful and sweet" },
          { tiempo: 30, texto: "I never knew you were the someone waiting for me" },
          { tiempo: 37, texto: "'Cause we were just kids when we fell in love" },
          { tiempo: 42, texto: "Not knowing what it was" },
          { tiempo: 45, texto: "I will not give you up this time" },
          { tiempo: 53, texto: "But darling, just kiss me slow, your heart is all I own" },
          { tiempo: 61, texto: "And in your eyes you're holding mine" },
          { tiempo: 67, texto: "Baby, I'm dancing in the dark with you between my arms" },
          { tiempo: 78, texto: "Barefoot on the grass, listening to our favorite song" },
          { tiempo: 86, texto: "When you said you looked a mess, I whispered underneath my breath" },
          { tiempo: 93, texto: "But you heard it, darling, you look perfect tonight" },
          { tiempo: 106, texto: "Well, I found a woman, stronger than anyone I know" },
          { tiempo: 114, texto: "She shares my dreams, I hope that someday I'll share her home" },
          { tiempo: 121, texto: "I found a love, to carry more than just my secrets" },
          { tiempo: 130, texto: "To carry love, to carry children of our own" },
          { tiempo: 135, texto: "We are still kids, but we're so in love" },
          { tiempo: 140, texto: "Fighting against all odds" },
          { tiempo: 144, texto: "I know we'll be alright this time" },
          { tiempo: 152, texto: "Darling, just hold my hand" },
          { tiempo: 155, texto: "Be my girl, I'll be your man" },
          { tiempo: 159, texto: "I see my future in your eyes" },
          { tiempo: 166, texto: "Baby, I'm dancing in the dark, with you between my arms" },
          { tiempo: 177, texto: "Barefoot on the grass, listening to our favorite song" },
          { tiempo: 184, texto: "When I saw you in that dress, looking so beautiful" },
          { tiempo: 191, texto: "I don't deserve this, darling, you look perfect tonight" },
        ],
      }}
      accionesInferiores={
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            textAlign: "center",
            maxWidth: "380px",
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
            Nuestra tarjeta virtual interactiva permite incluir portada con «Para:», dedicatoria personalizada, música de fondo y letra sincronizada (los datos se coordinan tras el pago).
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
