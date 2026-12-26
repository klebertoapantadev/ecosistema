/**
 * Precios de temporada por color (San Valentín, Día de las flores amarillas, Día de la Madre…).
 *
 * Una regla dice: «este color, para entregas entre estas fechas, cuesta X% más (o menos)».
 * - Cuenta la FECHA DE ENTREGA (no la de compra).
 * - Con colores mezclados se aplica en proporción: rojo +30% con rojo y blanco → +15%.
 * - El precio final se redondea a $0.50.
 * - Si el cliente pide «los mismos colores de la foto», se usan las etiquetas de color de esa foto
 *   (asignadas a mano o, si no las hay, deducidas del nombre del producto).
 *
 * Módulo puro: lo usan la tienda, el carrito, la validación del servidor y el prompt de Carolina.
 */
import { COLORES_ROSAS_PERSONALIZACION, normalizarClaveColorRosaPersonalizacion } from "./personalizacionFloral";

export interface ReglaPrecioTemporada {
  id: string;
  /** Nombre visible: «San Valentín», «Flores amarillas» */
  nombre: string;
  /** Colores a los que aplica (claves: rojo, amarillo, blanco…) */
  colores: string[];
  /** +30 = sube 30 %; -10 = baja 10 % */
  porcentaje: number;
  /** YYYY-MM-DD (fecha de entrega) */
  fechaInicio: string;
  /** YYYY-MM-DD (incluida) */
  fechaFin: string;
  /** Se repite todos los años en las mismas fechas */
  repetirAnual: boolean;
  /** Slugs de categorías; vacío = todos los productos */
  categorias: string[];
  activa: boolean;
}

export interface OpcionColorTemporada {
  clave: string;
  etiqueta: string;
  colorHex: string;
  bordeHex?: string;
}

/** Colores que se pueden etiquetar en fotos y usar en reglas (los mismos de las rosas). */
export const COLORES_PRECIO_TEMPORADA: readonly OpcionColorTemporada[] = COLORES_ROSAS_PERSONALIZACION.map((c) => ({
  clave: c.clave,
  etiqueta: c.etiqueta,
  colorHex: c.colorHex,
  ...(c.bordeHex ? { bordeHex: c.bordeHex } : {}),
}));

const CLAVES_COLOR = new Set(COLORES_PRECIO_TEMPORADA.map((c) => c.clave));

function textoPlano(valor: unknown): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function etiquetaColorTemporada(clave: string): string {
  return COLORES_PRECIO_TEMPORADA.find((c) => c.clave === clave)?.etiqueta || clave;
}

/**
 * Lleva cualquier color o flor a una clave de color:
 * «Rojo» → rojo · «girasol» → amarillo · «orquidea_lila» → lavanda · «tulipan_amarillo» → amarillo.
 */
export function normalizarColorTemporada(valor: unknown): string {
  let t = textoPlano(valor);
  if (!t) return "";
  if (/^girasol(?:es)?$/.test(t)) return "amarillo";
  t = t.replace(/^(?:orquidea|tulipan|gerbera|lirio|clavel|hortensia)[_\s-]+/, "");
  if (t === "amarilla" || t === "amarillas" || t === "amarillos") return "amarillo";
  if (t === "beige" || t === "crema" || t === "champagne") return "blanco";
  if (t === "lila" || t === "morado" || t === "morada" || t === "purpura") return "lavanda";
  if (t === "roja" || t === "rojas" || t === "rojos") return "rojo";
  if (t === "blanca" || t === "blancas" || t === "blancos") return "blanco";
  if (t === "rosada" || t === "rosadas" || t === "rosados" || t === "rosa") return "rosado";
  const clave = normalizarClaveColorRosaPersonalizacion(t);
  return CLAVES_COLOR.has(clave) ? clave : "";
}

export function normalizarListaColoresTemporada(valores: unknown): string[] {
  const lista = Array.isArray(valores) ? valores : [];
  const salida: string[] = [];
  for (const v of lista) {
    const c = normalizarColorTemporada(v);
    if (c && !salida.includes(c)) salida.push(c);
  }
  return salida;
}

// ---------------------------------------------------------------------------------------------
// Colores de las fotos (automático + manual)
// ---------------------------------------------------------------------------------------------

