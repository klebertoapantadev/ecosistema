/**
 * Pedidos de Exequiales (convenio IESS) a partir de los mensajes de WhatsApp de sus coordinadores.
 *
 * Los coordinadores escriben en ráfagas cortas y con abreviaturas:
 *   «Hola Nancy m ayudas con un set de condolencias» · «Para la sala#3 a las 14:00» · «Hombre»
 *   «(+) PALADINES MANUEL ELÍAS» · «Irán preparando dos set… ya les aviso la hora» · «A las 12 los sets»
 *   «FUN. EXTERNA (+) QUIROGA…» · «El otro capilla Esmeraldas» · «L de la Sala #3 a las 8 y los demás a las 9:00»
 *   «Solo un set / L otro ya no / L de sala externa» (cancelación: solo se avisa al equipo)
 *
 * Este módulo es puro (sin base de datos): recibe los mensajes de la ráfaga y los pedidos de
 * Exequiales abiertos, y devuelve qué pedidos crear, cuáles actualizar, qué alertas dejar al
 * equipo y el texto de confirmación para el coordinador.
 */
import { OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES, extraerHoraHhMm } from "./operaciones-taller";

export const PRODUCTO_SET_EXEQUIALES: string = OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES[0];
export const PRODUCTO_CUBRE_COFRE_EXEQUIALES: string = OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES[1];
/** Salas fuera de las 4 del IESS (capillas, sala o funeraria externa): se anota el lugar aparte. */
export const SALA_CAPILLA_OFICINA_EXEQUIALES = "Capilla / Oficina";

export type GeneroFallecidoExequial = "Hombre" | "Mujer";

export interface MensajeCoordinadorExequiales {
  id: string;
  texto: string;
  creadoEn?: string | null;
}

/** Pedido de Exequiales aún no entregado (del chat o creado a mano en el panel). */
export interface OrdenExequialAbierta {
  ordenId: string;
  codigo: string;
  /** YYYY-MM-DD */
  fechaEntrega: string;
  horaEspecifica?: string | null;
  salaServicio?: string | null;
  fallecido?: string | null;
  observaciones?: string | null;
  productoResumen?: string | null;
  creadoEn?: string | null;
  deEsteChat?: boolean;
}

export type CampoPedidoExequial = "fecha" | "hora" | "sala" | "fallecido" | "genero";

export interface PedidoExequialInterpretado {
  /** "nuevo-1", "nuevo-2"… o el id de la orden existente */
  ref: string;
  ordenId: string | null;
  codigo: string | null;
  nuevo: boolean;
  /** YYYY-MM-DD */
  fechaEntrega: string;
  /** HH:MM (hora máxima de entrega) */
  hora: string | null;
  /** "Sala 1".."Sala 4" o "Capilla / Oficina" */
  sala: string | null;
  /** Lugar fuera del IESS: "Capilla Santo Domingo", "Sala externa", "Funeraria externa" */
  lugar: string | null;
  fallecido: string | null;
  genero: GeneroFallecidoExequial | null;
  producto: string;
  /** Campos que cambiaron en esta ráfaga (pedidos existentes) */
  cambios: CampoPedidoExequial[];
  /** Observaciones del pedido (lugar, hombre/mujer, hora por confirmar…) */
  observaciones: string | null;
  /** Mensajes que originaron o cambiaron el pedido */
  mensajeIds: string[];
}

export type TipoAlertaExequiales =
  | "CANCELACION"
  | "CONSULTA_ESTADO"
  | "ADMINISTRATIVO"
  | "SIN_PEDIDO"
  | "TOTAL_NO_CUADRA";

export interface AlertaExequialesWhatsapp {
  tipo: TipoAlertaExequiales;
  /** Texto para la nota interna del chat */
  mensaje: string;
  /** Pedidos relacionados */
  codigos: string[];
}

export interface ResultadoLoteExequiales {
  crear: PedidoExequialInterpretado[];
  actualizar: PedidoExequialInterpretado[];
  alertas: AlertaExequialesWhatsapp[];
  /** Notas informativas sin alerta (recordatorios, «ya llegaron», lista para facturación…) */
  avisos: string[];
  /** Confirmación automática para el coordinador (null si no hubo pedidos nuevos ni cambios) */
  respuesta: string | null;
}

export interface AhoraExequiales {
  /** Fecha de hoy en Ecuador, YYYY-MM-DD */
  fecha: string;
  /** Minutos desde la medianoche en Ecuador (0..1439) */
  minutos: number;
  /** Instante actual (ms); por defecto Date.now() */
  ms?: number;
}

// ---------------------------------------------------------------------------------------------
// Utilidades de texto, fecha y hora
// ---------------------------------------------------------------------------------------------

/** Minúsculas y sin tildes, con la MISMA longitud que el texto original (para recortar nombres). */
function normalizarMismaLongitud(texto: string): string {
  let salida = "";
  for (const ch of texto) {
    const base = ch.normalize("NFD").charAt(0).toLowerCase();
    salida += base.length === ch.length ? base : ch.toLowerCase().slice(0, ch.length);
  }
  return salida;
}

function normalizar(texto: string): string {
  return normalizarMismaLongitud(texto).replace(/\s+/g, " ").trim();
}

