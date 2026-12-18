export const CATEGORIAS_GASTO = [
  { codigo: "FLORES_Y_ROSAS", etiqueta: "Flores y Rosas" },
  { codigo: "FOLLAJE", etiqueta: "Follaje" },
  { codigo: "INSUMOS_FLORALES", etiqueta: "Insumos Florales (Oasis, Vinil, Cintas)" },
  { codigo: "BASES_Y_JARROS", etiqueta: "Bases, Cajas y Jarros" },
  { codigo: "ENTREGAS_Y_TRANSPORTE", etiqueta: "Entregas, Taxi y Transporte" },
  { codigo: "SERVICIOS_BASICOS", etiqueta: "Servicios Básicos (Luz, Agua, Internet)" },
  { codigo: "LIMPIEZA_Y_OPERACION", etiqueta: "Limpieza y Operación" },
  { codigo: "COMISIONES", etiqueta: "Comisiones" },
  { codigo: "SERVICIOS_PROFESIONALES", etiqueta: "Servicios Profesionales" },
  { codigo: "OTROS", etiqueta: "Otros Gastos" },
] as const;

export type CategoriaGasto = string;

export interface CategoriaGastoItem {
  id: string;
  negocio: string;
  codigo: string;
  nombre: string;
  orden: number;
  activo: boolean;
}

export const METODOS_PAGO_GASTO = [
  { codigo: "TRANSFERENCIA", etiqueta: "Transferencia Bancaria" },
  { codigo: "DEUNA", etiqueta: "Deuna!" },
  { codigo: "EFECTIVO", etiqueta: "Efectivo" },
  { codigo: "TARJETA", etiqueta: "Tarjeta" },
  { codigo: "PAGO_SERVICIOS", etiqueta: "Pago de Servicios" },
  { codigo: "OTRO", etiqueta: "Otro" },
] as const;

export type MetodoPagoGasto = (typeof METODOS_PAGO_GASTO)[number]["codigo"];

export const ESTADOS_GASTO = [
  { codigo: "REGISTRADO", etiqueta: "Registrado" },
  { codigo: "VERIFICADO", etiqueta: "Verificado" },
  { codigo: "ANULADO", etiqueta: "Anulado" },
] as const;

export type EstadoGasto = (typeof ESTADOS_GASTO)[number]["codigo"];

export interface ProveedorGasto {
  id: string;
  secuencial: number;
  negocio: string;
  nombre: string;
  alias: string | null;
  rucCedula: string | null;
  telefono: string | null;
  email: string | null;
  banco: string | null;
  numeroCuenta: string | null;
  categoriaDefecto: CategoriaGasto;
  activo: boolean;
  creadoEn: string;
  actualizadoEn: string;
  totalGastado?: number;
  cantidadGastos?: number;
}

export interface GastoRegistro {
  id: string;
  secuencial: number;
  negocio: string;
  proveedorId: string | null;
  proveedorNombre: string | null;
  proveedorAlias: string | null;
  fechaGasto: string; // YYYY-MM-DD
  categoria: CategoriaGasto;
  descripcion: string;
  monto: number;
  comisionBancaria: number;
  ivaComision: number;
  montoTotal: number;
  metodoPago: MetodoPagoGasto;
  bancoOrigen: string | null;
  numeroComprobante: string | null;
  comprobanteUrl: string | null;
  estado: EstadoGasto;
  origenRegistro: "MANUAL" | "IA_RECIBO" | "WHATSAPP_IMPORT";
  notas: string | null;
  registradoPorId: string | null;
  registradoPorNombre: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export interface ResultadoLecturaIaGasto {
  fechaGasto: string | null;
  proveedorNombre: string | null;
  proveedorAlias: string | null;
  proveedorRucCedula: string | null;
  proveedorBanco: string | null;
  proveedorCuenta: string | null;
  monto: number | null;
  comisionBancaria: number | null;
  ivaComision: number | null;
  montoTotal: number | null;
  metodoPago: MetodoPagoGasto;
  bancoOrigen: string | null;
  numeroComprobante: string | null;
  categoriaSugerida: CategoriaGasto;
  descripcionSugerida: string | null;
  proveedorExistenteId: string | null;
  proveedorExistenteNombre: string | null;
  comprobanteUrl?: string | null;
  modeloIa: string;
}

export function etiquetarCategoriaGasto(
  codigo: string | null | undefined,
  categoriasPersonalizadas?: Array<{ codigo: string; nombre: string }>
): string {
  if (!codigo) return "Otros Gastos";
  const personalizada = categoriasPersonalizadas?.find((c) => c.codigo === codigo);
  if (personalizada) return personalizada.nombre;
  const encontrado = CATEGORIAS_GASTO.find((c) => c.codigo === codigo);
  return encontrado ? encontrado.etiqueta : codigo;
}

export function etiquetarMetodoPagoGasto(codigo: string | null | undefined): string {
  const encontrado = METODOS_PAGO_GASTO.find((m) => m.codigo === codigo);
  return encontrado ? encontrado.etiqueta : codigo || "Otro";
}

export function obtenerFechaHoyEcuadorYmdGasto(): string {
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

export function normalizarTextoComparacionGasto(valor: string | null | undefined): string {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