const PATRONES_COLOR: Array<{ clave: string; re: RegExp }> = [
  { clave: "rojo", re: /\broj[oa]s?\b|\bescarlata\b|\bcarmesi\b/ },
  { clave: "blanco", re: /\bblanc[oa]s?\b|\bmarfil\b/ },
  { clave: "rosado", re: /\brosad[oa]s?\b|\brosa (?:pastel|palo|claro|bebe)\b|\bpalo de rosa\b/ },
  { clave: "fucsia", re: /\bfucsias?\b|\bmagenta\b/ },
  { clave: "amarillo", re: /\bamarill[oa]s?\b|\bgirasol(?:es)?\b/ },
  { clave: "durazno", re: /\bdurazno\b|\bmelocoton\b|\bsalmon\b/ },
  { clave: "naranja", re: /\bnaranjas?\b|\banaranjad[oa]s?\b/ },
  { clave: "lavanda", re: /\blilas?\b|\blavanda\b|\bmorad[oa]s?\b|\bpurpuras?\b/ },
  { clave: "azul", re: /\bazul(?:es)?\b/ },
  { clave: "negro", re: /\bnegr[oa]s?\b/ },
  { clave: "dorado", re: /\bdorad[oa]s?\b/ },
  { clave: "verde", re: /\bverdes?\b/ },
  { clave: "novedad", re: /\bbicolor(?:es)?\b|\barco ?iris\b/ },
  { clave: "tinturado", re: /\btinturad[oa]s?\b/ },
];

const FLORES = "(?:rosas?|flores?|tulipan(?:es)?|orquideas?|lirios?|gerberas?|claveles?|clavel|hortensias?|mini ?rosas?|astromelias?)";

/**
 * Colores deducidos del texto del producto.
 * - En el nombre (del producto o del tamaño) cuenta cualquier color: «24 Rosas Rojas» → rojo.
 * - En la descripción solo cuenta junto a una flor («rosas blancas», «girasoles»), para no
 *   confundir el papel o la caja («papel negro») con las flores.
 */
export function inferirColoresDesdeTexto(p: {
  nombre?: string | null;
  variante?: string | null;
  descripcion?: string | null;
}): string[] {
  const salida: string[] = [];
  const agregar = (c: string) => {
    if (c && !salida.includes(c)) salida.push(c);
  };
  const nombre = textoPlano(`${p.nombre || ""} ${p.variante || ""}`);
  for (const { clave, re } of PATRONES_COLOR) if (re.test(nombre)) agregar(clave);
  if (salida.length) return salida;

  const desc = textoPlano(p.descripcion);
  if (!desc) return salida;
  if (/\bgirasol(?:es)?\b/.test(desc)) agregar("amarillo");
  const reJunto = new RegExp(`${FLORES}(?: de color| color)? ([a-z]+)(?: (?:y|e|,) ([a-z]+))?`, "g");
  for (const m of desc.matchAll(reJunto)) {
    for (const palabra of [m[1], m[2]]) {
      if (!palabra) continue;
      for (const { clave, re } of PATRONES_COLOR) if (re.test(palabra)) agregar(clave);
    }
  }
  return salida;
}

/** Texto de descripción que se usa para deducir colores (el mismo en la tienda y en el servidor). */
export function textoInferenciaColores(descripcion?: string | null, descripcionCorta?: string | null): string {
  return String(descripcion || descripcionCorta || "").trim();
}

/** Etiquetas de color guardadas por foto: { [urlFoto]: ["rojo"] } (lista vacía = sin color de temporada). */
export type ColoresFotosProducto = Record<string, string[]>;

export function normalizarColoresFotos(valor: unknown): ColoresFotosProducto {
  const salida: ColoresFotosProducto = {};
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return salida;
  for (const [url, lista] of Object.entries(valor as Record<string, unknown>)) {
    const u = String(url || "").trim();
    if (!u) continue;
    salida[u] = normalizarListaColoresTemporada(lista);
  }
  return salida;
}

/**
 * Colores de una foto: los asignados a mano si existen; si no, los deducidos del nombre.
 * `automatico` = true cuando nadie los ha revisado todavía.
 */
export function coloresDeFoto(p: {
  url: string | null | undefined;
  coloresFotos?: ColoresFotosProducto | null;
  nombre?: string | null;
  variante?: string | null;
  descripcion?: string | null;
}): { colores: string[]; automatico: boolean } {
  const url = String(p.url || "").trim();
  const manual = url && p.coloresFotos ? p.coloresFotos[url] : undefined;
  if (Array.isArray(manual)) return { colores: manual, automatico: false };
  return {
    colores: inferirColoresDesdeTexto({ nombre: p.nombre, variante: p.variante, descripcion: p.descripcion }),
    automatico: true,
  };
}

