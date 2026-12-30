"use client";

// Confirmar el pago con una foto como recibo. Se usa desde el detalle del pedido (se elige o
// toma la foto) y desde una imagen del chat (la foto ya viene). El pago se confirma SIN
// escribirle al cliente; después se abre la ventana estándar «¿Le avisamos al cliente?»
// (ModalAvisoCliente, skill avisos-al-cliente) con el mensaje de confirmación sugerido.
// Estilos en línea (AGENTS.md regla 17).

import React, { useEffect, useRef, useState } from "react";
import { confirmarPagoConComprobanteAction } from "../acciones-confirmar-pago";
import { subirComprobanteTransferenciaAction } from "../acciones-tienda-checkout";
import { comprimirFotoComprobante } from "../sin-conexion";
import { ModalAvisoCliente, enviarAvisoClienteOmnicanal } from "./ModalAvisoCliente";

const VERDE = "#1B2E22";
const BORDE = "#E6E2DA";

async function dataUrlAArchivo(dataUrl: string, nombre: string): Promise<File> {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], nombre, { type: blob.type || "image/jpeg" });
}

export interface PropsModalConfirmarPagoComprobante {
  abierto: boolean;
  negocio: string;
  /** Texto corto del pedido: «PED-261230-30A6 · $28.00» */
  descripcion?: string | null;
  /** Foto que ya existe (imagen del chat). Si no hay, se pide elegir o tomar una. */
  fotoUrl?: string | null;
  /** URL para mostrar/descargar la foto (por ejemplo, a través del proxy de medios del chat) */
  fotoUrlDescarga?: string | null;
  pedidoId?: string | null;
  ordenTallerId?: string | null;
  conversacionId?: string | null;
  /** Hay un chat de WhatsApp al que se le puede escribir al cliente */
  puedeAvisarCliente: boolean;
  onCerrar: () => void;
  onConfirmado: (resumen: string) => void;
}

