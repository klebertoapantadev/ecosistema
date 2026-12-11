"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  DollarSign,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  UBICACIONES_FRECUENTES_FUNERARIAS_QUITO,
  type TipoUbicacionFrecuente,
  type UbicacionFrecuenteLogistica,
} from "../logistica";
import { resolverEnlaceMapaAction } from "../acciones-logistica";

export interface PropsEditorUbicacionesFrecuentes {
  ubicaciones: UbicacionFrecuenteLogistica[];
  onChange: (nuevas: UbicacionFrecuenteLogistica[]) => void;
  onProbarEnMapa?: (ubicacion: UbicacionFrecuenteLogistica) => void;
  onGuardar?: () => void;
  guardando?: boolean;
}

const TIPOS_UBICACION: Array<{ valor: TipoUbicacionFrecuente; etiqueta: string }> = [
  { valor: "FUNERARIA", etiqueta: "Funeraria" },
  { valor: "CEMENTERIO", etiqueta: "Camposanto" },
  { valor: "IGLESIA", etiqueta: "Iglesia" },
  { valor: "HOSPITAL", etiqueta: "Hospital" },
  { valor: "OTRO", etiqueta: "Otro" },
];

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "7px 10px",
  borderRadius: "8px",
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  fontSize: "0.8rem",
  color: "var(--ct-221e1b, #221E1B)",
  background: "var(--cf-ffffff, #FFFFFF)",
  boxSizing: "border-box",
};

const estiloLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.72rem",
  fontWeight: 700,
  color: "var(--ct-57524c, #57524C)",
  marginBottom: "3px",
};

interface BorradorUbicacion {
  id: string;
  nombre: string;
  tipo: TipoUbicacionFrecuente;
  etiquetaBoton: string;
  grupoMarca: string;
  aliases: string[];
  direccion: string;
  sector: string;
  urlMaps: string;
  latitud: string;
  longitud: string;
  tarifaEnvioUsd: string;
  activo: boolean;
}

