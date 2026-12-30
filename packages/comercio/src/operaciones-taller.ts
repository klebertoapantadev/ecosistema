// Modelos puros, consolidadores, formateadores y cola IndexedDB Offline-First
// para las 3 herramientas operativas de tienda y campo:
//   1. Inventario Fotográfico de Rosas con IA ARIA
//   2. Galería de Disponibles para Entrega Inmediata (1 a 2 horas)
//   3. Órdenes de Trabajo (Exequiales IESS), Confirmación Universal de Entregas e Informes Quincenales

import type { ItemConteoVariedad } from "./catalogo-variedades-rosas";
import { interpretarClaveResumenFlorPorUnidad } from "./catalogo-variedades-rosas";
import type { FotosTallerPedido } from "./fotos-taller";

export interface DefinicionColorRosa {
  clave: string;
  etiqueta: string;
  colorHex: string;
  fondoHex: string;
  textoHex: string;
  esTinturado?: boolean;
}

export const COLORES_ROSAS_ESTANDAR: DefinicionColorRosa[] = [
  { clave: "rojo", etiqueta: "Rojo", colorHex: "#DC2626", fondoHex: "#FEF2F2", textoHex: "#991B1B" },
  {
    clave: "blanco",
    etiqueta: "Blanco & Crema",
    colorHex: "#CBD5E1",
    fondoHex: "#F8FAFC",
    textoHex: "#334155",
  },
  {
    clave: "rosado",
    etiqueta: "Rosa",
    colorHex: "#F472B6",
    fondoHex: "#FDF2F8",
    textoHex: "#9D174D",
  },
  {
    clave: "fucsia",
    etiqueta: "Fucsia",
    colorHex: "#DB2777",
    fondoHex: "#FCE7F3",
    textoHex: "#831843",
  },
  {
    clave: "amarillo",
    etiqueta: "Amarillo",
    colorHex: "#EAB308",
    fondoHex: "#FEFCE8",
    textoHex: "#854D0E",
  },
  {
    clave: "durazno",
    etiqueta: "Durazno",
    colorHex: "#FB923C",
    fondoHex: "#FFF7ED",
    textoHex: "#9A3412",
  },
  {
    clave: "naranja",
    etiqueta: "Naranja",
    colorHex: "#EA580C",
    fondoHex: "#FFEDD5",
    textoHex: "#9A3412",
  },
  {
    clave: "lavanda",
    etiqueta: "Lavanda",
    colorHex: "#A855F7",
    fondoHex: "#FAF5FF",
    textoHex: "#6B21A8",
  },
  {
    clave: "novedad",
    etiqueta: "Novedad",
    colorHex: "#8B5CF6",
    fondoHex: "#F5F3FF",
    textoHex: "#5B21B6",
  },
  {
    clave: "azul",
    etiqueta: "Azul",
    colorHex: "#2563EB",
    fondoHex: "#EFF6FF",
    textoHex: "#1E40AF",
    esTinturado: true,
  },
  {
    clave: "negro",
    etiqueta: "Negro",
    colorHex: "#18181B",
    fondoHex: "#F4F4F5",
    textoHex: "#18181B",
    esTinturado: true,
  },
  {
    clave: "dorado",
    etiqueta: "Dorado",
    colorHex: "#D4AF37",
    fondoHex: "#FEFCE8",
    textoHex: "#854D0E",
    esTinturado: true,
  },
  {
    clave: "tinturado",
    etiqueta: "Tinturado",
    colorHex: "#2563EB",
    fondoHex: "#EFF6FF",
    textoHex: "#1E40AF",
    esTinturado: true,
  },
  {
    clave: "verde",
    etiqueta: "Verde",
    colorHex: "#16A34A",
    fondoHex: "#F0FDF4",
    textoHex: "#166534",
  },
];

export interface FotoConteoBonches {
  id: string;
  imagenUrl: string;
  nombreArchivo?: string;
  conteoColores: Record<string, number>;
  itemsVariedad?: ItemConteoVariedad[];
  notaIa?: string;
  analizadoPorIa?: boolean;
  esManual?: boolean;
}

export interface CorteInventarioRosas {
  id: string;
  secuencial?: number;
  negocio: string;
  localCodigo: string;
  fechaCorte: string;
  registradoPor?: string | null;
  registradoNombre: string;
  totalPaquetes: number;
  resumenColores: Record<string, number>;
  observaciones?: string | null;
  fotos: FotoConteoBonches[];
}

const DIAS_ES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES_CORTOS_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

/**
 * Formatea un timestamp ISO al formato operativo requerido:
 * Ejemplo: "Lunes 16Nov 8:00AM"
 */
export function formatearFechaCorteInventario(iso?: string | null): string {
  if (!iso) return "Sin registro previo";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return String(iso);

  try {
    const partes = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Guayaquil",
      weekday: "short",
      day: "numeric",
      month: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(fecha);

    const map: Record<string, string> = {};
    for (const p of partes) {
      map[p.type] = p.value;
    }
    const idxSemana = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      map.weekday || ""
    );
    const diaNombre = idxSemana >= 0 ? DIAS_ES[idxSemana] : "Día";
    const numDia = map.day || String(fecha.getDate());
    const idxMes = Math.max(0, Math.min(11, Number(map.month || 1) - 1));
    const mesCorto = MESES_CORTOS_ES[idxMes] || "";
    const hora = map.hour || "12";
    const min = map.minute || "00";
    const ampm = (map.dayPeriod || "AM").toUpperCase().replace(/\s+/g, "");

    return `${diaNombre} ${numDia}${mesCorto} ${hora}:${min}${ampm}`;
  } catch {
    const d = DIAS_ES[fecha.getDay()] || "";
    const mes = MESES_CORTOS_ES[fecha.getMonth()] || "";
    const h24 = fecha.getHours();
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 || 12;
    const min = String(fecha.getMinutes()).padStart(2, "0");
    return `${d} ${fecha.getDate()}${mes} ${h12}:${min}${ampm}`;
  }
}

export function consolidarFotosInventario(fotos: FotoConteoBonches[]): {
  resumenColores: Record<string, number>;
  totalPaquetes: number;
} {
  const resumen: Record<string, number> = {};
  let total = 0;

  for (const foto of fotos) {
    for (const [color, valor] of Object.entries(foto.conteoColores || {})) {
      const n = Math.max(0, Math.round(Number(valor) || 0));
      if (n <= 0) continue;
      const clave = normalizarClaveColorRosa(color);
      resumen[clave] = (resumen[clave] ?? 0) + n;
      total += n;
    }
  }

  return { resumenColores: resumen, totalPaquetes: total };
}

export function normalizarClaveColorRosa(texto: string): string {
  const t = String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  if (t.includes("roj") || t.includes("explorer") || t.includes("freedom") || t.includes("red"))
    return "rojo";
  if (
    t.includes("blanc") ||
    t.includes("crema") ||
    t.includes("mondial") ||
    t.includes("playa") ||
    t.includes("vendela") ||
    t.includes("white")
  )
    return "blanco";
  if (
    t.includes("fucsia") ||
    t.includes("rosa intenso") ||
    t.includes("hot pink") ||
    t.includes("hotpink") ||
    t.includes("floyd") ||
    t.includes("cherry") ||
    t.includes("magenta")
  )
    return "fucsia";
  if (
    t.includes("rosa") ||
    t.includes("rozad") ||
    t.includes("frutteto") ||
    t.includes("hermosa") ||
    t.includes("pink")
  )
    return "rosado";
  if (t.includes("amarill") || t.includes("brighton") || t.includes("yellow") || t.includes("girasol"))
    return "amarillo";
  if (t.includes("naranj") || t.includes("orange") || t.includes("mandarin") || t.includes("high magic"))
    return "naranja";
  if (t.includes("durazn") || t.includes("kahala") || t.includes("salmon") || t.includes("peach") || t.includes("coral"))
    return "durazno";
  if (t.includes("lavand") || t.includes("lila") || t.includes("morad") || t.includes("purpl") || t.includes("cool water") || t.includes("ocean song"))
    return "lavanda";
  if (t.includes("verd") || t.includes("green") || t.includes("wasabi")) return "verde";
  if (t.includes("tintur") || t.includes("azul") || t.includes("celeste") || t.includes("blue") || t.includes("rainbow") || t.includes("arcoiris"))
    return "tinturado";
  if (t.includes("novedad") || t.includes("novelty") || t.includes("bicolor") || t.includes("matiz") || t.includes("magic"))
    return "novedad";
  return "novedad";
}

export function formatearResumenInventarioTexto(resumenColores?: Record<string, number> | null): string {
  if (!resumenColores) return "0 paquetes";
  const partes: string[] = [];

  for (const def of COLORES_ROSAS_ESTANDAR) {
    const cant = Number(resumenColores[def.clave]) || 0;
    if (cant > 0) {
      partes.push(`${cant} ${def.etiqueta.toLowerCase()}`);
    }
  }
  for (const [k, v] of Object.entries(resumenColores)) {
    const cant = Number(v) || 0;
    if (cant > 0 && !COLORES_ROSAS_ESTANDAR.some((d) => d.clave === k)) {
      const kLow = k.toLowerCase();
      if (kLow === "girasol" || kLow === "girasoles") {
        partes.push(`${cant} girasoles`);
      } else if (kLow.startsWith("orquidea_")) {
        const colOrq = kLow.slice(9);
        partes.push(`${cant} orquídeas ${colOrq}`);
      } else if (interpretarClaveResumenFlorPorUnidad(kLow)) {
        const flor = interpretarClaveResumenFlorPorUnidad(kLow)!;
        const nombre =
          flor.tipo === "gerbera"
            ? cant === 1 ? "gerbera" : "gerberas"
            : flor.tipo === "lirio"
              ? cant === 1 ? "lirio" : "lirios"
              : cant === 1 ? "tulipán" : "tulipanes";
        partes.push(`${cant} ${nombre}${flor.color && flor.color !== "surtido" ? ` ${flor.color}` : ""}`);
      } else {
        partes.push(`${cant} ${k}`);
      }
    }
  }

  return partes.length > 0 ? partes.join(", ") : "0 paquetes";
}

/**
 * Normaliza el color de orquídea a las 5 categorías operativas oficiales:
 * blanco, beige, verde, amarilla, lila.
 */
export function normalizarColorOrquideaCymbidium(texto: string): string {
  const t = String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^orquidea[_\s-]+/i, "")
    .trim();
  if (t.includes("blanc") || t.includes("white")) return "blanco";
  if (t.includes("beige") || t.includes("crema") || t.includes("champagne") || t.includes("naranj") || t.includes("bronce"))
    return "beige";
  if (t.includes("verd") || t.includes("green") || t.includes("limon")) return "verde";
  if (t.includes("amarill") || t.includes("yellow") || t.includes("dorad")) return "amarilla";
  if (
    t.includes("lila") ||
    t.includes("lavand") ||
    t.includes("morad") ||
    t.includes("purpl") ||
    t.includes("rosa") ||
    t.includes("pink") ||
    t.includes("fucsia") ||
    t.includes("vino") ||
    t.includes("burdeo") ||
    t.includes("bicolor")
  )
    return "lila";
  return "blanco";
}

export function extraerConteoJsonDesdeRespuestaAria(texto: string): {
  conteoColores: Record<string, number>;
  variedadesDetectadas?: Array<{
    tipoFlor?: "rosa" | "girasol" | "orquidea";
    colorClave: string;
    variedad?: string;
    cantidad: number;
    numeroFlores?: number;
  }>;
  notaIa?: string;
} {
  const limpio = String(texto || "").trim();
  if (!limpio) return { conteoColores: {} };

  const bloqueJson =
    limpio.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ??
    limpio.match(/(\{[\s\S]*\})/)?.[1] ??
    null;

  if (bloqueJson) {
    try {
      const parsed = JSON.parse(bloqueJson) as Record<string, unknown>;
      const conteo: Record<string, number> = {};
      const variedadesDetectadas: Array<{
        tipoFlor?: "rosa" | "girasol" | "orquidea";
        colorClave: string;
        variedad?: string;
        cantidad: number;
        numeroFlores?: number;
      }> = [];

      const girasolesDirectos = Math.max(
        0,
        Math.round(Number(parsed.girasoles ?? parsed.girasol ?? 0) || 0)
      );
      if (girasolesDirectos > 0) {
        variedadesDetectadas.push({
          tipoFlor: "girasol",
          colorClave: "girasol",
          variedad: "Girasoles",
          cantidad: girasolesDirectos,
        });
        conteo.girasol = (conteo.girasol ?? 0) + girasolesDirectos;
      }

      if (Array.isArray(parsed.orquideas)) {
        for (const row of parsed.orquideas) {
          if (!row || typeof row !== "object") continue;
          const r = row as Record<string, unknown>;
          const varas = Math.max(1, Math.round(Number(r.varas ?? r.tallos ?? 1) || 1));
          const numeroFlores = Math.max(
            0,
            Math.round(
              Number(
                r.numero_orquideas ?? r.numero_flores ?? r.flores ?? r.campanas ?? r.cantidad ?? r.blooms ?? 0
              ) || 0
            )
          );
          if (varas <= 0 && numeroFlores <= 0) continue;
          const colorClave = normalizarColorOrquideaCymbidium(String(r.color ?? r.colorClave ?? ""));
          const variedad =
            typeof r.variedad === "string" && r.variedad.trim()
              ? r.variedad.trim()
              : `Orquídea ${colorClave.charAt(0).toUpperCase()}${colorClave.slice(1)}`;
          const numOrq = numeroFlores > 0 ? numeroFlores : varas;
          variedadesDetectadas.push({
            tipoFlor: "orquidea",
            colorClave,
            variedad,
            cantidad: varas,
            numeroFlores: numOrq,
          });
          conteo[`orquidea_${colorClave}`] = (conteo[`orquidea_${colorClave}`] ?? 0) + numOrq;
        }
      }

      if (Array.isArray(parsed.variedades)) {
        for (const row of parsed.variedades) {
          if (!row || typeof row !== "object") continue;
          const r = row as Record<string, unknown>;
          const tipoRaw = String(r.tipo ?? r.tipoFlor ?? r.tipo_flor ?? "").toLowerCase();
          const esOrq = tipoRaw.includes("orquid") || tipoRaw.includes("cymbidium");
          const esGir =
            tipoRaw.includes("girasol") ||
            String(r.color ?? r.variedad ?? "").toLowerCase().includes("girasol");
          const cant = Math.round(Number(r.cantidad ?? r.paquetes ?? r.varas ?? r.count) || 0);
          const numeroFlores = Math.max(
            0,
            Math.round(Number(r.numero_orquideas ?? r.numero_flores ?? r.flores ?? r.campanas ?? 0) || 0)
          );
          if (cant <= 0 && numeroFlores <= 0) continue;
          if (esGir) {
            const unidadesGir = Math.max(1, cant || numeroFlores);
            variedadesDetectadas.push({
              tipoFlor: "girasol",
              colorClave: "girasol",
              variedad: "Girasoles",
              cantidad: unidadesGir,
            });
            conteo.girasol = (conteo.girasol ?? 0) + unidadesGir;
            continue;
          }
          const colorClave = esOrq
            ? normalizarColorOrquideaCymbidium(String(r.color ?? r.colorClave ?? r.color_clave ?? ""))
            : normalizarClaveColorRosa(String(r.color ?? r.colorClave ?? r.color_clave ?? ""));
          const variedad =
            typeof r.variedad === "string" && r.variedad.trim() ? r.variedad.trim() : undefined;
          const numOrq = esOrq ? (numeroFlores > 0 ? numeroFlores : Math.max(1, cant)) : undefined;
          variedadesDetectadas.push({
            tipoFlor: esOrq ? "orquidea" : "rosa",
            colorClave,
            variedad,
            cantidad: Math.max(1, cant),
            numeroFlores: numOrq,
          });
          const claveConteo = esOrq ? `orquidea_${colorClave}` : colorClave;
          conteo[claveConteo] = (conteo[claveConteo] ?? 0) + (esOrq ? numOrq ?? 1 : Math.max(1, cant));
        }
      }

      const origenColores =
        parsed.colores && typeof parsed.colores === "object"
          ? (parsed.colores as Record<string, unknown>)
          : variedadesDetectadas.length === 0
            ? parsed
            : null;

      if (origenColores) {
        for (const [k, v] of Object.entries(origenColores)) {
          if (
            k === "nota" ||
            k === "observacion" ||
            k === "total" ||
            k === "total_paquetes" ||
            k === "variedades" ||
            k === "orquideas" ||
            k === "girasoles"
          )
            continue;
          const n = Math.round(Number(v) || 0);
          if (n > 0) {
            if (k.toLowerCase() === "girasol" || k.toLowerCase() === "girasoles") {
              if (!conteo.girasol) {
                conteo.girasol = n;
              }
              continue;
            }
            const clave = normalizarClaveColorRosa(k);
            if (variedadesDetectadas.length === 0) {
              conteo[clave] = (conteo[clave] ?? 0) + n;
            }
          }
        }
      }

      const nota =
        typeof parsed.nota === "string"
          ? parsed.nota
          : typeof parsed.observacion === "string"
            ? parsed.observacion
            : undefined;
      if (Object.keys(conteo).length > 0 || variedadesDetectadas.length > 0 || nota) {
        return {
          conteoColores: conteo,
          variedadesDetectadas: variedadesDetectadas.length > 0 ? variedadesDetectadas : undefined,
          notaIa: nota,
        };
      }
    } catch {
      // Continuar con extracción por expresiones regulares en español
    }
  }

  const conteoRegex: Record<string, number> = {};
  const regexPares =
    /(\d{1,3})\s+(?:paquetes?\s+(?:de\s+)?|bonches?\s+(?:de\s+)?)?(rojos?|rojas?|blancos?|blancas?|rosados?|rosadas?|rozados?|fucsias?|amarillos?|amarillas?|duraznos?|naranjas?|lavandas?|lilas?|morados?|bicolore?s?|novedad(?:es)?|azules?|tinturados?|verdes?)/gi;
  let m: RegExpExecArray | null;
  while ((m = regexPares.exec(limpio)) !== null) {
    const n = Number(m[1]) || 0;
    const col = normalizarClaveColorRosa(m[2] || "");
    if (n > 0) {
      conteoRegex[col] = (conteoRegex[col] ?? 0) + n;
    }
  }

  return { conteoColores: conteoRegex, notaIa: limpio.slice(0, 180) };
}

// =============================================================================
// MÓDULO 2: GALERÍA DE DISPONIBLES PARA ENTREGA INMEDIATA (1 A 2 HORAS)
// =============================================================================

export interface ArregloEntregaInmediata {
  productoId: string;
  varianteId: string;
  slug: string;
  sku: string;
  nombre: string;
  descripcion: string;
  precio: number;
  precioComparacion?: number | null;
  imagenUrl: string;
  galeriaUrls: string[];
  stockDisponible: number;
  tiempoEntregaTexto: string;
  activo: boolean;
  motivoBaja?: string | null;
  ordenVentaCodigo?: string | null;
  usos?: string[];
  beneficios?: string[];
  categoriaOrigenId?: string | null;
  categoriaOrigenSlug?: string | null;
  categoriaOrigenNombre?: string | null;
  productoOrigenId?: string | null;
  varianteOrigenId?: string | null;
  creadoEn: string;
  actualizadoEn?: string;
}

export interface PresetEntregaInmediata {
  clave: string;
  nombre: string;
  etiqueta: string;
  precioSugerido?: number;
  tipoSoporteIaSugerido?: "mesa" | "piso" | "pedestal";
  coreanoIaSugerido?: boolean;
}

export const CLAVE_PRESET_ENTREGA_OTROS = "otros" as const;

export const PRESETS_ENTREGA_INMEDIATA: readonly PresetEntregaInmediata[] = [
  {
    clave: "abanico_condolencias_xl",
    nombre: "Abanico Condolencias XL",
    etiqueta: "Abanico Condolencias XL ($45)",
    precioSugerido: 45,
    tipoSoporteIaSugerido: "piso",
    coreanoIaSugerido: false,
  },
  {
    clave: "pedestal_condolencias_xl",
    nombre: "Pedestal Condolencias XL",
    etiqueta: "Pedestal Condolencias XL ($50)",
    precioSugerido: 50,
    tipoSoporteIaSugerido: "pedestal",
    coreanoIaSugerido: false,
  },
  {
    clave: "bouquet_coreano_m",
    nombre: "Bouquet Coreano M",
    etiqueta: "Bouquet Coreano M",
    tipoSoporteIaSugerido: "mesa",
    coreanoIaSugerido: true,
  },
] as const;

