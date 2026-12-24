"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataGrid, type ColumnaDataGrid } from "@eco/datagrid";
import { useVistaPanelQuery } from "@eco/primitivas";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flower2,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  analizarFotoBonchesConAriaAction,
  guardarColoresOfertaInventarioAction,
  guardarCorteInventarioRosasAction,
  listarVariedadesRosaAction,
  obtenerColoresInventarioTiendaAction,
  obtenerInventarioRosasAction,
  verificarYAlertarInventarioRosasAction,
} from "../acciones-operaciones-taller";
import {
  HORAS_LIMITE_ALERTA_INVENTARIO_ROSAS,
  evaluarVigenciaInventarioRosas,
  normalizarClaveColorRosaPersonalizacion,
  normalizarClaveOfertaInventario,
} from "../utils/personalizacionFloral";
import {
  CATALOGO_SEMILLA_VARIEDADES_ROSAS,
  COLORES_GERBERA_ESTANDAR,
  COLORES_LIRIO_ESTANDAR,
  COLORES_ORQUIDEA_CYMBIDIUM,
  calcularResumenColoresDesdeItems,
  consolidarVariedadesDesdeFotos,
  convertirConteoColoresAItemsVariedad,
  normalizarColorOrquideaClave,
  obtenerVariedadDefectoPorColor,
  obtenerVariedadDefectoPorTipoFlor,
  obtenerVariedadesPorColor,
  type ItemConteoVariedad,
  type TipoFlorInventario,
  type VariedadRosaCatalogo,
} from "../catalogo-variedades-rosas";
import {
  COLORES_ROSAS_ESTANDAR,
  formatearFechaCorteInventario,
  formatearResumenInventarioTexto,
  type CorteInventarioRosas,
  type DefinicionColorRosa,
  type FotoConteoBonches,
} from "../operaciones-taller";
import {
  comprimirYEstamparFotoArchivo,
  dataUrlABlob,
  subirArchivoOperativoStorage,
} from "../utils/evidenciaImagenGps";
import { CatalogoVariedadesRosas } from "./CatalogoVariedadesRosas";

export interface PropsConsolaInventarioRosas {
  negocio: string;
  ultimoCorteInicial?: CorteInventarioRosas | null;
  historialInicial?: CorteInventarioRosas[];
  migracionPendienteInicial?: boolean;
  vistaInicial?: string;
}

type VistaInventarioRosas = "conteo" | "catalogo";
const VISTAS_INVENTARIO_ROSAS: readonly VistaInventarioRosas[] = ["conteo", "catalogo"];

function formatearTextoConsolidadoVariedades(
  corte: CorteInventarioRosas | null,
  catalogo: VariedadRosaCatalogo[]
): string {
  if (!corte) return "0 paquetes";
  const cons = consolidarVariedadesDesdeFotos(corte.fotos || [], catalogo);
  if (cons.resumenVariedades.length === 0) {
    return formatearResumenInventarioTexto(corte.resumenColores);
  }
  return cons.resumenVariedades
    .map((v) =>
      v.tipoFlor === "orquidea"
        ? `${v.numeroFlores ?? v.cantidad} ${v.variedadNombre}${v.cantidad > 0 ? ` (${v.cantidad} vara${v.cantidad === 1 ? "" : "s"})` : ""}`
        : v.tipoFlor === "girasol"
          ? `${v.cantidad} Girasoles`
          : `${v.cantidad} ${v.variedadNombre}`
    )
    .join(", ");
}

