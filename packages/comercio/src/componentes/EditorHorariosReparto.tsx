"use client";

import React from "react";
import {
  crearHorariosRepartoPorDefecto,
  normalizarHorariosReparto,
  type ConfiguracionHorariosReparto,
  type FechaEspecialReparto,
  type FranjaHorarioReparto,
} from "../logistica";

export interface EditorHorariosRepartoProps {
  valor?: ConfiguracionHorariosReparto;
  recargoHoraExactaUsd: number;
  onChange: (nuevo: ConfiguracionHorariosReparto) => void;
}

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: "8px",
  border: "1px solid var(--cb-dcd7cf, #DCD7CF)",
  background: "var(--cf-ffffff, #FFFFFF)",
  color: "var(--ct-1f1c19, #1F1C19)",
  fontSize: "0.84rem",
  fontFamily: "inherit",
};

const estiloLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.75rem",
  fontWeight: 700,
  color: "var(--ct-5e5850, #5E5850)",
  marginBottom: "4px",
};

const estiloBotonSecundario: React.CSSProperties = {
  padding: "7px 12px",
  borderRadius: "8px",
  border: "1px solid var(--cb-d2ccc2, #D2CCC2)",
  background: "var(--cf-ffffff, #FFFFFF)",
  color: "var(--ct-2f4737, #2F4737)",
  fontSize: "0.78rem",
  fontWeight: 700,
  cursor: "pointer",
};

const estiloBotonPeligro: React.CSSProperties = {
  padding: "6px 10px",
  borderRadius: "8px",
  border: "1px solid #FECACA",
  background: "#FEF2F2",
  color: "#B91C1C",
  fontSize: "0.75rem",
  fontWeight: 700,
  cursor: "pointer",
};

function generarLetra(indice: number): string {
  return String.fromCharCode(65 + (indice % 26));
}

function construirEtiqueta(codigo: string, horaInicio: string, horaFin: string): string {
  return `${codigo}) ${horaInicio} - ${horaFin}`;
}