/**
 * Infiere automáticamente los usos existentes del catálogo (`PRESETS_USOS_FLORISTERIA`)
 * a partir del nombre del producto de entrega inmediata.
 * Si contiene "condolencias" (o "condolencia"), asigna `"condolencias"` ("🕊️ Condolencias / Duelo").
 */
export function inferirUsosEntregaInmediata(nombre?: string | null): string[] {
  const normalizado = String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (normalizado.includes("condolencias") || normalizado.includes("condolencia")) {
    return ["condolencias"];
  }
  return [];
}

/**
 * Combina los usos existentes de un producto con los inferidos a partir de su nombre
 * sin duplicar claves.
 */
export function combinarUsosConInferidos(
  usosExistentes?: readonly string[] | null,
  nombre?: string | null
): string[] {
  const resultado: string[] = [];
  const vistos = new Set<string>();
  const candidatos = [
    ...(Array.isArray(usosExistentes) ? usosExistentes : []),
    ...inferirUsosEntregaInmediata(nombre),
  ];
  for (const item of candidatos) {
    const limpio = String(item || "").trim();
    const clave = limpio.toLowerCase();
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(limpio);
  }
  return resultado;
}

/**
 * Resuelve la clave de preset rápida correspondiente al nombre ingresado,
 * o `"otros"` si el operador escribió un nombre personalizado.
 */
export function resolverPresetEntregaInmediataPorNombre(nombre?: string | null): string {
  const limpio = String(nombre || "").trim().toLowerCase();
  if (!limpio) return "";
  const coincidencia = PRESETS_ENTREGA_INMEDIATA.find(
    (p) => p.nombre.toLowerCase() === limpio
  );
  return coincidencia ? coincidencia.clave : CLAVE_PRESET_ENTREGA_OTROS;
}

/**
 * Normaliza una lista o texto multilínea de características de entrega inmediata,
 * quitando viñetas iniciales y deduplicando entradas repetidas.
 */
export function normalizarCaracteristicasEntregaInmediata(
  entrada?: string | readonly string[] | null
): string[] {
  if (!entrada) return [];
  const crudas = Array.isArray(entrada)
    ? entrada
    : typeof entrada === "string"
    ? entrada.split(/\r?\n/)
    : [];
  const resultado: string[] = [];
  const vistos = new Set<string>();
  for (const item of crudas) {
    const limpio = String(item || "")
      .replace(/^[•\-*✓✔\s]+/, "")
      .trim();
    if (!limpio) continue;
    const clave = limpio.toLowerCase().replace(/[.]+$/, "").trim();
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(limpio);
  }
  return resultado;
}

/**
 * Calcula un precio rebajado por monto fijo o porcentaje conservando el precio normal
 * en `nuevoAntes` cuando resulta mayor al nuevo precio final (mínimo $1.00).
 */
export function calcularPrecioRebajadoEntregaInmediata(params: {
  precioActual?: number | null;
  precioAntes?: number | null;
  tipo: "monto" | "porcentaje";
  valor: number;
}): { nuevoPrecio: number; nuevoAntes: number | null } {
  const actual = Number(params.precioActual);
  const antes = Number(params.precioAntes);
  const refActual = Number.isFinite(actual) && actual > 0 ? actual : Number.isFinite(antes) && antes > 0 ? antes : 0;
  const refAntes = Number.isFinite(antes) && antes > 0 ? antes : refActual;
  if (refActual <= 0) {
    return { nuevoPrecio: 0, nuevoAntes: null };
  }

  const valorSeguro = Math.max(0, Number(params.valor) || 0);
  let raw = refActual;
  if (params.tipo === "monto") {
    raw = refActual - valorSeguro;
  } else {
    const pct = Math.min(95, valorSeguro);
    const basePct = refAntes > 0 ? refAntes : refActual;
    raw = basePct * (1 - pct / 100);
  }

  const nuevoPrecio = Math.max(1, Math.round(raw * 100) / 100);
  const antesFinal = refAntes > nuevoPrecio ? Math.round(refAntes * 100) / 100 : null;
  return { nuevoPrecio, nuevoAntes: antesFinal };
}

/**
 * Sugiere la configuración de Estudio IA (soporte y papel coreano) a partir
 * del nombre y categoría de un producto copiado del catálogo.
 */
export function inferirSugerenciasIaDesdeCatalogo(params: {
  nombre?: string | null;
  categoriaNombre?: string | null;
  categoriaSlug?: string | null;
}): { tipoSoporteIa: "mesa" | "piso" | "pedestal"; coreanoIa: boolean } {
  const texto = [params.nombre, params.categoriaNombre, params.categoriaSlug]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  let tipoSoporteIa: "mesa" | "piso" | "pedestal" = "mesa";
  if (/(pedestal|tripode|corona)/.test(texto)) {
    tipoSoporteIa = "pedestal";
  } else if (texto.includes("abanico")) {
    tipoSoporteIa = "piso";
  }

  const coreanoIa = texto.includes("coreano");
  return { tipoSoporteIa, coreanoIa };
}

// =============================================================================
// MÓDULO 3: ÓRDENES DE TRABAJO (EXEQUIALES IESS), CONFIRMACIÓN POD & OFFLINE
// =============================================================================

export interface DatosProveedorInformeIess {
  tituloInforme: string;
  nombreProveedor: string;
  razonSocial: string;
  ruc: string;
  direccion: string;
  telefono: string;
  correoElectronico: string;
  personaContacto: string;
  descripcionServicioDefecto?: string;
  recursosDefecto?: string;
}

export const OPCIONES_SALA_EXEQUIALES = [
  "Sala 1",
  "Sala 2",
  "Sala 3",
  "Sala 4",
  "Capilla / Oficina",
] as const;

export const UBICACION_FIJA_EXEQUIALES =
  "Avenida Río Coca, Los Laureles, 170513 Distrito Metropolitano de Quito, Pichincha, Ecuador";

export const COORDENADAS_FIJAS_EXEQUIALES = {
  latitud: -0.164698,
  longitud: -78.468799,
  precisionMetros: 35,
  tituloCiudad: "Distrito Metropolitano de Quito, Ecuador",
} as const;

export const COORDINADORES_IESS_DEFECTO = [
  "Exequiales IESS",
  "Cristian Montaluiza",
  "Cristina",
  "Sonia Posso",
] as const;

export const OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES = [
  "Set condolencias (3 arreglos)",
  "Cubre cofre (1 arreglo)",
] as const;

export const SOLICITANTES_EXEQUIALES_FRECUENTES = [
  "Cristian Montaluisa",
  "Cristina",
] as const;

export const RANGOS_HORARIO_ENTREGA_TIENDA = [
  { codigo: "A", valor: "A) 09:00 - 13:00", etiqueta: "A) 09:00 - 13:00", corto: "09:00–13:00" },
  { codigo: "B", valor: "B) 13:00 - 17:00", etiqueta: "B) 13:00 - 17:00", corto: "13:00–17:00" },
  { codigo: "C", valor: "C) 17:00 - 20:00", etiqueta: "C) 17:00 - 20:00", corto: "17:00–20:00" },
] as const;

export type ModoSelectorHorarioEntrega =
  | "A) 09:00 - 13:00"
  | "B) 13:00 - 17:00"
  | "C) 17:00 - 20:00"
  | "HORA_EXACTA"
  | "LO_ANTES_POSIBLE"
  | (string & {});

export function normalizarFranjaHorariaTienda(valor?: string | null): string {
  const v = (valor || "").trim();
  if (!v) return "A) 09:00 - 13:00";
  // Respetar franjas especiales o configuradas explícitamente con rango HH:MM - HH:MM (ej. "A) 07:00 - 14:00")
  if (/^[A-Za-z]\)\s*\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}/.test(v)) {
    return v;
  }
  const low = v.toLowerCase();
  if (low === "manana" || low === "mañana" || low.startsWith("a)") || low.includes("09:00")) {
    return "A) 09:00 - 13:00";
  }
  if (
    low === "tarde" ||
    low.startsWith("b)") ||
    low.includes("13:00") ||
    low.includes("14:00")
  ) {
    return "B) 13:00 - 17:00";
  }
  if (low === "noche" || low.startsWith("c)") || low.includes("17:00")) {
    return "C) 17:00 - 20:00";
  }
  return v;
}

export function extraerHoraHhMm(valor?: string | null): string {
  const txt = String(valor || "").trim();
  const match = txt.match(/\b(\d{1,2}):(\d{2})\b/);
  if (!match) return "";
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return "";
  }
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function sumarMinutosHhMm(hhmm: string, minutos: number): string {
  const base = extraerHoraHhMm(hhmm);
  if (!base) return "11:00";
  const [h, m] = base.split(":").map(Number);
  const total = Math.max(0, Math.min(23 * 60 + 59, (h ?? 0) * 60 + (m ?? 0) + minutos));
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

/** Minutos antes de la hora límite en que empieza la ventana de entrega de Exequiales. */
export const MINUTOS_VENTANA_EXEQUIALES = 30;

/**
 * Exequiales: la hora que se registra es la hora LÍMITE de entrega, así que la franja
 * que se muestra es «(límite − 30 min) - límite». Ej.: "10:00" → "09:30 - 10:00".
 * Devuelve "" si no hay una hora válida.
 */
export function formatearVentanaExequialDesdeLimite(horaLimite?: string | null): string {
  const limite = extraerHoraHhMm(horaLimite);
  if (!limite) return "";
  return `${sumarMinutosHhMm(limite, -MINUTOS_VENTANA_EXEQUIALES)} - ${limite}`;
}

/**
 * Para Exequiales, una hora suelta ("10:00") se interpreta como límite y se lleva a su franja
 * («09:30 - 10:00»). Cualquier otro valor se devuelve igual.
 */
export function normalizarRangoHorarioExequial(valor: string | null | undefined, esExequiales?: boolean): string {
  const txt = String(valor || "").trim();
  if (!esExequiales || !txt || validarRangoPersonalizadoHorario(txt).ok) return txt;
  return formatearVentanaExequialDesdeLimite(txt) || txt;
}

export function parsearRangoPersonalizadoHorario(valor?: string | null): {
  inicio: string;
  fin: string;
} {
  const txt = String(valor || "").trim();
  const matches = Array.from(txt.matchAll(/\b(\d{1,2}):(\d{2})\b/g));
  const formatear = (m: RegExpMatchArray) => {
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return "";
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };
  const h1 = matches[0] ? formatear(matches[0]) : "";
  const h2 = matches[1] ? formatear(matches[1]) : "";
  if (h1 && h2) {
    return { inicio: h1, fin: h2 };
  }
  if (h1) {
    return { inicio: h1, fin: sumarMinutosHhMm(h1, 60) };
  }
  return { inicio: "10:00", fin: "11:00" };
}

export function validarRangoPersonalizadoHorario(
  valor?: string | null
):
  | { ok: true; inicio: string; fin: string; rangoFormateado: string; duracionMin: number }
  | { ok: false; error: string } {
  const txt = String(valor || "").trim();
  const matches = Array.from(txt.matchAll(/\b(\d{1,2}):(\d{2})\b/g));
  if (matches.length < 2) {
    return {
      ok: false,
      error: "Indica un rango horario (hora inicio y hora fin, mínimo 30 min; recomendado 1 hora).",
    };
  }
  const { inicio, fin } = parsearRangoPersonalizadoHorario(txt);
  const [h1, m1] = inicio.split(":").map(Number);
  const [h2, m2] = fin.split(":").map(Number);
  const min1 = (h1 ?? 0) * 60 + (m1 ?? 0);
  const min2 = (h2 ?? 0) * 60 + (m2 ?? 0);
  const duracionMin = min2 - min1;
  if (duracionMin < 30) {
    return {
      ok: false,
      error: "El rango personalizado debe tener al menos 30 minutos entre inicio y fin (recomendado 1 hora).",
    };
  }
  return {
    ok: true,
    inicio,
    fin,
    rangoFormateado: `${inicio} - ${fin}`,
    duracionMin,
  };
}

export function inferirFranjaDesdeHoraExacta(hora?: string | null): string {
  const hhmm = extraerHoraHhMm(hora);
  if (!hhmm) return "A) 09:00 - 13:00";
  const hh = Number(hhmm.slice(0, 2));
  if (hh < 13) return "A) 09:00 - 13:00";
  if (hh < 17) return "B) 13:00 - 17:00";
  return "C) 17:00 - 20:00";
}

export function resolverEstadoInicialHorario(entrada: {
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  esExequiales?: boolean;
}): { modo: ModoSelectorHorarioEntrega; horaExacta: string } {
  const hEsp = String(entrada.horaEspecifica || "").trim();
  const franja = String(entrada.franjaHoraria || "").trim();

  if (hEsp) {
    const lowH = hEsp.toLowerCase();
    if (lowH.includes("antes posible") || lowH === "urgente" || lowH === "inmediata") {
      return { modo: "LO_ANTES_POSIBLE", horaExacta: "" };
    }
    if (
      /^[a-z]\)\s*\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}/i.test(hEsp) ||
      lowH.includes("09:00 - 13:00") ||
      lowH.includes("13:00 - 17:00") ||
      lowH.includes("17:00 - 20:00")
    ) {
      return {
        modo: normalizarFranjaHorariaTienda(hEsp) as ModoSelectorHorarioEntrega,
        horaExacta: "",
      };
    }
    const hhmm = extraerHoraHhMm(hEsp);
    if (hhmm) {
      // Exequiales: una sola hora es el límite → se edita como «límite − 30 min - límite»
      if (entrada.esExequiales && !validarRangoPersonalizadoHorario(hEsp).ok) {
        return { modo: "HORA_EXACTA", horaExacta: formatearVentanaExequialDesdeLimite(hhmm) };
      }
      const { inicio, fin } = parsearRangoPersonalizadoHorario(hEsp);
      return { modo: "HORA_EXACTA", horaExacta: `${inicio} - ${fin}` };
    }
  }

  if (franja) {
    const lowF = franja.toLowerCase();
    if (lowF.includes("antes posible") || lowF === "urgente") {
      return { modo: "LO_ANTES_POSIBLE", horaExacta: "" };
    }
    if (lowF === "hora_exacta") {
      const { inicio, fin } = parsearRangoPersonalizadoHorario(hEsp || "10:00 - 11:00");
      return { modo: "HORA_EXACTA", horaExacta: `${inicio} - ${fin}` };
    }
    if (/^[a-z]\)\s*\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}/i.test(franja)) {
      return { modo: franja as ModoSelectorHorarioEntrega, horaExacta: "" };
    }
    const hhmmEnFranja =
      !lowF.startsWith("a)") &&
      !lowF.startsWith("b)") &&
      !lowF.startsWith("c)") &&
      !lowF.includes("-")
        ? extraerHoraHhMm(franja)
        : "";
    if (hhmmEnFranja) {
      const { inicio, fin } = parsearRangoPersonalizadoHorario(hhmmEnFranja);
      return { modo: "HORA_EXACTA", horaExacta: `${inicio} - ${fin}` };
    }
    const norm = normalizarFranjaHorariaTienda(franja);
    if (
      norm === "A) 09:00 - 13:00" ||
      norm === "B) 13:00 - 17:00" ||
      norm === "C) 17:00 - 20:00"
    ) {
      return { modo: norm, horaExacta: "" };
    }
  }

  return {
    modo: entrada.esExequiales ? "LO_ANTES_POSIBLE" : "A) 09:00 - 13:00",
    horaExacta: "",
  };
}

export function construirValoresHorarioGuardar(
  modo: ModoSelectorHorarioEntrega,
  horaExacta: string,
  opciones?: { esExequiales?: boolean }
): { franjaHoraria: string | null; horaEspecifica: string | null } {
  if (modo === "LO_ANTES_POSIBLE") {
    return {
      franjaHoraria: null,
      horaEspecifica: "Lo antes posible",
    };
  }
  if (modo === "HORA_EXACTA" && opciones?.esExequiales) {
    // Exequiales: se guarda solo la hora LÍMITE (fin de la franja), como en el resto del flujo
    const val = validarRangoPersonalizadoHorario(horaExacta);
    const limite = val.ok ? val.fin : extraerHoraHhMm(horaExacta);
    if (limite) {
      return { franjaHoraria: inferirFranjaDesdeHoraExacta(limite), horaEspecifica: limite };
    }
  }
  if (modo === "HORA_EXACTA") {
    const val = validarRangoPersonalizadoHorario(horaExacta);
    if (val.ok) {
      return {
        franjaHoraria: inferirFranjaDesdeHoraExacta(val.inicio),
        horaEspecifica: val.rangoFormateado,
      };
    }
    const { inicio, fin } = parsearRangoPersonalizadoHorario(horaExacta);
    return {
      franjaHoraria: inferirFranjaDesdeHoraExacta(inicio),
      horaEspecifica: `${inicio} - ${fin}`,
    };
  }
  return {
    franjaHoraria: normalizarFranjaHorariaTienda(modo),
    horaEspecifica: null,
  };
}

export function formatearHorarioEntregaOrden(entrada: {
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  esExequiales?: boolean;
}): string {
  const hEsp = String(entrada.horaEspecifica || "").trim();
  const franja = String(entrada.franjaHoraria || "").trim();
  if (hEsp) {
    if (hEsp.toLowerCase().includes("antes posible")) {
      return "Lo antes posible";
    }
    const valRango = validarRangoPersonalizadoHorario(hEsp);
    if (valRango.ok) {
      return `Rango ${valRango.rangoFormateado}`;
    }
    const hhmm = extraerHoraHhMm(hEsp);
    if (hhmm) {
      // Exequiales: la hora es el límite → ventana de 30 min que termina en esa hora
      if (entrada.esExequiales) return formatearVentanaExequialDesdeLimite(hhmm);
      return `${hhmm} - ${sumarMinutosHhMm(hhmm, 60)}`;
    }
    return hEsp;
  }
  if (franja && franja.toLowerCase() !== "hora_exacta") {
    return franja;
  }
  return entrada.esExequiales ? "Lo antes posible" : "A) 09:00 - 13:00";
}

export function esNombreFallecidoPendiente(valor?: string | null): boolean {
  const v = String(valor || "")
    .trim()
    .toLowerCase();
  if (!v) return true;
  return (
    v === "por coordinar" ||
    v === "por confirmar" ||
    v.startsWith("por confirmar (") ||
    v.startsWith("por coordinar (") ||
    v === "destinatario"
  );
}

export type EstadoOrdenTaller =
  | "PENDIENTE_ENVIO"
  | "ENVIADO_TALLER"
  | "EN_PREPARACION"
  | "LISTO_ENTREGA"
  | "EN_RUTA"
  | "ENTREGADO"
  | "CONFIRMADO"
  | "CERRADO"
  | "ANULADO";

export interface EtapaKanbanTallerDef {
  paso: number;
  estadoTaller: EstadoOrdenTaller;
  estadoPedido: string;
  etiqueta: string;
  etiquetaCorta: string;
  colorFondo: string;
  colorTexto: string;
  colorBorde: string;
}

export const ETAPAS_KANBAN_TALLER: readonly EtapaKanbanTallerDef[] = [
  {
    paso: 1,
    estadoTaller: "EN_PREPARACION",
    estadoPedido: "EN_PREPARACION",
    etiqueta: "1. En Taller",
    etiquetaCorta: "En Taller",
    colorFondo: "#E0F2FE",
    colorTexto: "#0369A1",
    colorBorde: "#7DD3FC",
  },
  {
    paso: 2,
    estadoTaller: "LISTO_ENTREGA",
    estadoPedido: "LISTO_TALLER",
    etiqueta: "2. Listo en Taller",
    etiquetaCorta: "Listo en Taller",
    colorFondo: "#D1FAE5",
    colorTexto: "#065F46",
    colorBorde: "#6EE7B7",
  },
  {
    paso: 3,
    estadoTaller: "EN_RUTA",
    estadoPedido: "EN_RUTA",
    etiqueta: "3. En Ruta",
    etiquetaCorta: "En Ruta",
    colorFondo: "#E0E7FF",
    colorTexto: "#3730A3",
    colorBorde: "#A5B4FC",
  },
  {
    paso: 4,
    estadoTaller: "ENTREGADO",
    estadoPedido: "ENTREGADO",
    etiqueta: "4. Entregado",
    etiquetaCorta: "Entregado",
    colorFondo: "#F0FDF4",
    colorTexto: "#15803D",
    colorBorde: "#86EFAC",
  },
  {
    paso: 5,
    estadoTaller: "CONFIRMADO",
    estadoPedido: "ENTREGADO_CONFIRMADO",
    etiqueta: "5. Confirmado",
    etiquetaCorta: "Confirmado",
    colorFondo: "#ECFDF5",
    colorTexto: "#065F46",
    colorBorde: "#34D399",
  },
  {
    paso: 6,
    estadoTaller: "CERRADO",
    estadoPedido: "CERRADO",
    etiqueta: "6. Cerrado",
    etiquetaCorta: "Cerrado",
    colorFondo: "#E2E8F0",
    colorTexto: "#334155",
    colorBorde: "#CBD5E1",
  },
];

