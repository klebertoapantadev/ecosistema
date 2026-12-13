"use server";

import {
  esTextoElegibleParaOrtografia,
  filtrarSugerenciasOrtografia,
  type CoincidenciaCrudaLanguageTool,
  type SugerenciaOrtografia,
} from "./ortografia";

const URL_LANGUAGETOOL_CHECK = "https://api.languagetool.org/v2/check";
const REGLAS_DESHABILITADAS = [
  "WHITESPACE_RULE",
  "UPPERCASE_SENTENCE_START",
  "CONSECUTIVE_SPACES",
  "ES_UNPAIRED_QUESTION",
  "PUNCTUATION_PARAGRAPH_END",
].join(",");

export async function revisarOrtografiaTextoAction(texto: string): Promise<{
  ok: boolean;
  sugerencias: SugerenciaOrtografia[];
  error?: string;
}> {
  const entrada = String(texto ?? "");
  if (!esTextoElegibleParaOrtografia(entrada)) {
    return { ok: true, sugerencias: [] };
  }

  const controlador = new AbortController();
  const timeout = setTimeout(() => controlador.abort(), 6500);

  try {
    const cuerpo = new URLSearchParams({
      text: entrada,
      language: "es",
      disabledRules: REGLAS_DESHABILITADAS,
    });

    const resp = await fetch(URL_LANGUAGETOOL_CHECK, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        Accept: "application/json",
      },
      body: cuerpo.toString(),
      signal: controlador.signal,
      cache: "no-store",
    });

    if (!resp.ok) {
      return {
        ok: false,
        sugerencias: [],
        error: `Servicio de ortografía ocupado (HTTP ${resp.status}).`,
      };
    }

    const datos = (await resp.json()) as {
      matches?: CoincidenciaCrudaLanguageTool[];
    };

    const sugerencias = filtrarSugerenciasOrtografia(entrada, datos.matches ?? []);
    return { ok: true, sugerencias };
  } catch (err) {
    const esAbort = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      sugerencias: [],
      error: esAbort
        ? "Tiempo de espera agotado al revisar ortografía."
        : "No se pudo conectar con el corrector ortográfico.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
