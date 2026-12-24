"use server";

// Acciones del panel para la alerta «La IA no está funcionando».

import {
  marcarIaFuncionandoServidor,
  registrarFallaIaServidor,
  resumirFallaIa,
  type EstadoIaRegistrado,
  type FallaIaResumen,
} from "./estado-ia";

function normalizarNegocioIa(negocio: string): string {
  return String(negocio || "tinkay").trim().toLowerCase() || "tinkay";
}

/** ¿Hay una falla de IA activa? (la consulta el aviso del panel cada pocos minutos). */
export async function obtenerEstadoIaAction(
  negocio: string
): Promise<{ ok: boolean; activa: boolean; estado: EstadoIaRegistrado | null; error?: string }> {
  try {
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const { data, error } = await (supabase.schema("comun_comercio") as any).rpc("com_fn_obtener_estado_ia", {
      p_negocio: normalizarNegocioIa(negocio),
    });
    if (error || !data?.ok) {
      // Migración aún no aplicada o usuario sin permiso: no mostrar nada.
      return { ok: false, activa: false, estado: null, error: error?.message || data?.error };
    }
    return {
      ok: true,
      activa: Boolean(data.activa),
      estado: data.estado && typeof data.estado === "object" ? (data.estado as EstadoIaRegistrado) : null,
    };
  } catch (err) {
    return {
      ok: false,
      activa: false,
      estado: null,
      error: err instanceof Error ? err.message : "No se pudo consultar el estado de la IA",
    };
  }
}

/**
 * «Probar de nuevo»: hace una consulta mínima a la IA.
 * Si responde, cierra la alerta; si no, la actualiza con el motivo exacto.
 */
export async function probarConexionIaAction(negocio: string): Promise<
  | { ok: true; funciona: true; ms: number }
  | { ok: true; funciona: false; falla: FallaIaResumen; ms: number }
  | { ok: false; error: string }
> {
  const neg = normalizarNegocioIa(negocio);
  const inicio = Date.now();
  try {
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Inicia sesión para probar la IA." };

    try {
      const { invocarAgentePorNegocio } = await import("@eco/agentes-ia");
      await invocarAgentePorNegocio(
        neg,
        "[PRUEBA_CONEXION] [MODO_OPERATIVO_INVENTARIO] Esto es una prueba técnica del sistema, no un cliente. Responde únicamente con la palabra OK.",
        { tiempoMaximoMs: 45000 }
      );
      await marcarIaFuncionandoServidor({ supabase, negocio: neg, motivo: "Prueba de conexión correcta" });
      return { ok: true, funciona: true, ms: Date.now() - inicio };
    } catch (errIa) {
      const reg = await registrarFallaIaServidor({ supabase, negocio: neg, error: errIa, origen: "prueba_conexion" });
      return { ok: true, funciona: false, falla: resumirFallaIa(reg.falla), ms: Date.now() - inicio };
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo probar la IA" };
  }
}
