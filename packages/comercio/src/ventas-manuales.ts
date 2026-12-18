export const TIPOS_ARREGLO_VENTA = [
  { codigo: "BOUQUET", etiqueta: "Bouquet" },
  { codigo: "BOUQUET_COREANO", etiqueta: "Bouquet Coreano" },
  { codigo: "BOX_FLORAL", etiqueta: "Box Floral" },
  { codigo: "RAMO", etiqueta: "Ramo" },
  { codigo: "ARREGLO_FLORAL", etiqueta: "Arreglo Floral" },
  { codigo: "ABANICO", etiqueta: "Abanico" },
  { codigo: "CONDOLENCIAS", etiqueta: "Condolencias" },
  { codigo: "PEDESTAL", etiqueta: "Pedestal / Trípode" },
  { codigo: "OTRO", etiqueta: "Otro" },
] as const;

const ETIQUETAS_ARREGLO_LEGADO: Record<string, string> = {
  FLORERO: "Arreglo en Florero",
  CORONA: "Corona Fúnebre",
  DETALLE_EXTRAS: "Detalle / Extras",
  EVENTO_DECORACION: "Evento / Decoración",
  POR_CLASIFICAR: "Por clasificar",
};

export type TipoArregloVenta = (typeof TIPOS_ARREGLO_VENTA)[number]["codigo"];

export const METODOS_PAGO_VENTA = [
  { codigo: "DEUNA", etiqueta: "Deuna!" },
  { codigo: "TRANSFERENCIA", etiqueta: "Transferencia Bancaria" },
  { codigo: "EFECTIVO", etiqueta: "Efectivo" },
  { codigo: "TARJETA_PAYPHONE", etiqueta: "Tarjeta / PayPhone" },
  { codigo: "TARJETA_PAGOPLUX", etiqueta: "Tarjeta / PagoPlux" },
  { codigo: "MIXTO", etiqueta: "Pago Mixto" },
  { codigo: "OTRO", etiqueta: "Otro" },
] as const;

export type MetodoPagoVenta = (typeof METODOS_PAGO_VENTA)[number]["codigo"];

export const CUENTAS_DESTINO_VENTA = [
  "Banco Pichincha ***9080 (Kleber Toapanta)",
  "DeUna! ***6230 (Kleber Toapanta)",
  "DeUna! ***6230 (Tinkay Floristeria)",
  "Produbanco 1*******119 (Kleber Toapanta)",
  "PayPhone Tinkay G&F",
  "PagoPlux Online",
  "Caja Efectivo Local",
  "Otra Cuenta",
] as const;

export const ORIGENES_VENTA = [
  { codigo: "LOCAL_DIRECTO", etiqueta: "Venta Directa Local" },
  { codigo: "PEDIDO", etiqueta: "Desde Pedido" },
  { codigo: "WHATSAPP_TRANSFERENCIA", etiqueta: "Transferencia WhatsApp" },
] as const;

export type OrigenVentaManual = (typeof ORIGENES_VENTA)[number]["codigo"];

export const ESTADOS_VENTA_MANUAL = [
  { codigo: "PENDIENTE_VALIDACION", etiqueta: "Pendiente Validar" },
  { codigo: "VALIDADA", etiqueta: "Validada 👍" },
  { codigo: "ANULADA", etiqueta: "Anulada" },
] as const;

export type EstadoVentaManual = (typeof ESTADOS_VENTA_MANUAL)[number]["codigo"];

export interface VentaManualRegistro {
  id: string;
  secuencial: number;
  negocio: string;
  origenVenta: OrigenVentaManual;
  ordenTallerId: string | null;
  codigoPedido: string | null;
  fechaVenta: string; // YYYY-MM-DD
  horaVenta: string | null; // HH:MM
  tipoArreglo: TipoArregloVenta | string;
  descripcion: string;
  clienteNombre: string | null;
  monto: number;
  recargoPasarela: number;
  montoTotal: number;
  metodoPago: MetodoPagoVenta;
  bancoOrigen: string | null;
  cuentaDestino: string | null;
  numeroComprobante: string | null;
  comprobanteUrl: string | null;
  estado: EstadoVentaManual;
  origenRegistro: "MANUAL" | "IA_COMPROBANTE" | "PWA_COMPARTIR" | "WHATSAPP_IMPORT";
  registradoPorId: string | null;
  registradoPorNombre: string | null;
  validadoPorId: string | null;
  validadoPorNombre: string | null;
  validadoEn: string | null;
  notas: string | null;
  fuenteWhatsapp: string | null;
  esCollage: boolean;
  creadoEn: string;
  actualizadoEn: string;
}

export interface PedidoVinculableResumen {
  id: string;
  codigo: string;
  clienteNombre: string;
  productoResumen: string;
  totalUsd: number;
  fechaEntrega: string | null;
  clasificacion: string | null;
}

export interface ResultadoLecturaIaVenta {
  fechaVenta: string | null;
  horaVenta: string | null;
  clienteNombre: string | null;
  monto: number | null;
  recargoPasarela: number | null;
  montoTotal: number | null;
  metodoPago: MetodoPagoVenta;
  bancoOrigen: string | null;
  cuentaDestino: string | null;
  numeroComprobante: string | null;
  tipoArregloSugerido: TipoArregloVenta | "POR_CLASIFICAR";
  descripcionSugerida: string | null;
  origenVentaSugerido: OrigenVentaManual;
  esCollage: boolean;
  fechaContableDiferente: string | null;
  comprobanteUrl?: string | null;
  modeloIa: string;
}

export function etiquetarTipoArregloVenta(codigo: string | null | undefined): string {
  const encontrado = TIPOS_ARREGLO_VENTA.find((t) => t.codigo === codigo);
  if (encontrado) return encontrado.etiqueta;
  if (codigo && ETIQUETAS_ARREGLO_LEGADO[codigo]) return ETIQUETAS_ARREGLO_LEGADO[codigo];
  return codigo || "Por clasificar";
}

export function etiquetarMetodoPagoVenta(codigo: string | null | undefined): string {
  const encontrado = METODOS_PAGO_VENTA.find((m) => m.codigo === codigo);
  return encontrado ? encontrado.etiqueta : codigo || "Otro";
}

export function etiquetarOrigenVenta(codigo: string | null | undefined): string {
  const encontrado = ORIGENES_VENTA.find((o) => o.codigo === codigo);
  return encontrado ? encontrado.etiqueta : codigo || "Venta Local";
}

export function etiquetarEstadoVentaManual(codigo: string | null | undefined): string {
  const encontrado = ESTADOS_VENTA_MANUAL.find((e) => e.codigo === codigo);
  return encontrado ? encontrado.etiqueta : codigo || "Pendiente Validar";
}

export function obtenerFechaHoyEcuadorYmdVenta(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function obtenerHoraAhoraEcuadorHmVenta(): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Guayaquil",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(11, 16);
  }
}
