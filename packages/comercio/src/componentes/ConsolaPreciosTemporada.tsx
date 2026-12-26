"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { obtenerCategoriasAction } from "../acciones";
import {
  eliminarPrecioTemporadaAction,
  guardarColoresFotosProductoAction,
  guardarPrecioTemporadaAction,
  listarPreciosTemporadaAction,
  obtenerColoresFotosProductosAction,
  type ProductoColoresFotos,
} from "../acciones-precios-temporada";
import {
  COLORES_PRECIO_TEMPORADA,
  calcularPrecioTemporada,
  etiquetaColorTemporada,
  fechaCortaTemporada,
  proximoPeriodoRegla,
  reglaVigenteEnFecha,
  type ColoresFotosProducto,
  type ReglaPrecioTemporada,
} from "../utils/preciosTemporada";

const VERDE = "#2F4737";
const TEXTO = "#1F1C19";
const SUAVE = "#6E6861";
const BORDE = "#E7E2DA";

function hoyEcuador(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function anioSiguienteSiPaso(mmdd: string): string {
  const hoy = hoyEcuador();
  const anio = Number(hoy.slice(0, 4));
  const fecha = `${anio}-${mmdd}`;
  return fecha < hoy ? `${anio + 1}-${mmdd}` : fecha;
}

const PLANTILLAS: Array<{ nombre: string; colores: string[]; porcentaje: number; desde: string; hasta: string; ayuda: string }> = [
  { nombre: "San Valentín", colores: ["rojo"], porcentaje: 30, desde: "02-08", hasta: "02-14", ayuda: "rosas rojas · 8 al 14 feb" },
  { nombre: "Día de las flores amarillas", colores: ["amarillo"], porcentaje: 20, desde: "09-17", hasta: "09-21", ayuda: "amarillas y girasoles · 17 al 21 sep" },
];

type ReglaFormulario = {
  id?: string;
  nombre: string;
  colores: string[];
  sube: boolean;
  porcentaje: string;
  fechaInicio: string;
  fechaFin: string;
  repetirAnual: boolean;
  categorias: string[];
  activa: boolean;
};

const FORM_VACIO: ReglaFormulario = {
  nombre: "",
  colores: [],
  sube: true,
  porcentaje: "20",
  fechaInicio: "",
  fechaFin: "",
  repetirAnual: true,
  categorias: [],
  activa: true,
};

function estadoRegla(r: ReglaPrecioTemporada): { texto: string; fondo: string; color: string } {
  const hoy = hoyEcuador();
  if (!r.activa) return { texto: "Pausada", fondo: "#F3F4F6", color: "#4B5563" };
  if (reglaVigenteEnFecha(r, hoy)) return { texto: "Vigente ahora", fondo: "#DCFCE7", color: "#166534" };
  const per = proximoPeriodoRegla(r, hoy);
  if (per) return { texto: `Próxima: ${fechaCortaTemporada(per.inicio)}`, fondo: "#FEF3C7", color: "#92400E" };
  return { texto: "Terminada", fondo: "#F3F4F6", color: "#6B7280" };
}

function Muestra({ clave, tam = 14 }: { clave: string; tam?: number }) {
  const c = COLORES_PRECIO_TEMPORADA.find((x) => x.clave === clave);
  return (
    <span
      aria-hidden="true"
      style={{
        width: tam,
        height: tam,
        borderRadius: "50%",
        background: c?.colorHex || "#ccc",
        border: `1px solid ${c?.bordeHex || "rgba(0,0,0,0.15)"}`,
        display: "inline-block",
        flexShrink: 0,
      }}
    />
  );
}

function SelectorColores({
  seleccion,
  onCambiar,
  compacto = false,
}: {
  seleccion: string[];
  onCambiar: (colores: string[]) => void;
  compacto?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: compacto ? "4px" : "6px" }}>
      {COLORES_PRECIO_TEMPORADA.map((c) => {
        const activo = seleccion.includes(c.clave);
        return (
          <button
            key={c.clave}
            type="button"
            title={c.etiqueta}
            aria-label={c.etiqueta}
            aria-pressed={activo}
            onClick={() => onCambiar(activo ? seleccion.filter((x) => x !== c.clave) : [...seleccion, c.clave])}
            style={
              compacto
                ? {
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: c.colorHex,
                    border: activo ? `3px solid ${VERDE}` : `1px solid ${c.bordeHex || "rgba(0,0,0,0.15)"}`,
                    boxShadow: activo ? "0 0 0 2px #fff inset" : "none",
                    cursor: "pointer",
                    padding: 0,
                    opacity: activo ? 1 : 0.55,
                  }
                : {
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "5px 10px",
                    borderRadius: "999px",
                    border: activo ? `2px solid ${VERDE}` : `1px solid ${BORDE}`,
                    background: activo ? "#F0F5F1" : "#fff",
                    fontSize: "0.8rem",
                    fontWeight: activo ? 700 : 500,
                    color: TEXTO,
                    cursor: "pointer",
                  }
            }
          >
            {compacto ? null : (
              <>
                <Muestra clave={c.clave} />
                {c.etiqueta}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

export function ConsolaPreciosTemporada({
  negocio = "tinkay",
  vistaInicial,
}: {
  negocio?: string;
  vistaInicial?: string;
}) {
  const [vista, setVista] = useState<"temporadas" | "fotos">(vistaInicial === "fotos" ? "fotos" : "temporadas");
  const [reglas, setReglas] = useState<ReglaPrecioTemporada[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categorias, setCategorias] = useState<Array<{ slug: string; nombre: string }>>([]);
  const [form, setForm] = useState<ReglaFormulario | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [precioEjemplo, setPrecioEjemplo] = useState("45");

  const cargar = useCallback(async () => {
    setCargando(true);
    const res = await listarPreciosTemporadaAction(negocio);
    if (res.ok) {
      setReglas(res.reglas);
      setError(null);
    } else {
      setError(res.error);
    }
    setCargando(false);
  }, [negocio]);

  useEffect(() => {
    void cargar();
    obtenerCategoriasAction(negocio)
      .then((cats) =>
        setCategorias(
          cats
            .filter((c) => c.ctg_slug)
            .map((c) => ({ slug: c.ctg_slug, nombre: c.ctg_nombre }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre))
        )
      )
      .catch(() => setCategorias([]));
  }, [cargar, negocio]);

  const abrirNueva = (pl?: (typeof PLANTILLAS)[number]) => {
    setMensaje(null);
    setForm(
      pl
        ? {
            ...FORM_VACIO,
            nombre: pl.nombre,
            colores: pl.colores,
            porcentaje: String(pl.porcentaje),
            fechaInicio: anioSiguienteSiPaso(pl.desde),
            fechaFin: anioSiguienteSiPaso(pl.hasta),
          }
        : { ...FORM_VACIO }
    );
  };

  const abrirEdicion = (r: ReglaPrecioTemporada) => {
    setMensaje(null);
    setForm({
      id: r.id,
      nombre: r.nombre,
      colores: r.colores,
      sube: r.porcentaje > 0,
      porcentaje: String(Math.abs(r.porcentaje)),
      fechaInicio: r.fechaInicio,
      fechaFin: r.fechaFin,
      repetirAnual: r.repetirAnual,
      categorias: r.categorias,
      activa: r.activa,
    });
  };

  const guardar = async () => {
    if (!form) return;
    setGuardando(true);
    setMensaje(null);
    const pct = Math.abs(Number(String(form.porcentaje).replace(",", ".")));
    const res = await guardarPrecioTemporadaAction(negocio, {
      id: form.id,
      nombre: form.nombre,
      colores: form.colores,
      porcentaje: form.sube ? pct : -pct,
      fechaInicio: form.fechaInicio,
      fechaFin: form.fechaFin,
      repetirAnual: form.repetirAnual,
      categorias: form.categorias,
      activa: form.activa,
    });
    setGuardando(false);
    if (!res.ok) {
      setMensaje(res.error);
      return;
    }
    setForm(null);
    setMensaje(`✓ Temporada «${res.regla.nombre}» guardada. La tienda la aplica desde ahora.`);
    void cargar();
  };

  const cambiarActiva = async (r: ReglaPrecioTemporada) => {
    const res = await guardarPrecioTemporadaAction(negocio, { ...r, activa: !r.activa });
    setMensaje(res.ok ? `✓ «${r.nombre}» ${r.activa ? "pausada" : "activada"}.` : res.error);
    void cargar();
  };

  const eliminar = async (r: ReglaPrecioTemporada) => {
    if (typeof window !== "undefined" && !window.confirm(`¿Eliminar la temporada «${r.nombre}»? Los precios vuelven a la normalidad.`)) {
      return;
    }
    const res = await eliminarPrecioTemporadaAction(negocio, r.id);
    setMensaje(res.ok ? `✓ «${r.nombre}» eliminada.` : res.error);
    void cargar();
  };

  // Vista previa del formulario
  const vistaPrevia = useMemo(() => {
    if (!form || !form.colores.length || !form.fechaInicio) return null;
    const pvp = Math.max(1, Number(String(precioEjemplo).replace(",", ".")) || 45);
    const pct = Math.abs(Number(String(form.porcentaje).replace(",", "."))) || 0;
    if (!pct) return null;
    const regla: ReglaPrecioTemporada = {
      id: "vista",
      nombre: form.nombre || "Temporada",
      colores: form.colores,
      porcentaje: form.sube ? pct : -pct,
      fechaInicio: form.fechaInicio,
      fechaFin: form.fechaFin || form.fechaInicio,
      repetirAnual: form.repetirAnual,
      categorias: [],
      activa: true,
    };
    const color = form.colores[0] as string;
    const solo = calcularPrecioTemporada({ pvp, colores: [color], fechaEntrega: form.fechaInicio, reglas: [regla] });
    const otro = COLORES_PRECIO_TEMPORADA.find((c) => !form.colores.includes(c.clave))?.clave || "blanco";
    const mezcla = calcularPrecioTemporada({ pvp, colores: [color, otro], fechaEntrega: form.fechaInicio, reglas: [regla] });
    return { pvp, color, otro, solo, mezcla };
  }, [form, precioEjemplo]);

  const boton = (primario = false): React.CSSProperties => ({
    padding: "8px 14px",
    borderRadius: "10px",
    border: primario ? "none" : `1px solid ${BORDE}`,
    background: primario ? VERDE : "#fff",
    color: primario ? "#fff" : TEXTO,
    fontWeight: 700,
    fontSize: "0.84rem",
    cursor: "pointer",
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px", color: TEXTO }}>
      <div style={{ display: "flex", gap: "6px", borderBottom: `1px solid ${BORDE}` }}>
        {(
          [
            ["temporadas", "Temporadas"],
            ["fotos", "Colores de las fotos"],
          ] as const
        ).map(([clave, nombre]) => (
          <button
            key={clave}
            type="button"
            onClick={() => setVista(clave)}
            style={{
              padding: "9px 14px",
              border: "none",
              borderBottom: vista === clave ? `3px solid ${VERDE}` : "3px solid transparent",
              background: "transparent",
              fontWeight: vista === clave ? 800 : 600,
              color: vista === clave ? VERDE : SUAVE,
              fontSize: "0.9rem",
              cursor: "pointer",
            }}
          >
            {nombre}
          </button>
        ))}
      </div>

      {mensaje && (
        <div
          role="status"
          style={{
            padding: "9px 12px",
            borderRadius: "10px",
            background: mensaje.startsWith("✓") ? "#F0FDF4" : "#FEF2F2",
            border: `1px solid ${mensaje.startsWith("✓") ? "#BBF7D0" : "#FECACA"}`,
            color: mensaje.startsWith("✓") ? "#166534" : "#991B1B",
            fontSize: "0.85rem",
          }}
        >
          {mensaje}
        </div>
      )}

      {vista === "fotos" ? (
        <RevisionColoresFotos negocio={negocio} onMensaje={setMensaje} />
      ) : (
        <>
          <p style={{ margin: 0, fontSize: "0.86rem", color: SUAVE, lineHeight: 1.5 }}>
            Sube o baja el precio de un color para <strong>entregas</strong> entre dos fechas. Si el arreglo mezcla
            colores, se aplica en proporción (rojo +30% con rojo y blanco = +15%). El precio se redondea a $0.50 y lo usan
            la tienda, el carrito, el pago y Carolina.
          </p>

          {error && (
            <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "0.85rem" }}>
              {error}
            </div>
          )}

          {!form && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              <button type="button" style={boton(true)} onClick={() => abrirNueva()}>
                + Nueva temporada
              </button>
              {PLANTILLAS.map((pl) => (
                <button key={pl.nombre} type="button" style={boton()} onClick={() => abrirNueva(pl)} title={pl.ayuda}>
                  {pl.nombre} <span style={{ fontWeight: 500, color: SUAVE }}>· {pl.ayuda}</span>
                </button>
              ))}
            </div>
          )}

          {form && (
            <div style={{ border: `1px solid ${BORDE}`, borderRadius: "14px", padding: "16px", background: "#FFFDFB", display: "flex", flexDirection: "column", gap: "14px" }}>
              <strong style={{ fontSize: "1rem" }}>{form.id ? "Editar temporada" : "Nueva temporada"}</strong>

              <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "0.82rem", fontWeight: 700 }}>
                Nombre (lo ve el cliente)
                <input
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  placeholder="San Valentín"
                  style={{ padding: "8px 10px", borderRadius: "8px", border: `1px solid ${BORDE}`, fontSize: "0.9rem", maxWidth: "360px" }}
                />
              </label>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>Colores de flor</span>
                <SelectorColores seleccion={form.colores} onCambiar={(colores) => setForm({ ...form, colores })} />
                <small style={{ color: SUAVE }}>Los girasoles cuentan como amarillo.</small>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "flex-end" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>Precio</span>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    {[true, false].map((sube) => (
                      <button
                        key={String(sube)}
                        type="button"
                        onClick={() => setForm({ ...form, sube })}
                        style={{
                          ...boton(form.sube === sube),
                          background: form.sube === sube ? (sube ? "#9F1239" : "#166534") : "#fff",
                        }}
                      >
                        {sube ? "Sube" : "Baja"}
                      </button>
                    ))}
                    <input
                      inputMode="decimal"
                      value={form.porcentaje}
                      onChange={(e) => setForm({ ...form, porcentaje: e.target.value.replace(/[^\d.,]/g, "") })}
                      aria-label="Porcentaje"
                      style={{ width: "70px", padding: "8px", borderRadius: "8px", border: `1px solid ${BORDE}`, fontSize: "0.95rem", textAlign: "right" }}
                    />
                    <strong>%</strong>
                  </div>
                </div>
                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "0.82rem", fontWeight: 700 }}>
                  Entregas desde
                  <input
                    type="date"
                    value={form.fechaInicio}
                    onChange={(e) =>
                      setForm({ ...form, fechaInicio: e.target.value, fechaFin: form.fechaFin && form.fechaFin >= e.target.value ? form.fechaFin : e.target.value })
                    }
                    style={{ padding: "7px 9px", borderRadius: "8px", border: `1px solid ${BORDE}` }}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "0.82rem", fontWeight: 700 }}>
                  hasta (incluido)
                  <input
                    type="date"
                    value={form.fechaFin}
                    min={form.fechaInicio || undefined}
                    onChange={(e) => setForm({ ...form, fechaFin: e.target.value })}
                    style={{ padding: "7px 9px", borderRadius: "8px", border: `1px solid ${BORDE}` }}
                  />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.85rem", paddingBottom: "8px" }}>
                  <input type="checkbox" checked={form.repetirAnual} onChange={(e) => setForm({ ...form, repetirAnual: e.target.checked })} />
                  Repetir cada año
                </label>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ fontSize: "0.82rem", fontWeight: 700 }}>Productos</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, categorias: [] })}
                    style={{ ...boton(form.categorias.length === 0), padding: "5px 10px", fontSize: "0.78rem" }}
                  >
                    Todos los arreglos
                  </button>
                  {categorias.map((c) => {
                    const activa = form.categorias.includes(c.slug);
                    return (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            categorias: activa ? form.categorias.filter((x) => x !== c.slug) : [...form.categorias, c.slug],
                          })
                        }
                        style={{ ...boton(activa), padding: "5px 10px", fontSize: "0.78rem", fontWeight: activa ? 700 : 500 }}
                      >
                        {c.nombre}
                      </button>
                    );
                  })}
                </div>
              </div>

              {vistaPrevia && (
                <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#F8F6F2", fontSize: "0.85rem", lineHeight: 1.6 }}>
                  Ejemplo con un arreglo de $
                  <input
                    inputMode="decimal"
                    value={precioEjemplo}
                    onChange={(e) => setPrecioEjemplo(e.target.value.replace(/[^\d.,]/g, ""))}
                    aria-label="Precio de ejemplo"
                    style={{ width: "56px", margin: "0 4px", padding: "2px 4px", borderRadius: "6px", border: `1px solid ${BORDE}` }}
                  />
                  :
                  <br />• Solo {etiquetaColorTemporada(vistaPrevia.color).toLowerCase()}: ${vistaPrevia.pvp.toFixed(2)} →{" "}
                  <strong>${vistaPrevia.solo.pvpFinal.toFixed(2)}</strong>
                  <br />• {etiquetaColorTemporada(vistaPrevia.color).toLowerCase()} con {etiquetaColorTemporada(vistaPrevia.otro).toLowerCase()}: $
                  {vistaPrevia.pvp.toFixed(2)} → <strong>${vistaPrevia.mezcla.pvpFinal.toFixed(2)}</strong> ({vistaPrevia.mezcla.porcentaje > 0 ? "+" : ""}
                  {vistaPrevia.mezcla.porcentaje}%)
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" style={boton(true)} disabled={guardando} onClick={guardar}>
                  {guardando ? "Guardando…" : "Guardar temporada"}
                </button>
                <button type="button" style={boton()} onClick={() => setForm(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {cargando ? (
            <p style={{ color: SUAVE, fontSize: "0.85rem" }}>Cargando…</p>
          ) : reglas.length === 0 && !error ? (
            <div style={{ padding: "18px", borderRadius: "12px", border: `1px dashed ${BORDE}`, color: SUAVE, fontSize: "0.88rem", textAlign: "center" }}>
              Aún no hay temporadas. Usa una plantilla o crea una nueva.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {reglas.map((r) => {
                const est = estadoRegla(r);
                const ej = calcularPrecioTemporada({ pvp: 45, colores: [r.colores[0] as string], fechaEntrega: r.fechaInicio, reglas: [{ ...r, activa: true, categorias: [] }] });
                return (
                  <div
                    key={r.id}
                    style={{
                      border: `1px solid ${BORDE}`,
                      borderRadius: "14px",
                      padding: "12px 14px",
                      background: "#fff",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "10px",
                      alignItems: "center",
                      justifyContent: "space-between",
                      opacity: r.activa ? 1 : 0.7,
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "240px", flex: "1 1 320px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "0.98rem" }}>{r.nombre}</strong>
                        <span style={{ padding: "2px 8px", borderRadius: "999px", background: est.fondo, color: est.color, fontSize: "0.72rem", fontWeight: 700 }}>
                          {est.texto}
                        </span>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: "999px",
                            background: r.porcentaje > 0 ? "#FFF1F2" : "#F0FDF4",
                            color: r.porcentaje > 0 ? "#9F1239" : "#166534",
                            fontSize: "0.78rem",
                            fontWeight: 800,
                          }}
                        >
                          {r.porcentaje > 0 ? "+" : ""}
                          {r.porcentaje}%
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", fontSize: "0.82rem", color: SUAVE }}>
                        {r.colores.map((c) => (
                          <span key={c} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Muestra clave={c} /> {etiquetaColorTemporada(c)}
                          </span>
                        ))}
                        <span>
                          · entregas del {fechaCortaTemporada(r.fechaInicio)} al {fechaCortaTemporada(r.fechaFin)}
                          {r.repetirAnual ? " · cada año" : ` de ${r.fechaInicio.slice(0, 4)}`}
                        </span>
                        {r.categorias.length > 0 && (
                          <span>
                            · solo {r.categorias.map((s) => categorias.find((c) => c.slug === s)?.nombre || s).join(", ")}
                          </span>
                        )}
                      </div>
                      <small style={{ color: SUAVE }}>Ej.: arreglo de $45.00 → ${ej.pvpFinal.toFixed(2)}</small>
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button type="button" style={boton()} onClick={() => abrirEdicion(r)}>
                        Editar
                      </button>
                      <button type="button" style={boton()} onClick={() => cambiarActiva(r)}>
                        {r.activa ? "Pausar" : "Activar"}
                      </button>
                      <button type="button" style={{ ...boton(), color: "#B91C1C" }} onClick={() => eliminar(r)}>
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Colores de las fotos
// ---------------------------------------------------------------------------------------------

function RevisionColoresFotos({ negocio, onMensaje }: { negocio: string; onMensaje: (m: string | null) => void }) {
  const [productos, setProductos] = useState<ProductoColoresFotos[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"revisar" | "todos">("revisar");
  const [busqueda, setBusqueda] = useState("");
  /** Cambios sin guardar: productoId → { url → colores } */
  const [cambios, setCambios] = useState<Record<string, ColoresFotosProducto>>({});
  const [guardandoId, setGuardandoId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const res = await obtenerColoresFotosProductosAction(negocio);
    if (res.ok) {
      setProductos(res.productos);
      setError(null);
    } else setError(res.error);
    setCargando(false);
  }, [negocio]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const porRevisar = useMemo(
    () => productos.filter((p) => p.fotos.some((f) => f.automatico)).length,
    [productos]
  );

  const visibles = useMemo(() => {
    const q = busqueda
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    return productos.filter((p) => {
      if (filtro === "revisar" && !p.fotos.some((f) => f.automatico) && !cambios[p.productoId]) return false;
      if (!q) return true;
      return `${p.nombre} ${p.categoria}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(q);
    });
  }, [productos, filtro, busqueda, cambios]);

  const coloresActuales = (p: ProductoColoresFotos, url: string, automaticos: string[]) =>
    cambios[p.productoId]?.[url] ?? (p.coloresFotos[url] ? p.coloresFotos[url] : automaticos);

  const cambiarFoto = (p: ProductoColoresFotos, url: string, colores: string[]) => {
    setCambios((prev) => ({ ...prev, [p.productoId]: { ...(prev[p.productoId] || {}), [url]: colores } }));
  };

  const guardarProducto = async (p: ProductoColoresFotos, confirmarTodas: boolean) => {
    setGuardandoId(p.productoId);
    const mapa: ColoresFotosProducto = { ...p.coloresFotos };
    for (const f of p.fotos) {
      const cambio = cambios[p.productoId]?.[f.url];
      if (cambio) mapa[f.url] = cambio;
      else if (confirmarTodas && f.automatico) mapa[f.url] = f.colores;
    }
    const res = await guardarColoresFotosProductoAction(negocio, p.productoId, mapa);
    setGuardandoId(null);
    if (!res.ok) {
      onMensaje(res.error);
      return;
    }
    onMensaje(`✓ Colores de «${p.nombre}» guardados.`);
    setCambios((prev) => {
      const sig = { ...prev };
      delete sig[p.productoId];
      return sig;
    });
    setProductos((prev) =>
      prev.map((x) =>
        x.productoId !== p.productoId
          ? x
          : {
              ...x,
              coloresFotos: res.coloresFotos,
              fotos: x.fotos.map((f) =>
                res.coloresFotos[f.url] ? { ...f, colores: res.coloresFotos[f.url] as string[], automatico: false } : f
              ),
            }
      )
    );
  };

  if (cargando) return <p style={{ color: SUAVE, fontSize: "0.85rem" }}>Cargando fotos…</p>;
  if (error)
    return (
      <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "0.85rem" }}>
        {error}
      </div>
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <p style={{ margin: 0, fontSize: "0.86rem", color: SUAVE, lineHeight: 1.5 }}>
        Cada foto tiene los colores de sus flores. Se usan cuando el cliente pide <strong>«los mismos colores de la foto»</strong>.
        Los marcados como <em>automático</em> se dedujeron del nombre del producto: revísalos, toca un color para quitarlo o
        agregarlo y guarda.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
        {(
          [
            ["revisar", `Por revisar (${porRevisar})`],
            ["todos", `Todos (${productos.length})`],
          ] as const
        ).map(([clave, nombre]) => (
          <button
            key={clave}
            type="button"
            onClick={() => setFiltro(clave)}
            style={{
              padding: "6px 12px",
              borderRadius: "999px",
              border: filtro === clave ? `2px solid ${VERDE}` : `1px solid ${BORDE}`,
              background: filtro === clave ? "#F0F5F1" : "#fff",
              fontWeight: 700,
              fontSize: "0.8rem",
              cursor: "pointer",
            }}
          >
            {nombre}
          </button>
        ))}
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar producto…"
          style={{ padding: "7px 10px", borderRadius: "999px", border: `1px solid ${BORDE}`, fontSize: "0.85rem", minWidth: "220px" }}
        />
      </div>

      {visibles.length === 0 && (
        <div style={{ padding: "18px", borderRadius: "12px", border: `1px dashed ${BORDE}`, color: SUAVE, fontSize: "0.88rem", textAlign: "center" }}>
          {filtro === "revisar" ? "¡Todo revisado! No quedan fotos con colores automáticos." : "No hay productos con fotos."}
        </div>
      )}

      {visibles.map((p) => {
        const sucio = Boolean(cambios[p.productoId] && Object.keys(cambios[p.productoId] || {}).length);
        const conAuto = p.fotos.some((f) => f.automatico);
        return (
          <div key={p.productoId} style={{ border: `1px solid ${BORDE}`, borderRadius: "14px", padding: "12px", background: "#fff", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <div>
                <strong style={{ fontSize: "0.95rem" }}>{p.nombre}</strong>
                <span style={{ color: SUAVE, fontSize: "0.8rem" }}>
                  {" "}
                  · {p.categoria}
                  {!p.activo ? " · inactivo" : ""}
                </span>
              </div>
              <div style={{ display: "flex", gap: "6px" }}>
                {(sucio || conAuto) && (
                  <button
                    type="button"
                    disabled={guardandoId === p.productoId}
                    onClick={() => guardarProducto(p, true)}
                    style={{ padding: "6px 12px", borderRadius: "9px", border: "none", background: VERDE, color: "#fff", fontWeight: 700, fontSize: "0.8rem", cursor: "pointer" }}
                  >
                    {guardandoId === p.productoId ? "Guardando…" : sucio ? "Guardar colores" : "Confirmar colores"}
                  </button>
                )}
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {p.fotos.map((f) => {
                const sel = coloresActuales(p, f.url, f.colores);
                const editada = Boolean(cambios[p.productoId]?.[f.url]);
                return (
                  <div key={f.url} style={{ width: "176px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div style={{ position: "relative" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={f.url}
                        alt={`${p.nombre} · ${f.origen}`}
                        loading="lazy"
                        style={{ width: "176px", height: "176px", objectFit: "cover", borderRadius: "10px", border: `1px solid ${BORDE}`, background: "#F5F3EF" }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          top: "6px",
                          left: "6px",
                          padding: "2px 7px",
                          borderRadius: "999px",
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          background: editada ? "#DBEAFE" : f.automatico ? "#FEF3C7" : "#DCFCE7",
                          color: editada ? "#1E40AF" : f.automatico ? "#92400E" : "#166534",
                        }}
                      >
                        {editada ? "Sin guardar" : f.automatico ? "Automático" : "Revisado"}
                      </span>
                    </div>
                    <small style={{ color: SUAVE, fontSize: "0.72rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={f.origen}>
                      {f.origen}
                    </small>
                    <div style={{ fontSize: "0.76rem", fontWeight: 600, minHeight: "18px" }}>
                      {sel.length ? sel.map((c) => etiquetaColorTemporada(c).split(" /")[0]).join(", ") : <span style={{ color: SUAVE }}>Sin color de temporada</span>}
                    </div>
                    <SelectorColores compacto seleccion={sel} onCambiar={(colores) => cambiarFoto(p, f.url, colores)} />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
