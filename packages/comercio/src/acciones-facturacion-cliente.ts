"use server";

/**
 * Formulario de datos de facturación del cliente (/factura/[token]).
 *
 * El enlace va firmado (token-orden-firmada) y apunta a un pedido (proforma u orden de taller)
 * o a un chat. Al guardar, los datos quedan en el pedido (los usa la factura electrónica del
 * SRI), en el chat (datos_venta.datosFacturacion), con una nota interna y la alerta
 * "Factura pendiente" para que el equipo emita la factura.
 */

import {
  facturacionParaPedido,
  limpiarDatosFacturacionCliente,
  normalizarDatosFacturacionCliente,
  resumenDatosFacturacionCliente,
  textoMensajeEnlaceFacturacion,
  urlFormularioFacturacion,
  validarDatosFacturacionCliente,
  type CampoDatosFacturacion,
  type DatosFacturacionCliente,
} from "./facturacion-cliente";
import { normalizarIdentificadorNegocio } from "./utils/negocio";

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface FormularioFacturacionPublico {
  negocio: string;
  codigoPedido: string | null;
  producto: string | null;
  total: number | null;
  datos: DatosFacturacionCliente;
  enviadoEn: string | null;
}

interface DestinoResuelto {
  negocio: string;
  prf: Record<string, any> | null;
  ota: Record<string, any> | null;
  conversacionId: string | null;
  datosVentaChat: Record<string, any> | null;
}

function origenPublico(negocio: string): string {
  if (negocio.startsWith("tinkay")) return "https://www.tinkay.net";
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://www.tinkay.net").replace(
    /\/+$/,
    ""
  );
}

async function clienteAdmin(): Promise<any | null> {
  const { crearClienteAdmin } = await import("@eco/supabase/servidor");
  return crearClienteAdmin() ?? null;
}