export function ConsolaInventarioRosas({
  negocio,
  ultimoCorteInicial = null,
  historialInicial = [],
  migracionPendienteInicial = false,
  vistaInicial,
}: PropsConsolaInventarioRosas) {
  const negNorm = negocio.trim().toLowerCase();
  const cacheKey = `eco_inventario_rosas_${negNorm}`;

  const [pestanaActiva, setPestanaActiva] = useVistaPanelQuery<VistaInventarioRosas>(
    VISTAS_INVENTARIO_ROSAS,
    "conteo",
    vistaInicial
  );
  const [esMovil, setEsMovil] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const sincronizar = () => {
      const movil = mq.matches;
      setEsMovil(movil);
      if (movil) {
        setPestanaActiva("conteo");
      }
    };
    sincronizar();
    mq.addEventListener("change", sincronizar);
    return () => mq.removeEventListener("change", sincronizar);
  }, []);
  const [catalogoVariedades, setCatalogoVariedades] = useState<VariedadRosaCatalogo[]>(
    CATALOGO_SEMILLA_VARIEDADES_ROSAS
  );
  const [categoriasColores, setCategoriasColores] = useState<DefinicionColorRosa[]>(
    COLORES_ROSAS_ESTANDAR
  );
  const [migracionCatalogoPendiente, setMigracionCatalogoPendiente] = useState<boolean>(false);

  const [ultimoCorte, setUltimoCorte] = useState<CorteInventarioRosas | null>(ultimoCorteInicial);
  const [historial, setHistorial] = useState<CorteInventarioRosas[]>(historialInicial);
  const [migracionPendiente, setMigracionPendiente] = useState<boolean>(migracionPendienteInicial);

  const [fotosActuales, setFotosActuales] = useState<FotoConteoBonches[]>([]);
  const [mantenerFloresPersistentes, setMantenerFloresPersistentes] = useState<boolean>(true);
  const [observaciones, setObservaciones] = useState<string>("");
  const [subiendoFotos, setSubiendoFotos] = useState<boolean>(false);
  const [analizandoFotoIds, setAnalizandoFotoIds] = useState<Record<string, boolean>>({});
  const [guardando, setGuardando] = useState<boolean>(false);
  const [modoGuardadoFinal, setModoGuardadoFinal] = useState<"con_ofertas" | "sin_ofertas" | null>(
    null
  );
  const [pasoNuevoInventario, setPasoNuevoInventario] = useState<"conteo" | "ofertas">("conteo");
  const [mostrarEditorOfertasManual, setMostrarEditorOfertasManual] = useState<boolean>(false);
  const nuevoInventarioRef = useRef<HTMLDivElement | null>(null);
  const [cargando, setCargando] = useState<boolean>(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fotoEliminadaReciente, setFotoEliminadaReciente] = useState<{
    foto: FotoConteoBonches;
    indice: number;
  } | null>(null);

  // Panel rápido para agregar paquetes / orquídeas manualmente (que no están en las fotos)
  const [mostrarPanelManual, setMostrarPanelManual] = useState<boolean>(false);
  const [manualTipoFlor, setManualTipoFlor] = useState<TipoFlorInventario>("rosa");
  const [manualColor, setManualColor] = useState<string>("rojo");
  const [manualVariedadId, setManualVariedadId] = useState<string>("");
  const [manualCantidad, setManualCantidad] = useState<number>(1);
  const [manualNumeroFlores, setManualNumeroFlores] = useState<number>(9);

  // Selector inline para agregar otra variedad dentro de una foto específica
  const [fotoAgregandoId, setFotoAgregandoId] = useState<string | null>(null);
  const [inlineTipoFlor, setInlineTipoFlor] = useState<TipoFlorInventario>("rosa");
  const [inlineColor, setInlineColor] = useState<string>("rojo");
  const [inlineVariedadId, setInlineVariedadId] = useState<string>("");
  const [inlineCantidad, setInlineCantidad] = useState<number>(1);
  const [inlineNumeroFlores, setInlineNumeroFlores] = useState<number>(9);

  // Configuración de colores/flores en oferta con % individual por clave
  const [ofertaActiva, setOfertaActiva] = useState<boolean>(false);
  const [descuentosOfertaPorClave, setDescuentosOfertaPorClave] = useState<Record<string, number>>({});
  const [cargandoOferta, setCargandoOferta] = useState<boolean>(false);
  const [guardandoOferta, setGuardandoOferta] = useState<boolean>(false);
  const [mensajeOfertaOk, setMensajeOfertaOk] = useState<string | null>(null);
  const [errorOfertaMsg, setErrorOfertaMsg] = useState<string | null>(null);

  const clavesOfertaActivas = useMemo(
    () =>
      Object.entries(descuentosOfertaPorClave)
        .filter(([, pct]) => Number.isFinite(pct) && pct > 0)
        .map(([k]) => k),
    [descuentosOfertaPorClave]
  );

  // Alerta manual al equipo si han pasado > 15 horas sin inventario
  const [enviandoAlertaEquipo, setEnviandoAlertaEquipo] = useState<boolean>(false);
  const [mensajeAlertaEquipo, setMensajeAlertaEquipo] = useState<string | null>(null);
  const [errorAlertaEquipo, setErrorAlertaEquipo] = useState<string | null>(null);

  const cargarConfigOferta = useCallback(async () => {
    setCargandoOferta(true);
    try {
      const res = await obtenerColoresInventarioTiendaAction(negNorm);
      if (res.ok) {
        const pctDef =
          Number.isFinite(Number(res.porcentajeDescuentoOferta)) &&
          Number(res.porcentajeDescuentoOferta) > 0
            ? Number(res.porcentajeDescuentoOferta)
            : 10;
        setOfertaActiva(Boolean(res.ofertaColoresActiva));
        const mapa: Record<string, number> = {};
        if (res.descuentosPorColor && typeof res.descuentosPorColor === "object") {
          for (const [k, v] of Object.entries(res.descuentosPorColor)) {
            const cl = normalizarClaveOfertaInventario(k);
            const num = Number(v);
            if (cl && Number.isFinite(num) && num > 0) {
              mapa[cl] = Math.round(Math.min(80, Math.max(1, num)) * 100) / 100;
            }
          }
        }
        for (const rawCl of res.coloresEnOferta || []) {
          const cl = normalizarClaveOfertaInventario(rawCl);
          if (cl && !mapa[cl]) {
            mapa[cl] = pctDef;
          }
        }
        setDescuentosOfertaPorClave(mapa);
      }
    } finally {
      setCargandoOferta(false);
    }
  }, [negNorm]);

  const cargarCatalogo = useCallback(async () => {
    const res = await listarVariedadesRosaAction(negNorm);
    if (res.ok && res.items.length > 0) {
      setCatalogoVariedades(res.items);
      if (Array.isArray(res.categoriasColores) && res.categoriasColores.length > 0) {
        setCategoriasColores(res.categoriasColores);
      }
      setMigracionCatalogoPendiente(Boolean(res.migracionPendiente));
    }
  }, [negNorm]);

  const recargar = useCallback(async () => {
    setCargando(true);
    const res = await obtenerInventarioRosasAction(negNorm);
    setCargando(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setUltimoCorte(res.ultimoCorte);
    setHistorial(res.historial);
    setMigracionPendiente(Boolean(res.migracionPendiente));
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ ultimoCorte: res.ultimoCorte, historial: res.historial })
      );
    } catch {
      // Ignorar cuota localStorage
    }
  }, [negNorm, cacheKey]);

  useEffect(() => {
    void cargarCatalogo();
    void cargarConfigOferta();
  }, [cargarCatalogo, cargarConfigOferta]);

  useEffect(() => {
    if (!ultimoCorteInicial && historialInicial.length === 0) {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            ultimoCorte?: CorteInventarioRosas | null;
            historial?: CorteInventarioRosas[];
          };
          if (parsed.ultimoCorte) setUltimoCorte(parsed.ultimoCorte);
          if (Array.isArray(parsed.historial)) setHistorial(parsed.historial);
        }
      } catch {
        // Ignorar caché corrupto
      }
      void recargar();
    } else {
      try {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ ultimoCorte: ultimoCorteInicial, historial: historialInicial })
        );
      } catch {
        // Ignorar
      }
    }
  }, [ultimoCorteInicial, historialInicial, cacheKey, recargar]);

  // Mantener variedad por defecto preseleccionada al cambiar color en el formulario manual
  useEffect(() => {
    if (manualTipoFlor === "rosa") {
      const def = obtenerVariedadDefectoPorColor(catalogoVariedades, manualColor);
      setManualVariedadId(def?.id ?? "");
    }
  }, [manualTipoFlor, manualColor, catalogoVariedades]);

  useEffect(() => {
    if (inlineTipoFlor === "rosa") {
      const def = obtenerVariedadDefectoPorColor(catalogoVariedades, inlineColor);
      setInlineVariedadId(def?.id ?? "");
    }
  }, [inlineTipoFlor, inlineColor, catalogoVariedades]);

  const consolidadoEnCurso = useMemo(
    () => consolidarVariedadesDesdeFotos(fotosActuales, catalogoVariedades),
    [fotosActuales, catalogoVariedades]
  );

  const floresPersistentesPrevias = useMemo(() => {
    const prev = consolidarVariedadesDesdeFotos(
      ultimoCorte?.fotos ?? [],
      catalogoVariedades
    );
    return prev.resumenVariedades.filter((v) => v.tipoFlor !== "rosa");
  }, [ultimoCorte, catalogoVariedades]);

  const yaIncluyeFloresPersistentesEnBorrador = useMemo(
    () => consolidadoEnCurso.resumenVariedades.some((v) => v.tipoFlor !== "rosa"),
    [consolidadoEnCurso.resumenVariedades]
  );

  const cargarFloresPersistentesParaEditar = () => {
    if (floresPersistentesPrevias.length === 0) return;
    const itemsClonados: ItemConteoVariedad[] = floresPersistentesPrevias.map((v, idx) => ({
      id: `pers-${v.tipoFlor}-${Date.now()}-${idx}`,
      tipoFlor: v.tipoFlor,
      colorClave: v.colorClave,
      variedadNombre: v.variedadNombre,
      imagenUrl: v.imagenUrl,
      cantidad: v.cantidad,
      ...(v.tipoFlor === "orquidea" ? { numeroFlores: v.numeroFlores ?? v.cantidad } : {}),
      origen: "manual",
    }));
    setFotosActuales((prev) => [
      ...prev,
      {
        id: `persistentes-${Date.now()}`,
        imagenUrl: "",
        nombreArchivo: "Orquídeas, Girasoles, Gerberas y Lirios (del inventario anterior)",
        esManual: true,
        itemsVariedad: itemsClonados,
        conteoColores: calcularResumenColoresDesdeItems(itemsClonados),
        notaIa: "Cargado desde el inventario anterior para actualizar cantidades",
        analizadoPorIa: false,
      },
    ]);
    setMensajeExito(
      "Se cargaron las orquídeas, girasoles, gerberas y lirios actuales para que puedas actualizarlos."
    );
  };

  const cargarUltimoInventarioCompleto = () => {
    if (!ultimoCorte) return;
    const prev = consolidarVariedadesDesdeFotos(ultimoCorte.fotos ?? [], catalogoVariedades);
    const itemsTodos: ItemConteoVariedad[] = prev.resumenVariedades.map((v, idx) => ({
      id: `edit-ult-${v.tipoFlor}-${Date.now()}-${idx}`,
      tipoFlor: v.tipoFlor,
      colorClave: v.colorClave,
      variedadNombre: v.variedadNombre,
      imagenUrl: v.imagenUrl,
      cantidad: v.cantidad,
      ...(v.tipoFlor === "orquidea" ? { numeroFlores: v.numeroFlores ?? v.cantidad } : {}),
      origen: "manual",
    }));
    if (itemsTodos.length === 0) return;
    setFotosActuales([
      {
        id: `editar-ultimo-${Date.now()}`,
        imagenUrl: "",
        nombreArchivo: `Edición del último inventario (${formatearFechaCorteInventario(ultimoCorte.fechaCorte)})`,
        esManual: true,
        itemsVariedad: itemsTodos,
        conteoColores: calcularResumenColoresDesdeItems(itemsTodos),
        notaIa: "Cargado desde el último inventario guardado (rosas y demás flores)",
        analizadoPorIa: false,
      },
    ]);
    setMostrarPanelManual(true);
    setMensajeExito(
      "Último inventario cargado (incluyendo rosas y demás flores). Ajusta las cantidades y guarda."
    );
  };

  const consolidadoUltimoCorte = useMemo(
    () =>
      ultimoCorte
        ? consolidarVariedadesDesdeFotos(ultimoCorte.fotos || [], catalogoVariedades)
        : null,
    [ultimoCorte, catalogoVariedades]
  );

  const vigenciaInventario = useMemo(
    () =>
      evaluarVigenciaInventarioRosas(
        ultimoCorte?.fechaCorte ?? null,
        HORAS_LIMITE_ALERTA_INVENTARIO_ROSAS
      ),
    [ultimoCorte?.fechaCorte]
  );

  useEffect(() => {
    if (fotosActuales.length === 0 && pasoNuevoInventario !== "conteo") {
      setPasoNuevoInventario("conteo");
    }
  }, [fotosActuales.length, pasoNuevoInventario]);

  const calcularStockVisual = useCallback(
    (
      resumenColoresRaw: Record<string, number> | undefined,
      consolidadoRef: ReturnType<typeof consolidarVariedadesDesdeFotos> | null
    ) => {
      const stockPorColor = new Map<string, number>();
      const raw = resumenColoresRaw ?? {};
      for (const [k, v] of Object.entries(raw)) {
        const kLow = k.trim().toLowerCase();
        if (kLow === "girasol" || kLow === "girasoles" || kLow.startsWith("orquidea_")) continue;
        const clave = normalizarClaveColorRosaPersonalizacion(k);
        const cant = Math.max(0, Math.round(Number(v) || 0));
        if (!clave || cant <= 0) continue;
        stockPorColor.set(clave, (stockPorColor.get(clave) ?? 0) + cant);
      }

      const stockGirasoles =
        consolidadoRef && consolidadoRef.totalGirasoles > 0
          ? consolidadoRef.totalGirasoles
          : Math.max(0, Math.round(Number(raw.girasol ?? raw.girasoles ?? 0) || 0));

      const stockOrquideas = new Map<string, number>();
      if (consolidadoRef) {
        for (const item of consolidadoRef.resumenVariedades) {
          if (item.tipoFlor !== "orquidea") continue;
          const cl = normalizarColorOrquideaClave(item.colorClave);
          const unid = Math.max(0, Math.round(Number(item.numeroFlores ?? item.cantidad) || 0));
          if (cl && unid > 0) {
            stockOrquideas.set(cl, (stockOrquideas.get(cl) ?? 0) + unid);
          }
        }
      }
      if (stockOrquideas.size === 0) {
        for (const [k, v] of Object.entries(raw)) {
          const kLow = k.trim().toLowerCase();
          if (!kLow.startsWith("orquidea_")) continue;
          const cl = normalizarColorOrquideaClave(kLow.slice(9));
          const unid = Math.max(0, Math.round(Number(v) || 0));
          if (cl && unid > 0) {
            stockOrquideas.set(cl, (stockOrquideas.get(cl) ?? 0) + unid);
          }
        }
      }

      return { stockPorColor, stockGirasoles, stockOrquideas };
    },
    []
  );

  const stockUltimoCorte = useMemo(
    () => calcularStockVisual(ultimoCorte?.resumenColores, consolidadoUltimoCorte),
    [calcularStockVisual, ultimoCorte?.resumenColores, consolidadoUltimoCorte]
  );

  const stockEnCurso = useMemo(
    () => calcularStockVisual(consolidadoEnCurso.resumenColores, consolidadoEnCurso),
    [calcularStockVisual, consolidadoEnCurso]
  );

  const obtenerEtiquetaClaveOferta = useCallback(
    (clave: string): string => {
      if (clave === "girasol") return "Girasoles";
      if (clave.startsWith("orquidea_")) {
        const cOrq = normalizarColorOrquideaClave(clave.slice(9));
        const defOrq = COLORES_ORQUIDEA_CYMBIDIUM.find((c) => c.clave === cOrq);
        return defOrq?.etiqueta || `Orquídea ${cOrq}`;
      }
      return categoriasColores.find((c) => c.clave === clave)?.etiqueta || clave;
    },
    [categoriasColores]
  );

  const obtenerColorHexClaveOferta = useCallback(
    (clave: string): string => {
      if (clave === "girasol") return "#EAB308";
      if (clave.startsWith("orquidea_")) {
        const cOrq = normalizarColorOrquideaClave(clave.slice(9));
        return COLORES_ORQUIDEA_CYMBIDIUM.find((c) => c.clave === cOrq)?.colorHex || "#A855F7";
      }
      return categoriasColores.find((c) => c.clave === clave)?.colorHex || "#94A3B8";
    },
    [categoriasColores]
  );

  const toggleColorOferta = (claveRaw: string) => {
    const clave = normalizarClaveOfertaInventario(claveRaw);
    if (!clave) return;
    setMensajeOfertaOk(null);
    setErrorOfertaMsg(null);
    setDescuentosOfertaPorClave((prev) => {
      const copia = { ...prev };
      if (copia[clave] && copia[clave] > 0) {
        delete copia[clave];
      } else {
        copia[clave] = 10;
        if (!ofertaActiva) {
          setOfertaActiva(true);
        }
      }
      return copia;
    });
  };

  const actualizarPorcentajeOfertaClave = (clave: string, valor: number) => {
    const pct = Math.round(Math.min(80, Math.max(1, Number(valor) || 1)) * 100) / 100;
    setMensajeOfertaOk(null);
    setErrorOfertaMsg(null);
    setDescuentosOfertaPorClave((prev) => ({
      ...prev,
      [clave]: pct,
    }));
  };

  const handleGuardarOfertaColores = async (desactivarTodas = false) => {
    setGuardandoOferta(true);
    setMensajeOfertaOk(null);
    setErrorOfertaMsg(null);

    if (desactivarTodas) {
      const resDes = await guardarColoresOfertaInventarioAction({
        negocio: negNorm,
        activo: false,
        porcentajeDescuento: 10,
        colores: [],
        descuentosPorColor: {},
      });
      setGuardandoOferta(false);
      if (!resDes.ok) {
        setErrorOfertaMsg(resDes.error);
        return;
      }
      setOfertaActiva(false);
      setDescuentosOfertaPorClave({});
      setMensajeOfertaOk("Tienda actualizada sin colores ni flores en oferta.");
      return;
    }

    const descuentosLimpios: Record<string, number> = {};
    for (const [k, v] of Object.entries(descuentosOfertaPorClave)) {
      const cl = normalizarClaveOfertaInventario(k);
      const num = Math.round(Math.min(80, Math.max(0, Number(v) || 0)) * 100) / 100;
      if (cl && num > 0) {
        descuentosLimpios[cl] = num;
      }
    }
    const listaClaves = Object.keys(descuentosLimpios);
    const primerPct = listaClaves.length > 0 ? descuentosLimpios[listaClaves[0]!] ?? 10 : 10;

    const res = await guardarColoresOfertaInventarioAction({
      negocio: negNorm,
      activo: ofertaActiva && listaClaves.length > 0,
      porcentajeDescuento: primerPct,
      colores: listaClaves,
      descuentosPorColor: descuentosLimpios,
    });
    setGuardandoOferta(false);
    if (!res.ok) {
      setErrorOfertaMsg(res.error);
      return;
    }
    setOfertaActiva(res.oferta.activo);
    setDescuentosOfertaPorClave(res.oferta.descuentosPorColor || descuentosLimpios);
    const totalAct = Object.keys(res.oferta.descuentosPorColor || descuentosLimpios).length;
    setMensajeOfertaOk(
      res.oferta.activo
        ? `Oferta guardada para ${totalAct} color(es)/flor(es) con su descuento individual en tienda.`
        : "Ofertas desactivadas en la tienda."
    );
  };

  const handleAlertarEquipoAhora = async () => {
    setEnviandoAlertaEquipo(true);
    setMensajeAlertaEquipo(null);
    setErrorAlertaEquipo(null);
    const res = await verificarYAlertarInventarioRosasAction(negNorm, {
      horasLimite: HORAS_LIMITE_ALERTA_INVENTARIO_ROSAS,
      cooldownHoras: 0.5,
      forzar: true,
    });
    setEnviandoAlertaEquipo(false);
    if (!res.ok) {
      setErrorAlertaEquipo(res.error || "No se pudo enviar la alerta al equipo.");
      return;
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("eco:refrescar-notificaciones"));
    }
    setMensajeAlertaEquipo(
      res.pushEnviados > 0
        ? `Alerta enviada al equipo (campana + ${res.pushEnviados} notificación push).`
        : "Alerta registrada en la campana del equipo."
    );
  };

  const analizarFotoIndividualConIa = async (fotoId: string, urlPublica: string) => {
    setAnalizandoFotoIds((prev) => ({ ...prev, [fotoId]: true }));
    const resIa = await analizarFotoBonchesConAriaAction(negNorm, urlPublica);
    setAnalizandoFotoIds((prev) => ({ ...prev, [fotoId]: false }));

    if (resIa.ok) {
      const itemsFinales =
        resIa.itemsVariedad && resIa.itemsVariedad.length > 0
          ? resIa.itemsVariedad
          : convertirConteoColoresAItemsVariedad(resIa.conteoColores, catalogoVariedades, "ia");

      setFotosActuales((prev) =>
        prev.map((f) =>
          f.id === fotoId
            ? {
                ...f,
                itemsVariedad: itemsFinales.length > 0 ? itemsFinales : f.itemsVariedad ?? [],
                conteoColores:
                  itemsFinales.length > 0
                    ? calcularResumenColoresDesdeItems(itemsFinales)
                    : f.conteoColores,
                notaIa:
                  resIa.notaIa ||
                  (itemsFinales.length > 0
                    ? "Conteo detectado por ARIA Visión (variedades por defecto asignadas)"
                    : "ARIA revisó la imagen; agrega o ajusta las variedades abajo."),
                analizadoPorIa: true,
              }
            : f
        )
      );
    } else {
      setFotosActuales((prev) =>
        prev.map((f) =>
          f.id === fotoId
            ? {
                ...f,
                notaIa: resIa.error,
                analizadoPorIa: false,
              }
            : f
        )
      );
    }
  };

  const handleSeleccionarFotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const listaArchivos = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (listaArchivos.length === 0) return;

    setErrorMsg(null);
    setMensajeExito(null);
    setSubiendoFotos(true);

    const supabase = crearClienteNavegador();
    const nuevasFotos: FotoConteoBonches[] = [];

    for (const archivo of listaArchivos) {
      try {
        const comprimida = await comprimirYEstamparFotoArchivo(archivo, 1400, 0.84, null);
        const blob = dataUrlABlob(comprimida);
        const subida = await subirArchivoOperativoStorage(
          supabase,
          "inventario-rosas",
          negNorm,
          blob,
          "jpg",
          "image/jpeg"
        );

        const idLocal = `foto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const urlFinal = subida.ok ? subida.publicUrl : comprimida;

        nuevasFotos.push({
          id: idLocal,
          imagenUrl: urlFinal,
          nombreArchivo: archivo.name,
          conteoColores: {},
          itemsVariedad: [],
          notaIa: subida.ok
            ? "Analizando paquetes y flores con ARIA..."
            : `Cargada localmente (${subida.error}). Agrega cantidades abajo.`,
          analizadoPorIa: false,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "No se pudo procesar una de las fotografías"
        );
      }
    }

    setSubiendoFotos(false);
    if (nuevasFotos.length === 0) return;

    setFotosActuales((prev) => [...prev, ...nuevasFotos]);

    await Promise.all(
      nuevasFotos
        .filter((f) => /^https?:\/\//i.test(f.imagenUrl))
        .map((f) => analizarFotoIndividualConIa(f.id, f.imagenUrl))
    );
  };

  const actualizarItemsDeFoto = (
    fotoId: string,
    transformar: (items: ItemConteoVariedad[]) => ItemConteoVariedad[]
  ) => {
    setFotosActuales((prev) =>
      prev.map((f) => {
        if (f.id !== fotoId) return f;
        const actuales =
          f.itemsVariedad && f.itemsVariedad.length > 0
            ? f.itemsVariedad
            : convertirConteoColoresAItemsVariedad(f.conteoColores, catalogoVariedades, "manual");
        const siguientes = transformar(actuales);
        return {
          ...f,
          itemsVariedad: siguientes,
          conteoColores: calcularResumenColoresDesdeItems(siguientes),
        };
      })
    );
  };

  const handleCambiarCantidadItem = (fotoId: string, itemId: string, delta: number) => {
    actualizarItemsDeFoto(fotoId, (items) =>
      items
        .map((it) =>
          it.id === itemId ? { ...it, cantidad: Math.max(0, (Number(it.cantidad) || 0) + delta) } : it
        )
        .filter((it) => it.cantidad > 0 || (it.tipoFlor === "orquidea" && (it.numeroFlores ?? 0) > 0))
    );
  };

  const handleFijarCantidadItem = (fotoId: string, itemId: string, valor: number) => {
    const limpio = Math.max(0, Math.min(999, Math.round(Number(valor) || 0)));
    actualizarItemsDeFoto(fotoId, (items) =>
      items.map((it) => (it.id === itemId ? { ...it, cantidad: limpio } : it))
    );
  };

  const handleCambiarFloresOrquidea = (fotoId: string, itemId: string, delta: number) => {
    actualizarItemsDeFoto(fotoId, (items) =>
      items.map((it) =>
        it.id === itemId
          ? { ...it, numeroFlores: Math.max(0, (Number(it.numeroFlores) || 0) + delta) }
          : it
      )
    );
  };

  const handleFijarFloresOrquidea = (fotoId: string, itemId: string, valor: number) => {
    const limpio = Math.max(0, Math.min(999, Math.round(Number(valor) || 0)));
    actualizarItemsDeFoto(fotoId, (items) =>
      items.map((it) => (it.id === itemId ? { ...it, numeroFlores: limpio } : it))
    );
  };

  const handleQuitarFotoConDeshacer = (foto: FotoConteoBonches, indice: number) => {
    setFotosActuales((prev) => prev.filter((x) => x.id !== foto.id));
    setFotoEliminadaReciente({ foto, indice });
  };

  const handleDeshacerQuitarFoto = () => {
    if (!fotoEliminadaReciente) return;
    const { foto, indice } = fotoEliminadaReciente;
    setFotosActuales((prev) => {
      if (prev.some((f) => f.id === foto.id)) return prev;
      const copia = [...prev];
      copia.splice(Math.min(indice, copia.length), 0, foto);
      return copia;
    });
    setFotoEliminadaReciente(null);
  };

  const handleCambiarVariedadItem = (fotoId: string, itemId: string, nuevaVariedadId: string) => {
    const ref = catalogoVariedades.find((v) => v.id === nuevaVariedadId);
    if (!ref) return;
    actualizarItemsDeFoto(fotoId, (items) =>
      items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              variedadId: ref.id,
              variedadNombre: ref.nombre,
              imagenUrl: ref.imagenUrl,
              colorClave: ref.colorClave,
            }
          : it
      )
    );
  };

  const handleCambiarColorOrquideaItem = (fotoId: string, itemId: string, nuevoColor: string) => {
    const claveNorm = normalizarColorOrquideaClave(nuevoColor);
    const def = COLORES_ORQUIDEA_CYMBIDIUM.find((c) => c.clave === claveNorm);
    actualizarItemsDeFoto(fotoId, (items) =>
      items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              colorClave: claveNorm,
              variedadNombre: def?.etiqueta ?? `Orquídea ${claveNorm}`,
            }
          : it
      )
    );
  };

  const handleEliminarItem = (fotoId: string, itemId: string) => {
    actualizarItemsDeFoto(fotoId, (items) => items.filter((it) => it.id !== itemId));
  };

  const construirNuevoItem = (
    tipo: TipoFlorInventario,
    color: string,
    variedadId: string,
    cantidad: number,
    numeroFlores: number
  ): ItemConteoVariedad => {
    if (tipo === "girasol") {
      const refGir = obtenerVariedadDefectoPorTipoFlor(catalogoVariedades, "girasol", "amarillo");
      return {
        id: `man-gir-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tipoFlor: "girasol",
        colorClave: "girasol",
        variedadId: refGir?.id,
        variedadNombre: refGir?.nombre || "Girasoles",
        imagenUrl: refGir?.imagenUrl || undefined,
        cantidad: Math.max(1, Math.round(cantidad || 1)),
        origen: "manual",
      };
    }

    if (tipo === "gerbera") {
      const defGer =
        COLORES_GERBERA_ESTANDAR.find((c) => c.clave === color) ??
        COLORES_GERBERA_ESTANDAR[0]!;
      const refGer = obtenerVariedadDefectoPorTipoFlor(catalogoVariedades, "gerbera", defGer.clave);
      return {
        id: `man-ger-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tipoFlor: "gerbera",
        colorClave: defGer.clave,
        variedadId: refGer?.id,
        variedadNombre: refGer?.nombre || defGer.etiqueta,
        imagenUrl: refGer?.imagenUrl || undefined,
        cantidad: Math.max(1, Math.round(cantidad || 1)),
        origen: "manual",
      };
    }

    if (tipo === "lirio") {
      const defLir =
        COLORES_LIRIO_ESTANDAR.find((c) => c.clave === color) ??
        COLORES_LIRIO_ESTANDAR[0]!;
      const refLir = obtenerVariedadDefectoPorTipoFlor(catalogoVariedades, "lirio", defLir.clave);
      return {
        id: `man-lir-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tipoFlor: "lirio",
        colorClave: defLir.clave,
        variedadId: refLir?.id,
        variedadNombre: refLir?.nombre || defLir.etiqueta,
        imagenUrl: refLir?.imagenUrl || undefined,
        cantidad: Math.max(1, Math.round(cantidad || 1)),
        origen: "manual",
      };
    }

    if (tipo === "orquidea") {
      const claveNorm = normalizarColorOrquideaClave(color);
      const defOrq =
        COLORES_ORQUIDEA_CYMBIDIUM.find((c) => c.clave === claveNorm) ??
        COLORES_ORQUIDEA_CYMBIDIUM[0]!;
      const refOrq = obtenerVariedadDefectoPorTipoFlor(catalogoVariedades, "orquidea", defOrq.clave);
      return {
        id: `man-orq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tipoFlor: "orquidea",
        colorClave: defOrq.clave,
        variedadId: refOrq?.id,
        variedadNombre: refOrq?.nombre || defOrq.etiqueta,
        imagenUrl: refOrq?.imagenUrl || undefined,
        cantidad: Math.max(1, Math.round(cantidad || 1)),
        numeroFlores: Math.max(1, Math.round(numeroFlores || 8)),
        origen: "manual",
      };
    }

    const ref =
      catalogoVariedades.find((v) => v.id === variedadId) ??
      obtenerVariedadDefectoPorColor(catalogoVariedades, color);
    return {
      id: `man-rosa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tipoFlor: "rosa",
      colorClave: ref?.colorClave ?? color,
      variedadId: ref?.id,
      variedadNombre: ref?.nombre ?? color,
      imagenUrl: ref?.imagenUrl,
      cantidad: Math.max(1, Math.round(cantidad || 1)),
      origen: "manual",
    };
  };

  const handleAgregarPaqueteManualSinFoto = (e: React.FormEvent) => {
    e.preventDefault();
    const nuevoItem = construirNuevoItem(
      manualTipoFlor,
      manualColor,
      manualVariedadId,
      manualCantidad,
      manualNumeroFlores
    );

    setFotosActuales((prev) => {
      const idxManual = prev.findIndex((f) => f.esManual || !f.imagenUrl);
      if (idxManual >= 0) {
        return prev.map((f, idx) => {
          if (idx !== idxManual) return f;
          const items = [...(f.itemsVariedad ?? []), nuevoItem];
          return {
            ...f,
            esManual: true,
            itemsVariedad: items,
            conteoColores: calcularResumenColoresDesdeItems(items),
          };
        });
      }
      const items = [nuevoItem];
      return [
        ...prev,
        {
          id: `manual-${Date.now()}`,
          imagenUrl: "",
          nombreArchivo: "Paquetes agregados manualmente (sin foto)",
          esManual: true,
          itemsVariedad: items,
          conteoColores: calcularResumenColoresDesdeItems(items),
          notaIa: "Paquetes / orquídeas ingresados manualmente que no aparecen en las fotos",
          analizadoPorIa: false,
        },
      ];
    });

    setManualCantidad(1);
    setMensajeExito(
      nuevoItem.tipoFlor === "orquidea"
        ? `Agregado manualmente: ${nuevoItem.numeroFlores ?? nuevoItem.cantidad} ${nuevoItem.variedadNombre}.`
        : nuevoItem.tipoFlor === "girasol"
          ? `Agregado manualmente: ${nuevoItem.cantidad} Girasoles.`
          : `Agregado manualmente: ${nuevoItem.cantidad} ${nuevoItem.variedadNombre}.`
    );
  };

  const handleAgregarItemEnFoto = (fotoId: string) => {
    const nuevoItem = construirNuevoItem(
      inlineTipoFlor,
      inlineColor,
      inlineVariedadId,
      inlineCantidad,
      inlineNumeroFlores
    );
    actualizarItemsDeFoto(fotoId, (items) => [...items, nuevoItem]);
    setFotoAgregandoId(null);
    setInlineCantidad(1);
  };

  const handleIrAPasoOfertas = () => {
    if (fotosActuales.length === 0) {
      setErrorMsg("Adjunta al menos una foto o agrega flores manualmente para continuar.");
      return;
    }
    setErrorMsg(null);
    setErrorOfertaMsg(null);
    setMensajeOfertaOk(null);
    setMostrarEditorOfertasManual(false);
    setPasoNuevoInventario("ofertas");
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        nuevoInventarioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    }
  };

  const handleFinalizarInventario = async (modoOferta: "con_ofertas" | "sin_ofertas") => {
    if (fotosActuales.length === 0) {
      setErrorMsg("Adjunta al menos una foto o agrega paquetes manualmente.");
      return;
    }

    const descuentosLimpios: Record<string, number> = {};
    if (modoOferta === "con_ofertas") {
      for (const [k, v] of Object.entries(descuentosOfertaPorClave)) {
        const cl = normalizarClaveOfertaInventario(k);
        const num = Math.round(Math.min(80, Math.max(0, Number(v) || 0)) * 100) / 100;
        if (cl && num > 0) {
          descuentosLimpios[cl] = num;
        }
      }
      if (Object.keys(descuentosLimpios).length === 0) {
        setErrorOfertaMsg(
          'Selecciona al menos un color o flor en oferta, o pulsa "Sin ofertas" para publicar sin descuentos.'
        );
        return;
      }
    }

    setGuardando(true);
    setModoGuardadoFinal(modoOferta);
    setErrorMsg(null);
    setErrorOfertaMsg(null);
    setMensajeExito(null);
    setMensajeOfertaOk(null);

    const fotosNormalizadasBase = fotosActuales.map((f) => {
      const items =
        f.itemsVariedad && f.itemsVariedad.length > 0
          ? f.itemsVariedad
          : convertirConteoColoresAItemsVariedad(f.conteoColores, catalogoVariedades, "manual");
      return {
        ...f,
        itemsVariedad: items,
        conteoColores: calcularResumenColoresDesdeItems(items),
      };
    });

    const fotosNormalizadas =
      mantenerFloresPersistentes &&
      !yaIncluyeFloresPersistentesEnBorrador &&
      floresPersistentesPrevias.length > 0
        ? [
            ...fotosNormalizadasBase,
            (() => {
              const itemsPers: ItemConteoVariedad[] = floresPersistentesPrevias.map((v, idx) => ({
                id: `keep-${v.tipoFlor}-${Date.now()}-${idx}`,
                tipoFlor: v.tipoFlor,
                colorClave: v.colorClave,
                variedadNombre: v.variedadNombre,
                imagenUrl: v.imagenUrl,
                cantidad: v.cantidad,
                ...(v.tipoFlor === "orquidea" ? { numeroFlores: v.numeroFlores ?? v.cantidad } : {}),
                origen: "manual",
              }));
              return {
                id: `keep-persistentes-${Date.now()}`,
                imagenUrl: "",
                nombreArchivo: "Inventario conservado (Orquídeas, Gerberas y Lirios)",
                esManual: true,
                itemsVariedad: itemsPers,
                conteoColores: calcularResumenColoresDesdeItems(itemsPers),
                notaIa: "Conservado del inventario anterior sin cambios",
                analizadoPorIa: false,
              };
            })(),
          ]
        : fotosNormalizadasBase;

    const consolidadoFinalGuardar = consolidarVariedadesDesdeFotos(
      fotosNormalizadas,
      catalogoVariedades
    );

    const resumenPublicacion = `${consolidadoFinalGuardar.totalPaquetes} paq. rosas${
      consolidadoFinalGuardar.totalGirasoles > 0
        ? `, ${consolidadoFinalGuardar.totalGirasoles} girasoles`
        : ""
    }${
      consolidadoFinalGuardar.totalFloresOrquidea > 0
        ? `, ${consolidadoFinalGuardar.totalFloresOrquidea} orquídeas`
        : ""
    }`;

    const res = await guardarCorteInventarioRosasAction({
      negocio: negNorm,
      resumenColores: consolidadoFinalGuardar.resumenColores,
      fotos: fotosNormalizadas,
      observaciones,
    });

    if (!res.ok) {
      setGuardando(false);
      setModoGuardadoFinal(null);
      setErrorMsg(res.error);
      return;
    }

    const nuevoHistorial = [res.corte, ...historial.filter((h) => h.id !== res.corte.id)];
    setUltimoCorte(res.corte);
    setHistorial(nuevoHistorial);

    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ ultimoCorte: res.corte, historial: nuevoHistorial })
      );
      window.dispatchEvent(new CustomEvent("eco:inventario-rosas-actualizado"));
    } catch {
      // Ignorar
    }

    // Paso de cierre: registrar/actualizar ofertas o actualizar sin ofertas
    const listaClaves = Object.keys(descuentosLimpios);
    const primerPct = listaClaves.length > 0 ? descuentosLimpios[listaClaves[0]!] ?? 10 : 10;
    const resOferta = await guardarColoresOfertaInventarioAction({
      negocio: negNorm,
      activo: modoOferta === "con_ofertas",
      porcentajeDescuento: primerPct,
      colores: modoOferta === "con_ofertas" ? listaClaves : [],
      descuentosPorColor: modoOferta === "con_ofertas" ? descuentosLimpios : {},
    });

    setGuardando(false);
    setModoGuardadoFinal(null);
    setFotosActuales([]);
    setObservaciones("");
    setMostrarPanelManual(false);
    setPasoNuevoInventario("conteo");

    if (!resOferta.ok) {
      setMensajeExito(
        `Inventario publicado (${resumenPublicacion}), pero no se pudieron actualizar las ofertas.`
      );
      setErrorOfertaMsg(resOferta.error);
      setMostrarEditorOfertasManual(true);
      return;
    }

    setOfertaActiva(resOferta.oferta.activo);
    setDescuentosOfertaPorClave(
      modoOferta === "con_ofertas" ? resOferta.oferta.descuentosPorColor || descuentosLimpios : {}
    );
    setMensajeExito(
      modoOferta === "con_ofertas"
        ? `Inventario publicado (${resumenPublicacion}) con ${listaClaves.length} oferta(s) activas en tienda.`
        : `Inventario publicado (${resumenPublicacion}) y tienda actualizada sin ofertas.`
    );
  };

  const columnasHistorial = useMemo<ColumnaDataGrid<CorteInventarioRosas>[]>(
    () => [
      {
        id: "fecha",
        encabezado: "Fecha y Hora del Corte",
        valor: (c) => new Date(c.fechaCorte).getTime(),
        render: (c) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <strong style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--ct-1f1c19, #1F1C19)" }}>
              {formatearFechaCorteInventario(c.fechaCorte)}
            </strong>
            <span style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>
              Por: {c.registradoNombre}
            </span>
          </div>
        ),
      },
      {
        id: "total",
        encabezado: "Total",
        valor: (c) => Number(c.totalPaquetes) || 0,
        render: (c) => {
          const cons = consolidarVariedadesDesdeFotos(c.fotos || [], catalogoVariedades);
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "2.5px 8px",
                  borderRadius: "999px",
                  background: "var(--cf-f2f6f3, #F2F6F3)",
                  border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                  color: "var(--ct-2b4a36, #2B4A36)",
                  fontWeight: 600,
                  fontSize: "0.75rem",
                  width: "fit-content",
                }}
              >
                {cons.totalPaquetes > 0 ? cons.totalPaquetes : c.totalPaquetes} paq.
              </span>
              {cons.totalGirasoles > 0 && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: "var(--cf-fefce8, #FEFCE8)",
                    border: "1px solid #FDE047",
                    color: "var(--ct-854d0e, #854D0E)",
                    fontWeight: 600,
                    fontSize: "0.71rem",
                    width: "fit-content",
                  }}
                >
                  🌻 {cons.totalGirasoles} girasoles
                </span>
              )}
              {cons.totalFloresOrquidea > 0 && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: "var(--cf-faf5ff, #FAF5FF)",
                    border: "1px solid var(--cb-e9d5ff, #E9D5FF)",
                    color: "var(--ct-6b21a8, #6B21A8)",
                    fontWeight: 600,
                    fontSize: "0.71rem",
                    width: "fit-content",
                  }}
                >
                  🌺 {cons.totalFloresOrquidea} orquídeas
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "desglose",
        encabezado: "Consolidado por Variedad",
        valor: (c) => formatearTextoConsolidadoVariedades(c, catalogoVariedades),
        render: (c) => (
          <span style={{ fontSize: "0.8rem", color: "var(--ct-3a3530, #3A3530)" }}>
            {formatearTextoConsolidadoVariedades(c, catalogoVariedades)}
          </span>
        ),
      },
      {
        id: "fotos",
        encabezado: "Fotos / Manual",
        valor: (c) => (Array.isArray(c.fotos) ? c.fotos.length : 0),
        render: (c) => {
          const fotosConImg = Array.isArray(c.fotos)
            ? c.fotos.filter((f) => f.imagenUrl).length
            : 0;
          const lotesManuales = Array.isArray(c.fotos)
            ? c.fotos.filter((f) => !f.imagenUrl).length
            : 0;
          return (
            <span style={{ fontSize: "0.76rem", color: "var(--ct-6e6861, #6E6861)" }}>
              {fotosConImg} foto(s){lotesManuales > 0 ? ` + ${lotesManuales} manual` : ""}
            </span>
          );
        },
      },
    ],
    [catalogoVariedades]
  );

  const variedadesColorManual = useMemo(
    () => obtenerVariedadesPorColor(catalogoVariedades, manualColor),
    [catalogoVariedades, manualColor]
  );

  const variedadesColorInline = useMemo(
    () => obtenerVariedadesPorColor(catalogoVariedades, inlineColor),
    [catalogoVariedades, inlineColor]
  );

  const hayAnalisisEnCurso = useMemo(
    () => Object.values(analizandoFotoIds).some(Boolean),
    [analizandoFotoIds]
  );

  const renderSelectorOfertas = (
    stockRef: {
      stockPorColor: Map<string, number>;
      stockGirasoles: number;
      stockOrquideas: Map<string, number>;
    },
    opciones: { tieneReferenciaStock: boolean; esPasoCierre: boolean }
  ) => {
    const obtenerStockClaveOferta = (clave: string): number => {
      if (clave === "girasol") return stockRef.stockGirasoles;
      if (clave.startsWith("orquidea_")) {
        return stockRef.stockOrquideas.get(normalizarColorOrquideaClave(clave.slice(9))) ?? 0;
      }
      return stockRef.stockPorColor.get(normalizarClaveColorRosaPersonalizacion(clave)) ?? 0;
    };

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
        {/* 1. Rosas por color */}
        <div>
          <span
            style={{
              display: "block",
              fontSize: "0.73rem",
              fontWeight: 700,
              color: "var(--ct-57524c, #57524C)",
              marginBottom: "6px",
            }}
          >
            🌹 Rosas en oferta (toca para activar y ajusta el % abajo):
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
            {[...categoriasColores]
              .sort((a, b) => {
                const sa = stockRef.stockPorColor.get(normalizarClaveColorRosaPersonalizacion(a.clave)) ?? 0;
                const sb = stockRef.stockPorColor.get(normalizarClaveColorRosaPersonalizacion(b.clave)) ?? 0;
                if ((sa > 0) !== (sb > 0)) return sa > 0 ? -1 : 1;
                return 0;
              })
              .map((col) => {
                const claveNorm = normalizarClaveColorRosaPersonalizacion(col.clave);
                const enStockCant = stockRef.stockPorColor.get(claveNorm) ?? 0;
                const pctIndiv = descuentosOfertaPorClave[claveNorm] ?? 0;
                const seleccionado = pctIndiv > 0;
                return (
                  <button
                    key={col.clave}
                    type="button"
                    onClick={() => toggleColorOferta(claveNorm)}
                    aria-pressed={seleccionado}
                    title={
                      enStockCant > 0
                        ? `${col.etiqueta} (${enStockCant} paq. en inventario) — clic para ${seleccionado ? "quitar de" : "marcar en"} oferta`
                        : `${col.etiqueta} (sin stock en este conteo)`
                    }
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "6px 11px",
                      borderRadius: "999px",
                      border: seleccionado
                        ? "2px solid #9D174D"
                        : enStockCant > 0
                          ? "1px solid var(--cb-ceddd3, #CEDDD3)"
                          : "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                      background: seleccionado
                        ? "#BE185D"
                        : enStockCant > 0
                          ? "var(--cf-ffffff, #FFFFFF)"
                          : "var(--cf-faf8f5, #FAF8F5)",
                      color: seleccionado
                        ? "#FFFFFF"
                        : enStockCant > 0
                          ? "var(--ct-1f1c19, #1F1C19)"
                          : "var(--ct-847d74, #847D74)",
                      fontSize: "0.75rem",
                      fontWeight: seleccionado ? 700 : 600,
                      cursor: "pointer",
                      opacity: !seleccionado && opciones.tieneReferenciaStock && enStockCant === 0 ? 0.72 : 1,
                    }}
                  >
                    <span
                      style={{
                        width: "11px",
                        height: "11px",
                        borderRadius: "999px",
                        background: col.colorHex,
                        border: seleccionado
                          ? "1.5px solid var(--cb-ffffff, #FFFFFF)"
                          : "1px solid var(--cb-000000-a200, rgba(0,0,0,0.2))",
                        flexShrink: 0,
                      }}
                    />
                    <span>{col.etiqueta}</span>
                    {enStockCant > 0 && (
                      <span
                        style={{
                          fontSize: "0.68rem",
                          color: seleccionado ? "#FCE7F3" : "var(--ct-2b4a36, #2B4A36)",
                          fontWeight: 700,
                        }}
                      >
                        ({enStockCant} paq.)
                      </span>
                    )}
                    {seleccionado && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "2px",
                          padding: "1px 6px",
                          borderRadius: "999px",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-9d174d, #9D174D)",
                          fontSize: "0.65rem",
                          fontWeight: 800,
                        }}
                      >
                        -{pctIndiv}%
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </div>

        {/* 2. Girasoles y 3. Orquídeas (5 colores) en oferta */}
        <div>
          <span
            style={{
              display: "block",
              fontSize: "0.73rem",
              fontWeight: 700,
              color: "var(--ct-57524c, #57524C)",
              marginBottom: "6px",
            }}
          >
            🌻 Girasoles y 🌺 Orquídeas en oferta:
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "7px" }}>
            {(() => {
              const pctGir = descuentosOfertaPorClave.girasol ?? 0;
              const selGir = pctGir > 0;
              return (
                <button
                  type="button"
                  onClick={() => toggleColorOferta("girasol")}
                  aria-pressed={selGir}
                  title={
                    stockRef.stockGirasoles > 0
                      ? `Girasoles (${stockRef.stockGirasoles} unid. en inventario)`
                      : "Girasoles (sin stock en este conteo)"
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 11px",
                    borderRadius: "999px",
                    border: selGir
                      ? "2px solid #9D174D"
                      : stockRef.stockGirasoles > 0
                        ? "1px solid #FDE047"
                        : "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                    background: selGir
                      ? "#BE185D"
                      : stockRef.stockGirasoles > 0
                        ? "var(--cf-fefce8, #FEFCE8)"
                        : "var(--cf-faf8f5, #FAF8F5)",
                    color: selGir
                      ? "#FFFFFF"
                      : stockRef.stockGirasoles > 0
                        ? "var(--ct-854d0e, #854D0E)"
                        : "var(--ct-847d74, #847D74)",
                    fontSize: "0.75rem",
                    fontWeight: selGir ? 700 : 600,
                    cursor: "pointer",
                    opacity: !selGir && opciones.tieneReferenciaStock && stockRef.stockGirasoles === 0 ? 0.78 : 1,
                  }}
                >
                  <span>🌻</span>
                  <span>Girasoles</span>
                  {stockRef.stockGirasoles > 0 && (
                    <span
                      style={{
                        fontSize: "0.68rem",
                        color: selGir ? "#FCE7F3" : "var(--ct-854d0e, #854D0E)",
                        fontWeight: 700,
                      }}
                    >
                      ({stockRef.stockGirasoles} unid.)
                    </span>
                  )}
                  {selGir && (
                    <span
                      style={{
                        padding: "1px 6px",
                        borderRadius: "999px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-9d174d, #9D174D)",
                        fontSize: "0.65rem",
                        fontWeight: 800,
                      }}
                    >
                      -{pctGir}%
                    </span>
                  )}
                </button>
              );
            })()}

            {COLORES_ORQUIDEA_CYMBIDIUM.map((orq) => {
              const claveOrq = `orquidea_${orq.clave}`;
              const stockOrq = stockRef.stockOrquideas.get(orq.clave) ?? 0;
              const pctOrq = descuentosOfertaPorClave[claveOrq] ?? 0;
              const selOrq = pctOrq > 0;
              return (
                <button
                  key={claveOrq}
                  type="button"
                  onClick={() => toggleColorOferta(claveOrq)}
                  aria-pressed={selOrq}
                  title={
                    stockOrq > 0
                      ? `${orq.etiqueta} (${stockOrq} orquídeas en inventario)`
                      : `${orq.etiqueta} (sin stock en este conteo)`
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 11px",
                    borderRadius: "999px",
                    border: selOrq
                      ? "2px solid #9D174D"
                      : stockOrq > 0
                        ? "1px solid var(--cb-d8b4fe, #D8B4FE)"
                        : "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                    background: selOrq
                      ? "#BE185D"
                      : stockOrq > 0
                        ? "var(--cf-faf5ff, #FAF5FF)"
                        : "var(--cf-faf8f5, #FAF8F5)",
                    color: selOrq
                      ? "#FFFFFF"
                      : stockOrq > 0
                        ? "var(--ct-581c87, #581C87)"
                        : "var(--ct-847d74, #847D74)",
                    fontSize: "0.75rem",
                    fontWeight: selOrq ? 700 : 600,
                    cursor: "pointer",
                    opacity: !selOrq && opciones.tieneReferenciaStock && stockOrq === 0 ? 0.78 : 1,
                  }}
                >
                  <span
                    style={{
                      width: "11px",
                      height: "11px",
                      borderRadius: "999px",
                      background: orq.colorHex,
                      border: selOrq
                        ? "1.5px solid var(--cb-ffffff, #FFFFFF)"
                        : "1px solid var(--cb-000000-a220, rgba(0,0,0,0.22))",
                      flexShrink: 0,
                    }}
                  />
                  <span>{orq.etiqueta}</span>
                  {stockOrq > 0 && (
                    <span
                      style={{
                        fontSize: "0.68rem",
                        color: selOrq ? "#FCE7F3" : "var(--ct-6b21a8, #6B21A8)",
                        fontWeight: 700,
                      }}
                    >
                      ({stockOrq} unid.)
                    </span>
                  )}
                  {selOrq && (
                    <span
                      style={{
                        padding: "1px 6px",
                        borderRadius: "999px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-9d174d, #9D174D)",
                        fontSize: "0.65rem",
                        fontWeight: 800,
                      }}
                    >
                      -{pctOrq}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Editor individual de % de descuento por cada color o flor seleccionado */}
        {clavesOfertaActivas.length > 0 && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              background: "var(--cf-fdf2f8, #FDF2F8)",
              border: "1px solid var(--cb-fbcfe8, #FBCFE8)",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <span style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--ct-9d174d, #9D174D)" }}>
              Porcentaje de descuento por cada color / flor seleccionado:
            </span>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(220px, 100%), 1fr))",
                gap: "8px",
              }}
            >
              {clavesOfertaActivas.map((clave) => {
                const pctActual = descuentosOfertaPorClave[clave] ?? 10;
                const etiqueta = obtenerEtiquetaClaveOferta(clave);
                const hex = obtenerColorHexClaveOferta(clave);
                const stockClave = obtenerStockClaveOferta(clave);
                return (
                  <div
                    key={`desc-${clave}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      padding: "6px 9px",
                      borderRadius: "9px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-f9a8d4, #F9A8D4)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0, flexWrap: "wrap" }}>
                      {clave === "girasol" ? (
                        <span style={{ fontSize: "0.82rem" }}>🌻</span>
                      ) : (
                        <span
                          style={{
                            width: "11px",
                            height: "11px",
                            borderRadius: "999px",
                            background: hex,
                            border: "1px solid var(--cb-000000-a220, rgba(0,0,0,0.22))",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          color: "var(--ct-1f1c19, #1F1C19)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {etiqueta}
                      </span>
                      {opciones.tieneReferenciaStock && stockClave === 0 && (
                        <span
                          style={{
                            fontSize: "0.63rem",
                            fontWeight: 700,
                            padding: "1px 5px",
                            borderRadius: "999px",
                            background: "#FEF3C7",
                            color: "#92400E",
                          }}
                        >
                          Sin stock
                        </span>
                      )}
                    </div>

                    <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        step={1}
                        value={pctActual}
                        onChange={(e) => actualizarPorcentajeOfertaClave(clave, Number(e.target.value))}
                        aria-label={`Descuento porcentaje para ${etiqueta}`}
                        style={{
                          width: "52px",
                          padding: "3px 5px",
                          borderRadius: "6px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-faf8f5, #FAF8F5)",
                          fontSize: "0.78rem",
                          fontWeight: 800,
                          color: "var(--ct-9d174d, #9D174D)",
                          textAlign: "center",
                        }}
                      />
                      <span style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--ct-9d174d, #9D174D)" }}>%</span>
                      <button
                        type="button"
                        onClick={() => toggleColorOferta(clave)}
                        title={`Quitar ${etiqueta} de la oferta`}
                        aria-label={`Quitar ${etiqueta}`}
                        style={{
                          border: "none",
                          background: "transparent",
                          color: "var(--ct-9d174d, #9D174D)",
                          cursor: "pointer",
                          padding: "2px",
                          display: "inline-flex",
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {(opciones.esPasoCierre || ofertaActiva) && clavesOfertaActivas.length > 0 && (
          <div
            style={{
              fontSize: "0.73rem",
              color: "var(--ct-2b4a36, #2B4A36)",
              background: "var(--cf-f0fdf4, #F0FDF4)",
              border: "1px solid var(--cb-bbf7d0, #BBF7D0)",
              borderRadius: "8px",
              padding: "6px 10px",
              lineHeight: 1.4,
            }}
          >
            🔥 En tienda aplicará automáticamente:{" "}
            <strong>
              {clavesOfertaActivas
                .map((cl) => `${obtenerEtiquetaClaveOferta(cl)} (-${descuentosOfertaPorClave[cl]}%)`)
                .join(", ")}
            </strong>{" "}
            (siempre que conste con stock en el inventario vigente).
          </div>
        )}
        {mensajeOfertaOk && (
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ct-2b4a36, #2B4A36)" }}>
            ✓ {mensajeOfertaOk}
          </div>
        )}
        {errorOfertaMsg && (
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ct-991b1b, #991B1B)" }}>
            ⚠️ {errorOfertaMsg}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
      <style>{`@media (max-width: 767px) { .eco-inv-tabs-desktop { display: none !important; } }`}</style>

      {/* BARRA DE PESTAÑAS SOLO EN ESCRITORIO/TABLET (>=768px). En móvil vista simple directa. */}
      {!esMovil && (
        <div
          className="eco-inv-tabs-desktop"
          style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}
        >
          <button
            type="button"
            onClick={() => setPestanaActiva("conteo")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 13px",
              borderRadius: "8px",
              border: pestanaActiva === "conteo" ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: pestanaActiva === "conteo" ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
              color: pestanaActiva === "conteo" ? "#FAF8F5" : "var(--ct-57524c, #57524C)",
              fontSize: "0.79rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Camera size={14} />
            <span>Conteo e Inventario</span>
          </button>

          <button
            type="button"
            onClick={() => setPestanaActiva("catalogo")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 13px",
              borderRadius: "8px",
              border: pestanaActiva === "catalogo" ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: pestanaActiva === "catalogo" ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
              color: pestanaActiva === "catalogo" ? "#FAF8F5" : "var(--ct-57524c, #57524C)",
              fontSize: "0.79rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <BookOpen size={14} />
            <span>Catálogo Variedades ({catalogoVariedades.length})</span>
          </button>
        </div>
      )}

      {!esMovil && pestanaActiva === "catalogo" ? (
        <CatalogoVariedadesRosas
          negocio={negNorm}
          catalogo={catalogoVariedades}
          onCatalogoActualizado={(nuevo) => setCatalogoVariedades(nuevo)}
          categoriasColores={categoriasColores}
          onCategoriasActualizadas={setCategoriasColores}
          migracionPendiente={migracionCatalogoPendiente}
        />
      ) : (
        <>
          {/* 1. PRIMERO AL INGRESAR: CREAR NUEVO INVENTARIO (MANUAL O CON FOTOS + EDICIÓN MANUAL) -> CIERRE CON/SIN OFERTAS */}
          <div
            ref={nuevoInventarioRef}
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border:
                pasoNuevoInventario === "ofertas"
                  ? "1.5px solid var(--cb-fbcfe8, #FBCFE8)"
                  : "1.5px solid var(--cb-ceddd3, #CEDDD3)",
              borderLeft:
                pasoNuevoInventario === "ofertas" ? "4px solid #BE185D" : "4px solid #2F4737",
              borderRadius: "12px",
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              boxSizing: "border-box",
              maxWidth: "100%",
            }}
          >
            {/* Cabecera del flujo Nuevo Inventario + indicador de pasos */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: "0.96rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                  {pasoNuevoInventario === "ofertas"
                    ? "Paso 2 · Registrar o Actualizar Ofertas"
                    : "Nuevo Inventario"}
                </h2>
                <span style={{ fontSize: "0.75rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.35 }}>
                  {pasoNuevoInventario === "ofertas"
                    ? "Elige los colores o flores con descuento para este nuevo inventario, o publícalo sin ofertas."
                    : "Elige cómo registrar el conteo de hoy: subiendo fotos (con IA + edición manual) o ingresando manualmente."}
                </span>
              </div>

              {(fotosActuales.length > 0 || mostrarPanelManual) && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: pasoNuevoInventario === "conteo" ? "#2F4737" : "var(--cf-f2f6f3, #F2F6F3)",
                      color: pasoNuevoInventario === "conteo" ? "#FFFFFF" : "var(--ct-2b4a36, #2B4A36)",
                      border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                      fontSize: "0.71rem",
                      fontWeight: 700,
                    }}
                  >
                    {pasoNuevoInventario === "ofertas" && <Check size={11} />}
                    <span>1. Conteo</span>
                  </span>
                  <ArrowRight size={12} color="#847D74" />
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: pasoNuevoInventario === "ofertas" ? "#BE185D" : "var(--cf-f8f7f4, #F8F7F4)",
                      color: pasoNuevoInventario === "ofertas" ? "#FFFFFF" : "var(--ct-6e6861, #6E6861)",
                      border:
                        pasoNuevoInventario === "ofertas"
                          ? "1px solid #9D174D"
                          : "1px solid var(--cb-e6e2da, #E6E2DA)",
                      fontSize: "0.71rem",
                      fontWeight: 700,
                    }}
                  >
                    <Tag size={11} />
                    <span>2. Ofertas</span>
                  </span>
                </div>
              )}
            </div>

            {/* Aviso compacto si han pasado > 15 horas sin inventario (no desplaza las opciones de creación) */}
            {vigenciaInventario.requiereAlerta && pasoNuevoInventario === "conteo" && (
              <div
                role="alert"
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "var(--cf-fffbeb, #FFFBEB)",
                  border: "1px solid #F59E0B",
                  color: "var(--ct-78350f, #78350F)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  flexWrap: "wrap",
                  boxSizing: "border-box",
                  maxWidth: "100%",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "8px",
                    flex: "1 1 200px",
                    minWidth: 0,
                  }}
                >
                  <AlertTriangle size={16} color="#D97706" style={{ flexShrink: 0, marginTop: "2px" }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0, flex: 1 }}>
                    <strong style={{ fontSize: "0.8rem", color: "var(--ct-92400e, #92400E)", lineHeight: 1.35 }}>
                      {vigenciaInventario.horasDesdeUltimoCorte === null
                        ? "Inventario pendiente (sin registro previo)"
                        : `Han pasado ${vigenciaInventario.horasDesdeUltimoCorte}h desde el último inventario (límite ${vigenciaInventario.horasLimite}h)`}
                    </strong>
                    {mensajeAlertaEquipo && (
                      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-2b4a36, #2B4A36)" }}>
                        ✓ {mensajeAlertaEquipo}
                      </span>
                    )}
                    {errorAlertaEquipo && (
                      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-991b1b, #991B1B)" }}>
                        ⚠ {errorAlertaEquipo}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleAlertarEquipoAhora()}
                  disabled={enviandoAlertaEquipo}
                  title="Enviar notificación Push y alerta en campana a todo el equipo"
                  aria-label="Notificar equipo"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 11px",
                    borderRadius: "8px",
                    border: "1px solid #D97706",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-92400e, #92400E)",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: enviandoAlertaEquipo ? "wait" : "pointer",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  {enviandoAlertaEquipo ? <Loader2 size={13} /> : <Bell size={13} />}
                  <span>Notificar equipo</span>
                </button>
              </div>
            )}



          {migracionPendiente && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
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
                Ejecuta la migración{" "}
                <code>20261115000010_herramientas_taller_inventario_inmediata_y_entregas_iess.sql</code>{" "}
                en Supabase para habilitar la persistencia del inventario.
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "var(--cf-faf2f2, #FAF2F2)",
                border: "1px solid var(--cb-e5caca, #E5CACA)",
                color: "var(--ct-8a2e2e, #8A2E2E)",
                fontSize: "0.79rem",
              }}
            >
              {errorMsg}
            </div>
          )}

          {mensajeExito && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "var(--cf-f2f6f3, #F2F6F3)",
                border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                color: "var(--ct-2b4a36, #2B4A36)",
                fontSize: "0.8rem",
                display: "flex",
                alignItems: "center",
                gap: "7px",
              }}
            >
              <CheckCircle2 size={15} />
              <span>{mensajeExito}</span>
            </div>
          )}

          {fotoEliminadaReciente && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "var(--cf-faf6ee, #FAF6EE)",
                border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                color: "var(--ct-745622, #745622)",
                fontSize: "0.79rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <span>
                Se quitó {fotoEliminadaReciente.foto.esManual || !fotoEliminadaReciente.foto.imagenUrl
                  ? "el lote manual"
                  : `la Foto #${fotoEliminadaReciente.indice + 1}`}.
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  onClick={handleDeshacerQuitarFoto}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "7px",
                    border: "1px solid #745622",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-745622, #745622)",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Deshacer
                </button>
                <button
                  type="button"
                  onClick={() => setFotoEliminadaReciente(null)}
                  aria-label="Cerrar aviso"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--ct-745622, #745622)",
                    cursor: "pointer",
                    padding: "2px",
                    display: "inline-flex",
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

            {/* AVISO DE CONSERVACIÓN: ORQUÍDEAS, GIRASOLES, GERBERAS Y LIRIOS DEL INVENTARIO ACTUAL */}
            {pasoNuevoInventario === "conteo" &&
              floresPersistentesPrevias.length > 0 &&
              !yaIncluyeFloresPersistentesEnBorrador && (
                <div
                  style={{
                    padding: "11px 14px",
                    borderRadius: "10px",
                    background: "#FAF5FF",
                    border: "1px solid #E9D5FF",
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
                      flexWrap: "wrap",
                    }}
                  >
                    <strong style={{ fontSize: "0.8rem", color: "#581C87" }}>
                      🌺 Otras flores actuales: Orquídeas, Girasoles, Gerberas y Lirios ({floresPersistentesPrevias.length}) — ¿mantener o cambiar?
                    </strong>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: "#581C87",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={mantenerFloresPersistentes}
                          onChange={(e) => setMantenerFloresPersistentes(e.target.checked)}
                        />
                        <span>Mantener</span>
                      </label>
                      <button
                        type="button"
                        onClick={cargarFloresPersistentesParaEditar}
                        style={{
                          padding: "5px 10px",
                          borderRadius: "7px",
                          border: "1px solid #C084FC",
                          background: "#FFFFFF",
                          color: "#6B21A8",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Cambiar
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {floresPersistentesPrevias.map((v, idx) => (
                      <span
                        key={`${v.tipoFlor}-${v.colorClave}-${idx}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "3px 8px",
                          borderRadius: "999px",
                          background: "#FFFFFF",
                          border: "1px solid #E9D5FF",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          color: "#4C1D95",
                        }}
                      >
                        {v.imagenUrl && (
                          <img
                            src={v.imagenUrl}
                            alt={v.variedadNombre}
                            style={{ width: "16px", height: "16px", borderRadius: "50%", objectFit: "cover" }}
                          />
                        )}
                        <span>{v.variedadNombre}:</span>
                        <strong>
                          {v.tipoFlor === "orquidea"
                            ? `${v.numeroFlores ?? v.cantidad} fl.`
                            : `${v.cantidad}`}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {/* BARRA UNIFICADA DE INVENTARIO: TOMAR FOTOS · SUBIR FOTOS · MANUAL · EDITAR ÚLTIMO */}
            {pasoNuevoInventario === "conteo" && fotosActuales.length === 0 && (
              <div
                style={{
                  padding: "13px 14px",
                  borderRadius: "10px",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <span style={{ fontSize: "0.75rem", color: "var(--ct-6e6861, #6E6861)" }}>
                  Las fotos cuentan las <strong>rosas</strong> con IA. Las demás flores (orquídeas, girasoles, gerberas y lirios) se conservan del último inventario salvo que elijas cambiarlas o uses <strong>Editar Último</strong>.
                </span>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <label
                    title="Tomar fotos de los bonches de rosas"
                    aria-label="Tomar Fotos"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 13px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-221e1b, #221E1B)",
                      background: "#221E1B",
                      color: "#FAF8F5",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: subiendoFotos ? "wait" : "pointer",
                    }}
                  >
                    {subiendoFotos ? <Loader2 size={14} /> : <Camera size={14} />}
                    <span>Tomar Fotos</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => void handleSeleccionarFotos(e)}
                      disabled={subiendoFotos}
                      style={{ display: "none" }}
                    />
                  </label>

                  <label
                    title="Subir fotos de rosas desde galería o WhatsApp"
                    aria-label="Subir Fotos"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 13px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: subiendoFotos ? "wait" : "pointer",
                    }}
                  >
                    {subiendoFotos ? <Loader2 size={14} /> : <Upload size={14} />}
                    <span>Subir Fotos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handleSeleccionarFotos(e)}
                      disabled={subiendoFotos}
                      style={{ display: "none" }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setMostrarPanelManual((prev) => !prev)}
                    title="Ingresar inventario manualmente sin fotos"
                    aria-label="Manual"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 13px",
                      borderRadius: "8px",
                      border: mostrarPanelManual ? "1px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: mostrarPanelManual ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                      color: mostrarPanelManual ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <ClipboardList size={14} />
                    <span>{mostrarPanelManual ? "Ocultar Manual" : "Manual"}</span>
                  </button>

                  {ultimoCorte && (
                    <button
                      type="button"
                      onClick={cargarUltimoInventarioCompleto}
                      title="Cargar el último inventario completo (incluyendo rosas) para editarlo"
                      aria-label="Editar Último"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 13px",
                        borderRadius: "8px",
                        border: "1px solid #C8A25A",
                        background: "#FAF6EE",
                        color: "#745622",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <RefreshCw size={14} />
                      <span>Editar Último</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* BARRA COMPACTA CUANDO YA HAY FOTOS O LOTES EN EL CONTEO ACTUAL */}
            {pasoNuevoInventario === "conteo" && fotosActuales.length > 0 && (
              <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" }}>
                <label
                  title="Tomar foto directa de los bonches u orquídeas"
                  aria-label="Tomar Foto"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 13px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-221e1b, #221E1B)",
                    background: "#221E1B",
                    color: "#FAF8F5",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: subiendoFotos ? "wait" : "pointer",
                  }}
                >
                  {subiendoFotos ? <Loader2 size={14} /> : <Camera size={14} />}
                  <span>Tomar Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => void handleSeleccionarFotos(e)}
                    disabled={subiendoFotos}
                    style={{ display: "none" }}
                  />
                </label>

                <label
                  title="Subir una o varias fotos desde galería o WhatsApp"
                  aria-label="Subir Fotos"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 13px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-221e1b, #221E1B)",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: subiendoFotos ? "wait" : "pointer",
                  }}
                >
                  {subiendoFotos ? <Loader2 size={14} /> : <Upload size={14} />}
                  <span>Subir Fotos</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handleSeleccionarFotos(e)}
                    disabled={subiendoFotos}
                    style={{ display: "none" }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setMostrarPanelManual((prev) => !prev)}
                  title="Agregar rosas, girasoles u orquídeas manualmente"
                  aria-label="Agregar Manual"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "7px 12px",
                    borderRadius: "8px",
                    border: mostrarPanelManual ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: mostrarPanelManual ? "var(--cf-f1efea, #F1EFEA)" : "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-221e1b, #221E1B)",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Plus size={14} />
                  <span>Agregar Manual</span>
                </button>
              </div>
            )}

            {/* PANEL RÁPIDO PARA AGREGAR ROSAS / GIRASOLES / ORQUÍDEAS MANUALMENTE */}
            {pasoNuevoInventario === "conteo" && mostrarPanelManual && (
              <form
                onSubmit={handleAgregarPaqueteManualSinFoto}
                style={{
                  padding: "13px 15px",
                  borderRadius: "10px",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "11px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <strong style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--ct-1f1c19, #1F1C19)" }}>
                      Agregar Rosas, Girasoles, Orquídeas, Gerberas o Lirios Manualmente
                    </strong>
                    <button
                      type="button"
                      onClick={() => setMostrarPanelManual(false)}
                      title="Cerrar panel manual"
                      aria-label="Cerrar panel manual"
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "var(--ct-847d74, #847D74)",
                        cursor: "pointer",
                        padding: "2px",
                        display: "inline-flex",
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setManualTipoFlor("rosa");
                        setManualColor("rojo");
                        setManualCantidad(1);
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: manualTipoFlor === "rosa" ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: manualTipoFlor === "rosa" ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                        color: manualTipoFlor === "rosa" ? "#FAF8F5" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      🌹 Rosas (Paq.)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualTipoFlor("girasol");
                        setManualColor("girasol");
                        setManualCantidad(10);
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: manualTipoFlor === "girasol" ? "1px solid #854D0E" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: manualTipoFlor === "girasol" ? "#854D0E" : "var(--cf-ffffff, #FFFFFF)",
                        color: manualTipoFlor === "girasol" ? "#FEFCE8" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      🌻 Girasoles
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualTipoFlor("orquidea");
                        setManualColor("blanco");
                        setManualCantidad(1);
                        setManualNumeroFlores(9);
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: manualTipoFlor === "orquidea" ? "1px solid #6B21A8" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: manualTipoFlor === "orquidea" ? "#6B21A8" : "var(--cf-ffffff, #FFFFFF)",
                        color: manualTipoFlor === "orquidea" ? "#FAF5FF" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      🌺 Orquídeas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualTipoFlor("gerbera");
                        setManualColor("rojo");
                        setManualCantidad(10);
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: manualTipoFlor === "gerbera" ? "1px solid #BE185D" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: manualTipoFlor === "gerbera" ? "#BE185D" : "var(--cf-ffffff, #FFFFFF)",
                        color: manualTipoFlor === "gerbera" ? "#FDF2F8" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      🌼 Gerberas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualTipoFlor("lirio");
                        setManualColor("blanco");
                        setManualCantidad(5);
                      }}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "7px",
                        border: manualTipoFlor === "lirio" ? "1px solid #0F766E" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: manualTipoFlor === "lirio" ? "#0F766E" : "var(--cf-ffffff, #FFFFFF)",
                        color: manualTipoFlor === "lirio" ? "#F0FDFA" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      🌸 Lirios
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "10px",
                    alignItems: "end",
                  }}
                >
                  {manualTipoFlor !== "girasol" && (
                    <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                      Color
                      <select
                        value={manualColor}
                        onChange={(e) => setManualColor(e.target.value)}
                        style={{
                          padding: "7px 10px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          fontSize: "0.8rem",
                          color: "var(--ct-1f1c19, #1F1C19)",
                        }}
                      >
                        {(manualTipoFlor === "orquidea"
                          ? COLORES_ORQUIDEA_CYMBIDIUM
                          : manualTipoFlor === "gerbera"
                            ? COLORES_GERBERA_ESTANDAR
                            : manualTipoFlor === "lirio"
                              ? COLORES_LIRIO_ESTANDAR
                              : categoriasColores
                        ).map((c) => (
                          <option key={c.clave} value={c.clave}>
                            {c.etiqueta}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {manualTipoFlor === "rosa" && (
                    <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                      Variedad
                      <select
                        value={manualVariedadId}
                        onChange={(e) => setManualVariedadId(e.target.value)}
                        style={{
                          padding: "7px 10px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          fontSize: "0.8rem",
                          color: "var(--ct-1f1c19, #1F1C19)",
                        }}
                      >
                        {variedadesColorManual.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.esDefecto ? `★ ${v.nombre}` : v.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {manualTipoFlor === "orquidea" ? (
                    <>
                      <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 700, color: "var(--ct-6b21a8, #6B21A8)" }}>
                        Nº de Orquídeas (flores)
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={manualNumeroFlores}
                          onChange={(e) =>
                            setManualNumeroFlores(Math.max(1, Number(e.target.value) || 1))
                          }
                          style={{
                            padding: "7px 10px",
                            borderRadius: "8px",
                            border: "1.5px solid #C084FC",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            fontSize: "0.81rem",
                            fontWeight: 700,
                            color: "var(--ct-581c87, #581C87)",
                          }}
                        />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                        Varas (opcional)
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={manualCantidad}
                          onChange={(e) => setManualCantidad(Math.max(1, Number(e.target.value) || 1))}
                          style={{
                            padding: "7px 10px",
                            borderRadius: "8px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            fontSize: "0.81rem",
                            color: "var(--ct-1f1c19, #1F1C19)",
                          }}
                        />
                      </label>
                    </>
                  ) : (
                    <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                      {manualTipoFlor === "girasol"
                        ? "Nº de Girasoles (unidades)"
                        : manualTipoFlor === "gerbera"
                          ? "Nº de Gerberas (unidades)"
                          : manualTipoFlor === "lirio"
                            ? "Nº de Lirios (varas)"
                            : "Paquetes (Bonches)"}
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={manualCantidad}
                        onChange={(e) => setManualCantidad(Math.max(1, Number(e.target.value) || 1))}
                        style={{
                          padding: "7px 10px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          fontSize: "0.81rem",
                          color: "var(--ct-1f1c19, #1F1C19)",
                        }}
                      />
                    </label>
                  )}

                  <button
                    type="submit"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "5px",
                      padding: "8px 13px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#2F4737",
                      color: "#FFFFFF",
                      fontSize: "0.79rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Plus size={14} />
                    <span>Agregar</span>
                  </button>
                </div>
              </form>
            )}

            {/* TARJETAS INDIVIDUALES POR FOTO O LOTE MANUAL */}
            {pasoNuevoInventario === "conteo" && fotosActuales.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {fotosActuales.map((foto, idx) => {
                  const analizando = Boolean(analizandoFotoIds[foto.id]);
                  const items =
                    foto.itemsVariedad && foto.itemsVariedad.length > 0
                      ? foto.itemsVariedad
                      : convertirConteoColoresAItemsVariedad(
                          foto.conteoColores,
                          catalogoVariedades,
                          "ia"
                        );
                  const subtotalRosas = items
                    .filter((it) => it.tipoFlor !== "orquidea" && it.tipoFlor !== "girasol")
                    .reduce((acc, it) => acc + (Number(it.cantidad) || 0), 0);
                  const subtotalGirasoles = items
                    .filter((it) => it.tipoFlor === "girasol")
                    .reduce((acc, it) => acc + (Number(it.cantidad) || 0), 0);
                  const subtotalOrqFlores = items
                    .filter((it) => it.tipoFlor === "orquidea")
                    .reduce((acc, it) => acc + (Number(it.numeroFlores ?? it.cantidad) || 0), 0);

                  return (
                    <div
                      key={foto.id}
                      style={{
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        borderRadius: "10px",
                        padding: "12px",
                        background: "var(--cf-f8f7f4, #F8F7F4)",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "12px",
                        alignItems: "flex-start",
                        maxWidth: "100%",
                        boxSizing: "border-box",
                      }}
                    >
                      {foto.imagenUrl && (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "6px",
                            flex: "1 1 150px",
                            maxWidth: "200px",
                            minWidth: 0,
                          }}
                        >
                          <img
                            src={foto.imagenUrl}
                            alt={`Foto inventario ${idx + 1}`}
                            style={{
                              width: "100%",
                              height: "144px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            }}
                          />
                          {/^https?:\/\//i.test(foto.imagenUrl) && (
                            <button
                              type="button"
                              onClick={() => void analizarFotoIndividualConIa(foto.id, foto.imagenUrl)}
                              disabled={analizando}
                              title="Volver a contar esta fotografía con ARIA IA"
                              aria-label="Recontar con IA"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "5px",
                                padding: "5px 9px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-221e1b, #221E1B)",
                                fontSize: "0.73rem",
                                fontWeight: 600,
                                cursor: analizando ? "wait" : "pointer",
                              }}
                            >
                              {analizando ? <Loader2 size={12} /> : <Sparkles size={12} />}
                              <span>{analizando ? "Contando..." : "Recontar IA"}</span>
                            </button>
                          )}
                        </div>
                      )}

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "9px",
                          flex: "999 1 250px",
                          minWidth: 0,
                          width: "100%",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <strong style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--ct-1f1c19, #1F1C19)" }}>
                              {foto.esManual || !foto.imagenUrl
                                ? "Conteo Manual (Sin Foto)"
                                : `Foto #${idx + 1}`}
                              {" — "}
                              {[
                                subtotalRosas > 0 ? `${subtotalRosas} paq. rosas` : "",
                                subtotalGirasoles > 0 ? `${subtotalGirasoles} girasoles` : "",
                                subtotalOrqFlores > 0 ? `${subtotalOrqFlores} orquídeas` : "",
                              ]
                                .filter(Boolean)
                                .join(" · ") || "0"}
                            </strong>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                fontSize: "0.73rem",
                                color: analizando ? "var(--ct-2f4737, #2F4737)" : "var(--ct-6e6861, #6E6861)",
                              }}
                            >
                              <Bot size={12} />
                              {analizando
                                ? "ARIA analizando rosas y orquídeas..."
                                : foto.notaIa || "Cambia la variedad o ajusta con +/-"}
                            </span>
                          </div>

                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() =>
                                setFotoAgregandoId((prev) => (prev === foto.id ? null : foto.id))
                              }
                              title="Agregar otra variedad o color en esta tarjeta"
                              aria-label="Agregar variedad"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "5px 9px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-221e1b, #221E1B)",
                                fontSize: "0.73rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              <Plus size={12} />
                              <span>Variedad</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleQuitarFotoConDeshacer(foto, idx)}
                              title="Quitar esta foto o lote"
                              aria-label="Quitar"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "5px 9px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-e5caca, #E5CACA)",
                                background: "var(--cf-faf2f2, #FAF2F2)",
                                color: "var(--ct-8a2e2e, #8A2E2E)",
                                fontSize: "0.73rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              <Trash2 size={12} />
                              <span>Quitar</span>
                            </button>
                          </div>
                        </div>

                        {/* Lista de variedades detectadas / agregadas con selector de variedad */}
                        {items.length > 0 ? (
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fill, minmax(min(215px, 100%), 1fr))",
                              gap: "8px",
                              minWidth: 0,
                            }}
                          >
                            {items.map((item) => {
                              const esOrq = item.tipoFlor === "orquidea";
                              const esGir = item.tipoFlor === "girasol";
                              const colDef = esOrq
                                ? COLORES_ORQUIDEA_CYMBIDIUM.find(
                                    (c) => c.clave === normalizarColorOrquideaClave(item.colorClave)
                                  )
                                : esGir
                                  ? { etiqueta: "Girasoles", colorHex: "#EAB308" }
                                  : categoriasColores.find((c) => c.clave === item.colorClave);
                              const opcionesVariedad =
                                esOrq || esGir
                                  ? []
                                  : obtenerVariedadesPorColor(catalogoVariedades, item.colorClave);

                              return (
                                <div
                                  key={item.id}
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "7px",
                                    padding: "9px 10px",
                                    borderRadius: "9px",
                                    background: "var(--cf-ffffff, #FFFFFF)",
                                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "8px",
                                      justifyContent: "space-between",
                                    }}
                                  >
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0, flex: 1 }}>
                                      {item.imagenUrl ? (
                                        <img
                                          src={item.imagenUrl}
                                          alt={item.variedadNombre}
                                          style={{
                                            width: "32px",
                                            height: "32px",
                                            borderRadius: "7px",
                                            objectFit: "cover",
                                            background: "#1F1C19",
                                            flexShrink: 0,
                                          }}
                                        />
                                      ) : (
                                        <div
                                          style={{
                                            width: "32px",
                                            height: "32px",
                                            borderRadius: "7px",
                                            background: "var(--cf-f6f4f0, #F6F4F0)",
                                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                            color: "var(--ct-57524c, #57524C)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            flexShrink: 0,
                                          }}
                                        >
                                          <Flower2 size={16} />
                                        </div>
                                      )}

                                      <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0, flex: 1 }}>
                                        <span
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            fontSize: "0.68rem",
                                            fontWeight: 600,
                                            textTransform: "uppercase",
                                            letterSpacing: "0.04em",
                                            color: "var(--ct-6e6861, #6E6861)",
                                          }}
                                        >
                                          <span
                                            style={{
                                              width: "7px",
                                              height: "7px",
                                              borderRadius: "50%",
                                              background: colDef?.colorHex ?? "#847D74",
                                              border: "1px solid var(--cb-000000-a140, rgba(0,0,0,0.14))",
                                              flexShrink: 0,
                                            }}
                                          />
                                          {esOrq ? "Orquídea" : esGir ? "🌻 Girasoles" : colDef?.etiqueta ?? item.colorClave}
                                        </span>

                                        {esOrq ? (
                                          <select
                                            value={normalizarColorOrquideaClave(item.colorClave)}
                                            onChange={(e) =>
                                              handleCambiarColorOrquideaItem(
                                                foto.id,
                                                item.id,
                                                e.target.value
                                              )
                                            }
                                            style={{
                                              padding: "3px 6px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                              background: "var(--cf-ffffff, #FFFFFF)",
                                              fontSize: "0.78rem",
                                              fontWeight: 600,
                                              color: "var(--ct-1f1c19, #1F1C19)",
                                              width: "100%",
                                            }}
                                          >
                                            {COLORES_ORQUIDEA_CYMBIDIUM.map((c) => (
                                              <option key={c.clave} value={c.clave}>
                                                {c.etiqueta}
                                              </option>
                                            ))}
                                          </select>
                                        ) : esGir ? (
                                          <strong style={{ fontSize: "0.79rem", color: "var(--ct-854d0e, #854D0E)" }}>
                                            Girasoles (Unidades)
                                          </strong>
                                        ) : (
                                          <select
                                            value={item.variedadId ?? ""}
                                            onChange={(e) =>
                                              handleCambiarVariedadItem(
                                                foto.id,
                                                item.id,
                                                e.target.value
                                              )
                                            }
                                            title="Cambiar variedad de este color"
                                            style={{
                                              padding: "3px 6px",
                                              borderRadius: "6px",
                                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                              background: "var(--cf-ffffff, #FFFFFF)",
                                              fontSize: "0.78rem",
                                              fontWeight: 600,
                                              color: "var(--ct-1f1c19, #1F1C19)",
                                              width: "100%",
                                            }}
                                          >
                                            {!item.variedadId && (
                                              <option value="">{item.variedadNombre}</option>
                                            )}
                                            {opcionesVariedad.map((v) => (
                                              <option key={v.id} value={v.id}>
                                                {v.esDefecto ? `★ ${v.nombre}` : v.nombre}
                                              </option>
                                            ))}
                                          </select>
                                        )}
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleEliminarItem(foto.id, item.id)}
                                      title="Quitar esta variedad"
                                      aria-label="Quitar variedad"
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "var(--ct-847d74, #847D74)",
                                        cursor: "pointer",
                                        padding: "2px",
                                      }}
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>

                                  {/* Controles de cantidad (y Nº flores para Cymbidium) */}
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: "8px",
                                      flexWrap: "wrap",
                                    }}
                                  >
                                    <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                      <span style={{ fontSize: "0.72rem", color: "var(--ct-6e6861, #6E6861)", fontWeight: 500 }}>
                                        {esOrq ? "Varas:" : esGir ? "Unid.:" : "Paq.:"}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleCambiarCantidadItem(foto.id, item.id, -1)}
                                        aria-label={esOrq ? `Disminuir varas de ${item.variedadNombre}` : `Disminuir paquetes de ${item.variedadNombre}`}
                                        title="Disminuir cantidad"
                                        style={{
                                          minWidth: "36px",
                                          minHeight: "36px",
                                          borderRadius: "8px",
                                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                          background: "var(--cf-ffffff, #FFFFFF)",
                                          color: "var(--ct-221e1b, #221E1B)",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                          cursor: "pointer",
                                        }}
                                      >
                                        <Minus size={14} />
                                      </button>
                                      <input
                                        type="number"
                                        min={0}
                                        max={999}
                                        inputMode="numeric"
                                        value={item.cantidad}
                                        onChange={(e) => handleFijarCantidadItem(foto.id, item.id, Number(e.target.value))}
                                        aria-label={esOrq ? `Varas de ${item.variedadNombre}` : `Paquetes de ${item.variedadNombre}`}
                                        style={{
                                          width: "48px",
                                          height: "36px",
                                          textAlign: "center",
                                          fontSize: "0.84rem",
                                          fontWeight: 600,
                                          color: "var(--ct-1f1c19, #1F1C19)",
                                          borderRadius: "8px",
                                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                          background: "var(--cf-ffffff, #FFFFFF)",
                                          padding: "0 4px",
                                        }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleCambiarCantidadItem(foto.id, item.id, 1)}
                                        aria-label={esOrq ? `Aumentar varas de ${item.variedadNombre}` : `Aumentar paquetes de ${item.variedadNombre}`}
                                        title="Aumentar cantidad"
                                        style={{
                                          minWidth: "36px",
                                          minHeight: "36px",
                                          borderRadius: "8px",
                                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                          background: "var(--cf-ffffff, #FFFFFF)",
                                          color: "var(--ct-221e1b, #221E1B)",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                          cursor: "pointer",
                                        }}
                                      >
                                        <Plus size={14} />
                                      </button>
                                    </div>

                                    {esOrq && (
                                      <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                        <span style={{ fontSize: "0.72rem", color: "var(--ct-6b21a8, #6B21A8)", fontWeight: 700 }}>
                                          Nº Orq.:
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleCambiarFloresOrquidea(foto.id, item.id, -1)
                                          }
                                          aria-label={`Disminuir flores de ${item.variedadNombre}`}
                                          title="Disminuir número de flores"
                                          style={{
                                            minWidth: "36px",
                                            minHeight: "36px",
                                            borderRadius: "8px",
                                            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                                            background: "var(--cf-ffffff, #FFFFFF)",
                                            color: "var(--ct-745622, #745622)",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            cursor: "pointer",
                                          }}
                                        >
                                          <Minus size={14} />
                                        </button>
                                        <input
                                          type="number"
                                          min={0}
                                          max={999}
                                          inputMode="numeric"
                                          value={item.numeroFlores ?? 0}
                                          onChange={(e) =>
                                            handleFijarFloresOrquidea(foto.id, item.id, Number(e.target.value))
                                          }
                                          aria-label={`Número de flores de ${item.variedadNombre}`}
                                          style={{
                                            width: "48px",
                                            height: "36px",
                                            textAlign: "center",
                                            fontSize: "0.84rem",
                                            fontWeight: 600,
                                            color: "var(--ct-745622, #745622)",
                                            borderRadius: "8px",
                                            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                                            background: "var(--cf-ffffff, #FFFFFF)",
                                            padding: "0 4px",
                                          }}
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleCambiarFloresOrquidea(foto.id, item.id, 1)
                                          }
                                          aria-label={`Aumentar flores de ${item.variedadNombre}`}
                                          title="Aumentar número de flores"
                                          style={{
                                            minWidth: "36px",
                                            minHeight: "36px",
                                            borderRadius: "8px",
                                            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                                            background: "var(--cf-ffffff, #FFFFFF)",
                                            color: "var(--ct-745622, #745622)",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            cursor: "pointer",
                                          }}
                                        >
                                          <Plus size={14} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          !analizando && (
                            <div style={{ fontSize: "0.8rem", color: "var(--ct-847d74, #847D74)" }}>
                              Sin variedades cargadas aún. Usa el botón <strong>+ Variedad</strong>{" "}
                              para añadir manualmente.
                            </div>
                          )
                        )}

                        {/* Formulario inline para agregar otra variedad a esta foto */}
                        {fotoAgregandoId === foto.id && (
                          <div
                            style={{
                              padding: "10px",
                              borderRadius: "10px",
                              background: "var(--cf-ffffff, #FFFFFF)",
                              border: "1px dashed var(--cb-847d74, #847D74)",
                              display: "flex",
                              gap: "8px",
                              flexWrap: "wrap",
                              alignItems: "center",
                            }}
                          >
                            <select
                              value={inlineTipoFlor}
                              onChange={(e) => {
                                const t = e.target.value as TipoFlorInventario;
                                setInlineTipoFlor(t);
                                setInlineColor(
                                  t === "orquidea" ? "blanco" : t === "girasol" ? "girasol" : "rojo"
                                );
                              }}
                              style={{
                                padding: "6px 8px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                fontSize: "0.78rem",
                              }}
                            >
                              <option value="rosa">🌹 Rosa (Paq.)</option>
                              <option value="girasol">🌻 Girasoles (Unid.)</option>
                              <option value="orquidea">🌺 Orquídea</option>
                            </select>

                            {inlineTipoFlor !== "girasol" && (
                              <select
                                value={inlineColor}
                                onChange={(e) => setInlineColor(e.target.value)}
                                style={{
                                  padding: "6px 8px",
                                  borderRadius: "7px",
                                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  fontSize: "0.78rem",
                                }}
                              >
                                {(inlineTipoFlor === "orquidea"
                                  ? COLORES_ORQUIDEA_CYMBIDIUM
                                  : categoriasColores
                                ).map((c) => (
                                  <option key={c.clave} value={c.clave}>
                                    {c.etiqueta}
                                  </option>
                                ))}
                              </select>
                            )}

                            {inlineTipoFlor === "rosa" && (
                              <select
                                value={inlineVariedadId}
                                onChange={(e) => setInlineVariedadId(e.target.value)}
                                style={{
                                  padding: "6px 8px",
                                  borderRadius: "7px",
                                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  fontSize: "0.78rem",
                                }}
                              >
                                {variedadesColorInline.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.esDefecto ? `★ ${v.nombre}` : v.nombre}
                                  </option>
                                ))}
                              </select>
                            )}

                            {inlineTipoFlor === "orquidea" ? (
                              <>
                                <input
                                  type="number"
                                  min={1}
                                  value={inlineNumeroFlores}
                                  onChange={(e) =>
                                    setInlineNumeroFlores(Math.max(1, Number(e.target.value) || 1))
                                  }
                                  placeholder="Nº Orq."
                                  title="Número de orquídeas (flores)"
                                  style={{
                                    width: "76px",
                                    padding: "6px 8px",
                                    borderRadius: "7px",
                                    border: "1.5px solid #C084FC",
                                    fontSize: "0.78rem",
                                  }}
                                />
                                <input
                                  type="number"
                                  min={1}
                                  value={inlineCantidad}
                                  onChange={(e) =>
                                    setInlineCantidad(Math.max(1, Number(e.target.value) || 1))
                                  }
                                  placeholder="Varas"
                                  title="Varas"
                                  style={{
                                    width: "60px",
                                    padding: "6px 8px",
                                    borderRadius: "7px",
                                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                    fontSize: "0.78rem",
                                  }}
                                />
                              </>
                            ) : (
                              <input
                                type="number"
                                min={1}
                                value={inlineCantidad}
                                onChange={(e) =>
                                  setInlineCantidad(Math.max(1, Number(e.target.value) || 1))
                                }
                                title={inlineTipoFlor === "girasol" ? "Nº de Girasoles" : "Paquetes"}
                                style={{
                                  width: "66px",
                                  padding: "6px 8px",
                                  borderRadius: "7px",
                                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  fontSize: "0.78rem",
                                }}
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => handleAgregarItemEnFoto(foto.id)}
                              style={{
                                padding: "6px 11px",
                                borderRadius: "7px",
                                border: "none",
                                background: "#2F4737",
                                color: "#FFFFFF",
                                fontSize: "0.76rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Añadir
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* RESUMEN CONSOLIDADO DE TODAS LAS FOTOS + MANUALES ANTES DE GUARDAR */}
                <div
                  style={{
                    padding: "14px 16px",
                    borderRadius: "10px",
                    background: "var(--cf-f8f7f4, #F8F7F4)",
                    border: "1px solid var(--cb-dfdad0, #DFDAD0)",
                    borderLeft: "3px solid #2F4737",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "7px", flex: 1, minWidth: "220px" }}>
                    <strong style={{ fontSize: "0.86rem", fontWeight: 600, color: "var(--ct-1f1c19, #1F1C19)" }}>
                      Consolidado Total ({fotosActuales.length} foto/lote):{" "}
                      <span style={{ color: "var(--ct-2f4737, #2F4737)" }}>
                        {consolidadoEnCurso.totalPaquetes} paq. rosas
                      </span>
                      {consolidadoEnCurso.totalGirasoles > 0
                        ? ` · 🌻 ${consolidadoEnCurso.totalGirasoles} girasoles`
                        : ""}
                      {consolidadoEnCurso.totalFloresOrquidea > 0
                        ? ` · 🌺 ${consolidadoEnCurso.totalFloresOrquidea} orquídeas`
                        : ""}
                    </strong>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {consolidadoEnCurso.resumenVariedades.map((v, i) => (
                        <span
                          key={`${v.tipoFlor}-${v.colorClave}-${v.variedadNombre}-${i}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 9px",
                            borderRadius: "999px",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            border: "1px solid var(--cb-e2ddd4, #E2DDD4)",
                            fontSize: "0.74rem",
                            fontWeight: 600,
                            color: "var(--ct-2e2a26, #2E2A26)",
                          }}
                        >
                          {v.imagenUrl && (
                            <img
                              src={v.imagenUrl}
                              alt={v.variedadNombre}
                              style={{
                                width: "15px",
                                height: "15px",
                                borderRadius: "50%",
                                objectFit: "cover",
                              }}
                            />
                          )}
                          {v.tipoFlor === "orquidea"
                            ? `🌺 ${v.numeroFlores ?? v.cantidad} ${v.variedadNombre}`
                            : v.tipoFlor === "girasol"
                              ? `🌻 ${v.cantidad} Girasoles`
                              : `${v.cantidad} ${v.variedadNombre}`}
                        </span>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={observaciones}
                      onChange={(e) => setObservaciones(e.target.value)}
                      placeholder="Nota opcional (ej. Rosas frescas llegada de finca Tabacundo)..."
                      style={{
                        marginTop: "2px",
                        padding: "7px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-1f1c19, #1F1C19)",
                        fontSize: "0.79rem",
                        maxWidth: "440px",
                      }}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", alignItems: "flex-end" }}>
                    {hayAnalisisEnCurso && (
                      <span style={{ fontSize: "0.72rem", color: "var(--ct-92400e, #92400E)", fontWeight: 600 }}>
                        ⏳ ARIA sigue analizando fotos...
                      </span>
                    )}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        onClick={() => void handleFinalizarInventario("sin_ofertas")}
                        disabled={guardando}
                        title="Publicar este inventario y actualizar la tienda sin colores ni flores en oferta"
                        aria-label="Actualizar sin ofertas"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "9px 14px",
                          borderRadius: "8px",
                          border: "1px solid #2F4737",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "#2F4737",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          cursor: guardando ? "wait" : "pointer",
                          opacity: guardando ? 0.7 : 1,
                        }}
                      >
                        {guardando && modoGuardadoFinal === "sin_ofertas" ? (
                          <Loader2 size={15} />
                        ) : (
                          <Save size={15} />
                        )}
                        <span>
                          {guardando && modoGuardadoFinal === "sin_ofertas"
                            ? "Guardando..."
                            : "Sin ofertas"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleIrAPasoOfertas}
                        disabled={guardando}
                        title="Ir al paso 2 para registrar o actualizar colores y flores en oferta con este inventario"
                        aria-label="Configurar ofertas"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "9px 15px",
                          borderRadius: "8px",
                          border: "none",
                          background: "#BE185D",
                          color: "#FFFFFF",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          cursor: guardando ? "wait" : "pointer",
                          opacity: guardando ? 0.7 : 1,
                        }}
                      >
                        <Tag size={15} />
                        <span>Con ofertas</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PASO 2 DE 2: REGISTRAR / ACTUALIZAR COLORES EN OFERTA O ACTUALIZAR SIN OFERTAS */}
            {pasoNuevoInventario === "ofertas" && fotosActuales.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {/* Resumen compacto del nuevo inventario listo para publicar */}
                <div
                  style={{
                    padding: "10px 13px",
                    borderRadius: "10px",
                    background: "var(--cf-f2f6f3, #F2F6F3)",
                    border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--ct-2b4a36, #2B4A36)" }}>
                      Nuevo inventario listo para publicar
                    </span>
                    <strong style={{ fontSize: "0.84rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                      {consolidadoEnCurso.totalPaquetes} paq. rosas
                      {consolidadoEnCurso.totalGirasoles > 0
                        ? ` · 🌻 ${consolidadoEnCurso.totalGirasoles} girasoles`
                        : ""}
                      {consolidadoEnCurso.totalFloresOrquidea > 0
                        ? ` · 🌺 ${consolidadoEnCurso.totalFloresOrquidea} orquídeas`
                        : ""}
                    </strong>
                    {observaciones.trim() && (
                      <span style={{ fontSize: "0.73rem", color: "var(--ct-57524c, #57524C)" }}>
                        Nota: {observaciones.trim()}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPasoNuevoInventario("conteo")}
                    disabled={guardando}
                    title="Volver al paso 1 para editar cantidades o fotos"
                    aria-label="Volver al conteo"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "6px 11px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-2b4a36, #2B4A36)",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      cursor: guardando ? "not-allowed" : "pointer",
                    }}
                  >
                    <ArrowLeft size={13} />
                    <span>Volver</span>
                  </button>
                </div>

                {/* Selector de colores y flores en oferta usando el stock real del NUEVO conteo */}
                {renderSelectorOfertas(stockEnCurso, {
                  tieneReferenciaStock: true,
                  esPasoCierre: true,
                })}

                {/* Acciones finales del cierre de inventario */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                    paddingTop: "10px",
                    borderTop: "1px solid var(--cb-f1eee8, #F1EEE8)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPasoNuevoInventario("conteo")}
                    disabled={guardando}
                    title="Regresar al conteo"
                    aria-label="Volver"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "8px 13px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: guardando ? "not-allowed" : "pointer",
                    }}
                  >
                    <ArrowLeft size={14} />
                    <span>Volver</span>
                  </button>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => void handleFinalizarInventario("sin_ofertas")}
                      disabled={guardando}
                      title="Publicar este inventario y dejar la tienda sin ofertas activas"
                      aria-label="Actualizar sin ofertas"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 14px",
                        borderRadius: "8px",
                        border: "1px solid #2F4737",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "#2F4737",
                        fontSize: "0.79rem",
                        fontWeight: 700,
                        cursor: guardando ? "wait" : "pointer",
                        opacity: guardando ? 0.7 : 1,
                      }}
                    >
                      {guardando && modoGuardadoFinal === "sin_ofertas" ? (
                        <Loader2 size={14} />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>
                        {guardando && modoGuardadoFinal === "sin_ofertas"
                          ? "Guardando..."
                          : "Sin ofertas"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleFinalizarInventario("con_ofertas")}
                      disabled={guardando}
                      title="Publicar el nuevo inventario y activar las ofertas seleccionadas en la tienda"
                      aria-label="Guardar con ofertas"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 16px",
                        borderRadius: "8px",
                        border: "none",
                        background: "#2F4737",
                        color: "#FFFFFF",
                        fontSize: "0.79rem",
                        fontWeight: 700,
                        cursor: guardando ? "wait" : "pointer",
                        opacity: guardando ? 0.7 : 1,
                      }}
                    >
                      {guardando && modoGuardadoFinal === "con_ofertas" ? (
                        <Loader2 size={14} />
                      ) : (
                        <Check size={14} />
                      )}
                      <span>
                        {guardando && modoGuardadoFinal === "con_ofertas"
                          ? "Publicando..."
                          : "Guardar con ofertas"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. ÚLTIMO INVENTARIO EN TIENDA + ACCESO RÁPIDO A EDITAR OFERTAS VIGENTES */}
          <div
            style={{
              padding: "14px 16px",
              borderRadius: "12px",
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderLeft: "3px solid #2F4737",
              color: "var(--ct-1f1c19, #1F1C19)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              boxSizing: "border-box",
              maxWidth: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                <div
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "8px",
                    background: "var(--cf-f6f4f0, #F6F4F0)",
                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--ct-2f4737, #2F4737)",
                    flexShrink: 0,
                  }}
                >
                  <Flower2 size={17} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "0.68rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.07em",
                      color: "var(--ct-847d74, #847D74)",
                      fontWeight: 600,
                    }}
                  >
                    Último inventario en tienda
                  </div>
                  <div
                    style={{
                      fontSize: "0.88rem",
                      fontWeight: 600,
                      marginTop: "2px",
                      color: "var(--ct-1f1c19, #1F1C19)",
                      lineHeight: 1.35,
                    }}
                  >
                    {ultimoCorte ? (
                      <>
                        <span style={{ color: "var(--ct-2f4737, #2F4737)" }}>
                          {formatearFechaCorteInventario(ultimoCorte.fechaCorte)}
                        </span>
                        {" · "}
                        <span>
                          {formatearTextoConsolidadoVariedades(ultimoCorte, catalogoVariedades)}
                        </span>
                      </>
                    ) : (
                      <span style={{ color: "var(--ct-6e6861, #6E6861)", fontWeight: 500 }}>
                        Aún no se ha registrado un corte de inventario
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                {ultimoCorte && (
                  <div
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: "var(--cf-f2f6f3, #F2F6F3)",
                      border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                      color: "var(--ct-2b4a36, #2B4A36)",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                    }}
                  >
                    Rosas:{" "}
                    {consolidadoUltimoCorte && consolidadoUltimoCorte.totalPaquetes > 0
                      ? consolidadoUltimoCorte.totalPaquetes
                      : ultimoCorte.totalPaquetes}{" "}
                    paq.
                  </div>
                )}
                {consolidadoUltimoCorte && consolidadoUltimoCorte.totalGirasoles > 0 && (
                  <div
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: "var(--cf-fefce8, #FEFCE8)",
                      border: "1px solid #FDE047",
                      color: "var(--ct-854d0e, #854D0E)",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                    }}
                  >
                    🌻 Girasoles: {consolidadoUltimoCorte.totalGirasoles} unid.
                  </div>
                )}
                {consolidadoUltimoCorte && consolidadoUltimoCorte.totalFloresOrquidea > 0 && (
                  <div
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: "var(--cf-faf5ff, #FAF5FF)",
                      border: "1px solid var(--cb-e9d5ff, #E9D5FF)",
                      color: "var(--ct-6b21a8, #6B21A8)",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                    }}
                  >
                    🌺 Orquídeas: {consolidadoUltimoCorte.totalFloresOrquidea} unid.
                  </div>
                )}
                <button
                  type="button"
                  className="btn-responsive-accion"
                  onClick={() => void recargar()}
                  title="Actualizar último inventario"
                  aria-label="Actualizar"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "6px 11px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-221e1b, #221E1B)",
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {cargando ? <Loader2 size={13} /> : <RefreshCw size={13} />}
                  <span className="btn-texto-responsive">Actualizar</span>
                </button>
              </div>
            </div>

            {ultimoCorte && consolidadoUltimoCorte && (
              <div
                style={{
                  display: "flex",
                  gap: "6px",
                  flexWrap: "wrap",
                  alignItems: "center",
                  paddingTop: "8px",
                  borderTop: "1px solid var(--cb-f1eee8, #F1EEE8)",
                }}
              >
                {consolidadoUltimoCorte.resumenVariedades.map((item, idx) => {
                  const colInfo =
                    item.tipoFlor === "orquidea"
                      ? COLORES_ORQUIDEA_CYMBIDIUM.find((c) => c.clave === item.colorClave)
                      : item.tipoFlor === "girasol"
                        ? { colorHex: "#EAB308" }
                        : categoriasColores.find((c) => c.clave === item.colorClave);
                  return (
                    <span
                      key={`${item.tipoFlor}-${item.colorClave}-${item.variedadNombre}-${idx}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "3px 9px",
                        borderRadius: "999px",
                        background:
                          item.tipoFlor === "girasol"
                            ? "var(--cf-fefce8, #FEFCE8)"
                            : item.tipoFlor === "orquidea"
                              ? "var(--cf-faf5ff, #FAF5FF)"
                              : "var(--cf-f8f7f4, #F8F7F4)",
                        border:
                          item.tipoFlor === "girasol"
                            ? "1px solid #FDE047"
                            : item.tipoFlor === "orquidea"
                              ? "1px solid var(--cb-e9d5ff, #E9D5FF)"
                              : "1px solid var(--cb-e6e2da, #E6E2DA)",
                        color: "var(--ct-2e2a26, #2E2A26)",
                        fontSize: "0.74rem",
                        fontWeight: 500,
                      }}
                    >
                      {item.imagenUrl ? (
                        <img
                          src={item.imagenUrl}
                          alt={item.variedadNombre}
                          style={{
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            objectFit: "cover",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            background: colInfo?.colorHex ?? "#847D74",
                            border: "1px solid var(--cb-000000-a180, rgba(0,0,0,0.18))",
                          }}
                        />
                      )}
                      {item.tipoFlor === "orquidea"
                        ? `${item.numeroFlores ?? item.cantidad} ${item.variedadNombre}`
                        : item.tipoFlor === "girasol"
                          ? `${item.cantidad} Girasoles`
                          : `${item.cantidad} ${item.variedadNombre}`}
                    </span>
                  );
                })}
                <span style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)", marginLeft: "4px" }}>
                  <Clock size={11} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                  Registrado por {ultimoCorte.registradoNombre}
                </span>
              </div>
            )}

            {/* Resumen compacto de Ofertas vigentes + botón desplegable Editar ofertas */}
            {pasoNuevoInventario !== "ofertas" && (
              <div
                style={{
                  paddingTop: "10px",
                  borderTop: "1px solid var(--cb-f1eee8, #F1EEE8)",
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
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", minWidth: 0 }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        color:
                          ofertaActiva && clavesOfertaActivas.length > 0
                            ? "var(--ct-9d174d, #9D174D)"
                            : "var(--ct-6e6861, #6E6861)",
                      }}
                    >
                      <Tag size={13} />
                      <span>
                        {ofertaActiva && clavesOfertaActivas.length > 0
                          ? `Ofertas activas (${clavesOfertaActivas.length}):`
                          : "Sin ofertas activas en tienda"}
                      </span>
                    </span>
                    {ofertaActiva &&
                      clavesOfertaActivas.map((cl) => (
                        <span
                          key={`vig-${cl}`}
                          style={{
                            padding: "2px 8px",
                            borderRadius: "999px",
                            background: "var(--cf-fdf2f8, #FDF2F8)",
                            border: "1px solid var(--cb-fbcfe8, #FBCFE8)",
                            color: "var(--ct-9d174d, #9D174D)",
                            fontSize: "0.71rem",
                            fontWeight: 700,
                          }}
                        >
                          {obtenerEtiquetaClaveOferta(cl)} -{descuentosOfertaPorClave[cl]}%
                        </span>
                      ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setMostrarEditorOfertasManual((prev) => !prev)}
                    title="Abrir o cerrar editor de colores y flores en oferta"
                    aria-label="Editar ofertas"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "6px 11px",
                      borderRadius: "8px",
                      border: mostrarEditorOfertasManual
                        ? "1px solid #BE185D"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: mostrarEditorOfertasManual
                        ? "var(--cf-fdf2f8, #FDF2F8)"
                        : "var(--cf-ffffff, #FFFFFF)",
                      color: mostrarEditorOfertasManual
                        ? "var(--ct-9d174d, #9D174D)"
                        : "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    <Tag size={13} />
                    <span>{mostrarEditorOfertasManual ? "Ocultar ofertas" : "Editar ofertas"}</span>
                  </button>
                </div>

                {mostrarEditorOfertasManual && (
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      background: "var(--cf-faf8f5, #FAF8F5)",
                      border: "1px solid var(--cb-fbcfe8, #FBCFE8)",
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
                        gap: "8px",
                        flexWrap: "wrap",
                      }}
                    >
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "7px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          background: ofertaActiva
                            ? "var(--cf-fdf2f8, #FDF2F8)"
                            : "var(--cf-f4f2ee, #F4F2EE)",
                          border: ofertaActiva
                            ? "1px solid var(--cb-fbcfe8, #FBCFE8)"
                            : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          color: ofertaActiva
                            ? "var(--ct-9d174d, #9D174D)"
                            : "var(--ct-57524c, #57524C)",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={ofertaActiva}
                          onChange={(e) => {
                            setOfertaActiva(e.target.checked);
                            setMensajeOfertaOk(null);
                            setErrorOfertaMsg(null);
                          }}
                        />
                        <span>{ofertaActiva ? "Oferta activa" : "Oferta inactiva"}</span>
                      </label>

                      <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => void handleGuardarOfertaColores(true)}
                          disabled={guardandoOferta || cargandoOferta}
                          title="Quitar todas las ofertas activas en la tienda"
                          aria-label="Sin ofertas"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            color: "var(--ct-57524c, #57524C)",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            cursor: guardandoOferta ? "wait" : "pointer",
                          }}
                        >
                          <X size={13} />
                          <span>Sin ofertas</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleGuardarOfertaColores(false)}
                          disabled={guardandoOferta || cargandoOferta}
                          title="Guardar descuentos por color y flor para la tienda web"
                          aria-label="Guardar oferta"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 13px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#2F4737",
                            color: "#FFFFFF",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            cursor: guardandoOferta ? "wait" : "pointer",
                            opacity: guardandoOferta ? 0.7 : 1,
                          }}
                        >
                          {guardandoOferta ? <Loader2 size={13} /> : <Save size={13} />}
                          <span>Guardar oferta</span>
                        </button>
                      </div>
                    </div>

                    {renderSelectorOfertas(stockUltimoCorte, {
                      tieneReferenciaStock: Boolean(ultimoCorte),
                      esPasoCierre: false,
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* HISTORIAL DE CORTES EN DATAGRID ESTÁNDAR */}
          <div
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "12px",
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "0.88rem", fontWeight: 600, color: "var(--ct-1f1c19, #1F1C19)" }}>
              Historial de Cortes de Inventario
            </h3>
            <DataGrid
              columnas={columnasHistorial}
              filas={historial}
              idFila={(c) => c.id}
              nombreExportacion={`inventario-rosas-${negNorm}`}
              contenidoExpandible={(c) => (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "8px 0" }}>
                  {c.observaciones && (
                    <div style={{ fontSize: "0.82rem", color: "var(--ct-57524c, #57524C)" }}>
                      <strong>Observaciones:</strong> {c.observaciones}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    {(c.fotos || []).map((f, i) => {
                      const itemsFoto =
                        f.itemsVariedad && f.itemsVariedad.length > 0
                          ? f.itemsVariedad
                          : convertirConteoColoresAItemsVariedad(
                              f.conteoColores,
                              catalogoVariedades,
                              "ia"
                            );
                      return (
                        <div
                          key={f.id || i}
                          style={{
                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            borderRadius: "10px",
                            padding: "8px",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            width: "210px",
                          }}
                        >
                          {f.imagenUrl && (
                            <img
                              src={f.imagenUrl}
                              alt={`Corte foto ${i + 1}`}
                              style={{
                                width: "100%",
                                height: "110px",
                                objectFit: "cover",
                                borderRadius: "6px",
                                marginBottom: "6px",
                              }}
                            />
                          )}
                          <div style={{ fontSize: "0.75rem", color: "var(--ct-1f1c19, #1F1C19)", fontWeight: 600 }}>
                            {itemsFoto.length > 0
                              ? itemsFoto
                                  .map((it) =>
                                    it.tipoFlor === "orquidea"
                                      ? `${it.numeroFlores ?? it.cantidad} ${it.variedadNombre}`
                                      : it.tipoFlor === "girasol"
                                        ? `${it.cantidad} Girasoles`
                                        : `${it.cantidad} ${it.variedadNombre}`
                                  )
                                  .join(", ")
                              : formatearResumenInventarioTexto(f.conteoColores)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            />
          </div>
        </>
      )}
    </div>
  );
}
