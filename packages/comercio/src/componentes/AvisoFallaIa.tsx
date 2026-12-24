"use client";

// Aviso fijo en el panel cuando la IA deja de funcionar (sin créditos, clave inválida,
// servicio caído…). Dice qué pasó, qué afecta, qué hacer y permite probar de nuevo.

import React, { useCallback, useEffect, useState } from "react";
import { AlertOctagon, CheckCircle2, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { obtenerEstadoIaAction, probarConexionIaAction } from "../acciones-estado-ia";
import type { EstadoIaRegistrado } from "../estado-ia";

export interface PropsAvisoFallaIa {
  negocio: string;
  /** Los administradores ven el enlace para resolverlo (ej. recargar créditos). */
  esAdmin?: boolean;
}

/** Evento para que otras pantallas pidan revisar el estado de la IA al instante. */
export const EVENTO_ESTADO_IA = "eco:estado-ia-cambio";
/** Evento que se emite cuando «Probar de nuevo» confirma que la IA volvió a funcionar. */
export const EVENTO_IA_FUNCIONA = "eco:ia-funciona";

const ORIGENES: Record<string, string> = {
  whatsapp: "Carolina (WhatsApp)",
  inventario_fotos: "conteo por fotos",
  prueba_conexion: "prueba de conexión",
};

function haceCuanto(iso?: string | null): string {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(min) || min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return `hace ${h} h`;
}

function horaCorta(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function AvisoFallaIa({ negocio, esAdmin = false }: PropsAvisoFallaIa) {
  const negNorm = negocio.trim().toLowerCase();
  const [estado, setEstado] = useState<EstadoIaRegistrado | null>(null);
  const [activa, setActiva] = useState(false);
  const [probando, setProbando] = useState(false);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);
  const [mensajePrueba, setMensajePrueba] = useState<string | null>(null);
  const [verDetalle, setVerDetalle] = useState(false);
  const [ocultaClave, setOcultaClave] = useState<string | null>(null);

  const claveFalla = estado ? `${estado.tipo}-${estado.primeraVez ?? ""}` : "";

  const consultar = useCallback(async () => {
    try {
      const res = await obtenerEstadoIaAction(negNorm);
      if (!res.ok) return;
      setActiva(res.activa);
      setEstado(res.estado);
    } catch {
      // Nunca interrumpir el panel por el aviso
    }
  }, [negNorm]);

  useEffect(() => {
    try {
      setOcultaClave(window.sessionStorage.getItem(`eco_falla_ia_oculta_${negNorm}`));
    } catch {
      // Ignorar
    }
    void consultar();
    const intervalo = window.setInterval(() => void consultar(), 3 * 60 * 1000);
    const alEnfocar = () => void consultar();
    window.addEventListener("focus", alEnfocar);
    window.addEventListener(EVENTO_ESTADO_IA, alEnfocar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener("focus", alEnfocar);
      window.removeEventListener(EVENTO_ESTADO_IA, alEnfocar);
    };
  }, [consultar, negNorm]);

  const probarDeNuevo = async () => {
    setProbando(true);
    setMensajePrueba(null);
    const res = await probarConexionIaAction(negNorm);
    setProbando(false);
    if (!res.ok) {
      setMensajePrueba(res.error);
      return;
    }
    if (res.funciona) {
      setActiva(false);
      setMensajeOk(`La IA volvió a funcionar (respondió en ${Math.max(1, Math.round(res.ms / 1000))} s).`);
      window.dispatchEvent(new Event(EVENTO_IA_FUNCIONA));
      window.setTimeout(() => setMensajeOk(null), 12000);
      return;
    }
    setMensajePrueba(`Sigue sin funcionar: ${res.falla.titulo}.`);
    void consultar();
  };

  const ocultar = () => {
    setOcultaClave(claveFalla);
    try {
      window.sessionStorage.setItem(`eco_falla_ia_oculta_${negNorm}`, claveFalla);
    } catch {
      // Ignorar
    }
  };

  if (mensajeOk) {
    return (
      <div
        role="status"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          margin: "0 0 12px",
          padding: "10px 14px",
          borderRadius: "12px",
          background: "#F0FDF4",
          border: "1px solid #86EFAC",
          color: "#166534",
          fontSize: "0.88rem",
          fontWeight: 600,
        }}
      >
        <CheckCircle2 size={18} />
        <span>{mensajeOk}</span>
      </div>
    );
  }

  if (!activa || !estado || ocultaClave === claveFalla) return null;

  const origenes = (estado.origenes && estado.origenes.length > 0 ? estado.origenes : [estado.origen ?? ""])
    .filter(Boolean)
    .map((o) => ORIGENES[o] ?? o);
  const enlaceExterno = estado.enlace && /^https?:\/\//.test(estado.enlace);

  const estiloBoton: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    minHeight: "40px",
    padding: "8px 14px",
    borderRadius: "10px",
    fontSize: "0.86rem",
    fontWeight: 700,
    cursor: "pointer",
    textDecoration: "none",
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        margin: "0 0 14px",
        padding: "14px 16px",
        borderRadius: "14px",
        background: "#FEF2F2",
        border: "2px solid #F87171",
        color: "#7F1D1D",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        boxShadow: "0 4px 14px rgba(220, 38, 38, 0.12)",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", minWidth: 0 }}>
          <AlertOctagon size={24} style={{ flexShrink: 0, color: "#DC2626", marginTop: "1px" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
            <strong style={{ fontSize: "1rem", lineHeight: 1.3 }}>
              La IA no está funcionando: {estado.titulo}
            </strong>
            <span style={{ fontSize: "0.8rem", color: "#991B1B" }}>
              Desde las {horaCorta(estado.primeraVez)} · {estado.ocurrencias ?? 1}{" "}
              {(estado.ocurrencias ?? 1) === 1 ? "falla" : "fallas"} · última {haceCuanto(estado.ultimaVez)}
              {origenes.length > 0 ? ` · en ${origenes.join(", ")}` : ""}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={ocultar}
          aria-label="Ocultar aviso por ahora"
          title="Ocultar por ahora (vuelve a aparecer si hay una falla nueva)"
          style={{ background: "transparent", border: "none", color: "#991B1B", cursor: "pointer", padding: "4px" }}
        >
          <X size={18} />
        </button>
      </div>

      {estado.mientrasTanto && (
        <div style={{ fontSize: "0.88rem", lineHeight: 1.45 }}>
          <strong>Mientras tanto:</strong> {estado.mientrasTanto}
        </div>
      )}
      <div style={{ fontSize: "0.88rem", lineHeight: 1.45 }}>
        <strong>{esAdmin ? "Qué hacer:" : "Avisa al administrador:"}</strong> {estado.queHacer}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", marginTop: "2px" }}>
        {esAdmin && estado.enlace && (
          <a
            href={estado.enlace}
            target={enlaceExterno ? "_blank" : undefined}
            rel={enlaceExterno ? "noopener noreferrer" : undefined}
            style={{ ...estiloBoton, background: "#DC2626", color: "#FFFFFF", border: "1px solid #DC2626" }}
          >
            {estado.enlaceTexto || "Resolver"}
            {enlaceExterno && <ExternalLink size={15} />}
          </a>
        )}
        <button
          type="button"
          onClick={() => void probarDeNuevo()}
          disabled={probando}
          style={{
            ...estiloBoton,
            background: "#FFFFFF",
            color: "#991B1B",
            border: "1px solid #FCA5A5",
            opacity: probando ? 0.7 : 1,
          }}
        >
          {probando ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
          {probando ? "Probando la IA…" : "Probar de nuevo"}
        </button>
        <button
          type="button"
          onClick={() => setVerDetalle((v) => !v)}
          style={{
            background: "transparent",
            border: "none",
            color: "#991B1B",
            fontSize: "0.8rem",
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          {verDetalle ? "Ocultar detalle técnico" : "Ver detalle técnico"}
        </button>
        {mensajePrueba && (
          <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#991B1B" }}>{mensajePrueba}</span>
        )}
      </div>

      {verDetalle && estado.detalle && (
        <code
          style={{
            display: "block",
            fontSize: "0.74rem",
            background: "#FFFFFF",
            border: "1px solid #FECACA",
            borderRadius: "8px",
            padding: "8px 10px",
            color: "#7F1D1D",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {estado.detalle}
        </code>
      )}
    </div>
  );
}
