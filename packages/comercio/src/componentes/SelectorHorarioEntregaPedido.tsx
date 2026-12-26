"use client";

import React, { useMemo } from "react";
import { SelectConBuscador } from "@eco/datagrid";
import { AlertTriangle, Calendar, Clock } from "lucide-react";
import {
  crearConfiguracionLogisticaPorDefecto,
  resolverHorariosRepartoParaFecha,
  type ConfiguracionLogisticaNegocio,
} from "../logistica";
import {
  formatearVentanaExequialDesdeLimite,
  normalizarRangoHorarioExequial,
  parsearRangoPersonalizadoHorario,
  sumarMinutosHhMm,
  validarRangoPersonalizadoHorario,
  type ModoSelectorHorarioEntrega,
} from "../operaciones-taller";

export interface PropsSelectorHorarioEntregaPedido {
  negocio: string;
  fechaEntrega: string;
  configLogistica?: ConfiguracionLogisticaNegocio | null;
  esExequiales?: boolean;
  modoHorario: ModoSelectorHorarioEntrega;
  rangoPersonalizado: string;
  onCambiarModo: (nuevoModo: ModoSelectorHorarioEntrega) => void;
  onCambiarRango: (nuevoRango: string) => void;
  estiloLabel?: React.CSSProperties;
  estiloInput?: React.CSSProperties;
  /** Modo botones compactos (para PanelCamposVentaChat). */
  modoBotones?: boolean;
}

