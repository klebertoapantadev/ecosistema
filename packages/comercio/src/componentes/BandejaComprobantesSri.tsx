"use client";

// Bandeja «Facturas por atender» (PLT-006): borradores sin datos del comprador,
// comprobantes devueltos o con error y los que esperan respuesta del SRI.
// Estilos en línea (AGENTS.md regla 17), colores con variables y respaldo.

import React, { useCallback, useEffect, useState } from "react";
import {
  descartarBorradorSriAction,
  emitirBorradorSriAction,
  listarComprobantesPorAtenderSriAction,
  reintentarComprobanteSriAction,
  type ComprobantePorAtenderSri,
  type CompradorComprobanteSri,
  type EstadoComprobanteSri,
} from "../acciones-comprobantes-sri";

const COLOR_TEXTO = "var(--ct-221e1b, #221E1B)";
const COLOR_SECUNDARIO = "var(--ct-57524c, #57524C)";
const COLOR_BORDE = "var(--cb-e6e2da, #E6E2DA)";

const ETIQUETA_ESTADO: Record<EstadoComprobanteSri, { texto: string; fondo: string; color: string }> = {
  BORRADOR: { texto: "Faltan datos del comprador", fondo: "#FFF4E5", color: "#8A4B00" },
  DEVUELTO: { texto: "Devuelta por el SRI", fondo: "#FDECEC", color: "#A12A2A" },
  NO_AUTORIZADO: { texto: "No autorizada", fondo: "#FDECEC", color: "#A12A2A" },
  ERROR: { texto: "Error al enviar", fondo: "#FDECEC", color: "#A12A2A" },
  PENDIENTE: { texto: "En cola para el SRI", fondo: "#EEF2FB", color: "#2B4A8B" },
  RECIBIDO: { texto: "Recibida, esperando autorización", fondo: "#EEF2FB", color: "#2B4A8B" },
  AUTORIZADO: { texto: "Autorizada", fondo: "#EAF6EE", color: "#1F6B3A" },
  ANULADO: { texto: "Anulada", fondo: "#F1EFEB", color: "#57524C" },
};

const COMPRADOR_VACIO: CompradorComprobanteSri = {
  tipo_identificacion: "05",
  identificacion: "",
  razon_social: "",
  direccion: "",
  correo: "",
  telefono: "",
};

function formatoUsd(n: number): string {
  return `$${n.toFixed(2)}`;
}

