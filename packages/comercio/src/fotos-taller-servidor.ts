/**
 * Utilidades de servidor (sin "use server": no se exponen como acciones) para las fotos que
 * toma el taller.
 */

import { normalizarFotosTallerPedido, type FotosTallerPedido } from "./fotos-taller";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Último pedido (orden de taller) del chat y sus fotos; null si el chat no tiene pedidos. */
export async function buscarFotosTallerDeChatServidor(
  conversacionId: string
): Promise<{ codigo: string; fotos: FotosTallerPedido | null } | null> {
  if (!RE_UUID.test(String(conversacionId || ""))) return null;
  try {
    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin();
    if (!db) return null;
    const { data } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select("ota_codigo, ota_estado_taller, fotos:ota_detalle_orden->fotos_taller")
      .eq("ota_conversacion_id", conversacionId)
      .is("ota_eliminado_en", null)
      .order("ota_creado_en", { ascending: false })
      .limit(5);
    const filas = ((data ?? []) as any[]).filter((f) => String(f.ota_estado_taller || "").toUpperCase() !== "ANULADO");
    if (filas.length === 0) return null;
    // Solo el pedido más reciente: nunca se envían fotos de una compra anterior.
    const elegido = filas[0];
    return { codigo: String(elegido.ota_codigo || ""), fotos: normalizarFotosTallerPedido(elegido.fotos) };
  } catch {
    return null;
  }
}
