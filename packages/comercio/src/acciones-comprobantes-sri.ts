"use server";

// Bandeja de comprobantes SRI que necesitan atención del operador (PLT-006):
// borradores (consumidor final de más de USD 50 sin datos del comprador), devueltos por
// el SRI, con error y en espera. Toda escritura pasa por las RPC de comun_facturacion,
// que validan el rol con la sesión del usuario (seg_fn_es_operador_o_admin_negocio).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { crearClienteServidor } from "@eco/supabase/servidor";
import { normalizarIdentificadorNegocio } from "./utils/negocio";

export type EstadoComprobanteSri =
  | "BORRADOR"
  | "PENDIENTE"
  | "RECIBIDO"
  | "AUTORIZADO"
  | "DEVUELTO"
  | "NO_AUTORIZADO"
  | "ERROR"
  | "ANULADO";

export interface MensajeSriComprobante {
  identificador: string;
  mensaje: string;
  informacionAdicional: string | null;
  tipo: string;
}

export interface CompradorComprobanteSri {
  tipo_identificacion: string;
  identificacion: string;
  razon_social: string;
  direccion?: string | null;
  correo?: string | null;
  telefono?: string | null;
}

export interface ComprobantePorAtenderSri {
  id: string;
  tipo: string;
  estado: EstadoComprobanteSri;
  ambiente: number | null;
  numero: string | null;
  fechaEmision: string | null;
  creadoEn: string;
  importeTotal: number;
  comprador: CompradorComprobanteSri | null;
  mensajes: MensajeSriComprobante[];
  transaccionPagoId: string | null;
}

const ESTADOS_POR_ATENDER: EstadoComprobanteSri[] = [
  "BORRADOR",
  "DEVUELTO",
  "NO_AUTORIZADO",
  "ERROR",
  "PENDIENTE",
  "RECIBIDO",
];

function errorLegible(error: any, porDefecto: string): string {
  const texto = String(error?.message || "").trim();
  if (error?.code === "42501" || /no autorizado/i.test(texto)) {
    return "Tu usuario no tiene permiso de operador o administrador para facturar en este negocio.";
  }
  if (error?.code === "PGRST106") {
    return "El esquema de facturación no está expuesto en la API de Supabase (comun_facturacion).";
  }
  return texto || porDefecto;
}

export async function listarComprobantesPorAtenderSriAction(
  negocio: string,
): Promise<{ ok: true; comprobantes: ComprobantePorAtenderSri[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarIdentificadorNegocio(negocio).principal;
    const supabase: any = await crearClienteServidor();
    const { data, error } = await supabase
      .schema("comun_facturacion")
      .from("fac_comprobante")
      .select(
        "cmp_id, cmp_tipo, cmp_estado, cmp_ambiente, cmp_establecimiento, cmp_punto_emision, cmp_numero, cmp_fecha_emision, cmp_creado_en, cmp_importe_total, cmp_comprador, cmp_mensajes_sri, cmp_transaccion_pago_id",
      )
      .eq("cmp_negocio", neg)
      .in("cmp_estado", ESTADOS_POR_ATENDER)
      .order("cmp_creado_en", { ascending: false })
      .limit(100);
    if (error) return { ok: false, error: errorLegible(error, "No se pudo leer los comprobantes.") };

    const comprobantes: ComprobantePorAtenderSri[] = (data || []).map((f: any) => ({
      id: String(f.cmp_id),
      tipo: String(f.cmp_tipo || "01"),
      estado: f.cmp_estado as EstadoComprobanteSri,
      ambiente: f.cmp_ambiente ?? null,
      numero:
        f.cmp_numero != null
          ? `${f.cmp_establecimiento || "001"}-${f.cmp_punto_emision || "001"}-${String(f.cmp_numero).padStart(9, "0")}`
          : null,
      fechaEmision: f.cmp_fecha_emision ?? null,
      creadoEn: String(f.cmp_creado_en),
      importeTotal: Number(f.cmp_importe_total || 0),
      comprador: f.cmp_comprador && typeof f.cmp_comprador === "object" ? f.cmp_comprador : null,
      mensajes: Array.isArray(f.cmp_mensajes_sri) ? f.cmp_mensajes_sri : [],
      transaccionPagoId: f.cmp_transaccion_pago_id ?? null,
    }));
    return { ok: true, comprobantes };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo leer los comprobantes." };
  }
}