function formatoFecha(iso: string): string {
  try {
    return new Date(iso).toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: "8px",
  border: `1px solid ${COLOR_BORDE}`,
  fontSize: "0.875rem",
  color: COLOR_TEXTO,
  background: "#FFFFFF",
  boxSizing: "border-box",
};

const estiloBoton = (principal: boolean): React.CSSProperties => ({
  padding: "8px 14px",
  borderRadius: "8px",
  border: principal ? "1px solid #221E1B" : `1px solid ${COLOR_BORDE}`,
  background: principal ? "#221E1B" : "#FFFFFF",
  color: principal ? "#FFFFFF" : COLOR_TEXTO,
  fontSize: "0.85rem",
  fontWeight: 600,
  cursor: "pointer",
});

export function FormularioComprador({
  inicial,
  importe,
  textoBoton,
  ocupado,
  onEnviar,
  onCancelar,
}: {
  inicial: CompradorComprobanteSri;
  importe: number;
  textoBoton: string;
  ocupado: boolean;
  onEnviar: (c: CompradorComprobanteSri) => void;
  onCancelar: () => void;
}) {
  const [c, setC] = useState<CompradorComprobanteSri>(inicial);
  const esConsumidorFinal = c.tipo_identificacion === "07";
  const cambiar = (campo: keyof CompradorComprobanteSri) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => setC((prev) => ({ ...prev, [campo]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onEnviar(c);
      }}
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: "10px",
        marginTop: "10px",
        padding: "12px",
        borderRadius: "10px",
        background: "var(--cf-f8f7f4, #F8F7F4)",
        border: `1px solid ${COLOR_BORDE}`,
      }}
    >
      <label style={{ fontSize: "0.78rem", color: COLOR_SECUNDARIO }}>
        Tipo de identificación
        <select value={c.tipo_identificacion} onChange={cambiar("tipo_identificacion")} style={estiloInput}>
          <option value="05">Cédula</option>
          <option value="04">RUC</option>
          <option value="06">Pasaporte</option>
          <option value="07" disabled={importe > 50}>
            Consumidor final{importe > 50 ? " (solo hasta USD 50)" : ""}
          </option>
        </select>
      </label>
      {!esConsumidorFinal && (
        <>
          <label style={{ fontSize: "0.78rem", color: COLOR_SECUNDARIO }}>
            Número
            <input value={c.identificacion} onChange={cambiar("identificacion")} style={estiloInput} required />
          </label>
          <label style={{ fontSize: "0.78rem", color: COLOR_SECUNDARIO }}>
            Nombre o razón social
            <input value={c.razon_social} onChange={cambiar("razon_social")} style={estiloInput} required />
          </label>
          <label style={{ fontSize: "0.78rem", color: COLOR_SECUNDARIO }}>
            Dirección
            <input value={c.direccion || ""} onChange={cambiar("direccion")} style={estiloInput} />
          </label>
          <label style={{ fontSize: "0.78rem", color: COLOR_SECUNDARIO }}>
            Teléfono
            <input value={c.telefono || ""} onChange={cambiar("telefono")} style={estiloInput} />
          </label>
        </>
      )}
      <label style={{ fontSize: "0.78rem", color: COLOR_SECUNDARIO }}>
        Correo (recibe la factura)
        <input type="email" value={c.correo || ""} onChange={cambiar("correo")} style={estiloInput} />
      </label>
      <div style={{ display: "flex", gap: "8px", alignItems: "flex-end", flexWrap: "wrap" }}>
        <button type="submit" disabled={ocupado} style={estiloBoton(true)}>
          {ocupado ? "Enviando…" : textoBoton}
        </button>
        <button type="button" onClick={onCancelar} disabled={ocupado} style={estiloBoton(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function BandejaComprobantesSri({ negocio }: { negocio: string }) {
  const [comprobantes, setComprobantes] = useState<ComprobantePorAtenderSri[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<{ id: string; modo: "emitir" | "reintentar" } | null>(null);
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const res = await listarComprobantesPorAtenderSriAction(negocio);
    if (res.ok) {
      setComprobantes(res.comprobantes);
      setError(null);
    } else {
      setError(res.error);
    }
    setCargando(false);
  }, [negocio]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const ejecutar = async (
    id: string,
    accion: () => Promise<{ ok: true } | { ok: false; error: string }>,
    mensajeOk: string,
  ) => {
    setOcupadoId(id);
    setError(null);
    const res = await accion();
    setOcupadoId(null);
    if (res.ok) {
      setAviso(mensajeOk);
      setAbierto(null);
      await cargar();
    } else {
      setError(res.error);
    }
  };

  const porAtender = comprobantes.filter((c) =>
    ["BORRADOR", "DEVUELTO", "ERROR", "NO_AUTORIZADO"].includes(c.estado),
  );
  const enCamino = comprobantes.filter((c) => c.estado === "PENDIENTE" || c.estado === "RECIBIDO");

  return (
    <section
      style={{
        background: "#FFFFFF",
        border: `1px solid ${COLOR_BORDE}`,
        borderRadius: "12px",
        padding: "16px",
        marginBottom: "16px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.05rem", color: COLOR_TEXTO }}>Facturas por atender</h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.85rem", color: COLOR_SECUNDARIO }}>
            {cargando
              ? "Revisando comprobantes…"
              : porAtender.length === 0
                ? "No hay facturas pendientes de tu revisión."
                : `${porAtender.length} necesita${porAtender.length === 1 ? "" : "n"} tu acción`}
            {!cargando && enCamino.length > 0 ? ` · ${enCamino.length} en camino al SRI` : ""}
          </p>
        </div>
        <button type="button" onClick={() => void cargar()} disabled={cargando} style={estiloBoton(false)}>
          Actualizar
        </button>
      </div>

      {error && (
        <p role="alert" style={{ margin: "10px 0 0", padding: "8px 10px", borderRadius: "8px", background: "#FDECEC", color: "#A12A2A", fontSize: "0.85rem" }}>
          {error}
        </p>
      )}
      {aviso && !error && (
        <p style={{ margin: "10px 0 0", padding: "8px 10px", borderRadius: "8px", background: "#EAF6EE", color: "#1F6B3A", fontSize: "0.85rem" }}>
          {aviso}
        </p>
      )}

      {[...porAtender, ...enCamino].map((c) => {
        const etiqueta = ETIQUETA_ESTADO[c.estado] ?? ETIQUETA_ESTADO.PENDIENTE;
        const ocupado = ocupadoId === c.id;
        const compradorInicial: CompradorComprobanteSri = {
          ...COMPRADOR_VACIO,
          ...(c.comprador || {}),
          tipo_identificacion:
            c.comprador?.tipo_identificacion && c.comprador.tipo_identificacion !== "07"
              ? c.comprador.tipo_identificacion
              : "05",
          identificacion:
            c.comprador?.identificacion && !/^9{10,13}$/.test(c.comprador.identificacion)
              ? c.comprador.identificacion
              : "",
        };
        return (
          <article
            key={c.id}
            style={{ marginTop: "12px", paddingTop: "12px", borderTop: `1px solid ${COLOR_BORDE}` }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.9rem", color: COLOR_TEXTO, fontWeight: 600 }}>
                  {c.tipo === "04" ? "Nota de crédito" : "Factura"} {c.numero ?? "(sin número todavía)"} ·{" "}
                  {formatoUsd(c.importeTotal)}
                </div>
                <div style={{ fontSize: "0.8rem", color: COLOR_SECUNDARIO }}>
                  {c.comprador?.razon_social || "Sin comprador"} · {formatoFecha(c.creadoEn)}
                  {c.ambiente === 1 ? " · Pruebas" : c.ambiente === 2 ? " · Producción" : ""}
                </div>
              </div>
              <span style={{ fontSize: "0.75rem", fontWeight: 600, padding: "4px 8px", borderRadius: "999px", background: etiqueta.fondo, color: etiqueta.color }}>
                {etiqueta.texto}
              </span>
            </div>

            {c.mensajes.length > 0 && (
              <ul style={{ margin: "8px 0 0", paddingLeft: "18px", fontSize: "0.8rem", color: "#A12A2A" }}>
                {c.mensajes.slice(0, 3).map((m, i) => (
                  <li key={i}>
                    {m.identificador !== "LOCAL" ? `${m.identificador}: ` : ""}
                    {m.mensaje}
                    {m.informacionAdicional ? ` — ${m.informacionAdicional}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {c.estado === "NO_AUTORIZADO" && (
              <p style={{ margin: "6px 0 0", fontSize: "0.8rem", color: COLOR_SECUNDARIO }}>
                El SRI no autorizó este comprobante y no se puede reenviar: corrige la causa y emite una factura nueva.
              </p>
            )}

            {abierto?.id === c.id ? (
              <FormularioComprador
                inicial={compradorInicial}
                importe={c.importeTotal}
                textoBoton={abierto.modo === "emitir" ? "Emitir factura" : "Reenviar al SRI"}
                ocupado={ocupado}
                onCancelar={() => setAbierto(null)}
                onEnviar={(comprador) =>
                  void ejecutar(
                    c.id,
                    () =>
                      abierto.modo === "emitir"
                        ? emitirBorradorSriAction({ comprobanteId: c.id, comprador })
                        : reintentarComprobanteSriAction({ comprobanteId: c.id, comprador }),
                    abierto.modo === "emitir"
                      ? "Factura enviada al SRI. La autorización suele tardar unos minutos."
                      : "Comprobante reenviado al SRI.",
                  )
                }
              />
            ) : (
              <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
                {c.estado === "BORRADOR" && (
                  <>
                    <button type="button" style={estiloBoton(true)} disabled={ocupado} onClick={() => setAbierto({ id: c.id, modo: "emitir" })}>
                      Completar datos y emitir
                    </button>
                    <button
                      type="button"
                      style={estiloBoton(false)}
                      disabled={ocupado}
                      onClick={() => {
                        if (window.confirm("¿Descartar este borrador? No se enviará al SRI.")) {
                          void ejecutar(c.id, () => descartarBorradorSriAction(c.id), "Borrador descartado.");
                        }
                      }}
                    >
                      Descartar
                    </button>
                  </>
                )}
                {(c.estado === "DEVUELTO" || c.estado === "ERROR") && (
                  <>
                    <button
                      type="button"
                      style={estiloBoton(true)}
                      disabled={ocupado}
                      onClick={() =>
                        void ejecutar(c.id, () => reintentarComprobanteSriAction({ comprobanteId: c.id }), "Comprobante reenviado al SRI.")
                      }
                    >
                      {ocupado ? "Enviando…" : "Reenviar al SRI"}
                    </button>
                    {c.tipo === "01" && (
                      <button type="button" style={estiloBoton(false)} disabled={ocupado} onClick={() => setAbierto({ id: c.id, modo: "reintentar" })}>
                        Corregir comprador y reenviar
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
