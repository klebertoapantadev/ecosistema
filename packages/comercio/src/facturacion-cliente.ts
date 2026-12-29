/**
 * Datos de facturación que el cliente llena en su enlace (/factura/[token]).
 * Módulo puro (sin servidor): tipos, validación y textos compartidos por el formulario público,
 * el pedido, el chat y Carolina.
 */

import { errorCampo, type TipoIdentificacion } from "./componentes/checkout/validacion";

export interface DatosFacturacionCliente {
  razonSocial: string;
  tipoIdentificacion: TipoIdentificacion;
  identificacion: string;
  telefono: string;
  correo: string;
  direccion: string;
  /** Fecha en que el cliente los envió desde su enlace. */
  enviadoEn?: string | null;
}

export type CampoDatosFacturacion = "razonSocial" | "identificacion" | "telefono" | "correo" | "direccion";

/** Cédula (10 dígitos), RUC (13) o pasaporte, según lo que se escribió. */
export function detectarTipoIdentificacion(valor: string | null | undefined): TipoIdentificacion {
  const v = String(valor || "").replace(/\s/g, "");
  if (/^\d{13}$/.test(v)) return "ruc";
  if (/^\d{10}$/.test(v)) return "cedula";
  return /^\d+$/.test(v) && v.length <= 10 ? "cedula" : "pasaporte";
}

/** Lee los datos guardados (camelCase o snake_case); null si no hay nada útil. */
export function normalizarDatosFacturacionCliente(raw: unknown): DatosFacturacionCliente | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const txt = (...claves: string[]) => {
    for (const c of claves) {
      const v = r[c];
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    return "";
  };
  const identificacion = txt("identificacion");
  const razonSocial = txt("razonSocial", "razon_social", "nombre");
  if (!identificacion && !razonSocial) return null;
  const tipoRaw = txt("tipoIdentificacion", "tipo_identificacion");
  const tipo: TipoIdentificacion =
    tipoRaw === "ruc" || tipoRaw === "cedula" || tipoRaw === "pasaporte"
      ? tipoRaw
      : detectarTipoIdentificacion(identificacion);
  return {
    razonSocial,
    tipoIdentificacion: tipo,
    identificacion,
    telefono: txt("telefono"),
    correo: txt("correo", "email"),
    direccion: txt("direccion"),
    enviadoEn: txt("enviadoEn", "enviado_en") || null,
  };
}

/** Errores por campo (vacío = datos válidos). Todos los campos son obligatorios. */
export function validarDatosFacturacionCliente(
  datos: Partial<DatosFacturacionCliente>
): Partial<Record<CampoDatosFacturacion, string>> {
  const tipo = limpiarDatosFacturacionCliente(datos).tipoIdentificacion;
  const opciones = { tipoIdentificacion: tipo, direccionObligatoria: true };
  const errores: Partial<Record<CampoDatosFacturacion, string>> = {};
  // Los mensajes del checkout tutean; aquí se trata de usted, como en el resto del formulario.
  const deUsted = (m: string) =>
    m
      .replace("La pasarela exige una dirección.", "Escriba la dirección para la factura.")
      .replace(/^Escribe /, "Escriba ")
      .replace(/^Revisa tu /, "Revise su ");
  const e1 = errorCampo("razonSocial", String(datos.razonSocial || ""), opciones);
  if (e1) errores.razonSocial = deUsted(e1);
  const e2 = errorCampo("identificacion", String(datos.identificacion || "").replace(/\s/g, ""), opciones);
  if (e2) errores.identificacion = deUsted(e2);
  const e3 = errorCampo("telefono", String(datos.telefono || ""), opciones);
  if (e3) errores.telefono = deUsted(e3);
  const e4 = errorCampo("email", String(datos.correo || ""), opciones);
  if (e4) errores.correo = deUsted(e4);
  const e5 = errorCampo("direccion", String(datos.direccion || ""), opciones);
  if (e5) errores.direccion = deUsted(e5);
  return errores;
}

/** Datos limpios para guardar (sin espacios de más y con el tipo de identificación correcto). */
export function limpiarDatosFacturacionCliente(datos: Partial<DatosFacturacionCliente>): DatosFacturacionCliente {
  const identificacion = String(datos.identificacion || "").replace(/\s/g, "").toUpperCase();
  // Pasaporte solo si así lo eligió y no son 10 o 13 dígitos; si no, se deduce del número.
  const tipo: TipoIdentificacion =
    datos.tipoIdentificacion === "pasaporte" && !/^\d{10}(?:\d{3})?$/.test(identificacion)
      ? "pasaporte"
      : detectarTipoIdentificacion(identificacion);
  return {
    razonSocial: String(datos.razonSocial || "").replace(/\s+/g, " ").trim(),
    tipoIdentificacion: tipo,
    identificacion,
    telefono: String(datos.telefono || "").replace(/\s+/g, " ").trim(),
    correo: String(datos.correo || "").trim().toLowerCase(),
    direccion: String(datos.direccion || "").replace(/\s+/g, " ").trim(),
    enviadoEn: datos.enviadoEn ?? null,
  };
}

/** Forma en que se guardan en el pedido (prf_detalle_proforma / ota_detalle_orden `.facturacion`). */
export function facturacionParaPedido(
  d: DatosFacturacionCliente,
  origen: "FORMULARIO_CLIENTE" | "CHAT" = "FORMULARIO_CLIENTE"
): Record<string, string | null> {
  return {
    razon_social: d.razonSocial,
    tipo_identificacion: d.tipoIdentificacion,
    identificacion: d.identificacion,
    telefono: d.telefono,
    correo: d.correo,
    direccion: d.direccion,
    enviado_en: d.enviadoEn ?? null,
    origen,
  };
}

