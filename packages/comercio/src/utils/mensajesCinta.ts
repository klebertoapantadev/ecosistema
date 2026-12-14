/**
 * Catálogo de mensajes para cintas dedicatorias y cintas de condolencias (Tinkay / Margaritas).
 *
 * Reglas de negocio:
 * - Cinta Dedicatoria (regular): "Feliz Cumpleaños", "Feliz Aniversario", "La graduada más Bonita", "Te Amo" + Personalizada (máx. 4 palabras).
 * - Cinta de Condolencias: "DESCANSA EN PAZ" + Personalizada (máx. 4 palabras).
 */

export const MAX_PALABRAS_CINTA_PERSONALIZADA = 4;

export const MENSAJES_CINTA_DEDICATORIA_DEFECTO: readonly string[] = [
  "Feliz Cumpleaños",
  "Feliz Aniversario",
  "La graduada más Bonita",
  "Te Amo",
] as const;

export const MENSAJES_CINTA_CONDOLENCIAS_DEFECTO: readonly string[] = [
  "DESCANSA EN PAZ",
] as const;

export type TipoCatalogoCinta = "dedicatoria" | "condolencias";

export interface CatalogoMensajesCinta {
  dedicatoria: string[];
  condolencias: string[];
  permitirPersonalizadaDedicatoria: boolean;
  permitirPersonalizadaCondolencias: boolean;
  maxPalabrasPersonalizada: number;
  actualizadoEn?: string | null;
}

export function crearCatalogoMensajesCintaPorDefecto(): CatalogoMensajesCinta {
  return {
    dedicatoria: [...MENSAJES_CINTA_DEDICATORIA_DEFECTO],
    condolencias: [...MENSAJES_CINTA_CONDOLENCIAS_DEFECTO],
    permitirPersonalizadaDedicatoria: true,
    permitirPersonalizadaCondolencias: true,
    maxPalabrasPersonalizada: MAX_PALABRAS_CINTA_PERSONALIZADA,
    actualizadoEn: null,
  };
}

export function normalizarListaMensajesCinta(
  raw: unknown,
  defecto: readonly string[]
): string[] {
  if (!Array.isArray(raw)) {
    return [...defecto];
  }
  const vistos = new Set<string>();
  const resultado: string[] = [];

  for (const item of raw) {
    const limpio = String(item ?? "").trim().replace(/\s+/g, " ");
    if (!limpio) continue;
    const clave = limpio
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(limpio.slice(0, 80));
  }

  return resultado.length > 0 ? resultado : [...defecto];
}

export function normalizarCatalogoMensajesCinta(raw: unknown): CatalogoMensajesCinta {
  const defecto = crearCatalogoMensajesCintaPorDefecto();
  if (!raw || typeof raw !== "object") {
    return defecto;
  }

  const r = raw as Record<string, unknown>;
  const dedicatoria = normalizarListaMensajesCinta(
    r.dedicatoria ?? r.mensajes_dedicatoria,
    MENSAJES_CINTA_DEDICATORIA_DEFECTO
  );
  const condolencias = normalizarListaMensajesCinta(
    r.condolencias ?? r.mensajes_condolencias,
    MENSAJES_CINTA_CONDOLENCIAS_DEFECTO
  );

  const permDedRaw = r.permitirPersonalizadaDedicatoria ?? r.permitir_personalizada_dedicatoria;
  const permCondRaw = r.permitirPersonalizadaCondolencias ?? r.permitir_personalizada_condolencias;
  const maxPalRaw = Number(r.maxPalabrasPersonalizada ?? r.max_palabras_personalizada);

  return {
    dedicatoria,
    condolencias,
    permitirPersonalizadaDedicatoria: typeof permDedRaw === "boolean" ? permDedRaw : true,
    permitirPersonalizadaCondolencias: typeof permCondRaw === "boolean" ? permCondRaw : true,
    maxPalabrasPersonalizada:
      Number.isFinite(maxPalRaw) && maxPalRaw >= 1
        ? Math.min(12, Math.max(1, Math.round(maxPalRaw)))
        : MAX_PALABRAS_CINTA_PERSONALIZADA,
    actualizadoEn:
      typeof (r.actualizadoEn ?? r.actualizado_en) === "string"
        ? String(r.actualizadoEn ?? r.actualizado_en)
        : null,
  };
}

export function contarPalabrasMensajeCinta(texto: string): number {
  const limpio = String(texto ?? "").trim().replace(/\s+/g, " ");
  if (!limpio) return 0;
  return limpio.split(" ").filter(Boolean).length;
}

export function validarMensajeCintaPersonalizada(
  texto: string,
  maxPalabras = MAX_PALABRAS_CINTA_PERSONALIZADA
):
  | { ok: true; mensajeLimpio: string; palabras: number }
  | { ok: false; error: string; palabras: number } {
  const maxSeguro = Math.max(1, Math.round(Number(maxPalabras) || MAX_PALABRAS_CINTA_PERSONALIZADA));
  const mensajeLimpio = String(texto ?? "").trim().replace(/\s+/g, " ");
  const palabras = contarPalabrasMensajeCinta(mensajeLimpio);

  if (!mensajeLimpio || palabras === 0) {
    return {
      ok: false,
      error: "Escribe el mensaje personalizado para la cinta.",
      palabras: 0,
    };
  }

  if (palabras > maxSeguro) {
    return {
      ok: false,
      error: `El mensaje personalizado permite máximo ${maxSeguro} palabras (escribiste ${palabras}).`,
      palabras,
    };
  }

  return {
    ok: true,
    mensajeLimpio,
    palabras,
  };
}

export function obtenerMensajesCintaPorTipo(
  catalogo: CatalogoMensajesCinta | null | undefined,
  tipo: TipoCatalogoCinta
): string[] {
  const norm = normalizarCatalogoMensajesCinta(catalogo);
  return tipo === "condolencias" ? norm.condolencias : norm.dedicatoria;
}

function normalizarTextoCinta(valor: string | null | undefined): string {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function esProductoExtraCinta(params: {
  nombre?: string | null;
  slug?: string | null;
}): boolean {
  const texto = `${normalizarTextoCinta(params.nombre)} ${normalizarTextoCinta(params.slug)}`;
  return /\bcinta(s)?\b/.test(texto);
}

export function esCintaDeCondolencias(params: {
  nombre?: string | null;
  slug?: string | null;
  esCondolencias?: boolean;
}): boolean {
  if (params.esCondolencias === true) return true;
  const texto = `${normalizarTextoCinta(params.nombre)} ${normalizarTextoCinta(params.slug)}`;
  return /(condol|pesame|duelo|funebr|exequi)/.test(texto);
}
