/**
 * Configuración y selección de personalización floral por producto para floristerías (Tinkay / Margaritas).
 *
 * Permite configurar por arreglo:
 * - Cantidad máxima de colores de rosas disponibles: 1 color (por defecto), 2 colores o N colores.
 * - Combinaciones de flores permitidas: Solo Rosas, Solo Girasoles, Girasoles y Rosas.
 * - Orquídeas opcionales o incluidas desde 0 hasta N (configurable por producto).
 * - Tipo de envoltorio por colección/producto:
 *   1) Papel ("Para Florero" y "Estilo Coreano"): Colores Claros (Blanco / Beige), Colores Oscuros (Negro / Gris), Tonos Pastel (Rosado / Lila)
 *   2) Base ("BOX"): Blanco, Negro, Rosado
 *   3) Base de cristal: Florero Grande de cristal, Base tipo pecera
 *   4) No aplica (resto de colecciones por defecto): el cliente no selecciona envoltorio ni base
 * - Campo de indicaciones adicionales del cliente.
 */

import {
  formatearDescripcionComposicion,
  normalizarComposicionReceta,
  obtenerResumenFloresReceta,
  type ItemComposicionReceta,
} from "./recetaProducto";
import {
  MAX_PALABRAS_CINTA_PERSONALIZADA,
  validarMensajeCintaPersonalizada,
} from "./mensajesCinta";

export type ModoFlorPersonalizacion =
  | "solo_rosas"
  | "solo_girasoles"
  | "girasoles_y_rosas"
  | "solo_orquideas"
  | "flores_receta"
  | "segun_evento";

export const TEXTO_COMPOSICION_SEGUN_EVENTO =
  "Colores y composición floral según el evento (se puede combinar: rosas, hortensias, alhelí, eucalipto, gerberas, girasoles, claveles, etc.)";

export const ETIQUETA_COMPOSICION_SEGUN_EVENTO =
  "Colores y composición floral según el evento";

export const DESCRIPCION_COMPOSICION_SEGUN_EVENTO =
  "Se puede combinar: rosas, hortensias, alhelí, eucalipto, gerberas, girasoles, claveles, etc.";

export type ColorPapelId = "claros" | "oscuros" | "rosa";
export type ColorBaseId = "blanco" | "negro" | "rosado";
export type OpcionBaseCristalId = "florero_grande_cristal" | "base_tipo_pecera";
export type ColorBasePapelId = ColorPapelId | ColorBaseId | OpcionBaseCristalId;

export type TipoEnvoltorioFloral =
  | "base"
  | "base_cristal"
  | "base_ceramica"
  | "canasta_artesanal"
  | "estructura_mobiliario"
  | "papel_envoltorio"
  | "base_espuma_papel_coreano"
  | "base_plastica"
  | "tripode_pedestal_madera"
  | "no_aplica";
export type TipoEnvoltorioSeleccionado = "base" | "base_cristal" | "papel_envoltorio";

export type TipoTarjetaDisponible = "impresa" | "digital" | "condolencias";
export type ModoExtrasProducto = "heredar" | "automatico" | "seleccionados" | "ninguno";

export interface OpcionTipoEnvoltorioFloral {
  id: TipoEnvoltorioFloral;
  etiqueta: string;
  descripcion: string;
}

export const OPCIONES_TIPO_ENVOLTORIO_FLORAL: readonly OpcionTipoEnvoltorioFloral[] = [
  {
    id: "base",
    etiqueta: "Base",
    descripcion: "Colección BOX: base rígida disponible en Blanco, Negro o Rosado",
  },
  {
    id: "base_cristal",
    etiqueta: "Base de cristal",
    descripcion: "Florero Grande de cristal o Base tipo pecera",
  },
  {
    id: "base_ceramica",
    etiqueta: "Base cerámica",
    descripcion: "Base de cerámica decorativa incluida en el arreglo (no requiere elegir color)",
  },
  {
    id: "canasta_artesanal",
    etiqueta: "Canasta Artesanal",
    descripcion: "Canasta artesanal tejida incluida en el arreglo (no requiere elegir color)",
  },
  {
    id: "estructura_mobiliario",
    etiqueta: "Estructura/mobiliario",
    descripcion: "Estructura o mobiliario decorativo para eventos (arcos, atriles, bases de evento; no requiere elegir color)",
  },
  {
    id: "papel_envoltorio",
    etiqueta: "Papel",
    descripcion: "Para Florero / Estilo Coreano: papel en Colores Claros, Oscuros o Tonos Pastel",
  },
  {
    id: "base_espuma_papel_coreano",
    etiqueta: "Base + Espuma Floral + Envoltorio de papel coreano",
    descripcion:
      "Base con espuma floral y envoltorio de papel coreano (listo para regalar): papel en Colores Claros, Oscuros o Tonos Pastel",
  },
  {
    id: "base_plastica",
    etiqueta: "Base plástica",
    descripcion: "Base plástica incluida en el arreglo (no requiere elegir color)",
  },
  {
    id: "tripode_pedestal_madera",
    etiqueta: "Trípode/Pedestal",
    descripcion: "Trípode o pedestal para arreglos de condolencias (no requiere elegir color)",
  },
  {
    id: "no_aplica",
    etiqueta: "No aplica",
    descripcion: "No muestra la selección de color de base ni papel al cliente",
  },
] as const;

export function obtenerEtiquetaTipoEnvoltorio(tipo?: TipoEnvoltorioFloral | null): string {
  if (tipo === "base") return "Base";
  if (tipo === "base_cristal") return "Base de cristal";
  if (tipo === "base_ceramica") return "Base cerámica";
  if (tipo === "canasta_artesanal") return "Canasta Artesanal";
  if (tipo === "estructura_mobiliario") return "Estructura/mobiliario";
  if (tipo === "papel_envoltorio") return "Papel";
  if (tipo === "base_espuma_papel_coreano") return "Base + Espuma Floral + Envoltorio de papel coreano";
  if (tipo === "base_plastica") return "Base plástica";
  if (tipo === "tripode_pedestal_madera") return "Trípode/Pedestal";
  if (tipo === "no_aplica") return "No aplica";
  return "Base / Papel";
}