/** Pedido o chat al que apunta el enlace, con su chat y su pedido vinculados. */
async function resolverDestino(token: string): Promise<DestinoResuelto | null> {
  const { verificarTokenFacturacionServidor } = await import("./token-orden-firmada");
  const destino = verificarTokenFacturacionServidor(token);
  if (!destino) return null;
  const db = await clienteAdmin();
  if (!db) return null;
  const comercio = db.schema("comun_comercio");
  const agentes = db.schema("comun_agentes");

  let prf: Record<string, any> | null = null;
  let ota: Record<string, any> | null = null;
  let cnv: Record<string, any> | null = null;

  const cargarPrf = async (id: string) => {
    if (!RE_UUID.test(id)) return null;
    const { data } = await comercio.from("com_proforma").select("*").eq("prf_id", id).is("prf_eliminado_en", null).maybeSingle();
    return data?.prf_id ? data : null;
  };
  const cargarCnv = async (id: string) => {
    if (!RE_UUID.test(id)) return null;
    const { data } = await agentes
      .from("agc_conversacion")
      .select("cnv_id, cnv_negocio, cnv_remitente_nombre, cnv_remitente_telefono, cnv_detalle_conversacion, cnv_eliminado_en")
      .eq("cnv_id", id)
      .maybeSingle();
    return data?.cnv_id && !data.cnv_eliminado_en ? data : null;
  };

  if (destino.destino === "PRF") {
    prf = await cargarPrf(destino.id);
    if (!prf) return null;
    const { data } = await comercio
      .from("com_orden_taller")
      .select("*")
      .eq("ota_proforma_id", prf.prf_id)
      .is("ota_eliminado_en", null)
      .limit(1);
    ota = Array.isArray(data) && data[0]?.ota_id ? data[0] : null;
  } else if (destino.destino === "OTA") {
    const { data } = await comercio.from("com_orden_taller").select("*").eq("ota_id", destino.id).is("ota_eliminado_en", null).maybeSingle();
    ota = data?.ota_id ? data : null;
    if (!ota) return null;
    prf = await cargarPrf(String(ota.ota_proforma_id || ""));
  } else {
    cnv = await cargarCnv(destino.id);
    if (!cnv) return null;
    // El pedido actual del chat (si ya existe).
    const codigo = String(cnv.cnv_detalle_conversacion?.datos_venta?.codigoPedido || "").trim();
    if (codigo) {
      const { data: prfs } = await comercio
        .from("com_proforma")
        .select("*")
        .eq("prf_negocio", cnv.cnv_negocio)
        .is("prf_eliminado_en", null)
        .or(`prf_detalle_proforma->>codigo_orden.eq.${codigo},prf_detalle_proforma->>codigo_proforma.eq.${codigo}`)
        .order("prf_creado_en", { ascending: false })
        .limit(1);
      prf = Array.isArray(prfs) && prfs[0]?.prf_id ? prfs[0] : null;
      const { data: otas } = await comercio
        .from("com_orden_taller")
        .select("*")
        .eq("ota_negocio", cnv.cnv_negocio)
        .is("ota_eliminado_en", null)
        .eq("ota_codigo", codigo)
        .limit(1);
      ota = Array.isArray(otas) && otas[0]?.ota_id ? otas[0] : null;
    }
  }

  if (!cnv) {
    const detPrf = (prf?.prf_detalle_proforma ?? {}) as Record<string, any>;
    cnv =
      (await cargarCnv(String(ota?.ota_conversacion_id || ""))) ||
      (await cargarCnv(String(detPrf.conversacion_id || detPrf.conversacionId || "")));
    if (!cnv) {
      try {
        const { resolverChatWhatsappDePedido } = await import("./pedido-chat-servidor");
        const chat = await resolverChatWhatsappDePedido({ ota, prf, negocio: ota?.ota_negocio || prf?.prf_negocio });
        cnv = chat.conversacionId ? await cargarCnv(chat.conversacionId) : null;
      } catch {
        cnv = null;
      }
    }
  }

  const negocio = String(prf?.prf_negocio || ota?.ota_negocio || cnv?.cnv_negocio || "tinkay");
  return {
    negocio,
    prf,
    ota,
    conversacionId: cnv?.cnv_id ? String(cnv.cnv_id) : null,
    datosVentaChat: (cnv?.cnv_detalle_conversacion?.datos_venta ?? null) as Record<string, any> | null,
  };
}

function numeroPositivo(...valores: unknown[]): number | null {
  for (const v of valores) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.round(n * 100) / 100;
  }
  return null;
}

function datosGuardados(d: DestinoResuelto): DatosFacturacionCliente | null {
  return (
    normalizarDatosFacturacionCliente(d.prf?.prf_detalle_proforma?.facturacion) ||
    normalizarDatosFacturacionCliente(d.ota?.ota_detalle_orden?.facturacion) ||
    normalizarDatosFacturacionCliente(d.datosVentaChat?.datosFacturacion)
  );
}

/** Lo que muestra el formulario público (resumen del pedido y datos ya conocidos). */
export async function obtenerFormularioFacturacionAction(
  token: string
): Promise<{ ok: true; formulario: FormularioFacturacionPublico } | { ok: false; error: string }> {
  try {
    const d = await resolverDestino(token);
    if (!d) return { ok: false, error: "Este enlace no es válido o ya no está disponible." };
    const detPrf = (d.prf?.prf_detalle_proforma ?? {}) as Record<string, any>;
    const contacto = (d.prf?.prf_cliente_contacto ?? detPrf.contacto ?? {}) as Record<string, any>;
    const dv = d.datosVentaChat ?? {};
    const guardados = datosGuardados(d);
    const datos: DatosFacturacionCliente = guardados ?? {
      razonSocial: String(d.prf?.prf_cliente_nombre || d.ota?.ota_cliente_solicita || dv.nombreCliente || "").trim(),
      tipoIdentificacion: "cedula",
      identificacion: String(contacto.identificacion || "").replace(/^9{10,13}$/, ""),
      telefono: String(contacto.whatsapp || contacto.telefono || d.ota?.ota_cliente_telefono || "").trim(),
      correo: String(contacto.correo || contacto.email || "").trim(),
      direccion: "",
      enviadoEn: null,
    };
    return {
      ok: true,
      formulario: {
        negocio: d.negocio,
        codigoPedido:
          String(detPrf.codigo_orden || detPrf.codigo_proforma || d.ota?.ota_codigo || dv.codigoPedido || "").trim() || null,
        producto:
          String(d.ota?.ota_producto_resumen || d.prf?.prf_observaciones || dv.producto || "").trim().slice(0, 140) || null,
        total: numeroPositivo(d.prf?.prf_total, d.ota?.ota_total_usd, dv.totalManual, dv.linkPagoTotal),
        datos,
        enviadoEn: guardados?.enviadoEn ?? null,
      },
    };
  } catch {
    return { ok: false, error: "No pudimos abrir el formulario. Intente de nuevo en unos minutos." };
  }
}

