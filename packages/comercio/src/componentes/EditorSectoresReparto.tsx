"use client";

import React, { useEffect, useMemo, useState } from "react";
import { SelectConBuscador } from "@eco/datagrid";
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Crosshair,
  Layers,
  Loader2,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  SECTORES_REPARTO_QUITO_POR_DEFECTO,
  clasificarSectorReparto,
  extraerCoordenadasDeTexto,
  type CoordenadaGeo,
  type SectorRepartoLogistica,
  type ZonaCoberturaLogistica,
} from "../logistica";
import { cotizarEnvioDesdeEntradaAction } from "../acciones-logistica";
import { MapaCoberturaPichincha } from "./MapaCoberturaPichincha";

export interface PropsEditorSectoresReparto {
  negocio: string;
  origen: CoordenadaGeo;
  origenNombre: string;
  sectores: SectorRepartoLogistica[];
  onChange: (nuevos: SectorRepartoLogistica[]) => void;
  onGuardar?: () => void;
  guardando?: boolean;
}

const PALETA_COLORES_SECTORES = [
  "#2563EB",
  "#DC2626",
  "#14B8A6",
  "#22C55E",
  "#84CC16",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#0EA5E9",
  "#A16207",
  "#EC4899",
];

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "8px 11px",
  borderRadius: "8px",
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  fontSize: "0.84rem",
  color: "var(--ct-221e1b, #221E1B)",
  background: "var(--cf-ffffff, #FFFFFF)",
  boxSizing: "border-box",
};

const estiloLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.75rem",
  fontWeight: 700,
  color: "var(--ct-57524c, #57524C)",
  marginBottom: "4px",
};

function convertirSectoresAZonasMapa(sectores: SectorRepartoLogistica[]): ZonaCoberturaLogistica[] {
  return sectores.map((s) => ({
    id: s.id,
    codigo: s.id,
    nombre: s.nombre,
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 0,
    prioridad: s.orden,
    activo: s.activo,
    color: s.color || "#2563EB",
    sectoresReferencia: s.parroquias,
    poligono: s.poligono,
  }));
}

