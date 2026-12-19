"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, Loader2, Package, Plus } from "lucide-react";
import {
  iniciarNuevoPedidoChatAction,
  obtenerPedidosClienteChatAction,
} from "../acciones-omnicanal";
import {
  construirUrlSeguimientoPedido,
  formatearFechaConDiaSemanaEspanol,
  franjaHoraEnTextoNatural,
  type DatosVentaConversacion,
  type PedidoClienteChat,
} from "../omnicanal";

export interface PropsPedidosClienteChat {
  negocio: string;
  conversacionId: string;
  /** Código del pedido que el chat está trabajando ahora (datos_venta.codigoPedido). */
  codigoPedidoActual?: string | null;
  /** El pedido actual ya está pagado: se puede pasar a un pedido nuevo. */
  pedidoActualPagado?: boolean;
  dominioWeb?: string;
  onNuevoPedido?: (datosVenta: DatosVentaConversacion, pedidoAnterior: string | null) => void;
  onNotificar?: (mensaje: string) => void;
}

function colorEstado(estadoCliente: string | null | undefined, pendiente: boolean | undefined) {
  if (!pendiente) return { fondo: "#E3F1E6", texto: "#2D4734" };
  if (estadoCliente === "En camino" || estadoCliente === "Listo para entrega") {
    return { fondo: "#E0ECF7", texto: "#1E4E79" };
  }
  if (estadoCliente === "En preparación") return { fondo: "#F4EAD3", texto: "#7A5A12" };
  return { fondo: "#F2EFEA", texto: "#57524C" };
}

/**
 * Pedidos del cliente (por chat o por teléfono) con su estado, y botón para empezar un
 * pedido nuevo sin perder la relación con los pedidos pendientes de entrega.
 */
