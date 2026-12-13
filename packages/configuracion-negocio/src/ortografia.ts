export interface SugerenciaOrtografia {
  id: string;
  offset: number;
  length: number;
  original: string;
  reemplazos: string[];
  mensaje: string;
  regla: string;
}

export interface CoincidenciaCrudaLanguageTool {
  offset?: number;
  length?: number;
  message?: string;
  shortMessage?: string;
  replacements?: Array<{ value?: string }>;
  rule?: {
    id?: string;
    category?: { id?: string };
  };
}

/**
 * Términos de marca, tecnología, barrios de Quito y vocabulario floral/comercial
 * del ecosistema que no deben marcarse como errores ortográficos.
 */
const GLOSARIO_ECOSISTEMA_ORTOGRAFIA = new Set<string>([
  "tinkay",
  "margaritas",
  "tranqi",
  "fastfix",
  "aria",
  "mia",
  "mía",
  "ycloud",
  "pagoplux",
  "plux",
  "deuna",
  "payphone",
  "whatsapp",
  "instagram",
  "facebook",
  "messenger",
  "tiktok",
  "telegram",
  "google",
  "maps",
  "waze",
  "meta",
  "capi",
  "sri",
  "ruc",
  "iva",
  "pvp",
  "sku",
  "url",
  "pdf",
  "qr",
  "gps",
  "vip",
  "usd",
  "smtp",
  "oauth",
  "webhook",
  "webhooks",
  "token",
  "tokens",
  "mcp",
  "p12",
  "iess",
  "sfn",
  "quito",
  "cumbayá",
  "cumbaya",
  "tumbaco",
  "monteolivo",
  "iñaquito",
  "inaquito",
  "carapungo",
  "calderón",
  "calderon",
  "conoco",
  "conocoto",
  "sangolquí",
  "sangolqui",
  "cotocollao",
  "pomasqui",
  "vidanova",
  "giron",
  "girón",
  "bouquet",
  "bouquets",
  "box",
  "delivery",
  "premium",
  "mix",
  "led",
  "xxl",
  "xl",
  "ferrero",
  "rocher",
  "gypsophila",
  "gipsófila",
  "astromelia",
  "astromelias",
  "alstroemeria",
  "eucalipto",
  "ruscus",
  "foliage",
  "oasis",
  "coreano",
  "kraft",
  "celofán",
  "exequiales",
  "wref",
]);

/**
 * Determina si un texto contiene lenguaje natural elegible para revisión ortográfica
 * (excluye URLs puras, correos, teléfonos, tokens, JSON y códigos alfanuméricos).
 */
export function esTextoElegibleParaOrtografia(texto: string | null | undefined): boolean {
  const limpio = String(texto ?? "").trim();
  if (limpio.length < 4 || limpio.length > 4000) return false;
  if (/^https?:\/\/\S+$/i.test(limpio)) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) return false;
  if (/^[\d\s+\-().,$%/:]+$/.test(limpio)) return false;
  if (/^\s*[\[{][\s\S]*[\]}]\s*$/.test(limpio)) return false;
  if (/^[A-Za-z0-9_\-./:=+]{16,}$/.test(limpio) && !/\s/.test(limpio)) return false;
  // Debe contener al menos 3 letras
  const letras = limpio.match(/[a-záéíóúñü]/gi);
  return Boolean(letras && letras.length >= 3);
}

