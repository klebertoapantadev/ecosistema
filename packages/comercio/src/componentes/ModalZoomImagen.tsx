"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, ZoomIn, ZoomOut } from "lucide-react";

export interface PropsModalZoomImagen {
  url: string | null;
  titulo?: string;
  onCerrar: () => void;
}

/**
 * Popup sobrio para ampliar imágenes de referencia dentro de la misma pantalla
 * (sin abrir pestañas nuevas), con zoom 1x / 2x y cierre por Esc o clic fuera.
 */
export function ModalZoomImagen({
  url,
  titulo = "Foto de referencia",
  onCerrar,
}: PropsModalZoomImagen) {
  const [ampliado, setAmpliado] = useState<boolean>(false);

  useEffect(() => {
    setAmpliado(false);
  }, [url]);

  useEffect(() => {
    if (!url) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        onCerrar();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [url, onCerrar]);

  if (!url || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99998,
        background: "rgba(15, 23, 42, 0.86)",
        backdropFilter: "blur(3px)",
        display: "flex",
        flexDirection: "column",
        padding: "14px",
      }}
    >
      {/* Barra superior */}
      <div
        onClick={(ev) => ev.stopPropagation()}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "8px 12px",
          borderRadius: "12px",
          background: "rgba(15, 23, 42, 0.72)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          color: "#FFFFFF",
          flexShrink: 0,
        }}
      >
        <strong
          style={{
            fontSize: "0.88rem",
            fontWeight: 700,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {titulo}
        </strong>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setAmpliado((prev) => !prev)}
            title={ampliado ? "Alejar imagen" : "Acercar imagen 2x"}
            aria-label={ampliado ? "Alejar" : "Zoom 2x"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid rgba(255, 255, 255, 0.22)",
              background: ampliado ? "#2F4737" : "rgba(255, 255, 255, 0.1)",
              color: "#FFFFFF",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {ampliado ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
            <span>{ampliado ? "Zoom 1x" : "Zoom 2x"}</span>
          </button>
          <button
            type="button"
            onClick={onCerrar}
            title="Cerrar vista ampliada (Esc)"
            aria-label="Cerrar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              border: "1px solid rgba(255, 255, 255, 0.22)",
              background: "rgba(255, 255, 255, 0.1)",
              color: "#FFFFFF",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Lienzo central de la imagen */}
      <div
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) onCerrar();
        }}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: "auto",
          display: "flex",
          alignItems: ampliado ? "flex-start" : "center",
          justifyContent: ampliado ? "flex-start" : "center",
          padding: "16px 8px",
        }}
      >
        <img
          src={url}
          alt={titulo}
          onClick={(ev) => {
            ev.stopPropagation();
            setAmpliado((prev) => !prev);
          }}
          style={{
            maxWidth: ampliado ? "none" : "min(92vw, 960px)",
            maxHeight: ampliado ? "none" : "78vh",
            width: ampliado ? "min(160vw, 1500px)" : "auto",
            height: "auto",
            objectFit: "contain",
            borderRadius: "12px",
            boxShadow: "0 20px 60px rgba(0, 0, 0, 0.55)",
            background: "#FFFFFF",
            cursor: ampliado ? "zoom-out" : "zoom-in",
            margin: "auto",
            display: "block",
          }}
        />
      </div>

      <div
        style={{
          textAlign: "center",
          fontSize: "0.73rem",
          color: "rgba(255, 255, 255, 0.72)",
          flexShrink: 0,
        }}
      >
        Haz clic sobre la imagen para {ampliado ? "alejar" : "acercar"} · Esc para cerrar
      </div>
    </div>,
    document.body
  );
}
