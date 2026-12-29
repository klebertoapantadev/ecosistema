/**
 * Utilidades de servidor (sin "use server": no se exponen como acciones) para reflejar en el chat
 * del cliente lo que pasa con su factura.
 */

import { resolverChatWhatsappDePedido } from "./pedido-chat-servidor";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Factura emitida desde el pedido: el chat del cliente queda con la factura registrada, sin la
 * alerta "Factura" y con una nota interna. Nunca lanza error (la factura ya se emitió).
 */
export async function marcarFacturaEmitidaEnChatServidor(p: {
  negocio: string;
  pedidoId: string;
  numero: string | null;
  estado: string | null;
  razonSocial?: string | null;
  correo?: string | null;
}): Promise<void> {
  try {
    if (!RE_UUID.test(String(p.pedidoId || ""))) return;
    const chat = await resolverChatWhatsappDePedido({ ordenId: p.pedidoId, negocio: p.negocio });
    const convId = chat.conversacionId;
    if (!convId || !RE_UUID.test(convId)) return;

    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin();
    if (!db) return;
    const comercio = db.schema("comun_comercio");
    const agentes = db.schema("comun_agentes");

    // Código del pedido para la nota.
    let codigo: string | null = null;
    const { data: prf } = await comercio
      .from("com_proforma")
      .select("prf_detalle_proforma")
      .eq("prf_id", p.pedidoId)
      .maybeSingle();
    const detPrf = (prf?.prf_detalle_proforma ?? {}) as Record<string, any>;
    codigo = String(detPrf.codigo_orden || detPrf.codigo_proforma || "").trim() || null;
    if (!codigo) {
      const { data: ota } = await comercio
        .from("com_orden_taller")
        .select("ota_codigo")
        .or(`ota_id.eq.${p.pedidoId},ota_proforma_id.eq.${p.pedidoId}`)
        .limit(1)
        .maybeSingle();
      codigo = ota?.ota_codigo ? String(ota.ota_codigo) : null;
    }

    const ahora = new Date().toISOString();
    const { data: cnv } = await agentes
      .from("agc_conversacion")
      .select("cnv_negocio, cnv_detalle_conversacion")
      .eq("cnv_id", convId)
      .maybeSingle();
    const det = (cnv?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
    const dv = (det.datos_venta ?? {}) as Record<string, any>;
    const quitarAlerta = dv.alertaAtencionHumanaTipo === "FACTURA_PENDIENTE";
    await agentes
      .from("agc_conversacion")
      .update({
        cnv_detalle_conversacion: {
          ...det,
          datos_venta: {
            ...dv,
            facturaSolicitada: false,
            facturaEmitida: { numero: p.numero, estado: p.estado, emitidaEn: ahora, pedido: codigo },
            ...(quitarAlerta ? { alertaAtencionHumanaRevisada: true } : {}),
          },
        },
        cnv_actualizado_en: ahora,
      })
      .eq("cnv_id", convId);

    const para = [p.razonSocial, p.correo ? `correo ${p.correo}` : null].filter(Boolean).join(" · ");
    await agentes.from("agc_mensaje").insert({
      msg_negocio: cnv?.cnv_negocio || p.negocio,
      msg_conversacion_id: convId,
      msg_origen: "NOTA_INTERNA",
      msg_autor_nombre: "Factura Emitida",
      msg_contenido:
        `🧾 Factura${p.numero ? ` N° ${p.numero}` : ""} emitida${codigo ? ` para el pedido ${codigo}` : ""}` +
        `${para ? ` (${para})` : ""}. Estado SRI: ${p.estado || "PENDIENTE"}.`,
      msg_tipo_contenido: "TEXTO",
      msg_estado_entrega: "ENTREGADO",
      msg_detalle_mensaje: { tipo_nota: "FACTURA_EMITIDA", numero: p.numero, pedido: codigo },
    });
  } catch {
    // La factura ya se emitió: el aviso en el chat es complementario.
  }
}