export function normalizarEtapaKanbanTaller(
  estadoTaller?: string | null,
  estadoPago?: string | null
): EstadoOrdenTaller {
  const t = String(estadoTaller || "").trim().toUpperCase();
  const p = String(estadoPago || "").trim().toUpperCase();
  if (t === "CERRADO" || p === "CERRADO") return "CERRADO";
  if (t === "CONFIRMADO" || p === "ENTREGADO_CONFIRMADO") return "CONFIRMADO";
  if (t === "ENTREGADO" || p === "ENTREGADO") return "ENTREGADO";
  if (t === "EN_RUTA" || p === "EN_RUTA") return "EN_RUTA";
  if (t === "LISTO_ENTREGA" || t === "LISTO_TALLER" || p === "LISTO_TALLER") return "LISTO_ENTREGA";
  return "EN_PREPARACION";
}

export function obtenerSiguienteEtapaTaller(
  estadoActual: EstadoOrdenTaller
): EtapaKanbanTallerDef | null {
  const norm = normalizarEtapaKanbanTaller(estadoActual);
  const idx = ETAPAS_KANBAN_TALLER.findIndex((e) => e.estadoTaller === norm);
  if (idx < 0 || idx >= ETAPAS_KANBAN_TALLER.length - 1) return null;
  return ETAPAS_KANBAN_TALLER[idx + 1] ?? null;
}

export type EstadoOrdenUnico =
  | "NUEVO_POR_CONFIRMAR"
  | "EN_PREPARACION"
  | "LISTO_TALLER"
  | "EN_RUTA"
  | "ENTREGADO"
  | "ENTREGADO_CONFIRMADO"
  | "CERRADO"
  | "CANCELADO";

/**
 * Unifica cualquier estado histórico o de taller en un solo Estado de la Orden:
 * 0. Nuevo / Reserva -> 1. En Taller -> 2. Listo en Taller -> 3. En Ruta
 * -> 4. Entregado -> 5. Confirmado -> 6. Cerrado (o Cancelado).
 */
export function normalizarEstadoOrdenUnico(
  estadoOrden?: string | null,
  estadoTaller?: string | null
): EstadoOrdenUnico {
  const t = String(estadoTaller || "").trim().toUpperCase();
  const o = String(estadoOrden || "").trim().toUpperCase();

  if (
    t === "ANULADO" ||
    o === "CANCELADO" ||
    o === "CANCELADA" ||
    o === "ANULADO" ||
    o === "ANULADA" ||
    o === "NO_ACEPTADA"
  ) {
    return "CANCELADO";
  }
  if (t === "CERRADO" || o === "CERRADO") return "CERRADO";
  if (t === "CONFIRMADO" || o === "ENTREGADO_CONFIRMADO" || o === "CONFIRMADO") {
    return "ENTREGADO_CONFIRMADO";
  }
  if (t === "ENTREGADO" || o === "ENTREGADO") return "ENTREGADO";
  if (t === "EN_RUTA" || o === "EN_RUTA") return "EN_RUTA";
  if (t === "LISTO_ENTREGA" || t === "LISTO_TALLER" || o === "LISTO_TALLER" || o === "LISTO_ENTREGA") {
    return "LISTO_TALLER";
  }
  if (t === "EN_PREPARACION" || t === "ENVIADO_TALLER" || o === "EN_PREPARACION") {
    return "EN_PREPARACION";
  }
  return "NUEVO_POR_CONFIRMAR";
}

export interface InsigniaEstadoPagoPedido {
  codigo: "PAGADO" | "PAGO_PENDIENTE" | "CREDITO" | "CONVENIO_IESS";
  etiqueta: string;
  bg: string;
  fg: string;
  border: string;
}

/**
 * Resuelve el Estado del Pago de forma completamente independiente al Estado de la Orden.
 */
export function resolverEstadoPagoPedido(params: {
  estadoPago?: string | null;
  estadoOrden?: string | null;
  metodoPago?: string | null;
  esExequiales?: boolean;
  tieneRespuestaPlux?: boolean;
  tieneComprobante?: boolean;
}): InsigniaEstadoPagoPedido {
  const ep = String(params.estadoPago || "").trim().toUpperCase();
  const eo = String(params.estadoOrden || "").trim().toUpperCase();
  const mp = String(params.metodoPago || "").trim().toLowerCase();

  if (params.esExequiales || mp.includes("convenio") || ep === "CONVENIO_IESS") {
    return {
      codigo: "CONVENIO_IESS",
      etiqueta: "Convenio IESS",
      bg: "#F1F5F9",
      fg: "#334155",
      border: "#CBD5E1",
    };
  }
  if (ep.includes("CREDITO") || mp === "credito") {
    return {
      codigo: "CREDITO",
      etiqueta: "Crédito",
      bg: "#EFF6FF",
      fg: "#1D4ED8",
      border: "#BFDBFE",
    };
  }
  if (
    ep === "PENDIENTE_PAGO" ||
    ep === "PENDIENTE" ||
    ep === "COTIZANDO" ||
    ep === "PAGO_SOLICITADO" ||
    (!ep && (eo === "PENDIENTE_PAGO" || eo === "ENVIADA" || eo === "NUEVO_POR_CONFIRMAR"))
  ) {
    return {
      codigo: "PAGO_PENDIENTE",
      etiqueta: "Pago pendiente",
      bg: "#FEF3C7",
      fg: "#92400E",
      border: "#FCD34D",
    };
  }
  if (
    params.tieneRespuestaPlux ||
    ep === "PAGADO" ||
    ep === "PAGADA" ||
    ep === "APROBADA" ||
    ep === "APROBADO" ||
    ep === "VALIDADO" ||
    ep === "ABONADO" ||
    ep === "ORDEN_CONFIRMADA" ||
    ep === "NUEVO_CONFIRMADO" ||
    ep === "RESERVA_CONFIRMADA" ||
    params.tieneComprobante ||
    ["EN_PREPARACION", "LISTO_TALLER", "EN_RUTA", "ENTREGADO", "ENTREGADO_CONFIRMADO", "CERRADO"].includes(eo)
  ) {
    return {
      codigo: "PAGADO",
      etiqueta: "Pagado",
      bg: "#DCFCE7",
      fg: "#166534",
      border: "#86EFAC",
    };
  }
  return {
    codigo: "PAGO_PENDIENTE",
    etiqueta: "Pago pendiente",
    bg: "#FEF3C7",
    fg: "#92400E",
    border: "#FCD34D",
  };
}

export type OrigenOrdenTaller =
  | "VENTA_TIENDA"
  | "PROFORMA_EVENTO"
  | "MANUAL_ADMIN"
  | "EXEQUIALES_LLAMADA";

export type ClasificacionOperativaPedido =
  | "FLORISTERIA_OCASIONES"
  | "CONDOLENCIAS"
  | "EVENTOS"
  | "EXEQUIALES";

export interface DefinicionClasificacionPedido {
  clave: ClasificacionOperativaPedido;
  etiqueta: string;
  etiquetaCorta: string;
  descripcion: string;
  /** Nombre semántico del ícono Lucide */
  iconoClave: "Flower2" | "HeartHandshake" | "Sparkles" | "Ribbon";
  /** Paleta activa (pedido pendiente / en curso) */
  acentoHex: string;
  fondoHex: string;
  bordeHex: string;
  textoHex: string;
  /** Paleta atenuada/opaca (entrega confirmada en calendario) */
  acentoOpacoHex: string;
  fondoOpacoHex: string;
  bordeOpacoHex: string;
  textoOpacoHex: string;
}

export const CLASIFICACIONES_OPERATIVAS_PEDIDO: readonly DefinicionClasificacionPedido[] = [
  {
    clave: "CONDOLENCIAS",
    etiqueta: "Condolencias",
    etiquetaCorta: "Condolencias",
    descripcion: "Coronas, pedestales y arreglos fúnebres particulares con tarjeta y dirección de entrega",
    iconoClave: "HeartHandshake",
    acentoHex: "#4E4740",
    fondoHex: "#F6F3EE",
    bordeHex: "#D8D0C5",
    textoHex: "#332E29",
    acentoOpacoHex: "#7A7269",
    fondoOpacoHex: "#F5F2EC",
    bordeOpacoHex: "#DDD5C9",
    textoOpacoHex: "#574E46",
  },
  {
    clave: "EVENTOS",
    etiqueta: "Eventos",
    etiquetaCorta: "Eventos",
    descripcion: "Decoración floral, ceremonias, bodas, montajes especiales y mobiliario",
    iconoClave: "Sparkles",
    acentoHex: "#9C5266",
    fondoHex: "#FAF4F6",
    bordeHex: "#E6CED5",
    textoHex: "#733747",
    acentoOpacoHex: "#876F76",
    fondoOpacoHex: "#F5F0F2",
    bordeOpacoHex: "#DFD1D5",
    textoOpacoHex: "#5C4A4F",
  },
  {
    clave: "EXEQUIALES",
    etiqueta: "Exequiales",
    etiquetaCorta: "Exequiales",
    descripcion: "Órdenes de convenio Exequiales por sala y persona fallecida (sin tarjeta ni dirección)",
    iconoClave: "Ribbon",
    acentoHex: "#63506B",
    fondoHex: "#F6F3F8",
    bordeHex: "#DBD1E0",
    textoHex: "#47374E",
    acentoOpacoHex: "#7D7282",
    fondoOpacoHex: "#F4F1F5",
    bordeOpacoHex: "#D9D2DC",
    textoOpacoHex: "#594F5E",
  },
  {
    clave: "FLORISTERIA_OCASIONES",
    etiqueta: "Pedido",
    etiquetaCorta: "Pedido",
    descripcion: "Ramos, box florales, cumpleaños, aniversarios y ocasiones especiales (domicilio o retiro)",
    iconoClave: "Flower2",
    acentoHex: "#3D5A45",
    fondoHex: "#F3F6F3",
    bordeHex: "#C9D6CC",
    textoHex: "#2C4232",
    acentoOpacoHex: "#6E655D",
    fondoOpacoHex: "#F5F2EC",
    bordeOpacoHex: "#DDD5C9",
    textoOpacoHex: "#574E46",
  },
] as const;

export function obtenerDefinicionClasificacionPedido(
  clave?: string | null
): DefinicionClasificacionPedido {
  const norm = String(clave || "").trim().toUpperCase();
  const defPedido = CLASIFICACIONES_OPERATIVAS_PEDIDO.find(
    (c) => c.clave === "FLORISTERIA_OCASIONES"
  )!;
  if (
    norm === "DOMICILIO" ||
    norm === "LOCAL" ||
    norm === "OCASIONES" ||
    norm === "FLORISTERIA" ||
    norm === "PEDIDO"
  ) {
    return defPedido;
  }
  if (norm === "MOBILIARIO" || norm === "RENTA") {
    return CLASIFICACIONES_OPERATIVAS_PEDIDO.find((c) => c.clave === "EVENTOS")!;
  }
  return CLASIFICACIONES_OPERATIVAS_PEDIDO.find((c) => c.clave === norm) ?? defPedido;
}

export function inferirClasificacionPedido(entrada: {
  clasificacionExplicita?: string | null;
  origenTipo?: string | null;
  retiroEnLocal?: boolean | null;
  salaServicio?: string | null;
  productoResumen?: string | null;
  ubicacionEntrega?: string | null;
  metodoPago?: string | null;
  tarjetaTipo?: string | null;
  tieneEvento?: boolean;
  items?: Array<{
    descripcion?: string;
    sku?: string;
    esRenta?: boolean;
    tipoOferta?: string;
  }> | null;
}): ClasificacionOperativaPedido {
  const exp = String(entrada.clasificacionExplicita || "")
    .trim()
    .toUpperCase();

  if (
    exp === "FLORISTERIA_OCASIONES" ||
    exp === "CONDOLENCIAS" ||
    exp === "EVENTOS" ||
    exp === "EXEQUIALES"
  ) {
    return exp;
  }
  if (
    exp === "FLORISTERIA" ||
    exp === "OCASIONES" ||
    exp === "FLORISTERIA_OCACION" ||
    exp === "FLORISTERIAOCACIONES" ||
    exp === "PEDIDO"
  ) {
    return "FLORISTERIA_OCASIONES";
  }
  if (exp === "CONDOLENCIA" || exp === "FUNERARIO" || exp === "FUNEBRE" || exp === "FÚNEBRE") {
    return "CONDOLENCIAS";
  }
  if (exp === "EXEQUIAL") {
    return "EXEQUIALES";
  }
  if (exp === "EVENTO" || exp === "CEREMONIA" || exp === "MOBILIARIO" || exp === "RENTA" || exp === "ALQUILER") {
    return "EVENTOS";
  }

  const orig = String(entrada.origenTipo || "")
    .trim()
    .toUpperCase();
  const sala = String(entrada.salaServicio || "").trim();
  const prod = String(entrada.productoResumen || "").toLowerCase();
  const ubic = String(entrada.ubicacionEntrega || "").toLowerCase();
  const met = String(entrada.metodoPago || "").toLowerCase();
  const tarTipo = String(entrada.tarjetaTipo || "").toUpperCase();
  const itemsTxt = (entrada.items ?? [])
    .map((it) => `${it.descripcion || ""} ${it.sku || ""} ${it.tipoOferta || ""}`)
    .join(" ")
    .toLowerCase();
  const itemsTieneRenta = (entrada.items ?? []).some(
    (it) => it.esRenta === true || String(it.tipoOferta || "").toUpperCase() === "RENTA"
  );

  // 1. Exequiales (convenio Exequiales / llamada / sala Exequiales)
  if (
    orig === "EXEQUIALES_LLAMADA" ||
    orig === "ORDEN_TRABAJO_CONVENIO" ||
    Boolean(sala) ||
    met.includes("convenio") ||
    ubic.includes("exequial") ||
    ubic.includes("iess")
  ) {
    return "EXEQUIALES";
  }

  // 2. Condolencias particulares (coronas, pedestales fúnebres, funerarias, tarjeta condolencias)
  if (
    tarTipo === "CONDOLENCIAS_PLANA" ||
    prod.includes("condolencia") ||
    prod.includes("corona") ||
    prod.includes("fúnebre") ||
    prod.includes("funebre") ||
    prod.includes("cubre cofre") ||
    prod.includes("cubrecofre") ||
    prod.includes("trípode") ||
    prod.includes("tripode") ||
    prod.includes("luto") ||
    prod.includes("sepelio") ||
    itemsTxt.includes("condolencia") ||
    itemsTxt.includes("corona") ||
    itemsTxt.includes("fúnebre") ||
    itemsTxt.includes("funebre") ||
    ubic.includes("camposanto") ||
    ubic.includes("monteolivo") ||
    ubic.includes("funeraria") ||
    ubic.includes("sala de velación") ||
    ubic.includes("sala de velacion") ||
    ubic.includes("tanatorio") ||
    ubic.includes("cementerio") ||
    ubic.includes("jardines del valle") ||
    ubic.includes("memorial")
  ) {
    return "CONDOLENCIAS";
  }

  // 3. Eventos (proformas de evento, ceremonias, montajes y renta de mobiliario)
  if (
    orig === "PROFORMA_EVENTO" ||
    entrada.tieneEvento === true ||
    itemsTieneRenta ||
    prod.includes("en renta") ||
    prod.includes("alquiler") ||
    prod.includes("mobiliario") ||
    prod.includes("arco floral") ||
    prod.includes("montaje de evento") ||
    prod.includes("decoración de evento") ||
    prod.includes("decoracion de evento") ||
    prod.includes("backing") ||
    prod.includes("mampara") ||
    prod.includes("cilindro") ||
    itemsTxt.includes("en renta") ||
    itemsTxt.includes("mobiliario") ||
    itemsTxt.includes("alquiler")
  ) {
    return "EVENTOS";
  }

  // 4. Floristería / Ocasiones (incluye valores heredados DOMICILIO / LOCAL)
  return "FLORISTERIA_OCASIONES";
}

export function esEntregaConfirmadaOrden(
  orden: Pick<OrdenTrabajoTaller, "estadoTaller" | "entregadoEn" | "evidenciaFotoUrl" | "estadoEvidencia">
): boolean {
  if (orden.estadoTaller === "ENTREGADO") return true;
  if (orden.entregadoEn) return true;
  if (
    orden.estadoEvidencia &&
    orden.estadoEvidencia !== "PROGRAMADA" &&
    orden.estadoEvidencia !== "ANULADA"
  ) {
    return true;
  }
  return Boolean(orden.evidenciaFotoUrl && orden.evidenciaFotoUrl.trim());
}

export interface ItemOrdenTaller {
  productoId?: string;
  sku?: string;
  descripcion: string;
  cantidad: number;
  precioUnitario?: number;
  dedicatoria?: string;
  imagenUrl?: string;
  fotoReferenciaUrl?: string;
  mismosColoresFoto?: boolean;
  esRenta?: boolean;
  tipoOferta?: string;
}

export type ClaveFuenteTarjeta =
  | "cursiva"
  | "caligrafia"
  | "manuscrita"
  | "editorial"
  | "clasica"
  | "moderna"
  | "serif"
  | "formal";

export interface ImagenDisenoTarjeta {
  id: string;
  url: string;
  xPct: number;
  yPct: number;
  anchoMm: number;
  /** Ángulo de rotación en grados (-180 a 180) */
  rotacionDeg?: number;
  /** Cuando es true, la imagen cubre el 100% del espacio de la cartulina como fondo */
  cubrirTarjeta?: boolean;
  escalaGrises?: boolean;
  opacidad?: number;
}

/**
 * Imagen que envió el cliente y que ES la tarjeta («Usar como tarjeta» en el chat).
 * Mientras esté en el diseño, no se dibujan textos encima (el texto ya viene en la imagen).
 */
export const ID_IMAGEN_TARJETA_CLIENTE = "tarjeta-cliente";

export function tieneImagenTarjetaCliente(
  imagenes?: Array<{ id?: string | null }> | null
): boolean {
  return Array.isArray(imagenes) && imagenes.some((im) => im?.id === ID_IMAGEN_TARJETA_CLIENTE);
}

export interface BloqueTextoTarjeta {
  id: string;
  rol: "mensaje" | "firma" | "extra";
  texto?: string;
  fuente?: ClaveFuenteTarjeta;
  tamanoPt?: number;
  alineacion?: "left" | "center" | "right" | "justify";
  negrita?: boolean;
  italica?: boolean;
  colorHex?: string;
  xPct: number;
  yPct: number;
  anchoPct: number;
}

export type ModoImpresionTarjeta = "SOLO_MENSAJE" | "SOLO_QR" | "MENSAJE_Y_QR";

export interface DisenoVisualTarjeta {
  fuente?: ClaveFuenteTarjeta;
  tamanoPt?: number;
  alineacion?: "left" | "center" | "right" | "justify";
  negrita?: boolean;
  italica?: boolean;
  textoXPct?: number;
  textoYPct?: number;
  textoAnchoPct?: number;
  /** Mostrar cuadro de firma ("De parte de") en la tarjeta impresa y digital */
  mostrarFirma?: boolean;
  /** Texto opcional de remitente para mostrar en la portada cerrada de la tarjeta digital (ej. "El amor de tu vida") */
  remitentePortada?: string;
  /** Modalidad de impresión física en cartulina para Dedicatoria: solo mensaje, solo QR o ambos */
  modoImpresion?: ModoImpresionTarjeta;
  /** Bloques de texto configurables (firma + cuadros adicionales arrastrables) */
  bloquesTexto?: BloqueTextoTarjeta[];
  /** Hasta 3 imágenes independientes (arrastrables y ampliables hasta 100% de la tarjeta) */
  imagenes?: ImagenDisenoTarjeta[];
  /** Campos legados conservados por retrocompatibilidad */
  imagenUrl?: string | null;
  imagenXPct?: number;
  imagenYPct?: number;
  imagenAnchoMm?: number;
  escalaGrisesImagen?: boolean;
}