const ETIQUETA_TIPO: Record<TipoIdentificacion, string> = {
  cedula: "Cédula",
  ruc: "RUC",
  pasaporte: "Pasaporte",
};

/** Resumen de una línea por dato, para notas internas y el panel. */
export function resumenDatosFacturacionCliente(d: DatosFacturacionCliente): string {
  return [
    `Nombre / razón social: ${d.razonSocial}`,
    `${ETIQUETA_TIPO[d.tipoIdentificacion] || "Identificación"}: ${d.identificacion}`,
    `Teléfono: ${d.telefono}`,
    `Correo: ${d.correo}`,
    `Dirección: ${d.direccion}`,
  ].join("\n");
}

/**
 * El cliente pide factura ("me ayuda con una factura", "y la factura por favor", "necesito
 * facturar"). No cuenta "factura" dentro de otras palabras ni preguntas de precio con IVA.
 */
export function detectarSolicitudFacturaCliente(texto: string | null | undefined): boolean {
  const t = String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!t.trim()) return false;
  if (!/\b(?:factura(?:s|r|rme|rle|rnos|cion)?|facturen|facture)\b/.test(t)) return false;
  // "No necesito factura", "sin factura", "no hace falta la factura": no la pide.
  const noLaQuiere =
    /\bsin\s+(?:la\s+)?factura\b/.test(t) ||
    /\bno\s+(?:\w+\s+){0,2}(?:necesito|necesitamos|requiero|requerimos|quiero|queremos|ocupo|hace\s+falta|es\s+necesari[oa]|me\s+hace\s+falta|importa)\s+(?:\w+\s+){0,2}factura/.test(
      t
    ) ||
    /\bno\s+(?:\w+\s+){0,1}(?:hace\s+falta|es\s+necesari[oa])\b/.test(t);
  return !noLaQuiere;
}

/**
 * El mensaje solo pide la factura (corto y sin otra consulta: precio, envío, pago, fotos…).
 * Entonces se responde directo con el enlace; si trae más cosas, responde Carolina con todo.
 */
export function esMensajeSoloFactura(texto: string | null | undefined): boolean {
  const t = String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!detectarSolicitudFacturaCliente(t) || t.length > 110) return false;
  return !/(precio|cuest|cuanto|valor|costo|\biva\b|envio|entrega|hora|foto|catalog|disponib|arreglo|ramo|flores|transfer|tarjeta|direccion|ubicacion|cambi|cancel|devol)/.test(
    t
  );
}

/**
 * Al confirmar la entrega se limpian los datos del pedido en el chat. Si el cliente pidió factura
 * y aún no se emite, esto es lo que se conserva para que no se olvide (alerta "Factura").
 */
export function facturaPendienteAlCerrarPedido(dv: Record<string, unknown> | null | undefined): {
  pendiente: boolean;
  conservar: Record<string, unknown>;
} {
  const d = (dv ?? {}) as Record<string, unknown>;
  const pendiente = Boolean(d.facturaSolicitada) && !d.facturaEmitida;
  if (!pendiente) return { pendiente: false, conservar: {} };
  const datos = normalizarDatosFacturacionCliente(d.datosFacturacion);
  return {
    pendiente: true,
    conservar: {
      facturaSolicitada: true,
      ...(datos ? { datosFacturacion: datos } : {}),
      alertaAtencionHumana: true,
      alertaAtencionHumanaTipo: "FACTURA_PENDIENTE",
      alertaAtencionHumanaMotivo: datos?.identificacion
        ? "Pedido entregado: falta emitir la factura (el cliente ya envió sus datos)."
        : "Pedido entregado: el cliente pidió factura y aún no envía sus datos (envíele el enlace con /Factura).",
      alertaAtencionHumanaRevisada: false,
    },
  };
}

/** Mensaje para el cliente con el enlace del formulario. */
export function textoMensajeEnlaceFacturacion(
  url: string,
  opciones: { condolencias?: boolean } = {}
): string {
  return (
    `Con gusto${opciones.condolencias ? "" : " 😊"}. Para emitir su factura, por favor complete sus datos ` +
    `(nombre o razón social, cédula o RUC, teléfono, correo y dirección) en este enlace:\n${url}`
  );
}

/** Mensaje cuando el cliente vuelve a pedir la factura y ya envió sus datos. */
export const MENSAJE_FACTURA_DATOS_YA_RECIBIDOS =
  "Ya tenemos sus datos de facturación 🙏 En cuanto emitamos su factura se la enviamos por este medio y a su correo.";

/** Factura emitida hace poco (15 días) para este chat; null si no hay o es de una compra anterior. */
export function facturaEmitidaVigente(
  raw: unknown,
  ahora: Date = new Date()
): { numero: string | null } | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const en = Date.parse(String(f.emitidaEn || ""));
  if (!Number.isFinite(en) || ahora.getTime() - en > 15 * 24 * 3600 * 1000) return null;
  return { numero: typeof f.numero === "string" && f.numero.trim() ? f.numero.trim() : null };
}

/** Mensaje cuando el cliente pregunta por una factura que ya se emitió. */
export function textoFacturaYaEmitida(numero: string | null): string {
  return (
    `Su factura${numero ? ` N° ${numero}` : ""} ya fue emitida 🙏 Se envía al correo que nos dejó. ` +
    "Si no la encuentra (revise también correo no deseado), avísenos y se la reenviamos por este medio."
  );
}

/** Enlace público del formulario. */
export function urlFormularioFacturacion(origen: string, token: string): string {
  return `${String(origen || "https://www.tinkay.net").replace(/\/+$/, "")}/factura/${encodeURIComponent(token)}`;
}