/** Guarda los datos que envía el cliente desde su enlace. */
export async function guardarDatosFacturacionClienteAction(
  token: string,
  entrada: Partial<DatosFacturacionCliente>
): Promise<
  | { ok: true; whatsappUrl: string | null }
  | { ok: false; error: string; errores?: Partial<Record<CampoDatosFacturacion, string>> }
> {
  const errores = validarDatosFacturacionCliente(entrada);
  if (Object.keys(errores).length > 0) {
    return { ok: false, error: "Revise los datos marcados.", errores };
  }
  try {
    const d = await resolverDestino(token);
    if (!d) return { ok: false, error: "Este enlace no es válido o ya no está disponible." };
    const db = await clienteAdmin();
    if (!db) return { ok: false, error: "No pudimos guardar sus datos. Intente de nuevo en unos minutos." };
    const comercio = db.schema("comun_comercio");
    const agentes = db.schema("comun_agentes");
    const ahora = new Date().toISOString();
    const datos: DatosFacturacionCliente = { ...limpiarDatosFacturacionCliente(entrada), enviadoEn: ahora };
    const guardado = facturacionParaPedido(datos, "FORMULARIO_CLIENTE");

    if (d.prf?.prf_id) {
      await comercio
        .from("com_proforma")
        .update({
          prf_detalle_proforma: { ...(d.prf.prf_detalle_proforma ?? {}), facturacion: guardado },
          prf_actualizado_en: ahora,
        })
        .eq("prf_id", d.prf.prf_id);
    }
    if (d.ota?.ota_id) {
      await comercio
        .from("com_orden_taller")
        .update({
          ota_detalle_orden: { ...(d.ota.ota_detalle_orden ?? {}), facturacion: guardado },
          ota_actualizado_en: ahora,
        })
        .eq("ota_id", d.ota.ota_id);
    }

    const codigo =
      String(d.prf?.prf_detalle_proforma?.codigo_orden || d.ota?.ota_codigo || d.datosVentaChat?.codigoPedido || "").trim() ||
      null;

    if (d.conversacionId) {
      const { data: cnv } = await agentes
        .from("agc_conversacion")
        .select("cnv_detalle_conversacion, cnv_no_leidos_asesora")
        .eq("cnv_id", d.conversacionId)
        .maybeSingle();
      const det = (cnv?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
      const dv = (det.datos_venta ?? {}) as Record<string, any>;
      await agentes
        .from("agc_conversacion")
        .update({
          cnv_detalle_conversacion: {
            ...det,
            datos_venta: {
              ...dv,
              datosFacturacion: datos,
              facturaSolicitada: true,
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "FACTURA_PENDIENTE",
              alertaAtencionHumanaMotivo: `El cliente envió sus datos de facturación${codigo ? ` (pedido ${codigo})` : ""}: falta emitir la factura.`,
              alertaAtencionHumanaRevisada: false,
            },
          },
          cnv_no_leidos_asesora: Math.max(Number(cnv?.cnv_no_leidos_asesora || 0), 1),
          cnv_actualizado_en: ahora,
        })
        .eq("cnv_id", d.conversacionId);
      await agentes.from("agc_mensaje").insert({
        msg_negocio: d.negocio,
        msg_conversacion_id: d.conversacionId,
        msg_origen: "NOTA_INTERNA",
        msg_autor_nombre: "Datos de Facturación",
        msg_contenido:
          `🧾 El cliente envió sus datos de facturación${codigo ? ` (pedido ${codigo})` : ""}:\n` +
          `${resumenDatosFacturacionCliente(datos)}\n\nFalta emitir la factura.`,
        msg_tipo_contenido: "TEXTO",
        msg_estado_entrega: "ENTREGADO",
        msg_detalle_mensaje: { tipo_nota: "DATOS_FACTURACION_CLIENTE", facturacion: guardado },
      });
    }

    // Botón para volver al chat de WhatsApp con un mensaje listo.
    let whatsappUrl: string | null = null;
    try {
      const { obtenerWhatsappRetornoTarjetaAction } = await import("./acciones-omnicanal");
      const urlTarjeta = await obtenerWhatsappRetornoTarjetaAction({
        ordenId: String(d.ota?.ota_id || d.prf?.prf_id || ""),
        negocio: d.negocio,
        codigoPedido: codigo,
      });
      if (urlTarjeta) {
        const base = urlTarjeta.split("?")[0];
        const msg = codigo
          ? `Hola, ya envié mis datos de facturación del pedido ${codigo}.`
          : "Hola, ya envié mis datos de facturación.";
        whatsappUrl = `${base}?text=${encodeURIComponent(msg)}`;
      }
    } catch {
      whatsappUrl = null;
    }
    return { ok: true, whatsappUrl };
  } catch {
    return { ok: false, error: "No pudimos guardar sus datos. Intente de nuevo en unos minutos." };
  }
}

/**
 * Enlace del formulario para el equipo (detalle del pedido o chat). Requiere sesión.
 * Si se da el chat, el enlace guarda los datos en el chat y en su pedido actual.
 */
export async function obtenerEnlaceFacturacionAction(entrada: {
  negocio: string;
  pedidoId?: string | null;
  conversacionId?: string | null;
  condolencias?: boolean;
}): Promise<{ ok: true; url: string; mensaje: string } | { ok: false; error: string }> {
  try {
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Inicie sesión para generar el enlace." };

    const { generarTokenFacturacionServidor } = await import("./token-orden-firmada");
    const negocio = normalizarIdentificadorNegocio(entrada.negocio).principal;
    let token = "";
    const pedidoId = String(entrada.pedidoId || "").trim();
    const conversacionId = String(entrada.conversacionId || "").trim();
    if (RE_UUID.test(pedidoId)) {
      const db = await clienteAdmin();
      const comercio = db?.schema("comun_comercio");
      const { data: prf } = comercio
        ? await comercio.from("com_proforma").select("prf_id").eq("prf_id", pedidoId).maybeSingle()
        : { data: null };
      if (prf?.prf_id) {
        token = generarTokenFacturacionServidor("PRF", pedidoId);
      } else {
        const { data: ota } = comercio
          ? await comercio.from("com_orden_taller").select("ota_id").eq("ota_id", pedidoId).maybeSingle()
          : { data: null };
        if (ota?.ota_id) token = generarTokenFacturacionServidor("OTA", pedidoId);
      }
    } else if (RE_UUID.test(conversacionId)) {
      token = generarTokenFacturacionServidor("CNV", conversacionId);
    }
    if (!token) return { ok: false, error: "No se encontró el pedido o el chat para generar el enlace." };
    const url = urlFormularioFacturacion(origenPublico(negocio), token);
    return { ok: true, url, mensaje: textoMensajeEnlaceFacturacion(url, { condolencias: entrada.condolencias }) };
  } catch {
    return { ok: false, error: "No se pudo generar el enlace de facturación." };
  }
}
