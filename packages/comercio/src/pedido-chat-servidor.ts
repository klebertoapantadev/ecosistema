/**
 * Utilidades de servidor (sin "use server": no se exponen como acciones) para ubicar el pedido
 * de una tarjeta y el chat de WhatsApp del cliente, con permisos de servidor.
 */

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function clienteAdmin(): Promise<any | null> {
  const { crearClienteAdmin } = await import("@eco/supabase/servidor");
  return crearClienteAdmin() ?? null;
}

/**
 * Orden de taller ligada a la tarjeta. Acepta el token de la tarjeta o el id de la orden, de la
 * proforma o de la entrega (los enlaces antiguos usan un id como token). Si no la encuentra,
 * pregunta a com_fn_obtener_tarjeta_publica por el id de la orden.
 */
export async function buscarOrdenTallerDeTarjeta(
  tokenVista: string,
  ordenId?: string | null
): Promise<Record<string, any> | null> {
  const db = await clienteAdmin();
  if (!db) return null;
  const tabla = () =>
    db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select("*")
      .is("ota_eliminado_en", null)
      .order("ota_creado_en", { ascending: false })
      .limit(1);
  const porId = async (id: string) => {
    if (!RE_UUID.test(id)) return null;
    const { data } = await tabla()
      .or(`ota_id.eq.${id},ota_proforma_id.eq.${id},ota_entrega_id.eq.${id}`)
      .maybeSingle();
    return data?.ota_id ? data : null;
  };

  const token = String(tokenVista || "").trim();
  if (ordenId) {
    const o = await porId(String(ordenId)).catch(() => null);
    if (o) return o;
  }
  if (token) {
    const { data } = await tabla().eq("ota_tarjeta_token", token).maybeSingle();
    if (data?.ota_id) return data;
    const o = await porId(token).catch(() => null);
    if (o) return o;
    try {
      const { data: pub } = await db
        .schema("comun_comercio")
        .rpc("com_fn_obtener_tarjeta_publica", { p_token: token, p_sumar_vista: false });
      const id = String(pub?.ordenId || "");
      if (pub?.ok && id && id !== String(ordenId || "")) {
        const o2 = await porId(id).catch(() => null);
        if (o2) return o2;
      }
    } catch {
      // Sin más opciones.
    }
  }
  return null;
}

/** Últimos 9 dígitos de un teléfono (sirve para 09..., 5939... y +593 9...). */
function telefono9(valor: unknown): string {
  const d = String(valor ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
}

/**
 * Chat de WhatsApp del cliente de un pedido y número de la línea que lo atiende:
 *  1) el chat vinculado al pedido;
 *  2) el chat guardado en la proforma (enlace de pago creado desde el chat);
 *  3) el chat de WhatsApp más reciente con el mismo teléfono del cliente.
 */
export async function resolverChatWhatsappDePedido(params: {
  ordenId?: string | null;
  ota?: Record<string, any> | null;
  negocio?: string | null;
}): Promise<{ conversacionId: string | null; lineaDigitos: string | null; canal: string | null }> {
  const vacio = { conversacionId: null, lineaDigitos: null, canal: null };
  const db = await clienteAdmin();
  if (!db) return vacio;
  const comercio = db.schema("comun_comercio");
  const agentes = db.schema("comun_agentes");

  let ota = params.ota ?? null;
  let prf: Record<string, any> | null = null;
  const id = String(params.ordenId || "");
  try {
    if (!ota && RE_UUID.test(id)) {
      const { data } = await comercio
        .from("com_orden_taller")
        .select("*")
        .is("ota_eliminado_en", null)
        .or(`ota_id.eq.${id},ota_proforma_id.eq.${id}`)
        .limit(1)
        .maybeSingle();
      ota = data?.ota_id ? data : null;
    }
    const prfId = String(ota?.ota_proforma_id || (!ota ? id : "") || "");
    if (RE_UUID.test(prfId)) {
      const { data } = await comercio
        .from("com_proforma")
        .select("*")
        .eq("prf_id", prfId)
        .maybeSingle();
      prf = data?.prf_id ? data : null;
    }
  } catch {
    // Continuar con lo que haya.
  }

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
    if (!chat) chat = await cargarChat(String(prf?.prf_detalle_proforma?.conversacion_id || ""));
    if (!chat) {
      const tel9 =
        telefono9(ota?.ota_cliente_telefono) ||
        telefono9(prf?.prf_cliente_telefono) ||
        telefono9(prf?.prf_detalle_proforma?.cliente_telefono);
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

/**
 * Dirección y enlace del mapa de un pedido. Si la orden no los tiene (se agregaron en el chat
 * después de crear el pedido), los toma del enlace de pago o del chat de ESE pedido
 * (mismo código, o misma fecha de entrega si el chat aún no guarda el código).
 */
export async function obtenerUbicacionEntregaPedido(ota: Record<string, any>): Promise<{
  direccion: string;
  enlaceMapa: string;
  desdeRespaldo: boolean;
}> {
  let direccion = limpiarDireccionParaCliente(ota?.ota_ubicacion_entrega);
  let enlaceMapa = String(ota?.ota_enlace_mapa || "").trim();
  if (direccion && enlaceMapa) return { direccion, enlaceMapa, desdeRespaldo: false };
  let desdeRespaldo = false;
  const db = await clienteAdmin();
  if (!db) return { direccion, enlaceMapa, desdeRespaldo };

  // 1) Enlace de pago (proforma)
  try {
    const prfId = String(ota?.ota_proforma_id || "");
    if (RE_UUID.test(prfId)) {
      const { data } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("prf_detalle_proforma")
        .eq("prf_id", prfId)
        .maybeSingle();
      const log = (data?.prf_detalle_proforma?.logistica_entrega ?? {}) as Record<string, any>;
      const dirPrf = limpiarDireccionParaCliente(primerTexto(log.direccion, log.direccion_referencia, log.referencia));
      const mapaPrf = primerTexto(log.enlace_mapa, log.ubicacion_url, log.url_mapa, log.mapa_url);
      if (!direccion && dirPrf && !/^quito\s*-\s*ecuador$/i.test(dirPrf)) {
        direccion = dirPrf;
        desdeRespaldo = true;
      }
      if (!enlaceMapa && /^https?:\/\//i.test(mapaPrf)) {
        enlaceMapa = mapaPrf;
        desdeRespaldo = true;
      }
    }
  } catch {
    // Seguir con el chat.
  }
  if (direccion && enlaceMapa) return { direccion, enlaceMapa, desdeRespaldo };

  // 2) Chat del pedido
  try {
    const chat = await resolverChatWhatsappDePedido({ ota, negocio: ota?.ota_negocio });
    if (chat.conversacionId) {
      const { data } = await db
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select("cnv_detalle_conversacion")
        .eq("cnv_id", chat.conversacionId)
        .maybeSingle();
      const dv = (data?.cnv_detalle_conversacion?.datos_venta ?? {}) as Record<string, any>;
      const codigoChat = String(dv.codigoPedido || "").trim();
      const fechaChat = String(dv.fechaEntrega || "").slice(0, 10);
      const fechaOta = String(ota?.ota_fecha_entrega || "").slice(0, 10);
      const mismoPedido =
        (codigoChat !== "" && codigoChat === String(ota?.ota_codigo || "")) ||
        (fechaChat !== "" && fechaChat === fechaOta);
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
