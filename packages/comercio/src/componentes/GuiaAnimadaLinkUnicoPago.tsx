"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, CreditCard, ExternalLink, MousePointerClick, ShieldCheck } from "lucide-react";

export interface PropsGuiaAnimadaLinkUnicoPago {
  /** Monto exacto a pagar en USD (si se omite, muestra ejemplo "$25.00") */
  montoUsd?: number | null;
  /** URL del link único editable de PagoPlux */
  urlLinkUnico: string;
  /** Nombre comercial mostrado en la cabecera del link (por defecto Tinkay Flores & Eventos) */
  nombreComercio?: string;
  /** Oculta el botón de abrir enlace (útil en vista previa de configuración) */
  soloVistaPrevia?: boolean;
  /** Texto auxiliar debajo del link */
  notaValidacion?: string;
}

/**
 * Guía visual animada del Link Único de Pago con Tarjeta (PagoPlux QR-Mod):
 * muestra paso a paso en bucle que el monto total debe ingresarse en
 * "Valor con impuestos" (dejando "Valor sin impuestos" en $0.00), pulsar Aceptar
 * y subir el comprobante de pago.
 */
export function GuiaAnimadaLinkUnicoPago({
  montoUsd,
  urlLinkUnico,
  nombreComercio = "Tinkay Flores & Eventos",
  soloVistaPrevia = false,
  notaValidacion = "Al completar tu pago, adjunta (sube) tu comprobante aquí abajo. Procederemos con tu orden una vez validemos el pago.",
}: PropsGuiaAnimadaLinkUnicoPago) {
  const tieneMonto = typeof montoUsd === "number" && Number.isFinite(montoUsd) && montoUsd > 0;
  const montoFormateado = tieneMonto ? montoUsd!.toFixed(2) : "25.00";
  const [fase, setFase] = useState<0 | 1 | 2 | 3>(0);
  const [copiado, setCopiado] = useState<"monto" | "link" | null>(null);

  // Ciclo suave de 4 pasos: 0 = enfoca "Valor con impuestos", 1 = escribe monto, 2 = muestra $0.00 sin impuestos, 3 = pulsa "Aceptar"
  useEffect(() => {
    const id = window.setInterval(() => {
      setFase((prev) => ((prev + 1) % 4) as 0 | 1 | 2 | 3);
    }, 1700);
    return () => window.clearInterval(id);
  }, []);

  const copiar = async (clave: "monto" | "link", valor: string) => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(clave);
      setTimeout(() => setCopiado((prev) => (prev === clave ? null : prev)), 2000);
    } catch {
      // Sin acceso al portapapeles
    }
  };

  const valorMostradoConImp = fase === 0 ? "0.00" : montoFormateado;
  const enfocadoConImp = fase === 0 || fase === 1;
  const enfocadoAceptar = fase === 3;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        padding: "14px",
        borderRadius: "14px",
        background: "linear-gradient(180deg, #F6FAFC 0%, #FFFFFF 100%)",
        border: "1.5px solid #B6DCEB",
      }}
    >
      <style>{`
        @keyframes ecoPulsoCampoPlux {
          0%, 100% { box-shadow: 0 0 0 0 rgba(11, 148, 211, 0.34); }
          50% { box-shadow: 0 0 0 7px rgba(11, 148, 211, 0.08); }
        }
        @keyframes ecoCursorPlux {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(-3px, -3px) scale(0.92); }
        }
        @media (prefers-reduced-motion: reduce) {
          .eco-plux-anim-campo,
          .eco-plux-anim-cursor {
            animation: none !important;
          }
        }
      `}</style>

      {/* Cabecera con monto exacto a ingresar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          flexWrap: "wrap",
          padding: "10px 12px",
          borderRadius: "10px",
          background: "#E8F6FC",
          border: "1px solid #9AD3EA",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <span
            style={{
              fontSize: "0.69rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              color: "#0369A1",
            }}
          >
            Valor a ingresar en &quot;Valor con impuestos&quot;
          </span>
          <strong style={{ fontSize: "1.22rem", color: "#0C4A6E", lineHeight: 1.15 }}>
            ${montoFormateado} USD
          </strong>
        </div>

        <button
          type="button"
          onClick={() => void copiar("monto", montoFormateado)}
          title="Copiar valor exacto para pegarlo en PagoPlux"
          aria-label="Copiar monto"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "7px 11px",
            borderRadius: "9px",
            border: "1px solid #0B94D3",
            background: copiado === "monto" ? "#0B94D3" : "#FFFFFF",
            color: copiado === "monto" ? "#FFFFFF" : "#0369A1",
            fontSize: "0.76rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          {copiado === "monto" ? <Check size={14} /> : <Copy size={14} />}
          <span>{copiado === "monto" ? "Monto copiado" : "Copiar monto"}</span>
        </button>
      </div>

      {/* Maqueta animada fiel de la pantalla de PagoPlux */}
      <div
        aria-label="Guía animada: ingresa el monto en Valor con impuestos y pulsa Aceptar"
        style={{
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
          borderRadius: "14px",
          padding: "14px 16px",
          boxShadow: "0 6px 20px rgba(15, 23, 42, 0.06)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "10px",
        }}
      >
        {/* Encabezado comercio */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              width: "26px",
              height: "26px",
              borderRadius: "999px",
              background: "#0B5C7A",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.75rem",
              fontWeight: 800,
            }}
          >
            T
          </div>
          <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1E293B" }}>
            {nombreComercio}
          </span>
        </div>

        <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#0097C4", textAlign: "center" }}>
          Ingrese el monto correspondiente
        </div>

        {/* Campo 1: Valor con impuestos (RESALTADO Y ANIMADO) */}
        <div style={{ width: "100%", maxWidth: "290px", position: "relative" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "4px",
            }}
          >
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#0C4A6E" }}>
              Valor con impuestos
            </span>
            <span
              style={{
                fontSize: "0.64rem",
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: "999px",
                background: "#0B94D3",
                color: "#FFFFFF",
              }}
            >
              1. Ingresa aquí
            </span>
          </div>
          <div
            className={enfocadoConImp ? "eco-plux-anim-campo" : undefined}
            style={{
              position: "relative",
              padding: "10px 14px",
              borderRadius: "10px",
              background: enfocadoConImp ? "#DFF3FB" : "#EBF7FC",
              border: enfocadoConImp ? "2px solid #0B94D3" : "1.5px solid #5CC0DE",
              textAlign: "center",
              fontSize: "1.18rem",
              fontWeight: 800,
              color: "#0F172A",
              transition: "all 0.25s ease",
              animation: enfocadoConImp ? "ecoPulsoCampoPlux 1.5s infinite" : "none",
            }}
          >
            <span style={{ fontSize: "0.86rem", verticalAlign: "top", marginRight: "3px" }}>$</span>
            <span>{valorMostradoConImp}</span>
            {enfocadoConImp && (
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: "2px",
                  height: "18px",
                  background: "#0B94D3",
                  marginLeft: "2px",
                  verticalAlign: "middle",
                }}
              />
            )}
            {enfocadoConImp && (
              <span
                className="eco-plux-anim-cursor"
                aria-hidden="true"
                style={{
                  position: "absolute",
                  right: "10px",
                  bottom: "-10px",
                  width: "24px",
                  height: "24px",
                  borderRadius: "999px",
                  background: "#0C4A6E",
                  color: "#FFFFFF",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 3px 8px rgba(12, 74, 110, 0.35)",
                  animation: "ecoCursorPlux 1.2s ease-in-out infinite",
                }}
              >
                <MousePointerClick size={13} />
              </span>
            )}
          </div>
        </div>

        {/* Campo 2: Valor sin impuestos (EN $0.00) */}
        <div style={{ width: "100%", maxWidth: "290px", opacity: fase === 2 ? 1 : 0.78 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "4px",
            }}
          >
            <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#64748B" }}>
              Valor sin impuestos
            </span>
            <span
              style={{
                fontSize: "0.63rem",
                fontWeight: 700,
                padding: "1px 6px",
                borderRadius: "999px",
                background: "#F1F5F9",
                color: "#475569",
                border: "1px solid #CBD5E1",
              }}
            >
              Dejar en $0.00
            </span>
          </div>
          <div
            style={{
              padding: "8px 12px",
              borderRadius: "10px",
              background: "#F1F8FB",
              border: "1px solid #BCE2EE",
              textAlign: "center",
              fontSize: "1rem",
              fontWeight: 700,
              color: "#64748B",
            }}
          >
            <span style={{ fontSize: "0.78rem", verticalAlign: "top", marginRight: "3px" }}>$</span>
            0.00
          </div>
        </div>

        {/* Botón Aceptar simulado */}
        <div style={{ width: "100%", maxWidth: "290px", position: "relative", marginTop: "2px" }}>
          <div
            style={{
              padding: "9px 14px",
              borderRadius: "8px",
              background: enfocadoAceptar ? "#0284C7" : "#0B94D3",
              color: "#FFFFFF",
              textAlign: "center",
              fontSize: "0.84rem",
              fontWeight: 800,
              boxShadow: enfocadoAceptar
                ? "0 0 0 5px rgba(11, 148, 211, 0.28)"
                : "0 2px 6px rgba(11, 148, 211, 0.2)",
              transform: enfocadoAceptar ? "scale(0.985)" : "scale(1)",
              transition: "all 0.25s ease",
            }}
          >
            2. Aceptar · Ingresar tarjeta
          </div>
        </div>

        <span style={{ fontSize: "0.66rem", color: "#64748B" }}>
          powered by <strong style={{ color: "#0B94D3" }}>pagoplux</strong>
        </span>
      </div>

      {/* Botón real para abrir el link único de pago */}
      {!soloVistaPrevia && (
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <a
            href={urlLinkUnico}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir enlace seguro de pago con tarjeta PagoPlux"
            aria-label="Ir a pagar con tarjeta"
            style={{
              flex: "1 1 200px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "12px 16px",
              borderRadius: "11px",
              background: "#0B94D3",
              color: "#FFFFFF",
              textDecoration: "none",
              fontWeight: 800,
              fontSize: "0.88rem",
              boxShadow: "0 4px 12px rgba(11, 148, 211, 0.25)",
            }}
          >
            <CreditCard size={17} />
            <span>Pagar ${montoFormateado} con Tarjeta</span>
            <ExternalLink size={15} />
          </a>

          <button
            type="button"
            onClick={() => void copiar("link", urlLinkUnico)}
            title="Copiar enlace de pago"
            aria-label="Copiar link"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "5px",
              padding: "10px 12px",
              borderRadius: "11px",
              border: "1px solid #CBD5E1",
              background: "#FFFFFF",
              color: "#334155",
              fontWeight: 700,
              fontSize: "0.78rem",
              cursor: "pointer",
            }}
          >
            {copiado === "link" ? <Check size={14} color="#16A34A" /> : <Copy size={14} />}
            <span>{copiado === "link" ? "Copiado" : "Link"}</span>
          </button>
        </div>
      )}

      {/* Aviso de comprobante y validación */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "7px",
          padding: "9px 11px",
          borderRadius: "9px",
          background: "#F0FDF4",
          border: "1px solid #BBF7D0",
          color: "#166534",
          fontSize: "0.76rem",
          lineHeight: 1.45,
        }}
      >
        <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: "2px" }} />
        <span>{notaValidacion}</span>
      </div>
    </div>
  );
}
