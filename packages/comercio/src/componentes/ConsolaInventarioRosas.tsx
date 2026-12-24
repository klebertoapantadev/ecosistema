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
  COLORES_ORQUIDEA_CYMBIDIUM,
  calcularResumenColoresDesdeItems,
  coloresEstandarFlorPorUnidad,
  esTipoFlorPorUnidadConColor,
  interpretarClaveResumenFlorPorUnidad,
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
import { EVENTO_ESTADO_IA, EVENTO_IA_FUNCIONA } from "./AvisoFallaIa";
import type { FallaIaResumen } from "../estado-ia";

export interface PropsConsolaInventarioRosas {
  negocio: string;
  ultimoCorteInicial?: CorteInventarioRosas | null;
  historialInicial?: CorteInventarioRosas[];
  migracionPendienteInicial?: boolean;
  vistaInicial?: string;
}

type VistaInventarioRosas = "conteo" | "catalogo";
const VISTAS_INVENTARIO_ROSAS: readonly VistaInventarioRosas[] = ["conteo", "catalogo"];

type ItemFlorInventario = ItemConteoVariedad & { tipoFlor: TipoFlorInventario };

/**
 * Las rosas se cuentan por paquete; todas las demás flores se cuentan una por una
 * (10 gerberas, 5 orquídeas, 20 lirios, 20 tulipanes).
 */
const FLORES_INVENTARIO: Record<
  TipoFlorInventario,
  { singular: string; plural: string; emoji: string; unidad: string; unidadLarga: string; pregunta: string }
> = {
  rosa: { singular: "Rosa", plural: "Rosas", emoji: "🌹", unidad: "paq.", unidadLarga: "Paquetes", pregunta: "¿Cuántos paquetes?" },
  orquidea: { singular: "Orquídea", plural: "Orquídeas", emoji: "🌺", unidad: "", unidadLarga: "Orquídeas", pregunta: "¿Cuántas orquídeas (flores)?" },
  girasol: { singular: "Girasol", plural: "Girasoles", emoji: "🌻", unidad: "", unidadLarga: "Girasoles", pregunta: "¿Cuántos girasoles?" },
  gerbera: { singular: "Gerbera", plural: "Gerberas", emoji: "🌼", unidad: "", unidadLarga: "Gerberas", pregunta: "¿Cuántas gerberas?" },
  lirio: { singular: "Lirio", plural: "Lirios", emoji: "🌸", unidad: "", unidadLarga: "Lirios", pregunta: "¿Cuántos lirios?" },
  tulipan: { singular: "Tulipán", plural: "Tulipanes", emoji: "🌷", unidad: "", unidadLarga: "Tulipanes", pregunta: "¿Cuántos tulipanes?" },
};
const ORDEN_FLORES_INVENTARIO: TipoFlorInventario[] = ["rosa", "orquidea", "girasol", "gerbera", "lirio", "tulipan"];

function tipoFlorDeItem(it: ItemConteoVariedad): TipoFlorInventario {
  if (it.tipoFlor === "girasol" || it.colorClave === "girasol") return "girasol";
  return it.tipoFlor ?? "rosa";
}

/** Ítems de fotos y lotes manuales (formato nuevo con variedades o antiguo por colores). */
function itemsDeFotosInventario(
  fotos: FotoConteoBonches[],
  catalogo: VariedadRosaCatalogo[]
): ItemConteoVariedad[] {
  return fotos.flatMap((f) =>
    f.itemsVariedad && f.itemsVariedad.length > 0
      ? f.itemsVariedad
      : convertirConteoColoresAItemsVariedad(f.conteoColores || {}, catalogo, "ia")
  );
}

