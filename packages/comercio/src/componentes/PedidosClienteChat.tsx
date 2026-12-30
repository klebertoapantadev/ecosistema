"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CopyPlus, ExternalLink, Eye, History, Loader2, Package, Pencil, Plus } from "lucide-react";
import {
  obtenerPedidosClienteChatAction,
  reenviarMensajeAClienteWhatsappAction,
  volverAPedidoNuevoChatAction,
} from "../acciones-omnicanal";
import {
  construirUrlSeguimientoPedido,
  esPedidoClienteSinPagar,
  formatearFechaConDiaSemanaEspanol,
  franjaHoraEnTextoNatural,
  nivelEstadoPedidoCliente,
  type DatosVentaConversacion,
  type PedidoClienteChat,
} from "../omnicanal";

export interface PropsPedidosClienteChat {
  negocio: string;
  conversacionId: string;
  /** Código del pedido que el chat está trabajando ahora (datos_venta.codigoPedido). */
  codigoPedidoActual?: string | null;
  /** Último pedido enviado desde este chat (el chat ya pasó a un pedido nuevo). */
  codigoPedidoReciente?: string | null;
  /** Cambia para volver a leer los pedidos (tras enviar a taller o cambiar de pedido). */
  recargarClave?: number;
  /** El panel está cargando un pedido para editar. */
  cambiandoPedido?: boolean;
  /** Controla qué bloque mostrar: pendientes arriba, historial entregados abajo, o todos. */
  modo?: "todos" | "pendientes" | "historial";
  /** Cargar un pedido en los Campos de Venta para editarlo (se actualiza en Pedidos y Taller). */
  onEditarPedido?: (codigo: string) => void;
  /** Cargar los datos de un pedido (entregado o previo) como plantilla en un pedido NUEVO. */
  onClonarEnNuevoPedido?: (codigo: string) => void;
  /** Abrir el modal de foto de entrega y confirmación WhatsApp para un pedido. */
  onFotoEntregaPedido?: (pedido: PedidoClienteChat) => void;
  /** El pedido actual ya está pagado: se puede pasar a un pedido nuevo. */
  pedidoActualPagado?: boolean;
  dominioWeb?: string;
  onNuevoPedido?: (datosVenta: DatosVentaConversacion, pedidoAnterior: string | null) => void;
  onPedidosCargados?: (pedidos: PedidoClienteChat[]) => void;
  onNotificar?: (mensaje: string) => void;
}

// Últimos pedidos leídos por chat: al volver a un chat se muestran al instante y, si tienen más
// de 60 s, se actualizan en segundo plano (evita una consulta en cada cambio de chat).
const cachePedidosPorChat = new Map<string, { en: number; pedidos: PedidoClienteChat[] }>();
const VIGENCIA_CACHE_PEDIDOS_MS = 60 * 1000;

function colorEstado(p: PedidoClienteChat) {
  const nivel = nivelEstadoPedidoCliente(p.estadoTaller, p.enRuta);
  if (nivel >= 4 || !p.pendiente) return { fondo: "#E3F1E6", texto: "#2D4734" };
  if (nivel === 3) return { fondo: "#E0E7FF", texto: "#3730A3" };
  if (nivel === 2) return { fondo: "#E0ECF7", texto: "#1E4E79" };
  if (nivel === 1) return { fondo: "#F4EAD3", texto: "#7A5A12" };
  return { fondo: "#F2EFEA", texto: "#57524C" };
}

