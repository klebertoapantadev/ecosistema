"use client";

import React, { useEffect, useState } from "react";

/**
 * Valida que el usuario haya escrito exactamente "Eliminar" (sin distinguir mayúsculas)
 * o, cuando se proporciona, el identificador/código exacto del registro a eliminar.
 */
export function validarTextoConfirmacionEliminacion(
  textoIngresado: string,
  codigoRegistro?: string | null
): boolean {
  const limpio = String(textoIngresado || "").trim();
  if (!limpio) return false;
  if (limpio.toLowerCase() === "eliminar") return true;
  const codigo = String(codigoRegistro || "").trim();
  if (codigo && limpio.toLowerCase() === codigo.toLowerCase()) return true;
  return false;
}

export interface PropsModalConfirmarEliminacion {
  abierto: boolean;
  titulo: string;
  descripcion: string;
  codigoRegistro?: string | null;
  etiquetaRegistro?: string | null;
  cargando?: boolean;
  ejecutando?: boolean;
  etiquetaBoton?: string;
  textoBotonConfirmar?: string;
  onCancelar: () => void;
  onConfirmar: () => void | Promise<void>;
}

/**
 * Modal estándar transversal para cualquier acción destructiva en el ecosistema.
 * Bloquea el botón de confirmación hasta que se escriba "Eliminar" o el ID del registro.
 */
export function ModalConfirmarEliminacion({
  abierto,
  titulo,
  descripcion,
  codigoRegistro,
  etiquetaRegistro,
  cargando = false,
  ejecutando = false,
  etiquetaBoton = "Eliminar",
  textoBotonConfirmar,
  onCancelar,
  onConfirmar,
}: PropsModalConfirmarEliminacion) {
  const [texto, setTexto] = useState("");
  const codigoLimpio = String(codigoRegistro || "").trim();
  const etiquetaLimpia = String(etiquetaRegistro || "").trim();
  const estaCargando = Boolean(cargando || ejecutando);
  const textoBotonFinal = textoBotonConfirmar || etiquetaBoton;

  useEffect(() => {
    if (abierto) {
      setTexto("");
    }
  }, [abierto, titulo, codigoLimpio]);

  if (!abierto) return null;

  const valido = validarTextoConfirmacionEliminacion(texto, codigoLimpio);

  return (
    <div
      onClick={() => {
        if (!estaCargando) onCancelar();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.62)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        zIndex: 10050,
      }}
    >
      <form
        onClick={(ev) => ev.stopPropagation()}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!valido || estaCargando) return;
          void onConfirmar();
        }}
        style={{
          background: "#FFFFFF",
          borderRadius: "16px",
          padding: "20px",
          maxWidth: "430px",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
          borderTop: "4px solid #8A2E2E",
        }}
      >
        <strong style={{ fontSize: "0.98rem", color: "#8A2E2E" }}>{titulo}</strong>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "#57524C", lineHeight: 1.48 }}>
          {descripcion}
        </p>

        {etiquetaLimpia ? (
          <div
            style={{
              background: "#F4F2EE",
              border: "1px solid #E6E2DA",
              borderRadius: "8px",
              padding: "7px 10px",
              fontSize: "0.8rem",
              fontWeight: 700,
              color: "#1F1C19",
              wordBreak: "break-word",
            }}
          >
            {etiquetaLimpia}
          </div>
        ) : null}

        <div
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            background: "#FAF2F2",
            border: "1px solid #E5CACA",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <label
            style={{
              fontSize: "0.76rem",
              fontWeight: 700,
              color: "#8A2E2E",
            }}
          >
            Para confirmar, escribe <strong>Eliminar</strong>
            {codigoLimpio ? (
              <>
                {" "}
                o <strong>{codigoLimpio}</strong>
              </>
            ) : null}
            :
          </label>
          <input
            type="text"
            autoFocus
            value={texto}
            onChange={(ev) => setTexto(ev.target.value)}
            placeholder={codigoLimpio ? `Eliminar o ${codigoLimpio}` : "Eliminar"}
            disabled={estaCargando}
            style={{
              width: "100%",
              padding: "9px 11px",
              borderRadius: "8px",
              border: valido ? "1.5px solid #8A2E2E" : "1px solid #D5CFC4",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.85rem",
              fontWeight: 600,
              boxSizing: "border-box",
            }}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", paddingTop: "2px" }}>
          <button
            type="button"
            disabled={estaCargando}
            onClick={onCancelar}
            title="Cancelar eliminación"
            aria-label="Cancelar"
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              border: "1px solid #D5CFC4",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: estaCargando ? "wait" : "pointer",
            }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valido || estaCargando}
            title={textoBotonFinal}
            aria-label={textoBotonFinal}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              border: "none",
              background: valido && !estaCargando ? "#8A2E2E" : "#E5CACA",
              color: "#FFFFFF",
              fontSize: "0.82rem",
              fontWeight: 700,
              cursor: estaCargando ? "wait" : valido ? "pointer" : "not-allowed",
            }}
          >
            {estaCargando ? "Procesando..." : textoBotonFinal}
          </button>
        </div>
      </form>
    </div>
  );
}
