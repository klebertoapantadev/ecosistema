/**
 * Fotos que el taller toma al terminar un arreglo: el arreglo y la tarjeta. Quedan en la orden
 * (ota_detalle_orden.fotos_taller) para mostrarlas o enviarlas al cliente desde el chat.
 * Módulo puro (sin servidor).
 */

export interface FotosTallerPedido {
  arregloUrl: string | null;
  tarjetaUrl: string | null;
  tomadasEn: string | null;
  tomadasPor: string | null;
}

function url(v: unknown): string | null {
  const t = typeof v === "string" ? v.trim() : "";
  return /^https?:\/\//i.test(t) ? t : null;
}

/** Lee lo guardado (snake_case o camelCase); null si no hay ninguna foto. */
export function normalizarFotosTallerPedido(raw: unknown): FotosTallerPedido | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const arregloUrl = url(r.arreglo_url ?? r.arregloUrl);
  const tarjetaUrl = url(r.tarjeta_url ?? r.tarjetaUrl);
  if (!arregloUrl && !tarjetaUrl) return null;
  const en = r.tomadas_en ?? r.tomadasEn;
  const por = r.tomadas_por ?? r.tomadasPor;
  return {
    arregloUrl,
    tarjetaUrl,
    tomadasEn: typeof en === "string" && en.trim() ? en.trim() : null,
    tomadasPor: typeof por === "string" && por.trim() ? por.trim() : null,
  };
}

/** Une las fotos nuevas con las que ya tenía la orden (una foto nueva reemplaza a la anterior). */
export function combinarFotosTaller(
  anterior: unknown,
  nuevas: { arregloUrl?: string | null; tarjetaUrl?: string | null },
  meta: { tomadasEn: string; tomadasPor: string }
): Record<string, string | null> {
  const prev = normalizarFotosTallerPedido(anterior);
  return {
    arreglo_url: url(nuevas.arregloUrl) ?? prev?.arregloUrl ?? null,
    tarjeta_url: url(nuevas.tarjetaUrl) ?? prev?.tarjetaUrl ?? null,
    tomadas_en: meta.tomadasEn,
    tomadas_por: meta.tomadasPor,
  };
}

/**
 * El cliente pide ver SU arreglo o SU tarjeta ("foto de la tarjeta por favor", "y una foto del
 * arreglo", "me manda foto de mi pedido"). No cuenta cuando él envía una foto ("le mando la foto
 * del arreglo que quiero") ni cuando pide fotos del catálogo ("fotos de los arreglos").
 */
export function detectarPedidoFotoCliente(texto: string | null | undefined): "tarjeta" | "arreglo" | "ambas" | null {
  const t = String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!/\bfotos?\b/.test(t)) return null;
  if (/\b(?:le|te|les)\s+(?:envio|mando|paso|comparto|adjunto|dejo)\b|\badjunto\b|\b(?:como|igual|parecido|similar)\s+(?:a\s+)?(?:la|esta|esa)\s+foto/.test(t)) {
    return null;
  }
  const objeto = "(?:arreglo|ramo|pedido|corona|canasta|abanico|bouquet|tarjeta|tarjetita|detalle)";
  const re = new RegExp(`\\bfotos?\\s+(?:del|de\\s+la|de\\s+mi|de\\s+su|de\\s+el|de\\s+como\\s+quedo\\s+(?:el|la|mi))\\s+${objeto}\\b`, "g");
  const encontrados = t.match(re) ?? [];
  if (encontrados.length === 0) return null;
  // "foto del arreglo y de la tarjeta": la segunda cosa va sin repetir "foto".
  const tarjeta = encontrados.some((m) => /tarjet/.test(m)) || /\by\s+(?:de\s+)?la\s+tarjet/.test(t);
  const arreglo =
    encontrados.some((m) => !/tarjet/.test(m)) || /\by\s+(?:del|el|de\s+mi)\s+(?:arreglo|ramo|pedido)\b/.test(t);
  return tarjeta && arreglo ? "ambas" : tarjeta ? "tarjeta" : "arreglo";
}

/** Texto que acompaña la foto que se envía al cliente. */
export function textoEnvioFotoTaller(cual: "tarjeta" | "arreglo"): string {
  return cual === "tarjeta" ? "Le comparto la foto de su tarjeta 💌" : "Le comparto la foto de su arreglo 💐";
}
