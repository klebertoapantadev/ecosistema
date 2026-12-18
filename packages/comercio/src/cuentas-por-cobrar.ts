/**
 * Tipos y utilidades puras para Clientes con Crédito (VIP / Convenios) y Cuentas por Cobrar (CxC).
 * Sin dependencias de Next.js ni SDKs de servidor.
 */

export type TipoDeudorCxC = "CLIENTE_CREDITO" | "CONVENIO_EXEQUIALES";

export type EtiquetaCreditoCliente = "VIP" | "Corporativo" | "Convenio" | string;

export const FECHA_CORTE_EXEQUIALES_CXC = "2026-12-01";

export const ETIQUETAS_CREDITO_SUGERIDAS = ["VIP", "Corporativo", "Convenio"] as const;

export interface ItemPendienteCxC {
  id: string;
  tipoOrigen: "ORDEN_TALLER" | "ENTREGA_EXEQUIAL";
  deudorClave: string;
  tipoDeudor: TipoDeudorCxC;
  clienteId?: string | null;
  convenioCodigo?: string | null;
  deudorNombre: string;
  deudorTelefono?: string | null;
  etiquetaCredito?: string | null;
  codigo: string;
  fechaEntrega: string;
  descripcion: string;
  clasificacionPedido: string;
  estadoTaller?: string | null;
  estadoPago: "CREDITO_PENDIENTE" | "CREDITO_PARCIAL" | "CONVENIO_PENDIENTE";
  montoTotal: number;
  montoPagado: number;
  saldoPendiente: number;
  quincenaClave: string;
  quincenaEtiqueta: string;
  salaServicio?: string | null;
  destinatario?: string | null;
  esCargoRetroactivo?: boolean;
  ultimaFechaPago?: string | null;
  observaciones?: string | null;
}

export interface ResumenDeudorCxC {
  deudorClave: string;
  tipoDeudor: TipoDeudorCxC;
  clienteId?: string | null;
  convenioCodigo?: string | null;
  nombre: string;
  telefono?: string | null;
  correo?: string | null;
  etiquetaCredito?: string | null;
  cantidadPendientes: number;
  saldoPendienteTotal: number;
  fechaMasAntigua: string | null;
  fechaMasReciente: string | null;
  diasAntiguedadMax: number;
}

export interface ClienteCreditoCxC {
  id: string;
  directorioId?: string | null;
  nombre: string;
  telefono?: string | null;
  correo?: string | null;
  identificacion?: string | null;
  tieneCredito: boolean;
  etiquetaCredito: string | null;
  totalCompras: number;
  montoAcumulado: number;
}

export interface AbonoCxCAplicacionDetalle {
  id: string;
  tipoOrigen: "ORDEN_TALLER" | "ENTREGA_EXEQUIAL";
  ordenTallerId?: string | null;
  entregaId?: string | null;
  codigo: string;
  montoAplicado: number;
}

export interface AbonoCxCRegistro {
  id: string;
  secuencial?: number | null;
  tipoDeudor: TipoDeudorCxC;
  clienteId?: string | null;
  convenioCodigo?: string | null;
  deudorNombre: string;
  fechaPago: string;
  montoTotal: number;
  montoAplicado: number;
  metodoPago: string;
  bancoOrigen?: string | null;
  numeroComprobante?: string | null;
  comprobanteUrl?: string | null;
  observaciones?: string | null;
  registradoPorNombre?: string | null;
  creadoEn: string;
  aplicaciones: AbonoCxCAplicacionDetalle[];
}

export interface KpisCuentasPorCobrar {
  totalPorCobrar: number;
  clientesVipConSaldo: number;
  montoClientesVip: number;
  exequialesPendientesCantidad: number;
  exequialesPendientesMonto: number;
  cobradoMesActual: number;
}

export interface PanelCuentasPorCobrar {
  negocio: string;
  fechaCorteExequiales: string;
  tarifaExequialesUsd: number;
  esAdminCxC: boolean;
  puedeRegistrarCargoRetroactivo: boolean;
  usuarioActualNombre: string;
  resumenDeudores: ResumenDeudorCxC[];
  itemsPendientes: ItemPendienteCxC[];
  clientesCredito: ClienteCreditoCxC[];
  todosClientes: ClienteCreditoCxC[];
  abonos: AbonoCxCRegistro[];
  kpis: KpisCuentasPorCobrar;
}

const MESES_CORTOS_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

/**
 * Normaliza una fecha ISO o timestamptz a YYYY-MM-DD en zona horaria America/Guayaquil (-05:00).
 */
export function normalizarFechaEcuadorYmdCxC(valor?: string | null): string {
  const txt = String(valor || "").trim();
  if (!txt) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) {
    return txt;
  }
  const fecha = new Date(txt);
  if (Number.isNaN(fecha.getTime())) {
    const m = txt.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m?.[1]) return m[1];
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(fecha);
}

/**
 * Agrupa una fecha YYYY-MM-DD por quincena comercial en Ecuador (1-15 y 16-fin de mes).
 */
