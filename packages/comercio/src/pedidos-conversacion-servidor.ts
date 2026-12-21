/**
 * Pedidos ligados a un chat, para decidir qué se elimina junto con el chat.
 * Utilidades de servidor (sin "use server": no se exponen como acciones).
 *
 * Solo cuenta pedidos de ESTE chat (no se busca por teléfono, para no tocar pedidos de otros
 * chats del mismo cliente):
 *  - orden de taller con ota_conversacion_id = chat, o con el código del pedido del panel;
 *  - proforma / enlace de pago con conversacion_id = chat, con el token del enlace de pago del
 *    panel, o con el código del pedido del panel.
 *
 * Un pedido pagado (o en convenio, crédito, o ya en taller) nunca se elimina desde el chat.
 */

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Estados de pago de la orden de taller que significan "no pagado". */
const OTA_ESTADOS_SIN_PAGAR = new Set(["PENDIENTE_PAGO", "PENDIENTE", "RECHAZADO", "FALLIDO"]);
/** Estados del taller en los que la orden todavía no se trabaja. */
const OTA_TALLER_SIN_INICIAR = new Set(["", "PENDIENTE_ENVIO"]);
/** Estados de la proforma que significan "no pagado" (enlace sin pagar, cotización, anulada). */
const PRF_ESTADOS_SIN_PAGAR = new Set([
  "PENDIENTE_PAGO",
  "PENDIENTE",
  "BORRADOR",
  "RECHAZADO",
  "FALLIDO",
  "EXPIRADO",
  "ENVIADA",
  "NO_ACEPTADA",
  "ANULADA",
  "CANCELADA",
  "CANCELADO",
]);

export interface PedidoDeChat {
  tipo: "ORDEN" | "ENLACE";
  id: string;
  codigo: string;
  estado: string;
  totalUsd: number | null;
  fechaEntrega: string | null;
  /** true si se puede eliminar con el chat (no pagado y sin trabajo en taller). */
  eliminable: boolean;
  /** Motivo legible por el que se conserva (si no es eliminable). */
  motivoConserva: string | null;
}

function etiquetaEstado(estado: string): string {
  const e = estado.toUpperCase();
  const mapa: Record<string, string> = {
    PENDIENTE_PAGO: "Sin pagar",
    PENDIENTE: "Sin pagar",
    PAGADO: "Pagado",
    VALIDADO: "Pagado",
    APROBADA: "Pagado",
    RESERVA_CONFIRMADA: "Reserva confirmada",
    ORDEN_CONFIRMADA: "Pagado",
    EN_PREPARACION: "En preparación",
    ENTREGADO: "Entregado",
    CONVENIO_IESS: "Convenio",
    CREDITO_PENDIENTE: "Crédito",
    CREDITO_PARCIAL: "Crédito",
  };
  return mapa[e] || estado || "—";
}

/**
 * Lista los pedidos de un chat. `datosVenta` es el bloque datos_venta del chat (se lee antes de
 * eliminarlo, porque al eliminar el chat se borra).
 */