const esquemaComprador = z
  .object({
    tipo_identificacion: z.enum(["04", "05", "06", "07"]),
    identificacion: z.string().trim().max(20),
    razon_social: z.string().trim().max(300),
    direccion: z.string().trim().max(300).optional().default(""),
    correo: z
      .union([z.literal(""), z.string().trim().email("Correo del comprador inválido.")])
      .optional()
      .default(""),
    telefono: z.string().trim().max(30).optional().default(""),
  })
  .superRefine((c, ctx) => {
    if (c.tipo_identificacion === "07") return;
    if (c.tipo_identificacion === "05" && !/^[0-9]{10}$/.test(c.identificacion)) {
      ctx.addIssue({ code: "custom", message: "La cédula debe tener 10 dígitos." });
    }
    if (c.tipo_identificacion === "04" && !/^[0-9]{10}001$/.test(c.identificacion)) {
      ctx.addIssue({ code: "custom", message: "El RUC debe tener 13 dígitos y terminar en 001." });
    }
    if (c.tipo_identificacion === "06" && c.identificacion.length < 3) {
      ctx.addIssue({ code: "custom", message: "Ingresa el número de pasaporte." });
    }
    if (c.razon_social.length < 2) {
      ctx.addIssue({ code: "custom", message: "Ingresa el nombre o la razón social del comprador." });
    }
  });

function compradorParaRpc(c: z.infer<typeof esquemaComprador>): Record<string, string> {
  if (c.tipo_identificacion === "07") {
    return {
      tipo_identificacion: "07",
      identificacion: "9999999999999",
      razon_social: "CONSUMIDOR FINAL",
      correo: c.correo || "",
    };
  }
  return {
    tipo_identificacion: c.tipo_identificacion,
    identificacion: c.identificacion,
    razon_social: c.razon_social,
    direccion: c.direccion || "",
    correo: c.correo || "",
    telefono: c.telefono || "",
  };
}

async function leerImporte(supabase: any, id: string): Promise<number | null> {
  const { data } = await supabase
    .schema("comun_facturacion")
    .from("fac_comprobante")
    .select("cmp_importe_total")
    .eq("cmp_id", id)
    .maybeSingle();
  return data ? Number(data.cmp_importe_total || 0) : null;
}

/** Completa los datos del comprador de un borrador y lo envía al SRI. */
export async function emitirBorradorSriAction(entrada: {
  comprobanteId: string;
  comprador: CompradorComprobanteSri;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = esquemaComprador.safeParse(entrada.comprador);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message || "Datos del comprador inválidos." };
  try {
    const supabase: any = await crearClienteServidor();
    if (v.data.tipo_identificacion === "07") {
      const importe = await leerImporte(supabase, entrada.comprobanteId);
      if (importe !== null && importe > 50) {
        return {
          ok: false,
          error: "El SRI no acepta facturas a consumidor final de más de USD 50: ingresa la cédula, RUC o pasaporte.",
        };
      }
    }
    const { error } = await supabase.schema("comun_facturacion").rpc("fac_fn_emitir", {
      p_id: entrada.comprobanteId,
      p_comprador: compradorParaRpc(v.data),
    });
    if (error) return { ok: false, error: errorLegible(error, "No se pudo emitir la factura.") };
    revalidatePath("/panel/facturacion");
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo emitir la factura." };
  }
}

/** Vuelve a enviar al SRI un comprobante DEVUELTO o con ERROR (opcionalmente corrigiendo el comprador). */
export async function reintentarComprobanteSriAction(entrada: {
  comprobanteId: string;
  comprador?: CompradorComprobanteSri | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  let comprador: Record<string, string> | null = null;
  if (entrada.comprador) {
    const v = esquemaComprador.safeParse(entrada.comprador);
    if (!v.success) return { ok: false, error: v.error.issues[0]?.message || "Datos del comprador inválidos." };
    comprador = compradorParaRpc(v.data);
  }
  try {
    const supabase: any = await crearClienteServidor();
    const { error } = await supabase.schema("comun_facturacion").rpc("fac_fn_reintentar", {
      p_id: entrada.comprobanteId,
      p_comprador: comprador,
    });
    if (error) return { ok: false, error: errorLegible(error, "No se pudo reintentar el comprobante.") };
    revalidatePath("/panel/facturacion");
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo reintentar el comprobante." };
  }
}

/** Descarta un borrador que no se va a facturar (no consume secuencial). */
export async function descartarBorradorSriAction(
  comprobanteId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const supabase: any = await crearClienteServidor();
    const { error } = await supabase
      .schema("comun_facturacion")
      .rpc("fac_fn_descartar_borrador", { p_id: comprobanteId });
    if (error) return { ok: false, error: errorLegible(error, "No se pudo descartar el borrador.") };
    revalidatePath("/panel/facturacion");
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo descartar el borrador." };
  }
}

