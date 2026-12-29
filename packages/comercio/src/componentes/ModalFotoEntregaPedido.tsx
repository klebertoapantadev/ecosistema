"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Loader2, Upload, X } from "lucide-react";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  obtenerContextoConfirmacionEntregaAction,
  registrarFotoEntregaPedidoYConfirmarAction,
} from "../acciones-operaciones-taller";
import {
  construirMensajeConfirmaEntrega,
  construirSaludoClienteConfirmado,
} from "../omnicanal";
import { subirArchivoOperativoStorage } from "../utils/evidenciaImagenGps";
import { optimizarImagenParaWeb } from "../utils/clienteStorage";

export interface DatosObjetivoFotoEntrega {
  ordenTallerId?: string | null;
  codigoOrden?: string | null;
  conversacionId?: string | null;
  nombreCliente?: string | null;
  fotoUrlActual?: string | null;
}

export interface PropsModalFotoEntregaPedido {
  negocio: string;
  objetivo: DatosObjetivoFotoEntrega | null;
  onCerrar: () => void;
  onExito: (resultado: {
    codigoOrden?: string | null;
    whatsappEnviado: boolean;
    aviso?: string;
    fotoUrl: string;
    chatCerrado?: boolean;
    datosVentaLimpios?: Record<string, unknown> | null;
  }) => Promise<void> | void;
}

/**
 * Modal compartido (Pedidos tienda y Chats de ventas) para subir o tomar la foto
 * de entrega, marcar el pedido como ENTREGADO y enviar la confirmación al WhatsApp del cliente.
 */