/** Selección de flores del cliente (personalización) → colores que cuentan para la temporada. */
export function coloresDeSeleccionFloral(p: {
  mismosColoresFoto?: boolean;
  coloresRosas?: string[] | null;
  modoFlores?: string | null;
  colorOrquidea?: string | null;
  cantidadOrquideas?: number | null;
  coloresFoto: string[];
}): string[] {
  if (p.mismosColoresFoto) return normalizarListaColoresTemporada(p.coloresFoto);
  const elegidos: string[] = [];
  const modo = String(p.modoFlores || "");
  if (modo !== "solo_girasoles" && modo !== "solo_orquideas") elegidos.push(...(p.coloresRosas || []));
  if (modo === "solo_girasoles" || modo === "girasoles_y_rosas") elegidos.push("girasol");
  if (p.colorOrquidea && (modo === "solo_orquideas" || Number(p.cantidadOrquideas || 0) > 0)) {
    elegidos.push(`orquidea_${p.colorOrquidea}`);
  }
  const lista = normalizarListaColoresTemporada(elegidos);
  // Sin colores elegidos (p. ej. el producto no permite elegir): los de la foto
  return lista.length ? lista : normalizarListaColoresTemporada(p.coloresFoto);
}

// ---------------------------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------------------------

function esFecha(f: unknown): f is string {
  return typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f);
}

/** ¿La regla aplica a una entrega en `fecha` (YYYY-MM-DD)? */
export function reglaVigenteEnFecha(r: ReglaPrecioTemporada, fecha: string | null | undefined): boolean {
  if (!r?.activa || !esFecha(fecha) || !esFecha(r.fechaInicio) || !esFecha(r.fechaFin)) return false;
  if (!r.repetirAnual) return fecha >= r.fechaInicio && fecha <= r.fechaFin;
  if (fecha < r.fechaInicio) return false;
  const md = fecha.slice(5);
  const ini = r.fechaInicio.slice(5);
  const fin = r.fechaFin.slice(5);
  return ini <= fin ? md >= ini && md <= fin : md >= ini || md <= fin;
}

function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split("-").map(Number);
  const dt = new Date(Date.UTC(a ?? 2000, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + dias);
  return dt.toISOString().slice(0, 10);
}

