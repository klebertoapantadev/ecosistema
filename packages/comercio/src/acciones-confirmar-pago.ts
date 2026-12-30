"use server";

// Confirmar el pago de un pedido usando una foto como recibo (desde el detalle del pedido o
// desde una imagen del chat). Guarda el comprobante en el pedido, lo marca PAGADO y, si el
// pedido viene de un chat, deja el chat como pagado y —solo si el usuario lo elige— le envía
// al cliente el mensaje de confirmación de pago.

import { revalidatePath } from "next/cache";
import { adjuntarComprobantePedidoAction } from "./acciones-logistica";
import { validarPagoTransferenciaAdminOmnicanalAction } from "./acciones-omnicanal";
import type { ComprobanteTransferenciaSubido } from "./configuracion-tienda-checkout";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ResultadoConfirmarPagoComprobante =
  | {
      ok: true;
      ordenTallerId: string | null;
      codigoPedido: string | null;
      conversacionId: string | null;
      mensajeEnviado: boolean;
      /** Mensaje sugerido para avisar al cliente (se muestra en «¿Le avisamos al cliente?») */
      textoAvisoCliente: string | null;
      /** Estado de atención del chat (para ofrecer «Enviar y reiniciar IA») */
      estadoAtencion: string | null;
      /** Canal del chat (solo WhatsApp/Messenger/IG reciben el aviso) */
      canal: string | null;
      aviso?: string;
    }
  | { ok: false; error: string };

