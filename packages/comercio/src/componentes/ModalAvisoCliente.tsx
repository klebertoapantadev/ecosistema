"use client";

// Ventana ÚNICA para todo mensaje que el equipo puede enviarle al cliente desde el panel
// («¿Le avisamos al cliente?» / «¿Le preguntamos al cliente?»). Mismo formato en todas partes:
// 📣 + título + explicación, mensaje editable, «+ Opciones» (📤 Enviar al cliente ·
// ▶ Enviar y reiniciar IA) y «No avisar» como botón principal visible.
// Reglas en .claude/skills/avisos-al-cliente/SKILL.md. Estilos en línea (AGENTS.md regla 17).

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import {
  actualizarConversacionOmnicanalAction,
  enviarMensajeAsesorOmnicanalAction,
} from "../acciones-omnicanal";
import type { EstadoAtencionOmnicanal } from "../omnicanal";

export type TipoAvisoCliente = "AVISO" | "PREGUNTA";

/**
 * Envía el texto al cliente como mensaje del asesor. Si Carolina (IA) estaba activa —o se pidió
 * reiniciarla— la deja activa después del envío.
 */
export async function enviarAvisoClienteOmnicanal(params: {
  negocio: string;
  conversacionId: string;
  texto: string;
  estadoAtencionActual?: EstadoAtencionOmnicanal | string | null;
  reiniciarIa?: boolean;
}): Promise<
  | { ok: true; estadoFinal: EstadoAtencionOmnicanal | null; mensaje: string }
  | { ok: false; error: string }
> {
  const texto = params.texto.trim();
  if (!texto) return { ok: false, error: "El mensaje está vacío." };
  const estabaIaActiva = params.estadoAtencionActual === "BOT_ACTIVO";
  const dejarIaActiva = estabaIaActiva || Boolean(params.reiniciarIa);
  const res = await enviarMensajeAsesorOmnicanalAction({
    negocio: params.negocio,
    conversacionId: params.conversacionId,
    contenido: texto,
  });
  if (!res.ok) return { ok: false, error: res.error };
  let estadoFinal = (res.estadoAtencion ?? null) as EstadoAtencionOmnicanal | null;
  if (dejarIaActiva && res.estadoAtencion !== "BOT_ACTIVO") {
    const resIa = await actualizarConversacionOmnicanalAction({
      negocio: params.negocio,
      conversacionId: params.conversacionId,
      nuevoEstado: "BOT_ACTIVO",
    }).catch(() => null);
    if (resIa?.ok) estadoFinal = "BOT_ACTIVO";
  }
  return {
    ok: true,
    estadoFinal,
    mensaje:
      params.reiniciarIa && !estabaIaActiva
        ? "▶ Mensaje enviado y Carolina (IA) reanudada."
        : "📣 Aviso enviado al cliente.",
  };
}

export interface PropsModalAvisoCliente {
  abierto: boolean;
  tipo?: TipoAvisoCliente;
  /** Título; por defecto «¿Le avisamos al cliente?» / «¿Le preguntamos al cliente?» */
  titulo?: string;
  /** Explicación bajo el título (por qué se sugiere este mensaje) */
  descripcion: React.ReactNode;
  texto: string;
  onCambiarTexto: (texto: string) => void;
  enviando: boolean;
  /** La IA está pausada en el chat: se ofrece «Enviar y reiniciar IA» */
  iaPausada: boolean;
  onEnviar: (opciones?: { reiniciarIa?: boolean }) => void;
  /** Cerrar sin enviar */
  onNoAvisar: () => void;
  zIndex?: number;
}

