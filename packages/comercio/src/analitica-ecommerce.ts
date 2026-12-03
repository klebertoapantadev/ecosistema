export type TipoEventoAnalitica =
  | "PAGE_VIEW"
  | "LLEGADA_WHATSAPP"
  | "REDIRECCION_WHATSAPP"
  | "REGISTRO"
  | "COMPRA"
  | "VER_PRODUCTO"
  | "INICIO_CHECKOUT";

export type OrigenTraficoAnalitica =
  | "WHATSAPP"
  | "INSTAGRAM"
  | "FACEBOOK"
  | "GOOGLE"
  | "TIKTOK"
  | "DIRECTO"
  | "REFERIDO";

export type DispositivoAnalitica = "MOVIL" | "TABLET" | "ESCRITORIO" | "DESCONOCIDO";

export type PeriodoEstadisticasPreset = "HOY" | "AYER" | "7D" | "30D" | "MES" | "TODO" | "RANGO";

export interface ResumenEstadisticasEcommerce {
  visitantesUnicos: number;
  sesiones: number;
  vistasPagina: number;
  usuariosRegistrados: number;
  registrosHistoricosTotal: number;
  compradoresUnicos: number;
  comprasTotales: number;
  comprasConfirmadas: number;
  ingresosUsd: number;
  redireccionesWhatsappClicks: number;
  redireccionesWhatsappUsuarios: number;
  llegadasDesdeWhatsappVisitas: number;
  llegadasDesdeWhatsappUsuarios: number;
  tasaRegistroPct: number;
  tasaCompraPct: number;
  tasaWhatsappSalidaPct: number;
}

export interface PuntoSerieDiariaEstadisticas {
  fecha: string;
  navegan: number;
  vistas: number;
  registrados: number;
  compran: number;
  aWhatsapp: number;
  desdeWhatsapp: number;
  ingresosUsd: number;
}

export interface ItemOrigenTrafico {
  origen: OrigenTraficoAnalitica;
  visitantes: number;
  vistas: number;
}

export interface ItemDispositivoEstadisticas {
  dispositivo: DispositivoAnalitica;
  visitantes: number;
  vistas: number;
}

export interface ItemPaginaTop {
  ruta: string;
  visitantes: number;
  vistas: number;
}

export interface ItemProductoWhatsappTop {
  etiqueta: string;
  ruta: string;
  clicks: number;
  usuarios: number;
}

export interface ItemActividadRecienteAnalitica {
  id: string;
  tipoEvento: TipoEventoAnalitica;
  ruta: string;
  origen: OrigenTraficoAnalitica;
  dispositivo: DispositivoAnalitica;
  wref: string | null;
  refWeb: string | null;
  contexto: string | null;
  creadoEn: string;
}

export interface EstadisticasEcommerceData {
  negocio: string;
  desde: string;
  hasta: string;
  resumen: ResumenEstadisticasEcommerce;
  serieDiaria: PuntoSerieDiariaEstadisticas[];
  origenesTrafico: ItemOrigenTrafico[];
  dispositivos: ItemDispositivoEstadisticas[];
  paginasTop: ItemPaginaTop[];
  productosWhatsappTop: ItemProductoWhatsappTop[];
  actividadReciente: ItemActividadRecienteAnalitica[];
}

const CLAVE_VISITANTE_ANA = "eco_ana_visitante_v1";
const CLAVE_SESION_ANA = "eco_ana_sesion_v1";
const CLAVE_ORIGEN_SESION_ANA = "eco_ana_origen_sesion_v1";
const CLAVE_LLEGADA_WA_SESION = "eco_ana_llegada_wa_reg_v1";

