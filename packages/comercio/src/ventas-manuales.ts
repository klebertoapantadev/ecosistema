export const CATEGORIAS_VENTA = [
  {
    codigo: "FLORISTERIA_OCASIONES",
    etiqueta: "Floristería / Ocasiones",
    color: "#0D9488",
    fondo: "#F0FDFA",
    borde: "#99F6E4",
  },
  {
    codigo: "EXEQUIALES",
    etiqueta: "Exequiales",
    color: "#6D28D9",
    fondo: "#F5F3FF",
    borde: "#DDD6FE",
  },
  {
    codigo: "CONDOLENCIAS",
    etiqueta: "Condolencias",
    color: "#334155",
    fondo: "#F1F5F9",
    borde: "#CBD5E1",
  },
  {
    codigo: "EVENTOS",
    etiqueta: "Eventos",
    color: "#BE185D",
    fondo: "#FDF2F8",
    borde: "#FBCFE8",
  },
  {
    codigo: "COBRO_CXC",
    etiqueta: "Cobro Valores Pendientes",
    color: "#B45309",
    fondo: "#FFFBEB",
    borde: "#FDE68A",
  },
  {
    codigo: "OTROS",
    etiqueta: "Otros",
    color: "#6B6259",
    fondo: "#F7F5F2",
    borde: "#E6DFD5",
  },
] as const;

export type CategoriaVenta = (typeof CATEGORIAS_VENTA)[number]["codigo"];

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
  SET_CONDOLENCIAS: "Set Condolencias (3 arreglos)",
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
  { codigo: "CONVENIO_IESS", etiqueta: "Convenio Exequiales" },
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
  { codigo: "EXEQUIALES_IESS", etiqueta: "Exequiales IESS" },
  { codigo: "COBRO_CXC", etiqueta: "Cobro Valores Pendientes" },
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
  categoriaVenta: CategoriaVenta | string;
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
  origenRegistro:
    | "MANUAL"
    | "IA_COMPROBANTE"
    | "PWA_COMPARTIR"
    | "WHATSAPP_IMPORT"
    | "EXEQUIALES_AUTO"
    | "CREDITO_AUTO"
    | "PEDIDO_AUTO";
  registradoPorId: string | null;
  registradoPorNombre: string | null;
  validadoPorId: string | null;
  validadoPorNombre: string | null;
  validadoEn: string | null;
  notas: string | null;
  fuenteWhatsapp: string | null;
  esCollage: boolean;
  esExequialAuto?: boolean;
  esCreditoAuto?: boolean;
  esPedidoAuto?: boolean;
  saldoPendienteCredito?: number | null;
  entregaExequialId?: string | null;
  salaServicio?: string | null;
  coordinadorNombre?: string | null;
  facturaReferencia?: string | null;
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
  categoriaVentaSugerida?: CategoriaVenta;
  descripcionSugerida: string | null;
  origenVentaSugerido: OrigenVentaManual;
  esCollage: boolean;
  fechaContableDiferente: string | null;
  comprobanteUrl?: string | null;
  modeloIa: string;
}

export function etiquetarCategoriaVenta(codigo: string | null | undefined): string {
  const encontrado = CATEGORIAS_VENTA.find((c) => c.codigo === codigo);
  return encontrado ? encontrado.etiqueta : "Floristería / Ocasiones";
}

export function obtenerEstilosCategoriaVenta(codigo: string | null | undefined): {
  etiqueta: string;
  color: string;
  fondo: string;
  borde: string;
} {
  const encontrado = CATEGORIAS_VENTA.find((c) => c.codigo === codigo);
  return encontrado || CATEGORIAS_VENTA[0];
}

export function inferirCategoriaPorTipoArreglo(tipoArreglo: string | null | undefined): CategoriaVenta {
  const clean = String(tipoArreglo || "").trim().toUpperCase();
  if (clean === "CONDOLENCIAS" || clean === "PEDESTAL" || clean === "CORONA") {
    return "CONDOLENCIAS";
  }
  if (clean === "SET_CONDOLENCIAS" || clean === "EXEQUIALES") {
    return "EXEQUIALES";
  }
  if (clean === "EVENTO_DECORACION" || clean === "EVENTOS") {
    return "EVENTOS";
  }
  return "FLORISTERIA_OCASIONES";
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
