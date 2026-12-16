"use client";

import React, { useState } from "react";
import {
  Bot,
  Calendar,
  Clock,
  FileText,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { etiquetaCanalMensajeria, extraerSegmentosMultimediaMensaje } from "../omnicanal";
import type { DatosChatCompartidoPublico } from "../acciones-omnicanal";

export interface PropsVistaChatCompartidoPublico {
  datos: DatosChatCompartidoPublico;
}

function nombreMarcaNegocio(negocio: string): string {
  const n = (negocio || "tinkay").trim().toLowerCase();
  if (n.includes("tinkay")) return "Tinkay Floristería";
  if (n.includes("margarita")) return "Margaritas Floristería";
  if (n.includes("fastfix")) return "FastFix Home";
  return "Tranqi";
}

function formatearFechaHoraEc(iso?: string | null): string {
  if (!iso) return "";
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

/**
 * Vista pública de solo lectura para un chat compartido mediante token seguro
 * (`/chat-compartido/[token]`). No permite enviar mensajes ni editar datos.
 */
export function VistaChatCompartidoPublico({ datos }: PropsVistaChatCompartidoPublico) {
  const [imagenAmpliada, setImagenAmpliada] = useState<string | null>(null);
  const { conversacion, enlace, mensajes } = datos;
  const marca = nombreMarcaNegocio(conversacion.negocio);
  const pedido = conversacion.resumenPedido;
  const tieneResumenPedido = Boolean(
    pedido &&
      (pedido.producto ||
        pedido.fechaEntrega ||
        pedido.franjaHora ||
        pedido.sector ||
        pedido.codigoPedido)
  );

  return (
    <main
      style={{
        minHeight: "100dvh",
        background: "#F5F2EC",
        padding: "16px 12px 40px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        color: "#1F1C19",
      }}
    >
      <div
        style={{
          maxWidth: "760px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        {/* Cabecera de solo lectura */}
        <header
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "14px 16px",
            boxShadow: "0 4px 16px rgba(31, 28, 25, 0.05)",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: "#173D2B",
                  color: "#FFFFFF",
                  fontSize: "0.7rem",
                  fontWeight: 800,
                }}
              >
                <ShieldCheck size={12} />
                <span>{marca}</span>
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: "#F0FDF4",
                  border: "1px solid #BBF7D0",
                  color: "#166534",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                }}
              >
                <MessageSquare size={11} />
                <span>{etiquetaCanalMensajeria(conversacion.canal)}</span>
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: "#FAF6EE",
                  border: "1px solid #E5D5B5",
                  color: "#745622",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                }}
              >
                <Lock size={11} />
                <span>Solo lectura</span>
              </span>
            </div>

            {enlace.expiraEn && (
              <span style={{ fontSize: "0.72rem", color: "#6E6861", fontWeight: 600 }}>
                Vigente hasta: {formatearFechaHoraEc(enlace.expiraEn)}
              </span>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 800, color: "#1F1C19" }}>
                {conversacion.remitenteNombre}
              </h1>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                  marginTop: "3px",
                  fontSize: "0.76rem",
                  color: "#57524C",
                }}
              >
                {conversacion.remitenteTelefono && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                    <Phone size={12} />
                    <span>{conversacion.remitenteTelefono}</span>
                  </span>
                )}
                <span>{mensajes.length} mensajes</span>
                {enlace.creadoPorNombre && <span>Compartido por {enlace.creadoPorNombre}</span>}
              </div>
            </div>
          </div>

          {tieneResumenPedido && pedido && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "6px",
                paddingTop: "8px",
                borderTop: "1px solid #EFECE6",
              }}
            >
              {pedido.codigoPedido && (
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: "8px",
                    background: "#F4F8F5",
                    border: "1px solid #CEDDD3",
                    color: "#1F4D36",
                  }}
                >
                  #{pedido.codigoPedido}
                </span>
              )}
              {pedido.producto && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    padding: "3px 8px",
                    borderRadius: "8px",
                    background: "#FAF8F5",
                    border: "1px solid #E6E2DA",
                    color: "#221E1B",
                  }}
                >
                  <Package size={12} />
                  <span>{pedido.producto}</span>
                </span>
              )}
              {pedido.fechaEntrega && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    padding: "3px 8px",
                    borderRadius: "8px",
                    background: "#FAF8F5",
                    border: "1px solid #E6E2DA",
                    color: "#221E1B",
                  }}
                >
                  <Calendar size={12} />
                  <span>{pedido.fechaEntrega}</span>
                </span>
              )}
              {pedido.franjaHora && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    padding: "3px 8px",
                    borderRadius: "8px",
                    background: "#FAF8F5",
                    border: "1px solid #E6E2DA",
                    color: "#221E1B",
                  }}
                >
                  <Clock size={12} />
                  <span>{pedido.franjaHora}</span>
                </span>
              )}
              {pedido.sector && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    padding: "3px 8px",
                    borderRadius: "8px",
                    background: "#FAF8F5",
                    border: "1px solid #E6E2DA",
                    color: "#221E1B",
                  }}
                >
                  <MapPin size={12} />
                  <span>{pedido.sector}</span>
                </span>
              )}
            </div>
          )}
        </header>

        {/* Hilo de mensajes */}
        <section
          aria-label="Historial de mensajes compartido"
          style={{
            background: "#EFEBE3",
            border: "1px solid #E0DACF",
            borderRadius: "16px",
            padding: "16px 14px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {mensajes.length === 0 ? (
            <div
              style={{
                padding: "32px 16px",
                textAlign: "center",
                color: "#6E6861",
                fontSize: "0.86rem",
              }}
            >
              Esta conversación aún no tiene mensajes visibles.
            </div>
          ) : (
            mensajes.map((msg) => {
              const esCliente = msg.origen === "CLIENTE";
              const esNota = msg.origen === "NOTA_INTERNA";
              const esBot = msg.origen === "BOT_ARIA";
              const segmentos = extraerSegmentosMultimediaMensaje(msg.contenido || "");
              const urlsEnTexto = new Set(
                segmentos.filter((s) => s.tipo === "imagen").map((s) => s.url)
              );
              const imgsExtra: string[] = [];
              if (msg.imagenUrl && !urlsEnTexto.has(msg.imagenUrl)) {
                imgsExtra.push(msg.imagenUrl);
                urlsEnTexto.add(msg.imagenUrl);
              }
              for (const u of msg.imagenesUrls || []) {
                if (u && !urlsEnTexto.has(u)) {
                  imgsExtra.push(u);
                  urlsEnTexto.add(u);
                }
              }

              return (
                <div
                  key={msg.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: esNota ? "center" : esCliente ? "flex-start" : "flex-end",
                  }}
                >
                  <div
                    style={{
                      maxWidth: esNota ? "92%" : "86%",
                      padding: "10px 13px",
                      borderRadius: esNota
                        ? "11px"
                        : esCliente
                          ? "4px 14px 14px 14px"
                          : "14px 4px 14px 14px",
                      background: esNota ? "#FFFBEB" : esCliente ? "#FFFFFF" : "#E6F4EA",
                      border: esNota
                        ? "1px dashed #F59E0B"
                        : esCliente
                          ? "1px solid #E5E0D6"
                          : "1px solid #C2E0CB",
                      boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        color: esNota ? "#92400E" : esCliente ? "#57524C" : "#1F4D36",
                      }}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                        {esBot ? <Bot size={12} /> : <User size={12} />}
                        <span>
                          {esNota
                            ? `Nota interna · ${msg.autorNombre || "Equipo"}`
                            : msg.autorNombre || (esCliente ? conversacion.remitenteNombre : marca)}
                        </span>
                      </span>
                      <span style={{ fontWeight: 500, color: "#78716C", whiteSpace: "nowrap" }}>
                        {formatearFechaHoraEc(msg.creadoEn)}
                      </span>
                    </div>

                    {/* Imágenes adjuntas extra */}
                    {imgsExtra.map((url, idx) => (
                      <button
                        key={`${msg.id}-img-${idx}`}
                        type="button"
                        onClick={() => setImagenAmpliada(url)}
                        style={{
                          padding: 0,
                          border: "none",
                          background: "transparent",
                          cursor: "zoom-in",
                          textAlign: "left",
                        }}
                      >
                        <img
                          src={url}
                          alt="Imagen compartida en el chat"
                          style={{
                            maxWidth: "100%",
                            maxHeight: "280px",
                            borderRadius: "10px",
                            objectFit: "cover",
                            display: "block",
                          }}
                        />
                      </button>
                    ))}

                    {/* Contenido del mensaje (texto + imágenes/audio/documento markdown) */}
                    {segmentos.map((seg, idx) =>
                      seg.tipo === "imagen" ? (
                        <button
                          key={`${msg.id}-seg-${idx}`}
                          type="button"
                          onClick={() => setImagenAmpliada(seg.url)}
                          style={{
                            padding: 0,
                            border: "none",
                            background: "transparent",
                            cursor: "zoom-in",
                            textAlign: "left",
                          }}
                        >
                          <img
                            src={seg.url}
                            alt={seg.alt || "Imagen del chat"}
                            style={{
                              maxWidth: "100%",
                              maxHeight: "280px",
                              borderRadius: "10px",
                              objectFit: "cover",
                              display: "block",
                            }}
                          />
                        </button>
                      ) : seg.tipo === "audio" ? (
                        <audio
                          key={`${msg.id}-seg-${idx}`}
                          controls
                          preload="none"
                          src={seg.url}
                          style={{ width: "100%", maxWidth: "300px", height: "36px" }}
                        />
                      ) : seg.tipo === "documento" ? (
                        <a
                          key={`${msg.id}-seg-${idx}`}
                          href={seg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "7px 10px",
                            borderRadius: "8px",
                            background: "#FFFFFF",
                            border: "1px solid #D6D3D1",
                            color: "#1F4D36",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            textDecoration: "none",
                          }}
                        >
                          <FileText size={14} />
                          <span>{seg.nombre || "Ver documento adjunto"}</span>
                        </a>
                      ) : (
                        <div
                          key={`${msg.id}-seg-${idx}`}
                          style={{
                            fontSize: "0.86rem",
                            lineHeight: 1.5,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            color: "#1F1C19",
                          }}
                        >
                          {seg.texto}
                        </div>
                      )
                    )}

                    {/* Audio */}
                    {msg.audioUrl && (
                      <audio
                        controls
                        preload="none"
                        src={msg.audioUrl}
                        style={{ width: "100%", maxWidth: "300px", height: "36px" }}
                      />
                    )}

                    {/* Documento */}
                    {msg.documentoUrl && (
                      <a
                        href={msg.documentoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 10px",
                          borderRadius: "8px",
                          background: "#FFFFFF",
                          border: "1px solid #D6D3D1",
                          color: "#1F4D36",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        <FileText size={14} />
                        <span>{msg.documentoNombre || "Ver documento adjunto"}</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>

        <footer
          style={{
            textAlign: "center",
            fontSize: "0.74rem",
            color: "#78716C",
            paddingTop: "4px",
          }}
        >
          Enlace compartido de solo lectura · {marca}
        </footer>
      </div>

      {/* Lightbox de imagen ampliada */}
      {imagenAmpliada && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Imagen ampliada"
          onClick={() => setImagenAmpliada(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <button
            type="button"
            onClick={() => setImagenAmpliada(null)}
            aria-label="Cerrar imagen"
            style={{
              position: "fixed",
              top: "16px",
              right: "16px",
              width: "38px",
              height: "38px",
              borderRadius: "999px",
              border: "none",
              background: "rgba(255, 255, 255, 0.92)",
              color: "#0F172A",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={20} />
          </button>
          <img
            src={imagenAmpliada}
            alt="Vista ampliada"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "95vw",
              maxHeight: "90vh",
              borderRadius: "12px",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.45)",
            }}
          />
        </div>
      )}
    </main>
  );
}