export function ModalConfirmarPagoComprobante({
  abierto,
  negocio,
  descripcion,
  fotoUrl,
  fotoUrlDescarga,
  pedidoId,
  ordenTallerId,
  conversacionId,
  puedeAvisarCliente,
  onCerrar,
  onConfirmado,
}: PropsModalConfirmarPagoComprobante) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  // Paso 2: aviso al cliente después de confirmar el pago
  const [aviso, setAviso] = useState<{
    texto: string;
    conversacionId: string;
    estadoAtencion: string | null;
    resumen: string;
    enviando: boolean;
  } | null>(null);
  const [referencia, setReferencia] = useState<string>("");
  const [procesando, setProcesando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!abierto) return;
    setArchivo(null);
    setVistaPrevia(null);
    setAviso(null);
    setReferencia("");
    setError(null);
  }, [abierto, fotoUrl]);

  if (!abierto) return null;

  if (aviso) {
    return (
      <ModalAvisoCliente
        abierto
        zIndex={10100}
        descripcion={
          <>
            El pago quedó confirmado y el comprobante guardado. ¿Le enviamos al cliente la
            confirmación? Revisa el mensaje antes de enviarlo.
          </>
        }
        texto={aviso.texto}
        onCambiarTexto={(texto) => setAviso((prev) => (prev ? { ...prev, texto } : prev))}
        enviando={aviso.enviando}
        iaPausada={aviso.estadoAtencion !== "BOT_ACTIVO"}
        onNoAvisar={() => {
          const resumen = `${aviso.resumen} No se envió mensaje al cliente.`;
          setAviso(null);
          onConfirmado(resumen);
        }}
        onEnviar={async (opciones) => {
          setAviso((prev) => (prev ? { ...prev, enviando: true } : prev));
          const res = await enviarAvisoClienteOmnicanal({
            negocio,
            conversacionId: aviso.conversacionId,
            texto: aviso.texto,
            estadoAtencionActual: aviso.estadoAtencion,
            reiniciarIa: opciones?.reiniciarIa,
          });
          if (!res.ok) {
            setAviso((prev) => (prev ? { ...prev, enviando: false } : prev));
            setError(res.error);
            return;
          }
          const resumen = `${aviso.resumen} ${res.mensaje}`;
          setAviso(null);
          onConfirmado(resumen);
        }}
      />
    );
  }

  const fotoMostrada = vistaPrevia || fotoUrlDescarga || fotoUrl || null;

  const confirmar = async () => {
    setError(null);
    setProcesando(true);
    try {
      // 1. Obtener la imagen como archivo
      let file: File | null = archivo;
      if (!file && (fotoUrlDescarga || fotoUrl)) {
        const res = await fetch(String(fotoUrlDescarga || fotoUrl));
        if (!res.ok) throw new Error("No se pudo leer la imagen del chat.");
        const blob = await res.blob();
        file = new File([blob], "comprobante-pago.jpg", { type: blob.type || "image/jpeg" });
      }
      if (!file) {
        setError("Adjunta la foto del comprobante.");
        return;
      }
      if (file.type.startsWith("image/") && file.size > 1.5 * 1024 * 1024) {
        file = await dataUrlAArchivo(await comprimirFotoComprobante(file), "comprobante-pago.jpg");
      }

      // 2. Guardar la imagen como recibo
      const fd = new FormData();
      fd.set("negocio", negocio);
      fd.set("archivo", file);
      const subida = await subirComprobanteTransferenciaAction(fd);
      if (!subida.ok) {
        setError(subida.error);
        return;
      }

      // 3. Confirmar el pago (pedido + chat)
      const res = await confirmarPagoConComprobanteAction({
        negocio,
        comprobante: {
          ...subida.comprobante,
          referenciaOpcional: referencia.trim() || subida.comprobante.referenciaOpcional,
        },
        pedidoId: pedidoId ?? null,
        ordenTallerId: ordenTallerId ?? null,
        conversacionId: conversacionId ?? null,
        enviarMensajeCliente: false,
        referencia: referencia.trim() || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const resumen = [
        `✅ Pago confirmado${res.codigoPedido ? ` · ${res.codigoPedido}` : ""}.`,
        "Comprobante guardado como recibo.",
        res.aviso || "",
      ]
        .filter(Boolean)
        .join(" ");
      const canalConMensajes = /whatsapp|messenger|instagram|facebook|web/i.test(
        String(res.canal || "")
      );
      if (puedeAvisarCliente && res.conversacionId && res.textoAvisoCliente && canalConMensajes) {
        // Paso 2: ventana estándar «¿Le avisamos al cliente?»
        setAviso({
          texto: res.textoAvisoCliente,
          conversacionId: res.conversacionId,
          estadoAtencion: res.estadoAtencion,
          resumen,
          enviando: false,
        });
        return;
      }
      onConfirmado(resumen);
    } catch (e: any) {
      setError(e?.message || "No se pudo confirmar el pago.");
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar pago"
      onClick={procesando ? undefined : onCerrar}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10100,
        background: "rgba(15, 23, 42, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(440px, 100%)",
          maxHeight: "92vh",
          overflowY: "auto",
          background: "#FFFFFF",
          borderRadius: "16px",
          padding: "18px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          color: "#221E1B",
          boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: "1.1rem" }}>✅ Confirmar pago</h3>
          {descripcion && (
            <p style={{ margin: "4px 0 0", fontSize: "0.85rem", color: "#57524C" }}>{descripcion}</p>
          )}
        </div>

        {fotoMostrada ? (
          <img
            src={fotoMostrada}
            alt="Comprobante de pago"
            style={{
              width: "100%",
              maxHeight: "300px",
              objectFit: "contain",
              borderRadius: "10px",
              border: `1px solid ${BORDE}`,
              background: "#F7F5F1",
            }}
          />
        ) : null}

        {!fotoUrl && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setArchivo(f);
                setVistaPrevia(URL.createObjectURL(f));
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              style={{
                padding: "12px",
                borderRadius: "10px",
                border: `1px dashed ${archivo ? "#86EFAC" : "#C9C2B6"}`,
                background: archivo ? "#F0FDF4" : "#FFFFFF",
                color: "#221E1B",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {archivo ? "📷 Cambiar foto del comprobante" : "📷 Adjuntar foto del comprobante"}
            </button>
          </>
        )}

        <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "0.82rem", color: "#57524C" }}>
          N.º de comprobante (opcional)
          <input
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Ej: 227408573"
            style={{
              padding: "10px",
              borderRadius: "8px",
              border: `1px solid ${BORDE}`,
              fontSize: "0.95rem",
            }}
          />
        </label>

        <p style={{ margin: 0, fontSize: "0.8rem", color: "#57524C" }}>
          {puedeAvisarCliente
            ? "Después de confirmar podrás revisar el mensaje para el cliente antes de enviarlo."
            : "Este pedido no tiene chat: no se enviará mensaje al cliente."}
        </p>

        {error && (
          <p role="alert" style={{ margin: 0, color: "#A12A2A", fontSize: "0.85rem" }}>
            {error}
          </p>
        )}

        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={onCerrar}
            disabled={procesando}
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              border: `1px solid ${BORDE}`,
              background: "#FFFFFF",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirmar()}
            disabled={procesando || (!fotoUrl && !archivo)}
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              border: "none",
              background: procesando || (!fotoUrl && !archivo) ? "#9CA3AF" : VERDE,
              color: "#FFFFFF",
              fontWeight: 800,
              cursor: procesando ? "wait" : "pointer",
            }}
          >
            {procesando ? "Confirmando…" : "Confirmar pago"}
          </button>
        </div>
      </div>
    </div>
  );
}