export function agruparQuincenaEcuador(fechaYmd: string): {
  clave: string;
  etiqueta: string;
} {
  const norm = normalizarFechaEcuadorYmdCxC(fechaYmd);
  const [anioStr, mesStr, diaStr] = norm.split("-");
  const anio = Number(anioStr) || 2026;
  const mesIdx = Math.max(0, Math.min(11, (Number(mesStr) || 1) - 1));
  const dia = Number(diaStr) || 1;
  const qNum = dia <= 15 ? 1 : 2;
  const mesNom = MESES_CORTOS_ES[mesIdx] || "Mes";
  return {
    clave: `${anioStr}-${mesStr}-Q${qNum}`,
    etiqueta: `${qNum === 1 ? "1ra" : "2da"} Quincena ${mesNom} ${anio}`,
  };
}

/**
 * Calcula días transcurridos entre fechaYmd y hoy en Ecuador.
 */
export function calcularDiasAntiguedadEcuador(
  fechaYmd?: string | null,
  hoyYmdOverride?: string
): number {
  if (!fechaYmd || !/^\d{4}-\d{2}-\d{2}$/.test(fechaYmd)) return 0;
  const hoyYmd = hoyYmdOverride || normalizarFechaEcuadorYmdCxC();
  const [ay = 2026, am = 1, ad = 1] = fechaYmd.split("-").map(Number);
  const [hy = 2026, hm = 1, hd = 1] = hoyYmd.split("-").map(Number);
  const tAnt = Date.UTC(ay, am - 1, ad);
  const tHoy = Date.UTC(hy, hm - 1, hd);
  return Math.max(0, Math.round((tHoy - tAnt) / (1000 * 60 * 60 * 24)));
}

/**
 * Construye un estado de cuenta claro y copiable para enviar al cliente por WhatsApp.
 */
export function construirTextoEstadoCuentaWhatsapp(
  deudor: ResumenDeudorCxC,
  items: ItemPendienteCxC[],
  nombreNegocio = "Tinkay Floristería"
): string {
  const filtrados = items
    .filter((it) => it.deudorClave === deudor.deudorClave && it.saldoPendiente > 0.005)
    .sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));

  const lineas: string[] = [
    `🌸 *Estado de Cuenta — ${nombreNegocio}*`,
    `Cliente / Convenio: *${deudor.nombre}*${deudor.etiquetaCredito ? ` (${deudor.etiquetaCredito})` : ""}`,
    "",
    `*Detalle pendiente (${filtrados.length} ${filtrados.length === 1 ? "orden" : "órdenes"}):*`,
  ];

  for (const it of filtrados) {
    const descCorta = it.descripcion.length > 65 ? `${it.descripcion.slice(0, 62)}...` : it.descripcion;
    const parcial =
      it.montoPagado > 0.005
        ? ` (Total $${it.montoTotal.toFixed(2)} · Abonado $${it.montoPagado.toFixed(2)} · Saldo *$${it.saldoPendiente.toFixed(2)}*)`
        : ` — *$${it.saldoPendiente.toFixed(2)}*`;
    lineas.push(`• ${it.fechaEntrega} · ${it.codigo} · ${descCorta}${parcial}`);
  }

  lineas.push("");
  lineas.push(`💰 *Saldo total pendiente: $${deudor.saldoPendienteTotal.toFixed(2)} USD*`);
  lineas.push("");
  lineas.push("Quedamos atentos cuando realice la transferencia o pago para registrarlo en su cuenta. ¡Muchas gracias! 🙏");

  return lineas.join("\n");
}

/**
 * Reparte un abono (total o parcial) en orden FIFO sobre los ítems pendientes
 * del deudor, calculando con precisión en centavos qué ítems quedan marcados y por cuánto.
 */
export function distribuirAbonoFifo(
  items: Array<{ id: string; saldoPendiente: number }>,
  montoAbonar: number
): {
  seleccion: Record<string, boolean>;
  montos: Record<string, string>;
  totalAplicado: number;
} {
  const seleccion: Record<string, boolean> = {};
  const montos: Record<string, string> = {};
  let restanteCentavos = Math.max(0, Math.round((Number(montoAbonar) || 0) * 100));
  let totalAplicadoCentavos = 0;

  for (const it of items) {
    const saldoCentavos = Math.max(0, Math.round((Number(it.saldoPendiente) || 0) * 100));
    if (restanteCentavos <= 0 || saldoCentavos <= 0) {
      seleccion[it.id] = false;
      montos[it.id] = (saldoCentavos / 100).toFixed(2);
      continue;
    }
    const aplicarCentavos = Math.min(saldoCentavos, restanteCentavos);
    seleccion[it.id] = aplicarCentavos > 0;
    montos[it.id] = (aplicarCentavos / 100).toFixed(2);
    restanteCentavos -= aplicarCentavos;
    totalAplicadoCentavos += aplicarCentavos;
  }

  return {
    seleccion,
    montos,
    totalAplicado: Math.round(totalAplicadoCentavos) / 100,
  };
}
