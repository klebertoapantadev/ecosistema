"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderPlus,
  Images,
  LayoutGrid,
  Link2,
  Loader2,
  Package,
  Pencil,
  RefreshCw,
  Search,
  Share2,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  eliminarMediosGaleriaAction,
  guardarCambiosGaleriaAction,
  obtenerBibliotecaGaleriaAction,
} from "../acciones-galeria-medios";
import {
  COLORES_ALBUM_GALERIA,
  agruparMediosGaleria,
  aplicarCambiosGaleria,
  crearMetadatosGaleriaVacios,
  formatearTamanioArchivo,
  linkPublicoLimpio,
  medioCoincideBusquedaGaleria,
  nombreCarpetaGaleria,
  nombreLegibleArchivo,
  rutaDesdeUrlPublicaGaleria,
  type CambioGaleria,
  type CriterioAgrupacionGaleria,
  type MedioBiblioteca,
  type MetadatosGaleria,
} from "../galeria-medios";
import { subirImagenClienteOAccion } from "../utils/clienteStorage";

interface Props {
  negocio: string;
  /** Ruta del editor de productos para abrir un producto desde "Usada en" */
  rutaCatalogoProductos?: string;
}

type FiltroUso = "TODAS" | "EN_USO" | "SIN_USO";
type FiltroAlbum = "TODAS" | "SIN_ALBUM" | string;
type Orden = "MANUAL" | "RECIENTES" | "ANTIGUAS" | "NOMBRE" | "PESO";
type Tamanio = "S" | "M" | "L";

const LIMITE_POR_GRUPO = 60;
const TAMANIOS_TARJETA: Record<Tamanio, number> = { S: 118, M: 168, L: 236 };