/** Fotos del arreglo y la tarjeta que tomó el taller, con botón para enviarlas al cliente. */
function FotosTallerDelPedido({
  negocio,
  conversacionId,
  pedido,
  onNotificar,
}: {
  negocio: string;
  conversacionId: string;
  pedido: PedidoClienteChat;
  onNotificar?: (mensaje: string) => void;
}) {
  const [enviando, setEnviando] = useState<"arreglo" | "tarjeta" | null>(null);
  const [enviadas, setEnviadas] = useState<Record<string, boolean>>({});
  const f = pedido.fotosTaller;
  if (!f || (!f.arregloUrl && !f.tarjetaUrl)) return null;
  const enviar = async (cual: "arreglo" | "tarjeta", urlFoto: string) => {
    setEnviando(cual);
    const res = await reenviarMensajeAClienteWhatsappAction({
      negocio,
      conversacionDestinoId: conversacionId,
      texto: cual === "tarjeta" ? "Le comparto la foto de su tarjeta 💌" : "Le comparto la foto de su arreglo 💐",
      imagenUrl: urlFoto,
      tituloImagen: cual === "tarjeta" ? `Tarjeta ${pedido.codigo}` : `Arreglo ${pedido.codigo}`,
    });
    setEnviando(null);
    if (res.ok) {
      setEnviadas((prev) => ({ ...prev, [cual]: true }));
      onNotificar?.(res.avisoWhatsApp ? `Aviso: ${res.avisoWhatsApp}` : "✅ Foto enviada al cliente.");
    } else {
      onNotificar?.(res.error);
    }
  };
  const fila = (cual: "arreglo" | "tarjeta", urlFoto: string | null, etiqueta: string) =>
    urlFoto ? (
      <div key={cual} style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
        <a href={urlFoto} target="_blank" rel="noopener noreferrer" title={`Ver foto: ${etiqueta}`}>
          <img
            src={urlFoto}
            alt={etiqueta}
            style={{ width: "34px", height: "34px", objectFit: "cover", borderRadius: "6px", border: "1px solid #E6E2DA", display: "block" }}
          />
        </a>
        <button
          type="button"
          disabled={enviando !== null}
          onClick={() => void enviar(cual, urlFoto)}
          title={`Enviar la foto ${cual === "tarjeta" ? "de la tarjeta" : "del arreglo"} al cliente por WhatsApp`}
          style={{
            padding: "2px 7px",
            borderRadius: "7px",
            border: "1px solid #C6DEC9",
            background: enviadas[cual] ? "#EAF3ED" : "#FFFFFF",
            color: "#1F352C",
            fontSize: "0.66rem",
            fontWeight: 700,
            cursor: enviando ? "wait" : "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "3px",
          }}
        >
          {enviando === cual ? <Loader2 size={10} className="eco-icono-girando" /> : null}
          {enviadas[cual] ? `${etiqueta} ✓` : `Enviar ${etiqueta.toLowerCase()}`}
        </button>
      </div>
    ) : null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", paddingTop: "3px" }}>
      <span style={{ fontSize: "0.66rem", color: "#57524C", fontWeight: 700 }}>📷 Taller:</span>
      {fila("arreglo", f.arregloUrl, "Arreglo")}
      {fila("tarjeta", f.tarjetaUrl, "Tarjeta")}
    </div>
  );
}

/** Enlace al pedido en Pedidos tienda, con su detalle abierto. */
export function urlPanelPedido(codigo: string): string {
  return `/panel/pedidos?pedido=${encodeURIComponent(codigo)}&abrir=1`;
}

/**
 * Pedidos del cliente (por chat o por teléfono) con su estado, y botón para empezar un
 * pedido nuevo sin perder la relación con los pedidos pendientes de entrega.
 */
