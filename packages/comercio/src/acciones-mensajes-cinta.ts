"use server";

import { revalidatePath } from "next/cache";
import { crearClienteAdmin, crearClienteServidor } from "@eco/supabase/servidor";
import {
  crearCatalogoMensajesCintaPorDefecto,
  normalizarCatalogoMensajesCinta,
  type CatalogoMensajesCinta,
} from "./utils/mensajesCinta";

function normalizarClaveNegocioCfg(negocio: string): string {
  const n = (negocio || "tinkay").trim().toLowerCase();
  if (n.includes("tinkay") || n === "tnk") return "tinkay";
  if (n.includes("margarita") || n === "mrg") return "margaritas";
  if (n.includes("fastfix") || n === "ffh") return "fastfix";
  return "tranqi";
}

/**
 * Lee el catálogo de mensajes para cintas dedicatorias y de condolencias
 * desde `comun_configuracion.cfg_negocio.cfg_detalle_configuracion.catalogo_mensajes_cinta`.
 */
export async function obtenerCatalogoMensajesCintaAction(
  negocio = "tinkay"
): Promise<CatalogoMensajesCinta> {
  const negNorm = normalizarClaveNegocioCfg(negocio);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && anonKey) {
    try {
      const res = await fetch(
        `${url}/rest/v1/cfg_negocio?cfg_negocio=eq.${encodeURIComponent(
          negNorm
        )}&select=cfg_detalle_configuracion`,
        {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
            "Accept-Profile": "comun_configuracion",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(4500),
        }
      );

      if (res.ok) {
        const filas = (await res.json()) as Array<{
          cfg_detalle_configuracion?: Record<string, unknown> | null;
        }>;
        const det = filas?.[0]?.cfg_detalle_configuracion;
        if (det && typeof det === "object" && det.catalogo_mensajes_cinta) {
          return normalizarCatalogoMensajesCinta(det.catalogo_mensajes_cinta);
        }
      }
    } catch {
      // Continuar con respaldo servidor / valores por defecto
    }
  }

  try {
    const supabase = await crearClienteServidor();
    const { data } = await supabase
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", negNorm)
      .maybeSingle();

    const det = (data?.cfg_detalle_configuracion ?? null) as Record<
      string,
      unknown
    > | null;
    if (det && det.catalogo_mensajes_cinta) {
      return normalizarCatalogoMensajesCinta(det.catalogo_mensajes_cinta);
    }
  } catch {
    // Retornar valores por defecto
  }

  return crearCatalogoMensajesCintaPorDefecto();
}

async function verificarStaffAutenticado(
  supabase: any,
  negocio: string
): Promise<boolean> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) return false;

    const { data: usu } = await supabase
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_es_superadmin")
      .eq("usu_id", user.id)
      .maybeSingle();

    if (usu?.usu_es_superadmin === true) return true;

    const { data: memb } = await supabase
      .schema("comun_seguridad")
      .from("seg_membresia")
      .select("mem_rol, mem_estado")
      .eq("mem_usuario_id", user.id)
      .eq("mem_negocio", negocio)
      .eq("mem_estado", "activo")
      .maybeSingle();

    const rol = String(memb?.mem_rol || "").toLowerCase();
    return ["admin", "administrador", "operador", "superadmin", "owner", "dueno"].includes(
      rol
    );
  } catch {
    return false;
  }
}

/**
 * Persiste el catálogo de mensajes para cintas dedicatorias y de condolencias en
 * `comun_configuracion.cfg_negocio.cfg_detalle_configuracion.catalogo_mensajes_cinta`.
 */
export async function guardarCatalogoMensajesCintaAction(
  negocio: string,
  entrada: Partial<CatalogoMensajesCinta>
): Promise<
  | { ok: true; data: CatalogoMensajesCinta }
  | { ok: false; error: string }
> {
  const negNorm = normalizarClaveNegocioCfg(negocio);
  const normalizada = normalizarCatalogoMensajesCinta(entrada);
  const payloadGuardar: CatalogoMensajesCinta = {
    ...normalizada,
    actualizadoEn: new Date().toISOString(),
  };

  try {
    const supabase = await crearClienteServidor();
    const { data: actual } = await supabase
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", negNorm)
      .maybeSingle();

    const detallePrevio =
      (actual?.cfg_detalle_configuracion as Record<string, unknown> | null) ?? {};

    const nuevoDetalle: Record<string, unknown> = {
      ...detallePrevio,
      catalogo_mensajes_cinta: payloadGuardar,
    };

    const { error } = await supabase
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .update({
        cfg_detalle_configuracion: nuevoDetalle as any,
      })
      .eq("cfg_negocio", negNorm);

    if (error) {
      const esStaff = await verificarStaffAutenticado(supabase, negNorm);
      if (!esStaff) {
        return { ok: false, error: error.message };
      }

      const admin = crearClienteAdmin();
      if (!admin) {
        return { ok: false, error: error.message };
      }
      const { data: actualAdmin } = await admin
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .select("cfg_detalle_configuracion")
        .eq("cfg_negocio", negNorm)
        .maybeSingle();

      const detAdminPrev =
        (actualAdmin?.cfg_detalle_configuracion as Record<string, unknown> | null) ??
        detallePrevio;

      const { error: errAdmin } = await admin
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .update({
          cfg_detalle_configuracion: {
            ...detAdminPrev,
            catalogo_mensajes_cinta: payloadGuardar,
          } as any,
        })
        .eq("cfg_negocio", negNorm);

      if (errAdmin) {
        return { ok: false, error: errAdmin.message };
      }
    }

    revalidatePath("/");
    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel/configuracion");
    return { ok: true, data: payloadGuardar };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "No se pudo guardar el catálogo de mensajes para cinta.",
    };
  }
}