export async function listarPedidosDeConversacion(
  db: any,
  negocio: string,
  conversacionId: string,
  datosVenta?: Record<string, any> | null
): Promise<PedidoDeChat[]> {
  if (!db || !RE_UUID.test(conversacionId)) return [];
  const comercio = db.schema("comun_comercio");
  const dv = (datosVenta ?? {}) as Record<string, any>;
  const codigo = String(dv.codigoPedido || "").trim();
  const tokenLink = String(dv.linkPagoToken || "").trim();
  const seguro = (v: string) => /^[A-Za-z0-9_\-]+$/.test(v);

  const resultado: PedidoDeChat[] = [];
  const vistos = new Set<string>();

  // Proformas / enlaces de pago
  try {
    const filtros = [`prf_detalle_proforma->>conversacion_id.eq.${conversacionId}`];
    if (tokenLink && seguro(tokenLink)) filtros.push(`prf_token_aprobacion.eq.${tokenLink}`);
    if (codigo && seguro(codigo)) filtros.push(`prf_detalle_proforma->>codigo_orden.eq.${codigo}`);
    const { data } = await comercio
      .from("com_proforma")
      .select("prf_id, prf_estado, prf_total, prf_detalle_proforma")
      .eq("prf_negocio", negocio)
      .is("prf_eliminado_en", null)
      .or(filtros.join(","))
      .limit(50);
    for (const p of Array.isArray(data) ? data : []) {
      if (vistos.has(p.prf_id)) continue;
      vistos.add(p.prf_id);
      const det = (p.prf_detalle_proforma ?? {}) as Record<string, any>;
      const estado = String(p.prf_estado || det.estado || "").toUpperCase();
      const pagoDetalle = String(det.estado_pago || "").toUpperCase();
      const eliminable = PRF_ESTADOS_SIN_PAGAR.has(estado) && !["PAGADO", "VALIDADO", "APROBADO"].includes(pagoDetalle);
      resultado.push({
        tipo: "ENLACE",
        id: String(p.prf_id),
        codigo: String(det.codigo_orden || det.codigo_proforma || "Enlace de pago"),
        estado: etiquetaEstado(estado),
        totalUsd: p.prf_total != null ? Number(p.prf_total) : null,
        fechaEntrega: String(det.logistica_entrega?.fecha_entrega || "").slice(0, 10) || null,
        eliminable,
        motivoConserva: eliminable ? null : "Pagado o confirmado",
      });
    }
  } catch {
    // Seguir con las órdenes.
  }

  // Órdenes de taller
  const prfDeOrdenesConservadas = new Set<string>();
  try {
    const filtros = [`ota_conversacion_id.eq.${conversacionId}`];
    if (codigo && seguro(codigo)) filtros.push(`ota_codigo.eq.${codigo}`);
    const idsPrf = resultado.map((r) => r.id).filter((id) => RE_UUID.test(id));
    if (idsPrf.length) filtros.push(`ota_proforma_id.in.(${idsPrf.join(",")})`);
    const { data } = await comercio
      .from("com_orden_taller")
      .select("ota_id, ota_codigo, ota_estado_pago, ota_estado_taller, ota_total_usd, ota_fecha_entrega, ota_proforma_id")
      .eq("ota_negocio", negocio)
      .is("ota_eliminado_en", null)
      .or(filtros.join(","))
      .limit(50);
    for (const o of Array.isArray(data) ? data : []) {
      if (vistos.has(o.ota_id)) continue;
      vistos.add(o.ota_id);
      const pago = String(o.ota_estado_pago || "").toUpperCase();
      const taller = String(o.ota_estado_taller || "").toUpperCase();
      const sinPagar = OTA_ESTADOS_SIN_PAGAR.has(pago);
      const sinIniciar = OTA_TALLER_SIN_INICIAR.has(taller);
      const eliminable = sinPagar && sinIniciar;
      if (!eliminable && o.ota_proforma_id) prfDeOrdenesConservadas.add(String(o.ota_proforma_id));
      resultado.push({
        tipo: "ORDEN",
        id: String(o.ota_id),
        codigo: String(o.ota_codigo || "Pedido"),
        estado: etiquetaEstado(pago),
        totalUsd: o.ota_total_usd != null ? Number(o.ota_total_usd) : null,
        fechaEntrega: o.ota_fecha_entrega ? String(o.ota_fecha_entrega).slice(0, 10) : null,
        eliminable,
        motivoConserva: eliminable ? null : !sinPagar ? "Pagado, convenio o crédito" : "Ya está en el taller",
      });
    }
  } catch {
    // Sin órdenes.
  }

  // Si una orden que se conserva viene de una proforma, esa proforma tampoco se elimina.
  for (const r of resultado) {
    if (r.tipo === "ENLACE" && r.eliminable && prfDeOrdenesConservadas.has(r.id)) {
      r.eliminable = false;
      r.motivoConserva = "Vinculado a un pedido que se conserva";
    }
  }
  return resultado;
}

/** Elimina (borrado lógico) solo los pedidos no pagados de la lista. */
export async function eliminarPedidosNoPagados(
  db: any,
  pedidos: PedidoDeChat[]
): Promise<{ eliminados: PedidoDeChat[]; conservados: PedidoDeChat[] }> {
  const eliminables = pedidos.filter((p) => p.eliminable);
  const conservados = pedidos.filter((p) => !p.eliminable);
  if (!db || eliminables.length === 0) return { eliminados: [], conservados };
  const ahora = new Date().toISOString();
  const comercio = db.schema("comun_comercio");
  const eliminados: PedidoDeChat[] = [];
  const idsPrf = eliminables.filter((p) => p.tipo === "ENLACE").map((p) => p.id);
  const idsOta = eliminables.filter((p) => p.tipo === "ORDEN").map((p) => p.id);
  if (idsOta.length) {
    // Se vuelve a comprobar el estado en la misma sentencia, por si se pagó mientras tanto.
    const { data } = await comercio
      .from("com_orden_taller")
      .update({ ota_eliminado_en: ahora, ota_actualizado_en: ahora })
      .in("ota_id", idsOta)
      .is("ota_eliminado_en", null)
      .in("ota_estado_pago", Array.from(OTA_ESTADOS_SIN_PAGAR))
      .select("ota_id");
    const ok = new Set((Array.isArray(data) ? data : []).map((r: any) => String(r.ota_id)));
    eliminados.push(...eliminables.filter((p) => p.tipo === "ORDEN" && ok.has(p.id)));
  }
  if (idsPrf.length) {
    const { data } = await comercio
      .from("com_proforma")
      .update({ prf_eliminado_en: ahora, prf_actualizado_en: ahora })
      .in("prf_id", idsPrf)
      .is("prf_eliminado_en", null)
      .in("prf_estado", Array.from(PRF_ESTADOS_SIN_PAGAR))
      .select("prf_id");
    const ok = new Set((Array.isArray(data) ? data : []).map((r: any) => String(r.prf_id)));
    eliminados.push(...eliminables.filter((p) => p.tipo === "ENLACE" && ok.has(p.id)));
  }
  const idsEliminados = new Set(eliminados.map((p) => p.id));
  return {
    eliminados,
    conservados: [...conservados, ...eliminables.filter((p) => !idsEliminados.has(p.id))],
  };
}