export function PedidosClienteChat({
  negocio,
  conversacionId,
  codigoPedidoActual,
  pedidoActualPagado = false,
  dominioWeb = "https://www.tinkay.net",
  onNuevoPedido,
  onNotificar,
}: PropsPedidosClienteChat) {
  const [pedidos, setPedidos] = useState<PedidoClienteChat[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmandoNuevo, setConfirmandoNuevo] = useState<boolean>(false);
  const [creandoNuevo, setCreandoNuevo] = useState<boolean>(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    const res = await obtenerPedidosClienteChatAction({ negocio, conversacionId });
    setCargando(false);
    if (!res.ok) {
      setError(res.error);
      setPedidos([]);
      return;
    }
    setError(null);
    setPedidos(res.pedidos);
  }, [negocio, conversacionId]);

  useEffect(() => {
    void cargar();
  }, [cargar, codigoPedidoActual]);

  const handleNuevoPedido = async () => {
    if (!confirmandoNuevo) {
      setConfirmandoNuevo(true);
      return;
    }
    setCreandoNuevo(true);
    const res = await iniciarNuevoPedidoChatAction({ negocio, conversacionId });
    setCreandoNuevo(false);
    setConfirmandoNuevo(false);
    if (!res.ok) {
      onNotificar?.(`No se pudo iniciar el pedido nuevo: ${res.error}`);
      return;
    }
    onNuevoPedido?.(res.datosVenta, res.pedidoAnteriorCodigo);
    onNotificar?.(
      res.pedidoAnteriorCodigo
        ? `Pedido nuevo iniciado. ${res.pedidoAnteriorCodigo} sigue pendiente de entrega.`
        : "Pedido nuevo iniciado."
    );
    void cargar();
  };

  const pendientes = pedidos.filter((p) => p.pendiente);
  const entregados = pedidos.filter((p) => !p.pendiente);
  const puedeIniciarNuevo = pedidoActualPagado || Boolean(codigoPedidoActual);

  if (!cargando && !error && pedidos.length === 0 && !puedeIniciarNuevo) {
    return null;
  }

  return (
    <section
      aria-label="Pedidos del cliente"
      style={{
        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
        borderRadius: "10px",
        padding: "9px 10px",
        display: "flex",
        flexDirection: "column",
        gap: "7px",
        background: "var(--cf-fbfaf8, #FBFAF8)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
        <strong
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            fontSize: "0.76rem",
            color: "var(--ct-221e1b, #221E1B)",
          }}
        >
          <Package size={13} /> Pedidos del cliente
          {pendientes.length > 0 ? (
            <span
              style={{
                padding: "1px 7px",
                borderRadius: "999px",
                background: "#F4EAD3",
                color: "#7A5A12",
                fontSize: "0.68rem",
              }}
            >
              {pendientes.length} pendiente{pendientes.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </strong>
        {puedeIniciarNuevo ? (
          <button
            type="button"
            onClick={() => void handleNuevoPedido()}
            onBlur={() => setConfirmandoNuevo(false)}
            disabled={creandoNuevo}
            title="Vaciar los Campos de Venta para un pedido nuevo; los pedidos anteriores quedan vinculados al cliente"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "4px 9px",
              borderRadius: "8px",
              border: confirmandoNuevo ? "1px solid #B45309" : "1px solid var(--cb-d6d0c6, #D6D0C6)",
              background: confirmandoNuevo ? "#FFF7ED" : "var(--cf-ffffff, #FFFFFF)",
              color: confirmandoNuevo ? "#9A3412" : "var(--ct-2d4734, #2D4734)",
              fontSize: "0.72rem",
              fontWeight: 700,
              cursor: creandoNuevo ? "wait" : "pointer",
            }}
          >
            {creandoNuevo ? <Loader2 size={12} /> : <Plus size={12} />}
            {confirmandoNuevo ? "¿Confirmar nuevo pedido?" : "Nuevo pedido"}
          </button>
        ) : null}
      </div>

      {cargando ? (
        <span style={{ fontSize: "0.72rem", color: "var(--ct-78716c, #78716C)" }}>Cargando pedidos…</span>
      ) : error ? (
        <span style={{ fontSize: "0.72rem", color: "#9A3412" }}>{error}</span>
      ) : pedidos.length === 0 ? (
        <span style={{ fontSize: "0.72rem", color: "var(--ct-78716c, #78716C)" }}>
          El pedido en curso todavía no está registrado en el taller.
        </span>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
          {[...pendientes, ...entregados].map((p) => {
            const color = colorEstado(p.estadoCliente, p.pendiente);
            const fechaTxt = p.fechaEntrega
              ? formatearFechaConDiaSemanaEspanol(String(p.fechaEntrega).slice(0, 10))
              : "";
            const franjaTxt = franjaHoraEnTextoNatural(p.franjaHora);
            const url = construirUrlSeguimientoPedido(dominioWeb, p.tokenSeguimiento);
            const esActual = Boolean(codigoPedidoActual) && codigoPedidoActual === p.codigo;
            return (
              <li
                key={p.codigo}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                  padding: "6px 8px",
                  borderRadius: "8px",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  border: esActual ? "1px solid #2D4734" : "1px solid var(--cb-eee9e1, #EEE9E1)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.76rem", color: "var(--ct-221e1b, #221E1B)" }}>{p.codigo}</strong>
                  <span
                    style={{
                      padding: "1px 7px",
                      borderRadius: "999px",
                      background: color.fondo,
                      color: color.texto,
                      fontSize: "0.66rem",
                      fontWeight: 700,
                    }}
                  >
                    {p.estadoCliente || "Agendado"}
                  </span>
                  {esActual ? (
                    <span style={{ fontSize: "0.66rem", color: "#2D4734", fontWeight: 700 }}>En curso en este chat</span>
                  ) : null}
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Abrir la página de seguimiento que ve el cliente"
                      style={{ marginLeft: "auto", color: "var(--ct-57524c, #57524C)", display: "inline-flex" }}
                    >
                      <ExternalLink size={12} />
                    </a>
                  ) : null}
                </div>
                <span style={{ fontSize: "0.72rem", color: "var(--ct-44403c, #44403C)" }}>
                  {[p.producto, [fechaTxt, franjaTxt].filter(Boolean).join(", "), p.ubicacion]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