function generarIdSeguro(prefijo: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function obtenerIdentidadAnaliticaNavegador(negocio: string = "tinkay"): {
  visitanteId: string;
  sesionId: string;
} {
  if (typeof window === "undefined") {
    return { visitanteId: "ssr", sesionId: "ssr" };
  }

  let visitanteId = "";
  try {
    visitanteId =
      window.localStorage.getItem(CLAVE_VISITANTE_ANA) ||
      window.localStorage.getItem(`eco_chat_conv_${negocio}`) ||
      "";
    if (!visitanteId || visitanteId.length < 6) {
      visitanteId = generarIdSeguro("vis");
    }
    window.localStorage.setItem(CLAVE_VISITANTE_ANA, visitanteId);
  } catch {
    visitanteId = generarIdSeguro("vis");
  }

  let sesionId = "";
  try {
    sesionId = window.sessionStorage.getItem(CLAVE_SESION_ANA) || "";
    if (!sesionId || sesionId.length < 6) {
      sesionId = generarIdSeguro("ses");
      window.sessionStorage.setItem(CLAVE_SESION_ANA, sesionId);
    }
  } catch {
    sesionId = generarIdSeguro("ses");
  }

  return { visitanteId, sesionId };
}

export function detectarDispositivoNavegador(): DispositivoAnalitica {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "DESCONOCIDO";
  }
  const ua = (navigator.userAgent || "").toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    return "TABLET";
  }
  if (
    /mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/i.test(ua) ||
    window.innerWidth <= 768
  ) {
    return "MOVIL";
  }
  return "ESCRITORIO";
}

export interface ContextoOrigenDetectado {
  origen: OrigenTraficoAnalitica;
  esLlegadaWhatsapp: boolean;
  wref: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
}

export function detectarOrigenTraficoNavegador(): ContextoOrigenDetectado {
  if (typeof window === "undefined") {
    return {
      origen: "DIRECTO",
      esLlegadaWhatsapp: false,
      wref: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      referrer: null,
    };
  }

  const params = new URLSearchParams(window.location.search || "");
  const wrefRaw = (params.get("wref") || "").trim().toUpperCase();
  const wref = wrefRaw && /^WA-[A-Z0-9_-]{3,24}$/i.test(wrefRaw) ? wrefRaw : wrefRaw || null;
  const utmSource = (params.get("utm_source") || "").trim() || null;
  const utmMedium = (params.get("utm_medium") || "").trim() || null;
  const utmCampaign = (params.get("utm_campaign") || "").trim() || null;
  const refParam = (params.get("ref") || "").trim().toLowerCase();
  const fbclid = params.get("fbclid");
  const gclid = params.get("gclid");
  const referrerRaw = (typeof document !== "undefined" ? document.referrer : "") || "";
  const refLower = referrerRaw.toLowerCase();
  const srcLower = (utmSource || "").toLowerCase();
  const medLower = (utmMedium || "").toLowerCase();

  let hostActual = "";
  try {
    hostActual = window.location.hostname.toLowerCase();
  } catch {
    hostActual = "";
  }

  const esReferrerExterno =
    Boolean(referrerRaw) && (!hostActual || !refLower.includes(hostActual));

  const esLlegadaWhatsapp =
    Boolean(wref) ||
    srcLower.includes("whatsapp") ||
    srcLower === "wa" ||
    medLower.includes("whatsapp") ||
    refParam === "wa" ||
    refParam === "whatsapp" ||
    refLower.includes("whatsapp.com") ||
    refLower.includes("wa.me");

  let origen: OrigenTraficoAnalitica = "DIRECTO";
  if (esLlegadaWhatsapp) {
    origen = "WHATSAPP";
  } else if (
    srcLower.includes("instagram") ||
    srcLower === "ig" ||
    refLower.includes("instagram.com") ||
    refLower.includes("l.instagram.com")
  ) {
    origen = "INSTAGRAM";
  } else if (
    srcLower.includes("facebook") ||
    srcLower === "fb" ||
    Boolean(fbclid) ||
    refLower.includes("facebook.com") ||
    refLower.includes("fb.com")
  ) {
    origen = "FACEBOOK";
  } else if (
    srcLower.includes("tiktok") ||
    refLower.includes("tiktok.com")
  ) {
    origen = "TIKTOK";
  } else if (
    srcLower.includes("google") ||
    Boolean(gclid) ||
    refLower.includes("google.")
  ) {
    origen = "GOOGLE";
  } else if (esReferrerExterno || Boolean(utmSource)) {
    origen = "REFERIDO";
  }

  // Recordar origen inicial de la sesión si ahora es navegación interna DIRECTO
  try {
    if (origen !== "DIRECTO") {
      window.sessionStorage.setItem(CLAVE_ORIGEN_SESION_ANA, origen);
    } else {
      const guardado = window.sessionStorage.getItem(CLAVE_ORIGEN_SESION_ANA) as
        | OrigenTraficoAnalitica
        | null;
      if (guardado) {
        origen = guardado;
      }
    }
  } catch {
    // Ignorar storage bloqueado
  }

  return {
    origen,
    esLlegadaWhatsapp,
    wref,
    utmSource,
    utmMedium,
    utmCampaign,
    referrer: esReferrerExterno ? referrerRaw.slice(0, 300) : null,
  };
}