export interface OrdenTrabajoTaller {
  id: string;
  codigo: string;
  origenTipo: OrigenOrdenTaller;
  /** Clasificación operativa canónica: Domicilio | Local | Exequiales | Eventos | Mobiliario */
  clasificacionPedido?: ClasificacionOperativaPedido;
  proformaId?: string | null;
  entregaId?: string | null;
  conversacionId?: string | null;
  fotoReferenciaUrl?: string | null;
  /** Fotos del arreglo terminado y de la tarjeta, tomadas en el taller. */
  fotosTaller?: FotosTallerPedido | null;
  /** Cuando es true, el rol TALLER puede ver el valor/pago del pedido (por defecto false). */
  mostrarValorEnTaller?: boolean;
  estadoTaller: EstadoOrdenTaller;
  estadoPago?: string;
  metodoPago?: string;
  fechaPedido: string;
  /** Fecha en que el pedido debe entregarse al cliente / sala (YYYY-MM-DD) */
  fechaEntrega: string;
  /** Fecha en que el operador programó o envió a elaboración en taller (YYYY-MM-DD) */
  fechaElaboracion?: string;
  /** Para ventas regulares: A) 09:00 - 13:00 | B) 13:00 - 17:00 | C) 17:00 - 20:00 */
  franjaHoraria?: string | null;
  /** Para Exequiales o entregas puntuales: hora solicitada (ej. '10:30' o 'Lo antes posible') */
  horaEspecifica?: string | null;
  productoResumen: string;
  items: ItemOrdenTaller[];
  /** Colores de flores/envoltura solicitados para el taller (ej. "Rojo, Blanco, Dorado") */
  colores?: string | null;
  /** Extras incluidos en el arreglo (ej. "Ferrero x8, Globo metalizado") */
  extras?: string | null;
  /** Orden manual de elaboración priorizado por operador (#1, #2, #3...) */
  prioridadOrden?: number | null;
  /** Comprador o persona que solicita en llamada Exequiales ("Cristian Montaluisa", "Cristina") */
  clienteSolicita: string;
  clienteTelefono?: string;
  /** Destinatario del arreglo o nombre del fallecido en Exequiales */
  destinatarioFallecido: string;
  salaServicio?: string | null;
  ubicacionEntrega?: string;
  /** Sector de reparto para organizar rutas (Norte, Sur, Cumbayá, Calderón, Valle de los Chillos…) */
  sectorReparto?: string | null;
  enlaceMapa?: string | null;
  retiroEnLocal?: boolean;
  dedicatoria?: string;
  tarjetaTipo?: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
  tarjetaToken?: string;
  tarjetaMusicaUrl?: string | null;
  tarjetaMusicaTitulo?: string | null;
  tarjetaLyrics?: Array<{ tiempo?: number; texto: string }>;
  /** Token exclusivo para editar la tarjeta (/tarjeta-editar/[token]), separado del token público de visualización (/dedicatoria/[token]) */
  tarjetaTokenEdicion?: string;
  /** Cuando es true (confidencialidad/discreción), en la cartulina física solo se imprime el QR sin mostrar el mensaje escrito */
  tarjetaConfidencial?: boolean;
  /** Parámetros de diseño gráfico interactivo (posición X/Y, alineación/justificación, tipografía e imagen opcional) */
  tarjetaDiseno?: DisenoVisualTarjeta;
  tarjetaMetadata?: {
    origen?: string;
    creado_por?: string;
    token_edicion?: string;
    confidencial_solo_qr?: boolean;
    diseno?: DisenoVisualTarjeta;
    historial_cambios?: Array<{
      autor?: string;
      rol?: string;
      fecha?: string;
      dedicatoria_anterior?: string;
      dedicatoria_nueva?: string;
      musica_url_anterior?: string | null;
      musica_url_nueva?: string | null;
    }>;
    vistas_cliente?: number;
    ultima_vista_en?: string;
    editado_por_cliente?: boolean;
    ultima_edicion_cliente_en?: string;
    editado_por_staff?: boolean;
    ultimo_editor_nombre?: string;
    ultimo_editor_rol?: string;
    ultima_edicion_staff_en?: string;
    impresiones?: number;
    ultima_impresion_en?: string;
    ultimo_impreso_por?: string;
  };
  observaciones?: string;
  totalUsd?: number;
  enviadoTallerEn?: string | null;
  enviadoNombre?: string | null;
  preparacionEn?: string | null;
  listoEn?: string | null;
  entregadoEn?: string | null;
  actualizadoTallerNombre?: string | null;
  repartidorId?: string | null;
  repartidorNombre?: string | null;
  repartidorTipo?: "INTERNO" | "EXTERNO" | string | null;
  enRuta?: boolean;
  enRutaDesde?: string | null;
  rutaLatitud?: number | null;
  rutaLongitud?: number | null;
  rutaActualizadaEn?: string | null;
  /** Evidencia de entrega confirmada (almacenada igual para Exequiales y resto de entregas) */
  evidenciaFotoUrl?: string | null;
  evidenciaMapaUrl?: string | null;
  evidenciaLatitud?: number | null;
  evidenciaLongitud?: number | null;
  evidenciaDireccionGps?: string | null;
  entregadoPorNombre?: string | null;
  estadoEvidencia?: EstadoEntregaEvidencia | string | null;
  numeroInforme?: string | null;
  /** Auditoría de borrado lógico (solo visible en Papelera del Administrador) */
  eliminadoEn?: string | null;
  eliminadoPorNombre?: string | null;
  eliminadoMotivo?: string | null;
}

export interface RepartidorDisponibleNegocio {
  usuarioId: string;
  nombre: string;
  correo?: string;
  modalidad: "INTERNO" | "EXTERNO";
}

export interface ProductoLigeroSelectorTaller {
  productoId: string;
  productoNombre: string;
  tipoProducto?: string;
  esRenta?: boolean;
  varianteId?: string;
  sku: string;
  varianteNombre: string;
  pvp: number;
  portadaUrl?: string;
}

export function obtenerFechaHoyEcuadorYmd(base: Date = new Date()): string {
  try {
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(base);
    const y = partes.find((p) => p.type === "year")?.value;
    const m = partes.find((p) => p.type === "month")?.value;
    const d = partes.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback UTC-5 manual
  }
  const ajustada = new Date(base.getTime() - 5 * 3600 * 1000);
  return ajustada.toISOString().slice(0, 10);
}

export function sumarDiasYmd(ymd: string, dias: number): string {
  const limpio = (ymd || "").slice(0, 10);
  const [y, m, d] = limpio.split("-").map((n) => Number(n));
  if (!y || !m || !d) return obtenerFechaHoyEcuadorYmd();
  const dt = new Date(Date.UTC(y, m - 1, d + dias, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export function obtenerRangoSemanaLunesADomingo(ymdReferencia: string): {
  inicioLunes: string;
  finDomingo: string;
  dias: string[];
} {
  const limpio = (ymdReferencia || "").slice(0, 10);
  const [y, m, d] = limpio.split("-").map((n) => Number(n));
  const base = y && m && d ? new Date(Date.UTC(y, m - 1, d, 12, 0, 0)) : new Date();
  const dow = base.getUTCDay(); // 0 Dom .. 6 Sab
  const offsetALunes = dow === 0 ? -6 : 1 - dow;
  const lunes = new Date(base.getTime() + offsetALunes * 86400 * 1000);
  const dias: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(lunes.getTime() + i * 86400 * 1000);
    dias.push(cur.toISOString().slice(0, 10));
  }
  return {
    inicioLunes: dias[0]!,
    finDomingo: dias[6]!,
    dias,
  };
}

export interface CeldaDiaCalendarioMes {
  ymd: string;
  diaMes: number;
  enMesActual: boolean;
}

export function generarCuadriculaMesCalendario(anio: number, mes1a12: number): CeldaDiaCalendarioMes[] {
  const primerDia = new Date(Date.UTC(anio, mes1a12 - 1, 1, 12, 0, 0));
  const dow = primerDia.getUTCDay(); // 0 Dom .. 6 Sab
  const offsetInicio = dow === 0 ? -6 : 1 - dow;
  const cursor = new Date(primerDia.getTime() + offsetInicio * 86400 * 1000);

  const celdas: CeldaDiaCalendarioMes[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(cursor.getTime() + i * 86400 * 1000);
    celdas.push({
      ymd: dt.toISOString().slice(0, 10),
      diaMes: dt.getUTCDate(),
      enMesActual: dt.getUTCMonth() === mes1a12 - 1 && dt.getUTCFullYear() === anio,
    });
  }
  return celdas;
}

/**
 * Determina si una orden corresponde a la vista "Hoy (Elaboración)" de una fecha dada:
 * incluye tanto pedidos cuya entrega es ese día como pedidos ya despachados/programados
 * para elaborarse ese día aunque su entrega sea mañana o días futuros.
 */
export function esPedidoDeElaboracionEnFecha(
  orden: Pick<
    OrdenTrabajoTaller,
    "fechaEntrega" | "fechaElaboracion" | "enviadoTallerEn" | "estadoTaller"
  >,
  fechaYmd: string,
  hoyYmd: string
): boolean {
  if (orden.estadoTaller === "ANULADO") return false;
  const fEnt = (orden.fechaEntrega || "").slice(0, 10);
  const fElab =
    (orden.fechaElaboracion || "").slice(0, 10) ||
    (orden.enviadoTallerEn ? orden.enviadoTallerEn.slice(0, 10) : "");

  if (fEnt === fechaYmd) return true;
  if (fElab && fElab === fechaYmd && fEnt >= fechaYmd) return true;
  if (
    fechaYmd === hoyYmd &&
    (orden.estadoTaller === "ENVIADO_TALLER" || orden.estadoTaller === "EN_PREPARACION") &&
    fEnt >= hoyYmd
  ) {
    return true;
  }
  return false;
}

export function formatearFechaEntregaHumana(ymd: string, hoyYmd?: string): {
  etiquetaPrincipal: string;
  horizonte: "HOY" | "MANANA" | "FUTURO" | "PASADO";
} {
  const baseHoy = hoyYmd || obtenerFechaHoyEcuadorYmd();
  const limpio = (ymd || "").slice(0, 10);
  if (!limpio) return { etiquetaPrincipal: "Sin fecha", horizonte: "HOY" };
  const manana = sumarDiasYmd(baseHoy, 1);

  const [y, m, d] = limpio.split("-").map((n) => Number(n));
  const dt = y && m && d ? new Date(Date.UTC(y, m - 1, d, 12, 0, 0)) : new Date();
  const diasNom = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const mesesNom = [
    "Ene",
    "Feb",
    "Mar",
    "Abr",
    "May",
    "Jun",
    "Jul",
    "Ago",
    "Sep",
    "Oct",
    "Nov",
    "Dic",
  ];
  const corto = `${diasNom[dt.getUTCDay()]} ${dt.getUTCDate()} ${mesesNom[dt.getUTCMonth()]}`;

  if (limpio === baseHoy) {
    return { etiquetaPrincipal: `Hoy (${corto})`, horizonte: "HOY" };
  }
  if (limpio === manana) {
    return { etiquetaPrincipal: `Mañana (${corto})`, horizonte: "MANANA" };
  }
  if (limpio > manana) {
    return { etiquetaPrincipal: corto, horizonte: "FUTURO" };
  }
  return { etiquetaPrincipal: corto, horizonte: "PASADO" };
}

/**
 * Minutos del día (0..1439) para ordenar cronológicamente los pedidos por horario de entrega.
 */
export function obtenerMinutosOrdenHorarioEntrega(entrada: {
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
}): number {
  const horaRaw = String(entrada.horaEspecifica || "").trim();
  if (/lo antes posible|urgente|inmediat/i.test(horaRaw)) return 1;
  const matchHora = horaRaw.match(/(\d{1,2}):(\d{2})(?:\s*(am|pm))?/i);
  if (matchHora) {
    let hh = Number(matchHora[1]);
    const mm = Number(matchHora[2]);
    const suf = (matchHora[3] || "").toLowerCase();
    if (suf === "pm" && hh < 12) hh += 12;
    if (suf === "am" && hh === 12) hh = 0;
    if (Number.isFinite(hh) && Number.isFinite(mm)) {
      return Math.max(0, Math.min(1439, hh * 60 + mm));
    }
  }

  const franjaRaw = String(entrada.franjaHoraria || "").trim().toUpperCase();
  if (franjaRaw.startsWith("A") || /09:00|9:00/.test(franjaRaw)) return 9 * 60;
  if (franjaRaw.startsWith("B") || /13:00|1:00\s*PM/.test(franjaRaw)) return 13 * 60;
  if (franjaRaw.startsWith("C") || /17:00|5:00\s*PM/.test(franjaRaw)) return 17 * 60;
  return 1439;
}

/**
 * Ordena pedidos por horario de entrega, respetando opcionalmente:
 * - Hechos (`LISTO_ENTREGA` / `ENTREGADO`) al final de la lista
 * - Prioridad manual (`prioridadOrden`) para los pedidos de HOY
 */
export function compararPedidosPorHorarioEntrega(
  a: {
    fechaEntrega?: string | null;
    franjaHoraria?: string | null;
    horaEspecifica?: string | null;
    prioridadOrden?: number | null;
    estadoTaller?: string | null;
    codigo?: string | null;
  },
  b: {
    fechaEntrega?: string | null;
    franjaHoraria?: string | null;
    horaEspecifica?: string | null;
    prioridadOrden?: number | null;
    estadoTaller?: string | null;
    codigo?: string | null;
  },
  opciones?: {
    respetarPrioridadManual?: boolean;
    hoyYmd?: string;
    enviarHechosAlFinal?: boolean;
  }
): number {
  const enviarHechos = Boolean(opciones?.enviarHechosAlFinal);
  if (enviarHechos) {
    const pesoEstado = (est?: string | null) => {
      const e = String(est || "").toUpperCase();
      if (e === "CERRADO") return 5;
      if (e === "CONFIRMADO") return 4;
      if (e === "ENTREGADO") return 3;
      if (e === "EN_RUTA") return 2;
      if (e === "LISTO_ENTREGA") return 1;
      return 0;
    };
    const pa = pesoEstado(a.estadoTaller);
    const pb = pesoEstado(b.estadoTaller);
    if (pa !== pb) return pa - pb;
  }

  const fa = String(a.fechaEntrega || "").slice(0, 10) || "9999-12-31";
  const fb = String(b.fechaEntrega || "").slice(0, 10) || "9999-12-31";

  const hoy = opciones?.hoyYmd || obtenerFechaHoyEcuadorYmd();
  if (opciones?.respetarPrioridadManual && fa === hoy && fb === hoy) {
    const priA =
      a.prioridadOrden != null && Number.isFinite(Number(a.prioridadOrden))
        ? Number(a.prioridadOrden)
        : 999999;
    const priB =
      b.prioridadOrden != null && Number.isFinite(Number(b.prioridadOrden))
        ? Number(b.prioridadOrden)
        : 999999;
    if (priA !== priB) return priA - priB;
  }

  if (fa !== fb) return fa.localeCompare(fb);

  const minA = obtenerMinutosOrdenHorarioEntrega(a);
  const minB = obtenerMinutosOrdenHorarioEntrega(b);
  if (minA !== minB) return minA - minB;

  return String(a.codigo || "").localeCompare(String(b.codigo || ""));
}

/**
 * Formatea fecha + horario para la cabecera de Producto en el detalle del pedido:
 * - Si es hoy: "HOY martes 22 de dic · 9:00-13:00" (verde)
 * - Si no es hoy: "Viernes 25 de diciembre · 9:00-13:00" (alerta)
 */
export function formatearFechaHoraCabeceraPedido(entrada: {
  fechaEntrega?: string | null;
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  esExequiales?: boolean;
  hoyYmd?: string;
}): {
  texto: string;
  esHoy: boolean;
  esPasado: boolean;
} {
  const baseHoy = entrada.hoyYmd || obtenerFechaHoyEcuadorYmd();
  const limpio = String(entrada.fechaEntrega || "").slice(0, 10);

  const horarioCorto = (() => {
    const hr = String(entrada.horaEspecifica || "").trim();
    if (hr) {
      // Exequiales con una sola hora (límite): «09:30 - 10:00»
      if (entrada.esExequiales && !validarRangoPersonalizadoHorario(hr).ok) {
        return formatearVentanaExequialDesdeLimite(hr) || hr;
      }
      return hr;
    }
    const fr = String(entrada.franjaHoraria || "").trim().toUpperCase();
    if (fr.startsWith("A") || /09:00|9:00/.test(fr)) return "9:00-13:00";
    if (fr.startsWith("B") || /13:00/.test(fr)) return "13:00-17:00";
    if (fr.startsWith("C") || /17:00/.test(fr)) return "17:00-20:00";
    return formatearHorarioEntregaOrden({
      franjaHoraria: entrada.franjaHoraria,
      horaEspecifica: entrada.horaEspecifica,
      esExequiales: entrada.esExequiales,
    });
  })();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    return { texto: `Fecha por confirmar · ${horarioCorto}`, esHoy: false, esPasado: false };
  }

  const [y, m, d] = limpio.split("-").map((n) => Number(n));
  const dt = new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
  const diasLargos = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const mesesCortos = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const mesesLargos = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ];
  const diaNom = diasLargos[dt.getUTCDay()] || "";
  const esHoy = limpio === baseHoy;
  const esPasado = limpio < baseHoy;

  if (esHoy) {
    return {
      texto: `HOY ${diaNom} ${dt.getUTCDate()} de ${mesesCortos[dt.getUTCMonth()]} · ${horarioCorto}`,
      esHoy: true,
      esPasado: false,
    };
  }
  const diaCap = diaNom.charAt(0).toUpperCase() + diaNom.slice(1);
  return {
    texto: `${diaCap} ${dt.getUTCDate()} de ${mesesLargos[dt.getUTCMonth()]} · ${horarioCorto}`,
    esHoy: false,
    esPasado,
  };
}

export const DATOS_PROVEEDOR_TINKAY_DEFECTO: DatosProveedorInformeIess = {
  tituloInforme: "INFORME DE SERVICIO PROVEEDORES",
  nombreProveedor: "Matías Gabriel Toapanta Guerrero",
  razonSocial: "Floristería Tinkay",
  ruc: "1760247047001 RIMPE NEGOCIO POPULAR",
  direccion: "Av. De Los Granados E14-619 y Eloy Alfaro",
  telefono: "0991444515",
  correoElectronico: "tinkay.uio@gmail.com",
  personaContacto: "Carolina Colcha",
  descripcionServicioDefecto: "Set condolencias (3 arreglos)",
  recursosDefecto: "Flores, follaje, bases y oasis",
};

export interface ConvenioEntregaConfig {
  id: string;
  codigo: string;
  nombre: string;
  prefijoInforme: string;
  siguienteNumero: number;
  datosProveedor: DatosProveedorInformeIess;
}

export type TipoOrigenEntrega = "ORDEN_TRABAJO_CONVENIO" | "PEDIDO_TIENDA";

export type EstadoEntregaEvidencia =
  | "PROGRAMADA"
  | "ENTREGADA_PENDIENTE_INFORME"
  | "INCLUIDA_EN_INFORME"
  | "ENTREGADO_PEDIDO_REGULAR"
  | "ANULADA";

export type TipoImagenEvidencia = "ORIGINAL" | "GPS" | "ADICIONAL";

export interface ImagenEvidenciaEntrega {
  id: string;
  url: string;
  tipo: TipoImagenEvidencia;
  etiqueta?: string;
  creadaEn?: string;
}

export type EstadoOperativoExequial =
  | "PENDIENTE"
  | "ENTREGADO"
  | "CONFIRMADO"
  | "EN_INFORME"
  | "ANULADA";

export interface RegistroEntregaEvidencia {
  id: string;
  secuencial?: number;
  uuidCliente: string;
  codigoOt: string;
  tipoOrigen: TipoOrigenEntrega;
  convenioId?: string | null;
  proformaId?: string | null;
  ordenTallerId?: string | null;
  estadoTaller?: EstadoOrdenTaller | null;
  horaSolicitada?: string | null;
  entregadoPor?: string | null;
  entregadorNombre: string;
  repartidorAsignadoId?: string | null;
  repartidorAsignadoNombre?: string | null;
  repartidorTipo?: "INTERNO" | "EXTERNO" | string | null;
  enRuta?: boolean;
  rutaLatitud?: number | null;
  rutaLongitud?: number | null;
  rutaActualizadaEn?: string | null;
  fallecidoDestinatario: string;
  fechaServicio: string;
  capturadoEn: string;
  sincronizadoEn?: string;
  descripcionServicio: string;
  salaServicio?: string | null;
  ubicacionNombre: string;
  coordinadorNombre?: string | null;
  recursosUtilizados?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  precisionMetros?: number | null;
  direccionGps?: string | null;
  fotoUrl?: string | null;
  fotoOriginalUrl?: string | null;
  imagenesEvidencia?: ImagenEvidenciaEntrega[];
  mapaUrl?: string | null;
  facturaReferencia?: string | null;
  facturado?: boolean;
  pagado?: boolean;
  fechaPago?: string | null;
  estadoFacturacion?: "PENDIENTE" | "FACTURADO" | "PAGADO";
  documentosAdjuntos?: string | null;
  observaciones?: string | null;
  informeId?: string | null;
  numeroInforme?: string | null;
  confirmadoOperador?: boolean;
  confirmadoEn?: string | null;
  confirmadoPorNombre?: string | null;
  ultimoInformeCorreoEn?: string | null;
  ultimoInformeCorreoPara?: string | null;
  totalEnviosCorreoInforme?: number;
  estado: EstadoEntregaEvidencia;
}

