/**
 * Utilidades de servidor (sin "use server": no se exponen como acciones) para ubicar el pedido
 * de una tarjeta y el chat de WhatsApp del cliente, con permisos de servidor.
 *
 * Un pedido puede estar en dos lugares:
 *  - com_orden_taller (OTA): cuando ya pasó al taller.
 *  - com_proforma (PRF): una reserva confirmada que aún no pasa al taller (pedidos a futuro).
 */

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function clienteAdmin(): Promise<any | null> {
  const { crearClienteAdmin } = await import("@eco/supabase/servidor");
  return crearClienteAdmin() ?? null;
}

export type PedidoDeTarjeta =
  | { tipo: "OTA"; ota: Record<string, any>; prf: Record<string, any> | null }
  | { tipo: "PRF"; ota: null; prf: Record<string, any> };

/** Quita la etiqueta de tarifa ("Entrega 9km · ") que el panel antepone a la dirección. */
export function limpiarDireccionParaCliente(valor: unknown): string {
  return String(valor ?? "")
    .replace(/^\s*entrega\s*\d+(?:[.,]\d+)?\s*km\s*[·,\-–]?\s*/i, "")
    .trim();
}

function primerTexto(...valores: unknown[]): string {
  for (const v of valores) {
    const t = String(v ?? "").trim();
    if (t) return t;
  }
  return "";
}

