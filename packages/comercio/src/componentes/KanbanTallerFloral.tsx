"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { SelectConBuscador } from "@eco/datagrid";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  Loader2,
  MapPin,
  MessageSquare,
  Printer,
  X,
} from "lucide-react";
import {
  ETAPAS_KANBAN_TALLER,
  compararPedidosPorHorarioEntrega,
  formatearFechaHoraCabeceraPedido,
  formatearHorarioEntregaOrden,
  inferirClasificacionPedido,
  normalizarEtapaKanbanTaller,
  obtenerSiguienteEtapaTaller,
  sumarDiasYmd,
  type ClasificacionOperativaPedido,
  type EstadoOrdenTaller,
  type OrdenTrabajoTaller,
} from "../operaciones-taller";
import { InsigniaClasificacionPedido } from "./InsigniaClasificacionPedido";
import { ModalZoomImagen } from "./ModalZoomImagen";

export interface PropsKanbanTallerFloral {
  ordenes: OrdenTrabajoTaller[];
  hoyYmd: string;
  esSoloTaller?: boolean;
  idProcesando: string | null;
  onCambiarEstado: (orden: OrdenTrabajoTaller, nuevoEstado: EstadoOrdenTaller) => void;
  onAbrirDetalle: (orden: OrdenTrabajoTaller) => void;
  onImprimirTarjeta: (orden: OrdenTrabajoTaller) => void;
}

function resolverClasifOrden(o: OrdenTrabajoTaller): ClasificacionOperativaPedido {
  return inferirClasificacionPedido({
    clasificacionExplicita: o.clasificacionPedido,
    origenTipo: o.origenTipo,
    retiroEnLocal: o.retiroEnLocal,
    salaServicio: o.salaServicio,
    productoResumen: o.productoResumen,
    ubicacionEntrega: o.ubicacionEntrega,
    metodoPago: o.metodoPago,
    tarjetaTipo: o.tarjetaTipo,
    items: o.items,
  });
}

function insigniaDiaVentana(
  fechaYmd: string,
  hoyYmd: string
): { texto: string; bg: string; fg: string; border: string } {
  const f = (fechaYmd || "").slice(0, 10);
  const manana = sumarDiasYmd(hoyYmd, 1);
  const ayer = sumarDiasYmd(hoyYmd, -1);
  const hace2 = sumarDiasYmd(hoyYmd, -2);
  if (f === hoyYmd) {
    return { texto: "HOY", bg: "#DCFCE7", fg: "#166534", border: "#86EFAC" };
  }
  if (f === manana) {
    return { texto: "MAÑANA", bg: "#E0F2FE", fg: "#0369A1", border: "#7DD3FC" };
  }
  if (f === ayer) {
    return { texto: "AYER", bg: "#FEF3C7", fg: "#92400E", border: "#FCD34D" };
  }
  if (f === hace2) {
    return { texto: "HACE 2 DÍAS", bg: "#F3F4F6", fg: "#4B5563", border: "#D1D5DB" };
  }
  return { texto: f || "Sin fecha", bg: "#F4F2EE", fg: "#6E6861", border: "#E6E2DA" };
}