export interface PedidoPendienteConfirmacion {
  proformaId: string;
  ordenTallerId?: string | null;
  codigoOrden: string;
  estadoPago: string;
  estadoTaller?: EstadoOrdenTaller | null;
  fechaEntrega?: string | null;
  franjaHoraria?: string | null;
  compradorNombre: string;
  destinatarioNombre: string;
  destinatarioTelefono: string;
  direccionEntrega: string;
  enlaceMapa?: string | null;
  resumenItems: string;
  repartidorAsignadoId?: string | null;
  repartidorAsignadoNombre?: string | null;
  repartidorTipo?: "INTERNO" | "EXTERNO" | string | null;
  enRuta?: boolean;
  rutaLatitud?: number | null;
  rutaLongitud?: number | null;
  rutaActualizadaEn?: string | null;
  creadoEn: string;
}

export interface InformeQuincenalEntregas {
  id: string;
  secuencial?: number;
  convenioId?: string | null;
  numeroInforme: string;
  fechaInforme: string;
  fechaInicio: string;
  fechaFin: string;
  totalEntregas: number;
  facturaReferencia?: string | null;
  fechaFactura?: string | null;
  facturado?: boolean;
  pagado?: boolean;
  fechaPago?: string | null;
  estadoFacturacion?: "PENDIENTE" | "FACTURADO" | "PAGADO";
  documentosAdjuntos?: string | null;
  estado: "BORRADOR" | "EMITIDO" | "ANULADO";
  pdfUrl?: string | null;
  generadoNombre?: string | null;
  detalleInforme?: {
    datosProveedor?: DatosProveedorInformeIess;
    entregas?: RegistroEntregaEvidencia[];
    fechaFactura?: string | null;
    facturado?: boolean;
    pagado?: boolean;
    fechaPago?: string | null;
    estadoFacturacion?: "PENDIENTE" | "FACTURADO" | "PAGADO";
  };
  creadoEn: string;
}

export interface ItemColaOfflineEntrega {
  uuidCliente: string;
  negocio: string;
  entregaIdProgramada?: string | null;
  tipoOrigen: TipoOrigenEntrega;
  convenioId?: string | null;
  proformaId?: string | null;
  entregadorNombre: string;
  fallecidoDestinatario: string;
  fechaServicio: string;
  capturadoEn: string;
  descripcionServicio: string;
  salaServicio?: string | null;
  ubicacionNombre: string;
  coordinadorNombre?: string;
  recursosUtilizados?: string;
  latitud?: number | null;
  longitud?: number | null;
  precisionMetros?: number | null;
  direccionGps?: string | null;
  fotoDataUrl: string;
  fotoOriginalDataUrl?: string | null;
  mapaDataUrl?: string | null;
  horaSolicitada?: string | null;
  observaciones?: string;
  intentosSync: number;
  ultimoErrorSync?: string;
}

const DB_OFFLINE_NOMBRE = "eco_operaciones_entregas_offline_db";
const DB_OFFLINE_STORE = "cola_entregas";
const DB_OFFLINE_VERSION = 1;

function abrirDbOffline(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB no disponible en este entorno"));
      return;
    }
    const req = indexedDB.open(DB_OFFLINE_NOMBRE, DB_OFFLINE_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_OFFLINE_STORE)) {
        db.createObjectStore(DB_OFFLINE_STORE, { keyPath: "uuidCliente" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("No se pudo abrir almacenamiento offline"));
  });
}

export async function guardarEntregaEnColaOffline(item: ItemColaOfflineEntrega): Promise<void> {
  const db = await abrirDbOffline();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(DB_OFFLINE_STORE, "readwrite");
    tx.objectStore(DB_OFFLINE_STORE).put(item);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Error guardando entrega offline"));
    };
  });
}

