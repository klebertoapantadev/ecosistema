"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Inbox,
  MessageSquare,
  MousePointerClick,
  ShoppingBag,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";
import { obtenerEstadisticasRespuestasYClicsAction } from "../acciones-omnicanal";
import {
  etiquetaCanalMensajeria,
  evaluarRequiereAtencionHumanaConversacion,
  obtenerDefinicionMotivoCierre,
  type CanalOmnicanal,
  type ContactoUnificadoOmnicanal,
  type ConversacionOmnicanal,
  type EstadisticasRespuestasYClicsOmnicanal,
  type MetricasOmnicanal,
  type MiembroEquipoOmnicanal,
} from "../omnicanal";
import type { PedidoTiendaRegistrado } from "../acciones-logistica";

type PeriodoUsoChats = "hoy" | "7d" | "30d" | "todo";

export interface PropsPanelEstadisticasUsoChats {
  negocio?: string;
  conversaciones: ConversacionOmnicanal[];
  pedidosWeb: Array<PedidoTiendaRegistrado & { esUsuarioRegistrado?: boolean }>;
  usuariosYClientes: ContactoUnificadoOmnicanal[];
  equipo: MiembroEquipoOmnicanal[];
  totalRespuestasRapidas: number;
  metricasGlobales: MetricasOmnicanal;
  onIrAVista?: (vista: "inbox" | "respuestas_rapidas" | "simulador_ia" | "usuarios") => void;
  onAbrirConversacion?: (conversacionId: string) => void;
}

function obtenerYmdEcuador(fecha: Date): string {
  return fecha.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" });
}

function inicioDiaEcuadorMs(diasAtras: number): number {
  const ahora = new Date();
  const ymdHoy = obtenerYmdEcuador(ahora);
  const baseHoyUtc = new Date(`${ymdHoy}T00:00:00-05:00`).getTime();
  return baseHoyUtc - diasAtras * 86_400_000;
}

const COLOR_CANAL: Record<CanalOmnicanal, { bg: string; borde: string; texto: string; barra: string }> = {
  whatsapp: { bg: "#ECFDF5", borde: "#A7F3D0", texto: "#065F46", barra: "#16A34A" },
  web: { bg: "#EFF6FF", borde: "#BFDBFE", texto: "#1E40AF", barra: "#2563EB" },
  facebook: { bg: "#EEF2FF", borde: "#C7D2FE", texto: "#3730A3", barra: "#4F46E5" },
  instagram: { bg: "#FDF2F8", borde: "#FBCFE8", texto: "#9D174D", barra: "#DB2777" },
  telegram: { bg: "#F0F9FF", borde: "#BAE6FD", texto: "#075985", barra: "#0284C7" },
  tiktok: { bg: "#F5F5F4", borde: "#D6D3D1", texto: "#292524", barra: "#44403C" },
};