export function KanbanTallerFloral({
  ordenes,
  hoyYmd,
  esSoloTaller = false,
  idProcesando,
  onCambiarEstado,
  onAbrirDetalle,
  onImprimirTarjeta,
}: PropsKanbanTallerFloral) {
  const [mostrarAnteriores, setMostrarAnteriores] = useState(false);
  const [mostrarFuturos, setMostrarFuturos] = useState(false);
  const [ordenHorario, setOrdenHorario] = useState<"ASC" | "DESC">("ASC");
  const [imagenZoom, setImagenZoom] = useState<{ url: string; titulo: string } | null>(null);

  const hace2DiasYmd = useMemo(() => sumarDiasYmd(hoyYmd, -2), [hoyYmd]);
  const mananaYmd = useMemo(() => sumarDiasYmd(hoyYmd, 1), [hoyYmd]);

  const { enVentana, anteriores, futuros } = useMemo(() => {
    const vent: OrdenTrabajoTaller[] = [];
    const ant: OrdenTrabajoTaller[] = [];
    const fut: OrdenTrabajoTaller[] = [];

    for (const o of ordenes) {
      if (o.estadoTaller === "ANULADO") continue;
      const f = (o.fechaEntrega || "").slice(0, 10);
      if (!f || (f >= hace2DiasYmd && f <= mananaYmd)) {
        vent.push(o);
      } else if (f < hace2DiasYmd) {
        ant.push(o);
      } else {
        fut.push(o);
      }
    }

    const ordenar = (arr: OrdenTrabajoTaller[]) =>
      [...arr].sort((a, b) => {
        const cmp = compararPedidosPorHorarioEntrega(a, b, {
          respetarPrioridadManual: ordenHorario === "ASC",
          hoyYmd,
          enviarHechosAlFinal: false,
        });
        return ordenHorario === "ASC" ? cmp : -cmp;
      });

    return {
      enVentana: ordenar(vent),
      anteriores: [...ant].sort((a, b) => (b.fechaEntrega || "").localeCompare(a.fechaEntrega || "")),
      futuros: ordenar(fut),
    };
  }, [ordenes, hace2DiasYmd, mananaYmd, hoyYmd, ordenHorario]);

  const columnasPorEtapa = useMemo(() => {
    const mapa = new Map<EstadoOrdenTaller, OrdenTrabajoTaller[]>();
    for (const etapa of ETAPAS_KANBAN_TALLER) {
      mapa.set(etapa.estadoTaller, []);
    }
    for (const o of enVentana) {
      const et = normalizarEtapaKanbanTaller(o.estadoTaller, o.estadoPago);
      const lista = mapa.get(et);
      if (lista) lista.push(o);
    }
    return mapa;
  }, [enVentana]);

  const resumirPorEtapa = (lista: OrdenTrabajoTaller[]) => {
    const conteo = new Map<string, number>();
    for (const o of lista) {
      const et = normalizarEtapaKanbanTaller(o.estadoTaller, o.estadoPago);
      const def = ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === et);
      const label = def ? def.etiquetaCorta : et;
      conteo.set(label, (conteo.get(label) ?? 0) + 1);
    }
    return Array.from(conteo.entries());
  };

  const resumenAnteriores = useMemo(() => resumirPorEtapa(anteriores), [anteriores]);
  const resumenFuturos = useMemo(() => resumirPorEtapa(futuros), [futuros]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {/* Franja superior: ventana activa + resúmenes pequeños en color tenue de Anteriores y Futuros */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "10px",
          alignItems: "start",
        }}
      >
        {/* Resumen tenue: Anteriores (> 2 días atrás) */}
        <div
          style={{
            background: "var(--cf-f8f7f4, #F8F7F4)",
            border: "1px dashed var(--cb-dcd7ce, #DCD7CE)",
            borderRadius: "12px",
            padding: "9px 12px",
            color: "var(--ct-78716c, #78716C)",
            opacity: 0.9,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#6E6861" }}>
                Anteriores (&gt;2 días atrás)
              </span>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  padding: "1px 7px",
                  borderRadius: "999px",
                  background: "#EAE6DF",
                  color: "#57524C",
                }}
              >
                {anteriores.length}
              </span>
            </div>
            {anteriores.length > 0 && (
              <button
                type="button"
                onClick={() => setMostrarAnteriores((v) => !v)}
                title="Mostrar u ocultar pedidos anteriores a los últimos 2 días"
                aria-label={mostrarAnteriores ? "Ocultar anteriores" : "Ver anteriores"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  border: "1px solid #D6D1C8",
                  background: "#FFFFFF",
                  color: "#6E6861",
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <span>{mostrarAnteriores ? "Ocultar" : "Ver"}</span>
                {mostrarAnteriores ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            )}
          </div>

          {anteriores.length === 0 ? (
            <div style={{ fontSize: "0.71rem", marginTop: "4px", color: "#9C948A" }}>
              Sin pedidos anteriores.
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "6px" }}>
              {resumenAnteriores.map(([lbl, n]) => (
                <span
                  key={lbl}
                  style={{
                    fontSize: "0.67rem",
                    padding: "1px 6px",
                    borderRadius: "6px",
                    background: "#EFECE6",
                    color: "#6E6861",
                  }}
                >
                  {lbl}: {n}
                </span>
              ))}
            </div>
          )}

          {mostrarAnteriores && anteriores.length > 0 && (
            <div
              style={{
                marginTop: "8px",
                paddingTop: "8px",
                borderTop: "1px solid #E6E2DA",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
                maxHeight: "190px",
                overflowY: "auto",
              }}
            >
              {anteriores.slice(0, 40).map((o) => {
                const et = normalizarEtapaKanbanTaller(o.estadoTaller, o.estadoPago);
                const def = ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === et);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onAbrirDetalle(o)}
                    title={`Abrir pedido ${o.codigo}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "5px 8px",
                      borderRadius: "8px",
                      border: "1px solid #E6E2DA",
                      background: "#FFFFFF",
                      color: "#57524C",
                      fontSize: "0.72rem",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      <strong>{o.fechaEntrega?.slice(5)}</strong> · {o.codigo} · {o.productoResumen}
                    </span>
                    <span
                      style={{
                        flexShrink: 0,
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: "999px",
                        background: def?.colorFondo ?? "#EFECE6",
                        color: def?.colorTexto ?? "#57524C",
                      }}
                    >
                      {def?.etiqueta ?? et}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Resumen tenue: Futuros (> mañana) */}
        <div
          style={{
            background: "var(--cf-f8f7f4, #F8F7F4)",
            border: "1px dashed var(--cb-dcd7ce, #DCD7CE)",
            borderRadius: "12px",
            padding: "9px 12px",
            color: "var(--ct-78716c, #78716C)",
            opacity: 0.9,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#6E6861" }}>
                Futuros (&gt;mañana)
              </span>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  padding: "1px 7px",
                  borderRadius: "999px",
                  background: "#EAE6DF",
                  color: "#57524C",
                }}
              >
                {futuros.length}
              </span>
            </div>
            {futuros.length > 0 && (
              <button
                type="button"
                onClick={() => setMostrarFuturos((v) => !v)}
                title="Mostrar u ocultar pedidos futuros posteriores a mañana"
                aria-label={mostrarFuturos ? "Ocultar futuros" : "Ver futuros"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  border: "1px solid #D6D1C8",
                  background: "#FFFFFF",
                  color: "#6E6861",
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <span>{mostrarFuturos ? "Ocultar" : "Ver"}</span>
                {mostrarFuturos ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            )}
          </div>

          {futuros.length === 0 ? (
            <div style={{ fontSize: "0.71rem", marginTop: "4px", color: "#9C948A" }}>
              Sin pedidos futuros programados.
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "6px" }}>
              {resumenFuturos.map(([lbl, n]) => (
                <span
                  key={lbl}
                  style={{
                    fontSize: "0.67rem",
                    padding: "1px 6px",
                    borderRadius: "6px",
                    background: "#EFECE6",
                    color: "#6E6861",
                  }}
                >
                  {lbl}: {n}
                </span>
              ))}
            </div>
          )}

          {mostrarFuturos && futuros.length > 0 && (
            <div
              style={{
                marginTop: "8px",
                paddingTop: "8px",
                borderTop: "1px solid #E6E2DA",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
                maxHeight: "190px",
                overflowY: "auto",
              }}
            >
              {futuros.slice(0, 40).map((o) => {
                const et = normalizarEtapaKanbanTaller(o.estadoTaller, o.estadoPago);
                const def = ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === et);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onAbrirDetalle(o)}
                    title={`Abrir pedido ${o.codigo}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "5px 8px",
                      borderRadius: "8px",
                      border: "1px solid #E6E2DA",
                      background: "#FFFFFF",
                      color: "#57524C",
                      fontSize: "0.72rem",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      <strong>{o.fechaEntrega?.slice(5)}</strong> · {o.codigo} · {o.productoResumen}
                    </span>
                    <span
                      style={{
                        flexShrink: 0,
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: "999px",
                        background: def?.colorFondo ?? "#EFECE6",
                        color: def?.colorTexto ?? "#57524C",
                      }}
                    >
                      {def?.etiqueta ?? et}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Indicador de ventana activa del tablero Kanban */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          flexWrap: "wrap",
          fontSize: "0.76rem",
          color: "var(--ct-57524c, #57524C)",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <Calendar size={14} />
          <span>
            Mostrando ventana activa (<strong>hace 2 días</strong> a <strong>mañana</strong>:{" "}
            {hace2DiasYmd} → {mananaYmd}) · <strong>{enVentana.length}</strong> pedido
            {enVentana.length === 1 ? "" : "s"}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setOrdenHorario((prev) => (prev === "ASC" ? "DESC" : "ASC"))}
          title="Ordenar columnas según la fecha y hora de entrega"
          aria-label="Ordenar por fecha y hora de entrega"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "4px 10px",
            borderRadius: "8px",
            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
            background: "var(--cf-ffffff, #FFFFFF)",
            color: "var(--ct-2e2a26, #2E2A26)",
            fontSize: "0.73rem",
            fontWeight: 700,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <Clock size={12} />
          <span>{ordenHorario === "ASC" ? "Entrega: Próxima ↑" : "Entrega: Última ↓"}</span>
        </button>
      </div>

      {/* Tablero Kanban horizontal — solo muestra estados con pedidos */}
      {(() => {
        const etapasVisibles = ETAPAS_KANBAN_TALLER.filter(
          (etapa) => (columnasPorEtapa.get(etapa.estadoTaller) ?? []).length > 0
        );
        if (etapasVisibles.length === 0) {
          return (
            <div
              style={{
                padding: "28px 16px",
                borderRadius: "12px",
                border: "1px dashed var(--cb-dcd7ce, #DCD7CE)",
                background: "var(--cf-f8f7f4, #F8F7F4)",
                textAlign: "center",
                fontSize: "0.82rem",
                color: "var(--ct-9c948a, #9C948A)",
              }}
            >
              Sin pedidos en la ventana activa.
            </div>
          );
        }
        return (
          <div
            style={{
              display: "grid",
              gridAutoFlow: "column",
              gridAutoColumns: "minmax(258px, 1fr)",
              gap: "10px",
              overflowX: "auto",
              paddingBottom: "8px",
              alignItems: "start",
            }}
          >
            {etapasVisibles.map((etapa) => {
              const tarjetas = columnasPorEtapa.get(etapa.estadoTaller) ?? [];
              return (
                <section
              key={etapa.estadoTaller}
              aria-label={`Columna ${etapa.etiqueta}`}
              style={{
                background: "var(--cf-f8f7f4, #F8F7F4)",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                borderTop: `3px solid ${etapa.colorTexto}`,
                borderRadius: "12px",
                padding: "10px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                minHeight: "220px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "6px",
                }}
              >
                <span
                  style={{
                    fontSize: "0.8rem",
                    fontWeight: 800,
                    color: etapa.colorTexto,
                  }}
                >
                  {etapa.etiqueta}
                </span>
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: etapa.colorFondo,
                    color: etapa.colorTexto,
                    border: `1px solid ${etapa.colorBorde}`,
                  }}
                >
                  {tarjetas.length}
                </span>
              </div>

              {tarjetas.length === 0 ? (
                <div
                  style={{
                    padding: "18px 10px",
                    borderRadius: "9px",
                    border: "1px dashed var(--cb-dcd7ce, #DCD7CE)",
                    textAlign: "center",
                    fontSize: "0.74rem",
                    color: "var(--ct-9c948a, #9C948A)",
                  }}
                >
                  Sin pedidos
                </div>
              ) : (
                tarjetas.map((o) => {
                  const clasif = resolverClasifOrden(o);
                  const esExeq = clasif === "EXEQUIALES";
                  const diaBadge = insigniaDiaVentana(o.fechaEntrega, hoyYmd);
                  const horario = formatearHorarioEntregaOrden({
                    franjaHoraria: o.franjaHoraria,
                    horaEspecifica: o.horaEspecifica,
                    esExequiales: esExeq,
                  });
                  const imgRef =
                    o.fotoReferenciaUrl ||
                    o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl)?.fotoReferenciaUrl ||
                    o.items.find((it) => it.imagenUrl)?.imagenUrl ||
                    null;
                  const etapaActual = normalizarEtapaKanbanTaller(o.estadoTaller, o.estadoPago);
                  const siguiente = obtenerSiguienteEtapaTaller(etapaActual);
                  const proc = idProcesando === o.id;

                  return (
                    <article
                      key={o.id}
                      style={{
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        borderRadius: "10px",
                        padding: "9px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "7px",
                        boxShadow: "0 1px 3px rgba(24, 24, 27, 0.05)",
                      }}
                    >
                      {/* Fila 1: Día + Horario + Abrir */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "5px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
                          <span
                            style={{
                              fontSize: "0.66rem",
                              fontWeight: 800,
                              padding: "1px 6px",
                              borderRadius: "999px",
                              background: diaBadge.bg,
                              color: diaBadge.fg,
                              border: `1px solid ${diaBadge.border}`,
                            }}
                          >
                            {diaBadge.texto}
                          </span>
                          <span
                            style={{
                              fontSize: "0.69rem",
                              fontWeight: 600,
                              color: "var(--ct-57524c, #57524C)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                          >
                            <Clock size={10} />
                            {horario}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onAbrirDetalle(o)}
                          title={`Abrir detalle completo de ${o.codigo}`}
                          aria-label={`Abrir ${o.codigo}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            padding: "2px 7px",
                            borderRadius: "6px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "var(--cf-f8f7f4, #F8F7F4)",
                            color: "var(--ct-1f1c19, #1F1C19)",
                            fontSize: "0.69rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <Eye size={11} />
                          <span>Abrir</span>
                        </button>
                      </div>

                      {/* Fila 2: Foto + Código + Clasificación + Producto */}
                      <div
                        onClick={() => onAbrirDetalle(o)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault();
                            onAbrirDetalle(o);
                          }
                        }}
                        style={{
                          display: "flex",
                          gap: "8px",
                          alignItems: "flex-start",
                          cursor: "pointer",
                        }}
                      >
                        {imgRef && (
                          <img
                            src={imgRef}
                            alt={o.productoResumen}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setImagenZoom({ url: imgRef, titulo: `${o.codigo} · ${o.productoResumen}` });
                            }}
                            title="Ampliar foto de referencia"
                            style={{
                              width: "46px",
                              height: "46px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-dcd8d0, #DCD8D0)",
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", gap: "3px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                            <strong style={{ fontSize: "0.75rem", color: "#1F1C19" }}>
                              {o.codigo}
                            </strong>
                            <InsigniaClasificacionPedido clasificacion={clasif} compacto />
                          </div>
                          <div
                            style={{
                              fontSize: "0.78rem",
                              fontWeight: 700,
                              color: "var(--ct-221e1b, #221E1B)",
                              lineHeight: 1.28,
                            }}
                          >
                            {o.productoResumen}
                          </div>
                        </div>
                      </div>

                      {/* Fila 3: Destinatario / Sector */}
                      <div
                        style={{
                          fontSize: "0.72rem",
                          color: "var(--ct-57524c, #57524C)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "2px",
                        }}
                      >
                        <strong style={{ color: "var(--ct-3a3530, #3A3530)" }}>
                          {esExeq
                            ? `${o.salaServicio || "Sala pendiente"} · ${o.destinatarioFallecido || o.clienteSolicita}`
                            : o.destinatarioFallecido || o.clienteSolicita}
                        </strong>
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {o.retiroEnLocal
                            ? "Retiro en Tienda"
                            : [o.sectorReparto, o.ubicacionEntrega].filter(Boolean).join(" · ") || "Sin dirección"}
                        </span>
                      </div>

                      {/* Fila 4: Selector cronológico de estado (1..6) */}
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                        <SelectConBuscador
                          value={etapaActual}
                          disabled={proc}
                          ordenarAlfabeticamente={false}
                          umbralBuscador={99}
                          onChange={(e) =>
                            onCambiarEstado(o, e.target.value as EstadoOrdenTaller)
                          }
                          aria-label={`Estado de ${o.codigo}`}
                          style={{
                            width: "100%",
                            padding: "5px 8px",
                            borderRadius: "8px",
                            border: `1px solid ${etapa.colorBorde}`,
                            background: etapa.colorFondo,
                            color: etapa.colorTexto,
                            fontSize: "0.73rem",
                            fontWeight: 700,
                            cursor: proc ? "wait" : "pointer",
                          }}
                        >
                          {ETAPAS_KANBAN_TALLER.map((op) => (
                            <option key={op.estadoTaller} value={op.estadoTaller}>
                              {op.etiqueta}
                            </option>
                          ))}
                        </SelectConBuscador>

                        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                          {siguiente && (
                            <button
                              type="button"
                              disabled={proc}
                              onClick={() => onCambiarEstado(o, siguiente.estadoTaller)}
                              title={`Avanzar a ${siguiente.etiqueta}`}
                              aria-label={`Pasar a ${siguiente.etiquetaCorta}`}
                              style={{
                                flex: 1,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "4px",
                                padding: "5px 8px",
                                borderRadius: "7px",
                                border: "none",
                                background: "#2F4737",
                                color: "#FFFFFF",
                                fontSize: "0.71rem",
                                fontWeight: 700,
                                cursor: proc ? "wait" : "pointer",
                              }}
                            >
                              {proc ? (
                                <Loader2 size={11} />
                              ) : (
                                <ArrowRight size={11} />
                              )}
                              <span>{siguiente.etiquetaCorta}</span>
                            </button>
                          )}

                          {!esExeq && (
                            <button
                              type="button"
                              onClick={() => onImprimirTarjeta(o)}
                              title="Imprimir tarjeta dedicatoria"
                              aria-label="Imprimir Tarjeta"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "5px 8px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-3a3530, #3A3530)",
                                fontSize: "0.71rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              <Printer size={11} />
                              <span>Tarjeta</span>
                            </button>
                          )}

                          {!esSoloTaller && o.conversacionId && (
                            <Link
                              href={`/panel/conversaciones?chat=${encodeURIComponent(o.conversacionId)}`}
                              title="Abrir chat del cliente"
                              aria-label="Ver chat"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "5px 7px",
                                borderRadius: "7px",
                                border: "1px solid #C6DFD2",
                                background: "#ECFDF3",
                                color: "#1B5E42",
                                fontSize: "0.7rem",
                                fontWeight: 700,
                                textDecoration: "none",
                              }}
                            >
                              <MessageSquare size={11} />
                            </Link>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          );
        })}
          </div>
        );
      })()}

      {imagenZoom && (
        <ModalZoomImagen
          url={imagenZoom.url}
          titulo={imagenZoom.titulo}
          onCerrar={() => setImagenZoom(null)}
        />
      )}
    </div>
  );
}

export interface PropsModalDetalleOrdenTaller {
  orden: OrdenTrabajoTaller | null;
  hoyYmd: string;
  esSoloTaller?: boolean;
  procesando?: boolean;
  onCerrar: () => void;
  onCambiarEstado: (orden: OrdenTrabajoTaller, nuevoEstado: EstadoOrdenTaller) => void;
  onImprimirTarjeta: (orden: OrdenTrabajoTaller) => void;
}

export function ModalDetalleOrdenTaller({
  orden,
  hoyYmd,
  esSoloTaller = false,
  procesando = false,
  onCerrar,
  onCambiarEstado,
  onImprimirTarjeta,
}: PropsModalDetalleOrdenTaller) {
  const [imagenZoom, setImagenZoom] = useState<{ url: string; titulo: string } | null>(null);
  const [mostrarValorAdmin, setMostrarValorAdmin] = useState(false);

  if (!orden) return null;

  const clasif = resolverClasifOrden(orden);
  const esExeq = clasif === "EXEQUIALES";
  const etapaActual = normalizarEtapaKanbanTaller(orden.estadoTaller, orden.estadoPago);
  const etapaDef =
    ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === etapaActual) ?? ETAPAS_KANBAN_TALLER[0]!;
  const siguiente = obtenerSiguienteEtapaTaller(etapaActual);
  const cabeceraFecha = formatearFechaHoraCabeceraPedido({
    fechaEntrega: orden.fechaEntrega,
    franjaHoraria: orden.franjaHoraria,
    horaEspecifica: orden.horaEspecifica,
    hoyYmd,
    esExequiales: esExeq,
  });
  const imgPrincipal =
    orden.fotoReferenciaUrl ||
    orden.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl)?.fotoReferenciaUrl ||
    orden.items.find((it) => it.imagenUrl)?.imagenUrl ||
    null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle del pedido ${orden.codigo}`}
      onClick={onCerrar}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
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
          width: "min(640px, 100%)",
          maxHeight: "90vh",
          overflowY: "auto",
          background: "var(--cf-ffffff, #FFFFFF)",
          borderRadius: "16px",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          boxShadow: "0 20px 50px rgba(15, 23, 42, 0.28)",
          padding: "18px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        {/* Cabecera */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "1.05rem", color: "#1F1C19" }}>{orden.codigo}</strong>
              <InsigniaClasificacionPedido clasificacion={clasif} />
              <span
                style={{
                  fontSize: "0.73rem",
                  fontWeight: 700,
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: cabeceraFecha.esHoy ? "#DCFCE7" : "#FEF3C7",
                  color: cabeceraFecha.esHoy ? "#166534" : "#92400E",
                  border: `1px solid ${cabeceraFecha.esHoy ? "#86EFAC" : "#FCD34D"}`,
                }}
              >
                {cabeceraFecha.texto}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            title="Cerrar detalle"
            aria-label="Cerrar"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              color: "#3A3530",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Barra de cambio de estado cronológico */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
            padding: "10px 12px",
            borderRadius: "10px",
            background: "var(--cf-f8f7f4, #F8F7F4)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          }}
        >
          <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#57524C" }}>Estado:</span>
          <div style={{ flex: 1, minWidth: "180px" }}>
            <SelectConBuscador
              value={etapaActual}
              disabled={procesando}
              ordenarAlfabeticamente={false}
              umbralBuscador={99}
              onChange={(e) => onCambiarEstado(orden, e.target.value as EstadoOrdenTaller)}
              aria-label={`Estado de ${orden.codigo}`}
              style={{
                width: "100%",
                padding: "6px 10px",
                borderRadius: "8px",
                border: `1px solid ${etapaDef.colorBorde}`,
                background: etapaDef.colorFondo,
                color: etapaDef.colorTexto,
                fontSize: "0.8rem",
                fontWeight: 700,
              }}
            >
              {ETAPAS_KANBAN_TALLER.map((op) => (
                <option key={op.estadoTaller} value={op.estadoTaller}>
                  {op.etiqueta}
                </option>
              ))}
            </SelectConBuscador>
          </div>
          {siguiente && (
            <button
              type="button"
              disabled={procesando}
              onClick={() => onCambiarEstado(orden, siguiente.estadoTaller)}
              title={`Avanzar a ${siguiente.etiqueta}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 12px",
                borderRadius: "8px",
                border: "none",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: procesando ? "wait" : "pointer",
              }}
            >
              {procesando ? <Loader2 size={13} /> : <ArrowRight size={13} />}
              <span>{siguiente.etiquetaCorta}</span>
            </button>
          )}
        </div>

        {/* 1) Producto y Extras */}
        <div
          style={{
            padding: "12px",
            borderRadius: "10px",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <strong style={{ fontSize: "0.82rem", color: "#1F1C19" }}>1. Producto y Extras</strong>
          <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
            {imgPrincipal && (
              <img
                src={imgPrincipal}
                alt={orden.productoResumen}
                onClick={() =>
                  setImagenZoom({ url: imgPrincipal, titulo: `${orden.codigo} · ${orden.productoResumen}` })
                }
                title="Clic para ampliar foto de referencia"
                style={{
                  width: "84px",
                  height: "84px",
                  objectFit: "cover",
                  borderRadius: "10px",
                  border: "1px solid var(--cb-dcd8d0, #DCD8D0)",
                  cursor: "zoom-in",
                  flexShrink: 0,
                }}
              />
            )}
            <div style={{ flex: 1, fontSize: "0.82rem", color: "#221E1B", display: "flex", flexDirection: "column", gap: "4px" }}>
              <strong>{orden.productoResumen}</strong>
              {orden.colores && (
                <span>
                  <strong>Colores:</strong> {orden.colores}
                </span>
              )}
              {orden.extras && (
                <span>
                  <strong>Extras:</strong> {orden.extras}
                </span>
              )}
              {orden.observaciones && (
                <span style={{ color: "#745622" }}>
                  <strong>Notas:</strong> {orden.observaciones}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 2) Tarjeta Dedicatoria */}
        {!esExeq && (
          <div
            style={{
              padding: "12px",
              borderRadius: "10px",
              border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
              background: "var(--cf-faf6ee, #FAF6EE)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <strong style={{ fontSize: "0.82rem", color: "#745622" }}>2. Tarjeta Dedicatoria</strong>
              <button
                type="button"
                onClick={() => onImprimirTarjeta(orden)}
                title="Imprimir tarjeta"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "5px 10px",
                  borderRadius: "7px",
                  border: "none",
                  background: "#221E1B",
                  color: "#FFFFFF",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Printer size={12} />
                <span>Imprimir</span>
              </button>
            </div>
            <div style={{ fontSize: "0.82rem", color: "#3A3530", whiteSpace: "pre-wrap" }}>
              {orden.dedicatoria?.trim() || "Sin dedicatoria registrada."}
            </div>
          </div>
        )}

        {/* 3) Datos de Entrega y Mapa */}
        <div
          style={{
            padding: "12px",
            borderRadius: "10px",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            fontSize: "0.82rem",
          }}
        >
          <strong style={{ color: "#1F1C19" }}>3. Datos de Entrega y Mapa</strong>
          <div>
            <strong>Solicita:</strong> {orden.clienteSolicita || "—"}
          </div>
          <div>
            <strong>{esExeq ? "Persona Fallecida:" : "Recibe:"}</strong>{" "}
            {orden.destinatarioFallecido || "—"}
          </div>
          {orden.salaServicio && (
            <div>
              <strong>Sala:</strong> {orden.salaServicio}
            </div>
          )}
          {orden.sectorReparto && (
            <div>
              <strong>Sector:</strong> {orden.sectorReparto}
            </div>
          )}
          <div>
            <strong>Dirección:</strong>{" "}
            {orden.retiroEnLocal ? "Retiro en Tienda" : orden.ubicacionEntrega || "—"}
          </div>
          {!orden.retiroEnLocal && (
            orden.enlaceMapa ? (
              <a
                href={orden.enlaceMapa}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  color: "#1B5E42",
                  fontWeight: 700,
                  textDecoration: "none",
                  marginTop: "2px",
                }}
              >
                <MapPin size={14} />
                <span>Abrir en Google Maps</span>
                <ExternalLink size={12} />
              </a>
            ) : (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  color: "#B45309",
                  background: "#FEF3C7",
                  border: "1px solid #FCD34D",
                  padding: "4px 8px",
                  borderRadius: "7px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  width: "fit-content",
                }}
              >
                <AlertTriangle size={13} />
                <span>Sin enlace de Google Maps</span>
              </div>
            )
          )}
        </div>

        {/* 4) Chat y Valor (respetando visibilidad de Taller) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            {!esSoloTaller && orden.conversacionId && (
              <Link
                href={`/panel/conversaciones?chat=${encodeURIComponent(orden.conversacionId)}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #C6DFD2",
                  background: "#ECFDF3",
                  color: "#1B5E42",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                <MessageSquare size={13} />
                <span>Ver chat</span>
              </Link>
            )}
            {!esSoloTaller && orden.totalUsd != null && Number(orden.totalUsd) > 0 && (
              mostrarValorAdmin ? (
                <span
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    background: "#F4F2EE",
                    border: "1px solid #DCD7CE",
                    fontSize: "0.8rem",
                    fontWeight: 800,
                    color: "#1F1C19",
                  }}
                >
                  Total: ${Number(orden.totalUsd).toFixed(2)}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setMostrarValorAdmin(true)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "1px solid #D5CFC4",
                    background: "#FFFFFF",
                    color: "#57524C",
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Mostrar valor
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={onCerrar}
            style={{
              padding: "7px 14px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              color: "#1F1C19",
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Cerrar
          </button>
        </div>
      </div>

      {imagenZoom && (
        <ModalZoomImagen
          url={imagenZoom.url}
          titulo={imagenZoom.titulo}
          onCerrar={() => setImagenZoom(null)}
        />
      )}
    </div>
  );
}
