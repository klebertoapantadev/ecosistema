"use server";

import { crearClienteServidor } from "@eco/supabase/servidor";
import type {
  DispositivoAnalitica,
  EstadisticasEcommerceData,
  OrigenTraficoAnalitica,
  PeriodoEstadisticasPreset,
  TipoEventoAnalitica,
} from "./analitica-ecommerce";

function calcularRangoEcuador(
  preset: PeriodoEstadisticasPreset,
  desdeCustom?: string | null,
  hastaCustom?: string | null
): { desdeIso: string; hastaIso: string } {
  const ahora = new Date();
  // Desplazamiento fijo Ecuador continental (UTC-5, sin horario de verano)
  const OFFSET_MS = 5 * 60 * 60 * 1000;
  const ahoraEc = new Date(ahora.getTime() - OFFSET_MS);
  const anio = ahoraEc.getUTCFullYear();
  const mes = ahoraEc.getUTCMonth();
  const dia = ahoraEc.getUTCDate();

  const inicioDiaEcUtc = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d, 5, 0, 0, 0));
  const finDiaEcUtc = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d + 1, 4, 59, 59, 999));

  if (preset === "HOY") {
    return {
      desdeIso: inicioDiaEcUtc(anio, mes, dia).toISOString(),
      hastaIso: finDiaEcUtc(anio, mes, dia).toISOString(),
    };
  }
  if (preset === "AYER") {
    return {
      desdeIso: inicioDiaEcUtc(anio, mes, dia - 1).toISOString(),
      hastaIso: finDiaEcUtc(anio, mes, dia - 1).toISOString(),
    };
  }
  if (preset === "7D") {
    return {
      desdeIso: inicioDiaEcUtc(anio, mes, dia - 6).toISOString(),
      hastaIso: finDiaEcUtc(anio, mes, dia).toISOString(),
    };
  }
  if (preset === "30D") {
    return {
      desdeIso: inicioDiaEcUtc(anio, mes, dia - 29).toISOString(),
      hastaIso: finDiaEcUtc(anio, mes, dia).toISOString(),
    };
  }
  if (preset === "MES") {
    return {
      desdeIso: inicioDiaEcUtc(anio, mes, 1).toISOString(),
      hastaIso: finDiaEcUtc(anio, mes, dia).toISOString(),
    };
  }
  if (preset === "TODO") {
    return {
      desdeIso: "2025-01-01T05:00:00.000Z",
      hastaIso: finDiaEcUtc(anio, mes, dia).toISOString(),
    };
  }
  if (preset === "RANGO" && desdeCustom && hastaCustom) {
    const [dy, dm, dd] = desdeCustom.split("-").map(Number);
    const [hy, hm, hd] = hastaCustom.split("-").map(Number);
    if (dy && dm && dd && hy && hm && hd) {
      return {
        desdeIso: inicioDiaEcUtc(dy, dm - 1, dd).toISOString(),
        hastaIso: finDiaEcUtc(hy, hm - 1, hd).toISOString(),
      };
    }
  }

  return {
    desdeIso: inicioDiaEcUtc(anio, mes, dia - 6).toISOString(),
    hastaIso: finDiaEcUtc(anio, mes, dia).toISOString(),
  };
}

export async function registrarEventoAnaliticaPublicoAction(entrada: {
  negocio?: string;
  tipoEvento: TipoEventoAnalitica;
  visitanteId: string;
  sesionId: string;
  ruta?: string;
  origen?: OrigenTraficoAnalitica;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  wref?: string | null;
  refWeb?: string | null;
  dispositivo?: DispositivoAnalitica;
  detalle?: Record<string, unknown>;
}): Promise<{ ok: boolean }> {
  try {
    const supabase: any = await crearClienteServidor();
    const { error } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_registrar_evento_analitica", {
        p_negocio: entrada.negocio || "tinkay",
        p_tipo_evento: entrada.tipoEvento,
        p_visitante_id: entrada.visitanteId,
        p_sesion_id: entrada.sesionId,
        p_ruta: entrada.ruta || "/",
        p_origen: entrada.origen || "DIRECTO",
        p_utm_source: entrada.utmSource ?? null,
        p_utm_medium: entrada.utmMedium ?? null,
        p_utm_campaign: entrada.utmCampaign ?? null,
        p_wref: entrada.wref ?? null,
        p_ref_web: entrada.refWeb ?? null,
        p_dispositivo: entrada.dispositivo || "DESCONOCIDO",
        p_detalle: entrada.detalle || {},
      });

    if (error) {
      return { ok: false };
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function obtenerEstadisticasEcommerceAction(entrada: {
  negocio?: string;
  preset?: PeriodoEstadisticasPreset;
  desdeFecha?: string | null;
  hastaFecha?: string | null;
}): Promise<
  | { ok: true; datos: EstadisticasEcommerceData }
  | { ok: false; error: string }
> {
  try {
    const negocio = (entrada.negocio || "tinkay").trim().toLowerCase();
    const preset = entrada.preset || "7D";
    const { desdeIso, hastaIso } = calcularRangoEcuador(
      preset,
      entrada.desdeFecha,
      entrada.hastaFecha
    );

    const supabase: any = await crearClienteServidor();
    const { data, error } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_obtener_estadisticas_ecommerce", {
        p_negocio: negocio,
        p_desde: desdeIso,
        p_hasta: hastaIso,
      });

    if (error) {
      return {
        ok: false,
        error: error.message || "No se pudieron consultar las estadísticas del e-commerce.",
      };
    }

    if (!data || typeof data !== "object") {
      return {
        ok: false,
        error: "Respuesta vacía al consultar estadísticas del e-commerce.",
      };
    }

    return {
      ok: true,
      datos: data as EstadisticasEcommerceData,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al cargar las estadísticas del e-commerce.",
    };
  }
}
