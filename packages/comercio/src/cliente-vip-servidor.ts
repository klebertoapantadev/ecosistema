/**
 * Utilidades de servidor (sin "use server": no se exponen como acciones) para clientes VIP.
 */

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ultimos9(tel: unknown): string {
  return String(tel ?? "").replace(/\D/g, "").slice(-9);
}

/**
 * ¿El chat es de un cliente VIP? Lo es si el cliente tiene crédito (ficha o clientes) o si el
 * chat tiene la etiqueta "Cliente VIP". Nunca lanza error (ante dudas, no es VIP).
 */
export async function esClienteVipChatServidor(
  conversacionId: string
): Promise<{ vip: boolean; conCredito: boolean }> {
  const no = { vip: false, conCredito: false };
  if (!RE_UUID.test(String(conversacionId || ""))) return no;
  try {
    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin();
    if (!db) return no;
    const agentes = db.schema("comun_agentes");
    const { data: cnv } = await agentes
      .from("agc_conversacion")
      .select("cnv_negocio, cnv_cliente_id, cnv_remitente_telefono, cnv_remitente_id, cnv_detalle_conversacion")
      .eq("cnv_id", conversacionId)
      .maybeSingle();
    if (!cnv) return no;

    const ficha = (cnv.cnv_detalle_conversacion?.ficha_cliente ?? {}) as Record<string, unknown>;
    let conCredito = ficha.tieneCredito === true || String(ficha.tieneCredito) === "true";
    if (!conCredito) {
      const comercio = db.schema("comun_comercio");
      if (cnv.cnv_cliente_id && RE_UUID.test(String(cnv.cnv_cliente_id))) {
        const { data: cli } = await comercio
          .from("com_cliente")
          .select("cli_tiene_credito")
          .eq("cli_id", cnv.cnv_cliente_id)
          .maybeSingle();
        conCredito = Boolean(cli?.cli_tiene_credito);
      }
      const tel9 = ultimos9(cnv.cnv_remitente_telefono || cnv.cnv_remitente_id);
      if (!conCredito && tel9.length === 9) {
        const { data: clis } = await comercio
          .from("com_cliente")
          .select("cli_telefono")
          .eq("cli_negocio", cnv.cnv_negocio)
          .eq("cli_tiene_credito", true)
          .is("cli_eliminado_en", null)
          .ilike("cli_telefono", `%${tel9.slice(-7)}%`)
          .limit(20);
        conCredito = ((clis ?? []) as any[]).some((c) => ultimos9(c.cli_telefono) === tel9);
      }
    }
    if (conCredito) return { vip: true, conCredito: true };

    const { data: rel } = await agentes
      .from("agc_conversacion_etiqueta")
      .select("cet_etiqueta_id")
      .eq("cet_conversacion_id", conversacionId)
      .is("cet_eliminado_en", null);
    const ids = ((rel ?? []) as any[]).map((r) => String(r.cet_etiqueta_id)).filter(Boolean);
    if (ids.length === 0) return no;
    const { data: etqs } = await agentes
      .from("agc_etiqueta")
      .select("etq_slug, etq_nombre")
      .in("etq_id", ids)
      .is("etq_eliminado_en", null);
    const vip = ((etqs ?? []) as any[]).some(
      (e) => String(e.etq_slug || "").toLowerCase() === "vip" || /\bvip\b/i.test(String(e.etq_nombre || ""))
    );
    return { vip, conCredito: false };
  } catch {
    return no;
  }
}

/** ¿El chat tiene algún pedido (orden de taller) creado en los últimos `dias`? */
export async function chatTienePedidoRecienteServidor(conversacionId: string, dias = 7): Promise<boolean> {
  if (!RE_UUID.test(String(conversacionId || ""))) return true;
  try {
    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin();
    if (!db) return true;
    const desde = new Date(Date.now() - dias * 24 * 3600 * 1000).toISOString();
    const { data } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select("ota_id, ota_estado_taller")
      .eq("ota_conversacion_id", conversacionId)
      .is("ota_eliminado_en", null)
      .gte("ota_creado_en", desde)
      .limit(5);
    return ((data ?? []) as any[]).some((o) => String(o.ota_estado_taller || "").toUpperCase() !== "ANULADO");
  } catch {
    return true; // ante dudas, no alertar
  }
}
