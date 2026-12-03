"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  despacharEventoAnaliticaNavegador,
  detectarOrigenTraficoNavegador,
  marcarLlegadaWhatsappEnSesion,
  registrarRedireccionWhatsappNavegador,
  yaRegistroLlegadaWhatsappEnSesion,
} from "../analitica-ecommerce";

export interface PropsProveedorAnaliticaEcommerce {
  negocio: string;
}

const PREFIJOS_EXCLUIDOS = ["/panel", "/tv-taller", "/api", "/auth"];

function esRutaPublicaRastreable(ruta: string): boolean {
  const limpia = (ruta || "/").toLowerCase();
  return !PREFIJOS_EXCLUIDOS.some(
    (prefijo) => limpia === prefijo || limpia.startsWith(`${prefijo}/`)
  );
}

/**
 * Registra navegación de usuarios en el e-commerce (`PAGE_VIEW`) y llegadas desde WhatsApp
 * (`LLEGADA_WHATSAPP`) sin afectar el rendimiento ni mezclar visitas internas del `/panel`.
 */
export function ProveedorAnaliticaEcommerce({
  negocio,
}: PropsProveedorAnaliticaEcommerce) {
  const pathname = usePathname() || "/";
  const ultimaRutaRegistrada = useRef<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!esRutaPublicaRastreable(pathname)) return;

    const claveVista = `${pathname}${window.location.search || ""}`;
    if (ultimaRutaRegistrada.current === claveVista) return;
    ultimaRutaRegistrada.current = claveVista;

    const ctxOrigen = detectarOrigenTraficoNavegador();

    // 1. Registrar llegada desde WhatsApp una vez por sesión / wref
    if (ctxOrigen.esLlegadaWhatsapp && !yaRegistroLlegadaWhatsappEnSesion(ctxOrigen.wref)) {
      marcarLlegadaWhatsappEnSesion(ctxOrigen.wref);
      despacharEventoAnaliticaNavegador({
        negocio,
        tipoEvento: "LLEGADA_WHATSAPP",
        ruta: pathname,
        origen: "WHATSAPP",
        wref: ctxOrigen.wref,
        utmSource: ctxOrigen.utmSource,
        utmMedium: ctxOrigen.utmMedium,
        utmCampaign: ctxOrigen.utmCampaign,
        detalle: {
          urlCompleta: claveVista.slice(0, 400),
          ubicacion: ctxOrigen.wref ? "Enlace WhatsApp (wref)" : "Enlace / Referrer WhatsApp",
        },
      });
    }

    // 2. Registrar vista de página de navegación en tienda
    despacharEventoAnaliticaNavegador({
      negocio,
      tipoEvento: "PAGE_VIEW",
      ruta: pathname,
      origen: ctxOrigen.origen,
      wref: ctxOrigen.wref,
      utmSource: ctxOrigen.utmSource,
      utmMedium: ctxOrigen.utmMedium,
      utmCampaign: ctxOrigen.utmCampaign,
    });
  }, [negocio, pathname]);

  // Capturar cualquier enlace directo <a href="https://wa.me/..."> o api.whatsapp.com en el e-commerce
  useEffect(() => {
    if (typeof window === "undefined") return;
    const alHacerClick = (ev: MouseEvent) => {
      if (!esRutaPublicaRastreable(window.location.pathname)) return;
      const objetivo = ev.target as HTMLElement | null;
      const enlace = objetivo?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!enlace) return;
      const href = (enlace.getAttribute("href") || "").trim();
      const hrefLower = href.toLowerCase();
      if (
        !hrefLower.includes("wa.me/") &&
        !hrefLower.includes("api.whatsapp.com") &&
        !hrefLower.includes("whatsapp.com/send")
      ) {
        return;
      }
      const etiqueta =
        enlace.getAttribute("aria-label") ||
        enlace.getAttribute("title") ||
        (enlace.textContent || "").trim().slice(0, 80) ||
        "Enlace WhatsApp";
      registrarRedireccionWhatsappNavegador({
        negocio,
        ubicacion: etiqueta,
        urlDestino: href,
      });
    };

    document.addEventListener("click", alHacerClick, false);
    return () => {
      document.removeEventListener("click", alHacerClick, false);
    };
  }, [negocio]);

  return null;
}
