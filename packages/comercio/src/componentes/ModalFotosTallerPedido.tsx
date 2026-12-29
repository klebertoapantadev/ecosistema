"use client";

// Fotos del arreglo terminado y de su tarjeta, tomadas en el taller (antes de despachar).
// Estilos en línea (AGENTS.md regla 17).

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, Image as ImageIcon, Loader2, X } from "lucide-react";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import { registrarFotosTallerOrdenAction } from "../acciones-operaciones-taller";
import type { FotosTallerPedido } from "../fotos-taller";
import { subirArchivoOperativoStorage } from "../utils/evidenciaImagenGps";
import { optimizarImagenParaWeb } from "../utils/clienteStorage";

type Slot = "arreglo" | "tarjeta";

export interface PropsModalFotosTallerPedido {
  negocio: string;
  orden: { id: string; codigo: string; fotosTaller?: FotosTallerPedido | null; conTarjeta: boolean } | null;
  /** Se abrió al tocar «Listo en Taller»: ofrece guardar y marcar listo, o marcar listo sin fotos. */
  alMarcarListo?: (() => Promise<void> | void) | null;
  onCerrar: () => void;
  onGuardado: (ordenId: string, fotos: FotosTallerPedido | null) => void;
}

const VERDE = "#2F4737";

export function ModalFotosTallerPedido({
  negocio,
  orden,
  alMarcarListo = null,
  onCerrar,
  onGuardado,
}: PropsModalFotosTallerPedido) {
  const [archivos, setArchivos] = useState<Record<Slot, File | null>>({ arreglo: null, tarjeta: null });
  const [vistas, setVistas] = useState<Record<Slot, string | null>>({ arreglo: null, tarjeta: null });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const camaraRef = useRef<Record<Slot, HTMLInputElement | null>>({ arreglo: null, tarjeta: null });
  const galeriaRef = useRef<Record<Slot, HTMLInputElement | null>>({ arreglo: null, tarjeta: null });

  useEffect(() => {
    setArchivos({ arreglo: null, tarjeta: null });
    setVistas({
      arreglo: orden?.fotosTaller?.arregloUrl ?? null,
      tarjeta: orden?.fotosTaller?.tarjetaUrl ?? null,
    });
    setError(null);
    setGuardando(false);
  }, [orden?.id, orden?.fotosTaller?.arregloUrl, orden?.fotosTaller?.tarjetaUrl]);

  if (!orden) return null;

  const elegir = (slot: Slot, f: File | undefined) => {
    if (!f) return;
    setError(null);
    setArchivos((prev) => ({ ...prev, [slot]: f }));
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") {
        const r = lector.result;
        setVistas((prev) => ({ ...prev, [slot]: r }));
      }
    };
    lector.readAsDataURL(f);
  };

  const subir = async (f: File): Promise<string> => {
    const optimizado = await optimizarImagenParaWeb(f, 1600, 0.85);
    const bytes = new Uint8Array(await optimizado.arrayBuffer());
    const esPng = (optimizado.type || f.type || "").includes("png");
    const up = await subirArchivoOperativoStorage(
      crearClienteNavegador(),
      "evidencias-entregas",
      negocio.trim().toLowerCase(),
      bytes,
      esPng ? "png" : "jpg",
      esPng ? "image/png" : "image/jpeg"
    );
    if (!up.ok) throw new Error(`No se pudo subir la foto: ${up.error}`);
    return up.publicUrl;
  };

  const hayNuevas = Boolean(archivos.arreglo || archivos.tarjeta);

  const guardar = async (marcarListo: boolean) => {
    if (guardando) return;
    if (!hayNuevas) {
      if (marcarListo && alMarcarListo) {
        setGuardando(true);
        await alMarcarListo();
        setGuardando(false);
        onCerrar();
        return;
      }
      setError("Tome o elija al menos una foto.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const arregloUrl = archivos.arreglo ? await subir(archivos.arreglo) : null;
      const tarjetaUrl = archivos.tarjeta ? await subir(archivos.tarjeta) : null;
      const res = await registrarFotosTallerOrdenAction({ negocio, ordenId: orden.id, arregloUrl, tarjetaUrl });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onGuardado(orden.id, res.fotos);
      if (marcarListo && alMarcarListo) await alMarcarListo();
      onCerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron guardar las fotos.");
    } finally {
      setGuardando(false);
    }
  };

  const tarjetaFaltante = orden.conTarjeta && !vistas.tarjeta;

  const casilla = (slot: Slot, titulo: string, ayuda: string) => (
    <div
      style={{
        flex: "1 1 180px",
        border: "1px solid #E6E2DA",
        borderRadius: "12px",
        padding: "10px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        background: "#FFFFFF",
      }}
    >
      <div>
        <strong style={{ fontSize: "0.85rem", color: "#1F1C19" }}>{titulo}</strong>
        <div style={{ fontSize: "0.72rem", color: "#57524C" }}>{ayuda}</div>
      </div>
      <div
        style={{
          height: "150px",
          borderRadius: "10px",
          background: "#F4F2EE",
          border: "1px dashed #D5CFC4",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {vistas[slot] ? (
          <img src={vistas[slot] as string} alt={titulo} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <span style={{ fontSize: "0.74rem", color: "#8A847C" }}>Sin foto</span>
        )}
      </div>
      <input
        ref={(el) => {
          camaraRef.current[slot] = el;
        }}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          elegir(slot, f);
        }}
      />
      <input
        ref={(el) => {
          galeriaRef.current[slot] = el;
        }}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          elegir(slot, f);
        }}
      />
      <div style={{ display: "flex", gap: "6px" }}>
        <button
          type="button"
          disabled={guardando}
          onClick={() => camaraRef.current[slot]?.click()}
          style={{
            flex: 1,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "5px",
            padding: "8px",
            borderRadius: "8px",
            border: "none",
            background: VERDE,
            color: "#FFFFFF",
            fontSize: "0.76rem",
            fontWeight: 700,
            cursor: guardando ? "wait" : "pointer",
          }}
        >
          <Camera size={14} /> {vistas[slot] ? "Repetir" : "Tomar foto"}
        </button>
        <button
          type="button"
          disabled={guardando}
          onClick={() => galeriaRef.current[slot]?.click()}
          title="Elegir de la galería"
          aria-label="Elegir de la galería"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "8px 10px",
            borderRadius: "8px",
            border: "1px solid #D5CFC4",
            background: "#FFFFFF",
            color: "#3A3530",
            cursor: guardando ? "wait" : "pointer",
          }}
        >
          <ImageIcon size={14} />
        </button>
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fotos del arreglo y la tarjeta"
      onClick={() => {
        if (!guardando) onCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9995,
        background: "rgba(15, 23, 42, 0.56)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "520px",
          maxHeight: "92vh",
          overflowY: "auto",
          background: "#FAF6EE",
          borderRadius: "16px",
          padding: "18px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
          <div>
            <strong style={{ fontSize: "0.98rem", color: "#1F1C19" }}>📷 Fotos · {orden.codigo}</strong>
            <div style={{ fontSize: "0.76rem", color: "#57524C", marginTop: "2px" }}>
              {alMarcarListo
                ? "Antes de marcarlo listo, tome la foto del arreglo terminado y de su tarjeta. El cliente suele pedirlas."
                : "Fotos del arreglo terminado y de su tarjeta para enviarlas al cliente desde el chat."}
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            aria-label="Cerrar"
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "#57524C" }}
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              display: "flex",
              gap: "8px",
              padding: "9px 11px",
              borderRadius: "10px",
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#991B1B",
              fontSize: "0.79rem",
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {casilla("arreglo", "Arreglo terminado", "Completo y con buena luz.")}
          {orden.conTarjeta && casilla("tarjeta", "Tarjeta", "Que se lea el mensaje y la firma.")}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", flexWrap: "wrap" }}>
          {alMarcarListo ? (
            <>
              <button
                type="button"
                disabled={guardando}
                onClick={() => {
                  if (guardando) return;
                  setGuardando(true);
                  void Promise.resolve(alMarcarListo()).finally(() => {
                    setGuardando(false);
                    onCerrar();
                  });
                }}
                style={{
                  padding: "9px 14px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#3A3530",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: guardando ? "wait" : "pointer",
                }}
              >
                Marcar listo sin fotos
              </button>
              <button
                type="button"
                disabled={guardando || !hayNuevas}
                onClick={() => void guardar(true)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "9px",
                  border: "none",
                  background: VERDE,
                  color: "#FFFFFF",
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  cursor: guardando ? "wait" : !hayNuevas ? "not-allowed" : "pointer",
                  opacity: guardando || !hayNuevas ? 0.6 : 1,
                }}
              >
                {guardando ? <Loader2 size={14} className="eco-icono-girando" /> : <CheckCircle2 size={14} />}
                Guardar fotos y marcar listo
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onCerrar}
                disabled={guardando}
                style={{
                  padding: "9px 14px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#3A3530",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={guardando || !hayNuevas}
                onClick={() => void guardar(false)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "9px",
                  border: "none",
                  background: VERDE,
                  color: "#FFFFFF",
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  cursor: guardando ? "wait" : !hayNuevas ? "not-allowed" : "pointer",
                  opacity: guardando || !hayNuevas ? 0.6 : 1,
                }}
              >
                {guardando ? <Loader2 size={14} className="eco-icono-girando" /> : <CheckCircle2 size={14} />}
                Guardar fotos
              </button>
            </>
          )}
        </div>
        {tarjetaFaltante && hayNuevas && (
          <span style={{ fontSize: "0.72rem", color: "#8F6A2E", textAlign: "right" }}>
            Falta la foto de la tarjeta.
          </span>
        )}
      </div>
    </div>
  );
}