export async function confirmarPagoConComprobanteAction(entrada: {
  negocio: string;
  /** Foto del comprobante (opcional: «Validar pago» de la alerta del chat no adjunta foto) */
  comprobante?: ComprobanteTransferenciaSubido | null;
  /** Pedido (id de la tarjeta en Pedidos tienda) y/o orden de taller */
  pedidoId?: string | null;
  ordenTallerId?: string | null;
  /** Chat del que viene la foto o al que pertenece el pedido */
  conversacionId?: string | null;
  /**
   * Por defecto false: se confirma sin escribir al cliente y se devuelve el texto sugerido para
   * mostrarlo en la ventana estándar «¿Le avisamos al cliente?» (skill avisos-al-cliente).
   */
  enviarMensajeCliente?: boolean;
  referencia?: string | null;
}): Promise<ResultadoConfirmarPagoComprobante> {
  try {
    const negocio = String(entrada.negocio || "tinkay").trim().toLowerCase();
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      return { ok: false, error: "Inicia sesión para confirmar pagos." };
    }
    const { data: esAdmin } = await supabase
      .schema("comun_seguridad")
      .rpc("seg_fn_es_admin_negocio_omnicanal", { p_negocio: negocio });
    if (!esAdmin) {
      return { ok: false, error: "Solo un Administrador puede confirmar pagos." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const comercio = db.schema("comun_comercio");

    // 1. Ubicar la orden de taller: por id directo, por proforma o por el chat
    let orden: any = null;
    const columnas =
      "ota_id, ota_codigo, ota_proforma_id, ota_conversacion_id, ota_total_usd, ota_metodo_pago, ota_estado_pago, ota_detalle_orden";
    for (const id of [entrada.ordenTallerId, entrada.pedidoId]) {
      if (orden || !id || !UUID.test(id)) continue;
      const { data } = await comercio
        .from("com_orden_taller")
        .select(columnas)
        .or(`ota_id.eq.${id},ota_proforma_id.eq.${id}`)
        .is("ota_eliminado_en", null)
        .order("ota_creado_en", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data?.ota_id) orden = data;
    }
    if (!orden && entrada.conversacionId && UUID.test(entrada.conversacionId)) {
      const { data } = await comercio
        .from("com_orden_taller")
        .select(columnas)
        .eq("ota_conversacion_id", entrada.conversacionId)
        .is("ota_eliminado_en", null)
        .order("ota_creado_en", { ascending: false })
        .limit(5);
      const lista: any[] = Array.isArray(data) ? data : [];
      // Preferir el pedido que aún no está pagado
      orden =
        lista.find((o) => String(o.ota_estado_pago || "").toUpperCase() !== "PAGADO") ??
        lista[0] ??
        null;
    }

    const detOrden =
      orden?.ota_detalle_orden && typeof orden.ota_detalle_orden === "object"
        ? orden.ota_detalle_orden
        : {};
    const conversacionId =
      (entrada.conversacionId && UUID.test(entrada.conversacionId) && entrada.conversacionId) ||
      (orden?.ota_conversacion_id ? String(orden.ota_conversacion_id) : null) ||
      (UUID.test(String(detOrden.conversacion_id || "")) ? String(detOrden.conversacion_id) : null);

    if (!orden && !conversacionId) {
      return { ok: false, error: "No se encontró el pedido para confirmar el pago." };
    }

    // 2. Pedido: guardar el comprobante y marcarlo PAGADO
    const comprobanteUrl = entrada.comprobante?.url?.trim() || null;
    if (orden) {
      if (entrada.comprobante && comprobanteUrl) {
        const resAdj = await adjuntarComprobantePedidoAction({
          negocio,
          pedidoId: String(orden.ota_proforma_id || entrada.pedidoId || orden.ota_id),
          ordenTallerId: String(orden.ota_id),
          comprobante: entrada.comprobante,
        });
        if (!resAdj.ok) return { ok: false, error: resAdj.error };
      }

      // adjuntar actualizó el detalle: leerlo de nuevo para no pisarlo
      const { data: fresca } = await comercio
        .from("com_orden_taller")
        .select("ota_detalle_orden")
        .eq("ota_id", orden.ota_id)
        .maybeSingle();
      const detActual =
        fresca?.ota_detalle_orden && typeof fresca.ota_detalle_orden === "object"
          ? fresca.ota_detalle_orden
          : detOrden;
      const ahora = new Date().toISOString();
      const total = Number(orden.ota_total_usd);
      const metodoPrevio = String(orden.ota_metodo_pago || "").trim();
      const { error: errUpd } = await comercio
        .from("com_orden_taller")
        .update({
          ota_estado_pago: "PAGADO",
          ota_pagado_en: ahora,
          ...(Number.isFinite(total) && total > 0 ? { ota_monto_pagado_usd: total } : {}),
          ...(!metodoPrevio || /pendiente|manual/i.test(metodoPrevio)
            ? { ota_metodo_pago: "TRANSFERENCIA" }
            : {}),
          ota_detalle_orden: {
            ...detActual,
            estado_pago: "PAGADO",
            pago_confirmado: {
              en: ahora,
              por_id: user.id,
              metodo: "TRANSFERENCIA_ADMIN",
              comprobante_url: comprobanteUrl,
              referencia: entrada.referencia?.trim() || null,
              mensaje_cliente: Boolean(entrada.enviarMensajeCliente === true && conversacionId),
            },
          },
          ota_actualizado_en: ahora,
        })
        .eq("ota_id", orden.ota_id);
      if (errUpd) return { ok: false, error: errUpd.message };
    }

    // 3. Chat: dejarlo como pagado (y avisar al cliente solo si se eligió)
    let mensajeEnviado = false;
    let textoAvisoCliente: string | null = null;
    let estadoAtencion: string | null = null;
    let canal: string | null = null;
    let aviso: string | undefined;
    if (conversacionId) {
      const resChat = await validarPagoTransferenciaAdminOmnicanalAction({
        negocio,
        conversacionId,
        referencia: entrada.referencia ?? null,
        enviarMensajeCliente: entrada.enviarMensajeCliente === true,
        comprobanteUrl,
      });
      if (resChat.ok) {
        mensajeEnviado = resChat.mensajeEnviado;
        if (!mensajeEnviado) {
          textoAvisoCliente =
            [resChat.mensajePostPago, resChat.mensajeTarjeta]
              .map((t) => String(t || "").trim())
              .filter(Boolean)
              .join("\n\n") || null;
        }
        const { data: cnv } = await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_estado_atencion, cnv_canal")
          .eq("cnv_id", conversacionId)
          .maybeSingle();
        estadoAtencion = cnv?.cnv_estado_atencion ? String(cnv.cnv_estado_atencion) : null;
        canal = cnv?.cnv_canal ? String(cnv.cnv_canal) : null;
      } else if (orden) {
        // El pedido ya quedó pagado; el chat se puede revisar después
        aviso = `El pedido quedó pagado, pero no se pudo actualizar el chat: ${resChat.error}`;
      } else {
        return { ok: false, error: resChat.error };
      }
    }

    revalidatePath("/panel/pedidos");
    revalidatePath("/panel/conversaciones");
    return {
      ok: true,
      ordenTallerId: orden ? String(orden.ota_id) : null,
      codigoPedido: orden?.ota_codigo ? String(orden.ota_codigo) : null,
      conversacionId,
      mensajeEnviado,
      textoAvisoCliente,
      estadoAtencion,
      canal,
      ...(aviso ? { aviso } : {}),
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "No se pudo confirmar el pago." };
  }
}