export async function listarColaOfflineEntregas(negocio: string): Promise<ItemColaOfflineEntrega[]> {
  try {
    const db = await abrirDbOffline();
    return await new Promise<ItemColaOfflineEntrega[]>((resolve) => {
      const tx = db.transaction(DB_OFFLINE_STORE, "readonly");
      const req = tx.objectStore(DB_OFFLINE_STORE).getAll();
      req.onsuccess = () => {
        db.close();
        const todos = Array.isArray(req.result) ? (req.result as ItemColaOfflineEntrega[]) : [];
        const neg = negocio.trim().toLowerCase();
        resolve(todos.filter((x) => (x.negocio || "").toLowerCase() === neg));
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

export async function eliminarDeColaOfflineEntrega(uuidCliente: string): Promise<void> {
  try {
    const db = await abrirDbOffline();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(DB_OFFLINE_STORE, "readwrite");
      tx.objectStore(DB_OFFLINE_STORE).delete(uuidCliente);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignorar
  }
}

// =============================================================================
// MÓDULO 5: PANTALLA SMART TV TALLER & SHOWROOM DE EVENTOS (TINKAY / MARGARITAS)
// =============================================================================

export type ModoPantallaTv = "TALLER" | "EVENTOS";
export type PosicionLateralTv = "derecha" | "izquierda";
export type DensidadLayoutTv = "AUTO" | "NORMAL" | "PICO" | "SOLO_AUDIO";
export type FuenteMediaTv = "RADIO" | "YOUTUBE" | "INDICADORES";

export interface EmisoraRadioTv {
  id: string;
  nombre: string;
  streamUrl: string;
  pais?: string;
  etiquetas?: string;
  faviconUrl?: string;
}

export interface AlbumGoogleFotosTv {
  id: string;
  titulo: string;
  url: string;
  categoria?: string;
}

export interface FavoritoYoutubeTv {
  id: string;
  titulo: string;
  url: string;
  canal?: string;
  miniaturaUrl?: string;
}

export interface ConfiguracionTvTaller {
  modoActivo: ModoPantallaTv;
  fuenteMedia: FuenteMediaTv;
  radioActual?: EmisoraRadioTv | null;
  radiosFavoritas: EmisoraRadioTv[];
  youtubeUrlTaller: string;
  youtubeUrlEventosAudio: string;
  posicionLateral: PosicionLateralTv;
  densidadLayout: DensidadLayoutTv;
  mostrarFranjaListos: boolean;
  ocultarEntregadosMinutos: number;
  sonidoAlertas: boolean;
  volumenYoutube: number;
  /** Volumen de la música ambiental del modo Eventos (más bajo que en Taller) */
  volumenEventos: number;
  mostrarPreciosEventos: boolean;
  segundosSlideEventos: number;
  albumesGoogleFotos: AlbumGoogleFotosTv[];
  favoritosYoutube: FavoritoYoutubeTv[];
  kioscoActivo: boolean;
  permitirCambiarEstadoKiosco: boolean;
  tokenKiosco?: string;
  actualizadoEn?: string;
}

export const CONFIG_TV_TALLER_DEFECTO: ConfiguracionTvTaller = {
  modoActivo: "TALLER",
  fuenteMedia: "RADIO",
  radioActual: null,
  radiosFavoritas: [],
  youtubeUrlTaller: "https://www.youtube.com/watch?v=4xDzrJKXOOY",
  youtubeUrlEventosAudio:
    "https://www.youtube.com/watch?v=9IsZ_S47iX0&list=PLXiD2q0zhyEGW44B30oVDrMvGo6Qs6pla&index=5",
  posicionLateral: "derecha",
  densidadLayout: "AUTO",
  mostrarFranjaListos: true,
  ocultarEntregadosMinutos: 15,
  sonidoAlertas: true,
  volumenYoutube: 75,
  volumenEventos: 35,
  mostrarPreciosEventos: false,
  segundosSlideEventos: 10,
  albumesGoogleFotos: [],
  favoritosYoutube: [],
  kioscoActivo: true,
  permitirCambiarEstadoKiosco: true,
};

export function normalizarConfigTvTaller(raw?: Record<string, unknown> | null): ConfiguracionTvTaller {
  const src = raw && typeof raw === "object" ? raw : {};
  const albumesRaw = Array.isArray(src.albumesGoogleFotos) ? src.albumesGoogleFotos : [];
  const albumes: AlbumGoogleFotosTv[] = albumesRaw
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
    .map((a, i) => ({
      id: String(a.id || `alb-${i + 1}`),
      titulo: String(a.titulo || `Álbum Eventos ${i + 1}`).trim(),
      url: String(a.url || "").trim(),
      categoria: a.categoria ? String(a.categoria).trim() : undefined,
    }))
    .filter((a) => Boolean(a.url));

  const favsRaw = Array.isArray(src.favoritosYoutube) ? src.favoritosYoutube : [];
  const favoritosYoutube: FavoritoYoutubeTv[] = favsRaw
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
    .map((f, i) => ({
      id: String(f.id || `fav-${i + 1}`),
      titulo: String(f.titulo || `Favorito ${i + 1}`).trim(),
      url: String(f.url || "").trim(),
      canal: f.canal ? String(f.canal).trim() : undefined,
      miniaturaUrl: f.miniaturaUrl ? String(f.miniaturaUrl).trim() : undefined,
    }))
    .filter((f) => Boolean(f.url));

  const modoRaw = String(src.modoActivo || "TALLER").toUpperCase();
  const modoActivo: ModoPantallaTv = modoRaw === "EVENTOS" ? "EVENTOS" : "TALLER";

  const fuenteRaw = String(src.fuenteMedia || "RADIO").toUpperCase();
  const fuenteMedia: FuenteMediaTv =
    fuenteRaw === "YOUTUBE"
      ? "YOUTUBE"
      : fuenteRaw === "INDICADORES"
        ? "INDICADORES"
        : "RADIO";

  const radioRaw =
    src.radioActual && typeof src.radioActual === "object"
      ? (src.radioActual as Record<string, unknown>)
      : null;
  const radioActual: EmisoraRadioTv | null =
    radioRaw && typeof radioRaw.streamUrl === "string" && radioRaw.streamUrl.trim()
      ? {
          id: String(radioRaw.id || "radio-actual"),
          nombre: String(radioRaw.nombre || "Radio en Vivo").trim(),
          streamUrl: radioRaw.streamUrl.trim(),
          pais: radioRaw.pais ? String(radioRaw.pais).trim() : undefined,
          etiquetas: radioRaw.etiquetas ? String(radioRaw.etiquetas).trim() : undefined,
          faviconUrl: radioRaw.faviconUrl ? String(radioRaw.faviconUrl).trim() : undefined,
        }
      : null;

  const radiosFavRaw = Array.isArray(src.radiosFavoritas) ? src.radiosFavoritas : [];
  const radiosFavoritas: EmisoraRadioTv[] = radiosFavRaw
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
    .map((r, i) => ({
      id: String(r.id || `rad-${i + 1}`),
      nombre: String(r.nombre || `Emisora ${i + 1}`).trim(),
      streamUrl: String(r.streamUrl || "").trim(),
      pais: r.pais ? String(r.pais).trim() : undefined,
      etiquetas: r.etiquetas ? String(r.etiquetas).trim() : undefined,
      faviconUrl: r.faviconUrl ? String(r.faviconUrl).trim() : undefined,
    }))
    .filter((r) => Boolean(r.streamUrl));

  const posRaw = String(src.posicionLateral || "derecha").toLowerCase();
  const posicionLateral: PosicionLateralTv = posRaw === "izquierda" ? "izquierda" : "derecha";

  const densRaw = String(src.densidadLayout || "AUTO").toUpperCase();
  const densidadLayout: DensidadLayoutTv =
    densRaw === "NORMAL" || densRaw === "PICO" || densRaw === "SOLO_AUDIO" ? densRaw : "AUTO";

  return {
    modoActivo,
    fuenteMedia,
    radioActual,
    radiosFavoritas,
    youtubeUrlTaller:
      typeof src.youtubeUrlTaller === "string" && src.youtubeUrlTaller.trim()
        ? src.youtubeUrlTaller.trim()
        : CONFIG_TV_TALLER_DEFECTO.youtubeUrlTaller,
    // La URL anterior por defecto (4oStw0r33so) era una transmisión que ya no está disponible
    youtubeUrlEventosAudio:
      typeof src.youtubeUrlEventosAudio === "string" &&
      src.youtubeUrlEventosAudio.trim() &&
      !src.youtubeUrlEventosAudio.includes("4oStw0r33so")
        ? src.youtubeUrlEventosAudio.trim()
        : CONFIG_TV_TALLER_DEFECTO.youtubeUrlEventosAudio,
    posicionLateral,
    densidadLayout,
    mostrarFranjaListos:
      typeof src.mostrarFranjaListos === "boolean"
        ? src.mostrarFranjaListos
        : CONFIG_TV_TALLER_DEFECTO.mostrarFranjaListos,
    ocultarEntregadosMinutos:
      typeof src.ocultarEntregadosMinutos === "number" && src.ocultarEntregadosMinutos >= 0
        ? src.ocultarEntregadosMinutos
        : CONFIG_TV_TALLER_DEFECTO.ocultarEntregadosMinutos,
    sonidoAlertas:
      typeof src.sonidoAlertas === "boolean"
        ? src.sonidoAlertas
        : CONFIG_TV_TALLER_DEFECTO.sonidoAlertas,
    volumenYoutube:
      typeof src.volumenYoutube === "number"
        ? Math.max(0, Math.min(100, Math.round(src.volumenYoutube)))
        : CONFIG_TV_TALLER_DEFECTO.volumenYoutube,
    volumenEventos:
      typeof src.volumenEventos === "number"
        ? Math.max(0, Math.min(100, Math.round(src.volumenEventos)))
        : CONFIG_TV_TALLER_DEFECTO.volumenEventos,
    mostrarPreciosEventos:
      typeof src.mostrarPreciosEventos === "boolean"
        ? src.mostrarPreciosEventos
        : CONFIG_TV_TALLER_DEFECTO.mostrarPreciosEventos,
    segundosSlideEventos:
      typeof src.segundosSlideEventos === "number" && src.segundosSlideEventos >= 4
        ? Math.min(60, Math.round(src.segundosSlideEventos))
        : CONFIG_TV_TALLER_DEFECTO.segundosSlideEventos,
    albumesGoogleFotos: albumes,
    favoritosYoutube,
    kioscoActivo:
      typeof src.kioscoActivo === "boolean" ? src.kioscoActivo : CONFIG_TV_TALLER_DEFECTO.kioscoActivo,
    permitirCambiarEstadoKiosco:
      typeof src.permitirCambiarEstadoKiosco === "boolean"
        ? src.permitirCambiarEstadoKiosco
        : CONFIG_TV_TALLER_DEFECTO.permitirCambiarEstadoKiosco,
    tokenKiosco: typeof src.tokenKiosco === "string" ? src.tokenKiosco : undefined,
    actualizadoEn: typeof src.actualizadoEn === "string" ? src.actualizadoEn : undefined,
  };
}

export interface OrdenTvTaller {
  id: string;
  codigo: string;
  origenTipo: OrigenOrdenTaller;
  clasificacionPedido?: ClasificacionOperativaPedido;
  estadoTaller: EstadoOrdenTaller;
  estadoPago?: string | null;
  metodoPago?: string | null;
  fechaEntrega: string;
  fechaElaboracion?: string | null;
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  productoResumen: string;
  items?: ItemOrdenTaller[];
  colores?: string | null;
  extras?: string | null;
  observaciones?: string | null;
  dedicatoria?: string | null;
  clienteSolicita?: string | null;
  destinatarioFallecido?: string | null;
  salaServicio?: string | null;
  ubicacionEntrega?: string | null;
  retiroEnLocal?: boolean;
  totalUsd?: number | null;
  prioridadOrden?: number | null;
  enviadoTallerEn?: string | null;
  preparacionEn?: string | null;
  listoEn?: string | null;
  entregadoEn?: string | null;
  actualizadoTallerNombre?: string | null;
}

export interface ProductoEventoTv {
  productoId: string;
  nombre: string;
  descripcion: string;
  slug: string;
  tipo?: string | null;
  imagenUrl: string;
  precioDesde: number;
  categoriaNombre: string;
}

export interface DiaSerieSemanaTv {
  fecha: string;
  diaCorto: string;
  esHoy: boolean;
  pedidos: number;
  ventasUsd: number;
}

export interface IndicadoresEjecutivosTv {
  chatsHoy: number;
  chatsPendientesSeguimiento: number;
  chatsEscalados: number;
  chatsNoLeidos: number;
  totalVentasHoyUsd: number;
  totalVentasSemanaUsd: number;
  pedidosHoy: number;
  pedidosSemana: number;
  sinEnviarTallerHoy: number;
  inicioSemanaYmd?: string;
  finSemanaYmd?: string;
  serieSemana: DiaSerieSemanaTv[];
  desgloseClasificacionHoy: Record<string, number>;
}

export interface DatosTableroTvTaller {
  modoAcceso: "AUTENTICADO" | "KIOSCO";
  rolOperativo?: string;
  esOperadorOAdmin?: boolean;
  puedeInteractuar: boolean;
  hoyYmd: string;
  ordenes: OrdenTvTaller[];
  indicadoresTv?: IndicadoresEjecutivosTv | null;
  productosEventos: ProductoEventoTv[];
  configTv: ConfiguracionTvTaller;
}

export interface ChipColorPedido {
  etiqueta: string;
  hex: string;
  bordeHex: string;
}

export const PALETA_COLORES_PEDIDO_TALLER: readonly ChipColorPedido[] = [
  { etiqueta: "Rojo", hex: "#EF4444", bordeHex: "#FCA5A5" },
  { etiqueta: "Blanco", hex: "#F8FAFC", bordeHex: "#CBD5E1" },
  { etiqueta: "Rosado", hex: "#F472B6", bordeHex: "#FBCFE8" },
  { etiqueta: "Fucsia", hex: "#EC4899", bordeHex: "#F9A8D4" },
  { etiqueta: "Amarillo", hex: "#FACC15", bordeHex: "#FEF08A" },
  { etiqueta: "Durazno", hex: "#FB923C", bordeHex: "#FED7AA" },
  { etiqueta: "Lila / Morado", hex: "#A855F7", bordeHex: "#D8B4FE" },
  { etiqueta: "Azul", hex: "#3B82F6", bordeHex: "#93C5FD" },
  { etiqueta: "Dorado", hex: "#D97706", bordeHex: "#FDE68A" },
  { etiqueta: "Pasteles", hex: "#F9A8D4", bordeHex: "#FDE68A" },
  { etiqueta: "Vino / Burdeos", hex: "#881337", bordeHex: "#FDA4AF" },
  { etiqueta: "Verde follaje", hex: "#22C55E", bordeHex: "#86EFAC" },
] as const;

export function parsearColoresPedido(texto?: string | null): ChipColorPedido[] {
  const limpio = String(texto || "").trim();
  if (!limpio) return [];
  const partes = limpio
    .split(/[,;/+]+|\s+y\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);

  return partes.map((parte) => {
    const low = parte
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (low.includes("roj") || low.includes("red")) return { etiqueta: parte, hex: "#EF4444", bordeHex: "#FCA5A5" };
    if (low.includes("blanc") || low.includes("white") || low.includes("marfil") || low.includes("crema"))
      return { etiqueta: parte, hex: "#F8FAFC", bordeHex: "#CBD5E1" };
    if (low.includes("fucsia") || low.includes("magenta")) return { etiqueta: parte, hex: "#EC4899", bordeHex: "#F9A8D4" };
    if (low.includes("rosa") || low.includes("pink") || low.includes("pastel"))
      return { etiqueta: parte, hex: "#F472B6", bordeHex: "#FBCFE8" };
    if (low.includes("amarill") || low.includes("girasol") || low.includes("yellow"))
      return { etiqueta: parte, hex: "#FACC15", bordeHex: "#FEF08A" };
    if (low.includes("durazn") || low.includes("salmon") || low.includes("naranja") || low.includes("coral"))
      return { etiqueta: parte, hex: "#FB923C", bordeHex: "#FED7AA" };
    if (low.includes("lila") || low.includes("morad") || low.includes("violet") || low.includes("lavanda"))
      return { etiqueta: parte, hex: "#A855F7", bordeHex: "#D8B4FE" };
    if (low.includes("azul") || low.includes("celest") || low.includes("blue"))
      return { etiqueta: parte, hex: "#3B82F6", bordeHex: "#93C5FD" };
    if (low.includes("dorad") || low.includes("oro") || low.includes("gold"))
      return { etiqueta: parte, hex: "#D97706", bordeHex: "#FDE68A" };
    if (low.includes("vino") || low.includes("burdeo") || low.includes("concho"))
      return { etiqueta: parte, hex: "#881337", bordeHex: "#FDA4AF" };
    if (low.includes("negro") || low.includes("black"))
      return { etiqueta: parte, hex: "#1E293B", bordeHex: "#94A3B8" };
    if (low.includes("verd") || low.includes("eucalipt"))
      return { etiqueta: parte, hex: "#22C55E", bordeHex: "#86EFAC" };
    return { etiqueta: parte, hex: "#94A3B8", bordeHex: "#CBD5E1" };
  });
}

export function extraerYoutubeVideoOPlaylist(url?: string | null): {
  videoId: string | null;
  playlistId: string | null;
} {
  const txt = String(url || "").trim();
  if (!txt) return { videoId: null, playlistId: null };

  // Si pegaron directamente un ID de 11 caracteres
  if (/^[a-zA-Z0-9_-]{11}$/.test(txt)) {
    return { videoId: txt, playlistId: null };
  }

  try {
    const u = new URL(txt.startsWith("http") ? txt : `https://${txt}`);
    const list = u.searchParams.get("list");
    let videoId = u.searchParams.get("v");

    if (!videoId && u.hostname.includes("youtu.be")) {
      videoId = u.pathname.replace(/^\//, "").split("/")[0] || null;
    }
    if (!videoId && u.pathname.includes("/embed/")) {
      videoId = u.pathname.split("/embed/")[1]?.split(/[/?]/)[0] || null;
    }
    if (!videoId && u.pathname.includes("/live/")) {
      videoId = u.pathname.split("/live/")[1]?.split(/[/?]/)[0] || null;
    }
    if (!videoId && u.pathname.includes("/shorts/")) {
      videoId = u.pathname.split("/shorts/")[1]?.split(/[/?]/)[0] || null;
    }

    return {
      videoId: videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) ? videoId : null,
      playlistId: list && /^[a-zA-Z0-9_-]{10,}$/.test(list) ? list : null,
    };
  } catch {
    return { videoId: null, playlistId: null };
  }
}

export function ordenarPedidosPorPrioridadTaller<
  T extends {
    prioridadOrden?: number | null;
    clasificacionPedido?: string | null;
    origenTipo?: string | null;
    horaEspecifica?: string | null;
    franjaHoraria?: string | null;
    fechaEntrega?: string | null;
  },
>(ordenes: T[]): T[] {
  return [...ordenes].sort((a, b) => {
    const pA = typeof a.prioridadOrden === "number" && a.prioridadOrden > 0 ? a.prioridadOrden : 999999;
    const pB = typeof b.prioridadOrden === "number" && b.prioridadOrden > 0 ? b.prioridadOrden : 999999;
    if (pA !== pB) return pA - pB;

    const exA = a.clasificacionPedido === "EXEQUIALES" || a.origenTipo === "EXEQUIALES_LLAMADA" ? 0 : 1;
    const exB = b.clasificacionPedido === "EXEQUIALES" || b.origenTipo === "EXEQUIALES_LLAMADA" ? 0 : 1;
    if (exA !== exB) return exA - exB;

    const fA = String(a.fechaEntrega || "9999-99-99");
    const fB = String(b.fechaEntrega || "9999-99-99");
    if (fA !== fB) return fA.localeCompare(fB);

    const hA = String(a.horaEspecifica || a.franjaHoraria || "Z");
    const hB = String(b.horaEspecifica || b.franjaHoraria || "Z");
    return hA.localeCompare(hB);
  });
}

export interface EstadoPedidoConfig {
  valor: string;
  etiqueta: string;
  colorFondo: string;
  colorTexto: string;
  orden: number;
  activo?: boolean;
  /** Si es true, los pedidos en este estado son visibles para el Taller (/panel/taller y TV Taller). */
  visibleEnTaller?: boolean;
}

const ESTADOS_OCULTOS_TALLER_DEFECTO = new Set([
  "NUEVO_POR_CONFIRMAR",
  "ENVIADA",
  "PENDIENTE_PAGO",
  "ENTREGADO_CONFIRMADO",
  "NO_ACEPTADA",
  "CANCELADO",
  "RESERVA_CONFIRMADA",
]);

/** Estado de un pedido pagado cuya fecha de elaboración todavía no llega (aún no va al taller). */
export const ESTADO_RESERVA_CONFIRMADA = "RESERVA_CONFIRMADA";

const CONFIG_ESTADO_RESERVA_CONFIRMADA: EstadoPedidoConfig = {
  valor: "RESERVA_CONFIRMADA",
  etiqueta: "Reserva Confirmada",
  colorFondo: "#EDE9FE",
  colorTexto: "#5B21B6",
  orden: 45,
  activo: true,
  visibleEnTaller: false,
};

/** Estados de pago que indican un pedido ya pagado / autorizado (listo para reservar o elaborar). */
export const ESTADOS_PAGO_PEDIDO_CONFIRMADO = new Set([
  "PAGADO",
  "VALIDADO",
  "CREDITO_PENDIENTE",
  "CREDITO_PARCIAL",
  "NUEVO_CONFIRMADO",
  "APROBADA",
  "RESERVA_CONFIRMADA",
  "CONVENIO_IESS",
]);

/**
 * Fecha en que el taller elabora el pedido: el mismo día de la entrega, o el día anterior
 * si la entrega es en el primer rango (A, 9:00 am a 1:00 pm).
 */
export function calcularFechaElaboracionTaller(
  fechaEntrega: string | null | undefined,
  franjaHoraria: string | null | undefined
): string | null {
  const f = String(fechaEntrega ?? "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
  const franja = String(franjaHoraria ?? "").trim().toUpperCase();
  const esRangoA = franja.startsWith("A") || /^0?9:00/.test(franja);
  return esRangoA ? sumarDiasYmd(f, -1) : f;
}

/** Un pedido solo puede enviarse a Taller desde 2 días antes de su fecha de entrega. */
export const DIAS_ANTES_ENVIO_TALLER = 2;

/** Primer día (YYYY-MM-DD) en que el pedido puede enviarse a Taller, o null si no hay fecha. */
export function primerDiaEnvioTaller(fechaEntrega: string | null | undefined): string | null {
  const f = String(fechaEntrega ?? "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
  return sumarDiasYmd(f, -DIAS_ANTES_ENVIO_TALLER);
}

/** true si hoy ya se puede enviar a Taller (entrega dentro de los próximos 2 días o sin fecha). */
export function puedeEnviarseATallerHoy(
  fechaEntrega: string | null | undefined,
  hoyYmd: string = obtenerFechaHoyEcuadorYmd()
): boolean {
  const desde = primerDiaEnvioTaller(fechaEntrega);
  return !desde || hoyYmd >= desde;
}

/** «dd/mm» para mostrar el primer día de envío a Taller. */
export function formatearDiaCorto(ymd: string | null | undefined): string {
  const f = String(ymd ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return "";
  return `${f.slice(8, 10)}/${f.slice(5, 7)}`;
}

/** true si el pedido ya debe estar en el taller hoy (hoy >= fecha de elaboración). */
export function esPedidoParaTallerHoy(
  fechaEntrega: string | null | undefined,
  franjaHoraria: string | null | undefined,
  hoyYmd: string
): boolean {
  const elab = calcularFechaElaboracionTaller(fechaEntrega, franjaHoraria);
  if (!elab) return true;
  return elab <= hoyYmd;
}

export function estadoVisibleEnTallerPorDefecto(valorEstado: string): boolean {
  const cod = String(valorEstado || "").trim().toUpperCase();
  if (!cod) return true;
  return !ESTADOS_OCULTOS_TALLER_DEFECTO.has(cod);
}

export const ESTADOS_PEDIDO_DEFECTO: EstadoPedidoConfig[] = [
  {
    valor: "NUEVO_POR_CONFIRMAR",
    etiqueta: "0. Nuevo / Reserva",
    colorFondo: "#FEF3C7",
    colorTexto: "#92400E",
    orden: 5,
    activo: true,
    visibleEnTaller: false,
  },
  {
    valor: "EN_PREPARACION",
    etiqueta: "1. En Taller",
    colorFondo: "#E0F2FE",
    colorTexto: "#0369A1",
    orden: 50,
    activo: true,
    visibleEnTaller: true,
  },
  {
    valor: "LISTO_TALLER",
    etiqueta: "2. Listo en Taller",
    colorFondo: "#D1FAE5",
    colorTexto: "#065F46",
    orden: 55,
    activo: true,
    visibleEnTaller: true,
  },
  {
    valor: "EN_RUTA",
    etiqueta: "3. En Ruta",
    colorFondo: "#E0E7FF",
    colorTexto: "#3730A3",
    orden: 60,
    activo: true,
    visibleEnTaller: true,
  },
  {
    valor: "ENTREGADO",
    etiqueta: "4. Entregado",
    colorFondo: "#F0FDF4",
    colorTexto: "#15803D",
    orden: 70,
    activo: true,
    visibleEnTaller: true,
  },
  {
    valor: "ENTREGADO_CONFIRMADO",
    etiqueta: "5. Confirmado",
    colorFondo: "#ECFDF5",
    colorTexto: "#065F46",
    orden: 75,
    activo: true,
    visibleEnTaller: false,
  },
  {
    valor: "CERRADO",
    etiqueta: "6. Cerrado",
    colorFondo: "#E2E8F0",
    colorTexto: "#334155",
    orden: 80,
    activo: true,
    visibleEnTaller: false,
  },
  {
    valor: "CANCELADO",
    etiqueta: "Cancelado",
    colorFondo: "#FEE2F2",
    colorTexto: "#991B1B",
    orden: 100,
    activo: true,
    visibleEnTaller: false,
  },
];

export function normalizarEstadosPedidosConfig(
  entrada?: unknown
): EstadoPedidoConfig[] {
  if (!Array.isArray(entrada) || entrada.length === 0) {
    return ESTADOS_PEDIDO_DEFECTO;
  }

  const limpios: EstadoPedidoConfig[] = [];
  const vistos = new Set<string>();

  for (let i = 0; i < entrada.length; i++) {
    const raw = (entrada[i] ?? {}) as Record<string, unknown>;
    const valor = String(raw.valor || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const etiqueta = String(raw.etiqueta || "").trim();
    if (!valor || !etiqueta || vistos.has(valor)) continue;
    vistos.add(valor);
    const visibleRaw = raw.visibleEnTaller ?? raw.visible_en_taller;
    limpios.push({
      valor,
      etiqueta,
      colorFondo: String(raw.colorFondo || "#F1F5F9").trim() || "#F1F5F9",
      colorTexto: String(raw.colorTexto || "#1E293B").trim() || "#1E293B",
      orden: Number.isFinite(Number(raw.orden)) ? Number(raw.orden) : (i + 1) * 10,
      activo: raw.activo !== false,
      visibleEnTaller:
        typeof visibleRaw === "boolean"
          ? visibleRaw
          : estadoVisibleEnTallerPorDefecto(valor),
    });
  }

  if (limpios.length === 0) {
    return ESTADOS_PEDIDO_DEFECTO;
  }

  // Asegurar que configuraciones previas en cfg_negocio dispongan de LISTO_TALLER, ENTREGADO_CONFIRMADO y CERRADO
  if (!vistos.has("LISTO_TALLER")) {
    const ordenTaller = limpios.find((e) => e.valor === "EN_PREPARACION")?.orden ?? 50;
    limpios.push({
      valor: "LISTO_TALLER",
      etiqueta: "2. Listo en Taller",
      colorFondo: "#D1FAE5",
      colorTexto: "#065F46",
      orden: ordenTaller + 5,
      activo: true,
      visibleEnTaller: true,
    });
  }

  if (vistos.has("ENTREGADO") && !vistos.has("ENTREGADO_CONFIRMADO")) {
    const ordenEntregado = limpios.find((e) => e.valor === "ENTREGADO")?.orden ?? 70;
    limpios.push({
      valor: "ENTREGADO_CONFIRMADO",
      etiqueta: "5. Confirmado",
      colorFondo: "#ECFDF5",
      colorTexto: "#065F46",
      orden: ordenEntregado + 5,
      activo: true,
      visibleEnTaller: false,
    });
  }

  if (!vistos.has("CERRADO")) {
    const ordenConfirmado =
      limpios.find((e) => e.valor === "ENTREGADO_CONFIRMADO")?.orden ?? 75;
    limpios.push({
      valor: "CERRADO",
      etiqueta: "6. Cerrado",
      colorFondo: "#E2E8F0",
      colorTexto: "#334155",
      orden: ordenConfirmado + 5,
      activo: true,
      visibleEnTaller: false,
    });
  }

  return limpios.sort((a, b) => a.orden - b.orden);
}

/**
 * Determina si un pedido con `estadoPedido` debe mostrarse en la Consola de Taller / TV Taller
 * según la configuración editable de estados del negocio.
 */
export function esEstadoVisibleEnTaller(
  estadoPedido?: string | null,
  estadosConfig?: EstadoPedidoConfig[] | null
): boolean {
  const cod = String(estadoPedido || "").trim().toUpperCase();
  if (!cod || cod === "VALIDADO" || cod === "CONVENIO_IESS" || cod === "PAGADO" || cod === "ABONADO") {
    return true;
  }
  const lista = estadosConfig && estadosConfig.length > 0 ? estadosConfig : ESTADOS_PEDIDO_DEFECTO;
  const encontrado = lista.find((e) => e.valor === cod);
  if (encontrado) {
    return encontrado.visibleEnTaller !== false;
  }
  return estadoVisibleEnTallerPorDefecto(cod);
}

const ESTADOS_PEDIDO_NO_CONFIRMADO = new Set<string>([
  "NUEVO_POR_CONFIRMAR",
  "ENVIADA",
  "PENDIENTE_PAGO",
  "NO_ACEPTADA",
  "CANCELADO",
  "CANCELADA",
  "ANULADO",
  "ANULADA",
  "RECHAZADO",
  "RECHAZADA",
  "BORRADOR",
  "COTIZANDO",
]);

const ESTADOS_PEDIDO_CONFIRMADO = new Set<string>([
  "NUEVO_CONFIRMADO",
  "ORDEN_CONFIRMADA",
  "RESERVADA_70",
  "APROBADA",
  "APROBADO",
  "CONFIRMADO",
  "CONFIRMADA",
  "PAGADO",
  "PAGADA",
  "ABONADO",
  "VALIDADO",
  "CONVENIO_IESS",
  "EN_PREPARACION",
  "LISTO_TALLER",
  "EN_RUTA",
  "DESPACHADO",
  "ENTREGADO",
  "ENTREGADO_CONFIRMADO",
  "CERRADO",
  "ENTREGADA",
  "COMPLETADO",
  "COMPLETADA",
]);

/**
 * Determina si un pedido pertenece al historial de entregados oculto por defecto
 * en la consulta de Pedidos Tienda:
 * - Todo pedido en estado `ENTREGADO_CONFIRMADO` o `CERRADO`.
 * - Toda entrega de Exequiales en estado `ENTREGADO` (o `ENTREGADO_CONFIRMADO` / `CERRADO`).
 */
export function esPedidoHistoricoOcultoPorDefecto(params: {
  estado?: string | null;
  clasificacion?: string | null;
  tipoOrigen?: string | null;
}): boolean {
  const est = String(params.estado ?? "").trim().toUpperCase();
  if (est === "ENTREGADO_CONFIRMADO" || est === "CERRADO") return true;
  if (est !== "ENTREGADO") return false;
  const clasif = String(params.clasificacion ?? "").trim().toUpperCase();
  const origen = String(params.tipoOrigen ?? "").trim().toUpperCase();
  return clasif === "EXEQUIALES" || origen === "EXEQUIALES_LLAMADA";
}

/**
 * Determina si un pedido ya se encuentra confirmado/pagado para habilitar acciones
 * operativas posteriores (asignar delivery y registrar/revisar comisiones).
 */
export function esEstadoPedidoConfirmado(
  estadoPedido?: string | null,
  estadosConfig?: EstadoPedidoConfig[] | null
): boolean {
  const cod = String(estadoPedido || "").trim().toUpperCase();
  if (!cod) return false;
  if (ESTADOS_PEDIDO_NO_CONFIRMADO.has(cod)) return false;
  if (ESTADOS_PEDIDO_CONFIRMADO.has(cod)) return true;
  const lista = estadosConfig && estadosConfig.length > 0 ? estadosConfig : ESTADOS_PEDIDO_DEFECTO;
  const encontrado = lista.find((e) => e.valor === cod);
  return encontrado ? encontrado.visibleEnTaller !== false : false;
}

// =============================================================================
// MÓDULO 6: CONTROL DIARIO DE SALAS EXEQUIALES, FECHAS RETROACTIVAS Y PENDIENTES
// =============================================================================

export const RESPONSABLE_ENTREGA_POR_ASIGNAR = "Por asignar";

function normalizarTextoControlSala(valor?: string | null): string {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Convierte un Date o string ISO a YYYY-MM-DD en zona horaria America/Guayaquil (UTC-5).
 * Si recibe `undefined`, usa la fecha/hora actual; si recibe null/""/inválido, retorna "".
 */
export function obtenerFechaYmdEcuador(fecha?: Date | string | null): string {
  if (fecha === undefined) {
    return obtenerFechaHoyEcuadorYmd(new Date());
  }
  if (fecha === null) return "";
  if (fecha instanceof Date) {
    return Number.isNaN(fecha.getTime()) ? "" : obtenerFechaHoyEcuadorYmd(fecha);
  }
  const limpio = String(fecha).trim();
  if (!limpio) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    return limpio;
  }
  const parsed = new Date(limpio);
  if (Number.isNaN(parsed.getTime())) return "";
  return obtenerFechaHoyEcuadorYmd(parsed);
}

/**
 * Devuelve el rango [primer día del mes en curso, hoy] en Ecuador (YYYY-MM-DD).
 */
export function obtenerRangoMesActualEcuador(ahora: Date = new Date()): {
  inicioMes: string;
  hoy: string;
} {
  const hoy = obtenerFechaHoyEcuadorYmd(ahora);
  return {
    inicioMes: `${hoy.slice(0, 7)}-01`,
    hoy,
  };
}

/**
 * Convierte un timestamp ISO a "YYYY-MM-DDTHH:mm" en hora de Ecuador (America/Guayaquil)
 * para inputs <input type="datetime-local" /> sin desfase UTC.
 */
export function obtenerFechaHoraLocalEcuadorInput(iso?: string | null): string {
  if (!iso) return "";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  try {
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(fecha);
    const map: Record<string, string> = {};
    for (const p of partes) {
      map[p.type] = p.value;
    }
    const hh = map.hour === "24" ? "00" : map.hour;
    if (map.year && map.month && map.day && hh && map.minute) {
      return `${map.year}-${map.month}-${map.day}T${hh}:${map.minute}`;
    }
  } catch {
    // Fallback manual UTC-5
  }
  const ajustada = new Date(fecha.getTime() - 5 * 3600 * 1000);
  return ajustada.toISOString().slice(0, 16);
}

/**
 * Construye un ISO UTC válido a partir de fecha (YYYY-MM-DD) y hora (HH:mm) interpretados en Ecuador (UTC-5).
 */
export function construirIsoFechaEcuador(fechaYmd: string, horaHm = "12:00"): string {
  const fechaLimpia = /^\d{4}-\d{2}-\d{2}$/.test(fechaYmd.trim())
    ? fechaYmd.trim()
    : obtenerFechaHoyEcuadorYmd();
  const horaLimpia = /^\d{2}:\d{2}$/.test(horaHm.trim()) ? horaHm.trim() : "12:00";
  const parsed = new Date(`${fechaLimpia}T${horaLimpia}:00-05:00`);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

/**
 * Verifica que una fecha YYYY-MM-DD se encuentre dentro del mes actual en Ecuador (entre el 1ro del mes y hoy).
 */
export function esFechaDentroDeMesActualEcuador(
  fechaYmd: string,
  ahora: Date = new Date()
): boolean {
  const limpio = String(fechaYmd || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpio)) return false;
  const { inicioMes, hoy } = obtenerRangoMesActualEcuador(ahora);
  return limpio >= inicioMes && limpio <= hoy;
}

/**
 * Indica si la sala corresponde a Oficina ("Capilla / Oficina" u "Oficina"), donde se permite
 * entregar más de un Set condolencias diario sin restricción ni confirmación adicional.
 */
export function esSalaOficinaSinRestriccion(sala?: string | null): boolean {
  const norm = normalizarTextoControlSala(sala);
  return norm.includes("oficina");
}

/**
 * Indica si la descripción del servicio corresponde a un Set condolencias.
 */
export function esServicioSetCondolencias(descripcion?: string | null): boolean {
  const norm = normalizarTextoControlSala(descripcion);
  if (!norm) return false;
  return (
    norm.includes("set condolencia") ||
    norm.includes("set de condolencia") ||
    norm.includes("setcondolencia")
  );
}

/**
 * Indica si el responsable / entregador de la entrega aún no ha sido asignado.
 */
export function esResponsableEntregaPendiente(nombre?: string | null): boolean {
  const norm = normalizarTextoControlSala(nombre);
  if (!norm) return true;
  return (
    norm === "por asignar" ||
    norm === "sin asignar" ||
    norm === "pendiente" ||
    norm === "por confirmar" ||
    norm === "sin responsable"
  );
}

/**
 * Indica si una entrega registrada tiene datos pendientes de completar por un administrador
 * (nombre del fallecido/destinatario). El responsable de entrega es opcional.
 */
export function entregaTieneDatosPendientes(
  entrega: Pick<
    RegistroEntregaEvidencia,
    "tipoOrigen" | "fallecidoDestinatario" | "entregadorNombre"
  >
): boolean {
  return esNombreFallecidoPendiente(entrega.fallecidoDestinatario);
}

export interface ItemEntregaMismoDiaSala {
  id: string;
  codigoOt: string;
  fallecidoDestinatario: string;
  fechaServicio: string;
  entregadorNombre: string;
  fotoUrl?: string | null;
  esOffline?: boolean;
}

export interface ResultadoControlDiarioSala {
  aplicaControl: boolean;
  esOficina: boolean;
  requiereConfirmacion: boolean;
  existentesMismoDia: ItemEntregaMismoDiaSala[];
  mensajeAdvertencia: string | null;
}

/**
 * Evalúa la regla de negocio Exequiales:
 * - A diario se entrega 1 Set condolencias por sala.
 * - Solo en Oficina ("Capilla / Oficina") se puede entregar más de uno sin restricción.
 * - En el resto de salas, si ya existe al menos 1 Set condolencias para esa sala en la misma fecha,
 *   se puede reportar otro pero pidiendo confirmación explícita al usuario.
 */
export function evaluarControlDiarioSetCondolencias(params: {
  entregasExistentes: Array<
    Pick<
      RegistroEntregaEvidencia,
      | "id"
      | "codigoOt"
      | "tipoOrigen"
      | "estado"
      | "salaServicio"
      | "descripcionServicio"
      | "fallecidoDestinatario"
      | "fechaServicio"
      | "entregadorNombre"
      | "fotoUrl"
    > & { esOffline?: boolean }
  >;
  salaServicio: string | null | undefined;
  descripcionServicio: string | null | undefined;
  fechaServicioYmd: string;
  entregaIdActual?: string | null;
}): ResultadoControlDiarioSala {
  const salaRaw = String(params.salaServicio || "").trim();
  const salaNorm = normalizarTextoControlSala(salaRaw);
  const fechaYmd = String(params.fechaServicioYmd || "").slice(0, 10);

  if (!esServicioSetCondolencias(params.descripcionServicio) || !salaNorm || !fechaYmd) {
    return {
      aplicaControl: false,
      esOficina: false,
      requiereConfirmacion: false,
      existentesMismoDia: [],
      mensajeAdvertencia: null,
    };
  }

  const existentesMismoDia: ItemEntregaMismoDiaSala[] = params.entregasExistentes
    .filter((e) => {
      if (e.tipoOrigen !== "ORDEN_TRABAJO_CONVENIO") return false;
      if (e.estado === "ANULADA") return false;
      if (params.entregaIdActual && e.id === params.entregaIdActual) return false;
      if (normalizarTextoControlSala(e.salaServicio) !== salaNorm) return false;
      if (obtenerFechaYmdEcuador(e.fechaServicio) !== fechaYmd) return false;
      return esServicioSetCondolencias(e.descripcionServicio);
    })
    .map((e) => ({
      id: e.id,
      codigoOt: e.codigoOt,
      fallecidoDestinatario: e.fallecidoDestinatario,
      fechaServicio: e.fechaServicio,
      entregadorNombre: e.entregadorNombre,
      fotoUrl: e.fotoUrl ?? null,
      esOffline: Boolean(e.esOffline),
    }));

  if (esSalaOficinaSinRestriccion(salaRaw)) {
    return {
      aplicaControl: true,
      esOficina: true,
      requiereConfirmacion: false,
      existentesMismoDia,
      mensajeAdvertencia: null,
    };
  }

  if (existentesMismoDia.length > 0) {
    const plural = existentesMismoDia.length === 1 ? "1 Set condolencias" : `${existentesMismoDia.length} Set condolencias`;
    return {
      aplicaControl: true,
      esOficina: false,
      requiereConfirmacion: true,
      existentesMismoDia,
      mensajeAdvertencia: `Ya existe ${plural} registrado en ${salaRaw} para el ${fechaYmd}. ¿Confirmas que deseas reportar uno adicional en esta sala?`,
    };
  }

  return {
    aplicaControl: true,
    esOficina: false,
    requiereConfirmacion: false,
    existentesMismoDia: [],
    mensajeAdvertencia: null,
  };
}

/**
 * Si la orden Exequial no tiene sala asignada explícitamente, la ubica por defecto
 * en "Capilla / Oficina" (único espacio que admite N órdenes pendientes).
 */
export function resolverSalaExequialEfectiva(sala?: string | null): string {
  const limpia = String(sala || "").trim();
  return limpia || "Capilla / Oficina";
}

/**
 * Normaliza y deduplica todas las imágenes asociadas a una entrega (Original, Con GPS y Adicionales),
 * garantizando compatibilidad con registros legados que solo guardaron `fotoUrl`.
 */
export function normalizarImagenesEvidenciaEntrega(
  entrega: Pick<RegistroEntregaEvidencia, "fotoUrl" | "fotoOriginalUrl" | "imagenesEvidencia">
): ImagenEvidenciaEntrega[] {
  const salida: ImagenEvidenciaEntrega[] = [];
  const vistas = new Set<string>();

  const agregar = (item: ImagenEvidenciaEntrega) => {
    const url = String(item.url || "").trim();
    if (!url || vistas.has(url)) return;
    vistas.add(url);
    salida.push({
      ...item,
      url,
    });
  };

  if (entrega.fotoOriginalUrl) {
    agregar({
      id: "orig",
      url: entrega.fotoOriginalUrl,
      tipo: "ORIGINAL",
      etiqueta: "Foto original",
    });
  }

  if (entrega.fotoUrl) {
    agregar({
      id: "gps",
      url: entrega.fotoUrl,
      tipo: "GPS",
      etiqueta: "Con georreferencia",
    });
  }

  if (Array.isArray(entrega.imagenesEvidencia)) {
    for (let i = 0; i < entrega.imagenesEvidencia.length; i++) {
      const img = entrega.imagenesEvidencia[i];
      if (!img?.url) continue;
      agregar({
        id: img.id || `img-${i + 1}`,
        url: img.url,
        tipo: img.tipo || "ADICIONAL",
        etiqueta:
          img.etiqueta ||
          (img.tipo === "ORIGINAL"
            ? "Foto original"
            : img.tipo === "GPS"
              ? "Con georreferencia"
              : `Imagen ${i + 1}`),
        creadaEn: img.creadaEn,
      });
    }
  }

  const peso: Record<TipoImagenEvidencia, number> = {
    ORIGINAL: 0,
    GPS: 1,
    ADICIONAL: 2,
  };
  return salida.sort((a, b) => peso[a.tipo] - peso[b.tipo]);
}

export function entregaTieneFotografia(
  entrega: Pick<RegistroEntregaEvidencia, "fotoUrl" | "fotoOriginalUrl" | "imagenesEvidencia">
): boolean {
  return normalizarImagenesEvidenciaEntrega(entrega).length > 0;
}

/**
 * Resuelve el estado operativo real en Exequiales:
 * - Si tiene al menos 1 fotografía nunca queda como PENDIENTE ("Programada"):
 *   pasa a ENTREGADO hasta que un operador/admin la marque CONFIRMADO (con todos los datos completos).
 */
export function resolverEstadoOperativoEntregaExequial(
  entrega: Pick<
    RegistroEntregaEvidencia,
    "estado" | "fotoUrl" | "fotoOriginalUrl" | "imagenesEvidencia" | "confirmadoOperador"
  >
): EstadoOperativoExequial {
  if (entrega.estado === "ANULADA") return "ANULADA";
  if (entrega.estado === "INCLUIDA_EN_INFORME") return "EN_INFORME";
  const tieneFoto = entregaTieneFotografia(entrega);
  if (Boolean(entrega.confirmadoOperador) && tieneFoto) return "CONFIRMADO";
  if (tieneFoto || entrega.estado === "ENTREGADA_PENDIENTE_INFORME") return "ENTREGADO";
  return "PENDIENTE";
}

/**
 * Valida si una entrega Exequial tiene todos los datos obligatorios listos para Confirmarse
 * y generar el envío del Informe por correo a Tinkay.
 */
export function validarRequisitosConfirmacionExequial(
  entrega: Pick<
    RegistroEntregaEvidencia,
    | "salaServicio"
    | "fallecidoDestinatario"
    | "entregadorNombre"
    | "fotoUrl"
    | "fotoOriginalUrl"
    | "imagenesEvidencia"
  >
): { listaParaConfirmar: boolean; faltantes: string[] } {
  const faltantes: string[] = [];
  if (!entregaTieneFotografia(entrega)) {
    faltantes.push("Fotografía de confirmación");
  }
  if (!String(entrega.salaServicio || "").trim()) {
    faltantes.push("Sala de entrega");
  }
  if (esNombreFallecidoPendiente(entrega.fallecidoDestinatario)) {
    faltantes.push("Nombre del fallecido");
  }
  return {
    listaParaConfirmar: faltantes.length === 0,
    faltantes,
  };
}

/**
 * Agrupa órdenes Exequiales pendientes (sin fotografía y sin entrega) por cada sala.
 * Cualquier orden sin sala se asigna automáticamente a "Capilla / Oficina", única sala
 * donde se admiten N pendientes.
 */
export function agruparPendientesExequialesPorSala(
  entregas: RegistroEntregaEvidencia[]
): {
  porSala: Record<string, RegistroEntregaEvidencia[]>;
  totalPendientes: number;
} {
  const porSala: Record<string, RegistroEntregaEvidencia[]> = {};
  for (const opSala of OPCIONES_SALA_EXEQUIALES) {
    porSala[opSala] = [];
  }

  let totalPendientes = 0;
  for (const e of entregas) {
    if (e.tipoOrigen !== "ORDEN_TRABAJO_CONVENIO") continue;
    if (resolverEstadoOperativoEntregaExequial(e) !== "PENDIENTE") continue;
    const salaEfectiva = resolverSalaExequialEfectiva(e.salaServicio);
    const destino = OPCIONES_SALA_EXEQUIALES.find(
      (s) => normalizarTextoControlSala(s) === normalizarTextoControlSala(salaEfectiva)
    );
    const clave = destino || "Capilla / Oficina";
    if (!porSala[clave]) porSala[clave] = [];
    porSala[clave]!.push(e);
    totalPendientes++;
  }

  return { porSala, totalPendientes };
}

/**
 * Agrupa órdenes/entregas no anuladas por día (`YYYY-MM-DD`, zona horaria Ecuador)
 * dentro del mes especificado para la vista de calendario administrativo.
 */
export function agruparEntregasPorDiaMesEcuador(
  entregas: RegistroEntregaEvidencia[],
  anio: number,
  mes1a12: number
): Record<string, RegistroEntregaEvidencia[]> {
  const prefijo = `${anio}-${String(mes1a12).padStart(2, "0")}-`;
  const mapa: Record<string, RegistroEntregaEvidencia[]> = {};

  for (const e of entregas) {
    if (e.estado === "ANULADA") continue;
    const ymd = obtenerFechaYmdEcuador(e.fechaServicio);
    if (!ymd.startsWith(prefijo)) continue;
    if (!mapa[ymd]) mapa[ymd] = [];
    mapa[ymd]!.push(e);
  }

  for (const key of Object.keys(mapa)) {
    mapa[key]!.sort((a, b) => a.fechaServicio.localeCompare(b.fechaServicio));
  }

  return mapa;
}

export interface AlertaFaltanteInformeExequial {
  id: string;
  codigoOt: string;
  fechaYmd: string;
  sala: string;
  fallecido: string;
  faltantes: string[];
}

/**
 * Evalúa qué entregas exequiales en un conjunto tienen datos faltantes
 * (fallecido sin completar, sin fotografía, sin sala asignada o sin coordinador).
 */
export function evaluarAlertasInformesExequiales(
  entregas: Array<
    Pick<
      RegistroEntregaEvidencia,
      | "id"
      | "codigoOt"
      | "fechaServicio"
      | "fallecidoDestinatario"
      | "salaServicio"
      | "coordinadorNombre"
      | "fotoUrl"
      | "fotoOriginalUrl"
      | "imagenesEvidencia"
      | "estado"
    >
  >
): {
  totalConAlertas: number;
  alertas: AlertaFaltanteInformeExequial[];
} {
  const alertas: AlertaFaltanteInformeExequial[] = [];
  for (const e of entregas) {
    if (e.estado === "ANULADA") continue;
    const faltantes: string[] = [];
    if (esNombreFallecidoPendiente(e.fallecidoDestinatario)) {
      faltantes.push("Sin nombre de fallecido");
    }
    if (!entregaTieneFotografia(e)) {
      faltantes.push("Sin fotografía de evidencia");
    }
    if (!String(e.salaServicio || "").trim()) {
      faltantes.push("Sin sala asignada");
    }
    if (!String(e.coordinadorNombre || "").trim()) {
      faltantes.push("Sin coordinador");
    }
    if (faltantes.length > 0) {
      alertas.push({
        id: e.id,
        codigoOt: e.codigoOt,
        fechaYmd: obtenerFechaYmdEcuador(e.fechaServicio),
        sala: resolverSalaExequialEfectiva(e.salaServicio),
        fallecido: e.fallecidoDestinatario || "Por confirmar",
        faltantes,
      });
    }
  }
  return {
    totalConAlertas: alertas.length,
    alertas,
  };
}

/**
 * Ordena cronológicamente (ascendente) una lista de entregas exequiales por su
 * fecha/hora real de entrega (`fechaServicio`), desempatando por `capturadoEn` y `codigoOt`.
 */
export function ordenarEntregasPorFechaHoraAsc(
  entregas: RegistroEntregaEvidencia[]
): RegistroEntregaEvidencia[] {
  const resolverMs = (iso?: string | null): number => {
    if (!iso) return Number.POSITIVE_INFINITY;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
  };
  return [...entregas].sort((a, b) => {
    const msA = resolverMs(a.fechaServicio || a.capturadoEn);
    const msB = resolverMs(b.fechaServicio || b.capturadoEn);
    if (msA !== msB) return msA - msB;
    const capA = resolverMs(a.capturadoEn);
    const capB = resolverMs(b.capturadoEn);
    if (capA !== capB) return capA - capB;
    return String(a.codigoOt || "").localeCompare(String(b.codigoOt || ""));
  });
}

/**
 * Filtra entregas exequiales no anuladas dentro de un rango inclusivo `YYYY-MM-DD` (Ecuador).
 */
export function filtrarEntregasExequialesPorRangoEcuador(
  entregas: RegistroEntregaEvidencia[],
  fechaDesde?: string | null,
  fechaHasta?: string | null
): RegistroEntregaEvidencia[] {
  const d = String(fechaDesde || "").trim().slice(0, 10);
  const h = String(fechaHasta || "").trim().slice(0, 10);
  const filtradas = entregas.filter((e) => {
    if (e.tipoOrigen !== "ORDEN_TRABAJO_CONVENIO" || e.estado === "ANULADA") return false;
    const ymd = obtenerFechaYmdEcuador(e.fechaServicio);
    if (d && ymd < d) return false;
    if (h && ymd > h) return false;
    return true;
  });
  return ordenarEntregasPorFechaHoraAsc(filtradas);
}

export interface ResumenMesEntregasExequiales {
  ym: string;
  etiqueta: string;
  total: number;
  conFaltantes: number;
  primerDiaConOrden: string;
}

/**
 * Resume todos los meses calendario (Ecuador) que tienen al menos una orden exequial no anulada,
 * ordenado cronológicamente para saltos rápidos en el calendario mensual.
 */
export function obtenerMesesConEntregasEcuador(
  entregas: RegistroEntregaEvidencia[]
): ResumenMesEntregasExequiales[] {
  const grupos = new Map<string, RegistroEntregaEvidencia[]>();
  for (const e of entregas) {
    if (e.tipoOrigen !== "ORDEN_TRABAJO_CONVENIO" || e.estado === "ANULADA") continue;
    const ymd = obtenerFechaYmdEcuador(e.fechaServicio);
    const ym = ymd.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) continue;
    const arr = grupos.get(ym) ?? [];
    arr.push(e);
    grupos.set(ym, arr);
  }

  return Array.from(grupos.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ym, lista]) => {
      const [yStr, mStr] = ym.split("-");
      const y = Number(yStr) || 2026;
      const m = Number(mStr) || 1;
      const mesCorto = MESES_CORTOS_ES[Math.max(0, Math.min(11, m - 1))] || mStr;
      const dias = lista.map((x) => obtenerFechaYmdEcuador(x.fechaServicio)).sort();
      const alertas = evaluarAlertasInformesExequiales(lista);
      return {
        ym,
        etiqueta: `${mesCorto} ${y}`,
        total: lista.length,
        conFaltantes: alertas.totalConAlertas,
        primerDiaConOrden: dias[0] || `${ym}-01`,
      };
    });
}

export interface ResumenCalendarioMesExequiales {
  ym: string;
  totalMes: number;
  diasConOrdenes: number;
  ultimoDiaConOrden: string | null;
  mesAnteriorConOrdenes: ResumenMesEntregasExequiales | null;
  mesSiguienteConOrdenes: ResumenMesEntregasExequiales | null;
}

/**
 * Resume la actividad de un mes `YYYY-MM` en el calendario exequial y ubica
 * los meses adyacentes (anterior y siguiente) que sí tienen órdenes cargadas.
 */
export function obtenerResumenCalendarioMesEcuador(
  entregas: RegistroEntregaEvidencia[],
  ym: string
): ResumenCalendarioMesExequiales {
  const meses = obtenerMesesConEntregasEcuador(entregas);
  const ordenesMes = entregas.filter(
    (e) =>
      e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" &&
      e.estado !== "ANULADA" &&
      obtenerFechaYmdEcuador(e.fechaServicio).startsWith(`${ym}-`)
  );
  const diasUnicos = Array.from(
    new Set(ordenesMes.map((e) => obtenerFechaYmdEcuador(e.fechaServicio)).filter(Boolean))
  ).sort();

  const anteriores = meses.filter((m) => m.ym < ym);
  const siguientes = meses.filter((m) => m.ym > ym);

  return {
    ym,
    totalMes: ordenesMes.length,
    diasConOrdenes: diasUnicos.length,
    ultimoDiaConOrden: diasUnicos.length > 0 ? diasUnicos[diasUnicos.length - 1]! : null,
    mesAnteriorConOrdenes: anteriores.length > 0 ? anteriores[anteriores.length - 1]! : null,
    mesSiguienteConOrdenes: siguientes.length > 0 ? siguientes[0]! : null,
  };
}

// =============================================================================
// GENERADOR DE FICHA DE PEDIDO COPIABLE (WHATSAPP / EQUIPO)
// =============================================================================

export interface DatosFichaTextoPedidoWhatsApp {
  codigoPedido?: string | null;
  fechaEntrega?: string | null;
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  producto?: string | null;
  colores?: string | null;
  extras?: string | null;
  dedicatoria?: string | null;
  firma?: string | null;
  sector?: string | null;
  sectorReparto?: string | null;
  direccion?: string | null;
  enlaceMapa?: string | null;
  retiroEnLocal?: boolean | null;
  quienRecibe?: string | null;
  telefonoRecibe?: string | null;
  salaServicio?: string | null;
  compradorNombre?: string | null;
  compradorTelefono?: string | null;
  conversacionId?: string | null;
  negocio?: string | null;
  urlBasePanel?: string | null;
  hoyYmd?: string | null;
}

const DIAS_SEMANA_LARGO_ES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

const MESES_LARGO_FICHA_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

function formatearFechaFichaPedidoEs(fechaYmd?: string | null, hoyYmd?: string | null): string {
  const limpio = String(fechaYmd || "").trim().slice(0, 10);
  const m = limpio.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return limpio || "FALTA";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
  if (Number.isNaN(dt.getTime())) return limpio;
  const diaSem = DIAS_SEMANA_LARGO_ES[dt.getUTCDay()] ?? "";
  const mes = MESES_LARGO_FICHA_ES[mo - 1] ?? "";
  const hoy = (hoyYmd || obtenerFechaYmdEcuador()).slice(0, 10);

  let prefijo = "";
  if (limpio === hoy) {
    prefijo = "Hoy ";
  } else {
    const mHoy = hoy.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (mHoy) {
      const dtHoy = new Date(Date.UTC(Number(mHoy[1]), Number(mHoy[2]) - 1, Number(mHoy[3]), 12, 0, 0));
      const diffDias = Math.round((dt.getTime() - dtHoy.getTime()) / 86_400_000);
      if (diffDias === 1) prefijo = "Mañana ";
    }
  }

  if (prefijo) {
    return `${prefijo}${diaSem} ${d} de ${mes}`;
  }
  const diaCap = diaSem ? `${diaSem.charAt(0).toUpperCase()}${diaSem.slice(1)}` : "";
  return `${diaCap} ${d} de ${mes}`;
}

function formatearHoraFichaPedidoEs(
  franjaHoraria?: string | null,
  horaEspecifica?: string | null
): string {
  const hEsp = String(horaEspecifica || "").trim();
  if (hEsp) {
    if (hEsp.toLowerCase().includes("antes posible")) return "Lo antes posible";
    return hEsp;
  }
  const f = String(franjaHoraria || "").trim();
  if (!f) return "FALTA";
  const norm = normalizarFranjaHorariaTienda(f);
  if (norm === "A) 09:00 - 13:00") return "De 9am a 1pm";
  if (norm === "B) 13:00 - 17:00") return "De 1 a 5pm";
  if (norm === "C) 17:00 - 20:00") return "De 5 a 8pm";
  return f;
}

function resolverBaseUrlPanelFicha(negocio?: string | null, urlBasePanel?: string | null): string {
  const custom = String(urlBasePanel || "").trim().replace(/\/+$/, "");
  if (custom) return custom;
  const n = String(negocio || "tinkay").trim().toLowerCase();
  if (n === "margaritas") return "https://margaritas-web.vercel.app";
  if (n === "fastfix") return "https://fastfix-web.vercel.app";
  if (n === "tranqi") return "https://tranqi-web.vercel.app";
  return "https://www.tinkay.net";
}

/**
 * Construye el texto formateado estilo WhatsApp/taller para compartir o copiar un pedido
 * desde Chats de Ventas o desde el Detalle de Pedidos.
 */
export function construirFichaTextoPedidoWhatsApp(datos: DatosFichaTextoPedidoWhatsApp): string {
  const codigo = String(datos.codigoPedido || "").trim();
  const cabeceraCodigo = codigo ? `Pedido #${codigo}` : "Pedido";
  const fechaTxt = formatearFechaFichaPedidoEs(datos.fechaEntrega, datos.hoyYmd);
  const horaTxt = formatearHoraFichaPedidoEs(datos.franjaHoraria, datos.horaEspecifica);
  const arregloTxt = String(datos.producto || "").trim() || "FALTA";
  const colorTxt = String(datos.colores || "").trim() || "FALTA";
  const extrasTxt = String(datos.extras || "").trim();

  const mensajeTxt = String(datos.dedicatoria || "").trim() || "FALTA";
  const firmaTxt = String(datos.firma || "").trim() || "S/F";

  const esRetiro = Boolean(datos.retiroEnLocal);
  const sectorReparto = String(datos.sectorReparto || "").trim();
  const sectorGeo = String(datos.sector || "").trim();
  const sectorTxt = esRetiro
    ? "Retiro en local"
    : sectorReparto && sectorGeo && sectorReparto.toLowerCase() !== sectorGeo.toLowerCase()
      ? `${sectorReparto} (${sectorGeo})`
      : sectorReparto || sectorGeo || "FALTA";

  const mapaUrl = String(datos.enlaceMapa || "").trim();
  const dirTxt = String(datos.direccion || "").trim();
  let direccionFinal = "FALTA";
  if (esRetiro) {
    direccionFinal = "Retiro en floristería";
  } else if (mapaUrl && dirTxt && !dirTxt.includes(mapaUrl)) {
    direccionFinal = `${mapaUrl}\nReferencia: ${dirTxt}`;
  } else if (mapaUrl) {
    direccionFinal = mapaUrl;
  } else if (dirTxt) {
    direccionFinal = dirTxt;
  }

  const recibeNom = String(datos.quienRecibe || "").trim();
  const recibeTel = String(datos.telefonoRecibe || "").trim();
  const recibeTelDig = recibeTel.replace(/\D/g, "");
  const recibeNomTieneTel =
    recibeTelDig.length >= 7 && recibeNom.replace(/\D/g, "").includes(recibeTelDig.slice(-8));
  const recibeTxt =
    recibeNom && recibeTel && !recibeNomTieneTel
      ? `${recibeNom} ${recibeTel}`
      : recibeNom || recibeTel || "FALTA";

  const compNom = String(datos.compradorNombre || "").trim();
  const compTel = String(datos.compradorTelefono || "").trim();
  const enviaTxt = [compNom, compTel].filter(Boolean).join(" ") || "FALTA";

  const salaTxt = String(datos.salaServicio || "").trim();
  const convId = String(datos.conversacionId || "").trim();
  const basePanel = resolverBaseUrlPanelFicha(datos.negocio, datos.urlBasePanel);

  const lineas: string[] = [
    `${cabeceraCodigo} 💸NUEVA VENTA💸`,
    "",
    "🛒PEDIDO",
    `Fecha: ${fechaTxt}`,
    `Hora: ${horaTxt}`,
    `Arreglo: ${arregloTxt}`,
    `Color: ${colorTxt}`,
  ];
  if (extrasTxt) {
    lineas.push(`Extras: ${extrasTxt}`);
  }

  lineas.push(
    "",
    "✍🏻TARJETA",
    `Mensaje: ${mensajeTxt}`,
    `Firma: ${firmaTxt}`,
    "",
    "🚚DATOS ENTREGA",
    `Sector: ${sectorTxt}`,
    `Dirección: ${direccionFinal}`
  );
  if (salaTxt) {
    lineas.push(`Sala: ${salaTxt}`);
  }
  lineas.push(
    `Recibe: ${recibeTxt}`,
    `Envía: ${enviaTxt}`,
    "",
    `Arreglo: ${arregloTxt}`,
    `Mensaje: ${mensajeTxt}`,
    "",
    "👤CLIENTE"
  );
  if (convId) {
    lineas.push(`Chat Tinkay: ${basePanel}/panel/conversaciones?chat=${encodeURIComponent(convId)}`);
  }
  lineas.push(
    `Nombre: ${compNom || "FALTA"}`,
    `Celular: ${compTel || "FALTA"}`
  );

  return lineas.join("\n");
}

// =====================================================================================
// Pantalla TV del taller: errores del reproductor de YouTube
// =====================================================================================

/** Tipo de error del reproductor de YouTube (códigos de la IFrame API). */
export type CausaErrorYoutubeTv =
  | "DUENO_BLOQUEA"
  | "NO_EXISTE"
  | "NAVEGADOR_TV"
  | "NO_CARGO"
  | "DESCONOCIDO";

/**
 * Traduce el código de error del reproductor de YouTube a una causa entendible:
 *  - 101 / 150: el dueño o la disquera no permite ver ese video fuera de YouTube.
 *  - 100 / 2: el video no existe, es privado o el enlace no es válido.
 *  - 5 / 152 / 153: el navegador de la TV no puede reproducir video incrustado (o no envía
 *    la referencia del sitio que YouTube exige). No es culpa de la disquera.
 */
export function clasificarErrorYoutubeTv(codigo: number | null | undefined): CausaErrorYoutubeTv {
  if (codigo === 101 || codigo === 150) return "DUENO_BLOQUEA";
  if (codigo === 100 || codigo === 2) return "NO_EXISTE";
  if (codigo === 5 || codigo === 152 || codigo === 153) return "NAVEGADOR_TV";
  // -1: código propio, el reproductor no avisó que estaba listo (no cargó)
  if (codigo === -1) return "NO_CARGO";
  return "DESCONOCIDO";
}

/** Mensaje para la pantalla según la causa (y si ya falló con varios videos seguidos). */
export function mensajeErrorYoutubeTv(
  codigo: number | null | undefined,
  fallosNavegadorSeguidos = 0
): string {
  const causa = clasificarErrorYoutubeTv(codigo);
  if (causa === "NO_CARGO") {
    return "El reproductor de YouTube no cargó. Revise la conexión o si un bloqueador de anuncios lo impide, y pulse Reintentar.";
  }
  const sufijo = codigo != null ? ` (código ${codigo})` : "";
  if (causa === "DUENO_BLOQUEA") {
    return `El dueño o la disquera no permite ver este video fuera de YouTube${sufijo}.`;
  }
  if (causa === "NO_EXISTE") return `Este video ya no existe o es privado${sufijo}.`;
  if (causa === "NAVEGADOR_TV") {
    return fallosNavegadorSeguidos >= 2
      ? `El navegador de esta TV no puede reproducir videos de YouTube dentro de la app${sufijo}. Use Radio en vivo o abra esta pantalla en Chrome.`
      : `El navegador de esta TV no pudo reproducir este video${sufijo}.`;
  }
  return `No se pudo reproducir este video${sufijo}.`;
}

/**
 * Lee la página de un video de YouTube y dice si se puede incrustar:
 * true = permitido, false = bloqueado por el dueño, null = no se pudo saber
 * (por ejemplo, YouTube respondió con su control anti-robots). En la duda se deja pasar:
 * la TV salta sola los videos bloqueados al intentar reproducirlos.
 */
export function leerPermisoEmbedYoutube(html: string | null | undefined): boolean | null {
  const t = String(html || "");
  if (t.includes('"playableInEmbed":true')) return true;
  if (t.includes('"playableInEmbed":false')) return false;
  return null;
}

/** Resultado de probar un video de YouTube dentro de la app (reproductor oculto y sin sonido). */
export type PermisoVideoYoutubeTv = "OK" | "BLOQUEADO" | "PROBANDO" | "DESCONOCIDO";

export interface RegistroPermisoYoutubeTv {
  permiso: "OK" | "BLOQUEADO";
  /** Fecha de la prueba (ms) */
  en: number;
}

/** Cuántos días se recuerda que un video funciona o está bloqueado. */
export const DIAS_MEMORIA_PERMISO_YOUTUBE_TV = 30;
const MAX_REGISTROS_PERMISO_YOUTUBE_TV = 800;

/** Lee la memoria guardada (localStorage) descartando lo viejo o mal formado. */
export function leerMemoriaPermisosYoutubeTv(
  raw: string | null | undefined,
  ahoraMs = Date.now()
): Record<string, RegistroPermisoYoutubeTv> {
  const salida: Record<string, RegistroPermisoYoutubeTv> = {};
  if (!raw) return salida;
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const limite = ahoraMs - DIAS_MEMORIA_PERMISO_YOUTUBE_TV * 24 * 3600 * 1000;
    for (const [id, valor] of Object.entries(obj ?? {})) {
      if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || !valor || typeof valor !== "object") continue;
      const v = valor as Record<string, unknown>;
      const permiso = v.permiso === "OK" || v.permiso === "BLOQUEADO" ? v.permiso : null;
      const en = Number(v.en);
      if (!permiso || !Number.isFinite(en) || en < limite) continue;
      salida[id] = { permiso, en };
    }
  } catch {
    return {};
  }
  return salida;
}

/** Guarda la memoria con un tope de registros (los más recientes). */
export function serializarMemoriaPermisosYoutubeTv(
  memoria: Record<string, RegistroPermisoYoutubeTv>
): string {
  const entradas = Object.entries(memoria)
    .sort((a, b) => b[1].en - a[1].en)
    .slice(0, MAX_REGISTROS_PERMISO_YOUTUBE_TV);
  return JSON.stringify(Object.fromEntries(entradas));
}

/** Resultados en orden útil: primero los que funcionan, al final los bloqueados por la disquera. */
export function ordenarResultadosPorPermisoYoutubeTv<T extends { videoId: string }>(
  lista: T[],
  permisos: Record<string, PermisoVideoYoutubeTv | undefined>
): T[] {
  const peso = (id: string) => {
    const p = permisos[id];
    if (p === "OK") return 0;
    if (p === "PROBANDO" || p === undefined) return 1;
    if (p === "DESCONOCIDO") return 2;
    return 3;
  };
  return lista
    .map((item, i) => ({ item, i }))
    .sort((a, b) => peso(a.item.videoId) - peso(b.item.videoId) || a.i - b.i)
    .map((x) => x.item);
}

/** Cola para reproducir sin los videos que ya sabemos bloqueados (mantiene el elegido si funciona). */
export function colaReproducibleYoutubeTv<T extends { videoId: string }>(
  lista: T[],
  permisos: Record<string, PermisoVideoYoutubeTv | undefined>
): T[] {
  return lista.filter((item) => permisos[item.videoId] !== "BLOQUEADO");
}

// ---------------------------------------------------------------------------------------------
// Pedidos parecidos (posible duplicado): misma fecha + misma hora, ubicación o tarjeta
// ---------------------------------------------------------------------------------------------

export interface DatosComparacionPedido {
  ordenId?: string | null;
  codigo?: string | null;
  fechaEntrega?: string | null;
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  ubicacion?: string | null;
  enlaceMapa?: string | null;
  dedicatoria?: string | null;
  telefono?: string | null;
  conversacionId?: string | null;
  producto?: string | null;
  estadoTaller?: string | null;
}

export type CoincidenciaPedidoSimilar = "horario" | "ubicacion" | "tarjeta" | "cliente" | "producto";

export interface PedidoSimilarEncontrado {
  ordenId: string | null;
  codigo: string;
  estadoTaller: string | null;
  coincidencias: CoincidenciaPedidoSimilar[];
  resumen: string;
}

function normalizarTextoComparacionPedido(v: string | null | undefined): string {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9ñ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function coordenadasDeEnlacePedido(v: string | null | undefined): { lat: number; lng: number } | null {
  const m = String(v ?? "").match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function claveHorarioPedido(franja: string | null | undefined, hora: string | null | undefined): string {
  const h = String(hora ?? "").trim().match(/^(\d{1,2}):(\d{2})/);
  if (h) return `H${Number(h[1])}:${h[2]}`;
  const f = String(franja ?? "").trim().toUpperCase();
  if (!f) return "";
  const letra = f.match(/^([ABC])\)/);
  return letra ? `F${letra[1]}` : f.replace(/\s+/g, "");
}

/** Texto de la tarjeta sin la firma ("— Juan") para comparar. */
function textoTarjetaComparable(v: string | null | undefined): string {
  const sinFirma = String(v ?? "")
    .split(/\n\s*[—–-]\s*/)[0]!
    .replace(/^\s*(?:para|de)\s*:/gim, " ");
  return normalizarTextoComparacionPedido(sinFirma);
}

/**
 * Compara un pedido que se va a crear con uno existente. Es "parecido" cuando es para la misma
 * fecha y además coincide en al menos dos de: hora, ubicación, tarjeta; o es del mismo cliente
 * con la misma hora y el mismo arreglo. Puede pasar (dos entregas iguales), pero es raro.
 */
export function evaluarSimilitudPedido(
  nuevo: DatosComparacionPedido,
  existente: DatosComparacionPedido
): { similar: boolean; coincidencias: CoincidenciaPedidoSimilar[] } {
  const fN = String(nuevo.fechaEntrega ?? "").slice(0, 10);
  const fE = String(existente.fechaEntrega ?? "").slice(0, 10);
  if (!fN || fN !== fE) return { similar: false, coincidencias: [] };
  if (nuevo.ordenId && existente.ordenId && nuevo.ordenId === existente.ordenId) {
    return { similar: false, coincidencias: [] };
  }
  const coincidencias: CoincidenciaPedidoSimilar[] = [];

  const hN = claveHorarioPedido(nuevo.franjaHoraria, nuevo.horaEspecifica);
  const hE = claveHorarioPedido(existente.franjaHoraria, existente.horaEspecifica);
  if (hN && hN === hE) coincidencias.push("horario");

  const uN = normalizarTextoComparacionPedido(nuevo.ubicacion);
  const uE = normalizarTextoComparacionPedido(existente.ubicacion);
  const cN = coordenadasDeEnlacePedido(nuevo.enlaceMapa) ?? coordenadasDeEnlacePedido(nuevo.ubicacion);
  const cE = coordenadasDeEnlacePedido(existente.enlaceMapa) ?? coordenadasDeEnlacePedido(existente.ubicacion);
  const mismaCoord =
    cN && cE ? Math.abs(cN.lat - cE.lat) < 0.0008 && Math.abs(cN.lng - cE.lng) < 0.0008 : false;
  const mismoEnlace =
    Boolean(nuevo.enlaceMapa?.trim()) && nuevo.enlaceMapa?.trim() === existente.enlaceMapa?.trim();
  const mismoTextoUbic =
    uN.length >= 6 && uE.length >= 6 && (uN === uE || (Math.min(uN.length, uE.length) >= 12 && (uN.includes(uE) || uE.includes(uN))));
  if (mismaCoord || mismoEnlace || mismoTextoUbic) coincidencias.push("ubicacion");

  const tN = textoTarjetaComparable(nuevo.dedicatoria);
  const tE = textoTarjetaComparable(existente.dedicatoria);
  if (tN.length >= 8 && tE.length >= 8 && (tN === tE || (tN.length >= 25 && tE.length >= 25 && tN.slice(0, 40) === tE.slice(0, 40)))) {
    coincidencias.push("tarjeta");
  }

  const telN = String(nuevo.telefono ?? "").replace(/\D/g, "").slice(-9);
  const telE = String(existente.telefono ?? "").replace(/\D/g, "").slice(-9);
  const mismoChat =
    Boolean(nuevo.conversacionId) && nuevo.conversacionId === existente.conversacionId;
  if ((telN.length === 9 && telN === telE) || mismoChat) coincidencias.push("cliente");

  const pN = normalizarTextoComparacionPedido(nuevo.producto);
  const pE = normalizarTextoComparacionPedido(existente.producto);
  if (pN.length >= 4 && pE.length >= 4 && (pN === pE || pN.startsWith(pE) || pE.startsWith(pN))) {
    coincidencias.push("producto");
  }

  const fuertes = ["horario", "ubicacion", "tarjeta"].filter((c) =>
    coincidencias.includes(c as CoincidenciaPedidoSimilar)
  ).length;
  const similar =
    fuertes >= 2 ||
    (coincidencias.includes("cliente") && coincidencias.includes("horario") && coincidencias.includes("producto"));
  return { similar, coincidencias };
}

const ETIQUETA_COINCIDENCIA_PEDIDO: Record<CoincidenciaPedidoSimilar, string> = {
  horario: "hora",
  ubicacion: "ubicación",
  tarjeta: "tarjeta",
  cliente: "cliente",
  producto: "arreglo",
};

/** "misma fecha, hora, ubicación y tarjeta" */
export function describirCoincidenciasPedido(coincidencias: CoincidenciaPedidoSimilar[]): string {
  const partes = ["fecha", ...coincidencias.map((c) => ETIQUETA_COINCIDENCIA_PEDIDO[c])];
  if (partes.length === 1) return "misma fecha";
  return `misma ${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/** Pedidos de la lista que se parecen al nuevo (no anulados), del más parecido al menos. */
export function buscarPedidosSimilaresEnLista(
  nuevo: DatosComparacionPedido,
  lista: DatosComparacionPedido[]
): PedidoSimilarEncontrado[] {
  return (lista ?? [])
    .filter((e) => e && e.codigo && String(e.estadoTaller ?? "").toUpperCase() !== "ANULADO")
    .map((e) => ({ e, r: evaluarSimilitudPedido(nuevo, e) }))
    .filter((x) => x.r.similar)
    .sort((a, b) => b.r.coincidencias.length - a.r.coincidencias.length)
    .map(({ e, r }) => ({
      ordenId: e.ordenId ?? null,
      codigo: String(e.codigo),
      estadoTaller: e.estadoTaller ?? null,
      coincidencias: r.coincidencias,
      resumen: `${e.codigo}: ${describirCoincidenciasPedido(r.coincidencias)}`,
    }));
}
