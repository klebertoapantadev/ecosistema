import type { PedidoTiendaRegistrado } from "./acciones-logistica";
import type { DatosFacturacionCliente } from "./facturacion-cliente";
import type { FotosTallerPedido } from "./fotos-taller";
import {
  buscarUbicacionFrecuenteEnTexto,
  type UbicacionFrecuenteLogistica,
} from "./logistica";

export type CanalOmnicanal =
  | "web"
  | "whatsapp"
  | "instagram"
  | "facebook"
  | "tiktok"
  | "telegram";

export type EstadoAtencionOmnicanal =
  | "BOT_ACTIVO"
  | "ESCALADO_HUMANO"
  | "EN_ATENCION_ASESORA"
  | "EN_ESPERA_CLIENTE"
  | "CERRADO";

export type OrigenMensajeOmnicanal =
  | "CLIENTE"
  | "BOT_ARIA"
  | "ASESORA_HUMANA"
  | "NOTA_INTERNA"
  | "SISTEMA";

export interface EtiquetaOmnicanal {
  id: string;
  slug: string;
  nombre: string;
  color: string;
  icono: string;
  orden: number;
}

export interface BotonUrlMensajeOmnicanal {
  texto: string;
  urlDestino: string;
  urlRastreable?: string | null;
  codigo?: string | null;
  enlaceId?: string | null;
  titulo?: string | null;
}

export interface EstadisticasRespuestasYClicsOmnicanal {
  totales: {
    usosTotales: number;
    enlacesEnviados: number;
    clicsReales: number;
    enlacesConClic: number;
    ctrPorcentaje: number;
  };
  topRespuestas: Array<{
    id: string;
    atajo: string;
    titulo: string;
    categoria: string;
    botonTexto?: string | null;
    botonUrl?: string | null;
    usos: number;
    botonesEnviados: number;
    clics: number;
    ctrPorcentaje: number;
  }>;
  ultimosClics: Array<{
    id: string;
    enlaceId: string;
    conversacionId?: string | null;
    clienteNombre: string;
    titulo: string;
    botonTexto: string;
    urlDestino: string;
    creadoEn: string;
  }>;
}

export const RUTA_IMAGEN_AUTO_REPARTO_ARREGLOS = "/img/entregas/auto-reparto-arreglos.jpg";
export const RUTA_IMAGEN_AUTO_REPARTO_CONDOLENCIAS = "/img/entregas/auto-reparto-condolencias.jpg";
export const RUTA_IMAGEN_EVENTOS_DECORACION = "/img/eventos/decoracion-eventos-tinkay.jpg";

export interface CategoriaRespuestaRapidaConfig {
  nombre: string;
  /** Si es true, aparece como filtro deslizable horizontal en el menú '/' del chat */
  mostrarEnChat: boolean;
  /** Orden de izquierda a derecha en la barra de filtros */
  orden: number;
}

export function normalizarCategoriasRespuestasConfig(
  raw: unknown
): CategoriaRespuestaRapidaConfig[] {
  if (!Array.isArray(raw)) return [];
  const vistas = new Set<string>();
  const salida: CategoriaRespuestaRapidaConfig[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    const nombre = String(obj.nombre ?? "").replace(/\s+/g, " ").trim().slice(0, 48);
    if (!nombre) return;
    const clave = nombre.toLowerCase();
    if (vistas.has(clave)) return;
    vistas.add(clave);
    const ordenRaw = Number(obj.orden);
    salida.push({
      nombre,
      mostrarEnChat: obj.mostrarEnChat === undefined ? true : Boolean(obj.mostrarEnChat),
      orden: Number.isFinite(ordenRaw) ? Math.round(ordenRaw) : idx + 1,
    });
  });
  return salida.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));
}

export interface RespuestaRapidaOmnicanal {
  id: string;
  atajo: string;
  titulo: string;
  categoria: string;
  contenido: string;
  usoConteo: number;
  botonTexto?: string | null;
  botonUrl?: string | null;
  imagenUrl?: string | null;
  clicsConteo?: number;
  /**
   * Preguntas frecuentes que esta respuesta contesta, como las escribe el cliente
   * ("¿Puedo pagar con tarjeta?"). Carolina la usa para responder esas preguntas.
   */
  preguntasCliente?: string[];
}

export interface MiembroEquipoOmnicanal {
  usuarioId: string;
  nombre: string;
  correo: string;
  avatarUrl?: string | null;
  rol: string;
  chatsActivos: number;
}

export type EstadoCobroChatVenta =
  | "COTIZANDO"
  | "PAGO_SOLICITADO"
  | "PAGADO"
  | "CREDITO_PENDIENTE";

/**
 * Campos personalizados de venta depurados (reemplazo limpio de los 36 campos de ManyChat,
 * eliminando 19 variables auxiliares `🔍`/`💤` de control de flujo y dejando los 15 datos comerciales reales).
 */
export interface DatosVentaConversacion {
  // 🛒 1. Producto y Valores
  clasificacionPedido?: string; // 'FLORISTERIA_OCASIONES' | 'CONDOLENCIAS' | 'EVENTOS' | 'EXEQUIALES'
  producto?: string;
  preferenciasDetalle?: string; // Colores, tallos y detalles de elaboración del arreglo
  /** Notas del pedido para el taller (qué hacer o tener en cuenta al preparar). */
  notasPedido?: string;
  /** Notas de la entrega para el repartidor (llamar antes, portería, horario del lugar…). */
  notasEntrega?: string;
  fotoReferenciaUrl?: string; // Foto que eligió el cliente en la web ("Mismos colores de la foto")
  precioProducto?: number | null;
  extras?: string;
  precioExtras?: number | null;
  costoEnvio?: number | null;
  totalManual?: number | null;
  estadoCobro?: EstadoCobroChatVenta;
  codigoPedido?: string;
  pagoSolicitadoEn?: string | null; // ISO cuando se solicitó el pago (para alerta 5 min sin respuesta)
  pagoConfirmadoEn?: string | null; // ISO cuando el pago quedó confirmado (Plux webhook o validación Admin)
  pagoMetodoConfirmado?: string | null; // 'TARJETA_PLUX' | 'TRANSFERENCIA_ADMIN'
  comprobantePendienteValidacion?: boolean; // true cuando el cliente envió recibo de transferencia por validar Admin

  // 📍 2. Ubicación y Entrega
  fechaEntrega?: string; // YYYY-MM-DD (antes `-ℹ️ Cuando`)
  franjaHora?: string; // Ej. `A) 09:00 - 13:00` o `HORA_EXACTA` (antes `-🕙 Hora`)
  horaExacta?: string; // Ej. `10:30` cuando aplica hora puntual
  salaServicio?: string; // Sala Exequiales (Sala 1..4 / Capilla / Oficina)
  sector?: string; // Ej. Centro-Norte, Cumbayá, Sur (antes `.📍Sector`)
  /** Link de mapa tal como lo envió el cliente (el campo `ubicacionUrl` guarda el link simple con el pin) */
  ubicacionUrlOriginal?: string;
  /** Sector de reparto (Norte, Sur, Cumbayá…) para organizar las entregas; se asigna por la ubicación */
  sectorReparto?: string;
  /** true cuando el sector de reparto lo eligió una persona (no se reemplaza con la clasificación automática del mismo punto) */
  sectorRepartoManual?: boolean;
  direccionReferencia?: string; // Dirección escrita / sala funeraria (antes `-❓ Donde`)
  ubicacionUrl?: string; // Link Google Maps / Waze / GPS (antes `.📍Ubicacion`)
  /** true cuando el cliente envió dirección en texto sin Maps y ya se le insistió una vez por ubicación de Google Maps */
  ubicacionMapsInsistida?: boolean;
  /** El cliente pidió factura (se le envió el enlace del formulario). */
  facturaSolicitada?: boolean | null;
  /** Datos de facturación que el cliente llenó en su enlace (/factura/[token]). */
  datosFacturacion?: DatosFacturacionCliente | null;
  /** Factura ya emitida desde el pedido (número del SRI y fecha). */
  facturaEmitida?: { numero: string | null; estado: string | null; emitidaEn: string; pedido: string | null } | null;
  distanciaVialKm?: number | null; // Última distancia vial cotizada (km, solo uso interno)
  alertaRevisionHumanaKm?: boolean; // true cuando la dirección supera 10 km o está fuera de cobertura
  alertaRevisionHumanaMotivo?: string | null; // Detalle legible de la alerta >10 km
  alertaRevisionHumanaRevisada?: boolean; // true cuando un humano ya revisó/descartó la alerta >10 km
  alertaAtencionHumana?: boolean; // true cuando requiere atención humana (pregunta repetida, horario específico, catálogo repetido, etc.)
  alertaAtencionHumanaTipo?:
    | "PREGUNTA_REPETIDA"
    | "CATALOGO_REPETIDO"
    | "HORARIO_ESPECIFICO"
    | "ENTREGA_LEJANA_10KM"
    | "UBICACION_SIN_MAPS"
    | "ESCALADO_IA"
    | "AUDIO_NO_CLARO"
    | "IMAGEN_NO_RECONOCIDA"
    | "CONTENIDO_NO_RELACIONADO"
    | "VALIDAR_COMPROBANTE_PAGO"
    | "PAGO_SIN_RESPUESTA_5MIN"
    | "CONSULTA_BOT_O_IA"
    | "SEGUIMIENTO_RED_SOCIAL"
    | "MULTIPLES_LINEAS_WHATSAPP"
    | "CAMBIO_ENTREGA_CLIENTE"
    | "MENSAJE_CORTESIA"
    | "EXEQUIALES_REVISAR"
    | "PROFORMA_EVENTO"
    | "FACTURA_PENDIENTE"
    | "VENTA_SIN_PEDIDO"
    | "FOTO_PEDIDO_CLIENTE"
    | "CLIENTE_VIP"
    | null;
  alertaAtencionHumanaMotivo?: string | null;
  alertaAtencionHumanaRevisada?: boolean;
  /** Cliente VIP: cuándo se levantó la alerta "⭐ VIP", entregas detectadas y recordatorios enviados. */
  vipAlertaEn?: string | null;
  vipEntregas?: number | null;
  vipDestinatarios?: string[] | null;
  vipRecordatorios?: number | null;

  // ✍🏼 3. Cliente, Destinatario y Tarjeta
  nombreCliente?: string; // Quién compra (antes `🤵🏻NombreCliente`)
  quienRecibe?: string; // Nombre + celular de quien recibe, persona fallecida o contacto de evento
  dedicatoriaTarjeta?: string; // Mensaje para la tarjeta de dedicatoria o de pesar (condolencias)
  firmaTarjeta?: string; // Firma al pie de la tarjeta (antes `✍🏼FirmaTarjeta`)
  urlTarjetaVirtual?: string | null; // Link personalizado (/tarjeta-editar/<token>) o ejemplo virtual
  tarjetaImagenUrl?: string | null; // Imagen que envió el cliente usada como tarjeta («Usar como tarjeta»)
  linkPagoToken?: string | null; // Token del enlace web /pagar del pedido pendiente (se reutiliza si no cambia el total)
  linkPagoTotal?: number | null;
  pedidoAnteriorCodigo?: string | null; // Pedido pagado que sigue pendiente cuando el chat pasó a un pedido nuevo
  ultimoPedidoEntregadoCodigo?: string | null; // Último pedido entregado de este chat (ciclo cerrado)
  /**
   * ISO en que empezó el pedido que el chat trabaja ahora (pedido nuevo, o pedido cargado para
   * editar). Los mensajes anteriores pertenecen a otros pedidos y no se usan para llenar campos.
   */
  pedidoIniciadoEn?: string | null;
  /** Campos de un pedido nuevo sin enviar, guardados mientras se edita un pedido existente. */
  borradorPedidoNuevo?: DatosVentaConversacion | null;
}

export type CodigoMotivoCierreOmnicanal =
  | "VENTA_COMPLETADA"
  | "COTIZACION_ENVIADA"
  | "CONSULTA_RESUELTA"
  | "SIN_DISPONIBILIDAD_COBERTURA"
  | "NO_RESPONDE"
  | "NO_DESEA_CONTINUAR"
  | "PROVEEDORES"
  | "SPAM_EQUIVOCADO";

export interface DefinicionMotivoCierreOmnicanal {
  codigo: CodigoMotivoCierreOmnicanal;
  etiqueta: string;
  icono: string;
  descripcion: string;
  color: string;
  fondo: string;
}

export const MOTIVOS_CIERRE_OMNICANAL: DefinicionMotivoCierreOmnicanal[] = [
  {
    codigo: "VENTA_COMPLETADA",
    etiqueta: "Venta completada",
    icono: "✅",
    descripcion: "Pedido confirmado o pagado por el cliente",
    color: "#15803D",
    fondo: "#DCFCE7",
  },
  {
    codigo: "COTIZACION_ENVIADA",
    etiqueta: "Cotización / Proforma enviada",
    icono: "📄",
    descripcion: "Propuesta de evento o corporativo enviada para revisión",
    color: "#1D4ED8",
    fondo: "#DBEAFE",
  },
  {
    codigo: "CONSULTA_RESUELTA",
    etiqueta: "Consulta informativa resuelta",
    icono: "ℹ️",
    descripcion: "Duda sobre horarios, catálogo o estado de entrega atendida",
    color: "#0F766E",
    fondo: "#CCFBF1",
  },
  {
    codigo: "NO_RESPONDE",
    etiqueta: "No responde",
    icono: "⏳",
    descripcion: "Cliente dejó de responder tras el seguimiento",
    color: "#B45309",
    fondo: "#FEF3C7",
  },
  {
    codigo: "NO_DESEA_CONTINUAR",
    etiqueta: "No desea continuar",
    icono: "❌",
    descripcion: "Desistió por presupuesto, horario u otra alternativa",
    color: "#B91C1C",
    fondo: "#FEE2E2",
  },
  {
    codigo: "SIN_DISPONIBILIDAD_COBERTURA",
    etiqueta: "Sin stock o fuera de cobertura",
    icono: "🚫",
    descripcion: "Producto no disponible para esa hora o fuera de zona",
    color: "#7C2D12",
    fondo: "#FFEDD5",
  },
  {
    codigo: "PROVEEDORES",
    etiqueta: "Proveedores",
    icono: "🚚",
    descripcion: "Contacto o gestión con proveedor, florícola o insumos",
    color: "#5B21B6",
    fondo: "#F5F3FF",
  },
  {
    codigo: "SPAM_EQUIVOCADO",
    etiqueta: "Spam / Número equivocado",
    icono: "🗑️",
    descripcion: "Mensaje automático, número equivocado o prueba",
    color: "#475569",
    fondo: "#F1F5F9",
  },
];

export interface DatosCierreConversacion {
  motivoCodigo: CodigoMotivoCierreOmnicanal | string;
  motivoEtiqueta: string;
  nota?: string | null;
  cerradoEn?: string | null;
  cerradoPor?: string | null;
}

export function obtenerDefinicionMotivoCierre(
  codigo?: string | null
): DefinicionMotivoCierreOmnicanal {
  const norm = String(codigo || "").trim().toUpperCase();
  return (
    MOTIVOS_CIERRE_OMNICANAL.find((m) => m.codigo === norm) ?? {
      codigo: "CONSULTA_RESUELTA",
      etiqueta: codigo?.trim() || "Cerrado",
      icono: "✅",
      descripcion: "",
      color: "#475569",
      fondo: "#F1F5F9",
    }
  );
}

export type ClaveRecordatorioRapido = "20m" | "1h" | "3h" | "6h" | "12h" | "manana_9am";

export interface OpcionRecordatorioRapidoOmnicanal {
  clave: ClaveRecordatorioRapido;
  etiqueta: string;
}

export const OPCIONES_RECORDATORIO_RAPIDO_OMNICANAL: OpcionRecordatorioRapidoOmnicanal[] = [
  { clave: "20m", etiqueta: "20 minutos" },
  { clave: "1h", etiqueta: "1 hora" },
  { clave: "3h", etiqueta: "3 horas" },
  { clave: "6h", etiqueta: "6 horas" },
  { clave: "12h", etiqueta: "12 horas" },
  { clave: "manana_9am", etiqueta: "Mañana 09:00" },
];

export function calcularFechaRecordatorioRapido(
  clave: ClaveRecordatorioRapido,
  ahoraBase: Date = new Date()
): string {
  const baseMs = ahoraBase.getTime();
  switch (clave) {
    case "20m":
      return new Date(baseMs + 20 * 60 * 1000).toISOString();
    case "1h":
      return new Date(baseMs + 60 * 60 * 1000).toISOString();
    case "3h":
      return new Date(baseMs + 3 * 60 * 60 * 1000).toISOString();
    case "6h":
      return new Date(baseMs + 6 * 60 * 60 * 1000).toISOString();
    case "12h":
      return new Date(baseMs + 12 * 60 * 60 * 1000).toISOString();
    case "manana_9am": {
      const manana = new Date(baseMs + 24 * 60 * 60 * 1000);
      manana.setHours(9, 0, 0, 0);
      return manana.toISOString();
    }
  }
}

export type ClasificacionContactoFicha =
  | "CLIENTE"
  | "PROVEEDOR"
  | "PERSONAL"
  | "DELIVERY_AUTO"
  | "DELIVERY_MOTO";

export interface FichaClienteOmnicanal {
  nombrePersonalizado?: string | null;
  nombreConfirmado?: boolean;
  /** Cómo tratar/saludar al cliente cuando nombreConfirmado es true (ej. "Kebin", "Don Carlos"). */
  nombreSaludo?: string | null;
  calificacionEstrellas?: number | null;
  notasCliente?: string | null;
  clasificacionContacto?: ClasificacionContactoFicha | null;
  prioridadDelivery?: number | null;
  tieneCredito?: boolean;
  etiquetaCredito?: string | null;
  actualizadoEn?: string | null;
  actualizadoPor?: string | null;
  actualizadoPorNombre?: string | null;
}

/**
 * Devuelve el saludo personalizado usando el nombre de trato editable (`nombreSaludo`)
 * o el primer nombre cuando el vendedor confirmó explícitamente el nombre del cliente
 * (`nombreConfirmado = true`). Caso contrario devuelve "Estimada/o Cliente".
 */
export function construirSaludoClienteConfirmado(
  nombre?: string | null,
  nombreConfirmado?: boolean | null,
  nombreSaludo?: string | null
): string {
  if (!nombreConfirmado) return "Estimada/o Cliente";
  const trato = String(nombreSaludo || "")
    .replace(/\s+/g, " ")
    .trim();
  if (trato.length >= 2) {
    return trato;
  }
  const limpio = String(nombre || "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const primerNombre = limpio.split(" ")[0] || "";
  if (!primerNombre || primerNombre.length < 2 || /^\d+$/.test(primerNombre)) {
    return "Estimada/o Cliente";
  }
  return primerNombre;
}

export function construirMensajeConfirmaEntrega(
  nombre?: string | null,
  nombreConfirmado?: boolean | null,
  nombreSaludo?: string | null
): string {
  const saludo = construirSaludoClienteConfirmado(nombre, nombreConfirmado, nombreSaludo);
  return [
    saludo,
    "",
    "Mil Gracias por su confianza",
    "",
    "Confirmo que la entrega fue realizada con éxito",
    "",
    "Esperamos poder servirle en futuras ocasiones",
    "",
    "💐 Siempre a las órdenes ☺️",
  ].join("\n");
}

export interface RegistroVisitaWebOmnicanal {
  titulo?: string | null;
  productoNombre?: string | null;
  slugProducto?: string | null;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  url?: string | null;
  urlPagina?: string | null;
  vistoEn: string;
  direccion?: "WEB_A_WHATSAPP" | "WHATSAPP_A_WEB";
}

export interface PuenteOmnicanalCliente {
  refWeb?: string | null;
  refWhatsapp?: string | null;
  wref?: string | null;
  claveHiloWebVinculado?: string | null;
  conversacionWebVinculadaId?: string | null;
  conversacionWhatsappVinculadaId?: string | null;
  origenInicial?: "WEB_A_WHATSAPP" | "WHATSAPP_A_WEB" | null;
  vinculadoEn?: string | null;
  ultimoProductoVistoWeb?: RegistroVisitaWebOmnicanal | null;
  historialVisitasWeb?: RegistroVisitaWebOmnicanal[];
}

export const SUGERENCIAS_NOTAS_CLIENTE_OMNICANAL: string[] = [
  "Cliente de eventos",
  "Cliente frecuente",
  "Recomendado Nancy",
  "Cliente problemático",
  "Corporativo / Factura SRI",
];

export function describirCalificacionCliente(estrellas?: number | null): string {
  const n = Number(estrellas || 0);
  switch (n) {
    case 1:
      return "1★ · Cliente crítico / alerta";
    case 2:
      return "2★ · Atención delicada";
    case 3:
      return "3★ · Cliente regular";
    case 4:
      return "4★ · Buen cliente";
    case 5:
      return "5★ · Cliente excelente / VIP";
    default:
      return "Sin calificación";
  }
}

/**
 * Extrae botones interactivos con sintaxis `[BOTONES: Opción 1 | Opción 2 | Opción 3]`
 * (límite oficial WhatsApp Cloud API: máximo 3 botones de hasta 20 caracteres).
 */
export function extraerBotonesInteractivosMensaje(texto: string | null | undefined): {
  textoLimpio: string;
  botones: string[];
} {
  const lista = extraerListaInteractivaMensaje(texto);
  const bruto = lista.botonLista ? lista.textoLimpio : String(texto ?? "");
  const match = bruto.match(/\[\s*BOTONES\s*:\s*([^\]]+)\]/i);
  if (!match) {
    return { textoLimpio: bruto.trim(), botones: lista.botonLista ? [`📅 ${lista.botonLista}`] : [] };
  }
  const botones = String(match[1] ?? "")
    .split("|")
    .map((b) => b.trim().slice(0, 20))
    .filter(Boolean)
    .slice(0, 3);
  const textoLimpio = bruto.replace(/\[\s*BOTONES\s*:\s*[^\]]+\]/gi, "").trim();
  return { textoLimpio, botones };
}

export const TARIFA_MINIMA_ADICIONAL_ENVIO_USD = 1.0;

/**
 * Regla comercial de envío adicional:
 * - $0 si es envío gratuito.
 * - Si existe costo adicional (> $0), la tarifa mínima adicional es de $1.00 USD.
 */
export function aplicarTarifaMinimaAdicionalEnvio(costoUsd: number): number {
  const num = Number(costoUsd);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const redondeado = Math.round(num * 100) / 100;
  return redondeado < TARIFA_MINIMA_ADICIONAL_ENVIO_USD
    ? TARIFA_MINIMA_ADICIONAL_ENVIO_USD
    : redondeado;
}

/**
 * Construye el mensaje oficial de confirmación de envío para el cliente SIN mencionar kilómetros
 * (la distancia en km es información estrictamente interna).
 */
export function construirRespuestaEnvioClienteSinKm(params: {
  direccionReferencial?: string | null;
  costoEnvioUsd: number;
  dentroCobertura: boolean;
}): string {
  const dir = (params.direccionReferencial || "la dirección enviada")
    .trim()
    .replace(/\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!params.dentroCobertura) {
    return `A la dirección indicada "${dir}", necesitamos confirmar disponibilidad y tarifa de entrega con una asesora.`;
  }
  const costoFinal = aplicarTarifaMinimaAdicionalEnvio(params.costoEnvioUsd);
  if (costoFinal <= 0) {
    return `A la dirección indicada "${dir}", el servicio de entrega es *gratuito*.`;
  }
  const costoTxt = Number.isInteger(costoFinal) ? String(costoFinal) : costoFinal.toFixed(2);
  return `A la dirección indicada "${dir}", el costo de envío es de *$${costoTxt}*.`;
}

/**
 * Detecta si el cliente está solicitando una hora específica/fija (en lugar de elegir uno de los rangos),
 * lo cual debe generar alerta de Atención Humana para confirmación manual.
 */
export function detectarSolicitudHorarioEspecifico(texto: string | null | undefined): boolean {
  const limpio = String(texto ?? "").trim();
  if (!limpio) return false;
  const norm = limpio
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  // Preguntas por el horario de la tienda ("¿abren desde las 9?") no son una hora de entrega
  if (
    /\b(?:atienden|abren|abierto|abierta|cierran|horario\s+de\s+atencion)\b/.test(norm) &&
    !/\b(?:entreg|llev|envi|recib)/.test(norm)
  ) {
    return false;
  }

  // Ignorar selección directa de rangos estándar
  if (
    /^(?:rango\s*[abc]|[abc]\)|(?:0?9:00|9:00\s*am)\s*[-–a]\s*(?:13:00|1:00\s*pm)|(?:13:00|1:00\s*pm)\s*[-–a]\s*(?:17:00|5(?::00)?\s*pm)|(?:17:00|5(?::00)?\s*pm)\s*[-–a]\s*(?:20:00|8(?::00)?\s*pm))$/i.test(
      norm
    )
  ) {
    return false;
  }

  // Quitar menciones explícitas a rangos horarios (ej. "9:00am a 1:00pm" o "09:00 - 13:00") antes de evaluar hora fija
  const sinRangos = norm.replace(
    /\b\d{1,2}(?::\d{2})?\s*(?:am|pm|h)?\s*(?:-|–|\ba\b)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|h)?\b/g,
    " "
  );

  if (
    /\b(?:hora\s+(?:exacta|fija|especifica|puntual)|horario\s+(?:fijo|especifico|exacto|puntual)|en\s+punto)\b/.test(
      sinRangos
    )
  ) {
    return true;
  }

  // Urgencia / apuro por una hora inmediata -> alertar a humano
  if (
    /\b(?:lo\s+antes\s+posible|urgente|urgencia|ya\s+mismo|ahorita|de\s+inmediato|para\s+ya|cuanto\s+antes|en\s+(?:15|20|30|45)\s*(?:min|minutos)|en\s+media\s+hora|en\s+(?:una|1)\s+hora|necesito\s+(?:ya|urgente|ahora\s+mismo))\b/.test(
      sinRangos
    )
  ) {
    return true;
  }

  if (
    /\b(?:hasta\s+(?:max(?:imo)?\s+)?(?:a\s+)?las?|a\s+mas\s+tardar\s+(?:a\s+)?las?|maximo\s+(?:a\s+|hasta\s+)?las?|no\s+mas\s+tarde\s+de\s+las?|a\s+las?|para\s+las?|antes\s+de\s+las?|despues\s+de\s+las?|luego\s+de\s+las?|desde\s+las?|a\s+partir\s+de\s+las?|pasad[ao]s?\s+las?|alrededor\s+de\s+las?|como\s+a\s+las?|a\s+eso\s+de\s+las?|exactamente\s+a\s+las?|puntual\s+a\s+las?|tipo|sobre\s+las?)\s+\d{1,2}(?:[:h]\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|h|hrs?|de\s+la\s+(?:manana|tarde|noche))?\b/.test(
      sinRangos
    )
  ) {
    return true;
  }

  if (/\b\d{1,2}\s*:\s*\d{2}\s*(?:am|pm|a\.m\.|p\.m\.|h|hrs?)?\b/.test(sinRangos)) {
    return true;
  }

  return false;
}

const PALABRAS_VACIAS_REPETICION = new Set([
  "de",
  "la",
  "el",
  "en",
  "y",
  "a",
  "un",
  "una",
  "por",
  "para",
  "con",
  "del",
  "los",
  "las",
  "que",
  "es",
  "me",
  "mi",
  "su",
  "le",
  "lo",
  "se",
  "al",
  "favor",
  "hola",
  "gracias",
  "buenos",
  "buenas",
  "dias",
  "tardes",
  "noches",
]);

function normalizarParaCompararRepeticion(texto: string): { plano: string; tokens: Set<string> } {
  const plano = (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = new Set(
    plano
      .split(" ")
      .filter((t) => t.length >= 2 && !PALABRAS_VACIAS_REPETICION.has(t))
  );
  return { plano, tokens };
}

function similitudJaccardTokens(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) {
    if (b.has(t)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Regla anti-repetición: nunca responder 2 veces la misma pregunta del cliente.
 * Si el cliente repite explícitamente una consulta que ya fue respondida en este chat activo,
 * devuelve `repetida: true` para silenciar la respuesta duplicada de IA y alertar a un humano.
 */
/**
 * Mensajes del cliente que solo traen multimedia (foto, audio, documento, sticker, ubicación),
 * sin texto propio que pueda ser una pregunta.
 */
export function esMensajeMultimediaSinTextoCliente(texto: string | null | undefined): boolean {
  const t = String(texto ?? "").trim();
  if (!t) return false;
  const sinMarkdownImagen = t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").trim();
  if (t !== sinMarkdownImagen && !sinMarkdownImagen) return true;
  // Contactos compartidos, mensajes editados, contenido no compatible y los avisos antiguos
  // "Mensaje (contacts)" no son preguntas: dos contactos distintos daban "pregunta repetida".
  if (/^(?:👤\s*Contacto|✏️|⚠️\s*El cliente envi[oó] un contenido)/u.test(t)) return true;
  if (/^Mensaje \([a-z_]+\)$/i.test(t)) return true;
  return /^(?:📷|🖼️|🎤|🎙️|📄|🏷️|📍)\s*(?:foto|imagen|nota de voz|audio|documento|sticker|ubicaci[oó]n)/i.test(t);
}

/** Contacto de WhatsApp compartido por el cliente ("👤 Contacto: Kelly Rivera · +593 98 479 5897"). */
export interface ContactoCompartidoWhatsapp {
  nombre: string;
  telefono: string | null;
}

/** Lee los contactos que el webhook guardó como "👤 Contacto: Nombre · teléfono" (uno por línea). */
export function extraerContactosCompartidos(texto: string | null | undefined): ContactoCompartidoWhatsapp[] {
  const salida: ContactoCompartidoWhatsapp[] = [];
  for (const linea of String(texto ?? "").split(/\n+/)) {
    const m = linea.trim().match(/^👤\s*Contacto:\s*(.+?)(?:\s*·\s*(.+))?$/u);
    if (!m) continue;
    const nombre = (m[1] ?? "").trim();
    const telefono = (m[2] || "").split("/")[0]?.trim() || null;
    if (nombre && nombre !== "Sin nombre") salida.push({ nombre, telefono });
    else if (telefono) salida.push({ nombre: "", telefono });
  }
  return salida;
}

/** Contacto compartido como "quién recibe" del pedido: "Kelly Rivera +593 98 479 5897". */
export function receptorDesdeContactoCompartido(texto: string | null | undefined): string | null {
  const c = extraerContactosCompartidos(texto)[0];
  if (!c) return null;
  const valor = [c.nombre, c.telefono].filter(Boolean).join(" ").trim();
  return valor || null;
}

export function detectarPreguntaRepetidaCliente(
  mensajeActual: string,
  mensajesPreviosCliente: string[],
  respuestasPreviasBot: string[]
): { repetida: boolean; preguntaAnterior?: string; similitud: number; causadaPorBot?: boolean } {
  if (!respuestasPreviasBot || respuestasPreviasBot.length === 0) {
    return { repetida: false, similitud: 0 };
  }
  const actualRaw = (mensajeActual || "").trim();
  if (!actualRaw || /^https?:\/\//i.test(actualRaw)) {
    return { repetida: false, similitud: 0 };
  }
  // Imágenes, audios, documentos, stickers o ubicaciones no son "preguntas": dos fotos distintas
  // comparten la misma URL base (api.ycloud.com/...) y antes se marcaban como repetidas.
  if (esMensajeMultimediaSinTextoCliente(actualRaw)) {
    return { repetida: false, similitud: 0 };
  }

  // Cambio 5: Si el bot repitió su propia pregunta inmediatamente antes del mensaje del cliente,
  // la repetición fue causada por el bot — NO silenciar la IA ni culpar al cliente.
  if (respuestasPreviasBot.length >= 2) {
    const ultimoBotNorm = normalizarParaCompararRepeticion(
      respuestasPreviasBot[respuestasPreviasBot.length - 1] || ""
    );
    if (ultimoBotNorm.plano.length >= 12) {
      const botAnteriores = respuestasPreviasBot.slice(0, -1);
      for (const prevBotRaw of botAnteriores) {
        const prevBotNorm = normalizarParaCompararRepeticion(prevBotRaw || "");
        if (prevBotNorm.plano.length < 12) continue;
        if (prevBotNorm.plano === ultimoBotNorm.plano) {
          return { repetida: false, similitud: 1, causadaPorBot: true };
        }
        if (ultimoBotNorm.tokens.size >= 3 && prevBotNorm.tokens.size >= 3) {
          const simBot = similitudJaccardTokens(ultimoBotNorm.tokens, prevBotNorm.tokens);
          if (simBot >= 0.72) {
            return { repetida: false, similitud: Number(simBot.toFixed(2)), causadaPorBot: true };
          }
        }
      }
    }
  }

  const actual = normalizarParaCompararRepeticion(actualRaw);
  // Excluir confirmaciones cortas o selecciones de botón habituales
  if (
    actual.plano.length < 6 ||
    /^(?:si|no|ok|okay|listo|gracias|muchas gracias|hoy|manana|deseo reservar|transferencia|tarjeta|efectivo|rango [abc]|lo antes posible|9 00am a 1 00pm|1 00pm a 5 00pm|5 00pm a 8 00pm|09 00 13 00|13 00 17 00|17 00 20 00)$/.test(
      actual.plano
    )
  ) {
    return { repetida: false, similitud: 0 };
  }

  let mejorSim = 0;
  let mejorPrev: string | undefined;

  for (const prevRaw of mensajesPreviosCliente) {
    const prev = normalizarParaCompararRepeticion(prevRaw);
    if (prev.plano.length < 6) continue;
    if (prev.plano === actual.plano) {
      return { repetida: true, preguntaAnterior: prevRaw, similitud: 1 };
    }
    if (actual.tokens.size >= 2 && prev.tokens.size >= 2) {
      const sim = similitudJaccardTokens(actual.tokens, prev.tokens);
      if (sim > mejorSim) {
        mejorSim = sim;
        mejorPrev = prevRaw;
      }
    }
  }

  if (mejorSim >= 0.72) {
    return { repetida: true, preguntaAnterior: mejorPrev, similitud: Number(mejorSim.toFixed(2)) };
  }

  return { repetida: false, similitud: Number(mejorSim.toFixed(2)) };
}

/**
 * Extrae nombre de producto y precio desde un caption o cita de foto enviada
/**
 * Detecta si un texto corresponde a un mensaje operativo/sistema del chat
 * (horarios, cobro, confirmación de envío, preguntas) y NUNCA a un nombre de producto.
 */
export function esTextoOperativoNoProducto(texto: string | null | undefined): boolean {
  const s = String(texto ?? "").trim();
  if (!s) return true;
  return /no\s+manejamos\s+horarios|rangos?\s+de\s+horarios|a\s+la\s+direcci[oó]n\s+indicada|para\s+agendar\s+su\s+pedido|confirmaci[oó]n\s+de\s+pago|c[oó]mo\s+prefiere\s+realizar|para\s+cu[aá]ndo\s+desea|comp[aá]rtenos\s+la\s+ubicaci[oó]n|pago\s+confirmado|enlace\s+seguro|comprobante\s+de\s+pago|confirmamos\s+su\s+pedido|excelente\s+elecci[oó]n|desea\s+reservar|en\s+cu[aá]l\s+sede|qu[eé]\s+fecha\s+exacta|servicio\s+de\s+entrega\s+es/i.test(
    s
  );
}

/**
 * Limpia prefijos conversacionales ("Hola, deseo comprar:", "Ha seleccionado el"),
 * asteriscos Markdown (`*`) y signos residuales alrededor del nombre de un arreglo.
 */
export function limpiarNombreProductoConversacional(
  raw: string | null | undefined
): string {
  let prod = String(raw ?? "")
    .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, " ")
    .replace(/\*+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  prod = prod
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D•\-_:\s]+/gu, "")
    .replace(
      /^(?:muy\s+bien[,!.\s]+|excelente[,!.\s]+|perfecto[,!.\s]+|genial[,!.\s]+)?(?:ha\s+seleccionado|has\s+seleccionado|seleccion[oó]|eligi[oó]|confirmamos|le\s+confirmo\s+que)\s+(?:el|la|un|una)?\s*/i,
      ""
    )
    .replace(
      /^(?:hola,?\s*)?(?:deseo|quiero|quisiera|me\s+gustar[ií]a)\s+(?:comprar|pedir|ordenar)\s*[:\-]?\s*/i,
      ""
    )
    .replace(/^(?:el arreglo|el modelo|el producto)\s+/i, "")
    .replace(/\s*\(\s*tarifa\s+est[aá]ndar\s*\)/gi, "")
    .replace(/\s*(?:[—–\-]\s*)?\(?\s*disponible\s+hoy(?:\s*\(\s*1\s*[–\-a]\s*2\s*h\s*\))?\s*\)?/gi, "")
    .replace(/\s*(?:[—–\-]\s*)?\(?\s*entrega\s+inmediata(?:\s*\(\s*1\s*[–\-a]\s*2\s*h\s*\))?\s*\)?/gi, "")
    .replace(/\s+(?:que mostr[oó]|est[aá] en nuestro cat[aá]logo.*)$/i, "")
    .replace(/\s+(?:por|a|en|de)\s*$/i, "")
    .replace(/^[_,\-–—:\s]+|[_,:\-–—\s]+$/g, "")
    .trim();
  const dupMatch = prod.match(/^(.+?)\s*\(\s*\1\s*\)$/i);
  if (dupMatch?.[1]) {
    prod = dupMatch[1].trim();
  }
  return prod;
}

/**
 * Extrae el nombre y precio de un producto desde una caption o mensaje citado
 * (ej. "Corona (L), $70.00.", "Detalle Floral en base de cerámica, $25.00.").
 */
export function extraerProductoYPrecioDeTexto(
  texto: string | null | undefined,
  opciones?: { permitirSinPrecio?: boolean }
): { producto: string; precioProducto: number | null } | null {
  const bruto = String(texto ?? "")
    .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!bruto || bruto.length < 3) return null;
  if (esTextoOperativoNoProducto(bruto)) return null;

  const matchPrecio = bruto.match(/\$\s*(\d+(?:[.,]\d{1,2})?)/);
  const precio = matchPrecio?.[1]
    ? Math.round(Number(matchPrecio[1].replace(",", ".")) * 100) / 100
    : null;

  // Caso 1: formato "Nombre Producto, $70.00", "Nombre Producto - $70.00" o "🌸 *Nombre Producto* — *$25* ..."
  const matchAntesPrecio = bruto.match(
    /^([^$\n.!?]{3,160}?)(?:\s*[,–—\-:]\s*|\s+(?:a|por|en|desde)\s+)[*_]*\$\s*\d+/i
  );
  if (matchAntesPrecio?.[1]) {
    const prod = limpiarNombreProductoConversacional(matchAntesPrecio[1]);
    if (prod.length >= 3 && !esTextoOperativoNoProducto(prod)) {
      return {
        producto: prod.slice(0, 90),
        precioProducto: precio && Number.isFinite(precio) && precio > 0 ? precio : null,
      };
    }
  }

  // Caso 2: texto corto de caption de FOTO sin precio (solo si viene explícitamente con imagen)
  if (
    opciones?.permitirSinPrecio === true &&
    bruto.length <= 75 &&
    !/[¿?¡!]/.test(bruto) &&
    !/^\*/.test(bruto)
  ) {
    const limpioCap = bruto.replace(/^[*_\s]+|[.,;:*_\s]+$/g, "").trim();
    if (limpioCap.length >= 3 && !esTextoOperativoNoProducto(limpioCap)) {
      return {
        producto: limpioCap,
        precioProducto: precio && Number.isFinite(precio) && precio > 0 ? precio : null,
      };
    }
  }

  return null;
}

/**
 * Detecta si el cliente pregunta cómo realizar el pago o cómo comprar
 * (dispara respuesta rápida con 2 botones: Vía Transferencia | Tarjeta Crédito).
 */
export function detectarPreguntaComoPagar(texto: string | null | undefined): boolean {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!norm || norm.length > 260) return false;
  return /\b(?:como\s+(?:pago|realizo\s+el\s+pago|hago\s+(?:el\s+pago|la\s+compra|para\s+pagar)|puedo\s+pagar|se\s+paga|cancelo|compro)|cuales?\s+son\s+(?:las\s+formas|los\s+metodos|los\s+medios)\s+de\s+pago|formas?\s+de\s+pago|metodos?\s+de\s+pago|medios?\s+de\s+pago|donde\s+pago|como\s+es\s+el\s+pago)\b/.test(
    norm
  );
}

/**
 * Detecta la selección directa del cliente sobre los 2 botones de pago:
 * "Vía Transferencia" o "Tarjeta Crédito".
 */
export function detectarSeleccionMetodoPagoBoton(
  texto: string | null | undefined
): "TRANSFERENCIA" | "TARJETA" | null {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!norm || norm.length > 140) return null;

  // Descartar menciones a tarjeta de dedicatoria
  const esTarjetaDedicatoria =
    /\b(?:dedicatoria|mensaje\s+(?:de|en|para)\s+la\s+tarjeta|firma\s+de\s+la\s+tarjeta|tarjeta\s+de\s+(?:saludo|condolencia|regalo))\b/.test(
      norm
    );

  if (
    /^(?:via\s+transferencia|transferencia(?:\s+bancaria)?|por\s+transferencia|con\s+transferencia|deuna|pago\s+por\s+transferencia|quiero\s+(?:pagar\s+(?:por|con|via)\s+)?transferencia|opcion\s*1|1)$/.test(
      norm
    ) ||
    /\b(?:pagar|pago|prefiero|quiero|hagamos|enviame|pasame)\b.*\b(?:transferencia|deuna|cuenta\s+bancaria|datos\s+bancarios)\b/.test(
      norm
    )
  ) {
    return "TRANSFERENCIA";
  }

  if (
    !esTarjetaDedicatoria &&
    (/^(?:tarjeta\s+credito|tarjeta\s+de\s+credito|tarjeta\s+debito|tarjeta|con\s+tarjeta|por\s+tarjeta|pago\s+con\s+tarjeta|quiero\s+(?:pagar\s+con\s+)?tarjeta(?:\s+de\s+credito)?|link\s+de\s+pago|opcion\s*2|2)$/.test(
      norm
    ) ||
      /\b(?:pagar|pago|prefiero|quiero|enviame|pasame|mandame)\b.*\b(?:tarjeta(?:\s+de\s+(?:credito|debito))?|link\s+de\s+pago|plux)\b/.test(
        norm
      ))
  ) {
    return "TARJETA";
  }

  return null;
}

/**
 * Construye una memoria visual y de citas compacta del chat activo (fotos subidas por el cliente,
 * identificaciones hechas por ARIA y fotos/productos citados por swipe-reply en WhatsApp)
 * para que ARIA mantenga contexto fiel entre turnos.
 */
export function construirMemoriaVisualChat(
  mensajes: Array<{
    origen: string;
    contenido: string;
    detalle?: Record<string, unknown> | null;
  }>
): string {
  const hechos: string[] = [];

  for (let i = 0; i < mensajes.length; i += 1) {
    const m = mensajes[i];
    if (!m) continue;
    const det = (m.detalle ?? {}) as Record<string, unknown>;
    const respA =
      det.respuesta_a && typeof det.respuesta_a === "object"
        ? (det.respuesta_a as Record<string, unknown>)
        : null;

    if (m.origen === "CLIENTE" && respA) {
      const txtCitado = String(respA.texto || "").trim().slice(0, 110);
      if (txtCitado) {
        hechos.push(
          `Cliente respondió citando nuestra foto/mensaje "${txtCitado}" diciendo: "${String(
            m.contenido || ""
          )
            .trim()
            .slice(0, 90)}"`
        );
      }
    }

    if (m.origen === "CLIENTE" && (det.imagen_url || det.imagenUrl)) {
      const sigBot = mensajes
        .slice(i + 1, i + 3)
        .find((x) => x.origen === "BOT_ARIA" || x.origen === "ASESORA_HUMANA");
      const prodSig = sigBot ? extraerProductoYPrecioDeTexto(sigBot.contenido) : null;
      hechos.push(
        `Cliente envió una foto propia${
          m.contenido ? ` ("${String(m.contenido).trim().slice(0, 60)}")` : ""
        }${
          prodSig
            ? ` → identificado como "${prodSig.producto}"${
                prodSig.precioProducto ? ` ($${prodSig.precioProducto.toFixed(2)})` : ""
              }`
            : ""
        }`
      );
    }
  }

  if (hechos.length === 0) return "";
  return `\n[MEMORIA VISUAL Y CITAS DEL CHAT: ${hechos.slice(-4).join(" | ")}. Usa esta memoria exacta para saber a qué arreglo se refiere el cliente cuando dice "este", "ese" o "el de la foto".]`;
}

export type ModoAccionReanudacionIa =
  | "SILENCIOSO"
  | "RESPONDER_IA"
  | "MENSAJE_RETOMAR";

export interface FraseRetomarConversacionIa {
  id: string;
  etiqueta: string;
  mensaje: string;
}

export const FRASES_RETOMAR_CONVERSACION_IA: FraseRetomarConversacionIa[] = [
  {
    id: "algo_mas",
    etiqueta: "¿Algo más?",
    mensaje: "Hola 😊 ¿Le podemos ayudar con algo más?",
  },
  {
    id: "algo_interes",
    etiqueta: "¿Algo de su interés?",
    mensaje:
      "Hola 🌸 ¿Encontró algún arreglo de su interés? Con gusto le ayudo a coordinar su pedido.",
  },
  {
    id: "continuar_pedido",
    etiqueta: "Continuar pedido",
    mensaje:
      "Hola 😊 Seguimos atentos por si desea continuar con su pedido o ver otras opciones.",
  },
  {
    id: "reviso_opciones",
    etiqueta: "¿Revisó opciones?",
    mensaje:
      "Hola ✨ ¿Pudo revisar las opciones? Si gusta, le ayudo a reservar su arreglo y coordinar la entrega.",
  },
];

export const FRASES_RETOMAR_CONVERSACION_CONDOLENCIAS_IA: FraseRetomarConversacionIa[] = [
  {
    id: "algo_agrado",
    etiqueta: "¿Alguna opción?",
    mensaje: "¿Encontró alguna opción de su agrado o le podemos ayudar en algo?",
  },
  {
    id: "servicios_funerarios",
    etiqueta: "Lugar velación",
    mensaje: "¿Me podría indicar en dónde se realizarán los servicios funerarios?",
  },
  {
    id: "algo_mas",
    etiqueta: "¿Algo más?",
    mensaje: "¿Le podemos ayudar con algo más?",
  },
  {
    id: "continuar_pedido",
    etiqueta: "Continuar pedido",
    mensaje: "Seguimos atentos por si desea continuar con su pedido o ver otras opciones.",
  },
];

/**
 * Pregunta lista para pedirle al cliente un dato que falta para cerrar el pedido
 * ("Producto", "Fecha", "Horario" o "Ubicación", como los nombra el progreso de cierre).
 */
export function construirPreguntaDatoFaltanteChat(
  dato: string | null | undefined,
  tipoVenta?: TipoVentaOmnicanal | null
): FraseRetomarConversacionIa | null {
  const clave = String(dato ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const condolencias = tipoVenta === "CONDOLENCIAS";
  if (clave.startsWith("producto") || clave.startsWith("arreglo")) {
    return {
      id: "pedir_producto",
      etiqueta: "Pedir arreglo",
      mensaje: condolencias
        ? "Para avanzar con su pedido, ¿cuál de los arreglos desea? Puede elegirlo en las fotos que le compartí o escribirme su nombre."
        : "Para avanzar con su pedido, ¿cuál de los arreglos le gustó? 🌸 Puede elegirlo en las fotos que le compartí o escribirme su nombre.",
    };
  }
  if (clave.startsWith("fecha")) {
    return {
      id: "pedir_fecha",
      etiqueta: "Pedir fecha",
      mensaje: "¿Para qué fecha necesita la entrega?",
    };
  }
  if (clave.startsWith("horario") || clave.startsWith("hora")) {
    return {
      id: "pedir_horario",
      etiqueta: "Pedir horario",
      mensaje:
        "¿En qué rango de horario prefiere la entrega? Tenemos de 9:00am a 1:00pm, de 1:00pm a 5:00pm o de 5:00pm a 8:00pm.",
    };
  }
  if (clave.startsWith("sala")) {
    return {
      id: "pedir_sala",
      etiqueta: "Pedir sala",
      mensaje: "¿Me podría indicar el número o nombre de la sala de velación?",
    };
  }
  if (clave.startsWith("ubicacion") || clave.startsWith("direccion")) {
    return {
      id: "pedir_ubicacion",
      etiqueta: "Pedir ubicación",
      mensaje: condolencias
        ? "¿Me podría indicar en dónde se realizarán los servicios funerarios?"
        : "¿Me comparte la dirección o la ubicación de entrega, por favor?",
    };
  }
  return null;
}

export function obtenerFrasesRetomarConversacionIa(
  tipoVenta?: TipoVentaOmnicanal | null,
  faltantesCierre?: string[] | null
): FraseRetomarConversacionIa[] {
  const base =
    tipoVenta === "CONDOLENCIAS"
      ? FRASES_RETOMAR_CONVERSACION_CONDOLENCIAS_IA
      : FRASES_RETOMAR_CONVERSACION_IA;
  const preguntas = (faltantesCierre ?? [])
    .map((f) => construirPreguntaDatoFaltanteChat(f, tipoVenta))
    .filter((f): f is FraseRetomarConversacionIa => Boolean(f));
  if (preguntas.length === 0) return base;
  const vistos = new Set<string>();
  return [...preguntas, ...base].filter((f) => {
    if (vistos.has(f.mensaje)) return false;
    vistos.add(f.mensaje);
    return true;
  });
}

/**
 * Indica si una conversación abierta está esperando respuesta de parte del cliente
 * (último mensaje visible enviado por ARIA o por un asesor humano, o estado EN_ESPERA_CLIENTE).
 */
export function estaEsperandoRespuestaClienteChat(
  conv:
    | Pick<ConversacionOmnicanal, "estadoAtencion" | "ultimoMensajeOrigen">
    | null
    | undefined,
  mensajes?: Array<Pick<MensajeOmnicanal, "origen">> | null
): boolean {
  if (!conv || conv.estadoAtencion === "CERRADO") return false;
  if (conv.estadoAtencion === "EN_ESPERA_CLIENTE") return true;

  if (Array.isArray(mensajes) && mensajes.length > 0) {
    for (let i = mensajes.length - 1; i >= 0; i -= 1) {
      const org = mensajes[i]?.origen;
      if (org === "CLIENTE") return false;
      if (org === "BOT_ARIA" || org === "ASESORA_HUMANA") return true;
    }
  }

  return (
    conv.ultimoMensajeOrigen === "BOT_ARIA" ||
    conv.ultimoMensajeOrigen === "ASESORA_HUMANA"
  );
}

export interface ResumenReanudacionIaChat {
  resumenEjecutivo: string;
  productoDetectado: string | null;
  totalEstimadoUsd: number;
  fechaEntrega: string | null;
  franjaHora: string | null;
  ubicacion: string | null;
  estadoCobro: string;
  faltantesCierre: string[];
  hayMensajePendienteCliente: boolean;
  ultimoMensajeCliente: string | null;
  ultimoMensajeHumano: string | null;
  totalMensajesLeidos: number;
  contextoParaAria: string;
  /**
   * Mensajes del cliente que Carolina no respondió porque llegaron durante la pausa humana
   * y después respondió la asesora (pueden haber quedado sin atender, ej. la ubicación).
   */
  mensajesClienteSinRespuestaIa: string[];
}

/**
 * Re-lee el historial completo del chat activo y genera un resumen estructurado
 * para presentar al vendedor antes de confirmar la reanudación de ARIA tras una pausa.
 */
export function construirResumenEstadoChatParaReanudacion(params: {
  mensajes: Array<Pick<MensajeOmnicanal, "origen" | "contenido" | "autorNombre" | "creadoEn" | "detalle">>;
  datosVenta?: DatosVentaConversacion | null;
  remitenteNombre?: string | null;
}): ResumenReanudacionIaChat {
  const relevantes = (params.mensajes || []).filter(
    (m) => m.origen === "CLIENTE" || m.origen === "BOT_ARIA" || m.origen === "ASESORA_HUMANA"
  );
  const autoDatos = autoCompletarDatosVentaDesdeMensajes(
    params.datosVenta,
    relevantes.map((m, idx) => ({
      id: `res-${idx}`,
      origen: m.origen,
      contenido: m.contenido,
      autorNombre: m.autorNombre,
      tipoContenido: "TEXTO",
      estadoEntrega: "ENTREGADO",
      detalle: m.detalle,
      creadoEn: m.creadoEn,
    })),
    params.remitenteNombre ? { remitenteNombre: params.remitenteNombre } : null
  );

  const progreso = calcularProgresoDatosVenta(autoDatos);
  const faltantesCierre = progreso.itemsCierre
    .filter((it) => !it.completo)
    .map((it) => it.etiqueta);

  const ultimoRelevante = relevantes[relevantes.length - 1] ?? null;
  const hayMensajePendienteCliente = ultimoRelevante?.origen === "CLIENTE";

  // Mensajes del cliente posteriores a la última respuesta de Carolina, cuando después respondió
  // una asesora: la respuesta humana pudo atender solo una parte (ej. el horario y no la ubicación).
  let idxUltimoBot = -1;
  relevantes.forEach((m, i) => {
    if (m.origen === "BOT_ARIA") idxUltimoBot = i;
  });
  const mensajesClienteSinRespuestaIa =
    !hayMensajePendienteCliente && ultimoRelevante?.origen === "ASESORA_HUMANA"
      ? relevantes
          .slice(idxUltimoBot + 1)
          .filter((m) => m.origen === "CLIENTE")
          .map((m) =>
            String(m.contenido || "")
              .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "[Foto]")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 160)
          )
          .filter(Boolean)
      : [];

  const ultClienteObj = [...relevantes].reverse().find((m) => m.origen === "CLIENTE") ?? null;
  const ultHumanoObj = [...relevantes].reverse().find((m) => m.origen === "ASESORA_HUMANA") ?? null;

  const ultClienteTxt = ultClienteObj
    ? String(ultClienteObj.contenido || "").replace(/\s+/g, " ").trim().slice(0, 180)
    : null;
  const ultHumanoTxt = ultHumanoObj
    ? String(ultHumanoObj.contenido || "").replace(/\s+/g, " ").trim().slice(0, 180)
    : null;

  const memoriaVisual = construirMemoriaVisualChat(relevantes).trim();
  const totalEstimadoUsd = calcularTotalDatosVenta(autoDatos);
  const ubicacionResumen =
    [autoDatos.sector, autoDatos.direccionReferencia].filter(Boolean).join(" · ") ||
    autoDatos.ubicacionUrl ||
    null;

  const partesResumen: string[] = [];
  if (autoDatos.producto) {
    partesResumen.push(
      `Producto: ${autoDatos.producto}${
        autoDatos.precioProducto ? ` ($${Number(autoDatos.precioProducto).toFixed(2)})` : ""
      }`
    );
  }
  if (autoDatos.fechaEntrega || autoDatos.franjaHora) {
    partesResumen.push(
      `Entrega: ${[autoDatos.fechaEntrega, autoDatos.franjaHora].filter(Boolean).join(" · ")}`
    );
  }
  if (ubicacionResumen) {
    partesResumen.push(`Ubicación: ${ubicacionResumen.slice(0, 90)}`);
  }
  if (totalEstimadoUsd > 0) {
    partesResumen.push(`Total actual: $${totalEstimadoUsd.toFixed(2)} USD (${autoDatos.estadoCobro || "COTIZANDO"})`);
  }
  if (ultHumanoTxt) {
    partesResumen.push(`Última respuesta humana durante la pausa: "${ultHumanoTxt}"`);
  }
  if (ultClienteTxt) {
    partesResumen.push(
      `${hayMensajePendienteCliente ? "Pendiente por responder del cliente" : "Último mensaje del cliente"}: "${ultClienteTxt}"`
    );
  }
  if (faltantesCierre.length > 0) {
    partesResumen.push(`Falta confirmar para cerrar: ${faltantesCierre.join(", ")}`);
  } else {
    partesResumen.push("Los 4 datos clave de cierre están completos (listo para cobro).");
  }

  const resumenEjecutivo = partesResumen.join("\n• ");

  // Construir extracto cronológico compacto de los últimos mensajes (especialmente intervenciones humanas)
  const ultimosTurnos = relevantes
    .slice(-10)
    .map((m) => {
      const rol =
        m.origen === "CLIENTE"
          ? "Cliente"
          : m.origen === "ASESORA_HUMANA"
            ? `Vendedor(${m.autorNombre || "Humano"})`
            : "ARIA";
      const det = (m.detalle ?? {}) as Record<string, unknown>;
      const respA =
        det.respuesta_a && typeof det.respuesta_a === "object"
          ? (det.respuesta_a as Record<string, unknown>)
          : null;
      const prefCita = respA?.texto
        ? `[citando "${String(respA.texto).slice(0, 60)}"] `
        : "";
      const txtLimpio = String(m.contenido || "")
        .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "[Foto]")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 140);
      return `${rol}: ${prefCita}${txtLimpio}`;
    })
    .join(" | ");

  const contextoParaAria =
    `[CONTEXTO DE REANUDACIÓN TRAS PAUSA HUMANA: Una asesora humana atendió parte del chat y ahora retomas la conversación. NO repitas preguntas ya respondidas ni reenvíes el catálogo ya mostrado. ` +
    `Estado actual: ${partesResumen.join(" ; ")}. ` +
    `${memoriaVisual ? `${memoriaVisual} ` : ""}` +
    `Historial reciente: ${ultimosTurnos}.]`;

  return {
    resumenEjecutivo: resumenEjecutivo ? `• ${resumenEjecutivo}` : "Sin mensajes relevantes aún.",
    productoDetectado: autoDatos.producto?.trim() || null,
    totalEstimadoUsd,
    fechaEntrega: autoDatos.fechaEntrega?.trim() || null,
    franjaHora: autoDatos.franjaHora?.trim() || null,
    ubicacion: ubicacionResumen,
    estadoCobro: autoDatos.estadoCobro || "COTIZANDO",
    faltantesCierre,
    hayMensajePendienteCliente,
    ultimoMensajeCliente: ultClienteTxt,
    ultimoMensajeHumano: ultHumanoTxt,
    totalMensajesLeidos: relevantes.length,
    mensajesClienteSinRespuestaIa,
    contextoParaAria,
  };
}

/**
 * Extrae todas las URLs de imágenes Markdown (`![alt](url)`) presentes en un mensaje.
 */
export function extraerUrlsImagenesMarkdown(texto: string | null | undefined): string[] {
  const bruto = String(texto ?? "");
  if (!bruto) return [];
  const matches = Array.from(bruto.matchAll(/!\s*\[[^\]]*\]\s*\(\s*(https?:\/\/[^)\s]+)\s*\)/gi));
  return Array.from(new Set(matches.map((m) => String(m[1] || "").trim()).filter(Boolean)));
}

/**
 * Determina si el mensaje actual del cliente solicita explícitamente ver más o nuevas opciones de catálogo.
 */
export function clienteSolicitaMasOpcionesCatalogo(texto: string | null | undefined): boolean {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /\b(?:otras?\s+opciones|otra\s+opcion|mas\s+opciones|mas\s+ejemplos|ver\s+ejemplos|quiero\s+ver\s+(?:ejemplos|arreglos|opciones|modelos)|deseo\s+ver\s+(?:los\s+|mas\s+)?(?:arreglos|ejemplos|opciones|modelos)|ver\s+mas|muestrame|enviame\s+(?:fotos|opciones|catalogo|ejemplos)|catalogo|que\s+(?:otros?\s+)?(?:arreglos|opciones|modelos|productos)\s+tienen|tienes?\s+(?:algo|arreglos|opciones|modelos)\s+(?:de|para)|algun\s+otro|otro\s+(?:modelo|arreglo|diseno)|otros?\s+(?:modelos|arreglos|ejemplos)|cambiar\s+(?:el\s+|de\s+)?arreglo|quiero\s+cambiar|algo\s+mas\s+(?:economico|barato|grande|pequeno|sencillo|lujoso)|deseo\s+de\s+(?:condolencias|rosas|girasoles|aniversario|cumpleanos|eventos))\b/.test(
    norm
  );
}

/**
 * El cliente pregunta si puede cambiar su pedido sin decir por qué arreglo
 * ("¿puedo cambiar mi pedido?", "quisiera cambiar el arreglo", "se puede cambiar?").
 * No aplica si habla de fecha, hora, dirección o tarjeta, ni si ya dice por qué cambiarlo
 * ("cambiarlo por rosas"): eso lo atiende Carolina o el flujo correspondiente.
 */
export function clientePreguntaCambiarPedidoSinDetalle(texto: string | null | undefined): boolean {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!norm || norm.length > 90 || !/cambi/.test(norm)) return false;
  if (/\b(?:fecha|hora|horario|rango|direccion|ubicacion|dia|tarjeta|dedicatoria|mensaje|firma|telefono|numero)\b/.test(norm)) {
    return false;
  }
  if (/\bcambiar(?:lo|la)?\s+(?:por|a)\s+\S+/.test(norm)) return false;
  return (
    /\b(?:puedo|podria|podemos|se\s+puede|quisiera|quiero|deseo|necesito|me\s+gustaria)\s+cambiar(?:lo|la)?\b/.test(norm) ||
    /\bcambiar(?:lo|la)?\s+(?:mi|el|de|ese|este|esta|la|mis)?\s*(?:pedido|arreglo|producto|compra|orden|opcion|eleccion|seleccion)\b/.test(norm)
  );
}

/**
 * Respuesta a "¿puedo cambiar mi pedido?" (pedido aún sin pagar): sí, y el cliente puede elegir y
 * personalizar otro arreglo en la web (vuelve al chat con "Comprar"), o contar qué quiere cambiar.
 */
export function construirMensajesCambioPedidoAutoservicio(params: {
  urlCatalogo: string;
  esCondolencias?: boolean;
}): [string, string] {
  if (params.esCondolencias) {
    return [
      `Claro que sí. Puede elegir otro arreglo en nuestra web y personalizarlo; al tocar *Comprar* regresa a este chat con su selección:\n${params.urlCatalogo}`,
      "O si prefiere, cuénteme qué le gustaría cambiar y con gusto le ayudo.",
    ];
  }
  return [
    `¡Claro que sí! 😊 Puede elegir otro arreglo en nuestra web y personalizarlo (colores, tamaño y extras). Al tocar *Comprar* regresa a este chat con su selección:\n${params.urlCatalogo}`,
    "O si prefiere, cuénteme qué le gustaría cambiar y con gusto le ayudo 🌸",
  ];
}

/**
 * Detecta cuando el cliente solicita explícitamente cancelar o cambiar el arreglo
 * previamente consultado/seleccionado (ej. "ya no deseo ese arreglo quiero cambiar",
 * "esa ya no cancelala", "quiero hacer otra compra").
 */
export function clienteSolicitaCambiarOCancelarArreglo(texto: string | null | undefined): boolean {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /\b(?:ya\s+no\s+(?:deseo|quiero)\s+(?:ese|esa|este|esta|el\s+arreglo)|quiero\s+cambiar(?:\s+(?:de\s+)?arreglo)?|cambiar\s+(?:el\s+|de\s+)?arreglo|esa\s+ya\s+no|ese\s+ya\s+no|cancelala|cancelalo|cancelar\s+(?:ese|esa|el\s+pedido|ese\s+arreglo)|quiero\s+hacer\s+otra\s+compra|mejor\s+otro\s+arreglo|no\s+quiero\s+ese)\b/.test(
    norm
  );
}

/**
 * Determina si el mensaje del cliente es ÚNICAMENTE un saludo simple o pedido genérico
 * de información sin intención comercial concreta ni ocasión/producto específico
 * (ej. "Hola", "Buenas tardes", "Saludos", "Hola .. quiero información").
 */
export function esSaludoSimpleSinIntencion(texto: string | null | undefined): boolean {
  const raw = String(texto || "").trim();
  if (!raw || raw.length > 85) return false;
  if (
    raw.includes("?") &&
    !/^(?:hola|buenas?|saludos?)[,\s.!]*c[oó]mo\s+est[aá]n?\??$/i.test(raw) &&
    !/^(?:hola+|buen[oa]s\s+(?:d[ií]as?|tardes?|noches?)|saludos?)[\s,.!:-]*(?:me\s+(?:puede|pueden|podr[ií]a|ayuda)\s+(?:dar\s+|brindar\s+)?info(?:rmaci[oó]n)?|tienen\s+info(?:rmaci[oó]n)?|info(?:rmaci[oó]n)?)\s*\??$/i.test(
      raw
    )
  ) {
    return false;
  }
  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!norm) return false;

  // Si menciona cualquier ocasión, flor, arreglo, servicio, precio o entrega, SÍ hay intención
  if (
    /\b(?:funeral|condolencia|pesame|velorio|velacion|corona|pedestal|abanico|canasta|bouquet|ramo|rosa|rosas|girasol|girasoles|tulipan|orquidea|lirio|arreglo|arreglos|evento|eventos|boda|matrimonio|quince|cumpleanos|aniversario|grado|graduacion|bautizo|decoracion|precio|cuanto|cuesta|envio|domicilio|entrega|ubicacion|pago|pagar|transferencia|tarjeta|horario|hoy|manana)\b/.test(
      norm
    )
  ) {
    return false;
  }

  return /^(?:hola+|buenos\s+dias?|buenas\s+tardes?|buenas\s+noches?|buenas?|saludos?|hey|buen\s+dia|que\s+tal|info|informacion|quiero\s+informacion|necesito\s+informacion|deseo\s+informacion|quisiera\s+informacion|me\s+puede\s+dar\s+informacion|me\s+pueden\s+dar\s+informacion|ayuda\s+con\s+informacion)(?:\s+(?:hola+|buenos\s+dias?|buenas\s+tardes?|buenas\s+noches?|buenas?|saludos?|tinkay|floristeria|amigos?|disculpe|disculpa|por\s+favor|porfa|como\s+estan?|como\s+le\s+va|un\s+favor|una\s+consulta|quiero\s+informacion|necesito\s+informacion|deseo\s+informacion|quisiera\s+informacion|quiero\s+info|necesito\s+info|deseo\s+info|me\s+puede\s+dar\s+informacion|me\s+pueden\s+dar\s+informacion|me\s+ayuda\s+con\s+informacion|ayuda\s+con\s+informacion|informacion|info))*\s*$/.test(
    norm
  );
}

/**
 * Elimina un saludo/presentación redundante al inicio de una respuesta cuando el bot
 * ya saludó y se presentó previamente en el mismo chat (evita "Hola, buenas noches!
 * Soy Carolina de Tinkay..." dos veces seguidas).
 */
export function eliminarSaludoRedundanteInicio(texto: string | null | undefined): string {
  const original = String(texto || "").trim();
  if (!original) return "";

  const limpio = original
    .replace(
      /^(?:[¡!]?\s*hola(?:\s*,?\s*buen[oa]s\s+(?:d[ií]as|tardes|noches))?[!.,\s]*|buen[oa]s\s+(?:d[ií]as|tardes|noches)[!.,\s]*)(?:soy\s+carolina\s+de\s+tinkay(?:\s+florister[ií]a)?(?:\s+en\s+quito)?[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)?(?:(?:le\s+atiendo\s+con\s+gusto|con\s+gusto\s+le\s+(?:atiendo|ayudo))[^.\n!?]*[.!🌿☺️😊🤍🙏]*\s*)*/i,
      ""
    )
    .trim();

  if (!limpio || limpio.length < 8) return original;
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

/**
 * Construye el saludo breve de presentación de Carolina según la hora de Ecuador
 * (sin pregunta de cierre, para anteponer a respuestas de introducción como /Eventos).
 */
export function construirSaludoPresentacionCarolinaEcuador(ahora: Date = new Date()): string {
  const horaEc = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/Guayaquil",
    }).format(ahora)
  ) % 24;
  const saludo =
    horaEc >= 4 && horaEc < 12
      ? "buenos días"
      : horaEc >= 12 && horaEc < 19
        ? "buenas tardes"
        : "buenas noches";
  return `¡Hola, ${saludo}! Soy Carolina de Tinkay Floristería en Quito.`;
}

/**
 * Construye el saludo inicial cordial cuando el cliente solo saluda sin expresar aún intención.
 */
export function construirSaludoInicialSinIntencionEcuador(ahora: Date = new Date()): string {
  return `${construirSaludoPresentacionCarolinaEcuador(ahora)} ¿En qué le puedo servir? ☺️`;
}

/**
 * Variaciones naturales para compartir el enlace del catálogo web sin repetir siempre
 * la misma frase literal ni disparar falsos positivos de anti-repetición.
 */
export function construirFraseCatalogoWebVariada(url: string, indiceVariacion = 0): string {
  const variantes = [
    `Le comparto nuestro catálogo web completo en el enlace 🔗👉🏼 ${url}`,
    `Más ejemplos disponibles en nuestro catálogo completo 🔗👉🏼 ${url}`,
    `Encuentre todas las opciones en nuestra tienda web 🔗👉🏼 ${url}`,
    `Puede explorar el catálogo completo aquí 🔗👉🏼 ${url}`,
  ];
  const idx = Math.abs(Math.trunc(indiceVariacion)) % variantes.length;
  return variantes[idx]!;
}

/**
 * Limpia el nombre del producto extraído desde un `buttonId` (`sel_prod::Nombre::Precio`
 * o `info_prod::Nombre::Precio`), removiendo descripciones largas tras coma, saltos de línea
 * o truncamientos heredados.
 */
export function limpiarNombreProductoDesdeBoton(nombreRaw: string | null | undefined): string {
  const primeraLinea = String(nombreRaw || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  if (!primeraLinea) return "";

  let limpio = primeraLinea.replace(/\*+/g, "").replace(/\s+/g, " ").trim();
  const idxComa = limpio.indexOf(",");
  if (idxComa >= 3) {
    const antes = limpio.slice(0, idxComa).trim();
    const despues = limpio.slice(idxComa + 1).trim();
    if (despues.length >= 12 || antes.length >= 14 || limpio.length > 48) {
      limpio = antes;
    }
  }
  limpio = limpio
    .replace(/^[\s•\-–—*]+/, "")
    .replace(/[,;:—–\-\s]+$/, "")
    .trim();

  if (limpio.length > 80) {
    const corte = limpio.slice(0, 80);
    const ultimoEspacio = corte.lastIndexOf(" ");
    limpio = (ultimoEspacio > 35 ? corte.slice(0, ultimoEspacio) : corte).replace(
      /[,;:—–\-\s]+$/,
      ""
    );
  }
  return limpio;
}

/**
 * Construye el enlace exacto al catálogo web filtrando ÚNICAMENTE por categorías/palabras
 * clave explícitamente mencionadas por el cliente (nunca inventa formatos como `bouquet`
 * si el cliente solo pidió ocasión, p. ej. cumpleaños).
 */
export function construirUrlCatalogoFiltradaPorConsulta(params: {
  dominioWeb: string;
  textoCliente?: string | null;
  tipoVenta?: TipoVentaOmnicanal | null;
  wref?: string | null;
}): string {
  const dominio = (params.dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "");
  const wrefTrim = String(params.wref || "").trim();
  const anexarWref = (url: string): string => {
    if (!wrefTrim) return url;
    return `${url}${url.includes("?") ? "&" : "?"}wref=${encodeURIComponent(wrefTrim)}`;
  };

  const norm = String(params.textoCliente || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  const intencion = detectarIntencionExplicitaChat(params.textoCliente);
  const tipoVentaEfectivo = params.tipoVenta ?? intencion;

  if (tipoVentaEfectivo === "CONDOLENCIAS") {
    const matchFormatoCond: Array<{ token: string; patron: RegExp }> = [
      { token: "corona", patron: /\bcoronas?\b/ },
      { token: "pedestal", patron: /\bpedestal(?:es)?\b/ },
      { token: "abanico", patron: /\babanicos?\b/ },
      { token: "canasta", patron: /\bcanastas?\b/ },
      { token: "cruz", patron: /\bcru(?:z|ces)\b/ },
    ];
    const formato = matchFormatoCond.find((m) => m.patron.test(norm))?.token;
    return anexarWref(
      formato
        ? `${dominio}/?buscar=${encodeURIComponent(`condolencias ${formato}`).replace(/%20/g, "+")}`
        : `${dominio}/categoria/condolencias`
    );
  }

  if (tipoVentaEfectivo === "EVENTOS") {
    if (/\b(?:bodas?|matrimonios?)\b/.test(norm)) {
      return anexarWref(`${dominio}/?buscar=eventos+boda`);
    }
    if (/\b(?:corporativ[oa]s?|empresas?|empresarial)\b/.test(norm)) {
      return anexarWref(`${dominio}/?buscar=eventos+corporativo`);
    }
    if (/\b(?:mobiliarios?|rentas?|alquiler(?:es)?)\b/.test(norm)) {
      return anexarWref(`${dominio}/?buscar=mobiliario`);
    }
    return anexarWref(`${dominio}/categoria/eventos`);
  }

  const reglasTokens: Array<{ token: string; patron: RegExp }> = [
    // Formato (solo si el cliente lo menciona explícitamente)
    { token: "bouquet", patron: /\b(?:bouquets?|ramos?)\b/ },
    { token: "box", patron: /\b(?:box|boxes|cajas?)\b/ },
    { token: "florero", patron: /\b(?:floreros?|base\s+de\s+cristal|pecera)\b/ },
    { token: "corazon", patron: /\bcorazon(?:es)?\b/ },
    { token: "coreano", patron: /\bcorean[oa]s?\b/ },
    { token: "canasta", patron: /\bcanastas?\b/ },
    // Flor
    { token: "rosas", patron: /\brosas?\b/ },
    { token: "girasoles", patron: /\bgirasol(?:es)?\b/ },
    { token: "orquideas", patron: /\borquideas?\b/ },
    { token: "tulipanes", patron: /\btulipan(?:es)?\b/ },
    { token: "lirios", patron: /\blirios?\b/ },
    { token: "gerberas", patron: /\bgerberas?\b/ },
    { token: "claveles", patron: /\bclavel(?:es)?\b/ },
    { token: "hortensias", patron: /\bhortensias?\b/ },
    // Color
    { token: "rojas", patron: /\broj[oa]s?\b/ },
    { token: "blancas", patron: /\bblanc[oa]s?\b/ },
    { token: "rosadas", patron: /\brosad[oa]s?\b/ },
    { token: "amarillas", patron: /\bamarill[oa]s?\b/ },
    { token: "azules", patron: /\bazul(?:es)?\b/ },
    { token: "lilas", patron: /\b(?:lilas?|morad[oa]s?)\b/ },
    { token: "fucsia", patron: /\bfucsias?\b/ },
    { token: "durazno", patron: /\b(?:durazno|melocoton)\b/ },
    // Ocasión
    { token: "cumpleanos", patron: /\bcumple(?:anos)?\b/ },
    { token: "aniversario", patron: /\baniversarios?\b/ },
    { token: "amor", patron: /\b(?:amor|romance|romantic[oa]|enamorados|san\s+valentin|novia|esposa)\b/ },
    { token: "graduacion", patron: /\b(?:graduacion|graduad[oa]s?|grado)\b/ },
    { token: "nacimiento", patron: /\b(?:nacimiento|bebes?|baby\s+shower|maternidad)\b/ },
    { token: "agradecimiento", patron: /\b(?:agradecimiento|gracias)\b/ },
    { token: "recuperate", patron: /\b(?:recuperate|salud|hospital|mejoria)\b/ },
    { token: "madre", patron: /\b(?:mamas?|madres?)\b/ },
    { token: "mujer", patron: /\bmujer(?:es)?\b/ },
    { token: "pedida", patron: /\b(?:pedida\s+de\s+mano|compromiso)\b/ },
  ];

  // La búsqueda de la web suma resultados por cada palabra (lógica OR): varias palabras muestran
  // casi todo el catálogo. Se usa UN solo filtro, el más específico: ocasión > formato > flor > color.
  const ordenGrupos = [
    new Set(["cumpleanos", "aniversario", "amor", "graduacion", "nacimiento", "agradecimiento", "recuperate", "madre", "mujer", "pedida"]),
    new Set(["bouquet", "box", "florero", "corazon", "coreano", "canasta"]),
    new Set(["rosas", "girasoles", "orquideas", "tulipanes", "lirios", "gerberas", "claveles", "hortensias"]),
  ];
  const tokensDetectados = reglasTokens.filter((r) => r.patron.test(norm)).map((r) => r.token);
  const tokenFiltro =
    ordenGrupos.map((g) => tokensDetectados.find((t) => g.has(t))).find(Boolean) ||
    tokensDetectados[0];

  if (tokenFiltro) {
    return anexarWref(`${dominio}/?buscar=${tokenFiltro}`);
  }

  if (
    /\b(?:entrega\s+inmediata|listo\s+para\s+hoy|ya\s+listo|disponible\s+ahora)\b/.test(norm)
  ) {
    return anexarWref(`${dominio}/categoria/entrega-inmediata`);
  }

  return anexarWref(`${dominio}/categoria/arreglos-florales`);
}

export interface ArregloEntregaInmediataMatchInput {
  nombre: string;
  precio: number;
  precioComparacion?: number | null;
  descripcion?: string | null;
  tiempoEntregaTexto?: string | null;
  imagenUrl?: string | null;
  stockDisponible?: number;
  activo?: boolean;
  usos?: string[];
  categoriaOrigenNombre?: string | null;
  categoriaOrigenSlug?: string | null;
}

const PALABRAS_BUSQUEDA_VACIAS_INMEDIATA = new Set([
  "hola",
  "buenos",
  "buenas",
  "dias",
  "tardes",
  "noches",
  "saludos",
  "quiero",
  "busco",
  "necesito",
  "deseo",
  "algo",
  "para",
  "unas",
  "unos",
  "tiene",
  "tienen",
  "disponible",
  "disponibles",
  "arreglo",
  "arreglos",
  "flores",
  "flor",
  "favor",
  "precio",
  "cuanto",
  "cuesta",
  "opciones",
  "catalogo",
  "hoy",
  "manana",
  "entrega",
  "inmediata",
  "domicilio",
]);

function normalizarTextoMatchInmediata(texto: string | null | undefined): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function esItemInmediataCondolencias(item: ArregloEntregaInmediataMatchInput): boolean {
  const usosNorm = (item.usos ?? []).map((u) => normalizarTextoMatchInmediata(u));
  if (usosNorm.some((u) => /condolencia|funeral|exequial|pesame|velacion/.test(u))) {
    return true;
  }
  const bolsa = normalizarTextoMatchInmediata(
    [item.nombre, item.categoriaOrigenNombre, item.categoriaOrigenSlug, item.descripcion]
      .filter(Boolean)
      .join(" ")
  );
  return /\b(?:condolencia|condolencias|funeral|funebre|velorio|velacion|pesame|exequial|corona|pedestal|abanico|ceremonia|sepelio|cruz\s+floral)\b/.test(
    bolsa
  );
}

function esItemInmediataEventos(item: ArregloEntregaInmediataMatchInput): boolean {
  const usosNorm = (item.usos ?? []).map((u) => normalizarTextoMatchInmediata(u));
  if (usosNorm.some((u) => /evento|boda|matrimonio|corporativo|inauguracion/.test(u))) {
    return true;
  }
  const bolsa = normalizarTextoMatchInmediata(
    [item.nombre, item.categoriaOrigenNombre, item.categoriaOrigenSlug, item.descripcion]
      .filter(Boolean)
      .join(" ")
  );
  return /\b(?:evento|eventos|boda|matrimonio|corporativo|inauguracion|arco\s+floral|centro\s+de\s+mesa)\b/.test(
    bolsa
  );
}

/**
 * Selecciona hasta 3 arreglos activos de "Entrega Inmediata" (en stock y con foto válida)
 * que se ajusten a la búsqueda/ocasión del cliente (condolencias, eventos u otros),
 * excluyendo fotos ya mostradas y evitando mezclar arreglos de condolencias en pedidos
 * de ocasiones festivas (o viceversa).
 */
export function filtrarArreglosEntregaInmediataParaConsulta<
  T extends ArregloEntregaInmediataMatchInput,
>(
  items: T[] | null | undefined,
  params: {
    textoCliente?: string | null;
    tipoVenta?: TipoVentaOmnicanal | null;
    urlsYaEnviadas?: string[];
    limite?: number;
  }
): T[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const limite = Math.max(1, Math.min(3, params.limite ?? 3));
  const enviadasSet = new Set(
    (params.urlsYaEnviadas ?? []).map((u) => String(u || "").trim()).filter(Boolean)
  );

  const textoNorm = normalizarTextoMatchInmediata(params.textoCliente);
  const intencionExplicita = detectarIntencionExplicitaChat(params.textoCliente);
  const pideEntregaInmediataExplicita =
    /\b(?:entrega\s+inmediata|listo\s+para\s+hoy|ya\s+listo|para\s+hoy|urgente|inmediato|disponible\s+ahora|en\s+taller|en\s+tienda)\b/.test(
      textoNorm
    );

  // Determinar ocasión buscada: prioridad a la intención explícita del mensaje actual
  const buscaCondolencias =
    intencionExplicita === "CONDOLENCIAS" ||
    (!intencionExplicita && params.tipoVenta === "CONDOLENCIAS");
  const buscaEventos =
    intencionExplicita === "EVENTOS" ||
    (!intencionExplicita && params.tipoVenta === "EVENTOS");

  // En consultas de Eventos (decoración/montaje) NUNCA ofrecer arreglos genéricos de Entrega Inmediata
  // salvo que el cliente pida explícitamente entrega inmediata hoy.
  if (buscaEventos && !pideEntregaInmediataExplicita) {
    return [];
  }

  const tokensCliente = textoNorm
    .split(" ")
    .filter((t) => t.length >= 3 && !PALABRAS_BUSQUEDA_VACIAS_INMEDIATA.has(t));

  const candidatos: Array<{ item: T; score: number }> = [];

  for (const item of items) {
    if (item.activo === false) continue;
    if (item.stockDisponible != null && Number(item.stockDisponible) <= 0) continue;
    const img = String(item.imagenUrl || "").trim();
    if (!img || !/^https?:\/\//i.test(img)) continue;
    if (enviadasSet.has(img)) continue;

    const esCond = esItemInmediataCondolencias(item);
    const esEv = esItemInmediataEventos(item);

    // Regla estricta de separación de ocasiones
    if (buscaCondolencias && !esCond) continue;
    if (!buscaCondolencias && esCond && !(buscaEventos && esEv)) continue;
    if (buscaEventos && !esEv) continue;

    const bolsaItem = normalizarTextoMatchInmediata(
      [
        item.nombre,
        item.descripcion,
        item.categoriaOrigenNombre,
        item.categoriaOrigenSlug,
        ...(item.usos ?? []),
      ]
        .filter(Boolean)
        .join(" ")
    );

    let score = 0;
    if (buscaCondolencias && esCond) score += 20;
    if (buscaEventos && esEv) score += 20;
    if (!buscaCondolencias && !buscaEventos && !esCond) score += 10;
    if (pideEntregaInmediataExplicita) score += 5;

    let coincidenciasTexto = 0;
    for (const tok of tokensCliente) {
      const raiz = tok.endsWith("es") && tok.length > 5
        ? tok.slice(0, -2)
        : tok.endsWith("s") && tok.length > 4
          ? tok.slice(0, -1)
          : tok;
      if (bolsaItem.includes(tok) || (raiz.length >= 4 && bolsaItem.includes(raiz))) {
        coincidenciasTexto += 1;
        score += 15;
      }
    }

    // Si el cliente pidió una flor/producto específico en floristería general (ej. "tulipanes" u "orquídeas")
    // y el item inmediato es de otra flor completamente distinta, no forzarlo a menos que coincida
    const floresEspecificas = ["girasol", "tulipan", "orquidea", "lirio", "gerbera", "clavel", "hortensia", "rosa"];
    const florPedida = floresEspecificas.find((f) => textoNorm.includes(f));
    if (florPedida && !buscaCondolencias && !bolsaItem.includes(florPedida)) {
      continue;
    }

    if (score > 0 || coincidenciasTexto > 0) {
      candidatos.push({ item, score });
    }
  }

  return candidatos
    .sort((a, b) => b.score - a.score)
    .slice(0, limite)
    .map((c) => c.item);
}

/**
 * Construye el bloque de prioridad obligatoria para ARIA cuando existen productos
 * de "Entrega Inmediata" en el taller que coinciden con la búsqueda del cliente.
 */
/** Minutos del día en Ecuador (0–1439). */
export function minutosDelDiaEcuador(ahora: Date = new Date()): number {
  const partes = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Guayaquil",
  }).formatToParts(ahora);
  const h = Number(partes.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const m = Number(partes.find((p) => p.type === "minute")?.value ?? "0");
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/** Horario de atención de la tienda (también lo usa el SQL que reemplaza frases de traspaso). */
export const HORA_APERTURA_TIENDA_MIN = 9 * 60;
export const HORA_CIERRE_TIENDA_MIN = 18 * 60;

/**
 * Frase de un único vendedor cuando algo lo debe revisar el equipo (nunca "le comunico con una
 * asesora"). Fuera del horario de la tienda se aclara que se coordina más tarde.
 */
export function fraseCoordinarConEquipo(ahora: Date = new Date()): string {
  const min = minutosDelDiaEcuador(ahora);
  if (min < HORA_APERTURA_TIENDA_MIN) {
    return "Permítame coordinarlo con mis compañeros del taller; le confirmo más tarde, a partir de las 9:00 am.";
  }
  if (min >= HORA_CIERRE_TIENDA_MIN) {
    return "Permítame coordinarlo con mis compañeros del taller; le confirmo mañana a primera hora.";
  }
  return "Permítame revisarlo con mis compañeros del taller y en unos minutos le confirmo.";
}

/** Regla para ARIA: es el único vendedor del chat, nunca IA ni traspasos, notas solo internas. */
export function construirReglaVendedorUnicoParaAria(ahora: Date = new Date(), compacta = false): string {
  if (compacta) {
    return `[VENDEDORA ÚNICA: nunca digas que eres IA/bot ni que pasarás al cliente con una asesora; si algo lo revisa el equipo: "${fraseCoordinarConEquipo(ahora)}". Notas al equipo solo en [NOTA_INTERNA: ...].]`;
  }
  return (
    `[VENDEDORA ÚNICA DEL CHAT: Tú atiendes este chat de principio a fin. NUNCA digas ni insinúes que eres una IA, asistente virtual, bot o sistema automático. ` +
    `NUNCA digas que comunicarás, pasarás o transferirás al cliente con una asesora, asesor, encargado u otra persona, ni que "alguien más le escribirá". ` +
    `Si algo necesita revisión del equipo (taller, delivery, precio especial, horario fuera de rango), responde lo que sí puedas y di: "${fraseCoordinarConEquipo(ahora)}". ` +
    `Lo que quieras decirle al equipo escríbelo SOLO dentro de [NOTA_INTERNA: ...] junto con [ESCALAR_HUMANO]; PROHIBIDO escribir "Asesora:", "Nota para el equipo" o resúmenes internos en el mensaje al cliente.]`
  );
}

export function construirBloquePrioridadEntregaInmediataParaAria(params: {
  itemsCoincidentes: ArregloEntregaInmediataMatchInput[];
  canal: "whatsapp" | "facebook" | "instagram" | "web";
  urlCatalogoCompletoPlantilla: string;
  tipoVenta?: TipoVentaOmnicanal | null;
  ahora?: Date;
}): string {
  const lista = (params.itemsCoincidentes ?? []).slice(0, 3);
  if (lista.length === 0) return "";

  const detalleItems = lista
    .map((it) => {
      const precioNum = Number(it.precio) || 0;
      const precioTxt = Number.isInteger(precioNum) ? `${precioNum}.00` : precioNum.toFixed(2);
      const descLimpia = String(it.descripcion || "")
        .replace(/\s+/g, " ")
        .trim();
      let descCorta = descLimpia;
      if (descLimpia.length > 95) {
        const corte = descLimpia.slice(0, 95);
        const ultimoEspacio = corte.lastIndexOf(" ");
        descCorta = (ultimoEspacio > 40 ? corte.slice(0, ultimoEspacio) : corte).replace(
          /[.,;:\s]+$/,
          ""
        );
      }
      return `- ![${it.nombre}](${it.imagenUrl})\n  *${it.nombre}* — $${precioTxt}${
        descCorta ? `\n  ${descCorta}.` : "."
      }`;
    })
    .join("\n");

  const fraseCierre =
    params.tipoVenta === "CONDOLENCIAS"
      ? "¿Me podría indicar en dónde se realizarán los servicios funerarios?"
      : "Quedo pendiente a cualquier consulta.";

  const cierreCanal =
    params.canal === "whatsapp"
      ? `Al finalizar las opciones, en un párrafo aparte comparte EXACTAMENTE este enlace al catálogo web (sin modificar ni agregar filtros): "Le comparto nuestro catálogo web completo en el enlace 🔗👉🏼 ${params.urlCatalogoCompletoPlantilla}" (NO agregues botones ni preguntas de fecha/horario debajo porque el cierre "${fraseCierre}" se envía automáticamente en el siguiente mensaje).`
      : `Al finalizar las opciones, comparte EXACTAMENTE este enlace al catálogo web (sin modificar ni agregar filtros): "Le comparto nuestro catálogo web completo en el enlace 🔗👉🏼 ${params.urlCatalogoCompletoPlantilla}" y cierra exactamente con "${fraseCierre}"`;

  return (
    `\n[PRIORIDAD OBLIGATORIA — ENTREGA INMEDIATA DISPONIBLE EN TALLER (${lista.length} ${
      lista.length === 1 ? "opción" : "opciones"
    })]:\n` +
    `Tenemos arreglos que coinciden con lo que busca el cliente DISPONIBLES AHORA MISMO EN NUESTRO TALLER listos para entrega inmediata.\n` +
    `REGLA OBLIGATORIA: DEBES INICIAR presentando PRIMERO estas ${lista.length} opciones de entrega inmediata (NUNCA más de 3 productos en total; NO las reemplaces por catálogo bajo pedido mientras haya stock inmediato aquí).\n` +
    (minutosDelDiaEcuador(params.ahora ?? new Date()) < HORA_APERTURA_TIENDA_MIN
      ? `Indica UNA SOLA VEZ, en la línea introductoria, que estos arreglos están listos en nuestro taller y los entregamos hoy desde las 9:00 am, en el primer rango (9:00am a 1:00pm), porque la tienda abre a las 9:00 (ej. "Estos arreglos están listos en nuestro taller y podemos entregarlos hoy desde las 9:00 am:"). PROHIBIDO decir "en 1 a 2 horas" o "ahora mismo" antes de las 9:00. NO repitas "listo en taller" ni el tiempo de entrega en cada producto.\n`
      : `Indica UNA SOLA VEZ, en la línea introductoria, que estos arreglos están listos en nuestro taller y se entregan hoy mismo en ${(lista[0]?.tiempoEntregaTexto || "1 a 2 horas").trim()} (ej. "Estos arreglos están listos en nuestro taller y podemos entregarlos hoy mismo, en 1 a 2 horas:"). NO repitas "listo en taller" ni el tiempo de entrega en cada producto.\n`) +
    `Usa EXACTAMENTE estas fotos Markdown y precios:\n${detalleItems}\n` +
    `${cierreCanal}`
  );
}

/**
 * Detecta si en el historial activo del chat ARIA ya mostró opciones del catálogo con fotos
 * y/o confirmó un producto específico consultado por el cliente (ej. tras enviar una imagen).
 */
export function analizarContextoCatalogoEnChat(
  respuestasPreviasBot: string[],
  productoEnDatosVenta?: string | null
): {
  yaMostroCatalogoOpciones: boolean;
  imagenesYaEnviadas: string[];
  productoYaIdentificado: string | null;
} {
  const imagenesSet = new Set<string>();
  let yaMostroCatalogoOpciones = false;
  let productoDetectado: string | null = productoEnDatosVenta?.trim() || null;

  for (const resp of respuestasPreviasBot || []) {
    const imgs = extraerUrlsImagenesMarkdown(resp);
    if (imgs.length >= 2) {
      yaMostroCatalogoOpciones = true;
    }
    for (const u of imgs) {
      imagenesSet.add(u);
    }

    if (!productoDetectado) {
      const mConf = resp.match(
        /(?:le confirmo que el|el arreglo|el modelo|el producto)\s+([^.,\n]{3,80}?)(?:\s+(?:que mostr[oó]|est[aá] en nuestro cat[aá]logo|tiene un precio|cuesta|a \$))/i
      );
      if (mConf?.[1]) {
        productoDetectado = mConf[1].trim();
      }
    }
  }

  return {
    yaMostroCatalogoOpciones,
    imagenesYaEnviadas: Array.from(imagenesSet),
    productoYaIdentificado: productoDetectado,
  };
}

/**
 * Verifica si una respuesta generada por ARIA repite la misma pregunta, el mismo menú de botones
 * o reenvía fotografías de productos que YA fueron enviadas en esta misma conversación.
 */
export function esRespuestaBotDuplicada(
  respuestaNueva: string,
  respuestasPreviasBot: string[]
): boolean {
  const todas = respuestasPreviasBot || [];
  if (todas.length === 0) return false;

  // 1. Bloqueo estricto de reenvío de fotografías de catálogo ya mostradas en el chat
  const imgsNuevas = extraerUrlsImagenesMarkdown(respuestaNueva);
  if (imgsNuevas.length > 0) {
    const imgsPrevias = new Set<string>();
    for (const prev of todas) {
      for (const u of extraerUrlsImagenesMarkdown(prev)) {
        imgsPrevias.add(u);
      }
    }
    const repetidas = imgsNuevas.filter((u) => imgsPrevias.has(u));
    if (repetidas.length >= 1) {
      return true;
    }
  }

  const recientes = todas.slice(-4);
  const nuevaExt = extraerBotonesInteractivosMensaje(respuestaNueva);
  const botonesNuevosKey =
    nuevaExt.botones.length >= 2
      ? nuevaExt.botones.map((b) => b.toLowerCase().trim()).join("|")
      : "";
  const normNueva = normalizarParaCompararRepeticion(nuevaExt.textoLimpio);

  for (const prev of recientes) {
    const prevExt = extraerBotonesInteractivosMensaje(prev);
    const botonesPrevKey =
      prevExt.botones.length >= 2
        ? prevExt.botones.map((b) => b.toLowerCase().trim()).join("|")
        : "";
    if (botonesNuevosKey && botonesPrevKey && botonesNuevosKey === botonesPrevKey) {
      return true;
    }
    const normPrev = normalizarParaCompararRepeticion(prevExt.textoLimpio);
    if (normNueva.plano.length >= 16 && normNueva.plano === normPrev.plano) {
      return true;
    }
    if (
      normNueva.tokens.size >= 4 &&
      normPrev.tokens.size >= 4 &&
      similitudJaccardTokens(normNueva.tokens, normPrev.tokens) >= 0.7
    ) {
      return true;
    }
  }

  return false;
}

export const RESPUESTA_CONSULTA_BOT_O_IA =
  "No, somos un equipo de ventas con herramientas de automatización. Si me permite, le contacto telefónicamente y coordinamos por esa vía.";

/**
 * Detecta si el cliente pregunta si está hablando con un chatbot, bot, IA, robot,
 * máquina o respuestas automáticas (tolerando errores como "chatboot", "iA", "chat bot"),
 * evitando falsos positivos ("día", "podría", "botón", "botella").
 */
export function detectarPreguntaSiEsBotOIA(texto?: string | null): boolean {
  const raw = String(texto || "").trim();
  if (!raw || raw.length > 260) return false;
  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (
    /\b(?:chat\s*bo+t|robo+t|inteligencia\s+artificial|asistente\s+virtual|auto\s*respondedor)\b/i.test(
      norm
    )
  ) {
    return true;
  }

  if (
    /\b(?:es|eres|son|eres\s+un|es\s+un|es\s+una|eres\s+una|hablo\s+con|hablando\s+con|contesta|responde|atiende|me\s+atiende|atendido\s+por|un|una|o)\s+(?:bo+t|i\.?\s*a\.?|maquina|sistema\s+automatico|mensaje\s+automatico|respuesta\s+automatica)\b/i.test(
      norm
    ) ||
    /^(?:bo+t|i\.?\s*a\.?)\s*\??$/i.test(norm) ||
    /\b(?:i\.?\s*a\.?|bo+t)\s*\?+/i.test(norm)
  ) {
    return true;
  }

  if (
    /\b(?:eres|es|son|hablo\s+con|estoy\s+hablando\s+con)\s+(?:un\s+|una\s+)?(?:persona\s+real|humano|humana|maquina|automatico|automatizado)\b/i.test(
      norm
    ) &&
    (/[?¿]|\b(?:o\s+(?:un\s+|una\s+)?(?:bo+t|robot|ia|maquina|automatico))\b/i.test(norm) ||
      /\b(?:maquina|automatico|automatizado)\b/i.test(norm))
  ) {
    return true;
  }

  if (
    /\b(?:respuestas?\s+automaticas?|mensajes?\s+automaticos?|chat\s+automatico|contesta\s+automaticamente|responde\s+automaticamente)\b/i.test(
      norm
    )
  ) {
    return true;
  }

  return false;
}

/** Minutos sin respuesta (IA activa, último mensaje del cliente) para mostrar la alerta. */
export const MINUTOS_ALERTA_CLIENTE_SIN_RESPUESTA = 2;

export interface EstadoAlertaAtencionHumana {
  requiere: boolean;
  etiquetaCorta: string;
  motivo: string;
  tipo: string | null;
}

/**
 * Evalúa si una conversación requiere atención humana visual (barra naranja en Consola de Ventas):
 * pregunta repetida, solicitud de horario específico, entrega >10 km o escalamiento por IA.
 */
export function evaluarRequiereAtencionHumanaConversacion(
  conv:
    | Pick<
        ConversacionOmnicanal,
        | "estadoAtencion"
        | "motivoEscalamiento"
        | "datosVenta"
        | "ultimoMensajeOrigen"
        | "ultimoMensajeEn"
        | "ultimoMensajeTexto"
      >
    | Pick<ConversacionOmnicanal, "estadoAtencion" | "motivoEscalamiento" | "datosVenta">
    | null
    | undefined,
  ahoraMs: number = Date.now()
): EstadoAlertaAtencionHumana {
  if (!conv) {
    return { requiere: false, etiquetaCorta: "", motivo: "", tipo: null };
  }
  const dv = conv.datosVenta;
  if (dv?.comprobantePendienteValidacion && dv.estadoCobro !== "PAGADO") {
    return {
      requiere: true,
      etiquetaCorta: "🧾 Validar pago",
      motivo:
        "Comprobante de pago por transferencia recibido — requiere validación de un Administrador.",
      tipo: "VALIDAR_COMPROBANTE_PAGO",
    };
  }
  if (dv?.alertaAtencionHumana && !dv.alertaAtencionHumanaRevisada) {
    const tipo = dv.alertaAtencionHumanaTipo || "ATENCION_HUMANA";
    const etiquetaCorta =
      tipo === "PREGUNTA_REPETIDA"
        ? "🔁 Repetida"
        : tipo === "CATALOGO_REPETIDO"
          ? "🖼️ Catálogo rep."
          : tipo === "HORARIO_ESPECIFICO"
            ? "⏰ Hora / Urg."
            : tipo === "ENTREGA_LEJANA_10KM"
              ? "📍 >10 km"
              : tipo === "UBICACION_SIN_MAPS"
                ? "📍 Sin Maps"
                : tipo === "AUDIO_NO_CLARO"
                ? "🎙️ Audio"
                : tipo === "IMAGEN_NO_RECONOCIDA"
                  ? "🖼️ Foto sin ID"
                  : tipo === "CONTENIDO_NO_RELACIONADO"
                    ? "🚫 No relacionado"
                    : tipo === "VALIDAR_COMPROBANTE_PAGO"
                      ? "🧾 Validar pago"
                      : tipo === "PAGO_SIN_RESPUESTA_5MIN"
                        ? "⏱️ Pago 5m"
                        : tipo === "CONSULTA_BOT_O_IA"
                          ? "📞 Bot/IA · Llamar"
                          : tipo === "SEGUIMIENTO_RED_SOCIAL"
                            ? "📱 Red social"
                            : tipo === "MULTIPLES_LINEAS_WHATSAPP"
                              ? "📱 +1 WhatsApp"
                              : tipo === "CAMBIO_ENTREGA_CLIENTE"
                                ? "✏️ Cambio cliente"
                                : tipo === "MENSAJE_CORTESIA"
                                  ? "🙏 Agradece"
                                  : tipo === "EXEQUIALES_REVISAR"
                                    ? "🕯️ Exequiales"
                                    : tipo === "PROFORMA_EVENTO"
                                      ? "📋 Proforma evento"
                                      : tipo === "FACTURA_PENDIENTE"
                                        ? "🧾 Factura"
                                        : tipo === "VENTA_SIN_PEDIDO"
                                          ? "⚠️ Sin pedido"
                                          : tipo === "FOTO_PEDIDO_CLIENTE"
                                            ? "📷 Foto"
                                            : tipo === "CLIENTE_VIP"
                                              ? "⭐ VIP"
                                              : "⚠️ Humano";
    return {
      requiere: true,
      etiquetaCorta,
      motivo: dv.alertaAtencionHumanaMotivo || "Requiere revisión de un asesor humano.",
      tipo,
    };
  }

  // Alerta automática a los 5 minutos si se solicitó pago y el cliente aún no responde ni paga
  if (
    dv?.estadoCobro === "PAGO_SOLICITADO" &&
    conv.estadoAtencion !== "CERRADO" &&
    !dv.alertaAtencionHumanaRevisada
  ) {
    const ultimoOrigen = "ultimoMensajeOrigen" in conv ? conv.ultimoMensajeOrigen : null;
    const ultimoEn = "ultimoMensajeEn" in conv ? conv.ultimoMensajeEn : null;
    const refIso = dv.pagoSolicitadoEn || ultimoEn || null;
    const refMs = refIso ? new Date(refIso).getTime() : NaN;
    if (
      ultimoOrigen !== "CLIENTE" &&
      Number.isFinite(refMs) &&
      ahoraMs - refMs >= 5 * 60 * 1000
    ) {
      const mins = Math.max(5, Math.floor((ahoraMs - refMs) / 60_000));
      return {
        requiere: true,
        etiquetaCorta: `⏱️ Pago ${mins}m`,
        motivo: `Han pasado ${mins} min desde la solicitud de pago sin respuesta — envía un recordatorio manual (/RecordarPago).`,
        tipo: "PAGO_SIN_RESPUESTA_5MIN",
      };
    }
  }

  if (dv?.alertaRevisionHumanaKm && !dv.alertaRevisionHumanaRevisada) {
    return {
      requiere: true,
      etiquetaCorta: "📍 >10 km",
      motivo:
        dv.alertaRevisionHumanaMotivo ||
        `Entrega supera 10 km (${
          dv.distanciaVialKm != null ? `${Number(dv.distanciaVialKm).toFixed(1)} km` : ">10 km"
        }) — revisar manualmente.`,
      tipo: "ENTREGA_LEJANA_10KM",
    };
  }

  if (conv.estadoAtencion === "ESCALADO_HUMANO") {
    return {
      requiere: true,
      etiquetaCorta: "⚠️ Humano",
      motivo: conv.motivoEscalamiento || "Chat escalado para atención humana.",
      tipo: "ESCALADO_IA",
    };
  }

  // Con la IA activa, el último mensaje es del cliente y nadie respondió en 2 minutos
  // (ej. la respuesta de Carolina se cortó): avisar para que nadie quede sin atender.
  if (
    conv.estadoAtencion === "BOT_ACTIVO" &&
    "ultimoMensajeOrigen" in conv &&
    conv.ultimoMensajeOrigen === "CLIENTE"
  ) {
    const ultimoEnSr = "ultimoMensajeEn" in conv ? conv.ultimoMensajeEn : null;
    const textoUltSr = "ultimoMensajeTexto" in conv ? String(conv.ultimoMensajeTexto ?? "") : "";
    const msUlt = ultimoEnSr ? new Date(ultimoEnSr).getTime() : NaN;
    const esperaMs = ahoraMs - msUlt;
    const esReaccion = /\(\s*reaction\s*\)/i.test(textoUltSr);
    if (
      Number.isFinite(msUlt) &&
      !esReaccion &&
      esperaMs >= MINUTOS_ALERTA_CLIENTE_SIN_RESPUESTA * 60_000 &&
      esperaMs <= 12 * 60 * 60_000
    ) {
      const mins = Math.max(MINUTOS_ALERTA_CLIENTE_SIN_RESPUESTA, Math.floor(esperaMs / 60_000));
      return {
        requiere: true,
        etiquetaCorta: `💬 Sin respuesta ${mins}m`,
        motivo: `El cliente escribió hace ${mins} min y nadie le respondió (la IA está activa pero no contestó). Revisa el chat.`,
        tipo: "CLIENTE_SIN_RESPUESTA",
      };
    }
  }

  return {
    requiere: false,
    etiquetaCorta: "",
    motivo: "",
    tipo: null,
  };
}

export type TemaConsultaSimpleRedSocial =
  | "UBICACION"
  | "DOMICILIO"
  | "PAGO_TARJETA"
  | "HORARIO"
  | "CATALOGO"
  | "SALUDO";

export interface ResultadoEvaluacionRedSocial {
  accion: "RESPONDER_SIMPLE" | "ESCALAR_HUMANO";
  temasDetectados: TemaConsultaSimpleRedSocial[];
  respuesta?: string;
  motivoEscalamiento?: string;
}

export function esCanalRedSocialOmnicanal(canal?: string | null): boolean {
  const c = String(canal || "").trim().toLowerCase();
  return c === "facebook" || c === "instagram" || c === "tiktok";
}

/**
 * Motor determinístico para redes sociales (Facebook, Instagram, TikTok):
 * - Responde consultas simples (ubicación, servicio a domicilio, pago con tarjeta, horarios,
 *   catálogo o saludo inicial) SIEMPRE redirigiendo al catálogo web y compartiendo el WhatsApp oficial,
 *   sin volcar fotos masivas ni iniciar flujos largos de venta por DM.
 * - Si el cliente envía más consultas después de la primera respuesta automática, envía una foto/archivo
 *   o realiza una consulta específica/compleja, escala silenciosamente alertando a un humano.
 */
export function evaluarRespuestaSimpleRedSocial(entrada: {
  canal: string;
  texto?: string | null;
  tieneAdjuntoVisual?: boolean;
  respuestasPreviasIa?: number;
  direccionTienda?: string | null;
  mapaUrl?: string | null;
  urlWeb?: string | null;
  whatsappNumero?: string | null;
  ahora?: Date;
}): ResultadoEvaluacionRedSocial {
  const canalEtiqueta = etiquetaCanalMensajeria(entrada.canal);
  const textoRaw = String(entrada.texto || "").trim();
  const prevIa = Math.max(0, Number(entrada.respuestasPreviasIa || 0));

  // Si ya respondimos automáticamente en esta red social y el cliente vuelve a escribir -> humano
  if (prevIa >= 1) {
    return {
      accion: "ESCALAR_HUMANO",
      temasDetectados: [],
      motivoEscalamiento: `Cliente realizó una consulta adicional en ${canalEtiqueta} ("${textoRaw.slice(
        0,
        90
      )}") — requiere atención humana.`,
    };
  }

  // Si envió foto/archivo/sticker en red social sin consulta simple -> humano
  if (entrada.tieneAdjuntoVisual) {
    return {
      accion: "ESCALAR_HUMANO",
      temasDetectados: [],
      motivoEscalamiento: `Cliente envió una foto o archivo en ${canalEtiqueta} — requiere revisión humana.`,
    };
  }

  if (!textoRaw) {
    return {
      accion: "ESCALAR_HUMANO",
      temasDetectados: [],
      motivoEscalamiento: `Mensaje sin texto claro en ${canalEtiqueta} — requiere revisión humana.`,
    };
  }

  const norm = textoRaw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  // Consultas de pedido existente, reclamos o cotizaciones específicas -> humano directo
  if (
    /\b(?:tnk-|reclamo|queja|demora|no\s+lleg[oó]|devoluci[oó]n|factur|cotizaci[oó]n\s+de\s+evento|proforma|boda\s+para\s+\d+|presupuesto\s+de\s+evento)\b/i.test(
      norm
    )
  ) {
    return {
      accion: "ESCALAR_HUMANO",
      temasDetectados: [],
      motivoEscalamiento: `Consulta específica o seguimiento de pedido en ${canalEtiqueta} ("${textoRaw.slice(
        0,
        90
      )}") — requiere atención humana.`,
    };
  }

  const temas: TemaConsultaSimpleRedSocial[] = [];

  if (
    /\b(?:donde\s+estan|donde\s+quedan|donde\s+se\s+encuentran|ubicad[oa]s?|ubicacion|direccion|tienda\s+fisica|local\s+fisico|en\s+que\s+sector|por\s+donde\s+quedan|como\s+llegar|direccion\s+del\s+local)\b/i.test(
      norm
    )
  ) {
    temas.push("UBICACION");
  }

  if (
    /\b(?:servicio\s+a\s+domicilio|a\s+domicilio|hacen\s+envios?|envio\s+a\s+domicilio|entregas?\s+a\s+domicilio|reparten|llevan\s+a\s+domicilio|delivery|envian\s+a|entregan\s+en\s+quito|entregan\s+a\s+domicilio|tienen\s+envio)\b/i.test(
      norm
    )
  ) {
    temas.push("DOMICILIO");
  }

  if (
    /\b(?:pagar\s+con\s+tarjeta|aceptan\s+tarjeta|reciben\s+tarjeta|tarjeta\s+de\s+credito|tarjeta\s+de\s+debito|metodos?\s+de\s+pago|formas?\s+de\s+pago|como\s+(?:puedo\s+)?pagar|pago\s+con\s+tarjeta|transferencia|deuna|pagoplux)\b/i.test(
      norm
    )
  ) {
    temas.push("PAGO_TARJETA");
  }

  if (
    /\b(?:horario|horarios|a\s+que\s+hora\s+(?:abren|cierran|atienden)|hasta\s+que\s+hora|atienden\s+(?:hoy|domingo|sabado|feriado))\b/i.test(
      norm
    )
  ) {
    temas.push("HORARIO");
  }

  if (
    /\b(?:catalogo|precios?|informacion|info\b|ver\s+(?:opciones|arreglos|modelos|ramos)|que\s+(?:tienen|ofrecen)|pagina\s+web|sitio\s+web|link\s+de\s+la\s+web)\b/i.test(
      norm
    )
  ) {
    temas.push("CATALOGO");
  }

  if (temas.length === 0 && esSaludoSimpleSinIntencion(textoRaw)) {
    temas.push("SALUDO");
  }

  if (temas.length === 0) {
    return {
      accion: "ESCALAR_HUMANO",
      temasDetectados: [],
      motivoEscalamiento: `Consulta abierta en ${canalEtiqueta} ("${textoRaw.slice(
        0,
        90
      )}") — requiere atención humana.`,
    };
  }

  const esCondolencias = /\b(?:condolencia|funeral|velorio|pesame|corona|fallecid|difunt)\b/i.test(
    norm
  );

  const ahora = entrada.ahora ?? new Date();
  const horaEc = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hour12: false,
      timeZone: "America/Guayaquil",
    }).format(ahora)
  );
  const saludoHora =
    horaEc >= 4 && horaEc < 12
      ? "buenos días"
      : horaEc >= 12 && horaEc < 19
        ? "buenas tardes"
        : "buenas noches";

  const direccion =
    (entrada.direccionTienda || "").trim() ||
    "Av. De los Granados E14-619, frente a Medicity, sector El Ciclista, Quito";
  const mapaUrl = (entrada.mapaUrl || "").trim();
  const baseWeb = (entrada.urlWeb || "https://www.tinkay.net").trim().replace(/\/+$/, "");
  const filtroCatalogo = esCondolencias
    ? "condolencias"
    : /\bgirasol/i.test(norm)
      ? "girasoles"
      : /\brosa/i.test(norm)
        ? "rosas"
        : /\borquidea/i.test(norm)
          ? "orquideas"
          : "";
  const urlCatalogo = filtroCatalogo
    ? `${baseWeb}/?buscar=${encodeURIComponent(filtroCatalogo)}`
    : baseWeb;

  const waVisible = (entrada.whatsappNumero || "+593 99 292 2343").trim();
  const waDigitos = waVisible.replace(/\D+/g, "") || "593992922343";
  const waLink = `https://wa.me/${waDigitos.startsWith("09") && waDigitos.length === 10 ? `593${waDigitos.slice(1)}` : waDigitos}`;

  const bloques: string[] = [
    `¡Hola, ${saludoHora}! Le saludamos desde Tinkay Floristería en Quito.${esCondolencias ? "" : " 🌿"}`,
  ];

  const respuestasFaq: string[] = [];
  if (temas.includes("UBICACION")) {
    respuestasFaq.push(
      `📍 Estamos ubicados en ${direccion}.${mapaUrl ? `\nMapa: ${mapaUrl}` : ""}`
    );
  }
  if (temas.includes("DOMICILIO")) {
    respuestasFaq.push(
      "🚚 Sí, contamos con servicio a domicilio en Quito y Valles (entregas el mismo día para pedidos regulares hasta las 17:30 y arreglos de condolencias disponibles hasta las 20:00)."
    );
  }
  if (temas.includes("PAGO_TARJETA")) {
    respuestasFaq.push(
      "💳 Sí, aceptamos pagos con tarjeta de crédito o débito (enlace seguro PagoPlux), transferencia bancaria y DeUna."
    );
  }
  if (temas.includes("HORARIO")) {
    respuestasFaq.push(
      "🕒 Nuestro horario de tienda es de 9:00 a 18:00 (hora Quito)."
    );
  }

  if (respuestasFaq.length > 0) {
    bloques.push(respuestasFaq.join("\n\n"));
  }

  bloques.push(
    `🌐 Puede ver nuestro catálogo completo de productos en nuestra web:\n${urlCatalogo}`
  );
  bloques.push(
    `💬 Para más información o atención personalizada, escríbanos a nuestro WhatsApp:\n${waVisible}\n${waLink}`
  );

  return {
    accion: "RESPONDER_SIMPLE",
    temasDetectados: temas,
    respuesta: bloques.join("\n\n"),
  };
}

/**
 * Tiempo mínimo de espera (5.5 segundos >= 5 s) antes de responder automáticamente
 * a mensajes de texto/foto/audio del cliente, para agrupar ráfagas de varios mensajes cortos
 * ("Hola" -> "busco" -> "girasoles") y evaluarlos en conjunto.
 */
export const DEBOUNCE_RAFAGA_CLIENTE_MS = 5500;

export interface MensajeRafagaClienteEntrada {
  contenido?: string | null;
  imagenUrl?: string | null;
  tipoContenido?: string | null;
}

/**
 * Consolida una ráfaga de mensajes consecutivos del cliente en un único texto coherente
 * (eliminando vacíos y duplicados consecutivos exactos) y rescata la imagen principal si existió.
 */
export function consolidarRafagaMensajesCliente(
  mensajes: readonly MensajeRafagaClienteEntrada[]
): {
  textoConsolidado: string;
  imagenUrlPrincipal: string | null;
  cantidadMensajes: number;
} {
  const lineas: string[] = [];
  let imagenUrlPrincipal: string | null = null;

  for (const m of mensajes) {
    const img = String(m.imagenUrl || "").trim();
    if (img && /^https?:\/\//i.test(img)) {
      imagenUrlPrincipal = img;
    }
    const txt = String(m.contenido || "").trim();
    if (!txt) continue;
    const prev = lineas[lineas.length - 1];
    if (prev && prev.toLowerCase() === txt.toLowerCase()) continue;
    lineas.push(txt);
  }

  return {
    textoConsolidado: lineas.join("\n"),
    imagenUrlPrincipal,
    cantidadMensajes: mensajes.length,
  };
}

/**
 * Extrae todos los mensajes consecutivos del cliente que quedaron pendientes de respuesta
 * al final del historial (tras el último mensaje de `BOT_ARIA` o `ASESORA_HUMANA`), junto con
 * el conteo de respuestas IA previas en la conversación.
 */
export function extraerRafagaPendienteClienteDesdeMensajes(
  mensajes: ReadonlyArray<{
    origen: string;
    contenido?: string | null;
    detalle?: Record<string, unknown> | null;
    tipoContenido?: string | null;
  }>
): {
  hayPendiente: boolean;
  textoConsolidado: string;
  cantidadMensajes: number;
  mensajesIaPrevios: number;
  imagenUrlPendiente: string | null;
} {
  let mensajesIaPrevios = 0;
  let idxUltimaRespuesta = -1;

  for (let i = 0; i < mensajes.length; i += 1) {
    const origen = String(mensajes[i]?.origen || "").toUpperCase();
    if (origen === "BOT_ARIA") {
      mensajesIaPrevios += 1;
      idxUltimaRespuesta = i;
    } else if (origen === "ASESORA_HUMANA") {
      idxUltimaRespuesta = i;
    }
  }

  const pendientesCliente: MensajeRafagaClienteEntrada[] = [];
  for (let i = idxUltimaRespuesta + 1; i < mensajes.length; i += 1) {
    const msg = mensajes[i];
    if (!msg) continue;
    if (String(msg.origen || "").toUpperCase() !== "CLIENTE") continue;
    const det = msg.detalle && typeof msg.detalle === "object" ? msg.detalle : null;
    const imagenUrl =
      typeof det?.imagen_url === "string" && det.imagen_url.trim() ? det.imagen_url.trim() : null;
    pendientesCliente.push({
      contenido: msg.contenido ?? "",
      imagenUrl,
      tipoContenido: msg.tipoContenido ?? null,
    });
  }

  const consolidado = consolidarRafagaMensajesCliente(pendientesCliente);
  return {
    hayPendiente: pendientesCliente.length > 0,
    textoConsolidado: consolidado.textoConsolidado,
    cantidadMensajes: consolidado.cantidadMensajes,
    mensajesIaPrevios,
    imagenUrlPendiente: consolidado.imagenUrlPrincipal,
  };
}

/**
 * Determina si una respuesta corta del cliente citando una foto/producto del catálogo
 * confirma explícitamente esa selección (ej. "Este", "Esta", "Ese", "Quiero este", "👆Comprar $50").
 */
export function esSeleccionProductoPorCitaCorta(texto?: string | null): boolean {
  const limpio = String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  if (!limpio) return false;
  if (/^(?:👆\s*)?comprar\s+\$\s*\d+/i.test(limpio)) return true;
  if (/^(?:este|esta|ese|esa|si\s+est[ea]|si\s+es[ea]|est[ea]\s+si|es[ea]\s+si)[.!?\s🙏👍👌]*$/i.test(limpio)) {
    return true;
  }
  return /\b(?:quiero\s+est[ea]|quiero\s+es[ea]|mejor\s+(?:quiero\s+)?est[ea]|mejor\s+(?:quiero\s+)?es[ea]|me\s+llevo\s+est[ea]|me\s+llevo\s+es[ea]|est[ea]\s+por\s+favor|es[ea]\s+por\s+favor|elijo\s+est[ea]|elijo\s+es[ea]|prefiero\s+est[ea]|prefiero\s+es[ea]|confirmo\s+est[ea]|confirmo\s+es[ea]|me\s+quedo\s+con\s+est[ea]|me\s+quedo\s+con\s+es[ea]|me\s+gusto\s+est[ea]|me\s+interesa\s+est[ea])\b/i.test(
    limpio
  );
}

/**
 * Construye en tiempo real (zona horaria Ecuador) las reglas de horario de tienda,
 * cortes por rango (A hasta 12:00, B hasta 16:00, C hasta 17:30), tiempos mínimos
 * (2h elaboración/coordinación, 1–2h entrega inmediata), excepción condolencias (hasta 20:00)
 * y formato ultra-simple de rangos con botones sin duplicar texto.
 */
/**
 * Datos de pago: el modelo nunca los escribe. Pone la etiqueta [DATOS_PAGO] y el servidor
 * (com_fn_interno_blindar_datos_pago_respuesta) la reemplaza por la respuesta rápida oficial
 * /datospago; si el modelo escribe cuentas, titular, RUC o correos de pago, también se reemplazan.
 */
export const REGLA_DATOS_PAGO_ARIA =
  "[DATOS DE PAGO: NUNCA escribas números de cuenta, bancos, titular, cédula/RUC ni correos para pagos. " +
  "Si el cliente elige transferencia o pide los datos para pagar, escribe solo [DATOS_PAGO] en un párrafo aparte " +
  "(el sistema pone los datos oficiales). No digas que el pedido quedó registrado: se confirma al recibir el comprobante.]";

/** Orden de las opciones que Carolina recomienda (las mismas prioridades que la tienda web). */
export const REGLA_ORDEN_RECOMENDACIONES_ARIA =
  "[ORDEN AL RECOMENDAR: 1) arreglos de entrega inmediata (si los hay), 2) productos destacados del catálogo (destacado: true), 3) el resto.]";

export function construirReglasHorariosYBotonesParaAria(
  ahora: Date = new Date(),
  modo: "whatsapp" | "web" = "whatsapp",
  opciones?: {
    yaPagado?: boolean;
    esCatalogoInicial?: boolean;
    tipoVenta?: TipoVentaOmnicanal;
    fechaEntrega?: string | null;
  }
): string {
  const hoyIsoAria = obtenerHoyEcuadorYmd(ahora);
  const fechaEntregaLimpia =
    opciones?.fechaEntrega && /^\d{4}-\d{2}-\d{2}$/.test(opciones.fechaEntrega.trim())
      ? opciones.fechaEntrega.trim()
      : null;
  const esFechaFutura = Boolean(fechaEntregaLimpia && fechaEntregaLimpia > hoyIsoAria);
  const textoFechaFutura =
    esFechaFutura && fechaEntregaLimpia
      ? formatearFechaConDiaSemanaEspanol(fechaEntregaLimpia)
      : null;
  const partes = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Guayaquil",
  }).formatToParts(ahora);

  const hRaw = Number(partes.find((p) => p.type === "hour")?.value ?? "0");
  const mRaw = Number(partes.find((p) => p.type === "minute")?.value ?? "0");
  const hora = Number.isFinite(hRaw) ? hRaw % 24 : 0;
  const minuto = Number.isFinite(mRaw) ? mRaw : 0;
  const minAhora = hora * 60 + minuto;
  const horaTexto = `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;

  let estadoHoy = "";
  let botonesHoy = "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]";
  const reglaVendedorUnico = construirReglaVendedorUnicoParaAria(ahora);
  const avisoAntesDeAbrir =
    minAhora < 9 * 60
      ? " ANTES DE ABRIR: la tienda atiende de 09:00 a 18:00. Las entregas de HOY empiezan en el Rango A (9:00am a 1:00pm): PROHIBIDO prometer \"en 1 a 2 horas\", \"ahora mismo\" o \"de inmediato\" antes de las 9:00. Entregas antes de las 9:00 am o después de las 8:00 pm solo se coordinan con anticipación, con costo adicional y confirmación del taller (no las confirmes tú)."
      : "";
  if (minAhora <= 12 * 60) {
    estadoHoy =
      "Para HOY siguen habilitados: Rango A (9:00am a 1:00pm, corte 12:00), Rango B (1:00pm a 5:00pm, corte 16:00) y Rango C (5:00pm a 8:00pm, corte 17:30).";
    botonesHoy = "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]";
  } else if (minAhora <= 16 * 60) {
    estadoHoy =
      "Rango A (9:00am a 1:00pm) YA CERRADO para HOY (corte 12:00 — NO ofrecer 9:00am a 1:00pm para hoy). Rangos HOY vigentes: Rango B (1:00pm a 5:00pm, corte 16:00) y Rango C (5:00pm a 8:00pm, corte 17:30).";
    botonesHoy = "[BOTONES: 1:00pm a 5:00pm | 5:00pm a 8:00pm]";
  } else if (minAhora <= 17 * 60 + 30) {
    estadoHoy =
      "Rangos A y B YA CERRADOS para HOY (cortes 12:00 y 16:00). ÚNICO rango vigente para HOY: Rango C (5:00pm a 8:00pm, corte 17:30).";
    botonesHoy = "[BOTONES: 5:00pm a 8:00pm | Para mañana]";
  } else if (minAhora < 20 * 60) {
    estadoHoy =
      "CORTE 17:30 ALCANZADO: NO recibir pedidos regulares para HOY (el cliente NO puede pedir a las 18:00 o después para el mismo día; agendar para mañana en los 3 rangos). EXCEPCIÓN CONDOLENCIAS: sí hay arreglos de condolencias listos para entrega inmediata (1 a 2 horas) hasta las 20:00 (ofrecer solo los disponibles).";
    botonesHoy = "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]";
  } else {
    estadoHoy =
      "ENTREGAS DE HOY CERRADAS (incluidas condolencias, límite 20:00). Tienda abre mañana 09:00; agendar para mañana (9:00am a 1:00pm, 1:00pm a 5:00pm, 5:00pm a 8:00pm).";
    botonesHoy = "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]";
  }

  estadoHoy = `${estadoHoy}${avisoAntesDeAbrir}`;

  // Cambio 13: con reserva futura, el ejemplo de botones siempre lleva las 3 franjas
  // (los cortes de HOY no aplican a otra fecha).
  const botonesEjemplo = esFechaFutura
    ? "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]"
    : botonesHoy;
  // Cambio 13: sin fecha definida, los cortes de HOY solo aplican si el cliente pide HOY.
  const avisoSinFecha = fechaEntregaLimpia
    ? ""
    : " FECHA DE ENTREGA AÚN NO DEFINIDA: estos cortes aplican SOLO si el cliente pide la entrega para HOY. Si el cliente indicó o reservó otra fecha en la conversación, guárdala con actualizar_campos_venta_chat (YYYY-MM-DD) y ofrece los 3 rangos de ese día; PROHIBIDO decirle que un rango 'ya no está disponible' para una fecha futura.";

  if (modo === "web") {
    const estadoCorto =
      minAhora <= 12 * 60
        ? "HOY: A(hasta 12:00), B(hasta 16:00), C(hasta 17:30)."
        : minAhora <= 16 * 60
          ? "HOY: solo B(1:00pm-5:00pm) y C(5:00pm-8:00pm); NO A."
          : minAhora <= 17 * 60 + 30
            ? "HOY: solo C(5:00pm-8:00pm, corte 17:30)."
            : minAhora < 20 * 60
              ? "CORTE 17:30 ALCANZADO: NO regulares HOY (agendar mañana). EXCEPCIÓN CONDOLENCIAS: stock listo 1-2h hasta 20:00."
              : "ENTREGAS HOY CERRADAS (20:00). Agendar mañana.";
    return `[IDENTIDAD: Siempre eres Carolina de Tinkay Floristería (NUNCA uses "Mía").] ${construirReglaVendedorUnicoParaAria(ahora, true)} [HORARIO TINKAY Quito ${horaTexto} | ${estadoCorto}${minAhora < 9 * 60 ? " Antes de 9:00: entregas de hoy desde las 9:00am (no 1-2h)." : ""} Prep mín 2h (inmediata 1-2h). Sin km al cliente; sin URL por producto; link tienda 1 vez. Para cobrar: producto, fecha, hora y dirección.]`;
  }

  const esCond = opciones?.tipoVenta === "CONDOLENCIAS";
  const encabezadoHor = esCond
    ? "*No manejamos horarios fijos, sino rangos de horarios:*"
    : "*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*";

  if (opciones?.yaPagado) {
    return (
      `[IDENTIDAD OBLIGATORIA: Siempre eres Carolina de Tinkay Floristería (NUNCA uses "Mía").]\n` +
      `${reglaVendedorUnico}\n` +
      `[HORARIO Y CORTES TINKAY (Hora Ecuador ${horaTexto}): ${estadoHoy}]\n` +
      `[PEDIDO YA PAGADO Y CONFIRMADO — PROHIBIDO VOLVER A COBRAR: El cliente YA realizó y confirmó el pago de este pedido. QUEDA ESTRICTAMENTE PROHIBIDO volver a solicitar pago, preguntar cómo desea pagar, mencionar transferencia/tarjeta de crédito o incluir botones [BOTONES: Vía Transferencia | Tarjeta Crédito]. Limítate a confirmar con calidez los detalles de entrega/tarjeta o responder su consulta puntual.]`
    );
  }

  if (opciones?.esCatalogoInicial) {
    return (
      `[IDENTIDAD OBLIGATORIA: Siempre eres Carolina de Tinkay Floristería (NUNCA uses "Mía").]\n` +
      `${reglaVendedorUnico}\n` +
      `[HORARIO Y CORTES TINKAY (Hora Ecuador ${horaTexto}): ${estadoHoy}]\n` +
      `[ENVÍO SIN KILÓMETROS: NUNCA menciones kilómetros ni distancias al cliente. Si preguntan por domicilio, indica que contamos con servicio a domicilio con envío gratuito en el Centro-Norte de Quito y solicita la ubicación de entrega (dirección, sector o enlace de Google Maps). NO indiques tarifa de una dirección específica hasta recibir la ubicación real.]\n` +
      `[REGLA DE CATÁLOGO INICIAL: En esta respuesta SOLO muestra las opciones de productos y el enlace de catálogo web. QUEDA ESTRICTAMENTE PROHIBIDO añadir botones [BOTONES: ...], preguntar "¿Para cuándo desea realizar su pedido?" o mencionar "No manejamos horarios fijos" en este mismo mensaje.]`
    );
  }

  return (
    `[IDENTIDAD OBLIGATORIA: Siempre eres Carolina de Tinkay Floristería en Quito (NUNCA uses "Mía" ni otro nombre).]\n` +
    `${reglaVendedorUnico}\n` +
    (esFechaFutura && textoFechaFutura
      ? `[FECHA DE RESERVA FUTURA CONFIRMADA (${fechaEntregaLimpia} — ${textoFechaFutura}): Los cortes de HOY (12:00 / 16:00 / 17:30) NO aplican a esta reserva. Para el ${textoFechaFutura} están SIEMPRE disponibles los 3 rangos: Rango A (9:00am a 1:00pm), Rango B (1:00pm a 5:00pm) y Rango C (5:00pm a 8:00pm). Si el cliente pide un horario más temprano estando en Rango B, ofrece Rango A (9:00am a 1:00pm) del ${textoFechaFutura}. PROHIBIDO mencionar cortes de hoy.]\n`
      : `[HORARIO Y CORTES TINKAY (Hora Ecuador ${horaTexto}): Tienda 09:00-18:00. Cortes para HOY: Rango A (9:00am a 1:00pm) hasta las 12:00; Rango B (1:00pm a 5:00pm) hasta las 16:00; Rango C (5:00pm a 8:00pm) solo hasta las 17:30. Después de las 17:30 NO recibimos pedidos regulares para HOY (excepción: arreglos de condolencias disponibles para entrega inmediata hasta las 20:00). Requerimos mínimo 2 horas para elaboración y coordinación de entrega (arreglos de entrega inmediata: 1 a 2 horas). ${estadoHoy}${avisoSinFecha}]\n`) +
    `[MENSAJE SIMPLE DE HORARIOS Y BOTONES: Cuando debas pedir el rango horario, NO des explicaciones largas ni repitas la lista en texto. Responde EXACTAMENTE así de simple:\n${encabezadoHor}\nseguido únicamente de los botones vigentes (ej. ${botonesEjemplo}). Si el cliente pregunta si es posible entregar hoy antes de cierta hora o rango vigente (ej. "hasta el mediodía") y ese rango está abierto para hoy, confirma brevemente con naturalidad que sí llegamos hoy en ese rango (ej. "Sí, podemos entregarle hoy de 9:00am a 1:00pm 😊") sin mezclar una pregunta de Sí/No con los 3 rangos ni repetir después "¿Para cuándo desea su pedido?". Si el cliente insiste en un horario específico/fijo, NO confirmes hora fija; indícale brevemente que necesitamos un rango de 1 hora (por ejemplo 9:30 a 10:30 am), con costo adicional, y que lo revisas con el taller. NUNCA repitas una pregunta ni envíes el menú de horarios dos veces en el mismo chat.]\n` +
    `[ENVÍO SIN KILÓMETROS: NUNCA menciones kilómetros ni distancias al cliente (dato interno). Si el cliente consulta sobre servicio a domicilio, indícale que sí contamos con servicio a domicilio y que el envío es gratuito en el Centro-Norte de Quito, y pídele la ubicación de entrega (dirección, sector o enlace de Google Maps) para confirmar cobertura o tarifa exacta. NO afirmes que su dirección específica es gratuita ni indiques un valor exacto hasta recibir la ubicación real. Solo cuando ya exista ubicación real confirmada responde: 'A la dirección indicada "<Parroquia/calles/sector>", el servicio de entrega es *gratuito*.' o 'A la dirección indicada "<Parroquia/calles/sector>", el costo de envío es de *$<valor>*.' (tarifa mínima adicional $1).]\n` +
    `[FLUJO DE CIERRE Y PAGO: 1) Para concretar la venta y pedir el pago SOLO necesitas 4 datos: producto elegido, fecha (cuándo), hora/rango y dirección de entrega. En cuanto tengas esos 4 datos, SOLICITA EL PAGO DE INMEDIATO (transferencia o tarjeta) sin pedir nada más antes de cobrar. PROHIBIDO pedir nombre de la persona fallecida, número de sala, quién recibe ni texto de tarjeta ANTES de confirmar el pago. 2) HASTA tener seleccionado el producto y coordinado el lugar, fecha y hora de entrega, NO ofrezcas ningún extra (ni cinta membretada, globos ni chocolates). 3) Si el cliente pregunta si puede incluir una tarjeta o un mensaje, responde EXACTAMENTE así: "Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo: https://www.tinkay.net/tarjeta-ejemplo/dedicatoria" (o https://www.tinkay.net/tarjeta-ejemplo/condolencias si es condolencias), SIN pedir todavía datos de entrega ni texto de tarjeta. 4) Si el cliente envía espontáneamente datos de entrega o mensaje de tarjeta sin haberlos pedido, agradécelo brevemente (ya quedan guardados) y continúa hacia el pago. 5) Si el cliente pregunta si somos un chatbot, bot o IA, responde EXACTAMENTE: "${RESPUESTA_CONSULTA_BOT_O_IA}"]\n` +
    REGLA_DATOS_PAGO_ARIA
  );
}

export interface PasoFlujoGuiadoChat {
  paso:
    | "PEDIR_PRODUCTO"
    | "PEDIR_FECHA"
    | "PEDIR_HORARIO"
    | "PEDIR_UBICACION"
    | "CONFIRMAR_Y_PEDIR_PAGO"
    | "PEDIR_DATOS_POSTPAGO"
    | "PEDIR_RECEPTOR"
    | "PEDIR_TARJETA"
    | "CONFIRMAR_COORDINACION"
    | "COMPROBANTE_EN_VALIDACION";
  mensaje: string;
  marcarPagoSolicitado?: boolean;
  marcarCreditoPendiente?: boolean;
}

export interface DisponibilidadEntregaHoyEcuador {
  hoyIso: string;
  mananaIso: string;
  minutosAhoraEc: number;
  disponibleHoy: boolean;
  soloInmediataCondolencias: boolean;
  rangosHoy: string[];
}

/**
 * Evalúa si aún es posible agendar entrega para HOY según la hora real de Quito/Ecuador
 * y el tipo de pedido:
 * - Pedidos generales / eventos: entregas del mismo día hasta las 17:30 (A <= 12:00, B <= 16:00, C <= 17:30).
 * - Condolencias: hasta las 17:30 normal; de 17:31 a 19:59 solo arreglos disponibles de entrega
 *   inmediata (entrega entre 1 y 2 horas, hasta las 20:00); desde las 20:00 ya no hay entregas hoy.
 */
export function evaluarDisponibilidadEntregaHoyEcuador(
  ahora: Date = new Date(),
  tipoVenta: TipoVentaOmnicanal = "FLORISTERIA_OCASIONES"
): DisponibilidadEntregaHoyEcuador {
  const hoyIso = ahora.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" });
  const mananaIso = new Date(ahora.getTime() + 86_400_000).toLocaleDateString("sv-SE", {
    timeZone: "America/Guayaquil",
  });
  const partes = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Guayaquil",
  }).formatToParts(ahora);
  const h = Number(partes.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const m = Number(partes.find((p) => p.type === "minute")?.value ?? "0");
  const minAhora = h * 60 + m;

  if (minAhora <= 12 * 60) {
    return {
      hoyIso,
      mananaIso,
      minutosAhoraEc: minAhora,
      disponibleHoy: true,
      soloInmediataCondolencias: false,
      rangosHoy: ["9:00am a 1:00pm", "1:00pm a 5:00pm", "5:00pm a 8:00pm"],
    };
  }
  if (minAhora <= 16 * 60) {
    return {
      hoyIso,
      mananaIso,
      minutosAhoraEc: minAhora,
      disponibleHoy: true,
      soloInmediataCondolencias: false,
      rangosHoy: ["1:00pm a 5:00pm", "5:00pm a 8:00pm"],
    };
  }
  if (minAhora <= 17 * 60 + 30) {
    return {
      hoyIso,
      mananaIso,
      minutosAhoraEc: minAhora,
      disponibleHoy: true,
      soloInmediataCondolencias: false,
      rangosHoy: ["5:00pm a 8:00pm", "Para mañana"],
    };
  }
  if (tipoVenta === "CONDOLENCIAS" && minAhora < 20 * 60) {
    return {
      hoyIso,
      mananaIso,
      minutosAhoraEc: minAhora,
      disponibleHoy: true,
      soloInmediataCondolencias: true,
      rangosHoy: ["5:00pm a 8:00pm", "Para mañana"],
    };
  }
  return {
    hoyIso,
    mananaIso,
    minutosAhoraEc: minAhora,
    disponibleHoy: false,
    soloInmediataCondolencias: false,
    rangosHoy: [],
  };
}

/**
 * Devuelve los botones de rango horario vigentes según la fecha solicitada, la hora real
 * de Ecuador y el tipo de venta. Si la fecha es HOY y ya cerró la ventana de entregas,
 * devuelve `[]` (NUNCA ofrece los rangos vencidos del día).
 */
export function obtenerBotonesHorarioVigentesEcuador(
  fechaEntregaIso?: string | null,
  ahora: Date = new Date(),
  tipoVenta: TipoVentaOmnicanal = "FLORISTERIA_OCASIONES"
): string[] {
  const disp = evaluarDisponibilidadEntregaHoyEcuador(ahora, tipoVenta);
  const esHoy = !fechaEntregaIso || fechaEntregaIso === disp.hoyIso;
  if (!esHoy) {
    return ["9:00am a 1:00pm", "1:00pm a 5:00pm", "5:00pm a 8:00pm"];
  }
  return disp.rangosHoy;
}

export type TipoVentaOmnicanal = "CONDOLENCIAS" | "FLORISTERIA_OCASIONES" | "EVENTOS";

const PATRON_VENTA_CONDOLENCIAS =
  /(?:condolencia|funeral|f[uú]nebre|velorio|velaci[oó]n|fallecid[oa]|falleci[oó]|p[eé]same|sepelio|entierro|cementerio|camposanto|funeraria|exequial|servicios?\s+exequiales|sala\s+de\s+velaci[oó]n|monteolivo|casa\s+gir[oó]n|funeraria\s+memorial|\bsfn\b|parque\s+de\s+la\s+paz|vidanova|los\s+lirios|corona\s*\(?[lmxs]|pedestal\s+floral|abanico\s*\/?\s*canasta|cruz\s+floral|cinta\s+condolencia)/i;

const PATRON_VENTA_EVENTOS =
  /(?:decora(?:r|ci[oó]n|ciones|mos|ndo)\s+(?:de\s+|para\s+)?(?:un\s+|una\s+|mi\s+|nuestro\s+|el\s+|la\s+|los\s+|las\s+)?(?:eventos?|bodas?|matrimonios?|iglesias?|recepci[oó]n|sal[oó]n|salones|fiestas?|quincea[ñn]eras?|15\s+a[ñn]os|bautizos?|graduaciones?|ceremonias?|mesas?|cumplea[ñn]os|aniversarios?|baby\s+showers?|primeras?\s+comuni[oó]n|corporativos?|empresarial(?:es)?)|decoraci[oó]n\s+floral|\beventos?\b|\bbodas?\b|\bmatrimonios?\b|\bquincea[ñn]eras?\b|\b15\s+a[ñn]os\b|\bprimera\s+comuni[oó]n\b|\bbautizos?\b|\barcos?\s+florales?\b|\baros?\s+florales?\b|\bback(?:ing|drop)s?\b|\bcentros?\s+de\s+mesa\b|\bmontaje\s+(?:floral|de\s+evento)\b|\bmobiliario\b|\bcotizaci[oó]n\s+de\s+evento\b|\bcamino\s+al\s+altar\b|\bletreros?\s+de\s+bienvenida\b)/i;

const PATRON_VENTA_FLORISTERIA_EXPLICITA =
  /(?:cumplea[ñn]os|aniversario|amor|enamorad|rom[aá]ntic|san\s+valent[ií]n|d[ií]a\s+de\s+la\s+madre|mam[aá]|novi[oa]|espos[oa]|agradecimiento|felicitaci[oó]n|graduaci[oó]n|regalo|detalle\s+floral|flores?\b|ramo|bouquet|rosas?\b|girasoles?\b|tulipanes?\b|orqu[ií]dea|box\s+floral|florero|arreglo\s+listo|entrega\s+inmediata|canasta\s+frutal|chocolates|peluche)/i;

/**
 * Quita frases que parecen de Eventos pero no lo son, antes de clasificar:
 * - "aniversario de matrimonio / de bodas", "bodas de oro/plata…" (es un regalo, no una decoración);
 * - el cliente aclara que NO es un evento ("no, no un evento", "no es para un evento").
 */
export function quitarFalsosPositivosEventos(texto: string | null | undefined): string {
  return String(texto || "")
    .replace(
      /\baniversarios?\s+(?:de\s+)?(?:matrimonio|bodas?|casad[oa]s|novios)\b/gi,
      "aniversario"
    )
    .replace(
      /\bbodas?\s+de\s+(?:oro|plata|diamante|perla|rub[ií]|cristal|papel|madera|bronce|lino|algod[oó]n|seda|porcelana|esmeralda|zafiro)\b/gi,
      "aniversario"
    )
    .replace(
      /\bno\s+(?:es\s+)?(?:para\s+)?(?:un|una|el|la)?\s*(?:eventos?|decoraci[oó]n(?:\s+de\s+eventos?)?|boda|matrimonio)\b/gi,
      " "
    );
}

/**
 * Detecta intención explícita del cliente en un mensaje (sin asignar un default
 * cuando el mensaje es solo un saludo o texto ambiguo).
 */
export function detectarIntencionExplicitaChat(
  texto: string | null | undefined
): TipoVentaOmnicanal | null {
  const raw = String(texto || "").trim();
  if (!raw || esSaludoSimpleSinIntencion(raw)) return null;
  if (PATRON_VENTA_CONDOLENCIAS.test(raw)) return "CONDOLENCIAS";
  if (PATRON_VENTA_EVENTOS.test(quitarFalsosPositivosEventos(raw))) return "EVENTOS";
  if (PATRON_VENTA_FLORISTERIA_EXPLICITA.test(raw)) return "FLORISTERIA_OCASIONES";
  return null;
}

/**
 * Filtro determinístico rápido para detectar publicidad, spam, promociones externas,
 * estafas/casino/cripto o mensajes claramente ajenos a la venta de flores.
 * Cuando devuelve `esNoRelacionado = true`, el webhook NO debe responder automáticamente
 * al remitente: silencia a ARIA y genera una alerta de atención humana.
 */
export function detectarContenidoSpamONoRelacionadoChat(
  texto: string | null | undefined
): { esNoRelacionado: boolean; motivo: string | null } {
  const raw = String(texto || "").trim();
  if (!raw) return { esNoRelacionado: false, motivo: null };

  // Temas que nunca son una compra aunque mencionen flores o precios (proveedores, empleo,
  // número equivocado): se revisan primero.
  const ajeno = detectarTemaAjenoAFloristeria(raw);
  if (ajeno) return { esNoRelacionado: true, motivo: ajeno };

  // Nunca marcar como spam si contiene intención comercial floral, de eventos, entregas o pagos
  if (
    PATRON_VENTA_CONDOLENCIAS.test(raw) ||
    PATRON_VENTA_EVENTOS.test(raw) ||
    PATRON_VENTA_FLORISTERIA_EXPLICITA.test(raw) ||
    /\b(?:tinkay|florister[ií]a|arreglo|flores|pedido|cat[aá]logo|env[ií]o|domicilio|entrega|precio|cu[aá]nto\s+cuesta|ubicaci[oó]n|horario|transferencia|comprobante|factura|dedicatoria|tarjeta)\b/i.test(
      raw
    )
  ) {
    return { esNoRelacionado: false, motivo: null };
  }

  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  if (
    /\b(?:ur\s+promo\s+code|promo\s+code|welcome\s+bonus|free\s+spins?|casino|apuestas?\s+deportivas?|betting|jackpot|crypto|criptomoneda|bitcoin|usdt|binance|forex|trading|gana\s+dinero|ingresos?\s+pasivos?|trabajo\s+remoto\s+desde\s+casa|bono\s+de\s+bienvenida|reclama\s+tu\s+premio|felicidades\s+has\s+ganado)\b/.test(
      norm
    )
  ) {
    return {
      esNoRelacionado: true,
      motivo: "Mensaje detectado como publicidad/promoción o spam ajeno a la floristería.",
    };
  }

  if (
    /\b(?:comprar\s+seguidores|buy\s+followers|aumenta\s+tus\s+seguidores|crece\s+tu\s+cuenta|agencia\s+de\s+marketing|diseno\s+web\s+barato|posicionamiento\s+seo|prestamo\s+inmediato|credito\s+sin\s+buro|ofrecemos\s+servicios?\s+de\s+(?:marketing|publicidad|pauta|community\s+manager|diseno\s+grafico|redes\s+sociales)|colaboracion\s+pagada|promocion\s+en\s+nuestra\s+pagina|somos\s+una\s+agencia)\b/.test(
      norm
    )
  ) {
    return {
      esNoRelacionado: true,
      motivo: "Publicidad u oferta comercial externa no relacionada con la compra de flores.",
    };
  }

  // Enlace externo ajeno a Google Maps / Waze / Tinkay acompañado de lenguaje promocional
  const tieneUrlExternaNoMapa =
    /https?:\/\/(?!.*(?:tinkay\.net|tinkay-web\.vercel\.app|maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|waze\.com|photos\.app\.goo\.gl))/i.test(
      raw
    );
  if (
    tieneUrlExternaNoMapa &&
    /\b(?:promo|codigo|bono|gana|sorteo|gratis|oferta|descuento|click|registrate|ingresa|participa|telegram|t\.me|inversion|seguidores|suscribete)\b/.test(
      norm
    )
  ) {
    return {
      esNoRelacionado: true,
      motivo: "Enlace promocional externo ajeno a la venta de flores.",
    };
  }

  return { esNoRelacionado: false, motivo: null };
}

/**
 * Temas claramente ajenos a una compra en la floristería. Devuelve el motivo (para el equipo)
 * o null. Se usa para pausar la IA y avisar, en lugar de que Carolina conteste.
 */
export function detectarTemaAjenoAFloristeria(texto: string | null | undefined): string | null {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!norm) return null;
  if (
    /\b(?:busco\s+(?:trabajo|empleo)|buscando\s+(?:trabajo|empleo)|hoja\s+de\s+vida|curriculum|curriculo|mi\s+cv\b|vacantes?|estan\s+contratando|necesitan\s+personal|requieren\s+personal|postular(?:me)?|trabajar\s+con\s+ustedes|oportunidad\s+de\s+(?:trabajo|empleo)|pasantias?)\b/.test(norm)
  ) {
    return "Busca empleo o envía su hoja de vida; no es una compra.";
  }
  if (
    /\b(?:soy\s+(?:proveedor|distribuidor|vendedor\s+de)|somos\s+(?:proveedores|distribuidores|importadores|productores|una\s+(?:distribuidora|importadora|finca))|(?:le|les)\s+ofrec(?:emos|ezco)\s+(?:nuestros?|nuestras?|mis|el\s+servicio|los\s+servicios|servicios?|productos?|insumos|empaques)|quisiera\s+ofrecerle|distribuimos|representante\s+(?:de\s+ventas|comercial)|visitador(?:a)?\s+comercial|agendar\s+una\s+(?:visita|reunion)\s+comercial|catalogo\s+de\s+(?:insumos|empaques|cajas|papel|cintas))\b/.test(norm)
  ) {
    return "Oferta de un proveedor o venta a la tienda; no es un cliente.";
  }
  if (
    /\b(?:numero\s+equivocado|me\s+equivoque\s+de\s+(?:numero|chat|contacto)|se\s+equivoco\s+de\s+numero|mensaje\s+equivocado|no\s+era\s+para\s+(?:usted|ustedes|este\s+numero)|perdon\s+no\s+era\s+para)\b/.test(norm)
  ) {
    return "Número equivocado; no es un cliente.";
  }
  if (
    /\b(?:codigo\s+de\s+verificacion|tu\s+codigo\s+(?:es|de\s+acceso)|codigo\s+otp|clave\s+temporal|su\s+cuenta\s+(?:ha\s+sido|sera|fue)\s+(?:bloqueada|suspendida|desactivada)|gestion\s+de\s+cobranza|departamento\s+de\s+cobranzas?|buro\s+de\s+credito)\b/.test(norm)
  ) {
    return "Aviso bancario, código o cobranza; no es una compra.";
  }
  if (
    /\b(?:reenvia\s+(?:este\s+mensaje|a\s+\d+)|comparte\s+(?:este\s+mensaje\s+)?con\s+\d+\s+(?:contactos|personas)|cadena\s+de\s+oracion|no\s+rompas\s+la\s+cadena)\b/.test(norm)
  ) {
    return "Cadena o mensaje reenviado; no es una compra.";
  }
  return null;
}

/**
 * Bloque de instrucciones inyectado a ARIA en WhatsApp, Facebook Messenger e Instagram
 * para evaluar texto, imágenes (visión) y transcripciones de audio: si es publicidad,
 * spam, no claro o ajeno a la venta de flores, ARIA NO responde al cliente y emite
 * `[SIN_RESPUESTA_HUMANO: <motivo>]` para alertar internamente a un humano.
 */
export function construirBloqueFiltroRelevanciaFloralParaAria(
  negocio: string = "tinkay"
): string {
  const nombreTienda =
    negocio === "margaritas" ? "Margaritas Floristería" : "Tinkay Floristería";
  return (
    `\n[FILTRO ESTRICTO DE RELEVANCIA, PUBLICIDAD Y CONTENIDO NO CLARO (OBLIGATORIO):\n` +
    `Antes de responder, analiza el texto, la imagen adjunta (si existe) y/o la transcripción de audio.\n` +
    `Si el contenido:\n` +
    `1) Es publicidad, spam, código promocional, casino/apuestas, cripto/inversiones, préstamos, oferta de agencia/proveedor (aunque ofrezca flores o insumos a la tienda), búsqueda de empleo u hoja de vida, cobranza o aviso bancario, cadena o enlace ajeno a la tienda, O\n` +
    `2) NO tiene relación con la venta de flores, arreglos florales, condolencias, eventos, entregas o atención al cliente de ${nombreTienda} (ej. número equivocado, mensajes personales o familiares dirigidos a una persona del equipo como "Hola Kleber, ¿cómo estás?", coordinación interna de trabajo, memes, reenvíos accidentales, capturas sin relación), O\n` +
    `3) La imagen, mensaje o audio NO es claro y no permite entender qué busca el cliente en la floristería (y NO es un saludo simple, ni una foto de arreglo floral, ni un comprobante de pago/transferencia, ni un dato de entrega/tarjeta):\n` +
    `PROHIBIDO responder al cliente, PROHIBIDO saludar y PROHIBIDO ofrecer catálogo.\n` +
    `Devuelve ÚNICAMENTE esta etiqueta exacta en una sola línea (sin texto adicional):\n` +
    `[SIN_RESPUESTA_HUMANO: <motivo breve de máximo 12 palabras, ej. "Imagen promocional/publicidad ajena a la floristería">]\n` +
    `Si el contenido solo NO es claro, escribe en el motivo "no es claro" (ej. "Audio no es claro"); en los demás casos la IA queda en pausa hasta que una persona revise el chat.\n` +
    `Excepciones donde SÍ respondes normalmente: saludos cordiales ("Hola", "Buenas tardes"), consultas de flores/arreglos/condolencias/eventos/horarios/ubicación/precios, fotos de arreglos florales o comprobantes de pago.]`
  );
}

/**
 * Construye entradas breves de Log (`✅ ...`) únicamente para los datos de pedido
 * que acaban de detectarse o cambiar en el turno actual.
 */
export function construirLineasLogDatosPedido(params: {
  anterior?: DatosVentaConversacion | null;
  parcial: Partial<DatosVentaConversacion>;
  tipoVenta?: TipoVentaOmnicanal | null;
}): string[] {
  const prev = params.anterior ?? {};
  const p = params.parcial ?? {};
  const lineas: string[] = [];

  if (
    p.clasificacionPedido &&
    p.clasificacionPedido !== prev.clasificacionPedido
  ) {
    const etq =
      p.clasificacionPedido === "CONDOLENCIAS" || p.clasificacionPedido === "EXEQUIALES"
        ? "Condolencias"
        : p.clasificacionPedido === "EVENTOS"
          ? "Eventos"
          : "Otros pedidos";
    lineas.push(`✅ Intención: ${etq}`);
  }

  if (p.producto && p.producto.trim() && p.producto.trim() !== (prev.producto || "").trim()) {
    const pr =
      p.precioProducto != null && Number(p.precioProducto) > 0
        ? ` ($${Number.isInteger(Number(p.precioProducto)) ? Number(p.precioProducto) : Number(p.precioProducto).toFixed(2)})`
        : "";
    lineas.push(`✅ Producto: ${p.producto.trim()}${pr}`);
  }

  if (
    p.fechaEntrega &&
    p.fechaEntrega.trim() &&
    p.fechaEntrega.trim() !== (prev.fechaEntrega || "").trim()
  ) {
    lineas.push(`✅ Fecha: ${p.fechaEntrega.trim()}`);
  }

  if (
    p.franjaHora &&
    p.franjaHora.trim() &&
    p.franjaHora.trim() !== (prev.franjaHora || "").trim()
  ) {
    lineas.push(`✅ Hora: ${p.franjaHora.trim()}`);
  }

  const ubiNueva = (p.sector || p.direccionReferencia || "").trim();
  const ubiPrev = (prev.sector || prev.direccionReferencia || "").trim();
  if (ubiNueva && ubiNueva !== ubiPrev) {
    const envioTxt =
      p.costoEnvio != null
        ? Number(p.costoEnvio) === 0
          ? " · Envío gratuito"
          : ` · Envío $${Number.isInteger(Number(p.costoEnvio)) ? Number(p.costoEnvio) : Number(p.costoEnvio).toFixed(2)}`
        : "";
    lineas.push(`✅ Ubicación: ${ubiNueva.slice(0, 70)}${envioTxt}`);
  }

  if (
    p.quienRecibe &&
    p.quienRecibe.trim() &&
    p.quienRecibe.trim() !== (prev.quienRecibe || "").trim()
  ) {
    const etqRec =
      params.tipoVenta === "CONDOLENCIAS" || p.clasificacionPedido === "CONDOLENCIAS"
        ? "Fallecido"
        : "Recibe";
    lineas.push(`✅ ${etqRec}: ${p.quienRecibe.trim()}`);
  }

  if (
    p.salaServicio &&
    p.salaServicio.trim() &&
    p.salaServicio.trim() !== (prev.salaServicio || "").trim()
  ) {
    lineas.push(`✅ Sala: ${p.salaServicio.trim()}`);
  }

  if (
    p.dedicatoriaTarjeta &&
    p.dedicatoriaTarjeta.trim() &&
    p.dedicatoriaTarjeta.trim() !== (prev.dedicatoriaTarjeta || "").trim()
  ) {
    lineas.push(`✅ Tarjeta: "${p.dedicatoriaTarjeta.trim().slice(0, 70)}"`);
  }

  return lineas;
}

/**
 * Clasifica una conversación omnicanal en uno de los 3 tipos de venta:
 * 1) CONDOLENCIAS (incl. EXEQUIALES)
 * 2) FLORISTERIA_OCASIONES (Pedidos en general)
 * 3) EVENTOS (Decoración / Montaje)
 */
export function clasificarTipoVentaOmnicanal(params: {
  datosVenta?: DatosVentaConversacion | null;
  mensajes?: Array<Pick<MensajeOmnicanal, "origen" | "contenido">> | null;
  textoAdicional?: string | null;
}): TipoVentaOmnicanal {
  const dv = params.datosVenta ?? {};
  const exp = String(dv.clasificacionPedido || "")
    .trim()
    .toUpperCase();

  if (exp === "CONDOLENCIAS" || exp === "EXEQUIALES") return "CONDOLENCIAS";
  if (exp === "EVENTOS") return "EVENTOS";
  if (exp === "FLORISTERIA_OCASIONES") return "FLORISTERIA_OCASIONES";

  const mensajesTxt = (params.mensajes ?? [])
    .filter((m) => m.origen === "CLIENTE" || m.origen === "BOT_ARIA")
    .slice(-18)
    .map((m) => String(m.contenido || ""))
    .join("\n");

  const bolsa = [
    dv.producto || "",
    dv.direccionReferencia || "",
    dv.sector || "",
    dv.salaServicio || "",
    params.textoAdicional || "",
    mensajesTxt,
  ].join(" ");

  if (PATRON_VENTA_CONDOLENCIAS.test(bolsa)) return "CONDOLENCIAS";
  if (PATRON_VENTA_EVENTOS.test(quitarFalsosPositivosEventos(bolsa))) return "EVENTOS";
  return "FLORISTERIA_OCASIONES";
}

/**
 * Construye las instrucciones estrictas para ARIA según el tipo de venta clasificado
 * (Condolencias, Pedidos en general o Eventos), especialmente para los datos a solicitar
 * pre-pago y post-pago.
 */
export function construirBloqueReglasTipoVentaParaAria(params: {
  tipoVenta: TipoVentaOmnicanal;
  estadoCobro?: EstadoCobroChatVenta | string | null;
  esClienteCredito?: boolean;
  urlTarjetaVirtual?: string | null;
  dominioWeb?: string;
  /** Código de referencia del chat (WA-XXXXXX) para enlaces a la web. */
  wref?: string | null;
}): string {
  const dominio = (params.dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "");
  const urlEditableReal = params.urlTarjetaVirtual?.trim() || "";
  const yaPagado = params.estadoCobro === "PAGADO";
  const esCredito = Boolean(params.esClienteCredito) || params.estadoCobro === "CREDITO_PENDIENTE";
  const habilitadoCoordinarEntrega = yaPagado || esCredito;
  const sufijoEstado = esCredito
    ? " (CLIENTE CON CRÉDITO HABILITADO — PROHIBIDO PEDIR PAGO, TRANSFERENCIA O LINK DE PAGO; coordinar datos de entrega y despachar a taller)"
    : yaPagado
      ? " (PAGO YA CONFIRMADO)"
      : " (PAGO AÚN PENDIENTE)";

  if (params.tipoVenta === "CONDOLENCIAS") {
    const urlEjemploCond = anexarWrefEnlacesTinkay(`${dominio}/tarjeta-ejemplo/condolencias`, params.wref);
    const urlEditableCond = urlEditableReal || urlEjemploCond;
    return (
      `[TIPO DE VENTA CLASIFICADO: CONDOLENCIAS / SERVICIOS EXEQUIALES${sufijoEstado}: ` +
      `1) Lugar de entrega: corresponde a la ubicación donde se realizará la entrega (dirección, sector, capilla o enlace de Google Maps). ` +
      `2) Si el cliente pregunta si puede incluir una tarjeta o un mensaje, responde EXACTAMENTE: "Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo: ${urlEjemploCond}" (SIN pedir todavía fallecido, sala ni texto de tarjeta). ` +
      (habilitadoCoordinarEntrega
        ? `3) ${esCredito ? "CLIENTE CON CRÉDITO" : "PAGO CONFIRMADO"}: solicita los datos de entrega DE FORMA INDIVIDUAL (UNO A LA VEZ), omitiendo cualquier dato que ya esté guardado: primero el nombre de la persona fallecida y luego el número/nombre de la sala. Comparte su enlace para ver/editar la tarjeta de condolencias (${urlEditableCond}, editable hasta momentos antes de coordinar la entrega). `
        : `3) PAGO AÚN NO CONFIRMADO: PROHIBIDO pedir nombre de la persona fallecida, número de sala ni mensaje de pesar antes de que el pago esté confirmado. Si el cliente los envía espontáneamente, agradécelo brevemente (quedan guardados) y continúa hacia el pago. `) +
      `4) ESTRICTAMENTE PROHIBIDO hablar de "tarjeta de dedicatoria" o pedir "celular de quién recibe el presente" en un chat de condolencias — siempre refiere a "tarjeta de condolencias" y "mensaje de pesar".]`
    );
  }

  if (params.tipoVenta === "EVENTOS") {
    const urlEventos = `${dominio}/categoria/eventos${
      params.wref ? `?wref=${encodeURIComponent(params.wref)}` : ""
    }`;
    return (
      `[TIPO DE VENTA CLASIFICADO: EVENTOS Y DECORACIÓN${sufijoEstado}: ` +
      `OBJETIVO: el chat es informativo; la meta es que el cliente arme su propia proforma en la web eligiendo las decoraciones que le interesan. ` +
      `1) Somos especialistas en decoración floral para eventos (bodas, ceremonias, bautizos, quinceañeras, fiestas y eventos corporativos). PROHIBIDO ofrecer bouquets, box o arreglos de Entrega Inmediata para decorar eventos. ` +
      `2) Pregunta, de a una cosa por mensaje, el tipo de evento y la fecha aproximada. Conversa con naturalidad sobre estilo, colores y flores, y sugiere 2 o 3 ideas breves acordes a lo que cuente (ej. tonos pastel con rosas y follaje para un bautizo). ` +
      `3) Invita a armar la proforma en la web con este enlace exacto: ${urlEventos} . Explícalo en una línea: "Ahí puede ver las decoraciones con precios, tocar «Agregar a Proforma» en las que le gusten y enviarla; nosotros la revisamos con usted." Comparte el enlace una sola vez, salvo que el cliente lo pida de nuevo. ` +
      `4) PROHIBIDO cotizar precios cerrados de eventos, pedir pago, pedir hora exacta, dirección o datos de contacto en el chat antes de que el cliente arme su proforma. ` +
      `5) Si el cliente ya armó una proforma (ver [PROFORMAS DE EVENTOS DEL CLIENTE]), menciónala por su código y ofrécele ayuda para afinarla (colores, flores, elementos); si quiere confirmarla, coordinar una visita técnica o un diseño a medida, responde [ESCALAR_HUMANO]. ` +
      (habilitadoCoordinarEntrega
        ? `6) PAGO CONFIRMADO: solicita únicamente el nombre y número de contacto de la persona encargada en el lugar del evento. `
        : "") +
      `NO solicites tarjeta de dedicatoria, firma de tarjeta ni datos de sala o persona fallecida.]`
    );
  }

  const urlEjemploDed = anexarWrefEnlacesTinkay(`${dominio}/tarjeta-ejemplo/dedicatoria`, params.wref);
  const urlEditableDed =
    urlEditableReal || anexarWrefEnlacesTinkay(`${dominio}/tarjeta-ejemplo/virtual`, params.wref);
  return (
    `[TIPO DE VENTA CLASIFICADO: PEDIDO GENERAL${sufijoEstado}: ` +
    `1) Si el cliente pregunta si puede incluir una tarjeta o un mensaje, responde EXACTAMENTE: "Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo: ${urlEjemploDed}" (SIN pedir todavía quién recibe ni dedicatoria). ` +
    (habilitadoCoordinarEntrega
      ? `2) ${esCredito ? "CLIENTE CON CRÉDITO" : "PAGO CONFIRMADO"}: solicita los datos de entrega DE FORMA INDIVIDUAL (UNO A LA VEZ), omitiendo lo que ya esté guardado: primero el nombre y número de contacto de la persona que recibe el presente, y comparte su enlace para ver/editar la tarjeta (${urlEditableDed}, editable hasta momentos antes de coordinar la entrega).]`
      : `2) PAGO AÚN NO CONFIRMADO: PROHIBIDO pedir quién recibe, mensaje de dedicatoria ni firma antes de confirmar el pago. Si el cliente envía esos datos espontáneamente, agradécelo brevemente (quedan guardados) y continúa hacia el pago.]`)
  );
}

/**
 * Máquina de estados determinista para avanzar al siguiente dato faltante cuando el cliente
 * presiona un botón de opción (fecha, horario, Comprar $XX), cambia de producto sobre una foto citada
 * o responde datos de entrega post-pago:
 *   Producto -> Fecha -> Horario -> Ubicación -> Confirmar Pedido + Solicitar Pago (2 botones)
 *   Post-pago (PAGADO) solicitando datos de entrega DE FORMA INDIVIDUAL (uno a la vez) + link editable:
 *     - CONDOLENCIAS: 1) Nombre de la persona fallecida -> 2) Número de sala -> Confirmado (+ link /tarjeta-editar/)
 *     - PEDIDO GENERAL: 1) Nombre y contacto de quién recibe -> Confirmado (+ link /tarjeta-editar/)
 *     - EVENTOS: 1) Contacto de coordinación -> Confirmado
 */
export function resolverSiguientePasoFlujoGuiadoChat(params: {
  datosVenta: DatosVentaConversacion;
  ahora?: Date;
  prefijoConfirmacion?: string | null;
  tipoVenta?: TipoVentaOmnicanal;
  urlTarjetaVirtual?: string | null;
  esClienteCredito?: boolean;
}): PasoFlujoGuiadoChat | null {
  const d = params.datosVenta ?? {};
  const ahora = params.ahora ?? new Date();
  const prefijo = params.prefijoConfirmacion ? `${params.prefijoConfirmacion.trim()}\n\n` : "";
  const tipoVenta = params.tipoVenta ?? clasificarTipoVentaOmnicanal({ datosVenta: d });
  const urlEditableReal = (params.urlTarjetaVirtual?.trim() || d.urlTarjetaVirtual?.trim() || "").trim();
  const tieneLinkEditableReal = /\/tarjeta-editar\//i.test(urlEditableReal);
  const esCredito = Boolean(params.esClienteCredito) || d.estadoCobro === "CREDITO_PENDIENTE";

  const producto = (d.producto || "").trim();
  const fecha = (d.fechaEntrega || "").trim();
  const horario = (d.franjaHora || "").trim();
  const ubicacion = (d.sector || d.direccionReferencia || d.ubicacionUrl || "").trim();
  const total = calcularTotalDatosVenta(d);

  // Flujo post-pago (o cliente con crédito una vez listos los 4 datos clave)
  const coordPostPagoOCredito = () => {
    const tieneSala = Boolean(d.salaServicio?.trim());
    const tieneRecibe = Boolean(d.quienRecibe?.trim());
    const flagCredito = esCredito ? { marcarCreditoPendiente: true } : {};

    if (tipoVenta === "CONDOLENCIAS") {
      const notaEditableCond = tieneLinkEditableReal
        ? `\n\n✏️ Puede revisar y editar su tarjeta de condolencias aquí (editable hasta momentos antes de coordinar la entrega):\n${urlEditableReal}`
        : "";
      if (!tieneRecibe) {
        return {
          paso: "PEDIR_RECEPTOR" as const,
          ...flagCredito,
          mensaje: `${prefijo}Para coordinar la entrega, ¿me indica el *nombre de la persona fallecida*?`,
        };
      }
      if (!tieneSala) {
        return {
          paso: "PEDIR_RECEPTOR" as const,
          ...flagCredito,
          mensaje: `${prefijo}Gracias. ¿Me indica el *número o nombre de la sala* de velación?`,
        };
      }
      return {
        paso: "CONFIRMAR_COORDINACION" as const,
        ...flagCredito,
        mensaje: esCredito
          ? `${prefijo}Gracias. 🤍 Su pedido queda registrado en su cuenta a crédito (sin pago anticipado). Ya contamos con los datos de entrega para enviarlo al taller y coordinar la entrega en los servicios exequiales. 🙏${notaEditableCond}`
          : `${prefijo}Gracias. 🤍 Ya contamos con todos los datos de entrega (persona fallecida y sala) para coordinar la elaboración y entrega en los servicios exequiales. Le avisaremos apenas salga a ruta. 🙏${notaEditableCond}`,
      };
    }

    if (tipoVenta === "EVENTOS") {
      if (!tieneRecibe) {
        return {
          paso: "PEDIR_RECEPTOR" as const,
          ...flagCredito,
          mensaje: `${prefijo}Para coordinar la decoración de su evento, ¿me indica el *nombre y número de contacto de la persona encargada* en el lugar? 💐`,
        };
      }
      return {
        paso: "CONFIRMAR_COORDINACION" as const,
        ...flagCredito,
        mensaje: esCredito
          ? `${prefijo}¡Excelente! ✨ Su pedido queda registrado en su cuenta a crédito para coordinar la decoración y envío al taller. Nuestro equipo estará en contacto para el montaje. 💐`
          : `${prefijo}¡Excelente! ✨ Ya contamos con el lugar, fecha, hora y número de contacto para coordinar la decoración de su evento. Nuestro equipo estará en contacto para el montaje. 💐`,
      };
    }

    const notaEditableDed = tieneLinkEditableReal
      ? `\n\n✨ Puede revisar y editar su tarjeta de dedicatoria aquí (editable hasta momentos antes de coordinar la entrega):\n${urlEditableReal}`
      : "";
    if (!tieneRecibe) {
      return {
        paso: "PEDIR_RECEPTOR" as const,
        ...flagCredito,
        mensaje: `${prefijo}Para coordinar la entrega, ¿me indica el *nombre y número de contacto de la persona que recibe*? 🌸`,
      };
    }
    return {
      paso: "CONFIRMAR_COORDINACION" as const,
      ...flagCredito,
      mensaje: esCredito
        ? `${prefijo}¡Excelente! 🌸 Su pedido queda agendado en su cuenta a crédito (con pago pendiente). Ya contamos con los datos confirmados para enviarlo al taller y coordinar la entrega. 🙏💐${notaEditableDed}`
        : `${prefijo}¡Excelente! 🌸 Ya contamos con los datos de entrega confirmados para coordinar la elaboración y envío de su pedido. Le avisaremos apenas salga a ruta. 🙏💐${notaEditableDed}`,
    };
  };

  if (d.estadoCobro === "PAGADO" || d.estadoCobro === "CREDITO_PENDIENTE") {
    return coordPostPagoOCredito();
  }

  // Flujo pre-pago: avanza deterministamente si existe al menos uno de los 4 datos clave
  // (incluyendo cuando el cliente elige Fecha u Horario antes de seleccionar un producto)
  const productoNorm = limpiarNombreProductoConversacional(producto);
  const productoLimpio =
    productoNorm && !esTextoOperativoNoProducto(productoNorm) ? productoNorm : "";
  if (!productoLimpio && !fecha && !horario && !ubicacion) return null;
  // Eventos: el chat es informativo y la proforma se arma en la web; sin pasos de fecha,
  // horario, ubicación ni cobro en el chat antes del pago.
  if (tipoVenta === "EVENTOS") return null;

  const dispHoy = evaluarDisponibilidadEntregaHoyEcuador(ahora, tipoVenta);
  const esCondolencias = tipoVenta === "CONDOLENCIAS";

  if (!fecha) {
    if (!dispHoy.disponibleHoy) {
      const msgCerradoHoy = esCondolencias
        ? "Para hoy ya cerramos las entregas del día (nuestra tienda atiende de 9:00 am a 6:00 pm y las entregas de condolencias disponibles hasta las 8:00 pm). 🤍 ¿Desea agendar su pedido para mañana o para otra fecha?"
        : "Para hoy ya cerramos el horario de entregas del mismo día (recibimos pedidos para el mismo día hasta las 5:00 pm). 🌸 ¿Desea agendar su pedido para mañana o para otra fecha?";
      return {
        paso: "PEDIR_FECHA",
        mensaje: `${prefijo}${msgCerradoHoy}\n[BOTONES: Mañana | Otra fecha]`,
      };
    }
    if (dispHoy.soloInmediataCondolencias) {
      return {
        paso: "PEDIR_FECHA",
        mensaje:
          Boolean(producto) && esProductoDeEntregaInmediata(producto)
            ? `${prefijo}Este arreglo está listo en el taller, así que podemos llevarlo hoy mismo (hasta las 8:00 pm) o agendarlo para otro día. ¿Cuándo lo necesita?\n[BOTONES: Hoy | Mañana | Otra fecha]`
            : `${prefijo}A esta hora, para hoy solo entregamos arreglos de condolencias que ya están listos en el taller (hasta las 8:00 pm). ¿Lo agendamos para mañana u otro día?\n[BOTONES: Hoy | Mañana | Otra fecha]`,
      };
    }
    return {
      paso: "PEDIR_FECHA",
      mensaje: esCondolencias
        ? `${prefijo}¿Para cuándo desea agendar su pedido? 🤍\n[BOTONES: Hoy | Deseo Reservar]`
        : `${prefijo}¿Para cuándo desea realizar su pedido? 😊\n[BOTONES: Hoy | Deseo Reservar]`,
    };
  }

  if (!horario) {
    const btns = obtenerBotonesHorarioVigentesEcuador(fecha, ahora, tipoVenta);
    if (btns.length === 0) {
      const msgSinRangoHoy = esCondolencias
        ? "Para hoy ya no disponemos de rangos de entrega (las entregas de condolencias se realizan hasta las 8:00 pm). 🤍 ¿Desea agendar su pedido para mañana o para otra fecha?"
        : "Para hoy ya cerramos los rangos de entrega del mismo día (atendemos pedidos del día hasta las 5:00 pm). 🌸 ¿Desea agendar su pedido para mañana o para otra fecha?";
      return {
        paso: "PEDIR_FECHA",
        mensaje: `${prefijo}${msgSinRangoHoy}\n[BOTONES: Mañana | Otra fecha]`,
      };
    }
    const avisoCondInmediata =
      fecha === dispHoy.hoyIso && dispHoy.soloInmediataCondolencias
        ? "Para hoy después de las 5:30 pm entregamos únicamente arreglos de condolencias disponibles de entrega inmediata (entre 1 y 2 horas, hasta las 8:00 pm). 🤍\n\n"
        : "";
    const encabezadoHorario = esCondolencias
      ? "*No manejamos horarios fijos, sino rangos de horarios:*"
      : "*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*";
    return {
      paso: "PEDIR_HORARIO",
      mensaje: `${prefijo}${avisoCondInmediata}${encabezadoHorario}\n[BOTONES: ${btns.join(" | ")}]`,
    };
  }

  if (!ubicacion) {
    const fechaHumanUb =
      /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? formatearFechaConDiaSemanaEspanol(fecha) : fecha;
    const fechaCapUb = fechaHumanUb
      ? fechaHumanUb.charAt(0).toUpperCase() + fechaHumanUb.slice(1)
      : "";
    const horarioLegibleUb = /09:00\s*-\s*13:00|9:00\s*am/i.test(horario)
      ? "entre 9:00am y 1:00pm"
      : /13:00\s*-\s*17:00|1:00\s*pm/i.test(horario)
        ? "entre 1:00pm y 5:00pm"
        : /17:00\s*-\s*20:00|5:00\s*pm/i.test(horario)
          ? "entre 5:00pm y 8:00pm"
          : horario;
    const resumenFechaHora =
      fechaCapUb && horarioLegibleUb
        ? `¡Listo! ✅ ${fechaCapUb}, ${horarioLegibleUb}. `
        : "";
    // (Eventos no llega aquí: su flujo guiado termina antes, la proforma se arma en la web.)
    const msgUbicacion = `${resumenFechaHora}¿Me comparte por favor la ubicación de entrega por Google Maps o el pin de WhatsApp 📍 para cotizar el envío exacto?`;
    return {
      paso: "PEDIR_UBICACION",
      mensaje: `${prefijo}${msgUbicacion}`,
    };
  }

  if (!productoLimpio) {
    const iconoProd = esCondolencias ? "🤍" : "🌸";
    return {
      paso: "PEDIR_PRODUCTO",
      mensaje: `${prefijo}¿Cuál de los arreglos desea elegir para agendar su pedido? ${iconoProd}`,
    };
  }

  // El cliente ya envió su comprobante: NO volver a pedir pago; solo confirmar que está en validación.
  if (d.comprobantePendienteValidacion && !esCredito) {
    return {
      paso: "COMPROBANTE_EN_VALIDACION",
      mensaje: `${prefijo}Su comprobante ya está en validación; en unos minutos le confirmamos su pedido de *${productoLimpio}*.`,
    };
  }

  // Si es cliente con crédito habilitado: NO solicitar pago, pasar directo a coordinación/taller
  if (esCredito) {
    return coordPostPagoOCredito();
  }

  // Todos los 4 datos clave listos -> solicitar pago de forma natural y con desglose claro
  const fmtUsd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  const totalTxt = total > 0 ? fmtUsd(total) : "el valor acordado";
  const precioProdNum =
    typeof d.precioProducto === "number" && Number.isFinite(d.precioProducto) && d.precioProducto > 0
      ? d.precioProducto
      : 0;
  const precioExtrasNum =
    typeof d.precioExtras === "number" && Number.isFinite(d.precioExtras) && d.precioExtras > 0
      ? d.precioExtras
      : 0;
  const costoEnvNum =
    typeof d.costoEnvio === "number" && Number.isFinite(d.costoEnvio) && d.costoEnvio > 0
      ? d.costoEnvio
      : 0;
  // Confirmación natural siempre que haya producto y precio (también con envío gratuito).
  const tieneDesglose = productoLimpio && precioProdNum > 0 && total > 0;

  if (tieneDesglose) {
    const partesPrecio: string[] = [`arreglo ${fmtUsd(precioProdNum)}`];
    if (precioExtrasNum > 0) partesPrecio.push(`extras ${fmtUsd(precioExtrasNum)}`);
    if (costoEnvNum > 0) partesPrecio.push(`envío ${fmtUsd(costoEnvNum)}`);
    else if (ubicacion) partesPrecio.push("envío gratuito");
    const lugarCorto = (String(d.direccionReferencia || d.sector || "").split(",")[0] ?? "").trim();
    const fechaTxt = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? formatearFechaConDiaSemanaEspanol(fecha) : "";
    const franjaTxt = franjaHoraEnTextoNatural(horario);
    const cuandoTxt = [fechaTxt, franjaTxt].filter(Boolean).join(" ");
    const detalleEntrega = [lugarCorto ? `para ${lugarCorto}` : "", cuandoTxt ? `el *${cuandoTxt}*` : ""]
      .filter(Boolean)
      .join(", ");
    return {
      paso: "CONFIRMAR_Y_PEDIR_PAGO",
      marcarPagoSolicitado: true,
      mensaje:
        `${prefijo}Le confirmo su pedido: *${productoLimpio}*${detalleEntrega ? ` ${detalleEntrega}` : ""}.\n` +
        (partesPrecio.length > 1
          ? `${partesPrecio.join(" + ")}: *total ${totalTxt}*.\n\n`
          : `Total: *${totalTxt}*.\n\n`) +
        `¿Cómo prefiere pagar?${esCondolencias ? "" : " 😊"}\n` +
        `[BOTONES: Vía Transferencia | Tarjeta Crédito]`,
    };
  }

  const detalleCobro =
    productoLimpio && total > 0
      ? ` (*${productoLimpio}* · *${totalTxt} USD*)`
      : total > 0
        ? ` (*${totalTxt} USD*)`
        : "";

  return {
    paso: "CONFIRMAR_Y_PEDIR_PAGO",
    marcarPagoSolicitado: true,
    mensaje:
      `${prefijo}Para agendar su pedido${detalleCobro}, ¿cómo prefiere realizar el pago? ${esCondolencias ? "🙏🤍" : "😊"}\n` +
      `[BOTONES: Vía Transferencia | Tarjeta Crédito]`,
  };
}

/**
 * Detecta cuando el cliente pregunta si puede incluir una tarjeta o mensaje
 * (ej. "podemos incluir una tarjeta", "pide.os incluir una tarjeta", "la tarjeta tiene costo?",
 * "se puede poner un mensaje?"), descartando consultas de pago con tarjeta de crédito/débito
 * o mensajes donde el cliente ya está dictando explícitamente la dedicatoria.
 */
export function detectarPreguntaIncluirTarjeta(texto: string | null | undefined): boolean {
  const raw = String(texto || "").trim();
  if (!raw || raw.length > 260) return false;
  if (/^https?:\/\//i.test(raw)) return false;

  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");

  // Descartar solicitudes de pago con tarjeta de crédito/débito
  if (
    /\b(?:pagar|pago|cobro|credito|debito|visa|mastercard|diners|plux|payphone|link\s+de\s+pago|enlace\s+de\s+pago|transferencia)\b/.test(
      norm
    )
  ) {
    return false;
  }

  // Si el cliente ya está dictando el texto de la tarjeta ("en la tarjeta pon: ...", "en la tarjeta póngale: ...", "dedicatoria: ..."),
  // no es una pregunta de "¿se puede incluir?", sino un dato espontáneo que debe almacenarse.
  if (
    /\b(?:dedicatoria|mensaje\s+(?:de\s+(?:pesar|condolencias|la\s+tarjeta)|para\s+la\s+tarjeta|en\s+la\s+tarjeta)|en\s+la\s+tarjeta\s+(?:pon(?:ga|gale|gan|ganle|le|er)?|escrib(?:a|e|ale|ele)|coloc(?:a|ale)|coloqu(?:e|ele)|que\s+diga)|que\s+diga)\s*[:\-]\s*\S{3,}/.test(
      norm
    )
  ) {
    return false;
  }

  return (
    /\b(?:incluir|agregar|poner|anadir|enviar|llevar|viene\s+con|incluye|tienen?|hay|trae)\s+(?:una?\s+|un\s+|el\s+|la\s+)?(?:tarjeta|mensaje|dedicatoria|nota|tarjetita)\b/.test(
      norm
    ) ||
    /\b(?:la\s+)?tarjeta(?:\s+de\s+(?:dedicatoria|condolencias?|pesar|saludo))?\s+(?:tiene\s+(?:algun\s+)?costo|cuesta|es\s+gratis|va\s+incluida|viene\s+incluida|esta\s+incluida)\b/.test(
      norm
    ) ||
    /\b(?:como\s+es\s+la\s+tarjeta|tienen?\s+(?:ejemplo|modelo|foto)\s+de\s+(?:la\s+)?tarjeta|ver\s+(?:un\s+)?ejemplo\s+de\s+(?:la\s+)?tarjeta)\b/.test(
      norm
    )
  );
}

/**
 * Construye la respuesta estándar exacta cuando el cliente pregunta si puede incluir
 * un mensaje o tarjeta. Si el pago ya está confirmado y existe enlace editable real,
 * comparte ese enlace para que pueda revisarla y editarla.
 */
export function construirRespuestaIncluirTarjetaChat(params: {
  tipoVenta: TipoVentaOmnicanal;
  estadoCobro?: EstadoCobroChatVenta | string | null;
  urlTarjetaVirtual?: string | null;
  dominioWeb?: string;
}): string {
  const dominio = (params.dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "");
  const urlEditableReal = (params.urlTarjetaVirtual || "").trim();
  if (params.estadoCobro === "PAGADO" && /\/tarjeta-editar\//i.test(urlEditableReal)) {
    return (
      "Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. " +
      "Puede revisar y editar la tarjeta de su pedido aquí (editable hasta momentos antes de coordinar la entrega):\n" +
      urlEditableReal
    );
  }
  const rutaEjemplo =
    params.tipoVenta === "CONDOLENCIAS"
      ? `${dominio}/tarjeta-ejemplo/condolencias`
      : `${dominio}/tarjeta-ejemplo/dedicatoria`;
  return `Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo:\n${rutaEjemplo}`;
}

/**
 * Detecta cuando el cliente pregunta si contamos con servicio a domicilio o cuál es
 * el costo general de envío, descartando consultas de dirección de tienda física o pagos.
 */
export function detectarPreguntaServicioDomicilio(texto: string | null | undefined): boolean {
  const raw = String(texto || "").trim();
  if (!raw || raw.length > 260) return false;
  if (/^https?:\/\//i.test(raw)) return false;

  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");

  if (
    /\b(?:pagar|pago|cobro|transferencia|tarjeta\s+de\s+(?:credito|debito)|visa|mastercard|diners|plux|payphone|link\s+de\s+pago)\b/.test(
      norm
    )
  ) {
    return false;
  }

  if (
    /\b(?:donde\s+(?:estan|quedan|es\s+el\s+local)|direccion\s+del\s+local|ubicacion\s+de\s+la\s+tienda|ir\s+a\s+retirar|retiro\s+en\s+tienda)\b/.test(
      norm
    )
  ) {
    return false;
  }

  return (
    /\b(?:servicio\s+(?:a\s+)?domicilio|a\s+domicilio)\b/.test(norm) ||
    /\b(?:tienen?|hacen|cuentan\s+con|manejan|ofrecen|realizan)\s+(?:envios?|entregas?(?:\s+a\s+domicilio)?|delivery|reparto)\b/.test(
      norm
    ) ||
    /\b(?:envian|entregan)\s+(?:a\s+)?(?:domicilio|casa|oficina|todo\s+quito|quito)\b/.test(norm) ||
    /\b(?:cuanto\s+(?:cuesta|vale|cobran\s+por)\s+(?:el\s+)?(?:envio|domicilio|delivery)|(?:cual\s+es\s+el\s+)?(?:costo|valor|tarifa|precio)\s+(?:de|del)\s+(?:envio|domicilio|delivery)|el\s+envio\s+(?:es\s+gratis|es\s+gratuito|tiene\s+costo)|cobran\s+(?:el\s+)?envio)\b/.test(
      norm
    ) ||
    /\bdelivery\b/.test(norm)
  );
}

/**
 * Resuelve la respuesta rápida reutilizable de servicio a domicilio (texto genérico con
 * envío gratuito en el Centro-Norte de Quito y solicitud de ubicación, sin mencionar "funeraria")
 * y selecciona la foto del auto de reparto correspondiente:
 * - Pedestal + auto para `CONDOLENCIAS` (`/DomicilioCondolencias`)
 * - Box de rosas + auto para el resto de productos (`/Domicilio`)
 */
export function construirRespuestaServicioDomicilioChat(params: {
  tipoVenta: TipoVentaOmnicanal;
  respuestaGuardada?: Pick<RespuestaRapidaOmnicanal, "contenido" | "imagenUrl"> | null;
  dominioWeb?: string;
}): {
  atajo: "/Domicilio" | "/DomicilioCondolencias";
  texto: string;
  imagenUrl: string;
} {
  const dominio = (params.dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "");
  const esCondolencias = params.tipoVenta === "CONDOLENCIAS";
  const atajo = esCondolencias ? "/DomicilioCondolencias" : "/Domicilio";
  const rutaImagenDefecto = esCondolencias
    ? RUTA_IMAGEN_AUTO_REPARTO_CONDOLENCIAS
    : RUTA_IMAGEN_AUTO_REPARTO_ARREGLOS;
  const imagenDefecto = `${dominio}${rutaImagenDefecto}`;

  const plantillaDefecto =
    RESPUESTAS_RAPIDAS_POR_DEFECTO.find(
      (r) => r.atajo.toLowerCase() === atajo.toLowerCase()
    )?.contenido ||
    (esCondolencias
      ? "Sí, contamos con servicio a domicilio propio en Quito y alrededores 🤍. El envío es *gratuito* en el Centro-Norte de la ciudad (para otros sectores se calcula según la ubicación).\n\nPor favor compárteme la ubicación de entrega (enlace de Google Maps, dirección o sector) para coordinar oportunamente su pedido. 📍"
      : "¡Sí! Contamos con servicio a domicilio propio en Quito y alrededores 🚐💐. El envío es *gratuito* en el Centro-Norte de la ciudad (para otros sectores se calcula según la ubicación).\n\n¿Podría compartirme la ubicación de entrega (enlace de Google Maps, dirección o sector) para coordinar su pedido? 📍😊");

  const textoCustom = String(params.respuestaGuardada?.contenido || "").trim();
  const imgCustom = String(params.respuestaGuardada?.imagenUrl || "").trim();
  const imagenFinal = imgCustom
    ? /^https?:\/\//i.test(imgCustom)
      ? imgCustom
      : `${dominio}${imgCustom.startsWith("/") ? imgCustom : `/${imgCustom}`}`
    : imagenDefecto;

  return {
    atajo,
    texto: textoCustom || plantillaDefecto,
    imagenUrl: imagenFinal,
  };
}

/**
 * Verifica si en el historial activo del chat el bot ya envió la introducción de
 * decoración de eventos o el enlace a la categoría Eventos para evitar repetirla.
 */
export function yaMostroIntroduccionEventosEnChat(
  respuestasPreviasBot: string[] | null | undefined
): boolean {
  return (respuestasPreviasBot ?? []).some((resp) => {
    const txt = String(resp || "");
    return (
      /\/categoria\/eventos\b/i.test(txt) ||
      /especialistas\s+en\s+decoraci[oó]n\s+floral\s+(?:de|para)\s+eventos/i.test(txt) ||
      /qu[eé]\s+tipo\s+de\s+evento\s+desea\s+decorar/i.test(txt)
    );
  });
}

/**
 * Construye la respuesta rápida de introducción para consultas de la categoría Eventos:
 * - Adjunta la foto oficial de decoración de eventos (`/img/eventos/decoracion-eventos-tinkay.jpg`)
 *   o la imagen personalizada si la asesora editó `/Eventos`.
 * - Presenta a Tinkay como especialistas en decoración floral de eventos.
 * - Consulta qué tipo de evento desea decorar.
 * - Comparte el catálogo web en la categoría Eventos (conservando `wref` en WhatsApp).
 * - Finaliza invitando a recorrer el catálogo web y quedando atentos a cualquier consulta.
 */
export function construirRespuestaIntroduccionEventosChat(params: {
  respuestaGuardada?: Pick<RespuestaRapidaOmnicanal, "contenido" | "imagenUrl"> | null;
  dominioWeb?: string;
  urlCatalogoEventos?: string | null;
  saludoInicial?: string | null;
}): {
  atajo: "/Eventos";
  texto: string;
  imagenUrl: string;
} {
  const dominio = (params.dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "");
  const urlEventos =
    String(params.urlCatalogoEventos || "").trim() || `${dominio}/categoria/eventos`;
  const imagenDefecto = `${dominio}${RUTA_IMAGEN_EVENTOS_DECORACION}`;

  const plantillaDefecto =
    RESPUESTAS_RAPIDAS_POR_DEFECTO.find((r) => r.atajo.toLowerCase() === "/eventos")
      ?.contenido ||
    `Somos especialistas en decoración floral para eventos ✨🌿 (bodas, ceremonias, bautizos, fiestas, quinceañeras y eventos corporativos).\n\n¿Qué tipo de evento desea decorar?\n\nEn nuestra web puede ver las decoraciones con precios y armar su propia proforma: toque «Agregar a Proforma» en las que le gusten y envíenosla 🔗👉🏼 ${urlEventos}\n\nCon gusto le ayudamos a elegir colores y flores.`;

  const textoCustom = String(params.respuestaGuardada?.contenido || "").trim();
  let cuerpo = textoCustom || plantillaDefecto;

  if (cuerpo.includes("{{url_catalogo_eventos}}")) {
    cuerpo = cuerpo.replace(/\{\{url_catalogo_eventos\}\}/g, urlEventos);
  } else if (/https?:\/\/(?:www\.)?tinkay\.net\/categoria\/eventos(?:\?[^\s)]*)?/i.test(cuerpo)) {
    cuerpo = cuerpo.replace(
      /https?:\/\/(?:www\.)?tinkay\.net\/categoria\/eventos(?:\?[^\s)]*)?/gi,
      urlEventos
    );
  }

  const saludo = String(params.saludoInicial || "").trim();
  const textoFinal = saludo ? `${saludo}\n\n${cuerpo}` : cuerpo;

  const imgCustom = String(params.respuestaGuardada?.imagenUrl || "").trim();
  const imagenFinal = imgCustom
    ? /^https?:\/\//i.test(imgCustom)
      ? imgCustom
      : `${dominio}${imgCustom.startsWith("/") ? imgCustom : `/${imgCustom}`}`
    : imagenDefecto;

  return {
    atajo: "/Eventos",
    texto: textoFinal,
    imagenUrl: imagenFinal,
  };
}

/**
 * Extrae datos de entrega (sala, persona fallecida / quien recibe) y de tarjeta
 * (dedicatoria / mensaje de pesar, firma) enviados por el cliente ya sea de forma
 * espontánea (antes o después del pago) o al responder una pregunta individual post-pago.
 */
export function extraerDatosEntregaYTarjetaEspontaneos(
  texto: string | null | undefined,
  opciones?: {
    tipoVenta?: TipoVentaOmnicanal;
    ultimoMensajeBot?: string | null;
    yaPagado?: boolean;
    datosExistentes?: Pick<
      DatosVentaConversacion,
      "salaServicio" | "quienRecibe" | "dedicatoriaTarjeta" | "firmaTarjeta"
    > | null;
  }
): Partial<DatosVentaConversacion> {
  const raw = String(texto || "").trim();
  if (!raw || raw.length > 600) return {};
  if (/^https?:\/\//i.test(raw)) return {};
  // Contacto de WhatsApp compartido: es la persona que recibe (nombre y celular).
  const receptorContacto = receptorDesdeContactoCompartido(raw);
  if (receptorContacto) {
    const yaRecibe = String(opciones?.datosExistentes?.quienRecibe || "").trim();
    return yaRecibe === receptorContacto ? {} : { quienRecibe: receptorContacto };
  }

  const salida: Partial<DatosVentaConversacion> = {};
  const existentes = opciones?.datosExistentes ?? {};
  const limpiarValor = (v: string, maxLen = 120): string =>
    v
      .replace(/^[\s:\-–—•"'«“]+|[\s.,;:"'»”]+$/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);

  // 1) Sala de velación / Capilla (ej. "sala 3", "sala #4", "capilla 2", "sala Virgen del Cisne")
  const matchSala = raw.match(
    /\b(sala(?:\s+de\s+velaci[oó]n)?|capilla)\s*(?:#|n[°ºo.]?\s*)?([a-z0-9áéíóúñ][a-z0-9áéíóúñ\s-]{0,26})/i
  );
  if (matchSala?.[1] && matchSala?.[2]) {
    const tipoSala = /^capilla/i.test(matchSala[1]) ? "Capilla" : "Sala";
    const valorSalaRaw = matchSala[2]
      .split(/(?:,|\.|;|\n|\b(?:fallecid[oa]|en\s+memoria|para\s+|mensaje|tarjeta|firma|atte|atentamente|de\s+parte)\b)/i)[0]
      ?.trim();
    const valorSala = valorSalaRaw ? limpiarValor(valorSalaRaw, 36) : "";
    if (
      valorSala &&
      !/^(?:de|del|en|es|por|para|donde|que|se|la|el|no|si|sí|aun|aún|todavia|todavía)$/i.test(
        valorSala
      )
    ) {
      salida.salaServicio = `${tipoSala} ${valorSala}`.slice(0, 48);
    }
  }

  // 2) Persona fallecida / Quién recibe (patrones explícitos)
  const patronesPersona: RegExp[] = [
    /(?:nombre\s+de(?:l|la)\s+)?(?:persona\s+)?fallecid[oa]\s*(?:es\s+|:\s*|-\s*)([^\n.;,]{3,80})/i,
    /\ben\s+memoria\s+de\s*[:\-]?\s*([^\n.;,]{3,80})/i,
    /\b(?:velaci[oó]n|sepelio)\s+de\s*[:\-]?\s*([^\n.;,]{3,80})/i,
    /\b(?:qui[eé]n\s+recibe|persona\s+que\s+recibe|destinatari[oa]|entregar\s+a)\s*(?:es\s+|:\s*|-\s*)([^\n;]{3,100})/i,
    /\brecibe\s*[:\-]\s*([^\n;]{3,100})/i,
    /\brecibe\s+(?:el\s+sr\.?|la\s+sra\.?|el\s+se[ñn]or|la\s+se[ñn]ora|don|do[ñn]a)?\s*([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑa-záéíóúñ]+){0,4}(?:\s*(?:cel\.?|tel\.?|telf\.?|#|-|:)?\s*\+?\d[\d\s-]{7,13})?)/,
  ];
  for (const pat of patronesPersona) {
    const m = raw.match(pat);
    if (m?.[1]) {
      const candidato = limpiarValor(
        m[1].split(
          /(?:(?:\s+en\s+(?:la|el))?\s*\b(?:sala\s|capilla\s)|\b(?:mensaje\s|dedicatoria\s*:|tarjeta\s*:|firma\s*:|atte\.?|atentamente)\b)/i
        )[0] || "",
        100
      );
      if (
        candidato.length >= 3 &&
        !/^(?:no\s+se|no\s+sé|aun\s+no|aún\s+no|pendiente|luego|despues|después)$/i.test(candidato)
      ) {
        salida.quienRecibe = candidato;
        break;
      }
    }
  }

  // 3) Mensaje de tarjeta / Dedicatoria explícita (descartando preguntas tipo "¿puedo incluir...?")
  if (!detectarPreguntaIncluirTarjeta(raw)) {
    const patronesMensaje: RegExp[] = [
      /(?:mensaje\s+(?:de\s+(?:pesar|condolencias|dedicatoria)|para\s+la\s+tarjeta|en\s+la\s+tarjeta|de\s+la\s+tarjeta)|dedicatoria|texto\s+(?:de\s+|para\s+)?la\s+tarjeta|en\s+la\s+tarjeta\s+(?:p[oó]ngale|ponle|p[oó]nganle|pongan|ponga|pon|poner|escr[ií]bale|escribele|escrib[ae]|col[oó]cale|col[oó]quele|que\s+diga)|(?:p[oó]ngale|ponle|escrib[ae])\s+en\s+la\s+tarjeta|tarjeta(?:\s+de\s+(?:condolencias|dedicatoria))?|que\s+diga\s+la\s+tarjeta)\s*[:\-]\s*["«“]?([^\n"»”]{4,280})["»”]?/i,
      /(?:en\s+la\s+tarjeta\s+(?:p[oó]ngale|ponle|p[oó]nganle|pongan|ponga|pon|poner|escr[ií]bale|escribele|escrib[ae]|col[oó]cale|col[oó]quele|que\s+diga))\s+["«“]([^"»”]{4,280})["»”]/i,
      /(?:en\s+la\s+tarjeta\s+(?:p[oó]ngale|ponle|p[oó]nganle|escr[ií]bale|col[oó]cale|col[oó]quele|que\s+diga))\s+(?!un\s+mensaje\b|una\s+dedicatoria\b)([^\n"»”]{5,240})/i,
    ];
    for (const pat of patronesMensaje) {
      const m = raw.match(pat);
      if (m?.[1]) {
        const msg = limpiarValor(
          m[1].split(/(?:[.;]?\s*\b(?:firma\s*:|atte\.?\s*[:\-]|atentamente\s*[:\-]?|de\s+parte\s+de\s*:?))/i)[0] || "",
          280
        );
        if (msg.length >= 4 && !/\?\s*$/.test(msg)) {
          salida.dedicatoriaTarjeta = msg;
          break;
        }
      }
    }
  }

  // 4) Firma / Familia explícita
  // El punto solo corta al terminar la frase: "Cityfast S.A" o "Ing. Pérez" se conservan completos.
  const matchFirma = raw.match(
    /\b(?:firma(?:\s+de\s+la\s+tarjeta)?|atte\.?|atentamente|de\s+parte\s+de)\s*[:\-]?\s*([^\n;]{2,90})/i
  );
  if (matchFirma?.[1]) {
    const firmaFrase = (
      matchFirma[1].split(/(?<!\b(?:ing|dr|dra|sr|sra|srta|lic|arq|fam|c[ií]a|hnos?|abg?|econ|mgs|msc))\.\s+/i)[0] ?? ""
    ).replace(/\.+\s*$/, "");
    const firma = limpiarValor(firmaFrase, 90);
    if (firma.length >= 2 && !/\?\s*$/.test(firma)) {
      salida.firmaTarjeta = firma;
    }
  }

  // 5) Respuesta directa a una pregunta individual post-pago (solo cuando el pago ya está confirmado)
  if (opciones?.yaPagado && opciones.ultimoMensajeBot) {
    const botPrev = opciones.ultimoMensajeBot
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const parecePreguntaOConsulta =
      /\?/.test(raw) ||
      /^(?:gracias|ok|okay|listo|perfecto|si|sí|claro|bueno|ya|hola)\b[.!]*$/i.test(raw) ||
      detectarPreguntaIncluirTarjeta(raw);

    if (!parecePreguntaOConsulta) {
      const pidioFallecido = /nombre\s+de\s+la\s+persona\s+fallecida/.test(botPrev);
      const pidioSala = /numero\s+(?:o\s+nombre\s+)?de\s+la\s+sala|numero\s+de\s+sala/.test(botPrev);
      // "persona que recibe" o "persona que recibirá el arreglo" (chat 27c509f0)
      const pidioReceptor =
        /persona\s+que\s+recib(?:e|ira)|quien\s+recib(?:e|ira)|persona\s+encargada|contacto\s+de\s+la\s+persona/.test(botPrev);

      if (pidioFallecido && !salida.quienRecibe && !existentes.quienRecibe) {
        const limpio = limpiarValor(
          raw.split(/(?:\b(?:sala|capilla)\b)/i)[0] || raw,
          90
        );
        if (limpio.length >= 3 && limpio.length <= 90) {
          salida.quienRecibe = limpio;
        }
      } else if (pidioSala && !salida.salaServicio && !existentes.salaServicio) {
        const limpio = limpiarValor(raw, 40);
        if (limpio.length >= 1 && limpio.length <= 40) {
          salida.salaServicio = /^(?:sala|capilla|oficina|salon|salón)\b/i.test(limpio)
            ? limpio
            : `Sala ${limpio}`;
        }
      } else if (pidioReceptor && !salida.quienRecibe && !existentes.quienRecibe) {
        const limpio = limpiarValor(raw.replace(/\s*\n+\s*/g, " "), 110);
        if (limpio.length >= 3 && limpio.length <= 110) {
          salida.quienRecibe = limpio;
        }
      }
    }
  }

  return salida;
}

/**
 * Evalúa si debemos volver a saludar cordialmente al cliente cuando retoma el chat
 * tras una desconexión prolongada (>= 3 horas) o un cambio de día en hora de Ecuador.
 */
export function evaluarSaludoRetornoPorInactividad(params: {
  ultimoMensajeBotEn?: string | Date | null;
  ahora?: Date;
  umbralHoras?: number;
}): {
  debeSaludarRetorno: boolean;
  saludoCorto: string;
  saludoBase: string;
  horasInactivo: number;
  cambioFecha: boolean;
} {
  const ahora = params.ahora ?? new Date();
  const umbralHoras =
    typeof params.umbralHoras === "number" && params.umbralHoras > 0 ? params.umbralHoras : 3;

  const horaEc = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/Guayaquil",
    }).format(ahora)
  );
  const saludoBase =
    horaEc >= 4 && horaEc < 12
      ? "buenos días"
      : horaEc >= 12 && horaEc < 19
        ? "buenas tardes"
        : "buenas noches";
  const saludoCorto =
    saludoBase === "buenos días"
      ? "Muy buenos días 😊"
      : saludoBase === "buenas tardes"
        ? "Muy buenas tardes 😊"
        : "Muy buenas noches 😊";

  if (!params.ultimoMensajeBotEn) {
    return {
      debeSaludarRetorno: false,
      saludoCorto,
      saludoBase,
      horasInactivo: 0,
      cambioFecha: false,
    };
  }

  const ultimo =
    params.ultimoMensajeBotEn instanceof Date
      ? params.ultimoMensajeBotEn
      : new Date(params.ultimoMensajeBotEn);
  if (Number.isNaN(ultimo.getTime())) {
    return {
      debeSaludarRetorno: false,
      saludoCorto,
      saludoBase,
      horasInactivo: 0,
      cambioFecha: false,
    };
  }

  const horasInactivo = Math.max(0, (ahora.getTime() - ultimo.getTime()) / 3_600_000);
  const fechaAnterior = ultimo.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" });
  const fechaActual = ahora.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" });
  const cambioFecha = fechaActual !== fechaAnterior;
  const debeSaludarRetorno = horasInactivo >= umbralHoras || (cambioFecha && horasInactivo >= 1);

  return {
    debeSaludarRetorno,
    saludoCorto,
    saludoBase,
    horasInactivo,
    cambioFecha,
  };
}

/**
 * Verifica si las últimas 1–2 respuestas del bot YA solicitaron el siguiente paso del flujo
 * (ej. ya enviaron `[BOTONES: Hoy | Deseo Reservar]`), para responder solo `"Listo 👍🏼"` al
 * pulsar `Comprar $XX` sin repetir preguntas ni disparar alertas de repetición.
 */
export function ultimoMensajeBotYaPidioPaso(
  respuestasBotPrevias: string[],
  paso: PasoFlujoGuiadoChat["paso"]
): boolean {
  const recientes = respuestasBotPrevias.slice(-2);
  if (recientes.length === 0) return false;
  const ultimo = recientes[recientes.length - 1] || "";
  if (paso === "PEDIR_FECHA") {
    return /para\s+cu[aá]ndo\s+desea|hoy\s*\|\s*deseo\s+reservar|qu[eé]\s+fecha\s+desea/i.test(ultimo);
  }
  if (paso === "PEDIR_HORARIO") {
    return /rangos?\s+de\s+horarios|9:00\s*am\s*a\s*1:00\s*pm|1:00\s*pm\s*a\s*5/i.test(ultimo);
  }
  if (paso === "PEDIR_UBICACION") {
    return /ubicaci[oó]n\s+de\s+entrega|enlace\s+de\s+google\s+maps|direcci[oó]n\s+(?:exacta\s+)?de\s+entrega/i.test(
      ultimo
    );
  }
  return false;
}

/** Extrae solo dígitos de un número/texto eliminando +, espacios, guiones y paréntesis. */
export function normalizarDigitosTelefonoBusqueda(valor: string | null | undefined): string {
  return String(valor ?? "").replace(/\D/g, "");
}

/**
 * Compara una consulta de búsqueda contra textos y teléfonos registrados:
 * - Si hay coincidencia normal de texto (case-insensitive), retorna true.
 * - Si la consulta contiene >= 4 dígitos, elimina todos los separadores (+, espacios, guiones, paréntesis)
 *   y compara tanto dígitos exactos como el formato canónico de Ecuador (09... / +5939... -> últimos 9 dígitos).
 */
export function coincideBusquedaOmnicanal(
  consulta: string,
  textos: Array<string | null | undefined>,
  telefonos: Array<string | null | undefined> = []
): boolean {
  const q = consulta.trim().toLowerCase();
  if (!q) return true;

  const textoPlano = textos
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(" ")
    .toLowerCase();
  if (textoPlano.includes(q)) return true;

  const digitosQ = normalizarDigitosTelefonoBusqueda(q);
  if (digitosQ.length >= 4) {
    // Elimina prefijo de país (+593 / 593) o 0 inicial local para comparar por el resto del número
    const sinPrefijoQ =
      digitosQ.startsWith("593") && digitosQ.length > 5
        ? digitosQ.slice(3).replace(/^0+/, "")
        : digitosQ.startsWith("0") && digitosQ.length >= 9
        ? digitosQ.replace(/^0+/, "")
        : q.startsWith("+") && digitosQ.length >= 10
        ? digitosQ.slice(-9)
        : digitosQ;

    const candidatos = [...telefonos, ...textos];
    for (const campo of candidatos) {
      const digitosCampo = normalizarDigitosTelefonoBusqueda(campo);
      if (digitosCampo.length < 4) continue;
      if (sinPrefijoQ.length >= 4 && digitosCampo.includes(sinPrefijoQ)) return true;
      if (digitosCampo.includes(digitosQ)) return true;
    }
  }

  return false;
}

export interface ConversacionOmnicanal {
  id: string;
  secuencial?: number;
  negocio: string;
  canal: CanalOmnicanal;
  claveHilo: string;
  remitenteId: string;
  remitenteNombre: string;
  remitenteCorreo?: string | null;
  remitenteTelefono?: string | null;
  remitenteFotoUrl?: string | null;
  usuarioId?: string | null;
  clienteId?: string | null;
  estadoAtencion: EstadoAtencionOmnicanal;
  asesoraAsignadaId?: string | null;
  asesoraNombre?: string | null;
  /** Último humano (asesora/vendedor) que respondió al cliente. */
  ultimoHumanoNombre?: string | null;
  ultimoHumanoEn?: string | null;
  ultimoMensajeTexto?: string | null;
  ultimoMensajeOrigen?: OrigenMensajeOmnicanal | string | null;
  ultimoMensajeEn: string;
  noLeidosAsesora: number;
  mensajesClienteConteo: number;
  mensajesIaConteo: number;
  mensajesHumanoConteo: number;
  motivoEscalamiento?: string | null;
  recordatorioEn?: string | null;
  recordatorioNota?: string | null;
  ventana24hExpiraEn?: string | null;
  creadoEn: string;
  etiquetasIds: string[];
  datosVenta?: DatosVentaConversacion;
  cierre?: DatosCierreConversacion | null;
  fichaCliente?: FichaClienteOmnicanal | null;
  puenteOmnicanal?: PuenteOmnicanalCliente | null;
  lineaWhatsappId?: string | null;
  lineaWhatsappCodigo?: string | null;
  lineaWhatsappNombre?: string | null;
  lineaWhatsappRol?: string | null;
  lineaWhatsappColor?: string | null;
  lineaWhatsappNumero?: string | null;
  visibilidad?: "EQUIPO_VENTAS" | "SOLO_ADMIN" | "SOLO_TITULAR";
  titularPrivadoId?: string | null;
  iaBloqueadaPermanente?: boolean;
  contactoClasificacion?: string | null;
  contactoPoliticaIa?: string | null;
  tieneCredito?: boolean;
  etiquetaCredito?: string | null;
  /**
   * Contacto del directorio vinculado a esta conversación. Solo viene cuando el
   * tablero se pidió sin el directorio completo (`incluirContactos: false`).
   */
  contactoVinculado?: ContactoUnificadoOmnicanal | null;
  /**
   * Compras web de esta conversación. Solo viene cuando el tablero se pidió sin la
   * lista completa de pedidos (`incluirPedidos: false`).
   */
  comprasVinculadas?: PedidoTiendaRegistrado[];
}

export interface ReaccionMensajeOmnicanal {
  emoji: string;
  autor?: string | null;
  autorId?: string | null;
  origen?: "STAFF" | "CLIENTE" | string;
  creadoEn?: string | null;
}

export interface MensajeOmnicanal {
  id: string;
  idExterno?: string | null;
  conversacionId?: string | null;
  origen: OrigenMensajeOmnicanal;
  autorUsuarioId?: string | null;
  autorNombre?: string | null;
  contenido: string;
  tipoContenido: string;
  estadoEntrega: string;
  detalle?: Record<string, unknown>;
  creadoEn: string;
}

export interface ContactoUnificadoOmnicanal {
  claveUnica: string;
  usuarioId?: string | null;
  clienteId?: string | null;
  tipoCuenta: "USUARIO_REGISTRADO" | "INVITADO_NO_REGISTRADO" | "VISITANTE_CHAT";
  nombre: string;
  correo?: string | null;
  telefono?: string | null;
  identificacion?: string | null;
  autorizaWhatsapp: boolean;
  rolNegocio: string;
  totalCompras: number;
  montoAcumulado: number;
  ultimaCompraEn?: string | null;
  creadoEn: string;
  etiquetasIds: string[];
  calificacionEstrellas?: number | null;
  notasCliente?: string | null;
  clasificacionContacto?: ClasificacionContactoFicha | null;
  prioridadDelivery?: number | null;
  tieneCredito?: boolean;
  etiquetaCredito?: string | null;
}

export interface MetricasOmnicanal {
  totalConversaciones: number;
  conversacionesAbiertas: number;
  sinAsignar: number;
  escaladasHumano: number;
  atendidasPorIa: number;
  enAtencionHumana: number;
  conRecordatorio: number;
  totalRespuestasAria: number;
  totalIntervencionesHumanas: number;
  porcentajeResolucionIa: number;
  totalComprasWeb: number;
  comprasUsuariosRegistrados: number;
  comprasInvitadosNoRegistrados: number;
  montoTotalVentasUsd: number;
  totalUsuariosRegistradosWeb: number;
}

/**
 * Referencia a una proforma de evento dentro de un mensaje (el cliente la envía desde la web):
 * enlace `/proforma/<token>` y/o código `TNK-PRF-0012`.
 */
export function extraerReferenciaProformaEventoDeTexto(
  texto: string | null | undefined
): { token: string | null; codigo: string | null } | null {
  const t = String(texto || "");
  const token =
    t.match(/\/proforma\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i)?.[1]?.toLowerCase() ?? null;
  const codigo = t.match(/\b([A-Z]{2,5}-PRF-\d{3,6})\b/i)?.[1]?.toUpperCase() ?? null;
  if (!token && !codigo) return null;
  return { token, codigo };
}

/** Datos que devuelve la base al recibir una proforma por WhatsApp. */
export interface ProformaEventoRecibidaWhatsapp {
  codigo: string;
  token?: string | null;
  clienteNombre?: string | null;
  tipoEvento?: string | null;
  fechaEvento?: string | null;
  horaEvento?: string | null;
  lugar?: string | null;
  distanciaKm?: number | string | null;
  logisticaPorCotizar?: boolean | null;
  flete?: number | string | null;
  total?: number | string | null;
  cantidadItems?: number | null;
  resumenItems?: string | null;
}

/**
 * Textos para el chat cuando llega una proforma por WhatsApp: motivo de la alerta,
 * nota interna para el equipo e instrucciones para Carolina.
 */
export function describirProformaEventoWhatsapp(
  prf: ProformaEventoRecibidaWhatsapp,
  negocio: string
): { motivoAlerta: string; nota: string; bloqueAria: string; fechaEvento: string | null } {
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(prf.fechaEvento || "")) ? String(prf.fechaEvento) : null;
  const fechaLegible = fecha ? fecha.split("-").reverse().join("/") : "fecha por confirmar";
  const hora = String(prf.horaEvento || "").trim();
  const lugar = String(prf.lugar || "").trim();
  const km = Number(prf.distanciaKm);
  const total = Number(prf.total) || 0;
  const flete = Number(prf.flete) || 0;
  const porCotizar = Boolean(prf.logisticaPorCotizar) || flete <= 0;
  const n = Number(prf.cantidadItems) || 0;
  const dominio = negocio === "tinkay" ? "https://www.tinkay.net" : "";
  const url = prf.token ? `${dominio}/proforma/${prf.token}` : "";
  const tipo = String(prf.tipoEvento || "Evento").trim();

  const motivoAlerta =
    `Proforma ${prf.codigo} recibida por WhatsApp: ${tipo}, ${fechaLegible}${hora ? ` ${hora}` : ""}` +
    `${lugar ? ` en ${lugar}` : ""} · ${n} elemento(s) · $${total.toFixed(2)}. ` +
    `Confirmar disponibilidad${porCotizar ? " y cotizar la logística (transporte y montaje)" : ""}.`;

  const lineas = [
    `📋 Proforma de evento ${prf.codigo} recibida por WhatsApp`,
    `• Evento: ${tipo} · ${fechaLegible}${hora ? ` ${hora}` : ""}`,
    `• Lugar: ${lugar || "por confirmar"}${Number.isFinite(km) && km > 0 ? ` (${km.toFixed(1)} km)` : ""}`,
    `• Elementos (${n}): ${String(prf.resumenItems || "—").trim()}`,
    `• Total: $${total.toFixed(2)}${porCotizar ? " + logística por cotizar" : ` (incluye logística $${flete.toFixed(2)})`}`,
  ];
  if (prf.clienteNombre) lineas.push(`• Cliente: ${String(prf.clienteNombre).trim()}`);
  if (url) lineas.push(`• Ver proforma: ${url}`);

  const bloqueAria =
    `\n[PROFORMA DE EVENTO RECIBIDA: el cliente envió su proforma ${prf.codigo} (${tipo}, ${fechaLegible}${
      lugar ? `, en ${lugar}` : ""
    }, ${n} elemento(s), $${total.toFixed(2)}${porCotizar ? " sin logística" : ""}). ` +
    `Agradece y confirma que la recibimos; di que un asesor de eventos le escribirá para confirmar disponibilidad para esa fecha` +
    `${porCotizar ? " y el costo de transporte y montaje" : ""}. No cambies precios ni cotices el transporte. ` +
    `Si pide cambios, puede editarla en su enlace de la proforma.]`;

  return { motivoAlerta, nota: lineas.join("\n"), bloqueAria, fechaEvento: fecha };
}

/** Mensaje que el cliente envía a nuestro WhatsApp desde su proforma (lleva el código y el enlace). */
export function construirMensajeWhatsappProformaEvento(p: {
  codigoProforma: string;
  tipoEvento?: string | null;
  fechaEvento?: string | null;
  urlProforma: string;
}): string {
  const fecha = String(p.fechaEvento || "").trim();
  const fechaLegible = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha.split("-").reverse().join("/") : fecha;
  const detalle = [String(p.tipoEvento || "").trim(), fechaLegible ? `para el ${fechaLegible}` : ""]
    .filter(Boolean)
    .join(" ");
  return (
    `Hola Tinkay, quiero confirmar mi proforma de evento ${p.codigoProforma}${detalle ? ` (${detalle})` : ""}. ` +
    `Aquí está: ${p.urlProforma}`
  );
}

export const ETIQUETAS_OMNICANAL_POR_DEFECTO: EtiquetaOmnicanal[] = [
  { id: "etq-seguimiento", slug: "seguimiento", nombre: "Seguimiento", color: "#DB2777", icono: "📢", orden: 1 },
  { id: "etq-pagado", slug: "pagado", nombre: "Pagado", color: "#16A34A", icono: "💸", orden: 2 },
  { id: "etq-hoy", slug: "hoy", nombre: "Hoy", color: "#EA580C", icono: "🟧", orden: 3 },
  { id: "etq-evento", slug: "evento", nombre: "Evento", color: "#2563EB", icono: "🔵", orden: 4 },
  { id: "etq-proforma-evento", slug: "proforma-evento", nombre: "Proforma Evento", color: "#0891B2", icono: "📋", orden: 8 },
  { id: "etq-sur", slug: "sur", nombre: "SUR", color: "#D97706", icono: "🚚", orden: 5 },
  { id: "etq-condolencias", slug: "condolencias", nombre: "Condolencias", color: "#64748B", icono: "🕊️", orden: 6 },
  { id: "etq-vip", slug: "vip", nombre: "Cliente VIP", color: "#7C3AED", icono: "⭐", orden: 7 },
];

export function calcularTotalDatosVenta(datos?: DatosVentaConversacion | null): number {
  if (!datos) return 0;
  if (datos.totalManual != null && !Number.isNaN(Number(datos.totalManual)) && Number(datos.totalManual) > 0) {
    return Math.round(Number(datos.totalManual) * 100) / 100;
  }
  const prod = Number(datos.precioProducto) || 0;
  const ext = Number(datos.precioExtras) || 0;
  const env = Number(datos.costoEnvio) || 0;
  return Math.round((prod + ext + env) * 100) / 100;
}

export const UMBRAL_ALERTA_DISTANCIA_HUMANA_KM = 10;

/**
 * Regla operativa: toda entrega cuya distancia vial/lineal supere los 10 km
 * (o caiga fuera de cobertura automática) genera alerta en Chat de Ventas para revisión humana.
 */
export function evaluarAlertaDistanciaEntregaKm(params: {
  distanciaVialKm?: number | null;
  distanciaLinealKm?: number | null;
  dentroCobertura?: boolean;
}): boolean {
  if (params.dentroCobertura === false) return true;
  const vial = Number(params.distanciaVialKm);
  if (Number.isFinite(vial) && vial > UMBRAL_ALERTA_DISTANCIA_HUMANA_KM) return true;
  const lineal = Number(params.distanciaLinealKm);
  if (Number.isFinite(lineal) && lineal > UMBRAL_ALERTA_DISTANCIA_HUMANA_KM) return true;
  return false;
}

export interface ItemProgresoDatoVenta {
  clave: "producto" | "fecha" | "horario" | "ubicacion";
  etiqueta: string;
  completo: boolean;
  seccion: "pedido" | "entrega";
}

export interface ResumenProgresoDatosVenta {
  cierreCompletados: number;
  cierreTotal: number;
  porcentajeCierre: number;
  totalCompletados: number;
  totalCampos: number;
  porcentajeTotal: number;
  listoParaCobro: boolean;
  itemsCierre: ItemProgresoDatoVenta[];
}

/**
 * Calcula el avance de recolección de datos del pedido en Campos de Venta:
 * - 4 datos obligatorios de cierre y cobro: Producto, Fecha, Horario y Ubicación.
 * - 4 datos complementarios: Valor/Total, Nombre cliente, Quien recibe y Dedicatoria tarjeta.
 */
export function calcularProgresoDatosVenta(
  datos: DatosVentaConversacion | undefined | null
): ResumenProgresoDatosVenta {
  const d = datos ?? {};
  const tieneProducto = Boolean(d.producto?.trim());
  const tieneFecha = Boolean(d.fechaEntrega?.trim());
  const tieneHorario = Boolean(
    d.franjaHora?.trim() &&
      (d.franjaHora !== "HORA_EXACTA" || Boolean(d.horaExacta?.trim()))
  );
  const tieneUbicacion = Boolean(
    d.ubicacionUrl?.trim() ||
      d.direccionReferencia?.trim() ||
      d.sector?.trim() ||
      d.salaServicio?.trim()
  );

  const itemsCierre: ItemProgresoDatoVenta[] = [
    { clave: "producto", etiqueta: "Producto", completo: tieneProducto, seccion: "pedido" },
    { clave: "fecha", etiqueta: "Fecha", completo: tieneFecha, seccion: "entrega" },
    { clave: "horario", etiqueta: "Horario", completo: tieneHorario, seccion: "entrega" },
    { clave: "ubicacion", etiqueta: "Ubicación", completo: tieneUbicacion, seccion: "entrega" },
  ];

  const cierreCompletados = itemsCierre.filter((it) => it.completo).length;
  const cierreTotal = itemsCierre.length;
  const porcentajeCierre = Math.round((cierreCompletados / cierreTotal) * 100);

  const tienePrecio = calcularTotalDatosVenta(d) > 0;
  const tieneCliente = Boolean(d.nombreCliente?.trim());
  const tieneRecibe = Boolean(d.quienRecibe?.trim());
  const tieneTarjeta = Boolean(d.dedicatoriaTarjeta?.trim());

  const totalCompletados =
    cierreCompletados +
    (tienePrecio ? 1 : 0) +
    (tieneCliente ? 1 : 0) +
    (tieneRecibe ? 1 : 0) +
    (tieneTarjeta ? 1 : 0);
  const totalCampos = 8;
  const porcentajeTotal = Math.round((totalCompletados / totalCampos) * 100);

  return {
    cierreCompletados,
    cierreTotal,
    porcentajeCierre,
    totalCompletados,
    totalCampos,
    porcentajeTotal,
    listoParaCobro: cierreCompletados === cierreTotal,
    itemsCierre,
  };
}

/**
 * Sugiere y mantiene actualizados los Campos de Venta a partir de lo conversado en el hilo:
 * - Para ubicación GPS, fecha y rango horario enviados por el CLIENTE siempre prevalece el
 *   ÚLTIMO valor entregado por el cliente (si envía una ubicación corregida, reemplaza la anterior).
 */
/**
 * Inicio del pedido que el chat trabaja ahora: `pedidoIniciadoEn`, o la última nota de "pedido
 * nuevo" / "pedido entregado" cuando el chat ya pasó a otro pedido. null = el chat tiene un solo pedido.
 */
export function inicioPedidoActualChat(
  mensajes: Pick<MensajeOmnicanal, "origen" | "creadoEn" | "detalle">[],
  datosVenta: DatosVentaConversacion | null | undefined
): string | null {
  let inicio = String(datosVenta?.pedidoIniciadoEn ?? "").trim() || null;
  if (!inicio && (datosVenta?.pedidoAnteriorCodigo || datosVenta?.ultimoPedidoEntregadoCodigo)) {
    for (const m of mensajes) {
      const tipo = String((m.detalle as Record<string, unknown> | undefined)?.tipo_nota ?? "");
      if (m.origen === "NOTA_INTERNA" && (tipo === "NUEVO_PEDIDO_CHAT" || tipo === "PEDIDO_ENTREGADO")) {
        if (m.creadoEn && (!inicio || m.creadoEn > inicio)) inicio = m.creadoEn;
      }
    }
  }
  return inicio;
}

/** Mensajes desde que empezó el pedido actual del chat (todos si el chat tiene un solo pedido). */
export function filtrarMensajesDelPedidoActual<
  T extends Pick<MensajeOmnicanal, "origen" | "creadoEn" | "detalle">,
>(mensajes: T[], datosVenta: DatosVentaConversacion | null | undefined): T[] {
  const lista = Array.isArray(mensajes) ? mensajes : [];
  const inicio = inicioPedidoActualChat(lista, datosVenta);
  if (!inicio) return lista;
  const tInicio = Date.parse(inicio);
  if (!Number.isFinite(tInicio)) return lista;
  return lista.filter((m) => {
    const t = Date.parse(String(m.creadoEn ?? ""));
    return !Number.isFinite(t) || t >= tInicio;
  });
}

export function autoCompletarDatosVentaDesdeMensajes(
  actual: DatosVentaConversacion | undefined | null,
  mensajesTodos: MensajeOmnicanal[],
  conversacion?: Pick<ConversacionOmnicanal, "remitenteNombre"> | null
): DatosVentaConversacion {
  const base: DatosVentaConversacion = {
    estadoCobro: "COTIZANDO",
    ...(actual ?? {}),
  };
  // Solo los mensajes del pedido que el chat trabaja ahora: lo anterior es de otros pedidos.
  const mensajes = filtrarMensajesDelPedidoActual(mensajesTodos, actual);

  if (
    !base.nombreCliente &&
    conversacion?.remitenteNombre &&
    !/^(Visitante Web|WhatsApp\s*\+|Facebook\s+\d+|Instagram\s+\d+)/i.test(
      conversacion.remitenteNombre
    )
  ) {
    base.nombreCliente = conversacion.remitenteNombre;
  }

  const patronUrlMapa =
    /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|(?:www\.)?waze\.com)[^\s)]*/i;

  let ultimaUrlMapaCliente: string | null = null;
  let ultimaUrlMapaCualquiera: string | null = null;
  let ultimaUbicacionFrecuenteCliente: UbicacionFrecuenteLogistica | null = null;
  let ultimaFranjaCliente: string | null = null;
  let ultimaFechaCliente: string | null = null;
  let fechaConfirmadaHoyBot: string | null = null;
  let ultimoCodigoPedido: string | null = null;
  let ultimoProductoCitado: { producto: string; precioProducto: number | null } | null = null;
  let ultimoProductoBoton: { producto: string; precioProducto: number | null } | null = null;
  let ultimoCostoEnvioBot: number | null = null;

  for (const m of mensajes) {
    const txt = String(m.contenido || "");
    const det = (m.detalle ?? {}) as Record<string, unknown>;
    if (det.eliminado_por_cliente === true) continue;
    const btnReplyId = typeof det.button_reply_id === "string" ? det.button_reply_id.trim() : "";
    if (m.origen === "CLIENTE" && btnReplyId.startsWith("sel_prod::")) {
      const partesSel = btnReplyId.split("::");
      const nombreSel = limpiarNombreProductoDesdeBoton(partesSel[1]);
      const precioSel = Number(String(partesSel[2] || "").replace(",", "."));
      if (nombreSel) {
        ultimoProductoBoton = {
          producto: nombreSel.slice(0, 90),
          precioProducto: Number.isFinite(precioSel) && precioSel > 0 ? precioSel : null,
        };
      }
    }
    const respA =
      det.respuesta_a && typeof det.respuesta_a === "object"
        ? (det.respuesta_a as Record<string, unknown>)
        : null;
    const esRespuestaBotonNoProducto =
      /^(?:v[ií]a\s+transferencia|tarjeta\s+cr[eé]dito|hoy|deseo\s+reservar|m[aá]s\s+informaci[oó]n|no\s+a[uú]n|s[ií],?\s+enviar\s+pago|\d{1,2}:\d{2}\s*(?:am|pm)?\s*(?:a|-)\s*\d{1,2}:\d{2}\s*(?:am|pm)?)$/i.test(
        txt.trim()
      );
    if (m.origen === "CLIENTE" && clienteSolicitaCambiarOCancelarArreglo(txt)) {
      ultimoProductoBoton = null;
      ultimoProductoCitado = null;
    }
    // Producto traído desde la Tienda Web ("Más información" o "Comprar en WhatsApp")
    if (m.origen === "CLIENTE" && !respA) {
      const prodWeb = productoDesdeMensajesWebCliente([txt]);
      if (prodWeb) {
        ultimoProductoCitado = {
          producto: prodWeb.producto,
          precioProducto: prodWeb.precioProducto ?? null,
        };
      }
    }
    const matchBtnComprarTxt =
      m.origen === "CLIENTE"
        ? txt.trim().match(/^(?:👆\s*)?comprar\s+\$\s*(\d+(?:[.,]\d{1,2})?)/i)
        : null;
    if (matchBtnComprarTxt && respA?.texto) {
      const prodDesdeInfo = extraerProductoYPrecioDeTexto(String(respA.texto), {
        permitirSinPrecio: true,
      });
      const precioBtnTxt = Number(String(matchBtnComprarTxt[1] || "").replace(",", "."));
      if (prodDesdeInfo?.producto) {
        ultimoProductoBoton = {
          producto: prodDesdeInfo.producto,
          precioProducto:
            prodDesdeInfo.precioProducto ??
            (Number.isFinite(precioBtnTxt) && precioBtnTxt > 0 ? precioBtnTxt : null),
        };
      }
    } else if (
      m.origen === "CLIENTE" &&
      respA?.texto &&
      !esRespuestaBotonNoProducto &&
      !btnReplyId.startsWith("info_prod::") &&
      !/^btn_\d+$/i.test(btnReplyId)
    ) {
      const prodCitado = extraerProductoYPrecioDeTexto(String(respA.texto), {
        permitirSinPrecio: Boolean(respA.imagen_url),
      });
      if (prodCitado) {
        ultimoProductoCitado = prodCitado;
      }
    }
    if (m.origen === "BOT_ARIA") {
      const refBotEc = m.creadoEn ? new Date(m.creadoEn) : null;
      if (
        refBotEc &&
        !Number.isNaN(refBotEc.getTime()) &&
        /\b(?:para\s+entrega\s+hoy|entrega\s+hoy|disponible\s+para\s+(?:entrega\s+)?hoy)\b/i.test(
          txt
        ) &&
        !/\b(?:ya\s+cerramos|no\s+recibimos|cerramos\s+los\s+rangos)\b/i.test(txt)
      ) {
        fechaConfirmadaHoyBot = refBotEc.toLocaleDateString("sv-SE", {
          timeZone: "America/Guayaquil",
        });
      }
      if (
        /(?:servicio\s+de\s+entrega\s+es\s+\*?gratuit[oa]\*?|env[ií]o\s+(?:es\s+)?\*?gratis\*?|sin\s+costo\s+adicional|cobertura\s+gratuita)/i.test(
          txt
        )
      ) {
        ultimoCostoEnvioBot = 0;
      } else {
        const mEnvio = txt.match(/costo\s+de\s+env[ií]o\s+es\s+de\s+\*?\$\s*(\d+(?:[.,]\d{1,2})?)\*?/i);
        if (mEnvio?.[1]) {
          const valEnv = Math.round(Number(mEnvio[1].replace(",", ".")) * 100) / 100;
          if (Number.isFinite(valEnv) && valEnv >= 0) {
            ultimoCostoEnvioBot = valEnv;
          }
        }
      }
    }
    const matchMapa = txt.match(patronUrlMapa);
    if (matchMapa?.[0]) {
      const urlLimpia = matchMapa[0].replace(/[.,;!?]+$/, "");
      ultimaUrlMapaCualquiera = urlLimpia;
      if (m.origen === "CLIENTE") {
        ultimaUrlMapaCliente = urlLimpia;
      }
    }

    const matchOrd = txt.match(/\b(TNK-(?:ORD|PRF|OT)-\d+|OT-[A-Z0-9-]+)\b/i);
    if (matchOrd?.[1]) {
      ultimoCodigoPedido = matchOrd[1].toUpperCase();
    }

    if (m.origen === "CLIENTE") {
      const limpio = txt.trim();
      if (
        /^(?:rango\s*a|a\)?|opci[oó]n\s*a)\b/i.test(limpio) ||
        /\b0?9\s*[:h]?\s*00\s*(?:am)?\s*[-–a]\s*(?:13\s*[:h]?\s*00|1\s*[:h]?\s*00\s*pm|1\s*pm)\b/i.test(limpio) ||
        /\b(?:rango\s+a|en\s+la\s+ma[ñn]ana)\b/i.test(limpio)
      ) {
        ultimaFranjaCliente = "A) 09:00 - 13:00";
      } else if (
        /^(?:rango\s*b|b\)?|opci[oó]n\s*b)\b/i.test(limpio) ||
        /\b(?:13\s*[:h]?\s*00|1\s*[:h]?\s*00\s*pm|1\s*pm)\s*[-–a]\s*(?:17\s*[:h]?\s*00|5\s*[:h]?\s*00\s*pm|5\s*pm)\b/i.test(limpio) ||
        /\b(?:rango\s+b|en\s+la\s+tarde)\b/i.test(limpio)
      ) {
        ultimaFranjaCliente = "B) 13:00 - 17:00";
      } else if (
        /^(?:rango\s*c|c\)?|opci[oó]n\s*c)\b/i.test(limpio) ||
        /\b(?:17\s*[:h]?\s*00|5\s*[:h]?\s*00\s*pm|5\s*pm)\s*[-–a]\s*(?:20\s*[:h]?\s*00|8\s*[:h]?\s*00\s*pm|8\s*pm)\b/i.test(limpio) ||
        /\b(?:rango\s+c|en\s+la\s+noche)\b/i.test(limpio)
      ) {
        ultimaFranjaCliente = "C) 17:00 - 20:00";
      } else if (
        fechaConfirmadaHoyBot &&
        /\b(?:hasta\s+el\s+medio\s*d[ií]a|antes\s+del?\s+medio\s*d[ií]a|hasta\s+las\s+12)\b/i.test(
          limpio
        )
      ) {
        ultimaFranjaCliente = "A) 09:00 - 13:00";
      }

      const refFecha = m.creadoEn ? new Date(m.creadoEn) : new Date();
      if (!Number.isNaN(refFecha.getTime())) {
        if (/\bpara\s+ma[ñn]ana\b|\bma[ñn]ana\b/i.test(limpio)) {
          const d = new Date(refFecha.getTime() + 86_400_000);
          ultimaFechaCliente = d.toLocaleDateString("sv-SE", {
            timeZone: "America/Guayaquil",
          });
        } else if (/\bpara\s+hoy\b|\bhoy\s+mismo\b|^hoy$/i.test(limpio)) {
          ultimaFechaCliente = refFecha.toLocaleDateString("sv-SE", {
            timeZone: "America/Guayaquil",
          });
        } else if (!ultimaFechaCliente && fechaConfirmadaHoyBot && ultimaFranjaCliente) {
          ultimaFechaCliente = fechaConfirmadaHoyBot;
        }
      }

      if (!patronUrlMapa.test(txt)) {
        const busqFun = buscarUbicacionFrecuenteEnTexto(txt);
        if (busqFun.coincidencia) {
          ultimaUbicacionFrecuenteCliente = busqFun.coincidencia;
        }
      }
    }
  }

  // Si el cliente envió una ubicación GPS en el chat, siempre reflejar la ÚLTIMA entregada por él
  if (ultimaUrlMapaCliente) {
    base.ubicacionUrl = ultimaUrlMapaCliente;
  } else if (ultimaUbicacionFrecuenteCliente) {
    if (!base.ubicacionUrl && ultimaUbicacionFrecuenteCliente.urlMaps) {
      base.ubicacionUrl = ultimaUbicacionFrecuenteCliente.urlMaps;
    }
    if (!base.sector && ultimaUbicacionFrecuenteCliente.sector) {
      base.sector = ultimaUbicacionFrecuenteCliente.sector;
    }
    if (!base.direccionReferencia) {
      base.direccionReferencia = [
        ultimaUbicacionFrecuenteCliente.nombre,
        ultimaUbicacionFrecuenteCliente.direccion,
      ]
        .filter(Boolean)
        .join(", ");
    }
  } else if (!base.ubicacionUrl && ultimaUrlMapaCualquiera) {
    base.ubicacionUrl = ultimaUrlMapaCualquiera;
  }

  if (!base.codigoPedido && ultimoCodigoPedido) {
    base.codigoPedido = ultimoCodigoPedido;
  }

  // Una hora exacta puesta por el equipo no se pisa con el rango inferido de los mensajes
  // (ej. "hasta las 12" se lee como rango A).
  if (ultimaFranjaCliente && !(base.franjaHora === "HORA_EXACTA" && base.horaExacta?.trim())) {
    base.franjaHora = ultimaFranjaCliente;
  }

  if (ultimaFechaCliente) {
    base.fechaEntrega = ultimaFechaCliente;
  }

  if (base.producto && esTextoOperativoNoProducto(base.producto)) {
    base.producto = "";
  }
  if (base.producto) {
    base.producto = limpiarNombreProductoConversacional(base.producto);
  }

  const productoElegido = ultimoProductoBoton ?? ultimoProductoCitado;
  if (productoElegido) {
    if (!base.producto || ultimoProductoBoton) {
      base.producto = productoElegido.producto;
    }
    if ((!base.precioProducto || ultimoProductoBoton) && productoElegido.precioProducto) {
      base.precioProducto = productoElegido.precioProducto;
    }
  }

  if ((base.costoEnvio === undefined || base.costoEnvio === null) && ultimoCostoEnvioBot !== null) {
    base.costoEnvio = ultimoCostoEnvioBot;
  }

  if (!base.clasificacionPedido) {
    const tipoDetectado = clasificarTipoVentaOmnicanal({ datosVenta: base, mensajes });
    if (tipoDetectado === "CONDOLENCIAS" || tipoDetectado === "EVENTOS") {
      base.clasificacionPedido = tipoDetectado;
    }
  }

  return base;
}

/**
 * Atajos de respuestas rápidas vinculados directamente a botones del sistema
 * (Campos de Venta / flujo guiado). Su contenido es 100% editable por el equipo,
 * pero no se pueden eliminar para evitar romper los botones de la Consola.
 */
export const USO_SISTEMA_RESPUESTAS_RAPIDAS: Record<string, string> = {
  solicitarpago: 'Botón "Pedir Pago"',
  recordarpago: 'Botón "Recordar Pago"',
  fechaentrega: 'Botón "Pedir Fecha"',
  horarioentrega: 'Botón "Pedir Horario"',
  ubicacionentrega: 'Botón "Pedir GPS"',
  confirmardireccion: 'Botón "Confirmar Dir."',
  quienrecibe: 'Botón "Pedir Receptor"',
  datostarjeta: 'Botón "Pedir Tarjeta"',
  domicilio: 'Auto-respuesta "Servicio a domicilio" (General)',
  domiciliocondolencias: 'Auto-respuesta "Servicio a domicilio" (Condolencias)',
  eventos: 'Auto-respuesta inicial "Decoración de Eventos"',
  datospago: 'Datos de pago oficiales (Carolina, botón "Vía Transferencia" y /DatosPago)',
};

export function obtenerUsoSistemaRespuestaRapida(
  atajo: string | null | undefined
): string | null {
  const clave = String(atajo ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\/+/, "");
  return USO_SISTEMA_RESPUESTAS_RAPIDAS[clave] ?? null;
}

/**
 * Plantillas base requeridas por los botones del sistema.
 * No se incluyen plantillas libres (/saludo, /ubicacion, /transferencia, etc.) para
 * que las respuestas personalizadas que el usuario elimine no vuelvan a reaparecer.
 */
export const RESPUESTAS_RAPIDAS_POR_DEFECTO: RespuestaRapidaOmnicanal[] = [
  {
    id: "rrp-catalogo-web",
    atajo: "/Catalogo",
    titulo: "Catálogo web: elegir, personalizar y volver al chat",
    categoria: "Catálogo",
    contenido:
      "Le comparto nuestro catálogo para que elija y personalice su arreglo (colores, tamaño y extras) 🌸\nAl tocar *Comprar* regresa a este chat con su selección y le ayudo a completar su pedido 👇\n{{link_catalogo}}",
    usoConteo: 0,
  },
  {
    id: "rrp-solicitar-pago",
    atajo: "/SolicitarPago",
    titulo: "Solicitar Confirmación de Pago",
    categoria: "Pagos",
    contenido:
      "Para agendar su pedido se requiere la confirmación de pago ( ${{total}} ) y los datos de entrega 🙏😇",
    usoConteo: 0,
  },
  {
    id: "rrp-recordar-pago",
    atajo: "/RecordarPago",
    titulo: "Recordar Confirmación de Pago",
    categoria: "Pagos",
    contenido:
      "Quedo pendiente de la confirmación del pago para agendar su pedido 😊",
    usoConteo: 0,
  },
  {
    id: "rrp-fecha-entrega",
    atajo: "/FechaEntrega",
    titulo: "Consultar Fecha de Entrega (Hoy / Reservar)",
    categoria: "Logística",
    contenido:
      "¿Para cuándo desea realizar su pedido? 😊\n[BOTONES: Hoy | Deseo Reservar]",
    usoConteo: 0,
  },
  {
    id: "rrp-horario-entrega",
    atajo: "/HorarioEntrega",
    titulo: "Consultar Horario de Entrega (Rangos)",
    categoria: "Logística",
    contenido:
      "*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*\n[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]",
    usoConteo: 0,
  },
  {
    id: "rrp-ubicacion-entrega",
    atajo: "/UbicacionEntrega",
    titulo: "Solicitar Ubicación GPS de Entrega",
    categoria: "Logística",
    contenido:
      "Por favor compártanos la ubicación de entrega (enlace de Google Maps o sector) para cotizar el envío y coordinar la entrega 📍😊",
    usoConteo: 0,
  },
  {
    id: "rrp-confirmar-direccion",
    atajo: "/ConfirmarDireccion",
    titulo: "Confirmar Dirección de Entrega (Bajo demanda)",
    categoria: "Logística",
    contenido:
      "Entonces el lugar de entrega es {{sector}}: {{direccion}} y {{ubicacion_url}}, ¿me confirma por favor? 📍",
    usoConteo: 0,
  },
  {
    id: "rrp-quien-recibe",
    atajo: "/QuienRecibe",
    titulo: "Solicitar Datos de Quién Recibe",
    categoria: "Tarjeta y Entrega",
    contenido:
      "Para coordinar la entrega, ¿nos ayuda por favor con el nombre y número celular de quién recibe el arreglo? 💐📱\n\nSi prefiere, también puede completar estos datos directamente aquí:\n{{link_datos}}",
    usoConteo: 0,
  },
  {
    id: "rrp-datos-tarjeta",
    atajo: "/DatosTarjeta",
    titulo: "Solicitar Mensaje y Firma de Tarjeta",
    categoria: "Tarjeta y Entrega",
    contenido:
      "¿Qué mensaje desea incluir en la tarjeta de dedicatoria y cómo desea firmarla? 💌✨\n\nSi prefiere, también puede redactar y personalizar su tarjeta directamente aquí:\n{{link_datos}}",
    usoConteo: 0,
  },
  {
    id: "rrp-domicilio",
    atajo: "/Domicilio",
    titulo: "Servicio a Domicilio — Arreglos y Box",
    categoria: "Logística",
    contenido:
      "¡Sí! Contamos con servicio a domicilio propio en Quito y alrededores 🚐💐. El envío es *gratuito* en el Centro-Norte de la ciudad (para otros sectores se calcula según la ubicación).\n\n¿Podría compartirme la ubicación de entrega (enlace de Google Maps, dirección o sector) para coordinar su pedido? 📍😊",
    imagenUrl: "https://www.tinkay.net/img/entregas/auto-reparto-arreglos.jpg",
    usoConteo: 0,
  },
  {
    id: "rrp-domicilio-condolencias",
    atajo: "/DomicilioCondolencias",
    titulo: "Servicio a Domicilio — Condolencias",
    categoria: "Logística",
    contenido:
      "Sí, contamos con servicio a domicilio propio en Quito y alrededores 🤍. El envío es *gratuito* en el Centro-Norte de la ciudad (para otros sectores se calcula según la ubicación).\n\nPor favor compárteme la ubicación de entrega (enlace de Google Maps, dirección o sector) para coordinar oportunamente su pedido. 📍",
    imagenUrl: "https://www.tinkay.net/img/entregas/auto-reparto-condolencias.jpg",
    usoConteo: 0,
  },
  {
    id: "rrp-eventos",
    atajo: "/Eventos",
    titulo: "Introducción — Decoración Floral de Eventos",
    categoria: "Eventos",
    contenido:
      "Somos especialistas en decoración floral para eventos ✨🌿 (bodas, ceremonias, bautizos, fiestas, quinceañeras y eventos corporativos).\n\n¿Qué tipo de evento desea decorar?\n\nEn nuestra web puede ver las decoraciones con precios y armar su propia proforma: toque «Agregar a Proforma» en las que le gusten y envíenosla 🔗👉🏼 {{url_catalogo_eventos}}\n\nCon gusto le ayudamos a elegir colores y flores.",
    imagenUrl: "https://www.tinkay.net/img/eventos/decoracion-eventos-tinkay.jpg",
    usoConteo: 0,
  },
];

export function resolverRespuestaRapidaPorAtajo(
  atajo: string,
  respuestasGuardadas?: RespuestaRapidaOmnicanal[] | null
): RespuestaRapidaOmnicanal | null {
  const norm = atajo.trim().toLowerCase().replace(/^\/+/, "");
  if (!norm) return null;
  const buscarEn = (lista: RespuestaRapidaOmnicanal[] | null | undefined) =>
    (lista ?? []).find(
      (r) => r.atajo.trim().toLowerCase().replace(/^\/+/, "") === norm
    ) ?? null;
  return buscarEn(respuestasGuardadas) ?? buscarEn(RESPUESTAS_RAPIDAS_POR_DEFECTO);
}

export function detectarPagoYaSolicitadoEnChat(
  datosVenta: DatosVentaConversacion | null | undefined,
  mensajes: Pick<MensajeOmnicanal, "origen" | "contenido">[]
): "PAGADO" | "SOLICITADO" | "PENDIENTE" {
  if (datosVenta?.estadoCobro === "PAGADO") return "PAGADO";
  if (datosVenta?.estadoCobro === "PAGO_SOLICITADO") return "SOLICITADO";
  const yaSolicito = mensajes.some((m) => {
    if (m.origen !== "BOT_ARIA" && m.origen !== "ASESORA_HUMANA") return false;
    const txt = String(m.contenido || "");
    return (
      /\/pagar\/[a-z0-9_-]{8,}/i.test(txt) ||
      /confirmaci[oó]n\s+de\s+pago|datos\s+para\s+realizar\s+tu\s+pago|enlace\s+seguro\s+para\s+pagar|c[oó]mo\s+prefiere\s+realizar\s+el\s+pago/i.test(
        txt
      )
    );
  });
  return yaSolicito ? "SOLICITADO" : "PENDIENTE";
}

export function normalizarTelefonoOmnicanal(telefono?: string | null): string {
  const digitos = String(telefono ?? "").replace(/\D/g, "");
  if (!digitos) return "";
  if (/^09\d{8}$/.test(digitos)) {
    return `593${digitos.slice(1)}`;
  }
  if (/^9\d{8}$/.test(digitos)) {
    return `593${digitos}`;
  }
  return digitos;
}

export function interpolarRespuestaRapida(
  plantilla: string,
  variables: {
    nombre?: string | null;
    asesor?: string | null;
    negocio?: string | null;
    orden?: string | null;
    total?: number | string | null;
    producto?: string | null;
    sector?: string | null;
    direccion?: string | null;
    ubicacionUrl?: string | null;
    linkDatos?: string | null;
    /** Catálogo web con el código del chat: el cliente elige y vuelve al chat con "Comprar". */
    linkCatalogo?: string | null;
  }
): string {
  const primerNombre =
    (variables.nombre || "")
      .trim()
      .replace(/^Visitante Web.*$/i, "")
      .split(/\s+/)[0] || "allí";
  const asesor = (variables.asesor || "nuestro equipo").trim();
  const negocio = (variables.negocio || "").trim();
  const orden = (variables.orden || "").trim();
  const producto = (variables.producto || "").trim();
  const sector = (variables.sector || "").trim();
  const direccion = (variables.direccion || "").trim();
  const ubicacionUrl = (variables.ubicacionUrl || "").trim();
  const linkDatos = (variables.linkDatos || "").trim();
  let totalTxt = "";
  if (typeof variables.total === "number" && Number.isFinite(variables.total) && variables.total > 0) {
    totalTxt = Number.isInteger(variables.total)
      ? String(variables.total)
      : variables.total.toFixed(2);
  } else if (typeof variables.total === "string" && variables.total.trim()) {
    totalTxt = variables.total.trim();
  }

  let resultado = plantilla
    .replace(/\{\{\s*nombre\s*\}\}/gi, primerNombre === "allí" ? "" : primerNombre)
    .replace(/\{\{\s*asesor\s*\}\}/gi, asesor)
    .replace(/\{\{\s*negocio\s*\}\}/gi, negocio)
    .replace(/\{\{\s*orden\s*\}\}/gi, orden)
    .replace(/\{\{\s*producto\s*\}\}/gi, producto || "su pedido")
    .replace(
      /\s+en\s+\{\{\s*sector\s*\}\}/gi,
      sector ? ` en ${sector}` : ""
    )
    .replace(/\{\{\s*sector\s*\}\}/gi, sector || "el sector indicado");

  if (direccion) {
    resultado = resultado.replace(/\{\{\s*(?:direccion|calles)\s*\}\}/gi, direccion);
  } else {
    resultado = resultado
      .replace(/:\s*\{\{\s*(?:direccion|calles)\s*\}\}/gi, "")
      .replace(/\{\{\s*(?:direccion|calles)\s*\}\}/gi, "");
  }

  if (ubicacionUrl) {
    resultado = resultado.replace(/\{\{\s*(?:ubicacion_url|url|mapa)\s*\}\}/gi, ubicacionUrl);
  } else {
    resultado = resultado
      .replace(/\s+y\s+\{\{\s*(?:ubicacion_url|url|mapa)\s*\}\}/gi, "")
      .replace(/\{\{\s*(?:ubicacion_url|url|mapa)\s*\}\}/gi, "");
  }

  if (linkDatos) {
    resultado = resultado.replace(/\{\{\s*(?:link_datos|link_tarjeta|enlace_datos)\s*\}\}/gi, linkDatos);
  } else {
    resultado = resultado
      .replace(/\n{1,2}[^\n]*\n?\{\{\s*(?:link_datos|link_tarjeta|enlace_datos)\s*\}\}/gi, "")
      .replace(/\{\{\s*(?:link_datos|link_tarjeta|enlace_datos)\s*\}\}/gi, "");
  }

  const linkCatalogo = (variables.linkCatalogo || "").trim();
  resultado = resultado.replace(
    /\{\{\s*(?:link_catalogo|catalogo|link_tienda)\s*\}\}/gi,
    linkCatalogo || "https://www.tinkay.net/categoria/arreglos-florales"
  );

  if (totalTxt) {
    resultado = resultado.replace(/\{\{\s*total\s*\}\}/gi, totalTxt);
  } else {
    resultado = resultado
      .replace(/\s*\(\s*\$\s*\{\{\s*total\s*\}\}\s*\)/gi, "")
      .replace(/\$\s*\{\{\s*total\s*\}\}/gi, "el valor acordado")
      .replace(/\{\{\s*total\s*\}\}/gi, "el valor acordado");
  }

  return resultado
    .replace(/\s+([,!?.])/g, "$1")
    .replace(/¡Hola\s*!/g, "¡Hola!")
    .replace(/Hola\s*,/g, "Hola,")
    .trim();
}

export function esPedidoUsuarioRegistrado(
  pedido: Pick<PedidoTiendaRegistrado, "compradorCorreo" | "compradorTelefono">,
  contactosRegistrados: ContactoUnificadoOmnicanal[],
  tipoCompradorExplicito?: string | null
): boolean {
  if (tipoCompradorExplicito === "USUARIO_REGISTRADO") return true;
  if (tipoCompradorExplicito === "USUARIO_NO_AUTORIZADO" || tipoCompradorExplicito === "INVITADO") {
    const correoPed = (pedido.compradorCorreo || "").trim().toLowerCase();
    if (
      correoPed &&
      contactosRegistrados.some(
        (c) =>
          c.tipoCuenta === "USUARIO_REGISTRADO" &&
          (c.correo || "").trim().toLowerCase() === correoPed
      )
    ) {
      return true;
    }
    return false;
  }
  const correoPed = (pedido.compradorCorreo || "").trim().toLowerCase();
  const telPed = normalizarTelefonoOmnicanal(pedido.compradorTelefono);
  return contactosRegistrados.some((c) => {
    if (c.tipoCuenta !== "USUARIO_REGISTRADO") return false;
    if (correoPed && (c.correo || "").trim().toLowerCase() === correoPed) return true;
    if (telPed.length >= 9 && normalizarTelefonoOmnicanal(c.telefono) === telPed) return true;
    return false;
  });
}

export function emparejarComprasConConversacion(
  conversacion: Pick<
    ConversacionOmnicanal,
    "remitenteCorreo" | "remitenteTelefono" | "remitenteNombre"
  >,
  pedidos: PedidoTiendaRegistrado[]
): PedidoTiendaRegistrado[] {
  const correoConv = (conversacion.remitenteCorreo || "").trim().toLowerCase();
  const telConv = normalizarTelefonoOmnicanal(conversacion.remitenteTelefono);

  return pedidos.filter((p) => {
    const correoPed = (p.compradorCorreo || "").trim().toLowerCase();
    const telPed = normalizarTelefonoOmnicanal(p.compradorTelefono);
    if (correoConv && correoPed && correoConv === correoPed) return true;
    if (telConv.length >= 9 && telPed.length >= 9 && telConv === telPed) return true;
    return false;
  });
}

export function nombreCanalRealtimeOmnicanal(negocio: string): string {
  return `eco-omnicanal-live-${(negocio || "tinkay").trim().toLowerCase()}`;
}

export function nombreCanalRealtimeOmnicanalPrivado(negocio: string): string {
  return `eco-omnicanal-privado-${(negocio || "tinkay").trim().toLowerCase()}`;
}

export function nombreCanalRealtimeChatEquipo(negocio: string): string {
  return `eco-chat-equipo-${(negocio || "tinkay").trim().toLowerCase()}`;
}

export interface EventoBroadcastChatWeb {
  eventoId: string;
  claveHilo: string;
  conversacionId?: string | null;
  canal?: CanalOmnicanal;
  fase:
    | "ENTRADA_CLIENTE"
    | "RESPUESTA_ARIA"
    | "EVENTO_ORDEN"
    | "INTERVENCION_HUMANA"
    | "NOTA_INTERNA"
    | "MENSAJE_ELIMINADO_CLIENTE";
  contenido: string;
  mensajeEliminadoId?: string | null;
  eliminadoEn?: string | null;
  sinOriginal?: boolean;
  imagenUrl?: string | null;
  imagenesUrls?: string[];
  audioUrl?: string | null;
  audioMime?: string | null;
  documentoUrl?: string | null;
  documentoNombre?: string | null;
  autorNombre?: string | null;
  remitenteNombre?: string | null;
  remitenteCorreo?: string | null;
  remitenteTelefono?: string | null;
  estadoAtencion?: EstadoAtencionOmnicanal;
  visibilidad?: "EQUIPO_VENTAS" | "SOLO_ADMIN" | "SOLO_TITULAR";
  titularPrivadoId?: string | null;
  lineaWhatsappId?: string | null;
  lineaWhatsappNombre?: string | null;
  lineaWhatsappCodigo?: string | null;
  lineaWhatsappColor?: string | null;
  datosVentaParcial?: Partial<DatosVentaConversacion>;
  /** El mensaje es de un cliente VIP (crédito o etiqueta "Cliente VIP"): aviso destacado. */
  esClienteVip?: boolean;
  respuestaA?: {
    wamid?: string | null;
    texto?: string | null;
    imagen_url?: string | null;
    autor?: string | null;
  } | null;
  creadoEn: string;
}

export interface EventoBroadcastIntervencionAsesor {
  eventoId: string;
  claveHilo: string;
  conversacionId: string;
  estadoAtencion: EstadoAtencionOmnicanal;
  asesoraAsignadaId?: string | null;
  asesoraNombre?: string | null;
  esNotaInterna?: boolean;
  mensaje?: MensajeOmnicanal | null;
  eliminada?: boolean;
  visibilidad?: "EQUIPO_VENTAS" | "SOLO_ADMIN" | "SOLO_TITULAR";
  titularPrivadoId?: string | null;
}

export interface EventoBroadcastEstadoPedido {
  eventoId: string;
  negocio: string;
  pedidoId?: string | null;
  codigoOrden: string;
  nuevoEstado: string;
  etiquetaEstado: string;
  titulo: string;
  cuerpo: string;
  clienteUsuarioId?: string | null;
  repartidorAsignadoId?: string | null;
  notificacionesPorUsuario?: Record<
    string,
    {
      notId: string;
      rol: string;
      url: string;
    }
  >;
  emitidoEn: string;
}

export function resolverUrlDirectaPedidoPorRol(
  rolRaw: string,
  codigoOrden: string,
  notId?: string | null
): string {
  const rol = String(rolRaw || "CLIENTE").trim().toUpperCase();
  const params = new URLSearchParams();
  if (codigoOrden) params.set("pedido", codigoOrden);
  if (notId) params.set("not_id", notId);

  if (
    [
      "SUPERADMIN",
      "ADMINISTRADOR",
      "ADMIN",
      "OPERADOR",
      "AUXILIAR",
      "VENTAS",
      "VENDEDOR",
      "ASESOR",
    ].includes(rol)
  ) {
    return `/panel/pedidos?${params.toString()}`;
  }
  if (["TALLER", "FLORISTA"].includes(rol)) {
    return `/panel/taller?${params.toString()}`;
  }
  if (["DELIVERY", "REPARTIDOR", "DELIVERY_EXTERNO", "SUBCONTRATADO"].includes(rol)) {
    return `/panel/entregas?${params.toString()}`;
  }

  const paramsCli = new URLSearchParams({ vista: "pedidos" });
  if (codigoOrden) paramsCli.set("pedido", codigoOrden);
  if (notId) paramsCli.set("not_id", notId);
  return `/panel?${paramsCli.toString()}`;
}

export interface MiembroChatEquipo {
  usuarioId: string;
  nombre: string;
  correo: string;
  avatarUrl?: string | null;
  rol: string;
  handle: string;
}

export interface CitaRespuestaChatEquipo {
  id: string;
  autorNombre: string;
  extracto: string;
  imagenUrl?: string | null;
}

export interface ContextoReenvioChatEquipo {
  conversacionId?: string | null;
  mensajeId?: string | null;
  canal?: string;
  clienteNombre: string;
  clienteTelefono?: string | null;
  autorOriginal?: string | null;
  textoOriginal?: string | null;
  imagenUrl?: string | null;
}

export function construirHrefRetornoChatCliente(
  ctx: ContextoReenvioChatEquipo,
  rutaBase = "/panel/conversaciones"
): string {
  const params = new URLSearchParams();
  if (ctx.conversacionId) params.set("chat", ctx.conversacionId);
  if (ctx.mensajeId) params.set("msg", ctx.mensajeId);
  if (ctx.clienteTelefono) params.set("tel", ctx.clienteTelefono);
  if (ctx.clienteNombre) params.set("cliente", ctx.clienteNombre);
  if (ctx.textoOriginal) params.set("cita", ctx.textoOriginal.slice(0, 80));
  const qs = params.toString();
  return qs ? `${rutaBase}?${qs}` : rutaBase;
}

export function resolverConversacionPorContextoReenvio(
  conversaciones: ConversacionOmnicanal[],
  ctx: Pick<ContextoReenvioChatEquipo, "conversacionId" | "clienteTelefono" | "clienteNombre">
): ConversacionOmnicanal | null {
  if (ctx.conversacionId) {
    const exacta = conversaciones.find((c) => c.id === ctx.conversacionId);
    if (exacta) return exacta;
  }
  const telNorm = normalizarTelefonoOmnicanal(ctx.clienteTelefono);
  if (telNorm.length >= 9) {
    const porTel = conversaciones.find(
      (c) => normalizarTelefonoOmnicanal(c.remitenteTelefono) === telNorm
    );
    if (porTel) return porTel;
  }
  const nom = (ctx.clienteNombre || "").trim().toLowerCase();
  if (nom) {
    const porNom = conversaciones.find(
      (c) => (c.remitenteNombre || "").trim().toLowerCase() === nom
    );
    if (porNom) return porNom;
  }
  return null;
}

export interface MensajeChatEquipo {
  id: string;
  autorUsuarioId?: string | null;
  autorNombre: string;
  contenido: string;
  tipoContenido: string;
  detalle?: Record<string, unknown>;
  creadoEn: string;
}

export interface ConversacionWhatsappResumen {
  id: string;
  nombre: string;
  telefono?: string | null;
  ultimoMensajeEn: string;
}

export interface EventoBroadcastChatEquipo {
  eventoId: string;
  sala: string;
  mensaje: MensajeChatEquipo;
  mencionadosUsuariosIds?: string[];
  handlesMencionados?: string[];
}

export function calcularMetricasOmnicanal(
  conversaciones: ConversacionOmnicanal[],
  pedidos: Array<PedidoTiendaRegistrado & { esUsuarioRegistrado?: boolean }>,
  contactos: ContactoUnificadoOmnicanal[]
): MetricasOmnicanal {
  const abiertas = conversaciones.filter((c) => c.estadoAtencion !== "CERRADO");
  const totalRespuestasAria = conversaciones.reduce(
    (acc, c) => acc + (Number(c.mensajesIaConteo) || 0),
    0
  );
  const totalIntervencionesHumanas = conversaciones.reduce(
    (acc, c) => acc + (Number(c.mensajesHumanoConteo) || 0),
    0
  );
  const conInteraccion = conversaciones.filter(
    (c) => (c.mensajesIaConteo || 0) > 0 || (c.mensajesHumanoConteo || 0) > 0
  );
  const resueltasSoloIa = conInteraccion.filter(
    (c) => (c.mensajesIaConteo || 0) > 0 && (c.mensajesHumanoConteo || 0) === 0
  );

  const porcentajeResolucionIa =
    conInteraccion.length > 0
      ? Math.round((resueltasSoloIa.length / conInteraccion.length) * 100)
      : 100;

  const comprasUsuariosRegistrados = pedidos.filter((p) => Boolean(p.esUsuarioRegistrado)).length;
  const comprasInvitadosNoRegistrados = pedidos.length - comprasUsuariosRegistrados;
  const montoTotalVentasUsd =
    Math.round(
      pedidos
        .filter((p) => p.estado !== "CANCELADO" && p.estado !== "NO_ACEPTADA")
        .reduce((acc, p) => acc + (Number(p.total) || 0), 0) * 100
    ) / 100;

  const totalUsuariosRegistradosWeb = contactos.filter(
    (c) => c.tipoCuenta === "USUARIO_REGISTRADO"
  ).length;

  return {
    totalConversaciones: conversaciones.length,
    conversacionesAbiertas: abiertas.length,
    sinAsignar: abiertas.filter((c) => !c.asesoraAsignadaId).length,
    escaladasHumano: abiertas.filter((c) => c.estadoAtencion === "ESCALADO_HUMANO").length,
    atendidasPorIa: abiertas.filter((c) => c.estadoAtencion === "BOT_ACTIVO").length,
    enAtencionHumana: abiertas.filter((c) => c.estadoAtencion === "EN_ATENCION_ASESORA").length,
    conRecordatorio: conversaciones.filter((c) => Boolean(c.recordatorioEn)).length,
    totalRespuestasAria,
    totalIntervencionesHumanas,
    porcentajeResolucionIa,
    totalComprasWeb: pedidos.length,
    comprasUsuariosRegistrados,
    comprasInvitadosNoRegistrados,
    montoTotalVentasUsd,
    totalUsuariosRegistradosWeb,
  };
}

export type SegmentoMensajeMultimedia =
  | { tipo: "texto"; texto: string }
  | { tipo: "imagen"; alt: string; url: string }
  | {
      tipo: "audio";
      url: string;
      mime?: string | null;
      transcripcion?: string | null;
    }
  | {
      tipo: "documento";
      url: string;
      nombre: string;
    };

interface TokenMarkdownEscaneado {
  inicio: number;
  fin: number;
  esImagen: boolean;
  alt: string;
  url: string;
  truncadoSinCerrar?: boolean;
}

const REGEX_EXT_IMAGEN = /\.(?:jpg|jpeg|png|webp|gif|heic)(?:\?.*)?$/i;
const REGEX_EXT_NO_IMAGEN =
  /\.(?:ogg|oga|opus|mp3|m4a|wav|webm|pdf|doc|docx|xls|xlsx|csv|txt)(?:\?.*)?$/i;
const REGEX_RUTA_MEDIA_CONOCIDA =
  /\/omnicanal-media\/|\/whatsapp_business\/attachments|lookaside\.fbsbx\.com|mmg\.whatsapp\.net|\/v2\/whatsapp\/media|\/storage\/v1\/object\/(?:public|sign)\//i;
const REGEX_QUERY_MEDIA_FIRMADA = /[?&](?:token|jwt|sig|signature)=eyJ[a-zA-Z0-9_-]{12,}/;
const REGEX_ALT_DESCRIPTIVO_IMAGEN =
  /\b(?:foto|fotograf[ií]a|imagen|captura|sticker|adjunt[ao]|comprobante)\b/i;

export function esUrlMultimediaChat(
  url: string,
  alt?: string | null,
  urlsDetalle?: Set<string>
): boolean {
  const limpia = url.trim();
  if (!/^https?:\/\//i.test(limpia)) return false;
  if (REGEX_EXT_NO_IMAGEN.test(limpia)) return false;
  if (urlsDetalle?.has(limpia)) return true;
  if (REGEX_EXT_IMAGEN.test(limpia)) return true;
  if (REGEX_RUTA_MEDIA_CONOCIDA.test(limpia)) return true;
  if (REGEX_QUERY_MEDIA_FIRMADA.test(limpia)) return true;
  if (alt && REGEX_ALT_DESCRIPTIVO_IMAGEN.test(alt)) return true;
  return false;
}

/**
 * Separa puntuación de cierre pegada al final de una URL en texto libre (`(https://...token=abc)` -> sufijo `)`)
 * y genera una etiqueta compacta legible para pantallas móviles cuando la URL es extensa.
 */
export function formatearEtiquetaEnlaceVisible(
  urlCruda: string,
  maxCaracteres = 48
): {
  href: string;
  etiqueta: string;
  sufijo: string;
} {
  let href = urlCruda;
  let sufijo = "";

  while (href.length > 10) {
    const ultimo = href[href.length - 1]!;
    if (ultimo === "." || ultimo === "," || ultimo === ";" || ultimo === ":") {
      sufijo = ultimo + sufijo;
      href = href.slice(0, -1);
      continue;
    }
    if (ultimo === ")") {
      let abiertos = 0;
      let cerrados = 0;
      for (let idx = 0; idx < href.length; idx += 1) {
        if (href[idx] === "(") abiertos += 1;
        else if (href[idx] === ")") cerrados += 1;
      }
      if (cerrados > abiertos) {
        sufijo = ")" + sufijo;
        href = href.slice(0, -1);
        continue;
      }
    }
    break;
  }

  if (href.length <= maxCaracteres) {
    return { href, etiqueta: href, sufijo };
  }

  try {
    const parsed = new URL(href);
    const host = parsed.hostname.replace(/^www\./i, "");
    const segs = parsed.pathname.split("/").filter(Boolean);
    const colaRuta = segs.length > 0 ? `/${segs[0]!.slice(0, 14)}${segs.length > 1 || segs[0]!.length > 14 ? "…" : ""}` : "/…";
    return {
      href,
      etiqueta: `🔗 ${host}${colaRuta}`,
      sufijo,
    };
  } catch {
    return {
      href,
      etiqueta: `${href.slice(0, maxCaracteres - 3)}…`,
      sufijo,
    };
  }
}

/**
 * Escáner determinista O(N) de un solo paso para etiquetas `![alt](https://...)` y `[texto](https://...)`
 * (soporta corchetes anidados en alt, paréntesis balanceados `foto_(2).jpg`, saltos cortos en alt o entre `]` y `(`,
 * URLs firmadas JWT sin extensión `.jpg` y cadenas truncadas sin riesgo alguno de ReDoS).
 */
function escanearEnlacesMarkdownLineal(
  texto: string,
  urlsDetalle?: Set<string>
): TokenMarkdownEscaneado[] {
  const tokens: TokenMarkdownEscaneado[] = [];
  const n = texto.length;
  let i = 0;

  while (i < n) {
    const inicioToken = i;
    let esImg = false;

    if (texto[i] === "!") {
      let j = i + 1;
      while (j < n && (texto[j] === " " || texto[j] === "\t" || texto[j] === "\r" || texto[j] === "\n")) {
        j += 1;
      }
      if (j < n && texto[j] === "[") {
        esImg = true;
        i = j;
      } else {
        i += 1;
        continue;
      }
    } else if (texto[i] !== "[") {
      i += 1;
      continue;
    }

    // Buscar `]` respetando posibles corchetes internos en alt (ej. `![Foto [WhatsApp]](https://...)`)
    let cierreCorchete = -1;
    let nivelCorchetes = 0;
    const limiteAlt = Math.min(n, i + 260);
    for (let c = i + 1; c < limiteAlt; c += 1) {
      const ch = texto[c];
      if (ch === "[") {
        nivelCorchetes += 1;
      } else if (ch === "]") {
        if (nivelCorchetes > 0) {
          nivelCorchetes -= 1;
        } else {
          cierreCorchete = c;
          break;
        }
      }
    }

    if (cierreCorchete === -1) {
      i += 1;
      continue;
    }

    const altCrudo = texto.slice(i + 1, cierreCorchete);
    // Permitir a lo sumo un salto accidental en etiquetas cortas (ej. wrap automático de móvil/webhook)
    if ((altCrudo.match(/\n/g)?.length ?? 0) > 2) {
      i += 1;
      continue;
    }
    const alt = altCrudo.replace(/\s+/g, " ").trim();

    let p = cierreCorchete + 1;
    while (p < n && (texto[p] === " " || texto[p] === "\t" || texto[p] === "\r" || texto[p] === "\n")) {
      p += 1;
    }
    if (p >= n || texto[p] !== "(") {
      i = cierreCorchete + 1;
      continue;
    }

    let q = p + 1;
    while (q < n && (texto[q] === " " || texto[q] === "\t" || texto[q] === "\r" || texto[q] === "\n")) {
      q += 1;
    }

    const prefijoHttp = texto.slice(q, q + 8).toLowerCase();
    if (!prefijoHttp.startsWith("https://") && !prefijoHttp.startsWith("http://")) {
      i = p + 1;
      continue;
    }

    let k = q;
    let nivelParentesis = 0;
    let finParentesis = -1;

    while (k < n) {
      const ch = texto[k];
      if (ch === "\r" || ch === "\n") {
        break;
      }
      if (ch === "(") {
        nivelParentesis += 1;
      } else if (ch === ")") {
        if (nivelParentesis > 0) {
          nivelParentesis -= 1;
        } else {
          finParentesis = k;
          break;
        }
      }
      k += 1;
    }

    if (finParentesis === -1) {
      if (esImg && k === n) {
        tokens.push({
          inicio: inicioToken,
          fin: n,
          esImagen: true,
          alt,
          url: "",
          truncadoSinCerrar: true,
        });
        break;
      }
      i = q + 7;
      continue;
    }

    const urlCruda = texto.slice(q, finParentesis).trim();
    const urlNormalizada = urlCruda.replace(/\s+/g, "%20");
    const esUrlDeImagen = esImg || esUrlMultimediaChat(urlNormalizada, alt, urlsDetalle);

    tokens.push({
      inicio: inicioToken,
      fin: finParentesis + 1,
      esImagen: esUrlDeImagen,
      alt,
      url: urlNormalizada,
    });

    i = finParentesis + 1;
  }

  return tokens;
}

/**
 * Extrae bloques ordenados de texto e imágenes desde mensajes con formato Markdown
 * (`![Abanico Canasta XL](https://.../abanico.jpg)`, enlaces firmados JWT de WhatsApp/YCloud/Supabase,
 * URLs con paréntesis `foto_(2).jpg`, enlaces directos y metadatos `detalle.imagen_url` / `detalle.imagenes_urls`)
 * evitando duplicar URLs firmadas como texto crudo sobre la tarjeta de imagen.
 */
export function extraerSegmentosMultimediaMensaje(
  contenido: string,
  detalle?: Record<string, unknown> | null
): SegmentoMensajeMultimedia[] {
  let textoBase = String(contenido || "");
  const urlsVistas = new Set<string>();
  const urlsDetalle = new Set<string>();
  const normalizarUrlImg = (u: string): string => u.trim().replace(/\s+/g, "%20");

  if (detalle && typeof detalle === "object") {
    if (typeof detalle.imagen_url === "string" && /^https?:\/\//i.test(detalle.imagen_url.trim())) {
      urlsDetalle.add(normalizarUrlImg(detalle.imagen_url));
    }
    if (Array.isArray(detalle.imagenes_urls)) {
      for (const item of detalle.imagenes_urls) {
        if (typeof item === "string" && /^https?:\/\//i.test(item.trim())) {
          urlsDetalle.add(normalizarUrlImg(item));
        }
      }
    }
  }

  // Normalizar variantes previas de adjuntos ("📷 Imagen adjunta...: https://...")
  textoBase = textoBase.replace(
    /📷\s*(?:Imagen|Foto|Fotograf[ií]a)([^:\n]{0,45}):\s*(https?:\/\/[^\s<>"]+)/gi,
    (_m, etiquetaExtra: string, url: string) => {
      const { href, sufijo } = formatearEtiquetaEnlaceVisible(url);
      const altBase = /cliente/i.test(etiquetaExtra)
        ? "Foto enviada por el cliente"
        : "Foto enviada";
      return `![${altBase}](${normalizarUrlImg(href)})${sufijo}`;
    }
  );

  const tokens = escanearEnlacesMarkdownLineal(textoBase, urlsDetalle);
  const segmentosPreliminares: SegmentoMensajeMultimedia[] = [];
  let cursor = 0;

  const limpiarNegritasYSaltos = (raw: string): string =>
    raw
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

  let acumuladorTexto = "";

  for (const tk of tokens) {
    if (tk.inicio > cursor) {
      acumuladorTexto += textoBase.slice(cursor, tk.inicio);
    }

    if (tk.truncadoSinCerrar) {
      if (tk.alt) {
        acumuladorTexto += `📷 ${tk.alt}`;
      }
    } else if (tk.esImagen && tk.url) {
      const bloquePrevio = limpiarNegritasYSaltos(acumuladorTexto);
      if (bloquePrevio) {
        segmentosPreliminares.push({ tipo: "texto", texto: bloquePrevio });
      }
      acumuladorTexto = "";
      if (!urlsVistas.has(tk.url)) {
        urlsVistas.add(tk.url);
        segmentosPreliminares.push({ tipo: "imagen", alt: tk.alt, url: tk.url });
      }
    } else {
      acumuladorTexto += tk.alt ? `${tk.alt}: ${tk.url}` : tk.url;
    }

    cursor = tk.fin;
  }

  if (cursor < textoBase.length) {
    acumuladorTexto += textoBase.slice(cursor);
  }
  const colaTexto = limpiarNegritasYSaltos(acumuladorTexto);
  if (colaTexto) {
    segmentosPreliminares.push({ tipo: "texto", texto: colaTexto });
  }

  // Detectar URLs multimedia sueltas en texto (con extensión o firmadas JWT / presentes en `detalle.imagen_url`)
  const segmentos: SegmentoMensajeMultimedia[] = [];
  const regexUrlCandidata = /(\(?https?:\/\/[^\s<>"]+)/gi;

  for (const seg of segmentosPreliminares) {
    if (seg.tipo !== "texto") {
      segmentos.push(seg);
      continue;
    }

    let bufferTexto = "";
    let ultimoFin = 0;
    const txt = seg.texto;
    regexUrlCandidata.lastIndex = 0;
    let match: RegExpExecArray | null = regexUrlCandidata.exec(txt);

    while (match !== null) {
      const inicioMatch = match.index;
      const bruto = match[0]!;
      const tieneParenInicial = bruto.startsWith("(");
      const sinParenInicial = tieneParenInicial ? bruto.slice(1) : bruto;
      const { href, sufijo } = formatearEtiquetaEnlaceVisible(sinParenInicial);
      const limpia = normalizarUrlImg(href);

      if (esUrlMultimediaChat(limpia, null, urlsDetalle)) {
        bufferTexto += txt.slice(ultimoFin, inicioMatch);
        // Si estaba envuelta como `(https://...token=eyJ...)`, consumir también el `)` de cierre
        const sufijoRestante =
          tieneParenInicial && sufijo.startsWith(")") ? sufijo.slice(1) : sufijo;
        const previoLimpio = bufferTexto
          .replace(/!\s*\[[^\]]*\]\s*$/g, "")
          .trim();
        if (previoLimpio) {
          segmentos.push({ tipo: "texto", texto: previoLimpio });
        }
        bufferTexto = sufijoRestante;
        if (!urlsVistas.has(limpia)) {
          urlsVistas.add(limpia);
          segmentos.push({ tipo: "imagen", alt: "", url: limpia });
        }
        ultimoFin = inicioMatch + bruto.length;
      }

      match = regexUrlCandidata.exec(txt);
    }

    if (ultimoFin < txt.length) {
      bufferTexto += txt.slice(ultimoFin);
    }
    const restoLimpio = bufferTexto.trim();
    if (restoLimpio) {
      segmentos.push({ tipo: "texto", texto: restoLimpio });
    }
  }

  // Anexar imágenes de `detalle.imagen_url` o `detalle.imagenes_urls` si no estaban ya en el texto
  for (const urlDet of urlsDetalle) {
    if (!urlsVistas.has(urlDet)) {
      urlsVistas.add(urlDet);
      segmentos.push({ tipo: "imagen", alt: "", url: urlDet });
    }
  }

  // Anexar audio (nota de voz) o documento si vienen en `detalle`
  if (detalle && typeof detalle === "object") {
    const audioUrl =
      typeof detalle.audio_url === "string" && /^https?:\/\//i.test(detalle.audio_url.trim())
        ? normalizarUrlImg(detalle.audio_url)
        : null;
    if (audioUrl) {
      segmentos.push({
        tipo: "audio",
        url: audioUrl,
        mime: typeof detalle.audio_mime === "string" ? detalle.audio_mime : null,
        transcripcion:
          typeof detalle.transcripcion === "string" && detalle.transcripcion.trim()
            ? detalle.transcripcion.trim()
            : null,
      });
    }

    const docUrl =
      typeof detalle.documento_url === "string" &&
      /^https?:\/\//i.test(detalle.documento_url.trim())
        ? normalizarUrlImg(detalle.documento_url)
        : null;
    if (docUrl) {
      segmentos.push({
        tipo: "documento",
        url: docUrl,
        nombre:
          typeof detalle.documento_nombre === "string" && detalle.documento_nombre.trim()
            ? detalle.documento_nombre.trim()
            : "Documento adjunto",
      });
    }
  }

  return segmentos;
}

export interface EntradaCompartirProductoCatalogo {
  negocio: string;
  nombreProducto: string;
  slugProducto: string;
  nombreVariante?: string | null;
  skuVariante?: string | null;
  precioUsd?: number | null;
  imagenUrl?: string | null;
  albumFotosUrl?: string | null;
  baseUrlTienda?: string;
  incluirFotoPrincipal?: boolean;
  incluirLinkWeb?: boolean;
  incluirLinkAlbum?: boolean;
  notaPersonalizada?: string;
  wref?: string | null;
}

export interface SalidaCompartirProductoCatalogo {
  imagenPrincipalUrl: string | null;
  urlWebProducto: string;
  urlAlbumProducto: string | null;
  textoMensaje: string;
  cuerpoConMarkdown: string;
}

const BASE_TIENDA_OMNICANAL: Record<string, string> = {
  tinkay: "https://tinkay-web.vercel.app",
  margaritas: "https://margaritas-web.vercel.app",
  tranqi: "https://tranqi-web.vercel.app",
  fastfix: "https://fastfix-web.vercel.app",
};

/**
 * Construye el mensaje comercial listo para enviar a WhatsApp o Chat Web desde un producto
 * del catálogo unificado: Foto principal + Link para revisar en la web + Link del álbum del producto.
 */
export function construirMensajeProductoCatalogoOmnicanal(
  entrada: EntradaCompartirProductoCatalogo
): SalidaCompartirProductoCatalogo {
  const neg = (entrada.negocio || "tinkay").trim().toLowerCase();
  const baseTienda = (
    entrada.baseUrlTienda?.trim() ||
    BASE_TIENDA_OMNICANAL[neg] ||
    BASE_TIENDA_OMNICANAL.tinkay!
  ).replace(/\/+$/, "");

  const slugLimpio = String(entrada.slugProducto || "")
    .trim()
    .replace(/^\/+|\/+$/g, "");
  const sku = entrada.skuVariante?.trim() || "";
  const urlWebSinRef = slugLimpio
    ? `${baseTienda}/producto/${encodeURIComponent(slugLimpio)}${
        sku ? `?variante=${encodeURIComponent(sku)}` : ""
      }`
    : `${baseTienda}/#catalogo`;
  const urlWebProducto = entrada.wref
    ? anexarParametroRefUrl(urlWebSinRef, "wref", entrada.wref)
    : urlWebSinRef;

  let imgAbsoluta: string | null = null;
  const imgCruda = entrada.imagenUrl?.trim() || "";
  if (imgCruda) {
    if (/^https?:\/\//i.test(imgCruda)) {
      imgAbsoluta = imgCruda;
    } else if (imgCruda.startsWith("/")) {
      imgAbsoluta = `${baseTienda}${imgCruda}`;
    }
  }

  const urlAlbumProducto =
    entrada.albumFotosUrl && /^https?:\/\//i.test(entrada.albumFotosUrl.trim())
      ? entrada.albumFotosUrl.trim()
      : null;

  const incluirFoto = entrada.incluirFotoPrincipal !== false && Boolean(imgAbsoluta);
  const incluirWeb = entrada.incluirLinkWeb !== false;
  const incluirAlbum = entrada.incluirLinkAlbum !== false && Boolean(urlAlbumProducto);

  const lineas: string[] = [];
  if (entrada.notaPersonalizada?.trim()) {
    lineas.push(entrada.notaPersonalizada.trim());
    lineas.push("");
  }

  const tituloCompleto = entrada.nombreVariante?.trim()
    ? `${entrada.nombreProducto.trim()} (${entrada.nombreVariante.trim()})`
    : entrada.nombreProducto.trim();

  const precioTxt =
    entrada.precioUsd != null && Number(entrada.precioUsd) > 0
      ? ` — $${Number(entrada.precioUsd).toFixed(2)} USD`
      : "";

  lineas.push(`🌸 *${tituloCompleto}*${precioTxt}`);

  if (incluirWeb) {
    lineas.push(`🌐 Revisar en la web: ${urlWebProducto}`);
  }
  if (incluirAlbum && urlAlbumProducto) {
    lineas.push(`📸 Álbum del producto: ${urlAlbumProducto}`);
  }

  const textoMensaje = lineas.join("\n").trim();
  const imagenPrincipalUrl = incluirFoto ? imgAbsoluta : null;
  const cuerpoConMarkdown = imagenPrincipalUrl
    ? `${textoMensaje}\n\n![${tituloCompleto}](${imagenPrincipalUrl})`
    : textoMensaje;

  return {
    imagenPrincipalUrl,
    urlWebProducto,
    urlAlbumProducto,
    textoMensaje,
    cuerpoConMarkdown,
  };
}

export function extraerTodasLasImagenesMensaje(mensaje: {
  contenido?: string | null;
  detalle?: Record<string, unknown> | null;
}): Array<{ tipo: "imagen"; alt: string; url: string }> {
  return extraerSegmentosMultimediaMensaje(mensaje.contenido || "", mensaje.detalle).filter(
    (s): s is { tipo: "imagen"; alt: string; url: string } => s.tipo === "imagen"
  );
}

export function normalizarHandleMencion(texto?: string | null): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
}

/**
 * Convierte sintaxis Markdown cruda (`![Título](https://...)`) en una vista previa limpia
 * de una sola línea para la lista izquierda de conversaciones en tiempo O(N) lineal.
 */
export function limpiarVistaPreviaMensajeOmnicanal(texto?: string | null): string {
  if (!texto) return "Conversación iniciada";
  texto = texto.replace(/\[\s*LISTA\s*:\s*([^|\]]+)[^\]]*\]/gi, (_m, boton: string) => `📅 ${String(boton).trim()}`);
  if (/^mensaje\s*\(\s*unsupported\s*\)$/i.test(texto.trim())) {
    return "⚠️ Aviso no compatible (ver en celular)";
  }
  if (/^mensaje\s*\(\s*sticker\s*\)$/i.test(texto.trim())) {
    return "🏷️ Sticker";
  }
  const tokens = escanearEnlacesMarkdownLineal(texto);
  let reconstruido = "";
  let cursor = 0;

  for (const tk of tokens) {
    if (tk.inicio > cursor) {
      reconstruido += texto.slice(cursor, tk.inicio);
    }
    if (tk.esImagen) {
      if (/^sticker$/i.test((tk.alt || "").trim())) {
        reconstruido += " 🏷️ Sticker ";
      } else {
        reconstruido += tk.alt ? ` 📷 ${tk.alt} ` : " 📷 Foto ";
      }
    } else {
      reconstruido += tk.alt || tk.url;
    }
    cursor = tk.fin;
  }
  if (cursor < texto.length) {
    reconstruido += texto.slice(cursor);
  }

  const limpio = reconstruido
    .replace(
      /https?:\/\/[^\s<>")]+\.(?:jpg|jpeg|png|webp|gif|heic)(?:\?[^\s<>")]*)?/gi,
      "📷 Foto"
    )
    .replace(
      /\(?https?:\/\/[^\s<>")]*(?:[?&](?:token|jwt|sig|signature)=eyJ[^\s<>")]*|\/whatsapp_business\/attachments[^\s<>")]*|\/v2\/whatsapp\/media[^\s<>")]*)\)?/gi,
      "📷 Foto"
    )
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return limpio || "📷 Imagen";
}

function hashFnv1aBase36Corto(semilla: string, longitud = 6): string {
  const txt = String(semilla || "eco").trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const combinado = `${h1.toString(36)}${h2.toString(36)}`
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return (combinado + "8K4P2M").slice(0, longitud);
}

/**
 * Genera un código corto determinístico (`TNK-XXXXXX`) para correlacionar la sesión Web de un
 * visitante cuando salta a escribirnos por WhatsApp (`Web → WhatsApp`).
 */
export function generarCodigoRefVisitanteWeb(semillaId: string, negocio = "tinkay"): string {
  const neg = (negocio || "tinkay").trim().toLowerCase();
  const pref =
    neg.startsWith("mrg") || neg.includes("margarita")
      ? "MRG"
      : neg.startsWith("ffh") || neg.includes("fastfix")
        ? "FFH"
        : neg.startsWith("trq") || neg.includes("tranq")
          ? "TRQ"
          : "TNK";
  return `${pref}-${hashFnv1aBase36Corto(semillaId, 6)}`;
}

/**
 * Genera un código corto determinístico (`WA-XXXXXX`) sin exponer datos sensibles para adjuntar
 * en los enlaces enviados por WhatsApp hacia la tienda web (`WhatsApp → Web`).
 */
export function generarCodigoRefWhatsapp(conversacionId: string): string {
  return `WA-${hashFnv1aBase36Corto(conversacionId, 6)}`;
}

/**
 * Parsea el mensaje estructurado que envía el cliente al regresar desde la Tienda Web
 * mediante el botón `Comprar [WhatsApp]`:
 *   `Hola, deseo comprar: *Corona XXL (Solo Rosas)* — $150 💐`
 *   `• Detalle: Rosas blancas · Base madera`
 *   `• Extras: Cinta condolencias ($5.00)`
 *   `📷 Foto de referencia: https://…/foto.jpg`
 *   `🔗 https://www.tinkay.net/producto/corona?variante=TIN-CORONA-XXL&ref=TNK-XXXXXX`
 * Los emojis pueden llegar dañados ("�") según el teléfono: no se dependen de ellos.
 */
export function parsearRetornoCompraWebWhatsapp(
  texto: string | null | undefined
): Partial<DatosVentaConversacion> | null {
  const raw = String(texto || "").trim();
  if (!raw) return null;

  const matchConAsteriscos = raw.match(
    /(?:hola,?\s*)?deseo\s+comprar\s*:\s*\*([^*\n]{2,160}?)\*(?:\s*[—–-]\s*\$\s*([0-9]+(?:[.,][0-9]{1,2})?)(?:\s*usd)?)?[^\p{L}\p{N}\n]*(?:\r?\n|$)/iu
  );
  const matchSinAsteriscos = !matchConAsteriscos
    ? raw.match(
        /(?:hola,?\s*)?deseo\s+comprar\s*:\s*([^\n$]{2,160}?)(?:\s*[—–-]\s*\$\s*([0-9]+(?:[.,][0-9]{1,2})?)(?:\s*usd)?)?[^\p{L}\p{N}\n]*(?:\r?\n|$)/iu
      )
    : null;
  const matchPrincipal = matchConAsteriscos ?? matchSinAsteriscos;
  if (!matchPrincipal?.[1]) return null;

  const producto = matchPrincipal[1]
    .replace(/\*/g, "")
    .replace(/[\s—–-]+$/g, "")
    .trim()
    .slice(0, 140);
  if (!producto || esTextoOperativoNoProducto(producto)) return null;

  const totalDeclarado = matchPrincipal[2]
    ? Number(matchPrincipal[2].replace(",", "."))
    : null;

  const matchDetalle = raw.match(/(?:^|\n)\s*[•\-*]\s*Detalle\s*:\s*([^\n]{2,320})/i);
  const matchExtras = raw.match(/(?:^|\n)\s*[•\-*]\s*Extras\s*:\s*([^\n]{2,240})/i);

  const matchFoto = raw.match(/(?:^|\n)[^\n]*?foto\s+de\s+referencia\s*:\s*(https?:\/\/[^\s]+)/i);
  const fotoReferenciaUrl = matchFoto?.[1]?.trim() || undefined;
  const preferenciasDetalle = matchDetalle?.[1]?.trim() || undefined;
  const extras = matchExtras?.[1]?.trim() || undefined;

  // Calcular suma de extras si vienen con precio entre paréntesis (ej. "Cinta ($5.00), Globo ($4.00)")
  let precioExtras = 0;
  if (extras) {
    const preciosExtras = [...extras.matchAll(/\(\s*\$\s*([0-9]+(?:[.,][0-9]{1,2})?)\s*\)/g)];
    for (const m of preciosExtras) {
      const val = Number(String(m[1] || "0").replace(",", "."));
      if (Number.isFinite(val) && val > 0) {
        precioExtras = Number((precioExtras + val).toFixed(2));
      }
    }
  }

  let precioProducto: number | undefined;
  if (totalDeclarado != null && Number.isFinite(totalDeclarado) && totalDeclarado > 0) {
    if (precioExtras > 0 && totalDeclarado > precioExtras) {
      precioProducto = Number((totalDeclarado - precioExtras).toFixed(2));
    } else {
      precioProducto = Number(totalDeclarado.toFixed(2));
      precioExtras = 0;
    }
  }

  return {
    producto,
    ...(precioProducto != null ? { precioProducto } : {}),
    ...(preferenciasDetalle ? { preferenciasDetalle } : {}),
    ...(fotoReferenciaUrl ? { fotoReferenciaUrl } : {}),
    ...(extras ? { extras } : {}),
    ...(precioExtras > 0 ? { precioExtras } : {}),
  };
}

/**
 * Construye una nota interna legible para mostrar en el chat en vivo cuando el cliente
 * abre el enlace del catálogo web o inspecciona un arreglo desde WhatsApp (`?wref=`).
 */
export function construirNotaVisitaWebDesdeWhatsapp(visita: {
  productoNombre?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlPagina?: string | null;
}): string {
  const prodNom = String(visita.productoNombre || "").trim();
  if (prodNom) {
    const varNom = String(visita.varianteNombre || "").trim();
    const sufVar =
      varNom && !prodNom.toLowerCase().includes(varNom.toLowerCase()) ? ` (${varNom})` : "";
    const sufPvp =
      visita.pvp != null && Number.isFinite(Number(visita.pvp))
        ? ` — $${Number(visita.pvp).toFixed(2)}`
        : "";
    return `🛍️ El cliente vio en la Tienda Web: ${prodNom}${sufVar}${sufPvp}`;
  }

  const urlRaw = String(visita.urlPagina || "").trim();
  if (urlRaw) {
    try {
      const parsed = new URL(urlRaw, "https://www.tinkay.net");
      const buscar = String(parsed.searchParams.get("buscar") || "")
        .replace(/\+/g, " ")
        .trim();
      if (buscar) {
        return `🔗 El cliente abrió el catálogo web (búsqueda: "${buscar}")`;
      }
      const matchCat = parsed.pathname.match(/\/categoria\/([^/?#]+)/i);
      if (matchCat?.[1]) {
        const cat = decodeURIComponent(matchCat[1]).replace(/[-_]+/g, " ").trim();
        if (cat) {
          return `🔗 El cliente abrió el catálogo web (categoría: ${cat})`;
        }
      }
      const matchProd = parsed.pathname.match(/\/producto\/([^/?#]+)/i);
      if (matchProd?.[1]) {
        const slug = decodeURIComponent(matchProd[1]).replace(/[-_]+/g, " ").trim();
        if (slug) {
          return `🛍️ El cliente abrió un arreglo en la Tienda Web (${slug})`;
        }
      }
    } catch {
      // Continuar con etiqueta genérica
    }
  }

  return "🔗 El cliente abrió el catálogo web";
}

/**
 * Extrae el código de correlación Web (`TNK-XXXXXX`) de un mensaje entrante de WhatsApp o URL.
 */
export function extraerCodigoRefWebDeTexto(texto?: string | null): string | null {
  if (!texto) return null;
  const porQuery = texto.match(/[?&]ref=((?:TNK|MRG|FFH|TRQ|WEB)-[A-Z0-9]{5,8})/i);
  if (porQuery?.[1]) return porQuery[1].toUpperCase();
  const directo = texto.match(/\b((?:TNK|MRG|FFH|TRQ|WEB)-[A-Z0-9]{5,8})\b/i);
  if (directo?.[1]) return directo[1].toUpperCase();
  return null;
}

/**
 * Extrae el código de correlación de WhatsApp (`WA-XXXXXX`) cuando un cliente llega a la web.
 */
export function extraerCodigoRefWhatsappDeUrl(urlOSearch?: string | null): string | null {
  if (!urlOSearch) return null;
  const porParam = urlOSearch.match(/[?&]wref=(WA-[A-Z0-9]{5,8})/i);
  if (porParam?.[1]) return porParam[1].toUpperCase();
  const directo = urlOSearch.match(/\b(WA-[A-Z0-9]{5,8})\b/i);
  if (directo?.[1]) return directo[1].toUpperCase();
  return null;
}

export function anexarParametroRefUrl(
  url: string,
  clave: string,
  valor?: string | null
): string {
  const valLimpio = (valor || "").trim();
  if (!valLimpio) return url;
  const hashIdx = url.indexOf("#");
  const baseSinHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const hashParte = hashIdx >= 0 ? url.slice(hashIdx) : "";
  const separador = baseSinHash.includes("?") ? "&" : "?";
  return `${baseSinHash}${separador}${encodeURIComponent(clave)}=${encodeURIComponent(
    valLimpio
  )}${hashParte}`;
}

/**
 * Estandariza números telefónicos de distintos formatos (`0996438873`, `996438873`,
 * `593996438873`, `+593 99 643 8873`) a formato internacional uniforme (`+593996438873`).
 */
export function formatearTelefonoEstandarOmnicanal(telefono?: string | null): string | null {
  const raw = String(telefono || "").trim();
  if (!raw) return null;
  const digitos = raw.replace(/\D+/g, "");
  if (digitos.length === 10 && digitos.startsWith("09")) {
    return `+593${digitos.slice(1)}`;
  }
  if (digitos.length === 9 && digitos.startsWith("9")) {
    return `+593${digitos}`;
  }
  if (digitos.length === 12 && digitos.startsWith("5939")) {
    return `+${digitos}`;
  }
  if (digitos.length >= 10) {
    return `+${digitos}`;
  }
  return raw;
}

export interface GrupoClienteOmnicanal {
  claveGrupo: string;
  nombreMostrado: string;
  telefonoEstandar: string | null;
  correo: string | null;
  conversacionPrincipal: ConversacionOmnicanal;
  conversaciones: ConversacionOmnicanal[];
  canalesActivos: CanalOmnicanal[];
  noLeidosTotal: number;
  calificacionEstrellas: number | null;
  notasCliente: string | null;
  etiquetasIds: string[];
}

const ORDEN_PRIORIDAD_CANAL: Record<string, number> = {
  whatsapp: 0,
  web: 1,
  instagram: 2,
  facebook: 3,
  telegram: 4,
  tiktok: 5,
};

function esNombreGenericoOmnicanal(nombre?: string | null): boolean {
  const n = String(nombre || "").trim();
  if (!n) return true;
  return /^(whatsapp\s*\+?\d*|facebook\s+\d+|instagram\s+\d+|visitante\s+web.*|cliente(\s+web|\s+whatsapp|\s+facebook|\s+instagram)?)$/i.test(
    n
  );
}

export function etiquetaCanalMensajeria(canal: CanalOmnicanal | string): string {
  switch (String(canal || "").trim().toLowerCase()) {
    case "whatsapp":
      return "WhatsApp";
    case "facebook":
      return "Facebook Messenger";
    case "instagram":
      return "Instagram Direct";
    case "telegram":
      return "Telegram";
    case "tiktok":
      return "TikTok";
    default:
      return "Chat Web";
  }
}

/**
 * Regla determinística del modo inicial Manual vs. IA ARIA individual por chat
 * (espejo exacto de `com_fn_omnicanal_procesar_webhook_meta` y `ycloud`):
 * - Si `modoManualDefecto = true`, todo chat nuevo o reabierto inicia en `EN_ATENCION_ASESORA` (Manual).
 * - Si el asesor activó IA individualmente en ese chat (`estadoPrevio = 'BOT_ACTIVO'`),
 *   el hilo conserva `BOT_ACTIVO` y permite la respuesta automática de ARIA.
 */
export function resolverEstadoAtencionMetaEntrante(entrada: {
  modoManualDefecto: boolean;
  canalHabilitado: boolean;
  pideHumano?: boolean;
  estadoPrevio?: EstadoAtencionOmnicanal | null;
}): {
  estadoAtencion: EstadoAtencionOmnicanal;
  debeInvocarAria: boolean;
} {
  const { modoManualDefecto, canalHabilitado, pideHumano = false, estadoPrevio = null } = entrada;

  let estadoAtencion: EstadoAtencionOmnicanal;
  if (!estadoPrevio) {
    if (pideHumano) {
      estadoAtencion = "ESCALADO_HUMANO";
    } else if (modoManualDefecto || !canalHabilitado) {
      estadoAtencion = "EN_ATENCION_ASESORA";
    } else {
      estadoAtencion = "BOT_ACTIVO";
    }
  } else if (estadoPrevio === "EN_ATENCION_ASESORA") {
    estadoAtencion = "EN_ATENCION_ASESORA";
  } else if (pideHumano) {
    estadoAtencion = "ESCALADO_HUMANO";
  } else if (estadoPrevio === "CERRADO") {
    estadoAtencion = modoManualDefecto || !canalHabilitado ? "EN_ATENCION_ASESORA" : "BOT_ACTIVO";
  } else {
    estadoAtencion = estadoPrevio;
  }

  return {
    estadoAtencion,
    debeInvocarAria: canalHabilitado && estadoAtencion === "BOT_ACTIVO",
  };
}

export type ModoAutoRespuestaComentariosMeta = "PALABRAS_CLAVE" | "TODOS";

export interface ReglaAutoRespuestaComentariosMeta {
  habilitado: boolean;
  modo: ModoAutoRespuestaComentariosMeta;
  soloRaiz: boolean;
  palabrasClave: string;
  urlTienda: string;
  respuestaCorta: string;
  respuestaCondolencias: string;
  respuestaEventos: string;
  enviarDm: boolean;
  plantillaDm: string;
}

export interface RegistroComentarioMetaOmnicanal {
  id: string;
  canal: "facebook" | "instagram";
  comentarioExternoId: string;
  postId?: string | null;
  autorNombre: string;
  textoComentario: string;
  reglaAplicada?: string | null;
  respuestaPublica?: string | null;
  respuestaDm?: string | null;
  estado: "RECIBIDO" | "RESPONDIDO" | "IGNORADO" | "ERROR";
  detalle?: Record<string, unknown>;
  creadoEn: string;
}

export const PALABRAS_CLAVE_COMENTARIOS_META_DEFECTO =
  "precio, precios, info, informacion, información, catalogo, catálogo, cuanto, cuánto, valor, costo, envio, envío, disponible, rosas, arreglo, arreglos, ramo, ramos, donde, dónde, ubicacion, ubicación, horario, quiero, pedir, comprar, whatsapp, necesito, corona, coronas, condolencias, velorio, boda, evento, eventos, cotizacion, cotización, direccion, dirección, ?";

export function evaluarAutoRespuestaComentarioMeta(entrada: {
  textoComentario: string;
  autorNombre?: string | null;
  esSubcomentario?: boolean;
  esCuentaPropia?: boolean;
  regla: ReglaAutoRespuestaComentariosMeta;
}): {
  debeResponder: boolean;
  motivo:
    | "CUENTA_PROPIA"
    | "DESHABILITADO"
    | "IGNORADO_SUBCOMENTARIO"
    | "SIN_PALABRA_CLAVE"
    | "CONDOLENCIAS"
    | "EVENTOS"
    | "PALABRA_CLAVE"
    | "GENERAL_TODOS";
  respuestaPublica: string | null;
  respuestaDm: string | null;
} {
  const texto = String(entrada.textoComentario || "").trim();
  if (!texto || entrada.esCuentaPropia) {
    return { debeResponder: false, motivo: "CUENTA_PROPIA", respuestaPublica: null, respuestaDm: null };
  }

  const r = entrada.regla;
  if (!r.habilitado) {
    return { debeResponder: false, motivo: "DESHABILITADO", respuestaPublica: null, respuestaDm: null };
  }
  if (r.soloRaiz && entrada.esSubcomentario) {
    return {
      debeResponder: false,
      motivo: "IGNORADO_SUBCOMENTARIO",
      respuestaPublica: null,
      respuestaDm: null,
    };
  }

  const esCondolencias =
    /(condolencia|corona|velaci[oó]n|velorio|funeral|p[eé]same|fallec|f[uú]nebre|exequi)/i.test(
      texto
    );
  const esEventos =
    /(evento|boda|matrimonio|decoraci[oó]n|proforma|corporativo|quincea[ñn])/i.test(texto);

  const textoMin = texto.toLowerCase();
  const coincide =
    esCondolencias ||
    esEventos ||
    (r.modo === "TODOS"
      ? texto.length >= 2
      : String(r.palabrasClave || "")
          .split(/[,;\n]+/)
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean)
          .some((k) => textoMin.includes(k)));

  if (!coincide) {
    return {
      debeResponder: false,
      motivo: "SIN_PALABRA_CLAVE",
      respuestaPublica: null,
      respuestaDm: null,
    };
  }

  let motivo: "CONDOLENCIAS" | "EVENTOS" | "PALABRA_CLAVE" | "GENERAL_TODOS";
  let plantilla = r.respuestaCorta;
  if (esCondolencias) {
    motivo = "CONDOLENCIAS";
    plantilla = r.respuestaCondolencias || r.respuestaCorta;
  } else if (esEventos) {
    motivo = "EVENTOS";
    plantilla = r.respuestaEventos || r.respuestaCorta;
  } else {
    motivo = r.modo === "TODOS" ? "GENERAL_TODOS" : "PALABRA_CLAVE";
  }

  const primerNombre = String(entrada.autorNombre || "")
    .replace(/^@/, "")
    .trim()
    .split(/\s+/)[0] || "";
  const url = String(r.urlTienda || "https://www.tinkay.net")
    .trim()
    .replace(/\/+$/, "");

  const interpolar = (tpl: string) =>
    tpl
      .replace(/\{\{\s*nombre\s*\}\}/gi, primerNombre)
      .replace(/\{\{\s*url_tienda\s*\}\}/gi, url)
      .replace(/¡Hola\s+!/g, "¡Hola!")
      .replace(/Hola\s+,/g, "Hola,")
      .replace(/\s{2,}/g, " ")
      .trim();

  const respuestaPublica = interpolar(plantilla);
  const plantillaDmEfectiva =
    motivo === "CONDOLENCIAS"
      ? "Hola {{nombre}}, con todo respeto te compartimos nuestros arreglos de condolencias y entregas prioritarias en Quito: {{url_tienda}}/categoria/condolencias. Si necesitas ayuda personalizada, escríbenos por aquí y te atendemos de inmediato."
      : r.plantillaDm;
  const respuestaDm = r.enviarDm && plantillaDmEfectiva?.trim() ? interpolar(plantillaDmEfectiva) : null;

  return {
    debeResponder: Boolean(respuestaPublica),
    motivo,
    respuestaPublica: respuestaPublica || null,
    respuestaDm,
  };
}

/**
 * Agrupa conversaciones que pertenecen al mismo cliente a través de distintos canales
 * (teléfono normalizado sin importar formato `09...` vs `+593...`, correo electrónico,
 * `usuarioId`, `clienteId` o puente Web <-> WhatsApp), conservando cada hilo/canal
 * diferenciado dentro del grupo para alternar entre canales sin mezclar mensajes.
 */
export function agruparConversacionesPorClienteOmnicanal(
  conversaciones: ConversacionOmnicanal[]
): GrupoClienteOmnicanal[] {
  const n = conversaciones.length;
  if (n === 0) return [];

  const padre = Array.from({ length: n }, (_, i) => i);
  const encontrar = (x: number): number => {
    let r = x;
    while (padre[r] !== r) r = padre[r]!;
    let cur = x;
    while (padre[cur] !== r) {
      const sig = padre[cur]!;
      padre[cur] = r;
      cur = sig;
    }
    return r;
  };
  const unir = (a: number, b: number) => {
    const ra = encontrar(a);
    const rb = encontrar(b);
    if (ra !== rb) padre[rb] = ra;
  };

  const indicePorClave = new Map<string, number>();
  const registrarClave = (clave: string, idx: number) => {
    const prev = indicePorClave.get(clave);
    if (prev !== undefined) {
      unir(prev, idx);
    } else {
      indicePorClave.set(clave, idx);
    }
  };

  for (let i = 0; i < n; i++) {
    const c = conversaciones[i]!;
    registrarClave(`id:${c.id}`, i);

    const telNorm = normalizarTelefonoOmnicanal(c.remitenteTelefono);
    if (telNorm.length >= 8) {
      registrarClave(`tel:${telNorm}`, i);
    }

    const correoNorm = String(c.remitenteCorreo || "").trim().toLowerCase();
    if (correoNorm && correoNorm.includes("@")) {
      registrarClave(`mail:${correoNorm}`, i);
    }

    if (c.usuarioId) {
      registrarClave(`usu:${c.usuarioId}`, i);
    }

    if (c.clienteId) {
      registrarClave(`cli:${c.clienteId}`, i);
    }

    const refWeb = String(c.puenteOmnicanal?.refWeb || "").trim().toUpperCase();
    if (refWeb) {
      registrarClave(`ref:${refWeb}`, i);
    }

    if (c.puenteOmnicanal?.conversacionWebVinculadaId) {
      registrarClave(`id:${c.puenteOmnicanal.conversacionWebVinculadaId}`, i);
    }
    if (c.puenteOmnicanal?.conversacionWhatsappVinculadaId) {
      registrarClave(`id:${c.puenteOmnicanal.conversacionWhatsappVinculadaId}`, i);
    }
  }

  const buckets = new Map<number, ConversacionOmnicanal[]>();
  for (let i = 0; i < n; i++) {
    const r = encontrar(i);
    const lista = buckets.get(r);
    if (lista) {
      lista.push(conversaciones[i]!);
    } else {
      buckets.set(r, [conversaciones[i]!]);
    }
  }

  const grupos: GrupoClienteOmnicanal[] = [];
  for (const listaRaw of buckets.values()) {
    const ordenadas = [...listaRaw].sort((a, b) => {
      const aEsc = a.estadoAtencion === "ESCALADO_HUMANO" ? 0 : 1;
      const bEsc = b.estadoAtencion === "ESCALADO_HUMANO" ? 0 : 1;
      if (aEsc !== bEsc) return aEsc - bEsc;
      return (
        new Date(b.ultimoMensajeEn || 0).getTime() - new Date(a.ultimoMensajeEn || 0).getTime()
      );
    });

    const principal = ordenadas[0]!;

    // Nombre unificado: primero nombrePersonalizado de fichaCliente, luego primer nombre no genérico
    const conFichaNombre = ordenadas
      .filter((c) => Boolean(c.fichaCliente?.nombrePersonalizado?.trim()))
      .sort((a, b) =>
        String(b.fichaCliente?.actualizadoEn || "").localeCompare(
          String(a.fichaCliente?.actualizadoEn || "")
        )
      );
    const nombreMostrado =
      conFichaNombre[0]?.fichaCliente?.nombrePersonalizado?.trim() ||
      ordenadas.find((c) => !esNombreGenericoOmnicanal(c.remitenteNombre))?.remitenteNombre?.trim() ||
      principal.remitenteNombre ||
      "Cliente";

    const telEstandar =
      ordenadas
        .map((c) => formatearTelefonoEstandarOmnicanal(c.remitenteTelefono))
        .find((t): t is string => Boolean(t)) ?? null;

    const correo =
      ordenadas
        .map((c) => String(c.remitenteCorreo || "").trim().toLowerCase())
        .find((m) => Boolean(m && m.includes("@"))) ?? null;

    const canalesSet = new Set<CanalOmnicanal>();
    let noLeidosTotal = 0;
    const etiquetasSet = new Set<string>();
    let calificacionEstrellas: number | null = null;
    let notasCliente: string | null = null;

    for (const c of ordenadas) {
      canalesSet.add(c.canal || "web");
      noLeidosTotal += Number(c.noLeidosAsesora || 0);
      for (const etqId of c.etiquetasIds ?? []) {
        etiquetasSet.add(etqId);
      }
      if (calificacionEstrellas == null && c.fichaCliente?.calificacionEstrellas != null) {
        calificacionEstrellas = c.fichaCliente.calificacionEstrellas;
      }
      if (!notasCliente && c.fichaCliente?.notasCliente?.trim()) {
        notasCliente = c.fichaCliente.notasCliente.trim();
      }
    }

    const canalesActivos = Array.from(canalesSet).sort(
      (a, b) => (ORDEN_PRIORIDAD_CANAL[a] ?? 99) - (ORDEN_PRIORIDAD_CANAL[b] ?? 99)
    );

    const telClave = normalizarTelefonoOmnicanal(telEstandar);
    const claveGrupo = telClave.length >= 8 ? `tel:${telClave}` : `cnv:${principal.id}`;

    grupos.push({
      claveGrupo,
      nombreMostrado,
      telefonoEstandar: telEstandar,
      correo,
      conversacionPrincipal: principal,
      conversaciones: ordenadas,
      canalesActivos,
      noLeidosTotal,
      calificacionEstrellas,
      notasCliente,
      etiquetasIds: Array.from(etiquetasSet),
    });
  }

  return grupos.sort((a, b) => {
    const aEsc = a.conversaciones.some((c) => c.estadoAtencion === "ESCALADO_HUMANO") ? 0 : 1;
    const bEsc = b.conversaciones.some((c) => c.estadoAtencion === "ESCALADO_HUMANO") ? 0 : 1;
    if (aEsc !== bEsc) return aEsc - bEsc;
    return (
      new Date(b.conversacionPrincipal.ultimoMensajeEn || 0).getTime() -
      new Date(a.conversacionPrincipal.ultimoMensajeEn || 0).getTime()
    );
  });
}

function normalizarTextoSinAcentos(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Filtra respuestas rápidas de forma tolerante a tildes, guiones, slash inicial y múltiples palabras
 * (p. ej. `/box corazon`, `/iess 35`, `cumpleanos`), además de categoría opcional.
 */
export function filtrarRespuestasRapidasOmnicanal<
  T extends Pick<RespuestaRapidaOmnicanal, "atajo" | "titulo" | "categoria" | "contenido">,
>(lista: readonly T[], consulta: string, categoria?: string): T[] {
  const catFiltro = (categoria || "").trim();
  const catNorm = catFiltro && catFiltro !== "TODAS" ? normalizarTextoSinAcentos(catFiltro) : "";

  const limpia = consulta.trim().replace(/^\/+/, "");
  const tokens = normalizarTextoSinAcentos(limpia)
    .split(/[\s\-_/]+/)
    .filter(Boolean);

  return lista.filter((r) => {
    if (catNorm && normalizarTextoSinAcentos(r.categoria || "") !== catNorm) {
      return false;
    }
    if (tokens.length === 0) return true;
    const base = normalizarTextoSinAcentos(
      `${r.atajo} ${r.titulo} ${r.categoria} ${r.contenido}`
    );
    return tokens.every((tk) => base.includes(tk));
  });
}

/**
 * Extrae el marcador `[BOTON_URL: Texto | https://...]` del cuerpo del mensaje
 * aplicando el límite oficial de 20 caracteres en botones interactivos de WhatsApp.
 */
export function extraerBotonUrlMensaje(texto: string): {
  textoLimpio: string;
  botonUrl: { texto: string; url: string } | null;
} {
  const raw = String(texto || "");
  const match = raw.match(/\[\s*BOTON_URL\s*:\s*([^|\]]+?)\s*\|\s*(https?:\/\/[^\]]+?)\s*\]/i);
  if (!match) {
    return { textoLimpio: raw.trim(), botonUrl: null };
  }
  const etiqueta = (match[1] || "").trim().slice(0, 20) || "Ver enlace";
  const url = (match[2] || "").trim();
  const limpio = raw
    .replace(/\[\s*BOTON_URL\s*:\s*[^|\]]+\|\s*https?:\/\/[^\]]+\]/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!/^https?:\/\//i.test(url)) {
    return { textoLimpio: limpio, botonUrl: null };
  }
  return {
    textoLimpio: limpio,
    botonUrl: { texto: etiqueta, url },
  };
}

/**
 * Identifica bots automáticos de vista previa de enlaces (WhatsApp, Meta, Telegram, curl, etc.)
 * para no inflar las métricas de clics humanos en `/r/[codigo]`.
 */
export function esUserAgentBotPreview(userAgent?: string | null): boolean {
  const ua = (userAgent || "").trim();
  if (!ua) return true;
  return /(WhatsApp|facebookexternalhit|Facebot|Twitterbot|Slackbot|TelegramBot|Discordbot|LinkedInBot|Googlebot|bingbot|Applebot|curl|wget|python-requests|Go-http-client|headless|preview|crawler|spider|\bbot\b)/i.test(
    ua
  );
}

// =============================================================================
// NORMALIZACIÓN DE FECHAS EN ESPAÑOL, FERIADOS Y GUARDAS DE CONFIRMACIÓN (ARIA)
// =============================================================================

const MESES_ES_INDICE: Record<string, number> = {
  enero: 1,
  ene: 1,
  febrero: 2,
  feb: 2,
  marzo: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  mayo: 5,
  may: 5,
  junio: 6,
  jun: 6,
  julio: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  septiembre: 9,
  setiembre: 9,
  sep: 9,
  set: 9,
  octubre: 10,
  oct: 10,
  noviembre: 11,
  nov: 11,
  diciembre: 12,
  dic: 12,
};

const MESES_ES_NOMBRE = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const DIAS_SEMANA_ES_NOMBRE = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
] as const;

const DIAS_SEMANA_ES_INDICE: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

function obtenerHoyEcuadorYmd(ahora: Date = new Date()): string {
  const ecuador = new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
  const y = ecuador.getUTCFullYear();
  const m = String(ecuador.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ecuador.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function sumarDiasFechaCalendarioIso(fechaIso: string, dias: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + dias));
  return dt.toISOString().slice(0, 10);
}

/** Diferencia en días calendario: `fechaA - fechaB` (YYYY-MM-DD). */
export function diasDiferenciaCalendario(fechaA: string, fechaB: string): number {
  const [ya, ma, da] = fechaA.split("-").map(Number);
  const [yb, mb, db] = fechaB.split("-").map(Number);
  const utcA = Date.UTC(ya || 0, (ma || 1) - 1, da || 1);
  const utcB = Date.UTC(yb || 0, (mb || 1) - 1, db || 1);
  return Math.round((utcA - utcB) / 86_400_000);
}

function esFechaCalendarioValida(anio: number, mes: number, dia: number): boolean {
  if (!Number.isInteger(anio) || !Number.isInteger(mes) || !Number.isInteger(dia)) return false;
  if (anio < 2020 || anio > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const dt = new Date(Date.UTC(anio, mes - 1, dia));
  return dt.getUTCFullYear() === anio && dt.getUTCMonth() === mes - 1 && dt.getUTCDate() === dia;
}

function construirYmd(anio: number, mes: number, dia: number): string {
  return `${String(anio).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function obtenerDiaSemanaEspanol(fechaIso: string): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  return DIAS_SEMANA_ES_NOMBRE[dt.getUTCDay()] ?? "";
}

/** Formatea `2026-12-25` → `"viernes 25 de diciembre"`. */
export function formatearFechaConDiaSemanaEspanol(fechaIso: string): string {
  const limpio = (fechaIso || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpio)) return limpio;
  const [, m, d] = limpio.split("-").map(Number);
  const diaSem = obtenerDiaSemanaEspanol(limpio);
  const mesNom = MESES_ES_NOMBRE[(m || 1) - 1] ?? "";
  return `${diaSem} ${d} de ${mesNom}`;
}

export type ResultadoNormalizarFechaEspanol =
  | {
      ok: true;
      fechaIso: string;
      diaSemana: string;
      textoHumano: string;
    }
  | {
      ok: false;
      campo: "fecha_entrega";
      motivo: "fecha_no_reconocida";
      valorRecibido: string;
    };

/**
 * Convierte fechas en español (hora America/Guayaquil) a `YYYY-MM-DD`.
 * - Fechas sin año → próxima ocurrencia (si ya pasó este año, año siguiente).
 * - Soporta: ISO (`2026-12-25`), `"25 de diciembre"`, `"25 diciembre"`, `"25/12"`,
 *   `"25-12"`, `"25/12/2026"`, `"hoy"`, `"mañana"`, `"pasado mañana"`, `"el viernes"`,
 *   `"este sábado"`.
 */
export function normalizarFechaEntregaEspanol(
  valor: string | null | undefined,
  ahora: Date = new Date()
): ResultadoNormalizarFechaEspanol {
  const raw = String(valor ?? "").trim();
  const errorRes: ResultadoNormalizarFechaEspanol = {
    ok: false,
    campo: "fecha_entrega",
    motivo: "fecha_no_reconocida",
    valorRecibido: raw,
  };
  if (!raw) return errorRes;

  const hoyIso = obtenerHoyEcuadorYmd(ahora);
  const [hoyAnio] = hoyIso.split("-").map(Number);
  const norm = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  const devolver = (fechaIso: string): ResultadoNormalizarFechaEspanol => {
    const diaSemana = obtenerDiaSemanaEspanol(fechaIso);
    return {
      ok: true,
      fechaIso,
      diaSemana,
      textoHumano: formatearFechaConDiaSemanaEspanol(fechaIso),
    };
  };

  // 1. ISO YYYY-MM-DD
  const mIso = norm.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (mIso) {
    const y = Number(mIso[1]);
    const mo = Number(mIso[2]);
    const d = Number(mIso[3]);
    if (esFechaCalendarioValida(y, mo, d)) return devolver(construirYmd(y, mo, d));
    return errorRes;
  }

  // 2. Relativas: hoy, pasado mañana, mañana
  if (/\bpasado\s+manana\b/.test(norm)) {
    return devolver(sumarDiasFechaCalendarioIso(hoyIso, 2));
  }
  if (/^(?:para\s+)?hoy(?:\s+mismo)?\b/.test(norm) || /\bpara\s+hoy\b/.test(norm)) {
    return devolver(hoyIso);
  }
  if (/^(?:para\s+)?manana\b/.test(norm) || /\bpara\s+manana\b/.test(norm)) {
    return devolver(sumarDiasFechaCalendarioIso(hoyIso, 1));
  }

  // 3. "25 de diciembre (de 2026)" | "25 diciembre"
  const mTexto = norm.match(
    /\b(\d{1,2})\s*(?:de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)(?:\s*(?:de|del)?\s*(\d{4}))?\b/
  );
  if (mTexto) {
    const dia = Number(mTexto[1]);
    const mes = MESES_ES_INDICE[mTexto[2]!] ?? 0;
    const anioExplicito = mTexto[3] ? Number(mTexto[3]) : null;
    if (anioExplicito) {
      if (esFechaCalendarioValida(anioExplicito, mes, dia)) {
        return devolver(construirYmd(anioExplicito, mes, dia));
      }
      return errorRes;
    }
    const anioBase = hoyAnio || 2026;
    if (esFechaCalendarioValida(anioBase, mes, dia)) {
      const cand = construirYmd(anioBase, mes, dia);
      if (cand >= hoyIso) return devolver(cand);
    }
    if (esFechaCalendarioValida(anioBase + 1, mes, dia)) {
      return devolver(construirYmd(anioBase + 1, mes, dia));
    }
    return errorRes;
  }

  // 4. Numéricas: "25/12/2026" | "25/12" | "25-12"
  const mNum = norm.match(/(?:^|[\s(])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?:$|[\s).,;])/);
  if (mNum) {
    const dia = Number(mNum[1]);
    const mes = Number(mNum[2]);
    let anioExplicito: number | null = null;
    if (mNum[3]) {
      const rawY = Number(mNum[3]);
      anioExplicito = rawY < 100 ? 2000 + rawY : rawY;
    }
    if (anioExplicito) {
      if (esFechaCalendarioValida(anioExplicito, mes, dia)) {
        return devolver(construirYmd(anioExplicito, mes, dia));
      }
      return errorRes;
    }
    const anioBase = hoyAnio || 2026;
    if (esFechaCalendarioValida(anioBase, mes, dia)) {
      const cand = construirYmd(anioBase, mes, dia);
      if (cand >= hoyIso) return devolver(cand);
    }
    if (esFechaCalendarioValida(anioBase + 1, mes, dia)) {
      return devolver(construirYmd(anioBase + 1, mes, dia));
    }
    return errorRes;
  }

  // 5. Días de la semana: "el viernes", "este sábado", "próximo lunes"
  const mDiaSem = norm.match(
    /\b(?:el|este|esta|proximo|proxima|para\s+el|para\s+este)?\s*(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/
  );
  if (mDiaSem?.[1]) {
    const targetDay = DIAS_SEMANA_ES_INDICE[mDiaSem[1]];
    if (targetDay !== undefined) {
      const [y, m, d] = hoyIso.split("-").map(Number);
      const dtHoy = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
      const diaHoy = dtHoy.getUTCDay();
      let delta = (targetDay - diaHoy + 7) % 7;
      if (delta === 0) delta = 7; // próxima ocurrencia
      return devolver(sumarDiasFechaCalendarioIso(hoyIso, delta));
    }
  }

  return errorRes;
}

/** Detecta si el mensaje del bot pidió una fecha exacta de reserva. */
export function esPreguntaDeFechaExactaBot(textoBot: string | null | undefined): boolean {
  const s = String(textoBot ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /para\s+que\s+fecha\s+exacta\s+desea|me\s+confirma\s+la\s+fecha|elija\s+la\s+fecha|\[\s*lista\s*:\s*elegir\s+fecha/.test(s);
}

/**
 * Ajusta un texto antes de enviarlo por WhatsApp:
 *  - Negrita de WhatsApp: `**texto**` -> `*texto*` (WhatsApp usa un solo asterisco).
 *  - Condolencias: sin emojis (tono sobrio).
 */
export function adaptarTextoWhatsappSegunTipoVenta(
  texto: string,
  tipoVenta?: TipoVentaOmnicanal | null
): string {
  let t = String(texto ?? "").replace(/\*\*([^*\n]+)\*\*/g, "*$1*");
  if (tipoVenta === "CONDOLENCIAS") {
    t = t
      .replace(/\p{Extended_Pictographic}\uFE0F?[ \t]?/gu, "")
      .replace(/[\uFE0F\u200D]/g, "")
      .replace(/ +\*(?=\s|$)/gm, "*")
      .replace(/[ \t]+$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  return t;
}

/**
 * Convierte la franja guardada ("A) 09:00 - 13:00") en texto natural ("entre 9:00 am y 1:00 pm").
 */
export function franjaHoraEnTextoNatural(franja: string | null | undefined): string | null {
  const letra = String(franja ?? "").trim().charAt(0).toUpperCase();
  if (letra === "A") return "entre 9:00 am y 1:00 pm";
  if (letra === "B") return "entre 1:00 pm y 5:00 pm";
  if (letra === "C") return "entre 5:00 pm y 8:00 pm";
  return null;
}

/**
 * Detecta si un mensaje del cliente describe una dirección o un lugar (funeraria, avenida,
 * calle, enlace de mapa). Evita leer como fecha nombres de calles como "Av. 12 de Octubre"
 * o "Casa Girón 12 de octubre".
 */
export function pareceDireccionOUbicacionCliente(texto: string | null | undefined): boolean {
  const s = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!s.trim()) return false;
  return /(https?:\/\/|maps\.|waze|goo\.gl|funeraria|camposanto|cementerio|velacion|velatorio|sala\s+\w|casa\s+giron|monteolivo|memorial|vidanova|los\s+lirios|exequiales|\bsfn\b|\bav\b\.?|avenida|\bcalle\b|\bsector\b|\bbarrio\b|parroquia|urbanizacion|conjunto|edificio|\boe?\d+[-\s]\d+|\bn\d+[-\s]\d+|\bentre\s+(?:la|las|el)?\s*\w+\s+y\s+)/.test(
    s
  );
}

/**
 * Busca en los últimos mensajes del cliente (por defecto últimos 6) una fecha válida en español.
 * Ignora mensajes que describen una dirección o lugar (ver `pareceDireccionOUbicacionCliente`).
 */
export function extraerFechaDeMensajesPreviosCliente(
  mensajesCliente: string[],
  ahora: Date = new Date(),
  limite = 6
): Extract<ResultadoNormalizarFechaEspanol, { ok: true }> | null {
  const recientes = mensajesCliente.slice(-Math.max(1, limite));
  for (let i = recientes.length - 1; i >= 0; i -= 1) {
    if (pareceDireccionOUbicacionCliente(recientes[i])) continue;
    const res = normalizarFechaEntregaEspanol(recientes[i], ahora);
    if (res.ok) return res;
  }
  return null;
}

/**
 * Guarda de salida (Cambio 2): detecta si ARIA afirma haber registrado/agendado/reservado
 * una fecha cuando en realidad `fecha_entrega` NO fue guardada en este turno ni previamente.
 */
export function ariaConfirmaFechaSinGuardar(
  respuestaAria: string | null | undefined,
  fechaGuardada: string | null | undefined
): boolean {
  if (fechaGuardada && /^\d{4}-\d{2}-\d{2}$/.test(fechaGuardada.trim())) return false;
  const s = String(respuestaAria ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!s) return false;
  const afirmaGuardado = /\b(?:he\s+)?(?:registrad[oa]|anotad[oa]|agendad[oa]|reservad[oa]|queda\s+(?:agendad[oa]|reservad[oa]|registrad[oa]))\b/.test(s);
  const refiereFecha = /\b(?:fecha|reserva|entrega\s+el|para\s+el\s+\d{1,2}|\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre))\b/.test(s);
  return afirmaGuardado && refiereFecha;
}

export const MENSAJE_ESPERA_ESCALAMIENTO_HUMANO =
  "Gracias por su paciencia. Estoy revisando su pedido con mis compañeros del taller y le escribo en cuanto lo tenga confirmado 🌸";

export interface FeriadoAnticipacionRegla {
  mesDia: string; // "12-25" | "01-01"
  nombre: string;
  emoji: string;
  diasAnticipacionMin: number;
  permiteEntregaHoy: boolean;
}

export const FERIADOS_ANTICIPACION_TINKAY_DEFECTO: FeriadoAnticipacionRegla[] = [
  {
    mesDia: "12-25",
    nombre: "Navidad",
    emoji: "🎄",
    diasAnticipacionMin: 2,
    permiteEntregaHoy: false,
  },
  {
    mesDia: "01-01",
    nombre: "Año Nuevo",
    emoji: "🎆",
    diasAnticipacionMin: 2,
    permiteEntregaHoy: false,
  },
];

export type ResultadoEvaluacionFeriadoEntrega =
  | {
      ok: true;
      esFeriado: false;
      fechaIso: string;
      permiteEntregaHoy: true;
    }
  | {
      ok: true;
      esFeriado: true;
      fechaIso: string;
      nombreFeriado: string;
      permiteEntregaHoy: boolean;
      mensajeDentroPlazo: string;
    }
  | {
      ok: false;
      motivo: "feriado_sin_anticipacion";
      fechaIso: string;
      nombreFeriado: string;
      diasAnticipacionMin: number;
      fechaAlternativa: string;
      mensajeCliente: string;
    };

/**
 * Evalúa si una fecha de entrega YYYY-MM-DD cae en feriado con anticipación mínima (25/12, 01/01).
 * - Pedidos hasta el 23/12 son válidos para el 25/12 (diff >= 2 días calendario).
 * - Pedidos hasta el 30/12 son válidos para el 01/01 (diff >= 2 días calendario).
 */
export function evaluarFeriadoEntregaTinkay(
  fechaIso: string,
  hoyIso: string,
  reglas: FeriadoAnticipacionRegla[] = FERIADOS_ANTICIPACION_TINKAY_DEFECTO
): ResultadoEvaluacionFeriadoEntrega {
  const limpio = (fechaIso || "").trim();
  const mesDia = limpio.slice(5, 10);
  const regla = reglas.find((r) => r.mesDia === mesDia);
  if (!regla) {
    return { ok: true, esFeriado: false, fechaIso: limpio, permiteEntregaHoy: true };
  }

  const diff = diasDiferenciaCalendario(limpio, hoyIso);
  const [, mesNum, diaNum] = limpio.split("-").map(Number);
  const mesNom = MESES_ES_NOMBRE[(mesNum || 1) - 1] ?? "";
  const fechaCorta = `${diaNum} de ${mesNom}`;
  const fechaConDia = formatearFechaConDiaSemanaEspanol(limpio);

  if (diff < regla.diasAnticipacionMin) {
    const fechaAlt = sumarDiasFechaCalendarioIso(limpio, 1);
    const altConDia = formatearFechaConDiaSemanaEspanol(fechaAlt);
    const diaAlt = Number(fechaAlt.slice(8, 10));
    return {
      ok: false,
      motivo: "feriado_sin_anticipacion",
      fechaIso: limpio,
      nombreFeriado: regla.nombre,
      diasAnticipacionMin: regla.diasAnticipacionMin,
      fechaAlternativa: fechaAlt,
      mensajeCliente: `¡Gracias por pensar en nosotros! 🌸 Para el ${fechaCorta} solo tomamos pedidos agendados con ${regla.diasAnticipacionMin} días de anticipación, así que ya no podemos programar entregas para ese día. Podemos entregárselo el **${altConDia}**. ¿Le parece bien?\n[BOTONES: Sí, el ${diaAlt} | Otra fecha]`,
    };
  }

  return {
    ok: true,
    esFeriado: true,
    fechaIso: limpio,
    nombreFeriado: regla.nombre,
    permiteEntregaHoy: regla.permiteEntregaHoy,
    mensajeDentroPlazo: `Perfecto, entrega el *${fechaConDia}* ${regla.emoji} Por ser feriado, ese día solo hacemos entregas agendadas con anticipación. ¡Su pedido llegó a tiempo! ✅`,
  };
}

/** Detecta si un nombre/texto de producto corresponde a Entrega Inmediata (pieza física armada). */
export function esProductoDeEntregaInmediata(nombreProducto: string | null | undefined): boolean {
  const s = String(nombreProducto ?? "");
  return /\bdisponible\s+hoy\b|\bentrega\s+inmediata\b|\(1\s*[–\-a]\s*2\s*h\)/i.test(s);
}

/**
 * Cambio 10: construye el mensaje cuando el cliente reserva un producto de Entrega Inmediata
 * para una fecha futura (se elabora recién para esa fecha con el nombre limpio).
 */
export function construirMensajeInmediataOtraFecha(
  nombreProducto: string,
  fechaIso: string,
  precioUsd?: number | null
): string {
  const limpio = limpiarNombreProductoConversacional(nombreProducto) || nombreProducto.trim();
  const fechaCorta = /^\d{4}-\d{2}-\d{2}$/.test(fechaIso)
    ? (() => {
        const [, m, d] = fechaIso.split("-").map(Number);
        const mes = MESES_ES_NOMBRE[(m || 1) - 1] ?? "";
        return `${d} de ${mes}`;
      })()
    : fechaIso;
  const precioTxt =
    precioUsd != null && Number.isFinite(Number(precioUsd)) && Number(precioUsd) > 0
      ? `, $${Number.isInteger(Number(precioUsd)) ? Number(precioUsd) : Number(precioUsd).toFixed(2)}`
      : "";
  return `Para el ${fechaCorta} le preparamos un arreglo de ${limpio} recién elaborado 🌸${precioTxt}.`;
}

/**
 * Cambio 9: construye la respuesta al cotizar 2 o más direcciones en un mismo turno,
 * con botones de selección (máx. 20 caracteres cada uno) y sin pregunta de fecha.
 */
export function construirRespuestaMultiCotizacionEnvio(
  cotizaciones: Array<{
    etiqueta: string;
    direccionReferencia?: string;
    costoUsd: number;
    dentroCobertura?: boolean;
  }>
): { mensaje: string; botones: string[] } {
  const validas = cotizaciones.filter((c) => c.etiqueta.trim().length > 0).slice(0, 3);
  const lineas = validas.map((c) => {
    const costoTxt =
      c.costoUsd <= 0
        ? "*gratuito*"
        : `*$${Number.isInteger(c.costoUsd) ? c.costoUsd : c.costoUsd.toFixed(2)}*`;
    const ref = c.direccionReferencia ? ` (${c.direccionReferencia})` : "";
    return `• *${c.etiqueta.trim()}*${ref}: ${costoTxt}`;
  });
  const botones = validas.map((c) => c.etiqueta.trim().slice(0, 20));
  const mensaje =
    `Con gusto le comparto ambas cotizaciones de envío:\n\n${lineas.join("\n")}\n\n¿Cuál dirección prefiere usar para su entrega?` +
    (botones.length >= 2 ? `\n[BOTONES: ${botones.join(" | ")}]` : "");
  return { mensaje, botones };
}

/**
 * Cambio 8: resuelve un mensaje de solo puntuación con cita (swipe-to-reply)
 * devolviendo el texto citado si existe; sin cita, devuelve null para seguir ignorándolo.
 */
export function resolverPuntuacionConCita(
  textoCliente: string | null | undefined,
  textoCitado: string | null | undefined
): string | null {
  const raw = String(textoCliente ?? "").trim();
  const tieneAlfanum = /[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/.test(raw);
  if (tieneAlfanum) return raw;
  const citado = String(textoCitado ?? "").trim();
  if (!citado) return null;
  return citado;
}

// =====================================================================================
// Pedidos del cliente en el chat (ciclos de pedido y seguimiento)
// =====================================================================================

export interface PedidoClienteChat {
  codigo: string;
  ordenId?: string | null;
  horaEspecifica?: string | null;
  dedicatoria?: string | null;
  retiroEnLocal?: boolean;
  creadoEn?: string | null;
  producto?: string | null;
  fechaEntrega?: string | null;
  franjaHora?: string | null;
  ubicacion?: string | null;
  sala?: string | null;
  destinatario?: string | null;
  estadoTaller?: string | null;
  enRuta?: boolean;
  estadoCliente?: string | null;
  estadoPago?: string | null;
  totalUsd?: number | null;
  entregadoEn?: string | null;
  tokenSeguimiento?: string | null;
  deEsteChat?: boolean;
  pendiente?: boolean;
  /** Fotos del arreglo y de la tarjeta tomadas en el taller. */
  fotosTaller?: FotosTallerPedido | null;
}

/**
 * Etapa del pedido para el cliente (estado unificado 0..6 de la orden):
 * 0 Agendado · 1 En preparación (enviado al taller) · 2 Listo en el taller · 3 En ruta ·
 * 4 Entregado (también Confirmado y Cerrado) · -1 Anulado.
 */
export function nivelEstadoPedidoCliente(
  estadoTaller: string | null | undefined,
  enRuta?: boolean | null
): -1 | 0 | 1 | 2 | 3 | 4 {
  const e = String(estadoTaller ?? "").trim().toUpperCase();
  if (e === "ANULADO" || e === "CANCELADO") return -1;
  if (["ENTREGADO", "CONFIRMADO", "ENTREGADO_CONFIRMADO", "CERRADO"].includes(e)) return 4;
  if (e === "EN_RUTA" || enRuta) return 3;
  if (e === "LISTO_ENTREGA" || e === "LISTO_TALLER") return 2;
  if (e === "ENVIADO_TALLER" || e === "EN_PREPARACION") return 1;
  return 0;
}

const TEXTO_NIVEL_PEDIDO_CLIENTE: Record<number, string> = {
  [-1]: "Anulado",
  0: "Agendado",
  1: "En preparación",
  2: "Listo en el taller",
  3: "En ruta",
  4: "Entregado",
};

/** Estado del pedido en palabras para el cliente y el equipo. */
export function estadoPedidoClienteTexto(
  estadoTaller: string | null | undefined,
  enRuta?: boolean | null
): string {
  return TEXTO_NIVEL_PEDIDO_CLIENTE[nivelEstadoPedidoCliente(estadoTaller, enRuta)] ?? "Agendado";
}

/**
 * Ajusta un pedido leído de la base al estado unificado (si la base todavía devuelve los textos
 * anteriores, el estado y "pendiente" se recalculan desde el estado de la orden).
 */
export function normalizarPedidoClienteChat(p: PedidoClienteChat): PedidoClienteChat {
  if (!p?.estadoTaller) return p;
  const nivel = nivelEstadoPedidoCliente(p.estadoTaller, p.enRuta);
  return {
    ...p,
    estadoCliente: estadoPedidoClienteTexto(p.estadoTaller, p.enRuta),
    pendiente: nivel >= 0 && nivel < 4,
  };
}

export function normalizarPedidosClienteChat(
  lista: PedidoClienteChat[] | null | undefined
): PedidoClienteChat[] {
  return (Array.isArray(lista) ? lista : [])
    .filter((p) => p && p.codigo && nivelEstadoPedidoCliente(p.estadoTaller, p.enRuta) >= 0)
    .map(normalizarPedidoClienteChat)
    .sort((a, b) => Number(Boolean(b.pendiente)) - Number(Boolean(a.pendiente)));
}

/** Códigos de pedido (PED-AAMMDD-XXXX) que aparecen en un texto. */
export function extraerCodigosPedidoDeTexto(texto: string | null | undefined): string[] {
  const encontrados = String(texto ?? "").toUpperCase().match(/\bPED[\s-]?\d{6}[\s-]?[A-Z0-9]{4}\b/g) ?? [];
  return Array.from(
    new Set(encontrados.map((c) => c.replace(/\s+/g, "-").replace(/^PED-?(\d{6})-?([A-Z0-9]{4})$/, "PED-$1-$2")))
  );
}

/** El cliente pregunta cómo va su pedido ("ya salió mi pedido?", "estado de mi pedido", "ya lo entregaron?"). */
export function detectarConsultaEstadoPedidoCliente(texto: string | null | undefined): boolean {
  const s = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!s.trim()) return false;
  if (extraerCodigosPedidoDeTexto(texto).length > 0 && /\?|estado|como va|ya (?:salio|esta|llego)|donde/.test(s)) {
    return true;
  }
  return (
    /\b(?:estado|seguimiento|avance)\s+(?:de\s+)?(?:mi|mis|el|del|los)?\s*(?:pedido|pedidos|arreglo|arreglos|orden|entrega)\b/.test(s) ||
    /\b(?:como|en que)\s+va\s+(?:mi|el|mis)?\s*(?:pedido|arreglo|orden|entrega)/.test(s) ||
    /\b(?:donde|por donde)\s+(?:esta|estan|va|van)\s+(?:mi|mis|el|los)?\s*(?:pedido|pedidos|arreglo|arreglos|flores|orden)/.test(s) ||
    /\bya\s+(?:me\s+)?(?:lo|la|los|las)?\s*(?:salio|salieron|llego|llegaron|entregaron|despacharon|enviaron)\b/.test(s) ||
    /\bya\s+(?:esta|estan|lo|la|los|las)?\s*(?:listo|lista|listos|en camino|entregad[oa]s?|despachad[oa]s?|enviad[oa]s?)\b/.test(s) ||
    /\b(?:mi|el)\s+(?:pedido|arreglo)\s+(?:ya\s+)?(?:salio|llego|esta listo|fue entregado)\b/.test(s) ||
    /\ba que hora\s+(?:llega|llegan|entregan|lo entregan|sale)\b/.test(s)
  );
}

/** URL pública de seguimiento de un pedido. */
export function construirUrlSeguimientoPedido(
  dominioWeb: string,
  tokenSeguimiento: string | null | undefined
): string | null {
  const token = String(tokenSeguimiento ?? "").trim();
  if (!/^[0-9a-f]{24,64}$/i.test(token)) return null;
  return `${String(dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "")}/seguimiento/${token}`;
}

/**
 * Fecha en que el taller elabora el pedido: el mismo día de la entrega, o el día anterior
 * cuando la entrega es en el Rango A (9:00 am a 1:00 pm).
 */
export function calcularFechaElaboracionPedido(
  fechaEntrega: string | null | undefined,
  franjaHora: string | null | undefined
): string | null {
  const f = String(fechaEntrega ?? "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return null;
  const esRangoA = String(franjaHora ?? "").trim().toUpperCase().startsWith("A");
  return esRangoA ? sumarDiasFechaCalendarioIso(f, -1) : f;
}

/**
 * Detecta cuando un cliente con un pedido ya pagado quiere hacer OTRO pedido
 * (ej. "quiero otro arreglo", "quisiera hacer otro pedido", "también necesito un ramo").
 */
export function detectarIntencionNuevoPedidoCliente(texto: string | null | undefined): boolean {
  const s = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!s.trim()) return false;
  return (
    /\b(?:otro|otra|nuevo|nueva|adicional|segundo|segunda)\s+(?:pedido|arreglo|ramo|bouquet|corona|detalle|orden|abanico|pedestal|box|caja)\b/.test(
      s
    ) ||
    /\b(?:tambien|ademas)\s+(?:quiero|quisiera|necesito|deseo)\s+(?:un|una|otro|otra)\b/.test(s) ||
    /\b(?:quiero|quisiera|deseo|necesito)\s+(?:hacer|realizar|pedir)\s+otro\b/.test(s)
  );
}

/** Estados de pago que significan que el pedido NO está pagado (enlace de pago sin usar, etc.). */
const ESTADOS_PAGO_SIN_PAGAR = new Set(["PENDIENTE_PAGO", "PENDIENTE", "RECHAZADO", "FALLIDO"]);

/**
 * true si el pedido es un enlace de pago / pedido que el cliente no pagó y que todavía no pasó
 * al taller: NO es una reserva (el pago completo es lo que reserva el arreglo y el horario).
 */
export function esPedidoClienteSinPagar(p: Pick<PedidoClienteChat, "estadoPago" | "estadoTaller">): boolean {
  const pago = String(p.estadoPago ?? "").trim().toUpperCase();
  const taller = String(p.estadoTaller ?? "PENDIENTE_ENVIO").trim().toUpperCase();
  return ESTADOS_PAGO_SIN_PAGAR.has(pago) && (taller === "" || taller === "PENDIENTE_ENVIO");
}

/**
 * Bloque de contexto para ARIA con los pedidos del cliente (datos reales del sistema).
 * Solo los pedidos pagados (o a crédito/convenio) cuentan como reservas; los enlaces de pago
 * sin pagar no se presentan como pedidos agendados.
 */
export function construirBloquePedidosClienteParaAria(
  pedidos: PedidoClienteChat[] | null | undefined,
  opciones: {
    dominioWeb: string;
    codigoPedidoActual?: string | null;
    /** Último pedido enviado desde este chat (el chat ya pasó a un pedido nuevo). */
    codigoPedidoReciente?: string | null;
    /** Mensaje actual del cliente, para enfocar la respuesta cuando pregunta por un pedido. */
    textoCliente?: string | null;
  }
): string {
  const todos = normalizarPedidosClienteChat(pedidos);
  if (todos.length === 0) return "";
  const esActual = (p: PedidoClienteChat) =>
    Boolean(opciones.codigoPedidoActual) && opciones.codigoPedidoActual === p.codigo;
  const confirmados = todos.filter((p) => !esPedidoClienteSinPagar(p));
  const actualSinPagar = todos.find((p) => esPedidoClienteSinPagar(p) && esActual(p)) ?? null;
  const otrosSinPagar = todos.filter((p) => esPedidoClienteSinPagar(p) && !esActual(p)).length;

  const describir = (p: PedidoClienteChat, estadoTexto: string, conSeguimiento: boolean) => {
    const fechaTxt = p.fechaEntrega
      ? formatearFechaConDiaSemanaEspanol(String(p.fechaEntrega).slice(0, 10))
      : "";
    const franjaTxt = franjaHoraEnTextoNatural(p.franjaHora);
    const elab = calcularFechaElaboracionPedido(p.fechaEntrega, p.franjaHora);
    const url = conSeguimiento ? construirUrlSeguimientoPedido(opciones.dominioWeb, p.tokenSeguimiento) : null;
    const partes = [
      p.codigo,
      p.producto || "",
      [fechaTxt, franjaTxt].filter(Boolean).join(", "),
      p.ubicacion || "",
      `Estado: ${estadoTexto}`,
      conSeguimiento && p.pendiente && elab ? `Se elabora el ${formatearFechaConDiaSemanaEspanol(elab)}` : "",
      url ? `Seguimiento: ${url}` : "",
      esActual(p) ? "(pedido en curso en este chat)" : "",
      !esActual(p) && opciones.codigoPedidoReciente === p.codigo ? "(último pedido hecho en este chat)" : "",
    ].filter(Boolean);
    return `- ${partes.join(" · ")}`;
  };

  const lineas = confirmados.map((p) => describir(p, p.estadoCliente || "Agendado", true));
  if (actualSinPagar) {
    lineas.push(describir(actualSinPagar, "Pendiente de pago (aún NO está reservado)", false));
  }
  if (lineas.length === 0 && otrosSinPagar === 0) return "";

  // Consulta de estado: con un solo pedido pendiente se responde directo; con varios, se pide el número.
  const pendientesConf = confirmados.filter((p) => p.pendiente);
  const codigosCliente = extraerCodigosPedidoDeTexto(opciones.textoCliente);
  const preguntaEstado = detectarConsultaEstadoPedidoCliente(opciones.textoCliente) || codigosCliente.length > 0;
  let notaConsulta = "";
  if (preguntaEstado) {
    const mencionado = confirmados.find((p) => codigosCliente.includes(p.codigo));
    if (mencionado) {
      notaConsulta = `CONSULTA DE ESTADO: el cliente pregunta por ${mencionado.codigo}. Responde SOLO sobre ese pedido con su estado (${mencionado.estadoCliente || "Agendado"}). `;
    } else if (codigosCliente.length > 0) {
      notaConsulta = `CONSULTA DE ESTADO: el cliente menciona ${codigosCliente.join(", ")}, que no aparece entre sus pedidos. Pídele que confirme el número (puede estar mal escrito) o para quién y qué fecha es el pedido. `;
    } else if (pendientesConf.length >= 2) {
      notaConsulta = `CONSULTA DE ESTADO: el cliente tiene ${pendientesConf.length} pedidos pendientes (${pendientesConf
        .map((p) => p.codigo)
        .join(", ")}). Si en su mensaje no dice cuál (número, fecha, destinatario o arreglo), NO des el estado de todos: pregúntale en una línea el número de pedido (o para quién y qué fecha es) y después responde solo sobre ese. `;
    } else if (pendientesConf.length === 1) {
      notaConsulta = `CONSULTA DE ESTADO: el cliente tiene un solo pedido pendiente (${pendientesConf[0]!.codigo}); responde con su estado sin pedirle el número. `;
    }
  }

  const notaSinPagar =
    otrosSinPagar > 0
      ? `Hay ${otrosSinPagar} enlace(s) de pago anteriores que el cliente NO pagó: NO son pedidos ni reservas; no los menciones salvo que el cliente pregunte por ellos (en ese caso explica que no se registró el pago y que el pedido no quedó reservado). `
      : "";
  return (
    `\n[PEDIDOS DEL CLIENTE (datos reales del sistema):\n${lineas.length > 0 ? lineas.join("\n") : "- Ningún pedido pagado pendiente."}\n` +
    notaSinPagar +
    notaConsulta +
    `Reglas: Si el cliente pregunta por su pedido y tiene uno solo pendiente, responde con su número, la fecha, la franja, el lugar y el estado, y comparte su enlace de seguimiento. Si tiene varios pendientes y no dice cuál, pídele el número de pedido (o para quién y qué fecha es) antes de dar el estado. ` +
    `Estados: "Agendado" = todavía no empieza la elaboración (los arreglos se elaboran el mismo día de la entrega; si la entrega es entre 9:00 am y 1:00 pm, se elaboran el día anterior); "En preparación" = ya se envió al taller y se está preparando; "Listo en el taller" = el arreglo está listo y sale a entrega en su franja; "En ruta" = va en camino a la dirección de entrega; "Entregado" = ya fue entregado. No inventes horas de llegada. ` +
    `Si el cliente quiere otro arreglo, trátalo como un pedido NUEVO e independiente: no cambies ni mezcles los datos de los pedidos anteriores, y NO asumas la fecha, la dirección ni la tarjeta de otro pedido: pregúntalas. ` +
    `Si el nuevo pedido es para la misma fecha y dirección que un pedido ya agendado, menciónalo en una línea y pregunta si es una entrega adicional al mismo lugar. ` +
    `Si el pedido en curso de este chat todavía no está pagado y el cliente quiere OTRO arreglo además de ese (no en lugar de ese), pregunta si es para la misma entrega (se suma al total) o para otra fecha o dirección; si es otra entrega, primero termina el pago del pedido en curso y luego toma el nuevo. ` +
    `Si pide cambiar algo de un pedido ya pagado (fecha, dirección o arreglo), no lo confirmes: responde [ESCALAR_HUMANO].]`
  );
}

export interface ProformaEventoClienteChat {
  codigo: string;
  estado?: string | null;
  totalUsd?: number | null;
  creadoEn?: string | null;
  tokenAprobacion?: string | null;
}

/** Estado de una proforma de evento en palabras para el cliente. */
export function estadoProformaEventoTexto(estado: string | null | undefined): string {
  const e = String(estado ?? "").toUpperCase();
  if (["ENVIADA", "PENDIENTE_PAGO", "BORRADOR"].includes(e)) return "Enviada, pendiente de confirmar";
  if (["RESERVADA_70", "APROBADA", "ORDEN_CONFIRMADA", "FACTURADA", "PAGADO"].includes(e)) return "Confirmada";
  if (["EN_PREPARACION", "DESPACHADO"].includes(e)) return "En preparación";
  if (e === "ENTREGADO") return "Realizada";
  if (["CANCELADO", "RECHAZADA", "VENCIDA"].includes(e)) return "Sin efecto";
  return "Enviada";
}

/** Bloque para ARIA con las proformas de eventos que el cliente armó en la web. */
export function construirBloqueProformasEventosParaAria(
  proformas: ProformaEventoClienteChat[] | null | undefined,
  dominioWeb: string
): string {
  const lista = (proformas ?? []).filter((p) => p && p.codigo);
  if (lista.length === 0) return "";
  const dominio = String(dominioWeb || "https://www.tinkay.net").replace(/\/+$/, "");
  const lineas = lista.map((p) => {
    const total =
      typeof p.totalUsd === "number" && p.totalUsd > 0 ? `$${p.totalUsd.toFixed(2)}` : "";
    const url = p.tokenAprobacion
      ? `${dominio}/proforma/${encodeURIComponent(p.tokenAprobacion)}`
      : "";
    return `- ${[p.codigo, estadoProformaEventoTexto(p.estado), total, url ? `Ver: ${url}` : ""]
      .filter(Boolean)
      .join(" · ")}`;
  });
  return `\n[PROFORMAS DE EVENTOS DEL CLIENTE (armadas en la web):\n${lineas.join("\n")}]`;
}

// =====================================================================================
// Política de pago completo y mensaje de confianza
// =====================================================================================

/** URL de testimonios de clientes de Tinkay. */
export const URL_TESTIMONIOS_TINKAY = "https://www.tinkay.net/nuestros-clientes";

/**
 * Detecta cuando el cliente pide pagar una parte ahora y el resto después, abonar,
 * pagar al recibir o contra entrega (ej. "¿Puedo pagar una parte este momento y otra
 * cuando realicen la entrega?", "50% y 50%", "pago contra entrega").
 */
export function detectarConsultaPagoParcialCliente(texto: string | null | undefined): boolean {
  const s = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!s.trim()) return false;
  if (/\b(?:ya\s+(?:pague|transferi|deposite)|le\s+envio\s+el\s+comprobante)\b/.test(s)) return false;
  return (
    /\bcontra\s*-?\s*entrega\b/.test(s) ||
    /\b50\s*%?\s*(?:y|\/)\s*50\b/.test(s) ||
    /\bpag\w*\s+(?:al|cuando)\s+(?:recibir|entregar|reciba|entreguen|llegue|lleguen|realicen)\b/.test(s) ||
    /\b(?:pagar|pago|abonar|abono|dejar|dar)\b[^.?!]{0,40}\b(?:una\s+parte|la\s+mitad|mitad|un\s+abono|un\s+anticipo|un\s+adelanto|el\s+resto|el\s+saldo|porcentaje)\b/.test(
      s
    ) ||
    /\b(?:una\s+parte|la\s+mitad|el\s+resto|el\s+saldo)\b[^.?!]{0,50}\b(?:entrega|entreguen|reciba|recibir|despues|luego)\b/.test(s)
  );
}

/**
 * Mensaje de confianza (tienda física + testimonios con botón URL de WhatsApp).
 * Con `incluirPoliticaPagoCompleto`, antes explica que trabajamos con pago completo.
 */
export function construirMensajeConfianzaPagoTinkay(opciones?: {
  incluirPoliticaPagoCompleto?: boolean;
  urlTestimonios?: string;
}): string {
  const url = opciones?.urlTestimonios || URL_TESTIMONIOS_TINKAY;
  const politica = opciones?.incluirPoliticaPagoCompleto
    ? "Para agendar y preparar su pedido trabajamos con el pago completo por adelantado; así reservamos las flores y su horario de entrega.\n\n"
    : "";
  return (
    `${politica}😊 Para su tranquilidad, somos una tienda física en Quito con años en el mercado (Av. De los Granados E14-619, frente a Medicity).\n\n` +
    `Le comparto algunos testimonios de nuestros clientes 👇\n` +
    `[BOTON_URL: Nuestros Clientes | ${url}]`
  );
}

/** Detecta si el chat ya recibió el mensaje de confianza (para no repetirlo). */
export function chatYaRecibioMensajeConfianza(respuestasBot: string[]): boolean {
  return respuestasBot.some((r) => /para su tranquilidad, somos una tienda f[ií]sica/i.test(String(r || "")));
}

/**
 * Detecta pedidos de entrega muy temprano (antes de las 9:00 am), p. ej.
 * "¿podrían entregar antes de las 8am?", "a las 7 de la mañana", "a primera hora".
 */
export function detectarSolicitudEntregaMuyTemprana(texto: string | null | undefined): boolean {
  const s = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!s.trim()) return false;
  if (/\b(?:a\s+)?primera\s+hora\b|\bmuy\s+temprano\b|\bde\s+madrugada\b/.test(s)) return true;
  const m = s.match(/\b(?:antes\s+de\s+las?|a\s+las?|tipo|desde\s+las?)\s*(\d{1,2})(?::\d{2})?\s*(am|a\.\s*m\.?|de\s+la\s+manana)?/);
  if (!m) return false;
  const hora = Number(m[1]);
  if (/\b(?:pm|p\.\s*m\.?|de\s+la\s+(?:tarde|noche))\b/.test(s)) return false;
  return hora >= 4 && hora <= 8;
}

// =====================================================================================
// Primera oferta de arreglos: preguntar la fecha antes de mostrar lo disponible
// =====================================================================================

export type OfertaInicialArreglos =
  | "PREGUNTAR_FECHA"
  | "ENTREGA_INMEDIATA"
  | "CATALOGO_BAJO_PEDIDO"
  | "CONSULTA_PRODUCTO";

/**
 * true si el cliente pregunta por un arreglo concreto: mandó una foto o escribió
 * "algo así", "como este", "el de la foto", etc.
 */
export function esConsultaProductoEspecifico(
  textosCliente: Array<string | null | undefined>,
  clienteEnvioFoto = false
): boolean {
  if (clienteEnvioFoto) return true;
  return textosCliente.some((t) => {
    const txt = String(t || "");
    if (/!\[[^\]]*\]\(https?:\/\//.test(txt)) return true;
    const norm = txt
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    return /\b(?:algo\s+asi|como\s+(?:este|esta|ese|esa)|el\s+de\s+la\s+foto|la\s+de\s+la\s+foto|este\s+arreglo|esta\s+foto|de\s+la\s+imagen)\b/.test(
      norm
    );
  });
}

const PATRON_PIDE_PARA_HOY =
  /\b(?:hoy|ahora|ahorita|ya\s+mismo|urgente|urgencia|lo\s+(?:mas\s+)?antes\s+posible|cuanto\s+antes|de\s+inmediato|inmediat[oa]|en\s+(?:una|1|dos|2|un\s+par\s+de)\s+horas?|esta\s+(?:tarde|noche|manana))\b/;

const PATRON_FECHA_FUTURA =
  /\b(?:manana|pasado\s+manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|proxim[oa]s?\s+(?:semana|mes|dia)|fin\s+de\s+semana|navidad|nochebuena|ano\s+nuevo|san\s+valentin|\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)|el\s+\d{1,2}\b|\d{1,2}\s*[\/-]\s*\d{1,2})/;

/** Texto normalizado (sin tildes, minúsculas) sin los saludos "buenos días / buenas tardes / buenas noches". */
function normalizarTextoOfertaInicial(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bbuen[oa]s?\s+(?:dias|tardes|noches)\b/g, " ");
}

/**
 * Decide qué mostrar en la primera oferta de arreglos:
 * - Condolencias: siempre lo que está listo en el taller (suelen necesitarlo hoy o mañana).
 * - Ocasiones sin fecha conocida: primero preguntar para cuándo lo necesita.
 *   Si dice hoy/urgente → arreglos listos (entrega inmediata). Si da otra fecha → catálogo bajo pedido.
 * - Eventos: no aplica (se maneja con su propio flujo); devuelve ENTREGA_INMEDIATA para no cambiar nada.
 */
export function resolverOfertaInicialArreglos(params: {
  tipoVenta: TipoVentaOmnicanal;
  fechaEntrega?: string | null;
  hoyYmd: string;
  textosCliente: Array<string | null | undefined>;
  ultimoMensajeBot?: string | null;
  /** true si el cliente mandó una foto en los mensajes pendientes. */
  clienteEnvioFoto?: boolean;
}): OfertaInicialArreglos {
  // Pregunta por un arreglo concreto (foto, "algo así"): primero identificarlo y dar su precio.
  if (
    params.tipoVenta !== "EVENTOS" &&
    esConsultaProductoEspecifico(params.textosCliente, Boolean(params.clienteEnvioFoto))
  ) {
    return "CONSULTA_PRODUCTO";
  }
  if (params.tipoVenta !== "FLORISTERIA_OCASIONES") return "ENTREGA_INMEDIATA";
  const fecha = String(params.fechaEntrega || "").slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return fecha <= params.hoyYmd ? "ENTREGA_INMEDIATA" : "CATALOGO_BAJO_PEDIDO";
  }
  const textos = params.textosCliente.map((t) => normalizarTextoOfertaInicial(String(t || "")));
  if (textos.some((t) => PATRON_PIDE_PARA_HOY.test(t))) return "ENTREGA_INMEDIATA";
  if (textos.some((t) => PATRON_FECHA_FUTURA.test(t))) return "CATALOGO_BAJO_PEDIDO";
  // Si ya preguntamos la fecha y el cliente no la dio, no insistir: mostrar lo disponible.
  if (esPreguntaFechaOfertaInicialBot(params.ultimoMensajeBot)) return "ENTREGA_INMEDIATA";
  return "PREGUNTAR_FECHA";
}

/** true si el bot ya hizo la pregunta de fecha de la primera oferta. */
export function esPreguntaFechaOfertaInicialBot(texto: string | null | undefined): boolean {
  return /para\s+qu[eé]\s+fecha\s+lo\s+necesita/i.test(String(texto || ""));
}

/** Instrucción para ARIA: preguntar la fecha antes de mostrar arreglos (ocasiones). */
export function construirBloquePreguntarFechaAntesDeOfrecer(listaFechas?: string | null): string {
  const lineaLista = String(listaFechas ?? "").trim();
  return (
    `\n[PRIMERO LA FECHA — OBLIGATORIO EN ESTA RESPUESTA: el cliente todavía no dijo para cuándo necesita el arreglo. ` +
    `NO muestres fotos, productos, precios ni el enlace del catálogo en este mensaje. ` +
    `Responde en 2 líneas como máximo: muestra interés por la ocasión que mencionó (ej. "Con gusto le ayudo con un detalle para su aniversario 🌸") ` +
    `y pregunta ÚNICAMENTE: "¿Para qué fecha lo necesita? Así le muestro las opciones disponibles." ` +
    (lineaLista
      ? `Termina el mensaje con esta línea EXACTA, copiada sin cambios (es el selector de fechas de WhatsApp): ${lineaLista} `
      : `NO agregues botones. `) +
    `Cuando responda: si es para hoy, ofrece primero los arreglos listos en el taller; si es para otra fecha, muestra opciones del catálogo para esa ocasión.]`
  );
}

// =====================================================================================
// Log de cambios manuales en los datos del pedido (panel del chat)
// =====================================================================================

const CAMPOS_LOG_CAMBIOS_MANUALES: Array<{
  clave: keyof DatosVentaConversacion;
  etiqueta: string;
  tipo: "texto" | "dinero" | "clasificacion" | "cobro";
}> = [
  { clave: "clasificacionPedido", etiqueta: "Tipo de pedido", tipo: "clasificacion" },
  { clave: "producto", etiqueta: "Producto", tipo: "texto" },
  { clave: "preferenciasDetalle", etiqueta: "Colores y tallos", tipo: "texto" },
  { clave: "notasPedido", etiqueta: "Notas del pedido", tipo: "texto" },
  { clave: "notasEntrega", etiqueta: "Notas de la entrega", tipo: "texto" },
  { clave: "precioProducto", etiqueta: "$ Producto", tipo: "dinero" },
  { clave: "costoEnvio", etiqueta: "$ Envío", tipo: "dinero" },
  { clave: "extras", etiqueta: "Extras", tipo: "texto" },
  { clave: "precioExtras", etiqueta: "$ Extras", tipo: "dinero" },
  { clave: "totalManual", etiqueta: "Total manual", tipo: "dinero" },
  { clave: "estadoCobro", etiqueta: "Estado cobro", tipo: "cobro" },
  { clave: "codigoPedido", etiqueta: "Código pedido", tipo: "texto" },
  { clave: "fechaEntrega", etiqueta: "Fecha", tipo: "texto" },
  { clave: "franjaHora", etiqueta: "Horario", tipo: "texto" },
  { clave: "horaExacta", etiqueta: "Hora exacta", tipo: "texto" },
  { clave: "sector", etiqueta: "Sector", tipo: "texto" },
  { clave: "direccionReferencia", etiqueta: "Dirección", tipo: "texto" },
  { clave: "ubicacionUrl", etiqueta: "Ubicación (mapa)", tipo: "texto" },
  { clave: "salaServicio", etiqueta: "Sala", tipo: "texto" },
  { clave: "nombreCliente", etiqueta: "Cliente", tipo: "texto" },
  { clave: "quienRecibe", etiqueta: "Quién recibe", tipo: "texto" },
  { clave: "dedicatoriaTarjeta", etiqueta: "Mensaje tarjeta", tipo: "texto" },
  { clave: "firmaTarjeta", etiqueta: "Firma tarjeta", tipo: "texto" },
  { clave: "fotoReferenciaUrl", etiqueta: "Foto de referencia", tipo: "texto" },
];

const ETIQUETAS_COBRO_LOG: Record<string, string> = {
  COTIZANDO: "Cotizando",
  PAGO_SOLICITADO: "Pago solicitado",
  PENDIENTE_PAGO: "Pendiente de pago",
  PAGADO: "Pagado",
  CREDITO_PENDIENTE: "Crédito",
};

function valorLegibleLogCambio(
  valor: unknown,
  tipo: "texto" | "dinero" | "clasificacion" | "cobro"
): string {
  if (valor === null || valor === undefined || String(valor).trim() === "") return "(vacío)";
  if (tipo === "dinero") {
    const n = Number(valor);
    if (!Number.isFinite(n)) return "(vacío)";
    return `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  }
  if (tipo === "clasificacion") {
    const v = String(valor).toUpperCase();
    return v === "CONDOLENCIAS" || v === "EXEQUIALES"
      ? "Condolencias"
      : v === "EVENTOS"
        ? "Eventos"
        : "Pedido";
  }
  if (tipo === "cobro") return ETIQUETAS_COBRO_LOG[String(valor)] || String(valor);
  const txt = String(valor).replace(/\s+/g, " ").trim();
  return txt.length > 60 ? `${txt.slice(0, 57)}…` : txt;
}

function valorComparableLogCambio(valor: unknown, tipo: string): string {
  if (valor === null || valor === undefined) return "";
  if (tipo === "dinero") {
    const n = Number(valor);
    return Number.isFinite(n) && String(valor).trim() !== "" ? n.toFixed(2) : "";
  }
  return String(valor).replace(/\s+/g, " ").trim();
}

/**
 * Líneas legibles con los cambios que hizo una persona en los datos del pedido
 * (ej. "$ Envío: $5 → $7"). Se ignoran campos internos (alertas, distancia, tokens).
 */
export function construirLineasCambiosDatosVentaManual(
  anterior: DatosVentaConversacion | null | undefined,
  nuevo: DatosVentaConversacion | null | undefined
): string[] {
  const a = anterior ?? {};
  const n = nuevo ?? {};
  const lineas: string[] = [];
  for (const campo of CAMPOS_LOG_CAMBIOS_MANUALES) {
    const va = (a as Record<string, unknown>)[campo.clave as string];
    const vn = (n as Record<string, unknown>)[campo.clave as string];
    if (valorComparableLogCambio(va, campo.tipo) === valorComparableLogCambio(vn, campo.tipo)) continue;
    const anteriorVacio = valorComparableLogCambio(va, campo.tipo) === "";
    // Valores por defecto que el panel completa solo (no son cambios de la persona).
    if (anteriorVacio && campo.clave === "estadoCobro" && String(vn) === "COTIZANDO") continue;
    if (anteriorVacio && (campo.clave === "nombreCliente" || campo.clave === "clasificacionPedido")) continue;
    lineas.push(
      `${campo.etiqueta}: ${valorLegibleLogCambio(va, campo.tipo)} → ${valorLegibleLogCambio(vn, campo.tipo)}`
    );
  }
  return lineas;
}

/**
 * Agrega el código del chat (`wref=WA-XXXXXX`) a los enlaces de la web de Tinkay que se envían
 * por WhatsApp (tarjetas de ejemplo, nuestros clientes, catálogo, categorías, productos), para que
 * la página muestre "Volver a WhatsApp" y registre la visita en el chat. No toca enlaces que ya
 * traen `wref` ni los de pago, seguimiento o edición de tarjeta (tienen su propio retorno).
 */
export function anexarWrefEnlacesTinkay(texto: string, wref: string | null | undefined): string {
  const codigo = String(wref || "").trim();
  if (!codigo || !texto) return texto;
  return texto.replace(
    /https?:\/\/(?:www\.)?tinkay\.net(\/[^\s\]|)"'<>]*)?/gi,
    (url: string, ruta: string | undefined) => {
      if (/[?&]wref=/i.test(url)) return url;
      const path = ruta || "/";
      const permitido =
        /^\/(?:tarjeta-ejemplo\/|nuestros-clientes|categoria\/|producto\/|politicas-entrega|\?|#|$)/i.test(path);
      if (!permitido) return url;
      const posHash = url.indexOf("#");
      const base = posHash >= 0 ? url.slice(0, posHash) : url;
      const hash = posHash >= 0 ? url.slice(posHash) : "";
      const sinPuntoFinal = base.match(/^(.*?)([.,;:!?]+)$/);
      const baseLimpia = sinPuntoFinal ? sinPuntoFinal[1]! : base;
      const puntuacion = sinPuntoFinal && !hash ? sinPuntoFinal[2]! : "";
      const separador = baseLimpia.includes("?") ? "&" : "?";
      return `${baseLimpia}${separador}wref=${encodeURIComponent(codigo)}${hash}${puntuacion}`;
    }
  );
}

// =====================================================================================
// Hora exacta: no se ofrecen horas exactas, se propone un rango de 1 hora
// =====================================================================================

/**
 * Extrae la hora que pide el cliente (ej. "a las 10 am en punto", "10:30", "a las 3 de la tarde").
 * Devuelve minutos desde las 00:00 o null si no hay una hora clara.
 * Sin am/pm: de 1 a 7 se asume pm (13:00 a 19:00); de 8 a 12 se toma tal cual.
 */
export function extraerHoraSolicitadaCliente(texto: string | null | undefined): number | null {
  return analizarHoraSolicitadaCliente(texto)?.minutos ?? null;
}

/**
 * Hora que pide el cliente y de qué tipo es:
 *  - EXACTA: "a las 10", "10:30", "tipo 12" → se propone ±30 min.
 *  - LIMITE: "antes de las 11", "hasta las 12" → la hora previa (10:00 a 11:00).
 *  - DESDE: "llego a las 7", "estaría alrededor de las 7", "después de las 7" → desde esa hora (7:00 a 8:00).
 * Si menciona varias horas, se queda con la de cuándo puede recibir y no con la de cuándo sale
 * ("salgo del trabajo a las 6 … estaría alrededor de las 7" → 7 pm, DESDE). Ignora los rangos
 * citados ("de 5 a 8pm").
 */
export function analizarHoraSolicitadaCliente(
  texto: string | null | undefined
): { minutos: number; tipo: "EXACTA" | "LIMITE" | "DESDE" } | null {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");
  // Rangos citados ("de 5 a 8pm", "9:00am a 1:00pm", "17:00 - 20:00") no son la hora pedida
  const sinRangos = norm.replace(
    /\b(?:de\s+(?:las?\s+)?)?\d{1,2}(?:[:h]\d{2})?\s*(?:am|pm|h)?\s*(?:-|–|\ba\b)\s*(?:las?\s+)?\d{1,2}(?:[:h]\d{2})?\s*(?:am|pm|h)?\b/g,
    (m) => " ".repeat(m.length)
  );
  const PREFIJO =
    "(hasta\\s+(?:las?\\s+|max(?:imo)?\\s+(?:a\\s+)?las?\\s+)|a\\s+mas\\s+tardar\\s+(?:a\\s+)?las?\\s+|maximo\\s+(?:a\\s+|hasta\\s+)?las?\\s+|no\\s+mas\\s+tarde\\s+de\\s+las?\\s+|antes\\s+de\\s+las?\\s+|despues\\s+de\\s+las?\\s+|luego\\s+de\\s+las?\\s+|desde\\s+las?\\s+|a\\s+partir\\s+de\\s+las?\\s+|pasad[ao]s?\\s+las?\\s+|alrededor\\s+de\\s+las?\\s+|como\\s+a\\s+las?\\s+|a\\s+eso\\s+de\\s+las?\\s+|a\\s+las?\\s+|para\\s+las?\\s+|tipo\\s+|sobre\\s+las?\\s+|exactamente\\s+a\\s+las?\\s+|puntual\\s+a\\s+las?\\s+)";
  const SUFIJO = "(am|pm|a\\.\\s*m\\.?|p\\.\\s*m\\.?|de\\s+la\\s+(?:manana|tarde|noche))?";
  const patrones: RegExp[] = [
    new RegExp(`\\b${PREFIJO}(\\d{1,2})(?:\\s*[:h]\\s*(\\d{2}))?\\s*${SUFIJO}`, "g"),
    new RegExp(`()\\b(\\d{1,2})\\s*:\\s*(\\d{2})\\s*${SUFIJO}`, "g"),
    new RegExp(`()\\b(\\d{1,2})()\\s*(am|pm|a\\.\\s*m\\.?|p\\.\\s*m\\.?)\\b`, "g"),
  ];
  type Candidata = { inicio: number; minutos: number; prefijo: string; puntaje: number };
  const candidatas: Candidata[] = [];
  const posicionesUsadas = new Set<number>();
  for (const patron of patrones) {
    for (const m of sinRangos.matchAll(patron)) {
      const inicioNum = (m.index ?? 0) + (m[0].length - m[0].trimStart().length) + String(m[1] || "").length;
      if (posicionesUsadas.has(inicioNum)) continue;
      posicionesUsadas.add(inicioNum);
      let hora = Number(m[2]);
      const minutos = m[3] ? Number(m[3]) : 0;
      const sufijo = String(m[4] || "").replace(/\s+/g, "");
      if (!Number.isFinite(hora) || hora > 23 || minutos > 59) continue;
      const esPm = /^p|tarde|noche/.test(sufijo);
      const esAm = /^a|manana/.test(sufijo);
      if (esPm && hora < 12) hora += 12;
      else if (esAm && hora === 12) hora = 0;
      else if (!esPm && !esAm && hora >= 1 && hora <= 7) hora += 12;
      const prefijo = String(m[1] || "").trim();
      const antes = sinRangos.slice(Math.max(0, (m.index ?? 0) - 45), m.index ?? 0);
      let puntaje = 0;
      // Hora de salida / de trabajo: no es cuándo puede recibir
      if (/\b(?:salgo|salimos|sale|salir|termino|terminamos|entro|entramos|trabajo\s+hasta|cierro|cierran)\b[^.,;]{0,30}$/.test(antes + " ")) {
        puntaje -= 3;
      }
      // Hora en la que estará o llegará: es la que importa para la entrega
      if (
        /\b(?:estar(?:e|ia|a)?|estoy|llego|llegare|llegaria|llegamos|llegar|recibo|recibir|recibiria|puedo|podria|podre|disponible|me\s+encuentro|recien)\b[^.,;]{0,30}$/.test(antes + " ") ||
        /^(?:alrededor|como|a\s+eso|desde|a\s+partir|despues|luego|pasad)/.test(prefijo)
      ) {
        puntaje += 2;
      }
      candidatas.push({ inicio: m.index ?? 0, minutos: hora * 60 + minutos, prefijo, puntaje });
    }
  }
  if (candidatas.length === 0) return null;
  candidatas.sort((x, y) => y.puntaje - x.puntaje || x.inicio - y.inicio);
  const elegida = candidatas[0]!;
  const antesElegida = sinRangos.slice(Math.max(0, elegida.inicio - 45), elegida.inicio);
  let tipo: "EXACTA" | "LIMITE" | "DESDE" = "EXACTA";
  if (/^(?:hasta|a\s+mas\s+tardar|maximo|no\s+mas\s+tarde|antes)/.test(elegida.prefijo)) {
    tipo = "LIMITE";
  } else if (
    /^(?:desde|a\s+partir|despues|luego|pasad)/.test(elegida.prefijo) ||
    /\b(?:llego|llegare|llegaria|llegamos|recien|estaria|estare)\b[^.,;]{0,30}$/.test(antesElegida + " ")
  ) {
    tipo = "DESDE";
  }
  return { minutos: elegida.minutos, tipo };
}

function formatearHoraAmPm(minutosDia: number): { hora: string; sufijo: "am" | "pm" } {
  const h24 = Math.floor(minutosDia / 60);
  const min = minutosDia % 60;
  const sufijo: "am" | "pm" = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hora: `${h12}:${String(min).padStart(2, "0")}`, sufijo };
}

/** Rango en texto entre dos horas (minutos del día), ej. "entre las 10:30 y 11:30 am". */
export function construirRangoHorasTexto(inicioMin: number, finMin: number): string {
  const ini = formatearHoraAmPm(inicioMin);
  const fin = formatearHoraAmPm(finMin);
  const articulo = ini.hora.startsWith("1:") ? "la" : "las";
  return ini.sufijo === fin.sufijo
    ? `entre ${articulo} ${ini.hora} y ${fin.hora} ${fin.sufijo}`
    : `entre ${articulo} ${ini.hora} ${ini.sufijo} y ${fin.hora} ${fin.sufijo}`;
}

/** Rango de 1 hora centrado en la hora pedida, en texto (ej. "entre las 9:30 y 10:30 am"). */
export function construirRangoUnaHoraTexto(minutosDia: number): string {
  return construirRangoHorasTexto(minutosDia - 30, minutosDia + 30);
}

/**
 * true si la hora que menciona el cliente es un LÍMITE (la entrega debe llegar antes):
 * "la misa es a las 12", "antes de las 11", "el velorio empieza a las 3".
 */
export function esHoraLimiteCliente(texto: string | null | undefined): boolean {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /\b(?:antes\s+de\s+las?|hasta\s+(?:max(?:imo)?\s+)?(?:a\s+)?las?|a\s+mas\s+tardar|maximo\s+(?:a\s+|hasta\s+)?las?|no\s+mas\s+tarde|misa|servicio|ceremonia|sepelio|velacion|velorio|entierro|cremacion|boda|evento|reunion|fiesta|empieza|comienza|inicia)\b/.test(
    norm
  );
}

/** Los tres rangos de entrega, en el formato que se muestra al cliente. */
export const RANGOS_ENTREGA_TEXTO = "A) 9:00am a 1:00pm\nB) 1:00pm a 5:00pm\nC) 5:00pm a 8:00pm";

/**
 * Respuesta a un pedido de hora exacta o de hora límite. Política (21-dic-2026):
 *  - NUNCA se confirma una hora exacta: se muestran los rangos A/B/C.
 *  - Se ofrece intentar una ventana de 1 hora con costo adicional, sujeta a confirmación:
 *    hora exacta → ±30 min (10:00 → 9:30 a 10:30); hora límite → la hora previa (antes de las 11 → 10:00 a 11:00).
 *  - Fuera de los rangos (antes de las 9:00 am o después de las 8:00 pm) se coordina con anticipación.
 * Devuelve null si no hay una hora clara.
 */
export function construirRespuestaHoraExactaCliente(params: {
  texto: string | null | undefined;
  ultimoMensajeBot?: string | null;
}): string | null {
  const analisis = analizarHoraSolicitadaCliente(params.texto);
  if (!analisis) return null;
  const minutos = analisis.minutos;
  const esDesde = analisis.tipo === "DESDE";
  const esLimite = !esDesde && (analisis.tipo === "LIMITE" || esHoraLimiteCliente(params.texto));
  const ultimoBot = String(params.ultimoMensajeBot || "");
  const yaExplicado =
    /rango\s+de\s+1\s+hora|rango\s+de\s+una\s+hora|no\s+manejamos\s+horas?\s+exactas?/i.test(ultimoBot);
  const inicio = esLimite ? minutos - 60 : esDesde ? minutos : minutos - 30;
  const fin = esLimite ? minutos : esDesde ? minutos + 60 : minutos + 30;
  if (inicio < 0 || fin > 24 * 60) return null;
  const rango = construirRangoHorasTexto(inicio, fin);
  if (yaExplicado) {
    return `Entiendo. Ya lo estoy coordinando con el taller para entregarlo ${rango}; en unos minutos le confirmo.`;
  }
  const pedida = formatearHoraAmPm(minutos);
  const horaTxt = `${pedida.hora.startsWith("1:") ? "la" : "las"} ${pedida.hora} ${pedida.sufijo}`;
  const objetivo = esLimite
    ? `Para que llegue antes de ${horaTxt}`
    : esDesde
      ? `Para entregarle desde ${horaTxt}`
      : `Para ${horaTxt}`;
  const fueraDeRangos = inicio < 9 * 60 || fin > 20 * 60;
  return (
    `No manejamos horas exactas; nuestras entregas son por rangos:\n${RANGOS_ENTREGA_TEXTO}\n\n` +
    `*Observación:* ${objetivo} podemos intentar coordinar la entrega ${rango}, con un costo adicional` +
    (fueraDeRangos ? " y con anticipación, porque es fuera de nuestros rangos de entrega" : "") +
    `. Permítame confirmarlo con el taller y en unos minutos le aviso.`
  );
}

/** Instrucción para reintentar ARIA cuando quiso reenviar las mismas fotos: responder solo con texto. */
export const INSTRUCCION_REINTENTO_SIN_FOTOS_REPETIDAS =
  "\n\n[REINTENTO — NO REPITAS FOTOS: las opciones ya se mostraron al cliente. NO incluyas imágenes, enlaces de catálogo ni la lista de arreglos otra vez. " +
  "Responde SOLO con texto, en 1 a 3 líneas, a lo último que escribió el cliente y pide el siguiente dato que falta. " +
  "NUNCA digas que una asesora o alguien más le escribirá.]";

/** true si el cliente pide la entrega con urgencia sin dar una hora ("lo antes posible", "urgente", "ya mismo"). */
export function esPedidoUrgenteSinHora(texto: string | null | undefined): boolean {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (extraerHoraSolicitadaCliente(texto) !== null) return false;
  return /\b(?:lo\s+(?:mas\s+)?antes\s+posible|urgente|urgencia|ya\s+mismo|ahorita|de\s+inmediato|para\s+ya|cuanto\s+antes|en\s+(?:15|20|30|45)\s*(?:min|minutos)|en\s+media\s+hora|en\s+(?:una|1)\s+hora)\b/.test(
    norm
  );
}

const PATRON_NOMBRE_PRODUCTO_FLORAL =
  /\b(?:corona|abanico|canasta|pedestal|bouquet|ramo|box|arreglo|orquidea|girasol|rosas?|tulipan|cruz|florero|corazon|lagrima|cojin|base|mix)\b/i;

/**
 * Producto y precio que ARIA confirmó en su respuesta (ej. "le ayudo con la Corona XL (Solo Rosas).
 * Su valor es de $120.00"), para guardarlo aunque ARIA no haya llamado a la herramienta de guardado.
 * Solo aplica a respuestas sobre UN producto (no a listados con varias fotos).
 */
export function extraerProductoConfirmadoPorAria(
  texto: string | null | undefined
): { producto: string; precioProducto: number } | null {
  const t = String(texto ?? "");
  if (!t.trim()) return null;
  if (extraerUrlsImagenesMarkdown(t).length > 1) return null;
  const patrones: RegExp[] = [
    // "le ayudo con la Corona XL (Solo Rosas). Su valor es de $120.00"
    /(?:le\s+ayudo\s+con|ha\s+elegido|eligi[oó]|seleccion[oó]|le\s+confirmo|registr[eé]|anot[eé])\s+(?:el|la|los|las)?\s*\*?([^.\n*$]{3,70}?)\*?\s*[.,:]?\s*(?:su|con\s+un|que\s+tiene\s+un|tiene\s+un|el)?\s*(?:valor|precio|costo)\s+(?:es\s+)?(?:de\s+)?\*?\$\s?(\d{1,4}(?:[.,]\d{1,2})?)/i,
    // "el total de la Corona XL (Solo Rosas) ... ($120.00 del arreglo y $3.00 de envío)"
    /(?:total\s+de|pedido\s+de)\s+(?:el|la)\s+\*?([^.\n*$]{3,60}?)\*?\s+(?:entregad[oa]|para|es\s+de|hoy)[^\n]{0,160}?\(\s*\$\s?(\d{1,4}(?:[.,]\d{1,2})?)\s+del\s+arreglo/i,
    // Resumen "• Arreglo: Abanico/Canasta L ($38.00)" (chat 3b173a1f)
    /\barreglo\s*:\s*\*{0,2}([^*\n($]{3,60}?)\*{0,2}\s*\(\s*\$\s?(\d{1,4}(?:[.,]\d{1,2})?)\s*\)/i,
    // "su pedido del **Abanico/Canasta L** ($38.00)", "la entrega de su Abanico/Canasta L ($38.00)"
    /\b(?:pedido\s+(?:del?|de\s+la)|de\s+su|su)\s+\*{0,2}([^*\n($]{3,60}?)\*{0,2}\s*\(\s*\$\s?(\d{1,4}(?:[.,]\d{1,2})?)\s*\)/i,
  ];
  for (const patron of patrones) {
    const m = t.match(patron);
    if (!m?.[1] || !m[2]) continue;
    const producto = limpiarNombreProductoConversacional(m[1].trim()) || m[1].trim();
    const precio = Number(String(m[2]).replace(",", "."));
    if (!producto || !PATRON_NOMBRE_PRODUCTO_FLORAL.test(producto)) continue;
    if (/^(?:(?:el|la|su)\s+)?(?:arreglo|ramo|base|mix|pedido)s?$/i.test(producto)) continue;
    if (!Number.isFinite(precio) || precio <= 0) continue;
    return { producto, precioProducto: precio };
  }
  return null;
}

/** Instrucción para ARIA cuando el cliente pregunta por un arreglo concreto (foto o "algo así"). */
export function construirBloqueConsultaProductoFoto(): string {
  return (
    `\n[CONSULTA POR UN ARREGLO CONCRETO — OBLIGATORIO: el cliente envió una foto o preguntó por un arreglo específico (ej. "algo así, ¿cuánto cuesta?"). ` +
    `1) Mira la foto y busca en el catálogo con consultar_catalogo el arreglo igual o más parecido (tipo de arreglo, flor, color, cantidad/tamaño y envoltorio). ` +
    `2) Si lo encuentras, responde su nombre exacto y su precio, y guárdalo con actualizar_campos_venta_chat (producto y precio_producto). Luego pregunta para qué fecha lo necesita. ` +
    `3) Si no estás segura del tamaño, muestra hasta 2 opciones o tamaños parecidos con su foto y precio. ` +
    `4) PROHIBIDO responder solo con una pregunta de fecha ignorando la foto, y PROHIBIDO ofrecer arreglos que no se parecen a lo que pidió.]`
  );
}

/**
 * Mensaje sugerido para avisar al cliente cuando una persona cambia a mano datos que le afectan
 * (precio, envío, extras, fecha u horario). Devuelve null si el cambio no le interesa al cliente.
 * Ej.: "El servicio de entrega a la ubicación indicada es de $3. El total de su pedido es de *$73*."
 */
export function construirAvisoClienteCambioDatos(
  anterior: DatosVentaConversacion | null | undefined,
  nuevo: DatosVentaConversacion | null | undefined
): string | null {
  const a = anterior ?? {};
  const n = nuevo ?? {};
  const dinero = (v: unknown): string => {
    const x = Number(v);
    return `$${Number.isInteger(x) ? x : x.toFixed(2)}`;
  };
  const cambio = (clave: keyof DatosVentaConversacion, tipo: "texto" | "dinero" = "texto") =>
    valorComparableLogCambio((a as Record<string, unknown>)[clave as string], tipo) !==
    valorComparableLogCambio((n as Record<string, unknown>)[clave as string], tipo);

  const partes: string[] = [];
  let cambioDinero = false;

  const producto = limpiarNombreProductoConversacional(n.producto) || String(n.producto || "").trim();
  if ((cambio("producto") || cambio("precioProducto", "dinero")) && producto && Number(n.precioProducto) > 0) {
    partes.push(`El *${producto}* tiene un valor de ${dinero(n.precioProducto)}.`);
    cambioDinero = true;
  }
  if (cambio("costoEnvio", "dinero") && n.costoEnvio !== null && n.costoEnvio !== undefined && String(n.costoEnvio) !== "") {
    partes.push(
      Number(n.costoEnvio) === 0
        ? "El servicio de entrega a la ubicación indicada es gratuito."
        : `El servicio de entrega a la ubicación indicada es de ${dinero(n.costoEnvio)}.`
    );
    cambioDinero = true;
  }
  if ((cambio("extras") || cambio("precioExtras", "dinero")) && Number(n.precioExtras) > 0) {
    const ext = String(n.extras || "").trim();
    partes.push(`${ext ? `Los extras (${ext})` : "Los extras"} tienen un valor de ${dinero(n.precioExtras)}.`);
    cambioDinero = true;
  }
  if (cambio("fechaEntrega") || cambio("franjaHora")) {
    const fecha = /^\d{4}-\d{2}-\d{2}/.test(String(n.fechaEntrega || ""))
      ? formatearFechaConDiaSemanaEspanol(String(n.fechaEntrega).slice(0, 10))
      : "";
    const franja = franjaHoraEnTextoNatural(String(n.franjaHora || ""));
    const cuando = [fecha, franja].filter(Boolean).join(" ");
    if (cuando) partes.push(`Su entrega queda para el *${cuando}*.`);
  }
  if (cambio("totalManual", "dinero") && Number(n.totalManual) > 0) {
    cambioDinero = true;
  }
  if (partes.length === 0 && !cambioDinero) return null;
  const total = calcularTotalDatosVenta(n);
  if (cambioDinero && total > 0) {
    partes.push(`El total de su pedido es de *${dinero(total)}*.`);
  }
  return partes.join(" ");
}

/** Abreviatura de 3 letras para la línea de WhatsApp en la lista de chats (ej. "Kleber" → "Kle"). */
export function abreviarNombreLineaWhatsapp(nombre: string | null | undefined): string {
  const limpio = String(nombre ?? "").trim();
  if (!limpio) return "WA";
  const letras = Array.from(limpio.replace(/\s+/g, ""));
  return letras.slice(0, 3).join("");
}

export type EstadoIaListaChat = "ACTIVA" | "PAUSADA" | "ESCALADA" | "BLOQUEADA" | "CERRADA";

/** Estado de la IA para el indicador de la lista de chats. */
export function resolverEstadoIaListaChat(conv: {
  estadoAtencion: EstadoAtencionOmnicanal | string;
  iaBloqueadaPermanente?: boolean | null;
}): EstadoIaListaChat {
  if (conv.estadoAtencion === "CERRADO") return "CERRADA";
  if (conv.iaBloqueadaPermanente) return "BLOQUEADA";
  if (conv.estadoAtencion === "BOT_ACTIVO") return "ACTIVA";
  if (conv.estadoAtencion === "ESCALADO_HUMANO") return "ESCALADA";
  return "PAUSADA";
}

// =====================================================================================
// Lista de fechas para WhatsApp (mensaje interactivo tipo lista)
// Marcador en el texto: [LISTA: Texto del botón | id=Título~Descripción | ...]
// =====================================================================================

/** Prefijo de los ids de fila de la lista de fechas. */
export const PREFIJO_ID_LISTA_FECHA = "fecha::";

/**
 * Arma el marcador `[LISTA: ...]` con las próximas fechas de entrega para que el cliente elija
 * con un toque. Omite el 25/12 y 01/01 cuando no cumplen la anticipación mínima.
 * WhatsApp permite hasta 10 filas: hasta 9 fechas y la última fila "Otra fecha".
 */
export function construirListaFechasWhatsapp(opciones: {
  hoyIso: string;
  incluirHoy?: boolean;
  incluirManana?: boolean;
  cantidadFechas?: number;
}): string {
  const hoy = String(opciones.hoyIso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hoy)) return "";
  const cantidad = Math.max(1, Math.min(9, opciones.cantidadFechas ?? 8));
  const desde = opciones.incluirHoy ? 0 : opciones.incluirManana === false ? 2 : 1;
  const filas: string[] = [];
  for (let offset = desde; filas.length < cantidad && offset < desde + 30; offset += 1) {
    const fecha = sumarDiasFechaCalendarioIso(hoy, offset);
    if (!evaluarFeriadoEntregaTinkay(fecha, hoy).ok) continue;
    const [, m, d] = fecha.split("-").map(Number);
    const mes = (MESES_ES_NOMBRE[(m || 1) - 1] ?? "").slice(0, 3);
    const diaSem = obtenerDiaSemanaEspanol(fecha);
    const diaSemCap = diaSem.charAt(0).toUpperCase() + diaSem.slice(1);
    const titulo =
      offset === 0
        ? `Hoy · ${diaSem.slice(0, 3)} ${d} ${mes}`
        : offset === 1
          ? `Mañana · ${diaSem.slice(0, 3)} ${d} ${mes}`
          : `${diaSemCap} ${d} ${mes}`;
    filas.push(`${PREFIJO_ID_LISTA_FECHA}${fecha}=${titulo.slice(0, 24)}`);
  }
  filas.push(`${PREFIJO_ID_LISTA_FECHA}otra=Otra fecha~La escribo en el chat`);
  return `[LISTA: Elegir fecha | ${filas.join(" | ")}]`;
}

/** Interpreta el id de una fila de la lista de fechas. */
export function parsearIdListaFecha(
  id: string | null | undefined
): { tipo: "fecha"; fechaIso: string } | { tipo: "otra" } | null {
  const limpio = String(id ?? "").trim();
  if (!limpio.startsWith(PREFIJO_ID_LISTA_FECHA)) return null;
  const valor = limpio.slice(PREFIJO_ID_LISTA_FECHA.length);
  if (valor === "otra") return { tipo: "otra" };
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) ? { tipo: "fecha", fechaIso: valor } : null;
}

/** Quita el marcador `[LISTA: ...]` y devuelve el texto del botón de la lista (para mostrar en la consola). */
export function extraerListaInteractivaMensaje(texto: string | null | undefined): {
  textoLimpio: string;
  botonLista: string | null;
  opciones: string[];
} {
  const bruto = String(texto ?? "");
  const match = bruto.match(/\[\s*LISTA\s*:\s*([^\]]+)\]/i);
  if (!match) return { textoLimpio: bruto.trim(), botonLista: null, opciones: [] };
  const partes = String(match[1] ?? "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
  const botonLista = (partes[0] || "Ver opciones").slice(0, 20);
  const opciones = partes
    .slice(1)
    .map((x) => (x.includes("=") ? x.slice(x.indexOf("=") + 1) : x).split("~")[0]!.trim())
    .filter(Boolean)
    .slice(0, 10);
  return {
    textoLimpio: bruto.replace(/\[\s*LISTA\s*:\s*[^\]]+\]/gi, "").trim(),
    botonLista,
    opciones,
  };
}

/**
 * Parsea el mensaje que envía el botón "Más información" de un producto en la Tienda Web:
 *   `Hola Tinkay 🌿, deseo más información sobre *Bouquet Mix Floral* (Rosas rosadas) — $23.00 USD.`
 *   `🌸 Incluye: …`
 *   `🔗 https://www.tinkay.net/producto/bouquet-mix-floral?variante=TIN-BOUQUETM&ref=TNK-XXXXXX`
 * Devuelve el producto y su precio para dejarlos en los datos del pedido desde el primer mensaje.
 */
export function parsearConsultaProductoWebWhatsapp(
  texto: string | null | undefined
): { producto: string; precioProducto?: number } | null {
  const raw = String(texto || "").trim();
  if (!raw) return null;
  const m =
    raw.match(
      /deseo\s+m[aá]s\s+informaci[oó]n\s+sobre\s*:?\s*\*([^*\n]{2,160}?)\*\s*(?:\(([^)\n]{1,60})\))?\s*(?:[—–-]\s*\$\s*([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:usd)?)?/iu
    ) ||
    raw.match(
      /deseo\s+m[aá]s\s+informaci[oó]n\s+sobre\s*:?\s*([^*\n$—–]{2,160}?)\s*(?:\(([^)\n]{1,60})\))?\s*[—–-]\s*\$\s*([0-9]+(?:[.,][0-9]{1,2})?)/iu
    );
  if (!m?.[1]) return null;
  const nombre = m[1].replace(/\*/g, "").trim();
  if (!nombre || esTextoOperativoNoProducto(nombre)) return null;
  const variante = String(m[2] || "").trim();
  const producto = (variante ? `${nombre} (${variante})` : nombre).slice(0, 140);
  const precio = m[3] ? Number(m[3].replace(",", ".")) : NaN;
  return {
    producto,
    ...(Number.isFinite(precio) && precio > 0 ? { precioProducto: Number(precio.toFixed(2)) } : {}),
  };
}

/**
 * Último producto que el cliente trajo desde la Tienda Web ("Más información" o "Comprar en
 * WhatsApp") en sus mensajes, del más reciente al más antiguo.
 */
export function productoDesdeMensajesWebCliente(
  textosCliente: Array<string | null | undefined>
): { producto: string; precioProducto?: number } | null {
  for (let i = textosCliente.length - 1; i >= 0; i -= 1) {
    const t = textosCliente[i];
    const compra = parsearRetornoCompraWebWhatsapp(t);
    if (compra?.producto) {
      return {
        producto: compra.producto,
        ...(compra.precioProducto ? { precioProducto: compra.precioProducto } : {}),
      };
    }
    const consulta = parsearConsultaProductoWebWhatsapp(t);
    if (consulta) return consulta;
  }
  return null;
}

const PATRON_EQUIPO_PIDIO_DIRECCION =
  /(a\s+qu[eé]\s+direcci[oó]n|direcci[oó]n\s+de\s+(?:la\s+)?entrega|compartir\s+su\s+ubicaci[oó]n|comparta\s+su\s+ubicaci[oó]n|comparte\s+(?:por\s+favor\s+)?la\s+ubicaci[oó]n|ubicaci[oó]n\s+de\s+google\s+maps|pin\s+de\s+whatsapp|d[oó]nde\s+(?:lo|la|le|los)\s+(?:entregamos|enviamos|llevamos)|ubicaci[oó]n\s+de\s+(?:la\s+)?entrega|lugar\s+de\s+(?:la\s+)?entrega)/i;

/**
 * Mensaje amable para insistir por la ubicación de Google Maps / pin de WhatsApp
 * cuando el cliente escribió una dirección en texto sin enviar el enlace o pin.
 */
export function construirSolicitudUbicacionMapsParaEstarSeguros(): string {
  return "🙏🏼 Para estar seguros del punto exacto de entrega y validar el costo de envío, ¿me ayuda por favor compartiendo la ubicación de Google Maps o el pin de WhatsApp 📍?";
}

/**
 * Detecta si el cliente indica explícitamente que no puede o no sabe enviar la ubicación de Maps.
 */
export function clienteIndicaNoPuedeEnviarMaps(texto: string | null | undefined): boolean {
  const n = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!n || /(https?:\/\/|maps\.|waze|goo\.gl)/.test(n)) return false;
  return /\b(?:no\s+(?:tengo|puedo|se|sabria)|sin\s+(?:maps|ubicacion|gps)|no\s+me\s+(?:deja|permite))\b[\s\S]{0,40}\b(?:maps|ubicacion|pin|gps|enlace|link|compartir|enviar|mandar)\b|\bno\s+(?:se|sabria)\s+como\s+(?:enviar|mandar|compartir)\b/.test(
    n
  );
}

/**
 * ¿El cliente escribió una dirección o un lugar de entrega (sin enlace de mapa)?
 * Se usa para cotizar el envío y guardar la dirección cuando el cliente la escribe,
 * por ejemplo "Estación metro Labrador" después de "¿A qué dirección lo enviamos?".
 */
export function esDireccionEscritaPorCliente(
  texto: string | null | undefined,
  ultimoMensajeEquipo?: string | null
): boolean {
  const s = String(texto ?? "").trim();
  if (s.length < 4 || s.length > 180 || s.includes("?")) return false;
  const n = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/(https?:\/\/|maps\.|waze|goo\.gl)/.test(n)) return false;
  if (!/[a-z]{4,}/.test(n)) return false;
  if (n.split(/\s+/).length > 28) return false;
  // Respuestas de botones, horarios, fechas o pago
  if (
    /^(?:s[ií]|no|ok|okay|gracias|listo|perfecto|bueno|hoy|manana|via\s+transferencia|tarjeta|deuna|efectivo|hola|buen[oa]s)\b/.test(n) ||
    /\d{1,2}:\d{2}\s*(?:am|pm)?\s*(?:a|-)\s*\d{1,2}:\d{2}/.test(n) ||
    /^(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(n)
  ) {
    return false;
  }
  // El cliente aún no la tiene o la enviará después
  if (/\b(?:no\s+se|todavia|aun\s+no|luego|despues|mas\s+tarde|le\s+(?:envio|paso|confirmo|aviso)|ahorita|un\s+momento|espere)\b/.test(n)) {
    return false;
  }
  const lugarClaro =
    pareceDireccionOUbicacionCliente(s) ||
    /\b(?:estacion|metro|parada|ecovia|trole|centro\s+comercial|\bcc\b|mall|parque|hospital|clinica|universidad|colegio|escuela|iglesia|hotel|oficina|torre|plaza|redondel|junto\s+a|frente\s+a|diagonal\s+a|cerca\s+de)\b/.test(n);
  const equipoPidio = PATRON_EQUIPO_PIDIO_DIRECCION.test(String(ultimoMensajeEquipo ?? ""));
  if (equipoPidio) return lugarClaro || n.split(/\s+/).length <= 12;
  // Sin que se la hayan pedido: solo con señas claras de calle o sector
  return pareceDireccionOUbicacionCliente(s);
}

/** Link simple de Google Maps con el pin exacto: https://www.google.com/maps?q=lat,lng */
export function construirEnlaceMapaSimple(
  punto: { lat: number; lng: number } | null | undefined
): string | null {
  if (!punto) return null;
  const lat = Number(punto.lat);
  const lng = Number(punto.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  const fmt = (v: number) => String(Math.round(v * 1e7) / 1e7);
  return `https://www.google.com/maps?q=${fmt(lat)},${fmt(lng)}`;
}

/**
 * Pide al cliente confirmar el punto de entrega cuando lo calculamos nosotros (link corto o de
 * Street View convertido a pin, o dirección escrita ubicada en el mapa).
 */
export function construirPedidoConfirmarUbicacion(urlPinSimple: string): string {
  return `📍 ¿Nos confirma que este es el punto exacto de entrega?\n${urlPinSimple}\nSi no lo es, envíenos la ubicación correcta 🙏`;
}

/** true si los campos de venta tienen datos de un pedido (no solo el nombre del cliente). */
export function datosVentaTienenPedido(dv: DatosVentaConversacion | null | undefined): boolean {
  if (!dv) return false;
  return Boolean(
    String(dv.producto ?? "").trim() ||
      String(dv.fechaEntrega ?? "").trim() ||
      String(dv.direccionReferencia ?? "").trim() ||
      String(dv.ubicacionUrl ?? "").trim() ||
      String(dv.dedicatoriaTarjeta ?? "").trim() ||
      String(dv.quienRecibe ?? "").trim() ||
      (typeof dv.precioProducto === "number" && dv.precioProducto > 0)
  );
}

/**
 * Campos de venta a partir de un pedido guardado (fila de com_orden_taller), para editarlo
 * desde el chat: los cambios se sincronizan al mismo pedido en Pedidos y Taller.
 */
export function construirDatosVentaDesdeOrdenTaller(o: Record<string, any>): DatosVentaConversacion {
  const det = o?.ota_detalle_orden && typeof o.ota_detalle_orden === "object" ? o.ota_detalle_orden : {};
  const desg = det.desglose_valores && typeof det.desglose_valores === "object" ? det.desglose_valores : {};
  const txt = (v: unknown) => {
    const t = String(v ?? "").trim();
    return t || undefined;
  };
  const num = (v: unknown) => {
    const n = Number(v);
    return v !== null && v !== undefined && v !== "" && Number.isFinite(n) ? n : null;
  };
  const ubic = String(o?.ota_ubicacion_entrega ?? "").trim();
  const partesUbic = ubic.split(/\s+·\s+/);
  const sector = partesUbic.length > 1 ? partesUbic[0]!.trim() : undefined;
  const direccion = partesUbic.length > 1 ? partesUbic.slice(1).join(" · ").trim() : ubic;
  const dedic = String(o?.ota_dedicatoria ?? "");
  const mFirma = dedic.match(/^([\s\S]*?)\n\s*[—–]\s*([^\n]+)\s*$/);
  const destNombre = String(o?.ota_destinatario_fallecido ?? "").trim();
  const destTel = String(det.destinatario_telefono ?? "").trim();
  const items = Array.isArray(o?.ota_items) ? o.ota_items : [];
  const pago = String(o?.ota_estado_pago ?? "").trim().toUpperCase();
  const estadoCobro: EstadoCobroChatVenta =
    pago === "PAGADO" || pago === "CONVENIO_IESS"
      ? "PAGADO"
      : pago === "CREDITO" || pago === "CREDITO_PENDIENTE"
        ? "CREDITO_PENDIENTE"
        : "COTIZANDO";
  const precioProducto = num(desg.precioProductoUsd);
  const totalOrden = num(o?.ota_total_usd);
  const datos: DatosVentaConversacion = {
    codigoPedido: txt(o?.ota_codigo),
    clasificacionPedido: txt(o?.ota_clasificacion_pedido),
    producto: txt(o?.ota_producto_resumen),
    preferenciasDetalle: txt(o?.ota_colores) ?? txt(o?.ota_observaciones),
    extras: txt(o?.ota_extras),
    fotoReferenciaUrl:
      txt(det.foto_referencia_url) ?? txt(items[0]?.fotoReferenciaUrl) ?? txt(items[0]?.imagenUrl),
    fechaEntrega: txt(String(o?.ota_fecha_entrega ?? "").slice(0, 10)),
    franjaHora: txt(o?.ota_franja_horaria),
    horaExacta: txt(o?.ota_hora_especifica),
    salaServicio: txt(o?.ota_sala_servicio),
    sector,
    direccionReferencia: txt(direccion),
    ubicacionUrl: txt(o?.ota_enlace_mapa),
    sectorReparto: txt(det.sector_reparto),
    quienRecibe: txt([destNombre, destTel].filter(Boolean).join(" ")),
    nombreCliente: txt(o?.ota_cliente_solicita),
    dedicatoriaTarjeta: txt(mFirma ? mFirma[1] : dedic),
    firmaTarjeta: txt(mFirma ? mFirma[2] : undefined),
    estadoCobro,
    precioProducto,
    precioExtras: num(desg.precioExtrasUsd),
    costoEnvio: num(desg.costoEnvioUsd),
    ...(precioProducto == null && totalOrden && totalOrden > 0 ? { totalManual: totalOrden } : {}),
  };
  for (const k of Object.keys(datos) as (keyof DatosVentaConversacion)[]) {
    if (datos[k] === undefined) delete datos[k];
  }
  return datos;
}


// ------------------------------------------------------------------------------
// Mensajes de solo cortesía («gracias por todo», «muchas gracias, quedaron hermosas 🙏»)
// La IA no les responde: el chat queda con una alerta para el vendedor.
// ------------------------------------------------------------------------------

const ANCLAS_CORTESIA = new Set([
  "gracias", "graciass", "grax", "thanks", "agradezco", "agradecido", "agradecida",
  "agradecidos", "agradecidas", "agradecimiento", "bendiciones", "igualmente",
]);

const PALABRAS_RELLENO_CORTESIA = new Set([
  "muchas", "muchisimas", "mil", "muy", "mucho", "por", "todo", "toda", "todos", "su", "sus", "tu",
  "tus", "la", "las", "el", "los", "de", "del", "a", "al", "y", "e", "que", "q", "le", "les", "lo",
  "me", "nos", "mi", "mis", "usted", "ustedes", "ud", "uds", "atencion", "servicio", "ayuda",
  "amable", "amables", "gentileza", "paciencia", "hermoso", "hermosa", "hermosos", "hermosas",
  "bello", "bella", "bellos", "bellas", "lindo", "linda", "lindos", "lindas", "precioso", "preciosa",
  "preciosos", "preciosas", "flores", "arreglo", "arreglos", "ramo", "detalle", "pedido", "entrega",
  "quedo", "quedaron", "llego", "llegaron", "encanto", "encantaron", "gusto", "gustaron", "fue",
  "es", "son", "estuvo", "estuvieron", "siempre", "orden", "ordenes", "saludos", "abrazo",
  "abrazos", "dios", "bendiga", "bendigan", "igual", "tambien", "un", "una", "buen", "buena",
  "buenas", "dia", "dias", "tarde", "tardes", "noche", "noches", "feliz", "felices", "navidad",
  "ano", "nuevo", "fiestas", "senor", "senora", "senorita", "recibido", "recibi", "recibimos",
  "mama", "mami", "esposa", "hija",
  "amor", "corazon", "hasta", "pronto", "luego", "con", "ti", "trabajo", "bonito", "bonita",
  "bonitas", "bonitos", "encantada", "encantado",
]);

/**
 * true si el texto es solo un agradecimiento (sin preguntas, cifras ni pedidos nuevos).
 * Exige una palabra de gratitud («gracias», «agradezco», «bendiciones», «igualmente»):
 * «ok», «sí», «listo», «perfecto» o «excelente» pueden ser un «sí» a una pregunta de la IA:
 * si aparecen, el mensaje no se trata como cortesía y la IA responde como siempre.
 */
export function esMensajeSoloCortesia(texto: string): boolean {
  const crudo = String(texto || "").trim();
  if (!crudo || crudo.length > 160) return false;
  if (/[?¿0-9]/.test(crudo)) return false;
  const normalizado = crudo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .trim();
  const palabras = normalizado.split(/\s+/).filter(Boolean);
  if (palabras.length === 0 || palabras.length > 16) return false;
  let tieneAncla = false;
  for (const p of palabras) {
    if (ANCLAS_CORTESIA.has(p)) {
      tieneAncla = true;
      continue;
    }
    if (!PALABRAS_RELLENO_CORTESIA.has(p)) return false;
  }
  return tieneAncla;
}

const ANCLAS_CIERRE_POST_ENTREGA = new Set([
  "ok", "okay", "okey", "oki", "okis", "listo", "perfecto", "excelente", "genial",
  "super", "chevere", "recibido", "confirmado", "entendido", "maravilloso", "increible",
  "espectacular", "divino", "divina", "hermoso", "hermosa", "hermosos", "hermosas",
  "precioso", "preciosa", "lindo", "linda", "bello", "bella", "encanto", "encantaron",
  "gusto", "gustaron", "bien", "trabajo", "servicio", "amable", "amables",
]);

/**
 * true si el mensaje es solo una reacción, emoji o confirmación corta de cortesía
 * después de haber confirmado una entrega (ej. «ok», «gracias», «buen trabajo», «🙏👍»).
 * Solo se aplica sobre chats recién cerrados por entrega (sin preguntas pendientes de la IA).
 */
export function esMensajeCierrePostEntrega(texto: string): boolean {
  const crudo = String(texto || "").trim();
  if (!crudo || crudo.length > 160) return false;
  if (/[?¿0-9]/.test(crudo)) return false;
  if (esMensajeSoloCortesia(crudo)) return true;

  // Reacciones de WhatsApp registradas como "Mensaje (reaction)" o solo emojis cortos
  if (/^mensaje\s*\(\s*reaction\s*\)$/i.test(crudo)) return true;
  const sinEspaciosNiPuntuacion = crudo.replace(/[\s.,!¡…\-_~*]+/g, "");
  const sinLetras = crudo.replace(/[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9?¿]/g, "").trim();
  if (sinEspaciosNiPuntuacion.length > 0 && sinLetras.length >= sinEspaciosNiPuntuacion.length) {
    return true;
  }

  const normalizado = crudo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .trim();
  const palabras = normalizado.split(/\s+/).filter(Boolean);
  if (palabras.length === 0 || palabras.length > 14) return false;
  let tieneAncla = false;
  for (const p of palabras) {
    if (ANCLAS_CORTESIA.has(p) || ANCLAS_CIERRE_POST_ENTREGA.has(p)) {
      tieneAncla = true;
      continue;
    }
    if (!PALABRAS_RELLENO_CORTESIA.has(p)) return false;
  }
  return tieneAncla;
}


// ------------------------------------------------------------------------------
// Preguntas frecuentes (Respuestas Rápidas con "preguntas del cliente")
// ------------------------------------------------------------------------------

export const CATEGORIA_PREGUNTAS_FRECUENTES = "Preguntas frecuentes";

export interface PreguntaFrecuenteChat {
  atajo: string;
  titulo?: string | null;
  contenido: string;
  imagenUrl?: string | null;
  preguntas: string[];
}

/** Lista limpia de preguntas (una por línea, sin vacías ni repetidas, máx. 15). */
export function normalizarPreguntasCliente(valor: unknown): string[] {
  const lista = Array.isArray(valor)
    ? valor.map((v) => String(v ?? ""))
    : String(valor ?? "").split(/\r?\n/);
  const vistas = new Set<string>();
  const salida: string[] = [];
  for (const crudo of lista) {
    const t = crudo.replace(/\s+/g, " ").trim().slice(0, 160);
    if (t.length < 3) continue;
    const clave = t.toLowerCase();
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    salida.push(t);
    if (salida.length >= 15) break;
  }
  return salida;
}

const PALABRAS_VACIAS_FAQ = new Set([
  "de", "del", "la", "el", "los", "las", "un", "una", "unos", "unas", "y", "o", "a", "al", "en", "con",
  "por", "para", "que", "q", "se", "me", "mi", "mis", "su", "sus", "lo", "le", "les", "es", "son", "esta",
  "este", "eso", "hola", "buenas", "buenos", "buen", "dia", "dias", "tardes", "noches", "favor", "porfa",
  "porfavor", "xfa", "gracias", "disculpe", "disculpa", "consulta", "pregunta", "quisiera", "saber",
  "una", "ustedes", "usted", "uds", "ud", "si", "tambien", "ademas", "entonces", "bueno", "ok", "oye",
  "senor", "senora", "senorita", "estimado", "estimada", "como", "cual", "cuales", "cuanto", "ahi", "aqui",
]);

/** Une variantes de una misma palabra (pagar/pago, aceptan/reciben, tarjetas/tc). */
function raizPalabraFaq(p: string): string {
  if (/^pag(?:o|os|ar|ue|an|amos|arle|arlo|ando)$/.test(p)) return "pagar";
  if (/^(?:acept|recib|admit|manej)\w*$/.test(p)) return "aceptar";
  if (/^(?:tarjetas?|tc|tdc|visa|mastercard)$/.test(p)) return "tarjeta";
  if (/^(?:transferencias?|transferir|deposito|depositos|depositar)$/.test(p)) return "transferencia";
  if (/^(?:horarios?|hora|horas|abren|abiertos?|atienden|atencion|cierran)$/.test(p)) return "horario";
  if (/^(?:ubicad[oa]s?|ubicacion|direccion|local|tienda|quedan|encuentran)$/.test(p)) return "ubicacion";
  if (/^(?:puedo|podria|puede|pueden|podemos|posible)$/.test(p)) return "poder";
  return p.length > 4 && p.endsWith("s") ? p.slice(0, -1) : p;
}

/** Palabras clave de un texto para comparar con las preguntas frecuentes. */
export function palabrasClavePreguntaFrecuente(texto: string | null | undefined): string[] {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!norm) return [];
  const salida: string[] = [];
  for (const p of norm.split(" ")) {
    if (!p || PALABRAS_VACIAS_FAQ.has(p)) continue;
    const r = raizPalabraFaq(p);
    if (!salida.includes(r)) salida.push(r);
  }
  return salida;
}

/**
 * Busca la pregunta frecuente que el cliente hizo. Solo responde cuando el mensaje es corto y
 * trata de eso: tiene todas (o casi todas) las palabras clave de una de sus preguntas y no habla
 * mucho de otra cosa. Si el mensaje mezcla otros temas, se deja a Carolina (que también recibe
 * las preguntas frecuentes en su contexto).
 */
export function buscarPreguntaFrecuenteCliente(
  texto: string | null | undefined,
  faqs: PreguntaFrecuenteChat[] | null | undefined
): { faq: PreguntaFrecuenteChat; pregunta: string; puntaje: number } | null {
  const crudo = String(texto ?? "").trim();
  if (!crudo || crudo.length > 160 || !Array.isArray(faqs) || faqs.length === 0) return null;
  const claveMsg = palabrasClavePreguntaFrecuente(crudo);
  if (claveMsg.length === 0 || claveMsg.length > 9) return null;
  let mejor: { faq: PreguntaFrecuenteChat; pregunta: string; puntaje: number } | null = null;
  for (const faq of faqs) {
    if (!faq?.contenido?.trim()) continue;
    for (const pregunta of faq.preguntas ?? []) {
      const claveP = palabrasClavePreguntaFrecuente(pregunta);
      if (claveP.length === 0) continue;
      const comunes = claveP.filter((p) => claveMsg.includes(p)).length;
      const cobertura = comunes / claveP.length;
      const precision = comunes / claveMsg.length;
      // Preguntas de 1-2 palabras clave: deben estar todas; más largas: todas menos una.
      const coberturaMin = claveP.length <= 2 ? 1 : (claveP.length - 1) / claveP.length;
      if (cobertura < coberturaMin || precision < 0.6) continue;
      const puntaje = cobertura * 0.6 + precision * 0.4;
      if (!mejor || puntaje > mejor.puntaje) mejor = { faq, pregunta, puntaje };
    }
  }
  return mejor;
}

/** Bloque para Carolina con las preguntas frecuentes y sus respuestas aprobadas. */
export function construirBloquePreguntasFrecuentesParaAria(
  faqs: PreguntaFrecuenteChat[] | null | undefined
): string {
  const lista = (faqs ?? []).filter((f) => f?.contenido?.trim() && (f.preguntas ?? []).length > 0).slice(0, 15);
  if (lista.length === 0) return "";
  const lineas = lista.map((f) => {
    const preguntas = (f.preguntas ?? []).slice(0, 4).map((p) => `«${p}»`).join(" / ");
    const respuesta = f.contenido.replace(/\s+/g, " ").trim().slice(0, 420);
    return `- ${preguntas} → ${respuesta}`;
  });
  return (
    `\n[PREGUNTAS FRECUENTES (respuestas aprobadas por la tienda). Si el cliente pregunta algo de esto, ` +
    `responde con esta información (puedes ajustar el saludo y el tono, sin cambiar los datos) y luego ` +
    `retoma la venta. Si pregunta además por otra cosa, responde ambas:\n${lineas.join("\n")}]`
  );
}

/**
 * El cliente pregunta si se puede pagar de cierta forma ("¿puedo pagar con tarjeta?",
 * "¿aceptan transferencia?", "¿tienen link de pago?"). Es una pregunta, no la elección del pago.
 */
export function detectarConsultaMetodoPagoDisponible(
  texto: string | null | undefined
): "TARJETA" | "TRANSFERENCIA" | "GENERAL" | null {
  const norm = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s?¿]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!norm || norm.length > 160) return null;
  if (/\b(?:dedicatoria|mensaje\s+de\s+la\s+tarjeta|tarjeta\s+de\s+(?:saludo|condolencia|regalo))\b/.test(norm)) {
    return null;
  }
  const esConsulta =
    /^(?:y\s+|tambien\s+|ademas\s+)?(?:se\s+puede|puedo|podria|podemos|pueden|aceptan|acepta|reciben|recibe|tienen|tiene|hay|manejan|es\s+posible|trabajan\s+con|cobran\s+con)\b/.test(
      norm
    ) || /\b(?:aceptan|reciben|manejan)\b/.test(norm);
  if (!esConsulta) return null;
  const tarjeta = /\b(?:tarjeta|tarjetas|tc|credito|debito|visa|mastercard|link\s+de\s+pago|enlace\s+de\s+pago|plux|payphone)\b/.test(norm);
  const transferencia = /\b(?:transferencia|transferencias|deuna|deposito|banco)\b/.test(norm);
  if (tarjeta && transferencia) return "GENERAL";
  if (tarjeta) return "TARJETA";
  if (transferencia) return "TRANSFERENCIA";
  if (/\b(?:pagar|pago)\b/.test(norm) && /\b(?:formas?|maneras?|metodos?|medios?)\b/.test(norm)) return "GENERAL";
  return null;
}

/**
 * Respuesta cuando el cliente pregunta si puede pagar de cierta forma y todavía no hay un monto
 * para cobrar: primero se contesta la pregunta y después se retoma lo que falta.
 */
export function construirRespuestaMetodosPagoDisponibles(opciones: {
  tipoVenta?: string | null;
  metodo?: "TARJETA" | "TRANSFERENCIA" | "GENERAL" | null;
  faltaProducto?: boolean;
}): string {
  const esCondolencias = opciones.tipoVenta === "CONDOLENCIAS";
  const esEventos = opciones.tipoVenta === "EVENTOS";
  const inicio =
    opciones.metodo === "TARJETA"
      ? "Sí, puede pagar con tarjeta de crédito o débito mediante un enlace de pago seguro, o si prefiere, por transferencia bancaria."
      : opciones.metodo === "TRANSFERENCIA"
        ? "Sí, puede pagar por transferencia bancaria, o si prefiere, con tarjeta de crédito o débito mediante un enlace de pago seguro."
        : "Puede pagar por transferencia bancaria o con tarjeta de crédito o débito mediante un enlace de pago seguro.";
  const cierre = esEventos
    ? "Cuando tengamos lista la proforma de su evento, le enviamos los datos o el enlace para el pago."
    : opciones.faltaProducto
      ? esCondolencias
        ? "¿Me indica qué arreglo eligió? Puede tocar «Comprar» en la foto del arreglo o escribirme su nombre, y le envío los datos para el pago."
        : "¿Me indica qué arreglo eligió? Puede tocar «Comprar» en la foto del arreglo o escribirme su nombre, y le envío los datos para el pago 🌸"
      : "Cuando confirmemos su pedido, le envío los datos o el enlace para pagar.";
  const texto = `${inicio}\n\n${cierre}`;
  return esCondolencias ? texto.replace(/\p{Extended_Pictographic}\uFE0F?[ \t]?/gu, "").trim() : texto;
}

/**
 * Texto que va al taller (observaciones del pedido): colores/tallos y notas del pedido,
 * cada uno con su etiqueta para que no se confundan con las notas de la entrega.
 */
export function componerObservacionesTallerDatosVenta(
  dv: Pick<DatosVentaConversacion, "preferenciasDetalle" | "notasPedido"> | null | undefined
): string {
  const colores = String(dv?.preferenciasDetalle ?? "").trim();
  const notas = String(dv?.notasPedido ?? "").trim();
  if (colores && notas) return `Colores y tallos: ${colores}\nNotas del pedido: ${notas}`;
  if (notas) return `Notas del pedido: ${notas}`;
  return colores;
}

// =====================================================================================
// Datos de pago: siempre desde la respuesta rápida oficial /datospago
// (IA, automatización y asesoras usan el mismo texto; nadie escribe las cuentas a mano)
// =====================================================================================

export const ATAJO_RESPUESTA_DATOS_PAGO = "/datospago";

export function esAtajoRespuestaDatosPago(atajo: string | null | undefined): boolean {
  return String(atajo || "").trim().toLowerCase() === ATAJO_RESPUESTA_DATOS_PAGO;
}

/** La respuesta rápida oficial con los datos de pago (atajo /datospago), si existe y tiene texto. */
export function buscarRespuestaRapidaDatosPago<T extends { atajo: string; contenido: string }>(
  lista: T[] | null | undefined
): T | null {
  return (lista ?? []).find((r) => esAtajoRespuestaDatosPago(r.atajo) && r.contenido.trim()) ?? null;
}

/**
 * Mensaje de datos de pago a partir de la respuesta rápida /datospago. Si la respuesta no usa
 * {{total}} y hay un valor a cobrar, se antepone "Valor a pagar".
 */
export function construirMensajeDatosPagoDesdeRespuestaRapida(
  contenido: string,
  opciones: { montoTotal?: number | null; concepto?: string | null; nombre?: string | null } = {}
): string {
  const monto = Number(opciones.montoTotal);
  const tieneMonto = Number.isFinite(monto) && monto > 0;
  const usaTotal = /\{\{\s*total\s*\}\}/i.test(contenido);
  const cuerpo = interpolarRespuestaRapida(contenido, {
    total: tieneMonto ? monto : null,
    producto: opciones.concepto ?? null,
    nombre: opciones.nombre ?? null,
  }).trim();
  if (!tieneMonto || usaTotal) return cuerpo;
  const concepto = String(opciones.concepto || "").trim();
  return `Valor a pagar: *$${monto.toFixed(2)}*${concepto ? ` (${concepto})` : ""}\n\n${cuerpo}`;
}

const RE_CONTEXTO_DATOS_BANCARIOS =
  /(banco|produbanco|pichincha|cuenta\s+(?:corriente|de\s+ahorros?|ahorros?|bancaria)|\bahorros\b|\bcorriente\b|a\s+nombre\s+de|\btitular\b|transferencia|dep[oó]sito|deuna|\bruc\b)/i;

/**
 * Números de cuenta / identificación (8+ dígitos) escritos en un mensaje de pago que NO están en
 * la respuesta rápida /datospago ni los escribió el cliente. Vacío = el mensaje no tiene datos
 * bancarios escritos a mano.
 */
export function detectarDatosPagoNoOficiales(
  texto: string | null | undefined,
  opciones: { contenidoOficial?: string | null; textosCliente?: Array<string | null | undefined> } = {}
): string[] {
  const sinUrls = String(texto || "").replace(/https?:\/\/\S+/gi, " ");
  if (!RE_CONTEXTO_DATOS_BANCARIOS.test(sinUrls)) return [];
  const numeros = Array.from(new Set(sinUrls.match(/\d{8,}/g) ?? []));
  if (numeros.length === 0) return [];
  const permitidos = new Set<string>();
  for (const fuente of [opciones.contenidoOficial, ...(opciones.textosCliente ?? [])]) {
    for (const n of String(fuente || "").replace(/https?:\/\/\S+/gi, " ").match(/\d{6,}/g) ?? []) {
      permitidos.add(n);
    }
  }
  return numeros.filter((n) => !permitidos.has(n));
}