// ------------------------------------------------------------------------------
// Factura bajo demanda desde el pedido (Tinkay): una línea «Flores Naturales», IVA 0 %,
// por el valor total del pedido. El total lo toma la RPC de la base, nunca del navegador.
// Sin IA: es una RPC de base de datos. Regla temporal mientras Tinkay se califica como
// artesano; el concepto se cambia aquí.
const CONCEPTO_FACTURA_TINKAY = "Flores Naturales";
// ------------------------------------------------------------------------------

export interface FacturaPedidoSri {
  comprobanteId: string;
  estado: EstadoComprobanteSri;
  ambiente: number | null;
  numero: string | null;
  claveAcceso: string | null;
  total: number;
  comprador: CompradorComprobanteSri | null;
  mensajes: MensajeSriComprobante[];
  urlRide: string | null;
  urlXml: string | null;
}

const FORMAS_PAGO_SRI = ["01", "16", "19", "20"] as const;

export async function obtenerFacturaPedidoAction(
  negocio: string,
  pedidoId: string,
): Promise<{ ok: true; factura: FacturaPedidoSri | null } | { ok: false; error: string }> {
  try {
    const neg = normalizarIdentificadorNegocio(negocio).principal;
    const supabase: any = await crearClienteServidor();
    const { data, error } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_obtener_factura_pedido", { p_negocio: neg, p_proforma_id: pedidoId });
    if (error) return { ok: false, error: errorLegible(error, "No se pudo consultar la factura.") };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo consultar la factura.") };
    const f = data.factura;
    if (!f) return { ok: true, factura: null };

    // La RPC ya comprobó que la sesión es operador o administrador del negocio:
    // solo entonces se firman enlaces temporales al RIDE y al XML.
    let urlRide: string | null = null;
    let urlXml: string | null = null;
    if (f.estado === "AUTORIZADO" && (f.ride_ruta || f.xml_ruta)) {
      try {
        const { crearClienteAdmin } = await import("@eco/supabase/servidor");
        const admin: any = crearClienteAdmin();
        if (admin) {
          if (f.ride_ruta) {
            const r = await admin.storage.from("facturacion").createSignedUrl(String(f.ride_ruta), 600);
            urlRide = r?.data?.signedUrl ?? null;
          }
          if (f.xml_ruta) {
            const x = await admin.storage.from("facturacion").createSignedUrl(String(f.xml_ruta), 600);
            urlXml = x?.data?.signedUrl ?? null;
          }
        }
      } catch {
        // Sin enlaces: la factura igual se muestra con su número y estado
      }
    }

    return {
      ok: true,
      factura: {
        comprobanteId: String(f.comprobante_id),
        estado: f.estado as EstadoComprobanteSri,
        ambiente: f.ambiente ?? null,
        numero: f.numero ?? null,
        claveAcceso: f.clave_acceso ?? null,
        total: Number(f.total || 0),
        comprador: f.comprador && typeof f.comprador === "object" ? f.comprador : null,
        mensajes: Array.isArray(f.mensajes) ? f.mensajes : [],
        urlRide,
        urlXml,
      },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo consultar la factura." };
  }
}

export async function facturarPedidoBajoDemandaAction(entrada: {
  negocio: string;
  pedidoId: string;
  comprador: CompradorComprobanteSri;
  formaPago: string;
}): Promise<{ ok: true; numero: string | null; estado: string } | { ok: false; error: string }> {
  const v = esquemaComprador.safeParse(entrada.comprador);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message || "Datos del comprador inválidos." };
  const formaPago = (FORMAS_PAGO_SRI as readonly string[]).includes(entrada.formaPago) ? entrada.formaPago : "20";
  try {
    const neg = normalizarIdentificadorNegocio(entrada.negocio).principal;
    const supabase: any = await crearClienteServidor();
    const { data, error } = await supabase.schema("comun_comercio").rpc("com_fn_facturar_pedido_bajo_demanda", {
      p_negocio: neg,
      p_proforma_id: entrada.pedidoId,
      p_comprador: compradorParaRpc(v.data),
      p_forma_pago: formaPago,
      p_descripcion: CONCEPTO_FACTURA_TINKAY,
    });
    if (error) return { ok: false, error: errorLegible(error, "No se pudo emitir la factura.") };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo emitir la factura.") };
    revalidatePath("/panel/facturacion");
    // El chat del cliente queda con la factura registrada y sin la alerta "Factura".
    const { marcarFacturaEmitidaEnChatServidor } = await import("./facturacion-chat-servidor");
    await marcarFacturaEmitidaEnChatServidor({
      negocio: neg,
      pedidoId: entrada.pedidoId,
      numero: data.numero ?? null,
      estado: String(data.estado || "PENDIENTE"),
      razonSocial: v.data.razon_social,
      correo: v.data.correo ?? null,
    });
    return { ok: true, numero: data.numero ?? null, estado: String(data.estado || "PENDIENTE") };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo emitir la factura." };
  }
}