export function ModalFotoEntregaPedido({
  negocio,
  objetivo,
  onCerrar,
  onExito,
}: PropsModalFotoEntregaPedido) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [enviarWa, setEnviarWa] = useState<boolean>(true);
  const [mensajeWa, setMensajeWa] = useState<string>("");
  const [avisoSaludo, setAvisoSaludo] = useState<string>("");
  const [costoDeliveryRealInput, setCostoDeliveryRealInput] = useState<string>("");
  const [costoDeliveryEstimado, setCostoDeliveryEstimado] = useState<number | null>(null);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  // Chat sin pedido registrado: la venta no cuenta en Pedidos ni Caja si se confirma así.
  const [sinPedido, setSinPedido] = useState<boolean>(false);
  const [pedidoDetectado, setPedidoDetectado] = useState<string | null>(null);
  const [aceptaSinPedido, setAceptaSinPedido] = useState<boolean>(false);

  const inputGaleriaRef = useRef<HTMLInputElement | null>(null);
  const inputCamaraRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!objetivo) return;
    let cancelado = false;
    const negNorm = negocio.trim().toLowerCase();
    const nombreBase = (objetivo.nombreCliente || "").trim();

    setArchivo(null);
    setPreview(objetivo.fotoUrlActual || null);
    setEnviarWa(true);
    setMensajeWa(construirMensajeConfirmaEntrega(nombreBase, false));
    setAvisoSaludo("Consultando confirmación de nombre…");
    setCostoDeliveryRealInput("");
    setCostoDeliveryEstimado(null);
    setErrorLocal(null);
    setGuardando(false);
    setSinPedido(false);
    setPedidoDetectado(null);
    setAceptaSinPedido(false);

    void obtenerContextoConfirmacionEntregaAction({
      negocio: negNorm,
      ordenTallerId: objetivo.ordenTallerId ?? null,
      codigoOrden: objetivo.codigoOrden ?? null,
      conversacionId: objetivo.conversacionId ?? null,
    }).then((ctx) => {
      if (cancelado) return;
      if (ctx.ok) {
        const nom = ctx.nombreCliente || nombreBase;
        const saludoFinal = construirSaludoClienteConfirmado(
          nom,
          ctx.nombreConfirmado,
          ctx.nombreSaludo
        );
        setMensajeWa(construirMensajeConfirmaEntrega(nom, ctx.nombreConfirmado, ctx.nombreSaludo));
        setAvisoSaludo(
          ctx.nombreConfirmado
            ? `✅ Nombre confirmado: se saludará como "${saludoFinal}".`
            : "Nombre sin confirmar en ficha: se usa «Estimada/o Cliente»."
        );
        setCostoDeliveryEstimado(ctx.costoDeliveryEstimadoUsd ?? null);
        setSinPedido(Boolean(ctx.sinPedido));
        setPedidoDetectado(ctx.pedidoCodigo ?? null);
        if (ctx.costoDeliveryRealActualUsd != null) {
          setCostoDeliveryRealInput(String(ctx.costoDeliveryRealActualUsd));
        }
      } else {
        setAvisoSaludo("");
      }
    });

    return () => {
      cancelado = true;
    };
  }, [
    negocio,
    objetivo?.ordenTallerId,
    objetivo?.codigoOrden,
    objetivo?.conversacionId,
    objetivo?.fotoUrlActual,
    objetivo?.nombreCliente,
  ]);

  if (!objetivo) return null;

  const handleSeleccionArchivo = (f: File | undefined) => {
    if (!f) return;
    setErrorLocal(null);
    setArchivo(f);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreview(reader.result);
    };
    reader.readAsDataURL(f);
  };

  const costoDeliveryParsed =
    costoDeliveryRealInput.trim() === ""
      ? null
      : Number(costoDeliveryRealInput.replace(",", "."));
  const costoDeliveryValido =
    costoDeliveryParsed !== null && Number.isFinite(costoDeliveryParsed) && costoDeliveryParsed >= 0;

  const handleConfirmar = async () => {
    if (guardando) return;
    if (!archivo && !preview) {
      setErrorLocal("Selecciona o toma una foto de la entrega primero.");
      return;
    }
    if (sinPedido && !aceptaSinPedido) {
      setErrorLocal(
        "Este chat no tiene pedido. Regístrelo primero (Enviar a taller) o marque que confirma la entrega sin pedido."
      );
      return;
    }
    if (!costoDeliveryValido || costoDeliveryParsed === null) {
      setErrorLocal(
        "Ingresa el valor real pagado al delivery (puede ser 0). Es obligatorio para el cálculo de comisiones."
      );
      return;
    }

    const negNorm = negocio.trim().toLowerCase();
    setGuardando(true);
    setErrorLocal(null);

    try {
      let urlFinal = (preview || "").trim();

      if (archivo) {
        const optimizado = await optimizarImagenParaWeb(archivo, 1600, 0.85);
        const bytes = new Uint8Array(await optimizado.arrayBuffer());
        const tipoFinal = (optimizado.type || archivo.type || "image/jpeg").toLowerCase();
        const esPng = tipoFinal.includes("png") || archivo.name.toLowerCase().endsWith(".png");
        const ext: "jpg" | "png" = esPng ? "png" : "jpg";
        const contentType = esPng ? "image/png" : "image/jpeg";

        const supabase = crearClienteNavegador();
        const up = await subirArchivoOperativoStorage(
          supabase,
          "evidencias-entregas",
          negNorm,
          bytes,
          ext,
          contentType
        );
        if (!up.ok) {
          setErrorLocal(`No se pudo subir la foto: ${up.error}`);
          return;
        }
        urlFinal = up.publicUrl;
      }

      if (!/^https?:\/\//i.test(urlFinal)) {
        setErrorLocal("La foto no pudo subirse correctamente. Intenta seleccionarla de nuevo.");
        return;
      }

      const res = await registrarFotoEntregaPedidoYConfirmarAction({
        negocio: negNorm,
        ordenTallerId: objetivo.ordenTallerId ?? null,
        codigoOrden: objetivo.codigoOrden ?? null,
        conversacionId: objetivo.conversacionId ?? null,
        fotoUrl: urlFinal,
        costoDeliveryRealUsd: Math.round(costoDeliveryParsed * 100) / 100,
        enviarConfirmacionWhatsapp: enviarWa,
        mensajeConfirmacion: mensajeWa,
      });

      if (!res.ok) {
        setErrorLocal(res.error);
        return;
      }

      onCerrar();
      await onExito({
        codigoOrden: objetivo.codigoOrden ?? null,
        whatsappEnviado: res.whatsappEnviado,
        aviso: res.aviso,
        fotoUrl: urlFinal,
        chatCerrado: res.chatCerrado,
        datosVentaLimpios: res.datosVentaLimpios ?? null,
      });
    } catch (err) {
      setErrorLocal(
        err instanceof Error ? err.message : "Error inesperado al guardar la foto de entrega."
      );
    } finally {
      setGuardando(false);
    }
  };

  const etiquetaTitulo = objetivo.codigoOrden || pedidoDetectado
    ? `📸 Foto de entrega · ${objetivo.codigoOrden || pedidoDetectado}`
    : objetivo.nombreCliente
      ? `📸 Foto de entrega · ${objetivo.nombreCliente}`
      : "📸 Foto de entrega";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Subir foto de entrega"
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
          maxWidth: "460px",
          maxHeight: "92vh",
          overflowY: "auto",
          background: "#FFFFFF",
          borderRadius: "16px",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
          padding: "18px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <strong style={{ fontSize: "0.95rem", color: "#1F1C19" }}>{etiquetaTitulo}</strong>
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            aria-label="Cerrar"
            style={{
              border: "none",
              background: "transparent",
              cursor: guardando ? "not-allowed" : "pointer",
              color: "#57524C",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {sinPedido && (
          <div
            role="alert"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "11px 12px",
              borderRadius: "10px",
              background: "#FFF7ED",
              border: "1.5px solid #F59E0B",
              color: "#7C2D12",
              fontSize: "0.8rem",
              lineHeight: 1.45,
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: "1px", color: "#C2410C" }} />
              <span>
                <strong>Este chat no tiene un pedido registrado.</strong> Si confirma la entrega así, la venta no
                queda en Pedidos, Caja ni reportes. Lo recomendable es cerrar esto y registrar el pedido con
                «Enviar a taller».
              </span>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={aceptaSinPedido}
                onChange={(e) => {
                  setAceptaSinPedido(e.target.checked);
                  setErrorLocal(null);
                }}
              />
              <span>Confirmar la entrega sin pedido (el chat queda con la alerta «Sin pedido»)</span>
            </label>
          </div>
        )}

        {errorLocal && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
              padding: "9px 11px",
              borderRadius: "10px",
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#991B1B",
              fontSize: "0.79rem",
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: "1px" }} />
            <span>{errorLocal}</span>
          </div>
        )}

        <input
          ref={inputGaleriaRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            handleSeleccionArchivo(f);
          }}
        />

        <input
          ref={inputCamaraRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            handleSeleccionArchivo(f);
          }}
        />

        <button
          type="button"
          onClick={() => inputGaleriaRef.current?.click()}
          disabled={guardando}
          title="Seleccionar foto desde tu dispositivo"
          aria-label="Seleccionar foto de entrega"
          style={{
            width: "100%",
            padding: preview ? "8px" : "20px 12px",
            borderRadius: "12px",
            border: "1.5px dashed #86EFAC",
            background: "#F0FDF4",
            color: "#166534",
            fontSize: "0.82rem",
            fontWeight: 700,
            cursor: guardando ? "wait" : "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "8px",
          }}
        >
          {preview ? (
            <img
              src={preview}
              alt="Vista previa de entrega"
              style={{ maxWidth: "100%", maxHeight: "200px", borderRadius: "8px", objectFit: "contain" }}
            />
          ) : (
            <>
              <Upload size={22} />
              <span>Seleccionar foto del dispositivo</span>
            </>
          )}
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <button
            type="button"
            onClick={() => inputGaleriaRef.current?.click()}
            disabled={guardando}
            title="Elegir una foto guardada en tu dispositivo"
            aria-label="Elegir foto"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "8px 10px",
              borderRadius: "9px",
              border: "1px solid #86EFAC",
              background: "#FFFFFF",
              color: "#166534",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: guardando ? "wait" : "pointer",
            }}
          >
            <Upload size={14} />
            <span>Elegir foto</span>
          </button>
          <button
            type="button"
            onClick={() => inputCamaraRef.current?.click()}
            disabled={guardando}
            title="Abrir la cámara para tomar la foto ahora"
            aria-label="Tomar foto"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "8px 10px",
              borderRadius: "9px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: guardando ? "wait" : "pointer",
            }}
          >
            <Camera size={14} />
            <span>Tomar foto</span>
          </button>
        </div>

        <div
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            border: costoDeliveryValido ? "1px solid #86EFAC" : "1.5px solid #F59E0B",
            background: costoDeliveryValido ? "#F0FDF4" : "#FFFBEB",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <label
              htmlFor="costo-delivery-real-modal"
              style={{ fontSize: "0.78rem", fontWeight: 800, color: "#1F1C19" }}
            >
              Valor real pagado al delivery (USD) *
            </label>
            <div style={{ display: "inline-flex", gap: "5px" }}>
              <button
                type="button"
                disabled={guardando}
                onClick={() => {
                  setCostoDeliveryRealInput("0");
                  setErrorLocal(null);
                }}
                style={{
                  padding: "2px 8px",
                  borderRadius: "999px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#3A3530",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Usar $0
              </button>
              {costoDeliveryEstimado != null && costoDeliveryEstimado > 0 && (
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    setCostoDeliveryRealInput(costoDeliveryEstimado.toFixed(2));
                    setErrorLocal(null);
                  }}
                  style={{
                    padding: "2px 8px",
                    borderRadius: "999px",
                    border: "1px solid #86EFAC",
                    background: "#FFFFFF",
                    color: "#166534",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Usar ${costoDeliveryEstimado.toFixed(2)}
                </button>
              )}
            </div>
          </div>
          <input
            id="costo-delivery-real-modal"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            required
            placeholder="Ej: 4.50 o 0 si no tuvo costo"
            value={costoDeliveryRealInput}
            onChange={(e) => {
              setCostoDeliveryRealInput(e.target.value);
              setErrorLocal(null);
            }}
            disabled={guardando}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.86rem",
              fontWeight: 700,
              fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          <span style={{ fontSize: "0.7rem", color: "#57524C", lineHeight: 1.35 }}>
            Obligatorio (puede ser $0). Para comisiones se descuenta este valor + $3.00 fijos.
            {costoDeliveryEstimado != null ? ` Envío estimado en pedido: $${costoDeliveryEstimado.toFixed(2)}.` : ""}
          </span>
        </div>

        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "0.8rem",
            fontWeight: 700,
            color: "#1F1C19",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={enviarWa}
            onChange={(e) => setEnviarWa(e.target.checked)}
            disabled={guardando}
          />
          <span>Enviar confirmación por WhatsApp al cliente</span>
        </label>

        {enviarWa && (
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {avisoSaludo && (
              <span style={{ fontSize: "0.72rem", color: "#57524C" }}>{avisoSaludo}</span>
            )}
            <textarea
              rows={5}
              value={mensajeWa}
              onChange={(e) => setMensajeWa(e.target.value)}
              disabled={guardando}
              style={{
                width: "100%",
                padding: "9px 11px",
                borderRadius: "10px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                fontSize: "0.8rem",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            style={{
              padding: "8px 14px",
              borderRadius: "9px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "#FFFFFF",
              color: "#3A3530",
              fontSize: "0.8rem",
              fontWeight: 600,
              cursor: guardando ? "not-allowed" : "pointer",
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmar()}
            disabled={guardando || (!archivo && !preview) || !costoDeliveryValido || (sinPedido && !aceptaSinPedido)}
            style={{
              padding: "8px 16px",
              borderRadius: "9px",
              border: "none",
              background: "#16A34A",
              color: "#FFFFFF",
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor:
                guardando
                  ? "wait"
                  : !archivo && !preview
                    ? "not-allowed"
                    : !costoDeliveryValido || (sinPedido && !aceptaSinPedido)
                      ? "not-allowed"
                      : "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              opacity:
                guardando || (!archivo && !preview) || !costoDeliveryValido || (sinPedido && !aceptaSinPedido)
                  ? 0.6
                  : 1,
            }}
          >
            {guardando && <Loader2 size={14} />}
            <span>
              {guardando
                ? "Guardando…"
                : enviarWa
                  ? "Guardar y enviar"
                  : "Guardar foto"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
