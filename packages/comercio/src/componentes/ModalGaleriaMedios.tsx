"use client";
import { SelectConBuscador } from "@eco/datagrid";

import React, { useState, useEffect, useRef } from "react";
import { validarTextoConfirmacionEliminacion } from "@eco/primitivas";
import {
  X,
  Image as ImageIcon,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Search,
  RefreshCw,
  Folder,
  Layers,
  Filter,
  ExternalLink,
  Loader2,
  HardDrive,
  FileCheck,
  Sparkles,
} from "lucide-react";
import {
  listarGaleriaNegocioAction,
  eliminarImagenGaleriaAction,
  subirImagenCatalogoAction,
  ElementoMedioGaleria,
} from "../acciones";
import { subirImagenClienteOAccion } from "../utils/clienteStorage";
import {
  guardarCambiosGaleriaAction,
  obtenerBibliotecaGaleriaAction,
} from "../acciones-galeria-medios";
import {
  medioCoincideBusquedaGaleria,
  nombreLegibleArchivo,
  rutaDesdeUrlPublicaGaleria,
  type MetadatosGaleria,
  type UsoMedioGaleria,
} from "../galeria-medios";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  negocio?: string;
  onSeleccionarImagen?: (url: string, medio?: ElementoMedioGaleria) => void;
  onSeleccionarMultiples?: (urls: string[], medios?: ElementoMedioGaleria[]) => void;
  modoSeleccion?: "simple" | "multiple";
  titulo?: string;
  carpetaPredeterminada?: "portadas" | "variantes" | "galeria" | "general" | "";
}