/** Últimos 9 dígitos de un teléfono (sirve para 09..., 5939... y +593 9...). */
function telefono9(valor: unknown): string {
  const d = String(valor ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
}

async function cargarProforma(db: any, prfId: string): Promise<Record<string, any> | null> {
  if (!RE_UUID.test(prfId)) return null;
  const { data } = await db
    .schema("comun_comercio")
    .from("com_proforma")
    .select("*")
    .eq("prf_id", prfId)
    .is("prf_eliminado_en", null)
    .maybeSingle();
  return data?.prf_id ? data : null;
}

/**
 * Orden de taller ligada a la tarjeta. Acepta el token de la tarjeta o el id de la orden, de la
 * proforma o de la entrega (los enlaces antiguos usan un id como token).
 */
export async function buscarOrdenTallerDeTarjeta(
  tokenVista: string,
  ordenId?: string | null
): Promise<Record<string, any> | null> {
  const p = await buscarPedidoDeTarjeta(tokenVista, ordenId);
  return p?.tipo === "OTA" ? p.ota : null;
}

/** Pedido de la tarjeta: la orden de taller si existe; si no, la reserva (proforma). */
export async function buscarPedidoDeTarjeta(
  tokenVista: string,
  ordenId?: string | null
): Promise<PedidoDeTarjeta | null> {
  const db = await clienteAdmin();
  if (!db) return null;
  const comercio = db.schema("comun_comercio");
  const tablaOta = () =>
    comercio
      .from("com_orden_taller")
      .select("*")
      .is("ota_eliminado_en", null)
      .order("ota_creado_en", { ascending: false })
      .limit(1);
  const otaPorId = async (id: string) => {
    if (!RE_UUID.test(id)) return null;
    const { data } = await tablaOta()
      .or(`ota_id.eq.${id},ota_proforma_id.eq.${id},ota_entrega_id.eq.${id}`)
      .maybeSingle();
    return data?.ota_id ? data : null;
  };
  const conProforma = async (ota: Record<string, any>): Promise<PedidoDeTarjeta> => ({
    tipo: "OTA",
    ota,
    prf: await cargarProforma(db, String(ota.ota_proforma_id || "")).catch(() => null),
  });

  const token = String(tokenVista || "").trim();
  const id = String(ordenId || "").trim();

  // 1) Orden de taller
  try {
    if (id) {
      const o = await otaPorId(id);
      if (o) return conProforma(o);
    }
    if (token) {
      const { data } = await tablaOta().eq("ota_tarjeta_token", token).maybeSingle();
      if (data?.ota_id) return conProforma(data);
      const o = await otaPorId(token);
      if (o) return conProforma(o);
    }
  } catch {
    // Seguir con la proforma.
  }

  // 2) Reserva (proforma) aún sin orden de taller
  try {
    let prf = id ? await cargarProforma(db, id) : null;
    if (!prf && token) {
      prf = await cargarProforma(db, token);
      if (!prf) {
        const { data } = await comercio
          .from("com_proforma")
          .select("*")
          .is("prf_eliminado_en", null)
          .or(`prf_token_aprobacion.eq.${token},prf_detalle_proforma->tarjeta->>token.eq.${token}`)
          .limit(1);
        prf = Array.isArray(data) && data[0]?.prf_id ? data[0] : null;
      }
    }
    if (prf) return { tipo: "PRF", ota: null, prf };
  } catch {
    // Seguir con la función pública.
  }

  // 3) Lo que diga la función pública de la tarjeta
  if (token) {
    try {
      const { data: pub } = await comercio.rpc("com_fn_obtener_tarjeta_publica", {
        p_token: token,
        p_sumar_vista: false,
      });
      const idPub = String(pub?.ordenId || "");
      if (pub?.ok && RE_UUID.test(idPub) && idPub !== id) {
        const o = await otaPorId(idPub).catch(() => null);
        if (o) return conProforma(o);
        const prf = await cargarProforma(db, idPub).catch(() => null);
        if (prf) return { tipo: "PRF", ota: null, prf };
      }
    } catch {
      // Sin más opciones.
    }
  }
  return null;
}

/** Datos del pedido en un formato común (orden de taller o reserva). */
export function datosBasePedido(p: PedidoDeTarjeta): {
  id: string;
  codigo: string;
  negocio: string;
  clienteNombre: string;
  clienteTelefono: string;
  fechaEntrega: string;
  franjaHoraria: string;
  retiroEnLocal: boolean;
  direccion: string;
  enlaceMapa: string;
  clasificacion: string;
  detalle: Record<string, any>;
} {
  const detPrf = (p.prf?.prf_detalle_proforma ?? {}) as Record<string, any>;
  const log = (detPrf.logistica_entrega ?? {}) as Record<string, any>;
  const contacto = (detPrf.contacto ?? {}) as Record<string, any>;
  if (p.tipo === "OTA") {
    const o = p.ota;
    return {
      id: String(o.ota_id),
      codigo: String(o.ota_codigo || detPrf.codigo_orden || "PEDIDO"),
      negocio: String(o.ota_negocio || p.prf?.prf_negocio || "tinkay"),
      clienteNombre: primerTexto(o.ota_cliente_solicita, p.prf?.prf_cliente_nombre),
      clienteTelefono: primerTexto(o.ota_cliente_telefono, contacto.whatsapp, contacto.telefono),
      fechaEntrega: String(o.ota_fecha_entrega || log.fecha_entrega || "").slice(0, 10),
      franjaHoraria: primerTexto(o.ota_franja_horaria, log.franja_horaria),
      retiroEnLocal: Boolean(o.ota_retiro_en_local ?? log.retiro_en_local),
      direccion: limpiarDireccionParaCliente(o.ota_ubicacion_entrega),
      enlaceMapa: String(o.ota_enlace_mapa || "").trim(),
      clasificacion: String(o.ota_clasificacion_pedido || detPrf.clasificacion_pedido || "").toUpperCase(),
      detalle: (o.ota_detalle_orden ?? {}) as Record<string, any>,
    };
  }
  const f = p.prf;
  return {
    id: String(f.prf_id),
    codigo: String(detPrf.codigo_orden || detPrf.codigo_proforma || "PEDIDO"),
    negocio: String(f.prf_negocio || "tinkay"),
    clienteNombre: primerTexto(f.prf_cliente_nombre, contacto.nombreCompleto, contacto.nombre),
    clienteTelefono: primerTexto(contacto.whatsapp, contacto.telefono),
    fechaEntrega: String(log.fecha_entrega || "").slice(0, 10),
    franjaHoraria: String(log.franja_horaria || ""),
    retiroEnLocal: Boolean(log.retiro_en_local),
    direccion: limpiarDireccionParaCliente(log.direccion),
    enlaceMapa: primerTexto(log.enlace_mapa, log.ubicacion_url),
    clasificacion: String(detPrf.clasificacion_pedido || "").toUpperCase(),
    detalle: detPrf,
  };
}

/** Fecha en que el cliente confirmó su entrega (en la orden o en su reserva). */
export function confirmacionEntregaPedido(p: PedidoDeTarjeta): string | null {
  for (const det of [p.ota?.ota_detalle_orden, p.prf?.prf_detalle_proforma]) {
    const v = (det as any)?.confirmacion_entrega_cliente?.confirmadoEn;
    if (typeof v === "string" && v) return v;
  }
  return null;
}

/**
 * Guarda cambios en el detalle del pedido (ota_detalle_orden o prf_detalle_proforma) y, si se
 * pasan, la dirección y el mapa en las columnas o en logistica_entrega.
 */
export async function actualizarPedidoDeTarjeta(
  p: PedidoDeTarjeta,
  cambios: {
    detalle?: (actual: Record<string, any>) => Record<string, any>;
    direccion?: string | null;
    enlaceMapa?: string | null;
  }
): Promise<void> {
  const db = await clienteAdmin();
  if (!db) return;
  const ahora = new Date().toISOString();
  const comercio = db.schema("comun_comercio");
  if (p.tipo === "OTA") {
    const fila: Record<string, any> = { ota_actualizado_en: ahora };
    if (cambios.detalle) fila.ota_detalle_orden = cambios.detalle({ ...(p.ota.ota_detalle_orden ?? {}) });
    if (cambios.direccion) fila.ota_ubicacion_entrega = cambios.direccion;
    if (cambios.enlaceMapa) fila.ota_enlace_mapa = cambios.enlaceMapa;
    await comercio.from("com_orden_taller").update(fila).eq("ota_id", p.ota.ota_id);
    Object.assign(p.ota, fila);
    // La reserva vinculada también conserva la dirección confirmada.
    if (p.prf && (cambios.direccion || cambios.enlaceMapa)) {
      await actualizarPedidoDeTarjeta(
        { tipo: "PRF", ota: null, prf: p.prf },
        { direccion: cambios.direccion, enlaceMapa: cambios.enlaceMapa }
      ).catch(() => {});
    }
    return;
  }
  let det = { ...(p.prf.prf_detalle_proforma ?? {}) } as Record<string, any>;
  if (cambios.detalle) det = cambios.detalle(det);
  if (cambios.direccion || cambios.enlaceMapa) {
    const log = { ...(det.logistica_entrega ?? {}) } as Record<string, any>;
    if (cambios.direccion && !String(log.direccion || "").trim()) log.direccion = cambios.direccion;
    if (cambios.enlaceMapa && !String(log.enlace_mapa || "").trim()) log.enlace_mapa = cambios.enlaceMapa;
    det.logistica_entrega = log;
  }
  await comercio
    .from("com_proforma")
    .update({ prf_detalle_proforma: det, prf_actualizado_en: ahora })
    .eq("prf_id", p.prf.prf_id);
  p.prf.prf_detalle_proforma = det;
}

/**
 * Chat de WhatsApp del cliente de un pedido y número de la línea que lo atiende:
 *  1) el chat vinculado a la orden;
 *  2) el chat guardado en la reserva / enlace de pago;
 *  3) el chat de WhatsApp más reciente con el mismo teléfono del cliente.
 */
export async function resolverChatWhatsappDePedido(params: {
  ordenId?: string | null;
  ota?: Record<string, any> | null;
  prf?: Record<string, any> | null;
  negocio?: string | null;
}): Promise<{ conversacionId: string | null; lineaDigitos: string | null; canal: string | null }> {
  const vacio = { conversacionId: null, lineaDigitos: null, canal: null };
  const db = await clienteAdmin();
  if (!db) return vacio;
  const comercio = db.schema("comun_comercio");
  const agentes = db.schema("comun_agentes");

  let ota = params.ota ?? null;
  let prf: Record<string, any> | null = params.prf ?? null;
  const id = String(params.ordenId || "");
  try {
    if (!ota && !prf && RE_UUID.test(id)) {
      const { data } = await comercio
        .from("com_orden_taller")
        .select("*")
        .is("ota_eliminado_en", null)
        .or(`ota_id.eq.${id},ota_proforma_id.eq.${id}`)
        .limit(1)
        .maybeSingle();
      ota = data?.ota_id ? data : null;
    }
    if (!prf) {
      prf = await cargarProforma(db, String(ota?.ota_proforma_id || (!ota ? id : "") || ""));
    }
  } catch {
    // Continuar con lo que haya.
  }

  const detPrf = (prf?.prf_detalle_proforma ?? {}) as Record<string, any>;
  const negocio = String(params.negocio || ota?.ota_negocio || prf?.prf_negocio || "tinkay");
  const columnas = "cnv_id, cnv_canal, cnv_linea_whatsapp_id, cnv_negocio, cnv_eliminado_en";
  const cargarChat = async (cid: string) => {
    if (!RE_UUID.test(cid)) return null;
    const { data } = await agentes.from("agc_conversacion").select(columnas).eq("cnv_id", cid).maybeSingle();
    return data?.cnv_id && !data.cnv_eliminado_en ? data : null;
  };

  let chat: Record<string, any> | null = null;
  try {
    chat = await cargarChat(String(ota?.ota_conversacion_id || ""));
    if (!chat) chat = await cargarChat(String(detPrf.conversacion_id || detPrf.conversacionId || ""));
    if (!chat) {
      const tel9 =
        telefono9(ota?.ota_cliente_telefono) ||
        telefono9(detPrf.contacto?.whatsapp) ||
        telefono9(detPrf.contacto?.telefono);
      if (tel9) {
        const { data } = await agentes
          .from("agc_conversacion")
          .select(columnas)
          .eq("cnv_negocio", negocio)
          .eq("cnv_canal", "whatsapp")
          .is("cnv_eliminado_en", null)
          .or(`cnv_remitente_telefono.ilike.%${tel9},cnv_remitente_id.ilike.%${tel9}`)
          .order("cnv_actualizado_en", { ascending: false })
          .limit(1);
        chat = Array.isArray(data) && data[0]?.cnv_id ? data[0] : null;
      }
    }
  } catch {
    chat = null;
  }
  if (!chat) return vacio;

  let lineaDigitos: string | null = null;
  if (chat.cnv_canal === "whatsapp" && RE_UUID.test(String(chat.cnv_linea_whatsapp_id || ""))) {
    try {
      const { data } = await agentes
        .from("agc_linea_whatsapp")
        .select("lwa_numero_e164")
        .eq("lwa_id", chat.cnv_linea_whatsapp_id)
        .maybeSingle();
      const d = String(data?.lwa_numero_e164 || "").replace(/\D/g, "");
      lineaDigitos = d.length >= 9 ? d : null;
    } catch {
      lineaDigitos = null;
    }
  }
  return { conversacionId: String(chat.cnv_id), lineaDigitos, canal: String(chat.cnv_canal || "") || null };
}

/**
 * Dirección y enlace del mapa de un pedido. Si el pedido no los tiene (se agregaron en el chat
 * después de crearlo), los toma de la reserva o del chat de ESE pedido (mismo código, o misma
 * fecha de entrega).
 */
export async function obtenerUbicacionEntregaPedido(p: PedidoDeTarjeta): Promise<{
  direccion: string;
  enlaceMapa: string;
  desdeRespaldo: boolean;
}> {
  const base = datosBasePedido(p);
  let direccion = base.direccion;
  let enlaceMapa = base.enlaceMapa;
  let desdeRespaldo = false;

  // 1) Reserva vinculada a la orden de taller
  if (p.tipo === "OTA" && p.prf && (!direccion || !enlaceMapa)) {
    const dPrf = datosBasePedido({ tipo: "PRF", ota: null, prf: p.prf });
    if (!direccion && dPrf.direccion && !/^quito\s*-\s*ecuador$/i.test(dPrf.direccion)) {
      direccion = dPrf.direccion;
      desdeRespaldo = true;
    }
    if (!enlaceMapa && /^https?:\/\//i.test(dPrf.enlaceMapa)) {
      enlaceMapa = dPrf.enlaceMapa;
      desdeRespaldo = true;
    }
  }
  if (direccion && enlaceMapa) return { direccion, enlaceMapa, desdeRespaldo };

  // 2) Chat del pedido
  try {
    const db = await clienteAdmin();
    const chat = await resolverChatWhatsappDePedido({ ota: p.ota, prf: p.prf, negocio: base.negocio });
    if (db && chat.conversacionId) {
      const { data } = await db
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select("cnv_detalle_conversacion")
        .eq("cnv_id", chat.conversacionId)
        .maybeSingle();
      const dv = (data?.cnv_detalle_conversacion?.datos_venta ?? {}) as Record<string, any>;
      const codigoChat = String(dv.codigoPedido || "").trim();
      const fechaChat = String(dv.fechaEntrega || "").slice(0, 10);
      const mismoPedido =
        (codigoChat !== "" && codigoChat === base.codigo) ||
        (fechaChat !== "" && fechaChat === base.fechaEntrega);
      if (mismoPedido) {
        const dirChat = limpiarDireccionParaCliente(dv.direccionReferencia);
        const mapaChat = String(dv.ubicacionUrl || "").trim();
        if (!direccion && dirChat) {
          direccion = dirChat;
          desdeRespaldo = true;
        }
        if (!enlaceMapa && /^https?:\/\//i.test(mapaChat)) {
          enlaceMapa = mapaChat;
          desdeRespaldo = true;
        }
      }
    }
  } catch {
    // Sin respaldo.
  }
  return { direccion, enlaceMapa, desdeRespaldo };
}