export function SelectorHorarioEntregaPedido({
  negocio,
  fechaEntrega,
  configLogistica = null,
  esExequiales = false,
  modoHorario,
  rangoPersonalizado,
  onCambiarModo,
  onCambiarRango,
  estiloLabel,
  estiloInput,
  modoBotones = false,
}: PropsSelectorHorarioEntregaPedido) {
  const cfgEfectiva = useMemo(
    () => configLogistica ?? crearConfiguracionLogisticaPorDefecto(negocio),
    [configLogistica, negocio]
  );

  const resolucion = useMemo(
    () =>
      resolverHorariosRepartoParaFecha(cfgEfectiva, fechaEntrega, undefined, {
        omitirFiltroHoraActual: true,
      }),
    [cfgEfectiva, fechaEntrega]
  );

  const opcionesFranjas = useMemo(() => {
    if (resolucion.franjas.length > 0) {
      return resolucion.franjas.map((f) => ({
        codigo: f.codigo,
        valor: f.etiqueta,
        etiqueta: f.etiqueta,
      }));
    }
    return [
      { codigo: "A", valor: "A) 09:00 - 13:00", etiqueta: "A) 09:00 - 13:00" },
      { codigo: "B", valor: "B) 13:00 - 17:00", etiqueta: "B) 13:00 - 17:00" },
      { codigo: "C", valor: "C) 17:00 - 20:00", etiqueta: "C) 17:00 - 20:00" },
    ];
  }, [resolucion.franjas]);

  const permitePersonalizado = !resolucion.esFechaEspecial || resolucion.permitirHoraExacta;

  const { inicio, fin } = useMemo(
    () => parsearRangoPersonalizadoHorario(normalizarRangoHorarioExequial(rangoPersonalizado, esExequiales)),
    [rangoPersonalizado, esExequiales]
  );

  const validacionRango = useMemo(() => {
    if (modoHorario !== "HORA_EXACTA") return null;
    return validarRangoPersonalizadoHorario(`${inicio} - ${fin}`);
  }, [modoHorario, inicio, fin]);

  // Si el valor actual ya no existe entre las franjas de la fecha especial, avisar claramente
  const franjaActualEsDeFecha = useMemo(() => {
    if (modoHorario === "LO_ANTES_POSIBLE") return esExequiales;
    if (modoHorario === "HORA_EXACTA") return permitePersonalizado;
    return opcionesFranjas.some((f) => f.valor === modoHorario);
  }, [modoHorario, esExequiales, permitePersonalizado, opcionesFranjas]);

  const actualizarInicio = (nuevoInicio: string) => {
    const finSugerido = sumarMinutosHhMm(nuevoInicio, 60);
    onCambiarRango(`${nuevoInicio} - ${finSugerido}`);
  };

  const actualizarFin = (nuevoFin: string) => {
    onCambiarRango(`${inicio} - ${nuevoFin}`);
  };

  // Exequiales: se pide solo la HORA LÍMITE; la franja es de 30 min antes hasta esa hora.
  const rangoInicialPersonalizado = esExequiales ? "09:30 - 10:00" : "10:00 - 11:00";
  const bloqueHoraLimiteExequial = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        padding: "8px 10px",
        borderRadius: "9px",
        background: "var(--cf-f8f7f4, #F8F7F4)",
        border: "1px solid #B7D3C5",
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          fontSize: "0.72rem",
          fontWeight: 700,
          color: "#1B5E42",
        }}
      >
        <Clock size={12} />
        <span>Hora límite de entrega *</span>
      </span>
      <input
        type="time"
        required
        value={fin}
        onChange={(e) => {
          const ventana = formatearVentanaExequialDesdeLimite(e.target.value);
          if (ventana) onCambiarRango(ventana);
        }}
        aria-label="Hora límite de entrega"
        style={{
          width: "100%",
          padding: "6px 8px",
          borderRadius: "7px",
          border: "1px solid #2F4737",
          background: "#FFFFFF",
          fontSize: "0.82rem",
          fontWeight: 700,
          boxSizing: "border-box",
        }}
      />
      <span style={{ fontSize: "0.69rem", color: "#166534", fontWeight: 600 }}>
        Se entrega entre {formatearVentanaExequialDesdeLimite(fin).replace(" - ", " y ")}
      </span>
    </div>
  );

  const bloqueRangoPersonalizado = modoHorario === "HORA_EXACTA" && permitePersonalizado && (esExequiales ? bloqueHoraLimiteExequial : (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        padding: "8px 10px",
        borderRadius: "9px",
        background: "var(--cf-f8f7f4, #F8F7F4)",
        border:
          validacionRango && !validacionRango.ok
            ? "1.5px solid #DC2626"
            : "1px solid #B7D3C5",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "0.72rem",
            fontWeight: 700,
            color: "#1B5E42",
          }}
        >
          <Clock size={12} />
          <span>Rango personalizado (mín. 30 min · rec. 1 h) *</span>
        </span>
        <div style={{ display: "inline-flex", gap: "4px" }}>
          <button
            type="button"
            onClick={() => onCambiarRango(`${inicio} - ${sumarMinutosHhMm(inicio, 30)}`)}
            title="Aplicar ventana mínima de 30 minutos desde la hora de inicio"
            style={{
              padding: "2px 7px",
              borderRadius: "999px",
              border: "1px solid #D5CFC4",
              background: "#FFFFFF",
              color: "#3A3530",
              fontSize: "0.66rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            +30 min
          </button>
          <button
            type="button"
            onClick={() => onCambiarRango(`${inicio} - ${sumarMinutosHhMm(inicio, 60)}`)}
            title="Aplicar ventana recomendada de 1 hora desde la hora de inicio"
            style={{
              padding: "2px 7px",
              borderRadius: "999px",
              border: "1px solid #B7D3C5",
              background: "#ECFDF3",
              color: "#1B5E42",
              fontSize: "0.66rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            +1 h (rec.)
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        <div>
          <span style={{ display: "block", fontSize: "0.68rem", fontWeight: 600, color: "#57524C", marginBottom: "2px" }}>
            Desde *
          </span>
          <input
            type="time"
            required
            value={inicio}
            onChange={(e) => actualizarInicio(e.target.value)}
            style={{
              width: "100%",
              padding: "6px 8px",
              borderRadius: "7px",
              border: "1px solid #2F4737",
              background: "#FFFFFF",
              fontSize: "0.82rem",
              fontWeight: 700,
              boxSizing: "border-box",
            }}
          />
        </div>
        <div>
          <span style={{ display: "block", fontSize: "0.68rem", fontWeight: 600, color: "#57524C", marginBottom: "2px" }}>
            Hasta *
          </span>
          <input
            type="time"
            required
            value={fin}
            onChange={(e) => actualizarFin(e.target.value)}
            style={{
              width: "100%",
              padding: "6px 8px",
              borderRadius: "7px",
              border:
                validacionRango && !validacionRango.ok
                  ? "1.5px solid #DC2626"
                  : "1px solid #2F4737",
              background: "#FFFFFF",
              fontSize: "0.82rem",
              fontWeight: 700,
              boxSizing: "border-box",
            }}
          />
        </div>
      </div>

      {validacionRango && !validacionRango.ok ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "5px",
            fontSize: "0.7rem",
            fontWeight: 700,
            color: "#B91C1C",
          }}
        >
          <AlertTriangle size={12} />
          <span>{validacionRango.error}</span>
        </div>
      ) : validacionRango?.ok ? (
        <div style={{ fontSize: "0.69rem", color: "#166534", fontWeight: 600 }}>
          Ventana de {validacionRango.duracionMin} min ({validacionRango.rangoFormateado})
        </div>
      ) : null}
    </div>
  ));

  const avisoFechaEspecial = resolucion.esFechaEspecial && (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        padding: "5px 8px",
        borderRadius: "7px",
        background: "#FEF3C7",
        border: "1px solid #FCD34D",
        color: "#92400E",
        fontSize: "0.7rem",
        fontWeight: 700,
      }}
    >
      <Calendar size={12} style={{ flexShrink: 0 }} />
      <span>
        Fecha especial: <strong>{resolucion.nombreFechaEspecial}</strong> ·{" "}
        {resolucion.franjas.length} rangos habilitados (editable en Logística)
      </span>
    </div>
  );

  if (modoBotones) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {avisoFechaEspecial}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px" }}>
          {opcionesFranjas.map((r) => {
            const activo = modoHorario === r.valor;
            return (
              <button
                key={r.codigo + r.valor}
                type="button"
                onClick={() => onCambiarModo(r.valor)}
                aria-pressed={activo}
                style={{
                  padding: "7px 8px",
                  borderRadius: "8px",
                  border: activo
                    ? "1.5px solid #2F4737"
                    : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: activo ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                  color: activo ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  textAlign: "center",
                  lineHeight: 1.25,
                }}
              >
                {r.etiqueta}
              </button>
            );
          })}

          {permitePersonalizado && (
            <button
              type="button"
              onClick={() => {
                onCambiarModo("HORA_EXACTA");
                if (!rangoPersonalizado) {
                  onCambiarRango(rangoInicialPersonalizado);
                }
              }}
              aria-pressed={modoHorario === "HORA_EXACTA"}
              style={{
                padding: "7px 8px",
                borderRadius: "8px",
                border:
                  modoHorario === "HORA_EXACTA"
                    ? "1.5px solid #2F4737"
                    : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background:
                  modoHorario === "HORA_EXACTA"
                    ? "#2F4737"
                    : "var(--cf-ffffff, #FFFFFF)",
                color:
                  modoHorario === "HORA_EXACTA"
                    ? "#FFFFFF"
                    : "var(--ct-3a3530, #3A3530)",
                fontSize: "0.7rem",
                fontWeight: 700,
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              {esExequiales ? "🕒 Hora límite" : "🕒 Rango personalizado"}
            </button>
          )}
        </div>
        {bloqueRangoPersonalizado}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <label style={estiloLabel}>Horario de Entrega *</label>
      <SelectConBuscador
        value={franjaActualEsDeFecha ? modoHorario : (opcionesFranjas[0]?.valor ?? "A) 09:00 - 13:00")}
        ordenarAlfabeticamente={false}
        umbralBuscador={99}
        onChange={(e) => {
          const val = e.target.value as ModoSelectorHorarioEntrega;
          onCambiarModo(val);
          if (val === "HORA_EXACTA" && !rangoPersonalizado) {
            onCambiarRango(rangoInicialPersonalizado);
          }
        }}
        style={estiloInput}
      >
        {esExequiales && <option value="LO_ANTES_POSIBLE">⚡ Lo antes posible</option>}
        {opcionesFranjas.map((r) => (
          <option key={r.codigo + r.valor} value={r.valor}>
            {r.etiqueta}
          </option>
        ))}
        {permitePersonalizado && (
          <option value="HORA_EXACTA">
            {esExequiales ? "🕒 Hora límite (entrega 30 min antes)" : "🕒 Rango personalizado (mín. 30 min · rec. 1 h)"}
          </option>
        )}
      </SelectConBuscador>
      {avisoFechaEspecial}
      {bloqueRangoPersonalizado}
    </div>
  );
}