/** Próximo periodo (inicio y fin) de la regla que termina en `desde` o después. */
export function proximoPeriodoRegla(
  r: ReglaPrecioTemporada,
  desde: string
): { inicio: string; fin: string } | null {
  if (!r?.activa || !esFecha(desde) || !esFecha(r.fechaInicio) || !esFecha(r.fechaFin)) return null;
  if (!r.repetirAnual) return r.fechaFin >= desde ? { inicio: r.fechaInicio, fin: r.fechaFin } : null;
  const anio = Number(desde.slice(0, 4));
  const cruzaAnio = r.fechaInicio.slice(5) > r.fechaFin.slice(5);
  for (const a of [anio - 1, anio, anio + 1]) {
    const inicio = `${a}-${r.fechaInicio.slice(5)}`;
    const fin = `${cruzaAnio ? a + 1 : a}-${r.fechaFin.slice(5)}`;
    if (inicio < r.fechaInicio) continue; // no antes del primer año configurado
    if (fin >= desde) return { inicio, fin };
  }
  return null;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «8 feb» */
export function fechaCortaTemporada(fecha: string): string {
  const [, m, d] = fecha.split("-").map(Number);
  return `${d} ${MESES[(m || 1) - 1]}`;
}

// ---------------------------------------------------------------------------------------------
// Cálculo del precio
// ---------------------------------------------------------------------------------------------

export interface ResultadoPrecioTemporada {
  aplica: boolean;
  /** Porcentaje efectivo (proporcional a los colores), p. ej. 15 */
  porcentaje: number;
  pvpOriginal: number;
  /** Precio final con IVA, redondeado a $0,50 */
  pvpFinal: number;
  baseImponibleFinal: number;
  /** «San Valentín» (o varias separadas por « · ») */
  etiqueta: string;
  reglasIds: string[];
  /** Colores del arreglo que tienen precio de temporada */
  coloresConTemporada: string[];
  /** Colores que se evaluaron */
  colores: string[];
}

function categoriaCoincide(r: ReglaPrecioTemporada, categorias: string[] | undefined): boolean {
  if (!r.categorias?.length) return true;
  const propias = new Set((categorias || []).map((c) => textoPlano(c)));
  return r.categorias.some((c) => propias.has(textoPlano(c)));
}

/** Regla que aplica a un color en una fecha (la de mayor porcentaje si hay varias). */
export function reglaParaColor(
  color: string,
  fecha: string | null | undefined,
  reglas: readonly ReglaPrecioTemporada[],
  categorias?: string[]
): ReglaPrecioTemporada | null {
  let elegida: ReglaPrecioTemporada | null = null;
  for (const r of reglas || []) {
    if (!reglaVigenteEnFecha(r, fecha)) continue;
    if (!r.colores.includes(color)) continue;
    if (!categoriaCoincide(r, categorias)) continue;
    if (!elegida || r.porcentaje > elegida.porcentaje) elegida = r;
  }
  return elegida;
}

/** Redondeo a $0,50 (mínimo $0,50). */
export function redondearPrecioTemporada(valor: number): number {
  return Math.max(0.5, Math.round(valor * 2) / 2);
}

export function calcularPrecioTemporada(p: {
  pvp: number;
  tarifaIva?: number;
  colores: string[];
  fechaEntrega: string | null | undefined;
  reglas: readonly ReglaPrecioTemporada[];
  categorias?: string[];
}): ResultadoPrecioTemporada {
  const pvp = Math.max(0, Number(Number(p.pvp || 0).toFixed(2)));
  const iva = Math.max(0, Number(p.tarifaIva || 0));
  const colores = normalizarListaColoresTemporada(p.colores);
  const base = (valor: number) => (iva > 0 ? Number((valor / (1 + iva / 100)).toFixed(2)) : valor);
  const sinCambio: ResultadoPrecioTemporada = {
    aplica: false,
    porcentaje: 0,
    pvpOriginal: pvp,
    pvpFinal: pvp,
    baseImponibleFinal: base(pvp),
    etiqueta: "",
    reglasIds: [],
    coloresConTemporada: [],
    colores,
  };
  if (!colores.length || pvp <= 0 || !p.reglas?.length) return sinCambio;

  let suma = 0;
  const reglasUsadas: ReglaPrecioTemporada[] = [];
  const coloresConTemporada: string[] = [];
  for (const c of colores) {
    const r = reglaParaColor(c, p.fechaEntrega, p.reglas, p.categorias);
    if (!r) continue;
    suma += r.porcentaje;
    coloresConTemporada.push(c);
    if (!reglasUsadas.includes(r)) reglasUsadas.push(r);
  }
  const porcentaje = Math.round((suma / colores.length) * 100) / 100;
  if (!porcentaje) return sinCambio;
  const pvpFinal = redondearPrecioTemporada(pvp * (1 + porcentaje / 100));
  return {
    aplica: true,
    porcentaje,
    pvpOriginal: pvp,
    pvpFinal,
    baseImponibleFinal: base(pvpFinal),
    etiqueta: Array.from(new Set(reglasUsadas.map((r) => r.nombre.trim()).filter(Boolean))).join(" · "),
    reglasIds: reglasUsadas.map((r) => r.id),
    coloresConTemporada,
    colores,
  };
}

/**
 * Temporada vigente o próxima (dentro de `dias`) para los colores de un arreglo, para avisar en
 * la ficha del producto: «Precio de temporada San Valentín (+30%) para entregas del 8 al 14 feb».
 */
export function avisoTemporadaParaColores(p: {
  colores: string[];
  reglas: readonly ReglaPrecioTemporada[];
  desde: string;
  dias?: number;
  categorias?: string[];
}): { regla: ReglaPrecioTemporada; inicio: string; fin: string; texto: string } | null {
  const colores = normalizarListaColoresTemporada(p.colores);
  if (!colores.length || !esFecha(p.desde)) return null;
  const limite = sumarDias(p.desde, p.dias ?? 45);
  let mejor: { regla: ReglaPrecioTemporada; inicio: string; fin: string } | null = null;
  for (const r of p.reglas || []) {
    if (!r.activa || !r.colores.some((c) => colores.includes(c)) || !categoriaCoincide(r, p.categorias)) continue;
    const per = proximoPeriodoRegla(r, p.desde);
    if (!per || per.inicio > limite) continue;
    if (!mejor || per.inicio < mejor.inicio) mejor = { regla: r, ...per };
  }
  if (!mejor) return null;
  const { regla, inicio, fin } = mejor;
  const signo = regla.porcentaje > 0 ? "+" : "";
  const coloresTxt = regla.colores
    .filter((c) => colores.includes(c))
    .map((c) => etiquetaColorTemporada(c).split(" /")[0]?.toLowerCase())
    .join(", ");
  return {
    ...mejor,
    texto: `${regla.nombre}: ${coloresTxt} ${signo}${regla.porcentaje}% para entregas del ${fechaCortaTemporada(inicio)} al ${fechaCortaTemporada(fin)}.`,
  };
}

/** Bloque para el prompt de Carolina con las temporadas vigentes y próximas. */
export function describirPreciosTemporadaParaAria(
  reglas: readonly ReglaPrecioTemporada[],
  hoy: string,
  dias = 60
): string {
  if (!esFecha(hoy)) return "";
  const limite = sumarDias(hoy, dias);
  const lineas: string[] = [];
  for (const r of reglas || []) {
    const per = proximoPeriodoRegla(r, hoy);
    if (!per || per.inicio > limite) continue;
    const colores = r.colores.map((c) => etiquetaColorTemporada(c).split(" /")[0]?.toLowerCase()).join(", ");
    const signo = r.porcentaje > 0 ? "+" : "";
    const vigente = per.inicio <= hoy ? " (vigente hoy)" : "";
    const cats = r.categorias.length ? ` (solo ${r.categorias.join(", ")})` : "";
    lineas.push(
      `- ${r.nombre}: flores ${colores} ${signo}${r.porcentaje}% para entregas del ${fechaCortaTemporada(per.inicio)} al ${fechaCortaTemporada(per.fin)}${cats}${vigente}.`
    );
  }
  if (!lineas.length) return "";
  return [
    "[PRECIOS DE TEMPORADA: para ENTREGAS en estas fechas, los arreglos con flores de estos colores cambian de precio.",
    ...lineas,
    "Con colores mezclados se aplica en proporción (rojo +30% con rojo y blanco = +15%). El precio final se redondea a $0.50.",
    "Al cotizar para esas fechas, aplica el ajuste y dilo con naturalidad («por temporada de San Valentín»). Para otras fechas usa el precio normal.]",
  ].join("\n");
}

/**
 * Precio de temporada de una línea del carrito/pedido. Lo usan igual la tienda y el servidor:
 * - Solo arreglos con selección floral (los extras y complementos no cambian de precio).
 * - Colores: los elegidos por el cliente o, con «mismos colores de la foto», los de esa foto.
 */
export function calcularTemporadaLineaPedido(p: {
  pvpSinTemporada: number;
  tarifaIva?: number;
  fechaEntrega: string | null | undefined;
  reglas: readonly ReglaPrecioTemporada[];
  categorias?: string[];
  seleccion?: {
    mismosColoresFoto?: boolean;
    coloresRosas?: string[] | null;
    modoFlores?: string | null;
    colorOrquidea?: string | null;
    cantidadOrquideas?: number | null;
  } | null;
  urlFoto?: string | null;
  coloresFotos?: ColoresFotosProducto | null;
  nombreProducto?: string | null;
  nombreVariante?: string | null;
  descripcion?: string | null;
}): ResultadoPrecioTemporada {
  const pvp = Number(p.pvpSinTemporada || 0);
  if (!p.seleccion || !p.reglas?.length) {
    return calcularPrecioTemporada({ pvp, tarifaIva: p.tarifaIva, colores: [], fechaEntrega: null, reglas: [] });
  }
  const foto = coloresDeFoto({
    url: p.urlFoto,
    coloresFotos: p.coloresFotos,
    nombre: p.nombreProducto,
    variante: p.nombreVariante,
    descripcion: p.descripcion,
  });
  const colores = coloresDeSeleccionFloral({ ...p.seleccion, coloresFoto: foto.colores });
  return calcularPrecioTemporada({
    pvp,
    tarifaIva: p.tarifaIva,
    colores,
    fechaEntrega: p.fechaEntrega,
    reglas: p.reglas,
    categorias: p.categorias,
  });
}