function estaDentroDeRangoIgnorado(texto: string, offset: number, length: number): boolean {
  const fin = offset + length;
  const patronesIgnorar = [
    /\{\{[^}]+\}\}/g, // Variables de plantilla {{nombre}}, {{total}}
    /https?:\/\/[^\s)\]]+/gi, // URLs
    /\[(?:BOTONES|BOTON_URL)\s*:[^\]]+\]/gi, // Comandos de botones WhatsApp
    /(?:^|\s)\/[a-zA-Z0-9_-]+/g, // Atajos /SolicitarPago
  ];

  for (const patron of patronesIgnorar) {
    let m: RegExpExecArray | null;
    while ((m = patron.exec(texto)) !== null) {
      const ini = m.index;
      const term = ini + m[0].length;
      if (offset < term && fin > ini) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Filtra y normaliza coincidencias de LanguageTool eliminando falsos positivos
 * de vocabulario del ecosistema, variables de plantilla y etiquetas técnicas.
 */
export function filtrarSugerenciasOrtografia(
  texto: string,
  matches: CoincidenciaCrudaLanguageTool[]
): SugerenciaOrtografia[] {
  if (!texto || !Array.isArray(matches) || matches.length === 0) return [];

  const resultado: SugerenciaOrtografia[] = [];
  for (const m of matches) {
    const offset = Number(m.offset);
    const length = Number(m.length);
    if (!Number.isFinite(offset) || !Number.isFinite(length) || offset < 0 || length <= 0) {
      continue;
    }
    if (offset + length > texto.length) continue;

    const original = texto.slice(offset, offset + length);
    if (!original.trim()) continue;
    if (estaDentroDeRangoIgnorado(texto, offset, length)) continue;

    const claveNorm = original.trim().toLowerCase();
    if (GLOSARIO_ECOSISTEMA_ORTOGRAFIA.has(claveNorm)) continue;
    // Ignorar códigos en mayúsculas tipo SKU o siglas cortas (ej. "TNK", "LNK", "USD")
    if (/^[A-Z0-9_-]{2,12}$/.test(original.trim()) && original.trim() === original.trim().toUpperCase()) {
      continue;
    }

    const reemplazos = (m.replacements ?? [])
      .map((r) => String(r?.value ?? "").trim())
      .filter((v, idx, arr) => Boolean(v) && v !== original && arr.indexOf(v) === idx)
      .slice(0, 4);

    if (reemplazos.length === 0) continue;

    resultado.push({
      id: `${offset}:${length}:${claveNorm}`,
      offset,
      length,
      original,
      reemplazos,
      mensaje: String(m.shortMessage || m.message || "Posible error ortográfico").trim(),
      regla: String(m.rule?.id || "ORTOGRAFIA"),
    });
  }

  return resultado.slice(0, 20);
}

export function aplicarSugerenciaOrtografia(
  texto: string,
  sugerencia: Pick<SugerenciaOrtografia, "offset" | "length" | "original">,
  reemplazo: string
): string {
  if (
    sugerencia.offset < 0 ||
    sugerencia.length <= 0 ||
    sugerencia.offset + sugerencia.length > texto.length
  ) {
    return texto;
  }
  const actual = texto.slice(sugerencia.offset, sugerencia.offset + sugerencia.length);
  if (actual !== sugerencia.original) {
    // Fallback seguro si el texto cambió ligeramente: buscar coincidencia exacta cercana
    const idx = texto.indexOf(sugerencia.original);
    if (idx < 0) return texto;
    return texto.slice(0, idx) + reemplazo + texto.slice(idx + sugerencia.original.length);
  }
  return (
    texto.slice(0, sugerencia.offset) +
    reemplazo +
    texto.slice(sugerencia.offset + sugerencia.length)
  );
}

export function aplicarTodasLasSugerenciasOrtografia(
  texto: string,
  sugerencias: SugerenciaOrtografia[]
): string {
  if (!sugerencias.length) return texto;
  // Aplicar de derecha a izquierda para no desplazar índices anteriores
  const ordenadas = [...sugerencias]
    .filter((s) => s.reemplazos.length > 0)
    .sort((a, b) => b.offset - a.offset);

  let salida = texto;
  let ultimoInicio = Number.POSITIVE_INFINITY;
  for (const s of ordenadas) {
    if (s.offset + s.length > ultimoInicio) continue; // Evitar solapamiento
    const mejor = s.reemplazos[0];
    if (!mejor) continue;
    salida = aplicarSugerenciaOrtografia(salida, s, mejor);
    ultimoInicio = s.offset;
  }
  return salida;
}