export function EditorHorariosReparto({
  valor,
  recargoHoraExactaUsd,
  onChange,
}: EditorHorariosRepartoProps) {
  const cfg = normalizarHorariosReparto(valor ?? crearHorariosRepartoPorDefecto());

  const actualizar = (parcial: Partial<ConfiguracionHorariosReparto>) => {
    onChange({ ...cfg, ...parcial });
  };

  const actualizarFranjaDefecto = (idx: number, cambios: Partial<FranjaHorarioReparto>) => {
    const copia = cfg.franjasDefecto.map((f, i) => {
      if (i !== idx) return f;
      const merged = { ...f, ...cambios };
      if (
        (cambios.codigo !== undefined ||
          cambios.horaInicio !== undefined ||
          cambios.horaFin !== undefined) &&
        cambios.etiqueta === undefined
      ) {
        merged.etiqueta = construirEtiqueta(merged.codigo, merged.horaInicio, merged.horaFin);
      }
      return merged;
    });
    actualizar({ franjasDefecto: copia });
  };

  const agregarFranjaDefecto = () => {
    const idx = cfg.franjasDefecto.length;
    const codigo = generarLetra(idx);
    const nueva: FranjaHorarioReparto = {
      id: `franja_${Date.now()}`,
      codigo,
      horaInicio: "09:00",
      horaFin: "13:00",
      etiqueta: construirEtiqueta(codigo, "09:00", "13:00"),
      activo: true,
    };
    actualizar({ franjasDefecto: [...cfg.franjasDefecto, nueva] });
  };

  const eliminarFranjaDefecto = (idx: number) => {
    if (cfg.franjasDefecto.length <= 1) return;
    actualizar({
      franjasDefecto: cfg.franjasDefecto.filter((_, i) => i !== idx),
    });
  };

  const actualizarFechaEspecial = (idx: number, cambios: Partial<FechaEspecialReparto>) => {
    const copia = cfg.fechasEspeciales.map((e, i) => (i === idx ? { ...e, ...cambios } : e));
    actualizar({ fechasEspeciales: copia });
  };

  const agregarFechaEspecial = () => {
    const nueva: FechaEspecialReparto = {
      id: `especial_${Date.now()}`,
      nombre: "Fecha Especial",
      tipoRecurrencia: "FECHA_EXACTA",
      fechaInicio: new Date().toISOString().slice(0, 10),
      fechaFin: new Date().toISOString().slice(0, 10),
      mesDia: null,
      cerradoTotal: false,
      permitirHoraExacta: false,
      franjas: [
        {
          id: `esp_a_${Date.now()}`,
          codigo: "A",
          horaInicio: "08:00",
          horaFin: "13:00",
          etiqueta: "A) 08:00 - 13:00",
          activo: true,
        },
        {
          id: `esp_b_${Date.now() + 1}`,
          codigo: "B",
          horaInicio: "13:00",
          horaFin: "18:00",
          etiqueta: "B) 13:00 - 18:00",
          activo: true,
        },
      ],
      notaCliente: "Por alta demanda en esta fecha, trabajamos únicamente en 2 rangos de entrega.",
      activo: true,
    };
    actualizar({ fechasEspeciales: [...cfg.fechasEspeciales, nueva] });
  };

  const eliminarFechaEspecial = (idx: number) => {
    actualizar({
      fechasEspeciales: cfg.fechasEspeciales.filter((_, i) => i !== idx),
    });
  };

  const actualizarFranjaEspecial = (
    idxEsp: number,
    idxFranja: number,
    cambios: Partial<FranjaHorarioReparto>
  ) => {
    const esp = cfg.fechasEspeciales[idxEsp];
    if (!esp) return;
    const nuevasFranjas = esp.franjas.map((f, i) => {
      if (i !== idxFranja) return f;
      const merged = { ...f, ...cambios };
      if (
        (cambios.codigo !== undefined ||
          cambios.horaInicio !== undefined ||
          cambios.horaFin !== undefined) &&
        cambios.etiqueta === undefined
      ) {
        merged.etiqueta = construirEtiqueta(merged.codigo, merged.horaInicio, merged.horaFin);
      }
      return merged;
    });
    actualizarFechaEspecial(idxEsp, { franjas: nuevasFranjas });
  };

  const agregarFranjaEspecial = (idxEsp: number) => {
    const esp = cfg.fechasEspeciales[idxEsp];
    if (!esp) return;
    const codigo = generarLetra(esp.franjas.length);
    const nueva: FranjaHorarioReparto = {
      id: `esp_f_${Date.now()}`,
      codigo,
      horaInicio: "08:00",
      horaFin: "13:00",
      etiqueta: construirEtiqueta(codigo, "08:00", "13:00"),
      activo: true,
    };
    actualizarFechaEspecial(idxEsp, { franjas: [...esp.franjas, nueva] });
  };

  const eliminarFranjaEspecial = (idxEsp: number, idxFranja: number) => {
    const esp = cfg.fechasEspeciales[idxEsp];
    if (!esp) return;
    actualizarFechaEspecial(idxEsp, {
      franjas: esp.franjas.filter((_, i) => i !== idxFranja),
    });
  };

  return (
    <div
      style={{
        background: "var(--cf-ffffff, #FFFFFF)",
        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
        borderRadius: "14px",
        padding: "18px 20px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <h3
            style={{
              margin: 0,
              fontSize: "0.98rem",
              fontWeight: 800,
              color: "var(--ct-1f1c19, #1F1C19)",
            }}
          >
            ⏰ Horarios de Reparto y Calendario de Fechas Especiales
          </h3>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "0.78rem",
              color: "var(--ct-756e65, #756E65)",
              lineHeight: 1.4,
            }}
          >
            Define los rangos de entrega habituales (por defecto) y las excepciones para fechas
            pico como San Valentín o Día de la Madre. Tanto el checkout web como Carolina
            (WhatsApp) consultan esta configuración en vivo.
          </p>
        </div>
      </div>

      {/* Regla por defecto */}
      <div
        style={{
          background: "var(--cf-f8f7f4, #F8F7F4)",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          borderRadius: "12px",
          padding: "14px",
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
          <strong style={{ fontSize: "0.86rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
            1. Horario por Defecto (días normales)
          </strong>
          <button
            type="button"
            onClick={agregarFranjaDefecto}
            style={estiloBotonSecundario}
            title="Agregar nuevo rango horario por defecto"
          >
            + Agregar Rango
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "10px",
          }}
        >
          <div>
            <label style={estiloLabel}>Hora corte mismo día</label>
            <input
              type="time"
              value={cfg.horaCorteMismoDia}
              onChange={(e) => actualizar({ horaCorteMismoDia: e.target.value })}
              style={estiloInput}
            />
          </div>
          <div>
            <label style={estiloLabel}>Antelación mínima (min)</label>
            <input
              type="number"
              min={0}
              max={720}
              step={15}
              value={cfg.antelacionMinimaMinutos}
              onChange={(e) =>
                actualizar({ antelacionMinimaMinutos: Math.max(0, Number(e.target.value) || 0) })
              }
              style={estiloInput}
            />
          </div>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 10px",
              borderRadius: "8px",
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-dcd7cf, #DCD7CF)",
              cursor: "pointer",
              marginTop: "18px",
              fontSize: "0.8rem",
              fontWeight: 600,
            }}
          >
            <input
              type="checkbox"
              checked={cfg.permitirHoraExacta}
              onChange={(e) => actualizar({ permitirHoraExacta: e.target.checked })}
              style={{ width: "16px", height: "16px", accentColor: "#2F4737" }}
            />
            <span>Permitir Hora Exacta (+${recargoHoraExactaUsd.toFixed(2)})</span>
          </label>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {cfg.franjasDefecto.map((franja, idx) => (
            <div
              key={franja.id}
              style={{
                display: "grid",
                gridTemplateColumns: "64px 115px 115px minmax(160px, 1fr) auto auto",
                gap: "8px",
                alignItems: "center",
                background: "var(--cf-ffffff, #FFFFFF)",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                borderRadius: "8px",
                padding: "8px 10px",
              }}
            >
              <input
                type="text"
                value={franja.codigo}
                maxLength={4}
                onChange={(e) =>
                  actualizarFranjaDefecto(idx, { codigo: e.target.value.toUpperCase() })
                }
                aria-label="Código de franja"
                style={{ ...estiloInput, textAlign: "center", fontWeight: 700 }}
              />
              <input
                type="time"
                value={franja.horaInicio}
                onChange={(e) => actualizarFranjaDefecto(idx, { horaInicio: e.target.value })}
                aria-label="Hora inicio"
                style={estiloInput}
              />
              <input
                type="time"
                value={franja.horaFin}
                onChange={(e) => actualizarFranjaDefecto(idx, { horaFin: e.target.value })}
                aria-label="Hora fin"
                style={estiloInput}
              />
              <input
                type="text"
                value={franja.etiqueta}
                onChange={(e) => actualizarFranjaDefecto(idx, { etiqueta: e.target.value })}
                aria-label="Etiqueta visible"
                style={estiloInput}
              />
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <input
                  type="checkbox"
                  checked={franja.activo !== false}
                  onChange={(e) => actualizarFranjaDefecto(idx, { activo: e.target.checked })}
                  style={{ accentColor: "#2F4737" }}
                />
                Activa
              </label>
              <button
                type="button"
                onClick={() => eliminarFranjaDefecto(idx)}
                disabled={cfg.franjasDefecto.length <= 1}
                style={{
                  ...estiloBotonPeligro,
                  opacity: cfg.franjasDefecto.length <= 1 ? 0.45 : 1,
                }}
                title="Eliminar rango"
                aria-label="Eliminar rango"
              >
                Quitar
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Calendario de fechas especiales */}
      <div
        style={{
          background: "var(--cf-faf6ee, #FAF6EE)",
          border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
          borderRadius: "12px",
          padding: "14px",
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
          <div>
            <strong style={{ fontSize: "0.86rem", color: "var(--ct-745622, #745622)" }}>
              2. Calendario de Fechas Especiales (San Valentín, Día de la Madre, Feriados)
            </strong>
            <p style={{ margin: "2px 0 0", fontSize: "0.74rem", color: "var(--ct-745622, #745622)" }}>
              En estas fechas el sistema reemplaza automáticamente el horario por defecto (ej. solo
              2 bloques y sin hora exacta).
            </p>
          </div>
          <button
            type="button"
            onClick={agregarFechaEspecial}
            style={estiloBotonSecundario}
            title="Agregar fecha especial al calendario"
          >
            + Fecha Especial
          </button>
        </div>

        {cfg.fechasEspeciales.length === 0 ? (
          <div
            style={{
              padding: "12px",
              borderRadius: "8px",
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px dashed var(--cb-d2ccc2, #D2CCC2)",
              fontSize: "0.8rem",
              color: "var(--ct-756e65, #756E65)",
            }}
          >
            No hay fechas especiales registradas. Usa <strong>+ Fecha Especial</strong> para
            configurar San Valentín, Día de la Madre o feriados.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {cfg.fechasEspeciales.map((esp, idxEsp) => (
              <div
                key={esp.id}
                style={{
                  background: "var(--cf-ffffff, #FFFFFF)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  borderRadius: "10px",
                  padding: "12px 14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(180px, 1.4fr) minmax(150px, 1fr) minmax(130px, 1fr) auto",
                    gap: "8px",
                    alignItems: "end",
                  }}
                >
                  <div>
                    <label style={estiloLabel}>Nombre de la fecha</label>
                    <input
                      type="text"
                      value={esp.nombre}
                      onChange={(e) =>
                        actualizarFechaEspecial(idxEsp, { nombre: e.target.value })
                      }
                      placeholder="Ej. San Valentín (14 de Febrero)"
                      style={estiloInput}
                    />
                  </div>
                  <div>
                    <label style={estiloLabel}>Recurrencia</label>
                    <select
                      value={esp.tipoRecurrencia}
                      onChange={(e) =>
                        actualizarFechaEspecial(idxEsp, {
                          tipoRecurrencia: e.target.value as
                            | "FECHA_EXACTA"
                            | "ANUAL_MES_DIA"
                            | "SEGUNDO_DOMINGO_MAYO",
                        })
                      }
                      style={estiloInput}
                    >
                      <option value="ANUAL_MES_DIA">Anual (MM-DD)</option>
                      <option value="SEGUNDO_DOMINGO_MAYO">2.º domingo de mayo (Día de la Madre EC)</option>
                      <option value="FECHA_EXACTA">Fecha exacta / rango</option>
                    </select>
                  </div>
                  {esp.tipoRecurrencia === "SEGUNDO_DOMINGO_MAYO" ? (
                    <div>
                      <label style={estiloLabel}>Cálculo automático</label>
                      <div
                        style={{
                          ...estiloInput,
                          background: "var(--cf-f8f7f4, #F8F7F4)",
                          color: "var(--ct-57524c, #57524C)",
                          fontWeight: 600,
                        }}
                      >
                        2.º domingo de mayo (cada año)
                      </div>
                    </div>
                  ) : esp.tipoRecurrencia === "ANUAL_MES_DIA" ? (
                    <div>
                      <label style={estiloLabel}>Mes-Día (MM-DD)</label>
                      <input
                        type="text"
                        value={esp.mesDia ?? ""}
                        placeholder="02-14"
                        maxLength={5}
                        onChange={(e) =>
                          actualizarFechaEspecial(idxEsp, { mesDia: e.target.value })
                        }
                        style={estiloInput}
                      />
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "6px" }}>
                      <div style={{ flex: 1 }}>
                        <label style={estiloLabel}>Desde</label>
                        <input
                          type="date"
                          value={esp.fechaInicio ?? ""}
                          onChange={(e) =>
                            actualizarFechaEspecial(idxEsp, {
                              fechaInicio: e.target.value,
                              fechaFin:
                                !esp.fechaFin || esp.fechaFin < e.target.value
                                  ? e.target.value
                                  : esp.fechaFin,
                            })
                          }
                          style={estiloInput}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={estiloLabel}>Hasta</label>
                        <input
                          type="date"
                          value={esp.fechaFin ?? esp.fechaInicio ?? ""}
                          onChange={(e) =>
                            actualizarFechaEspecial(idxEsp, { fechaFin: e.target.value })
                          }
                          style={estiloInput}
                        />
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => eliminarFechaEspecial(idxEsp)}
                    style={estiloBotonPeligro}
                    title="Eliminar fecha especial"
                  >
                    Eliminar
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", fontSize: "0.78rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={esp.activo !== false}
                      onChange={(e) =>
                        actualizarFechaEspecial(idxEsp, { activo: e.target.checked })
                      }
                      style={{ accentColor: "#2F4737" }}
                    />
                    Regla activa
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={esp.cerradoTotal}
                      onChange={(e) =>
                        actualizarFechaEspecial(idxEsp, { cerradoTotal: e.target.checked })
                      }
                      style={{ accentColor: "#B91C1C" }}
                    />
                    Cerrado total (sin entregas)
                  </label>
                  {!esp.cerradoTotal && (
                    <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={esp.permitirHoraExacta}
                        onChange={(e) =>
                          actualizarFechaEspecial(idxEsp, {
                            permitirHoraExacta: e.target.checked,
                          })
                        }
                        style={{ accentColor: "#2F4737" }}
                      />
                      Permitir hora exacta este día
                    </label>
                  )}
                </div>

                <div>
                  <label style={estiloLabel}>Nota para el cliente y Carolina</label>
                  <input
                    type="text"
                    value={esp.notaCliente ?? ""}
                    onChange={(e) =>
                      actualizarFechaEspecial(idxEsp, { notaCliente: e.target.value })
                    }
                    placeholder="Ej. Por alta demanda trabajamos únicamente en 2 rangos de entrega."
                    style={estiloInput}
                  />
                </div>

                {!esp.cerradoTotal && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          color: "var(--ct-5e5850, #5E5850)",
                        }}
                      >
                        Rangos habilitados este día ({esp.franjas.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => agregarFranjaEspecial(idxEsp)}
                        style={estiloBotonSecundario}
                      >
                        + Rango
                      </button>
                    </div>
                    {esp.franjas.map((f, idxF) => (
                      <div
                        key={f.id}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "58px 110px 110px minmax(140px, 1fr) auto",
                          gap: "6px",
                          alignItems: "center",
                        }}
                      >
                        <input
                          type="text"
                          value={f.codigo}
                          maxLength={4}
                          onChange={(e) =>
                            actualizarFranjaEspecial(idxEsp, idxF, {
                              codigo: e.target.value.toUpperCase(),
                            })
                          }
                          style={{ ...estiloInput, textAlign: "center", fontWeight: 700 }}
                        />
                        <input
                          type="time"
                          value={f.horaInicio}
                          onChange={(e) =>
                            actualizarFranjaEspecial(idxEsp, idxF, { horaInicio: e.target.value })
                          }
                          style={estiloInput}
                        />
                        <input
                          type="time"
                          value={f.horaFin}
                          onChange={(e) =>
                            actualizarFranjaEspecial(idxEsp, idxF, { horaFin: e.target.value })
                          }
                          style={estiloInput}
                        />
                        <input
                          type="text"
                          value={f.etiqueta}
                          onChange={(e) =>
                            actualizarFranjaEspecial(idxEsp, idxF, { etiqueta: e.target.value })
                          }
                          style={estiloInput}
                        />
                        <button
                          type="button"
                          onClick={() => eliminarFranjaEspecial(idxEsp, idxF)}
                          style={estiloBotonPeligro}
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