export function PanelEstadisticasUsoChats({
  negocio,
  conversaciones,
  pedidosWeb,
  usuariosYClientes,
  equipo,
  totalRespuestasRapidas,
  metricasGlobales,
  onIrAVista,
  onAbrirConversacion,
}: PropsPanelEstadisticasUsoChats) {
  const [periodo, setPeriodo] = useState<PeriodoUsoChats>("todo");
  const [statsClics, setStatsClics] = useState<EstadisticasRespuestasYClicsOmnicanal | null>(null);
  const [cargandoClics, setCargandoClics] = useState<boolean>(false);

  useEffect(() => {
    if (!negocio) return;
    let cancelado = false;
    const dias =
      periodo === "hoy" ? 0 : periodo === "7d" ? 7 : periodo === "30d" ? 30 : null;
    setCargandoClics(true);
    void obtenerEstadisticasRespuestasYClicsAction(negocio, dias)
      .then((res) => {
        if (!cancelado && res.ok) {
          setStatsClics(res.estadisticas);
        }
      })
      .finally(() => {
        if (!cancelado) setCargandoClics(false);
      });
    return () => {
      cancelado = true;
    };
  }, [negocio, periodo]);

  const stats = useMemo(() => {
    const umbralMs =
      periodo === "hoy"
        ? inicioDiaEcuadorMs(0)
        : periodo === "7d"
          ? inicioDiaEcuadorMs(6)
          : periodo === "30d"
            ? inicioDiaEcuadorMs(29)
            : 0;

    const convs =
      umbralMs > 0
        ? conversaciones.filter((c) => {
            const refIso = c.ultimoMensajeEn || c.creadoEn;
            if (!refIso) return false;
            const ms = new Date(refIso).getTime();
            return Number.isFinite(ms) && ms >= umbralMs;
          })
        : conversaciones;

    const pedidos =
      umbralMs > 0
        ? pedidosWeb.filter((p) => {
            if (!p.creadoEn) return false;
            const ms = new Date(p.creadoEn).getTime();
            return Number.isFinite(ms) && ms >= umbralMs;
          })
        : pedidosWeb;

    const totalChats = convs.length;
    const abiertos = convs.filter((c) => c.estadoAtencion !== "CERRADO");
    const cerrados = convs.filter((c) => c.estadoAtencion === "CERRADO");
    const botActivo = abiertos.filter((c) => c.estadoAtencion === "BOT_ACTIVO").length;
    const enAtencionHumana = abiertos.filter((c) => c.estadoAtencion === "EN_ATENCION_ASESORA").length;
    const escalados = abiertos.filter((c) => c.estadoAtencion === "ESCALADO_HUMANO").length;
    const sinAsignar = abiertos.filter((c) => !c.asesoraAsignadaId).length;
    const conRecordatorio = convs.filter((c) => Boolean(c.recordatorioEn)).length;
    const conNoLeidos = abiertos.filter((c) => (Number(c.noLeidosAsesora) || 0) > 0).length;
    const requierenAtencionHumana = abiertos.filter(
      (c) => evaluarRequiereAtencionHumanaConversacion(c).requiere
    ).length;

    let mensajesCliente = 0;
    let respuestasIa = 0;
    let mensajesHumanos = 0;
    let chatsSoloIa = 0;
    let chatsMixtos = 0;
    let chatsSoloHumano = 0;
    let chatsSinRespuesta = 0;

    const porCanalMap = new Map<
      CanalOmnicanal,
      {
        canal: CanalOmnicanal;
        total: number;
        abiertos: number;
        cerrados: number;
        mensajesCliente: number;
        respuestasIa: number;
        mensajesHumanos: number;
      }
    >();

    const porAsesorMap = new Map<
      string,
      {
        id: string;
        nombre: string;
        asignados: number;
        abiertos: number;
        cerrados: number;
        mensajesHumanos: number;
      }
    >();

    for (const m of equipo) {
      porAsesorMap.set(m.usuarioId, {
        id: m.usuarioId,
        nombre: m.nombre,
        asignados: 0,
        abiertos: 0,
        cerrados: 0,
        mensajesHumanos: 0,
      });
    }

    const motivosCierreMap = new Map<string, { codigo: string; etiqueta: string; cantidad: number; esVenta: boolean }>();
    let cerradosConVenta = 0;
    let chatsPagados = 0;

    for (const c of convs) {
      const mCli = Number(c.mensajesClienteConteo) || 0;
      const mIa = Number(c.mensajesIaConteo) || 0;
      const mHum = Number(c.mensajesHumanoConteo) || 0;

      mensajesCliente += mCli;
      respuestasIa += mIa;
      mensajesHumanos += mHum;

      if (mIa > 0 && mHum === 0) chatsSoloIa += 1;
      else if (mIa > 0 && mHum > 0) chatsMixtos += 1;
      else if (mIa === 0 && mHum > 0) chatsSoloHumano += 1;
      else chatsSinRespuesta += 1;

      if (c.datosVenta?.estadoCobro === "PAGADO") {
        chatsPagados += 1;
      }

      const canal = (c.canal || "whatsapp") as CanalOmnicanal;
      const prevCanal = porCanalMap.get(canal) ?? {
        canal,
        total: 0,
        abiertos: 0,
        cerrados: 0,
        mensajesCliente: 0,
        respuestasIa: 0,
        mensajesHumanos: 0,
      };
      prevCanal.total += 1;
      if (c.estadoAtencion === "CERRADO") prevCanal.cerrados += 1;
      else prevCanal.abiertos += 1;
      prevCanal.mensajesCliente += mCli;
      prevCanal.respuestasIa += mIa;
      prevCanal.mensajesHumanos += mHum;
      porCanalMap.set(canal, prevCanal);

      if (c.asesoraAsignadaId || c.asesoraNombre) {
        const keyAs = c.asesoraAsignadaId || `nom:${c.asesoraNombre}`;
        const prevAs = porAsesorMap.get(keyAs) ?? {
          id: keyAs,
          nombre: c.asesoraNombre || "Asesor",
          asignados: 0,
          abiertos: 0,
          cerrados: 0,
          mensajesHumanos: 0,
        };
        prevAs.asignados += 1;
        if (c.estadoAtencion === "CERRADO") prevAs.cerrados += 1;
        else prevAs.abiertos += 1;
        prevAs.mensajesHumanos += mHum;
        porAsesorMap.set(keyAs, prevAs);
      }

      if (c.estadoAtencion === "CERRADO") {
        const codigoMotivo = c.cierre?.motivoCodigo || "SIN_MOTIVO";
        const defMot = c.cierre?.motivoCodigo
          ? obtenerDefinicionMotivoCierre(c.cierre.motivoCodigo)
          : null;
        const etiquetaMot = c.cierre?.motivoEtiqueta || defMot?.etiqueta || "Cierre sin motivo";
        const esVenta =
          codigoMotivo === "VENTA_CONCRETADA" || c.datosVenta?.estadoCobro === "PAGADO";
        if (esVenta) cerradosConVenta += 1;
        const prevMot = motivosCierreMap.get(codigoMotivo) ?? {
          codigo: codigoMotivo,
          etiqueta: etiquetaMot,
          cantidad: 0,
          esVenta,
        };
        prevMot.cantidad += 1;
        motivosCierreMap.set(codigoMotivo, prevMot);
      }
    }

    const totalRespuestas = respuestasIa + mensajesHumanos;
    const totalMensajes = mensajesCliente + totalRespuestas;
    const pctRespuestasIa = totalRespuestas > 0 ? Math.round((respuestasIa / totalRespuestas) * 100) : 0;
    const pctRespuestasHumanas = totalRespuestas > 0 ? 100 - pctRespuestasIa : 0;
    const chatsConRespuesta = chatsSoloIa + chatsMixtos + chatsSoloHumano;
    const pctAutonomiaIa =
      chatsConRespuesta > 0 ? Math.round((chatsSoloIa / chatsConRespuesta) * 100) : 0;
    const pctCierre = totalChats > 0 ? Math.round((cerrados.length / totalChats) * 100) : 0;

    const canalesOrdenados = Array.from(porCanalMap.values()).sort((a, b) => b.total - a.total);
    const asesoresOrdenados = Array.from(porAsesorMap.values())
      .filter((a) => a.asignados > 0 || a.mensajesHumanos > 0)
      .sort((a, b) => b.mensajesHumanos - a.mensajesHumanos || b.asignados - a.asignados);
    const motivosOrdenados = Array.from(motivosCierreMap.values()).sort(
      (a, b) => b.cantidad - a.cantidad
    );

    const montoWebUsd =
      Math.round(
        pedidos
          .filter((p) => p.estado !== "CANCELADO" && p.estado !== "NO_ACEPTADA")
          .reduce((acc, p) => acc + (Number(p.total) || 0), 0) * 100
      ) / 100;

    return {
      totalChats,
      abiertosCount: abiertos.length,
      cerradosCount: cerrados.length,
      botActivo,
      enAtencionHumana,
      escalados,
      sinAsignar,
      conRecordatorio,
      conNoLeidos,
      requierenAtencionHumana,
      mensajesCliente,
      respuestasIa,
      mensajesHumanos,
      totalRespuestas,
      totalMensajes,
      pctRespuestasIa,
      pctRespuestasHumanas,
      chatsSoloIa,
      chatsMixtos,
      chatsSoloHumano,
      chatsSinRespuesta,
      pctAutonomiaIa,
      pctCierre,
      cerradosConVenta,
      chatsPagados,
      canalesOrdenados,
      asesoresOrdenados,
      motivosOrdenados,
      totalPedidosWeb: pedidos.length,
      montoWebUsd,
    };
  }, [conversaciones, pedidosWeb, equipo, periodo]);

  const cardStyle: React.CSSProperties = {
    background: "var(--cf-ffffff, #FFFFFF)",
    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
    borderRadius: "16px",
    padding: "clamp(14px, 2.5vw, 20px)",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Encabezado + selector de período + accesos rápidos */}
      <div
        style={{
          ...cardStyle,
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <BarChart3 size={18} color="#2F4737" />
            <h2
              style={{
                margin: 0,
                fontSize: "1.02rem",
                fontWeight: 700,
                color: "var(--ct-1f1c19, #1F1C19)",
              }}
            >
              Estadísticas de Uso · Chat Ventas
            </h2>
          </div>
          <p style={{ margin: "3px 0 0", fontSize: "0.78rem", color: "var(--ct-6e6861, #6E6861)" }}>
            Respuestas automáticas (ARIA), intervenciones humanas, mensajes totales, chats abiertos y cerrados por canal.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          {(
            [
              { id: "hoy", label: "Hoy" },
              { id: "7d", label: "7 días" },
              { id: "30d", label: "30 días" },
              { id: "todo", label: "Todo" },
            ] as const
          ).map((opt) => {
            const activo = periodo === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriodo(opt.id)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: activo ? "1px solid #1F1C19" : "1px solid #DDD8CE",
                  background: activo ? "#1F1C19" : "#F8F7F4",
                  color: activo ? "#FFFFFF" : "#57524C",
                  fontSize: "0.77rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6 KPIs principales */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(210px, 100%), 1fr))",
          gap: "12px",
        }}
      >
        {/* Total Chats */}
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#6E6861" }}>
              Total de Chats
            </span>
            <Inbox size={15} color="#57524C" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#1F1C19", lineHeight: 1.1 }}>
            {stats.totalChats}
          </div>
          <div style={{ fontSize: "0.73rem", color: "#57524C" }}>
            <strong>{stats.abiertosCount}</strong> abiertos · <strong>{stats.cerradosCount}</strong> cerrados
          </div>
        </div>

        {/* Chats Abiertos */}
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "#F2F6F3",
            border: "1px solid #CEDDD3",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#2B4A36" }}>
              Chats Abiertos
            </span>
            <Clock size={15} color="#2F4737" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#2F4737", lineHeight: 1.1 }}>
            {stats.abiertosCount}
          </div>
          <div style={{ fontSize: "0.73rem", color: "#2B4A36" }}>
            IA: <strong>{stats.botActivo}</strong> · Humano: <strong>{stats.enAtencionHumana}</strong> · Sin asignar:{" "}
            <strong>{stats.sinAsignar}</strong>
          </div>
        </div>

        {/* Chats Cerrados */}
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "#F8F7F4",
            border: "1px solid #E6E2DA",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#57524C" }}>
              Chats Cerrados
            </span>
            <CheckCircle2 size={15} color="#2F4737" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#1F1C19", lineHeight: 1.1 }}>
            {stats.cerradosCount}
          </div>
          <div style={{ fontSize: "0.73rem", color: "#57524C" }}>
            Tasa de cierre: <strong>{stats.pctCierre}%</strong> · Con venta:{" "}
            <strong>{stats.cerradosConVenta}</strong>
          </div>
        </div>

        {/* Total Mensajes */}
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#6E6861" }}>
              Total de Mensajes
            </span>
            <MessageSquare size={15} color="#57524C" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#1F1C19", lineHeight: 1.1 }}>
            {stats.totalMensajes.toLocaleString("es-EC")}
          </div>
          <div style={{ fontSize: "0.73rem", color: "#57524C" }}>
            Clientes: <strong>{stats.mensajesCliente.toLocaleString("es-EC")}</strong> · Respuestas:{" "}
            <strong>{stats.totalRespuestas.toLocaleString("es-EC")}</strong>
          </div>
        </div>

        {/* Respuestas Automáticas ARIA */}
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "#ECFDF5",
            border: "1px solid #A7F3D0",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#065F46" }}>
              Respuestas Automáticas (IA)
            </span>
            <Bot size={15} color="#059669" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#065F46", lineHeight: 1.1 }}>
            {stats.respuestasIa.toLocaleString("es-EC")}
          </div>
          <div style={{ fontSize: "0.73rem", color: "#065F46" }}>
            <strong>{stats.pctRespuestasIa}%</strong> de respuestas ·{" "}
            <strong>{stats.pctAutonomiaIa}%</strong> hilos 100% IA
          </div>
        </div>

        {/* Intervenciones Humanas & Alertas */}
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "#FAF6EE",
            border: "1px solid #E5D7BC",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#745622" }}>
              Intervenciones Humanas
            </span>
            <UserCheck size={15} color="#745622" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "#745622", lineHeight: 1.1 }}>
            {stats.mensajesHumanos.toLocaleString("es-EC")}
          </div>
          <div style={{ fontSize: "0.73rem", color: "#745622" }}>
            <strong>{stats.pctRespuestasHumanas}%</strong> de respuestas · Escalados:{" "}
            <strong>{stats.escalados}</strong> · Alertas:{" "}
            <strong>{stats.requierenAtencionHumana}</strong>
          </div>
        </div>
      </div>

      {/* Comparativa IA vs Humanos + Estado de Atención */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))",
          gap: "14px",
        }}
      >
        {/* Bloque IA vs Humano */}
        <div style={cardStyle}>
          <div>
            <h3 style={{ margin: 0, fontSize: "0.94rem", fontWeight: 700, color: "#1F1C19" }}>
              🤖 Automatización IA (ARIA) vs Equipo Humano
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "#6E6861" }}>
              Proporción de respuestas enviadas y distribución por modalidad de atención.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.76rem",
                fontWeight: 700,
              }}
            >
              <span style={{ color: "#2F4737" }}>
                ARIA: {stats.respuestasIa.toLocaleString("es-EC")} ({stats.pctRespuestasIa}%)
              </span>
              <span style={{ color: "#57524C" }}>
                Humanos: {stats.mensajesHumanos.toLocaleString("es-EC")} ({stats.pctRespuestasHumanas}%)
              </span>
            </div>
            <div
              style={{
                height: "12px",
                borderRadius: "999px",
                background: "#EAE5DC",
                overflow: "hidden",
                display: "flex",
              }}
            >
              <div
                style={{
                  width: `${stats.pctRespuestasIa}%`,
                  background: "#2F4737",
                  transition: "width 0.25s ease",
                }}
              />
              <div
                style={{
                  width: `${stats.pctRespuestasHumanas}%`,
                  background: "#A88B63",
                  transition: "width 0.25s ease",
                }}
              />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "8px",
            }}
          >
            {[
              { label: "Resueltos 100% IA", valor: stats.chatsSoloIa, color: "#065F46", bg: "#ECFDF5" },
              { label: "Mixtos (IA + Humano)", valor: stats.chatsMixtos, color: "#1E40AF", bg: "#EFF6FF" },
              { label: "Solo atención humana", valor: stats.chatsSoloHumano, color: "#745622", bg: "#FAF6EE" },
              { label: "Pendientes de respuesta", valor: stats.chatsSinRespuesta, color: "#6E6861", bg: "#F4F2EE" },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: item.bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <span style={{ fontSize: "0.74rem", fontWeight: 600, color: item.color }}>
                  {item.label}
                </span>
                <strong style={{ fontSize: "0.95rem", color: item.color }}>{item.valor}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Estado Operativo Actual */}
        <div style={cardStyle}>
          <div>
            <h3 style={{ margin: 0, fontSize: "0.94rem", fontWeight: 700, color: "#1F1C19" }}>
              📌 Salud Operativa de la Bandeja
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "#6E6861" }}>
              Indicadores clave de cola, alertas activas y seguimiento comercial.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "8px",
            }}
          >
            {[
              { label: "Chats sin leer", valor: stats.conNoLeidos, alerta: stats.conNoLeidos > 0 },
              {
                label: "Requieren atención humana",
                valor: stats.requierenAtencionHumana,
                alerta: stats.requierenAtencionHumana > 0,
              },
              { label: "Escalados / en cola", valor: stats.escalados, alerta: stats.escalados > 0 },
              { label: "Con recordatorio activo", valor: stats.conRecordatorio, alerta: false },
              { label: "Chats con pago confirmado", valor: stats.chatsPagados, alerta: false },
              { label: "Respuestas rápidas ('/')", valor: totalRespuestasRapidas, alerta: false },
            ].map((it) => (
              <div
                key={it.label}
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: it.alerta ? "1px solid #FDBA74" : "1px solid #ECE7DF",
                  background: it.alerta ? "#FFF7ED" : "#FAF9F6",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <span
                  style={{
                    fontSize: "0.74rem",
                    fontWeight: 600,
                    color: it.alerta ? "#9A3412" : "#57524C",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                  }}
                >
                  {it.alerta && <AlertTriangle size={12} color="#C2410C" />}
                  {it.label}
                </span>
                <strong style={{ fontSize: "0.95rem", color: it.alerta ? "#9A3412" : "#1F1C19" }}>
                  {it.valor}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Desglose por Canal + Actividad del Equipo */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))",
          gap: "14px",
        }}
      >
        {/* Por Canal */}
        <div style={cardStyle}>
          <div>
            <h3 style={{ margin: 0, fontSize: "0.94rem", fontWeight: 700, color: "#1F1C19" }}>
              📡 Actividad por Canal de Atención
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "#6E6861" }}>
              Distribución de chats abiertos, cerrados y mensajes por canal.
            </p>
          </div>

          {stats.canalesOrdenados.length === 0 ? (
            <div style={{ fontSize: "0.8rem", color: "#847D74", padding: "12px 0" }}>
              Sin conversaciones registradas en este período.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {stats.canalesOrdenados.map((item) => {
                const pal = COLOR_CANAL[item.canal] ?? COLOR_CANAL.whatsapp;
                const pctCanal =
                  stats.totalChats > 0 ? Math.round((item.total / stats.totalChats) * 100) : 0;
                return (
                  <div
                    key={item.canal}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: `1px solid ${pal.borde}`,
                      background: pal.bg,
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
                        gap: "8px",
                        flexWrap: "wrap",
                      }}
                    >
                      <strong style={{ fontSize: "0.82rem", color: pal.texto }}>
                        {etiquetaCanalMensajeria(item.canal)}
                      </strong>
                      <span style={{ fontSize: "0.76rem", fontWeight: 700, color: pal.texto }}>
                        {item.total} chats ({pctCanal}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: "6px",
                        borderRadius: "999px",
                        background: "rgba(255,255,255,0.7)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(4, pctCanal)}%`,
                          height: "100%",
                          background: pal.barra,
                          borderRadius: "999px",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "12px",
                        flexWrap: "wrap",
                        fontSize: "0.72rem",
                        color: pal.texto,
                      }}
                    >
                      <span>Abiertos: <strong>{item.abiertos}</strong></span>
                      <span>Cerrados: <strong>{item.cerrados}</strong></span>
                      <span>IA: <strong>{item.respuestasIa}</strong></span>
                      <span>Humanos: <strong>{item.mensajesHumanos}</strong></span>
                      <span>Cliente: <strong>{item.mensajesCliente}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Asesores y Motivos de Cierre */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={cardStyle}>
            <div>
              <h3 style={{ margin: 0, fontSize: "0.94rem", fontWeight: 700, color: "#1F1C19" }}>
                👥 Actividad por Asesor del Equipo
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "#6E6861" }}>
                Chats asignados, cierres y mensajes humanos enviados.
              </p>
            </div>
            {stats.asesoresOrdenados.length === 0 ? (
              <div style={{ fontSize: "0.79rem", color: "#847D74" }}>
                Aún no hay chats asignados a asesores en este período.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                {stats.asesoresOrdenados.map((as) => (
                  <div
                    key={as.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "8px 10px",
                      borderRadius: "9px",
                      background: "#FAF9F6",
                      border: "1px solid #ECE7DF",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong style={{ fontSize: "0.8rem", color: "#1F1C19" }}>{as.nombre}</strong>
                    <div style={{ display: "flex", gap: "10px", fontSize: "0.73rem", color: "#57524C" }}>
                      <span>Asignados: <strong>{as.asignados}</strong></span>
                      <span>Cerrados: <strong>{as.cerrados}</strong></span>
                      <span>Mensajes: <strong>{as.mensajesHumanos}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <div>
              <h3 style={{ margin: 0, fontSize: "0.94rem", fontWeight: 700, color: "#1F1C19" }}>
                🏁 Motivos de Cierre & Resumen Comercial
              </h3>
            </div>
            {stats.motivosOrdenados.length > 0 ? (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {stats.motivosOrdenados.map((m) => (
                  <span
                    key={m.codigo}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "0.73rem",
                      fontWeight: 700,
                      background: m.esVenta ? "#ECFDF5" : "#F4F2EE",
                      border: m.esVenta ? "1px solid #A7F3D0" : "1px solid #E6E2DA",
                      color: m.esVenta ? "#065F46" : "#57524C",
                    }}
                  >
                    {m.etiqueta}: {m.cantidad}
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: "0.78rem", color: "#847D74" }}>
                No hay chats cerrados en el período seleccionado.
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "8px",
                paddingTop: "6px",
                borderTop: "1px solid #ECE7DF",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "0.7rem", color: "#6E6861", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <ShoppingBag size={12} /> Compras Web ({periodo === "todo" ? "total" : periodo})
                </span>
                <strong style={{ fontSize: "0.9rem", color: "#1F1C19" }}>
                  {stats.totalPedidosWeb} · ${stats.montoWebUsd.toFixed(2)}
                </strong>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "0.7rem", color: "#6E6861", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Users size={12} /> Usuarios y Clientes
                </span>
                <strong style={{ fontSize: "0.9rem", color: "#1F1C19" }}>
                  {usuariosYClientes.length.toLocaleString("es-EC")} ({metricasGlobales.totalUsuariosRegistradosWeb} reg.)
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Respuestas Rápidas, Botones CTA URL y Tracking de Clics */}
      {negocio && (
        <div style={cardStyle}>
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
              <h3
                style={{
                  margin: 0,
                  fontSize: "0.95rem",
                  fontWeight: 700,
                  color: "#1F1C19",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <MousePointerClick size={16} color="#2F4737" />
                Respuestas Rápidas, Botones URL y Clics (CTR)
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "#6E6861" }}>
                Uso real de plantillas `/atajo`, botones de enlace enviados por WhatsApp y clics humanos (sin bots).
              </p>
            </div>
            {cargandoClics && (
              <span style={{ fontSize: "0.72rem", color: "#847D74" }}>Actualizando…</span>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: "10px",
            }}
          >
            {[
              {
                label: "Respuestas enviadas",
                valor: statsClics?.totales.usosTotales ?? 0,
                sub: `${totalRespuestasRapidas} plantillas activas`,
                fondo: "#F8F7F4",
                borde: "#E6E2DA",
              },
              {
                label: "Botones URL enviados",
                valor: statsClics?.totales.enlacesEnviados ?? 0,
                sub: "Enlaces rastreables /r/",
                fondo: "#F4FAF6",
                borde: "#C6DEC9",
              },
              {
                label: "Clics reales",
                valor: statsClics?.totales.clicsReales ?? 0,
                sub: `${statsClics?.totales.enlacesConClic ?? 0} botones únicos abiertos`,
                fondo: "#EFF6FF",
                borde: "#BFDBFE",
              },
              {
                label: "Tasa de clic (CTR)",
                valor: `${(statsClics?.totales.ctrPorcentaje ?? 0).toFixed(1)}%`,
                sub: "Sobre botones enviados",
                fondo: "#FFFBEB",
                borde: "#FDE68A",
              },
            ].map((k) => (
              <div
                key={k.label}
                style={{
                  padding: "10px 12px",
                  borderRadius: "12px",
                  background: k.fondo,
                  border: `1px solid ${k.borde}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: "2px",
                }}
              >
                <span style={{ fontSize: "0.71rem", color: "#57524C", fontWeight: 600 }}>
                  {k.label}
                </span>
                <strong style={{ fontSize: "1.2rem", color: "#1F1C19", lineHeight: 1.2 }}>
                  {k.valor}
                </strong>
                <span style={{ fontSize: "0.68rem", color: "#6E6861" }}>{k.sub}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
              gap: "12px",
            }}
          >
            {/* Top respuestas / álbumes */}
            <div
              style={{
                border: "1px solid #ECE7DF",
                borderRadius: "12px",
                padding: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <strong style={{ fontSize: "0.82rem", color: "#1F1C19" }}>
                🏆 Top Respuestas y Álbumes Más Usados / Abiertos
              </strong>
              {!statsClics || statsClics.topRespuestas.length === 0 ? (
                <div style={{ fontSize: "0.76rem", color: "#847D74", padding: "8px 0" }}>
                  Aún no hay envíos ni clics registrados en el período seleccionado.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "290px", overflowY: "auto" }}>
                  {statsClics.topRespuestas.slice(0, 15).map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        padding: "7px 9px",
                        borderRadius: "9px",
                        background: "#FAF9F6",
                        border: "1px solid #EDE9E0",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#1F1C19", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          <code style={{ color: "#2F4737" }}>{item.atajo}</code> · {item.titulo}
                        </div>
                        <div style={{ fontSize: "0.68rem", color: "#6E6861" }}>
                          {item.categoria}
                          {item.botonTexto ? ` · ↗ ${item.botonTexto}` : ""}
                        </div>
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexShrink: 0, fontSize: "0.71rem" }}>
                        <span style={{ padding: "2px 6px", borderRadius: "999px", background: "#F3F4F6", color: "#374151", fontWeight: 700 }}>
                          {item.usos} usos
                        </span>
                        {item.botonesEnviados > 0 && (
                          <span style={{ padding: "2px 6px", borderRadius: "999px", background: "#EFF6FF", color: "#1D4ED8", fontWeight: 700 }}>
                            {item.clics} clics · {item.ctrPorcentaje}%
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Últimos clics de clientes */}
            <div
              style={{
                border: "1px solid #ECE7DF",
                borderRadius: "12px",
                padding: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <strong style={{ fontSize: "0.82rem", color: "#1F1C19" }}>
                🔗 Últimos Clics de Clientes en Enlaces
              </strong>
              {!statsClics || statsClics.ultimosClics.length === 0 ? (
                <div style={{ fontSize: "0.76rem", color: "#847D74", padding: "8px 0" }}>
                  Cuando un cliente toque un botón como «Ver ejemplos», aparecerá aquí al instante.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "290px", overflowY: "auto" }}>
                  {statsClics.ultimosClics.slice(0, 15).map((clic) => (
                    <div
                      key={clic.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        padding: "7px 9px",
                        borderRadius: "9px",
                        background: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "0.77rem", fontWeight: 700, color: "#1F1C19", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {clic.clienteNombre} · <span style={{ color: "#1D4ED8" }}>{clic.titulo}</span>
                        </div>
                        <div style={{ fontSize: "0.68rem", color: "#64748B", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                          <span>
                            {new Date(clic.creadoEn).toLocaleString("es-EC", {
                              timeZone: "America/Guayaquil",
                              month: "short",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <span>·</span>
                          <a
                            href={clic.urlDestino}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "#475569", display: "inline-flex", alignItems: "center", gap: "2px", textDecoration: "underline" }}
                          >
                            <span>{clic.botonTexto}</span>
                            <ExternalLink size={10} />
                          </a>
                        </div>
                      </div>
                      {clic.conversacionId && onAbrirConversacion && (
                        <button
                          type="button"
                          onClick={() => onAbrirConversacion(clic.conversacionId!)}
                          title="Abrir conversación del cliente"
                          aria-label="Ver chat"
                          style={{
                            padding: "4px 9px",
                            borderRadius: "7px",
                            border: "1px solid #BFDBFE",
                            background: "#EFF6FF",
                            color: "#1D4ED8",
                            fontSize: "0.71rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          Ver chat
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Accesos rápidos a las demás opciones de Chat Ventas */}
      {onIrAVista && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={() => onIrAVista("inbox")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 13px",
              borderRadius: "10px",
              border: "1px solid #DDD8CE",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Inbox size={14} />
            Ir a Bandeja de Chats
          </button>
          <button
            type="button"
            onClick={() => onIrAVista("respuestas_rapidas")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 13px",
              borderRadius: "10px",
              border: "1px solid #DDD8CE",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Zap size={14} />
            Gestionar Respuestas Rápidas
          </button>
          <button
            type="button"
            onClick={() => onIrAVista("simulador_ia")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 13px",
              borderRadius: "10px",
              border: "1px solid #DDD8CE",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Bot size={14} />
            Abrir Simulador IA
          </button>
        </div>
      )}
    </div>
  );
}
