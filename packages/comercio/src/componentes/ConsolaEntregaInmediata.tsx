"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarraVistasPanel,
  ModalConfirmarEliminacion,
  useVistaPanelQuery,
} from "@eco/primitivas";
import { DataGrid, SelectConBuscador, type ColumnaDataGrid } from "@eco/datagrid";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  obtenerCatalogoProductosAction,
  obtenerCategoriasAction,
  type CategoriaCatalogo,
  type ProductoCatalogo,
  type VarianteCatalogo,
} from "../acciones";
import {
  descartarEntregaInmediataAction,
  eliminarDefinitivoEntregaInmediataAction,
  listarEntregaInmediataAction,
  publicarEntregaInmediataAction,
  reactivarEntregaInmediataAction,
} from "../acciones-operaciones-taller";
import {
  CLAVE_PRESET_ENTREGA_OTROS,
  PRESETS_ENTREGA_INMEDIATA,
  calcularPrecioRebajadoEntregaInmediata,
  inferirSugerenciasIaDesdeCatalogo,
  inferirUsosEntregaInmediata,
  normalizarCaracteristicasEntregaInmediata,
  resolverPresetEntregaInmediataPorNombre,
  type ArregloEntregaInmediata,
} from "../operaciones-taller";
import {
  combinarCaracteristicasConBeneficios,
  inferirTipoEnvoltorioPorColeccion,
  obtenerCaracteristicasComposicionCliente,
  resolverPersonalizacionFloralEfectiva,
} from "../utils/personalizacionFloral";
import { resolverComposicionRecetaEfectiva } from "../utils/recetaProducto";
import {
  comprimirYEstamparFotoArchivo,
  dataUrlABlob,
  subirArchivoOperativoStorage,
} from "../utils/evidenciaImagenGps";

export type VistaEntregaInmediata = "galeria" | "publicar";
const VISTAS_ENTREGA_INMEDIATA: readonly VistaEntregaInmediata[] = ["galeria", "publicar"];

export interface PropsConsolaEntregaInmediata {
  negocio: string;
  itemsIniciales?: ArregloEntregaInmediata[];
  migracionPendienteInicial?: boolean;
  /** Endpoint opcional de servidor para generar fotos Estudio + Taller con IA (aislado por negocio). */
  endpointEstudioIa?: string;
  vistaInicial?: string;
}

type ModoFotoIa = "estudio" | "taller";

interface RespuestaEndpointEstudioIa {
  ok?: boolean;
  error?: string;
  resultados?: Partial<Record<ModoFotoIa, { dataUrl: string; mimeType: string }>>;
  errores?: Partial<Record<ModoFotoIa, string>>;
}

interface OpcionCopiaCatalogoInmediata {
  clave: string;
  productoId: string;
  varianteId: string;
  nombre: string;
  categoriaId: string | null;
  categoriaSlug: string | null;
  categoriaNombre: string | null;
  precioNormal: number;
  descripcion: string;
  caracteristicas: string[];
  usos: string[];
  etiquetas: string[];
  etiquetaSelector: string;
  etiquetaOrigen: string;
}

const PREFIJO_OPCION_CATALOGO = "catalogo::";

function normalizarTextoNombreCopia(texto: string): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function obtenerNombreCopiaCatalogo(
  nombreProducto: string,
  nombreVariante?: string | null
): string {
  const eraTarifaEstandar = /\(\s*tarifa\s+est[aá]ndar\s*\)/i.test(nombreVariante || "");
  const vLimpio = (nombreVariante || "")
    .replace(/\(\s*tarifa\s+est[aá]ndar\s*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const pNorm = (nombreProducto || "").replace(/\s+/g, " ").trim();

  if (!vLimpio) return pNorm;
  if (!pNorm) return vLimpio;
  if (eraTarifaEstandar && pNorm) return pNorm;

  const vLower = normalizarTextoNombreCopia(vLimpio);
  const pLower = normalizarTextoNombreCopia(pNorm);
  const sinDobles = (s: string) => s.replace(/(.)\1+/g, "$1");

  if (
    vLower === "presentacion unica" ||
    vLower === "estandar" ||
    vLower === "tarifa estandar" ||
    vLower === pLower ||
    sinDobles(vLower) === sinDobles(pLower)
  ) {
    return pNorm;
  }

  if (
    vLower.includes(pLower) ||
    vLower.startsWith("box") ||
    vLower.startsWith("mix floral") ||
    vLower.startsWith("pedestal") ||
    vLower.startsWith("abanico") ||
    vLower.startsWith("corona")
  ) {
    return vLimpio;
  }

  return `${pNorm} — ${vLimpio}`;
}

function calcularPvpVarianteCatalogo(v: VarianteCatalogo): number {
  if (typeof v.precio_total === "number" && v.precio_total > 0) {
    return Number(v.precio_total.toFixed(2));
  }
  const base = Number(v.var_precio || 0);
  const iva = Number(v.var_tarifa_iva_porcentaje || 0);
  return Number((base * (1 + iva / 100)).toFixed(2));
}

async function convertirDataUrlAJpegBlob(dataUrl: string): Promise<Blob> {
  if (typeof window === "undefined" || dataUrl.startsWith("data:image/jpeg")) {
    return dataUrlABlob(dataUrl);
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("No se pudo decodificar la imagen IA"));
      el.src = dataUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrlABlob(dataUrl);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.92);
    return dataUrlABlob(jpegDataUrl);
  } catch {
    return dataUrlABlob(dataUrl);
  }
}