export function yaRegistroLlegadaWhatsappEnSesion(wref: string | null): boolean {
  if (typeof window === "undefined") return false;
  try {
    const marca = wref || "generic_wa";
    return window.sessionStorage.getItem(CLAVE_LLEGADA_WA_SESION) === marca;
  } catch {
    return false;
  }
}

export function marcarLlegadaWhatsappEnSesion(wref: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const marca = wref || "generic_wa";
    window.sessionStorage.setItem(CLAVE_LLEGADA_WA_SESION, marca);
  } catch {
    // Ignorar
  }
}

let ultimoRegistroWaMs = 0;

export function registrarRedireccionWhatsappNavegador(params: {
  negocio?: string;
  ruta?: string;
  refWeb?: string | null;
  wref?: string | null;
  ubicacion?: string;
  productoNombre?: string | null;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlDestino?: string | null;
}): void {
  if (typeof window === "undefined") return;
  const ahora = Date.now();
  if (ahora - ultimoRegistroWaMs < 1000) return;
  ultimoRegistroWaMs = ahora;

  despacharEventoAnaliticaNavegador({
    negocio: params.negocio || "tinkay",
    tipoEvento: "REDIRECCION_WHATSAPP",
    ruta: params.ruta || window.location.pathname || "/",
    refWeb: params.refWeb ?? null,
    wref: params.wref ?? null,
    detalle: {
      ubicacion: params.ubicacion || "Botón WhatsApp",
      ...(params.productoNombre ? { productoNombre: params.productoNombre } : {}),
      ...(params.productoSlug ? { productoSlug: params.productoSlug } : {}),
      ...(params.varianteNombre ? { varianteNombre: params.varianteNombre } : {}),
      ...(params.pvp != null ? { pvp: params.pvp } : {}),
      ...(params.urlDestino ? { urlDestino: params.urlDestino.slice(0, 300) } : {}),
    },
  });
}

export function despacharEventoAnaliticaNavegador(params: {
  negocio?: string;
  tipoEvento: TipoEventoAnalitica;
  ruta?: string;
  origen?: OrigenTraficoAnalitica;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  wref?: string | null;
  refWeb?: string | null;
  detalle?: Record<string, unknown>;
}): void {
  if (typeof window === "undefined") return;
  const negocio = params.negocio || "tinkay";
  const { visitanteId, sesionId } = obtenerIdentidadAnaliticaNavegador(negocio);
  const ctxOrigen = detectarOrigenTraficoNavegador();
  const dispositivo = detectarDispositivoNavegador();
  const ruta = params.ruta || window.location.pathname || "/";

  const payload = {
    negocio,
    tipoEvento: params.tipoEvento,
    visitanteId,
    sesionId,
    ruta,
    origen: params.origen || ctxOrigen.origen,
    utmSource: params.utmSource ?? ctxOrigen.utmSource,
    utmMedium: params.utmMedium ?? ctxOrigen.utmMedium,
    utmCampaign: params.utmCampaign ?? ctxOrigen.utmCampaign,
    wref: params.wref ?? ctxOrigen.wref,
    refWeb: params.refWeb ?? null,
    dispositivo,
    detalle: {
      ...(ctxOrigen.referrer ? { referrer: ctxOrigen.referrer } : {}),
      ...(params.detalle || {}),
    },
  };

  const cuerpo = JSON.stringify(payload);
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([cuerpo], { type: "application/json" });
      if (navigator.sendBeacon("/api/analitica/evento", blob)) {
        return;
      }
    }
  } catch {
    // Fallback fetch keepalive
  }

  void fetch("/api/analitica/evento", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: cuerpo,
    keepalive: true,
  }).catch(() => {});
}