export function PedidosClienteChat({
  negocio,
  conversacionId,
  codigoPedidoActual,
  codigoPedidoReciente,
  recargarClave = 0,
  cambiandoPedido = false,
  modo = "todos",
  onEditarPedido,
  onClonarEnNuevoPedido,
  onFotoEntregaPedido,
  pedidoActualPagado = false,
  dominioWeb = "https://www.tinkay.net",
  onNuevoPedido,
  onPedidosCargados,
  onNotificar,
}: PropsPedidosClienteChat) {
  const enCacheInicial = cachePedidosPorChat.get(conversacionId) ?? null;
  const [pedidos, setPedidos] = useState<PedidoClienteChat[]>(enCacheInicial?.pedidos ?? []);
  const [cargando, setCargando] = useState<boolean>(!enCacheInicial);
  const [error, setError] = useState<string | null>(null);
  const [confirmandoNuevo, setConfirmandoNuevo] = useState<boolean>(false);
  const [creandoNuevo, setCreandoNuevo] = useState<boolean>(false);
  const [verSinPagar, setVerSinPagar] = useState<boolean>(false);
  const [detalleAbiertoCodigo, setDetalleAbiertoCodigo] = useState<string | null>(null);

  const cargar = useCallback(
    async (forzar = false) => {
      const enCache = cachePedidosPorChat.get(conversacionId);
      if (enCache) {
        setPedidos(enCache.pedidos);
        setCargando(false);
        onPedidosCargados?.(enCache.pedidos);
        if (!forzar && Date.now() - enCache.en < VIGENCIA_CACHE_PEDIDOS_MS) return;
      } else {
        setCargando(true);
      }
      const res = await obtenerPedidosClienteChatAction({ negocio, conversacionId });
      setCargando(false);
      if (!res.ok) {
        setError(res.error);
        if (!enCache) {
          setPedidos([]);
          onPedidosCargados?.([]);
        }
        return;
      }
      cachePedidosPorChat.set(conversacionId, { en: Date.now(), pedidos: res.pedidos });
      setError(null);
      setPedidos(res.pedidos);
      onPedidosCargados?.(res.pedidos);
    },
    [negocio, conversacionId, onPedidosCargados]
  );

  // Al abrir el chat se usa la caché; si cambia el pedido del chat o se pide recargar, se lee de nuevo.
  const primeraCargaRef = useRef<string | null>(null);
  useEffect(() => {
    const esPrimera = primeraCargaRef.current !== conversacionId;
    primeraCargaRef.current = conversacionId;
    void cargar(!esPrimera);
  }, [cargar, conversacionId, codigoPedidoActual, recargarClave]);

  const handleNuevoPedido = async () => {
    if (!confirmandoNuevo) {
      setConfirmandoNuevo(true);
      return;
    }
    setCreandoNuevo(true);
    // Si se estaba editando un pedido y había un pedido nuevo a medio armar, se vuelve a ese.
    const res = await volverAPedidoNuevoChatAction({
      negocio,
      conversacionId,
      motivo: codigoPedidoActual
        ? `Se inició un pedido nuevo en este chat. El pedido ${codigoPedidoActual} sigue vinculado al cliente hasta su entrega.`
        : "Se inició un pedido nuevo en este chat.",
    });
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
    void cargar(true);
  };

  // Enlaces de pago que el cliente no pagó: no son reservas, van aparte y no cuentan como pendientes
  // (salvo el pedido en curso de este chat, que se muestra arriba como "Sin pagar").
  const esActualPedido = (p: PedidoClienteChat) =>
    Boolean(codigoPedidoActual) && codigoPedidoActual === p.codigo;
  const sinPagar = pedidos.filter((p) => esPedidoClienteSinPagar(p) && !esActualPedido(p));
  const pagados = pedidos.filter((p) => !esPedidoClienteSinPagar(p) || esActualPedido(p));
  const pendientes = pagados.filter((p) => p.pendiente && !esPedidoClienteSinPagar(p));
  const actualSinPagar = pagados.filter((p) => esPedidoClienteSinPagar(p));
  const entregados = pagados.filter((p) => !p.pendiente && !esPedidoClienteSinPagar(p));
  const puedeIniciarNuevo = pedidoActualPagado || Boolean(codigoPedidoActual);

  if (modo === "historial") {
    if (cargando || error || entregados.length === 0) {
      return null;
    }
    return (
      <section
        aria-label="Historial de pedidos entregados"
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
              fontSize: "0.75rem",
              color: "var(--ct-57524c, #57524C)",
            }}
          >
            <History size={13} /> Historial de pedidos
            <span
              style={{
                padding: "1px 7px",
                borderRadius: "999px",
                background: "#E3F1E6",
                color: "#2D4734",
                fontSize: "0.66rem",
              }}
            >
              {entregados.length}
            </span>
          </strong>
        </div>

        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
          {entregados.map((p) => {
            const color = colorEstado(p);
            const fechaTxt = p.fechaEntrega
              ? formatearFechaConDiaSemanaEspanol(String(p.fechaEntrega).slice(0, 10))
              : "";
            const franjaTxt = [
              franjaHoraEnTextoNatural(p.franjaHora),
              p.horaEspecifica ? `hora ${String(p.horaEspecifica).slice(0, 5)}` : "",
            ]
              .filter(Boolean)
              .join(" · ");
            const urlSeg = construirUrlSeguimientoPedido(dominioWeb, p.tokenSeguimiento);
            const abierto = detalleAbiertoCodigo === p.codigo;
            return (
              <li
                key={p.codigo}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  padding: "7px 8px",
                  borderRadius: "8px",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  border: "1px solid var(--cb-eee9e1, #EEE9E1)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.75rem", color: "var(--ct-221e1b, #221E1B)" }}>
                    {p.codigo}
                  </strong>
                  <span
                    style={{
                      padding: "1px 7px",
                      borderRadius: "999px",
                      background: color.fondo,
                      color: color.texto,
                      fontSize: "0.65rem",
                      fontWeight: 700,
                    }}
                  >
                    {p.estadoCliente || "Entregado"}
                  </span>
                  {typeof p.totalUsd === "number" && p.totalUsd > 0 && (
                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "#2D4734" }}>
                      ${p.totalUsd.toFixed(2)}
                    </span>
                  )}

                  <div style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <button
                      type="button"
                      onClick={() => setDetalleAbiertoCodigo(abierto ? null : p.codigo)}
                      title="Ver detalle completo de este pedido entregado"
                      aria-label={`Ver detalle ${p.codigo}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                        padding: "2px 7px",
                        borderRadius: "7px",
                        border: "1px solid var(--cb-d6d0c6, #D6D0C6)",
                        background: abierto ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                        color: abierto ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Eye size={11} /> Detalle
                    </button>

                    {onClonarEnNuevoPedido && (
                      <button
                        type="button"
                        disabled={cambiandoPedido}
                        onClick={() => onClonarEnNuevoPedido(p.codigo)}
                        title="Cargar estos datos en un pedido nuevo para repetir o editar"
                        aria-label={`Usar ${p.codigo} en nuevo pedido`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "3px",
                          padding: "2px 7px",
                          borderRadius: "7px",
                          border: "1px solid #C6DEC9",
                          background: "#EAF3ED",
                          color: "#1F352C",
                          fontSize: "0.66rem",
                          fontWeight: 700,
                          cursor: cambiandoPedido ? "wait" : "pointer",
                        }}
                      >
                        <CopyPlus size={11} /> En nuevo
                      </button>
                    )}
                  </div>
                </div>

                <span style={{ fontSize: "0.71rem", color: "var(--ct-57524c, #57524C)" }}>
                  {[p.producto, [fechaTxt, franjaTxt].filter(Boolean).join(", "), p.ubicacion]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <FotosTallerDelPedido
                  negocio={negocio}
                  conversacionId={conversacionId}
                  pedido={p}
                  onNotificar={onNotificar}
                />

                {abierto && (
                  <div
                    style={{
                      marginTop: "4px",
                      padding: "8px 9px",
                      borderRadius: "8px",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                      fontSize: "0.72rem",
                      color: "var(--ct-3a3530, #3A3530)",
                    }}
                  >
                    {p.producto && (
                      <div>
                        <strong>Arreglo:</strong> {p.producto}
                      </div>
                    )}
                    {(fechaTxt || franjaTxt) && (
                      <div>
                        <strong>Entrega:</strong> {[fechaTxt, franjaTxt].filter(Boolean).join(" · ")}
                      </div>
                    )}
                    {p.ubicacion && (
                      <div>
                        <strong>Ubicación:</strong> {p.ubicacion}
                      </div>
                    )}
                    {p.sala && (
                      <div>
                        <strong>Sala:</strong> {p.sala}
                      </div>
                    )}
                    {p.destinatario && (
                      <div>
                        <strong>Destinatario:</strong> {p.destinatario}
                      </div>
                    )}
                    {p.dedicatoria && (
                      <div>
                        <strong>Tarjeta:</strong> <em>“{p.dedicatoria}”</em>
                      </div>
                    )}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", paddingTop: "4px" }}>
                      <a
                        href={urlPanelPedido(p.codigo)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "0.69rem",
                          fontWeight: 700,
                          color: "#2D4734",
                          textDecoration: "underline",
                        }}
                      >
                        <ExternalLink size={11} /> Abrir en Pedidos
                      </a>
                      {urlSeg && (
                        <a
                          href={urlSeg}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "0.69rem",
                            fontWeight: 700,
                            color: "#57524C",
                            textDecoration: "underline",
                          }}
                        >
                          <ExternalLink size={11} /> Seguimiento web
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  const listaVisiblePrincipal =
    modo === "pendientes"
      ? [...actualSinPagar, ...pendientes, ...(verSinPagar ? sinPagar : [])]
      : [...actualSinPagar, ...pendientes, ...entregados, ...(verSinPagar ? sinPagar : [])];

  if (
    !cargando &&
    !error &&
    listaVisiblePrincipal.length === 0 &&
    sinPagar.length === 0 &&
    !puedeIniciarNuevo
  ) {
    return null;
  }

  return (
    <section
      aria-label={modo === "pendientes" ? "Pedidos pendientes" : "Pedidos del cliente"}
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
          <Package size={13} /> {modo === "pendientes" ? "Pedidos pendientes" : "Pedidos del cliente"}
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
      ) : listaVisiblePrincipal.length === 0 ? (
        <span style={{ fontSize: "0.72rem", color: "var(--ct-78716c, #78716C)" }}>
          Sin pedidos pendientes en curso.
        </span>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
          {listaVisiblePrincipal.map((p) => {
            const esSinPagar = esPedidoClienteSinPagar(p);
            const color = esSinPagar ? { fondo: "#F1F5F9", texto: "#64748B" } : colorEstado(p);
            const fechaTxt = p.fechaEntrega
              ? formatearFechaConDiaSemanaEspanol(String(p.fechaEntrega).slice(0, 10))
              : "";
            const franjaTxt =
              [franjaHoraEnTextoNatural(p.franjaHora), p.horaEspecifica ? `hora ${String(p.horaEspecifica).slice(0, 5)}` : ""]
                .filter(Boolean)
                .join(" · ");
            const url = construirUrlSeguimientoPedido(dominioWeb, p.tokenSeguimiento);
            const esActual = Boolean(codigoPedidoActual) && codigoPedidoActual === p.codigo;
            const esReciente = !esActual && Boolean(codigoPedidoReciente) && codigoPedidoReciente === p.codigo;
            const puedeEditar = Boolean(onEditarPedido) && Boolean(p.pendiente) && !esSinPagar && !esActual;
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
                  opacity: esSinPagar && !esActual ? 0.7 : 1,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  {esActual ? (
                    // El pedido en edición se abre con «Ver pedido» de los Campos de Venta (un solo enlace)
                    <strong style={{ fontSize: "0.76rem", color: "var(--ct-221e1b, #221E1B)" }}>
                      {p.codigo}
                    </strong>
                  ) : (
                    <a
                      href={urlPanelPedido(p.codigo)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Abrir este pedido en Pedidos tienda"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "var(--ct-221e1b, #221E1B)",
                        textDecoration: "underline",
                        textUnderlineOffset: "2px",
                      }}
                    >
                      {p.codigo}
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                  )}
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
                    {esSinPagar ? "Sin pagar · no reservado" : p.estadoCliente || "Agendado"}
                  </span>
                  {esActual ? (
                    <span style={{ fontSize: "0.66rem", color: "#2D4734", fontWeight: 700 }}>
                      En edición en este chat
                    </span>
                  ) : esReciente ? (
                    <span style={{ fontSize: "0.66rem", color: "#7A5A12", fontWeight: 700 }}>
                      Último enviado desde este chat
                    </span>
                  ) : null}
                  {onFotoEntregaPedido && !esSinPagar ? (
                    <button
                      type="button"
                      onClick={() => onFotoEntregaPedido(p)}
                      title="Subir foto de entrega y enviar confirmación al cliente"
                      aria-label={`Foto entrega ${p.codigo}`}
                      style={{
                        marginLeft: "auto",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                        padding: "2px 7px",
                        borderRadius: "7px",
                        border: "1px solid #86EFAC",
                        background: "#DCFCE7",
                        color: "#166534",
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Camera size={11} /> Foto entrega
                    </button>
                  ) : null}
                  {puedeEditar ? (
                    <button
                      type="button"
                      onClick={() => onEditarPedido?.(p.codigo)}
                      disabled={cambiandoPedido}
                      title="Cargar este pedido en los Campos de Venta para editarlo (se actualiza en Pedidos y Taller)"
                      aria-label={`Editar ${p.codigo}`}
                      style={{
                        marginLeft: onFotoEntregaPedido && !esSinPagar ? 0 : "auto",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                        padding: "2px 7px",
                        borderRadius: "7px",
                        border: "1px solid var(--cb-d6d0c6, #D6D0C6)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-2d4734, #2D4734)",
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        cursor: cambiandoPedido ? "wait" : "pointer",
                      }}
                    >
                      <Pencil size={11} /> Editar
                    </button>
                  ) : null}
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Abrir la página de seguimiento que ve el cliente"
                      style={{
                        marginLeft: puedeEditar || (onFotoEntregaPedido && !esSinPagar) ? 0 : "auto",
                        color: "var(--ct-57524c, #57524C)",
                        display: "inline-flex",
                      }}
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
                <FotosTallerDelPedido
                  negocio={negocio}
                  conversacionId={conversacionId}
                  pedido={p}
                  onNotificar={onNotificar}
                />
              </li>
            );
          })}
        </ul>
      )}
      {!cargando && !error && sinPagar.length > 0 ? (
        <button
          type="button"
          onClick={() => setVerSinPagar((v) => !v)}
          title="Enlaces de pago que el cliente abrió pero no pagó: no son pedidos reservados"
          style={{
            alignSelf: "flex-start",
            border: "none",
            background: "transparent",
            padding: 0,
            color: "var(--ct-78716c, #78716C)",
            fontSize: "0.7rem",
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          {verSinPagar
            ? "Ocultar enlaces sin pagar"
            : `${sinPagar.length} enlace${sinPagar.length === 1 ? "" : "s"} de pago sin pagar (no reservado${sinPagar.length === 1 ? "" : "s"})`}
        </button>
      ) : null}
    </section>
  );
}