export function ModalGaleriaMedios({
  abierto,
  onCerrar,
  negocio = "tranqi",
  onSeleccionarImagen,
  onSeleccionarMultiples,
  modoSeleccion = "simple",
  titulo = "Galería y Biblioteca Multimedia del Negocio",
  carpetaPredeterminada = "",
}: Props) {
  const [tabActiva, setTabActiva] = useState<"biblioteca" | "subir">("biblioteca");
  const [medios, setMedios] = useState<ElementoMedioGaleria[]>([]);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroCarpeta, setFiltroCarpeta] = useState<string>(carpetaPredeterminada);
  // Álbumes de la Galería de imágenes (vacío si el usuario no tiene acceso a la biblioteca)
  const [metaGaleria, setMetaGaleria] = useState<MetadatosGaleria | null>(null);
  const [filtroAlbum, setFiltroAlbum] = useState<string>("");
  const [usosPorRuta, setUsosPorRuta] = useState<Record<string, UsoMedioGaleria[]>>({});
  const [seleccionado, setSeleccionado] = useState<ElementoMedioGaleria | null>(null);
  const [seleccionadosMultiples, setSeleccionadosMultiples] = useState<ElementoMedioGaleria[]>([]);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [confirmarEliminar, setConfirmarEliminar] = useState<ElementoMedioGaleria | null>(null);
  const [textoConfirmarEliminar, setTextoConfirmarEliminar] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTextoConfirmarEliminar("");
  }, [confirmarEliminar]);
  const [exito, setExito] = useState<string | null>(null);

  // Estados de subida
  const [arrastrando, setArrastrando] = useState(false);
  const [subiendoArchivos, setSubiendoArchivos] = useState(false);
  const [archivosProgreso, setArchivosProgreso] = useState<{ nombre: string; estado: "subiendo" | "listo" | "error" }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const cargarMedios = async () => {
    setCargando(true);
    setError(null);
    try {
      // 1. Biblioteca completa (todas las carpetas y los álbumes de la Galería de imágenes)
      const bib = await obtenerBibliotecaGaleriaAction(negocio).catch(() => null);
      if (bib && bib.ok) {
        setMetaGaleria(bib.biblioteca.meta);
        setUsosPorRuta(Object.fromEntries(bib.biblioteca.medios.map((m) => [m.ruta, m.usos])));
        setMedios(
          bib.biblioteca.medios.map((m) => ({
            id: m.ruta,
            nombre: m.nombreArchivo,
            rutaCompleta: m.ruta,
            urlPublica: m.urlPublica,
            carpeta: m.carpeta,
            tamanioBytes: m.tamanioBytes,
            creadoEn: m.creadoEn ?? undefined,
            tipoMime: m.tipoMime,
          }))
        );
        return;
      }
      setMetaGaleria(null);
      // 2. Respaldo: listado simple por carpeta
      const res = await listarGaleriaNegocioAction(negocio);
      if (res.ok) {
        setMedios(res.medios || []);
      } else {
        setError(res.error || "No se pudieron cargar los archivos de la galería.");
      }
    } catch (e: any) {
      setError(`Error al conectar con la galería: ${e.message || e}`);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (abierto) {
      cargarMedios();
      setSeleccionado(null);
      setSeleccionadosMultiples([]);
      setConfirmarEliminar(null);
      setExito(null);
      setError(null);
    }
  }, [abierto, negocio]);

  if (!abierto) return null;

  const albumesGaleria = metaGaleria?.albumes ?? [];
  const albumesDeMedio = (m: ElementoMedioGaleria) =>
    metaGaleria?.medios[m.rutaCompleta]?.albumIds ?? [];
  const mediosFiltrados = medios.filter((m) => {
    const coincideTexto = metaGaleria
      ? medioCoincideBusquedaGaleria(
          {
            ruta: m.rutaCompleta,
            nombreArchivo: m.nombre,
            carpeta: m.carpeta,
            urlPublica: m.urlPublica,
            tamanioBytes: m.tamanioBytes ?? 0,
            creadoEn: m.creadoEn ?? null,
            tipoMime: m.tipoMime ?? "image/jpeg",
            usos: [],
          },
          metaGaleria,
          busqueda
        )
      : !busqueda.trim() ||
        m.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        m.rutaCompleta.toLowerCase().includes(busqueda.toLowerCase());
    const coincideCarpeta = !filtroCarpeta || m.carpeta === filtroCarpeta;
    const ids = albumesDeMedio(m);
    const coincideAlbum =
      !filtroAlbum ||
      (filtroAlbum === "SIN_ALBUM" ? ids.length === 0 : ids.includes(filtroAlbum));
    return coincideTexto && coincideCarpeta && coincideAlbum;
  });

  const handleSubirArchivos = async (archivos: FileList | File[]) => {
    if (!archivos || archivos.length === 0) return;
    setSubiendoArchivos(true);
    setError(null);
    setExito(null);

    const LIMITE_5MB = 5 * 1024 * 1024;
    const lista = Array.from(archivos);

    // Detectar de inmediato archivos que superan 5MB
    const excedidos = lista.filter((f) => f.size > LIMITE_5MB);
    if (excedidos.length > 0) {
      const detalleExcedidos = excedidos
        .map((f) => `"${f.name}" (${(f.size / (1024 * 1024)).toFixed(2)} MB)`)
        .join(", ");
      setError(`⚠️ Advertencia de tamaño: Se detectaron archivos que superan el límite de 5 MB: ${detalleExcedidos}. Por favor selecciona fotos de menor peso.`);
    }

    setArchivosProgreso(
      lista.map((f) => ({
        nombre: f.name,
        estado: f.size > LIMITE_5MB ? "error" : "subiendo",
      }))
    );

    let exitosos = 0;
    let ultimaUrl = "";
    const rutasSubidas: string[] = [];
    let ultimoMedio: ElementoMedioGaleria | undefined;

    for (let i = 0; i < lista.length; i++) {
      const file = lista[i]!;
      if (file.size > LIMITE_5MB) {
        continue;
      }
      try {
        const res = await subirImagenClienteOAccion(file, negocio, filtroCarpeta || "portadas");
        if (res.ok && res.urlPublica) {
          exitosos++;
          ultimaUrl = res.urlPublica;
          const rutaSubida = rutaDesdeUrlPublicaGaleria(res.urlPublica);
          if (rutaSubida) rutasSubidas.push(rutaSubida);
          setArchivosProgreso((prev) =>
            prev.map((item, idx) => (idx === i ? { ...item, estado: "listo" } : item))
          );
        } else {
          setArchivosProgreso((prev) =>
            prev.map((item, idx) => (idx === i ? { ...item, estado: "error" } : item))
          );
        }
      } catch {
        setArchivosProgreso((prev) =>
          prev.map((item, idx) => (idx === i ? { ...item, estado: "error" } : item))
        );
      }
    }

    setSubiendoArchivos(false);
    // Si hay un álbum elegido, las fotos nuevas quedan dentro de ese álbum
    if (rutasSubidas.length > 0 && filtroAlbum && filtroAlbum !== "SIN_ALBUM") {
      await guardarCambiosGaleriaAction(negocio, [
        { tipo: "AGREGAR_A_ALBUM", albumId: filtroAlbum, rutas: rutasSubidas },
      ]).catch(() => null);
    }
    if (exitosos > 0) {
      setExito(`¡Se subieron ${exitosos} imagen(es) a la galería de ${negocio.toUpperCase()}!`);
      await cargarMedios();
      setTabActiva("biblioteca");
    } else if (excedidos.length === 0) {
      setError("No se pudo subir ninguno de los archivos seleccionados.");
    }
  };

  const handleEliminar = async (medio: ElementoMedioGaleria) => {
    setEliminandoId(medio.id);
    setError(null);
    try {
      const res = await eliminarImagenGaleriaAction(negocio, medio.rutaCompleta);
      if (res.ok) {
        setMedios((prev) => prev.filter((m) => m.id !== medio.id && m.rutaCompleta !== medio.rutaCompleta));
        if (seleccionado?.id === medio.id) {
          setSeleccionado(null);
        }
        setConfirmarEliminar(null);
        setExito(`Imagen "${medio.nombre}" eliminada de la galería.`);
      } else {
        setError(res.error || "No se pudo eliminar la imagen.");
      }
    } catch (e: any) {
      setError(`Error al eliminar: ${e.message || e}`);
    } finally {
      setEliminandoId(null);
    }
  };

  const handleConfirmarSeleccion = () => {
    if (seleccionado && onSeleccionarImagen) {
      onSeleccionarImagen(seleccionado.urlPublica, seleccionado);
      onCerrar();
    }
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes <= 0) return "—";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        background: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 99999,
        padding: "16px",
        boxSizing: "border-box",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          borderRadius: "14px",
          width: "100%",
          maxWidth: "960px",
          height: "90vh",
          maxHeight: "720px",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          overflow: "hidden",
          border: "1px solid var(--cb-e2e8f0, #E2E8F0)",
        }}
      >
        {/* CABECERA */}
        <div
          style={{
            padding: "14px 20px",
            background: "#0F172A",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #1E293B",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "8px",
                background: "rgba(56, 189, 248, 0.2)",
                border: "1px solid rgba(56, 189, 248, 0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#38BDF8",
              }}
            >
              <ImageIcon size={20} />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                  {titulo}
                </h3>
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 800,
                    textTransform: "uppercase",
                    padding: "2px 8px",
                    borderRadius: "12px",
                    background: "#0284C7",
                    color: "#FFFFFF",
                  }}
                >
                  {negocio.toUpperCase()}
                </span>
              </div>
              <p style={{ margin: "2px 0 0 0", fontSize: "0.72rem", color: "var(--ct-94a3b8, #94A3B8)" }}>
                Biblioteca en la nube (Supabase Storage). Sube fotos de tu equipo o selecciona existentes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--ct-94a3b8, #94A3B8)",
              cursor: "pointer",
              padding: "6px",
              borderRadius: "6px",
              display: "flex",
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* BARRA DE TABS & FILTROS */}
        <div
          style={{
            padding: "10px 20px",
            background: "var(--cf-f8fafc, #F8FAFC)",
            borderBottom: "1px solid var(--cb-e2e8f0, #E2E8F0)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              onClick={() => setTabActiva("biblioteca")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 14px",
                borderRadius: "8px",
                fontSize: "0.8rem",
                fontWeight: tabActiva === "biblioteca" ? 800 : 600,
                border: tabActiva === "biblioteca" ? "1.5px solid #0284C7" : "1px solid var(--cb-cbd5e1, #CBD5E1)",
                background: tabActiva === "biblioteca" ? "#0284C7" : "var(--cf-ffffff, #FFFFFF)",
                color: tabActiva === "biblioteca" ? "#FFFFFF" : "var(--ct-475569, #475569)",
                cursor: "pointer",
              }}
            >
              <Folder size={14} />
              <span>Explorar Biblioteca ({medios.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setTabActiva("subir")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 14px",
                borderRadius: "8px",
                fontSize: "0.8rem",
                fontWeight: tabActiva === "subir" ? 800 : 600,
                border: tabActiva === "subir" ? "1.5px solid #059669" : "1px solid var(--cb-cbd5e1, #CBD5E1)",
                background: tabActiva === "subir" ? "#059669" : "var(--cf-ffffff, #FFFFFF)",
                color: tabActiva === "subir" ? "#FFFFFF" : "var(--ct-475569, #475569)",
                cursor: "pointer",
              }}
            >
              <Upload size={14} />
              <span>+ Subir Nuevas Fotos</span>
            </button>
          </div>

          {tabActiva === "biblioteca" && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1, maxWidth: "420px" }}>
              {/* Buscador */}
              <div style={{ position: "relative", flex: 1 }}>
                <Search
                  size={14}
                  color="#94A3B8"
                  style={{ position: "absolute", left: "9px", top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  type="text"
                  placeholder="Buscar por nombre..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "6px 10px 6px 30px",
                    borderRadius: "6px",
                    border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    fontSize: "0.78rem",
                    boxSizing: "border-box",
                    background: "var(--cf-ffffff, #FFFFFF)",
                  }}
                />
              </div>

              {/* Filtro Carpeta */}
              <SelectConBuscador
                value={filtroCarpeta}
                onChange={(e) => setFiltroCarpeta(e.target.value)}
                style={{
                  padding: "6px 10px",
                  borderRadius: "6px",
                  border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                  fontSize: "0.78rem",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-334155, #334155)",
                  fontWeight: 600,
                }}
              >
                <option value="">Todas las carpetas</option>
                <option value="portadas">Portadas Master</option>
                <option value="variantes">Variantes / Tamaños</option>
                <option value="galeria">Galería Adicional</option>
                <option value="general">General</option>
              </SelectConBuscador>

              {/* Botón Refrescar */}
              <button
                type="button"
                onClick={cargarMedios}
                disabled={cargando}
                title="Recargar archivos de la galería"
                style={{
                  background: "var(--cf-ffffff, #FFFFFF)",
                  border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                  borderRadius: "6px",
                  padding: "6px 8px",
                  cursor: cargando ? "wait" : "pointer",
                  color: "var(--ct-475569, #475569)",
                  display: "flex",
                }}
              >
                <RefreshCw size={14} className={cargando ? "eco-spin" : ""} />
              </button>
            </div>
          )}
        </div>

        {/* MENSAJES FEEDBACK */}
        {error && (
          <div
            style={{
              background: "var(--cf-fef2f2, #FEF2F2)",
              borderBottom: "1px solid var(--cb-fca5a5, #FCA5A5)",
              color: "var(--ct-991b1b, #991B1B)",
              padding: "8px 16px",
              fontSize: "0.78rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setError(null)}
              style={{ background: "none", border: "none", color: "var(--ct-991b1b, #991B1B)", cursor: "pointer", padding: 0 }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {exito && (
          <div
            style={{
              background: "var(--cf-f0fdf4, #F0FDF4)",
              borderBottom: "1px solid #86EFAC",
              color: "var(--ct-166534, #166534)",
              padding: "8px 16px",
              fontSize: "0.78rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <CheckCircle2 size={14} />
              <span>{exito}</span>
            </div>
            <button
              onClick={() => setExito(null)}
              style={{ background: "none", border: "none", color: "var(--ct-166534, #166534)", cursor: "pointer", padding: 0 }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* CONTENIDO PRINCIPAL */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px" }}>
          {/* TAB 1: BIBLIOTECA DE MEDIOS */}
          {tabActiva === "biblioteca" && (
            <div>
              {albumesGaleria.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    flexWrap: "wrap",
                    marginBottom: "12px",
                  }}
                >
                  <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--ct-64748b, #64748B)", textTransform: "uppercase", letterSpacing: "0.04em", marginRight: "2px" }}>
                    Álbumes
                  </span>
                  {[
                    { id: "", nombre: "Todos", color: "", conteo: medios.length },
                    ...albumesGaleria.map((a) => ({
                      id: a.id,
                      nombre: a.nombre,
                      color: a.color,
                      conteo: medios.filter((m) => albumesDeMedio(m).includes(a.id)).length,
                    })),
                    {
                      id: "SIN_ALBUM",
                      nombre: "Sin álbum",
                      color: "",
                      conteo: medios.filter((m) => albumesDeMedio(m).length === 0).length,
                    },
                  ].map((a) => {
                    const activo = filtroAlbum === a.id;
                    return (
                      <button
                        key={a.id || "todos"}
                        type="button"
                        onClick={() => setFiltroAlbum(a.id)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: `1.5px solid ${activo ? "#221E1B" : a.color || "var(--cb-cbd5e1, #CBD5E1)"}`,
                          background: activo ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                          color: activo ? "#FFFFFF" : "var(--ct-334155, #334155)",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {a.color && (
                          <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: a.color }} />
                        )}
                        {a.nombre}
                        <span style={{ opacity: 0.7, fontWeight: 600 }}>{a.conteo}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {cargando ? (
                <div style={{ padding: "60px 0", textAlign: "center", color: "var(--ct-64748b, #64748B)" }}>
                  <Loader2 size={32} className="eco-spin" style={{ margin: "0 auto 12px" }} />
                  <p style={{ margin: 0, fontSize: "0.85rem", fontWeight: 600 }}>
                    Consultando biblioteca multimedia de {negocio.toUpperCase()}...
                  </p>
                </div>
              ) : mediosFiltrados.length === 0 ? (
                <div
                  style={{
                    padding: "60px 20px",
                    textAlign: "center",
                    background: "var(--cf-f8fafc, #F8FAFC)",
                    borderRadius: "12px",
                    border: "2px dashed var(--cb-cbd5e1, #CBD5E1)",
                  }}
                >
                  <ImageIcon size={44} color="#94A3B8" style={{ margin: "0 auto 10px" }} />
                  <h4 style={{ margin: "0 0 6px 0", fontSize: "0.95rem", color: "var(--ct-334155, #334155)" }}>
                    No hay imágenes disponibles en esta carpeta
                  </h4>
                  <p style={{ margin: "0 0 16px 0", fontSize: "0.78rem", color: "var(--ct-64748b, #64748B)" }}>
                    Sube fotos desde tu equipo o disco local para utilizarlas en los productos.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTabActiva("subir")}
                    style={{
                      background: "#0284C7",
                      color: "#FFFFFF",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "6px",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Upload size={14} />
                    <span>Subir Fotos Ahora</span>
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
                    gap: "14px",
                  }}
                >
                  {mediosFiltrados.map((item) => {
                    const esActivo = modoSeleccion === "multiple"
                      ? seleccionadosMultiples.some((m) => m.id === item.id)
                      : seleccionado?.id === item.id;
                    const indiceSeleccionMultiple = modoSeleccion === "multiple"
                      ? seleccionadosMultiples.findIndex((m) => m.id === item.id) + 1
                      : 0;

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          if (modoSeleccion === "multiple") {
                            setSeleccionadosMultiples((prev) => {
                              const existe = prev.some((m) => m.id === item.id);
                              if (existe) return prev.filter((m) => m.id !== item.id);
                              return [...prev, item];
                            });
                          } else {
                            setSeleccionado(item);
                          }
                        }}
                        style={{
                          border: esActivo ? "2.5px solid #0284C7" : "1px solid var(--cb-e2e8f0, #E2E8F0)",
                          borderRadius: "10px",
                          overflow: "hidden",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                          position: "relative",
                          boxShadow: esActivo
                            ? "0 4px 12px rgba(2, 132, 199, 0.25)"
                            : "0 1px 3px rgba(0,0,0,0.05)",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        {/* Miniatura Cuadrada */}
                        <div
                          style={{
                            width: "100%",
                            paddingTop: "75%",
                            position: "relative",
                            background: "#0F172A",
                          }}
                        >
                          <img
                            src={item.urlPublica}
                            alt={item.nombre}
                            loading="lazy"
                            style={{
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />

                          {/* Badge de Carpeta */}
                          <span
                            style={{
                              position: "absolute",
                              top: "6px",
                              left: "6px",
                              background: "rgba(15, 23, 42, 0.75)",
                              color: "#FFFFFF",
                              fontSize: "0.6rem",
                              fontWeight: 700,
                              padding: "2px 6px",
                              borderRadius: "4px",
                              backdropFilter: "blur(2px)",
                              textTransform: "uppercase",
                            }}
                          >
                            {item.carpeta}
                          </span>

                          {/* Check de Selección */}
                          {esActivo && (
                            <div
                              style={{
                                position: "absolute",
                                top: "6px",
                                right: "6px",
                                background: "#0284C7",
                                color: "#FFFFFF",
                                borderRadius: modoSeleccion === "multiple" ? "12px" : "50%",
                                minWidth: "22px",
                                height: "22px",
                                padding: modoSeleccion === "multiple" ? "0 6px" : "0",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                                fontSize: "0.7rem",
                                fontWeight: 800,
                                gap: "3px",
                              }}
                            >
                              <CheckCircle2 size={14} />
                              {modoSeleccion === "multiple" && <span>#{indiceSeleccionMultiple}</span>}
                            </div>
                          )}
                        </div>

                        {/* Info del Archivo */}
                        <div style={{ padding: "8px 10px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                          <div>
                            <div
                              title={item.nombre}
                              style={{
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                color: "var(--ct-1e293b, #1E293B)",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {metaGaleria?.medios[item.rutaCompleta]?.titulo || nombreLegibleArchivo(item.nombre)}
                            </div>
                            {(() => {
                              const usos = usosPorRuta[item.rutaCompleta];
                              const albumesItem = albumesGaleria.filter((a) =>
                                albumesDeMedio(item).includes(a.id)
                              );
                              return (
                                <>
                                  <div
                                    style={{
                                      fontSize: "0.65rem",
                                      color: "var(--ct-94a3b8, #94A3B8)",
                                      marginTop: "2px",
                                      display: "flex",
                                      gap: "6px",
                                      alignItems: "center",
                                      flexWrap: "wrap",
                                    }}
                                  >
                                    <span>{formatBytes(item.tamanioBytes)}</span>
                                    {usos && (
                                      <span
                                        title={
                                          usos.length > 0
                                            ? `Usada en: ${usos.map((u) => (u.tipo === "TIENDA" ? `Tienda (${u.nombre})` : u.nombre)).join(", ")}`
                                            : "No la usa ningún producto"
                                        }
                                        style={{
                                          fontWeight: 700,
                                          color: usos.length > 0 ? "#166534" : "#B45309",
                                        }}
                                      >
                                        {usos.length === 0
                                          ? "· Sin usar"
                                          : `· En ${usos.length} ${usos.length === 1 ? "uso" : "usos"}`}
                                      </span>
                                    )}
                                  </div>
                                  {usos && usos.length > 0 && (
                                    <div
                                      title={usos.map((u) => u.nombre).join(", ")}
                                      style={{
                                        fontSize: "0.64rem",
                                        color: "var(--ct-475569, #475569)",
                                        marginTop: "2px",
                                        whiteSpace: "nowrap",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                      }}
                                    >
                                      📦 {usos.map((u) => (u.tipo === "TIENDA" ? "Tienda" : u.nombre)).join(", ")}
                                    </div>
                                  )}
                                  {albumesItem.length > 0 && (
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "3px", marginTop: "4px" }}>
                                      {albumesItem.map((a) => (
                                        <span
                                          key={a.id}
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "3px",
                                            fontSize: "0.6rem",
                                            fontWeight: 700,
                                            padding: "1px 6px",
                                            borderRadius: "999px",
                                            border: `1px solid ${a.color}`,
                                            color: "var(--ct-334155, #334155)",
                                          }}
                                        >
                                          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: a.color }} />
                                          {a.nombre}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          {/* Acciones del ítem */}
                          <div
                            style={{
                              marginTop: "8px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              borderTop: "1px solid var(--cb-f1f5f9, #F1F5F9)",
                              paddingTop: "6px",
                            }}
                          >
                            <a
                              href={item.urlPublica}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Ver imagen en tamaño completo"
                              style={{
                                color: "var(--ct-64748b, #64748B)",
                                fontSize: "0.68rem",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "2px",
                                textDecoration: "none",
                              }}
                            >
                              <ExternalLink size={12} />
                            </a>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmarEliminar(item);
                              }}
                              disabled={eliminandoId === item.id}
                              title="Eliminar de la galería"
                              style={{
                                background: "none",
                                border: "none",
                                color: "var(--ct-ef4444, #EF4444)",
                                cursor: "pointer",
                                padding: "2px",
                                display: "flex",
                              }}
                            >
                              {eliminandoId === item.id ? (
                                <Loader2 size={13} className="eco-spin" />
                              ) : (
                                <Trash2 size={13} />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SUBIR NUEVAS FOTOS */}
          {tabActiva === "subir" && (
            <div>
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastrando(true);
                }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastrando(false);
                  if (e.dataTransfer.files) {
                    handleSubirArchivos(e.dataTransfer.files);
                  }
                }}
                style={{
                  border: arrastrando ? "2.5px dashed #0284C7" : "2px dashed var(--cb-cbd5e1, #CBD5E1)",
                  background: arrastrando ? "var(--cf-f0f9ff, #F0F9FF)" : "var(--cf-f8fafc, #F8FAFC)",
                  borderRadius: "14px",
                  padding: "48px 24px",
                  textAlign: "center",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  marginBottom: "16px",
                }}
                onClick={() => inputRef.current?.click()}
              >
                <div
                  style={{
                    width: "56px",
                    height: "56px",
                    borderRadius: "12px",
                    background: "var(--cf-e2e8f0, #E2E8F0)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 12px",
                    color: "var(--ct-0f172a, #0F172A)",
                  }}
                >
                  <Upload size={28} />
                </div>
                <h4 style={{ margin: "0 0 4px 0", fontSize: "1rem", color: "var(--ct-0f172a, #0F172A)", fontWeight: 800 }}>
                  Arrastra y suelta fotos aquí, o haz clic para examinar
                </h4>
                <p style={{ margin: "0 0 14px 0", fontSize: "0.78rem", color: "var(--ct-64748b, #64748B)" }}>
                  Archivos compatibles: JPG, PNG, WEBP, GIF, SVG (Hasta 5 MB por imagen).
                </p>

                <div style={{ display: "inline-flex", gap: "8px", alignItems: "center" }}>
                  <button
                    type="button"
                    disabled={subiendoArchivos}
                    style={{
                      background: "#0F172A",
                      color: "#FFFFFF",
                      border: "none",
                      padding: "8px 18px",
                      borderRadius: "8px",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    {subiendoArchivos ? (
                      <>
                        <Loader2 size={15} className="eco-spin" />
                        <span>Subiendo archivos...</span>
                      </>
                    ) : (
                      <>
                        <HardDrive size={15} />
                        <span>Examinar desde este Equipo</span>
                      </>
                    )}
                  </button>
                </div>

                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  disabled={subiendoArchivos}
                  onChange={(e) => {
                    if (e.target.files) {
                      handleSubirArchivos(e.target.files);
                    }
                  }}
                  style={{ display: "none" }}
                />
              </div>

              {/* Lista de progreso si está subiendo */}
              {archivosProgreso.length > 0 && (
                <div
                  style={{
                    background: "var(--cf-ffffff, #FFFFFF)",
                    border: "1px solid var(--cb-e2e8f0, #E2E8F0)",
                    borderRadius: "10px",
                    padding: "14px",
                  }}
                >
                  <div style={{ fontSize: "0.78rem", fontWeight: 800, color: "var(--ct-1e293b, #1E293B)", marginBottom: "8px" }}>
                    Archivos en cola ({archivosProgreso.length}):
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {archivosProgreso.map((p, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "6px 10px",
                          borderRadius: "6px",
                          background: "var(--cf-f8fafc, #F8FAFC)",
                          fontSize: "0.74rem",
                        }}
                      >
                        <span style={{ fontWeight: 600, color: "var(--ct-334155, #334155)" }}>{p.nombre}</span>
                        {p.estado === "subiendo" && (
                          <span style={{ color: "var(--ct-0284c7, #0284C7)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <Loader2 size={12} className="eco-spin" /> Subiendo...
                          </span>
                        )}
                        {p.estado === "listo" && (
                          <span style={{ color: "var(--ct-15803d, #15803D)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <CheckCircle2 size={12} /> Listo
                          </span>
                        )}
                        {p.estado === "error" && (
                          <span style={{ color: "var(--ct-b91c1c, #B91C1C)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <AlertCircle size={12} /> Error
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* MODAL DE CONFIRMACIÓN DE ELIMINACIÓN */}
        {confirmarEliminar && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              background: "rgba(15, 23, 42, 0.8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100000,
              padding: "16px",
            }}
          >
            <div
              style={{
                background: "var(--cf-ffffff, #FFFFFF)",
                borderRadius: "12px",
                padding: "20px",
                maxWidth: "400px",
                width: "100%",
                boxShadow: "0 20px 25px -5px rgba(0,0,0,0.3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "var(--ct-dc2626, #DC2626)", marginBottom: "12px" }}>
                <AlertCircle size={24} />
                <h4 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>¿Eliminar esta imagen?</h4>
              </div>
              <p style={{ margin: "0 0 14px 0", fontSize: "0.8rem", color: "var(--ct-475569, #475569)", lineHeight: 1.4 }}>
                Se eliminará el archivo <strong>"{confirmarEliminar.nombre}"</strong> de la galería en la nube de {negocio.toUpperCase()}.
                Los productos que usen este enlace podrían dejar de mostrar la foto.
              </p>
              <div style={{ marginBottom: "14px" }}>
                <label
                  htmlFor="confirm-eliminar-galeria"
                  style={{
                    display: "block",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    color: "var(--ct-1f1c19, #1F1C19)",
                    marginBottom: "5px",
                  }}
                >
                  Escribe <strong>Eliminar</strong> o <strong>{confirmarEliminar.id}</strong> para confirmar
                </label>
                <input
                  id="confirm-eliminar-galeria"
                  type="text"
                  value={textoConfirmarEliminar}
                  onChange={(e) => setTextoConfirmarEliminar(e.target.value)}
                  placeholder="Escribe Eliminar"
                  disabled={Boolean(eliminandoId)}
                  autoFocus
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "7px 10px",
                    borderRadius: "6px",
                    border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    fontSize: "0.8rem",
                    outline: "none",
                  }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => setConfirmarEliminar(null)}
                  disabled={Boolean(eliminandoId)}
                  style={{
                    background: "var(--cf-f1f5f9, #F1F5F9)",
                    border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    color: "var(--ct-475569, #475569)",
                    padding: "7px 14px",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={
                    Boolean(eliminandoId) ||
                    !validarTextoConfirmacionEliminacion(textoConfirmarEliminar, confirmarEliminar.id)
                  }
                  onClick={() => handleEliminar(confirmarEliminar)}
                  style={{
                    background: "#DC2626",
                    border: "none",
                    color: "#FFFFFF",
                    padding: "7px 14px",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor:
                      Boolean(eliminandoId) ||
                      !validarTextoConfirmacionEliminacion(textoConfirmarEliminar, confirmarEliminar.id)
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      Boolean(eliminandoId) ||
                      !validarTextoConfirmacionEliminacion(textoConfirmarEliminar, confirmarEliminar.id)
                        ? 0.55
                        : 1,
                  }}
                >
                  {eliminandoId ? "Eliminando..." : "Sí, Eliminar"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PIE DE PÁGINA CON BOTONES DE ACCIÓN */}
        <div
          style={{
            padding: "12px 20px",
            background: "var(--cf-f8fafc, #F8FAFC)",
            borderTop: "1px solid var(--cb-e2e8f0, #E2E8F0)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ fontSize: "0.75rem", color: "var(--ct-64748b, #64748B)" }}>
            {modoSeleccion === "multiple" ? (
              seleccionadosMultiples.length > 0 ? (
                <span>
                  Seleccionadas: <strong style={{ color: "var(--ct-0f172a, #0F172A)" }}>{seleccionadosMultiples.length} imagen(es)</strong>
                </span>
              ) : (
                <span>Haz clic en una o varias imágenes para seleccionarlas</span>
              )
            ) : seleccionado ? (
              <span>
                Seleccionado: <strong style={{ color: "var(--ct-0f172a, #0F172A)" }}>{seleccionado.nombre}</strong> ({formatBytes(seleccionado.tamanioBytes)})
              </span>
            ) : (
              <span>Haz clic en una imagen para seleccionarla</span>
            )}
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              onClick={onCerrar}
              style={{
                background: "var(--cf-ffffff, #FFFFFF)",
                border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                color: "var(--ct-475569, #475569)",
                padding: "8px 16px",
                borderRadius: "8px",
                fontSize: "0.8rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cerrar
            </button>

            {(onSeleccionarImagen || onSeleccionarMultiples) && (
              <button
                type="button"
                disabled={modoSeleccion === "multiple" ? seleccionadosMultiples.length === 0 : !seleccionado}
                onClick={() => {
                  if (modoSeleccion === "multiple") {
                    if (onSeleccionarMultiples) {
                      onSeleccionarMultiples(seleccionadosMultiples.map((s) => s.urlPublica), seleccionadosMultiples);
                    } else if (onSeleccionarImagen && seleccionadosMultiples[0]) {
                      onSeleccionarImagen(seleccionadosMultiples[0].urlPublica, seleccionadosMultiples[0]);
                    }
                    onCerrar();
                  } else {
                    handleConfirmarSeleccion();
                  }
                }}
                style={{
                  background: (modoSeleccion === "multiple" ? seleccionadosMultiples.length > 0 : Boolean(seleccionado)) ? "#0284C7" : "#94A3B8",
                  color: "#FFFFFF",
                  border: "none",
                  padding: "8px 18px",
                  borderRadius: "8px",
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  cursor: (modoSeleccion === "multiple" ? seleccionadosMultiples.length > 0 : Boolean(seleccionado)) ? "pointer" : "not-allowed",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  boxShadow: (modoSeleccion === "multiple" ? seleccionadosMultiples.length > 0 : Boolean(seleccionado)) ? "0 2px 4px rgba(2, 132, 199, 0.3)" : "none",
                }}
              >
                <CheckCircle2 size={15} />
                <span>
                  {modoSeleccion === "multiple"
                    ? `Usar ${seleccionadosMultiples.length} ${seleccionadosMultiples.length === 1 ? "Imagen" : "Imágenes"}`
                    : "Usar Imagen Seleccionada"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