export function sumarDiasFechaExequial(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split("-").map((x) => Number(x));
  const dt = new Date(Date.UTC(a ?? 2000, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + dias);
  return dt.toISOString().slice(0, 10);
}

/** Fecha y minutos actuales en Ecuador (UTC-5, sin horario de verano). */
export function ahoraEcuadorExequiales(fecha: Date = new Date()): AhoraExequiales {
  const ec = new Date(fecha.getTime() - 5 * 60 * 60 * 1000);
  return {
    fecha: ec.toISOString().slice(0, 10),
    minutos: ec.getUTCHours() * 60 + ec.getUTCMinutes(),
    ms: fecha.getTime(),
  };
}

function minutosDeHora(hora: string | null | undefined): number | null {
  const hhmm = extraerHoraHhMm(hora || "");
  if (!hhmm) return null;
  const [h, m] = hhmm.split(":").map((x) => Number(x));
  return (h ?? 0) * 60 + (m ?? 0);
}

function formatoHora(h: number, m: number): string {
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** «14:00» → «14:00», «08:30» → «8:30» (como escribe el equipo) */
function horaLegible(hora: string): string {
  return hora.replace(/^0(\d)/, "$1");
}

const NUMEROS: Record<string, number> = {
  un: 1,
  una: 1,
  uno: 1,
  "1": 1,
  otro: 1,
  otra: 1,
  dos: 2,
  "2": 2,
  tres: 3,
  "3": 3,
  cuatro: 4,
  "4": 4,
  cinco: 5,
  "5": 5,
  seis: 6,
  "6": 6,
};

function aNumero(token: string): number | null {
  const n = NUMEROS[token];
  return typeof n === "number" ? n : null;
}

/** Convierte la hora escrita por el coordinador a HH:MM (1-6 sin am/pm = tarde). */
function convertirHora(hTxt: string, mTxt: string | undefined, sufijo: string | undefined): string | null {
  let h = Number(hTxt);
  const m = mTxt ? Number(mTxt) : 0;
  if (!Number.isFinite(h) || !Number.isFinite(m) || m > 59) return null;
  const suf = String(sufijo || "").replace(/[\s.]/g, "");
  if (suf === "pm" && h < 12) h += 12;
  else if (suf === "am" && h === 12) h = 0;
  else if (!suf && h >= 1 && h <= 6) h += 12;
  if (h > 23) return null;
  return formatoHora(h, m);
}

function extraerHora(n: string): string | null {
  if (/\bmedio ?dia\b/.test(n)) return "12:00";
  const conLas = n.match(/\blas\s+(\d{1,2})(?:\s*[:;.h]\s*(\d{2}))?(?:\s*(am|pm|a\.\s?m\.?|p\.\s?m\.?))?(?![\d/])/);
  if (conLas) return convertirHora(conLas[1] ?? "", conLas[2], conLas[3]);
  const suelta = n.match(/(?:^|[^\d/#.])(\d{1,2})\s*[:;]\s*(\d{2})(?:\s*(am|pm))?(?![\d/])/);
  if (suelta) return convertirHora(suelta[1] ?? "", suelta[2], suelta[3]);
  const conSufijo = n.match(/\b(\d{1,2})\s*(am|pm)\b/);
  if (conSufijo) return convertirHora(conSufijo[1] ?? "", undefined, conSufijo[2]);
  return null;
}

interface SalaDetectada {
  sala: string;
  lugar: string | null;
}

function claveSala(s: { sala: string | null; lugar: string | null }): string {
  return `${s.sala || ""}|${normalizar(s.lugar || "")}`;
}

const PALABRAS_CORTE_NOMBRE = new Set([
  "a", "para", "por", "xfa", "x", "fa", "porfa", "favor", "gracias", "ya", "y", "que", "q", "l", "n",
  "m", "t", "le", "lo", "les", "dejas", "dejan", "deja", "dejen", "dejar", "entregas", "entregan",
  "entreguen", "hoy", "manana", "sala", "set", "sets", "es", "son", "hasta", "antes", "desde",
  "con", "sin", "o", "u", "pero", "tambien", "el", "fun", "funeraria",
]);
const CONECTORES_NOMBRE = new Set(["de", "del", "la", "las", "los"]);

function capitalizarLugar(palabras: string[]): string {
  return palabras
    .map((p, i) => {
      const min = p.toLowerCase();
      if (i > 0 && CONECTORES_NOMBRE.has(normalizar(min))) return min;
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(" ");
}

/** Nombre del lugar después de «capilla» (ej. «capilla la concordia a las 12» → «La Concordia»). */
function nombreDespuesDe(original: string, n: string, desde: number): string | null {
  const resto = original.slice(desde);
  const restoN = n.slice(desde);
  const tokens = resto.split(/\s+/).filter(Boolean);
  const tokensN = restoN.split(/\s+/).filter(Boolean);
  const elegidos: string[] = [];
  for (let i = 0; i < tokensN.length && elegidos.length < 5; i += 1) {
    const tokN = tokensN[i] ?? "";
    const tn = tokN.replace(/[.,;:!?¡¿]+$/g, "");
    const to = (tokens[i] ?? tokN).replace(/[.,;:!?¡¿]+$/g, "");
    if (!tn || /[\d#:/()+]/.test(tn)) break;
    if (CONECTORES_NOMBRE.has(tn)) {
      const sig = (tokensN[i + 1] || "").replace(/[.,;:!?¡¿]+$/g, "");
      if (!sig || PALABRAS_CORTE_NOMBRE.has(sig) || CONECTORES_NOMBRE.has(sig) || /[\d#:]/.test(sig)) break;
      elegidos.push(to);
      continue;
    }
    if (PALABRAS_CORTE_NOMBRE.has(tn)) break;
    elegidos.push(to);
    if (/[.,;:!?]$/.test(tokN)) break;
  }
  return elegidos.length ? capitalizarLugar(elegidos) : null;
}

function detectarSalas(original: string, n: string): { salas: SalaDetectada[]; capillaSinNombre: boolean } {
  const encontradas: Array<{ pos: number; sala: SalaDetectada }> = [];
  let capillaSinNombre = false;

  const reNum = /\bs+[a-z]?l+a\s*(?:n[o°º.]*\s*)?#?\s*(\d{1,2})\b/g;
  for (const m of n.matchAll(reNum)) {
    const num = Number(m[1]);
    if (num >= 1 && num <= 12) {
      encontradas.push({ pos: m.index ?? 0, sala: { sala: `Sala ${num}`, lugar: null } });
      const tras = n.slice((m.index ?? 0) + m[0].length);
      const extra = tras.match(/^\s*(?:,|y)\s*(?:la\s+)?#\s*(\d{1,2})\b/);
      if (extra) {
        encontradas.push({
          pos: (m.index ?? 0) + m[0].length + 1,
          sala: { sala: `Sala ${Number(extra[1])}`, lugar: null },
        });
      }
    }
  }

  const reExterna = /\b(sala|fun(?:eraria)?\.?)\s*(?:externa|exterior|de afuera|afuera)\b/g;
  for (const m of n.matchAll(reExterna)) {
    const esFun = String(m[1] || "").startsWith("fun");
    encontradas.push({
      pos: m.index ?? 0,
      sala: { sala: SALA_CAPILLA_OFICINA_EXEQUIALES, lugar: esFun ? "Funeraria externa" : "Sala externa" },
    });
  }

  const reCapilla = /\bcapilla\b(\s+ardiente)?/g;
  for (const m of n.matchAll(reCapilla)) {
    const fin = (m.index ?? 0) + m[0].length;
    const nombre = nombreDespuesDe(original, n, fin);
    const base = m[1] ? "Capilla ardiente" : "Capilla";
    if (nombre) {
      encontradas.push({
        pos: m.index ?? 0,
        sala: { sala: SALA_CAPILLA_OFICINA_EXEQUIALES, lugar: `${base} ${nombre}` },
      });
    } else {
      encontradas.push({
        pos: m.index ?? 0,
        sala: { sala: SALA_CAPILLA_OFICINA_EXEQUIALES, lugar: m[1] ? base : null },
      });
      capillaSinNombre = true;
    }
  }

  encontradas.sort((a, b) => a.pos - b.pos);
  return { salas: encontradas.map((e) => e.sala), capillaSinNombre };
}

/** «(+) PALADINES MANUEL ELÍAS» → «PALADINES MANUEL ELÍAS» */
function extraerFallecido(original: string): string | null {
  const idx = original.search(/\(\s*\+\s*\)/);
  if (idx < 0) return null;
  const tras = original.slice(idx).replace(/^\(\s*\+\s*\)\s*/, "");
  const trasN = normalizarMismaLongitud(tras);
  const corte = trasN.search(/\bs+[a-z]?l+a\b|\bsala\b|\ba\s+las\b|\bpara\b|\bcapilla\b|[\d#]|\bxfa\b|\bgracias\b/);
  const nombre = (corte >= 0 ? tras.slice(0, corte) : tras).replace(/[\s,.;:\-–]+$/g, "").replace(/\s+/g, " ").trim();
  if (nombre.length < 4 || !/[a-záéíóúñ]/i.test(nombre)) return null;
  return nombre;
}

const RE_TRIVIAL_FRASE =
  /^(?:ya\s+(?:t|te|les|le)\s+(?:digo|aviso|confirmo|pregunto|veo|escribo)(?:\s+(?:la|el)\s+hora)?|ya\s+(?:pregunto|aviso|confirmo)|m\s+organizo|me\s+organizo|si\s+tienes|si\s+ahorita|ahorita|ese\s+set(?:\s+gracias)?|ya\s+preparado\s+seria\s+l\s+exit|ya\s+t\s+ayudo(?:\s+x\s+favor)?)$/;

const PALABRAS_CORTESIA = new Set([
  "hola", "holaa", "holaaa", "holis", "buenos", "buenas", "buen", "dia", "dias", "tardes", "noches",
  "nancy", "chicas", "chicos", "estimado", "estimada", "estimadas", "gracias", "muchas", "mil", "xfa",
  "x", "fa", "porfa", "favor", "por", "ok", "oki", "okey", "okis", "okk", "si", "sii", "siii", "siiii",
  "listo", "lista", "ya", "perdon", "disculpa", "exito", "exit", "bien", "dale", "vale", "bueno",
  "de", "acuerdo", "claro", "le", "les", "te", "t", "l", "n", "m", "q", "a", "y", "con", "gusto",
  "saludos", "amiga", "amigas", "linda", "lindas", "mensaje", "reaction", "edit", "hey",
]);

function esTrivial(n: string): boolean {
  const limpio = n.replace(/[^a-z0-9#:;()+\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!limpio) return true;
  if (/^mensaje \((?:reaction|edit|unsupported)\)$/.test(n)) return true;
  if (/el cliente elimino un mensaje/.test(n)) return true;
  if (/^!\[imagen/.test(n)) return true;
  if (RE_TRIVIAL_FRASE.test(limpio)) return true;
  return limpio.split(" ").every((p) => PALABRAS_CORTESIA.has(p) || /^h+o+l+a+$/.test(p) || /^s+i+$/.test(p));
}

interface LineaExequial {
  original: string;
  n: string;
  mensajeId: string;
  trivial: boolean;
  crear: number;
  producto: string;
  /** «solo un set», «Total 3 sets»… */
  total: number | null;
  fecha: "HOY" | "MANANA" | "PASADO" | null;
  hora: string | null;
  /** Hora para «los demás» en «L de la Sala #3 a las 8 y los demás a las 9:00» */
  horaLosDemas: string | null;
  salas: SalaDetectada[];
  capillaSinNombre: boolean;
  /** «los dos sets» → 2; «los sets» → -1 */
  referenciaPlural: number | null;
  fallecido: string | null;
  genero: GeneroFallecidoExequial | null;
  cancelacion: boolean;
  consultaEstado: boolean;
  entregaConfirmada: boolean;
  administrativo: boolean;
  recordatorio: boolean;
  /** Producto nombrado en la línea aunque no se pida con cantidad («solo cubre cofre», «L cubre cofre») */
  productoMencion: "SET" | "CUBRE" | null;
  /** El producto va con artículo («el set», «L cubre cofre»): se refiere a un pedido ya hecho */
  productoConArticulo: boolean;
  /** «otro set», «otra», «otros dos»: siempre es un pedido adicional */
  crearConOtro: boolean;
  /** «es un set completo»: aclara un pedido ya hecho, no pide otro */
  aclaracion: boolean;
}

const RE_SUSTANTIVO =
  "(?:sets?|ser|arreglos?\\s+(?:de\\s+)?condolencias?|cubre\\s*-?\\s*cofres?|cubrecofres?|cubres?)";

const RE_MENCION_CUBRE = /\b(?:cubre\s*-?\s*cofres?|cubrecofres?|cubres?)\b/;
const RE_MENCION_SET = /\b(?:sets?|arreglos?\s+(?:de\s+)?condolencias?)\b/;

/** Familia del producto: el set de condolencias (3 arreglos) o el cubre cofre (1 arreglo). */
function familiaProductoExequial(producto: string | null | undefined): "SET" | "CUBRE" {
  return /cubre/i.test(String(producto || "")) ? "CUBRE" : "SET";
}

/**
 * Una línea con dos pedidos para salas distintas se trata por partes:
 * «Para la sala#2 es un set completo a las 9:00 y para la sala#1 solo cubre cofre».
 * Solo se divide si cada parte trae su sala y además un producto o una hora.
 */
const RE_CORTE_SEGMENTO =
  /\s*(?:,|\by\b)\s*(?=(?:para\s+(?:la\s+)?|(?:el|l)\s+de\s+la\s+|la\s+)?s+[a-z]?l+a\s*(?:n[o°º.]*\s*)?#?\s*\d)/g;

export function dividirSegmentosLineaExequial(linea: string): string[] {
  const nl = normalizarMismaLongitud(linea);
  const partes: string[] = [];
  let desde = 0;
  for (const m of nl.matchAll(RE_CORTE_SEGMENTO)) {
    const ini = m.index ?? 0;
    if (ini === 0) continue;
    partes.push(linea.slice(desde, ini));
    desde = ini + m[0].length;
  }
  if (!partes.length) return [linea];
  partes.push(linea.slice(desde));
  const validas = partes.every((parte) => {
    const n = normalizar(parte);
    const conSala = detectarSalas(parte, normalizarMismaLongitud(parte)).salas.length > 0;
    const conAlgo = RE_MENCION_CUBRE.test(n) || RE_MENCION_SET.test(n) || extraerHora(n) != null;
    return conSala && conAlgo;
  });
  return validas ? partes.map((p) => p.trim()).filter(Boolean) : [linea];
}

function analizarLinea(original: string, mensajeId: string): LineaExequial {
  const n = normalizar(original);
  const base: LineaExequial = {
    original: original.trim(),
    n,
    mensajeId,
    trivial: false,
    crear: 0,
    producto: PRODUCTO_SET_EXEQUIALES,
    total: null,
    fecha: null,
    hora: null,
    horaLosDemas: null,
    salas: [],
    capillaSinNombre: false,
    referenciaPlural: null,
    fallecido: null,
    genero: null,
    cancelacion: false,
    consultaEstado: false,
    entregaConfirmada: false,
    administrativo: false,
    recordatorio: false,
    productoMencion: null,
    productoConArticulo: false,
    crearConOtro: false,
    aclaracion: false,
  };
  if (esTrivial(n)) return { ...base, trivial: true };

  base.administrativo =
    /factur|informe|reporte|\bfotos?\b|precio|cuanto\s+(?:cuesta|vale|es|seria)|frutas?|peluche|\bvino\b|pedestal|\bbases\b|\bpagos?\b|transferencia|\bcobr|nombres\s+de|\bruc\b|cedula|correo/.test(
      n
    );

  base.cancelacion =
    /\bya\s+no\b|\bcancel|\banul|\bsuspend|\bno\s+(?:lo|los|la|las)\s+(?:hagan|preparen|envien|manden|bajen)\b|\b(?:solo|solamente)\s+(?:un|uno|una|1|dos|2)\b/.test(
      n
    );

  base.recordatorio = /\bno\s+(?:te|se)\s+olvid/.test(n) && !/olvid\w*\s+de\s+las\s+flores/.test(n);

  base.consultaEstado =
    /\bq(?:ue)?\s+pas[oa]\b|\bconfirm(?:en|e|ar)\b|\bconfirma\b(?!\s*me)|\bestamos\s+esperando\b|\bolvid\w*\s+de\s+las\s+flores\b|^(?:y\s+)?las\s+flores(?:\s+(?:nancy|xfa|x fa|porfa|por favor|chicas))?$|\bayud(?:ame|enme|en)\s+con\s+los\s+sets\b|\bpueden?\s+bajar\b|\bestan\s+bajando\b|\bcuanto\s+(?:falta|demora|se demora)/.test(
      n
    );

  base.entregaConfirmada = /\bya\s+llegaron\b|\bya\s+(?:las\s+|los\s+)?recib/.test(n);

  // Fecha
  if (/\bpasado\s+manana\b/.test(n)) base.fecha = "PASADO";
  else if (/\bmanana\b/.test(n) && !/\b(?:de|en|por)\s+la\s+manana\b/.test(n)) base.fecha = "MANANA";
  else if (/\bhoy\b/.test(n)) base.fecha = "HOY";

  // Total («Total 3 sets», «Serían dos para mañana a las 8»)
  const mTotal =
    n.match(/\btotal\s*(?:de\s*)?(\d|un|uno|dos|tres|cuatro|cinco|seis)\b/) ||
    n.match(/\bser[ia]+n\s+(\d|dos|tres|cuatro|cinco|seis)\b/);
  if (mTotal) base.total = aNumero(mTotal[1] ?? "");

  // Pedido nuevo: «un set», «otro set», «dos sets», «otro ser» (sin artículo delante)
  if (base.total == null && !base.cancelacion) {
    const reCrear = new RegExp(
      `(^|\\s)(otros?\\s+(?:dos|2|tres|3)|un|una|uno|1|otro|otra|dos|2|tres|3|cuatro|4|cinco|5)\\s+(${RE_SUSTANTIVO})(?![a-z])`,
      "g"
    );
    for (const m of n.matchAll(reCrear)) {
      const prefijo = m[1] ?? "";
      const cantidadTxt = m[2] ?? "";
      const sustantivo = m[3] ?? "";
      const antes = n.slice(0, (m.index ?? 0) + prefijo.length).trim().split(" ").pop() || "";
      if (/^(?:los|las|esos|esas|estos|estas|ese|este|el|del|l|de|al)$/.test(antes)) continue;
      if (sustantivo === "ser" && !/^(?:otro|un|1)$/.test(cantidadTxt)) continue;
      const cant =
        cantidadTxt.startsWith("otro") && cantidadTxt.includes(" ")
          ? aNumero(cantidadTxt.split(" ")[1] ?? "")
          : aNumero(cantidadTxt);
      if (cant) base.crear += cant;
      if (/^otr/.test(cantidadTxt)) base.crearConOtro = true;
      if (/cubre/.test(sustantivo)) base.producto = PRODUCTO_CUBRE_COFRE_EXEQUIALES;
    }
  }

  // Producto nombrado sin cantidad («solo cubre cofre», «L cubre cofre a las 10», «el set»)
  const mCubre = RE_MENCION_CUBRE.exec(n);
  const mSet = RE_MENCION_SET.exec(n);
  const mencion = mCubre ?? mSet;
  if (mencion) {
    base.productoMencion = mCubre ? "CUBRE" : "SET";
    if (mCubre && !base.crear) base.producto = PRODUCTO_CUBRE_COFRE_EXEQUIALES;
    const antes = n.slice(0, mencion.index ?? 0).trim().split(" ").pop() || "";
    base.productoConArticulo = /^(?:el|l|del|al|los|las|ese|este|esos|estos)$/.test(antes);
  }
  base.aclaracion = /\bes\s+(?:un|una|el|la)\b|\bcompleto\b/.test(n);

  // «los dos sets» / «los sets»
  const mRef = n.match(/\b(?:los|las|esos|estos)\s+(dos|tres|cuatro|2|3|4)\s+(?:sets?|arreglos?)\b/);
  if (mRef) base.referenciaPlural = aNumero(mRef[1] ?? "");
  else if (/\b(?:los|esos|estos)\s+sets?\b/.test(n)) base.referenciaPlural = -1;

  // Hora (con «y los demás a las …»)
  const partes = n.split(/\b(?:y\s+)?(?:los|las)\s+(?:demas|otros|otras)\b|\by\s+el\s+resto\b/);
  base.hora = extraerHora(partes[0] ?? "");
  if (partes.length > 1) {
    base.horaLosDemas = extraerHora(partes.slice(1).join(" "));
    if (!base.hora && base.horaLosDemas) {
      base.hora = base.horaLosDemas;
      base.horaLosDemas = null;
    }
  }

  const salas = detectarSalas(original, normalizarMismaLongitud(original));
  base.salas = salas.salas;
  base.capillaSinNombre = salas.capillaSinNombre;
  base.fallecido = extraerFallecido(original);

  const mGenero =
    n.match(/^(?:es\s+|para\s+(?:un\s+|una\s+)?)?(hombre|mujer|caballero|dama|senor|senora|varon)\.?$/) ||
    n.match(/\bpara\s+(?:un\s+|una\s+)?(hombre|mujer|caballero|dama|senor|senora|varon)\b/);
  if (mGenero) base.genero = /mujer|dama|senora/.test(mGenero[1] ?? "") ? "Mujer" : "Hombre";

  return base;
}

/** Línea que solo trae el nombre de una capilla dicha antes («Capilla» → «Lucha de los pobres»). */
function esNombreDeLugar(l: LineaExequial): boolean {
  if (l.trivial || l.crear || l.hora || l.salas.length || l.fallecido || l.genero || l.total != null) return false;
  if (l.cancelacion || l.consultaEstado || l.administrativo || l.recordatorio || l.entregaConfirmada) return false;
  if (/[\d#:?¿!¡]/.test(l.n)) return false;
  if (!/^[A-ZÁÉÍÓÚÑ]/.test(l.original)) return false;
  const palabras = l.n.split(" ");
  if (palabras.length > 5) return false;
  const NO_NOMBRE =
    /^(?:es|son|para|mi|me|te|le|lo|les|q|que|si|no|ya|pero|porque|xq|tu|su|un|una|con|por|set|sets|flores|hora|gracias|favor|xfa|ayuda\w*|prepar\w*|total|nancy|baj\w*|confirm\w*|ok|oki|listo|bien|aqui|ahi|alli|ahora|ahorita|hoy|manana|tambien|solo|otro|otra|ese|esa|esto|eso)$/;
  return !palabras.some((p) => NO_NOMBRE.test(p));
}

// ---------------------------------------------------------------------------------------------
// Observaciones del pedido
// ---------------------------------------------------------------------------------------------

const RE_OBS_AUTOMATICA = /^(?:lugar:|para hombre$|para mujer$|hora por confirmar$|sala por confirmar$)/i;

export function leerObservacionesExequial(obs: string | null | undefined): {
  lugar: string | null;
  genero: GeneroFallecidoExequial | null;
  otras: string[];
} {
  const partes = String(obs || "")
    .split(/\s*·\s*|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  let lugar: string | null = null;
  let genero: GeneroFallecidoExequial | null = null;
  const otras: string[] = [];
  for (const p of partes) {
    const mLugar = p.match(/^lugar:\s*(.+)$/i);
    if (mLugar) lugar = String(mLugar[1] ?? "").trim() || null;
    else if (/^para hombre$/i.test(p)) genero = "Hombre";
    else if (/^para mujer$/i.test(p)) genero = "Mujer";
    else if (!RE_OBS_AUTOMATICA.test(p)) otras.push(p);
  }
  return { lugar, genero, otras };
}

export function componerObservacionesExequial(p: {
  lugar: string | null;
  genero: GeneroFallecidoExequial | null;
  hora: string | null;
  sala: string | null;
  otras?: string[];
}): string | null {
  const partes: string[] = [];
  if (p.lugar) partes.push(`Lugar: ${p.lugar}`);
  if (p.genero) partes.push(`Para ${p.genero.toLowerCase()}`);
  if (!p.sala) partes.push("Sala por confirmar");
  if (!p.hora) partes.push("Hora por confirmar");
  for (const o of p.otras || []) if (o && !partes.includes(o)) partes.push(o);
  return partes.length ? partes.join(" · ") : null;
}

// ---------------------------------------------------------------------------------------------
// Interpretación de la ráfaga
// ---------------------------------------------------------------------------------------------

interface PedidoTrabajo extends PedidoExequialInterpretado {
  creadoEnMs: number;
  /** Pedido hecho en este chat (o en esta misma ráfaga) */
  deEsteChat: boolean;
  fechaExplicita: boolean;
  otrasObs: string[];
  horaAntes: string | null;
  original: {
    fecha: string;
    hora: string | null;
    sala: string | null;
    lugar: string | null;
    fallecido: string | null;
    genero: GeneroFallecidoExequial | null;
  };
}

function esFallecidoPendiente(nombre: string | null | undefined): boolean {
  const t = String(nombre || "").trim();
  return !t || /^por confirmar/i.test(t);
}

function desdeOrdenAbierta(o: OrdenExequialAbierta, ahora: AhoraExequiales, ahoraMs: number): PedidoTrabajo {
  const obs = leerObservacionesExequial(o.observaciones);
  const hora = extraerHoraHhMm(o.horaEspecifica || "") || null;
  const sala = String(o.salaServicio || "").trim() || null;
  const fallecido = esFallecidoPendiente(o.fallecido) ? null : String(o.fallecido).trim();
  const creado = Date.parse(String(o.creadoEn || "")) || 0;
  return {
    ref: o.ordenId,
    ordenId: o.ordenId,
    codigo: o.codigo,
    nuevo: false,
    fechaEntrega: o.fechaEntrega,
    hora,
    sala,
    lugar: obs.lugar,
    fallecido,
    genero: obs.genero,
    producto: String(o.productoResumen || "").trim() || PRODUCTO_SET_EXEQUIALES,
    cambios: [],
    observaciones: o.observaciones ?? null,
    mensajeIds: [],
    creadoEnMs: creado,
    deEsteChat: Boolean(o.deEsteChat),
    // Pedido de hoy recién creado sin hora: su fecha se puso por defecto y puede pasar a mañana
    fechaExplicita: !(hora == null && o.fechaEntrega === ahora.fecha && ahoraMs - creado < 60 * 60 * 1000),
    otrasObs: obs.otras,
    horaAntes: hora,
    original: { fecha: o.fechaEntrega, hora, sala, lugar: obs.lugar, fallecido, genero: obs.genero },
  };
}

/** Pedido que ya pasó su hora hace más de 2 horas (entregado aunque nadie lo marcó). */
function yaPasoSuHora(o: OrdenExequialAbierta, ahora: AhoraExequiales): boolean {
  if (o.fechaEntrega < ahora.fecha) return true;
  if (o.fechaEntrega > ahora.fecha) return false;
  const min = minutosDeHora(o.horaEspecifica);
  return min != null && min + 120 < ahora.minutos;
}

function fechaPorDefecto(hora: string | null, ahora: AhoraExequiales): string {
  const min = minutosDeHora(hora);
  if (min != null) {
    return min < ahora.minutos - 120 ? sumarDiasFechaExequial(ahora.fecha, 1) : ahora.fecha;
  }
  return ahora.minutos >= 18 * 60 ? sumarDiasFechaExequial(ahora.fecha, 1) : ahora.fecha;
}

function fechaDeLinea(f: LineaExequial["fecha"], ahora: AhoraExequiales): string | null {
  if (f === "HOY") return ahora.fecha;
  if (f === "MANANA") return sumarDiasFechaExequial(ahora.fecha, 1);
  if (f === "PASADO") return sumarDiasFechaExequial(ahora.fecha, 2);
  return null;
}

export function diaLegibleExequial(fecha: string, hoy: string): string {
  if (fecha === hoy) return "hoy";
  if (fecha === sumarDiasFechaExequial(hoy, 1)) return "mañana";
  const [, m, d] = fecha.split("-");
  return `el ${Number(d)}/${Number(m)}`;
}

/** «Sala 3», «Capilla Santo Domingo», «sala externa», «capilla» */
export function etiquetaLugarExequial(p: { sala: string | null; lugar: string | null }): string | null {
  if (p.lugar) return /^(?:sala|funeraria) externa$/i.test(p.lugar) ? p.lugar.toLowerCase() : p.lugar;
  if (!p.sala) return null;
  if (p.sala === SALA_CAPILLA_OFICINA_EXEQUIALES) return "capilla";
  return p.sala;
}

/** Línea corta del pedido para notas y confirmaciones: «Sala 3, hoy a las 14:00, (+) NOMBRE» */
export function describirPedidoExequial(
  p: Pick<PedidoExequialInterpretado, "sala" | "lugar" | "fechaEntrega" | "hora" | "fallecido" | "genero"> & {
    producto?: string | null;
  },
  hoy: string,
  opciones?: { conFallecido?: boolean; conGenero?: boolean; conProducto?: boolean }
): string {
  const partes: string[] = [];
  // El cubre cofre se nombra siempre (el set es lo normal); con conProducto se nombra también el set
  if (p.producto && (opciones?.conProducto || familiaProductoExequial(p.producto) === "CUBRE")) {
    partes.push(nombreProducto(p.producto, 1));
  }
  partes.push(etiquetaLugarExequial(p) || "sala por confirmar");
  partes.push(`${diaLegibleExequial(p.fechaEntrega, hoy)}${p.hora ? ` a las ${horaLegible(p.hora)}` : ""}`);
  if (opciones?.conFallecido !== false && p.fallecido) partes.push(`(+) ${p.fallecido}`);
  if (opciones?.conGenero !== false && p.genero) partes.push(`para ${p.genero.toLowerCase()}`);
  return partes.join(", ");
}

function marcarCambio(p: PedidoTrabajo, campo: CampoPedidoExequial, mensajeId: string) {
  if (!p.cambios.includes(campo)) p.cambios.push(campo);
  if (mensajeId && !p.mensajeIds.includes(mensajeId)) p.mensajeIds.push(mensajeId);
}

export function interpretarLoteExequialesWhatsapp(params: {
  mensajes: MensajeCoordinadorExequiales[];
  ordenesAbiertas: OrdenExequialAbierta[];
  ahora: AhoraExequiales;
  /** Nombre corto para saludar en la confirmación («Cris») */
  saludo?: string | null;
}): ResultadoLoteExequiales {
  const { ahora } = params;
  const ahoraMs = typeof ahora.ms === "number" ? ahora.ms : Date.now();
  const avisos: string[] = [];
  const alertas: AlertaExequialesWhatsapp[] = [];

  const abiertas: PedidoTrabajo[] = params.ordenesAbiertas
    .filter((o) => o && o.ordenId && !yaPasoSuHora(o, ahora))
    .map((o) => desdeOrdenAbierta(o, ahora, ahoraMs))
    .sort((a, b) => a.creadoEnMs - b.creadoEnMs);
  const nuevos: PedidoTrabajo[] = [];
  let contadorNuevo = 0;

  // Líneas de la ráfaga (una lista de fallecidos con fechas es para facturación, no un pedido)
  const lineas: LineaExequial[] = [];
  for (const msg of params.mensajes) {
    const texto = String(msg.texto || "").trim();
    if (!texto) continue;
    const cantidadMas = (texto.match(/\(\s*\+\s*\)/g) || []).length;
    if (cantidadMas >= 2 || (cantidadMas >= 1 && /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(texto))) {
      avisos.push(`Lista de fallecidos con fechas (facturación/informe): «${texto.replace(/\s*\n\s*/g, " · ")}»`);
      continue;
    }
    for (const linea of texto.split(/\n+/)) {
      if (!linea.trim()) continue;
      for (const segmento of dividirSegmentosLineaExequial(linea)) lineas.push(analizarLinea(segmento, msg.id));
    }
  }

  const hayCancelacion = lineas.some((l) => l.cancelacion);
  const lineasCancelacion: LineaExequial[] = [];
  const lineasAdministrativas: LineaExequial[] = [];
  const lineasSinPedido: string[] = [];
  let consultaEstado = false;
  let lineaConsultaEstado: string | null = null;

  const todos = (): PedidoTrabajo[] => [...abiertas, ...nuevos];
  /**
   * Pedidos a los que les falta un dato: el grupo del pedido más reciente que lo necesita
   * (los pedidos de una misma solicitud se crean juntos), en orden de creación.
   */
  const grupoQueNecesita = (falta: (p: PedidoTrabajo) => boolean): PedidoTrabajo[] => {
    const lista = todos().filter(falta);
    if (!lista.length) return [];
    const ultimo = lista[lista.length - 1] as PedidoTrabajo;
    return lista.filter((p) => ultimo.creadoEnMs - p.creadoEnMs <= 10 * 60 * 1000);
  };
  const buscarPorSala = (s: SalaDetectada): PedidoTrabajo | null => {
    const clave = claveSala(s);
    const coincide = todos().filter((p) => claveSala({ sala: p.sala, lugar: p.lugar }) === clave);
    if (coincide.length) return coincide[coincide.length - 1] ?? null;
    // «capilla» sin nombre coincide con la única capilla abierta
    if (s.sala === SALA_CAPILLA_OFICINA_EXEQUIALES && !s.lugar) {
      const capillas = todos().filter((p) => p.sala === SALA_CAPILLA_OFICINA_EXEQUIALES);
      if (capillas.length === 1) return capillas[0] ?? null;
    }
    return null;
  };

  /**
   * «un set para la sala#2» cuando ya hay un pedido de esa sala, ese producto y esa fecha hecho en
   * este chat: es el mismo pedido (aclaración), salvo que diga «otro» o pida otra hora sin aclarar.
   */
  const mismoPedidoYaHecho = (l: LineaExequial, s: SalaDetectada, fechaL: string | null): PedidoTrabajo | null => {
    if (l.crear !== 1 || l.crearConOtro) return null;
    const clave = claveSala(s);
    const candidatos = abiertas.filter(
      (o) =>
        claveSala({ sala: o.sala, lugar: o.lugar }) === clave &&
        familiaProductoExequial(o.producto) === familiaProductoExequial(l.producto) &&
        (fechaL ? o.fechaEntrega === fechaL : o.fechaEntrega >= ahora.fecha) &&
        (o.deEsteChat || ahoraMs - o.creadoEnMs < 3 * 60 * 60 * 1000)
    );
    const o = candidatos[candidatos.length - 1];
    if (!o) return null;
    if (!l.hora || !o.hora || o.hora === l.hora || l.aclaracion) return o;
    return null;
  };

  /** Pedidos abiertos del producto nombrado («L cubre cofre a las 10»), del más antiguo al más reciente. */
  const pedidosDelProducto = (familia: "SET" | "CUBRE"): PedidoTrabajo[] =>
    todos().filter((p) => familiaProductoExequial(p.producto) === familia && p.fechaEntrega >= ahora.fecha);

  const asignarSala = (p: PedidoTrabajo, s: SalaDetectada, mensajeId: string) => {
    if (p.sala === s.sala && normalizar(p.lugar || "") === normalizar(s.lugar || "")) return;
    p.sala = s.sala;
    p.lugar = s.lugar;
    marcarCambio(p, "sala", mensajeId);
  };

  const asignarHora = (p: PedidoTrabajo, hora: string, mensajeId: string) => {
    if (p.hora === hora) return;
    p.hora = hora;
    marcarCambio(p, "hora", mensajeId);
    // Pedido de hoy sin fecha dicha y con una hora ya pasada → es para mañana («a las 8» dicho de noche)
    const min = minutosDeHora(hora);
    const recienCreado = p.nuevo || (p.horaAntes == null && ahoraMs - p.creadoEnMs < 60 * 60 * 1000);
    if (
      min != null &&
      p.fechaEntrega === ahora.fecha &&
      !p.fechaExplicita &&
      recienCreado &&
      min < ahora.minutos - 120
    ) {
      p.fechaEntrega = sumarDiasFechaExequial(ahora.fecha, 1);
      marcarCambio(p, "fecha", mensajeId);
    }
  };

  // «Capilla» en el mensaje anterior y el nombre llega en el siguiente («Lucha de los pobres»)
  let pendienteNombreCapilla: PedidoTrabajo | null =
    [...abiertas]
      .reverse()
      .find(
        (p) =>
          p.sala === SALA_CAPILLA_OFICINA_EXEQUIALES && !p.lugar && ahoraMs - p.creadoEnMs < 30 * 60 * 1000
      ) ?? null;
  /** Último pedido nombrado en esta ráfaga (por sala o recién pedido) */
  let ultimoReferido: PedidoTrabajo | null = null;

  for (const l of lineas) {
    if (pendienteNombreCapilla && !l.trivial && esNombreDeLugar(l)) {
      const lugar = `Capilla ${capitalizarLugar(l.original.split(/\s+/).filter(Boolean))}`;
      const p: PedidoTrabajo = pendienteNombreCapilla;
      pendienteNombreCapilla = null;
      p.sala = SALA_CAPILLA_OFICINA_EXEQUIALES;
      p.lugar = lugar;
      marcarCambio(p, "sala", l.mensajeId);
      continue;
    }
    if (l.trivial) continue;
    pendienteNombreCapilla = null;

    if (l.administrativo) {
      lineasAdministrativas.push(l);
      continue;
    }
    if (l.cancelacion) {
      lineasCancelacion.push(l);
      continue;
    }

    const fechaL = fechaDeLinea(l.fecha, ahora);

    // 1) Pedido(s) nuevo(s)
    if (l.crear > 0) {
      const fecha = fechaL ?? fechaPorDefecto(l.hora, ahora);
      const creadosLinea: PedidoTrabajo[] = [];
      const salaUnica = l.crear === 1 ? l.salas[0] : undefined;
      const yaHecho = salaUnica ? mismoPedidoYaHecho(l, salaUnica, fechaL) : null;
      if (yaHecho) {
        avisos.push(
          `Ya existía ${yaHecho.codigo || "un pedido"} para ${describirPedidoExequial(yaHecho, ahora.fecha)}; no se duplicó.`
        );
        if (fechaL && yaHecho.fechaEntrega !== fechaL) {
          yaHecho.fechaEntrega = fechaL;
          marcarCambio(yaHecho, "fecha", l.mensajeId);
        }
        if (l.hora) asignarHora(yaHecho, l.hora, l.mensajeId);
        if (l.fallecido && yaHecho.fallecido !== l.fallecido) {
          yaHecho.fallecido = l.fallecido;
          marcarCambio(yaHecho, "fallecido", l.mensajeId);
        }
        if (l.genero && yaHecho.genero !== l.genero) {
          yaHecho.genero = l.genero;
          marcarCambio(yaHecho, "genero", l.mensajeId);
        }
        ultimoReferido = yaHecho;
        continue;
      }
      for (let i = 0; i < l.crear; i += 1) {
        const sala = l.salas[i] ?? null;
        // Mismo pedido ya registrado hace poco (p. ej. creado a mano desde el panel): no duplicar
        const existente =
          sala && l.hora
            ? abiertas.find(
                (o) =>
                  o.fechaEntrega === fecha &&
                  o.hora === l.hora &&
                  claveSala({ sala: o.sala, lugar: o.lugar }) === claveSala(sala) &&
                  ahoraMs - o.creadoEnMs < 20 * 60 * 1000
              )
            : undefined;
        if (existente) {
          avisos.push(
            `Ya existía ${existente.codigo || "un pedido"} para ${describirPedidoExequial(existente, ahora.fecha)}; no se duplicó.`
          );
          if (l.fallecido && !existente.fallecido && l.crear === 1) {
            existente.fallecido = l.fallecido;
            marcarCambio(existente, "fallecido", l.mensajeId);
          }
          ultimoReferido = existente;
          continue;
        }
        contadorNuevo += 1;
        const nuevo: PedidoTrabajo = {
          ref: `nuevo-${contadorNuevo}`,
          ordenId: null,
          codigo: null,
          nuevo: true,
          fechaEntrega: fecha,
          hora: l.hora,
          sala: sala?.sala ?? null,
          lugar: sala?.lugar ?? null,
          fallecido: l.crear === 1 ? l.fallecido : null,
          genero: l.crear === 1 ? l.genero : null,
          producto: l.producto,
          cambios: [],
          observaciones: null,
          mensajeIds: [l.mensajeId],
          creadoEnMs: ahoraMs + contadorNuevo,
          deEsteChat: true,
          fechaExplicita: Boolean(fechaL),
          otrasObs: [],
          horaAntes: null,
          original: { fecha, hora: null, sala: null, lugar: null, fallecido: null, genero: null },
        };
        nuevos.push(nuevo);
        creadosLinea.push(nuevo);
      }
      if (creadosLinea.length) ultimoReferido = creadosLinea[creadosLinea.length - 1] ?? null;
      if (l.capillaSinNombre && creadosLinea.length) {
        const conCapilla = creadosLinea.filter((p) => p.sala === SALA_CAPILLA_OFICINA_EXEQUIALES && !p.lugar);
        pendienteNombreCapilla = conCapilla[conCapilla.length - 1] ?? null;
      }
      continue;
    }

    // 2) Total de sets («Total 3 sets», «Serían dos para mañana a las 8»)
    if (l.total != null) {
      const ref = nuevos[nuevos.length - 1] ?? abiertas[abiertas.length - 1] ?? null;
      const fecha = fechaL ?? ref?.fechaEntrega ?? fechaPorDefecto(l.hora, ahora);
      const delDia = todos().filter((p) => p.fechaEntrega === fecha);
      if (l.hora) {
        for (const p of delDia.filter((x) => !x.hora)) asignarHora(p, l.hora, l.mensajeId);
      }
      if (l.total !== delDia.length) {
        alertas.push({
          tipo: "TOTAL_NO_CUADRA",
          mensaje: `El coordinador indica un total de ${l.total} set(s) para ${diaLegibleExequial(fecha, ahora.fecha)} («${l.original}»), pero hay ${delDia.length} pedido(s) abiertos para esa fecha. Revise si falta crear o anular alguno.`,
          codigos: delDia.map((p) => p.codigo).filter((c): c is string => Boolean(c)),
        });
      }
      continue;
    }

    if (hayCancelacion) {
      // En una ráfaga con cancelación, las salas mencionadas son referencias para el aviso
      if (l.salas.length || l.hora || l.fallecido) lineasCancelacion.push(l);
      continue;
    }

    // 2b) Producto y sala sin cantidad para una sala que no tiene pedido: es un pedido nuevo
    //     («para la sala#1 solo cubre cofre»). No aplica a recordatorios, consultas ni «el set».
    if (
      l.productoMencion &&
      !l.productoConArticulo &&
      l.salas.length === 1 &&
      !l.recordatorio &&
      !l.consultaEstado &&
      !l.referenciaPlural
    ) {
      const s = l.salas[0] as SalaDetectada;
      if (!buscarPorSala(s) && !grupoQueNecesita((p) => !p.sala).length) {
        const fecha = fechaL ?? fechaPorDefecto(l.hora, ahora);
        contadorNuevo += 1;
        const nuevo: PedidoTrabajo = {
          ref: `nuevo-${contadorNuevo}`,
          ordenId: null,
          codigo: null,
          nuevo: true,
          fechaEntrega: fecha,
          hora: l.hora,
          sala: s.sala,
          lugar: s.lugar,
          fallecido: l.fallecido,
          genero: l.genero,
          producto: l.productoMencion === "CUBRE" ? PRODUCTO_CUBRE_COFRE_EXEQUIALES : PRODUCTO_SET_EXEQUIALES,
          cambios: [],
          observaciones: null,
          mensajeIds: [l.mensajeId],
          creadoEnMs: ahoraMs + contadorNuevo,
          deEsteChat: true,
          fechaExplicita: Boolean(fechaL),
          otrasObs: [],
          horaAntes: null,
          original: { fecha, hora: null, sala: null, lugar: null, fallecido: null, genero: null },
        };
        nuevos.push(nuevo);
        ultimoReferido = nuevo;
        continue;
      }
    }

    // 3) Datos de pedidos ya pedidos: salas, hora, fallecido, hombre/mujer
    const objetivosLinea: PedidoTrabajo[] = [];
    for (const s of l.salas) {
      const existente = buscarPorSala(s);
      if (existente) {
        if (!objetivosLinea.includes(existente)) objetivosLinea.push(existente);
        continue;
      }
      const sinSala =
        grupoQueNecesita((p) => !p.sala)[0] ??
        (s.lugar
          ? grupoQueNecesita((p) => p.sala === SALA_CAPILLA_OFICINA_EXEQUIALES && !p.lugar && s.sala === p.sala)[0]
          : undefined);
      if (sinSala) {
        asignarSala(sinSala, s, l.mensajeId);
        objetivosLinea.push(sinSala);
      } else {
        lineasSinPedido.push(l.original);
      }
    }
    if (l.capillaSinNombre && objetivosLinea.length) {
      const ult = objetivosLinea[objetivosLinea.length - 1];
      if (ult && ult.sala === SALA_CAPILLA_OFICINA_EXEQUIALES && !ult.lugar) pendienteNombreCapilla = ult;
    }

    if (l.hora) {
      let destinos: PedidoTrabajo[] = [];
      /** La hora ya está en un pedido abierto: el coordinador solo la repite */
      let horaYaAnotada = false;
      const delProducto =
        l.productoMencion && !l.referenciaPlural ? pedidosDelProducto(l.productoMencion) : [];
      if (objetivosLinea.length) destinos = objetivosLinea;
      else if (l.referenciaPlural && l.referenciaPlural > 0) destinos = todos().slice(-l.referenciaPlural);
      else if (l.productoMencion === "CUBRE" && delProducto.length) {
        // «Y L cubre cofre a las 10»: el cubre cofre, no el último pedido
        destinos = [delProducto[delProducto.length - 1] as PedidoTrabajo];
      } else {
        const sinHora = grupoQueNecesita((p) => !p.hora);
        if (sinHora.length) destinos = sinHora;
        else if (delProducto.length === 1) destinos = [delProducto[0] as PedidoTrabajo];
        else if (ultimoReferido) destinos = [ultimoReferido];
        else {
          // Hora suelta sin pedido claro: solo si hay un único pedido reciente de este chat.
          // Con varios no se adivina (antes se movía el último pedido a otra hora).
          const recientes = abiertas.filter(
            (p) => ahoraMs - p.creadoEnMs < 12 * 60 * 60 * 1000 && p.fechaEntrega >= ahora.fecha
          );
          const propios = recientes.filter((p) => p.deEsteChat);
          const base = propios.length ? propios : recientes;
          if (base.some((p) => p.hora === l.hora)) horaYaAnotada = true;
          else if (base.length === 1) destinos = [base[0] as PedidoTrabajo];
        }
      }
      if (fechaL) {
        for (const p of destinos) {
          p.fechaExplicita = true;
          if (p.fechaEntrega !== fechaL) {
            p.fechaEntrega = fechaL;
            marcarCambio(p, "fecha", l.mensajeId);
          }
        }
      }
      for (const p of destinos) asignarHora(p, l.hora, l.mensajeId);
      if (!destinos.length && !horaYaAnotada) lineasSinPedido.push(l.original);

      if (l.horaLosDemas && destinos.length) {
        const fecha = destinos[0]?.fechaEntrega;
        const demas = todos().filter((p) => p.fechaEntrega === fecha && !destinos.includes(p));
        for (const p of demas) asignarHora(p, l.horaLosDemas, l.mensajeId);
      }
    }
    if (objetivosLinea.length) ultimoReferido = objetivosLinea[objetivosLinea.length - 1] ?? null;

    const destinoDato = (falta: (p: PedidoTrabajo) => boolean): PedidoTrabajo | null =>
      objetivosLinea[0] ??
      (ultimoReferido && falta(ultimoReferido) ? ultimoReferido : null) ??
      [...nuevos].reverse().find(falta) ??
      [...abiertas].reverse().find(falta) ??
      null;

    if (l.fallecido) {
      const destino = destinoDato((p) => !p.fallecido);
      if (destino) {
        if (destino.fallecido !== l.fallecido) {
          destino.fallecido = l.fallecido;
          marcarCambio(destino, "fallecido", l.mensajeId);
        }
        ultimoReferido = destino;
      } else {
        lineasSinPedido.push(l.original);
      }
    }

    if (l.genero) {
      const destino = destinoDato((p) => !p.genero);
      if (destino) {
        if (destino.genero !== l.genero) {
          destino.genero = l.genero;
          marcarCambio(destino, "genero", l.mensajeId);
        }
      } else {
        lineasSinPedido.push(l.original);
      }
    }

    if (l.consultaEstado) {
      consultaEstado = true;
      lineaConsultaEstado = lineaConsultaEstado ?? l.original;
    }
    if (l.recordatorio) avisos.push(`Recordatorio del coordinador: «${l.original}»`);
    if (l.entregaConfirmada) avisos.push(`El coordinador confirma la entrega: «${l.original}»`);
  }

  // Composición final de los pedidos
  for (const p of [...nuevos, ...abiertas]) {
    p.observaciones = componerObservacionesExequial({
      lugar: p.lugar,
      genero: p.genero,
      hora: p.hora,
      sala: p.sala,
      otras: p.otrasObs,
    });
  }
  const limpiar = (p: PedidoTrabajo): PedidoExequialInterpretado => ({
    ref: p.ref,
    ordenId: p.ordenId,
    codigo: p.codigo,
    nuevo: p.nuevo,
    fechaEntrega: p.fechaEntrega,
    hora: p.hora,
    sala: p.sala,
    lugar: p.lugar,
    fallecido: p.fallecido,
    genero: p.genero,
    producto: p.producto,
    cambios: [...p.cambios],
    observaciones: p.observaciones,
    mensajeIds: [...p.mensajeIds],
  });
  const crear = nuevos.map(limpiar);
  const actualizar = abiertas.filter((p) => p.cambios.length > 0).map(limpiar);
  const hayPedidos = crear.length > 0 || actualizar.length > 0;

  // Alertas para el equipo
  if (lineasCancelacion.length) {
    const salasMencionadas = lineasCancelacion.flatMap((l) => l.salas);
    let relacionados = salasMencionadas
      .map((s) => buscarPorSala(s))
      .filter((p): p is PedidoTrabajo => Boolean(p));
    if (!relacionados.length) relacionados = todos().slice(-2);
    alertas.push({
      tipo: "CANCELACION",
      mensaje: `El coordinador pide cancelar o reducir: «${lineasCancelacion.map((l) => l.original).join(" · ")}». Revise y anule el pedido si corresponde${
        relacionados.length
          ? `: ${relacionados
              .map((p) => `${p.codigo || "pedido nuevo"} (${describirPedidoExequial(p, ahora.fecha, { conFallecido: false, conGenero: false })})`)
              .join("; ")}`
          : ""
      }.`,
      codigos: relacionados.map((p) => p.codigo).filter((c): c is string => Boolean(c)),
    });
  }
  if (lineasAdministrativas.length) {
    alertas.push({
      tipo: "ADMINISTRATIVO",
      mensaje: `Consulta administrativa (facturas, fotos, precios u otros): «${lineasAdministrativas
        .map((l) => l.original)
        .join(" · ")}». Responder manualmente.`,
      codigos: [],
    });
  }
  if (consultaEstado && !hayPedidos) {
    const pendientes = todos().filter((p) => p.fechaEntrega === ahora.fecha);
    alertas.push({
      tipo: "CONSULTA_ESTADO",
      mensaje: `El coordinador pregunta por las flores: «${lineaConsultaEstado}».${
        pendientes.length
          ? ` Pedidos de hoy sin entregar: ${pendientes
              .map((p) => `${p.codigo || "nuevo"} (${describirPedidoExequial(p, ahora.fecha, { conFallecido: false, conGenero: false })})`)
              .join("; ")}.`
          : ""
      }`,
      codigos: pendientes.map((p) => p.codigo).filter((c): c is string => Boolean(c)),
    });
  }
  if (lineasSinPedido.length) {
    alertas.push({
      tipo: "SIN_PEDIDO",
      mensaje: `No se encontró a qué pedido corresponde: «${lineasSinPedido.join(" · ")}». Revise si falta crear el pedido.`,
      codigos: [],
    });
  }

  return {
    crear,
    actualizar,
    alertas,
    avisos,
    respuesta: hayPedidos
      ? construirConfirmacionExequiales({
          crear,
          actualizar,
          hoy: ahora.fecha,
          saludo: params.saludo,
          saludoInicial: debeSaludarExequiales({
            mensajes: params.mensajes,
            ordenesAbiertas: params.ordenesAbiertas,
            ahoraMs,
          })
            ? construirSaludoInicialExequiales(params.saludo, ahora.minutos)
            : null,
        })
      : null,
  };
}

function nombreProducto(producto: string, cantidad: number): string {
  if (/cubre/i.test(producto)) return cantidad === 1 ? "cubre cofre" : "cubre cofres";
  return cantidad === 1 ? "set de condolencias" : "sets de condolencias";
}

/** «buenos días» (5:00–11:59), «buenas tardes» (12:00–18:59), «buenas noches» (resto), hora de Ecuador. */
export function saludoSegunHoraExequiales(minutosDelDia: number): string {
  const h = Math.floor((((minutosDelDia % 1440) + 1440) % 1440) / 60);
  if (h >= 5 && h < 12) return "buenos días";
  if (h >= 12 && h < 19) return "buenas tardes";
  return "buenas noches";
}

/** «Hola Cris, buenas noches.» (sin nombre: «Hola, buenas noches.») */
export function construirSaludoInicialExequiales(saludo: string | null | undefined, minutosDelDia: number): string {
  const nombre = String(saludo || "").trim();
  return `Hola${nombre ? ` ${nombre}` : ""}, ${saludoSegunHoraExequiales(minutosDelDia)}.`;
}

const PATRON_SALUDO_COORDINADOR =
  /\b(hol+a+|holi+|buen[oa]s?\s+(d[ií]as|tardes|noches)|buen\s+d[ií]a|saludos)\b/i;

/**
 * Se saluda («Hola Cris, buenas noches.») cuando el coordinador saluda en su mensaje,
 * o cuando es la primera solicitud del chat en las últimas 3 horas (conversación nueva).
 * En una ráfaga seguida («otro set», «para las 14:00») no se repite el saludo.
 */
export function debeSaludarExequiales(p: {
  mensajes: MensajeCoordinadorExequiales[];
  ordenesAbiertas: OrdenExequialAbierta[];
  ahoraMs: number;
}): boolean {
  if (p.mensajes.some((m) => PATRON_SALUDO_COORDINADOR.test(String(m.texto || "")))) return true;
  const TRES_HORAS = 3 * 60 * 60 * 1000;
  const conversacionReciente = p.ordenesAbiertas.some((o) => {
    if (!o?.deEsteChat || !o.creadoEn) return false;
    const t = Date.parse(o.creadoEn);
    return Number.isFinite(t) && p.ahoraMs - t >= 0 && p.ahoraMs - t < TRES_HORAS;
  });
  return !conversacionReciente;
}

/** Confirmación para el coordinador (sin emojis, trato de usted). */
export function construirConfirmacionExequiales(p: {
  crear: PedidoExequialInterpretado[];
  actualizar: PedidoExequialInterpretado[];
  hoy: string;
  saludo?: string | null;
  /** «Hola Cris, buenas noches.»: va primero y solo cuando hay pedidos nuevos */
  saludoInicial?: string | null;
}): string | null {
  const { crear, hoy } = p;
  // Nombre del fallecido u hombre/mujer no necesitan respuesta (el equipo tampoco responde a eso)
  const actualizar = p.actualizar.filter((a) => a.cambios.some((c) => c === "hora" || c === "sala" || c === "fecha"));
  if (!crear.length && !actualizar.length) return null;
  const saludo = String(p.saludo || "").trim();
  const lineas: string[] = [];
  const saludoInicial = crear.length ? String(p.saludoInicial || "").trim() : "";
  if (saludoInicial) lineas.push(saludoInicial);
  // Si ya se saludó con el nombre, «Con gusto, ya lo preparamos…» (sin repetirlo)
  const conSaludo = saludo && !saludoInicial ? ` ${saludo}` : "";

  const primero = crear[0];
  if (crear.length === 1 && primero) {
    const c = primero;
    const lugar = etiquetaLugarExequial(c);
    lineas.push(
      `Con gusto${conSaludo}, ya lo preparamos: ${nombreProducto(c.producto, 1)}${lugar ? ` para la ${lugar}` : ""}, ${diaLegibleExequial(c.fechaEntrega, hoy)}${c.hora ? ` a las ${horaLegible(c.hora)}` : ""}${c.fallecido ? `, (+) ${c.fallecido}` : ""}${c.genero ? `, para ${c.genero.toLowerCase()}` : ""}.`
    );
  } else if (crear.length > 1 && primero) {
    const mismoProducto = crear.every((c) => c.producto === primero.producto);
    lineas.push(
      `Con gusto${conSaludo}, ya los preparamos: ${crear.length} ${mismoProducto ? nombreProducto(primero.producto, 2) : "arreglos"}:`
    );
    for (const c of crear) lineas.push(`- ${describirPedidoExequial(c, hoy, { conProducto: !mismoProducto })}`);
  }

  if (actualizar.length) {
    const titulo = crear.length ? "También anotamos" : `Anotado${conSaludo}`;
    const unico = actualizar.length === 1 ? actualizar[0] : undefined;
    if (unico) {
      lineas.push(`${titulo}: ${describirPedidoExequial(unico, hoy)}.`);
    } else {
      lineas.push(`${titulo}:`);
      for (const a of actualizar) lineas.push(`- ${describirPedidoExequial(a, hoy)}`);
    }
  }

  // Preguntar lo que falta solo al recibir el pedido (no en cada dato que llega después)
  const faltaHora = crear.some((t) => !t.hora);
  const sinSala = crear.filter((t) => !t.sala).length;
  if (faltaHora && sinSala) lineas.push("Quedamos atentos a la hora y a la sala.");
  else if (faltaHora) lineas.push("Quedamos atentos a la hora.");
  else if (sinSala) lineas.push(`¿En qué sala ${sinSala > 1 ? "los" : "lo"} entregamos?`);

  return lineas.join("\n");
}

/** Últimos 9 dígitos del teléfono (para comparar números con o sin +593 / 0). */
export function ultimos9TelefonoExequiales(tel: string | null | undefined): string {
  const d = String(tel || "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : d;
}