export function ConsolaEntregaInmediata({
  negocio,
  itemsIniciales = [],
  migracionPendienteInicial = false,
  endpointEstudioIa,
  vistaInicial,
}: PropsConsolaEntregaInmediata) {
  const negNorm = negocio.trim().toLowerCase();
  const cacheKey = `eco_entrega_inmediata_${negNorm}`;
  const [vistaActiva, setVistaActiva] = useVistaPanelQuery<VistaEntregaInmediata>(
    VISTAS_ENTREGA_INMEDIATA,
    "galeria",
    vistaInicial
  );

  const [items, setItems] = useState<ArregloEntregaInmediata[]>(itemsIniciales);
  const [migracionPendiente, setMigracionPendiente] = useState<boolean>(migracionPendienteInicial);

  // Formulario rápido de publicación (creación, copia temporal desde catálogo y edición)
  const [editandoProductoId, setEditandoProductoId] = useState<string | null>(null);
  const [fotosSubidas, setFotosSubidas] = useState<string[]>([]);
  const [fotosOmitidas, setFotosOmitidas] = useState<Record<string, boolean>>({});
  const [etiquetasFotoOrigen, setEtiquetasFotoOrigen] = useState<Record<string, string>>({});
  const [fotoActivaCard, setFotoActivaCard] = useState<Record<string, number>>({});
  const [presetSeleccionado, setPresetSeleccionado] = useState<string>("");
  const [nombre, setNombre] = useState<string>("");
  const [precio, setPrecio] = useState<string>("");
  const [precioDesdePreset, setPrecioDesdePreset] = useState<boolean>(false);
  const [precioComparacion, setPrecioComparacion] = useState<string>("");
  const [stock, setStock] = useState<string>("1");
  const [descripcion, setDescripcion] = useState<string>("");
  const [caracteristicasTexto, setCaracteristicasTexto] = useState<string>("");
  const [mostrarCaracteristicas, setMostrarCaracteristicas] = useState<boolean>(false);
  const [categoriaOrigenId, setCategoriaOrigenId] = useState<string | null>(null);
  const [categoriaOrigenSlug, setCategoriaOrigenSlug] = useState<string | null>(null);
  const [categoriaOrigenNombre, setCategoriaOrigenNombre] = useState<string | null>(null);
  const [productoOrigenId, setProductoOrigenId] = useState<string | null>(null);
  const [varianteOrigenId, setVarianteOrigenId] = useState<string | null>(null);
  const [productoOrigenEtiqueta, setProductoOrigenEtiqueta] = useState<string | null>(null);
  const [usosExtra, setUsosExtra] = useState<string[]>([]);
  const [etiquetasExtra, setEtiquetasExtra] = useState<string[]>([]);
  const [catalogoBaseProductos, setCatalogoBaseProductos] = useState<ProductoCatalogo[]>([]);
  const [catalogoBaseCategorias, setCatalogoBaseCategorias] = useState<CategoriaCatalogo[]>([]);
  const [cargandoCatalogoBase, setCargandoCatalogoBase] = useState<boolean>(false);
  const [subiendoImagen, setSubiendoImagen] = useState<boolean>(false);
  const [publicando, setPublicando] = useState<boolean>(false);
  const nombreInputRef = useRef<HTMLInputElement | null>(null);

  const [linkCopiadoId, setLinkCopiadoId] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [itemPendienteEliminar, setItemPendienteEliminar] = useState<ArregloEntregaInmediata | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Estados del generador Estudio IA (activos solo cuando endpointEstudioIa está definido)
  const [tipoSoporteIa, setTipoSoporteIa] = useState<"mesa" | "piso" | "pedestal">("mesa");
  const [coreanoIa, setCoreanoIa] = useState<boolean>(false);
  const [geometriaIa, setGeometriaIa] = useState<"auto" | "con_frente" | "recto">("auto");
  const [incluirTarjetaIa, setIncluirTarjetaIa] = useState<boolean>(true);
  const [generandoIa, setGenerandoIa] = useState<{ estudio: boolean; taller: boolean }>({
    estudio: false,
    taller: false,
  });
  const [fotosIa, setFotosIa] = useState<{
    estudio: { dataUrl: string; seleccionada: boolean } | null;
    taller: { dataUrl: string; seleccionada: boolean } | null;
  }>({ estudio: null, taller: null });
  const [erroresIa, setErroresIa] = useState<{ estudio: string | null; taller: string | null }>({
    estudio: null,
    taller: null,
  });
  const [reemplazarOriginalIa, setReemplazarOriginalIa] = useState<boolean>(false);
  const [aplicandoIa, setAplicandoIa] = useState<boolean>(false);

  const recargar = useCallback(async () => {
    const res = await listarEntregaInmediataAction(negNorm, true);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setItems(res.items);
    setMigracionPendiente(Boolean(res.migracionPendiente));
    try {
      localStorage.setItem(cacheKey, JSON.stringify(res.items));
    } catch {
      // Ignorar cuota
    }
  }, [negNorm, cacheKey]);

  useEffect(() => {
    let cancelado = false;
    setCargandoCatalogoBase(true);
    Promise.all([
      obtenerCatalogoProductosAction(negNorm, undefined, false),
      obtenerCategoriasAction(negNorm),
    ])
      .then(([prods, cats]) => {
        if (cancelado) return;
        setCatalogoBaseProductos(Array.isArray(prods) ? prods : []);
        setCatalogoBaseCategorias(Array.isArray(cats) ? cats : []);
      })
      .catch(() => {
        if (cancelado) return;
        setCatalogoBaseProductos([]);
        setCatalogoBaseCategorias([]);
      })
      .finally(() => {
        if (!cancelado) setCargandoCatalogoBase(false);
      });
    return () => {
      cancelado = true;
    };
  }, [negNorm]);

  const categoriasDisponiblesCopia = useMemo(() => {
    return (catalogoBaseCategorias || []).filter((c) => {
      if (!c || c.ctg_activo === false) return false;
      const slugLow = (c.ctg_slug || "").toLowerCase();
      const nomLow = (c.ctg_nombre || "").toLowerCase();
      return !slugLow.includes("entrega-inmediata") && !nomLow.includes("entrega inmediata");
    });
  }, [catalogoBaseCategorias]);

  const opcionesCopiaCatalogo = useMemo<OpcionCopiaCatalogoInmediata[]>(() => {
    const lista: OpcionCopiaCatalogoInmediata[] = [];
    for (const p of catalogoBaseProductos || []) {
      if (!p || p.pro_activo === false) continue;
      const det = p.pro_detalle_producto || {};
      const slugCat = (p.categoria?.ctg_slug || "").toLowerCase();
      const nomCat = (p.categoria?.ctg_nombre || "").toLowerCase();
      if (
        det.es_entrega_inmediata === true ||
        slugCat.includes("entrega-inmediata") ||
        nomCat.includes("entrega inmediata")
      ) {
        continue;
      }

      const varsActivas = (Array.isArray(p.variantes) ? [...p.variantes] : [])
        .filter((v) => v && v.var_activo !== false)
        .sort((a, b) => {
          const ordA = typeof a.var_detalle_variante?.orden === "number" ? a.var_detalle_variante.orden : 999;
          const ordB = typeof b.var_detalle_variante?.orden === "number" ? b.var_detalle_variante.orden : 999;
          if (ordA !== ordB) return ordA - ordB;
          return (a.var_precio || 0) - (b.var_precio || 0);
        });

      const beneficiosMaster: string[] = Array.isArray(det.beneficios)
        ? det.beneficios.map((b: unknown) => String(b || "").trim()).filter(Boolean)
        : typeof det.beneficios === "string"
        ? det.beneficios.split(/\r?\n/).map((b: string) => b.trim()).filter(Boolean)
        : [];
      const recetaMasterRaw =
        det.composicion_receta ??
        det.personalizacion_floral?.composicionReceta ??
        det.personalizacion_floral?.composicion_receta;
      const tipoEnvoltorioDef = inferirTipoEnvoltorioPorColeccion({
        categoriaNombre: p.categoria?.ctg_nombre,
        categoriaSlug: p.categoria?.ctg_slug,
        productoNombre: p.pro_nombre,
        productoSlug: p.pro_slug,
      });
      const usosProd = Array.isArray(det.usos)
        ? det.usos.map((u: unknown) => String(u || "").trim()).filter(Boolean)
        : Array.isArray(det.ocasiones)
        ? det.ocasiones.map((u: unknown) => String(u || "").trim()).filter(Boolean)
        : [];
      const etiquetasProd = Array.isArray(det.etiquetas)
        ? det.etiquetas.map((et: unknown) => String(et || "").trim()).filter(Boolean)
        : [];
      const descripcionProd =
        (typeof p.pro_descripcion === "string" && p.pro_descripcion.trim()) ||
        (typeof det.descripcion_corta === "string" && det.descripcion_corta.trim()) ||
        "";

      for (const v of varsActivas) {
        const vd = v.var_detalle_variante || {};
        const nombreCopia = obtenerNombreCopiaCatalogo(p.pro_nombre, v.var_nombre);
        const pvp = calcularPvpVarianteCatalogo(v);

        const customBenRaw = vd.beneficios_custom;
        const customBen: string[] = Array.isArray(customBenRaw)
          ? customBenRaw.map((b: unknown) => String(b || "").trim()).filter(Boolean)
          : typeof customBenRaw === "string"
          ? customBenRaw.split(/\r?\n/).map((b: string) => b.trim()).filter(Boolean)
          : [];
        const modoBen = vd.beneficios_modo || "heredar";
        const benBase =
          modoBen === "reemplazar" && customBen.length > 0
            ? customBen
            : modoBen === "anexar" && customBen.length > 0
            ? Array.from(new Set([...beneficiosMaster, ...customBen]))
            : customBen.length > 0 && (beneficiosMaster.length === 0 || !vd.beneficios_modo)
            ? Array.from(new Set([...beneficiosMaster, ...customBen]))
            : beneficiosMaster;

        const recetaVar = resolverComposicionRecetaEfectiva({
          recetaMaster: recetaMasterRaw,
          recetaVariante:
            vd.composicion_receta ??
            vd.personalizacion_floral?.composicionReceta ??
            vd.personalizacion_floral?.composicion_receta,
          modoVariante: vd.personalizacion_floral_modo,
        });
        const configFloralVar = resolverPersonalizacionFloralEfectiva({
          configMaster: det.personalizacion_floral,
          configVariante: vd.personalizacion_floral,
          modoVariante: vd.personalizacion_floral_modo,
          tipoEnvoltorioPorDefecto: tipoEnvoltorioDef,
        });
        const caracteristicasComp = obtenerCaracteristicasComposicionCliente({
          ...configFloralVar,
          composicionReceta: recetaVar,
        });
        const caracteristicasCombinadas = normalizarCaracteristicasEntregaInmediata(
          combinarCaracteristicasConBeneficios(caracteristicasComp, benBase)
        );
        const descFinal =
          (typeof vd.detalle === "string" && vd.detalle.trim()) || descripcionProd;
        const catNom = p.categoria?.ctg_nombre || null;
        const precioEtiqueta = pvp > 0 ? ` ($${pvp.toFixed(2)})` : "";
        const etiquetaSelector = catNom
          ? `${nombreCopia} · ${catNom}${precioEtiqueta}`
          : `${nombreCopia}${precioEtiqueta}`;

        lista.push({
          clave: `${PREFIJO_OPCION_CATALOGO}${p.pro_id}__${v.var_id}`,
          productoId: p.pro_id,
          varianteId: v.var_id,
          nombre: nombreCopia,
          categoriaId: p.categoria?.ctg_id || p.pro_categoria_principal_id || null,
          categoriaSlug: p.categoria?.ctg_slug || null,
          categoriaNombre: catNom,
          precioNormal: pvp,
          descripcion: descFinal,
          caracteristicas: caracteristicasCombinadas,
          usos: usosProd,
          etiquetas: etiquetasProd,
          etiquetaSelector,
          etiquetaOrigen: catNom ? `${nombreCopia} · ${catNom}` : nombreCopia,
        });
      }
    }
    return lista;
  }, [catalogoBaseProductos]);

  const usosAutomaticos = useMemo(() => {
    const combinados = new Set<string>([
      ...inferirUsosEntregaInmediata(nombre),
      ...usosExtra,
      ...(categoriaOrigenSlug?.toLowerCase().includes("condol") ||
      categoriaOrigenNombre?.toLowerCase().includes("condol")
        ? ["condolencias"]
        : []),
    ]);
    return Array.from(combinados);
  }, [nombre, usosExtra, categoriaOrigenSlug, categoriaOrigenNombre]);
  const asignaCondolencias = usosAutomaticos.some((u) => u.toLowerCase().includes("condol"));

  const limpiarFormularioPublicacion = useCallback(() => {
    setEditandoProductoId(null);
    setFotosSubidas([]);
    setFotosOmitidas({});
    setEtiquetasFotoOrigen({});
    setFotosIa({ estudio: null, taller: null });
    setErroresIa({ estudio: null, taller: null });
    setPresetSeleccionado("");
    setNombre("");
    setPrecio("");
    setPrecioDesdePreset(false);
    setPrecioComparacion("");
    setStock("1");
    setDescripcion("");
    setCaracteristicasTexto("");
    setMostrarCaracteristicas(false);
    setCategoriaOrigenId(null);
    setCategoriaOrigenSlug(null);
    setCategoriaOrigenNombre(null);
    setProductoOrigenId(null);
    setVarianteOrigenId(null);
    setProductoOrigenEtiqueta(null);
    setUsosExtra([]);
    setEtiquetasExtra([]);
  }, []);

  const handleCambiarPreset = (clave: string) => {
    setPresetSeleccionado(clave);
    if (!clave) return;

    if (clave.startsWith(PREFIJO_OPCION_CATALOGO)) {
      const opcion = opcionesCopiaCatalogo.find((op) => op.clave === clave);
      if (!opcion) return;

      setNombre(opcion.nombre);
      if (opcion.precioNormal > 0) {
        const precioFmt = Number.isInteger(opcion.precioNormal)
          ? String(opcion.precioNormal)
          : opcion.precioNormal.toFixed(2);
        setPrecioComparacion(precioFmt);
        if (!editandoProductoId || !precio.trim()) {
          setPrecio(precioFmt);
        }
        setPrecioDesdePreset(false);
      }
      setCategoriaOrigenId(opcion.categoriaId);
      setCategoriaOrigenSlug(opcion.categoriaSlug);
      setCategoriaOrigenNombre(opcion.categoriaNombre);
      setProductoOrigenId(opcion.productoId);
      setVarianteOrigenId(opcion.varianteId);
      setProductoOrigenEtiqueta(opcion.etiquetaOrigen);
      setUsosExtra(opcion.usos);
      setEtiquetasExtra(opcion.etiquetas);
      if (opcion.descripcion) {
        setDescripcion(opcion.descripcion);
      }
      if (opcion.caracteristicas.length > 0) {
        setCaracteristicasTexto(opcion.caracteristicas.join("\n"));
        setMostrarCaracteristicas(true);
      }
      if (endpointEstudioIa) {
        const sug = inferirSugerenciasIaDesdeCatalogo({
          nombre: opcion.nombre,
          categoriaNombre: opcion.categoriaNombre,
          categoriaSlug: opcion.categoriaSlug,
        });
        setTipoSoporteIa(sug.tipoSoporteIa);
        setCoreanoIa(sug.coreanoIa);
      }
      return;
    }

    if (clave === CLAVE_PRESET_ENTREGA_OTROS) {
      const eraPresetExacto = PRESETS_ENTREGA_INMEDIATA.some(
        (p) => p.nombre.toLowerCase() === nombre.trim().toLowerCase()
      );
      if (eraPresetExacto) {
        setNombre("");
      }
      if (precioDesdePreset) {
        setPrecio("");
        setPrecioDesdePreset(false);
      }
      if (typeof window !== "undefined") {
        window.setTimeout(() => {
          nombreInputRef.current?.focus();
        }, 45);
      }
      return;
    }

    const preset = PRESETS_ENTREGA_INMEDIATA.find((p) => p.clave === clave);
    if (!preset) return;

    setNombre(preset.nombre);
    if (preset.precioSugerido !== undefined && !editandoProductoId) {
      setPrecio(String(preset.precioSugerido));
      setPrecioDesdePreset(true);
    } else if (precioDesdePreset) {
      setPrecio("");
      setPrecioDesdePreset(false);
    }

    if (endpointEstudioIa) {
      if (preset.tipoSoporteIaSugerido) {
        setTipoSoporteIa(preset.tipoSoporteIaSugerido);
      }
      if (preset.coreanoIaSugerido !== undefined) {
        setCoreanoIa(preset.coreanoIaSugerido);
      }
    }
  };

  const handleAplicarRebajaRapida = (tipo: "monto" | "porcentaje", valor: number) => {
    const res = calcularPrecioRebajadoEntregaInmediata({
      precioActual: Number(precio) || null,
      precioAntes: Number(precioComparacion) || null,
      tipo,
      valor,
    });
    if (res.nuevoPrecio <= 0) return;
    setPrecio(
      Number.isInteger(res.nuevoPrecio) ? String(res.nuevoPrecio) : res.nuevoPrecio.toFixed(2)
    );
    setPrecioDesdePreset(false);
    if (res.nuevoAntes && res.nuevoAntes > res.nuevoPrecio) {
      setPrecioComparacion(
        Number.isInteger(res.nuevoAntes) ? String(res.nuevoAntes) : res.nuevoAntes.toFixed(2)
      );
    }
  };

  const handleCambiarCategoriaOrigen = (catIdValor: string) => {
    const idLimpio = catIdValor.trim();
    if (!idLimpio) {
      setCategoriaOrigenId(null);
      setCategoriaOrigenSlug(null);
      setCategoriaOrigenNombre(null);
      return;
    }
    const cat = categoriasDisponiblesCopia.find(
      (c) => c.ctg_id === idLimpio || c.ctg_slug === idLimpio
    );
    if (!cat) return;
    setCategoriaOrigenId(cat.ctg_id);
    setCategoriaOrigenSlug(cat.ctg_slug || null);
    setCategoriaOrigenNombre(cat.ctg_nombre || null);
  };

  const handleIniciarEdicion = (item: ArregloEntregaInmediata) => {
    setEditandoProductoId(item.productoId);
    const fotosItem = Array.from(
      new Set(
        [item.imagenUrl, ...(item.galeriaUrls || [])]
          .map((u) => String(u || "").trim())
          .filter(Boolean)
      )
    );
    setFotosSubidas(fotosItem);
    setFotosOmitidas({});
    setEtiquetasFotoOrigen({});
    setFotosIa({ estudio: null, taller: null });
    setErroresIa({ estudio: null, taller: null });
    setNombre(item.nombre || "");
    setPresetSeleccionado(resolverPresetEntregaInmediataPorNombre(item.nombre));
    setPrecio(item.precio > 0 ? String(item.precio) : "");
    setPrecioDesdePreset(false);
    setPrecioComparacion(
      item.precioComparacion && item.precioComparacion > 0
        ? String(item.precioComparacion)
        : ""
    );
    setStock(String(Math.max(1, item.stockDisponible || 1)));
    setDescripcion(item.descripcion || "");
    const bens = normalizarCaracteristicasEntregaInmediata(item.beneficios ?? []);
    setCaracteristicasTexto(bens.join("\n"));
    setMostrarCaracteristicas(bens.length > 0);
    setCategoriaOrigenId(item.categoriaOrigenId ?? null);
    setCategoriaOrigenSlug(item.categoriaOrigenSlug ?? null);
    setCategoriaOrigenNombre(item.categoriaOrigenNombre ?? null);
    setProductoOrigenId(item.productoOrigenId ?? null);
    setVarianteOrigenId(item.varianteOrigenId ?? null);
    setProductoOrigenEtiqueta(
      item.productoOrigenId
        ? item.categoriaOrigenNombre
          ? `${item.nombre} · ${item.categoriaOrigenNombre}`
          : item.nombre
        : null
    );
    setUsosExtra(Array.isArray(item.usos) ? item.usos : []);
    setEtiquetasExtra([]);
    setErrorMsg(null);
    setMensajeExito(null);
    if (endpointEstudioIa) {
      const sug = inferirSugerenciasIaDesdeCatalogo({
        nombre: item.nombre,
        categoriaNombre: item.categoriaOrigenNombre,
        categoriaSlug: item.categoriaOrigenSlug,
      });
      setTipoSoporteIa(sug.tipoSoporteIa);
      setCoreanoIa(sug.coreanoIa);
    }
    setVistaActiva("publicar");
  };

  const handleCambiarNombre = (valor: string) => {
    setNombre(valor);
    if (!presetSeleccionado.startsWith(PREFIJO_OPCION_CATALOGO)) {
      setPresetSeleccionado(resolverPresetEntregaInmediataPorNombre(valor));
    }
  };

  const handleCambiarPrecio = (valor: string) => {
    setPrecio(valor);
    setPrecioDesdePreset(false);
  };

  useEffect(() => {
    if (itemsIniciales.length === 0) {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as ArregloEntregaInmediata[];
          if (Array.isArray(parsed)) setItems(parsed);
        }
      } catch {
        // Ignorar
      }
      void recargar();
    } else {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(itemsIniciales));
      } catch {
        // Ignorar
      }
    }
  }, [itemsIniciales, cacheKey, recargar]);

  const disponiblesActivos = useMemo(
    () => items.filter((i) => i.activo && i.stockDisponible > 0),
    [items]
  );
  const historialBajas = useMemo(
    () => items.filter((i) => !i.activo || i.stockDisponible <= 0),
    [items]
  );

  const handleSubirFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (archivos.length === 0) return;

    setErrorMsg(null);
    setSubiendoImagen(true);
    const supabase = crearClienteNavegador();
    const urlsNuevas: string[] = [];

    for (const file of archivos) {
      try {
        const comprimida = await comprimirYEstamparFotoArchivo(file, 1280, 0.85, null);
        const blob = dataUrlABlob(comprimida);
        const resUp = await subirArchivoOperativoStorage(
          supabase,
          "entrega-inmediata",
          negNorm,
          blob,
          "jpg",
          "image/jpeg"
        );
        if (!resUp.ok) {
          setErrorMsg(resUp.error);
        } else {
          urlsNuevas.push(resUp.publicUrl);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "No se pudo procesar la foto");
      }
    }

    setSubiendoImagen(false);
    if (urlsNuevas.length > 0) {
      setFotosSubidas((prev) => [...prev, ...urlsNuevas]);
      setEtiquetasFotoOrigen((prev) => {
        const next = { ...prev };
        for (const u of urlsNuevas) {
          if (!next[u]) next[u] = "Original";
        }
        return next;
      });
    }
  };

  const handleAlternarSeleccionFotoSubida = (url: string) => {
    setFotosOmitidas((prev) => ({
      ...prev,
      [url]: !prev[url],
    }));
  };

  const handleDefinirPortada = (url: string) => {
    setFotosOmitidas((prev) => ({ ...prev, [url]: false }));
    setFotosSubidas((prev) => {
      if (!prev.includes(url)) return prev;
      return [url, ...prev.filter((item) => item !== url)];
    });
  };

  const handleQuitarFotoSubida = (url: string) => {
    setFotosOmitidas((prev) => {
      const next = { ...prev };
      delete next[url];
      return next;
    });
    setEtiquetasFotoOrigen((prev) => {
      const next = { ...prev };
      delete next[url];
      return next;
    });
    setFotosSubidas((prev) => {
      const restantes = prev.filter((x) => x !== url);
      if (restantes.length === 0) {
        setFotosIa({ estudio: null, taller: null });
        setErroresIa({ estudio: null, taller: null });
      }
      return restantes;
    });
  };

  const handleGenerarFotosIa = async (modosSolicitados: ModoFotoIa[]) => {
    if (!endpointEstudioIa || fotosSubidas.length === 0) return;

    const fotoBase = fotosSubidas[0];
    if (!fotoBase) return;

    setErrorMsg(null);
    setMensajeExito(null);

    setGenerandoIa((prev) => ({
      estudio: modosSolicitados.includes("estudio") ? true : prev.estudio,
      taller: modosSolicitados.includes("taller") ? true : prev.taller,
    }));
    setErroresIa((prev) => ({
      estudio: modosSolicitados.includes("estudio") ? null : prev.estudio,
      taller: modosSolicitados.includes("taller") ? null : prev.taller,
    }));

    try {
      const res = await fetch(endpointEstudioIa, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fotoUrl: fotoBase,
          modos: modosSolicitados,
          opciones: {
            tipoSoporte: tipoSoporteIa,
            coreano: coreanoIa,
            geometria: geometriaIa,
            incluirTarjeta: incluirTarjetaIa,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as RespuestaEndpointEstudioIa;

      if (!res.ok && !data.resultados) {
        const detalleErr = data.error || `No se pudieron generar las fotos IA (HTTP ${res.status})`;
        setErroresIa((prev) => ({
          estudio: modosSolicitados.includes("estudio")
            ? data.errores?.estudio || detalleErr
            : prev.estudio,
          taller: modosSolicitados.includes("taller")
            ? data.errores?.taller || detalleErr
            : prev.taller,
        }));
        setErrorMsg(detalleErr);
        return;
      }

      setFotosIa((prev) => ({
        estudio: data.resultados?.estudio?.dataUrl
          ? { dataUrl: data.resultados.estudio.dataUrl, seleccionada: true }
          : prev.estudio,
        taller: data.resultados?.taller?.dataUrl
          ? { dataUrl: data.resultados.taller.dataUrl, seleccionada: true }
          : prev.taller,
      }));

      setErroresIa((prev) => ({
        estudio: modosSolicitados.includes("estudio")
          ? data.errores?.estudio || null
          : prev.estudio,
        taller: modosSolicitados.includes("taller")
          ? data.errores?.taller || null
          : prev.taller,
      }));

      if (!res.ok && data.error) {
        setErrorMsg(data.error);
      }
    } catch (err) {
      const detalleErr =
        err instanceof Error ? err.message : "Error de conexión al generar fotos con IA";
      setErroresIa((prev) => ({
        estudio: modosSolicitados.includes("estudio") ? detalleErr : prev.estudio,
        taller: modosSolicitados.includes("taller") ? detalleErr : prev.taller,
      }));
      setErrorMsg(detalleErr);
    } finally {
      setGenerandoIa((prev) => ({
        estudio: modosSolicitados.includes("estudio") ? false : prev.estudio,
        taller: modosSolicitados.includes("taller") ? false : prev.taller,
      }));
    }
  };

  const handleToggleSeleccionIa = (modo: ModoFotoIa) => {
    setFotosIa((prev) => {
      const actual = prev[modo];
      if (!actual) return prev;
      return {
        ...prev,
        [modo]: { ...actual, seleccionada: !actual.seleccionada },
      };
    });
  };

  const handleDescargarFotoIa = async (modo: ModoFotoIa) => {
    const item = fotosIa[modo];
    if (!item) return;
    try {
      const blob = await convertirDataUrlAJpegBlob(item.dataUrl);
      const urlObj = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = urlObj;
      a.download = `tinkay-${modo}-${new Date().toISOString().slice(0, 10)}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(urlObj), 1500);
    } catch {
      const a = document.createElement("a");
      a.href = item.dataUrl;
      a.download = `tinkay-${modo}.jpg`;
      a.click();
    }
  };

  const handleAplicarFotosIa = async () => {
    const generadas: Array<{ modo: ModoFotoIa; dataUrl: string; seleccionada: boolean }> = [];
    if (fotosIa.estudio) {
      generadas.push({
        modo: "estudio",
        dataUrl: fotosIa.estudio.dataUrl,
        seleccionada: fotosIa.estudio.seleccionada,
      });
    }
    if (fotosIa.taller) {
      generadas.push({
        modo: "taller",
        dataUrl: fotosIa.taller.dataUrl,
        seleccionada: fotosIa.taller.seleccionada,
      });
    }
    const seleccionadas = generadas.filter((g) => g.seleccionada);
    if (seleccionadas.length === 0 && reemplazarOriginalIa) {
      setErrorMsg("Selecciona al menos una fotografía (Original, Estudio o Taller) para publicar.");
      return;
    }

    setAplicandoIa(true);
    setErrorMsg(null);
    setMensajeExito(null);

    try {
      const supabase = crearClienteNavegador();
      const subidasIa: Array<{ url: string; etiqueta: string; seleccionada: boolean }> = [];

      for (const item of generadas) {
        const blob = await convertirDataUrlAJpegBlob(item.dataUrl);
        const resUp = await subirArchivoOperativoStorage(
          supabase,
          "entrega-inmediata",
          negNorm,
          blob,
          "jpg",
          "image/jpeg"
        );
        if (!resUp.ok) {
          throw new Error(resUp.error || `No se pudo subir la foto de ${item.modo}`);
        }
        subidasIa.push({
          url: resUp.publicUrl,
          etiqueta: item.modo === "estudio" ? "IA Estudio" : "IA Taller",
          seleccionada: item.seleccionada,
        });
      }

      const fotoOriginalUrl = fotosSubidas[0] ?? null;
      const urlsIaSeleccionadas = subidasIa.filter((x) => x.seleccionada).map((x) => x.url);
      const urlsIaOmitidas = subidasIa.filter((x) => !x.seleccionada).map((x) => x.url);

      // Conservar TODAS las fotos visibles (IA + Original) y marcar seleccionadas/omitidas
      setFotosSubidas((prev) => {
        const combinadas = [...urlsIaSeleccionadas, ...prev, ...urlsIaOmitidas];
        return Array.from(new Set(combinadas));
      });
      setEtiquetasFotoOrigen((prev) => {
        const next = { ...prev };
        if (fotoOriginalUrl && !next[fotoOriginalUrl]) {
          next[fotoOriginalUrl] = "Original";
        }
        for (const s of subidasIa) {
          next[s.url] = s.etiqueta;
        }
        return next;
      });
      setFotosOmitidas((prev) => {
        const next = { ...prev };
        if (fotoOriginalUrl) {
          next[fotoOriginalUrl] = reemplazarOriginalIa;
        }
        for (const s of subidasIa) {
          next[s.url] = !s.seleccionada;
        }
        return next;
      });

      setFotosIa({ estudio: null, taller: null });
      setErroresIa({ estudio: null, taller: null });
      setMensajeExito(
        "Fotos agregadas a tu selección (Original + IA). Puedes marcar/desmarcar cuáles publicar o definir la portada."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudieron guardar las fotos IA");
    } finally {
      setAplicandoIa(false);
    }
  };

  const handlePublicar = async (e: React.FormEvent) => {
    e.preventDefault();

    const precioNum = Number(precio);
    if (!Number.isFinite(precioNum) || precioNum <= 0) {
      setErrorMsg("Ingresa un precio válido en USD para entrega inmediata.");
      return;
    }

    setPublicando(true);
    setErrorMsg(null);
    setMensajeExito(null);

    // Si hay fotos IA generadas y seleccionadas que aún no se aplicaron al listado, subirlas automáticamente
    let urlsParaPublicar = fotosSubidas.filter((u) => !fotosOmitidas[u]);
    const pendientesIa: Array<{ modo: ModoFotoIa; dataUrl: string }> = [];
    if (fotosIa.estudio?.seleccionada) {
      pendientesIa.push({ modo: "estudio", dataUrl: fotosIa.estudio.dataUrl });
    }
    if (fotosIa.taller?.seleccionada) {
      pendientesIa.push({ modo: "taller", dataUrl: fotosIa.taller.dataUrl });
    }

    if (pendientesIa.length > 0) {
      try {
        const supabase = crearClienteNavegador();
        const nuevasUrlsIa: string[] = [];
        for (const item of pendientesIa) {
          const blob = await convertirDataUrlAJpegBlob(item.dataUrl);
          const resUp = await subirArchivoOperativoStorage(
            supabase,
            "entrega-inmediata",
            negNorm,
            blob,
            "jpg",
            "image/jpeg"
          );
          if (!resUp.ok) {
            throw new Error(resUp.error || `No se pudo subir la foto de ${item.modo}`);
          }
          nuevasUrlsIa.push(resUp.publicUrl);
        }
        const baseOriginal = reemplazarOriginalIa
          ? urlsParaPublicar.slice(1)
          : urlsParaPublicar;
        urlsParaPublicar = Array.from(new Set([...nuevasUrlsIa, ...baseOriginal]));
      } catch (err) {
        setPublicando(false);
        setErrorMsg(err instanceof Error ? err.message : "No se pudieron subir las fotos IA seleccionadas.");
        return;
      }
    }

    if (urlsParaPublicar.length === 0) {
      setPublicando(false);
      setErrorMsg("Selecciona al menos una fotografía para publicar el arreglo.");
      return;
    }

    const esEdicion = Boolean(editandoProductoId);
    const nombreFinal =
      nombre.trim() || `Arreglo Listo #${disponiblesActivos.length + historialBajas.length + 1}`;
    const caracteristicasNormalizadas = normalizarCaracteristicasEntregaInmediata(
      caracteristicasTexto
    );
    const res = await publicarEntregaInmediataAction({
      negocio: negNorm,
      productoId: editandoProductoId,
      nombre: nombreFinal,
      precio: precioNum,
      precioComparacion: precioComparacion ? Number(precioComparacion) : null,
      stock: Math.max(1, Number(stock) || 1),
      imagenUrl: urlsParaPublicar[0]!,
      galeriaUrls: urlsParaPublicar,
      descripcion:
        descripcion.trim() ||
        "Arreglo recién elaborado en tienda, disponible para envío inmediato en 1 a 2 horas.",
      categoriaOrigenId,
      categoriaOrigenSlug,
      categoriaOrigenNombre,
      productoOrigenId,
      varianteOrigenId,
      beneficios: caracteristicasNormalizadas,
      usos: usosAutomaticos,
      etiquetas: etiquetasExtra,
    });

    setPublicando(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    limpiarFormularioPublicacion();
    if (res.advertenciaUso) {
      setErrorMsg(res.advertenciaUso);
    }
    const tieneCondolencias = res.usos.includes("condolencias");
    const accionTxt = esEdicion ? "Actualizado" : "Publicado";
    setMensajeExito(
      tieneCondolencias
        ? `${accionTxt} "${nombreFinal}" ($${precioNum.toFixed(2)}) · Uso: Condolencias / Duelo.`
        : `${accionTxt} "${nombreFinal}" ($${precioNum.toFixed(2)}).`
    );
    setVistaActiva("galeria");
    await recargar();
  };

  const handleDarDeBaja = async (
    item: ArregloEntregaInmediata,
    motivo: "VENDIDO_TIENDA" | "DESCARTADO"
  ) => {
    setProcesandoId(item.productoId);
    setErrorMsg(null);
    const res = await descartarEntregaInmediataAction({
      negocio: negNorm,
      productoId: item.productoId,
      motivo,
    });
    setProcesandoId(null);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setMensajeExito(
      motivo === "VENDIDO_TIENDA"
        ? `"${item.nombre}" marcado como vendido y retirado de disponibles.`
        : `"${item.nombre}" retirado de la galería.`
    );
    await recargar();
  };

  const handleEliminarDefinitivo = useCallback((item: ArregloEntregaInmediata) => {
    setItemPendienteEliminar(item);
  }, []);

  const handleReactivarArreglo = useCallback(
    async (item: ArregloEntregaInmediata) => {
      setProcesandoId(item.productoId);
      setErrorMsg(null);
      setMensajeExito(null);
      const res = await reactivarEntregaInmediataAction({
        negocio: negNorm,
        productoId: item.productoId,
        stock: 1,
      });
      setProcesandoId(null);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setMensajeExito(`"${item.nombre}" reactivado y disponible en Entrega Inmediata.`);
      await recargar();
    },
    [negNorm, recargar]
  );

  const ejecutarEliminarDefinitivo = useCallback(async () => {
    if (!itemPendienteEliminar) return;
    const item = itemPendienteEliminar;
    setProcesandoId(item.productoId);
    setErrorMsg(null);
    setMensajeExito(null);

    const res = await eliminarDefinitivoEntregaInmediataAction({
      negocio: negNorm,
      productoId: item.productoId,
    });

    setProcesandoId(null);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setItemPendienteEliminar(null);
    setItems((prev) => prev.filter((x) => x.productoId !== item.productoId));
    setMensajeExito(`"${item.nombre}" eliminado definitivamente del catálogo.`);
    await recargar();
  }, [itemPendienteEliminar, negNorm, recargar]);

  const handleCopiarEnlace = (item: ArregloEntregaInmediata) => {
    const origen = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origen}/producto/${item.slug}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(url);
      setLinkCopiadoId(item.productoId);
      setTimeout(() => setLinkCopiadoId(null), 2200);
    }
  };

  const columnasHistorial = useMemo<ColumnaDataGrid<ArregloEntregaInmediata>[]>(
    () => [
      {
        id: "arreglo",
        encabezado: "Arreglo",
        valor: (x) => `${x.nombre} ${x.sku}`,
        render: (x) => (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {x.imagenUrl && (
              <img
                src={x.imagenUrl}
                alt={x.nombre}
                style={{
                  width: "42px",
                  height: "42px",
                  borderRadius: "8px",
                  objectFit: "cover",
                }}
              />
            )}
            <div>
              <strong style={{ fontSize: "0.84rem", color: "var(--ct-1f1c19, #1F1C19)", display: "block" }}>
                {x.nombre}
              </strong>
              <span style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>{x.sku}</span>
            </div>
          </div>
        ),
      },
      {
        id: "precio",
        encabezado: "Precio USD",
        valor: (x) => x.precio,
        render: (x) => <strong>${Number(x.precio).toFixed(2)}</strong>,
      },
      {
        id: "motivo",
        encabezado: "Salida / Motivo",
        valor: (x) => `${x.motivoBaja || "AGOTADO"} ${x.ordenVentaCodigo || ""}`,
        render: (x) => {
          const esWeb = x.motivoBaja === "VENDIDO_WEB";
          return (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "3px 9px",
                borderRadius: "999px",
                fontSize: "0.74rem",
                fontWeight: 700,
                background: esWeb ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-f4f2ee, #F4F2EE)",
                color: esWeb ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-57524c, #57524C)",
              }}
            >
              {esWeb
                ? `Vendido Web (${x.ordenVentaCodigo || "Orden"})`
                : x.motivoBaja === "VENDIDO_TIENDA"
                  ? "Vendido Tienda"
                  : "Retirado"}
            </span>
          );
        },
      },
      {
        id: "fecha",
        encabezado: "Fecha",
        valor: (x) => new Date(x.actualizadoEn || x.creadoEn).getTime(),
        render: (x) =>
          new Date(x.actualizadoEn || x.creadoEn).toLocaleString("es-EC", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }),
      },
      {
        id: "acciones",
        encabezado: "Acciones",
        valor: () => "",
        render: (x) => {
          const enProceso = procesandoId === x.productoId;
          return (
            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <button
                type="button"
                className="btn-responsive-accion"
                disabled={enProceso}
                onClick={() => void handleReactivarArreglo(x)}
                title={`Reactivar "${x.nombre}" nuevamente para Entrega Inmediata`}
                aria-label="Reactivar"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #CEDDD3",
                  background: "#F2F6F3",
                  color: "#2F4737",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: enProceso ? "wait" : "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <RotateCcw size={13} />
                <span className="btn-texto-responsive">Reactivar</span>
              </button>
              <button
                type="button"
                className="btn-responsive-accion"
                disabled={enProceso}
                onClick={() => handleEliminarDefinitivo(x)}
                title={`Eliminar definitivamente "${x.nombre}" del catálogo`}
                aria-label="Eliminar definitivo"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-e5caca, #E5CACA)",
                  background: "var(--cf-faf2f2, #FAF2F2)",
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: enProceso ? "wait" : "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {enProceso ? (
                  <Loader2 size={13} className="eco-spin" />
                ) : (
                  <Trash2 size={13} />
                )}
                <span className="btn-texto-responsive">
                  {enProceso ? "Eliminando..." : "Eliminar"}
                </span>
              </button>
            </div>
          );
        },
      },
    ],
    [procesandoId, handleReactivarArreglo, handleEliminarDefinitivo]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <BarraVistasPanel<VistaEntregaInmediata>
        ariaLabel="Vistas de entrega inmediata"
        activa={vistaActiva}
        onChange={setVistaActiva}
        opciones={[
          {
            id: "galeria",
            etiqueta: "Galería Activa",
            badge: disponiblesActivos.length,
            icono: <Zap size={15} />,
            descripcion:
              "Arreglos disponibles ahora mismo en la tienda web e historial de entregas vendidas o retiradas.",
          },
          {
            id: "publicar",
            etiqueta: editandoProductoId ? "Editar Arreglo" : "Publicar Arreglo",
            icono: editandoProductoId ? <Pencil size={15} /> : <Plus size={15} />,
            descripcion:
              "Toma o sube una foto real del arreglo listo, copia un producto del catálogo o ajusta precios y características.",
          },
        ]}
      />

      {migracionPendiente && (
        <div
          style={{
            padding: "9px 12px",
            borderRadius: "10px",
            background: "var(--cf-faf6ee, #FAF6EE)",
            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
            color: "var(--ct-745622, #745622)",
            fontSize: "0.78rem",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <AlertTriangle size={15} />
          <span>
            Migración pendiente:{" "}
            <code>20261115000010_herramientas_taller_inventario_inmediata_y_entregas_iess.sql</code>
          </span>
        </div>
      )}

      {/* FORMULARIO RÁPIDO DE PUBLICACIÓN */}
      {vistaActiva === "publicar" && (
      <form
        onSubmit={(e) => void handlePublicar(e)}
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          borderRadius: "14px",
          padding: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {errorMsg && (
          <div
            role="alert"
            style={{
              padding: "8px 11px",
              borderRadius: "9px",
              background: "var(--cf-faf2f2, #FAF2F2)",
              border: "1px solid var(--cb-e5caca, #E5CACA)",
              color: "var(--ct-8a2e2e, #8A2E2E)",
              fontSize: "0.79rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <span style={{ flex: 1, minWidth: 0 }}>{errorMsg}</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              {endpointEstudioIa &&
                /\/panel\/aria|Estudio IA|OPENROUTER_API_KEY|GEMINI_API_KEY/i.test(errorMsg) && (
                  <a
                    href="/panel/aria#estudio-ia"
                    title="Abrir Configuración → Agente ARIA → Estudio IA"
                    aria-label="Configurar IA"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "4px 9px",
                      borderRadius: "7px",
                      border: "1px solid #8A2E2E",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-8a2e2e, #8A2E2E)",
                      fontSize: "0.73rem",
                      fontWeight: 700,
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <ExternalLink size={12} />
                    <span>Configurar IA</span>
                  </a>
                )}
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                title="Cerrar aviso"
                aria-label="Cerrar aviso"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "24px",
                  height: "24px",
                  borderRadius: "6px",
                  border: "none",
                  background: "transparent",
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {mensajeExito && (
          <div
            role="status"
            style={{
              padding: "8px 11px",
              borderRadius: "9px",
              background: "var(--cf-f2f6f3, #F2F6F3)",
              border: "1px solid var(--cb-ceddd3, #CEDDD3)",
              color: "var(--ct-2b4a36, #2B4A36)",
              fontSize: "0.79rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
              <span>{mensajeExito}</span>
            </div>
            <button
              type="button"
              onClick={() => setMensajeExito(null)}
              title="Cerrar mensaje"
              aria-label="Cerrar mensaje"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "24px",
                height: "24px",
                borderRadius: "6px",
                border: "none",
                background: "transparent",
                color: "var(--ct-2b4a36, #2B4A36)",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {editandoProductoId && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              flexWrap: "wrap",
              padding: "8px 11px",
              borderRadius: "9px",
              background: "var(--cf-faf6ee, #FAF6EE)",
              border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
              <Pencil size={14} color="#8F6A2E" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Editando arreglo publicado{nombre.trim() ? `: ${nombre.trim()}` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                limpiarFormularioPublicacion();
                setVistaActiva("galeria");
              }}
              title="Cancelar edición y volver a la galería"
              aria-label="Cancelar edición"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "5px 10px",
                borderRadius: "7px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-57524c, #57524C)",
                fontSize: "0.74rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <X size={13} />
              <span>Cancelar</span>
            </button>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "10px",
            alignItems: "start",
          }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "var(--ct-57524c, #57524C)",
                marginBottom: "4px",
              }}
            >
              Fotografía *
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <label
                title="Tomar foto con cámara"
                aria-label="Cámara"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  minHeight: "38px",
                  padding: "8px 11px",
                  borderRadius: "9px",
                  background: "#221E1B",
                  color: "#FAF8F5",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: subiendoImagen ? "wait" : "pointer",
                }}
              >
                {subiendoImagen ? <Loader2 size={14} className="eco-spin" /> : <Camera size={14} />}
                <span>Cámara</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleSubirFoto(e)}
                  disabled={subiendoImagen}
                  style={{ display: "none" }}
                />
              </label>

              <label
                title="Subir imagen desde galería"
                aria-label="Galería"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  minHeight: "38px",
                  padding: "8px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: subiendoImagen ? "wait" : "pointer",
                }}
              >
                <Upload size={14} />
                <span>Galería</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => void handleSubirFoto(e)}
                  disabled={subiendoImagen}
                  style={{ display: "none" }}
                />
              </label>
            </div>
          </div>

          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
                marginBottom: "4px",
              }}
            >
              <label
                htmlFor="entrega-inmediata-nombre"
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                }}
              >
                Producto
              </label>
              {asignaCondolencias && (
                <span
                  title="Se asignará automáticamente al uso Condolencias / Duelo"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "1px 7px",
                    borderRadius: "999px",
                    background: "var(--cf-f4f2ee, #F4F2EE)",
                    border: "1px solid var(--cb-ddd8ce, #DDD8CE)",
                    color: "var(--ct-3a3530, #3A3530)",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    lineHeight: 1.4,
                    whiteSpace: "nowrap",
                  }}
                >
                  Condolencias / Duelo
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <SelectConBuscador
                value={presetSeleccionado}
                onChange={(e) => handleCambiarPreset(e.target.value)}
                ordenarAlfabeticamente={false}
                placeholderBusqueda="Buscar producto del catálogo, tamaño o atajo..."
                tituloModal="Copiar del catálogo o elegir atajo"
                aria-label="Buscar o copiar producto del catálogo"
                style={{
                  width: "100%",
                  minHeight: "38px",
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                }}
              >
                <option value="">
                  {cargandoCatalogoBase
                    ? "Cargando catálogo..."
                    : "Buscar producto del catálogo o atajo..."}
                </option>
                {opcionesCopiaCatalogo.length > 0 && (
                  <optgroup label="Catálogo existente (copia temporal)">
                    {opcionesCopiaCatalogo.map((op) => (
                      <option key={op.clave} value={op.clave}>
                        {op.etiquetaSelector}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Atajos rápidos">
                  {PRESETS_ENTREGA_INMEDIATA.map((preset) => (
                    <option key={preset.clave} value={preset.clave}>
                      {preset.etiqueta}
                    </option>
                  ))}
                  <option value={CLAVE_PRESET_ENTREGA_OTROS}>Otros</option>
                </optgroup>
              </SelectConBuscador>

              <input
                ref={nombreInputRef}
                id="entrega-inmediata-nombre"
                type="text"
                value={nombre}
                onChange={(e) => handleCambiarNombre(e.target.value)}
                placeholder="Nombre del producto (editable)"
                style={{
                  width: "100%",
                  minHeight: "38px",
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.84rem",
                }}
              />

              {productoOrigenId && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "6px",
                    padding: "4px 8px",
                    borderRadius: "7px",
                    background: "var(--cf-f2f6f3, #F2F6F3)",
                    border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                    color: "var(--ct-2b4a36, #2B4A36)",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                  }}
                >
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    Copia temporal de {productoOrigenEtiqueta || "catálogo"} · Independiente
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProductoOrigenId(null);
                      setVarianteOrigenId(null);
                      setProductoOrigenEtiqueta(null);
                    }}
                    title="Desvincular referencia del catálogo original"
                    aria-label="Desvincular copia"
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "var(--ct-2b4a36, #2B4A36)",
                      cursor: "pointer",
                      display: "inline-flex",
                      padding: "2px",
                      flexShrink: 0,
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 72px", gap: "8px" }}>
            <div>
              <label
                htmlFor="entrega-inmediata-precio"
                style={{
                  display: "block",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                  marginBottom: "4px",
                }}
              >
                Precio ($) *
              </label>
              <input
                id="entrega-inmediata-precio"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                required
                value={precio}
                onChange={(e) => handleCambiarPrecio(e.target.value)}
                placeholder="45"
                style={{
                  width: "100%",
                  minHeight: "38px",
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="entrega-inmediata-antes"
                style={{
                  display: "block",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "var(--ct-57524c, #57524C)",
                  marginBottom: "4px",
                }}
              >
                Antes ($)
              </label>
              <input
                id="entrega-inmediata-antes"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={precioComparacion}
                onChange={(e) => setPrecioComparacion(e.target.value)}
                placeholder="55"
                style={{
                  width: "100%",
                  minHeight: "38px",
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  fontSize: "0.84rem",
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="entrega-inmediata-stock"
                style={{
                  display: "block",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "var(--ct-57524c, #57524C)",
                  marginBottom: "4px",
                }}
              >
                Cant.
              </label>
              <input
                id="entrega-inmediata-stock"
                type="number"
                inputMode="numeric"
                min="1"
                max="50"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                style={{
                  width: "100%",
                  minHeight: "38px",
                  padding: "8px 8px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.84rem",
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </div>
          </div>
          {((Number(precio) || 0) > 1 || (Number(precioComparacion) || 0) > 1) && (() => {
            const pNum = Number(precio) || 0;
            const aNum = Number(precioComparacion) || 0;
            const pctDescuento =
              aNum > pNum && pNum > 0 ? Math.round(((aNum - pNum) / aNum) * 100) : 0;
            return (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "5px",
                }}
              >
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--ct-847d74, #847D74)" }}>
                  Rebaja rápida:
                </span>
                {(
                  [
                    { label: "-$5", tipo: "monto" as const, valor: 5 },
                    { label: "-$10", tipo: "monto" as const, valor: 10 },
                    { label: "-10%", tipo: "porcentaje" as const, valor: 10 },
                    { label: "-20%", tipo: "porcentaje" as const, valor: 20 },
                  ] as const
                ).map((rb) => (
                  <button
                    key={rb.label}
                    type="button"
                    onClick={() => handleAplicarRebajaRapida(rb.tipo, rb.valor)}
                    title={`Aplicar rebaja ${rb.label} conservando precio normal en Antes ($)`}
                    aria-label={`Rebajar ${rb.label}`}
                    style={{
                      padding: "3px 8px",
                      borderRadius: "7px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                      color: "var(--ct-1f1c19, #1F1C19)",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {rb.label}
                  </button>
                ))}
                {pctDescuento > 0 && (
                  <span
                    style={{
                      marginLeft: "auto",
                      padding: "2px 7px",
                      borderRadius: "999px",
                      background: "#BE123C",
                      color: "#FFFFFF",
                      fontSize: "0.68rem",
                      fontWeight: 800,
                    }}
                  >
                    -{pctDescuento}% OFF
                  </span>
                )}
              </div>
            );
          })()}
          </div>
        </div>

        {/* Categoría copiada (opcional) y Características / ¿Qué incluye? */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "10px",
            alignItems: "start",
          }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.74rem",
                fontWeight: 700,
                color: "var(--ct-57524c, #57524C)",
                marginBottom: "4px",
              }}
            >
              Categoría adicional (opcional)
            </label>
            <SelectConBuscador
              value={categoriaOrigenId || ""}
              onChange={(e) => handleCambiarCategoriaOrigen(e.target.value)}
              ordenarAlfabeticamente={false}
              placeholderBusqueda="Buscar categoría..."
              tituloModal="Categoría adicional"
              aria-label="Categoría adicional"
              style={{
                width: "100%",
                minHeight: "36px",
                padding: "7px 10px",
                borderRadius: "9px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.81rem",
                fontWeight: 600,
              }}
            >
              <option value="">Solo Entrega Inmediata</option>
              {categoriasDisponiblesCopia.map((cat) => (
                <option key={cat.ctg_id} value={cat.ctg_id}>
                  {cat.ctg_nombre}
                </option>
              ))}
            </SelectConBuscador>
          </div>

          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
                marginBottom: "4px",
              }}
            >
              <span style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                Características / ¿Qué incluye?
              </span>
              <button
                type="button"
                onClick={() => setMostrarCaracteristicas((prev) => !prev)}
                title="Mostrar u ocultar características copiadas"
                aria-label="Características"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 8px",
                  borderRadius: "7px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Tag size={12} color="#8F6A2E" />
                <span>
                  {(() => {
                    const n = normalizarCaracteristicasEntregaInmediata(caracteristicasTexto).length;
                    return n > 0 ? `Características (${n})` : "Agregar";
                  })()}
                </span>
                {mostrarCaracteristicas ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>
            {mostrarCaracteristicas && (
              <textarea
                value={caracteristicasTexto}
                onChange={(e) => setCaracteristicasTexto(e.target.value)}
                rows={4}
                placeholder={"Una característica por línea...\nEj. Aprox. 60 rosas\nTrípode/Pedestal de madera"}
                aria-label="Características del arreglo"
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.78rem",
                  lineHeight: 1.4,
                  resize: "vertical",
                  boxSizing: "border-box",
                }}
              />
            )}
          </div>
        </div>

        {fotosSubidas.length > 0 && (() => {
          const fotosSeleccionadasLista = fotosSubidas.filter((u) => !fotosOmitidas[u]);
          const urlPortadaActiva = fotosSeleccionadasLista[0] ?? null;
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                  fontSize: "0.75rem",
                  color: "var(--ct-57524c, #57524C)",
                  fontWeight: 600,
                }}
              >
                <span>
                  Imágenes cargadas ({fotosSubidas.length}) ·{" "}
                  <strong style={{ color: "#2F4737" }}>
                    Seleccionadas para publicar: {fotosSeleccionadasLista.length}
                  </strong>
                </span>
                <span style={{ fontSize: "0.7rem", color: "var(--ct-847d74, #847D74)" }}>
                  Marca las fotos que deseas incluir y elige cuál será la portada.
                </span>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "flex-start" }}>
                {fotosSubidas.map((url, idx) => {
                  const incluida = !fotosOmitidas[url];
                  const esPortada = urlPortadaActiva === url;
                  const etiquetaOrigen = etiquetasFotoOrigen[url] || (idx === 0 ? "Original" : `Foto ${idx + 1}`);
                  return (
                    <div
                      key={url}
                      style={{
                        position: "relative",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "5px",
                        padding: "6px",
                        borderRadius: "11px",
                        border: esPortada
                          ? "2px solid #2F4737"
                          : incluida
                            ? "1.5px solid #86EFAC"
                            : "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                        background: incluida ? "#FFFFFF" : "var(--cf-f8f7f4, #F8F7F4)",
                        opacity: incluida ? 1 : 0.62,
                        width: "106px",
                      }}
                    >
                      <div style={{ position: "relative", width: "92px", height: "92px" }}>
                        <img
                          src={url}
                          alt={`Vista previa ${idx + 1}`}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            borderRadius: "8px",
                            display: "block",
                          }}
                        />
                        <span
                          style={{
                            position: "absolute",
                            top: "4px",
                            left: "4px",
                            padding: "2px 6px",
                            borderRadius: "999px",
                            background: etiquetaOrigen.startsWith("IA")
                              ? "rgba(47, 71, 55, 0.92)"
                              : "rgba(31, 28, 25, 0.78)",
                            color: "#FFFFFF",
                            fontSize: "0.59rem",
                            fontWeight: 700,
                          }}
                        >
                          {etiquetaOrigen}
                        </span>
                        {esPortada && (
                          <span
                            style={{
                              position: "absolute",
                              bottom: "4px",
                              left: "4px",
                              padding: "2px 6px",
                              borderRadius: "999px",
                              background: "#2F4737",
                              color: "#FFFFFF",
                              fontSize: "0.59rem",
                              fontWeight: 800,
                            }}
                          >
                            ★ Portada
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleQuitarFotoSubida(url)}
                          title="Eliminar foto definitivamente"
                          aria-label="Quitar foto"
                          style={{
                            position: "absolute",
                            top: "-7px",
                            right: "-7px",
                            width: "21px",
                            height: "21px",
                            borderRadius: "50%",
                            border: "none",
                            background: "#8A2E2E",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                          }}
                        >
                          <X size={11} />
                        </button>
                      </div>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "0.69rem",
                          fontWeight: 700,
                          color: incluida ? "#166534" : "#78716C",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={incluida}
                          onChange={() => handleAlternarSeleccionFotoSubida(url)}
                          style={{ accentColor: "#2F4737", width: "13px", height: "13px" }}
                        />
                        <span>{incluida ? "Publicar" : "Omitida"}</span>
                      </label>

                      {!esPortada && fotosSubidas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDefinirPortada(url)}
                          title="Usar esta fotografía como portada principal"
                          aria-label="Portada"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            padding: "2px 7px",
                            borderRadius: "7px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "var(--cf-f8f7f4, #F8F7F4)",
                            color: "var(--ct-57524c, #57524C)",
                            fontSize: "0.65rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <Star size={10} />
                          <span>Portada</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* PANEL ESTUDIO IA (ESTUDIO + TALLER) — SOLO CUANDO endpointEstudioIa ESTÁ CONFIGURADO */}
        {endpointEstudioIa && fotosSubidas.length > 0 && (
          <div
            style={{
              background: "var(--cf-faf6ee, #FAF6EE)",
              border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
              borderRadius: "12px",
              padding: "11px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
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
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "7px",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                    color: "var(--ct-8f6a2e, #8F6A2E)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Sparkles size={14} />
                </div>
                <strong style={{ fontSize: "0.82rem", color: "var(--ct-1f1c19, #1F1C19)" }}>Estudio IA</strong>
              </div>

              <button
                type="button"
                disabled={generandoIa.estudio || generandoIa.taller || aplicandoIa}
                onClick={() => void handleGenerarFotosIa(["estudio", "taller"])}
                title="Generar fotos de Estudio y Taller con IA"
                aria-label="Generar IA"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 14px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#8F6A2E",
                  color: "#FFFFFF",
                  fontSize: "0.81rem",
                  fontWeight: 700,
                  cursor:
                    generandoIa.estudio || generandoIa.taller || aplicandoIa
                      ? "wait"
                      : "pointer",
                  opacity: generandoIa.estudio || generandoIa.taller || aplicandoIa ? 0.72 : 1,
                }}
              >
                {generandoIa.estudio || generandoIa.taller ? (
                  <Loader2 size={14} className="eco-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>
                  {generandoIa.estudio || generandoIa.taller ? "Generando..." : "Generar IA"}
                </span>
              </button>
            </div>

            {/* Controles compactos de configuración del arreglo */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                }}
              >
                <span>Soporte</span>
                <select
                  value={tipoSoporteIa}
                  onChange={(e) =>
                    setTipoSoporteIa(e.target.value as "mesa" | "piso" | "pedestal")
                  }
                  disabled={generandoIa.estudio || generandoIa.taller}
                  aria-label="Tipo de soporte del arreglo"
                  style={{
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-1f1c19, #1F1C19)",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                  }}
                >
                  <option value="mesa">Mesa</option>
                  <option value="piso">Piso (Trípode)</option>
                  <option value="pedestal">Pedestal</option>
                </select>
              </label>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                }}
              >
                <span>Geometría</span>
                <select
                  value={geometriaIa}
                  onChange={(e) =>
                    setGeometriaIa(e.target.value as "auto" | "con_frente" | "recto")
                  }
                  disabled={generandoIa.estudio || generandoIa.taller}
                  aria-label="Geometría de copa del arreglo"
                  style={{
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-1f1c19, #1F1C19)",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                  }}
                >
                  <option value="auto">Auto</option>
                  <option value="con_frente">Con frente</option>
                  <option value="recto">Recto 360°</option>
                </select>
              </label>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={coreanoIa}
                  onChange={(e) => setCoreanoIa(e.target.checked)}
                  disabled={generandoIa.estudio || generandoIa.taller}
                  style={{ accentColor: "var(--ct-2f4737, #2F4737)", width: "15px", height: "15px" }}
                />
                <span>Estilo coreano</span>
              </label>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={incluirTarjetaIa}
                  onChange={(e) => setIncluirTarjetaIa(e.target.checked)}
                  disabled={generandoIa.estudio || generandoIa.taller}
                  style={{ accentColor: "var(--ct-2f4737, #2F4737)", width: "15px", height: "15px" }}
                />
                <span>Tarjeta Tinkay</span>
              </label>
            </div>

            {/* Previsualización comparativa: Original + IA Estudio + IA Taller */}
            {(generandoIa.estudio ||
              generandoIa.taller ||
              fotosIa.estudio ||
              fotosIa.taller ||
              erroresIa.estudio ||
              erroresIa.taller) && (
              <>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
                    gap: "12px",
                  }}
                >
                  {fotosSubidas[0] && (
                    <div
                      style={{
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: !reemplazarOriginalIa
                          ? "2px solid #2F4737"
                          : "1px solid var(--cb-e6e2da, #E6E2DA)",
                        borderRadius: "12px",
                        padding: "10px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        opacity: !reemplazarOriginalIa ? 1 : 0.72,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "6px",
                        }}
                      >
                        <strong style={{ fontSize: "0.82rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                          📷 Foto Original
                        </strong>
                        <span
                          style={{
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "999px",
                            background: !reemplazarOriginalIa
                              ? "var(--cf-f2f6f3, #F2F6F3)"
                              : "var(--cf-f4f2ee, #F4F2EE)",
                            color: !reemplazarOriginalIa
                              ? "var(--ct-2b4a36, #2B4A36)"
                              : "var(--ct-57524c, #57524C)",
                            border: !reemplazarOriginalIa
                              ? "1px solid var(--cb-ceddd3, #CEDDD3)"
                              : "1px solid var(--cb-e6e2da, #E6E2DA)",
                          }}
                        >
                          {!reemplazarOriginalIa ? "Incluida" : "Omitida"}
                        </span>
                      </div>

                      <div
                        style={{
                          position: "relative",
                          width: "100%",
                          aspectRatio: "3 / 4",
                          borderRadius: "9px",
                          overflow: "hidden",
                          background: "var(--cf-f4f2ee, #F4F2EE)",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        }}
                      >
                        <img
                          src={fotosSubidas[0]}
                          alt="Fotografía original cargada"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setReemplazarOriginalIa((v) => !v)}
                        disabled={aplicandoIa}
                        title={
                          !reemplazarOriginalIa
                            ? "Omitir foto original al publicar"
                            : "Incluir foto original al publicar"
                        }
                        aria-label={!reemplazarOriginalIa ? "Incluida" : "Incluir"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          padding: "7px 10px",
                          borderRadius: "8px",
                          border: !reemplazarOriginalIa
                            ? "1px solid #2F4737"
                            : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: !reemplazarOriginalIa ? "#2F4737" : "#FFFFFF",
                          color: !reemplazarOriginalIa ? "#FFFFFF" : "var(--ct-1f1c19, #1F1C19)",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Check size={13} />
                        <span>{!reemplazarOriginalIa ? "Incluida" : "Incluir"}</span>
                      </button>
                    </div>
                  )}
                  {(
                    [
                      {
                        modo: "estudio" as const,
                        titulo: "✨ IA · Estudio",
                      },
                      {
                        modo: "taller" as const,
                        titulo: "✨ IA · Taller",
                      },
                    ] as const
                  ).map(({ modo, titulo }) => {
                    const resultado = fotosIa[modo];
                    const cargandoModo = generandoIa[modo];
                    const errorModo = erroresIa[modo];
                    const seleccionada = Boolean(resultado?.seleccionada);

                    return (
                      <div
                        key={modo}
                        style={{
                          background: "var(--cf-ffffff, #FFFFFF)",
                          border: seleccionada
                            ? "2px solid #2F4737"
                            : errorModo
                              ? "1px solid var(--cb-e5caca, #E5CACA)"
                              : "1px solid var(--cb-e6e2da, #E6E2DA)",
                          borderRadius: "12px",
                          padding: "10px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "6px",
                          }}
                        >
                          <strong style={{ fontSize: "0.82rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                            {titulo}
                          </strong>
                          {cargandoModo ? (
                            <span
                              style={{
                                fontSize: "0.68rem",
                                fontWeight: 700,
                                padding: "2px 8px",
                                borderRadius: "999px",
                                background: "var(--cf-faf6ee, #FAF6EE)",
                                color: "var(--ct-8f6a2e, #8F6A2E)",
                                border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                              }}
                            >
                              Generando
                            </span>
                          ) : resultado ? (
                            <span
                              style={{
                                fontSize: "0.68rem",
                                fontWeight: 700,
                                padding: "2px 8px",
                                borderRadius: "999px",
                                background: seleccionada ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-f4f2ee, #F4F2EE)",
                                color: seleccionada ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-57524c, #57524C)",
                                border: seleccionada
                                  ? "1px solid var(--cb-ceddd3, #CEDDD3)"
                                  : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              }}
                            >
                              {seleccionada ? "Incluida" : "Omitida"}
                            </span>
                          ) : null}
                        </div>

                        <div
                          style={{
                            position: "relative",
                            width: "100%",
                            aspectRatio: "3 / 4",
                            borderRadius: "9px",
                            overflow: "hidden",
                            background: "var(--cf-f4f2ee, #F4F2EE)",
                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {resultado ? (
                            <>
                              <img
                                src={resultado.dataUrl}
                                alt={`Foto IA ${titulo}`}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "cover",
                                  opacity: seleccionada ? 1 : 0.45,
                                  transition: "opacity 0.15s ease",
                                }}
                              />
                              {cargandoModo && (
                                <div
                                  style={{
                                    position: "absolute",
                                    inset: 0,
                                    background: "var(--cf-f8f7f4-a780, rgba(248, 247, 244, 0.78))",
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "8px",
                                    color: "var(--ct-8f6a2e, #8F6A2E)",
                                    fontSize: "0.78rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  <Loader2 size={22} className="eco-spin" />
                                  <span>Regenerando {titulo}...</span>
                                </div>
                              )}
                            </>
                          ) : cargandoModo ? (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "8px",
                                padding: "16px",
                                textAlign: "center",
                                color: "var(--ct-8f6a2e, #8F6A2E)",
                              }}
                            >
                              <Loader2 size={24} className="eco-spin" />
                              <span style={{ fontSize: "0.78rem", fontWeight: 700 }}>
                                Creando foto {titulo}...
                              </span>
                              <span style={{ fontSize: "0.7rem", color: "var(--ct-847d74, #847D74)" }}>
                                Tomará ~15 a 30 segundos
                              </span>
                            </div>
                          ) : errorModo ? (
                            <div
                              style={{
                                padding: "14px",
                                textAlign: "center",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "8px",
                                color: "var(--ct-8a2e2e, #8A2E2E)",
                              }}
                            >
                              <AlertTriangle size={20} />
                              <span style={{ fontSize: "0.75rem", lineHeight: 1.4 }}>
                                {errorModo}
                              </span>
                            </div>
                          ) : (
                            <span style={{ fontSize: "0.75rem", color: "var(--ct-847d74, #847D74)" }}>
                              Sin generar aún
                            </span>
                          )}
                        </div>

                        {errorModo && resultado && (
                          <div
                            style={{
                              padding: "6px 8px",
                              borderRadius: "7px",
                              background: "var(--cf-faf2f2, #FAF2F2)",
                              border: "1px solid var(--cb-e5caca, #E5CACA)",
                              color: "var(--ct-8a2e2e, #8A2E2E)",
                              fontSize: "0.71rem",
                            }}
                          >
                            {errorModo}
                          </div>
                        )}

                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          {resultado && (
                            <button
                              type="button"
                              className="btn-responsive-accion"
                              onClick={() => handleToggleSeleccionIa(modo)}
                              disabled={cargandoModo || aplicandoIa}
                              title={
                                seleccionada
                                  ? `Quitar foto de ${titulo} de la publicación`
                                  : `Incluir foto de ${titulo} en la publicación`
                              }
                              aria-label={seleccionada ? "Quitar" : "Incluir"}
                              style={{
                                flex: 1,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "5px",
                                padding: "7px 9px",
                                borderRadius: "8px",
                                border: seleccionada
                                  ? "1px solid var(--cb-e5caca, #E5CACA)"
                                  : "1px solid var(--cb-ceddd3, #CEDDD3)",
                                background: seleccionada ? "var(--cf-faf2f2, #FAF2F2)" : "var(--cf-f2f6f3, #F2F6F3)",
                                color: seleccionada ? "var(--ct-8a2e2e, #8A2E2E)" : "var(--ct-2b4a36, #2B4A36)",
                                fontSize: "0.75rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {seleccionada ? <Trash2 size={13} /> : <Check size={13} />}
                              <span className="btn-texto-responsive">
                                {seleccionada ? "Quitar" : "Incluir"}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn-responsive-accion"
                            onClick={() => void handleGenerarFotosIa([modo])}
                            disabled={cargandoModo || aplicandoIa}
                            title={`Regenerar únicamente la foto de ${titulo}`}
                            aria-label="Regenerar"
                            style={{
                              flex: resultado ? undefined : 1,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: "5px",
                              padding: "7px 9px",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: "var(--cf-f8f7f4, #F8F7F4)",
                              color: "var(--ct-1f1c19, #1F1C19)",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              cursor: cargandoModo ? "wait" : "pointer",
                            }}
                          >
                            {cargandoModo ? (
                              <Loader2 size={13} className="eco-spin" />
                            ) : (
                              <RefreshCw size={13} />
                            )}
                            <span className="btn-texto-responsive">Regenerar</span>
                          </button>

                          {resultado && (
                            <button
                              type="button"
                              className="btn-responsive-accion"
                              onClick={() => void handleDescargarFotoIa(modo)}
                              disabled={cargandoModo}
                              title={`Descargar imagen de ${titulo} en formato JPG`}
                              aria-label="Descargar"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "5px",
                                padding: "7px 9px",
                                borderRadius: "8px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-57524c, #57524C)",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              <Download size={13} />
                              <span className="btn-texto-responsive">Descargar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Barra de confirmación para aplicar las fotos seleccionadas al formulario */}
                {(fotosIa.estudio || fotosIa.taller) && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      flexWrap: "wrap",
                      paddingTop: "8px",
                      borderTop: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.76rem",
                        color: "var(--ct-57524c, #57524C)",
                        fontWeight: 600,
                      }}
                    >
                      Elige arriba entre <strong>Original</strong>, <strong>IA Estudio</strong> y{" "}
                      <strong>IA Taller</strong> cuáles incluir al publicar.
                    </span>

                    <button
                      type="button"
                      onClick={() => void handleAplicarFotosIa()}
                      disabled={
                        aplicandoIa ||
                        generandoIa.estudio ||
                        generandoIa.taller ||
                        (reemplazarOriginalIa &&
                          !fotosIa.estudio?.seleccionada &&
                          !fotosIa.taller?.seleccionada)
                      }
                      title="Guardar fotos generadas y aplicar tu selección al formulario"
                      aria-label="Aplicar Selección"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 16px",
                        borderRadius: "9px",
                        border: "none",
                        background: "#2F4737",
                        color: "#FFFFFF",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        cursor: aplicandoIa ? "wait" : "pointer",
                        opacity:
                          aplicandoIa ||
                          generandoIa.estudio ||
                          generandoIa.taller ||
                          (reemplazarOriginalIa &&
                            !fotosIa.estudio?.seleccionada &&
                            !fotosIa.taller?.seleccionada)
                            ? 0.6
                            : 1,
                      }}
                    >
                      {aplicandoIa ? (
                        <Loader2 size={14} className="eco-spin" />
                      ) : (
                        <CheckCircle2 size={14} />
                      )}
                      <span>{aplicandoIa ? "Aplicando..." : "Aplicar Selección"}</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
          }}
        >
          <input
            type="text"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Detalle corto (opcional)"
            style={{
              flex: "1 1 200px",
              minHeight: "38px",
              padding: "8px 10px",
              borderRadius: "9px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              fontSize: "0.84rem",
            }}
          />

          <button
            type="submit"
            disabled={publicando || subiendoImagen || aplicandoIa}
            title={
              editandoProductoId
                ? "Guardar cambios del arreglo de entrega inmediata"
                : "Publicar arreglo disponible para entrega inmediata"
            }
            aria-label={editandoProductoId ? "Guardar Cambios" : "Publicar Ahora"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              minHeight: "38px",
              padding: "9px 16px",
              borderRadius: "9px",
              border: "none",
              background: "#2F4737",
              color: "#FFFFFF",
              fontSize: "0.84rem",
              fontWeight: 700,
              cursor: publicando ? "wait" : "pointer",
            }}
          >
            {publicando ? (
              <Loader2 size={15} className="eco-spin" />
            ) : editandoProductoId ? (
              <Check size={15} />
            ) : (
              <Plus size={15} />
            )}
            <span>
              {publicando
                ? editandoProductoId
                  ? "Guardando..."
                  : "Publicando..."
                : editandoProductoId
                ? "Guardar Cambios"
                : "Publicar Ahora"}
            </span>
          </button>
        </div>
      </form>
      )}

      {/* GRILLA EN VIVO DE DISPONIBLES ACTUALES */}
      {vistaActiva === "galeria" && (
      <>
      <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          borderRadius: "14px",
          padding: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <h3
            style={{
              margin: 0,
              fontSize: "0.9rem",
              fontWeight: 700,
              color: "var(--ct-1f1c19, #1F1C19)",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Zap size={15} color="#8F6A2E" />
            <span>Disponibles ({disponiblesActivos.length})</span>
          </h3>
          <button
            type="button"
            onClick={() => {
              limpiarFormularioPublicacion();
              setVistaActiva("publicar");
            }}
            title="Publicar un nuevo arreglo para entrega inmediata"
            aria-label="Publicar Arreglo"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "6px 12px",
              borderRadius: "8px",
              border: "none",
              background: "#2F4737",
              color: "#FFFFFF",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Plus size={14} />
            <span>Publicar</span>
          </button>
        </div>

        {disponiblesActivos.length === 0 ? (
          <div
            style={{
              padding: "16px 12px",
              textAlign: "center",
              color: "var(--ct-847d74, #847D74)",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              borderRadius: "10px",
              border: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
              fontSize: "0.82rem",
            }}
          >
            Sin arreglos disponibles.
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(245px, 1fr))",
              gap: "12px",
            }}
          >
            {disponiblesActivos.map((item) => {
              const enProceso = procesandoId === item.productoId;
              const copiado = linkCopiadoId === item.productoId;
              const esCondolenciasItem =
                item.usos?.includes("condolencias") ||
                inferirUsosEntregaInmediata(item.nombre).includes("condolencias");

              const pctDescuentoCard =
                item.precioComparacion && item.precioComparacion > item.precio && item.precio > 0
                  ? Math.round(((item.precioComparacion - item.precio) / item.precioComparacion) * 100)
                  : 0;
              const beneficiosCard = Array.isArray(item.beneficios) ? item.beneficios : [];
              const fotosCard = Array.from(
                new Set(
                  [item.imagenUrl, ...(item.galeriaUrls || [])]
                    .map((u) => String(u || "").trim())
                    .filter(Boolean)
                )
              );
              const idxFotoCard = Math.min(
                Math.max(0, fotoActivaCard[item.productoId] ?? 0),
                Math.max(0, fotosCard.length - 1)
              );
              const fotoVisibleCard = fotosCard[idxFotoCard] || item.imagenUrl;

              return (
                <div
                  key={item.productoId}
                  style={{
                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    borderRadius: "12px",
                    overflow: "hidden",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div style={{ position: "relative", height: "196px", background: "var(--cf-f4f2ee, #F4F2EE)" }}>
                    <img
                      src={fotoVisibleCard}
                      alt={`${item.nombre} (${idxFotoCard + 1}/${Math.max(1, fotosCard.length)})`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <span
                      style={{
                        position: "absolute",
                        top: "8px",
                        left: "8px",
                        padding: "3px 8px",
                        borderRadius: "999px",
                        background: "rgba(31, 28, 25, 0.84)",
                        color: "#E5D7BC",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <Zap size={11} />
                      <span>
                        {item.tiempoEntregaTexto} · {item.stockDisponible}
                      </span>
                    </span>
                    {pctDescuentoCard > 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: "8px",
                          right: "8px",
                          padding: "3px 8px",
                          borderRadius: "999px",
                          background: "#BE123C",
                          color: "#FFFFFF",
                          fontSize: "0.68rem",
                          fontWeight: 800,
                        }}
                      >
                        -{pctDescuentoCard}% OFF
                      </span>
                    )}

                    {fotosCard.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setFotoActivaCard((prev) => ({
                              ...prev,
                              [item.productoId]:
                                (idxFotoCard - 1 + fotosCard.length) % fotosCard.length,
                            }))
                          }
                          title="Foto anterior"
                          aria-label="Foto anterior"
                          style={{
                            position: "absolute",
                            left: "6px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            width: "26px",
                            height: "26px",
                            borderRadius: "999px",
                            border: "none",
                            background: "rgba(31, 28, 25, 0.72)",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                          }}
                        >
                          <ChevronLeft size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFotoActivaCard((prev) => ({
                              ...prev,
                              [item.productoId]: (idxFotoCard + 1) % fotosCard.length,
                            }))
                          }
                          title="Siguiente foto"
                          aria-label="Siguiente foto"
                          style={{
                            position: "absolute",
                            right: "6px",
                            top: "50%",
                            transform: "translateY(-50%)",
                            width: "26px",
                            height: "26px",
                            borderRadius: "999px",
                            border: "none",
                            background: "rgba(31, 28, 25, 0.72)",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                          }}
                        >
                          <ChevronRight size={15} />
                        </button>
                        <span
                          style={{
                            position: "absolute",
                            bottom: "7px",
                            right: "8px",
                            padding: "2px 7px",
                            borderRadius: "999px",
                            background: "rgba(31, 28, 25, 0.78)",
                            color: "#FFFFFF",
                            fontSize: "0.66rem",
                            fontWeight: 700,
                          }}
                        >
                          {idxFotoCard + 1} / {fotosCard.length}
                        </span>
                      </>
                    )}
                  </div>

                  {fotosCard.length > 1 && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "6px 10px 2px",
                        overflowX: "auto",
                        background: "var(--cf-faf8f4, #FAF8F4)",
                        borderBottom: "1px solid var(--cb-efebe3, #EFEBE3)",
                      }}
                    >
                      {fotosCard.map((uThumb, iThumb) => {
                        const activaThumb = iThumb === idxFotoCard;
                        return (
                          <button
                            key={uThumb}
                            type="button"
                            onClick={() =>
                              setFotoActivaCard((prev) => ({
                                ...prev,
                                [item.productoId]: iThumb,
                              }))
                            }
                            title={`Ver imagen ${iThumb + 1} de ${fotosCard.length}`}
                            aria-label={`Imagen ${iThumb + 1}`}
                            style={{
                              padding: 0,
                              width: "40px",
                              height: "40px",
                              borderRadius: "7px",
                              overflow: "hidden",
                              border: activaThumb
                                ? "2px solid #2F4737"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: "#FFFFFF",
                              cursor: "pointer",
                              flexShrink: 0,
                              opacity: activaThumb ? 1 : 0.75,
                            }}
                          >
                            <img
                              src={uThumb}
                              alt={`Miniatura ${iThumb + 1}`}
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div
                    style={{
                      padding: "12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "7px",
                      flex: 1,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        gap: "8px",
                      }}
                    >
                      <strong style={{ fontSize: "0.9rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                        {item.nombre}
                      </strong>
                      <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                        <strong style={{ fontSize: "0.88rem", color: "var(--ct-2f4737, #2F4737)" }}>
                          ${Number(item.precio).toFixed(2)}
                        </strong>
                        {item.precioComparacion && item.precioComparacion > item.precio && (
                          <div
                            style={{
                              fontSize: "0.72rem",
                              color: "var(--ct-847d74, #847D74)",
                              textDecoration: "line-through",
                            }}
                          >
                            ${Number(item.precioComparacion).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>

                    {(item.categoriaOrigenNombre || esCondolenciasItem) && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                        {item.categoriaOrigenNombre && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              padding: "2px 7px",
                              borderRadius: "999px",
                              background: "var(--cf-f2f6f3, #F2F6F3)",
                              border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                              color: "var(--ct-2b4a36, #2B4A36)",
                              fontSize: "0.68rem",
                              fontWeight: 700,
                            }}
                          >
                            {item.categoriaOrigenNombre}
                          </span>
                        )}
                        {esCondolenciasItem &&
                          !(item.categoriaOrigenNombre || "").toLowerCase().includes("condol") && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                padding: "2px 7px",
                                borderRadius: "999px",
                                background: "var(--cf-f4f2ee, #F4F2EE)",
                                border: "1px solid var(--cb-ddd8ce, #DDD8CE)",
                                color: "var(--ct-3a3530, #3A3530)",
                                fontSize: "0.68rem",
                                fontWeight: 700,
                              }}
                            >
                              Condolencias / Duelo
                            </span>
                          )}
                      </div>
                    )}

                    {item.descripcion && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.77rem",
                          color: "var(--ct-847d74, #847D74)",
                          lineHeight: 1.38,
                          flex: beneficiosCard.length === 0 ? 1 : undefined,
                        }}
                      >
                        {item.descripcion}
                      </p>
                    )}

                    {beneficiosCard.length > 0 && (
                      <div
                        style={{
                          background: "var(--cf-f8f7f4, #F8F7F4)",
                          border: "1px solid var(--cb-eae6df, #EAE6DF)",
                          borderRadius: "8px",
                          padding: "6px 8px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "3px",
                          flex: 1,
                        }}
                      >
                        {beneficiosCard.slice(0, 3).map((b, bIdx) => (
                          <div
                            key={bIdx}
                            style={{
                              fontSize: "0.7rem",
                              color: "var(--ct-3a3530, #3A3530)",
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "4px",
                              lineHeight: 1.3,
                            }}
                          >
                            <CheckCircle2 size={10} color="#2F4737" style={{ flexShrink: 0, marginTop: "2px" }} />
                            <span>{b}</span>
                          </div>
                        ))}
                        {beneficiosCard.length > 3 && (
                          <div style={{ fontSize: "0.67rem", fontWeight: 700, color: "var(--ct-847d74, #847D74)" }}>
                            +{beneficiosCard.length - 3} características más
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        gap: "6px",
                        flexWrap: "wrap",
                        paddingTop: "6px",
                        borderTop: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                      }}
                    >
                      <button
                        type="button"
                        disabled={enProceso}
                        onClick={() => handleIniciarEdicion(item)}
                        className="btn-responsive-accion"
                        title={`Editar "${item.nombre}", rebajar precio o ajustar detalles`}
                        aria-label="Editar arreglo"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                          padding: "7px 9px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-221e1b, #221E1B)",
                          background: "#221E1B",
                          color: "#FFFFFF",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: enProceso ? "wait" : "pointer",
                        }}
                      >
                        <Pencil size={12} color="#E5D7BC" />
                        <span className="btn-texto-responsive">Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopiarEnlace(item)}
                        className="btn-responsive-accion"
                        title="Copiar link del producto"
                        aria-label="Copiar link"
                        style={{
                          flex: 1,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          padding: "7px 9px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-f8f7f4, #F8F7F4)",
                          color: "var(--ct-1f1c19, #1F1C19)",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {copiado ? <Check size={13} /> : <Copy size={13} />}
                        <span className="btn-texto-responsive">{copiado ? "Copiado" : "Link"}</span>
                      </button>

                      <a
                        href={`/producto/${item.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Ver en tienda"
                        aria-label="Ver en tienda"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "7px 9px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-57524c, #57524C)",
                        }}
                      >
                        <ExternalLink size={13} />
                      </a>

                      <button
                        type="button"
                        disabled={enProceso}
                        onClick={() => void handleDarDeBaja(item, "VENDIDO_TIENDA")}
                        className="btn-responsive-accion"
                        title="Marcar como vendido"
                        aria-label="Vendido"
                        style={{
                          flex: 1,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          padding: "7px 9px",
                          borderRadius: "8px",
                          border: "none",
                          background: "#2F4737",
                          color: "#FFFFFF",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: enProceso ? "wait" : "pointer",
                        }}
                      >
                        <ShoppingBag size={13} />
                        <span className="btn-texto-responsive">Vendido</span>
                      </button>

                      <button
                        type="button"
                        disabled={enProceso}
                        onClick={() => handleEliminarDefinitivo(item)}
                        title="Eliminar arreglo definitivamente"
                        aria-label="Eliminar arreglo"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "7px 9px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-e5caca, #E5CACA)",
                          background: "var(--cf-faf2f2, #FAF2F2)",
                          color: "var(--ct-8a2e2e, #8A2E2E)",
                          cursor: enProceso ? "wait" : "pointer",
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BITÁCORA DE VENDIDOS Y RETIRADOS */}
      {historialBajas.length > 0 && (
        <div
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "14px",
            padding: "14px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
            Historial ({historialBajas.length})
          </h3>
          <DataGrid
            columnas={columnasHistorial}
            filas={historialBajas}
            idFila={(x) => x.productoId}
            nombreExportacion={`entrega-inmediata-${negNorm}`}
          />
        </div>
      )}
      </>
      )}

      <ModalConfirmarEliminacion
        abierto={Boolean(itemPendienteEliminar)}
        titulo="Eliminar arreglo definitivamente"
        descripcion="Se eliminará permanentemente este arreglo de entrega inmediata del catálogo."
        codigoRegistro={itemPendienteEliminar?.productoId}
        etiquetaRegistro={itemPendienteEliminar?.nombre}
        ejecutando={Boolean(itemPendienteEliminar && procesandoId === itemPendienteEliminar.productoId)}
        onCancelar={() => setItemPendienteEliminar(null)}
        onConfirmar={() => void ejecutarEliminarDefinitivo()}
      />
    </div>
  );
}
