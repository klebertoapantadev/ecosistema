"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  gestionarEnlaceCompartidoChatAction,
  type EnlaceCompartidoChatInfo,
} from "../acciones-omnicanal";
import type { ConversacionOmnicanal } from "../omnicanal";

export interface PropsModalCompartirChat {
  abierto: boolean;
  negocio: string;
  conversacion: ConversacionOmnicanal | null;
  esMovil?: boolean;
  onCerrar: () => void;
  onCompartirAlEquipo?: () => void;
  onNotificar?: (mensaje: string) => void;
}

const OPCIONES_VIGENCIA: Array<{ label: string; horas: number | null }> = [
  { label: "24 horas", horas: 24 },
  { label: "7 días", horas: 168 },
  { label: "30 días", horas: 720 },
  { label: "Sin vencimiento", horas: null },
];

function formatearFechaCorta(iso?: string | null): string {
  if (!iso) return "Sin vencimiento";
  try {
    return new Date(iso).toLocaleString("es-EC", {
      timeZone: "America/Guayaquil",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function ModalCompartirChat({
  abierto,
  negocio,
  conversacion,
  esMovil = false,
  onCerrar,
  onCompartirAlEquipo,
  onNotificar,
}: PropsModalCompartirChat) {
  const [cargando, setCargando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [enlaceExterno, setEnlaceExterno] = useState<EnlaceCompartidoChatInfo | null>(null);
  const [expiraHoras, setExpiraHoras] = useState<number | null>(168);
  const [incluirNotasInternas, setIncluirNotasInternas] = useState(false);
  const [ocultarTelefono, setOcultarTelefono] = useState(false);
  const [copiado, setCopiado] = useState<"equipo" | "externo" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const origenWeb =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : negocio.toLowerCase().includes("tinkay")
        ? "https://www.tinkay.net"
        : "";

  const urlEquipo = conversacion
    ? `${origenWeb}/panel/conversaciones?chat=${encodeURIComponent(conversacion.id)}`
    : "";

  const urlExterno = enlaceExterno?.token
    ? `${origenWeb}/chat-compartido/${encodeURIComponent(enlaceExterno.token)}`
    : "";

  useEffect(() => {
    if (!abierto || !conversacion) return;
    let cancelado = false;
    setErrorMsg(null);
    setCopiado(null);
    setCargando(true);
    gestionarEnlaceCompartidoChatAction({
      negocio,
      conversacionId: conversacion.id,
      accion: "OBTENER",
    })
      .then((res) => {
        if (cancelado) return;
        if (!res.ok) {
          setErrorMsg(res.error);
          setEnlaceExterno(null);
        } else {
          setEnlaceExterno(res.enlace);
          if (res.enlace) {
            setIncluirNotasInternas(Boolean(res.enlace.incluirNotasInternas));
            setOcultarTelefono(Boolean(res.enlace.ocultarTelefono));
          } else {
            setIncluirNotasInternas(false);
            setOcultarTelefono(false);
          }
        }
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [abierto, conversacion?.id, negocio]);

  if (!abierto || !conversacion) return null;

  const copiarUrl = async (tipo: "equipo" | "externo", url: string) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(tipo);
      onNotificar?.(
        tipo === "equipo"
          ? "🔗 Link directo del equipo copiado al portapapeles."
          : "🔗 Link externo de solo lectura copiado al portapapeles."
      );
      setTimeout(() => setCopiado((prev) => (prev === tipo ? null : prev)), 2200);
    } catch {
      setErrorMsg("No se pudo copiar al portapapeles en este navegador.");
    }
  };

  const handleGenerarORenovar = async () => {
    setProcesando(true);
    setErrorMsg(null);
    try {
      const res = await gestionarEnlaceCompartidoChatAction({
        negocio,
        conversacionId: conversacion.id,
        accion: "CREAR_O_RENOVAR",
        expiraHoras,
        incluirNotasInternas,
        ocultarTelefono,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setEnlaceExterno(res.enlace);
      if (res.enlace?.token) {
        const nuevaUrl = `${origenWeb}/chat-compartido/${encodeURIComponent(res.enlace.token)}`;
        await copiarUrl("externo", nuevaUrl);
      }
    } finally {
      setProcesando(false);
    }
  };

  const handleRevocar = async () => {
    setProcesando(true);
    setErrorMsg(null);
    try {
      const res = await gestionarEnlaceCompartidoChatAction({
        negocio,
        conversacionId: conversacion.id,
        accion: "REVOCAR",
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setEnlaceExterno(null);
      onNotificar?.("🔒 Enlace externo del chat revocado.");
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartir chat"
      onClick={() => {
        if (!procesando) onCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9993,
        background: "rgba(15, 23, 42, 0.55)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: esMovil ? "flex-end" : "center",
        justifyContent: "center",
        padding: esMovil ? 0 : "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: esMovil ? "100%" : "510px",
          maxHeight: esMovil ? "92dvh" : "90vh",
          overflowY: "auto",
          background: "var(--cf-ffffff, #FFFFFF)",
          borderRadius: esMovil ? "18px 18px 0 0" : "16px",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          boxShadow: "0 20px 50px rgba(15, 23, 42, 0.24)",
          padding: esMovil ? "16px 16px 22px" : "20px 22px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        {/* Cabecera */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                background: "#F0FDF4",
                border: "1px solid #BBF7D0",
                color: "#173D2B",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Share2 size={17} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: "0.96rem", fontWeight: 800, color: "#1F1C19" }}>
                Compartir Chat
              </h2>
              <span style={{ fontSize: "0.75rem", color: "#57524C" }}>
                {conversacion.remitenteNombre}
                {conversacion.remitenteTelefono ? ` · ${conversacion.remitenteTelefono}` : ""}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            style={{
              border: "none",
              background: "transparent",
              color: "#57524C",
              cursor: "pointer",
              padding: "4px",
              display: "inline-flex",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 1. LINK DIRECTO DEL EQUIPO (AUTENTICADO) */}
        <div
          style={{
            padding: "13px 14px",
            borderRadius: "12px",
            background: "var(--cf-faf8f5, #FAF8F5)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            flexDirection: "column",
            gap: "9px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Users size={15} color="#2F4737" />
              <strong style={{ fontSize: "0.84rem", color: "#1F1C19" }}>
                1. Link directo para el equipo
              </strong>
            </div>
            <span
              style={{
                fontSize: "0.66rem",
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: "999px",
                background: "#EAF1EC",
                color: "#2B4A36",
              }}
            >
              Requiere acceso al panel
            </span>
          </div>

          <span style={{ fontSize: "0.74rem", color: "#57524C", lineHeight: 1.4 }}>
            Abre directamente este chat en <strong>Chat Ventas</strong> para cualquier asesor autenticado.
          </span>

          <div
            style={{
              padding: "7px 10px",
              borderRadius: "8px",
              background: "#FFFFFF",
              border: "1px solid #D5CFC4",
              fontSize: "0.74rem",
              color: "#3F3A35",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={urlEquipo}
          >
            {urlEquipo}
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => void copiarUrl("equipo", urlEquipo)}
              title="Copiar enlace directo interno del chat"
              aria-label="Copiar Link Equipo"
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "9px 12px",
                borderRadius: "9px",
                border: "none",
                background: copiado === "equipo" ? "#16A34A" : "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {copiado === "equipo" ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiado === "equipo" ? "Link Copiado" : "Copiar Link"}</span>
            </button>

            {onCompartirAlEquipo && (
              <button
                type="button"
                onClick={() => {
                  onCerrar();
                  onCompartirAlEquipo();
                }}
                title="Enviar referencia de este chat al Chat del Equipo"
                aria-label="Enviar al Equipo"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "9px 12px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#221E1B",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Users size={14} />
                <span>Chat Equipo</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. LINK EXTERNO DE SOLO LECTURA CON TOKEN SEGURO */}
        <div
          style={{
            padding: "13px 14px",
            borderRadius: "12px",
            background: enlaceExterno ? "#F0F9FF" : "#FFFFFF",
            border: enlaceExterno ? "1.5px solid #0B94D3" : "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Lock size={15} color="#0369A1" />
              <strong style={{ fontSize: "0.84rem", color: "#0F172A" }}>
                2. Link externo de solo lectura
              </strong>
            </div>
            <span
              style={{
                fontSize: "0.66rem",
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: "999px",
                background: enlaceExterno ? "#0B94D3" : "#E2E8F0",
                color: enlaceExterno ? "#FFFFFF" : "#475569",
              }}
            >
              {enlaceExterno
                ? `ACTIVO · ${enlaceExterno.accesosConteo} ${enlaceExterno.accesosConteo === 1 ? "vista" : "vistas"}`
                : "Sin link activo"}
            </span>
          </div>

          <span style={{ fontSize: "0.74rem", color: "#475569", lineHeight: 1.4 }}>
            Cualquier persona con el enlace podrá leer este chat sin iniciar sesión. Puedes revocarlo en cualquier momento.
          </span>

          {/* Opciones de vigencia y privacidad */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>
                Vigencia:
              </span>
              {OPCIONES_VIGENCIA.map((op) => {
                const sel = expiraHoras === op.horas;
                return (
                  <button
                    key={op.label}
                    type="button"
                    onClick={() => setExpiraHoras(op.horas)}
                    style={{
                      padding: "4px 9px",
                      borderRadius: "999px",
                      border: sel ? "1.5px solid #0B94D3" : "1px solid #CBD5E1",
                      background: sel ? "#E0F2FE" : "#FFFFFF",
                      color: sel ? "#0369A1" : "#475569",
                      fontSize: "0.71rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.74rem",
                  color: "#334155",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={incluirNotasInternas}
                  onChange={(e) => setIncluirNotasInternas(e.target.checked)}
                />
                <span>Incluir notas internas</span>
              </label>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.74rem",
                  color: "#334155",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={ocultarTelefono}
                  onChange={(e) => setOcultarTelefono(e.target.checked)}
                />
                <span>Ocultar teléfono</span>
              </label>
            </div>
          </div>

          {cargando ? (
            <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "0.78rem", color: "#64748B", padding: "6px 0" }}>
              <Loader2 size={15} className="eco-spin" />
              <span>Consultando enlace compartido...</span>
            </div>
          ) : enlaceExterno ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "#FFFFFF",
                  border: "1px solid #93C5FD",
                  fontSize: "0.74rem",
                  color: "#0C4A6E",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={urlExterno}
              >
                {urlExterno}
              </div>

              <div style={{ fontSize: "0.7rem", color: "#64748B", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <span>Vence: {formatearFechaCorta(enlaceExterno.expiraEn)}</span>
                <span>
                  Notas internas: {enlaceExterno.incluirNotasInternas ? "Visibles" : "Ocultas"}
                </span>
                <span>Teléfono: {enlaceExterno.ocultarTelefono ? "Oculto" : "Visible"}</span>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => void copiarUrl("externo", urlExterno)}
                  title="Copiar enlace externo de solo lectura"
                  aria-label="Copiar Link Externo"
                  style={{
                    flex: "1 1 130px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    padding: "9px 12px",
                    borderRadius: "9px",
                    border: "none",
                    background: copiado === "externo" ? "#16A34A" : "#0B94D3",
                    color: "#FFFFFF",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {copiado === "externo" ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiado === "externo" ? "Copiado" : "Copiar Link"}</span>
                </button>

                <a
                  href={urlExterno}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Abrir vista de solo lectura en nueva pestaña"
                  aria-label="Abrir vista previa"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid #CBD5E1",
                    background: "#FFFFFF",
                    color: "#0F172A",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <ExternalLink size={14} />
                  <span>Abrir</span>
                </a>

                <button
                  type="button"
                  disabled={procesando}
                  onClick={() => void handleGenerarORenovar()}
                  title="Generar un nuevo token con la vigencia/privacidad seleccionadas (revoca el anterior)"
                  aria-label="Regenerar Link"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid #CBD5E1",
                    background: "#FFFFFF",
                    color: "#0369A1",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: procesando ? "wait" : "pointer",
                  }}
                >
                  <RefreshCw size={13} className={procesando ? "eco-spin" : undefined} />
                  <span>Renovar</span>
                </button>

                <button
                  type="button"
                  disabled={procesando}
                  onClick={() => void handleRevocar()}
                  title="Revocar enlace externo de inmediato"
                  aria-label="Revocar Link"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid #FECACA",
                    background: "#FEF2F2",
                    color: "#B91C1C",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: procesando ? "wait" : "pointer",
                  }}
                >
                  <Trash2 size={13} />
                  <span>Revocar</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={procesando}
              onClick={() => void handleGenerarORenovar()}
              title="Generar un enlace externo seguro de solo lectura para compartir este chat"
              aria-label="Generar Link Externo"
              style={{
                width: "100%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "7px",
                padding: "10px 14px",
                borderRadius: "10px",
                border: "none",
                background: "#0B94D3",
                color: "#FFFFFF",
                fontSize: "0.82rem",
                fontWeight: 800,
                cursor: procesando ? "wait" : "pointer",
              }}
            >
              {procesando ? <Loader2 size={15} className="eco-spin" /> : <Link2 size={15} />}
              <span>{procesando ? "Generando..." : "Generar Link Externo"}</span>
            </button>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.7rem", color: "#64748B" }}>
            <ShieldCheck size={13} color="#16A34A" style={{ flexShrink: 0 }} />
            <span>No indexable por buscadores · Token único de 48 caracteres.</span>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            style={{
              padding: "9px 11px",
              borderRadius: "9px",
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#B91C1C",
              fontSize: "0.78rem",
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