function normalizarClaveAlias(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function agregarAliasesUnicos(actuales: string[], entrada: string): string[] {
  const nuevosRaw = entrada
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (nuevosRaw.length === 0) return actuales;

  const resultado = [...actuales];
  const existentesNorm = new Set(actuales.map(normalizarClaveAlias));
  for (const al of nuevosRaw) {
    const clave = normalizarClaveAlias(al);
    if (!clave || existentesNorm.has(clave)) continue;
    existentesNorm.add(clave);
    resultado.push(al);
  }
  return resultado;
}

function crearBorradorVacio(): BorradorUbicacion {
  return {
    id: `ubi-${Date.now()}`,
    nombre: "",
    tipo: "FUNERARIA",
    etiquetaBoton: "",
    grupoMarca: "",
    aliases: [],
    direccion: "",
    sector: "",
    urlMaps: "",
    latitud: "",
    longitud: "",
    tarifaEnvioUsd: "",
    activo: true,
  };
}

function ubicacionABorrador(u: UbicacionFrecuenteLogistica): BorradorUbicacion {
  return {
    id: u.id,
    nombre: u.nombre,
    tipo: u.tipo,
    etiquetaBoton: u.etiquetaBoton ?? "",
    grupoMarca: u.grupoMarca ?? "",
    aliases: [...u.aliases],
    direccion: u.direccion,
    sector: u.sector,
    urlMaps: u.urlMaps,
    latitud: String(u.latitud),
    longitud: String(u.longitud),
    tarifaEnvioUsd:
      typeof u.tarifaEnvioUsd === "number" && Number.isFinite(u.tarifaEnvioUsd)
        ? String(u.tarifaEnvioUsd)
        : "",
    activo: u.activo !== false,
  };
}

export function EditorUbicacionesFrecuentes({
  ubicaciones,
  onChange,
  onProbarEnMapa,
  onGuardar,
  guardando = false,
}: PropsEditorUbicacionesFrecuentes) {
  const [busqueda, setBusqueda] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [borrador, setBorrador] = useState<BorradorUbicacion>(crearBorradorVacio);
  const [nuevoAliasBorrador, setNuevoAliasBorrador] = useState("");
  const [aliasInlineId, setAliasInlineId] = useState<string | null>(null);
  const [aliasInlineTexto, setAliasInlineTexto] = useState("");
  const [resolviendoLink, setResolviendoLink] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const filtradas = useMemo(() => {
    const q = busqueda
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return ubicaciones;
    return ubicaciones.filter((u) => {
      const bloque = [u.nombre, u.sector, u.direccion, u.grupoMarca || "", ...u.aliases]
        .join(" ")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return bloque.includes(q);
    });
  }, [ubicaciones, busqueda]);

  function abrirNuevo() {
    setEditandoId(null);
    setBorrador(crearBorradorVacio());
    setNuevoAliasBorrador("");
    setErrorForm(null);
    setMostrarForm(true);
  }

  function abrirEdicion(u: UbicacionFrecuenteLogistica) {
    setEditandoId(u.id);
    setBorrador(ubicacionABorrador(u));
    setNuevoAliasBorrador("");
    setErrorForm(null);
    setMostrarForm(true);
  }

  function agregarAliasABorrador() {
    if (!nuevoAliasBorrador.trim()) return;
    setBorrador((prev) => ({
      ...prev,
      aliases: agregarAliasesUnicos(prev.aliases, nuevoAliasBorrador),
    }));
    setNuevoAliasBorrador("");
  }

  function quitarAliasDeBorrador(idx: number) {
    setBorrador((prev) => ({
      ...prev,
      aliases: prev.aliases.filter((_, i) => i !== idx),
    }));
  }

  function agregarAliasAUbicacion(id: string, texto: string) {
    if (!texto.trim()) return;
    onChange(
      ubicaciones.map((u) =>
        u.id === id ? { ...u, aliases: agregarAliasesUnicos(u.aliases, texto) } : u
      )
    );
    setAliasInlineTexto("");
    setAliasInlineId(null);
  }

  function quitarAliasDeUbicacion(id: string, idx: number) {
    onChange(
      ubicaciones.map((u) =>
        u.id === id ? { ...u, aliases: u.aliases.filter((_, i) => i !== idx) } : u
      )
    );
  }

  async function resolverLinkBorrador() {
    if (!borrador.urlMaps.trim()) {
      setErrorForm("Pega un enlace de Google Maps primero.");
      return;
    }
    setResolviendoLink(true);
    setErrorForm(null);
    try {
      const res = await resolverEnlaceMapaAction(borrador.urlMaps.trim());
      if (res.ok && typeof res.lat === "number" && typeof res.lng === "number") {
        setBorrador((prev) => ({
          ...prev,
          latitud: String(res.lat),
          longitud: String(res.lng),
          nombre: prev.nombre.trim() ? prev.nombre : res.nombreLugar || prev.nombre,
          direccion: prev.direccion.trim()
            ? prev.direccion
            : res.direccionDetectada || prev.direccion,
          sector: prev.sector.trim() ? prev.sector : res.sectorDetectado || prev.sector,
          etiquetaBoton: prev.etiquetaBoton.trim()
            ? prev.etiquetaBoton
            : (res.nombreLugar || "").slice(0, 20),
        }));
      } else {
        setErrorForm(res.error || "No se pudo extraer las coordenadas del enlace.");
      }
    } finally {
      setResolviendoLink(false);
    }
  }

  function guardarBorrador() {
    const nombre = borrador.nombre.trim();
    const lat = Number(borrador.latitud);
    const lng = Number(borrador.longitud);
    if (nombre.length < 2) {
      setErrorForm("Ingresa el nombre oficial de la funeraria o lugar.");
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setErrorForm("Se requieren coordenadas válidas (pega el link y presiona Resolver GPS).");
      return;
    }

    const aliases = agregarAliasesUnicos(borrador.aliases, nuevoAliasBorrador);

    const tarifaLimpia = borrador.tarifaEnvioUsd.trim();
    const tarifaNum =
      tarifaLimpia !== "" && Number.isFinite(Number(tarifaLimpia)) && Number(tarifaLimpia) >= 0
        ? Math.round(Number(tarifaLimpia) * 100) / 100
        : null;

    const item: UbicacionFrecuenteLogistica = {
      id: editandoId || borrador.id || `ubi-${Date.now()}`,
      nombre,
      tipo: borrador.tipo,
      ...(borrador.etiquetaBoton.trim()
        ? { etiquetaBoton: borrador.etiquetaBoton.trim().slice(0, 20) }
        : {}),
      ...(borrador.grupoMarca.trim() ? { grupoMarca: borrador.grupoMarca.trim() } : {}),
      aliases: aliases.length > 0 ? aliases : [nombre],
      direccion: borrador.direccion.trim(),
      sector: borrador.sector.trim(),
      urlMaps: borrador.urlMaps.trim(),
      latitud: lat,
      longitud: lng,
      tarifaEnvioUsd: tarifaNum,
      activo: borrador.activo,
    };

    if (editandoId) {
      onChange(ubicaciones.map((u) => (u.id === editandoId ? item : u)));
    } else {
      onChange([...ubicaciones, item]);
    }
    setMostrarForm(false);
    setEditandoId(null);
    setNuevoAliasBorrador("");
    setErrorForm(null);
  }

  function eliminarUbicacion(id: string) {
    onChange(ubicaciones.filter((u) => u.id !== id));
    if (editandoId === id) {
      setMostrarForm(false);
      setEditandoId(null);
    }
  }

  function alternarActivo(id: string) {
    onChange(ubicaciones.map((u) => (u.id === id ? { ...u, activo: !u.activo } : u)));
  }

  function actualizarTarifaInline(id: string, valorTexto: string) {
    const limpio = valorTexto.trim();
    const tarifa =
      limpio === ""
        ? null
        : Number.isFinite(Number(limpio)) && Number(limpio) >= 0
          ? Math.round(Number(limpio) * 100) / 100
          : null;
    onChange(ubicaciones.map((u) => (u.id === id ? { ...u, tarifaEnvioUsd: tarifa } : u)));
  }

  function restaurarCatalogoQuito() {
    const existentesIds = new Set(ubicaciones.map((u) => u.id));
    const faltantes = UBICACIONES_FRECUENTES_FUNERARIAS_QUITO.filter(
      (u) => !existentesIds.has(u.id)
    ).map((u) => ({ ...u, aliases: [...u.aliases] }));
    if (faltantes.length === 0) {
      onChange(UBICACIONES_FRECUENTES_FUNERARIAS_QUITO.map((u) => ({ ...u, aliases: [...u.aliases] })));
    } else {
      onChange([...ubicaciones, ...faltantes]);
    }
  }

  return (
    <div
      style={{
        background: "var(--cf-ffffff, #FFFFFF)",
        border: "1px solid var(--cb-e2ddd4, #E2DDD4)",
        borderRadius: "14px",
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "0.95rem",
              fontWeight: 700,
              color: "var(--ct-221e1b, #221E1B)",
            }}
          >
            <Building2 size={17} color="#2F4737" />
            <span>Inventario de Funerarias y Ubicaciones Frecuentes ({ubicaciones.length})</span>
          </div>
          <p
            style={{
              margin: "3px 0 0 0",
              fontSize: "0.76rem",
              color: "var(--ct-57524c, #57524C)",
            }}
          >
            ARIA y el chat de ventas reconocen automáticamente estos lugares por nombre o abreviatura
            (ej. &ldquo;SFN 18 de septiembre&rdquo;) sin que el cliente envíe enlace GPS. Recuerda pulsar{" "}
            <strong>Guardar Cambios</strong> al finalizar.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={restaurarCatalogoQuito}
            title="Cargar o completar las 15 funerarias frecuentes de Quito"
            aria-label="Restaurar Quito"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 11px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              color: "var(--ct-3a3530, #3A3530)",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} />
            <span>Restaurar Quito</span>
          </button>

          <button
            type="button"
            onClick={abrirNuevo}
            title="Registrar una nueva funeraria o lugar frecuente"
            aria-label="Agregar Lugar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 12px",
              borderRadius: "8px",
              border: "1px solid #2F4737",
              background: "#2F4737",
              color: "#FFFFFF",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Plus size={14} />
            <span>Agregar Lugar</span>
          </button>

          {onGuardar && (
            <button
              type="button"
              disabled={guardando}
              onClick={onGuardar}
              title="Guardar cambios del catálogo de funerarias y tarifas"
              aria-label="Guardar Catálogo"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 12px",
                borderRadius: "8px",
                border: "1px solid #221E1B",
                background: "#221E1B",
                color: "#FFFFFF",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: guardando ? "wait" : "pointer",
              }}
            >
              {guardando ? <Loader2 size={13} /> : <Save size={13} />}
              <span>Guardar Catálogo</span>
            </button>
          )}
        </div>
      </div>

      {/* Formulario inline para crear / editar una funeraria */}
      {mostrarForm && (
        <div
          style={{
            background: "var(--cf-f8f7f4, #F8F7F4)",
            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
            borderRadius: "10px",
            padding: "12px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong style={{ fontSize: "0.84rem", color: "var(--ct-221e1b, #221E1B)" }}>
              {editandoId ? "Editar Ubicación Frecuente" : "Nueva Funeraria / Ubicación"}
            </strong>
            <button
              type="button"
              onClick={() => {
                setMostrarForm(false);
                setEditandoId(null);
              }}
              title="Cerrar editor"
              aria-label="Cerrar"
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                color: "#57524C",
                padding: "2px",
              }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: "1 1 260px" }}>
              <label style={estiloLabel}>Enlace Google Maps (pega y resuelve automáticamente)</label>
              <input
                type="text"
                value={borrador.urlMaps}
                onChange={(e) => setBorrador((p) => ({ ...p, urlMaps: e.target.value }))}
                placeholder="https://maps.app.goo.gl/..."
                style={estiloInput}
              />
            </div>
            <button
              type="button"
              disabled={resolviendoLink}
              onClick={() => void resolverLinkBorrador()}
              title="Extraer coordenadas y dirección desde el enlace de Google Maps"
              aria-label="Resolver GPS"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 12px",
                height: "33px",
                borderRadius: "8px",
                border: "1px solid #2F4737",
                background: "#FFFFFF",
                color: "#2F4737",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: resolviendoLink ? "wait" : "pointer",
              }}
            >
              {resolviendoLink ? <Loader2 size={13} /> : <Link2 size={13} />}
              <span>Resolver GPS</span>
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "8px",
            }}
          >
            <div>
              <label style={estiloLabel}>Nombre Oficial *</label>
              <input
                type="text"
                value={borrador.nombre}
                onChange={(e) => setBorrador((p) => ({ ...p, nombre: e.target.value }))}
                placeholder="Ej: Sociedad Funeraria Nacional (Av. 18 de Septiembre)"
                style={estiloInput}
              />
            </div>
            <div>
              <label style={estiloLabel}>Tipo</label>
              <select
                value={borrador.tipo}
                onChange={(e) =>
                  setBorrador((p) => ({ ...p, tipo: e.target.value as TipoUbicacionFrecuente }))
                }
                style={estiloInput}
              >
                {TIPOS_UBICACION.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.etiqueta}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={estiloLabel}>Sector / Parroquia</label>
              <input
                type="text"
                value={borrador.sector}
                onChange={(e) => setBorrador((p) => ({ ...p, sector: e.target.value }))}
                placeholder="Ej: Larrea / San Juan"
                style={estiloInput}
              />
            </div>
            <div>
              <label style={estiloLabel}>Marca / Cadena (opcional, para varias sedes)</label>
              <input
                type="text"
                value={borrador.grupoMarca}
                onChange={(e) => setBorrador((p) => ({ ...p, grupoMarca: e.target.value }))}
                placeholder="Ej: Sociedad Funeraria Nacional"
                style={estiloInput}
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              alignItems: "flex-start",
            }}
          >
            <div style={{ flex: "2 1 280px", minWidth: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={estiloLabel}>
                Aliases / Abreviaturas ({borrador.aliases.length}) — agrega o quita uno por uno
              </label>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <input
                  type="text"
                  value={nuevoAliasBorrador}
                  onChange={(e) => setNuevoAliasBorrador(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      agregarAliasABorrador();
                    }
                  }}
                  placeholder="Ej: Casa Girón Norte (pulsa Enter o Agregar)"
                  aria-label="Nuevo alias"
                  style={{ ...estiloInput, flex: "1 1 200px" }}
                />
                <button
                  type="button"
                  onClick={agregarAliasABorrador}
                  disabled={!nuevoAliasBorrador.trim()}
                  title="Agregar alias a esta ubicación"
                  aria-label="Agregar alias"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "7px 12px",
                    borderRadius: "8px",
                    border: "1px solid #2F4737",
                    background: "#2F4737",
                    color: "#FFFFFF",
                    fontSize: "0.76rem",
                    fontWeight: 700,
                    cursor: nuevoAliasBorrador.trim() ? "pointer" : "not-allowed",
                    opacity: nuevoAliasBorrador.trim() ? 1 : 0.5,
                  }}
                >
                  <Plus size={13} />
                  <span>Agregar</span>
                </button>
              </div>

              {borrador.aliases.length === 0 ? (
                <span style={{ fontSize: "0.72rem", color: "#847D74" }}>
                  Sin aliases aún. Agrega cómo suelen escribir este lugar (ej. SFN 18 de septiembre).
                </span>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", paddingTop: "2px" }}>
                  {borrador.aliases.map((al, idx) => (
                    <span
                      key={`${al}-${idx}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "3px 6px 3px 9px",
                        borderRadius: "999px",
                        background: "#FFFFFF",
                        border: "1px solid #D5CFC4",
                        color: "#1F1C19",
                        fontSize: "0.73rem",
                        fontWeight: 600,
                      }}
                    >
                      <span>{al}</span>
                      <button
                        type="button"
                        onClick={() => quitarAliasDeBorrador(idx)}
                        title={`Quitar alias ${al}`}
                        aria-label={`Quitar alias ${al}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "16px",
                          height: "16px",
                          borderRadius: "999px",
                          border: "none",
                          background: "#FAF2F2",
                          color: "#8A2E2E",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div style={{ flex: "1 1 180px", minWidth: 0 }}>
              <label style={estiloLabel}>Etiqueta botón WA (máx 20 car.)</label>
              <input
                type="text"
                maxLength={20}
                value={borrador.etiquetaBoton}
                onChange={(e) => setBorrador((p) => ({ ...p, etiquetaBoton: e.target.value }))}
                placeholder="Ej: SFN 18 de Septiembre"
                style={estiloInput}
              />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr 1fr 1fr",
              gap: "8px",
            }}
          >
            <div>
              <label style={estiloLabel}>Dirección Referencial</label>
              <input
                type="text"
                value={borrador.direccion}
                onChange={(e) => setBorrador((p) => ({ ...p, direccion: e.target.value }))}
                placeholder="Av. 18 de Septiembre, Larrea, Parroquia San Juan, Quito"
                style={estiloInput}
              />
            </div>
            <div>
              <label style={estiloLabel}>Envío Fijo USD (0=Gratis, vacío=GPS)</label>
              <input
                type="number"
                step="0.50"
                min="0"
                value={borrador.tarifaEnvioUsd}
                onChange={(e) => setBorrador((p) => ({ ...p, tarifaEnvioUsd: e.target.value }))}
                placeholder="Auto GPS"
                style={estiloInput}
              />
            </div>
            <div>
              <label style={estiloLabel}>Latitud *</label>
              <input
                type="number"
                step="0.0000001"
                value={borrador.latitud}
                onChange={(e) => setBorrador((p) => ({ ...p, latitud: e.target.value }))}
                placeholder="-0.2049194"
                style={estiloInput}
              />
            </div>
            <div>
              <label style={estiloLabel}>Longitud *</label>
              <input
                type="number"
                step="0.0000001"
                value={borrador.longitud}
                onChange={(e) => setBorrador((p) => ({ ...p, longitud: e.target.value }))}
                placeholder="-78.5021051"
                style={estiloInput}
              />
            </div>
          </div>

          {errorForm && (
            <div style={{ fontSize: "0.75rem", color: "#8A2E2E", fontWeight: 600 }}>{errorForm}</div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
            <button
              type="button"
              onClick={() => {
                setMostrarForm(false);
                setEditandoId(null);
              }}
              title="Cancelar edición"
              aria-label="Cancelar"
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "#FFFFFF",
                color: "#57524C",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={guardarBorrador}
              title="Aplicar cambios a la lista"
              aria-label="Aplicar Lugar"
              style={{
                padding: "6px 14px",
                borderRadius: "8px",
                border: "1px solid #221E1B",
                background: "#221E1B",
                color: "#FFFFFF",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Aplicar Lugar
            </button>
          </div>
        </div>
      )}

      {/* Buscador rápido */}
      <div style={{ position: "relative" }}>
        <Search
          size={14}
          color="#6E6861"
          style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
        />
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, alias (ej. SFN 18 de septiembre, Monteolivo, Memorial) o sector..."
          style={{ ...estiloInput, paddingLeft: "30px" }}
        />
      </div>

      {/* Lista de ubicaciones registradas */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
          gap: "10px",
        }}
      >
        {filtradas.map((u) => (
          <div
            key={u.id}
            style={{
              border: `1px solid ${u.activo ? "#D5CFC4" : "#E5E7EB"}`,
              borderRadius: "10px",
              padding: "10px",
              background: u.activo ? "#FAF9F6" : "#F3F4F6",
              opacity: u.activo ? 1 : 0.65,
              display: "flex",
              flexDirection: "column",
              gap: "5px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "6px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#221E1B" }}>{u.nombre}</div>
                <div style={{ fontSize: "0.7rem", color: "#57524C" }}>
                  {u.sector || u.direccion}
                </div>
              </div>
              <span
                style={{
                  fontSize: "0.64rem",
                  fontWeight: 700,
                  padding: "2px 6px",
                  borderRadius: "999px",
                  background: u.tipo === "CEMENTERIO" ? "#FEF3C7" : "#E0F2FE",
                  color: u.tipo === "CEMENTERIO" ? "#92400E" : "#075985",
                  whiteSpace: "nowrap",
                }}
              >
                {TIPOS_UBICACION.find((t) => t.valor === u.tipo)?.etiqueta ?? u.tipo}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" }}>
                {u.aliases.map((al, idx) => (
                  <span
                    key={`${al}-${idx}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "0.66rem",
                      padding: "2px 5px 2px 7px",
                      borderRadius: "999px",
                      background: "#FFFFFF",
                      border: "1px solid #E2DDD4",
                      color: "#3A3530",
                    }}
                  >
                    <span>{al}</span>
                    <button
                      type="button"
                      onClick={() => quitarAliasDeUbicacion(u.id, idx)}
                      title={`Quitar alias ${al}`}
                      aria-label={`Quitar alias ${al}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "14px",
                        height: "14px",
                        borderRadius: "999px",
                        border: "none",
                        background: "#F4F2EE",
                        color: "#8A2E2E",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      <X size={9} />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    if (aliasInlineId === u.id) {
                      setAliasInlineId(null);
                      setAliasInlineTexto("");
                    } else {
                      setAliasInlineId(u.id);
                      setAliasInlineTexto("");
                    }
                  }}
                  title="Agregar un alias nuevo a este lugar"
                  aria-label="Agregar alias"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "3px",
                    padding: "2px 7px",
                    borderRadius: "999px",
                    border: "1px dashed #9CB8A6",
                    background: "#F2F6F3",
                    color: "#2F4737",
                    fontSize: "0.66rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Plus size={10} />
                  <span>Alias</span>
                </button>
              </div>

              {aliasInlineId === u.id && (
                <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                  <input
                    type="text"
                    value={aliasInlineTexto}
                    onChange={(e) => setAliasInlineTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        agregarAliasAUbicacion(u.id, aliasInlineTexto);
                      } else if (e.key === "Escape") {
                        setAliasInlineId(null);
                        setAliasInlineTexto("");
                      }
                    }}
                    placeholder="Nuevo alias…"
                    aria-label={`Nuevo alias para ${u.nombre}`}
                    style={{ ...estiloInput, padding: "4px 8px", fontSize: "0.73rem", flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => agregarAliasAUbicacion(u.id, aliasInlineTexto)}
                    disabled={!aliasInlineTexto.trim()}
                    title="Agregar alias"
                    aria-label="Agregar"
                    style={{
                      padding: "4px 9px",
                      borderRadius: "6px",
                      border: "none",
                      background: "#2F4737",
                      color: "#FFFFFF",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      cursor: aliasInlineTexto.trim() ? "pointer" : "not-allowed",
                      opacity: aliasInlineTexto.trim() ? 1 : 0.5,
                    }}
                  >
                    Añadir
                  </button>
                </div>
              )}
            </div>

            {/* Valor de envío editable directamente en la tarjeta */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                padding: "5px 8px",
                borderRadius: "8px",
                background: "#FFFFFF",
                border: "1px solid #E2DDD4",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  color: "#3A3530",
                }}
              >
                <DollarSign size={12} color="#2F4737" />
                <span>Valor envío:</span>
              </span>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={
                    typeof u.tarifaEnvioUsd === "number" && Number.isFinite(u.tarifaEnvioUsd)
                      ? u.tarifaEnvioUsd
                      : ""
                  }
                  onChange={(e) => actualizarTarifaInline(u.id, e.target.value)}
                  placeholder="Auto GPS"
                  aria-label={`Valor de envío para ${u.nombre}`}
                  style={{
                    width: "84px",
                    padding: "3px 7px",
                    borderRadius: "6px",
                    border: "1px solid #D5CFC4",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: "#221E1B",
                    background: "#FAF9F6",
                    textAlign: "right",
                  }}
                />
                <span
                  style={{
                    fontSize: "0.65rem",
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: "999px",
                    background:
                      typeof u.tarifaEnvioUsd === "number"
                        ? u.tarifaEnvioUsd === 0
                          ? "#DCFCE7"
                          : "#FEF3C7"
                        : "#F3F4F6",
                    color:
                      typeof u.tarifaEnvioUsd === "number"
                        ? u.tarifaEnvioUsd === 0
                          ? "#166534"
                          : "#92400E"
                        : "#57524C",
                    whiteSpace: "nowrap",
                  }}
                >
                  {typeof u.tarifaEnvioUsd === "number"
                    ? u.tarifaEnvioUsd === 0
                      ? "Gratis"
                      : `$${u.tarifaEnvioUsd.toFixed(2)}`
                    : "Auto GPS"}
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
                marginTop: "2px",
                paddingTop: "5px",
                borderTop: "1px dashed #E2DDD4",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "0.68rem",
                  color: "#57524C",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={u.activo}
                  onChange={() => alternarActivo(u.id)}
                />
                <span>Activo</span>
              </label>

              <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                {onProbarEnMapa && (
                  <button
                    type="button"
                    onClick={() => onProbarEnMapa(u)}
                    title="Cotizar y visualizar esta funeraria en el mapa"
                    aria-label="Probar Mapa"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      padding: "3px 7px",
                      borderRadius: "6px",
                      border: "1px solid #BBF7D0",
                      background: "#F0FDF4",
                      color: "#166534",
                      fontSize: "0.68rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <MapPin size={11} />
                    <span>Cotizar</span>
                  </button>
                )}
                {u.urlMaps && (
                  <a
                    href={u.urlMaps}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir ubicación en Google Maps"
                    aria-label="Abrir Maps"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "4px",
                      borderRadius: "6px",
                      border: "1px solid #D5CFC4",
                      background: "#FFFFFF",
                      color: "#3A3530",
                    }}
                  >
                    <ExternalLink size={11} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => abrirEdicion(u)}
                  title="Editar funeraria y aliases"
                  aria-label="Editar"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "4px",
                    borderRadius: "6px",
                    border: "1px solid #D5CFC4",
                    background: "#FFFFFF",
                    color: "#3A3530",
                    cursor: "pointer",
                  }}
                >
                  <Pencil size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => eliminarUbicacion(u.id)}
                  title="Eliminar ubicación del inventario"
                  aria-label="Eliminar"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "4px",
                    borderRadius: "6px",
                    border: "1px solid #E5CACA",
                    background: "#FAF2F2",
                    color: "#8A2E2E",
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
