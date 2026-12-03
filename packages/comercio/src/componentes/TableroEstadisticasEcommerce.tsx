"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Download,
  Eye,
  Globe,
  Monitor,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Tablet,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { obtenerEstadisticasEcommerceAction } from "../acciones-analitica";
import type {
  EstadisticasEcommerceData,
  OrigenTraficoAnalitica,
  PeriodoEstadisticasPreset,
  PuntoSerieDiariaEstadisticas,
} from "../analitica-ecommerce";

export interface PropsTableroEstadisticasEcommerce {
  negocio?: string;
  titulo?: string;
  datosIniciales?: EstadisticasEcommerceData | null;
  errorInicial?: string | null;
}

type MetricaGrafico = "navegan" | "registrados" | "compran" | "aWhatsapp" | "desdeWhatsapp";

const PERIODOS: Array<{ id: PeriodoEstadisticasPreset; etiqueta: string }> = [
  { id: "HOY", etiqueta: "Hoy" },
  { id: "AYER", etiqueta: "Ayer" },
  { id: "7D", etiqueta: "7 días" },
  { id: "30D", etiqueta: "30 días" },
  { id: "MES", etiqueta: "Este mes" },
  { id: "TODO", etiqueta: "Todo" },
  { id: "RANGO", etiqueta: "Rango" },
];

const METRICAS_GRAFICO: Array<{
  id: MetricaGrafico;
  etiqueta: string;
  color: string;
}> = [
  { id: "navegan", etiqueta: "Navegan", color: "#2F4737" },
  { id: "registrados", etiqueta: "Registrados", color: "#B8923F" },
  { id: "compran", etiqueta: "Compran", color: "#EC7FA7" },
  { id: "aWhatsapp", etiqueta: "→ WhatsApp", color: "#15803D" },
  { id: "desdeWhatsapp", etiqueta: "← Desde WA", color: "#0F766E" },
];

const ETIQUETA_ORIGEN: Record<OrigenTraficoAnalitica, { label: string; color: string }> = {
  WHATSAPP: { label: "WhatsApp", color: "#15803D" },
  INSTAGRAM: { label: "Instagram", color: "#BE185D" },
  FACEBOOK: { label: "Facebook", color: "#1D4ED8" },
  GOOGLE: { label: "Google", color: "#B45309" },
  TIKTOK: { label: "TikTok", color: "#1F1C19" },
  DIRECTO: { label: "Directo", color: "#2F4737" },
  REFERIDO: { label: "Referido", color: "#6D28D9" },
};

function formatearFechaCorta(isoDate: string): string {
  const partes = (isoDate || "").split("-");
  if (partes.length !== 3) return isoDate;
  return `${partes[2]}/${partes[1]}`;
}

