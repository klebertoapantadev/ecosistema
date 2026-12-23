"use client";

// Sección «Factura electrónica» dentro del detalle de un pedido (Tinkay, PLT-006).
// La factura es bajo demanda: una línea «Flores Naturales», IVA 0 %, por el total del pedido.
// Estilos en línea (AGENTS.md regla 17).

import React, { useCallback, useEffect, useState } from "react";
import {
  facturarPedidoBajoDemandaAction,
  obtenerFacturaPedidoAction,
  type CompradorComprobanteSri,
  type FacturaPedidoSri,
} from "../acciones-comprobantes-sri";
import type { PedidoTiendaRegistrado } from "../acciones-logistica";
import { FormularioComprador } from "./BandejaComprobantesSri";

const ESTADO_TEXTO: Record<string, { texto: string; fondo: string; color: string }> = {
  BORRADOR: { texto: "Borrador", fondo: "#FFF4E5", color: "#8A4B00" },
  PENDIENTE: { texto: "Enviando al SRI", fondo: "#EEF2FB", color: "#2B4A8B" },
  RECIBIDO: { texto: "Esperando autorización", fondo: "#EEF2FB", color: "#2B4A8B" },
  AUTORIZADO: { texto: "Autorizada por el SRI", fondo: "#EAF6EE", color: "#1F6B3A" },
  DEVUELTO: { texto: "Devuelta por el SRI", fondo: "#FDECEC", color: "#A12A2A" },
  NO_AUTORIZADO: { texto: "No autorizada", fondo: "#FDECEC", color: "#A12A2A" },
  ERROR: { texto: "Error al enviar", fondo: "#FDECEC", color: "#A12A2A" },
  ANULADO: { texto: "Anulada", fondo: "#F1EFEB", color: "#57524C" },
};

const FORMAS_PAGO: Array<{ valor: string; texto: string }> = [
  { valor: "20", texto: "Transferencia / depósito" },
  { valor: "19", texto: "Tarjeta de crédito" },
  { valor: "16", texto: "Tarjeta de débito" },
  { valor: "01", texto: "Efectivo" },
];

function formaPagoPorDefecto(metodo: string): string {
  const m = (metodo || "").toLowerCase();
  if (m.includes("plux") || m.includes("tarjeta") || m.includes("credito") || m.includes("crédito")) return "19";
  if (m.includes("debito") || m.includes("débito")) return "16";
  if (m.includes("efectivo")) return "01";
  return "20";
}

function compradorDesdePedido(p: PedidoTiendaRegistrado): CompradorComprobanteSri {
  const id = (p.compradorIdentificacion || "").replace(/\s/g, "");
  const valido = /^[0-9]{10}$/.test(id) || /^[0-9]{10}001$/.test(id);
  return {
    tipo_identificacion: /^[0-9]{10}001$/.test(id) ? "04" : "05",
    identificacion: valido && !/^9+$/.test(id) ? id : "",
    razon_social: p.compradorNombre || "",
    direccion: "",
    correo: p.compradorCorreo || "",
    telefono: p.compradorTelefono || "",
  };
}