/** Junta la misma flor/color/variedad en una sola línea, sumando cantidades (conserva el tipo de flor). */
function agruparItemsPorFlor(
  items: ItemConteoVariedad[],
  incluir: (tipo: TipoFlorInventario) => boolean,
  prefijoId: string
): ItemFlorInventario[] {
  const mapa = new Map<string, ItemFlorInventario>();
  items.forEach((it, idx) => {
    const tipo = tipoFlorDeItem(it);
    if (!incluir(tipo)) return;
    const cant = Math.max(0, Math.round(Number(it.cantidad) || 0));
    const flores = Math.max(0, Math.round(Number(it.numeroFlores) || 0));
    if (cant <= 0 && flores <= 0) return;
    const color = tipo === "orquidea" ? normalizarColorOrquideaClave(it.colorClave) : it.colorClave;
    const clave = `${tipo}::${color}::${String(it.variedadNombre || "").trim().toLowerCase()}`;
    const existente = mapa.get(clave);
    if (existente) {
      existente.cantidad += cant;
      if (tipo === "orquidea") {
        existente.numeroFlores = (existente.numeroFlores ?? 0) + (flores > 0 ? flores : cant);
      }
      return;
    }
    mapa.set(clave, {
      ...it,
      id: `${prefijoId}-${tipo}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      tipoFlor: tipo,
      colorClave: color,
      cantidad: cant,
      ...(tipo === "orquidea" ? { numeroFlores: flores > 0 ? flores : cant } : {}),
      origen: "manual",
    });
  });
  return Array.from(mapa.values());
}

/** Total por tipo de flor (rosas en paquetes; orquídeas en flores; el resto una por una). */
function totalesPorFlor(items: ItemConteoVariedad[]): Record<TipoFlorInventario, number> {
  const tot: Record<TipoFlorInventario, number> = { rosa: 0, orquidea: 0, girasol: 0, gerbera: 0, lirio: 0, tulipan: 0 };
  for (const it of items) {
    const tipo = tipoFlorDeItem(it);
    const valor =
      tipo === "orquidea"
        ? Math.round(Number(it.numeroFlores ?? it.cantidad) || 0)
        : Math.round(Number(it.cantidad) || 0);
    tot[tipo] += Math.max(0, valor);
  }
  return tot;
}

/** Totales por tipo a partir del consolidado de un corte. */
function totalesDesdeConsolidado(
  cons: ReturnType<typeof consolidarVariedadesDesdeFotos>
): Record<TipoFlorInventario, number> {
  return {
    rosa: cons.totalPaquetes,
    orquidea: cons.totalFloresOrquidea,
    girasol: cons.totalGirasoles,
    gerbera: cons.totalGerberas,
    lirio: cons.totalLirios,
    tulipan: cons.totalTulipanes,
  };
}

/** Colores suaves para las etiquetas de cada flor. */
const ESTILO_CHIP_FLOR: Record<TipoFlorInventario, { fondo: string; borde: string; texto: string }> = {
  rosa: { fondo: "var(--cf-f2f6f3, #F2F6F3)", borde: "var(--cb-ceddd3, #CEDDD3)", texto: "var(--ct-2b4a36, #2B4A36)" },
  orquidea: { fondo: "var(--cf-faf5ff, #FAF5FF)", borde: "var(--cb-e9d5ff, #E9D5FF)", texto: "var(--ct-6b21a8, #6B21A8)" },
  girasol: { fondo: "var(--cf-fefce8, #FEFCE8)", borde: "#FDE047", texto: "var(--ct-854d0e, #854D0E)" },
  gerbera: { fondo: "#FDF2F8", borde: "#FBCFE8", texto: "#9D174D" },
  lirio: { fondo: "#F0FDFA", borde: "#99F6E4", texto: "#0F766E" },
  tulipan: { fondo: "#FEF2F2", borde: "#FECACA", texto: "#991B1B" },
};

function textoCantidadFlor(tipo: TipoFlorInventario, cantidad: number): string {
  const def = FLORES_INVENTARIO[tipo];
  if (tipo === "rosa") return `${cantidad} paq. de rosas`;
  return `${cantidad} ${(cantidad === 1 ? def.singular : def.plural).toLowerCase()}`;
}

/** «hace 12 min», «hace 3 h», «hace 2 días» */
function haceCuantoTexto(iso?: string | null): string {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const min = Math.round(ms / 60000);
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  return `hace ${dias} ${dias === 1 ? "día" : "días"}`;
}

const ESTILO_BOTON_BASE: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "7px",
  padding: "10px 16px",
  borderRadius: "10px",
  fontSize: "0.88rem",
  fontWeight: 700,
  cursor: "pointer",
  minHeight: "44px",
  boxSizing: "border-box",
};
const ESTILO_BOTON_PRIMARIO: React.CSSProperties = {
  ...ESTILO_BOTON_BASE,
  border: "1px solid #2F4737",
  background: "#2F4737",
  color: "#FFFFFF",
};
const ESTILO_BOTON_SECUNDARIO: React.CSSProperties = {
  ...ESTILO_BOTON_BASE,
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  background: "var(--cf-ffffff, #FFFFFF)",
  color: "var(--ct-221e1b, #221E1B)",
  fontWeight: 600,
};
const ESTILO_ETIQUETA_CAMPO: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "5px",
  fontSize: "0.8rem",
  fontWeight: 600,
  color: "var(--ct-3a3530, #3A3530)",
};
const ESTILO_SELECT: React.CSSProperties = {
  padding: "9px 10px",
  minHeight: "42px",
  borderRadius: "9px",
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  background: "var(--cf-ffffff, #FFFFFF)",
  fontSize: "0.9rem",
  color: "var(--ct-1f1c19, #1F1C19)",
  width: "100%",
  boxSizing: "border-box",
};

/** Campo numérico con botones − y + grandes (fácil en el celular). */
function CampoCantidad({
  valor,
  etiqueta,
  onSumar,
  onFijar,
  min = 0,
  max = 999,
  acento = "#221E1B",
}: {
  valor: number;
  etiqueta: string;
  onSumar: (delta: number) => void;
  onFijar: (valor: number) => void;
  min?: number;
  max?: number;
  acento?: string;
}) {
  const estiloBoton: React.CSSProperties = {
    width: "40px",
    height: "40px",
    borderRadius: "9px",
    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
    background: "var(--cf-ffffff, #FFFFFF)",
    color: acento,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    flexShrink: 0,
  };
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
      <button
        type="button"
        onClick={() => onSumar(-1)}
        disabled={valor <= min}
        aria-label={`Restar 1 a ${etiqueta}`}
        title="Restar 1"
        style={{ ...estiloBoton, opacity: valor <= min ? 0.45 : 1 }}
      >
        <Minus size={16} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={valor}
        onChange={(e) => onFijar(Math.max(min, Math.min(max, Math.round(Number(e.target.value) || 0))))}
        onFocus={(e) => e.currentTarget.select()}
        aria-label={etiqueta}
        style={{
          width: "58px",
          height: "40px",
          textAlign: "center",
          fontSize: "1rem",
          fontWeight: 700,
          color: acento,
          borderRadius: "9px",
          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
          background: "var(--cf-ffffff, #FFFFFF)",
          padding: "0 4px",
          boxSizing: "border-box",
        }}
      />
      <button
        type="button"
        onClick={() => onSumar(1)}
        disabled={valor >= max}
        aria-label={`Sumar 1 a ${etiqueta}`}
        title="Sumar 1"
        style={estiloBoton}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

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
  // Si el conteo nuevo no trae rosas: mantener las del último inventario (evita dejar la tienda sin rosas)
  const [mantenerRosasPrevias, setMantenerRosasPrevias] = useState<boolean>(true);
  const [observaciones, setObservaciones] = useState<string>("");
  const [subiendoFotos, setSubiendoFotos] = useState<boolean>(false);
  const [analizandoFotoIds, setAnalizandoFotoIds] = useState<Record<string, boolean>>({});
  /** Falla de la IA al contar cada foto (sin créditos, servicio caído…), para mostrarla clara. */
  const [fallaIaPorFoto, setFallaIaPorFoto] = useState<Record<string, FallaIaResumen>>({});

  const fallaIaPorFotoRef = useRef(fallaIaPorFoto);
  fallaIaPorFotoRef.current = fallaIaPorFoto;

  // Cuando alguien confirma con «Probar de nuevo» que la IA volvió, se quitan los avisos de las fotos.
  useEffect(() => {
    const alVolverIa = () => {
      const ids = Object.keys(fallaIaPorFotoRef.current);
      if (ids.length === 0) return;
      setFotosActuales((fotos) =>
        fotos.map((f) =>
          ids.includes(f.id)
            ? { ...f, notaIa: "La IA volvió a funcionar: toca «Volver a contar» para contar esta foto." }
            : f
        )
      );
      setFallaIaPorFoto({});
    };
    window.addEventListener(EVENTO_IA_FUNCIONA, alVolverIa);
    return () => window.removeEventListener(EVENTO_IA_FUNCIONA, alVolverIa);
  }, []);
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

  const itemsUltimoCorte = useMemo(
    () => itemsDeFotosInventario(ultimoCorte?.fotos ?? [], catalogoVariedades),
    [ultimoCorte, catalogoVariedades]
  );

  /** Flores que se cuentan por unidad (orquídeas, girasoles, gerberas, lirios, tulipanes) del último inventario. */
  const floresPersistentesPrevias = useMemo(
    () => agruparItemsPorFlor(itemsUltimoCorte, (t) => t !== "rosa", "pers"),
    [itemsUltimoCorte]
  );

  /** Rosas del último inventario (se conservan si el conteo nuevo no trae rosas y así se elige). */
  const rosasPrevias = useMemo(
    () => agruparItemsPorFlor(itemsUltimoCorte, (t) => t === "rosa", "keep-rosa"),
    [itemsUltimoCorte]
  );

  const itemsBorrador = useMemo(
    () => itemsDeFotosInventario(fotosActuales, catalogoVariedades),
    [fotosActuales, catalogoVariedades]
  );

  const yaIncluyeFloresPersistentesEnBorrador = useMemo(
    () => itemsBorrador.some((it) => tipoFlorDeItem(it) !== "rosa"),
    [itemsBorrador]
  );

  const borradorTieneRosas = useMemo(
    () => itemsBorrador.some((it) => tipoFlorDeItem(it) === "rosa" && (Number(it.cantidad) || 0) > 0),
    [itemsBorrador]
  );

  const preguntarMantenerRosas = !borradorTieneRosas && rosasPrevias.length > 0;
  const preguntarMantenerOtras = !yaIncluyeFloresPersistentesEnBorrador && floresPersistentesPrevias.length > 0;
  const seMantienenRosas = preguntarMantenerRosas && mantenerRosasPrevias;
  const seMantienenOtras = preguntarMantenerOtras && mantenerFloresPersistentes;

  /** Lo que se guarda: lo contado + lo que se decidió mantener del último inventario. */
  const construirFotosFinales = useCallback(
    (base: FotoConteoBonches[]): FotoConteoBonches[] => {
      const extra: FotoConteoBonches[] = [];
      if (seMantienenRosas) {
        const itemsRosas = agruparItemsPorFlor(rosasPrevias, () => true, "keep-rosa");
        extra.push({
          id: `keep-rosas-${Date.now()}`,
          imagenUrl: "",
          nombreArchivo: "Rosas conservadas del último inventario",
          esManual: true,
          itemsVariedad: itemsRosas,
          conteoColores: calcularResumenColoresDesdeItems(itemsRosas),
          notaIa: "Rosas sin cambios respecto al último inventario",
          analizadoPorIa: false,
        });
      }
      if (seMantienenOtras) {
        const itemsPers = agruparItemsPorFlor(floresPersistentesPrevias, () => true, "keep");
        extra.push({
          id: `keep-persistentes-${Date.now()}`,
          imagenUrl: "",
          nombreArchivo: "Inventario conservado (orquídeas, girasoles, gerberas, lirios y tulipanes)",
          esManual: true,
          itemsVariedad: itemsPers,
          conteoColores: calcularResumenColoresDesdeItems(itemsPers),
          notaIa: "Conservado del inventario anterior sin cambios",
          analizadoPorIa: false,
        });
      }
      return [...base, ...extra];
    },
    [seMantienenRosas, seMantienenOtras, rosasPrevias, floresPersistentesPrevias]
  );

  const fotosFinalesVista = useMemo(
    () => (fotosActuales.length > 0 ? construirFotosFinales(fotosActuales) : []),
    [fotosActuales, construirFotosFinales]
  );
  const consolidadoFinal = useMemo(
    () => consolidarVariedadesDesdeFotos(fotosFinalesVista, catalogoVariedades),
    [fotosFinalesVista, catalogoVariedades]
  );
  const itemsFinales = useMemo(
    () => agruparItemsPorFlor(itemsDeFotosInventario(fotosFinalesVista, catalogoVariedades), () => true, "fin"),
    [fotosFinalesVista, catalogoVariedades]
  );
  const totalesFinales = useMemo(() => totalesPorFlor(itemsFinales), [itemsFinales]);
  const totalesUltimoCorte = useMemo(() => {
    const tot = totalesPorFlor(itemsUltimoCorte);
    // Cortes muy antiguos sin fotos: solo se conoce el total de paquetes de rosas.
    if (ultimoCorte && (ultimoCorte.fotos ?? []).length === 0) tot.rosa = Number(ultimoCorte.totalPaquetes) || 0;
    return tot;
  }, [itemsUltimoCorte, ultimoCorte]);
  const totalFloresFinales = ORDEN_FLORES_INVENTARIO.reduce((acc, t) => acc + totalesFinales[t], 0);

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
        nombreArchivo: "Orquídeas y otras flores (como están ahora)",
        esManual: true,
        itemsVariedad: itemsClonados,
        conteoColores: calcularResumenColoresDesdeItems(itemsClonados),
        notaIa: "Corrige solo lo que cambió",
        analizadoPorIa: false,
      },
    ]);
    setMensajeExito(
      "Listo: abajo están las orquídeas y demás flores como están ahora. Corrige las cantidades y guarda."
    );
  };

  const cargarUltimoInventarioCompleto = () => {
    if (!ultimoCorte) return;
    // Se parte de los ítems originales (no del consolidado) para conservar el tipo de cada flor
    // (gerberas, lirios y tulipanes no deben convertirse en rosas al corregir).
    const itemsTodos: ItemConteoVariedad[] = agruparItemsPorFlor(itemsUltimoCorte, () => true, "edit-ult");
    if (itemsTodos.length === 0) return;
    setFotosActuales([
      {
        id: `editar-ultimo-${Date.now()}`,
        imagenUrl: "",
        nombreArchivo: `Inventario actual (${formatearFechaCorteInventario(ultimoCorte.fechaCorte)})`,
        esManual: true,
        itemsVariedad: itemsTodos,
        conteoColores: calcularResumenColoresDesdeItems(itemsTodos),
        notaIa: "Corrige solo lo que cambió",
        analizadoPorIa: false,
      },
    ]);
    setMostrarPanelManual(false);
    setMensajeExito(
      "Listo: abajo está el inventario actual completo. Corrige las cantidades y guarda."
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
        // Gerberas, lirios y tulipanes (`gerbera_rojo`…) no son paquetes de rosas.
        if (interpretarClaveResumenFlorPorUnidad(kLow)) continue;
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
    () =>
      calcularStockVisual(
        // Si el corte tiene fotos/lotes se recalcula desde ellos (corrige cortes viejos donde
        // las gerberas o lirios quedaron sumados como paquetes de rosas).
        consolidadoUltimoCorte && consolidadoUltimoCorte.resumenVariedades.length > 0
          ? consolidadoUltimoCorte.resumenColores
          : ultimoCorte?.resumenColores,
        consolidadoUltimoCorte
      ),
    [calcularStockVisual, ultimoCorte?.resumenColores, consolidadoUltimoCorte]
  );

  const stockEnCurso = useMemo(
    () => calcularStockVisual(consolidadoFinal.resumenColores, consolidadoFinal),
    [calcularStockVisual, consolidadoFinal]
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
    setFallaIaPorFoto((prev) => {
      const sig = { ...prev };
      if (!resIa.ok && resIa.fallaIa) sig[fotoId] = resIa.fallaIa;
      else delete sig[fotoId];
      return sig;
    });
    // El aviso general del panel («La IA no está funcionando») se actualiza al instante.
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_ESTADO_IA));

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

    if (esTipoFlorPorUnidadConColor(tipo)) {
      const coloresTipo = coloresEstandarFlorPorUnidad(tipo);
      const defFlor = coloresTipo.find((c) => c.clave === color) ?? coloresTipo[0]!;
      const refFlor = obtenerVariedadDefectoPorTipoFlor(catalogoVariedades, tipo, defFlor.clave);
      return {
        id: `man-${tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tipoFlor: tipo,
        colorClave: defFlor.clave,
        variedadId: refFlor?.id,
        variedadNombre: refFlor?.nombre || defFlor.etiqueta,
        imagenUrl: refFlor?.imagenUrl || undefined,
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
          nombreArchivo: "Flores escritas a mano",
          esManual: true,
          itemsVariedad: items,
          conteoColores: calcularResumenColoresDesdeItems(items),
          notaIa: "Agregadas a mano (sin foto)",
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
    setMensajeExito(null);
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
          "Toca al menos una flor para ponerla en oferta, o usa «Guardar sin ofertas»."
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

    const fotosNormalizadas = construirFotosFinales(fotosNormalizadasBase);

    const consolidadoFinalGuardar = consolidarVariedadesDesdeFotos(
      fotosNormalizadas,
      catalogoVariedades
    );

    const totalesGuardar = totalesDesdeConsolidado(consolidadoFinalGuardar);
    const resumenPublicacion = ORDEN_FLORES_INVENTARIO.filter((t) => t === "rosa" || totalesGuardar[t] > 0)
      .map((t) => textoCantidadFlor(t, totalesGuardar[t]))
      .join(", ");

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
    setMantenerRosasPrevias(true);
    setMantenerFloresPersistentes(true);
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        nuevoInventarioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }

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
        ? `✅ Inventario guardado (${resumenPublicacion}) con ${listaClaves.length} oferta(s) en la tienda.`
        : `✅ Inventario guardado (${resumenPublicacion}). La tienda ya muestra estas cantidades.`
    );
  };

  const columnasHistorial = useMemo<ColumnaDataGrid<CorteInventarioRosas>[]>(
    () => [
      {
        id: "fecha",
        encabezado: "Fecha",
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
          const tot = totalesDesdeConsolidado(cons);
          if ((c.fotos || []).length === 0) tot.rosa = Number(c.totalPaquetes) || 0;
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              {ORDEN_FLORES_INVENTARIO.filter((t) => t === "rosa" || tot[t] > 0).map((t) => (
                <span
                  key={t}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "2.5px 8px",
                    borderRadius: "999px",
                    background: ESTILO_CHIP_FLOR[t].fondo,
                    border: `1px solid ${ESTILO_CHIP_FLOR[t].borde}`,
                    color: ESTILO_CHIP_FLOR[t].texto,
                    fontWeight: 600,
                    fontSize: t === "rosa" ? "0.75rem" : "0.71rem",
                    width: "fit-content",
                  }}
                >
                  {t === "rosa" ? `${tot.rosa} paq.` : `${FLORES_INVENTARIO[t].emoji} ${textoCantidadFlor(t, tot[t])}`}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        id: "desglose",
        encabezado: "Detalle",
        valor: (c) => formatearTextoConsolidadoVariedades(c, catalogoVariedades),
        render: (c) => (
          <span style={{ fontSize: "0.8rem", color: "var(--ct-3a3530, #3A3530)" }}>
            {formatearTextoConsolidadoVariedades(c, catalogoVariedades)}
          </span>
        ),
      },
      {
        id: "fotos",
        encabezado: "Fotos",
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
              fontSize: "0.82rem",
              fontWeight: 700,
              color: "var(--ct-3a3530, #3A3530)",
              marginBottom: "7px",
            }}
          >
            🌹 Rosas: toca un color para ponerlo en oferta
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
              fontSize: "0.82rem",
              fontWeight: 700,
              color: "var(--ct-3a3530, #3A3530)",
              marginBottom: "7px",
            }}
          >
            🌺 Orquídeas y 🌻 girasoles: toca para ponerlos en oferta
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
              Descuento de cada flor en oferta (%):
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
            En la tienda se verá con descuento:{" "}
            <strong>
              {clavesOfertaActivas
                .map((cl) => `${obtenerEtiquetaClaveOferta(cl)} (-${descuentosOfertaPorClave[cl]}%)`)
                .join(", ")}
            </strong>{" "}
            (solo si hay de esa flor en el inventario).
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

  const hayOfertasVigentes = ofertaActiva && clavesOfertaActivas.length > 0;

  const coloresPorTipoFlor = (tipo: TipoFlorInventario): Array<{ clave: string; etiqueta: string }> =>
    tipo === "orquidea"
      ? COLORES_ORQUIDEA_CYMBIDIUM
      : esTipoFlorPorUnidadConColor(tipo)
        ? coloresEstandarFlorPorUnidad(tipo)
        : categoriasColores;

  const valoresInicialesFlor = (tipo: TipoFlorInventario) => ({
    color: tipo === "orquidea" || tipo === "lirio" ? "blanco" : tipo === "girasol" ? "girasol" : "rojo",
    cantidad: tipo === "rosa" || tipo === "orquidea" ? 1 : 10,
  });

  /** Campos para agregar una flor (los usa el ingreso a mano y «Agregar otra flor» de cada foto). */
  const renderCamposNuevaFlor = (f: {
    tipo: TipoFlorInventario;
    setTipo: (t: TipoFlorInventario) => void;
    color: string;
    setColor: (c: string) => void;
    variedadId: string;
    setVariedadId: (v: string) => void;
    variedades: VariedadRosaCatalogo[];
    cantidad: number;
    setCantidad: (n: number) => void;
    numeroFlores: number;
    setNumeroFlores: (n: number) => void;
  }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--ct-3a3530, #3A3530)" }}>¿Qué flor?</span>
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
          {ORDEN_FLORES_INVENTARIO.map((t) => {
            const activa = f.tipo === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={activa}
                onClick={() => {
                  const ini = valoresInicialesFlor(t);
                  f.setTipo(t);
                  f.setColor(ini.color);
                  f.setCantidad(ini.cantidad);
                  if (t === "orquidea") f.setNumeroFlores(9);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 13px",
                  minHeight: "40px",
                  borderRadius: "999px",
                  border: activa ? "2px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: activa ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                  color: activa ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <span aria-hidden="true">{FLORES_INVENTARIO[t].emoji}</span>
                <span>{FLORES_INVENTARIO[t].plural}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))",
          gap: "12px",
          alignItems: "end",
        }}
      >
        {f.tipo !== "girasol" && (
          <label style={ESTILO_ETIQUETA_CAMPO}>
            Color
            <select value={f.color} onChange={(e) => f.setColor(e.target.value)} style={ESTILO_SELECT}>
              {coloresPorTipoFlor(f.tipo).map((c) => (
                <option key={c.clave} value={c.clave}>
                  {c.etiqueta}
                </option>
              ))}
            </select>
          </label>
        )}

        {f.tipo === "rosa" && (
          <label style={ESTILO_ETIQUETA_CAMPO}>
            Variedad
            <select value={f.variedadId} onChange={(e) => f.setVariedadId(e.target.value)} style={ESTILO_SELECT}>
              {f.variedades.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.esDefecto ? `★ ${v.nombre}` : v.nombre}
                </option>
              ))}
            </select>
          </label>
        )}

        {f.tipo === "orquidea" ? (
          <>
            <div style={ESTILO_ETIQUETA_CAMPO}>
              <span style={{ color: "#6B21A8" }}>¿Cuántas orquídeas (flores)?</span>
              <CampoCantidad
                valor={f.numeroFlores}
                etiqueta="número de orquídeas"
                min={1}
                max={500}
                acento="#6B21A8"
                onSumar={(d) => f.setNumeroFlores(Math.max(1, f.numeroFlores + d))}
                onFijar={(v) => f.setNumeroFlores(Math.max(1, v))}
              />
            </div>
            <div style={ESTILO_ETIQUETA_CAMPO}>
              <span>¿En cuántas varas? (opcional)</span>
              <CampoCantidad
                valor={f.cantidad}
                etiqueta="número de varas"
                min={1}
                max={200}
                onSumar={(d) => f.setCantidad(Math.max(1, f.cantidad + d))}
                onFijar={(v) => f.setCantidad(Math.max(1, v))}
              />
            </div>
          </>
        ) : (
          <div style={ESTILO_ETIQUETA_CAMPO}>
            <span>{FLORES_INVENTARIO[f.tipo].pregunta}</span>
            <CampoCantidad
              valor={f.cantidad}
              etiqueta={f.tipo === "rosa" ? "número de paquetes" : `número de ${FLORES_INVENTARIO[f.tipo].plural.toLowerCase()}`}
              min={1}
              max={500}
              onSumar={(d) => f.setCantidad(Math.max(1, f.cantidad + d))}
              onFijar={(v) => f.setCantidad(Math.max(1, v))}
            />
          </div>
        )}
      </div>
    </div>
  );

  /** Tarjeta grande de una forma de contar (pantalla de inicio). */
  const renderTarjetaOpcion = (o: {
    icono: React.ReactNode;
    titulo: string;
    texto: string;
    destacada?: boolean;
    acciones: React.ReactNode;
  }) => (
    <div
      style={{
        padding: "14px 16px",
        borderRadius: "12px",
        background: o.destacada ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-ffffff, #FFFFFF)",
        border: o.destacada ? "1.5px solid #2F4737" : "1px solid var(--cb-e6e2da, #E6E2DA)",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        minWidth: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
        <span
          aria-hidden="true"
          style={{
            width: "38px",
            height: "38px",
            borderRadius: "10px",
            background: o.destacada ? "#2F4737" : "var(--cf-f6f4f0, #F6F4F0)",
            color: o.destacada ? "#FFFFFF" : "var(--ct-2f4737, #2F4737)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {o.icono}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
          <strong style={{ fontSize: "0.95rem", color: "var(--ct-1f1c19, #1F1C19)" }}>{o.titulo}</strong>
          <span style={{ fontSize: "0.82rem", color: "var(--ct-57524c, #57524C)", lineHeight: 1.4 }}>{o.texto}</span>
        </div>
      </div>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "auto" }}>{o.acciones}</div>
    </div>
  );

  const botonFoto = (modo: "camara" | "galeria", estilo: React.CSSProperties, texto: string) => (
    <label
      title={modo === "camara" ? "Abrir la cámara para tomar una foto" : "Elegir una o varias fotos del celular o computadora"}
      style={{ ...estilo, cursor: subiendoFotos ? "wait" : "pointer", opacity: subiendoFotos ? 0.7 : 1 }}
    >
      {subiendoFotos ? <Loader2 size={16} /> : modo === "camara" ? <Camera size={16} /> : <Upload size={16} />}
      <span>{subiendoFotos ? "Subiendo…" : texto}</span>
      <input
        type="file"
        accept="image/*"
        {...(modo === "camara" ? { capture: "environment" as const } : { multiple: true })}
        onChange={(e) => void handleSeleccionarFotos(e)}
        disabled={subiendoFotos}
        style={{ display: "none" }}
      />
    </label>
  );

  const descartarConteo = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("¿Descartar este conteo? Se borrará lo que contaste y no se guardará nada.")
    ) {
      return;
    }
    setFotosActuales([]);
    setMostrarPanelManual(false);
    setFotoAgregandoId(null);
    setFotoEliminadaReciente(null);
    setMensajeExito(null);
    setErrorMsg(null);
    setPasoNuevoInventario("conteo");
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
            <span>Contar inventario</span>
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
            <span>Variedades y fotos ({catalogoVariedades.length})</span>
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
                <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                  {pasoNuevoInventario === "ofertas"
                    ? "Paso 2 de 2 · Ofertas (opcional)"
                    : "Contar el inventario"}
                </h2>
                <span style={{ fontSize: "0.82rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.4 }}>
                  {pasoNuevoInventario === "ofertas"
                    ? "Toca una flor para ponerla en oferta y ajusta su descuento. Si no quieres ofertas, usa «Guardar sin ofertas»."
                    : fotosActuales.length > 0
                      ? "Corrige las cantidades con − y +. Al final revisa el resumen y guarda."
                      : "Cuenta las flores que hay en la tienda. Al final revisas el resumen y guardas."}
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
                    <span>1. Contar</span>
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
                    <span>2. Ofertas (opcional)</span>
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
                        ? "Todavía no hay inventario: cuenta las flores para que la tienda muestre lo que hay."
                        : `Hace ${vigenciaInventario.horasDesdeUltimoCorte} horas que no se cuenta el inventario (se debe contar cada ${vigenciaInventario.horasLimite} h).`}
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

            {/* INICIO: ELEGIR CÓMO CONTAR (FOTOS · CORREGIR EL ACTUAL · A MANO) */}
            {pasoNuevoInventario === "conteo" && fotosActuales.length === 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                  ¿Cómo quieres contar hoy?
                </span>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(250px, 100%), 1fr))",
                    gap: "10px",
                  }}
                >
                  {renderTarjetaOpcion({
                    icono: <Camera size={19} />,
                    titulo: "Con fotos de las rosas",
                    texto: "Toma o sube fotos de los paquetes. El sistema cuenta las rosas y tú solo revisas.",
                    destacada: true,
                    acciones: (
                      <>
                        {botonFoto("camara", ESTILO_BOTON_PRIMARIO, "Tomar foto")}
                        {botonFoto("galeria", ESTILO_BOTON_SECUNDARIO, "Elegir fotos")}
                      </>
                    ),
                  })}

                  {ultimoCorte &&
                    renderTarjetaOpcion({
                      icono: <RefreshCw size={18} />,
                      titulo: "Corregir el inventario actual",
                      texto: `Abre lo que hay en la tienda (${haceCuantoTexto(ultimoCorte.fechaCorte) || formatearFechaCorteInventario(ultimoCorte.fechaCorte)}) y cambia solo lo necesario, por ejemplo las orquídeas.`,
                      acciones: (
                        <button type="button" onClick={cargarUltimoInventarioCompleto} style={ESTILO_BOTON_SECUNDARIO}>
                          <RefreshCw size={16} />
                          <span>Corregir el actual</span>
                        </button>
                      ),
                    })}

                  {renderTarjetaOpcion({
                    icono: <ClipboardList size={18} />,
                    titulo: "Escribir a mano",
                    texto: "Sin fotos: eliges la flor y escribes cuántas hay.",
                    acciones: (
                      <button
                        type="button"
                        onClick={() => setMostrarPanelManual((prev) => !prev)}
                        aria-pressed={mostrarPanelManual}
                        style={
                          mostrarPanelManual
                            ? { ...ESTILO_BOTON_SECUNDARIO, border: "2px solid #2F4737", color: "#2F4737" }
                            : ESTILO_BOTON_SECUNDARIO
                        }
                      >
                        <ClipboardList size={16} />
                        <span>{mostrarPanelManual ? "Cerrar" : "Escribir a mano"}</span>
                      </button>
                    ),
                  })}
                </div>

                {/* Las demás flores se conservan: se muestran para que nadie piense que se pierden */}
                {floresPersistentesPrevias.length > 0 && (
                  <div
                    style={{
                      padding: "10px 13px",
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
                      <span style={{ fontSize: "0.82rem", color: "#581C87", lineHeight: 1.4 }}>
                        🌺 <strong>Las demás flores</strong> (orquídeas, girasoles, gerberas, lirios, tulipanes) se
                        cuentan una por una, sin fotos: se mantienen como están, salvo que las cambies.
                      </span>
                      <button
                        type="button"
                        onClick={cargarFloresPersistentesParaEditar}
                        style={{
                          ...ESTILO_BOTON_SECUNDARIO,
                          minHeight: "38px",
                          padding: "7px 12px",
                          border: "1px solid #C084FC",
                          color: "#6B21A8",
                          fontSize: "0.82rem",
                        }}
                      >
                        Cambiar solo estas flores
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {floresPersistentesPrevias.map((v, idx) => (
                        <span
                          key={`${v.tipoFlor}-${v.colorClave}-${idx}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 9px",
                            borderRadius: "999px",
                            background: "#FFFFFF",
                            border: "1px solid #E9D5FF",
                            fontSize: "0.76rem",
                            fontWeight: 600,
                            color: "#4C1D95",
                          }}
                        >
                          {v.imagenUrl && (
                            <img
                              src={v.imagenUrl}
                              alt=""
                              style={{ width: "16px", height: "16px", borderRadius: "50%", objectFit: "cover" }}
                            />
                          )}
                          <span>{v.variedadNombre}:</span>
                          <strong>
                            {v.tipoFlor === "orquidea" ? `${v.numeroFlores ?? v.cantidad}` : `${v.cantidad}`}
                          </strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CON CONTEO EN CURSO: AGREGAR MÁS O EMPEZAR DE NUEVO */}
            {pasoNuevoInventario === "conteo" && fotosActuales.length > 0 && (
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                    Agregar más:
                  </span>
                  {botonFoto("camara", { ...ESTILO_BOTON_SECUNDARIO, minHeight: "40px", padding: "8px 13px" }, "Tomar foto")}
                  {botonFoto("galeria", { ...ESTILO_BOTON_SECUNDARIO, minHeight: "40px", padding: "8px 13px" }, "Elegir fotos")}
                  <button
                    type="button"
                    onClick={() => setMostrarPanelManual((prev) => !prev)}
                    aria-pressed={mostrarPanelManual}
                    style={{
                      ...ESTILO_BOTON_SECUNDARIO,
                      minHeight: "40px",
                      padding: "8px 13px",
                      ...(mostrarPanelManual ? { border: "2px solid #2F4737", color: "#2F4737" } : {}),
                    }}
                  >
                    <ClipboardList size={16} />
                    <span>Escribir a mano</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={descartarConteo}
                  title="Borrar este conteo sin guardar y volver al inicio"
                  style={{
                    ...ESTILO_BOTON_SECUNDARIO,
                    minHeight: "38px",
                    padding: "7px 12px",
                    border: "1px solid var(--cb-e5caca, #E5CACA)",
                    color: "var(--ct-8a2e2e, #8A2E2E)",
                    fontSize: "0.8rem",
                  }}
                >
                  <X size={15} />
                  <span>Empezar de nuevo</span>
                </button>
              </div>
            )}

            {/* ESCRIBIR A MANO: ELEGIR FLOR, COLOR Y CANTIDAD */}
            {pasoNuevoInventario === "conteo" && mostrarPanelManual && (
              <form
                onSubmit={handleAgregarPaqueteManualSinFoto}
                style={{
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <strong style={{ fontSize: "0.92rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                    Escribir flores a mano
                  </strong>
                  <button
                    type="button"
                    onClick={() => setMostrarPanelManual(false)}
                    title="Cerrar"
                    aria-label="Cerrar escribir a mano"
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "var(--ct-847d74, #847D74)",
                      cursor: "pointer",
                      padding: "6px",
                      display: "inline-flex",
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {renderCamposNuevaFlor({
                  tipo: manualTipoFlor,
                  setTipo: setManualTipoFlor,
                  color: manualColor,
                  setColor: setManualColor,
                  variedadId: manualVariedadId,
                  setVariedadId: setManualVariedadId,
                  variedades: variedadesColorManual,
                  cantidad: manualCantidad,
                  setCantidad: setManualCantidad,
                  numeroFlores: manualNumeroFlores,
                  setNumeroFlores: setManualNumeroFlores,
                })}

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="submit" style={ESTILO_BOTON_PRIMARIO}>
                    <Plus size={16} />
                    <span>Agregar al conteo</span>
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
                              title="Volver a contar automáticamente las flores de esta foto"
                              aria-label="Volver a contar"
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
                              <span>{analizando ? "Contando…" : "Volver a contar"}</span>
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
                            <strong style={{ fontSize: "0.92rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                              {foto.esManual || !foto.imagenUrl
                                ? foto.nombreArchivo || "Flores escritas a mano"
                                : `Foto ${idx + 1}`}
                              {" — "}
                              {(() => {
                                const tot = totalesPorFlor(items);
                                return (
                                  ORDEN_FLORES_INVENTARIO.filter((t) => tot[t] > 0)
                                    .map((t) => textoCantidadFlor(t, tot[t]))
                                    .join(" · ") || "sin flores"
                                );
                              })()}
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
                                ? "Contando las flores de la foto…"
                                : fallaIaPorFoto[foto.id]
                                  ? "Sin conteo automático: mira el aviso de abajo"
                                  : foto.notaIa || "Revisa y corrige con − y +"}
                            </span>
                          </div>

                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() => {
                                if (fotoAgregandoId === foto.id) {
                                  setFotoAgregandoId(null);
                                  return;
                                }
                                // Empieza con el mismo tipo de flor de este grupo (p. ej. orquídeas)
                                const ultimo = items[items.length - 1];
                                const tipoInicial = ultimo ? tipoFlorDeItem(ultimo) : "rosa";
                                const ini = valoresInicialesFlor(tipoInicial);
                                setInlineTipoFlor(tipoInicial);
                                setInlineColor(ini.color);
                                setInlineCantidad(ini.cantidad);
                                setInlineNumeroFlores(9);
                                setFotoAgregandoId(foto.id);
                              }}
                              title="Agregar otra flor a esta foto o grupo"
                              aria-label="Agregar otra flor"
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
                              <Plus size={14} />
                              <span>Agregar otra flor</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleQuitarFotoConDeshacer(foto, idx)}
                              title="Quitar esta foto o grupo del conteo (se puede deshacer)"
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

                        {/* Falla de la IA al contar esta foto: qué pasó y qué hacer */}
                        {!analizando && fallaIaPorFoto[foto.id] && (() => {
                          const falla = fallaIaPorFoto[foto.id]!;
                          const externo = Boolean(falla.enlace && /^https?:\/\//.test(falla.enlace));
                          return (
                            <div
                              role="alert"
                              style={{
                                padding: "11px 13px",
                                borderRadius: "10px",
                                background: "#FEF2F2",
                                border: "1.5px solid #F87171",
                                color: "#7F1D1D",
                                display: "flex",
                                flexDirection: "column",
                                gap: "5px",
                                fontSize: "0.85rem",
                                lineHeight: 1.45,
                              }}
                            >
                              <strong style={{ fontSize: "0.92rem" }}>
                                ⚠️ La IA no pudo contar esta foto: {falla.titulo}
                              </strong>
                              <span>
                                <strong>Ahora:</strong> escribe las flores que ves con{" "}
                                <strong>+ Agregar otra flor</strong>. Cuando la IA vuelva, puedes tocar{" "}
                                <strong>Volver a contar</strong>.
                              </span>
                              <span>
                                <strong>Para el administrador:</strong> {falla.queHacer}
                              </span>
                              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                {falla.enlace && (
                                  <a
                                    href={falla.enlace}
                                    target={externo ? "_blank" : undefined}
                                    rel={externo ? "noopener noreferrer" : undefined}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      minHeight: "36px",
                                      padding: "6px 12px",
                                      borderRadius: "9px",
                                      background: "#DC2626",
                                      color: "#FFFFFF",
                                      fontWeight: 700,
                                      fontSize: "0.82rem",
                                      textDecoration: "none",
                                    }}
                                  >
                                    {falla.enlaceTexto || "Resolver"}
                                  </a>
                                )}
                                <details style={{ fontSize: "0.74rem", color: "#991B1B" }}>
                                  <summary style={{ cursor: "pointer" }}>Detalle técnico</summary>
                                  <code style={{ display: "block", whiteSpace: "pre-wrap", wordBreak: "break-word", marginTop: "4px" }}>
                                    {falla.detalle}
                                  </code>
                                </details>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Lista de variedades detectadas / agregadas con selector de variedad */}
                        {items.length > 0 ? (
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))",
                              gap: "10px",
                              minWidth: 0,
                            }}
                          >
                            {items.map((item) => {
                              const tipoItem = tipoFlorDeItem(item);
                              const esOrq = tipoItem === "orquidea";
                              const esRosa = tipoItem === "rosa";
                              const colDef = esOrq
                                ? COLORES_ORQUIDEA_CYMBIDIUM.find(
                                    (c) => c.clave === normalizarColorOrquideaClave(item.colorClave)
                                  )
                                : tipoItem === "girasol"
                                  ? { etiqueta: "Girasol", colorHex: "#EAB308" }
                                  : esTipoFlorPorUnidadConColor(tipoItem)
                                    ? coloresEstandarFlorPorUnidad(tipoItem).find((c) => c.clave === item.colorClave)
                                    : categoriasColores.find((c) => c.clave === item.colorClave);
                              const opcionesVariedad = esRosa
                                ? obtenerVariedadesPorColor(catalogoVariedades, item.colorClave)
                                : [];
                              const etiquetaTipo = esRosa
                                ? `Rosa${colDef?.etiqueta ? ` · ${colDef.etiqueta}` : ""}`
                                : FLORES_INVENTARIO[tipoItem].singular;
                              const estiloFila: React.CSSProperties = {
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "8px",
                                flexWrap: "wrap",
                              };

                              return (
                                <div
                                  key={item.id}
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "9px",
                                    padding: "10px 11px",
                                    borderRadius: "10px",
                                    background: "var(--cf-ffffff, #FFFFFF)",
                                    border: esOrq ? "1px solid #E9D5FF" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  }}
                                >
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "space-between" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0, flex: 1 }}>
                                      {item.imagenUrl ? (
                                        <img
                                          src={item.imagenUrl}
                                          alt=""
                                          style={{
                                            width: "38px",
                                            height: "38px",
                                            borderRadius: "8px",
                                            objectFit: "cover",
                                            background: "#1F1C19",
                                            flexShrink: 0,
                                          }}
                                        />
                                      ) : (
                                        <div
                                          aria-hidden="true"
                                          style={{
                                            width: "38px",
                                            height: "38px",
                                            borderRadius: "8px",
                                            background: "var(--cf-f6f4f0, #F6F4F0)",
                                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            flexShrink: 0,
                                            fontSize: "1.1rem",
                                          }}
                                        >
                                          {FLORES_INVENTARIO[tipoItem].emoji}
                                        </div>
                                      )}

                                      <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0, flex: 1 }}>
                                        <span
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            fontSize: "0.72rem",
                                            fontWeight: 700,
                                            textTransform: "uppercase",
                                            letterSpacing: "0.04em",
                                            color: "var(--ct-6e6861, #6E6861)",
                                          }}
                                        >
                                          <span
                                            style={{
                                              width: "8px",
                                              height: "8px",
                                              borderRadius: "50%",
                                              background: colDef?.colorHex ?? "#847D74",
                                              border: "1px solid var(--cb-000000-a140, rgba(0,0,0,0.14))",
                                              flexShrink: 0,
                                            }}
                                          />
                                          {etiquetaTipo}
                                        </span>

                                        {esOrq ? (
                                          <select
                                            value={normalizarColorOrquideaClave(item.colorClave)}
                                            onChange={(e) => handleCambiarColorOrquideaItem(foto.id, item.id, e.target.value)}
                                            aria-label="Color de la orquídea"
                                            style={{ ...ESTILO_SELECT, minHeight: "36px", padding: "6px 8px", fontWeight: 600, fontSize: "0.86rem" }}
                                          >
                                            {COLORES_ORQUIDEA_CYMBIDIUM.map((c) => (
                                              <option key={c.clave} value={c.clave}>
                                                {c.etiqueta}
                                              </option>
                                            ))}
                                          </select>
                                        ) : esRosa ? (
                                          <select
                                            value={item.variedadId ?? ""}
                                            onChange={(e) => handleCambiarVariedadItem(foto.id, item.id, e.target.value)}
                                            aria-label="Variedad de rosa"
                                            title="Cambiar la variedad de esta rosa"
                                            style={{ ...ESTILO_SELECT, minHeight: "36px", padding: "6px 8px", fontWeight: 600, fontSize: "0.86rem" }}
                                          >
                                            {!item.variedadId && <option value="">{item.variedadNombre}</option>}
                                            {opcionesVariedad.map((v) => (
                                              <option key={v.id} value={v.id}>
                                                {v.esDefecto ? `★ ${v.nombre}` : v.nombre}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <strong style={{ fontSize: "0.9rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                                            {item.variedadNombre || FLORES_INVENTARIO[tipoItem].plural}
                                          </strong>
                                        )}
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleEliminarItem(foto.id, item.id)}
                                      title="Quitar esta flor del conteo"
                                      aria-label={`Quitar ${item.variedadNombre}`}
                                      style={{
                                        width: "36px",
                                        height: "36px",
                                        border: "none",
                                        borderRadius: "8px",
                                        background: "transparent",
                                        color: "var(--ct-847d74, #847D74)",
                                        cursor: "pointer",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                      }}
                                    >
                                      <X size={17} />
                                    </button>
                                  </div>

                                  {esOrq && (
                                    <div style={estiloFila}>
                                      <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#6B21A8" }}>Orquídeas</span>
                                      <CampoCantidad
                                        valor={Number(item.numeroFlores ?? 0)}
                                        etiqueta={`orquídeas de ${item.variedadNombre}`}
                                        acento="#6B21A8"
                                        onSumar={(d) => handleCambiarFloresOrquidea(foto.id, item.id, d)}
                                        onFijar={(v) => handleFijarFloresOrquidea(foto.id, item.id, v)}
                                      />
                                    </div>
                                  )}
                                  <div style={estiloFila}>
                                    <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                                      {esOrq ? "Varas" : FLORES_INVENTARIO[tipoItem].unidadLarga}
                                    </span>
                                    <CampoCantidad
                                      valor={Number(item.cantidad) || 0}
                                      etiqueta={`${esOrq ? "varas" : FLORES_INVENTARIO[tipoItem].unidadLarga.toLowerCase()} de ${item.variedadNombre}`}
                                      onSumar={(d) => handleCambiarCantidadItem(foto.id, item.id, d)}
                                      onFijar={(v) => handleFijarCantidadItem(foto.id, item.id, v)}
                                    />
                                  </div>
                                </div>
                              );
                            })}

                          </div>
                        ) : (
                          !analizando &&
                          !fallaIaPorFoto[foto.id] && (
                            <div style={{ fontSize: "0.8rem", color: "var(--ct-847d74, #847D74)" }}>
                              Todavía no hay flores aquí. Usa <strong>+ Agregar otra flor</strong>.
                            </div>
                          )
                        )}

                        {/* Agregar otra flor a esta foto o grupo */}
                        {fotoAgregandoId === foto.id && (
                          <div
                            style={{
                              padding: "12px 13px",
                              borderRadius: "10px",
                              background: "var(--cf-ffffff, #FFFFFF)",
                              border: "1px dashed var(--cb-847d74, #847D74)",
                              display: "flex",
                              flexDirection: "column",
                              gap: "12px",
                            }}
                          >
                            <strong style={{ fontSize: "0.88rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                              Agregar otra flor {foto.imagenUrl ? "a esta foto" : "a este grupo"}
                            </strong>
                            {renderCamposNuevaFlor({
                              tipo: inlineTipoFlor,
                              setTipo: setInlineTipoFlor,
                              color: inlineColor,
                              setColor: setInlineColor,
                              variedadId: inlineVariedadId,
                              setVariedadId: setInlineVariedadId,
                              variedades: variedadesColorInline,
                              cantidad: inlineCantidad,
                              setCantidad: setInlineCantidad,
                              numeroFlores: inlineNumeroFlores,
                              setNumeroFlores: setInlineNumeroFlores,
                            })}
                            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", flexWrap: "wrap" }}>
                              <button type="button" onClick={() => setFotoAgregandoId(null)} style={ESTILO_BOTON_SECUNDARIO}>
                                Cancelar
                              </button>
                              <button type="button" onClick={() => handleAgregarItemEnFoto(foto.id)} style={ESTILO_BOTON_PRIMARIO}>
                                <Plus size={16} />
                                <span>Agregar</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* RESUMEN: ASÍ QUEDARÁ LA TIENDA + QUÉ PASA CON LO NO CONTADO + GUARDAR */}
                <div
                  style={{
                    padding: "16px 18px",
                    borderRadius: "12px",
                    background: "var(--cf-f8f7f4, #F8F7F4)",
                    border: "1px solid var(--cb-dfdad0, #DFDAD0)",
                    borderLeft: "4px solid #2F4737",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                    <strong style={{ fontSize: "0.98rem", color: "var(--ct-1f1c19, #1F1C19)" }}>Revisa y guarda</strong>
                    <span style={{ fontSize: "0.82rem", color: "var(--ct-57524c, #57524C)" }}>
                      Así quedará el inventario en la tienda:
                    </span>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(min(115px, 100%), 1fr))",
                      gap: "8px",
                    }}
                  >
                    {ORDEN_FLORES_INVENTARIO.filter((t) => t === "rosa" || totalesFinales[t] > 0 || totalesUltimoCorte[t] > 0).map((t) => {
                      const def = FLORES_INVENTARIO[t];
                      const cantidad = totalesFinales[t];
                      const antes = ultimoCorte ? totalesUltimoCorte[t] : null;
                      const enCero = cantidad === 0;
                      return (
                        <div
                          key={`tot-${t}`}
                          style={{
                            padding: "10px 12px",
                            borderRadius: "10px",
                            background: enCero ? "var(--cf-fffbeb, #FFFBEB)" : "var(--cf-ffffff, #FFFFFF)",
                            border: enCero ? "1px solid #F59E0B" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "2px",
                          }}
                        >
                          <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                            {def.emoji} {def.plural}
                          </span>
                          <span style={{ fontSize: "1.35rem", fontWeight: 800, color: enCero ? "#92400E" : "var(--ct-1f1c19, #1F1C19)", lineHeight: 1.15 }}>
                            {cantidad}
                            {def.unidad && (
                              <span style={{ fontSize: "0.78rem", fontWeight: 600, marginLeft: "4px", color: "var(--ct-6e6861, #6E6861)" }}>
                                {def.unidad}
                              </span>
                            )}
                          </span>
                          {antes !== null && antes !== cantidad && (
                            <span style={{ fontSize: "0.72rem", color: "var(--ct-6e6861, #6E6861)" }}>Antes: {antes}</span>
                          )}
                          {enCero && antes !== null && antes > 0 && (
                            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#92400E" }}>Quedará sin {def.plural.toLowerCase()}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {itemsFinales.length > 0 && (
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {itemsFinales.map((v) => (
                        <span
                          key={`fin-${v.id}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 9px",
                            borderRadius: "999px",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            border: "1px solid var(--cb-e2ddd4, #E2DDD4)",
                            fontSize: "0.77rem",
                            fontWeight: 600,
                            color: "var(--ct-2e2a26, #2E2A26)",
                          }}
                        >
                          {v.imagenUrl ? (
                            <img src={v.imagenUrl} alt="" style={{ width: "16px", height: "16px", borderRadius: "50%", objectFit: "cover" }} />
                          ) : (
                            <span aria-hidden="true">{FLORES_INVENTARIO[v.tipoFlor].emoji}</span>
                          )}
                          {v.tipoFlor === "orquidea" ? v.numeroFlores ?? v.cantidad : v.cantidad} {v.variedadNombre}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Lo que no se contó en esta ocasión: mantener o dejar en cero (decisión explícita) */}
                  {(preguntarMantenerRosas || preguntarMantenerOtras) && (
                    <div
                      style={{
                        padding: "11px 13px",
                        borderRadius: "10px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                      }}
                    >
                      <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                        Flores que no contaste esta vez
                      </span>
                      {preguntarMantenerRosas && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <label style={{ display: "flex", alignItems: "flex-start", gap: "9px", cursor: "pointer", fontSize: "0.85rem", color: "var(--ct-1f1c19, #1F1C19)", lineHeight: 1.4 }}>
                            <input
                              type="checkbox"
                              checked={mantenerRosasPrevias}
                              onChange={(e) => setMantenerRosasPrevias(e.target.checked)}
                              style={{ width: "20px", height: "20px", marginTop: "1px", flexShrink: 0 }}
                            />
                            <span>
                              Mantener las <strong>rosas</strong> como están ({totalesUltimoCorte.rosa} paq.:{" "}
                              {rosasPrevias.map((r) => `${r.cantidad} ${r.variedadNombre}`).join(", ")}
                              {ultimoCorte ? ` · contadas ${haceCuantoTexto(ultimoCorte.fechaCorte)}` : ""})
                            </span>
                          </label>
                          {!mantenerRosasPrevias && (
                            <span style={{ marginLeft: "29px", fontSize: "0.78rem", fontWeight: 700, color: "#92400E" }}>
                              ⚠️ La tienda quedará sin rosas.
                            </span>
                          )}
                        </div>
                      )}
                      {preguntarMantenerOtras && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <label style={{ display: "flex", alignItems: "flex-start", gap: "9px", cursor: "pointer", fontSize: "0.85rem", color: "var(--ct-1f1c19, #1F1C19)", lineHeight: 1.4 }}>
                            <input
                              type="checkbox"
                              checked={mantenerFloresPersistentes}
                              onChange={(e) => setMantenerFloresPersistentes(e.target.checked)}
                              style={{ width: "20px", height: "20px", marginTop: "1px", flexShrink: 0 }}
                            />
                            <span>
                              Mantener <strong>las demás flores</strong> como están (
                              {floresPersistentesPrevias
                                .map((v) => `${v.tipoFlor === "orquidea" ? v.numeroFlores ?? v.cantidad : v.cantidad} ${v.variedadNombre}`)
                                .join(", ")}
                              )
                            </span>
                          </label>
                          <div style={{ marginLeft: "29px", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            {!mantenerFloresPersistentes && (
                              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#92400E" }}>
                                ⚠️ Esas flores quedarán en 0 en la tienda.
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={cargarFloresPersistentesParaEditar}
                              style={{
                                border: "none",
                                background: "transparent",
                                color: "#6B21A8",
                                fontSize: "0.8rem",
                                fontWeight: 700,
                                textDecoration: "underline",
                                cursor: "pointer",
                                padding: "2px 0",
                              }}
                            >
                              Cambiar sus cantidades
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <label style={{ ...ESTILO_ETIQUETA_CAMPO, maxWidth: "520px" }}>
                    Nota (opcional)
                    <input
                      type="text"
                      value={observaciones}
                      onChange={(e) => setObservaciones(e.target.value)}
                      placeholder="Ej. Rosas frescas de la finca Tabacundo"
                      style={{ ...ESTILO_SELECT, fontWeight: 400 }}
                    />
                  </label>

                  {hayAnalisisEnCurso && (
                    <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ct-92400e, #92400E)", display: "flex", alignItems: "center", gap: "6px" }}>
                      <Loader2 size={15} /> Espera un momento: todavía se están contando las fotos.
                    </div>
                  )}
                  {totalFloresFinales === 0 && !hayAnalisisEnCurso && (
                    <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ct-92400e, #92400E)" }}>
                      Agrega al menos una flor para poder guardar.
                    </div>
                  )}

                  {(() => {
                    const bloqueado = guardando || hayAnalisisEnCurso || totalFloresFinales === 0;
                    const estiloBloqueo: React.CSSProperties = bloqueado
                      ? { opacity: 0.55, cursor: guardando ? "wait" : "not-allowed" }
                      : {};
                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                          {hayOfertasVigentes ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleFinalizarInventario("con_ofertas")}
                                disabled={bloqueado}
                                style={{ ...ESTILO_BOTON_PRIMARIO, ...estiloBloqueo }}
                              >
                                {guardando && modoGuardadoFinal === "con_ofertas" ? <Loader2 size={17} /> : <Check size={17} />}
                                <span>
                                  {guardando && modoGuardadoFinal === "con_ofertas"
                                    ? "Guardando…"
                                    : `Guardar inventario (mantiene ${clavesOfertaActivas.length} oferta${clavesOfertaActivas.length === 1 ? "" : "s"})`}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={handleIrAPasoOfertas}
                                disabled={bloqueado}
                                style={{ ...ESTILO_BOTON_SECUNDARIO, border: "1px solid #BE185D", color: "#9D174D", ...estiloBloqueo }}
                              >
                                <Tag size={16} />
                                <span>Cambiar ofertas</span>
                                <ArrowRight size={15} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleFinalizarInventario("sin_ofertas")}
                                disabled={bloqueado}
                                style={{ ...ESTILO_BOTON_PRIMARIO, ...estiloBloqueo }}
                              >
                                {guardando && modoGuardadoFinal === "sin_ofertas" ? <Loader2 size={17} /> : <Check size={17} />}
                                <span>{guardando && modoGuardadoFinal === "sin_ofertas" ? "Guardando…" : "Guardar inventario"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleIrAPasoOfertas}
                                disabled={bloqueado}
                                style={{ ...ESTILO_BOTON_SECUNDARIO, border: "1px solid #BE185D", color: "#9D174D", ...estiloBloqueo }}
                              >
                                <Tag size={16} />
                                <span>Guardar y poner ofertas</span>
                                <ArrowRight size={15} />
                              </button>
                            </>
                          )}
                        </div>
                        <span style={{ fontSize: "0.76rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.4 }}>
                          {hayOfertasVigentes
                            ? `Ofertas actuales en la tienda: ${clavesOfertaActivas
                                .map((cl) => `${obtenerEtiquetaClaveOferta(cl)} -${descuentosOfertaPorClave[cl]}%`)
                                .join(", ")}.`
                            : "Las ofertas son opcionales: ponen un descuento en la tienda a las flores que elijas."}
                          {hayOfertasVigentes && (
                            <>
                              {" "}
                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    typeof window === "undefined" ||
                                    window.confirm("¿Guardar el inventario y quitar todas las ofertas de la tienda?")
                                  ) {
                                    void handleFinalizarInventario("sin_ofertas");
                                  }
                                }}
                                disabled={bloqueado}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  padding: 0,
                                  color: "var(--ct-8a2e2e, #8A2E2E)",
                                  fontSize: "0.76rem",
                                  fontWeight: 700,
                                  textDecoration: "underline",
                                  cursor: bloqueado ? "not-allowed" : "pointer",
                                }}
                              >
                                Guardar y quitar las ofertas
                              </button>
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })()}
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
                      Así quedará la tienda (paso 1 listo)
                    </span>
                    <strong style={{ fontSize: "0.9rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                      {ORDEN_FLORES_INVENTARIO.filter((t) => t === "rosa" || totalesFinales[t] > 0)
                        .map((t) => `${FLORES_INVENTARIO[t].emoji} ${textoCantidadFlor(t, totalesFinales[t])}`)
                        .join(" · ")}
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
                    title="Volver al paso 1 para corregir cantidades o fotos"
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
                    <span>Corregir el conteo</span>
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
                    aria-label="Corregir el conteo"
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
                    <span>Corregir el conteo</span>
                  </button>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => void handleFinalizarInventario("sin_ofertas")}
                      disabled={guardando}
                      title="Guardar el inventario y dejar la tienda sin ofertas"
                      aria-label="Guardar sin ofertas"
                      style={{
                        ...ESTILO_BOTON_SECUNDARIO,
                        border: "1px solid #2F4737",
                        color: "#2F4737",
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
                          ? "Guardando…"
                          : "Guardar sin ofertas"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleFinalizarInventario("con_ofertas")}
                      disabled={guardando}
                      title="Guardar el inventario y activar en la tienda las ofertas elegidas"
                      aria-label="Guardar con ofertas"
                      style={{
                        ...ESTILO_BOTON_PRIMARIO,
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
                          ? "Guardando…"
                          : `Guardar con ofertas${clavesOfertaActivas.length > 0 ? ` (${clavesOfertaActivas.length})` : ""}`}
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
                    Inventario actual en la tienda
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
                          {haceCuantoTexto(ultimoCorte.fechaCorte) ? ` (${haceCuantoTexto(ultimoCorte.fechaCorte)})` : ""}
                        </span>
                        {" · "}
                        <span>
                          {formatearTextoConsolidadoVariedades(ultimoCorte, catalogoVariedades)}
                        </span>
                      </>
                    ) : (
                      <span style={{ color: "var(--ct-6e6861, #6E6861)", fontWeight: 500 }}>
                        Todavía no se ha guardado ningún inventario
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                {ultimoCorte &&
                  ORDEN_FLORES_INVENTARIO.filter((t) => t === "rosa" || totalesUltimoCorte[t] > 0).map((t) => (
                    <div
                      key={t}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "999px",
                        background: ESTILO_CHIP_FLOR[t].fondo,
                        border: `1px solid ${ESTILO_CHIP_FLOR[t].borde}`,
                        color: ESTILO_CHIP_FLOR[t].texto,
                        fontSize: "0.76rem",
                        fontWeight: 600,
                      }}
                    >
                      {t === "rosa" ? "" : `${FLORES_INVENTARIO[t].emoji} `}
                      {FLORES_INVENTARIO[t].plural}: {totalesUltimoCorte[t]}
                      {t === "rosa" ? " paq." : ""}
                    </div>
                  ))}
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
                          ? `Ofertas en la tienda (${clavesOfertaActivas.length}):`
                          : "Sin ofertas en la tienda"}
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
                    <span>{mostrarEditorOfertasManual ? "Cerrar ofertas" : "Cambiar ofertas"}</span>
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
                          <span>Quitar todas</span>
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
                          <span>Guardar ofertas</span>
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
              Inventarios anteriores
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