async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Continuar con el respaldo
  }
  try {
    const area = document.createElement("textarea");
    area.value = texto;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function idNuevoAlbum(): string {
  return `alb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function BibliotecaGaleriaMedios({
  negocio,
  rutaCatalogoProductos = "/panel/catalogo-productos",
}: Props) {
  const [medios, setMedios] = useState<MedioBiblioteca[]>([]);
  const [meta, setMeta] = useState<MetadatosGaleria>(crearMetadatosGaleriaVacios);
  const [esAdmin, setEsAdmin] = useState(false);
  const [truncada, setTruncada] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroAlbum, setFiltroAlbum] = useState<FiltroAlbum>("TODAS");
  const [filtroUso, setFiltroUso] = useState<FiltroUso>("TODAS");
  const [filtroCarpeta, setFiltroCarpeta] = useState("");
  const [agrupar, setAgrupar] = useState<CriterioAgrupacionGaleria>("NINGUNO");
  const [orden, setOrden] = useState<Orden>("RECIENTES");
  const [tamanio, setTamanio] = useState<Tamanio>("M");
  const [gruposExpandidos, setGruposExpandidos] = useState<Set<string>>(new Set());

  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const ultimoClicRef = useRef<string | null>(null);
  const [detalleRuta, setDetalleRuta] = useState<string | null>(null);
  const [copiadoClave, setCopiadoClave] = useState<string | null>(null);

  const [subiendo, setSubiendo] = useState<{ total: number; listas: number; errores: string[] } | null>(null);
  const inputArchivosRef = useRef<HTMLInputElement>(null);
  const [arrastrandoArchivos, setArrastrandoArchivos] = useState(false);

  const [editorAlbum, setEditorAlbum] = useState<{
    id: string | null;
    nombre: string;
    color: string;
    rutasPendientes?: string[];
  } | null>(null);
  const [albumAEliminar, setAlbumAEliminar] = useState<string | null>(null);
  const [menuAgregarAbierto, setMenuAgregarAbierto] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState<{ rutas: string[]; incluirEnUso: boolean } | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [albumSobreArrastre, setAlbumSobreArrastre] = useState<string | null>(null);
  const [tarjetaSobreArrastre, setTarjetaSobreArrastre] = useState<string | null>(null);

  const contextoOrden =
    filtroAlbum !== "TODAS" && filtroAlbum !== "SIN_ALBUM" ? filtroAlbum : "__TODAS__";
  const ordenGuardadoContexto = meta.ordenMedios?.[contextoOrden];

  useEffect(() => {
    if (ordenGuardadoContexto && ordenGuardadoContexto.length > 0) {
      setOrden("MANUAL");
    }
  }, [contextoOrden, ordenGuardadoContexto?.length]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    const res = await obtenerBibliotecaGaleriaAction(negocio);
    if (res.ok) {
      setMedios(res.biblioteca.medios);
      setMeta(res.biblioteca.meta);
      setEsAdmin(res.biblioteca.esAdmin);
      setTruncada(res.biblioteca.truncada);
      setSeleccion((prev) => new Set([...prev].filter((r) => res.biblioteca.medios.some((m) => m.ruta === r))));
    } else {
      setError(res.error);
    }
    setCargando(false);
  }, [negocio]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3200);
    return () => clearTimeout(t);
  }, [aviso]);

  /** Aplica el cambio en pantalla al instante y lo guarda; si falla, recarga lo guardado. */
  const guardarCambios = useCallback(
    async (cambios: CambioGaleria[], mensajeOk?: string) => {
      setMeta((prev) => aplicarCambiosGaleria(prev, cambios));
      const res = await guardarCambiosGaleriaAction(negocio, cambios);
      if (res.ok) {
        setMeta(res.meta);
        if (mensajeOk) setAviso(mensajeOk);
      } else {
        setError(res.error);
        void cargar();
      }
    },
    [negocio, cargar]
  );

  const marcarCopiado = (clave: string) => {
    setCopiadoClave(clave);
    setTimeout(() => setCopiadoClave((c) => (c === clave ? null : c)), 2400);
  };

  const copiarLink = async (m: MedioBiblioteca, clave = m.ruta) => {
    const ok = await copiarAlPortapapeles(linkPublicoLimpio(m.urlPublica));
    if (ok) marcarCopiado(clave);
    else setError("El navegador no permitió copiar. Abra la foto y copie el link manualmente.");
  };

  // ---------- Filtros ----------
  const carpetas = useMemo(
    () => [...new Set(medios.map((m) => m.carpeta))].sort((a, b) => nombreCarpetaGaleria(a).localeCompare(nombreCarpetaGaleria(b), "es")),
    [medios]
  );

  const conteoPorAlbum = useMemo(() => {
    const mapa = new Map<string, number>();
    let sinAlbum = 0;
    for (const m of medios) {
      const ids = meta.medios[m.ruta]?.albumIds ?? [];
      if (ids.length === 0) sinAlbum += 1;
      for (const id of ids) mapa.set(id, (mapa.get(id) ?? 0) + 1);
    }
    return { mapa, sinAlbum };
  }, [medios, meta]);

  const mediosFiltrados = useMemo(() => {
    const lista = medios.filter((m) => {
      const ids = meta.medios[m.ruta]?.albumIds ?? [];
      if (filtroAlbum === "SIN_ALBUM" && ids.length > 0) return false;
      if (filtroAlbum !== "TODAS" && filtroAlbum !== "SIN_ALBUM" && !ids.includes(filtroAlbum)) return false;
      if (filtroUso === "EN_USO" && m.usos.length === 0) return false;
      if (filtroUso === "SIN_USO" && m.usos.length > 0) return false;
      if (filtroCarpeta && m.carpeta !== filtroCarpeta) return false;
      return medioCoincideBusquedaGaleria(m, meta, busqueda);
    });
    const fecha = (m: MedioBiblioteca) => new Date(m.creadoEn || 0).getTime();
    const mapaOrdenManual = new Map<string, number>();
    if (orden === "MANUAL" && ordenGuardadoContexto?.length) {
      ordenGuardadoContexto.forEach((r, idx) => mapaOrdenManual.set(r, idx));
    }
    lista.sort((a, b) => {
      if (orden === "MANUAL") {
        const ia = mapaOrdenManual.get(a.ruta);
        const ib = mapaOrdenManual.get(b.ruta);
        if (ia !== undefined && ib !== undefined) return ia - ib;
        if (ia !== undefined) return -1;
        if (ib !== undefined) return 1;
        return fecha(b) - fecha(a);
      }
      if (orden === "ANTIGUAS") return fecha(a) - fecha(b);
      if (orden === "NOMBRE") {
        const na = meta.medios[a.ruta]?.titulo || nombreLegibleArchivo(a.nombreArchivo);
        const nb = meta.medios[b.ruta]?.titulo || nombreLegibleArchivo(b.nombreArchivo);
        return na.localeCompare(nb, "es");
      }
      if (orden === "PESO") return b.tamanioBytes - a.tamanioBytes;
      return fecha(b) - fecha(a);
    });
    return lista;
  }, [medios, meta, filtroAlbum, filtroUso, filtroCarpeta, busqueda, orden, ordenGuardadoContexto]);

  const aplicarNuevoOrden = useCallback(
    async (rutasMovidas: string[], rutaDestino: string | "__INICIO__") => {
      const movidasSet = new Set(rutasMovidas);
      const baseVisibles = mediosFiltrados.map((m) => m.ruta);
      const prevGuardado = meta.ordenMedios?.[contextoOrden] ?? [];
      const baseCompleta = [
        ...baseVisibles,
        ...prevGuardado.filter((r) => !baseVisibles.includes(r)),
      ];
      const restantes = baseCompleta.filter((r) => !movidasSet.has(r));
      const movidasEnOrden = baseCompleta.filter((r) => movidasSet.has(r));
      if (movidasEnOrden.length === 0) return;

      let nuevoOrden: string[];
      if (rutaDestino === "__INICIO__") {
        nuevoOrden = [...movidasEnOrden, ...restantes];
      } else {
        const idxDestino = restantes.indexOf(rutaDestino);
        if (idxDestino < 0) return;
        nuevoOrden = [
          ...restantes.slice(0, idxDestino),
          ...movidasEnOrden,
          ...restantes.slice(idxDestino),
        ];
      }

      setOrden("MANUAL");
      await guardarCambios(
        [{ tipo: "REORDENAR_MEDIOS", contexto: contextoOrden, rutas: nuevoOrden }],
        "Orden actualizado."
      );
    },
    [mediosFiltrados, meta.ordenMedios, contextoOrden, guardarCambios]
  );

  const moverTarjetaPaso = useCallback(
    async (ruta: string, delta: -1 | 1) => {
      const baseVisibles = mediosFiltrados.map((m) => m.ruta);
      const idx = baseVisibles.indexOf(ruta);
      const destinoIdx = idx + delta;
      if (idx < 0 || destinoIdx < 0 || destinoIdx >= baseVisibles.length) return;
      const reordenadas = [...baseVisibles];
      const [item] = reordenadas.splice(idx, 1);
      reordenadas.splice(destinoIdx, 0, item!);
      const prevGuardado = meta.ordenMedios?.[contextoOrden] ?? [];
      const nuevoOrden = [
        ...reordenadas,
        ...prevGuardado.filter((r) => !reordenadas.includes(r)),
      ];
      setOrden("MANUAL");
      await guardarCambios(
        [{ tipo: "REORDENAR_MEDIOS", contexto: contextoOrden, rutas: nuevoOrden }]
      );
    },
    [mediosFiltrados, meta.ordenMedios, contextoOrden, guardarCambios]
  );

  const grupos = useMemo(
    () => agruparMediosGaleria(mediosFiltrados, agrupar, meta),
    [mediosFiltrados, agrupar, meta]
  );

  const ordenVisible = useMemo(() => {
    const vistos = new Set<string>();
    const lista: MedioBiblioteca[] = [];
    for (const g of grupos) {
      for (const m of g.medios) {
        if (!vistos.has(m.ruta)) {
          vistos.add(m.ruta);
          lista.push(m);
        }
      }
    }
    return lista;
  }, [grupos]);

  const resumen = useMemo(() => {
    const peso = medios.reduce((s, m) => s + m.tamanioBytes, 0);
    const sinUso = medios.filter((m) => m.usos.length === 0).length;
    return { peso, sinUso };
  }, [medios]);

  const mediosSeleccionados = useMemo(
    () => medios.filter((m) => seleccion.has(m.ruta)),
    [medios, seleccion]
  );

  // ---------- Selección ----------
  const alternarSeleccion = (ruta: string, conShift: boolean) => {
    setSeleccion((prev) => {
      const nueva = new Set(prev);
      if (conShift && ultimoClicRef.current) {
        const rutas = ordenVisible.map((m) => m.ruta);
        const a = rutas.indexOf(ultimoClicRef.current);
        const b = rutas.indexOf(ruta);
        if (a >= 0 && b >= 0) {
          const [desde, hasta] = a < b ? [a, b] : [b, a];
          for (let i = desde; i <= hasta; i++) nueva.add(rutas[i]!);
          return nueva;
        }
      }
      if (nueva.has(ruta)) nueva.delete(ruta);
      else nueva.add(ruta);
      return nueva;
    });
    ultimoClicRef.current = ruta;
  };

  const seleccionarGrupo = (rutas: string[]) => {
    setSeleccion((prev) => {
      const nueva = new Set(prev);
      const todas = rutas.every((r) => nueva.has(r));
      for (const r of rutas) {
        if (todas) nueva.delete(r);
        else nueva.add(r);
      }
      return nueva;
    });
  };

  // ---------- Teclado (detalle) ----------
  const indiceDetalle = detalleRuta ? ordenVisible.findIndex((m) => m.ruta === detalleRuta) : -1;
  const medioDetalle = detalleRuta ? medios.find((m) => m.ruta === detalleRuta) ?? null : null;

  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      const enCampo =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      if (e.key === "Escape") {
        if (confirmarEliminar) setConfirmarEliminar(null);
        else if (albumAEliminar) setAlbumAEliminar(null);
        else if (editorAlbum) setEditorAlbum(null);
        else if (menuAgregarAbierto) setMenuAgregarAbierto(false);
        else if (detalleRuta) setDetalleRuta(null);
        else if (seleccion.size > 0) setSeleccion(new Set());
        return;
      }
      if (!detalleRuta || enCampo) return;
      if (e.key === "ArrowRight" && indiceDetalle >= 0 && indiceDetalle < ordenVisible.length - 1) {
        setDetalleRuta(ordenVisible[indiceDetalle + 1]!.ruta);
      } else if (e.key === "ArrowLeft" && indiceDetalle > 0) {
        setDetalleRuta(ordenVisible[indiceDetalle - 1]!.ruta);
      }
    };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [detalleRuta, indiceDetalle, ordenVisible, confirmarEliminar, albumAEliminar, editorAlbum, menuAgregarAbierto, seleccion.size]);

  // ---------- Subir ----------
  const subirArchivos = async (archivos: File[]) => {
    if (archivos.length === 0) return;
    const esImagenPorNombre = (nombre: string) =>
      /\.(jpe?g|png|webp|gif|avif|svg|bmp|heic|heif)$/i.test(nombre);
    const imagenes = archivos.filter(
      (f) => f.type.startsWith("image/") || esImagenPorNombre(f.name)
    );
    if (imagenes.length === 0) {
      setError(
        `Formato no soportado (${archivos.map((f) => f.name).join(", ")}). Usa JPG, PNG, WEBP, AVIF o GIF.`
      );
      return;
    }
    const albumDestino =
      filtroAlbum !== "TODAS" && filtroAlbum !== "SIN_ALBUM" ? filtroAlbum : null;
    setSubiendo({ total: imagenes.length, listas: 0, errores: [] });
    const rutasNuevas: string[] = [];
    for (const archivo of imagenes) {
      const res = await subirImagenClienteOAccion(archivo, negocio, "galeria");
      const ruta = res.ok && res.urlPublica ? rutaDesdeUrlPublicaGaleria(res.urlPublica) : null;
      const errorArchivo = !res.ok
        ? res.error || archivo.name
        : !ruta
          ? `No se pudo guardar "${archivo.name}" en el almacenamiento.`
          : null;
      setSubiendo((prev) =>
        prev
          ? {
              ...prev,
              listas: prev.listas + 1,
              errores: errorArchivo ? [...prev.errores, errorArchivo] : prev.errores,
            }
          : prev
      );
      if (ruta) rutasNuevas.push(ruta);
    }
    if (albumDestino && rutasNuevas.length > 0) {
      await guardarCambios([{ tipo: "AGREGAR_A_ALBUM", albumId: albumDestino, rutas: rutasNuevas }]);
    }
    await cargar();
    setSubiendo((prev) => (prev && prev.errores.length > 0 ? prev : null));
    if (rutasNuevas.length > 0) {
      setAviso(
        `${rutasNuevas.length} ${rutasNuevas.length === 1 ? "imagen subida" : "imágenes subidas"}${
          albumDestino ? ` al álbum ${meta.albumes.find((a) => a.id === albumDestino)?.nombre ?? ""}` : ""
        }.`
      );
    }
  };

  // ---------- Álbumes ----------
  const guardarEditorAlbum = async () => {
    if (!editorAlbum) return;
    const nombre = editorAlbum.nombre.trim();
    if (!nombre) return;
    if (editorAlbum.id) {
      await guardarCambios([{ tipo: "EDITAR_ALBUM", id: editorAlbum.id, nombre, color: editorAlbum.color }]);
    } else {
      const id = idNuevoAlbum();
      const rutasAgregar =
        editorAlbum.rutasPendientes && editorAlbum.rutasPendientes.length > 0
          ? editorAlbum.rutasPendientes
          : [...seleccion];
      const cambios: CambioGaleria[] = [{ tipo: "CREAR_ALBUM", id, nombre, color: editorAlbum.color }];
      if (rutasAgregar.length > 0) cambios.push({ tipo: "AGREGAR_A_ALBUM", albumId: id, rutas: rutasAgregar });
      await guardarCambios(
        cambios,
        rutasAgregar.length > 0
          ? `Álbum "${nombre}" creado con ${rutasAgregar.length} ${rutasAgregar.length === 1 ? "imagen" : "imágenes"}.`
          : `Álbum "${nombre}" creado.`
      );
      if (rutasAgregar.length > 0) {
        setFiltroAlbum(id);
      }
    }
    setEditorAlbum(null);
  };

  const agregarAAlbum = async (albumId: string, rutas: string[]) => {
    const album = meta.albumes.find((a) => a.id === albumId);
    setMenuAgregarAbierto(false);
    await guardarCambios(
      [{ tipo: "AGREGAR_A_ALBUM", albumId, rutas }],
      `${rutas.length} ${rutas.length === 1 ? "imagen agregada" : "imágenes agregadas"} a ${album?.nombre ?? "el álbum"}.`
    );
  };

  const quitarDeAlbum = async (albumId: string, ruta: string) => {
    const album = meta.albumes.find((a) => a.id === albumId);
    await guardarCambios(
      [{ tipo: "QUITAR_DE_ALBUM", albumId, rutas: [ruta] }],
      `Imagen quitada de ${album?.nombre ?? "el álbum"}.`
    );
  };

  const abrirNuevoAlbumConArrastre = (e: React.DragEvent) => {
    setAlbumSobreArrastre(null);
    const datos = e.dataTransfer.getData("application/x-galeria-rutas");
    if (!datos) return;
    e.preventDefault();
    try {
      const rutas = JSON.parse(datos) as string[];
      if (rutas.length > 0) {
        setEditorAlbum({
          id: null,
          nombre: "",
          color: COLORES_ALBUM_GALERIA[meta.albumes.length % COLORES_ALBUM_GALERIA.length]!,
          rutasPendientes: rutas,
        });
      }
    } catch {
      // Ignorar arrastres ajenos
    }
  };

  // ---------- Eliminar ----------
  const ejecutarEliminacion = async () => {
    if (!confirmarEliminar) return;
    setEliminando(true);
    const res = await eliminarMediosGaleriaAction(negocio, confirmarEliminar.rutas, {
      incluirEnUso: confirmarEliminar.incluirEnUso,
    });
    setEliminando(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setConfirmarEliminar(null);
    setSeleccion((prev) => new Set([...prev].filter((r) => !res.eliminadas.includes(r))));
    if (detalleRuta && res.eliminadas.includes(detalleRuta)) setDetalleRuta(null);
    setAviso(
      `${res.eliminadas.length} eliminadas${
        res.omitidasEnUso.length > 0 ? ` · ${res.omitidasEnUso.length} en uso se conservaron` : ""
      }.`
    );
    await cargar();
  };

  // ---------- Render ----------
  const ladoTarjeta = TAMANIOS_TARJETA[tamanio];
  const albumActivo =
    filtroAlbum !== "TODAS" && filtroAlbum !== "SIN_ALBUM"
      ? meta.albumes.find((a) => a.id === filtroAlbum) ?? null
      : null;
  const hayFiltros = Boolean(busqueda.trim() || filtroUso !== "TODAS" || filtroCarpeta || filtroAlbum !== "TODAS");

  const elementoAlbumLateral = (
    clave: FiltroAlbum,
    nombre: string,
    conteo: number,
    color?: string,
    editable?: boolean
  ) => {
    const activo = filtroAlbum === clave;
    const esAlbumReal = clave !== "TODAS" && clave !== "SIN_ALBUM";
    return (
      <div
        key={clave}
        className={`glm-album ${activo ? "glm-album-activo" : ""} ${albumSobreArrastre === clave ? "glm-album-drop" : ""}`}
        onClick={() => setFiltroAlbum(clave)}
        onDragOver={(e) => {
          if (!esAlbumReal || !e.dataTransfer.types.includes("application/x-galeria-rutas")) return;
          e.preventDefault();
          setAlbumSobreArrastre(clave);
        }}
        onDragLeave={() => setAlbumSobreArrastre((c) => (c === clave ? null : c))}
        onDrop={(e) => {
          setAlbumSobreArrastre(null);
          if (!esAlbumReal) return;
          const datos = e.dataTransfer.getData("application/x-galeria-rutas");
          if (!datos) return;
          e.preventDefault();
          try {
            const rutas = JSON.parse(datos) as string[];
            if (rutas.length > 0) void agregarAAlbum(clave, rutas);
          } catch {
            // Ignorar arrastres ajenos
          }
        }}
        role="button"
        tabIndex={0}
      >
        <span className="glm-punto" style={{ background: color ?? "transparent", borderColor: color ?? "#A8A29E" }} />
        <span className="glm-album-nombre">{nombre}</span>
        <span className="glm-album-conteo">{conteo}</span>
        {editable && (
          <span className="glm-album-acciones">
            <button
              type="button"
              title="Renombrar o cambiar color"
              onClick={(e) => {
                e.stopPropagation();
                setEditorAlbum({ id: clave, nombre, color: color ?? COLORES_ALBUM_GALERIA[0]! });
              }}
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              title="Eliminar álbum (las fotos se conservan)"
              onClick={(e) => {
                e.stopPropagation();
                setAlbumAEliminar(clave);
              }}
            >
              <Trash2 size={12} />
            </button>
          </span>
        )}
      </div>
    );
  };

  const tarjeta = (m: MedioBiblioteca, claveGrupo: string) => {
    const datos = meta.medios[m.ruta];
    const titulo = datos?.titulo || nombreLegibleArchivo(m.nombreArchivo);
    const seleccionada = seleccion.has(m.ruta);
    const albumes = meta.albumes.filter((a) => datos?.albumIds.includes(a.id));
    const claveCopia = `${claveGrupo}|${m.ruta}`;
    const esDestinoArrastre = tarjetaSobreArrastre === m.ruta;
    const idxEnLista = mediosFiltrados.findIndex((x) => x.ruta === m.ruta);
    return (
      <div
        key={claveCopia}
        className={`glm-tarjeta ${seleccionada ? "glm-tarjeta-sel" : ""}`}
        style={{
          width: ladoTarjeta,
          ...(esDestinoArrastre
            ? {
                borderColor: "#1F1C19",
                boxShadow: "0 0 0 2px #1F1C19",
              }
            : {}),
        }}
        draggable
        onDragStart={(e) => {
          const rutas = seleccionada ? [...seleccion] : [m.ruta];
          e.dataTransfer.setData("application/x-galeria-rutas", JSON.stringify(rutas));
          e.dataTransfer.setData("text/uri-list", linkPublicoLimpio(m.urlPublica));
          e.dataTransfer.effectAllowed = "copyMove";
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("application/x-galeria-rutas")) {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "move";
            if (tarjetaSobreArrastre !== m.ruta) setTarjetaSobreArrastre(m.ruta);
          }
        }}
        onDragLeave={() => {
          if (tarjetaSobreArrastre === m.ruta) setTarjetaSobreArrastre(null);
        }}
        onDrop={(e) => {
          const raw = e.dataTransfer.getData("application/x-galeria-rutas");
          if (!raw) return;
          e.preventDefault();
          e.stopPropagation();
          setTarjetaSobreArrastre(null);
          try {
            const rutas = JSON.parse(raw) as string[];
            if (Array.isArray(rutas) && rutas.length > 0 && !rutas.includes(m.ruta)) {
              void aplicarNuevoOrden(rutas, m.ruta);
            }
          } catch {
            // Ignorar
          }
        }}
      >
        <div
          className="glm-miniatura"
          onClick={(e) => {
            if (seleccion.size > 0 || e.shiftKey || e.ctrlKey || e.metaKey) alternarSeleccion(m.ruta, e.shiftKey);
            else setDetalleRuta(m.ruta);
          }}
        >
          <img src={m.urlPublica} alt={titulo} loading="lazy" decoding="async" />
          <button
            type="button"
            className="glm-check"
            aria-label={seleccionada ? "Quitar de la selección" : "Seleccionar"}
            onClick={(e) => {
              e.stopPropagation();
              alternarSeleccion(m.ruta, e.shiftKey);
            }}
          >
            {seleccionada && <Check size={13} strokeWidth={3} />}
          </button>
          <span className={`glm-uso ${m.usos.length === 0 ? "glm-uso-libre" : ""}`}>
            {m.usos.length === 0
              ? "Sin usar"
              : m.usos.length === 1
                ? m.usos[0]!.tipo === "TIENDA"
                  ? "En la tienda"
                  : "En 1 producto"
                : `En ${m.usos.length} usos`}
          </span>
          {albumes.length > 0 && (
            <span className="glm-puntos-album">
              {albumes.slice(0, 4).map((a) => (
                <span key={a.id} title={a.nombre} style={{ background: a.color }} />
              ))}
            </span>
          )}
        </div>
        <div className="glm-pie">
          <div className="glm-pie-fila">
            <span className="glm-titulo" title={titulo}>
              {titulo}
            </span>
            <button
              type="button"
              className={`glm-copiar ${copiadoClave === claveCopia ? "glm-copiado" : ""}`}
              title="Copiar link de la imagen"
              onClick={() => void copiarLink(m, claveCopia)}
            >
              {copiadoClave === claveCopia ? <Check size={13} /> : <Link2 size={13} />}
              {tamanio !== "S" && <span>{copiadoClave === claveCopia ? "Copiado" : "Link"}</span>}
            </button>
          </div>
          {orden === "MANUAL" && agrupar === "NINGUNO" && (
            <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
              <button
                type="button"
                disabled={idxEnLista <= 0}
                onClick={() => void moverTarjetaPaso(m.ruta, -1)}
                title="Mover una posición atrás"
                aria-label="Mover atrás"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "22px",
                  height: "20px",
                  borderRadius: "5px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: idxEnLista <= 0 ? "#C4BEB4" : "#2E2A26",
                  cursor: idxEnLista <= 0 ? "default" : "pointer",
                  padding: 0,
                }}
              >
                <ChevronLeft size={12} />
              </button>
              <button
                type="button"
                disabled={idxEnLista < 0 || idxEnLista >= mediosFiltrados.length - 1}
                onClick={() => void moverTarjetaPaso(m.ruta, 1)}
                title="Mover una posición adelante"
                aria-label="Mover adelante"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "22px",
                  height: "20px",
                  borderRadius: "5px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color:
                    idxEnLista < 0 || idxEnLista >= mediosFiltrados.length - 1
                      ? "#C4BEB4"
                      : "#2E2A26",
                  cursor:
                    idxEnLista < 0 || idxEnLista >= mediosFiltrados.length - 1
                      ? "default"
                      : "pointer",
                  padding: 0,
                }}
              >
                <ChevronRight size={12} />
              </button>
              <span style={{ fontSize: "0.66rem", color: "#847D74", marginLeft: "auto" }}>
                #{idxEnLista + 1}
              </span>
            </div>
          )}
          <span className="glm-resumen">
            {formatearTamanioArchivo(m.tamanioBytes)}
            {m.usos.length > 0 ? (
              <span
                className="glm-resumen-uso"
                title={`Usada en: ${m.usos.map((u) => (u.tipo === "TIENDA" ? `Tienda (${u.nombre})` : u.nombre)).join(", ")}`}
              >
                {" · "}
                {m.usos.map((u) => (u.tipo === "TIENDA" ? "Tienda" : u.nombre)).join(", ")}
              </span>
            ) : (
              <span className="glm-resumen-libre"> · Sin usar</span>
            )}
          </span>
          {albumes.length > 0 && tamanio !== "S" && (
            <span className="glm-chips-album">
              {albumes.map((a) => (
                <span
                  key={a.id}
                  style={{
                    borderColor: a.color,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                  title={`Álbum ${a.nombre}`}
                >
                  <i style={{ background: a.color }} />
                  <span>{a.nombre}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void quitarDeAlbum(a.id, m.ruta);
                    }}
                    title={`Quitar de ${a.nombre}`}
                    aria-label={`Quitar imagen de ${a.nombre}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "none",
                      background: "transparent",
                      color: "#78716C",
                      padding: "0 1px",
                      marginLeft: "1px",
                      cursor: "pointer",
                      lineHeight: 1,
                    }}
                  >
                    <X size={10} />
                  </button>
                </span>
              ))}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="glm-raiz"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setArrastrandoArchivos(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setArrastrandoArchivos(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          setArrastrandoArchivos(false);
          void subirArchivos(Array.from(e.dataTransfer.files));
        }
      }}
    >
      <style>{ESTILOS}</style>

      {/* Encabezado */}
      <div className="glm-encabezado">
        <div>
          <h1>
            <Images size={20} /> Galería de imágenes
          </h1>
          <p>
            {cargando && medios.length === 0
              ? "Cargando la biblioteca…"
              : `${medios.length} imágenes · ${formatearTamanioArchivo(resumen.peso)} · ${resumen.sinUso} sin usar`}
            {truncada && " · se muestran las primeras 5000"}
          </p>
        </div>
        <div className="glm-acciones-encabezado">
          <button type="button" className="glm-btn" onClick={() => void cargar()} disabled={cargando}>
            {cargando ? <Loader2 size={14} className="glm-girar" /> : <RefreshCw size={14} />}
            <span>Actualizar</span>
          </button>
          <button type="button" className="glm-btn glm-btn-oscuro" onClick={() => inputArchivosRef.current?.click()}>
            <Upload size={14} />
            <span>Subir imágenes{albumActivo ? ` a ${albumActivo.nombre}` : ""}</span>
          </button>
          <input
            ref={inputArchivosRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const lista = Array.from(e.target.files ?? []);
              e.target.value = "";
              void subirArchivos(lista);
            }}
          />
        </div>
      </div>

      {error && (
        <div className="glm-alerta glm-alerta-error">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Cerrar">
            <X size={14} />
          </button>
        </div>
      )}
      {subiendo && (
        <div className={`glm-alerta${subiendo.errores.length > 0 ? " glm-alerta-error" : ""}`}>
          {subiendo.listas < subiendo.total ? <Loader2 size={14} className="glm-girar" /> : <Check size={14} />}
          <span>
            Subiendo {subiendo.listas} de {subiendo.total}
            {subiendo.errores.length > 0 && ` · ${subiendo.errores.length} con error: ${subiendo.errores.join(" | ")}`}
          </span>
          {subiendo.listas >= subiendo.total && (
            <button type="button" onClick={() => setSubiendo(null)} aria-label="Cerrar">
              <X size={14} />
            </button>
          )}
        </div>
      )}

      <div className="glm-cuerpo">
        {/* Álbumes */}
        <aside className="glm-lateral">
          <div className="glm-lateral-titulo">
            <span>Álbumes</span>
            <button
              type="button"
              title="Nuevo álbum (también puedes arrastrar imágenes aquí)"
              className={albumSobreArrastre === "__NUEVO__" ? "glm-album-drop" : undefined}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("application/x-galeria-rutas")) return;
                e.preventDefault();
                setAlbumSobreArrastre("__NUEVO__");
              }}
              onDragLeave={() => setAlbumSobreArrastre((c) => (c === "__NUEVO__" ? null : c))}
              onDrop={abrirNuevoAlbumConArrastre}
              onClick={() =>
                setEditorAlbum({
                  id: null,
                  nombre: "",
                  color: COLORES_ALBUM_GALERIA[meta.albumes.length % COLORES_ALBUM_GALERIA.length]!,
                })
              }
            >
              <FolderPlus size={14} />
              <span>Nuevo</span>
            </button>
          </div>
          <div className="glm-lista-albumes">
            {elementoAlbumLateral("TODAS", "Todas", medios.length)}
            {elementoAlbumLateral("SIN_ALBUM", "Sin álbum", conteoPorAlbum.sinAlbum)}
            {meta.albumes.map((a) =>
              elementoAlbumLateral(a.id, a.nombre, conteoPorAlbum.mapa.get(a.id) ?? 0, a.color, true)
            )}
            <div
              role="button"
              tabIndex={0}
              title="Arrastra una o varias imágenes aquí para crear un nuevo álbum con ellas"
              onClick={() =>
                setEditorAlbum({
                  id: null,
                  nombre: "",
                  color: COLORES_ALBUM_GALERIA[meta.albumes.length % COLORES_ALBUM_GALERIA.length]!,
                })
              }
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("application/x-galeria-rutas")) return;
                e.preventDefault();
                setAlbumSobreArrastre("__NUEVO_ZONA__");
              }}
              onDragLeave={() => setAlbumSobreArrastre((c) => (c === "__NUEVO_ZONA__" ? null : c))}
              onDrop={abrirNuevoAlbumConArrastre}
              style={{
                marginTop: "6px",
                padding: "8px 10px",
                borderRadius: "9px",
                border:
                  albumSobreArrastre === "__NUEVO_ZONA__"
                    ? "1.5px dashed #16A34A"
                    : "1px dashed #D6D3D1",
                background:
                  albumSobreArrastre === "__NUEVO_ZONA__" ? "#F0FDF4" : "#FAF8F5",
                color:
                  albumSobreArrastre === "__NUEVO_ZONA__" ? "#15803D" : "#57534E",
                fontSize: "0.74rem",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "6px",
                cursor: "pointer",
                transition: "background 0.14s ease, border-color 0.14s ease",
              }}
            >
              <FolderPlus size={13} />
              <span>
                {albumSobreArrastre === "__NUEVO_ZONA__"
                  ? "Soltar para crear álbum"
                  : "Arrastra aquí → Nuevo álbum"}
              </span>
            </div>
          </div>
          {meta.albumes.length === 0 && (
            <p className="glm-ayuda">
              Cree álbumes (San Valentín, Cintas, Condolencias…) para agrupar las fotos. Arrastre fotos sobre un
              álbum para agregarlas.
            </p>
          )}
        </aside>

        <main className="glm-principal">
          {/* Barra de herramientas */}
          <div className="glm-herramientas">
            <label className="glm-buscar">
              <Search size={14} />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, producto, álbum o etiqueta…"
              />
              {busqueda && (
                <button type="button" onClick={() => setBusqueda("")} aria-label="Limpiar búsqueda">
                  <X size={13} />
                </button>
              )}
            </label>
            <div className="glm-segmentos" role="group" aria-label="Uso">
              {(
                [
                  ["TODAS", "Todas"],
                  ["EN_USO", "En uso"],
                  ["SIN_USO", "Sin usar"],
                ] as const
              ).map(([valor, etiqueta]) => (
                <button
                  key={valor}
                  type="button"
                  className={filtroUso === valor ? "glm-seg-activo" : ""}
                  onClick={() => setFiltroUso(valor)}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
            <select value={filtroCarpeta} onChange={(e) => setFiltroCarpeta(e.target.value)} title="Carpeta">
              <option value="">Todas las carpetas</option>
              {carpetas.map((c) => (
                <option key={c} value={c}>
                  {nombreCarpetaGaleria(c)}
                </option>
              ))}
            </select>
            <select
              value={agrupar}
              onChange={(e) => setAgrupar(e.target.value as CriterioAgrupacionGaleria)}
              title="Agrupar"
            >
              <option value="NINGUNO">Sin agrupar</option>
              <option value="ALBUM">Agrupar por álbum</option>
              <option value="USO">Agrupar por producto</option>
              <option value="CARPETA">Agrupar por carpeta</option>
              <option value="MES">Agrupar por mes de carga</option>
            </select>
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} title="Ordenar">
              <option value="MANUAL">Orden manual (arrastrar)</option>
              <option value="RECIENTES">Más recientes</option>
              <option value="ANTIGUAS">Más antiguas</option>
              <option value="NOMBRE">Por nombre</option>
              <option value="PESO">Más pesadas</option>
            </select>
            <div className="glm-segmentos" role="group" aria-label="Tamaño">
              {(["S", "M", "L"] as Tamanio[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={tamanio === t ? "glm-seg-activo" : ""}
                  onClick={() => setTamanio(t)}
                  title={t === "S" ? "Pequeñas" : t === "M" ? "Medianas" : "Grandes"}
                >
                  <LayoutGrid size={t === "S" ? 11 : t === "M" ? 13 : 15} />
                </button>
              ))}
            </div>
          </div>

          <div className="glm-resultado">
            {mediosFiltrados.length} {mediosFiltrados.length === 1 ? "imagen" : "imágenes"}
            {hayFiltros && (
              <button
                type="button"
                onClick={() => {
                  setBusqueda("");
                  setFiltroUso("TODAS");
                  setFiltroCarpeta("");
                  setFiltroAlbum("TODAS");
                }}
              >
                Quitar filtros
              </button>
            )}
            <span className="glm-pista">
              Clic: ver detalle · Shift/Ctrl+clic: seleccionar varias · arrastre una foto sobre otra para reordenar o a un álbum
            </span>
          </div>

          {cargando && medios.length === 0 ? (
            <div className="glm-vacio">
              <Loader2 size={22} className="glm-girar" />
              <span>Leyendo las imágenes cargadas…</span>
            </div>
          ) : mediosFiltrados.length === 0 ? (
            <div className="glm-vacio">
              <Images size={26} />
              <span>
                {medios.length === 0
                  ? "Aún no hay imágenes. Súbalas con el botón o arrastrándolas aquí."
                  : "Ninguna imagen coincide con los filtros."}
              </span>
            </div>
          ) : (
            grupos.map((g) => {
              const expandido = gruposExpandidos.has(g.clave) || agrupar === "NINGUNO";
              const limite = agrupar === "NINGUNO" ? Math.max(LIMITE_POR_GRUPO * 4, 240) : LIMITE_POR_GRUPO;
              const visibles = expandido && agrupar !== "NINGUNO" ? g.medios : g.medios.slice(0, limite);
              const rutasGrupo = g.medios.map((m) => m.ruta);
              const todasSel = rutasGrupo.length > 0 && rutasGrupo.every((r) => seleccion.has(r));
              return (
                <section key={g.clave} className="glm-grupo">
                  {agrupar !== "NINGUNO" && (
                    <div className="glm-grupo-titulo">
                      {g.color && <span className="glm-punto" style={{ background: g.color, borderColor: g.color }} />}
                      {g.clave.startsWith("PRODUCTO:") && <Package size={14} />}
                      {g.clave.startsWith("TIENDA:") && <Store size={14} />}
                      <strong>{g.titulo}</strong>
                      <span className="glm-album-conteo">{g.medios.length}</span>
                      <button type="button" onClick={() => seleccionarGrupo(rutasGrupo)}>
                        {todasSel ? "Quitar selección" : "Seleccionar grupo"}
                      </button>
                      {g.clave.startsWith("PRODUCTO:") && (
                        <a
                          href={`${rutaCatalogoProductos}?q=${encodeURIComponent(g.titulo)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Abrir producto <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  )}
                  <div className="glm-rejilla">{visibles.map((m) => tarjeta(m, g.clave))}</div>
                  {g.medios.length > visibles.length && (
                    <button
                      type="button"
                      className="glm-ver-mas"
                      onClick={() =>
                        agrupar === "NINGUNO"
                          ? setAviso("Use la búsqueda o los filtros para encontrar imágenes más antiguas.")
                          : setGruposExpandidos((prev) => new Set(prev).add(g.clave))
                      }
                    >
                      {agrupar === "NINGUNO"
                        ? `Se muestran ${visibles.length} de ${g.medios.length}. Filtre o busque para ver el resto.`
                        : `Ver las ${g.medios.length} imágenes`}
                    </button>
                  )}
                </section>
              );
            })
          )}
        </main>
      </div>

      {/* Barra de selección */}
      {seleccion.size > 0 && (
        <div className="glm-barra-sel">
          <strong>
            {seleccion.size} {seleccion.size === 1 ? "seleccionada" : "seleccionadas"}
          </strong>
          <div className="glm-menu-contenedor">
            <button type="button" className="glm-btn glm-btn-oscuro" onClick={() => setMenuAgregarAbierto((v) => !v)}>
              <FolderPlus size={14} />
              <span>Agregar a álbum</span>
            </button>
            {menuAgregarAbierto && (
              <div className="glm-menu">
                {meta.albumes.map((a) => (
                  <button key={a.id} type="button" onClick={() => void agregarAAlbum(a.id, [...seleccion])}>
                    <span className="glm-punto" style={{ background: a.color, borderColor: a.color }} />
                    {a.nombre}
                  </button>
                ))}
                <button
                  type="button"
                  className="glm-menu-nuevo"
                  onClick={() => {
                    setMenuAgregarAbierto(false);
                    setEditorAlbum({
                      id: null,
                      nombre: "",
                      color: COLORES_ALBUM_GALERIA[meta.albumes.length % COLORES_ALBUM_GALERIA.length]!,
                    });
                  }}
                >
                  <FolderPlus size={13} /> Nuevo álbum con la selección
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="glm-btn"
            title="Juntar las imágenes seleccionadas al inicio de la galería"
            onClick={() => {
              void aplicarNuevoOrden([...seleccion], "__INICIO__").then(() =>
                setSeleccion(new Set())
              );
            }}
          >
            <span>↑ Juntar al inicio</span>
          </button>
          {albumActivo && (
            <button
              type="button"
              className="glm-btn"
              onClick={() =>
                void guardarCambios(
                  [{ tipo: "QUITAR_DE_ALBUM", albumId: albumActivo.id, rutas: [...seleccion] }],
                  `Quitadas de ${albumActivo.nombre}.`
                ).then(() => setSeleccion(new Set()))
              }
            >
              <X size={14} />
              <span>Quitar de {albumActivo.nombre}</span>
            </button>
          )}
          <button
            type="button"
            className={`glm-btn ${copiadoClave === "__seleccion" ? "glm-copiado" : ""}`}
            onClick={async () => {
              const ok = await copiarAlPortapapeles(
                mediosSeleccionados.map((m) => linkPublicoLimpio(m.urlPublica)).join("\n")
              );
              if (ok) marcarCopiado("__seleccion");
            }}
          >
            {copiadoClave === "__seleccion" ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiadoClave === "__seleccion" ? "Links copiados" : "Copiar links"}</span>
          </button>
          {esAdmin && (
            <button
              type="button"
              className="glm-btn glm-btn-peligro"
              onClick={() => setConfirmarEliminar({ rutas: [...seleccion], incluirEnUso: false })}
            >
              <Trash2 size={14} />
              <span>Eliminar</span>
            </button>
          )}
          <button type="button" className="glm-btn-texto" onClick={() => setSeleccion(new Set())}>
            Cancelar
          </button>
        </div>
      )}

      {/* Detalle de una imagen */}
      {medioDetalle && (
        <DetalleMedio
          key={medioDetalle.ruta}
          medio={medioDetalle}
          meta={meta}
          posicion={indiceDetalle >= 0 ? `${indiceDetalle + 1} de ${ordenVisible.length}` : ""}
          puedeAnterior={indiceDetalle > 0}
          puedeSiguiente={indiceDetalle >= 0 && indiceDetalle < ordenVisible.length - 1}
          onAnterior={() => setDetalleRuta(ordenVisible[indiceDetalle - 1]!.ruta)}
          onSiguiente={() => setDetalleRuta(ordenVisible[indiceDetalle + 1]!.ruta)}
          onCerrar={() => setDetalleRuta(null)}
          onGuardar={guardarCambios}
          onCopiar={() => void copiarLink(medioDetalle, "__detalle")}
          copiado={copiadoClave === "__detalle"}
          esAdmin={esAdmin}
          onEliminar={() => setConfirmarEliminar({ rutas: [medioDetalle.ruta], incluirEnUso: false })}
          rutaCatalogoProductos={rutaCatalogoProductos}
        />
      )}

      {/* Crear / editar álbum */}
      {editorAlbum && (
        <div className="glm-fondo" onClick={() => setEditorAlbum(null)}>
          <div className="glm-dialogo" onClick={(e) => e.stopPropagation()}>
            <h3>{editorAlbum.id ? "Editar álbum" : "Nuevo álbum"}</h3>
            {!editorAlbum.id &&
              ((editorAlbum.rutasPendientes?.length ?? 0) > 0 || seleccion.size > 0) && (
                <p className="glm-ayuda">
                  Se agregarán{" "}
                  {(editorAlbum.rutasPendientes?.length ?? 0) > 0
                    ? `${editorAlbum.rutasPendientes!.length} ${
                        editorAlbum.rutasPendientes!.length === 1
                          ? "imagen arrastrada"
                          : "imágenes arrastradas"
                      }`
                    : `las ${seleccion.size} imágenes seleccionadas`}
                  .
                </p>
              )}
            <input
              autoFocus
              value={editorAlbum.nombre}
              maxLength={60}
              onChange={(e) => setEditorAlbum({ ...editorAlbum, nombre: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") void guardarEditorAlbum();
              }}
              placeholder="Ej. San Valentín, Cintas, Condolencias"
            />
            <div className="glm-colores">
              {COLORES_ALBUM_GALERIA.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  className={editorAlbum.color === c ? "glm-color-activo" : ""}
                  style={{ background: c }}
                  onClick={() => setEditorAlbum({ ...editorAlbum, color: c })}
                />
              ))}
            </div>
            <div className="glm-dialogo-acciones">
              <button type="button" className="glm-btn-texto" onClick={() => setEditorAlbum(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="glm-btn glm-btn-oscuro"
                disabled={!editorAlbum.nombre.trim()}
                onClick={() => void guardarEditorAlbum()}
              >
                {editorAlbum.id ? "Guardar" : "Crear álbum"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Eliminar álbum */}
      {albumAEliminar && (
        <div className="glm-fondo" onClick={() => setAlbumAEliminar(null)}>
          <div className="glm-dialogo" onClick={(e) => e.stopPropagation()}>
            <h3>Eliminar el álbum {meta.albumes.find((a) => a.id === albumAEliminar)?.nombre}</h3>
            <p className="glm-ayuda">Las imágenes no se borran: solo dejan de estar agrupadas en este álbum.</p>
            <div className="glm-dialogo-acciones">
              <button type="button" className="glm-btn-texto" onClick={() => setAlbumAEliminar(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="glm-btn glm-btn-peligro"
                onClick={() => {
                  const id = albumAEliminar;
                  setAlbumAEliminar(null);
                  if (filtroAlbum === id) setFiltroAlbum("TODAS");
                  void guardarCambios([{ tipo: "ELIMINAR_ALBUM", id }], "Álbum eliminado.");
                }}
              >
                Eliminar álbum
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Eliminar imágenes */}
      {confirmarEliminar && (() => {
        const lista = medios.filter((m) => confirmarEliminar.rutas.includes(m.ruta));
        const enUso = lista.filter((m) => m.usos.length > 0);
        const aBorrar = confirmarEliminar.incluirEnUso ? lista.length : lista.length - enUso.length;
        return (
          <div className="glm-fondo" onClick={() => !eliminando && setConfirmarEliminar(null)}>
            <div className="glm-dialogo" onClick={(e) => e.stopPropagation()}>
              <h3>
                Eliminar {lista.length} {lista.length === 1 ? "imagen" : "imágenes"}
              </h3>
              <p className="glm-ayuda">Se borran del almacenamiento y no se pueden recuperar.</p>
              {enUso.length > 0 && (
                <div className="glm-aviso-uso">
                  <strong>
                    {enUso.length} {enUso.length === 1 ? "está en uso" : "están en uso"}:
                  </strong>{" "}
                  {[...new Set(enUso.flatMap((m) => m.usos.map((u) => u.nombre)))].slice(0, 6).join(", ")}
                  <label>
                    <input
                      type="checkbox"
                      checked={confirmarEliminar.incluirEnUso}
                      onChange={(e) =>
                        setConfirmarEliminar({ ...confirmarEliminar, incluirEnUso: e.target.checked })
                      }
                    />
                    Eliminarlas también (esos productos quedarán sin esa foto)
                  </label>
                </div>
              )}
              <div className="glm-dialogo-acciones">
                <button
                  type="button"
                  className="glm-btn-texto"
                  disabled={eliminando}
                  onClick={() => setConfirmarEliminar(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="glm-btn glm-btn-peligro"
                  disabled={eliminando || aBorrar === 0}
                  onClick={() => void ejecutarEliminacion()}
                >
                  {eliminando ? <Loader2 size={14} className="glm-girar" /> : <Trash2 size={14} />}
                  <span>
                    Eliminar {aBorrar} {aBorrar === 1 ? "imagen" : "imágenes"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {aviso && <div className="glm-toast">{aviso}</div>}
      {arrastrandoArchivos && (
        <div className="glm-soltar">
          <Upload size={28} />
          <span>Suelte las imágenes para subirlas{albumActivo ? ` al álbum ${albumActivo.nombre}` : ""}</span>
        </div>
      )}
    </div>
  );
}

function DetalleMedio({
  medio,
  meta,
  posicion,
  puedeAnterior,
  puedeSiguiente,
  onAnterior,
  onSiguiente,
  onCerrar,
  onGuardar,
  onCopiar,
  copiado,
  esAdmin,
  onEliminar,
  rutaCatalogoProductos,
}: {
  medio: MedioBiblioteca;
  meta: MetadatosGaleria;
  posicion: string;
  puedeAnterior: boolean;
  puedeSiguiente: boolean;
  onAnterior: () => void;
  onSiguiente: () => void;
  onCerrar: () => void;
  onGuardar: (cambios: CambioGaleria[], mensajeOk?: string) => Promise<void>;
  onCopiar: () => void;
  copiado: boolean;
  esAdmin: boolean;
  onEliminar: () => void;
  rutaCatalogoProductos: string;
}) {
  const datos = meta.medios[medio.ruta];
  const [titulo, setTitulo] = useState(datos?.titulo ?? "");
  const [etiquetas, setEtiquetas] = useState((datos?.etiquetas ?? []).join(", "));
  const [nota, setNota] = useState(datos?.nota ?? "");
  const [dimensiones, setDimensiones] = useState<string | null>(null);
  const link = linkPublicoLimpio(medio.urlPublica);

  const guardarTextos = () => {
    const nuevasEtiquetas = etiquetas
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const cambio =
      titulo !== (datos?.titulo ?? "") ||
      nota !== (datos?.nota ?? "") ||
      nuevasEtiquetas.join(",").toLowerCase() !== (datos?.etiquetas ?? []).join(",");
    if (!cambio) return;
    void onGuardar([{ tipo: "EDITAR_MEDIO", ruta: medio.ruta, titulo, nota, etiquetas: nuevasEtiquetas }], "Guardado.");
  };

  const fecha = medio.creadoEn ? new Date(medio.creadoEn) : null;

  return (
    <div className="glm-fondo glm-fondo-detalle" onClick={onCerrar}>
      <div className="glm-detalle" onClick={(e) => e.stopPropagation()}>
        <div className="glm-detalle-visor">
          <img
            src={medio.urlPublica}
            alt={titulo || medio.nombreArchivo}
            onLoad={(e) => {
              const img = e.currentTarget;
              setDimensiones(`${img.naturalWidth} × ${img.naturalHeight} px`);
            }}
          />
          {puedeAnterior && (
            <button type="button" className="glm-flecha glm-flecha-izq" onClick={onAnterior} aria-label="Anterior">
              <ChevronLeft size={22} />
            </button>
          )}
          {puedeSiguiente && (
            <button type="button" className="glm-flecha glm-flecha-der" onClick={onSiguiente} aria-label="Siguiente">
              <ChevronRight size={22} />
            </button>
          )}
          {posicion && <span className="glm-posicion">{posicion}</span>}
        </div>

        <div className="glm-detalle-panel">
          <div className="glm-detalle-cabecera">
            <strong>{titulo || nombreLegibleArchivo(medio.nombreArchivo)}</strong>
            <button type="button" onClick={onCerrar} aria-label="Cerrar">
              <X size={18} />
            </button>
          </div>

          <div className="glm-link">
            <label>Link de la imagen</label>
            <div className="glm-link-fila">
              <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
            </div>
            <div className="glm-link-acciones">
              <button type="button" className={`glm-btn glm-btn-oscuro ${copiado ? "glm-copiado" : ""}`} onClick={onCopiar}>
                {copiado ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiado ? "Link copiado" : "Copiar link"}</span>
              </button>
              <a className="glm-btn" href={link} target="_blank" rel="noreferrer">
                <ExternalLink size={14} />
                <span>Abrir</span>
              </a>
              <a
                className="glm-btn"
                href={`https://wa.me/?text=${encodeURIComponent(link)}`}
                target="_blank"
                rel="noreferrer"
              >
                <Share2 size={14} />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          <label className="glm-campo">
            <span>Título</span>
            <input
              value={titulo}
              maxLength={120}
              placeholder={nombreLegibleArchivo(medio.nombreArchivo)}
              onChange={(e) => setTitulo(e.target.value)}
              onBlur={guardarTextos}
            />
          </label>
          <label className="glm-campo">
            <span>Etiquetas (separadas por coma)</span>
            <input
              value={etiquetas}
              placeholder="rosas, rojo, caja"
              onChange={(e) => setEtiquetas(e.target.value)}
              onBlur={guardarTextos}
            />
          </label>
          <label className="glm-campo">
            <span>Nota interna</span>
            <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} onBlur={guardarTextos} />
          </label>

          <div className="glm-campo">
            <span>Álbumes</span>
            {meta.albumes.length === 0 ? (
              <p className="glm-ayuda">Todavía no hay álbumes. Créelos desde la columna izquierda.</p>
            ) : (
              <div className="glm-chips">
                {meta.albumes.map((a) => {
                  const dentro = datos?.albumIds.includes(a.id) ?? false;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className={`glm-chip ${dentro ? "glm-chip-activo" : ""}`}
                      style={dentro ? { background: a.color, borderColor: a.color } : { borderColor: a.color }}
                      onClick={() =>
                        void onGuardar([
                          dentro
                            ? { tipo: "QUITAR_DE_ALBUM", albumId: a.id, rutas: [medio.ruta] }
                            : { tipo: "AGREGAR_A_ALBUM", albumId: a.id, rutas: [medio.ruta] },
                        ])
                      }
                    >
                      {dentro && <Check size={11} />} {a.nombre}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="glm-campo">
            <span>Usada en</span>
            {medio.usos.length === 0 ? (
              <p className="glm-ayuda">No la usa ningún producto ni la configuración de la tienda.</p>
            ) : (
              <ul className="glm-usos">
                {medio.usos.map((u) => (
                  <li key={`${u.tipo}:${u.id}`}>
                    {u.tipo === "PRODUCTO" ? <Package size={13} /> : <Store size={13} />}
                    {u.tipo === "PRODUCTO" ? (
                      <a
                        href={`${rutaCatalogoProductos}?q=${encodeURIComponent(u.nombre)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {u.nombre}
                        {u.activo === false && " (inactivo)"}
                      </a>
                    ) : (
                      <span>Configuración de la tienda · {u.nombre}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <dl className="glm-ficha">
            <dt>Archivo</dt>
            <dd title={medio.ruta}>{medio.nombreArchivo}</dd>
            <dt>Carpeta</dt>
            <dd>{nombreCarpetaGaleria(medio.carpeta)}</dd>
            <dt>Peso</dt>
            <dd>{formatearTamanioArchivo(medio.tamanioBytes)}</dd>
            {dimensiones && (
              <>
                <dt>Medidas</dt>
                <dd>{dimensiones}</dd>
              </>
            )}
            {fecha && !Number.isNaN(fecha.getTime()) && (
              <>
                <dt>Subida</dt>
                <dd>
                  {fecha.toLocaleString("es-EC", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </dd>
              </>
            )}
          </dl>

          {esAdmin && (
            <button type="button" className="glm-btn glm-btn-peligro glm-eliminar-detalle" onClick={onEliminar}>
              <Trash2 size={14} />
              <span>Eliminar imagen</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const ESTILOS = `
.glm-raiz{position:relative;display:flex;flex-direction:column;gap:12px;padding:16px 18px 90px;color:#221E1B;font-size:13px;min-height:calc(100vh - 40px)}
.glm-encabezado{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}
.glm-encabezado h1{display:flex;align-items:center;gap:8px;margin:0;font-size:20px;font-weight:800}
.glm-encabezado p{margin:4px 0 0;color:#78716C;font-size:12.5px}
.glm-acciones-encabezado{display:flex;gap:8px;flex-wrap:wrap}
.glm-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:9px;border:1px solid #D6D3D1;background:#fff;color:#221E1B;font-weight:700;font-size:12.5px;cursor:pointer;text-decoration:none;white-space:nowrap}
.glm-btn:hover{background:#F5F5F4}
.glm-btn:disabled{opacity:.55;cursor:not-allowed}
.glm-btn-oscuro{background:#221E1B;color:#fff;border-color:#221E1B}
.glm-btn-oscuro:hover{background:#3A332E}
.glm-btn-peligro{background:#FEF2F2;color:#B91C1C;border-color:#FECACA}
.glm-btn-peligro:hover{background:#FEE2E2}
.glm-copiado,.glm-copiado:hover{background:#16A34A !important;border-color:#16A34A !important;color:#fff !important}
.glm-btn-texto{background:none;border:none;color:#57534E;font-weight:700;cursor:pointer;padding:7px 8px}
.glm-alerta{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:#F0F9FF;border:1px solid #BAE6FD;color:#075985}
.glm-alerta span{flex:1}
.glm-alerta button{background:none;border:none;cursor:pointer;color:inherit}
.glm-alerta-error{background:#FEF2F2;border-color:#FECACA;color:#991B1B}
.glm-cuerpo{display:grid;grid-template-columns:220px minmax(0,1fr);gap:16px;align-items:start}
.glm-lateral{position:sticky;top:12px;background:#FAFAF9;border:1px solid #E7E5E4;border-radius:14px;padding:10px}
.glm-lateral-titulo{display:flex;align-items:center;justify-content:space-between;font-weight:800;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#57534E;margin:2px 4px 8px}
.glm-lateral-titulo button{display:inline-flex;align-items:center;gap:4px;border:1px solid #D6D3D1;background:#fff;border-radius:8px;padding:4px 8px;font-size:11.5px;font-weight:700;cursor:pointer;text-transform:none;letter-spacing:0}
.glm-lista-albumes{display:flex;flex-direction:column;gap:2px}
.glm-album{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:9px;cursor:pointer;border:1.5px solid transparent}
.glm-album:hover{background:#F5F5F4}
.glm-album-activo{background:#221E1B !important;color:#fff}
.glm-album-activo .glm-album-conteo{background:rgba(255,255,255,.18);color:#fff}
.glm-album-drop{border-color:#16A34A;background:#F0FDF4 !important}
.glm-album-nombre{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.glm-album-conteo{font-size:11px;font-weight:700;background:#E7E5E4;color:#57534E;border-radius:999px;padding:1px 7px}
.glm-album-acciones{display:none;gap:2px}
.glm-album:hover .glm-album-acciones{display:inline-flex}
.glm-album:hover .glm-album-conteo{display:none}
.glm-album-acciones button{background:none;border:none;color:inherit;cursor:pointer;padding:2px;opacity:.75}
.glm-punto{width:10px;height:10px;border-radius:50%;border:1.5px solid;flex-shrink:0}
.glm-ayuda{margin:8px 4px 0;color:#78716C;font-size:12px;line-height:1.4}
.glm-principal{min-width:0;display:flex;flex-direction:column;gap:10px}
.glm-herramientas{display:flex;flex-wrap:wrap;gap:8px;align-items:center;position:sticky;top:0;z-index:5;background:#fff;padding:6px 0}
.glm-herramientas select{border:1px solid #D6D3D1;border-radius:9px;padding:7px 8px;background:#fff;font-size:12.5px;font-weight:600;color:#221E1B}
.glm-buscar{flex:1 1 260px;display:flex;align-items:center;gap:6px;border:1px solid #D6D3D1;border-radius:9px;padding:0 10px;background:#fff}
.glm-buscar input{flex:1;border:none;outline:none;padding:8px 0;font-size:13px;background:transparent}
.glm-buscar button{background:none;border:none;cursor:pointer;color:#78716C}
.glm-segmentos{display:inline-flex;border:1px solid #D6D3D1;border-radius:9px;overflow:hidden;background:#fff}
.glm-segmentos button{border:none;background:none;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer;color:#57534E;display:inline-flex;align-items:center}
.glm-segmentos button+button{border-left:1px solid #E7E5E4}
.glm-seg-activo{background:#221E1B !important;color:#fff !important}
.glm-resultado{display:flex;align-items:center;gap:10px;color:#57534E;font-weight:700;font-size:12px;flex-wrap:wrap}
.glm-resultado button{background:none;border:none;color:#B45309;font-weight:700;cursor:pointer;text-decoration:underline}
.glm-pista{margin-left:auto;font-weight:500;color:#A8A29E}
.glm-grupo{display:flex;flex-direction:column;gap:8px;margin-bottom:10px}
.glm-grupo-titulo{display:flex;align-items:center;gap:8px;padding-bottom:6px;border-bottom:1px solid #E7E5E4;font-size:14px}
.glm-grupo-titulo button,.glm-grupo-titulo a{background:none;border:none;color:#78716C;font-size:11.5px;font-weight:700;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:3px}
.glm-grupo-titulo button:hover,.glm-grupo-titulo a:hover{color:#221E1B;text-decoration:underline}
.glm-rejilla{display:flex;flex-wrap:wrap;gap:10px}
.glm-tarjeta{box-sizing:border-box;background:#fff;border:1px solid #E7E5E4;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;transition:box-shadow .15s,border-color .15s}
.glm-tarjeta:hover{box-shadow:0 4px 14px rgba(34,30,27,.12)}
.glm-tarjeta-sel{border-color:#221E1B;box-shadow:0 0 0 2px #221E1B}
.glm-miniatura{position:relative;background:#F5F5F4;cursor:zoom-in;aspect-ratio:1/1}
.glm-miniatura img{width:100%;height:100%;object-fit:cover;display:block}
.glm-check{position:absolute;top:6px;left:6px;width:22px;height:22px;border-radius:7px;border:2px solid #fff;background:rgba(34,30,27,.35);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0;transition:opacity .12s}
.glm-tarjeta:hover .glm-check,.glm-tarjeta-sel .glm-check{opacity:1}
.glm-tarjeta-sel .glm-check{background:#221E1B;border-color:#221E1B}
.glm-uso{position:absolute;bottom:6px;left:6px;background:rgba(34,30,27,.78);color:#fff;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px}
.glm-uso-libre{background:rgba(180,83,9,.88)}
.glm-puntos-album{position:absolute;top:8px;right:8px;display:flex;gap:3px}
.glm-puntos-album span{width:10px;height:10px;border-radius:50%;border:1.5px solid #fff}
.glm-pie{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 9px}
.glm-pie{flex-direction:column;align-items:stretch !important;gap:3px !important}
.glm-pie-fila{display:flex;align-items:center;gap:6px}
.glm-titulo{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:600}
.glm-resumen{font-size:10.5px;color:#78716C;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glm-resumen-uso{color:#166534;font-weight:700}
.glm-resumen-libre{color:#B45309;font-weight:700}
.glm-chips-album{display:flex;flex-wrap:wrap;gap:3px;margin-top:2px}
.glm-chips-album span{display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:700;border:1px solid;border-radius:999px;padding:0 6px;line-height:16px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glm-chips-album i{width:6px;height:6px;border-radius:50%;flex-shrink:0}
.glm-copiar{display:inline-flex;align-items:center;gap:4px;border:1px solid #D6D3D1;background:#fff;border-radius:7px;padding:3px 7px;font-size:11px;font-weight:700;cursor:pointer;color:#221E1B;flex-shrink:0}
.glm-copiar:hover{background:#F5F5F4}
.glm-ver-mas{align-self:flex-start;background:none;border:1px dashed #D6D3D1;border-radius:9px;padding:7px 12px;font-weight:700;color:#57534E;cursor:pointer}
.glm-vacio{display:flex;flex-direction:column;align-items:center;gap:10px;padding:60px 20px;color:#78716C;border:1px dashed #D6D3D1;border-radius:14px;text-align:center}
.glm-barra-sel{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:40;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;background:#fff;border:1px solid #D6D3D1;border-radius:14px;padding:8px 10px 8px 14px;box-shadow:0 10px 30px rgba(34,30,27,.22);max-width:calc(100vw - 24px)}
.glm-menu-contenedor{position:relative}
.glm-menu{position:absolute;bottom:calc(100% + 6px);left:0;min-width:230px;max-height:300px;overflow:auto;background:#fff;border:1px solid #D6D3D1;border-radius:12px;box-shadow:0 10px 30px rgba(34,30,27,.2);padding:6px;display:flex;flex-direction:column}
.glm-menu button{display:flex;align-items:center;gap:8px;background:none;border:none;text-align:left;padding:8px 9px;border-radius:8px;cursor:pointer;font-weight:600;font-size:12.5px}
.glm-menu button:hover{background:#F5F5F4}
.glm-menu-nuevo{border-top:1px solid #E7E5E4 !important;border-radius:0 0 8px 8px !important;color:#57534E}
.glm-fondo{position:fixed;inset:0;z-index:60;background:rgba(28,25,23,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.glm-dialogo{background:#fff;border-radius:16px;padding:18px;width:min(420px,100%);display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.glm-dialogo h3{margin:0;font-size:16px}
.glm-dialogo input[type=text],.glm-dialogo>input{border:1px solid #D6D3D1;border-radius:9px;padding:9px 10px;font-size:14px}
.glm-dialogo .glm-ayuda{margin:0}
.glm-dialogo-acciones{display:flex;justify-content:flex-end;gap:8px}
.glm-colores{display:flex;gap:8px;flex-wrap:wrap}
.glm-colores button{width:26px;height:26px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #D6D3D1;cursor:pointer}
.glm-colores .glm-color-activo{box-shadow:0 0 0 2px #221E1B}
.glm-aviso-uso{background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:10px;color:#92400E;font-size:12.5px;line-height:1.45}
.glm-aviso-uso label{display:flex;align-items:center;gap:6px;margin-top:8px;font-weight:700;color:#78350F;cursor:pointer}
.glm-fondo-detalle{padding:12px}
.glm-detalle{background:#fff;border-radius:16px;overflow:hidden;width:min(1180px,100%);height:min(780px,calc(100vh - 24px));display:grid;grid-template-columns:minmax(0,1fr) 340px}
.glm-detalle-visor{position:relative;background:#1C1917;display:flex;align-items:center;justify-content:center;min-height:0}
.glm-detalle-visor img{max-width:100%;max-height:100%;object-fit:contain}
.glm-flecha{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.9);cursor:pointer;display:flex;align-items:center;justify-content:center}
.glm-flecha-izq{left:12px}.glm-flecha-der{right:12px}
.glm-posicion{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);color:#fff;background:rgba(0,0,0,.5);padding:2px 10px;border-radius:999px;font-size:11.5px;font-weight:700}
.glm-detalle-panel{overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:12px}
.glm-detalle-cabecera{display:flex;align-items:flex-start;gap:8px;justify-content:space-between}
.glm-detalle-cabecera strong{font-size:15px;line-height:1.3;word-break:break-word}
.glm-detalle-cabecera button{background:none;border:none;cursor:pointer;color:#57534E}
.glm-link{display:flex;flex-direction:column;gap:6px;background:#FAFAF9;border:1px solid #E7E5E4;border-radius:12px;padding:10px}
.glm-link label,.glm-campo>span{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#78716C}
.glm-link input{width:100%;border:1px solid #D6D3D1;border-radius:8px;padding:7px 8px;font-size:12px;font-family:ui-monospace,monospace;background:#fff;box-sizing:border-box}
.glm-link-acciones{display:flex;gap:6px;flex-wrap:wrap}
.glm-campo{display:flex;flex-direction:column;gap:5px}
.glm-campo input,.glm-campo textarea{border:1px solid #D6D3D1;border-radius:8px;padding:7px 9px;font-size:13px;font-family:inherit;resize:vertical}
.glm-chips{display:flex;flex-wrap:wrap;gap:6px}
.glm-chip{display:inline-flex;align-items:center;gap:4px;border:1.5px solid;border-radius:999px;padding:4px 10px;background:#fff;font-size:12px;font-weight:700;cursor:pointer;color:#221E1B}
.glm-chip-activo{color:#fff}
.glm-usos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.glm-usos li{display:flex;align-items:center;gap:6px;font-size:12.5px}
.glm-usos a{color:#1D4ED8;font-weight:600;text-decoration:none}
.glm-usos a:hover{text-decoration:underline}
.glm-ficha{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0;font-size:12px}
.glm-ficha dt{color:#78716C;font-weight:700}
.glm-ficha dd{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glm-eliminar-detalle{align-self:flex-start;margin-top:auto}
.glm-toast{position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:80;background:#221E1B;color:#fff;padding:9px 16px;border-radius:10px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.25)}
.glm-soltar{position:fixed;inset:0;z-index:70;background:rgba(34,30,27,.55);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-size:16px;font-weight:800;pointer-events:none;border:4px dashed rgba(255,255,255,.7)}
.glm-girar{animation:glm-giro 1s linear infinite}
@keyframes glm-giro{to{transform:rotate(360deg)}}
@media (max-width:900px){
  .glm-raiz{padding:10px 10px 110px}
  .glm-cuerpo{grid-template-columns:minmax(0,1fr)}
  .glm-rejilla{gap:8px}
  .glm-tarjeta{width:calc(50% - 4px) !important}
  .glm-herramientas{position:static}
  .glm-lateral{position:static;padding:8px}
  .glm-lista-albumes{flex-direction:row;overflow-x:auto;gap:6px;padding-bottom:2px}
  .glm-album{flex-shrink:0;border:1px solid #E7E5E4;background:#fff}
  .glm-album-acciones{display:none !important}
  .glm-album:hover .glm-album-conteo{display:inline}
  .glm-pista{display:none}
  .glm-detalle{grid-template-columns:1fr;grid-template-rows:45vh 1fr;height:calc(100vh - 24px)}
  .glm-check{opacity:1}
}
`;