export function ModalAvisoCliente({
  abierto,
  tipo = "AVISO",
  titulo,
  descripcion,
  texto,
  onCambiarTexto,
  enviando,
  iaPausada,
  onEnviar,
  onNoAvisar,
  zIndex = 10000,
}: PropsModalAvisoCliente) {
  const [opcionesAbiertas, setOpcionesAbiertas] = useState<boolean>(false);
  useEffect(() => {
    if (!abierto) setOpcionesAbiertas(false);
  }, [abierto]);

  if (!abierto || typeof document === "undefined") return null;

  const esPregunta = tipo === "PREGUNTA";
  const deshabilitado = enviando || !texto.trim();
  const estiloPrincipal = (fondo: string): React.CSSProperties => ({
    padding: "10px 18px",
    borderRadius: "10px",
    border: "none",
    background: fondo,
    color: "#FFFFFF",
    fontWeight: 700,
    fontSize: "0.92rem",
    cursor: enviando ? "wait" : deshabilitado ? "not-allowed" : "pointer",
    opacity: deshabilitado && !enviando ? 0.6 : 1,
  });

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-aviso-cliente"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !enviando) onNoAvisar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex,
        background: "rgba(15, 23, 42, 0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <style>{`@keyframes entradaAvisoCliente{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}@keyframes latidoAvisoCliente{0%,100%{box-shadow:0 0 0 0 rgba(29,78,216,.45)}50%{box-shadow:0 0 0 10px rgba(29,78,216,0)}}`}</style>
      <div
        style={{
          width: "min(520px, 100%)",
          maxHeight: "90vh",
          overflowY: "auto",
          background: "#FFFFFF",
          borderRadius: "16px",
          border: "3px solid #1D4ED8",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.35)",
          padding: "20px 20px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          animation: "entradaAvisoCliente 220ms ease-out, latidoAvisoCliente 1.6s ease-in-out 220ms 3",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span
            aria-hidden="true"
            style={{
              fontSize: "1.9rem",
              width: "52px",
              height: "52px",
              borderRadius: "999px",
              background: "#DBEAFE",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            📣
          </span>
          <div>
            <strong
              id="titulo-aviso-cliente"
              style={{ display: "block", fontSize: "1.08rem", color: "#1E3A8A", lineHeight: 1.3 }}
            >
              {titulo || (esPregunta ? "¿Le preguntamos al cliente?" : "¿Le avisamos al cliente?")}
            </strong>
            <span style={{ fontSize: "0.84rem", color: "#475569" }}>{descripcion}</span>
          </div>
        </div>

        <textarea
          value={texto}
          autoFocus
          onChange={(e) => onCambiarTexto(e.target.value)}
          rows={5}
          style={{
            width: "100%",
            boxSizing: "border-box",
            fontSize: "0.95rem",
            lineHeight: 1.45,
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1.5px solid #93C5FD",
            background: "#F8FAFF",
            resize: "vertical",
          }}
        />

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              gap: "10px",
              justifyContent: "flex-end",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => setOpcionesAbiertas((prev) => !prev)}
              disabled={enviando}
              aria-expanded={opcionesAbiertas}
              title="Mostrar opciones para enviar mensaje al cliente"
              aria-label="Más opciones de envío"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "10px 14px",
                borderRadius: "10px",
                border: opcionesAbiertas ? "1px solid #1E3A8A" : "1px solid #CBD5E1",
                background: opcionesAbiertas ? "#EFF6FF" : "#F8FAFC",
                color: opcionesAbiertas ? "#1E3A8A" : "#334155",
                fontSize: "0.88rem",
                fontWeight: 700,
                cursor: enviando ? "wait" : "pointer",
              }}
            >
              <Plus
                size={15}
                style={{
                  transform: opcionesAbiertas ? "rotate(45deg)" : "none",
                  transition: "transform 150ms ease",
                }}
              />
              <span>Opciones</span>
            </button>

            <button
              type="button"
              onClick={onNoAvisar}
              disabled={enviando}
              title={esPregunta ? "Cerrar sin enviar" : "Cerrar sin avisar al cliente"}
              aria-label={esPregunta ? "Cancelar" : "No avisar"}
              style={{
                padding: "10px 16px",
                borderRadius: "10px",
                border: "none",
                background: "#1F1C19",
                color: "#FFFFFF",
                fontSize: "0.9rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {esPregunta ? "Cancelar" : "No avisar"}
            </button>
          </div>

          {opcionesAbiertas && (
            <div
              style={{
                display: "flex",
                gap: "8px",
                justifyContent: "flex-end",
                flexWrap: "wrap",
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
              }}
            >
              <button
                type="button"
                onClick={() => onEnviar()}
                disabled={deshabilitado}
                title={
                  iaPausada
                    ? "Envía el mensaje; la IA sigue pausada"
                    : "Envía el mensaje; Carolina (IA) sigue activa"
                }
                aria-label="Enviar al cliente"
                style={estiloPrincipal("#1D4ED8")}
              >
                {enviando ? "Enviando…" : esPregunta ? "📤 Enviar pregunta" : "📤 Enviar al cliente"}
              </button>
              {iaPausada && (
                <button
                  type="button"
                  onClick={() => onEnviar({ reiniciarIa: true })}
                  disabled={deshabilitado}
                  title="Envía el mensaje y vuelve a activar a Carolina (IA) en este chat"
                  aria-label="Enviar y reiniciar IA"
                  style={estiloPrincipal("#15803D")}
                >
                  ▶ Enviar y reiniciar IA
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