function formatearFechaHoraEc(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-EC", {
      timeZone: "America/Guayaquil",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatearUsd(valor: number): string {
  return `$${Number(valor || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function hoyEcuadorIso(): string {
  const ahora = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return ahora.toISOString().slice(0, 10);
}

export function TableroEstadisticasEcommerce({
  negocio = "tinkay",
  titulo = "Estadísticas de Uso del E-Commerce",
  datosIniciales = null,
  errorInicial = null,
}: PropsTableroEstadisticasEcommerce) {
  const [preset, setPreset] = useState<PeriodoEstadisticasPreset>("7D");
  const [desdeFecha, setDesdeFecha] = useState<string>(() => {
    const d = new Date(Date.now() - 5 * 60 * 60 * 1000 - 6 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [hastaFecha, setHastaFecha] = useState<string>(() => hoyEcuadorIso());
  const [datos, setDatos] = useState<EstadisticasEcommerceData | null>(datosIniciales);
  const [error, setError] = useState<string | null>(errorInicial);
  const [cargando, setCargando] = useState<boolean>(!datosIniciales && !errorInicial);
  const [metricaActiva, setMetricaActiva] = useState<MetricaGrafico>("navegan");

  const cargar = useCallback(
    async (
      nuevoPreset: PeriodoEstadisticasPreset,
      customDesde?: string,
      customHasta?: string
    ) => {
      setCargando(true);
      setError(null);
      const res = await obtenerEstadisticasEcommerceAction({
        negocio,
        preset: nuevoPreset,
        desdeFecha: customDesde ?? desdeFecha,
        hastaFecha: customHasta ?? hastaFecha,
      });
      if (res.ok) {
        setDatos(res.datos);
      } else {
        setError(res.error);
      }
      setCargando(false);
    },
    [negocio, desdeFecha, hastaFecha]
  );

  useEffect(() => {
    if (!datosIniciales && !errorInicial) {
      void cargar("7D");
    }
  }, [datosIniciales, errorInicial, cargar]);

  const alCambiarPreset = (nuevo: PeriodoEstadisticasPreset) => {
    setPreset(nuevo);
    if (nuevo !== "RANGO") {
      void cargar(nuevo);
    }
  };

  const exportarCsv = () => {
    if (!datos) return;
    const filas = [
      [
        "Fecha",
        "Usuarios que Navegan",
        "Vistas de Pagina",
        "Usuarios Registrados",
        "Compras",
        "Redirecciones a WhatsApp",
        "Llegadas desde WhatsApp",
        "Ingresos USD",
      ],
      ...datos.serieDiaria.map((d) => [
        d.fecha,
        String(d.navegan),
        String(d.vistas),
        String(d.registrados),
        String(d.compran),
        String(d.aWhatsapp),
        String(d.desdeWhatsapp),
        Number(d.ingresosUsd || 0).toFixed(2),
      ]),
    ];
    const csv = filas.map((f) => f.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `estadisticas-ecommerce-${negocio}-${preset.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resumen = datos?.resumen;
  const serie = datos?.serieDiaria || [];

  const maxValorGrafico = useMemo(() => {
    let max = 1;
    for (const p of serie) {
      const val = Number(p[metricaActiva] || 0);
      if (val > max) max = val;
    }
    return max;
  }, [serie, metricaActiva]);

  const colorMetrica =
    METRICAS_GRAFICO.find((m) => m.id === metricaActiva)?.color || "#2F4737";

  return (
    <div
      style={{
        maxWidth: "1180px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "18px",
      }}
    >
      {/* Cabecera */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E6E2DA",
          borderLeft: "3px solid #2F4737",
          borderRadius: "12px",
          padding: "clamp(14px, 2.5vw, 20px) clamp(14px, 3vw, 22px)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#847D74",
                fontSize: "0.7rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.07em",
                marginBottom: "4px",
              }}
            >
              <BarChart3 size={13} color="#B8923F" />
              Analítica de Tienda · Tiempo Real
            </div>
            <h1
              style={{
                margin: "0 0 4px 0",
                fontSize: "1.18rem",
                fontWeight: 700,
                color: "#1F1C19",
              }}
            >
              {titulo}
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: "0.81rem",
                color: "#57524C",
                lineHeight: 1.45,
              }}
            >
              Tráfico público, registros de clientes, compras reales y flujo bidireccional con
              WhatsApp.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-responsive-accion"
              onClick={() => void cargar(preset)}
              disabled={cargando}
              title="Actualizar estadísticas"
              aria-label="Actualizar estadísticas"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 13px",
                borderRadius: "8px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontFamily: "inherit",
                fontSize: "0.79rem",
                fontWeight: 600,
                cursor: cargando ? "wait" : "pointer",
              }}
            >
              <RefreshCw size={14} />
              <span className="btn-texto-responsive">Actualizar</span>
            </button>
            <button
              type="button"
              className="btn-responsive-accion"
              onClick={exportarCsv}
              disabled={!datos || serie.length === 0}
              title="Exportar reporte diario a CSV"
              aria-label="Exportar CSV"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 13px",
                borderRadius: "8px",
                border: "1px solid #2F4737",
                background: "#2F4737",
                color: "#FFFFFF",
                fontFamily: "inherit",
                fontSize: "0.79rem",
                fontWeight: 600,
                cursor: !datos || serie.length === 0 ? "not-allowed" : "pointer",
                opacity: !datos || serie.length === 0 ? 0.6 : 1,
              }}
            >
              <Download size={14} />
              <span className="btn-texto-responsive">Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Selector de Periodo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            {PERIODOS.map((p) => {
              const activo = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => alCambiarPreset(p.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "999px",
                    border: activo ? "1px solid #2F4737" : "1px solid #E2DDD4",
                    background: activo ? "#2F4737" : "#F8F7F4",
                    color: activo ? "#FFFFFF" : "#44403C",
                    fontFamily: "inherit",
                    fontSize: "0.77rem",
                    fontWeight: activo ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {p.etiqueta}
                </button>
              );
            })}
          </div>

          {preset === "RANGO" && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <input
                type="date"
                value={desdeFecha}
                onChange={(e) => setDesdeFecha(e.target.value)}
                aria-label="Fecha desde"
                style={{
                  padding: "6px 9px",
                  borderRadius: "7px",
                  border: "1px solid #D5CFC4",
                  fontSize: "0.78rem",
                  color: "#1F1C19",
                  background: "#FFFFFF",
                }}
              />
              <span style={{ fontSize: "0.78rem", color: "#6E6861" }}>a</span>
              <input
                type="date"
                value={hastaFecha}
                onChange={(e) => setHastaFecha(e.target.value)}
                aria-label="Fecha hasta"
                style={{
                  padding: "6px 9px",
                  borderRadius: "7px",
                  border: "1px solid #D5CFC4",
                  fontSize: "0.78rem",
                  color: "#1F1C19",
                  background: "#FFFFFF",
                }}
              />
              <button
                type="button"
                onClick={() => void cargar("RANGO", desdeFecha, hastaFecha)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "7px",
                  border: "none",
                  background: "#B8923F",
                  color: "#FFFFFF",
                  fontFamily: "inherit",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Aplicar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mensaje de error si aplica */}
      {error && (
        <div
          style={{
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            borderRadius: "10px",
            padding: "12px 16px",
            color: "#991B1B",
            fontSize: "0.83rem",
          }}
        >
          <strong>No se pudieron cargar las estadísticas:</strong> {error}
        </div>
      )}

      {/* 5 KPIs Principales solicitados */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(210px, 100%), 1fr))",
          gap: "12px",
          opacity: cargando ? 0.65 : 1,
          transition: "opacity 0.15s ease",
        }}
      >
        <TarjetaKpi
          titulo="Usuarios que Navegan"
          valor={resumen?.visitantesUnicos ?? 0}
          subtitulo={`${resumen?.sesiones ?? 0} sesiones · ${resumen?.vistasPagina ?? 0} vistas`}
          icono={<Eye size={17} color="#2F4737" />}
          acento="#2F4737"
          fondoIcono="#EDF3EE"
        />
        <TarjetaKpi
          titulo="Se Registran"
          valor={resumen?.usuariosRegistrados ?? 0}
          subtitulo={`${resumen?.tasaRegistroPct ?? 0}% conv. · ${resumen?.registrosHistoricosTotal ?? 0} total histórico`}
          icono={<UserPlus size={17} color="#B8923F" />}
          acento="#B8923F"
          fondoIcono="#FBF6EA"
        />
        <TarjetaKpi
          titulo="Compran"
          valor={resumen?.compradoresUnicos ?? 0}
          subtitulo={`${resumen?.comprasTotales ?? 0} pedidos (${resumen?.comprasConfirmadas ?? 0} conf.) · ${formatearUsd(resumen?.ingresosUsd ?? 0)}`}
          icono={<ShoppingBag size={17} color="#BE185D" />}
          acento="#EC7FA7"
          fondoIcono="#FDF2F8"
        />
        <TarjetaKpi
          titulo="Redirigen a WhatsApp"
          valor={resumen?.redireccionesWhatsappUsuarios ?? 0}
          subtitulo={`${resumen?.redireccionesWhatsappClicks ?? 0} clics · ${resumen?.tasaWhatsappSalidaPct ?? 0}% de visitantes`}
          icono={<ArrowUpRight size={17} color="#15803D" />}
          acento="#15803D"
          fondoIcono="#ECFDF5"
        />
        <TarjetaKpi
          titulo="Llegan desde WhatsApp"
          valor={resumen?.llegadasDesdeWhatsappUsuarios ?? 0}
          subtitulo={`${resumen?.llegadasDesdeWhatsappVisitas ?? 0} visitas desde enlaces WA`}
          icono={<ArrowDownLeft size={17} color="#0F766E" />}
          acento="#0F766E"
          fondoIcono="#F0FDFA"
        />
      </div>

      {/* Gráfico de Tendencia Diaria + Embudo de Conversión */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
          gap: "14px",
        }}
      >
        {/* Tendencia diaria */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            gridColumn: "span 1",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
              <TrendingUp size={16} color="#2F4737" />
              <h2 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 700, color: "#1F1C19" }}>
                Evolución Diaria
              </h2>
            </div>
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
              {METRICAS_GRAFICO.map((m) => {
                const act = metricaActiva === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetricaActiva(m.id)}
                    style={{
                      padding: "4px 9px",
                      borderRadius: "999px",
                      border: act ? `1px solid ${m.color}` : "1px solid #E6E2DA",
                      background: act ? m.color : "#FAF9F6",
                      color: act ? "#FFFFFF" : "#57524C",
                      fontFamily: "inherit",
                      fontSize: "0.72rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {m.etiqueta}
                  </button>
                );
              })}
            </div>
          </div>

          {serie.length === 0 ? (
            <div
              style={{
                padding: "32px 12px",
                textAlign: "center",
                fontSize: "0.82rem",
                color: "#847D74",
              }}
            >
              Aún no hay datos registrados en este periodo.
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: serie.length > 20 ? "3px" : "8px",
                height: "190px",
                paddingTop: "18px",
                overflowX: "auto",
              }}
            >
              {serie.map((punto: PuntoSerieDiariaEstadisticas) => {
                const valor = Number(punto[metricaActiva] || 0);
                const alturaPct = Math.max(
                  valor > 0 ? 8 : 2,
                  Math.round((valor / maxValorGrafico) * 100)
                );
                return (
                  <div
                    key={punto.fecha}
                    title={`${punto.fecha}: ${valor}`}
                    style={{
                      flex: "1 0 18px",
                      minWidth: serie.length > 20 ? "14px" : "24px",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        color: valor > 0 ? "#1F1C19" : "transparent",
                      }}
                    >
                      {valor}
                    </span>
                    <div
                      style={{
                        width: "100%",
                        maxWidth: "34px",
                        height: `${alturaPct}%`,
                        borderRadius: "6px 6px 2px 2px",
                        background: valor > 0 ? colorMetrica : "#ECE8E0",
                        transition: "height 0.2s ease",
                      }}
                    />
                    <span
                      style={{
                        fontSize: "0.64rem",
                        color: "#78716C",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatearFechaCorta(punto.fecha)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Embudo de Conversión + Orígenes */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
            <Users size={16} color="#2F4737" />
            <h2 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 700, color: "#1F1C19" }}>
              Embudo de Uso y Conversión
            </h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
            <BarraProporcional
              etiqueta="Navegan en la tienda"
              valor={resumen?.visitantesUnicos ?? 0}
              maximo={Math.max(resumen?.visitantesUnicos ?? 1, 1)}
              color="#2F4737"
              nota="100%"
            />
            <BarraProporcional
              etiqueta="Llegan desde WhatsApp"
              valor={resumen?.llegadasDesdeWhatsappUsuarios ?? 0}
              maximo={Math.max(resumen?.visitantesUnicos ?? 1, 1)}
              color="#0F766E"
              nota={
                resumen && resumen.visitantesUnicos > 0
                  ? `${((resumen.llegadasDesdeWhatsappUsuarios / resumen.visitantesUnicos) * 100).toFixed(1)}%`
                  : "0%"
              }
            />
            <BarraProporcional
              etiqueta="Se redirigen a WhatsApp"
              valor={resumen?.redireccionesWhatsappUsuarios ?? 0}
              maximo={Math.max(resumen?.visitantesUnicos ?? 1, 1)}
              color="#15803D"
              nota={`${resumen?.tasaWhatsappSalidaPct ?? 0}%`}
            />
            <BarraProporcional
              etiqueta="Se registran como clientes"
              valor={resumen?.usuariosRegistrados ?? 0}
              maximo={Math.max(resumen?.visitantesUnicos ?? 1, 1)}
              color="#B8923F"
              nota={`${resumen?.tasaRegistroPct ?? 0}%`}
            />
            <BarraProporcional
              etiqueta="Realizan una compra"
              valor={resumen?.compradoresUnicos ?? 0}
              maximo={Math.max(resumen?.visitantesUnicos ?? 1, 1)}
              color="#EC7FA7"
              nota={`${resumen?.tasaCompraPct ?? 0}%`}
            />
          </div>

          {/* Dispositivos */}
          <div
            style={{
              borderTop: "1px solid #EFECE6",
              paddingTop: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <span
              style={{
                fontSize: "0.73rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "#6E6861",
              }}
            >
              Dispositivos
            </span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {(datos?.dispositivos || []).length === 0 ? (
                <span style={{ fontSize: "0.78rem", color: "#847D74" }}>Sin datos aún</span>
              ) : (
                (datos?.dispositivos || []).map((d) => (
                  <div
                    key={d.dispositivo}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      background: "#F8F7F4",
                      border: "1px solid #E6E2DA",
                      fontSize: "0.77rem",
                      color: "#1F1C19",
                      fontWeight: 600,
                    }}
                  >
                    {d.dispositivo === "MOVIL" ? (
                      <Smartphone size={14} color="#2F4737" />
                    ) : d.dispositivo === "TABLET" ? (
                      <Tablet size={14} color="#B8923F" />
                    ) : (
                      <Monitor size={14} color="#57524C" />
                    )}
                    <span>{d.dispositivo}</span>
                    <span style={{ color: "#2F4737", fontWeight: 800 }}>{d.visitantes}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Orígenes de Tráfico + Páginas Más Visitadas + Dónde Redirigen a WhatsApp */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
          gap: "14px",
        }}
      >
        {/* Orígenes de Tráfico */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
            <Globe size={15} color="#2F4737" />
            <h3 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "#1F1C19" }}>
              Orígenes de Tráfico
            </h3>
          </div>
          {(datos?.origenesTrafico || []).length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#847D74" }}>
              Sin visitas registradas en el periodo.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {(datos?.origenesTrafico || []).map((o) => {
                const meta = ETIQUETA_ORIGEN[o.origen] || {
                  label: o.origen,
                  color: "#57524C",
                };
                return (
                  <div
                    key={o.origen}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "7px 10px",
                      borderRadius: "8px",
                      background: "#FAF9F6",
                      border: "1px solid #EFECE6",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "7px",
                        fontSize: "0.81rem",
                        fontWeight: 600,
                        color: "#1F1C19",
                      }}
                    >
                      <span
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "999px",
                          background: meta.color,
                        }}
                      />
                      {meta.label}
                    </span>
                    <span style={{ fontSize: "0.78rem", color: "#57524C" }}>
                      <strong style={{ color: "#1F1C19" }}>{o.visitantes}</strong> usuarios ·{" "}
                      {o.vistas} vistas
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Páginas Más Visitadas */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "#1F1C19" }}>
            Páginas Más Visitadas
          </h3>
          {(datos?.paginasTop || []).length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#847D74" }}>
              Sin páginas registradas todavía.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
              {(datos?.paginasTop || []).map((p) => (
                <div
                  key={p.ruta}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    background: "#FAF9F6",
                    border: "1px solid #EFECE6",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.79rem",
                      fontWeight: 600,
                      color: "#1F1C19",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={p.ruta}
                  >
                    {p.ruta}
                  </span>
                  <span style={{ fontSize: "0.76rem", color: "#57524C", whiteSpace: "nowrap" }}>
                    <strong style={{ color: "#2F4737" }}>{p.visitantes}</strong> usr · {p.vistas}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Puntos de Redirección a WhatsApp */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "#1F1C19" }}>
            Desde Dónde van a WhatsApp
          </h3>
          {(datos?.productosWhatsappTop || []).length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#847D74" }}>
              Sin redirecciones a WhatsApp en este periodo.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
              {(datos?.productosWhatsappTop || []).map((pw, idx) => (
                <div
                  key={`${pw.etiqueta}-${idx}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    background: "#F0FDF4",
                    border: "1px solid #DCFCE7",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "0.79rem",
                        fontWeight: 600,
                        color: "#14532D",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={pw.etiqueta}
                    >
                      {pw.etiqueta}
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "#166534", opacity: 0.8 }}>
                      {pw.ruta}
                    </div>
                  </div>
                  <span style={{ fontSize: "0.76rem", color: "#15803D", whiteSpace: "nowrap" }}>
                    <strong>{pw.clicks}</strong> clics ({pw.usuarios})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabla de Resumen Diario */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E6E2DA",
          borderRadius: "12px",
          padding: "16px 18px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <h3 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "#1F1C19" }}>
          Detalle Diario del E-Commerce
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "0.8rem",
              minWidth: "660px",
            }}
          >
            <thead>
              <tr style={{ borderBottom: "1px solid #E6E2DA", color: "#6E6861", textAlign: "left" }}>
                <th style={{ padding: "8px 10px", fontWeight: 700 }}>Fecha</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>Navegan</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>Vistas</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>Registran</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>Compran</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>→ WhatsApp</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>← Desde WA</th>
                <th style={{ padding: "8px 10px", fontWeight: 700, textAlign: "right" }}>Ventas USD</th>
              </tr>
            </thead>
            <tbody>
              {[...serie].reverse().map((d) => (
                <tr key={d.fecha} style={{ borderBottom: "1px solid #F3F0EA" }}>
                  <td style={{ padding: "8px 10px", fontWeight: 600, color: "#1F1C19" }}>
                    {d.fecha}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#2F4737" }}>
                    {d.navegan}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", color: "#57524C" }}>
                    {d.vistas}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 600, color: "#B8923F" }}>
                    {d.registrados}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#BE185D" }}>
                    {d.compran}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 600, color: "#15803D" }}>
                    {d.aWhatsapp}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 600, color: "#0F766E" }}>
                    {d.desdeWhatsapp}
                  </td>
                  <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#1F1C19" }}>
                    {formatearUsd(d.ingresosUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Actividad Reciente WhatsApp / Conversiones */}
      {(datos?.actividadReciente || []).length > 0 && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 700, color: "#1F1C19" }}>
            Últimos Eventos de WhatsApp y Conversión
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {(datos?.actividadReciente || []).map((ev) => {
              const esLlegada = ev.tipoEvento === "LLEGADA_WHATSAPP";
              const esSalida = ev.tipoEvento === "REDIRECCION_WHATSAPP";
              return (
                <div
                  key={ev.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "8px",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    background: "#FAF9F6",
                    border: "1px solid #EFECE6",
                    fontSize: "0.78rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: "999px",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        background: esLlegada
                          ? "#CCFBF1"
                          : esSalida
                            ? "#DCFCE7"
                            : "#F3E8FF",
                        color: esLlegada
                          ? "#0F766E"
                          : esSalida
                            ? "#15803D"
                            : "#6B21A8",
                      }}
                    >
                      {esLlegada
                        ? "← Llegó desde WA"
                        : esSalida
                          ? "→ Salió a WA"
                          : ev.tipoEvento}
                    </span>
                    <strong style={{ color: "#1F1C19" }}>{ev.contexto || ev.ruta}</strong>
                    {ev.wref && (
                      <span style={{ color: "#0F766E", fontSize: "0.72rem" }}>
                        wref: {ev.wref}
                      </span>
                    )}
                    {ev.refWeb && (
                      <span style={{ color: "#15803D", fontSize: "0.72rem" }}>
                        ref: {ev.refWeb}
                      </span>
                    )}
                  </div>
                  <span style={{ color: "#78716C", fontSize: "0.73rem" }}>
                    {ev.dispositivo} · {formatearFechaHoraEc(ev.creadoEn)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function TarjetaKpi({
  titulo,
  valor,
  subtitulo,
  icono,
  acento,
  fondoIcono,
}: {
  titulo: string;
  valor: number;
  subtitulo: string;
  icono: React.ReactNode;
  acento: string;
  fondoIcono: string;
}) {
  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid #E6E2DA",
        borderTop: `3px solid ${acento}`,
        borderRadius: "11px",
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#57524C" }}>
          {titulo}
        </span>
        <span
          style={{
            width: "30px",
            height: "30px",
            borderRadius: "8px",
            background: fondoIcono,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {icono}
        </span>
      </div>
      <div
        style={{
          fontSize: "1.65rem",
          fontWeight: 800,
          color: "#1F1C19",
          lineHeight: 1.1,
        }}
      >
        {Number(valor || 0).toLocaleString("es-EC")}
      </div>
      <div style={{ fontSize: "0.73rem", color: "#78716C", lineHeight: 1.35 }}>
        {subtitulo}
      </div>
    </div>
  );
}

function BarraProporcional({
  etiqueta,
  valor,
  maximo,
  color,
  nota,
}: {
  etiqueta: string;
  valor: number;
  maximo: number;
  color: string;
  nota: string;
}) {
  const pct = Math.min(100, Math.max(valor > 0 ? 4 : 0, Math.round((valor / maximo) * 100)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontSize: "0.79rem",
        }}
      >
        <span style={{ color: "#1F1C19", fontWeight: 600 }}>{etiqueta}</span>
        <span style={{ color: "#57524C" }}>
          <strong style={{ color: "#1F1C19" }}>{valor}</strong> ({nota})
        </span>
      </div>
      <div
        style={{
          height: "8px",
          borderRadius: "999px",
          background: "#F1EEE8",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            borderRadius: "999px",
            background: color,
            transition: "width 0.25s ease",
          }}
        />
      </div>
    </div>
  );
}

/**
 * Resumen compacto para mostrar directamente en el inicio del Portal de Administradores (`/panel`).
 */
export function ResumenEstadisticasAdminWidget({
  datos,
  rutaDetalle = "/panel/estadisticas",
}: {
  datos: EstadisticasEcommerceData | null;
  rutaDetalle?: string;
}) {
  const r = datos?.resumen;
  return (
    <section
      style={{
        background: "#FFFFFF",
        border: "1px solid #E6E2DA",
        borderRadius: "12px",
        padding: "16px 18px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <BarChart3 size={16} color="#2F4737" />
          <h2
            style={{
              margin: 0,
              fontSize: "0.84rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#1F1C19",
            }}
          >
            Uso del E-Commerce (Últimos 7 días)
          </h2>
        </div>
        <Link
          href={rutaDetalle}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#2F4737",
            textDecoration: "none",
          }}
        >
          Ver detalle
          <ArrowRight size={13} />
        </Link>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(155px, 100%), 1fr))",
          gap: "10px",
        }}
      >
        <MiniKpiAdmin etiqueta="Navegan" valor={r?.visitantesUnicos ?? 0} detalle={`${r?.vistasPagina ?? 0} vistas`} color="#2F4737" />
        <MiniKpiAdmin etiqueta="Se Registran" valor={r?.usuariosRegistrados ?? 0} detalle={`${r?.registrosHistoricosTotal ?? 0} total`} color="#B8923F" />
        <MiniKpiAdmin etiqueta="Compran" valor={r?.compradoresUnicos ?? 0} detalle={`${r?.comprasTotales ?? 0} pedidos`} color="#BE185D" />
        <MiniKpiAdmin etiqueta="→ WhatsApp" valor={r?.redireccionesWhatsappUsuarios ?? 0} detalle={`${r?.redireccionesWhatsappClicks ?? 0} clics`} color="#15803D" />
        <MiniKpiAdmin etiqueta="← Desde WA" valor={r?.llegadasDesdeWhatsappUsuarios ?? 0} detalle={`${r?.llegadasDesdeWhatsappVisitas ?? 0} visitas`} color="#0F766E" />
      </div>
    </section>
  );
}

function MiniKpiAdmin({
  etiqueta,
  valor,
  detalle,
  color,
}: {
  etiqueta: string;
  valor: number;
  detalle: string;
  color: string;
}) {
  return (
    <div
      style={{
        background: "#FAF9F6",
        border: "1px solid #EFECE6",
        borderLeft: `3px solid ${color}`,
        borderRadius: "9px",
        padding: "10px 12px",
        display: "flex",
        flexDirection: "column",
        gap: "3px",
      }}
    >
      <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#6E6861" }}>
        {etiqueta}
      </span>
      <span style={{ fontSize: "1.3rem", fontWeight: 800, color: "#1F1C19", lineHeight: 1.1 }}>
        {Number(valor || 0).toLocaleString("es-EC")}
      </span>
      <span style={{ fontSize: "0.7rem", color: "#847D74" }}>{detalle}</span>
    </div>
  );
}