export function EditorSectoresReparto({
  negocio,
  origen,
  origenNombre,
  sectores,
  onChange,
  onGuardar,
  guardando = false,
}: PropsEditorSectoresReparto) {
  const sectoresOrdenados = useMemo(
    () => [...sectores].sort((a, b) => a.orden - b.orden),
    [sectores]
  );

  const [sectorResaltadoId, setSectorResaltadoId] = useState<string | null>(
    sectoresOrdenados[0]?.id ?? null
  );
  const [sectorDibujandoId, setSectorDibujandoId] = useState<string | null>(null);
  const [verticesBorrador, setVerticesBorrador] = useState<[number, number][]>([]);
  const [secuenciaEnfoque, setSecuenciaEnfoque] = useState(0);
  const [secuenciaVerTodo, setSecuenciaVerTodo] = useState(1);
  const [secuenciaCentrarPrueba, setSecuenciaCentrarPrueba] = useState(0);
  const [mapaAltoAmpliado, setMapaAltoAmpliado] = useState(false);
  const [mapaPantallaCompleta, setMapaPantallaCompleta] = useState(false);

  // Probador de clasificación en vivo
  const [entradaPrueba, setEntradaPrueba] = useState("");
  const [puntoPrueba, setPuntoPrueba] = useState<CoordenadaGeo | null>(null);
  const [textoDireccionPrueba, setTextoDireccionPrueba] = useState<string>("");
  const [probando, setProbando] = useState(false);
  const [avisoLocal, setAvisoLocal] = useState<string | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!mapaPantallaCompleta) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setMapaPantallaCompleta(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mapaPantallaCompleta]);

  const sectorSeleccionado =
    sectoresOrdenados.find((s) => s.id === sectorResaltadoId) ?? sectoresOrdenados[0] ?? null;

  const sectorEnDibujo = sectorDibujandoId
    ? sectoresOrdenados.find((s) => s.id === sectorDibujandoId) ?? null
    : null;

  const zonasParaMapa = useMemo(
    () => convertirSectoresAZonasMapa(sectoresOrdenados),
    [sectoresOrdenados]
  );

  const resultadoPrueba = useMemo(() => {
    if (!puntoPrueba && !textoDireccionPrueba.trim()) return null;
    return clasificarSectorReparto(sectoresOrdenados, puntoPrueba, textoDireccionPrueba);
  }, [sectoresOrdenados, puntoPrueba, textoDireccionPrueba]);

  const totalActivos = sectoresOrdenados.filter((s) => s.activo).length;
  const alturaMapaInline = mapaAltoAmpliado ? 680 : 500;

  function actualizarSector(id: string, cambios: Partial<SectorRepartoLogistica>) {
    onChange(sectores.map((s) => (s.id === id ? { ...s, ...cambios } : s)));
  }

  function seleccionarSector(id: string, enfocar = true) {
    setSectorResaltadoId(id);
    if (sectorDibujandoId && sectorDibujandoId !== id) {
      setSectorDibujandoId(null);
      setVerticesBorrador([]);
    }
    if (enfocar) setSecuenciaEnfoque((n) => n + 1);
  }

  function moverPrioridad(id: string, direccion: -1 | 1) {
    const idx = sectoresOrdenados.findIndex((s) => s.id === id);
    const destinoIdx = idx + direccion;
    if (idx < 0 || destinoIdx < 0 || destinoIdx >= sectoresOrdenados.length) return;
    const copia = [...sectoresOrdenados];
    const [item] = copia.splice(idx, 1);
    copia.splice(destinoIdx, 0, item!);
    onChange(copia.map((s, i) => ({ ...s, orden: i + 1 })));
  }

  function agregarNuevoSector() {
    const num = sectores.length + 1;
    const nuevoId = `sec-custom-${Date.now()}`;
    const color = PALETA_COLORES_SECTORES[(num - 1) % PALETA_COLORES_SECTORES.length] ?? "#2563EB";
    const nuevo: SectorRepartoLogistica = {
      id: nuevoId,
      nombre: `Nuevo Sector ${num}`,
      color,
      activo: true,
      orden: num,
      parroquias: [],
      poligono: [
        [-0.2, -78.5],
        [-0.2, -78.47],
        [-0.17, -78.47],
        [-0.17, -78.5],
      ],
    };
    onChange([...sectores, nuevo]);
    setSectorResaltadoId(nuevoId);
    setSectorDibujandoId(nuevoId);
    setVerticesBorrador([]);
    setErrorLocal(null);
    setAvisoLocal("Haz clic en el mapa para marcar los límites del nuevo sector.");
  }

  function eliminarSector(id: string) {
    if (sectores.length <= 1) {
      setErrorLocal("Debe existir al menos un sector de reparto configurado.");
      return;
    }
    const restantes = sectoresOrdenados
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, orden: idx + 1 }));
    onChange(restantes);
    if (sectorResaltadoId === id) {
      setSectorResaltadoId(restantes[0]?.id ?? null);
    }
    if (sectorDibujandoId === id) {
      setSectorDibujandoId(null);
      setVerticesBorrador([]);
    }
    setErrorLocal(null);
  }

  function aplicarPoligonoDibujado() {
    if (!sectorDibujandoId || verticesBorrador.length < 3) {
      setErrorLocal("Marca al menos 3 puntos en el mapa para cerrar el polígono del sector.");
      return;
    }
    actualizarSector(sectorDibujandoId, { poligono: verticesBorrador });
    setSectorResaltadoId(sectorDibujandoId);
    setSectorDibujandoId(null);
    setVerticesBorrador([]);
    setSecuenciaEnfoque((n) => n + 1);
    setErrorLocal(null);
    setAvisoLocal("Límites del sector actualizados. Pulsa «Guardar Cambios» para publicarlos.");
  }

  function restaurarSectoresBase() {
    const base = SECTORES_REPARTO_QUITO_POR_DEFECTO.map((s) => ({
      ...s,
      parroquias: [...s.parroquias],
      poligono: s.poligono.map(([lat, lng]) => [lat, lng] as [number, number]),
    }));
    onChange(base);
    setSectorResaltadoId(base[0]?.id ?? null);
    setSectorDibujandoId(null);
    setVerticesBorrador([]);
    setSecuenciaVerTodo((n) => n + 1);
    setErrorLocal(null);
    setAvisoLocal("Sectores base de Quito restaurados en pantalla. Pulsa «Guardar Cambios» para guardar.");
  }

  async function probarUbicacion(puntoDirecto?: CoordenadaGeo) {
    setProbando(true);
    setErrorLocal(null);
    setAvisoLocal(null);
    try {
      if (puntoDirecto) {
        setPuntoPrueba(puntoDirecto);
        const res = await cotizarEnvioDesdeEntradaAction({
          negocio,
          lat: puntoDirecto.lat,
          lng: puntoDirecto.lng,
        });
        const dir = res.ok
          ? [
              res.cotizacion.detalleDireccion?.resumenDireccion,
              res.cotizacion.detalleDireccion?.sectorBarrio,
              res.cotizacion.detalleDireccion?.parroquia,
            ]
              .filter(Boolean)
              .join(" · ")
          : "";
        setTextoDireccionPrueba(dir);
        const detectado = clasificarSectorReparto(sectoresOrdenados, puntoDirecto, dir);
        if (detectado) setSectorResaltadoId(detectado.id);
        return;
      }

      const texto = entradaPrueba.trim();
      if (!texto) {
        setErrorLocal("Haz clic en el mapa o escribe una dirección, parroquia o enlace de Maps.");
        return;
      }

      const coordsInline = extraerCoordenadasDeTexto(texto);
      if (coordsInline) {
        setPuntoPrueba(coordsInline);
        setTextoDireccionPrueba(texto);
        setSecuenciaCentrarPrueba((n) => n + 1);
        const detectado = clasificarSectorReparto(sectoresOrdenados, coordsInline, texto);
        if (detectado) setSectorResaltadoId(detectado.id);
        return;
      }

      const res = await cotizarEnvioDesdeEntradaAction({
        negocio,
        enlaceOTexto: texto,
      });
      if (res.ok) {
        const dest = res.cotizacion.destino;
        const dir = [
          res.cotizacion.detalleDireccion?.resumenDireccion,
          res.cotizacion.detalleDireccion?.sectorBarrio,
          res.cotizacion.detalleDireccion?.parroquia,
          texto,
        ]
          .filter(Boolean)
          .join(" · ");
        setPuntoPrueba(dest);
        setTextoDireccionPrueba(dir);
        setSecuenciaCentrarPrueba((n) => n + 1);
        const detectado = clasificarSectorReparto(sectoresOrdenados, dest, dir);
        if (detectado) setSectorResaltadoId(detectado.id);
      } else {
        // Si no es un enlace resoluble, clasificar por texto (parroquia / barrio)
        setPuntoPrueba(null);
        setTextoDireccionPrueba(texto);
        const detectado = clasificarSectorReparto(sectoresOrdenados, null, texto);
        if (detectado) {
          setSectorResaltadoId(detectado.id);
          setSecuenciaEnfoque((n) => n + 1);
        }
      }
    } finally {
      setProbando(false);
    }
  }

  return (
    <div
      style={
        mapaPantallaCompleta
          ? {
              position: "fixed",
              inset: "12px",
              zIndex: 9990,
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              borderRadius: "14px",
              padding: "16px 20px",
              boxShadow: "0 25px 50px -12px rgba(15, 23, 42, 0.38)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              overflowY: "auto",
            }
          : {
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "12px",
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }
      }
    >
      {/* Cabecera */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <Compass size={17} color="#2563EB" />
            <strong style={{ fontSize: "0.94rem", color: "var(--ct-221e1b, #221E1B)" }}>
              Mapa de Sectorización de Quito (Organización de Entregas)
            </strong>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "2px 9px",
                borderRadius: "999px",
                background: "var(--cf-eff6ff, #EFF6FF)",
                border: "1px solid var(--cb-bfdbfe, #BFDBFE)",
                color: "var(--ct-1d4ed8, #1D4ED8)",
                fontSize: "0.71rem",
                fontWeight: 700,
              }}
            >
              Solo rutas · no cambia tarifas
            </span>
          </div>
          <div style={{ fontSize: "0.75rem", color: "var(--ct-847d74, #847D74)" }}>
            Cada entrega se clasifica automáticamente en su sector según la ubicación GPS o barrio (
            {totalActivos} de {sectoresOrdenados.length} activos). En zonas solapadas aplica primero
            el número de prioridad menor.
          </div>
        </div>

        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            onClick={agregarNuevoSector}
            title="Crear un nuevo sector de reparto y dibujarlo en el mapa"
            aria-label="Nuevo Sector"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 12px",
              borderRadius: "8px",
              border: "1px solid var(--cb-221e1b, #221E1B)",
              background: "#221E1B",
              color: "#FFFFFF",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Plus size={14} />
            <span>Nuevo Sector</span>
          </button>

          <button
            type="button"
            onClick={restaurarSectoresBase}
            title="Restaurar los sectores base de Quito (Norte, Sur, Calderón, Chillogallo, Valles)"
            aria-label="Sectores Base"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 11px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-57524c, #57524C)",
              fontSize: "0.76rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} />
            <span>Sectores Base</span>
          </button>

          {!mapaPantallaCompleta && (
            <button
              type="button"
              onClick={() => setMapaAltoAmpliado((v) => !v)}
              title={mapaAltoAmpliado ? "Volver al alto normal" : "Ampliar la altura del mapa"}
              aria-label={mapaAltoAmpliado ? "Alto Normal" : "Ampliar Mapa"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 11px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: mapaAltoAmpliado
                  ? "var(--cf-f4f2ee, #F4F2EE)"
                  : "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-221e1b, #221E1B)",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <MapIcon size={13} />
              <span>{mapaAltoAmpliado ? "Alto Normal" : "Ampliar Mapa"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMapaPantallaCompleta((v) => !v)}
            title={
              mapaPantallaCompleta
                ? "Salir de pantalla completa (Esc)"
                : "Abrir mapa de sectores a pantalla completa"
            }
            aria-label={mapaPantallaCompleta ? "Cerrar Vista" : "Pantalla Completa"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 12px",
              borderRadius: "8px",
              border: mapaPantallaCompleta
                ? "1px solid #8A2E2E"
                : "1px solid var(--cb-221e1b, #221E1B)",
              background: mapaPantallaCompleta
                ? "var(--cf-faf2f2, #FAF2F2)"
                : "var(--cf-f4f2ee, #F4F2EE)",
              color: mapaPantallaCompleta
                ? "var(--ct-8a2e2e, #8A2E2E)"
                : "var(--ct-3a3530, #3A3530)",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {mapaPantallaCompleta ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{mapaPantallaCompleta ? "Cerrar Vista" : "Pantalla Completa"}</span>
          </button>

          {mapaPantallaCompleta && onGuardar && (
            <button
              type="button"
              disabled={guardando}
              onClick={onGuardar}
              title="Guardar cambios de sectorización"
              aria-label="Guardar Cambios"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 13px",
                borderRadius: "8px",
                border: "1px solid #2F4737",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: guardando ? "wait" : "pointer",
              }}
            >
              {guardando ? <Loader2 size={14} /> : <Save size={14} />}
              <span>Guardar Cambios</span>
            </button>
          )}
        </div>
      </div>

      {/* Chips rápidos de sectores para saltar de uno a otro */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
        {sectoresOrdenados.map((s) => {
          const sel = sectorSeleccionado?.id === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => seleccionarSector(s.id, true)}
              title={`Editar y enfocar ${s.nombre} (prioridad #${s.orden})`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 10px",
                borderRadius: "999px",
                border: sel
                  ? `1.5px solid ${s.color}`
                  : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: sel ? `${s.color}18` : "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.74rem",
                fontWeight: sel ? 800 : 600,
                opacity: s.activo ? 1 : 0.55,
                cursor: "pointer",
              }}
            >
              <span
                aria-hidden
                style={{
                  width: "9px",
                  height: "9px",
                  borderRadius: "999px",
                  background: s.activo ? s.color : "#94A3B8",
                  flexShrink: 0,
                }}
              />
              <span>{s.nombre}</span>
              <span style={{ fontSize: "0.66rem", color: "var(--ct-847d74, #847D74)" }}>
                #{s.orden}
              </span>
            </button>
          );
        })}
      </div>

      {/* Panel de edición del sector seleccionado */}
      {sectorSeleccionado && (
        <div
          style={{
            background: "var(--cf-f8f7f4, #F8F7F4)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderLeft: `4px solid ${sectorSeleccionado.color || "#2563EB"}`,
            borderRadius: "10px",
            padding: "12px 14px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {/* Fila 1: Selector + acciones */}
          <div style={{ display: "flex", alignItems: "end", gap: "8px", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 240px" }}>
              <label style={estiloLabel}>Sector Seleccionado</label>
              <SelectConBuscador
                value={sectorSeleccionado.id}
                onChange={(e) => seleccionarSector(e.target.value, true)}
                style={{
                  ...estiloInput,
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  cursor: "pointer",
                }}
              >
                {sectoresOrdenados.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.activo ? "●" : "○"} #{s.orden} {s.nombre} ({s.poligono.length} vértices)
                  </option>
                ))}
              </SelectConBuscador>
            </div>

            <button
              type="button"
              onClick={() => moverPrioridad(sectorSeleccionado.id, -1)}
              disabled={sectoresOrdenados[0]?.id === sectorSeleccionado.id}
              title="Subir prioridad de clasificación"
              aria-label="Subir Prioridad"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: "36px",
                width: "36px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                cursor:
                  sectoresOrdenados[0]?.id === sectorSeleccionado.id ? "not-allowed" : "pointer",
                opacity: sectoresOrdenados[0]?.id === sectorSeleccionado.id ? 0.45 : 1,
              }}
            >
              <ArrowUp size={14} />
            </button>

            <button
              type="button"
              onClick={() => moverPrioridad(sectorSeleccionado.id, 1)}
              disabled={
                sectoresOrdenados[sectoresOrdenados.length - 1]?.id === sectorSeleccionado.id
              }
              title="Bajar prioridad de clasificación"
              aria-label="Bajar Prioridad"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: "36px",
                width: "36px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                cursor:
                  sectoresOrdenados[sectoresOrdenados.length - 1]?.id === sectorSeleccionado.id
                    ? "not-allowed"
                    : "pointer",
                opacity:
                  sectoresOrdenados[sectoresOrdenados.length - 1]?.id === sectorSeleccionado.id
                    ? 0.45
                    : 1,
              }}
            >
              <ArrowDown size={14} />
            </button>

            <button
              type="button"
              onClick={() => setSecuenciaEnfoque((n) => n + 1)}
              title="Enfocar este sector en el mapa"
              aria-label="Enfocar Sector"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                height: "36px",
                padding: "0 11px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.76rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Crosshair size={14} />
              <span>Enfocar</span>
            </button>

            <button
              type="button"
              onClick={() => setSecuenciaVerTodo((n) => n + 1)}
              title="Ver todos los sectores de Quito en el mapa"
              aria-label="Ver Todos"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                height: "36px",
                padding: "0 11px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-57524c, #57524C)",
                fontSize: "0.76rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Layers size={14} />
              <span>Ver Todos</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (sectorDibujandoId === sectorSeleccionado.id) {
                  setSectorDibujandoId(null);
                  setVerticesBorrador([]);
                } else {
                  setSectorDibujandoId(sectorSeleccionado.id);
                  setVerticesBorrador([]);
                }
              }}
              title={`Dibujar nuevos límites para «${sectorSeleccionado.nombre}»`}
              aria-label="Dibujar Límites"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                height: "36px",
                padding: "0 12px",
                borderRadius: "8px",
                border:
                  sectorDibujandoId === sectorSeleccionado.id
                    ? "1px solid #8A2E2E"
                    : "1px solid var(--cb-221e1b, #221E1B)",
                background:
                  sectorDibujandoId === sectorSeleccionado.id ? "#8A2E2E" : "#221E1B",
                color: "#FFFFFF",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <PenTool size={13} />
              <span>
                {sectorDibujandoId === sectorSeleccionado.id ? "Dibujando..." : "Dibujar Límites"}
              </span>
            </button>

            {sectores.length > 1 && (
              <button
                type="button"
                onClick={() => eliminarSector(sectorSeleccionado.id)}
                title={`Eliminar el sector «${sectorSeleccionado.nombre}»`}
                aria-label="Eliminar Sector"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  height: "36px",
                  padding: "0 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-e5caca, #E5CACA)",
                  background: "var(--cf-faf2f2, #FAF2F2)",
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
            )}
          </div>

          {/* Fila 2: Campos editables */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
              gap: "10px",
              alignItems: "end",
            }}
          >
            <div style={{ display: "flex", gap: "8px", alignItems: "flex-end", flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  height: "35px",
                  padding: "0 10px",
                  borderRadius: "8px",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flex: "1 1 auto",
                }}
              >
                <input
                  type="checkbox"
                  checked={sectorSeleccionado.activo}
                  onChange={(e) =>
                    actualizarSector(sectorSeleccionado.id, { activo: e.target.checked })
                  }
                />
                <span>Activo</span>
              </label>

              <div>
                <label style={estiloLabel}>Color</label>
                <input
                  type="color"
                  value={sectorSeleccionado.color || "#2563EB"}
                  onChange={(e) =>
                    actualizarSector(sectorSeleccionado.id, { color: e.target.value })
                  }
                  style={{
                    width: "44px",
                    height: "35px",
                    padding: "2px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    cursor: "pointer",
                    display: "block",
                  }}
                />
              </div>
            </div>

            <div>
              <label style={estiloLabel}>Nombre del Sector</label>
              <input
                type="text"
                value={sectorSeleccionado.nombre}
                onChange={(e) =>
                  actualizarSector(sectorSeleccionado.id, { nombre: e.target.value })
                }
                placeholder="Ej. Norte, Sur, Cumbayá..."
                style={{ ...estiloInput, fontWeight: 700, padding: "7px 10px" }}
              />
            </div>

            <div style={{ gridColumn: "span 2" }}>
              <label style={estiloLabel}>
                Parroquias / Barrios clave (clasifica cuando no hay GPS)
              </label>
              <input
                type="text"
                value={sectorSeleccionado.parroquias.join(", ")}
                onChange={(e) =>
                  actualizarSector(sectorSeleccionado.id, {
                    parroquias: e.target.value
                      .split(",")
                      .map((p) => p.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Ej. calderon, carapungo, llano chico"
                style={{ ...estiloInput, padding: "7px 10px", fontSize: "0.79rem" }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Barra de dibujo activo */}
      {sectorEnDibujo && (
        <div
          style={{
            background: "var(--cf-faf2f2, #FAF2F2)",
            border: "1px solid var(--cb-e5caca, #E5CACA)",
            borderRadius: "9px",
            padding: "9px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
            fontSize: "0.79rem",
            color: "var(--ct-8a2e2e, #8A2E2E)",
          }}
        >
          <span>
            ✏️ <strong>Dibujando sector «{sectorEnDibujo.nombre}»:</strong> haz clic en el mapa
            marcando cada esquina ({verticesBorrador.length} vértices).
          </span>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={verticesBorrador.length === 0}
              onClick={() => setVerticesBorrador((prev) => prev.slice(0, -1))}
              title="Quitar el último vértice marcado"
              aria-label="Deshacer Punto"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid var(--cb-debaba, #DEBABA)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-8a2e2e, #8A2E2E)",
                fontSize: "0.74rem",
                fontWeight: 700,
                cursor: verticesBorrador.length === 0 ? "not-allowed" : "pointer",
                opacity: verticesBorrador.length === 0 ? 0.5 : 1,
              }}
            >
              <Undo2 size={13} />
              <span>Deshacer Punto</span>
            </button>

            <button
              type="button"
              onClick={aplicarPoligonoDibujado}
              title="Aplicar los límites dibujados al sector"
              aria-label="Aplicar Límites"
              style={{
                padding: "5px 12px",
                borderRadius: "6px",
                border: "none",
                background: "#8A2E2E",
                color: "#FFFFFF",
                fontSize: "0.74rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Aplicar Límites
            </button>

            <button
              type="button"
              onClick={() => {
                setSectorDibujandoId(null);
                setVerticesBorrador([]);
              }}
              title="Cancelar edición del polígono"
              aria-label="Cancelar"
              style={{
                padding: "5px 10px",
                borderRadius: "6px",
                border: "1px solid var(--cb-debaba, #DEBABA)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-8a2e2e, #8A2E2E)",
                fontSize: "0.74rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Mapa interactivo de sectores */}
      <div style={{ flex: mapaPantallaCompleta ? "1 1 auto" : undefined }}>
        <MapaCoberturaPichincha
          origen={origen}
          origenNombre={origenNombre}
          destino={puntoPrueba}
          zonas={zonasParaMapa}
          zonaResaltadaId={sectorSeleccionado?.id ?? sectorResaltadoId}
          alturaPx={alturaMapaInline}
          alturaCss={mapaPantallaCompleta ? "calc(100vh - 340px)" : undefined}
          modoDibujoPoligono={Boolean(sectorDibujandoId)}
          modoSectores={true}
          verticesDibujo={verticesBorrador}
          secuenciaEnfoqueZona={secuenciaEnfoque}
          secuenciaVerTodo={secuenciaVerTodo}
          secuenciaCentrarDestino={secuenciaCentrarPrueba}
          onSeleccionarPunto={(pt) => {
            void probarUbicacion(pt);
          }}
          onAgregarVerticePoligono={(pt) => {
            setVerticesBorrador((prev) => [...prev, [pt.lat, pt.lng]]);
          }}
        />
      </div>

      {/* Probador rápido de sectorización */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <input
          type="text"
          value={entradaPrueba}
          onChange={(e) => setEntradaPrueba(e.target.value)}
          placeholder="Probar clasificación: haz clic en el mapa, pega un link de Maps/Waze o escribe un barrio (ej. Conocoto, Chillogallo, Carapungo)..."
          style={{ ...estiloInput, flex: "1 1 280px" }}
        />
        <button
          type="button"
          disabled={probando}
          onClick={() => void probarUbicacion()}
          title="Verificar en qué sector de reparto cae esta ubicación"
          aria-label="Probar Sector"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "0 14px",
            borderRadius: "8px",
            border: "1px solid #2563EB",
            background: "#2563EB",
            color: "#FFFFFF",
            fontSize: "0.78rem",
            fontWeight: 700,
            cursor: probando ? "wait" : "pointer",
          }}
        >
          {probando ? <Loader2 size={14} /> : <MapPin size={14} />}
          <span>Probar Sector</span>
        </button>
      </div>

      {(puntoPrueba || textoDireccionPrueba) && (
        <div
          style={{
            background: "var(--cf-f8f7f4, #F8F7F4)",
            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
            borderRadius: "9px",
            padding: "10px 12px",
            fontSize: "0.8rem",
            color: "var(--ct-1f1c19, #1F1C19)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong>Sector asignado:</strong>
              {resultadoPrueba ? (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "2px 10px",
                    borderRadius: "999px",
                    background: `${resultadoPrueba.color}1F`,
                    border: `1.5px solid ${resultadoPrueba.color}`,
                    color: "var(--ct-1f1c19, #1F1C19)",
                    fontSize: "0.76rem",
                    fontWeight: 800,
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "999px",
                      background: resultadoPrueba.color,
                    }}
                  />
                  <span>{resultadoPrueba.nombre}</span>
                </span>
              ) : (
                <span style={{ color: "var(--ct-847d74, #847D74)", fontWeight: 600 }}>
                  Fuera de los sectores configurados
                </span>
              )}
            </div>
            {textoDireccionPrueba && (
              <div style={{ fontSize: "0.73rem", color: "var(--ct-57524c, #57524C)" }}>
                📍 {textoDireccionPrueba}
              </div>
            )}
          </div>
          {puntoPrueba && (
            <span style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>
              {puntoPrueba.lat.toFixed(5)}, {puntoPrueba.lng.toFixed(5)}
            </span>
          )}
        </div>
      )}

      {errorLocal && (
        <div
          style={{
            background: "var(--cf-faf2f2, #FAF2F2)",
            border: "1px solid var(--cb-e5caca, #E5CACA)",
            borderRadius: "8px",
            padding: "8px 12px",
            fontSize: "0.78rem",
            color: "var(--ct-8a2e2e, #8A2E2E)",
          }}
        >
          {errorLocal}
        </div>
      )}

      {avisoLocal && (
        <div
          style={{
            background: "var(--cf-f2f6f3, #F2F6F3)",
            border: "1px solid var(--cb-bbf7d0, #BBF7D0)",
            borderRadius: "8px",
            padding: "8px 12px",
            fontSize: "0.78rem",
            color: "var(--ct-2b4a36, #2B4A36)",
          }}
        >
          {avisoLocal}
        </div>
      )}
    </div>
  );
}