function normalizarTextoBusqueda(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Infiere el tipo de envoltorio por defecto según la colección del producto:
 * - "Para Florero" y "Estilo Coreano" -> "papel_envoltorio" (Claros / Oscuros / Tonos Pastel)
 * - "BOX" (Box Florales) -> "base" (Blanco / Negro / Rosado)
 * - Resto de colecciones -> "no_aplica" (el cliente no selecciona envoltorio/base)
 */
export function inferirTipoEnvoltorioPorNombre(
  ...textos: Array<string | undefined | null>
): TipoEnvoltorioFloral {
  const unido = normalizarTextoBusqueda(textos.filter(Boolean).join(" "));
  if (!unido) return "no_aplica";
  if (/(para\s+florero|cat-floreros|\bfloreros?\b|estilo\s+coreano|cat-coreanos|\bcoreanos?\b)/.test(unido)) {
    return "papel_envoltorio";
  }
  if (/(box-florales|\bbox(?:es)?\b)/.test(unido)) {
    return "base";
  }
  if (/ceramica/.test(unido)) {
    return "base_ceramica";
  }
  if (/canasta/.test(unido)) {
    return "canasta_artesanal";
  }
  if (/(estructura|mobiliario|arco\s+floral)/.test(unido)) {
    return "estructura_mobiliario";
  }
  if (/(pedestal|tripode)/.test(unido)) {
    return "tripode_pedestal_madera";
  }
  return "no_aplica";
}

/**
 * Infiere el tipo de envoltorio priorizando estrictamente la colección (nombre/slug de categoría).
 * Si la colección está presente, decide exclusivamente por colección (evitando falsos positivos por palabras en el nombre).
 */
export function inferirTipoEnvoltorioPorColeccion(params: {
  categoriaNombre?: string | null;
  categoriaSlug?: string | null;
  productoNombre?: string | null;
  productoSlug?: string | null;
}): TipoEnvoltorioFloral {
  const textoCol = [params.categoriaNombre, params.categoriaSlug]
    .map((t) => String(t || "").trim())
    .filter(Boolean)
    .join(" ");
  if (textoCol) {
    return inferirTipoEnvoltorioPorNombre(textoCol);
  }
  return inferirTipoEnvoltorioPorNombre(params.productoNombre, params.productoSlug);
}

export interface OpcionColorBasePapel {
  id: ColorBasePapelId;
  etiqueta: string;
  detalle: string;
  coloresMuestra: string[];
}

export const OPCIONES_COLOR_PAPEL: readonly OpcionColorBasePapel[] = [
  {
    id: "claros",
    etiqueta: "Colores Claros",
    detalle: "Blanco / Beige",
    coloresMuestra: ["#FFFFFF", "#E6D7C3"],
  },
  {
    id: "oscuros",
    etiqueta: "Colores Oscuros",
    detalle: "Negro / Gris",
    coloresMuestra: ["#1C1917", "#6B7280"],
  },
  {
    id: "rosa",
    etiqueta: "Tonos Pastel",
    detalle: "Rosado / Lila",
    coloresMuestra: ["#F472B6", "#C084FC"],
  },
] as const;

export const OPCIONES_COLOR_BASE: readonly OpcionColorBasePapel[] = [
  {
    id: "blanco",
    etiqueta: "Blanco",
    detalle: "Base blanca",
    coloresMuestra: ["#FFFFFF"],
  },
  {
    id: "negro",
    etiqueta: "Negro",
    detalle: "Base negra",
    coloresMuestra: ["#1C1917"],
  },
  {
    id: "rosado",
    etiqueta: "Rosado",
    detalle: "Base rosada",
    coloresMuestra: ["#F472B6"],
  },
] as const;

export const OPCIONES_BASE_CRISTAL: readonly OpcionColorBasePapel[] = [
  {
    id: "florero_grande_cristal",
    etiqueta: "Florero Grande de cristal",
    detalle: "Florero transparente clásico",
    coloresMuestra: ["#E2E8F0"],
  },
  {
    id: "base_tipo_pecera",
    etiqueta: "Base tipo pecera",
    detalle: "Base esférica de cristal",
    coloresMuestra: ["#CBD5E1"],
  },
] as const;

/** Alias retrocompatible para papel decorativo (Claros / Oscuros / Tonos Pastel). */
export const OPCIONES_COLOR_BASE_PAPEL: readonly OpcionColorBasePapel[] = OPCIONES_COLOR_PAPEL;

export function obtenerOpcionesColorEnvoltorio(
  tipo?: TipoEnvoltorioFloral | null
): readonly OpcionColorBasePapel[] {
  if (tipo === "base") return OPCIONES_COLOR_BASE;
  if (tipo === "base_cristal") return OPCIONES_BASE_CRISTAL;
  if (tipo === "papel_envoltorio" || tipo === "base_espuma_papel_coreano") return OPCIONES_COLOR_PAPEL;
  return [];
}

export function obtenerColoresPorDefectoEnvoltorio(
  tipo?: TipoEnvoltorioFloral | null
): ColorBasePapelId[] {
  if (tipo === "base") return ["blanco", "negro", "rosado"];
  if (tipo === "base_cristal") return ["florero_grande_cristal", "base_tipo_pecera"];
  if (tipo === "papel_envoltorio" || tipo === "base_espuma_papel_coreano") {
    return ["claros", "oscuros", "rosa"];
  }
  return [];
}

export interface OpcionColorRosaPersonalizacion {
  clave: string;
  etiqueta: string;
  colorHex: string;
  bordeHex?: string;
}

export const COLORES_ROSAS_PERSONALIZACION: readonly OpcionColorRosaPersonalizacion[] = [
  { clave: "rojo", etiqueta: "Rojo", colorHex: "#DC2626" },
  { clave: "blanco", etiqueta: "Blanco / Crema", colorHex: "#FAF8F5", bordeHex: "#CBD5E1" },
  { clave: "rosado", etiqueta: "Rosado", colorHex: "#F472B6" },
  { clave: "fucsia", etiqueta: "Fucsia", colorHex: "#DB2777" },
  { clave: "amarillo", etiqueta: "Amarillo", colorHex: "#EAB308" },
  { clave: "durazno", etiqueta: "Durazno", colorHex: "#FB923C" },
  { clave: "naranja", etiqueta: "Naranja", colorHex: "#EA580C" },
  { clave: "lavanda", etiqueta: "Lila / Lavanda", colorHex: "#A855F7" },
  { clave: "novedad", etiqueta: "Bicolor / Novedad", colorHex: "#8B5CF6" },
  { clave: "azul", etiqueta: "Azul", colorHex: "#2563EB" },
  { clave: "negro", etiqueta: "Negro", colorHex: "#18181B" },
  { clave: "dorado", etiqueta: "Dorado", colorHex: "#D4AF37" },
  { clave: "tinturado", etiqueta: "Tinturado", colorHex: "#2563EB" },
  { clave: "verde", etiqueta: "Verde", colorHex: "#16A34A" },
] as const;

export const COLORES_ORQUIDEAS_PERSONALIZACION: readonly OpcionColorRosaPersonalizacion[] = [
  { clave: "blanco", etiqueta: "Blanco", colorHex: "#FAF8F5", bordeHex: "#CBD5E1" },
  { clave: "beige", etiqueta: "Beige", colorHex: "#D6C5A3", bordeHex: "#B59E76" },
  { clave: "verde", etiqueta: "Verde", colorHex: "#16A34A" },
  { clave: "amarilla", etiqueta: "Amarilla", colorHex: "#EAB308" },
  { clave: "lila", etiqueta: "Lila", colorHex: "#A855F7" },
] as const;

export function normalizarClaveColorOrquideaPersonalizacion(valor: unknown): string {
  const limpio = normalizarTextoBusqueda(String(valor ?? "")).replace(/^orquidea[_\s-]+/i, "");
  if (!limpio) return "";
  if (limpio.includes("blanc") || limpio.includes("white")) return "blanco";
  if (
    limpio.includes("beige") ||
    limpio.includes("crema") ||
    limpio.includes("champagne") ||
    limpio.includes("bronce") ||
    limpio.includes("naranj")
  ) {
    return "beige";
  }
  if (limpio.includes("verd") || limpio.includes("green") || limpio.includes("limon")) {
    return "verde";
  }
  if (limpio.includes("amarill") || limpio.includes("yellow") || limpio.includes("dorad")) {
    return "amarilla";
  }
  if (
    limpio.includes("lila") ||
    limpio.includes("lavand") ||
    limpio.includes("morad") ||
    limpio.includes("purpl") ||
    limpio.includes("rosa") ||
    limpio.includes("fucsia") ||
    limpio.includes("vino") ||
    limpio.includes("bicolor")
  ) {
    return "lila";
  }
  return "";
}

export function normalizarClaveOfertaInventario(valor: unknown): string {
  const raw = normalizarTextoBusqueda(String(valor ?? ""));
  if (!raw) return "";
  if (raw === "girasol" || raw === "girasoles") return "girasol";
  if (raw.startsWith("orquidea_") || raw.startsWith("orquidea ")) {
    const colOrq = normalizarClaveColorOrquideaPersonalizacion(raw);
    return colOrq ? `orquidea_${colOrq}` : "";
  }
  return normalizarClaveColorRosaPersonalizacion(raw);
}

export interface InventarioColoresTienda {
  /** true cuando el negocio ya registró al menos un corte o stock de rosas en inventario */
  tieneInventarioRegistrado: boolean;
  /** Timestamp ISO del último corte de inventario consultado */
  fechaUltimoCorte?: string | null;
  /** Claves canónicas de colores de rosas con stock actual > 0 en el taller */
  coloresEnStock: string[];
  /** Cantidad de unidades/flores de girasoles disponibles en el último inventario */
  girasolesEnStock?: number;
  /** Claves de colores de orquídeas con stock actual > 0 en el taller (blanco, beige, verde, amarilla, lila) */
  orquideasEnStock?: string[];
  /** Número de unidades/flores de orquídeas disponibles por color (ej. { blanco: 9, verde: 6 }) */
  orquideasUnidadesPorColor?: Record<string, number>;
  /** Foto de referencia por color de orquídea configurada en el Catálogo de Variedades */
  orquideasImagenesPorColor?: Record<string, string>;
  /** URL de foto de muestra por color de rosa desde el catálogo maestro (com_variedad_rosa). */
  rosasImagenesPorColor?: Record<string, string>;
  /** Categorías de color activas registradas en el catálogo de variedades del inventario */
  coloresCatalogo?: string[];
  /** Overrides opcionales de etiqueta/color configurados en el inventario del negocio */
  categoriasColores?: Record<string, { etiqueta?: string; colorHex?: string }>;
  /** true cuando el inventario tiene activada la oferta por colores / flores */
  ofertaColoresActiva?: boolean;
  /** Porcentaje de descuento por defecto configurable en inventario (10% por defecto) */
  porcentajeDescuentoOferta?: number;
  /** Claves canónicas en oferta desde el inventario (colores de rosas, "girasol", "orquidea_<color>") */
  coloresEnOferta?: string[];
  /** Mapa individual de porcentaje de descuento por cada color o flor (ej. { rojo: 10, naranja: 7, girasol: 12, orquidea_blanco: 15 }) */
  descuentosPorColor?: Record<string, number>;
}

export interface ConfiguracionOfertaColoresInventario {
  activo: boolean;
  porcentajeDescuento: number;
  colores: string[];
  descuentosPorColor?: Record<string, number>;
  actualizadoEn?: string | null;
  actualizadoPor?: string | null;
}

export interface EstadoVigenciaInventarioRosas {
  requiereAlerta: boolean;
  horasLimite: number;
  horasDesdeUltimoCorte: number | null;
  fechaUltimoCorte: string | null;
}

export const HORAS_LIMITE_ALERTA_INVENTARIO_ROSAS = 15;

/**
 * Evalúa si el inventario de rosas supera el límite operativo (15 horas por defecto)
 * para alertar al equipo y mantener colores disponibles actualizados.
 */
export function evaluarVigenciaInventarioRosas(
  fechaUltimoCorte?: string | null,
  horasLimite = HORAS_LIMITE_ALERTA_INVENTARIO_ROSAS,
  ahora: Date = new Date()
): EstadoVigenciaInventarioRosas {
  const limite = Math.max(1, Number(horasLimite) || HORAS_LIMITE_ALERTA_INVENTARIO_ROSAS);
  if (!fechaUltimoCorte) {
    return {
      requiereAlerta: true,
      horasLimite: limite,
      horasDesdeUltimoCorte: null,
      fechaUltimoCorte: null,
    };
  }
  const fecha = new Date(fechaUltimoCorte);
  if (Number.isNaN(fecha.getTime())) {
    return {
      requiereAlerta: true,
      horasLimite: limite,
      horasDesdeUltimoCorte: null,
      fechaUltimoCorte: null,
    };
  }
  const diffHoras = Math.max(0, (ahora.getTime() - fecha.getTime()) / (1000 * 60 * 60));
  const horasRedondeadas = Math.round(diffHoras * 10) / 10;
  return {
    requiereAlerta: diffHoras >= limite,
    horasLimite: limite,
    horasDesdeUltimoCorte: horasRedondeadas,
    fechaUltimoCorte,
  };
}

export interface OpcionColorRosaConDisponibilidad extends OpcionColorRosaPersonalizacion {
  /** true si el color figura con existencias en el último inventario del taller */
  disponibleEnInventario: boolean;
  /** true si no figura en inventario actual y requiere verificación previa con la tienda / proveedor */
  bajoConfirmacion: boolean;
  /** true si el color está en oferta en el inventario (y disponible en stock) */
  enOferta: boolean;
  /** Porcentaje de descuento que aplica al elegir este color en oferta (0 si no está en oferta) */
  porcentajeDescuentoOferta: number;
  /** URL de foto de muestra del inventario para este color de rosa */
  imagenUrl?: string;
}

const CLAVES_COLORES_EXCLUIDAS = new Set(["multicolor", "surtido", "surtido / mix", "mix"]);

/**
 * Normaliza una clave o etiqueta de color de rosa hacia su clave canónica de inventario.
 * Descarta explícitamente opciones retiradas como "multicolor" / "Surtido / Mix" y claves de orquídeas.
 */
export function normalizarClaveColorRosaPersonalizacion(valor: unknown): string {
  const limpio = normalizarTextoBusqueda(String(valor ?? ""));
  if (!limpio) return "";
  if (limpio.startsWith("orquidea_") || limpio.startsWith("orquidea ")) return "";
  if (
    CLAVES_COLORES_EXCLUIDAS.has(limpio) ||
    limpio.includes("surtido") ||
    limpio.includes("multicolor")
  ) {
    return "";
  }
  if (limpio === "azul") {
    return "azul";
  }
  if (limpio === "azul / tinturado" || limpio === "tinturado") {
    return "tinturado";
  }
  if (limpio === "negro" || limpio === "black") {
    return "negro";
  }
  if (limpio === "dorado" || limpio === "gold") {
    return "dorado";
  }
  if (limpio === "rosa" || limpio === "rosado") {
    return "rosado";
  }
  if (limpio === "lila" || limpio === "lila / lavanda" || limpio === "lavanda" || limpio === "morado") {
    return "lavanda";
  }
  if (
    limpio === "blanco" ||
    limpio === "blanco / crema" ||
    limpio === "blanco & crema" ||
    limpio === "crema"
  ) {
    return "blanco";
  }
  if (limpio === "bicolor" || limpio === "bicolor / novedad" || limpio === "novedad") {
    return "novedad";
  }
  return limpio.replace(/[^a-z0-9_]+/g, "_").replace(/^_|_$/g, "");
}

function esEtiquetaColorExcluida(etiqueta: string): boolean {
  const norm = normalizarTextoBusqueda(etiqueta);
  return (
    !norm ||
    CLAVES_COLORES_EXCLUIDAS.has(norm) ||
    norm.includes("surtido") ||
    norm.includes("multicolor")
  );
}

function capitalizarEtiquetaColorPersonalizada(clave: string): string {
  return clave
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export interface ConfiguracionPersonalizacionFloral {
  habilitada: boolean;
  /** Cantidad máxima de colores de rosas que el cliente puede elegir (por defecto 1). */
  maxColoresRosas: number;
  /** Lista opcional de claves de color permitidas; vacío = todos los colores disponibles. */
  coloresRosasDisponibles: string[];
  permiteSoloRosas: boolean;
  permiteSoloGirasoles: boolean;
  permiteGirasolesYRosas: boolean;
  /** Cantidad mínima de orquídeas (0 = opcional). */
  orquideasMin: number;
  /** Cantidad máxima de orquídeas (0 = no aplica / no disponible). */
  orquideasMax: number;
  /** Mostrar selección de Color de Base / Papel Envoltorio (Claros / Oscuros / Rosa). */
  mostrarColorBase: boolean;
  /** Tipo de envoltorio configurado para este producto o variante: Base, Papel o No aplica. */
  tipoEnvoltorio: TipoEnvoltorioFloral;
  /** Subconjunto de las 3 alternativas permitidas (por defecto las 3). */
  coloresBaseDisponibles: ColorBasePapelId[];
  /** Permitir campo libre de indicaciones adicionales del comprador. */
  permitirIndicacionesAdicionales: boolean;
  /** Composición / receta estructurada del arreglo (rosas, girasoles, orquídeas, gerberas, lirios u otros). */
  composicionReceta?: ItemComposicionReceta[];
  /** Indica si incluye follaje natural de temporada en la composición mostrada al cliente (por defecto true). */
  incluyeFollaje?: boolean;
  /** Indica si incluye tarjeta impresa en la composición mostrada al cliente (por defecto true, salvo condolencias). */
  incluyeTarjetaImpresa?: boolean;
  /** Indica si el cliente puede usar la Tarjeta Dedicatoria Digital con "Para:", música y lyric (puede combinarse con impresa). */
  incluyeTarjetaDigital?: boolean;
  /** Indica si el producto lleva Tarjeta de Condolencias (horizontal sobria, sin portada "Para:" ni música). */
  incluyeTarjetaCondolencias?: boolean;
  /** Cómo se muestran los extras/complementos al comprador: automático por ocasión, seleccionados manualmente o ninguno. */
  extrasModo?: ModoExtrasProducto;
  /** Lista de IDs o slugs de extras habilitados cuando `extrasModo === "seleccionados"`. */
  extrasDisponiblesIds?: string[];
  /** Indica si incluye cinta dedicatoria en la composición mostrada al cliente (por defecto false). Mutuamente excluyente con `incluyeCintaCondolencias`. */
  incluyeCintaDedicatoria?: boolean;
  /** Indica si incluye cinta de condolencias en la composición mostrada al cliente (por defecto false). Mutuamente excluyente con `incluyeCintaDedicatoria`. */
  incluyeCintaCondolencias?: boolean;
  /** Opción para eventos: colores y composición floral abierta según la temática del evento (rosas, hortensias, alhelí, eucalipto, gerberas, girasoles, claveles, etc.). */
  composicionSegunEvento?: boolean;
  /** Cuando es true, el producto no lleva rosas y oculta la selección de colores de rosas en la tienda. */
  sinRosas?: boolean;
}

export interface SeleccionPersonalizacionFloral {
  /** Si el cliente elige mantener exactamente los mismos colores y papel mostrados en la foto */
  mismosColoresFoto?: boolean;
  /** URL exacta de la foto que el cliente estaba visualizando al seleccionar el arreglo */
  fotoReferenciaUrl?: string;
  /** Índice (base 1) de la foto seleccionada en el carrusel (ej. 2 de 3) */
  fotoReferenciaIndice?: number;
  /** Total de fotos disponibles en el carrusel del producto/variante */
  fotoReferenciaTotal?: number;
  modoFlores: ModoFlorPersonalizacion;
  coloresRosas: string[];
  /** Colores elegidos que no constan en inventario actual y requieren confirmación con tienda */
  coloresBajoConfirmacion?: string[];
  /** true cuando al menos uno de los colores elegidos está bajo confirmación */
  requiereConfirmacionColor?: boolean;
  /** Colores elegidos que pertenecen a la oferta activa del inventario */
  coloresEnOferta?: string[];
  /** Porcentaje de descuento aplicado en el producto por elegir colores/flores en oferta (ej. 10) */
  descuentoColorOfertaPct?: number;
  /** Precio de temporada aplicado por fecha de entrega y color (ej. San Valentín +30%) */
  precioTemporada?: {
    etiqueta: string;
    porcentaje: number;
    pvpSinTemporada: number;
    colores: string[];
  };
  cantidadOrquideas: number;
  /** Clave del color de orquídea elegido cuando el arreglo incluye orquídeas (blanco, beige, verde, amarilla, lila) */
  colorOrquidea?: string | null;
  /** Etiqueta legible del color de orquídea elegido */
  colorOrquideaEtiqueta?: string;
  /** Tipo de envoltorio elegido o configurado para el arreglo: "base" o "papel_envoltorio". */
  tipoEnvoltorio?: TipoEnvoltorioSeleccionado | null;
  tipoEnvoltorioEtiqueta?: string;
  colorBasePapel?: ColorBasePapelId | null;
  colorBasePapelEtiqueta?: string;
  /** Mensaje elegido para cinta dedicatoria o cinta de condolencias */
  mensajeCinta?: string;
  /** Indica si el mensaje de cinta fue escrito como texto personalizado (máx. 4 palabras) */
  esCintaPersonalizada?: boolean;
  indicacionesAdicionales?: string;
  resumenTexto: string;
}

export function crearConfiguracionPersonalizacionFloralPorDefecto(
  habilitada = true,
  tipoEnvoltorio: TipoEnvoltorioFloral = "no_aplica",
  esCondolencias = false
): ConfiguracionPersonalizacionFloral {
  return {
    habilitada,
    maxColoresRosas: 1,
    coloresRosasDisponibles: [],
    permiteSoloRosas: true,
    permiteSoloGirasoles: false,
    permiteGirasolesYRosas: false,
    orquideasMin: 0,
    orquideasMax: 0,
    mostrarColorBase:
      tipoEnvoltorio !== "no_aplica" &&
      tipoEnvoltorio !== "tripode_pedestal_madera" &&
      tipoEnvoltorio !== "base_ceramica" &&
      tipoEnvoltorio !== "canasta_artesanal" &&
      tipoEnvoltorio !== "base_plastica" &&
      tipoEnvoltorio !== "estructura_mobiliario",
    tipoEnvoltorio,
    coloresBaseDisponibles: obtenerColoresPorDefectoEnvoltorio(tipoEnvoltorio),
    permitirIndicacionesAdicionales: true,
    composicionReceta: [],
    incluyeFollaje: true,
    incluyeTarjetaImpresa: !esCondolencias,
    incluyeTarjetaDigital: !esCondolencias,
    incluyeTarjetaCondolencias: esCondolencias,
    extrasModo: "automatico",
    extrasDisponiblesIds: [],
    incluyeCintaDedicatoria: false,
    incluyeCintaCondolencias: false,
    composicionSegunEvento: false,
    sinRosas: false,
  };
}

function normalizarColorParaTipoEnvoltorio(
  valor: unknown,
  tipo: TipoEnvoltorioFloral
): ColorBasePapelId | null {
  const v = String(valor || "").trim().toLowerCase();
  if (tipo === "base") {
    if (v === "blanco" || v === "claros") return "blanco";
    if (v === "negro" || v === "oscuros") return "negro";
    if (v === "rosado" || v === "rosa" || v === "pastel") return "rosado";
    return null;
  }
  if (tipo === "base_cristal") {
    if (
      v === "florero_grande_cristal" ||
      v === "florero grande de cristal" ||
      v.includes("florero")
    ) {
      return "florero_grande_cristal";
    }
    if (v === "base_tipo_pecera" || v === "base tipo pecera" || v.includes("pecera")) {
      return "base_tipo_pecera";
    }
    return null;
  }
  if (tipo === "papel_envoltorio") {
    if (v === "claros" || v === "blanco") return "claros";
    if (v === "oscuros" || v === "negro") return "oscuros";
    if (v === "rosa" || v === "rosado" || v === "pastel" || v === "tonos_pastel") return "rosa";
    return null;
  }
  return null;
}

function esTipoEnvoltorioValido(v: unknown): v is TipoEnvoltorioFloral {
  return (
    v === "base" ||
    v === "base_cristal" ||
    v === "base_ceramica" ||
    v === "canasta_artesanal" ||
    v === "base_plastica" ||
    v === "estructura_mobiliario" ||
    v === "papel_envoltorio" ||
    v === "base_espuma_papel_coreano" ||
    v === "tripode_pedestal_madera" ||
    v === "no_aplica"
  );
}

function normalizarEnteroRango(valor: unknown, defecto: number, min: number, max: number): number {
  const num = Number(valor);
  if (!Number.isFinite(num)) return defecto;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizarConfiguracionPersonalizacionFloral(
  raw: unknown,
  opciones?: {
    habilitadaPorDefecto?: boolean;
    tipoEnvoltorioPorDefecto?: TipoEnvoltorioFloral;
    esCondolenciasPorDefecto?: boolean;
  }
): ConfiguracionPersonalizacionFloral {
  const habilitadaDef = opciones?.habilitadaPorDefecto ?? true;
  const tipoEnvDef = opciones?.tipoEnvoltorioPorDefecto ?? "no_aplica";
  const condolDef = opciones?.esCondolenciasPorDefecto === true;
  const base = crearConfiguracionPersonalizacionFloralPorDefecto(habilitadaDef, tipoEnvDef, condolDef);
  if (!raw || typeof raw !== "object") {
    return base;
  }

  const r = raw as Record<string, unknown>;
  const habilitada = typeof r.habilitada === "boolean" ? r.habilitada : habilitadaDef;
  const maxColoresRosas = normalizarEnteroRango(
    r.maxColoresRosas ?? r.max_colores_rosas,
    base.maxColoresRosas,
    0,
    12
  );

  const coloresRaw = Array.isArray(r.coloresRosasDisponibles ?? r.colores_rosas_disponibles)
    ? ((r.coloresRosasDisponibles ?? r.colores_rosas_disponibles) as unknown[])
    : [];
  const clavesValidas = new Set(COLORES_ROSAS_PERSONALIZACION.map((c) => c.clave));
  const coloresRosasDisponibles = Array.from(
    new Set(
      coloresRaw
        .map((c) => normalizarClaveColorRosaPersonalizacion(c))
        .filter((c) => Boolean(c) && clavesValidas.has(c))
    )
  );

  const permiteSoloRosasRaw = r.permiteSoloRosas ?? r.permite_solo_rosas;
  const permiteSoloGirasolesRaw = r.permiteSoloGirasoles ?? r.permite_solo_girasoles;
  const permiteGirasolesYRosasRaw = r.permiteGirasolesYRosas ?? r.permite_girasoles_y_rosas;

  const permiteSoloRosas =
    typeof permiteSoloRosasRaw === "boolean" ? permiteSoloRosasRaw : base.permiteSoloRosas;
  const permiteSoloGirasoles =
    typeof permiteSoloGirasolesRaw === "boolean"
      ? permiteSoloGirasolesRaw
      : base.permiteSoloGirasoles;
  const permiteGirasolesYRosas =
    typeof permiteGirasolesYRosasRaw === "boolean"
      ? permiteGirasolesYRosasRaw
      : base.permiteGirasolesYRosas;
  const composicionSegunEventoRaw =
    r.composicionSegunEvento ?? r.composicion_segun_evento;
  const composicionSegunEvento =
    typeof composicionSegunEventoRaw === "boolean" ? composicionSegunEventoRaw : false;
  const sinRosasRaw = r.sinRosas ?? r.sin_rosas;
  const sinRosas = typeof sinRosasRaw === "boolean" ? sinRosasRaw : false;

  const orquideasMin = normalizarEnteroRango(r.orquideasMin ?? r.orquideas_min, 0, 0, 50);
  const orquideasMaxRaw = normalizarEnteroRango(r.orquideasMax ?? r.orquideas_max, 0, 0, 50);
  const orquideasMax = Math.max(orquideasMin, orquideasMaxRaw);

  const mostrarColorBaseRaw = r.mostrarColorBase ?? r.mostrar_color_base;
  const tipoEnvoltorioRaw = String(r.tipoEnvoltorio ?? r.tipo_envoltorio ?? "")
    .trim()
    .toLowerCase();

  let tipoEnvoltorio: TipoEnvoltorioFloral;
  if (esTipoEnvoltorioValido(tipoEnvoltorioRaw)) {
    tipoEnvoltorio = tipoEnvoltorioRaw;
  } else if (mostrarColorBaseRaw === false) {
    tipoEnvoltorio = "no_aplica";
  } else {
    tipoEnvoltorio = base.tipoEnvoltorio;
  }

  const mostrarColorBase =
    tipoEnvoltorio === "no_aplica" ||
    tipoEnvoltorio === "tripode_pedestal_madera" ||
    tipoEnvoltorio === "base_ceramica" ||
    tipoEnvoltorio === "canasta_artesanal" ||
    tipoEnvoltorio === "base_plastica" ||
    tipoEnvoltorio === "estructura_mobiliario"
      ? false
      : typeof mostrarColorBaseRaw === "boolean"
        ? mostrarColorBaseRaw
        : true;
  if (
    !mostrarColorBase &&
    tipoEnvoltorio !== "tripode_pedestal_madera" &&
    tipoEnvoltorio !== "base_ceramica" &&
    tipoEnvoltorio !== "canasta_artesanal" &&
    tipoEnvoltorio !== "base_plastica" &&
    tipoEnvoltorio !== "estructura_mobiliario"
  ) {
    tipoEnvoltorio = "no_aplica";
  }

  const baseRaw = Array.isArray(r.coloresBaseDisponibles ?? r.colores_base_disponibles)
    ? ((r.coloresBaseDisponibles ?? r.colores_base_disponibles) as unknown[])
    : [];
  const baseFiltrados = Array.from(
    new Set(
      baseRaw
        .map((item) => normalizarColorParaTipoEnvoltorio(item, tipoEnvoltorio))
        .filter((item): item is ColorBasePapelId => Boolean(item))
    )
  );
  const coloresBaseDisponibles: ColorBasePapelId[] =
    tipoEnvoltorio === "no_aplica" ||
    tipoEnvoltorio === "tripode_pedestal_madera" ||
    tipoEnvoltorio === "base_ceramica" ||
    tipoEnvoltorio === "canasta_artesanal" ||
    tipoEnvoltorio === "base_plastica" ||
    tipoEnvoltorio === "estructura_mobiliario"
      ? []
      : baseFiltrados.length > 0
        ? baseFiltrados
        : obtenerColoresPorDefectoEnvoltorio(tipoEnvoltorio);

  const permitirIndicacionesRaw =
    r.permitirIndicacionesAdicionales ?? r.permitir_indicaciones_adicionales;
  const permitirIndicacionesAdicionales =
    typeof permitirIndicacionesRaw === "boolean" ? permitirIndicacionesRaw : true;

  const composicionReceta = normalizarComposicionReceta(
    r.composicionReceta ?? r.composicion_receta
  );
  const incluyeFollajeRaw = r.incluyeFollaje ?? r.incluye_follaje;
  const incluyeFollaje = typeof incluyeFollajeRaw === "boolean" ? incluyeFollajeRaw : true;
  const incluyeTarjetaCondolRaw =
    r.incluyeTarjetaCondolencias ?? r.incluye_tarjeta_condolencias;
  const incluyeTarjetaRaw = r.incluyeTarjetaImpresa ?? r.incluye_tarjeta_impresa;
  const incluyeTarjetaDigitalRaw = r.incluyeTarjetaDigital ?? r.incluye_tarjeta_digital;
  const tieneConfigTarjetaExplicita =
    typeof incluyeTarjetaCondolRaw === "boolean" ||
    typeof incluyeTarjetaRaw === "boolean" ||
    typeof incluyeTarjetaDigitalRaw === "boolean";

  let incluyeTarjetaCondolencias = base.incluyeTarjetaCondolencias === true;
  let incluyeTarjetaImpresa = base.incluyeTarjetaImpresa !== false;
  let incluyeTarjetaDigital = base.incluyeTarjetaDigital === true;

  if (tieneConfigTarjetaExplicita) {
    incluyeTarjetaCondolencias =
      typeof incluyeTarjetaCondolRaw === "boolean" ? incluyeTarjetaCondolRaw : false;
    if (incluyeTarjetaCondolencias) {
      incluyeTarjetaImpresa = false;
      incluyeTarjetaDigital = false;
    } else {
      incluyeTarjetaImpresa =
        typeof incluyeTarjetaRaw === "boolean" ? incluyeTarjetaRaw : true;
      incluyeTarjetaDigital =
        typeof incluyeTarjetaDigitalRaw === "boolean"
          ? incluyeTarjetaDigitalRaw
          : incluyeTarjetaImpresa;
    }
  }

  const extrasModoRaw = String(r.extrasModo ?? r.extras_modo ?? "")
    .trim()
    .toLowerCase();
  const extrasModo: ModoExtrasProducto =
    extrasModoRaw === "heredar" ||
    extrasModoRaw === "seleccionados" ||
    extrasModoRaw === "ninguno"
      ? extrasModoRaw
      : "automatico";

  const extrasIdsRaw = Array.isArray(r.extrasDisponiblesIds ?? r.extras_disponibles_ids)
    ? ((r.extrasDisponiblesIds ?? r.extras_disponibles_ids) as unknown[])
    : [];
  const extrasDisponiblesIds = Array.from(
    new Set(extrasIdsRaw.map((id) => String(id || "").trim()).filter(Boolean))
  );

  const incluyeCintaRaw = r.incluyeCintaDedicatoria ?? r.incluye_cinta_dedicatoria;
  const incluyeCintaCondRaw = r.incluyeCintaCondolencias ?? r.incluye_cinta_condolencias;
  let incluyeCintaDedicatoria = typeof incluyeCintaRaw === "boolean" ? incluyeCintaRaw : false;
  let incluyeCintaCondolencias =
    typeof incluyeCintaCondRaw === "boolean" ? incluyeCintaCondRaw : false;
  if (incluyeCintaDedicatoria && incluyeCintaCondolencias) {
    if (incluyeTarjetaCondolencias) {
      incluyeCintaDedicatoria = false;
    } else {
      incluyeCintaCondolencias = false;
    }
  }
  const resumenReceta = obtenerResumenFloresReceta(composicionReceta);

  // Regla de negocio: si el producto/variante tiene receta configurada, la receta gobierna
  // si lleva rosas (solo se selecciona color de rosas cuando la receta incluye rosas),
  // girasoles y orquídeas.
  let maxColoresFinal = maxColoresRosas;
  let soloRosasFinal = permiteSoloRosas;
  let soloGirasolesFinal = permiteSoloGirasoles;
  let girasolesYRosasFinal = permiteGirasolesYRosas;
  let orqMinFinal = orquideasMin;
  let orqMaxFinal = orquideasMax;

  if (sinRosas) {
    soloRosasFinal = false;
    girasolesYRosasFinal = false;
    maxColoresFinal = 0;
  } else if (resumenReceta.tieneReceta) {
    if (!resumenReceta.incluyeRosas) {
      soloRosasFinal = false;
      girasolesYRosasFinal = false;
      maxColoresFinal = 0;
      soloGirasolesFinal = resumenReceta.incluyeGirasoles;
    } else {
      maxColoresFinal = Math.max(1, resumenReceta.maxColoresRosas || maxColoresRosas || 1);
      if (resumenReceta.incluyeGirasoles) {
        girasolesYRosasFinal = true;
        if (!permiteSoloRosas && !permiteSoloGirasoles) {
          soloRosasFinal = false;
        }
      } else {
        soloRosasFinal = true;
      }
    }

    if (resumenReceta.incluyeOrquideas) {
      const cantOrqReceta = Math.max(1, Math.min(50, Math.round(resumenReceta.orquideas)));
      orqMinFinal = orqMinFinal > 0 ? Math.min(orqMinFinal, cantOrqReceta) : cantOrqReceta;
      orqMaxFinal = Math.max(orqMaxFinal, cantOrqReceta);
    }
  } else {
    // Garantizar que si el producto está habilitado sin receta exista al menos una modalidad de flor válida
    const tieneAlgunaModalidad =
      soloRosasFinal ||
      soloGirasolesFinal ||
      girasolesYRosasFinal ||
      orqMaxFinal > 0 ||
      composicionSegunEvento;
    if (!tieneAlgunaModalidad) {
      soloRosasFinal = true;
    }
  }

  if (sinRosas && resumenReceta.tieneReceta && resumenReceta.incluyeOrquideas) {
    const cantOrqReceta = Math.max(1, Math.min(50, Math.round(resumenReceta.orquideas)));
    orqMinFinal = orqMinFinal > 0 ? Math.min(orqMinFinal, cantOrqReceta) : cantOrqReceta;
    orqMaxFinal = Math.max(orqMaxFinal, cantOrqReceta);
  }

  return {
    habilitada,
    maxColoresRosas: maxColoresFinal,
    coloresRosasDisponibles,
    permiteSoloRosas: soloRosasFinal,
    permiteSoloGirasoles: soloGirasolesFinal,
    permiteGirasolesYRosas: girasolesYRosasFinal,
    orquideasMin: orqMinFinal,
    orquideasMax: orqMaxFinal,
    mostrarColorBase,
    tipoEnvoltorio,
    coloresBaseDisponibles,
    permitirIndicacionesAdicionales,
    composicionReceta,
    incluyeFollaje,
    incluyeTarjetaImpresa,
    incluyeTarjetaDigital,
    incluyeTarjetaCondolencias,
    extrasModo,
    extrasDisponiblesIds,
    incluyeCintaDedicatoria,
    incluyeCintaCondolencias,
    composicionSegunEvento,
    sinRosas,
  };
}

export interface ModoFlorOpcion {
  id: ModoFlorPersonalizacion;
  etiqueta: string;
  descripcion: string;
}

export function obtenerModosFlorDisponibles(
  config: ConfiguracionPersonalizacionFloral
): ModoFlorOpcion[] {
  const resumenReceta = obtenerResumenFloresReceta(config.composicionReceta);
  const modos: ModoFlorOpcion[] = [];

  if (config.sinRosas === true) {
    if (config.composicionSegunEvento === true) {
      modos.push({
        id: "segun_evento",
        etiqueta: ETIQUETA_COMPOSICION_SEGUN_EVENTO,
        descripcion: DESCRIPCION_COMPOSICION_SEGUN_EVENTO,
      });
    }
    if (config.permiteSoloGirasoles || resumenReceta.incluyeGirasoles) {
      modos.push({
        id: "solo_girasoles",
        etiqueta: "Solo Girasoles",
        descripcion: "Elaborado con girasoles frescos",
      });
    }
    if (config.orquideasMax > 0 || resumenReceta.incluyeOrquideas) {
      modos.push({
        id: "solo_orquideas",
        etiqueta: "Orquídeas",
        descripcion:
          config.orquideasMax > 0
            ? `De ${config.orquideasMin} a ${config.orquideasMax} orquídeas`
            : "Elaborado con orquídeas frescas",
      });
    }
    if (modos.length === 0) {
      modos.push({
        id: "flores_receta",
        etiqueta: "Sin rosas",
        descripcion: "Arreglo elaborado sin rosas",
      });
    }
    return modos;
  }

  if (resumenReceta.tieneReceta && !resumenReceta.incluyeRosas) {
    if (resumenReceta.incluyeGirasoles) {
      modos.push({
        id: "solo_girasoles",
        etiqueta: "Solo Girasoles",
        descripcion: `Elaborado con aprox. ${resumenReceta.girasoles} girasoles`,
      });
    } else if (resumenReceta.incluyeOrquideas) {
      modos.push({
        id: "solo_orquideas",
        etiqueta: "Orquídeas",
        descripcion: `Elaborado con ${resumenReceta.orquideas} ${
          resumenReceta.orquideas === 1 ? "orquídea" : "orquídeas"
        }`,
      });
    } else {
      const tieneAlgunaFlorEstandar =
        resumenReceta.incluyeGerberas || resumenReceta.incluyeLirios;
      modos.push({
        id: "flores_receta",
        etiqueta: tieneAlgunaFlorEstandar ? "Flores del diseño" : "Composición del diseño",
        descripcion: formatearDescripcionComposicion(config.composicionReceta) || "Composición del arreglo",
      });
    }
    return modos;
  }

  // Si la receta incluye girasoles Y rosas, priorizar Girasoles y Rosas como opción inicial
  // e incluir siempre Solo Girasoles además de Solo Rosas si aplica.
  if (resumenReceta.tieneReceta && resumenReceta.incluyeRosas && resumenReceta.incluyeGirasoles) {
    const maxCombo = obtenerMaxColoresRosasParaModo(config, "girasoles_y_rosas");
    modos.push({
      id: "girasoles_y_rosas",
      etiqueta: "Girasoles y Rosas",
      descripcion:
        maxCombo <= 1
          ? "Combina girasoles + 1 color de rosas"
          : `Combina girasoles + 1 a ${maxCombo} colores de rosas`,
    });
    if (config.composicionSegunEvento === true) {
    modos.push({
      id: "segun_evento",
      etiqueta: ETIQUETA_COMPOSICION_SEGUN_EVENTO,
      descripcion: DESCRIPCION_COMPOSICION_SEGUN_EVENTO,
    });
  }
  if (config.permiteSoloRosas) {
      modos.push({
        id: "solo_rosas",
        etiqueta: "Solo Rosas",
        descripcion:
          config.maxColoresRosas === 1
            ? "1 color de rosas a elección"
            : `Hasta ${config.maxColoresRosas} colores de rosas`,
      });
    }
    modos.push({
      id: "solo_girasoles",
      etiqueta: "Solo Girasoles",
      descripcion: "Elaborado con girasoles frescos",
    });
    return modos;
  }

  if (config.composicionSegunEvento === true) {
    modos.push({
      id: "segun_evento",
      etiqueta: ETIQUETA_COMPOSICION_SEGUN_EVENTO,
      descripcion: DESCRIPCION_COMPOSICION_SEGUN_EVENTO,
    });
  }
  if (config.permiteSoloRosas) {
    modos.push({
      id: "solo_rosas",
      etiqueta: "Solo Rosas",
      descripcion:
        config.maxColoresRosas === 1
          ? "1 color de rosas a elección"
          : `Hasta ${config.maxColoresRosas} colores de rosas`,
    });
  }
  if (config.permiteSoloGirasoles || config.permiteGirasolesYRosas) {
    modos.push({
      id: "solo_girasoles",
      etiqueta: "Solo Girasoles",
      descripcion: "Elaborado con girasoles frescos",
    });
  }
  if (config.permiteGirasolesYRosas) {
    const maxCombo = obtenerMaxColoresRosasParaModo(config, "girasoles_y_rosas");
    modos.push({
      id: "girasoles_y_rosas",
      etiqueta: "Girasoles y Rosas",
      descripcion:
        maxCombo <= 1
          ? "Combina girasoles + 1 color de rosas"
          : `Combina girasoles + 1 a ${maxCombo} colores de rosas`,
    });
  }
  if (modos.length === 0 && config.orquideasMax > 0) {
    modos.push({
      id: "solo_orquideas",
      etiqueta: "Orquídeas",
      descripcion: `De ${config.orquideasMin} a ${config.orquideasMax} orquídeas`,
    });
  }
  if (modos.length === 0) {
    modos.push({
      id: "solo_rosas",
      etiqueta: "Solo Rosas",
      descripcion: "Color de rosas a tu elección",
    });
  }
  return modos;
}

export function modoRequiereColoresRosas(
  modo: ModoFlorPersonalizacion,
  config: ConfiguracionPersonalizacionFloral
): boolean {
  if (config.sinRosas === true) return false;
  const resumenReceta = obtenerResumenFloresReceta(config.composicionReceta);
  if (resumenReceta.tieneReceta && !resumenReceta.incluyeRosas) {
    return false;
  }
  if (config.maxColoresRosas <= 0) return false;
  return modo === "solo_rosas" || modo === "girasoles_y_rosas";
}

/**
 * Devuelve cuántos colores de rosas puede elegir el cliente según la modalidad elegida.
 * Cuando combina `girasoles_y_rosas` y el límite configurado `maxColoresRosas > 1` (ej. 3 tonos),
 * los Girasoles ocupan 1 tono y el cliente elige entre 1 y `N - 1` colores de rosas (ej. 1 o 2).
 */
export function obtenerMaxColoresRosasParaModo(
  config: ConfiguracionPersonalizacionFloral,
  modo: ModoFlorPersonalizacion
): number {
  if (!modoRequiereColoresRosas(modo, config)) return 0;
  const base = Math.max(0, Math.round(Number(config.maxColoresRosas || 0)));
  if (modo === "girasoles_y_rosas" && base > 1) {
    return base - 1;
  }
  return base;
}

export function obtenerColoresRosasHabilitados(
  config: ConfiguracionPersonalizacionFloral
): readonly OpcionColorRosaPersonalizacion[] {
  if (!config.coloresRosasDisponibles || config.coloresRosasDisponibles.length === 0) {
    return COLORES_ROSAS_PERSONALIZACION;
  }
  const set = new Set(
    config.coloresRosasDisponibles
      .map((c) => normalizarClaveColorRosaPersonalizacion(c))
      .filter(Boolean)
  );
  const filtrados = COLORES_ROSAS_PERSONALIZACION.filter((c) => set.has(c.clave));
  return filtrados.length > 0 ? filtrados : COLORES_ROSAS_PERSONALIZACION;
}

/**
 * Combina la paleta de colores habilitada del producto con el inventario real del taller:
 * - Incluye las categorías activas del inventario y sus etiquetas/colores personalizados.
 * - Marca cada color como disponible en inventario o "bajo confirmación" (requiere pedido previo a proveedores).
 * - Ordena primero los colores con stock inmediato en tienda y luego los de bajo confirmación.
 * - Nunca incluye "Surtido / Mix" (multicolor), ya que cada producto define cuántos colores se combinan.
 */
function construirMapaDescuentosOferta(
  inventario?: InventarioColoresTienda | null
): Map<string, number> {
  const mapa = new Map<string, number>();
  if (!inventario?.ofertaColoresActiva) return mapa;

  const pctDefectoRaw = Number(inventario.porcentajeDescuentoOferta ?? 10);
  const pctDefecto =
    Number.isFinite(pctDefectoRaw) && pctDefectoRaw > 0
      ? Math.round(Math.min(80, Math.max(0, pctDefectoRaw)) * 100) / 100
      : 0;

  if (inventario.descuentosPorColor && typeof inventario.descuentosPorColor === "object") {
    for (const [k, rawVal] of Object.entries(inventario.descuentosPorColor)) {
      const clave = normalizarClaveOfertaInventario(k);
      const pct = Number(rawVal);
      if (!clave || !Number.isFinite(pct) || pct <= 0) continue;
      mapa.set(clave, Math.round(Math.min(80, Math.max(0, pct)) * 100) / 100);
    }
  }

  for (const rawClave of inventario.coloresEnOferta ?? []) {
    const clave = normalizarClaveOfertaInventario(rawClave);
    if (!clave || mapa.has(clave) || pctDefecto <= 0) continue;
    mapa.set(clave, pctDefecto);
  }

  return mapa;
}

export interface EstadoGirasolesInventario {
  disponibleEnInventario: boolean;
  unidadesEnStock: number;
  bajoConfirmacion: boolean;
  enOferta: boolean;
  porcentajeDescuentoOferta: number;
}

export interface OpcionColorOrquideaConDisponibilidad extends OpcionColorRosaPersonalizacion {
  disponibleEnInventario: boolean;
  unidadesEnStock: number;
  bajoConfirmacion: boolean;
  enOferta: boolean;
  porcentajeDescuentoOferta: number;
  imagenUrl?: string;
}

export function obtenerEstadoGirasolesInventario(
  inventario?: InventarioColoresTienda | null
): EstadoGirasolesInventario {
  const inventarioActivo = Boolean(inventario?.tieneInventarioRegistrado);
  const unidades = Math.max(0, Math.round(Number(inventario?.girasolesEnStock ?? 0) || 0));
  const disponible = !inventarioActivo || unidades > 0;
  const mapaDesc = construirMapaDescuentosOferta(inventario);
  const pct = mapaDesc.get("girasol") ?? 0;
  const enOferta = disponible && pct > 0;
  return {
    disponibleEnInventario: disponible,
    unidadesEnStock: unidades,
    bajoConfirmacion: !disponible,
    enOferta,
    porcentajeDescuentoOferta: enOferta ? pct : 0,
  };
}

export function obtenerColoresOrquideasConInventario(
  inventario?: InventarioColoresTienda | null
): OpcionColorOrquideaConDisponibilidad[] {
  const inventarioActivo = Boolean(inventario?.tieneInventarioRegistrado);
  const stockSet = new Set(
    (inventario?.orquideasEnStock ?? [])
      .map((c) => normalizarClaveColorOrquideaPersonalizacion(c))
      .filter(Boolean)
  );
  const unidadesMapa = new Map<string, number>();
  if (inventario?.orquideasUnidadesPorColor && typeof inventario.orquideasUnidadesPorColor === "object") {
    for (const [k, v] of Object.entries(inventario.orquideasUnidadesPorColor)) {
      const cl = normalizarClaveColorOrquideaPersonalizacion(k);
      const num = Math.max(0, Math.round(Number(v) || 0));
      if (cl && num > 0) {
        unidadesMapa.set(cl, (unidadesMapa.get(cl) ?? 0) + num);
        stockSet.add(cl);
      }
    }
  }
  const mapaDesc = construirMapaDescuentosOferta(inventario);
  const mapaImagenesOrq = new Map<string, string>();
  if (inventario?.orquideasImagenesPorColor && typeof inventario.orquideasImagenesPorColor === "object") {
    for (const [k, v] of Object.entries(inventario.orquideasImagenesPorColor)) {
      const cl = normalizarClaveColorOrquideaPersonalizacion(k);
      const url = String(v || "").trim();
      if (cl && url && !mapaImagenesOrq.has(cl)) {
        mapaImagenesOrq.set(cl, url);
      }
    }
  }

  const enriquecidos: OpcionColorOrquideaConDisponibilidad[] = COLORES_ORQUIDEAS_PERSONALIZACION.map(
    (col) => {
      const unidades = unidadesMapa.get(col.clave) ?? (stockSet.has(col.clave) ? 1 : 0);
      const disponible = !inventarioActivo || unidades > 0 || stockSet.has(col.clave);
      const pct = mapaDesc.get(`orquidea_${col.clave}`) ?? 0;
      const enOferta = disponible && pct > 0;
      return {
        ...col,
        disponibleEnInventario: disponible,
        unidadesEnStock: unidades,
        bajoConfirmacion: !disponible,
        enOferta,
        porcentajeDescuentoOferta: enOferta ? pct : 0,
        imagenUrl: mapaImagenesOrq.get(col.clave),
      };
    }
  );

  const enOfertaList = enriquecidos.filter((c) => c.disponibleEnInventario && c.enOferta);
  const enStockRegular = enriquecidos.filter((c) => c.disponibleEnInventario && !c.enOferta);
  const bajoConf = enriquecidos.filter((c) => !c.disponibleEnInventario);
  return [...enOfertaList, ...enStockRegular, ...bajoConf];
}

export function obtenerColoresRosasConInventario(
  config: ConfiguracionPersonalizacionFloral,
  inventario?: InventarioColoresTienda | null
): OpcionColorRosaConDisponibilidad[] {
  const overrides = inventario?.categoriasColores ?? {};
  const mapaBase = new Map<string, OpcionColorRosaPersonalizacion>();

  for (const col of COLORES_ROSAS_PERSONALIZACION) {
    const ov = overrides[col.clave];
    mapaBase.set(col.clave, {
      ...col,
      etiqueta: ov?.etiqueta?.trim() || col.etiqueta,
      colorHex: ov?.colorHex?.trim() || col.colorHex,
    });
  }

  // Incorporar cualquier categoría de color adicional presente en el inventario o catálogo de variedades
  const clavesExtraInventario = [
    ...(inventario?.coloresCatalogo ?? []),
    ...(inventario?.coloresEnStock ?? []),
  ];
  for (const rawClave of clavesExtraInventario) {
    const clave = normalizarClaveColorRosaPersonalizacion(rawClave);
    if (!clave || clave === "girasol" || mapaBase.has(clave)) continue;
    const ov = overrides[clave];
    mapaBase.set(clave, {
      clave,
      etiqueta: ov?.etiqueta?.trim() || capitalizarEtiquetaColorPersonalizada(clave),
      colorHex: ov?.colorHex?.trim() || "#94A3B8",
    });
  }

  const paletaCompleta = Array.from(mapaBase.values());
  const filtroConfig = new Set(
    (config.coloresRosasDisponibles || [])
      .map((c) => normalizarClaveColorRosaPersonalizacion(c))
      .filter(Boolean)
  );
  const listaBase =
    filtroConfig.size > 0
      ? (() => {
          const filtrados = paletaCompleta.filter((c) => filtroConfig.has(c.clave));
          return filtrados.length > 0 ? filtrados : paletaCompleta;
        })()
      : paletaCompleta;

  const inventarioActivo = Boolean(inventario?.tieneInventarioRegistrado);
  const stockSet = new Set(
    (inventario?.coloresEnStock ?? [])
      .map((c) => normalizarClaveColorRosaPersonalizacion(c))
      .filter(Boolean)
  );
  const mapaDesc = construirMapaDescuentosOferta(inventario);
  const mapaImagenesRosas = new Map<string, string>();
  if (inventario?.rosasImagenesPorColor && typeof inventario.rosasImagenesPorColor === "object") {
    for (const [k, rawUrl] of Object.entries(inventario.rosasImagenesPorColor)) {
      const clave = normalizarClaveColorRosaPersonalizacion(k);
      const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
      if (clave && url && !mapaImagenesRosas.has(clave)) {
        mapaImagenesRosas.set(clave, url);
      }
    }
  }

  const enriquecidos: OpcionColorRosaConDisponibilidad[] = listaBase.map((col) => {
    const disponible = !inventarioActivo || stockSet.has(col.clave);
    const pctColor = mapaDesc.get(col.clave) ?? 0;
    const esOferta = disponible && pctColor > 0;
    return {
      ...col,
      disponibleEnInventario: disponible,
      bajoConfirmacion: !disponible,
      enOferta: esOferta,
      porcentajeDescuentoOferta: esOferta ? pctColor : 0,
      imagenUrl: mapaImagenesRosas.get(col.clave),
    };
  });

  const enOfertaList = enriquecidos.filter((c) => c.disponibleEnInventario && c.enOferta);
  const enStockRegular = enriquecidos.filter((c) => c.disponibleEnInventario && !c.enOferta);
  const bajoConf = enriquecidos.filter((c) => !c.disponibleEnInventario);
  return [...enOfertaList, ...enStockRegular, ...bajoConf];
}

export interface ResultadoDescuentoColorOferta {
  aplicaDescuento: boolean;
  porcentajeDescuento: number;
  coloresOfertaElegidos: string[];
  tieneMezclaConColorRegular: boolean;
  pvpUnitarioOriginal: number;
  pvpUnitarioFinal: number;
  baseImponibleUnitariaFinal: number;
  ahorroUnitario: number;
  ahorroTotalLinea: number;
  subtotalLineaOriginal: number;
  subtotalLineaFinal: number;
}

/**
 * Calcula el descuento aplicable cuando el cliente elige colores de rosas marcados
 * en oferta desde el inventario (10% configurable).
 *
 * Regla de negocio:
 * - Aplica cuando se eligen colores de rosas manualmente (no "Mismos colores de la foto")
 *   y TODOS los colores seleccionados están marcados en oferta.
 * - Si el arreglo permite varios colores y el cliente combina un color en oferta con otro
 *   color regular, reporta `tieneMezclaConColorRegular = true` sin aplicar el descuento.
 */
export function calcularDescuentoColorOferta(params: {
  pvpUnitarioBase: number;
  tarifaIvaPorcentaje?: number;
  cantidad?: number;
  mismosColoresFoto?: boolean;
  requiereColoresRosas?: boolean;
  modoFlores?: ModoFlorPersonalizacion;
  coloresElegidos: string[];
  coloresConInventario: readonly OpcionColorRosaConDisponibilidad[];
  estadoGirasoles?: EstadoGirasolesInventario | null;
  cantidadOrquideas?: number;
  colorOrquideaElegido?: string | null;
  orquideasConInventario?: readonly OpcionColorOrquideaConDisponibilidad[];
}): ResultadoDescuentoColorOferta {
  const pvpOrig = Math.max(0, Number(Number(params.pvpUnitarioBase || 0).toFixed(2)));
  const ivaPct = Math.max(0, Number(params.tarifaIvaPorcentaje || 0));
  const cantidad = Math.max(1, Math.round(Number(params.cantidad || 1)));
  const baseSinDesc =
    ivaPct > 0 ? Number((pvpOrig / (1 + ivaPct / 100)).toFixed(2)) : pvpOrig;
  const subtotalOrig = Number((pvpOrig * cantidad).toFixed(2));

  const sinDescuento: ResultadoDescuentoColorOferta = {
    aplicaDescuento: false,
    porcentajeDescuento: 0,
    coloresOfertaElegidos: [],
    tieneMezclaConColorRegular: false,
    pvpUnitarioOriginal: pvpOrig,
    pvpUnitarioFinal: pvpOrig,
    baseImponibleUnitariaFinal: baseSinDesc,
    ahorroUnitario: 0,
    ahorroTotalLinea: 0,
    subtotalLineaOriginal: subtotalOrig,
    subtotalLineaFinal: subtotalOrig,
  };

  const componentesPorcentaje: number[] = [];
  const etiquetasOfertaElegidas: string[] = [];
  let tieneMezclaConColorRegular = false;

  // 1. Evaluar colores de rosas elegidos (cada color puede tener su propio %)
  if (!params.mismosColoresFoto && params.requiereColoresRosas !== false) {
    const elegidos = (params.coloresElegidos || [])
      .map((c) => String(c || "").trim())
      .filter((c) => Boolean(c) && !esEtiquetaColorExcluida(c));

    if (elegidos.length > 0) {
      const mapaOfertaPorNorm = new Map<string, OpcionColorRosaConDisponibilidad>();
      for (const op of params.coloresConInventario || []) {
        if (op.enOferta && op.porcentajeDescuentoOferta > 0) {
          mapaOfertaPorNorm.set(normalizarTextoBusqueda(op.etiqueta), op);
          mapaOfertaPorNorm.set(normalizarTextoBusqueda(op.clave), op);
        }
      }

      const coloresRosasOferta: string[] = [];
      const pctsRosas: number[] = [];
      for (const col of elegidos) {
        const match = mapaOfertaPorNorm.get(normalizarTextoBusqueda(col));
        if (match) {
          coloresRosasOferta.push(col);
          pctsRosas.push(match.porcentajeDescuentoOferta);
        }
      }

      if (coloresRosasOferta.length > 0 && coloresRosasOferta.length < elegidos.length) {
        tieneMezclaConColorRegular = true;
      } else if (coloresRosasOferta.length === elegidos.length && pctsRosas.length > 0) {
        const promedioRosas =
          pctsRosas.reduce((acc, v) => acc + v, 0) / pctsRosas.length;
        componentesPorcentaje.push(promedioRosas);
        etiquetasOfertaElegidas.push(...coloresRosasOferta);
      }
    }
  }

  // 2. Evaluar oferta de Girasoles (cuando el arreglo es Solo Girasoles o Girasoles y Rosas)
  const incluyeGirasoles =
    params.modoFlores === "solo_girasoles" || params.modoFlores === "girasoles_y_rosas";
  if (
    incluyeGirasoles &&
    params.estadoGirasoles?.enOferta &&
    params.estadoGirasoles.porcentajeDescuentoOferta > 0
  ) {
    componentesPorcentaje.push(params.estadoGirasoles.porcentajeDescuentoOferta);
    etiquetasOfertaElegidas.push("Girasoles");
  }

  // 3. Evaluar oferta de Orquídeas (cuando el arreglo incluye orquídeas y se elige un color en oferta)
  const incluyeOrquideas =
    params.modoFlores === "solo_orquideas" || Math.round(Number(params.cantidadOrquideas || 0)) > 0;
  if (incluyeOrquideas && params.colorOrquideaElegido && params.orquideasConInventario?.length) {
    const claveOrq = normalizarClaveColorOrquideaPersonalizacion(params.colorOrquideaElegido);
    const matchOrq = params.orquideasConInventario.find(
      (o) =>
        o.enOferta &&
        o.porcentajeDescuentoOferta > 0 &&
        (o.clave === claveOrq ||
          normalizarTextoBusqueda(o.etiqueta) === normalizarTextoBusqueda(params.colorOrquideaElegido || ""))
    );
    if (matchOrq) {
      componentesPorcentaje.push(matchOrq.porcentajeDescuentoOferta);
      etiquetasOfertaElegidas.push(`Orquídea ${matchOrq.etiqueta}`);
    }
  }

  if (componentesPorcentaje.length === 0) {
    return {
      ...sinDescuento,
      tieneMezclaConColorRegular,
    };
  }

  const promedioFinal =
    componentesPorcentaje.reduce((acc, v) => acc + v, 0) / componentesPorcentaje.length;
  const pctClamped = Math.round(Math.min(80, Math.max(0, promedioFinal)) * 10) / 10;
  if (pctClamped <= 0) {
    return {
      ...sinDescuento,
      tieneMezclaConColorRegular,
    };
  }

  const pvpFinal = Number((pvpOrig * (1 - pctClamped / 100)).toFixed(2));
  const baseFinal =
    ivaPct > 0 ? Number((pvpFinal / (1 + ivaPct / 100)).toFixed(2)) : pvpFinal;
  const ahorroUnit = Math.max(0, Number((pvpOrig - pvpFinal).toFixed(2)));
  const subtotalFinal = Number((pvpFinal * cantidad).toFixed(2));
  const ahorroTotal = Math.max(0, Number((subtotalOrig - subtotalFinal).toFixed(2)));

  return {
    aplicaDescuento: ahorroUnit > 0 || pctClamped > 0,
    porcentajeDescuento: pctClamped,
    coloresOfertaElegidos: Array.from(new Set(etiquetasOfertaElegidas)),
    tieneMezclaConColorRegular,
    pvpUnitarioOriginal: pvpOrig,
    pvpUnitarioFinal: pvpFinal,
    baseImponibleUnitariaFinal: baseFinal,
    ahorroUnitario: ahorroUnit,
    ahorroTotalLinea: ahorroTotal,
    subtotalLineaOriginal: subtotalOrig,
    subtotalLineaFinal: subtotalFinal,
  };
}

export function obtenerEtiquetaColorBasePapel(id?: ColorBasePapelId | null): string {
  if (!id) return "";
  const opBase = OPCIONES_COLOR_BASE.find((o) => o.id === id);
  if (opBase) return opBase.etiqueta;
  const opCristal = OPCIONES_BASE_CRISTAL.find((o) => o.id === id);
  if (opCristal) return opCristal.etiqueta;
  const opPapel = OPCIONES_COLOR_PAPEL.find((o) => o.id === id);
  return opPapel ? `${opPapel.etiqueta} (${opPapel.detalle})` : "";
}

export function obtenerEtiquetaModoFlor(modo: ModoFlorPersonalizacion): string {
  switch (modo) {
    case "solo_girasoles":
      return "Solo Girasoles";
    case "girasoles_y_rosas":
      return "Girasoles y Rosas";
    case "solo_orquideas":
      return "Orquídeas";
    case "flores_receta":
      return "Flores del diseño";
    case "segun_evento":
      return ETIQUETA_COMPOSICION_SEGUN_EVENTO;
    case "solo_rosas":
    default:
      return "Solo Rosas";
  }
}

export function formatearResumenPersonalizacionFloral(
  seleccion: Omit<SeleccionPersonalizacionFloral, "resumenTexto">
): string {
  const partes: string[] = [];

  if (seleccion.mismosColoresFoto) {
    const sufijoFoto =
      seleccion.fotoReferenciaIndice &&
      seleccion.fotoReferenciaTotal &&
      seleccion.fotoReferenciaTotal > 1
        ? ` (Foto ${seleccion.fotoReferenciaIndice} de ${seleccion.fotoReferenciaTotal})`
        : "";
    partes.push(`Mismos colores de la foto${sufijoFoto}`);
    const orq = Math.max(0, Math.round(Number(seleccion.cantidadOrquideas || 0)));
    if (orq > 0) {
      const colOrqTxt = seleccion.colorOrquideaEtiqueta?.trim()
        ? ` (${seleccion.colorOrquideaEtiqueta.trim()})`
        : "";
      partes.push(`+ ${orq} ${orq === 1 ? "orquídea" : "orquídeas"}${colOrqTxt}`);
    }
    const pctOfertaFoto = Number(seleccion.descuentoColorOfertaPct || 0);
    if (Number.isFinite(pctOfertaFoto) && pctOfertaFoto > 0) {
      partes.push(`Oferta -${pctOfertaFoto}%`);
    }
    const cintaFoto = seleccion.mensajeCinta?.trim();
    if (cintaFoto) {
      partes.push(`Cinta: "${cintaFoto}"`);
    }
    const notas = seleccion.indicacionesAdicionales?.trim();
    if (notas) {
      partes.push(`Nota: ${notas}`);
    }
    return partes.join(" · ");
  }

  const coloresLimpios = (seleccion.coloresRosas || [])
    .map((c) => String(c || "").trim())
    .filter((c) => Boolean(c) && !esEtiquetaColorExcluida(c));

  const coloresBajoConfLimpios = (seleccion.coloresBajoConfirmacion || [])
    .map((c) => String(c || "").trim())
    .filter((c) => Boolean(c) && !esEtiquetaColorExcluida(c));

  if (seleccion.modoFlores === "solo_girasoles") {
    partes.push("Solo Girasoles");
  } else if (seleccion.modoFlores === "girasoles_y_rosas") {
    partes.push(
      coloresLimpios.length > 0
        ? `Girasoles y Rosas (${coloresLimpios.join(", ")})`
        : "Girasoles y Rosas"
    );
  } else if (seleccion.modoFlores === "solo_orquideas") {
    const colOrqTxt = seleccion.colorOrquideaEtiqueta?.trim()
      ? ` (${seleccion.colorOrquideaEtiqueta.trim()})`
      : "";
    partes.push(`Orquídeas${colOrqTxt}`);
  } else if (seleccion.modoFlores === "flores_receta") {
    partes.push("Flores del diseño");
  } else if (seleccion.modoFlores === "segun_evento") {
    partes.push(ETIQUETA_COMPOSICION_SEGUN_EVENTO);
  } else {
    partes.push(coloresLimpios.length > 0 ? `Rosas (${coloresLimpios.join(", ")})` : "Rosas");
  }

  if (coloresBajoConfLimpios.length > 0) {
    partes.push(`Bajo confirmación o reserva 1 día (${coloresBajoConfLimpios.join(", ")})`);
  }

  const pctOferta = Number(seleccion.descuentoColorOfertaPct || 0);
  if (Number.isFinite(pctOferta) && pctOferta > 0) {
    partes.push(`Oferta color -${pctOferta}%`);
  }

  const orq = Math.max(0, Math.round(Number(seleccion.cantidadOrquideas || 0)));
  if (orq > 0 && seleccion.modoFlores !== "solo_orquideas") {
    const colOrqTxt = seleccion.colorOrquideaEtiqueta?.trim()
      ? ` (${seleccion.colorOrquideaEtiqueta.trim()})`
      : "";
    partes.push(`+ ${orq} ${orq === 1 ? "orquídea" : "orquídeas"}${colOrqTxt}`);
  }

  const etiquetaBase =
    seleccion.colorBasePapelEtiqueta?.trim() ||
    obtenerEtiquetaColorBasePapel(seleccion.colorBasePapel);
  if (etiquetaBase) {
    const rotuloEnvoltorio =
      seleccion.tipoEnvoltorioEtiqueta?.trim() ||
      (seleccion.tipoEnvoltorio === "base"
        ? "Base"
        : seleccion.tipoEnvoltorio === "base_cristal"
          ? "Base de cristal"
          : seleccion.tipoEnvoltorio === "papel_envoltorio"
            ? "Papel"
            : "Base/Papel");
    partes.push(`${rotuloEnvoltorio}: ${etiquetaBase}`);
  }

  const cintaTxt = seleccion.mensajeCinta?.trim();
  if (cintaTxt) {
    partes.push(`Cinta: "${cintaTxt}"`);
  }

  const notas = seleccion.indicacionesAdicionales?.trim();
  if (notas) {
    partes.push(`Nota: ${notas}`);
  }

  return partes.join(" · ");
}

export function validarSeleccionPersonalizacionFloral(
  config: ConfiguracionPersonalizacionFloral,
  seleccion: Omit<SeleccionPersonalizacionFloral, "resumenTexto">
): { ok: true; seleccionFinal: SeleccionPersonalizacionFloral } | { ok: false; error: string } {
  const modosDisponibles = obtenerModosFlorDisponibles(config);
  const modoValido = modosDisponibles.some((m) => m.id === seleccion.modoFlores)
    ? seleccion.modoFlores
    : modosDisponibles[0]!.id;

  const cantidadOrquideas =
    config.orquideasMax > 0
      ? Math.max(
          config.orquideasMin,
          Math.min(config.orquideasMax, Math.round(Number(seleccion.cantidadOrquideas || 0)))
        )
      : 0;

  const indicacionesAdicionales = config.permitirIndicacionesAdicionales
    ? (seleccion.indicacionesAdicionales || "").trim().slice(0, 500)
    : "";

  const mensajeCintaLimpio = String(seleccion.mensajeCinta || "")
    .trim()
    .replace(/\s+/g, " ");
  const esCintaPersonalizada = Boolean(seleccion.esCintaPersonalizada);

  const requiereCintaProducto =
    config.incluyeCintaDedicatoria === true || config.incluyeCintaCondolencias === true;

  if (requiereCintaProducto) {
    if (!mensajeCintaLimpio) {
      return {
        ok: false,
        error:
          config.incluyeCintaCondolencias === true
            ? "Selecciona el mensaje para la cinta de condolencias o escribe uno personalizado (máx. 4 palabras)."
            : "Selecciona el mensaje para la cinta dedicatoria o escribe uno personalizado (máx. 4 palabras).",
      };
    }
    if (esCintaPersonalizada) {
      const valCinta = validarMensajeCintaPersonalizada(
        mensajeCintaLimpio,
        MAX_PALABRAS_CINTA_PERSONALIZADA
      );
      if (!valCinta.ok) {
        return { ok: false, error: valCinta.error };
      }
    }
  } else if (mensajeCintaLimpio && esCintaPersonalizada) {
    const valCinta = validarMensajeCintaPersonalizada(
      mensajeCintaLimpio,
      MAX_PALABRAS_CINTA_PERSONALIZADA
    );
    if (!valCinta.ok) {
      return { ok: false, error: valCinta.error };
    }
  }

  const fotoReferenciaUrl = seleccion.fotoReferenciaUrl?.trim() || undefined;
  const fotoReferenciaTotal =
    seleccion.fotoReferenciaTotal && seleccion.fotoReferenciaTotal > 0
      ? Math.round(seleccion.fotoReferenciaTotal)
      : undefined;
  const fotoReferenciaIndice =
    seleccion.fotoReferenciaIndice && seleccion.fotoReferenciaIndice > 0
      ? Math.round(seleccion.fotoReferenciaIndice)
      : undefined;

  const resumenRecetaVal = obtenerResumenFloresReceta(config.composicionReceta);
  const requiereColorOrquidea =
    cantidadOrquideas > 0 ||
    modoValido === "solo_orquideas" ||
    resumenRecetaVal.orquideas > 0;

  const colorOrqClave = requiereColorOrquidea
    ? normalizarClaveColorOrquideaPersonalizacion(seleccion.colorOrquidea)
    : "";
  const colorOrqDef = colorOrqClave
    ? COLORES_ORQUIDEAS_PERSONALIZACION.find((c) => c.clave === colorOrqClave)
    : undefined;
  const colorOrquideaEtiqueta =
    colorOrqDef?.etiqueta || seleccion.colorOrquideaEtiqueta?.trim() || undefined;

  if (requiereColorOrquidea && !colorOrqClave) {
    return {
      ok: false,
      error: "Selecciona el color de orquídea disponible para continuar.",
    };
  }

  if (seleccion.mismosColoresFoto) {
    const pctFotoRaw = Number(seleccion.descuentoColorOfertaPct || 0);
    const permiteOfertaEnFoto =
      modoValido === "solo_girasoles" ||
      modoValido === "girasoles_y_rosas" ||
      modoValido === "solo_orquideas" ||
      cantidadOrquideas > 0;
    const coloresEnOfertaFoto =
      permiteOfertaEnFoto && Array.isArray(seleccion.coloresEnOferta)
        ? seleccion.coloresEnOferta.map((c) => String(c || "").trim()).filter(Boolean)
        : [];
    const descuentoColorOfertaPctFoto =
      permiteOfertaEnFoto && Number.isFinite(pctFotoRaw) && pctFotoRaw > 0
        ? Math.round(Math.min(80, pctFotoRaw) * 100) / 100
        : undefined;
    const coloresBajoConfFoto = Array.isArray(seleccion.coloresBajoConfirmacion)
      ? seleccion.coloresBajoConfirmacion.map((c) => String(c || "").trim()).filter(Boolean)
      : [];

    const baseFoto: Omit<SeleccionPersonalizacionFloral, "resumenTexto"> = {
      mismosColoresFoto: true,
      fotoReferenciaUrl,
      fotoReferenciaIndice,
      fotoReferenciaTotal,
      modoFlores: modoValido,
      coloresRosas: [],
      coloresBajoConfirmacion: coloresBajoConfFoto.length > 0 ? coloresBajoConfFoto : undefined,
      requiereConfirmacionColor: coloresBajoConfFoto.length > 0 ? true : undefined,
      coloresEnOferta: coloresEnOfertaFoto.length > 0 ? coloresEnOfertaFoto : undefined,
      descuentoColorOfertaPct: descuentoColorOfertaPctFoto,
      cantidadOrquideas,
      colorOrquidea: colorOrqClave || null,
      colorOrquideaEtiqueta,
      colorBasePapel: null,
      colorBasePapelEtiqueta: undefined,
      mensajeCinta: mensajeCintaLimpio || undefined,
      esCintaPersonalizada: mensajeCintaLimpio ? esCintaPersonalizada : undefined,
      indicacionesAdicionales: indicacionesAdicionales || undefined,
    };
    return {
      ok: true,
      seleccionFinal: {
        ...baseFoto,
        resumenTexto: formatearResumenPersonalizacionFloral(baseFoto),
      },
    };
  }

  const requiereRosas = modoRequiereColoresRosas(modoValido, config);
  const coloresLimpios = requiereRosas
    ? Array.from(
        new Set(
          (seleccion.coloresRosas || [])
            .map((c) => String(c || "").trim())
            .filter((c) => Boolean(c) && !esEtiquetaColorExcluida(c))
        )
      )
    : [];

  const setColoresNorm = new Set(coloresLimpios.map((c) => normalizarTextoBusqueda(c)));
  const coloresBajoConfirmacion = Array.from(
    new Set(
      (seleccion.coloresBajoConfirmacion || [])
        .map((c) => String(c || "").trim())
        .filter((c) => {
          if (!c) return false;
          const norm = normalizarTextoBusqueda(c);
          if (norm.includes("girasol") || norm.includes("orquidea")) return true;
          return requiereRosas && setColoresNorm.has(norm);
        })
    )
  );

  const coloresEnOferta = Array.from(
    new Set(
      (seleccion.coloresEnOferta || [])
        .map((c) => String(c || "").trim())
        .filter((c) => {
          if (!c) return false;
          const norm = normalizarTextoBusqueda(c);
          if (norm.includes("girasol") || norm.includes("orquidea")) return true;
          return requiereRosas && setColoresNorm.has(norm);
        })
    )
  );

  const tieneOfertaNoRosa = coloresEnOferta.some((c) => {
    const n = normalizarTextoBusqueda(c);
    return n.includes("girasol") || n.includes("orquidea");
  });
  const todasRosasEnOferta =
    requiereRosas &&
    coloresLimpios.length > 0 &&
    coloresLimpios.every((c) =>
      coloresEnOferta.some((o) => normalizarTextoBusqueda(o) === normalizarTextoBusqueda(c))
    );

  const pctOfertaNum = Number(seleccion.descuentoColorOfertaPct || 0);
  const descuentoColorOfertaPct =
    (todasRosasEnOferta || tieneOfertaNoRosa) &&
    Number.isFinite(pctOfertaNum) &&
    pctOfertaNum > 0
      ? Math.round(Math.min(80, pctOfertaNum) * 100) / 100
      : undefined;

  const maxColoresPermitido = obtenerMaxColoresRosasParaModo(config, modoValido);

  if (requiereRosas && coloresLimpios.length === 0) {
    return {
      ok: false,
      error:
        modoValido === "girasoles_y_rosas"
          ? 'Selecciona al menos 1 color de rosas para combinar con Girasoles, o elige "Solo Girasoles".'
          : maxColoresPermitido === 1
            ? 'Selecciona el color de rosas o elige "Mismos colores de la foto".'
            : `Selecciona al menos 1 color de rosas (máximo ${maxColoresPermitido}) o elige "Mismos colores de la foto".`,
    };
  }

  if (requiereRosas && coloresLimpios.length > maxColoresPermitido) {
    return {
      ok: false,
      error:
        modoValido === "girasoles_y_rosas" && config.maxColoresRosas > 1
          ? `Al incluir Girasoles puedes elegir máximo ${maxColoresPermitido} ${
              maxColoresPermitido === 1 ? "color" : "colores"
            } de rosas (${config.maxColoresRosas} tonos en total).`
          : `Este arreglo permite máximo ${maxColoresPermitido} ${
              maxColoresPermitido === 1 ? "color" : "colores"
            } de rosas.`,
    };
  }

  let tipoEnvoltorioFinal: TipoEnvoltorioSeleccionado | null = null;
  let tipoEnvoltorioEtiqueta = "";
  let colorBasePapel: ColorBasePapelId | null = null;
  let colorBasePapelEtiqueta = "";

  if (
    config.mostrarColorBase &&
    config.tipoEnvoltorio !== "no_aplica" &&
    config.tipoEnvoltorio !== "tripode_pedestal_madera" &&
    config.tipoEnvoltorio !== "base_ceramica" &&
    config.tipoEnvoltorio !== "canasta_artesanal" &&
    config.tipoEnvoltorio !== "base_plastica" &&
    config.tipoEnvoltorio !== "estructura_mobiliario"
  ) {
    tipoEnvoltorioFinal =
      config.tipoEnvoltorio === "base"
        ? "base"
        : config.tipoEnvoltorio === "base_cristal"
          ? "base_cristal"
          : "papel_envoltorio";
    tipoEnvoltorioEtiqueta = obtenerEtiquetaTipoEnvoltorio(tipoEnvoltorioFinal);

    const elegida = normalizarColorParaTipoEnvoltorio(
      seleccion.colorBasePapel,
      tipoEnvoltorioFinal
    );
    if (!elegida || !config.coloresBaseDisponibles.includes(elegida)) {
      return {
        ok: false,
        error:
          tipoEnvoltorioFinal === "base"
            ? "Selecciona el color de Base (Blanco, Negro o Rosado)."
            : tipoEnvoltorioFinal === "base_cristal"
              ? "Selecciona el tipo de Base de cristal (Florero Grande de cristal o Base tipo pecera)."
              : "Selecciona el color de Papel (Claros, Oscuros o Tonos Pastel).",
      };
    }
    colorBasePapel = elegida;
    colorBasePapelEtiqueta = obtenerEtiquetaColorBasePapel(elegida);
  }

  const baseSel: Omit<SeleccionPersonalizacionFloral, "resumenTexto"> = {
    mismosColoresFoto: false,
    fotoReferenciaUrl,
    fotoReferenciaIndice,
    fotoReferenciaTotal,
    modoFlores: modoValido,
    coloresRosas: coloresLimpios,
    coloresBajoConfirmacion:
      coloresBajoConfirmacion.length > 0 ? coloresBajoConfirmacion : undefined,
    requiereConfirmacionColor: coloresBajoConfirmacion.length > 0 ? true : undefined,
    coloresEnOferta: coloresEnOferta.length > 0 ? coloresEnOferta : undefined,
    descuentoColorOfertaPct,
    cantidadOrquideas,
    colorOrquidea: colorOrqClave || null,
    colorOrquideaEtiqueta,
    tipoEnvoltorio: tipoEnvoltorioFinal,
    tipoEnvoltorioEtiqueta: tipoEnvoltorioEtiqueta || undefined,
    colorBasePapel,
    colorBasePapelEtiqueta: colorBasePapelEtiqueta || undefined,
    mensajeCinta: mensajeCintaLimpio || undefined,
    esCintaPersonalizada: mensajeCintaLimpio ? esCintaPersonalizada : undefined,
    indicacionesAdicionales: indicacionesAdicionales || undefined,
  };

  return {
    ok: true,
    seleccionFinal: {
      ...baseSel,
      resumenTexto: formatearResumenPersonalizacionFloral(baseSel),
    },
  };
}

export type ModoPersonalizacionFloralVariante = "heredar" | "personalizado";

/**
 * Resuelve la configuración efectiva de personalización floral combinando la configuración
 * global del producto Master con un posible ajuste específico por variante/tamaño.
 *
 * - Si la variante tiene `modoVariante === "personalizado"` (o configuración propia explícita
 *   sin modo `"heredar"`), prevalece la configuración de la variante.
 * - En caso contrario, hereda la configuración global del producto Master.
 */
export function resolverPersonalizacionFloralEfectiva(params: {
  configMaster?: unknown;
  configVariante?: unknown;
  modoVariante?: unknown;
  habilitadaPorDefecto?: boolean;
  tipoEnvoltorioPorDefecto?: TipoEnvoltorioFloral;
  esCondolenciasPorDefecto?: boolean;
}): ConfiguracionPersonalizacionFloral {
  const habilitadaDef = params.habilitadaPorDefecto ?? true;
  const masterNorm = normalizarConfiguracionPersonalizacionFloral(params.configMaster, {
    habilitadaPorDefecto: habilitadaDef,
    tipoEnvoltorioPorDefecto: params.tipoEnvoltorioPorDefecto,
    esCondolenciasPorDefecto: params.esCondolenciasPorDefecto,
  });

  const modoRaw = String(params.modoVariante || "").trim().toLowerCase();
  const tieneObjVariante = Boolean(params.configVariante && typeof params.configVariante === "object");

  if (modoRaw === "personalizado" && tieneObjVariante) {
    const varNorm = normalizarConfiguracionPersonalizacionFloral(params.configVariante, {
      habilitadaPorDefecto: masterNorm.habilitada,
      tipoEnvoltorioPorDefecto: masterNorm.tipoEnvoltorio,
      esCondolenciasPorDefecto: masterNorm.incluyeTarjetaCondolencias,
    });
    if (varNorm.extrasModo === "heredar") {
      const modoMasterEfectivo: ModoExtrasProducto =
        masterNorm.extrasModo && masterNorm.extrasModo !== "heredar"
          ? masterNorm.extrasModo
          : "automatico";
      return {
        ...varNorm,
        extrasModo: modoMasterEfectivo,
        extrasDisponiblesIds: masterNorm.extrasDisponiblesIds,
      };
    }
    return varNorm;
  }

  return masterNorm.extrasModo === "heredar"
    ? { ...masterNorm, extrasModo: "automatico" }
    : masterNorm;
}

export function resumirConfiguracionPersonalizacionAdmin(
  config?: ConfiguracionPersonalizacionFloral | null
): string {
  if (!config || !config.habilitada) {
    return "Desactivada en tienda";
  }
  const partes: string[] = [];
  const txtReceta = formatearDescripcionComposicion(config.composicionReceta);
  if (txtReceta) {
    partes.push(txtReceta);
  }
  const resumenRec = obtenerResumenFloresReceta(config.composicionReceta);
  const modos: string[] = [];
  if (!resumenRec.tieneReceta) {
    if (config.permiteSoloRosas) modos.push("Rosas");
    if (config.permiteSoloGirasoles) modos.push("Girasoles");
    if (config.permiteGirasolesYRosas) modos.push("Girasoles + Rosas");
    if (modos.length > 0) {
      partes.push(modos.join(" / "));
    }
  }
  if (
    (!resumenRec.tieneReceta && (config.permiteSoloRosas || config.permiteGirasolesYRosas)) ||
    resumenRec.incluyeRosas
  ) {
    partes.push(
      config.maxColoresRosas === 1
        ? "1 color rosas"
        : `hasta ${config.maxColoresRosas} colores rosas`
    );
  }
  if (!resumenRec.incluyeOrquideas && config.orquideasMax > 0) {
    partes.push(`${config.orquideasMin}–${config.orquideasMax} orquídeas`);
  }
  if (config.composicionSegunEvento === true) {
    partes.push("Composición según evento");
  }
  if (
    config.tipoEnvoltorio === "tripode_pedestal_madera" ||
    config.tipoEnvoltorio === "base_ceramica" ||
    config.tipoEnvoltorio === "canasta_artesanal" ||
    config.tipoEnvoltorio === "base_plastica" ||
    config.tipoEnvoltorio === "estructura_mobiliario" ||
    (config.mostrarColorBase && config.tipoEnvoltorio !== "no_aplica")
  ) {
    partes.push(obtenerEtiquetaTipoEnvoltorio(config.tipoEnvoltorio));
  } else {
    partes.push("Envoltorio: No aplica");
  }
  return partes.join(" · ") || "Activa";
}

export function describirConfiguracionPersonalizacionCliente(
  config?: ConfiguracionPersonalizacionFloral | null
): string {
  if (!config || !config.habilitada) return "";
  const extras: string[] = [];
  if (config.permiteSoloGirasoles || config.permiteGirasolesYRosas) {
    extras.push("Girasoles");
  }
  if (config.orquideasMax > 0) {
    extras.push(
      config.orquideasMin > 0
        ? `${config.orquideasMin}–${config.orquideasMax} orquídeas`
        : `hasta ${config.orquideasMax} orquídeas`
    );
  }
  if (config.maxColoresRosas > 1 && (config.permiteSoloRosas || config.permiteGirasolesYRosas)) {
    extras.push(`hasta ${config.maxColoresRosas} colores`);
  }
  if (extras.length === 0) {
    return "Colores y decoración según la ocasión";
  }
  return `Colores y decoración según la ocasión · ${extras.join(" · ")}`;
}

function tieneConfiguracionComposicionSinReceta(
  config: Partial<ConfiguracionPersonalizacionFloral>
): boolean {
  if (config.habilitada === false) return false;
  const tieneBaseOEnvoltorio =
    config.tipoEnvoltorio === "tripode_pedestal_madera" ||
    config.tipoEnvoltorio === "base_ceramica" ||
    config.tipoEnvoltorio === "canasta_artesanal" ||
    config.tipoEnvoltorio === "base_plastica" ||
    config.tipoEnvoltorio === "estructura_mobiliario" ||
    config.tipoEnvoltorio === "base_cristal" ||
    config.tipoEnvoltorio === "base" ||
    config.tipoEnvoltorio === "base_espuma_papel_coreano" ||
    config.tipoEnvoltorio === "papel_envoltorio";
  const tieneCinta =
    config.incluyeCintaCondolencias === true || config.incluyeCintaDedicatoria === true;
  const tieneTarjetaCondolencias = config.incluyeTarjetaCondolencias === true;
  const tieneComposicionEvento = config.composicionSegunEvento === true;
  return (
    tieneBaseOEnvoltorio ||
    tieneCinta ||
    tieneTarjetaCondolencias ||
    tieneComposicionEvento
  );
}

/**
 * Formatea la composición completa que se presenta por defecto al cliente en catálogo y detalle:
 * flores configuradas, follaje natural de temporada (si aplica), envoltorio/base y tarjeta impresa.
 */
export function formatearComposicionCompletaCliente(
  config?: Partial<ConfiguracionPersonalizacionFloral> | null
): string {
  if (!config) return "";
  const txtFlores = formatearDescripcionComposicion(config.composicionReceta);
  const permiteSinReceta = tieneConfiguracionComposicionSinReceta(config);
  if (!txtFlores && !permiteSinReceta) return "";

  const partes: string[] = txtFlores ? [txtFlores] : [];
  if (config.composicionSegunEvento === true) {
    partes.push(TEXTO_COMPOSICION_SEGUN_EVENTO);
  }

  if (config.incluyeFollaje !== false && !txtFlores.toLowerCase().includes("follaje")) {
    partes.push("follaje natural de temporada");
  }

  if (config.tipoEnvoltorio === "papel_envoltorio") {
    partes.push("envoltorio/wrapping papel coreano");
  } else if (config.tipoEnvoltorio === "base") {
    partes.push("Base de madera");
  } else if (config.tipoEnvoltorio === "base_espuma_papel_coreano") {
    partes.push("base con espuma floral y envoltorio de papel coreano");
  } else if (config.tipoEnvoltorio === "base_plastica") {
    partes.push("Base plástica");
  } else if (config.tipoEnvoltorio === "tripode_pedestal_madera") {
    partes.push("Trípode/Pedestal");
  } else if (config.tipoEnvoltorio === "base_ceramica") {
    partes.push("Base cerámica");
  } else if (config.tipoEnvoltorio === "canasta_artesanal") {
    partes.push("Canasta Artesanal");
  } else if (config.tipoEnvoltorio === "estructura_mobiliario") {
    partes.push("Estructura/mobiliario");
  } else if (config.tipoEnvoltorio === "base_cristal") {
    const opciones = Array.isArray(config.coloresBaseDisponibles)
      ? config.coloresBaseDisponibles
      : [];
    if (opciones.length === 1) {
      partes.push(obtenerEtiquetaColorBasePapel(opciones[0]) || "Base de cristal");
    } else {
      partes.push("Base de cristal (Florero Grande de cristal o Base tipo pecera)");
    }
  }

  if (config.incluyeTarjetaCondolencias === true) {
    partes.push('Incluye tarjeta "Nota de Pesar" personalizada.');
  } else {
    const llevaImpresa = config.incluyeTarjetaImpresa !== false;
    const llevaDigital = config.incluyeTarjetaDigital === true;
    if (llevaImpresa && llevaDigital) {
      partes.push("tarjeta dedicatoria impresa y digital");
    } else if (llevaImpresa) {
      partes.push("tarjeta impresa");
    } else if (llevaDigital) {
      partes.push("tarjeta dedicatoria digital");
    }
  }

  if (config.incluyeCintaCondolencias === true && !txtFlores.toLowerCase().includes("cinta")) {
    partes.push("cinta de condolencias");
  } else if (config.incluyeCintaDedicatoria === true && !txtFlores.toLowerCase().includes("cinta")) {
    partes.push("cinta dedicatoria");
  }

  const textoFinal = partes.join(", ");
  if (!txtFlores && textoFinal.length > 0) {
    return textoFinal.charAt(0).toUpperCase() + textoFinal.slice(1);
  }
  return textoFinal;
}

/**
 * Devuelve la composición floral configurada como lista de ítems individuales
 * para mostrarla en "Beneficios / ¿Qué incluye?" o características del producto.
 */
export function obtenerCaracteristicasComposicionCliente(
  config?: Partial<ConfiguracionPersonalizacionFloral> | null
): string[] {
  if (!config) return [];
  const receta = normalizarComposicionReceta(config.composicionReceta);
  const permiteSinReceta = tieneConfiguracionComposicionSinReceta(config);
  if (receta.length === 0 && !permiteSinReceta) return [];

  const items: string[] = [];
  for (const comp of receta) {
    const txt = formatearDescripcionComposicion([comp]);
    if (txt) {
      if (comp.clave === "rosas" && config.habilitada !== false) {
        const maxColoresRosas = Math.max(
          1,
          Math.round(Number(comp.maxColores ?? config.maxColoresRosas ?? 1)) || 1
        );
        const tieneGirasolesEnReceta = receta.some(
          (r) => r.clave === "girasoles" && Number(r.cantidad || 0) > 0
        );
        const permiteComboGirasoles =
          tieneGirasolesEnReceta || config.permiteGirasolesYRosas === true;
        const maxConGirasoles =
          permiteComboGirasoles && maxColoresRosas > 1
            ? maxColoresRosas - 1
            : maxColoresRosas;
        const detalleColorRosas =
          permiteComboGirasoles && maxColoresRosas > 1
            ? `puedes combinar hasta ${maxColoresRosas} colores de rosas (o hasta ${maxConGirasoles} con girasoles)`
            : maxColoresRosas > 1
              ? `puedes combinar hasta ${maxColoresRosas} colores de rosas`
              : "selecciona el color de rosas de tu preferencia";
        items.push(`${txt} (${detalleColorRosas})`);
      } else {
        items.push(txt);
      }
    }
  }
  if (config.composicionSegunEvento === true) {
    items.push(TEXTO_COMPOSICION_SEGUN_EVENTO);
  }
  if (items.length === 0 && !permiteSinReceta) return [];

  const resumenFloresLower = items.join(" ").toLowerCase();

  if (config.incluyeFollaje !== false && !resumenFloresLower.includes("follaje")) {
    items.push("Follaje natural de temporada");
  }

  if (config.tipoEnvoltorio === "papel_envoltorio") {
    items.push("Envoltorio/wrapping papel coreano");
  } else if (config.tipoEnvoltorio === "base") {
    items.push("Base de madera");
  } else if (config.tipoEnvoltorio === "base_espuma_papel_coreano") {
    items.push("Base con espuma floral y envoltorio de papel coreano");
  } else if (config.tipoEnvoltorio === "base_plastica") {
    items.push("Base plástica");
  } else if (config.tipoEnvoltorio === "tripode_pedestal_madera") {
    items.push("Trípode/Pedestal");
  } else if (config.tipoEnvoltorio === "base_ceramica") {
    items.push("Base cerámica");
  } else if (config.tipoEnvoltorio === "canasta_artesanal") {
    items.push("Canasta Artesanal");
  } else if (config.tipoEnvoltorio === "estructura_mobiliario") {
    items.push("Estructura/mobiliario");
  } else if (config.tipoEnvoltorio === "base_cristal") {
    const opciones = Array.isArray(config.coloresBaseDisponibles)
      ? config.coloresBaseDisponibles
      : [];
    if (opciones.length === 1) {
      items.push(obtenerEtiquetaColorBasePapel(opciones[0]) || "Base de cristal");
    } else {
      items.push("Base de cristal (Florero Grande de cristal o Base tipo pecera)");
    }
  }

  if (config.incluyeCintaCondolencias === true && !resumenFloresLower.includes("cinta")) {
    items.push("Cinta de condolencias");
  } else if (config.incluyeCintaDedicatoria === true && !resumenFloresLower.includes("cinta")) {
    items.push("Cinta dedicatoria");
  }

  if (!resumenFloresLower.includes("tarjeta")) {
    if (config.incluyeTarjetaCondolencias === true) {
      items.push('Incluye tarjeta "Nota de Pesar" personalizada.');
    } else {
      if (config.incluyeTarjetaImpresa !== false && config.incluyeTarjetaDigital === true) {
        items.push("Tarjeta dedicatoria impresa");
        items.push("Tarjeta dedicatoria digital");
      } else if (config.incluyeTarjetaImpresa !== false) {
        items.push("Tarjeta impresa");
      } else if (config.incluyeTarjetaDigital === true) {
        items.push("Tarjeta dedicatoria digital");
      }
    }
  }

  return items;
}

/**
 * Combina las características generadas desde la composición floral con los beneficios
 * configurados del producto, evitando duplicados literales o semánticos evidentes.
 */
export function combinarCaracteristicasConBeneficios(
  caracteristicasComposicion: string[],
  beneficiosExistentes: string[]
): string[] {
  const resultado: string[] = [];
  const yaIncluidos = new Set<string>();
  const textoCombinadoComp = caracteristicasComposicion
    .map((c) => c.toLowerCase())
    .join(" ");

  const agregarSiNuevo = (valor: string) => {
    const limpio = String(valor || "").trim();
    if (!limpio) return;
    const clave = limpio.toLowerCase().replace(/[.]+$/g, "").trim();
    if (yaIncluidos.has(clave)) return;
    yaIncluidos.add(clave);
    resultado.push(limpio);
  };

  for (const item of caracteristicasComposicion) {
    agregarSiNuevo(item);
  }

  for (const ben of beneficiosExistentes) {
    const norm = String(ben || "").toLowerCase().trim();
    if (!norm) continue;
    const normSinPunto = norm.replace(/[.]+$/g, "").trim();
    if (
      (textoCombinadoComp.includes("tarjeta") || textoCombinadoComp.includes("nota de pesar")) &&
      ((norm.includes("tarjeta") &&
        (norm.includes("dedicatoria") || norm.includes("impresa") || norm.includes("condol"))) ||
        norm.includes("nota de pesar"))
    ) {
      continue;
    }
    const esBulletSoloFollaje =
      /^(incluye\s+)?follaje(\s+(natural|verde|fresco|variado|de\s+temporada|natural\s+de\s+temporada))?$/.test(
        normSinPunto
      );
    if (textoCombinadoComp.includes("follaje") && esBulletSoloFollaje) {
      continue;
    }
    const esBulletSoloTripode =
      /^(incluye\s+)?(tr[ií]pode|pedestal|tr[ií]pode\s*\/\s*pedestal)(\s+de\s+madera)?$/.test(
        normSinPunto
      );
    if (
      (textoCombinadoComp.includes("trípode/pedestal de madera") ||
        textoCombinadoComp.includes("tripode/pedestal de madera")) &&
      esBulletSoloTripode
    ) {
      continue;
    }
    const esBulletSoloCeramica =
      /^(incluye\s+)?base(\s+de)?\s+cer[aá]mica(\s+decorativa)?$/.test(normSinPunto);
    if (
      (textoCombinadoComp.includes("base cerámica") ||
        textoCombinadoComp.includes("base ceramica")) &&
      esBulletSoloCeramica
    ) {
      continue;
    }
    const esBulletSoloCanasta =
      /^(incluye\s+)?canasta(\s+(artesanal|de\s+mimbre|tejida))?$/.test(normSinPunto);
    if (textoCombinadoComp.includes("canasta artesanal") && esBulletSoloCanasta) {
      continue;
    }
    const esBulletSoloEstructura =
      /^(incluye\s+)?estructura(\s*\/\s*mobiliario|\s+o\s+mobiliario|\s+decorativa)?$/.test(
        normSinPunto
      );
    if (textoCombinadoComp.includes("estructura/mobiliario") && esBulletSoloEstructura) {
      continue;
    }
    if (
      (textoCombinadoComp.includes("cinta dedicatoria") &&
        norm.includes("cinta") &&
        norm.includes("dedicatoria")) ||
      (textoCombinadoComp.includes("cinta de condolencias") &&
        norm.includes("cinta") &&
        (norm.includes("condol") || norm.includes("fúnebre") || norm.includes("funebre")))
    ) {
      continue;
    }
    agregarSiNuevo(ben);
  }

  return resultado;
}

export type OrigenItemIncluidoCatalogo = "HEREDADO" | "CONFIGURACION" | "MANUAL";

export interface ItemIncluidoClasificadoCatalogo {
  texto: string;
  origen: OrigenItemIncluidoCatalogo;
  heredadoDePrincipal: boolean;
  esManual: boolean;
  tooltip: string;
}

/**
 * Construye la lista final de ítems "¿Qué incluye?" con trazabilidad explícita de su origen
 * para la pantalla de Configuración de Productos:
 * - `CONFIGURACION`: generado automáticamente por receta/personalización floral (indicando si además se hereda del producto principal).
 * - `HEREDADO`: beneficio de texto heredado desde el producto principal hacia la variante activa.
 * - `MANUAL`: texto editado manualmente en la variante (o en el producto principal si no tiene variantes).
 */
export function construirItemsIncluidosClasificadosCatalogo(params: {
  caracteristicasComposicion: string[];
  composicionHeredadaDePrincipal: boolean;
  beneficiosMaster: string[];
  beneficiosVarianteCustom: string[];
  beneficiosModoVariante?: string | null;
  tieneVarianteActiva: boolean;
  detalleVariante?: string | null;
}): ItemIncluidoClasificadoCatalogo[] {
  const normalizarLista = (arr: string[]): string[] =>
    (Array.isArray(arr) ? arr : [])
      .map((s) => String(s || "").trim())
      .filter((s) => s.length > 0);

  const compLista = normalizarLista(params.caracteristicasComposicion);
  const masterBen = normalizarLista(params.beneficiosMaster);
  const customBen = normalizarLista(params.beneficiosVarianteCustom);
  const detalleVar = String(params.detalleVariante || "").trim();

  // Resolver exactamente qué beneficios de texto aplican y su origen
  const entradasTexto: Array<{ texto: string; origen: "HEREDADO" | "MANUAL"; heredado: boolean; tooltip: string }> = [];

  if (!params.tieneVarianteActiva) {
    for (const b of masterBen) {
      entradasTexto.push({
        texto: b,
        origen: "MANUAL",
        heredado: false,
        tooltip: "Editado manualmente en los beneficios del producto",
      });
    }
  } else {
    const modoExplicito = String(params.beneficiosModoVariante || "").trim().toLowerCase();
    const modo = modoExplicito || "heredar";

    if (modo === "reemplazar" && customBen.length > 0) {
      for (const b of customBen) {
        entradasTexto.push({
          texto: b,
          origen: "MANUAL",
          heredado: false,
          tooltip: "Editado manualmente en esta variante (reemplaza al producto principal)",
        });
      }
    } else if (modo === "anexar" && customBen.length > 0) {
      for (const b of masterBen) {
        entradasTexto.push({
          texto: b,
          origen: "HEREDADO",
          heredado: true,
          tooltip: "Heredado del producto principal",
        });
      }
      for (const b of customBen) {
        entradasTexto.push({
          texto: b,
          origen: "MANUAL",
          heredado: false,
          tooltip: "Editado manualmente en esta variante (anexado)",
        });
      }
    } else if (customBen.length > 0 && (masterBen.length === 0 || !modoExplicito)) {
      for (const b of masterBen) {
        entradasTexto.push({
          texto: b,
          origen: "HEREDADO",
          heredado: true,
          tooltip: "Heredado del producto principal",
        });
      }
      for (const b of customBen) {
        entradasTexto.push({
          texto: b,
          origen: "MANUAL",
          heredado: false,
          tooltip: "Editado manualmente en esta variante",
        });
      }
    } else {
      for (const b of masterBen) {
        entradasTexto.push({
          texto: b,
          origen: "HEREDADO",
          heredado: true,
          tooltip: "Heredado del producto principal",
        });
      }
    }
  }

  if (detalleVar) {
    entradasTexto.push({
      texto: detalleVar,
      origen: "MANUAL",
      heredado: false,
      tooltip: "Editado manualmente en el detalle de la variante",
    });
  }

  // Usar exactamente el mismo filtro deduplicador semántico que `combinarCaracteristicasConBeneficios`
  const textosAprobados = new Set(
    combinarCaracteristicasConBeneficios(
      compLista,
      entradasTexto.map((e) => e.texto)
    ).map((t) => t.toLowerCase().replace(/[.]+$/g, "").trim())
  );

  const resultado: ItemIncluidoClasificadoCatalogo[] = [];
  const yaIncluidos = new Set<string>();

  const agregar = (item: ItemIncluidoClasificadoCatalogo) => {
    const clave = item.texto.toLowerCase().replace(/[.]+$/g, "").trim();
    if (!clave || yaIncluidos.has(clave) || !textosAprobados.has(clave)) return;
    yaIncluidos.add(clave);
    resultado.push(item);
  };

  for (const txt of compLista) {
    agregar({
      texto: txt,
      origen: "CONFIGURACION",
      heredadoDePrincipal: params.composicionHeredadaDePrincipal,
      esManual: false,
      tooltip: params.composicionHeredadaDePrincipal
        ? "Generado por la configuración del producto principal (heredado por esta variante)"
        : params.tieneVarianteActiva
          ? "Generado automáticamente por la configuración propia de esta variante"
          : "Generado automáticamente por la configuración del producto",
    });
  }

  for (const ent of entradasTexto) {
    agregar({
      texto: ent.texto,
      origen: ent.origen,
      heredadoDePrincipal: ent.heredado,
      esManual: true,
      tooltip: ent.tooltip,
    });
  }

  return resultado;
}

export interface ExtraCatalogoResumen {
  id: string;
  slug?: string;
  nombre: string;
  precio?: number;
  foto?: string;
  esCondolencias?: boolean;
}

export interface ResultadoExtrasConfiguradosCatalogo {
  modo: ModoExtrasProducto;
  heredadoDePrincipal: boolean;
  extras: ExtraCatalogoResumen[];
  etiquetaModo: string;
}

/**
 * Resuelve la lista efectiva de extras/complementos configurados para un producto o variante
 * (respetando exactamente las reglas de `automatico`, `seleccionados` y `ninguno` de la tienda),
 * para visualizarlos en la pantalla de Configuración de Productos (tanto vista admin como cliente).
 */
export function resolverExtrasConfiguradosProductoCatalogo(params: {
  extrasModo?: ModoExtrasProducto | string | null;
  extrasDisponiblesIds?: readonly string[] | null;
  extrasCatalogo: readonly ExtraCatalogoResumen[];
  esProductoCondolencias: boolean;
  heredadoDePrincipal: boolean;
  productoActualId?: string | null;
}): ResultadoExtrasConfiguradosCatalogo {
  const modoNorm = String(params.extrasModo || "automatico").trim().toLowerCase();
  const modo: ModoExtrasProducto =
    modoNorm === "seleccionados" || modoNorm === "ninguno" ? modoNorm : "automatico";

  const catalogoFiltrado = (Array.isArray(params.extrasCatalogo) ? params.extrasCatalogo : []).filter(
    (e) => e && e.id && (!params.productoActualId || e.id !== params.productoActualId)
  );

  if (modo === "ninguno") {
    return {
      modo,
      heredadoDePrincipal: params.heredadoDePrincipal,
      extras: [],
      etiquetaModo: "Sin extras",
    };
  }

  if (modo === "seleccionados") {
    const idsSet = new Set(
      (Array.isArray(params.extrasDisponiblesIds) ? params.extrasDisponiblesIds : [])
        .map((x) => String(x || "").trim())
        .filter(Boolean)
    );
    const extras =
      idsSet.size === 0
        ? []
        : catalogoFiltrado.filter(
            (e) => idsSet.has(e.id) || (Boolean(e.slug) && idsSet.has(String(e.slug)))
          );
    return {
      modo,
      heredadoDePrincipal: params.heredadoDePrincipal,
      extras,
      etiquetaModo: "Seleccionados",
    };
  }

  const extras = params.esProductoCondolencias
    ? catalogoFiltrado.filter((e) => Boolean(e.esCondolencias))
    : catalogoFiltrado.filter((e) => !e.esCondolencias);

  return {
    modo: "automatico",
    heredadoDePrincipal: params.heredadoDePrincipal,
    extras,
    etiquetaModo: "Automático",
  };
}

/** Tipos de base/envoltorio fijos: van incluidos y el cliente no elige color. */
export const TIPOS_ENVOLTORIO_SIN_COLOR: ReadonlySet<TipoEnvoltorioFloral> = new Set<TipoEnvoltorioFloral>([
  "no_aplica",
  "tripode_pedestal_madera",
  "base_ceramica",
  "canasta_artesanal",
  "estructura_mobiliario",
  "base_plastica",
]);

/**
 * Tipo de envoltorio con selección de color para el cliente (base, cristal o papel), o null si
 * el producto no ofrece elegir color. "Base + espuma + papel coreano" se elige como papel.
 */
export function resolverTipoEnvoltorioSeleccionable(config: {
  mostrarColorBase?: boolean | null;
  tipoEnvoltorio?: TipoEnvoltorioFloral | null;
}): TipoEnvoltorioSeleccionado | null {
  const tipo = config.tipoEnvoltorio;
  if (!config.mostrarColorBase || !tipo || TIPOS_ENVOLTORIO_SIN_COLOR.has(tipo)) return null;
  if (tipo === "base") return "base";
  if (tipo === "base_cristal") return "base_cristal";
  return "papel_envoltorio";
}
