import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import {
  ProveedorAnaliticaEcommerce,
  ProveedorMarketingMeta,
  obtenerConfiguracionMarketingPublicaAction,
} from "@eco/comercio";
import "./globals.css";

// Fuentes locales dentro del repo (evita fallos de descarga de Google Fonts en Vercel)
const fraunces = localFont({
  src: [
    {
      path: "./fuentes/fraunces-variable-latin.woff2",
      weight: "500 600",
      style: "normal",
    },
    {
      path: "./fuentes/fraunces-italic-variable-latin.woff2",
      weight: "500 600",
      style: "italic",
    },
  ],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = localFont({
  src: "./fuentes/inter-variable-latin.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-inter",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#1B2E22",
};

export async function generateMetadata(): Promise<Metadata> {
  const mkm = await obtenerConfiguracionMarketingPublicaAction("tinkay").catch(() => null);
  return {
    metadataBase: new URL(
      (process.env.NEXT_PUBLIC_SITE_URL || "https://www.tinkay.net").replace(/\/+$/, "")
    ),
    title: "tinkay — Flores y Eventos",
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: "Tinkay",
    },
    icons: {
      icon: "/icons/tinkay-icon-192.png",
      apple: "/icons/tinkay-apple-touch-icon.png",
    },
    ...(mkm?.dominioVerificacion
      ? {
          other: {
            "facebook-domain-verification": mkm.dominioVerificacion,
          },
        }
      : {}),
    // Verificación de Google Search Console y Bing Webmaster Tools (códigos en variables de entorno).
    ...(process.env.GOOGLE_SITE_VERIFICATION || process.env.BING_SITE_VERIFICATION
      ? {
          verification: {
            ...(process.env.GOOGLE_SITE_VERIFICATION
              ? { google: process.env.GOOGLE_SITE_VERIFICATION }
              : {}),
            ...(process.env.BING_SITE_VERIFICATION
              ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } }
              : {}),
          },
        }
      : {}),
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-EC" className={`${fraunces.variable} ${inter.variable}`} suppressHydrationWarning>
      <body>
        <ProveedorMarketingMeta negocio="tinkay" />
        <ProveedorAnaliticaEcommerce negocio="tinkay" />
        {children}
      </body>
    </html>
  );
}