export function SeccionFacturaPedidoSri({
  negocio,
  pedido,
}: {
  negocio: string;
  pedido: PedidoTiendaRegistrado;
}) {
  const [factura, setFactura] = useState<FacturaPedidoSri | null>(null);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [formaPago, setFormaPago] = useState(() => formaPagoPorDefecto(pedido.metodoPago));

  const cargar = useCallback(async () => {
    setCargando(true);
    const res = await obtenerFacturaPedidoAction(negocio, pedido.id);
    if (res.ok) setFactura(res.factura);
    else setError(res.error);
    setCargando(false);
  }, [negocio, pedido.id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const total = Number(pedido.total || 0);
  const puedeFacturar =
    !factura || factura.estado === "ANULADO" || factura.estado === "NO_AUTORIZADO";
  const etiqueta = factura ? ESTADO_TEXTO[factura.estado] ?? ESTADO_TEXTO.PENDIENTE : null;

  return (
    <section
      style={{
        background: "var(--cf-f8f7f4, #F8F7F4)",
        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
        borderRadius: "12px",
        padding: "13px 15px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <strong style={{ fontSize: "0.9rem", color: "var(--ct-221e1b, #221E1B)" }}>Factura electrónica</strong>
        {etiqueta && (
          <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "3px 8px", borderRadius: "999px", background: etiqueta.fondo, color: etiqueta.color }}>
            {etiqueta.texto}
            {factura?.ambiente === 1 ? " · Pruebas" : ""}
          </span>
        )}
      </div>

      {cargando ? (
        <span style={{ fontSize: "0.82rem", color: "var(--ct-57524c, #57524C)" }}>Consultando…</span>
      ) : factura && !puedeFacturar ? (
        <div style={{ fontSize: "0.85rem", color: "var(--ct-221e1b, #221E1B)", display: "flex", flexDirection: "column", gap: "4px" }}>
          <span>
            {factura.numero ? `N° ${factura.numero}` : "Sin número todavía"} · ${factura.total.toFixed(2)} ·{" "}
            {factura.comprador?.razon_social || "—"}
            {factura.comprador?.identificacion && factura.comprador.tipo_identificacion !== "07"
              ? ` (${factura.comprador.identificacion})`
              : ""}
          </span>
          {factura.mensajes.length > 0 && (
            <span style={{ color: "#A12A2A", fontSize: "0.8rem" }}>
              {factura.mensajes[0]?.mensaje}
              {factura.mensajes[0]?.informacionAdicional ? ` — ${factura.mensajes[0].informacionAdicional}` : ""}
            </span>
          )}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {factura.urlRide && (
              <a href={factura.urlRide} target="_blank" rel="noopener noreferrer" style={{ fontSize: "0.8rem", fontWeight: 700, color: "#2F4737" }}>
                Descargar RIDE (PDF)
              </a>
            )}
            {factura.urlXml && (
              <a href={factura.urlXml} target="_blank" rel="noopener noreferrer" style={{ fontSize: "0.8rem", fontWeight: 700, color: "#2F4737" }}>
                Descargar XML
              </a>
            )}
            <button
              type="button"
              onClick={() => void cargar()}
              style={{ fontSize: "0.8rem", border: "none", background: "none", color: "#2F4737", cursor: "pointer", padding: 0, textDecoration: "underline" }}
            >
              Actualizar estado
            </button>
          </div>
          {(factura.estado === "DEVUELTO" || factura.estado === "ERROR") && (
            <span style={{ fontSize: "0.78rem", color: "var(--ct-57524c, #57524C)" }}>
              Puedes reenviarla o corregir el comprador en Finanzas → Facturación.
            </span>
          )}
        </div>
      ) : (
        <>
          <span style={{ fontSize: "0.82rem", color: "var(--ct-57524c, #57524C)" }}>
            {factura?.estado === "NO_AUTORIZADO"
              ? "La factura anterior no fue autorizada. Puedes emitir una nueva."
              : factura?.estado === "ANULADO"
                ? "La factura anterior está anulada. Puedes emitir una nueva."
                : "Este pedido no está facturado."}{" "}
            Se emitirá por <strong>${total.toFixed(2)}</strong> con un solo detalle: <strong>Flores Naturales</strong>, sin IVA (0 %).
          </span>
          {!abierto ? (
            <button
              type="button"
              onClick={() => {
                setAbierto(true);
                setAviso(null);
                setError(null);
              }}
              style={{
                alignSelf: "flex-start",
                padding: "8px 14px",
                borderRadius: "8px",
                border: "1px solid #221E1B",
                background: "#221E1B",
                color: "#FFFFFF",
                fontSize: "0.85rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Facturar pedido
            </button>
          ) : (
            <>
              <label style={{ fontSize: "0.78rem", color: "var(--ct-57524c, #57524C)", maxWidth: "260px" }}>
                Forma de pago
                <select
                  value={formaPago}
                  onChange={(e) => setFormaPago(e.target.value)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid var(--cb-e6e2da, #E6E2DA)", fontSize: "0.875rem", background: "#FFFFFF" }}
                >
                  {FORMAS_PAGO.map((f) => (
                    <option key={f.valor} value={f.valor}>
                      {f.texto}
                    </option>
                  ))}
                </select>
              </label>
              <FormularioComprador
                inicial={compradorDesdePedido(pedido)}
                importe={total}
                textoBoton={`Emitir factura por $${total.toFixed(2)}`}
                ocupado={enviando}
                onCancelar={() => setAbierto(false)}
                onEnviar={async (comprador) => {
                  setEnviando(true);
                  setError(null);
                  const res = await facturarPedidoBajoDemandaAction({
                    negocio,
                    pedidoId: pedido.id,
                    comprador,
                    formaPago,
                  });
                  setEnviando(false);
                  if (res.ok) {
                    setAbierto(false);
                    setAviso(
                      `Factura ${res.numero ?? ""} enviada al SRI. La autorización suele tardar unos minutos y el cliente la recibe por correo.`,
                    );
                    await cargar();
                  } else {
                    setError(res.error);
                  }
                }}
              />
            </>
          )}
        </>
      )}

      {error && <span role="alert" style={{ fontSize: "0.82rem", color: "#A12A2A" }}>{error}</span>}
      {aviso && !error && <span style={{ fontSize: "0.82rem", color: "#1F6B3A" }}>{aviso}</span>}
    </section>
  );
}
