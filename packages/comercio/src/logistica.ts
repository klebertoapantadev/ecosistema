// Motor común e isomórfico de cobertura geográfica, polígonos de Pichincha,
// extracción universal de enlaces de mapas (Google Maps, Apple Maps, Waze) y
// cálculo tarifario de servicio a domicilio (PLT-008 / PLT-009 / TNK-002).
// Nota: Cero imports de `next/*` para ser consumible en Web, Server Actions, MCP y Capacitor.

export type ModoCobroZona = "GRATIS" | "TARIFA_FIJA" | "POR_KM";

export interface CoordenadaGeo {
  lat: number;
  lng: number;
}

export interface ConfiguracionDespachoProgramadoZona {
  tarifaUsd: number;
  /** Hora límite en Ecuador (HH:MM, ej. "11:59") para incluir el pedido en la entrega de HOY */
  horaCorteMismoDia: string;
  franjaCodigo: string;
  franjaEtiqueta: string;
  motivoCliente?: string;
}

export interface AlternativaEconomicaChat {
  zonaId: string;
  zonaNombre: string;
  tarifaUsd: number;
  horaCorteMismoDia: string;
  franjaCodigo: string;
  franjaEtiqueta: string;
  aplicaHoy: boolean;
  disponibilidadTexto: string;
}

/**
 * Sector de reparto (Norte, Sur, Cumbayá…): agrupa las entregas para organizar las rutas.
 * Es independiente de las zonas de cobro: no cambia la tarifa de envío.
 */
export interface SectorRepartoLogistica {
  id: string;
  nombre: string;
  color: string;
  activo: boolean;
  /** Prioridad al clasificar si un punto cae en dos sectores (menor = se evalúa primero). */
  orden: number;
  /** Parroquias o barrios que identifican el sector cuando la entrega no tiene coordenadas. */
  parroquias: string[];
  /** Vértices del polígono como pares [lat, lng] */
  poligono: [number, number][];
}

export interface ZonaCoberturaLogistica {
  id: string;
  codigo: string;
  nombre: string;
  provincia: string;
  modoCobro: ModoCobroZona;
  tarifaFija: number;
  prioridad: number;
  activo: boolean;
  color: string;
  sectoresReferencia: string[];
  /** Vértices del polígono expresados como pares [lat, lng] */
  poligono: [number, number][];
  /** Si es true, no altera la tarifa estándar del e-commerce; solo se ofrece como alternativa económica en chats (WhatsApp / Chat Web) */
  soloChat?: boolean;
  /** Regla de despacho programado para zonas económicas satélite (ej. Hub Sur/Valle $5 en Rango C) */
  despachoProgramado?: ConfiguracionDespachoProgramadoZona | null;
}

export interface FranjaHorarioReparto {
  id: string;
  codigo: string;
  etiqueta: string;
  horaInicio: string;
  horaFin: string;
  activo: boolean;
  cupoMaximo?: number | null;
}

export type TipoRecurrenciaFechaEspecial =
  | "FECHA_EXACTA"
  | "ANUAL_MES_DIA"
  | "SEGUNDO_DOMINGO_MAYO";

/** Retorna true si fechaIso (YYYY-MM-DD) cae en el 2.º domingo de mayo (Día de la Madre Ecuador). */
export function esSegundoDomingoDeMayo(fechaIso?: string | null): boolean {
  const f = String(fechaIso || "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  const [y, m, d] = f.split("-").map(Number);
  if (!y || m !== 5 || !d || d < 8 || d > 14) return false;
  const dt = new Date(Date.UTC(y, 4, d, 12, 0, 0));
  return dt.getUTCDay() === 0;
}

export interface FechaEspecialReparto {
  id: string;
  nombre: string;
  tipoRecurrencia: TipoRecurrenciaFechaEspecial;
  /** Formato YYYY-MM-DD (cuando tipoRecurrencia === 'FECHA_EXACTA') */
  fechaInicio?: string | null;
  /** Formato YYYY-MM-DD (opcional; si se omite se asume igual a fechaInicio) */
  fechaFin?: string | null;
  /** Formato MM-DD (cuando tipoRecurrencia === 'ANUAL_MES_DIA', ej. '02-14') */
  mesDia?: string | null;
  cerradoTotal: boolean;
  permitirHoraExacta: boolean;
  franjas: FranjaHorarioReparto[];
  notaCliente?: string | null;
  activo: boolean;
}

export interface ConfiguracionHorariosReparto {
  permitirHoraExacta: boolean;
  antelacionMinimaMinutos: number;
  horaCorteMismoDia: string;
  franjasDefecto: FranjaHorarioReparto[];
  fechasEspeciales: FechaEspecialReparto[];
}

export interface ResultadoHorariosRepartoFecha {
  negocio: string;
  fecha: string;
  esFechaEspecial: boolean;
  nombreFechaEspecial: string | null;
  cerradoTotal: boolean;
  permitirHoraExacta: boolean;
  recargoHoraExactaUsd: number;
  horaCorteMismoDia: string;
  notaCliente: string | null;
  franjas: FranjaHorarioReparto[];
}

export type TipoUbicacionFrecuente =
  | "FUNERARIA"
  | "CEMENTERIO"
  | "IGLESIA"
  | "HOSPITAL"
  | "OTRO";

export interface UbicacionFrecuenteLogistica {
  id: string;
  nombre: string;
  tipo: TipoUbicacionFrecuente;
  /** Etiqueta corta (<= 20 caracteres) para botones interactivos de WhatsApp */
  etiquetaBoton?: string;
  /** Marca o cadena para desambiguar múltiples sedes (ej. "Sociedad Funeraria Nacional", "Memorial") */
  grupoMarca?: string;
  /** Aliases, abreviaturas y nombres coloquiales (ej. "SFN 18 de septiembre") */
  aliases: string[];
  /** Dirección referencial legible (calle, barrio, parroquia) */
  direccion: string;
  /** Sector o parroquia corta */
  sector: string;
  /** Enlace oficial de Google Maps */
  urlMaps: string;
  latitud: number;
  longitud: number;
  /** Tarifa fija de envío en USD para esta funeraria/ubicación (0 = gratis; null/undefined = cálculo automático GPS) */
  tarifaEnvioUsd?: number | null;
  activo: boolean;
}

export interface ResultadoBusquedaUbicacionFrecuente {
  coincidencia: UbicacionFrecuenteLogistica | null;
  aliasCoincidente: string | null;
  /** Cuando el cliente menciona una marca con varias sedes sin especificar cuál (ej. solo "SFN") */
  ambiguas: UbicacionFrecuenteLogistica[];
  marcaAmbigua: string | null;
}

export interface ConfiguracionLogisticaNegocio {
  negocio: string;
  activo: boolean;
  origenNombre: string;
  origenDireccion: string;
  origenMapaUrl: string;
  origenLat: number;
  origenLng: number;
  zonaGratisNombre: string;
  etiquetaEnvioGratis: string;
  tarifaPorKm: number;
  subsidioBaseUsd: number;
  recargoMinimoExtra: number;
  tarifaBaseNoIncluido: number;
  recargoHoraExacta: number;
  radioMaximoKm: number;
  factorVialRespaldo: number;
  permitirRetiroLocal: boolean;
  /** Si es true, la etiqueta visible al cliente incluye la distancia vial en km (nunca la fórmula interna) */
  mostrarKilometrosCliente: boolean;
  /** Si es true, la zona de cobertura gratuita aplica exclusivamente a clientes registrados; visitantes sin cuenta pagan tarifa mínima + costo por km */
  envioGratisSoloRegistrados?: boolean;
  /** Tarifa mínima base en USD para compradores no registrados (default: $1.00) */
  tarifaBaseNoRegistradoUsd?: number;
  /** Costo por km en USD para compradores no registrados (default: $0.50) */
  tarifaPorKmNoRegistradoUsd?: number;
  /** Configuración de rangos de horarios por defecto y calendario de fechas especiales */
  horariosReparto?: ConfiguracionHorariosReparto;
  /** Inventario de funerarias y ubicaciones frecuentes reconocibles por nombre/alias sin enlace GPS */
  ubicacionesFrecuentes?: UbicacionFrecuenteLogistica[];
  /** Sectores de reparto para organizar las entregas (no cambian la tarifa de envío) */
  sectoresReparto?: SectorRepartoLogistica[];
  zonas: ZonaCoberturaLogistica[];
  actualizadoEn?: string | null;
}

export interface DetalleDireccionGeoespacial {
  /** Resumen legible listo para autocompletar dirección de entrega (ej. "Av. Rodrigo de Chávez, Villaflora, Parroquia Chimbacalle, Quito") */
  resumenDireccion: string;
  /** Calle principal, intersección, numeración o edificio/lugar detectado */
  callePrincipal?: string;
  /** Barrio, sector, ciudadela o urbanización */
  sectorBarrio?: string;
  /** Parroquia urbana o rural (ej. Chimbacalle, Iñaquito, Cumbayá, Nayón, Tumbaco) */
  parroquia?: string;
  /** Cantón o ciudad (ej. Quito, Sangolquí) */
  ciudad?: string;
  /** Provincia (ej. Pichincha) */
  provincia?: string;
  /** Código postal referencial si existe (ej. 170111) */
  codigoPostal?: string;
  /** Cadena completa devuelta por el geocodificador */
  direccionCompleta?: string;
}

export interface OpcionesCotizacionEnvio {
  config: ConfiguracionLogisticaNegocio;
  destino: CoordenadaGeo;
  distanciaVialKm?: number;
  fuenteDistancia?: "OSRM" | "ESTIMACION_VIAL";
  rutaGeometria?: [number, number][];
  detalleDireccion?: DetalleDireccionGeoespacial | null;
  /** Si el producto incluye envío gratis dentro de la zona por defecto (default: true) */
  deliveryIncluidoProducto?: boolean;
  /** Recargo adicional específico del producto (ej. furgoneta para pedestal monumental) */
  recargoLogisticoProducto?: number;
  /** Si el cliente eligió retirar directamente en el taller físico */
  retiroEnLocal?: boolean;
  /** Indica si el comprador cuenta con registro/membresía activa en el negocio (default: true). Si es false y envioGratisSoloRegistrados está activo, se cobra tarifaBaseNoRegistradoUsd + tarifaPorKmNoRegistradoUsd * km */
  clienteRegistrado?: boolean;
  /** Alternativa económica programada exclusiva para chats (no altera la tarifa del e-commerce) */
  alternativaEconomicaChat?: AlternativaEconomicaChat | null;
  /** Reloj Ecuador opcional para pruebas deterministas de corte horario en zonas programadas */
  ahoraEcuador?: { fecha: string; hora: string };
}

export interface ResultadoCotizacionEnvio {
  ok: boolean;
  dentroCobertura: boolean;
  reglaAplicada:
    | "RETIRO_LOCAL"
    | "ZONA_GRATIS"
    | "TARIFA_BASE_PRODUCTO"
    | "ZONA_TARIFA_FIJA"
    | "CALCULO_POR_KM"
    | "TARIFA_NO_REGISTRADO_KM"
    | "FUERA_DE_COBERTURA";
  clienteRegistrado?: boolean;
  /** Alternativa económica programada exclusiva para chats (no altera la tarifa del e-commerce) */
  alternativaEconomicaChat?: AlternativaEconomicaChat | null;
  /** Costo que pagaría un cliente registrado en este mismo destino (para mostrar el beneficio de registrarse) */
  costoSiFueraRegistradoUsd?: number;
  /** Ahorro directo en envío si el visitante crea su cuenta gratuita */
  ahorroPorRegistrarseUsd?: number;
  origen: CoordenadaGeo;
  destino: CoordenadaGeo;
  zonaDetectada: {
    id: string;
    codigo: string;
    nombre: string;
    modoCobro: ModoCobroZona;
  } | null;
  /** Cuando un punto cae en 2 o más polígonos activos solapados, lista todas las áreas evaluadas (gana la tarifa más baja) */
  zonasCoincidentes?: Array<{
    id: string;
    codigo: string;
    nombre: string;
    modoCobro: ModoCobroZona;
    costoTotalEnvio: number;
  }>;
  distanciaLinealKm: number;
  distanciaVialKm: number;
  fuenteDistancia: "OSRM" | "ESTIMACION_VIAL";
  costoBaseEnvio: number;
  recargoProducto: number;
  costoTotalEnvio: number;
  etiquetaResumen: string;
  formulaDetalle: string;
  rutaGeometria?: [number, number][];
  urlGoogleMapsDestino: string;
  /** Calles, sector/barrio y parroquia obtenidos por geocodificación inversa del pin o enlace */
  detalleDireccion?: DetalleDireccionGeoespacial | null;
  /** Sector de reparto donde cae el destino (organiza las entregas; no cambia la tarifa) */
  sectorReparto?: { id: string; nombre: string; color: string } | null;
}

export interface SugerenciaDireccionMapa {
  nombreCorto: string;
  direccionCompleta: string;
  lat: number;
  lng: number;
}

export const COORDENADAS_TALLER_TINKAY_DEFECTO: CoordenadaGeo = {
  lat: -0.1648075,
  lng: -78.466175,
};

export const URL_TIENDA_TINKAY_DEFECTO = "https://maps.app.goo.gl/D56gQohzuwha4sLf8";

/**
 * Inventario semilla de las 15 funerarias y camposantos más frecuentes en Quito
 * con coordenadas verificadas desde Google Maps y aliases coloquiales (ej. "SFN 18 de septiembre").
 */
export const UBICACIONES_FRECUENTES_FUNERARIAS_QUITO: UbicacionFrecuenteLogistica[] = [
  {
    id: "fun-monteolivo-norte",
    nombre: "Camposanto Monteolivo (Norte / Simón Bolívar)",
    tipo: "CEMENTERIO",
    etiquetaBoton: "Monteolivo Norte",
    grupoMarca: "Monteolivo",
    aliases: [
      "Monteolivo",
      "Camposanto Monteolivo",
      "Monteolivo Norte",
      "Monteolivo Simón Bolívar",
      "Monteolivo de la Simón Bolívar",
      "Monteolivo Monteserrín",
      "Parque Cementerio Monteolivo",
      "Cementerio Monteolivo",
    ],
    direccion: "Av. Simón Bolívar (Monteserrín), Parroquia Iñaquito, Quito",
    sector: "Monteserrín / Iñaquito",
    urlMaps: "https://maps.app.goo.gl/LoTFSCP7ecWjNJsS6",
    latitud: -0.1647471,
    longitud: -78.4528934,
    activo: true,
  },
  {
    id: "fun-monteolivo-sur",
    nombre: "Monteolivo Sur Camposanto",
    tipo: "CEMENTERIO",
    etiquetaBoton: "Monteolivo Sur",
    grupoMarca: "Monteolivo",
    aliases: [
      "Monteolivo Sur",
      "Camposanto Monteolivo Sur",
      "Monteolivo Sur Camposanto",
      "Monteolivo Turubamba",
      "Cementerio Monteolivo Sur",
    ],
    direccion: "Av. Simón Bolívar, Turubamba, Sur de Quito",
    sector: "Turubamba / Sur",
    urlMaps: "https://maps.app.goo.gl/JEiJmop9c5ganPB4A",
    latitud: -0.3514889,
    longitud: -78.5227706,
    activo: true,
  },
  {
    id: "fun-casa-giron-monteolivo",
    nombre: "Funeraria Casa Girón - Monteolivo (6 de Diciembre)",
    tipo: "FUNERARIA",
    etiquetaBoton: "Girón 6 Diciembre",
    grupoMarca: "Casa Girón",
    aliases: [
      "Funeraria Casa Girón Monteolivo",
      "Casa Girón Monteolivo",
      "Casa Girón 6 de Diciembre",
      "Casa Girón Norte",
      "Casa Girón Kennedy",
      "Funeraria Girón Monteolivo",
    ],
    direccion: "Av. 6 de Diciembre, Cooperativa Monserrat, Parroquia Kennedy, Quito",
    sector: "Kennedy / Norte",
    urlMaps: "https://maps.app.goo.gl/WBv98ufbxsssZa5E7",
    latitud: -0.1225118,
    longitud: -78.4783838,
    activo: true,
  },
  {
    id: "fun-memorial-rio-coca",
    nombre: "Memorial Río Coca",
    tipo: "FUNERARIA",
    etiquetaBoton: "Memorial Río Coca",
    grupoMarca: "Memorial",
    aliases: [
      "Memorial Río Coca",
      "Memorial Rio Coca",
      "Funeraria Memorial Río Coca",
      "Funeraria Memorial Rio Coca",
      "Memorial Eloy Alfaro",
      "Memorial Jipijapa",
      "Memorial Los Laureles",
    ],
    direccion: "Av. Río Coca, Los Laureles, Parroquia Jipijapa, Quito",
    sector: "Río Coca / Jipijapa",
    urlMaps: "https://maps.app.goo.gl/SYuY8J1uUkEjHeiv9",
    latitud: -0.1640958,
    longitud: -78.4692765,
    activo: true,
  },
  {
    id: "fun-memorial-america",
    nombre: "Funeraria Memorial (Av. América)",
    tipo: "FUNERARIA",
    etiquetaBoton: "Memorial Av América",
    grupoMarca: "Memorial",
    aliases: [
      "Funeraria Memorial América",
      "Memorial Av América",
      "Memorial América",
      "Memorial Villalengua",
      "Memorial Rumipamba",
      "Memorial Voz de los Andes",
    ],
    direccion: "Av. América y Villalengua, Voz de los Andes, Parroquia Rumipamba, Quito",
    sector: "Av. América / Rumipamba",
    urlMaps: "https://maps.app.goo.gl/N4xUefbXqhSZeF1m7",
    latitud: -0.1720129,
    longitud: -78.4906737,
    activo: true,
  },
  {
    id: "fun-los-lirios",
    nombre: "Funeraria Los Lirios",
    tipo: "FUNERARIA",
    etiquetaBoton: "Funeraria Los Lirios",
    aliases: [
      "Funeraria Los Lirios",
      "Los Lirios",
      "Funeraria Lirios",
      "Lirios Av América",
      "Los Lirios Granda Centeno",
    ],
    direccion: "Av. América, Granda Centeno, Parroquia Rumipamba, Quito",
    sector: "Granda Centeno / Rumipamba",
    urlMaps: "https://maps.app.goo.gl/PLjQDprn2v4refKC6",
    latitud: -0.1730673,
    longitud: -78.4925265,
    activo: true,
  },
  {
    id: "fun-exequiales-iess",
    nombre: "Exequiales IESS (Río Coca)",
    tipo: "FUNERARIA",
    etiquetaBoton: "Exequiales IESS",
    aliases: [
      "Exequiales IESS",
      "Funeraria IESS",
      "Funeraria del IESS",
      "IESS Río Coca",
      "IESS Rio Coca",
      "Salas de Velación IESS",
      "Camposanto IESS",
      "Velación IESS",
    ],
    direccion: "Av. Río Coca, Los Laureles, Parroquia Jipijapa, Quito",
    sector: "Río Coca / Jipijapa",
    urlMaps: "https://maps.app.goo.gl/1RbphEQeGVqry4WHA",
    latitud: -0.1649558,
    longitud: -78.4685166,
    activo: true,
  },
  {
    id: "fun-teran",
    nombre: "Funeraria Terán",
    tipo: "FUNERARIA",
    etiquetaBoton: "Funeraria Terán",
    aliases: [
      "Funeraria Terán",
      "Funeraria Teran",
      "Terán Av América",
      "Terán San Juan",
      "Terán Miraflores",
      "Salas de Velación Terán",
    ],
    direccion: "Av. América, Miraflores Bajo, Parroquia San Juan, Quito",
    sector: "Miraflores / San Juan",
    urlMaps: "https://maps.app.goo.gl/Dbnjj3r2b9bF7HL76",
    latitud: -0.2043952,
    longitud: -78.5022765,
    activo: true,
  },
  {
    id: "fun-sfn-18-septiembre",
    nombre: "Sociedad Funeraria Nacional (Av. 18 de Septiembre)",
    tipo: "FUNERARIA",
    etiquetaBoton: "SFN 18 de Septiembre",
    grupoMarca: "Sociedad Funeraria Nacional",
    aliases: [
      "SFN 18 de septiembre",
      "Sociedad Funeraria Nacional 18 de septiembre",
      "Funeraria Nacional 18 de septiembre",
      "SFN Matriz",
      "SFN Centro",
      "SFN Larrea",
      "SFN San Juan",
      "Funeraria Nacional matriz",
      "Funeraria Nacional centro",
      "18 de septiembre SFN",
    ],
    direccion: "Av. 18 de Septiembre, Larrea, Parroquia San Juan, Quito",
    sector: "Larrea / San Juan",
    urlMaps: "https://maps.app.goo.gl/d6bhZ4bcLHkNup8g7",
    latitud: -0.2049194,
    longitud: -78.5021051,
    activo: true,
  },
  {
    id: "fun-sfn-salas-velacion",
    nombre: "SFN Salas de Velación (18 de Septiembre)",
    tipo: "FUNERARIA",
    etiquetaBoton: "SFN Salas Velación",
    grupoMarca: "Sociedad Funeraria Nacional",
    aliases: [
      "SFN Salas de Velación",
      "Salas de Velación SFN",
      "SFN Salas de Velación 18 de septiembre",
      "Salas de Velación 18 de septiembre",
      "Salas de Velación Sociedad Funeraria Nacional",
      "SFN Amarilis",
    ],
    direccion: "Av. 18 de Septiembre (Salas de Velación), Larrea, Parroquia San Juan, Quito",
    sector: "Larrea / San Juan",
    urlMaps: "https://maps.app.goo.gl/HZifAvT6vsSiA1pE7",
    latitud: -0.2050394,
    longitud: -78.5011071,
    activo: true,
  },
  {
    id: "fun-sfn-eloy-alfaro",
    nombre: "Sociedad Funeraria Nacional (Eloy Alfaro / Norte)",
    tipo: "FUNERARIA",
    etiquetaBoton: "SFN Eloy Alfaro",
    grupoMarca: "Sociedad Funeraria Nacional",
    aliases: [
      "SFN Eloy Alfaro",
      "SFN Norte",
      "SFN Río Coca",
      "SFN Rio Coca",
      "SFN Jipijapa",
      "SFN Laureles",
      "Sociedad Funeraria Nacional Eloy Alfaro",
      "Sociedad Funeraria Nacional Norte",
      "Sociedad Funeraria Nacional Río Coca",
      "Funeraria Nacional Eloy Alfaro",
      "Funeraria Nacional Norte",
    ],
    direccion: "Av. General Eloy Alfaro, Los Laureles, Parroquia Jipijapa, Quito",
    sector: "Eloy Alfaro / Jipijapa",
    urlMaps: "https://maps.app.goo.gl/fHfYAYqFem9TpU6u5",
    latitud: -0.1633007,
    longitud: -78.4678913,
    activo: true,
  },
  {
    id: "fun-casa-giron-12-octubre",
    nombre: "Casa Girón Funeraria (Av. 12 de Octubre)",
    tipo: "FUNERARIA",
    etiquetaBoton: "Casa Girón 12 Oct",
    grupoMarca: "Casa Girón",
    aliases: [
      "Casa Girón",
      "Casa Girón Funeraria",
      "Funeraria Casa Girón",
      "Casa Girón 12 de Octubre",
      "Casa Girón Matriz",
      "Casa Girón Mariscal",
      "Casa Girón Floresta",
      "Girón 12 de Octubre",
    ],
    direccion: "Av. 12 de Octubre, Parroquia Mariscal Sucre, Quito",
    sector: "Mariscal Sucre / 12 de Octubre",
    urlMaps: "https://maps.app.goo.gl/vhet1mxKPu4VimK48",
    latitud: -0.207629,
    longitud: -78.4899293,
    activo: true,
  },
  {
    id: "fun-casa-giron-sur",
    nombre: "Casa Girón Sur Funeraria (Quitumbe)",
    tipo: "FUNERARIA",
    etiquetaBoton: "Casa Girón Sur",
    grupoMarca: "Casa Girón",
    aliases: [
      "Casa Girón Sur",
      "Casa Girón Sur Funeraria",
      "Funeraria Casa Girón Sur",
      "Casa Girón Quitumbe",
      "Casa Girón Otoya Ñan",
      "Girón Sur",
    ],
    direccion: "Av. Otoya Ñan, Ejército Nacional, Parroquia Quitumbe, Sur de Quito",
    sector: "Quitumbe / Sur",
    urlMaps: "https://maps.app.goo.gl/P2Fi23deSYCtv2YZ8",
    latitud: -0.3011202,
    longitud: -78.5447574,
    activo: true,
  },
  {
    id: "fun-de-la-paz",
    nombre: "Funeraria de la Paz",
    tipo: "FUNERARIA",
    etiquetaBoton: "Funeraria de la Paz",
    aliases: [
      "Funeraria de la Paz",
      "Funeraria La Paz",
      "De la Paz Av América",
      "Funeraria Paz",
    ],
    direccion: "Av. América, Parroquia Rumipamba, Quito",
    sector: "Av. América / Rumipamba",
    urlMaps: "https://maps.app.goo.gl/M91EF5VBHcCc61RQ7",
    latitud: -0.1795481,
    longitud: -78.4941022,
    activo: true,
  },
  {
    id: "fun-vidanova",
    nombre: "Casa Funeraria Vidanova",
    tipo: "FUNERARIA",
    etiquetaBoton: "Funeraria Vidanova",
    aliases: [
      "Casa Funeraria Vidanova",
      "Funeraria Vidanova",
      "Vidanova",
      "Vida Nova",
      "Funeraria Vida Nova",
      "Vidanova República",
    ],
    direccion: "Av. de la República, Voz de los Andes, Parroquia Rumipamba, Quito",
    sector: "Av. República / Rumipamba",
    urlMaps: "https://maps.app.goo.gl/BnExJ9wVmSSQcyUa7",
    latitud: -0.1769027,
    longitud: -78.4925296,
    activo: true,
  },
];

export function normalizarUbicacionesFrecuentes(
  raw: unknown,
  negocio?: string
): UbicacionFrecuenteLogistica[] {
  const negNorm = (negocio || "tinkay").trim().toLowerCase();
  const semilla =
    negNorm === "tinkay" || negNorm === "margaritas"
      ? UBICACIONES_FRECUENTES_FUNERARIAS_QUITO.map((u) => ({
          ...u,
          aliases: [...u.aliases],
        }))
      : [];

  if (!Array.isArray(raw)) {
    return semilla;
  }

  const tiposValidos = new Set<TipoUbicacionFrecuente>([
    "FUNERARIA",
    "CEMENTERIO",
    "IGLESIA",
    "HOSPITAL",
    "OTRO",
  ]);

  const limpias: UbicacionFrecuenteLogistica[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const item = raw[idx] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") continue;
    const nombre = String(item.nombre || "").trim();
    const lat = Number(item.latitud);
    const lng = Number(item.longitud);
    if (!nombre || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const tipoRaw = String(item.tipo || "FUNERARIA").toUpperCase() as TipoUbicacionFrecuente;
    const aliases = Array.isArray(item.aliases)
      ? item.aliases.map((a) => String(a || "").trim()).filter(Boolean)
      : [];
    const tarifaRaw = item.tarifaEnvioUsd;
    const tarifaValida =
      tarifaRaw !== null &&
      tarifaRaw !== undefined &&
      String(tarifaRaw).trim() !== "" &&
      Number.isFinite(Number(tarifaRaw)) &&
      Number(tarifaRaw) >= 0
        ? Math.round(Number(tarifaRaw) * 100) / 100
        : null;
    limpias.push({
      id: String(item.id || `ubi-${idx + 1}`).trim(),
      nombre,
      tipo: tiposValidos.has(tipoRaw) ? tipoRaw : "FUNERARIA",
      ...(typeof item.etiquetaBoton === "string" && item.etiquetaBoton.trim()
        ? { etiquetaBoton: item.etiquetaBoton.trim().slice(0, 20) }
        : {}),
      ...(typeof item.grupoMarca === "string" && item.grupoMarca.trim()
        ? { grupoMarca: item.grupoMarca.trim() }
        : {}),
      aliases,
      direccion: String(item.direccion || "").trim(),
      sector: String(item.sector || "").trim(),
      urlMaps: String(item.urlMaps || "").trim(),
      latitud: lat,
      longitud: lng,
      tarifaEnvioUsd: tarifaValida,
      activo: item.activo !== false,
    });
  }

  return limpias;
}

const STOPWORDS_UBICACION_FRECUENTE = new Set([
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "en",
  "a",
  "al",
  "por",
  "para",
  "con",
  "av",
  "avenida",
  "calle",
  "sector",
  "quito",
  "ecuador",
  "parroquia",
  "funeraria",
  "funerarias",
  "casa",
  "camposanto",
  "cementerio",
  "sala",
  "salas",
  "velacion",
  "parque",
  "exequial",
  "exequiales",
]);

function normalizarTextoBusquedaUbicacion(texto: string): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Busca una funeraria o ubicación frecuente dentro de un mensaje libre del cliente
 * (ej. "es en la SFN 18 de septiembre", "para Funeraria Memorial", "Monteolivo Sur").
 * Evita falsos positivos en frases genéricas ("necesito algo para un funeral") y
 * detecta ambigüedades cuando el cliente menciona solo la marca sin indicar sede ("en la SFN").
 */
export function buscarUbicacionFrecuenteEnTexto(
  texto: string | null | undefined,
  catalogo?: UbicacionFrecuenteLogistica[] | null
): ResultadoBusquedaUbicacionFrecuente {
  const vacio: ResultadoBusquedaUbicacionFrecuente = {
    coincidencia: null,
    aliasCoincidente: null,
    ambiguas: [],
    marcaAmbigua: null,
  };
  const normTexto = normalizarTextoBusquedaUbicacion(texto || "");
  if (!normTexto || normTexto.length < 3) return vacio;

  const lista = (
    catalogo && catalogo.length > 0 ? catalogo : UBICACIONES_FRECUENTES_FUNERARIAS_QUITO
  ).filter((u) => u && u.activo !== false && Number.isFinite(u.latitud) && Number.isFinite(u.longitud));

  if (lista.length === 0) return vacio;

  const textoEspaciado = ` ${normTexto} `;
  const tokensTexto = new Set(normTexto.split(" ").filter(Boolean));

  let mejor: {
    ubicacion: UbicacionFrecuenteLogistica;
    alias: string;
    score: number;
  } | null = null;

  for (const u of lista) {
    const candidatos = Array.from(new Set([u.nombre, ...u.aliases].map((s) => s.trim()).filter(Boolean)));
    for (const cand of candidatos) {
      const candNorm = normalizarTextoBusquedaUbicacion(cand);
      if (candNorm.length < 4) continue;
      const tokensCand = candNorm.split(" ").filter(Boolean);
      const tokensSig = tokensCand.filter((t) => !STOPWORDS_UBICACION_FRECUENTE.has(t));
      if (tokensSig.length === 0) continue;

      let score = 0;
      if (textoEspaciado.includes(` ${candNorm} `)) {
        // Coincidencia de frase completa: la especificidad (tokens significativos) prima sobre alias genéricos
        score = tokensSig.length * 100 + candNorm.length * 6 + 30;
      } else if (tokensSig.length >= 2) {
        // Coincidencia por tokens significativos (tolera preposiciones: "SFN de la 18 de septiembre", "Casa Girón del sur")
        const todosPresentes = tokensSig.every((t) => tokensTexto.has(t));
        if (todosPresentes) {
          const longitudSig = tokensSig.reduce((acc, t) => acc + t.length, 0);
          score = tokensSig.length * 100 + longitudSig * 6;
        }
      }

      if (score > 0 && (!mejor || score > mejor.score)) {
        mejor = { ubicacion: u, alias: cand, score };
      }
    }
  }

  if (mejor) {
    return {
      coincidencia: mejor.ubicacion,
      aliasCoincidente: mejor.alias,
      ambiguas: [],
      marcaAmbigua: null,
    };
  }

  // Detección de marcas con varias sedes cuando el cliente NO especificó cuál
  const detectarSedesPorMarca = (
    patron: RegExp,
    marcaNombre: string,
    preferidasIds: string[]
  ): ResultadoBusquedaUbicacionFrecuente | null => {
    if (!patron.test(textoEspaciado)) return null;
    const sedes = lista.filter(
      (u) =>
        normalizarTextoBusquedaUbicacion(u.grupoMarca || "") ===
        normalizarTextoBusquedaUbicacion(marcaNombre)
    );
    if (sedes.length < 2) return null;
    const ordenadas = [...sedes].sort((a, b) => {
      const ia = preferidasIds.indexOf(a.id);
      const ib = preferidasIds.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    // Evitar duplicar sedes casi idénticas (ej. SFN 18 de Septiembre y SFN Salas de Velación están a 100m)
    const filtradas = ordenadas.filter((u) => u.id !== "fun-sfn-salas-velacion").slice(0, 3);
    if (filtradas.length < 2) return null;
    return {
      coincidencia: null,
      aliasCoincidente: null,
      ambiguas: filtradas,
      marcaAmbigua: marcaNombre,
    };
  };

  const ambSfn = detectarSedesPorMarca(
    /\b(?:sfn|sociedad\s+funeraria\s+nacional|funeraria\s+nacional)\b/,
    "Sociedad Funeraria Nacional",
    ["fun-sfn-18-septiembre", "fun-sfn-eloy-alfaro"]
  );
  if (ambSfn) return ambSfn;

  const ambMemorial = detectarSedesPorMarca(
    /\b(?:funeraria\s+memorial|memorial)\b/,
    "Memorial",
    ["fun-memorial-america", "fun-memorial-rio-coca"]
  );
  if (ambMemorial) return ambMemorial;

  return vacio;
}

export const ZONAS_PICHINCHA_POR_DEFECTO: ZonaCoberturaLogistica[] = [
  {
    id: "zon-centro-norte-quito",
    codigo: "centro_norte_quito",
    nombre: "Cobertura Gratuita 4km",
    provincia: "Pichincha",
    modoCobro: "GRATIS",
    tarifaFija: 0,
    prioridad: 1,
    activo: true,
    color: "#16A34A",
    sectoresReferencia: ["El Batán / Monteserrín", "La Carolina / Iñaquito", "Quicentro / Shirys", "El Inca / Jipijapa", "Granados"],
    // Isodistancia vial real en auto <= 4.0 km desde Taller Tinkay (gratis)
    poligono: [
      [-0.170094, -78.467057],
      [-0.191085, -78.47858],
      [-0.193173, -78.482724],
      [-0.191725, -78.485067],
      [-0.177891, -78.481275],
      [-0.179538, -78.487042],
      [-0.178723, -78.489935],
      [-0.17191, -78.492792],
      [-0.169774, -78.492789],
      [-0.166872, -78.489839],
      [-0.162413, -78.493507],
      [-0.160041, -78.493188],
      [-0.1581, -78.490731],
      [-0.154605, -78.493601],
      [-0.152396, -78.492437],
      [-0.151076, -78.48987],
      [-0.152132, -78.484227],
      [-0.150504, -78.483129],
      [-0.147954, -78.483045],
      [-0.144191, -78.478169],
      [-0.141379, -78.477043],
      [-0.139818, -78.472738],
      [-0.137845, -78.470922],
      [-0.137486, -78.468565],
      [-0.142878, -78.462312],
      [-0.141632, -78.460387],
      [-0.146484, -78.457622],
      [-0.150041, -78.457984],
      [-0.149738, -78.453186],
      [-0.147942, -78.449031],
      [-0.153238, -78.452177],
      [-0.152528, -78.449411],
      [-0.153745, -78.447032],
      [-0.157894, -78.451068],
      [-0.158959, -78.448996],
      [-0.161497, -78.448179],
      [-0.164772, -78.453056],
      [-0.166336, -78.451725],
      [-0.168292, -78.452445],
      [-0.169062, -78.453439],
      [-0.168348, -78.461757],
      [-0.165909, -78.464934],
      [-0.168665, -78.464017],
      [-0.168357, -78.464955],
    ],
  },
  {
    id: "zon-entrega-5km",
    codigo: "entrega_5km",
    nombre: "Entrega 5km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 0.75,
    prioridad: 2,
    activo: true,
    color: "#0EA5E9",
    sectoresReferencia: ["González Suárez", "El Bosque / Granda Centeno", "Kennedy / Bicentenario", "Zámbiza Acceso"],
    // Isodistancia vial real en auto <= 5.0 km desde Taller Tinkay (+1 km extra × $0.75 = $0.75)
    poligono: [
      [-0.170094, -78.467057],
      [-0.196121, -78.480869],
      [-0.199409, -78.486162],
      [-0.197487, -78.489102],
      [-0.191817, -78.493242],
      [-0.18701, -78.492873],
      [-0.184668, -78.494475],
      [-0.179344, -78.49131],
      [-0.179466, -78.497521],
      [-0.173772, -78.499586],
      [-0.167664, -78.496848],
      [-0.164407, -78.498601],
      [-0.161142, -78.502111],
      [-0.158334, -78.501841],
      [-0.156681, -78.496147],
      [-0.15303, -78.498589],
      [-0.147508, -78.49622],
      [-0.145915, -78.493079],
      [-0.149395, -78.484555],
      [-0.146753, -78.483772],
      [-0.142838, -78.484849],
      [-0.142306, -78.481738],
      [-0.137918, -78.48169],
      [-0.135031, -78.479903],
      [-0.136031, -78.477223],
      [-0.131111, -78.475188],
      [-0.128855, -78.472511],
      [-0.128498, -78.469204],
      [-0.132275, -78.463093],
      [-0.136775, -78.458617],
      [-0.135548, -78.455282],
      [-0.139799, -78.454574],
      [-0.140391, -78.452003],
      [-0.143804, -78.448408],
      [-0.140265, -78.441675],
      [-0.146404, -78.443866],
      [-0.152528, -78.449411],
      [-0.153745, -78.447032],
      [-0.157894, -78.451068],
      [-0.157167, -78.443813],
      [-0.158053, -78.441409],
      [-0.161367, -78.446315],
      [-0.162951, -78.445799],
      [-0.166336, -78.451725],
      [-0.169062, -78.453439],
      [-0.168348, -78.461757],
      [-0.165909, -78.464934],
      [-0.168665, -78.464017],
      [-0.168357, -78.464955],
    ],
  },
  {
    id: "zon-entrega-6km",
    codigo: "entrega_6km",
    nombre: "Entrega 6km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 1.5,
    prioridad: 3,
    activo: true,
    color: "#0284C7",
    sectoresReferencia: ["La Mariscal / Plaza Foch", "Santa Clara / La Colón", "San Isidro del Inca", "Miraflores"],
    // Isodistancia vial real en auto <= 6.0 km desde Taller Tinkay (+2 km extra × $0.75 = $1.50)
    poligono: [
      [-0.193662, -78.466198],
      [-0.19154, -78.473113],
      [-0.203591, -78.480234],
      [-0.202289, -78.483687],
      [-0.206101, -78.490027],
      [-0.203738, -78.493699],
      [-0.20385, -78.498569],
      [-0.191586, -78.497974],
      [-0.190201, -78.502558],
      [-0.18129, -78.500933],
      [-0.177998, -78.502048],
      [-0.173937, -78.500175],
      [-0.163656, -78.501239],
      [-0.161116, -78.510178],
      [-0.159008, -78.506812],
      [-0.154676, -78.503227],
      [-0.150599, -78.504858],
      [-0.149982, -78.497949],
      [-0.141109, -78.499654],
      [-0.138091, -78.497893],
      [-0.136059, -78.495304],
      [-0.137534, -78.487686],
      [-0.133504, -78.488204],
      [-0.137146, -78.482229],
      [-0.132654, -78.480957],
      [-0.12589, -78.480648],
      [-0.124145, -78.473381],
      [-0.120598, -78.4698],
      [-0.120208, -78.466323],
      [-0.127009, -78.46319],
      [-0.127129, -78.459488],
      [-0.130315, -78.45771],
      [-0.13224, -78.454039],
      [-0.135864, -78.452786],
      [-0.136053, -78.450443],
      [-0.133883, -78.444223],
      [-0.135744, -78.441341],
      [-0.135253, -78.436868],
      [-0.138291, -78.43415],
      [-0.14848, -78.436211],
      [-0.150252, -78.434468],
      [-0.154886, -78.435386],
      [-0.15909, -78.434405],
      [-0.162762, -78.444043],
      [-0.164734, -78.446775],
      [-0.167803, -78.447187],
      [-0.16817, -78.453411],
      [-0.174079, -78.452931],
      [-0.175195, -78.453798],
      [-0.172269, -78.458359],
      [-0.182819, -78.459933],
      [-0.186784, -78.462345],
      [-0.193039, -78.463726],
    ],
  },
  {
    id: "zon-entrega-7km",
    codigo: "entrega_7km",
    nombre: "Entrega 7km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 2.25,
    prioridad: 4,
    activo: true,
    color: "#2563EB",
    sectoresReferencia: ["Nayón", "Cotocollao Sur", "La Concepción", "La Gasca / Universitaria"],
    // Isodistancia vial real en auto <= 7.0 km desde Taller Tinkay (+3 km extra × $0.75 = $2.25)
    poligono: [
      [-0.193662, -78.466198],
      [-0.19154, -78.473113],
      [-0.212586, -78.483536],
      [-0.208013, -78.486325],
      [-0.209548, -78.496631],
      [-0.208264, -78.502796],
      [-0.189942, -78.510045],
      [-0.182293, -78.503852],
      [-0.176675, -78.506963],
      [-0.167723, -78.501148],
      [-0.163656, -78.501239],
      [-0.161116, -78.510178],
      [-0.159008, -78.506812],
      [-0.150599, -78.504858],
      [-0.149982, -78.497949],
      [-0.134135, -78.502692],
      [-0.131107, -78.499903],
      [-0.130709, -78.49481],
      [-0.125766, -78.493286],
      [-0.124482, -78.485003],
      [-0.117065, -78.483518],
      [-0.111676, -78.475468],
      [-0.120373, -78.462701],
      [-0.121055, -78.458581],
      [-0.124842, -78.455472],
      [-0.13224, -78.454039],
      [-0.124543, -78.447163],
      [-0.129023, -78.445491],
      [-0.12786, -78.440766],
      [-0.13254, -78.439886],
      [-0.137546, -78.42716],
      [-0.154886, -78.435386],
      [-0.158448, -78.428322],
      [-0.16437, -78.42766],
      [-0.166472, -78.44704],
      [-0.176237, -78.45475],
      [-0.18188, -78.451277],
      [-0.175462, -78.459334],
      [-0.189397, -78.451549],
      [-0.188067, -78.454889],
      [-0.191698, -78.456258],
      [-0.186784, -78.462345],
      [-0.193039, -78.463726],
    ],
  },
  {
    id: "zon-entrega-8km",
    codigo: "entrega_8km",
    nombre: "Entrega 8km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 3,
    prioridad: 5,
    activo: true,
    color: "#4F46E5",
    sectoresReferencia: ["El Ejido / San Juan", "San Carlos / Comité del Pueblo", "Guápulo / Miravalle", "Cotocollao"],
    // Isodistancia vial real en auto <= 8.0 km desde Taller Tinkay (+4 km extra × $0.75 = $3.00)
    poligono: [
      [-0.193662, -78.466198],
      [-0.192272, -78.470904],
      [-0.214443, -78.480317],
      [-0.215259, -78.484426],
      [-0.21087, -78.487635],
      [-0.213922, -78.494996],
      [-0.211672, -78.498928],
      [-0.213145, -78.506697],
      [-0.201551, -78.510052],
      [-0.184846, -78.509475],
      [-0.182333, -78.513977],
      [-0.172031, -78.506244],
      [-0.169188, -78.507188],
      [-0.163656, -78.501239],
      [-0.161116, -78.510178],
      [-0.159008, -78.506812],
      [-0.150599, -78.504858],
      [-0.149982, -78.497949],
      [-0.14571, -78.49931],
      [-0.133607, -78.510399],
      [-0.132407, -78.505611],
      [-0.126626, -78.504119],
      [-0.12587, -78.49863],
      [-0.118033, -78.498973],
      [-0.115258, -78.49474],
      [-0.114216, -78.484589],
      [-0.109633, -78.481054],
      [-0.111676, -78.475468],
      [-0.107982, -78.471368],
      [-0.117096, -78.466295],
      [-0.117655, -78.457787],
      [-0.124842, -78.455472],
      [-0.123001, -78.450986],
      [-0.126265, -78.443809],
      [-0.12575, -78.439115],
      [-0.13254, -78.439886],
      [-0.134027, -78.422004],
      [-0.137815, -78.419488],
      [-0.144686, -78.423005],
      [-0.154018, -78.420484],
      [-0.158841, -78.42624],
      [-0.160626, -78.422304],
      [-0.163748, -78.421348],
      [-0.171563, -78.435498],
      [-0.170448, -78.450793],
      [-0.175195, -78.453798],
      [-0.192273, -78.450062],
      [-0.188067, -78.454889],
      [-0.191698, -78.456258],
      [-0.190434, -78.458735],
      [-0.193624, -78.461204],
    ],
  },
  {
    id: "zon-entrega-9km",
    codigo: "entrega_9km",
    nombre: "Entrega 9km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 3.75,
    prioridad: 6,
    activo: true,
    color: "#7C3AED",
    sectoresReferencia: ["Centro Histórico", "Ponceano", "Llano Chico / Zámbiza Alto", "La Floresta Sur"],
    // Isodistancia vial real en auto <= 9.0 km desde Taller Tinkay (+5 km extra × $0.75 = $3.75)
    poligono: [
      [-0.198572, -78.46942],
      [-0.192272, -78.470904],
      [-0.216597, -78.480742],
      [-0.220867, -78.486249],
      [-0.21877, -78.491482],
      [-0.219521, -78.497693],
      [-0.224312, -78.50781],
      [-0.220544, -78.513076],
      [-0.195747, -78.510338],
      [-0.189038, -78.517872],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.172031, -78.506244],
      [-0.168256, -78.510871],
      [-0.165983, -78.507853],
      [-0.161116, -78.510178],
      [-0.159008, -78.506812],
      [-0.150599, -78.504858],
      [-0.142716, -78.512456],
      [-0.139402, -78.510179],
      [-0.133607, -78.510399],
      [-0.132407, -78.505611],
      [-0.118723, -78.505003],
      [-0.118033, -78.498973],
      [-0.109918, -78.49794],
      [-0.107453, -78.492691],
      [-0.108265, -78.486734],
      [-0.103568, -78.482684],
      [-0.101769, -78.471532],
      [-0.098256, -78.465926],
      [-0.117413, -78.46214],
      [-0.111663, -78.456865],
      [-0.114024, -78.447811],
      [-0.124543, -78.447163],
      [-0.123167, -78.442217],
      [-0.12575, -78.439115],
      [-0.13254, -78.439886],
      [-0.134027, -78.422004],
      [-0.139252, -78.411779],
      [-0.144053, -78.409647],
      [-0.154018, -78.420484],
      [-0.154407, -78.413879],
      [-0.163748, -78.421348],
      [-0.168217, -78.428142],
      [-0.173214, -78.429561],
      [-0.174832, -78.43896],
      [-0.172875, -78.452191],
      [-0.175195, -78.453798],
      [-0.187401, -78.443364],
      [-0.193906, -78.452676],
      [-0.190434, -78.458735],
      [-0.198551, -78.463047],
    ],
  },
  {
    id: "zon-entrega-10km",
    codigo: "entrega_10km",
    nombre: "Entrega 10km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 4.5,
    prioridad: 7,
    activo: true,
    color: "#9333EA",
    sectoresReferencia: ["San Blas / La Tola", "El Trébol / Monjas", "Ponceano Norte", "Tanda"],
    // Isodistancia vial real en auto <= 10.0 km desde Taller Tinkay (+6 km extra × $0.75 = $4.50)
    poligono: [
      [-0.198572, -78.46942],
      [-0.19852, -78.472484],
      [-0.216597, -78.480742],
      [-0.220867, -78.486249],
      [-0.21877, -78.491482],
      [-0.232193, -78.513834],
      [-0.225571, -78.517198],
      [-0.203259, -78.510837],
      [-0.191315, -78.520742],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.173592, -78.51508],
      [-0.168776, -78.513867],
      [-0.165983, -78.507853],
      [-0.161116, -78.510178],
      [-0.159008, -78.506812],
      [-0.151686, -78.509164],
      [-0.145061, -78.519632],
      [-0.142315, -78.514989],
      [-0.124212, -78.514598],
      [-0.119865, -78.511031],
      [-0.118723, -78.505003],
      [-0.110304, -78.504292],
      [-0.107453, -78.492691],
      [-0.099303, -78.490048],
      [-0.092992, -78.478878],
      [-0.101769, -78.471532],
      [-0.098256, -78.465926],
      [-0.10774, -78.461239],
      [-0.112857, -78.442176],
      [-0.117956, -78.439284],
      [-0.13254, -78.439886],
      [-0.136042, -78.402888],
      [-0.144053, -78.409647],
      [-0.148714, -78.406908],
      [-0.159057, -78.418492],
      [-0.168043, -78.424782],
      [-0.172427, -78.422461],
      [-0.176663, -78.423389],
      [-0.178668, -78.427735],
      [-0.174331, -78.44552],
      [-0.181315, -78.442602],
      [-0.183976, -78.444964],
      [-0.189649, -78.441319],
      [-0.191671, -78.443657],
      [-0.19002, -78.448547],
      [-0.19923, -78.459969],
    ],
  },
  {
    id: "zon-entrega-11km",
    codigo: "entrega_11km",
    nombre: "Entrega 11km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 5.25,
    prioridad: 8,
    activo: true,
    color: "#C026D3",
    sectoresReferencia: ["El Condado Shopping", "Cotocollao Norte", "La Vicentina / Monjas", "Nayón Este"],
    // Isodistancia vial real en auto <= 11.0 km desde Taller Tinkay (+7 km extra × $0.75 = $5.25)
    poligono: [
      [-0.198572, -78.46942],
      [-0.202041, -78.473246],
      [-0.216597, -78.480742],
      [-0.220867, -78.486249],
      [-0.21877, -78.491482],
      [-0.233025, -78.50594],
      [-0.237309, -78.516954],
      [-0.225571, -78.517198],
      [-0.211804, -78.513214],
      [-0.211622, -78.521937],
      [-0.20819, -78.527931],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.168776, -78.513867],
      [-0.165946, -78.514294],
      [-0.159008, -78.506812],
      [-0.151686, -78.509164],
      [-0.144951, -78.522205],
      [-0.140306, -78.518552],
      [-0.133519, -78.521037],
      [-0.126633, -78.520794],
      [-0.117932, -78.512981],
      [-0.105088, -78.508062],
      [-0.104551, -78.500975],
      [-0.107453, -78.492691],
      [-0.088322, -78.486703],
      [-0.086788, -78.479974],
      [-0.101769, -78.471532],
      [-0.098256, -78.465926],
      [-0.101637, -78.460613],
      [-0.096389, -78.454089],
      [-0.100588, -78.448576],
      [-0.108082, -78.445492],
      [-0.107303, -78.439354],
      [-0.117956, -78.439284],
      [-0.115264, -78.431628],
      [-0.13254, -78.439886],
      [-0.135364, -78.400242],
      [-0.141105, -78.40077],
      [-0.159057, -78.418492],
      [-0.168999, -78.418572],
      [-0.176663, -78.423389],
      [-0.18106, -78.421397],
      [-0.179608, -78.43437],
      [-0.193746, -78.445798],
      [-0.195825, -78.449239],
      [-0.193906, -78.452676],
      [-0.197482, -78.454252],
      [-0.197752, -78.457097],
      [-0.208619, -78.458178],
      [-0.209241, -78.461949],
      [-0.198768, -78.46587],
    ],
  },
  {
    id: "zon-entrega-12km",
    codigo: "entrega_12km",
    nombre: "Entrega 12km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 6,
    prioridad: 9,
    activo: true,
    color: "#DB2777",
    sectoresReferencia: ["Chimbacalle / La Magdalena", "Carcelén Sur", "Cumbayá Oeste", "Mena del Hierro"],
    // Isodistancia vial real en auto <= 12.0 km desde Taller Tinkay (+8 km extra × $0.75 = $6.00)
    poligono: [
      [-0.198572, -78.46942],
      [-0.214174, -78.475932],
      [-0.220867, -78.486249],
      [-0.21877, -78.491482],
      [-0.238413, -78.508414],
      [-0.237309, -78.516954],
      [-0.213941, -78.515349],
      [-0.20819, -78.527931],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.169159, -78.516174],
      [-0.159008, -78.506812],
      [-0.151686, -78.509164],
      [-0.144951, -78.522205],
      [-0.127837, -78.528164],
      [-0.122369, -78.526824],
      [-0.122194, -78.517143],
      [-0.117932, -78.512981],
      [-0.109055, -78.513234],
      [-0.102728, -78.509653],
      [-0.101801, -78.502536],
      [-0.095976, -78.498008],
      [-0.099303, -78.490048],
      [-0.085382, -78.487528],
      [-0.080682, -78.480925],
      [-0.098531, -78.47197],
      [-0.094937, -78.466191],
      [-0.098501, -78.460323],
      [-0.08706, -78.452509],
      [-0.096391, -78.441282],
      [-0.104295, -78.43874],
      [-0.107188, -78.432877],
      [-0.115264, -78.431628],
      [-0.116044, -78.425215],
      [-0.121751, -78.423365],
      [-0.132646, -78.42738],
      [-0.135364, -78.400242],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168933, -78.415274],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.183286, -78.415449],
      [-0.186782, -78.435306],
      [-0.189649, -78.441319],
      [-0.191671, -78.443657],
      [-0.203194, -78.443868],
      [-0.197752, -78.457097],
      [-0.214828, -78.457248],
      [-0.209241, -78.461949],
      [-0.216258, -78.465417],
    ],
  },
  {
    id: "zon-entrega-13km",
    codigo: "entrega_13km",
    nombre: "Entrega 13km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 6.75,
    prioridad: 10,
    activo: true,
    color: "#E11D48",
    sectoresReferencia: ["Carcelén", "San Bartolo Norte", "Carapungo Sur / Llano Grande", "Jacarandá"],
    // Isodistancia vial real en auto <= 13.0 km desde Taller Tinkay (+9 km extra × $0.75 = $6.75)
    poligono: [
      [-0.20932, -78.469756],
      [-0.220867, -78.486249],
      [-0.251604, -78.506666],
      [-0.241463, -78.510498],
      [-0.237309, -78.516954],
      [-0.225571, -78.517198],
      [-0.220965, -78.522235],
      [-0.211622, -78.521937],
      [-0.20819, -78.527931],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.169159, -78.516174],
      [-0.159008, -78.506812],
      [-0.151686, -78.509164],
      [-0.143397, -78.525201],
      [-0.137328, -78.525538],
      [-0.126921, -78.531946],
      [-0.104222, -78.515587],
      [-0.096584, -78.505813],
      [-0.087157, -78.502184],
      [-0.099303, -78.490048],
      [-0.085382, -78.487528],
      [-0.080682, -78.480925],
      [-0.089104, -78.472785],
      [-0.092221, -78.459834],
      [-0.080916, -78.451719],
      [-0.088325, -78.445686],
      [-0.087411, -78.438014],
      [-0.093376, -78.432944],
      [-0.107188, -78.432877],
      [-0.105036, -78.424389],
      [-0.116044, -78.425215],
      [-0.117717, -78.419168],
      [-0.124093, -78.417681],
      [-0.134027, -78.422004],
      [-0.135364, -78.400242],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.188908, -78.414503],
      [-0.186782, -78.435306],
      [-0.188886, -78.436711],
      [-0.2006, -78.430523],
      [-0.207883, -78.44637],
      [-0.203915, -78.452094],
      [-0.220404, -78.451489],
      [-0.222016, -78.461029],
    ],
  },
  {
    id: "zon-entrega-14km",
    codigo: "entrega_14km",
    nombre: "Entrega 14km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 7.5,
    prioridad: 11,
    activo: true,
    color: "#DC2626",
    sectoresReferencia: ["Calderón / Carapungo", "Cumbayá / USFQ", "Pusuquí / La Pampa", "Lumbisí"],
    // Isodistancia vial real en auto <= 14.0 km desde Taller Tinkay (+10 km extra × $0.75 = $7.50)
    poligono: [
      [-0.233956, -78.471203],
      [-0.214174, -78.475932],
      [-0.216597, -78.480742],
      [-0.256932, -78.509093],
      [-0.241463, -78.510498],
      [-0.227569, -78.528938],
      [-0.213539, -78.524324],
      [-0.20819, -78.527931],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.159008, -78.506812],
      [-0.151686, -78.509164],
      [-0.141003, -78.5291],
      [-0.130652, -78.538507],
      [-0.124916, -78.53526],
      [-0.122369, -78.526824],
      [-0.115731, -78.523558],
      [-0.106494, -78.524251],
      [-0.104222, -78.515587],
      [-0.094879, -78.515137],
      [-0.084475, -78.503572],
      [-0.099303, -78.490048],
      [-0.085382, -78.487528],
      [-0.080682, -78.480925],
      [-0.085658, -78.466457],
      [-0.092221, -78.459834],
      [-0.077776, -78.450333],
      [-0.088325, -78.445686],
      [-0.088093, -78.421882],
      [-0.106909, -78.417509],
      [-0.117717, -78.419168],
      [-0.120064, -78.412801],
      [-0.134744, -78.414426],
      [-0.135364, -78.400242],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.188908, -78.414503],
      [-0.185662, -78.430042],
      [-0.193731, -78.424498],
      [-0.200179, -78.424444],
      [-0.205898, -78.431665],
      [-0.206127, -78.442369],
      [-0.213648, -78.443324],
      [-0.209456, -78.450194],
      [-0.220404, -78.451489],
      [-0.221683, -78.465724],
    ],
  },
  {
    id: "zon-entrega-15km",
    codigo: "entrega_15km",
    nombre: "Entrega 15km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 8.25,
    prioridad: 12,
    activo: true,
    color: "#EA580C",
    sectoresReferencia: ["Calderón Centro", "Chilibulo / La Raya", "Villaflora", "La Primavera"],
    // Isodistancia vial real en auto <= 15.0 km desde Taller Tinkay (+11 km extra × $0.75 = $8.25)
    poligono: [
      [-0.233956, -78.471203],
      [-0.214174, -78.475932],
      [-0.216597, -78.480742],
      [-0.256932, -78.509093],
      [-0.241463, -78.510498],
      [-0.243383, -78.521262],
      [-0.232489, -78.533812],
      [-0.221463, -78.533465],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.159008, -78.506812],
      [-0.151686, -78.509164],
      [-0.136534, -78.542441],
      [-0.124544, -78.536633],
      [-0.120925, -78.528664],
      [-0.110979, -78.529419],
      [-0.104467, -78.526595],
      [-0.088058, -78.510386],
      [-0.084475, -78.503572],
      [-0.099303, -78.490048],
      [-0.085382, -78.487528],
      [-0.076576, -78.473934],
      [-0.085658, -78.466457],
      [-0.070453, -78.449578],
      [-0.082145, -78.444026],
      [-0.081722, -78.435635],
      [-0.087401, -78.430088],
      [-0.081861, -78.418289],
      [-0.106909, -78.417509],
      [-0.120064, -78.412801],
      [-0.121644, -78.403963],
      [-0.130133, -78.40615],
      [-0.135364, -78.400242],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.188908, -78.414503],
      [-0.191464, -78.419341],
      [-0.19921, -78.41687],
      [-0.201569, -78.421947],
      [-0.207737, -78.423488],
      [-0.209571, -78.434902],
      [-0.219847, -78.434516],
      [-0.216156, -78.441887],
      [-0.223357, -78.449408],
      [-0.221683, -78.465724],
    ],
  },
  {
    id: "zon-entrega-16km",
    codigo: "entrega_16km",
    nombre: "Entrega 16km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 9,
    prioridad: 13,
    activo: true,
    color: "#D97706",
    sectoresReferencia: ["El Recreo", "San Bartolo / Mena 2", "Calderón Norte / Marianitas", "Ruta Viva Oeste"],
    // Isodistancia vial real en auto <= 16.0 km desde Taller Tinkay (+12 km extra × $0.75 = $9.00)
    poligono: [
      [-0.233956, -78.471203],
      [-0.246542, -78.481135],
      [-0.216597, -78.480742],
      [-0.256932, -78.509093],
      [-0.241463, -78.510498],
      [-0.251718, -78.538879],
      [-0.221463, -78.533465],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.159008, -78.506812],
      [-0.143788, -78.544],
      [-0.081532, -78.513874],
      [-0.084475, -78.503572],
      [-0.099303, -78.490048],
      [-0.085382, -78.487528],
      [-0.080682, -78.480925],
      [-0.076224, -78.466193],
      [-0.079698, -78.458808],
      [-0.052939, -78.447918],
      [-0.072464, -78.441151],
      [-0.074803, -78.433301],
      [-0.084604, -78.428801],
      [-0.076782, -78.415447],
      [-0.086348, -78.411244],
      [-0.106909, -78.417509],
      [-0.117236, -78.410302],
      [-0.125568, -78.397926],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.194678, -78.413855],
      [-0.19921, -78.41687],
      [-0.207737, -78.423488],
      [-0.208752, -78.429512],
      [-0.222436, -78.432906],
      [-0.221922, -78.438457],
      [-0.229082, -78.449059],
      [-0.221057, -78.456254],
      [-0.221683, -78.465724],
    ],
  },
  {
    id: "zon-entrega-17km",
    codigo: "entrega_17km",
    nombre: "Entrega 17km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 9.75,
    prioridad: 14,
    activo: true,
    color: "#CA8A04",
    sectoresReferencia: ["San José de Morán", "Puengasí Sur / Ferroviaria", "Solanda Norte", "Cumbayá Este"],
    // Isodistancia vial real en auto <= 17.0 km desde Taller Tinkay (+13 km extra × $0.75 = $9.75)
    poligono: [
      [-0.233956, -78.471203],
      [-0.246542, -78.481135],
      [-0.216597, -78.480742],
      [-0.256932, -78.509093],
      [-0.255834, -78.542714],
      [-0.245055, -78.546224],
      [-0.221463, -78.533465],
      [-0.212924, -78.533342],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.169864, -78.522891],
      [-0.166108, -78.522938],
      [-0.161116, -78.510178],
      [-0.150466, -78.547289],
      [-0.124544, -78.536633],
      [-0.115364, -78.535728],
      [-0.110979, -78.529419],
      [-0.097602, -78.533709],
      [-0.081532, -78.513874],
      [-0.06795, -78.510591],
      [-0.099303, -78.490048],
      [-0.085382, -78.487528],
      [-0.080682, -78.480925],
      [-0.069413, -78.474559],
      [-0.076224, -78.466193],
      [-0.076621, -78.458453],
      [-0.046664, -78.445914],
      [-0.066703, -78.439262],
      [-0.069257, -78.431417],
      [-0.078055, -78.425552],
      [-0.066663, -78.409621],
      [-0.096983, -78.409177],
      [-0.111591, -78.41383],
      [-0.125568, -78.397926],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.186936, -78.409586],
      [-0.188908, -78.414503],
      [-0.196576, -78.410825],
      [-0.19921, -78.41687],
      [-0.207737, -78.423488],
      [-0.224829, -78.424256],
      [-0.221922, -78.438457],
      [-0.235204, -78.447343],
      [-0.232852, -78.454023],
      [-0.222016, -78.461029],
      [-0.221683, -78.465724],
    ],
  },
  {
    id: "zon-entrega-18km",
    codigo: "entrega_18km",
    nombre: "Entrega 18km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 10.5,
    prioridad: 15,
    activo: true,
    color: "#65A30D",
    sectoresReferencia: ["Solanda / Mayorista", "Chillogallo Norte", "Pomasqui Sur", "Tumbaco Oeste"],
    // Isodistancia vial real en auto <= 18.0 km desde Taller Tinkay (+14 km extra × $0.75 = $10.50)
    poligono: [
      [-0.233956, -78.471203],
      [-0.246542, -78.481135],
      [-0.227332, -78.488922],
      [-0.256932, -78.509093],
      [-0.262897, -78.522815],
      [-0.260618, -78.546525],
      [-0.233439, -78.548092],
      [-0.21934, -78.543759],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.169864, -78.522891],
      [-0.166108, -78.522938],
      [-0.161116, -78.510178],
      [-0.150466, -78.547289],
      [-0.124544, -78.536633],
      [-0.115364, -78.535728],
      [-0.103266, -78.539569],
      [-0.097602, -78.533709],
      [-0.077306, -78.527682],
      [-0.076703, -78.517308],
      [-0.06795, -78.510591],
      [-0.099303, -78.490048],
      [-0.071113, -78.482448],
      [-0.069289, -78.466508],
      [-0.076621, -78.458453],
      [-0.046664, -78.445914],
      [-0.066703, -78.439262],
      [-0.05833, -78.427428],
      [-0.072671, -78.423214],
      [-0.066663, -78.409621],
      [-0.077143, -78.404792],
      [-0.096983, -78.409177],
      [-0.104451, -78.406105],
      [-0.117236, -78.410302],
      [-0.125568, -78.397926],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.192059, -78.406609],
      [-0.203245, -78.420057],
      [-0.218596, -78.412364],
      [-0.224895, -78.414701],
      [-0.230392, -78.429127],
      [-0.227693, -78.436012],
      [-0.239072, -78.452887],
      [-0.234309, -78.460167],
      [-0.221683, -78.465724],
    ],
  },
  {
    id: "zon-entrega-19km",
    codigo: "entrega_19km",
    nombre: "Entrega 19km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 11.25,
    prioridad: 16,
    activo: true,
    color: "#059669",
    sectoresReferencia: ["Solanda Sur", "Chillogallo", "Armenia Norte", "Tumbaco Acceso"],
    // Isodistancia vial real en auto <= 19.0 km desde Taller Tinkay (+15 km extra × $0.75 = $11.25)
    poligono: [
      [-0.233956, -78.471203],
      [-0.246542, -78.481135],
      [-0.247306, -78.488341],
      [-0.230016, -78.489902],
      [-0.266592, -78.513275],
      [-0.273066, -78.528678],
      [-0.267188, -78.537855],
      [-0.269575, -78.554093],
      [-0.257409, -78.558714],
      [-0.21934, -78.543759],
      [-0.194783, -78.518506],
      [-0.191594, -78.523577],
      [-0.183299, -78.51649],
      [-0.175769, -78.531325],
      [-0.166108, -78.522938],
      [-0.158177, -78.542487],
      [-0.150466, -78.547289],
      [-0.115364, -78.535728],
      [-0.099544, -78.544127],
      [-0.097602, -78.533709],
      [-0.077306, -78.527682],
      [-0.076703, -78.517308],
      [-0.062106, -78.514108],
      [-0.058278, -78.504906],
      [-0.072898, -78.49117],
      [-0.069413, -78.474559],
      [-0.057739, -78.456911],
      [-0.035823, -78.443852],
      [-0.048941, -78.435224],
      [-0.066663, -78.409621],
      [-0.077143, -78.404792],
      [-0.096983, -78.409177],
      [-0.096987, -78.398421],
      [-0.121644, -78.403963],
      [-0.125568, -78.397926],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.192059, -78.406609],
      [-0.19921, -78.41687],
      [-0.224794, -78.405426],
      [-0.22793, -78.412915],
      [-0.234891, -78.416764],
      [-0.230392, -78.429127],
      [-0.236575, -78.432281],
      [-0.233109, -78.441467],
      [-0.246048, -78.451719],
      [-0.23703, -78.459611],
    ],
  },
  {
    id: "zon-entrega-20km",
    codigo: "entrega_20km",
    nombre: "Entrega 20km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 12,
    prioridad: 17,
    activo: true,
    color: "#0D9488",
    sectoresReferencia: ["Pomasqui", "Tumbaco Centro", "Las Cuadras", "La Morita"],
    // Isodistancia vial real en auto <= 20.0 km desde Taller Tinkay (+16 km extra × $0.75 = $12.00)
    poligono: [
      [-0.233956, -78.471203],
      [-0.24897, -78.480909],
      [-0.250441, -78.489117],
      [-0.245091, -78.495396],
      [-0.266592, -78.513275],
      [-0.278097, -78.531642],
      [-0.273972, -78.557784],
      [-0.24549, -78.563251],
      [-0.207664, -78.539955],
      [-0.183299, -78.51649],
      [-0.175769, -78.531325],
      [-0.166108, -78.522938],
      [-0.14975, -78.553784],
      [-0.143788, -78.544],
      [-0.124544, -78.536633],
      [-0.108769, -78.544087],
      [-0.088605, -78.542115],
      [-0.077306, -78.527682],
      [-0.05668, -78.516798],
      [-0.049962, -78.497298],
      [-0.071113, -78.482448],
      [-0.069413, -78.474559],
      [-0.04034, -78.455134],
      [-0.035823, -78.443852],
      [-0.039073, -78.431768],
      [-0.066663, -78.409621],
      [-0.066829, -78.399234],
      [-0.096983, -78.409177],
      [-0.096987, -78.398421],
      [-0.104592, -78.393265],
      [-0.113937, -78.393404],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.192059, -78.406609],
      [-0.196576, -78.410825],
      [-0.219897, -78.400828],
      [-0.228399, -78.403629],
      [-0.242664, -78.423025],
      [-0.24213, -78.429847],
      [-0.233109, -78.441467],
      [-0.249307, -78.452667],
      [-0.234295, -78.465715],
    ],
  },
  {
    id: "zon-entrega-21km",
    codigo: "entrega_21km",
    nombre: "Entrega 21km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 12.75,
    prioridad: 18,
    activo: true,
    color: "#0891B2",
    sectoresReferencia: ["Calderón Extremo Norte", "Hilacril / Tumbaco", "Chillogallo Sur", "Conocoto Acceso"],
    // Isodistancia vial real en auto <= 21.0 km desde Taller Tinkay (+17 km extra × $0.75 = $12.75)
    poligono: [
      [-0.250123, -78.473713],
      [-0.25729, -78.491018],
      [-0.248027, -78.496415],
      [-0.282688, -78.534323],
      [-0.278284, -78.561669],
      [-0.261923, -78.56311],
      [-0.25288, -78.570349],
      [-0.208665, -78.544247],
      [-0.202466, -78.545975],
      [-0.183299, -78.51649],
      [-0.175769, -78.531325],
      [-0.166108, -78.522938],
      [-0.14975, -78.553784],
      [-0.124544, -78.536633],
      [-0.106444, -78.549085],
      [-0.077139, -78.539232],
      [-0.072012, -78.53116],
      [-0.056871, -78.528848],
      [-0.042398, -78.510865],
      [-0.049962, -78.497298],
      [-0.071113, -78.482448],
      [-0.069413, -78.474559],
      [-0.034428, -78.454507],
      [-0.018741, -78.440233],
      [-0.039073, -78.431768],
      [-0.041783, -78.421421],
      [-0.066829, -78.399234],
      [-0.096983, -78.409177],
      [-0.096987, -78.398421],
      [-0.109989, -78.38785],
      [-0.125568, -78.397926],
      [-0.141105, -78.40077],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.21962, -78.387849],
      [-0.229421, -78.387862],
      [-0.232585, -78.40983],
      [-0.244983, -78.429963],
      [-0.238482, -78.440333],
      [-0.253139, -78.458441],
      [-0.234295, -78.465715],
    ],
  },
  {
    id: "zon-entrega-22km",
    codigo: "entrega_22km",
    nombre: "Entrega 22km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 13.5,
    prioridad: 19,
    activo: true,
    color: "#0369A1",
    sectoresReferencia: ["Turubamba / La Ecuatoriana", "San Antonio Sur", "El Arenal", "La Armenia / Puente 3"],
    // Isodistancia vial real en auto <= 22.0 km desde Taller Tinkay (+18 km extra × $0.75 = $13.50)
    poligono: [
      [-0.238602, -78.466769],
      [-0.253421, -78.473244],
      [-0.265047, -78.483902],
      [-0.268338, -78.494071],
      [-0.260277, -78.500967],
      [-0.266592, -78.513275],
      [-0.298235, -78.544105],
      [-0.296099, -78.558158],
      [-0.256811, -78.575344],
      [-0.226926, -78.553275],
      [-0.208665, -78.544247],
      [-0.202466, -78.545975],
      [-0.183299, -78.51649],
      [-0.175769, -78.531325],
      [-0.166108, -78.522938],
      [-0.14975, -78.553784],
      [-0.139374, -78.557308],
      [-0.131506, -78.540232],
      [-0.124544, -78.536633],
      [-0.087742, -78.557073],
      [-0.088605, -78.542115],
      [-0.074396, -78.542696],
      [-0.072012, -78.53116],
      [-0.056871, -78.528848],
      [-0.042398, -78.510865],
      [-0.049962, -78.497298],
      [-0.071113, -78.482448],
      [-0.069413, -78.474559],
      [-0.011159, -78.452953],
      [-0.012793, -78.439598],
      [-0.033155, -78.430501],
      [-0.041783, -78.421421],
      [-0.045172, -78.411014],
      [-0.061785, -78.40663],
      [-0.073526, -78.389922],
      [-0.104592, -78.393265],
      [-0.11697, -78.383248],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.215671, -78.377965],
      [-0.233158, -78.384595],
      [-0.237434, -78.415681],
      [-0.242664, -78.423025],
      [-0.250625, -78.42444],
      [-0.238482, -78.440333],
      [-0.253139, -78.458441],
    ],
  },
  {
    id: "zon-entrega-23km",
    codigo: "entrega_23km",
    nombre: "Entrega 23km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 14.25,
    prioridad: 20,
    activo: true,
    color: "#4338CA",
    sectoresReferencia: ["Quitumbe", "San Antonio / Mitad del Mundo", "Tumbaco Este", "Conocoto"],
    // Isodistancia vial real en auto <= 23.0 km desde Taller Tinkay (+19 km extra × $0.75 = $14.25)
    poligono: [
      [-0.266017, -78.475029],
      [-0.274206, -78.495593],
      [-0.266123, -78.502914],
      [-0.266592, -78.513275],
      [-0.303626, -78.546245],
      [-0.300656, -78.561307],
      [-0.291783, -78.573347],
      [-0.269744, -78.571047],
      [-0.259275, -78.579776],
      [-0.240241, -78.572678],
      [-0.208665, -78.544247],
      [-0.195521, -78.549485],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.166108, -78.522938],
      [-0.14975, -78.553784],
      [-0.139374, -78.557308],
      [-0.131506, -78.540232],
      [-0.124544, -78.536633],
      [-0.099738, -78.559247],
      [-0.084211, -78.561172],
      [-0.088605, -78.542115],
      [-0.074396, -78.542696],
      [-0.072012, -78.53116],
      [-0.056871, -78.528848],
      [-0.051635, -78.519068],
      [-0.037519, -78.511839],
      [-0.049962, -78.497298],
      [-0.071113, -78.482448],
      [-0.069413, -78.474559],
      [-0.005124, -78.452471],
      [-0.012793, -78.439598],
      [-0.033155, -78.430501],
      [-0.041783, -78.421421],
      [-0.045172, -78.411014],
      [-0.061785, -78.40663],
      [-0.073526, -78.389922],
      [-0.104592, -78.393265],
      [-0.11697, -78.383248],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.177342, -78.419883],
      [-0.190869, -78.394611],
      [-0.207653, -78.373901],
      [-0.22206, -78.368807],
      [-0.226073, -78.377988],
      [-0.237301, -78.379964],
      [-0.240694, -78.39003],
      [-0.238109, -78.404617],
      [-0.247411, -78.408257],
      [-0.242664, -78.423025],
      [-0.250625, -78.42444],
      [-0.238482, -78.440333],
      [-0.249933, -78.443013],
      [-0.249307, -78.452667],
      [-0.260265, -78.457524],
      [-0.246776, -78.46614],
    ],
  },
  {
    id: "zon-entrega-24km",
    codigo: "entrega_24km",
    nombre: "Entrega 24km",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 15,
    prioridad: 21,
    activo: true,
    color: "#475569",
    sectoresReferencia: ["Caupicho / Quitumbe Sur", "Mitad del Mundo Norte", "Puembo Oeste", "San Rafael Acceso"],
    // Isodistancia vial real en auto <= 24.0 km desde Taller Tinkay (+20 km extra × $0.75 = $15.00)
    poligono: [
      [-0.277695, -78.476104],
      [-0.282198, -78.486776],
      [-0.279907, -78.497017],
      [-0.2714, -78.504351],
      [-0.309923, -78.53389],
      [-0.31348, -78.552062],
      [-0.296357, -78.576628],
      [-0.282209, -78.583631],
      [-0.259275, -78.579776],
      [-0.253608, -78.592165],
      [-0.208665, -78.544247],
      [-0.202466, -78.545975],
      [-0.196125, -78.556123],
      [-0.178482, -78.521035],
      [-0.175769, -78.531325],
      [-0.166108, -78.522938],
      [-0.14975, -78.553784],
      [-0.139374, -78.557308],
      [-0.131506, -78.540232],
      [-0.108906, -78.564767],
      [-0.099738, -78.559247],
      [-0.084211, -78.561172],
      [-0.088605, -78.542115],
      [-0.074396, -78.542696],
      [-0.072012, -78.53116],
      [-0.056871, -78.528848],
      [-0.051635, -78.519068],
      [-0.037519, -78.511839],
      [-0.049962, -78.497298],
      [-0.071113, -78.482448],
      [-0.069413, -78.474559],
      [0.00049, -78.451757],
      [-0.012793, -78.439598],
      [-0.009484, -78.424124],
      [-0.041783, -78.421421],
      [-0.045172, -78.411014],
      [-0.061785, -78.40663],
      [-0.073526, -78.389922],
      [-0.104592, -78.393265],
      [-0.105957, -78.38317],
      [-0.11697, -78.383248],
      [-0.154407, -78.413879],
      [-0.161422, -78.416165],
      [-0.168693, -78.412335],
      [-0.172366, -78.419802],
      [-0.183579, -78.395878],
      [-0.197682, -78.376381],
      [-0.212935, -78.363563],
      [-0.22206, -78.368807],
      [-0.232037, -78.368725],
      [-0.240156, -78.375584],
      [-0.238109, -78.404617],
      [-0.247411, -78.408257],
      [-0.242664, -78.423025],
      [-0.250625, -78.42444],
      [-0.238482, -78.440333],
      [-0.249933, -78.443013],
      [-0.252146, -78.450743],
    ],
  },
  {
    id: "zon-cumbaya-nayon",
    codigo: "cumbaya_nayon",
    nombre: "Cumbayá, Nayón y Lumbisí",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 3.5,
    prioridad: 2,
    activo: true,
    color: "#0284C7",
    sectoresReferencia: ["Parque de Cumbayá", "USFQ", "Nayón", "Tanda", "Lumbisí", "Jacarandá"],
    poligono: [
      [-0.235, -78.454],
      [-0.235, -78.405],
      [-0.145, -78.405],
      [-0.145, -78.453],
      [-0.168, -78.455],
      [-0.203, -78.471],
    ],
  },
  {
    id: "zon-tumbaco-puembo",
    codigo: "tumbaco_puembo",
    nombre: "Tumbaco, Puembo y Ruta Viva",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 6.0,
    prioridad: 3,
    activo: true,
    color: "#4F46E5",
    sectoresReferencia: ["Tumbaco Centro", "La Morita", "Hilacril", "El Arenal", "Puembo"],
    poligono: [
      [-0.255, -78.405],
      [-0.255, -78.32],
      [-0.15, -78.32],
      [-0.15, -78.405],
    ],
  },
  {
    id: "zon-valle-los-chillos",
    codigo: "valle_los_chillos",
    nombre: "Valle de los Chillos (Conocoto, San Rafael, Sangolquí)",
    provincia: "Pichincha",
    modoCobro: "TARIFA_FIJA",
    tarifaFija: 6.0,
    prioridad: 4,
    activo: true,
    color: "#7C3AED",
    sectoresReferencia: ["Conocoto", "La Armenia", "San Rafael", "Capelo", "Sangolquí / ESPE"],
    poligono: [
      [-0.37, -78.49],
      [-0.37, -78.41],
      [-0.245, -78.41],
      [-0.245, -78.49],
    ],
  },
  {
    id: "zon-sur-quito",
    codigo: "sur_quito",
    nombre: "Sur de Quito",
    provincia: "Pichincha",
    modoCobro: "POR_KM",
    tarifaFija: 4.0,
    prioridad: 5,
    activo: true,
    color: "#D97706",
    sectoresReferencia: ["Villaflora", "El Recreo", "Solanda", "Quitumbe", "Chillogallo"],
    poligono: [
      [-0.355, -78.58],
      [-0.355, -78.49],
      [-0.225, -78.492],
      [-0.222, -78.52],
      [-0.24, -78.565],
    ],
  },
  {
    id: "zon-calderon-carapungo",
    codigo: "calderon_carapungo",
    nombre: "Calderón y Carapungo",
    provincia: "Pichincha",
    modoCobro: "POR_KM",
    tarifaFija: 4.0,
    prioridad: 6,
    activo: true,
    color: "#EA580C",
    sectoresReferencia: ["Carapungo", "Calderón Centro", "Marianitas", "Llano Grande"],
    poligono: [
      [-0.134, -78.462],
      [-0.134, -78.395],
      [-0.04, -78.395],
      [-0.04, -78.462],
    ],
  },
  {
    id: "zon-pomasqui-mitad-mundo",
    codigo: "pomasqui_mitad_mundo",
    nombre: "Pomasqui y Mitad del Mundo",
    provincia: "Pichincha",
    modoCobro: "POR_KM",
    tarifaFija: 5.0,
    prioridad: 7,
    activo: true,
    color: "#0D9488",
    sectoresReferencia: ["Pomasqui", "San Antonio de Pichincha", "Ciudad Mitad del Mundo"],
    poligono: [
      [-0.095, -78.503],
      [-0.095, -78.435],
      [0.025, -78.435],
      [0.025, -78.503],
    ],
  },
];

export function crearHorariosRepartoPorDefecto(): ConfiguracionHorariosReparto {
  return {
    permitirHoraExacta: true,
    antelacionMinimaMinutos: 60,
    horaCorteMismoDia: "17:30",
    franjasDefecto: [
      {
        id: "franja_a",
        codigo: "A",
        etiqueta: "A) 09:00 - 13:00",
        horaInicio: "09:00",
        horaFin: "13:00",
        activo: true,
      },
      {
        id: "franja_b",
        codigo: "B",
        etiqueta: "B) 13:00 - 17:00",
        horaInicio: "13:00",
        horaFin: "17:00",
        activo: true,
      },
      {
        id: "franja_c",
        codigo: "C",
        etiqueta: "C) 17:00 - 20:00",
        horaInicio: "17:00",
        horaFin: "20:00",
        activo: true,
      },
    ],
    fechasEspeciales: [
      {
        id: "san_valentin",
        nombre: "San Valentín (14 de Febrero)",
        tipoRecurrencia: "ANUAL_MES_DIA",
        mesDia: "02-14",
        cerradoTotal: false,
        permitirHoraExacta: false,
        franjas: [
          {
            id: "sv_a",
            codigo: "A",
            etiqueta: "A) 07:00 - 14:00",
            horaInicio: "07:00",
            horaFin: "14:00",
            activo: true,
          },
          {
            id: "sv_b",
            codigo: "B",
            etiqueta: "B) 14:00 - 21:00",
            horaInicio: "14:00",
            horaFin: "21:00",
            activo: true,
          },
        ],
        notaCliente:
          "Por alta demanda de San Valentín, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
        activo: true,
      },
      {
        id: "dia_de_la_mujer",
        nombre: "Día de la Mujer (8 de Marzo)",
        tipoRecurrencia: "ANUAL_MES_DIA",
        mesDia: "03-08",
        cerradoTotal: false,
        permitirHoraExacta: false,
        franjas: [
          {
            id: "dmj_a",
            codigo: "A",
            etiqueta: "A) 07:00 - 14:00",
            horaInicio: "07:00",
            horaFin: "14:00",
            activo: true,
          },
          {
            id: "dmj_b",
            codigo: "B",
            etiqueta: "B) 14:00 - 21:00",
            horaInicio: "14:00",
            horaFin: "21:00",
            activo: true,
          },
        ],
        notaCliente:
          "Por alta demanda del Día de la Mujer, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
        activo: true,
      },
      {
        id: "dia_de_la_madre_ec",
        nombre: "Día de la Madre Ecuador (2.º domingo de Mayo)",
        tipoRecurrencia: "SEGUNDO_DOMINGO_MAYO",
        mesDia: null,
        fechaInicio: null,
        fechaFin: null,
        cerradoTotal: false,
        permitirHoraExacta: false,
        franjas: [
          {
            id: "dmd_a",
            codigo: "A",
            etiqueta: "A) 07:00 - 14:00",
            horaInicio: "07:00",
            horaFin: "14:00",
            activo: true,
          },
          {
            id: "dmd_b",
            codigo: "B",
            etiqueta: "B) 14:00 - 21:00",
            horaInicio: "14:00",
            horaFin: "21:00",
            activo: true,
          },
        ],
        notaCliente:
          "Por alta demanda del Día de la Madre, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
        activo: true,
      },
      {
        id: "flores_amarillas",
        nombre: "Flores Amarillas (21 de Septiembre)",
        tipoRecurrencia: "ANUAL_MES_DIA",
        mesDia: "09-21",
        cerradoTotal: false,
        permitirHoraExacta: false,
        franjas: [
          {
            id: "fa_a",
            codigo: "A",
            etiqueta: "A) 07:00 - 14:00",
            horaInicio: "07:00",
            horaFin: "14:00",
            activo: true,
          },
          {
            id: "fa_b",
            codigo: "B",
            etiqueta: "B) 14:00 - 21:00",
            horaInicio: "14:00",
            horaFin: "21:00",
            activo: true,
          },
        ],
        notaCliente:
          "Por alta demanda de Flores Amarillas, trabajamos únicamente en 2 rangos de entrega (07:00 - 14:00 y 14:00 - 21:00).",
        activo: true,
      },
    ],
  };
}

function normalizarFranjaReparto(raw: unknown, idx: number): FranjaHorarioReparto | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const horaInicio = String(f.horaInicio || f.hora_inicio || "09:00").trim();
  const horaFin = String(f.horaFin || f.hora_fin || "13:00").trim();
  const codigo = String(f.codigo || String.fromCharCode(65 + idx)).trim().toUpperCase();
  const etiquetaBase = String(f.etiqueta || `${codigo}) ${horaInicio} - ${horaFin}`).trim();
  return {
    id: String(f.id || `franja_${codigo.toLowerCase()}_${idx + 1}`),
    codigo,
    etiqueta: etiquetaBase,
    horaInicio,
    horaFin,
    activo: f.activo !== false,
    cupoMaximo:
      f.cupoMaximo !== undefined && f.cupoMaximo !== null && Number.isFinite(Number(f.cupoMaximo))
        ? Math.max(1, Math.round(Number(f.cupoMaximo)))
        : null,
  };
}

export function normalizarHorariosReparto(raw: unknown): ConfiguracionHorariosReparto {
  const base = crearHorariosRepartoPorDefecto();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;

  const franjasRaw = Array.isArray(obj.franjasDefecto) ? obj.franjasDefecto : null;
  const franjasDefecto =
    franjasRaw && franjasRaw.length > 0
      ? franjasRaw
          .map((item, idx) => normalizarFranjaReparto(item, idx))
          .filter((x): x is FranjaHorarioReparto => x !== null)
      : base.franjasDefecto;

  const especialesRaw = Array.isArray(obj.fechasEspeciales) ? obj.fechasEspeciales : null;
  const fechasEspeciales: FechaEspecialReparto[] = especialesRaw
    ? especialesRaw
        .map((item, idx): FechaEspecialReparto | null => {
          if (!item || typeof item !== "object") return null;
          const e = item as Record<string, unknown>;
          const tipoRaw = String(e.tipoRecurrencia || e.tipo_recurrencia || "FECHA_EXACTA").toUpperCase();
          const tipoRecurrencia: TipoRecurrenciaFechaEspecial =
            tipoRaw === "SEGUNDO_DOMINGO_MAYO"
              ? "SEGUNDO_DOMINGO_MAYO"
              : tipoRaw === "ANUAL_MES_DIA"
                ? "ANUAL_MES_DIA"
                : "FECHA_EXACTA";
          const franjasEsp = Array.isArray(e.franjas)
            ? e.franjas
                .map((f, fIdx) => normalizarFranjaReparto(f, fIdx))
                .filter((x): x is FranjaHorarioReparto => x !== null)
            : [];
          return {
            id: String(e.id || e.codigo || `especial_${idx + 1}`),
            nombre: String(e.nombre || `Fecha especial ${idx + 1}`).trim(),
            tipoRecurrencia,
            fechaInicio: e.fechaInicio ? String(e.fechaInicio).slice(0, 10) : null,
            fechaFin: e.fechaFin
              ? String(e.fechaFin).slice(0, 10)
              : e.fechaInicio
              ? String(e.fechaInicio).slice(0, 10)
              : null,
            mesDia: e.mesDia ? String(e.mesDia).trim() : null,
            cerradoTotal: Boolean(e.cerradoTotal),
            permitirHoraExacta: Boolean(e.permitirHoraExacta),
            franjas: franjasEsp,
            notaCliente: e.notaCliente ? String(e.notaCliente).trim() : null,
            activo: e.activo !== false,
          };
        })
        .filter((x): x is FechaEspecialReparto => x !== null)
    : base.fechasEspeciales;

  return {
    permitirHoraExacta:
      typeof obj.permitirHoraExacta === "boolean" ? obj.permitirHoraExacta : base.permitirHoraExacta,
    antelacionMinimaMinutos: Number.isFinite(Number(obj.antelacionMinimaMinutos))
      ? Math.max(0, Math.min(720, Math.round(Number(obj.antelacionMinimaMinutos))))
      : base.antelacionMinimaMinutos,
    horaCorteMismoDia:
      typeof obj.horaCorteMismoDia === "string" && /^\d{2}:\d{2}$/.test(obj.horaCorteMismoDia.trim())
        ? obj.horaCorteMismoDia.trim()
        : base.horaCorteMismoDia,
    franjasDefecto: franjasDefecto.length > 0 ? franjasDefecto : base.franjasDefecto,
    fechasEspeciales,
  };
}

function minutosDesdeHHMM(hhmm: string): number {
  const partes = hhmm.split(":");
  const h = Number(partes[0] ?? 0);
  const m = Number(partes[1] ?? 0);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

/** Obtiene fecha (YYYY-MM-DD) y hora (HH:MM) actuales en Ecuador (America/Guayaquil, UTC-5). */
export function obtenerFechaHoraEcuador(ahora: Date = new Date()): { fecha: string; hora: string } {
  const ecuador = new Date(ahora.getTime() - 5 * 60 * 60 * 1000);
  const y = ecuador.getUTCFullYear();
  const mo = String(ecuador.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ecuador.getUTCDate()).padStart(2, "0");
  const hh = String(ecuador.getUTCHours()).padStart(2, "0");
  const mm = String(ecuador.getUTCMinutes()).padStart(2, "0");
  return { fecha: `${y}-${mo}-${d}`, hora: `${hh}:${mm}` };
}

/**
 * Versión estricta para ARIA / MCP / flujo guiado (Cambio 3):
 * NO asume la fecha actual si `fechaIso` llega vacía, nula o inválida.
 * Devuelve `{ ok: false, motivo: "fecha_requerida" }`.
 */
export function consultarHorariosEntregaValidado(
  config: ConfiguracionLogisticaNegocio,
  fechaIso?: string | null,
  ahoraEcuador?: { fecha: string; hora: string }
):
  | { ok: false; motivo: "fecha_requerida" }
  | ({ ok: true } & ResultadoHorariosRepartoFecha) {
  const limpio = typeof fechaIso === "string" ? fechaIso.trim() : "";
  if (!limpio || !/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    return { ok: false, motivo: "fecha_requerida" };
  }
  const resultado = resolverHorariosRepartoParaFecha(config, limpio, ahoraEcuador);
  return { ok: true, ...resultado };
}

/**
 * Resuelve de forma determinista las franjas de entrega aplicables para una fecha YYYY-MM-DD,
 * priorizando fechas especiales exactas > recurrentes anuales MM-DD > horario por defecto.
 * Si la fecha consultada es HOY (Ecuador), filtra automáticamente las franjas cuyo cierre ya pasó.
 */
export function resolverHorariosRepartoParaFecha(
  config: ConfiguracionLogisticaNegocio,
  fechaIso?: string | null,
  ahoraEcuador?: { fecha: string; hora: string },
  opciones?: { omitirFiltroHoraActual?: boolean }
): ResultadoHorariosRepartoFecha {
  const reloj = ahoraEcuador ?? obtenerFechaHoraEcuador();
  const fecha =
    fechaIso && /^\d{4}-\d{2}-\d{2}$/.test(fechaIso.trim()) ? fechaIso.trim() : reloj.fecha;
  const mesDia = fecha.slice(5, 10);
  const horarios = normalizarHorariosReparto(config.horariosReparto);
  const recargoBase = Number.isFinite(Number(config.recargoHoraExacta))
    ? Number(config.recargoHoraExacta)
    : 3.0;

  const activasEspeciales = horarios.fechasEspeciales.filter((e) => e.activo !== false);

  const matchExacto = activasEspeciales.find(
    (e) =>
      e.tipoRecurrencia === "FECHA_EXACTA" &&
      Boolean(e.fechaInicio) &&
      fecha >= String(e.fechaInicio) &&
      fecha <= String(e.fechaFin || e.fechaInicio)
  );

  const matchAnual =
    matchExacto ??
    activasEspeciales.find((e) => e.tipoRecurrencia === "ANUAL_MES_DIA" && e.mesDia === mesDia) ??
    activasEspeciales.find(
      (e) => e.tipoRecurrencia === "SEGUNDO_DOMINGO_MAYO" && esSegundoDomingoDeMayo(fecha)
    );

  const filtrarSiEsHoy = (lista: FranjaHorarioReparto[]): FranjaHorarioReparto[] => {
    const soloActivas = lista.filter((f) => f.activo !== false);
    if (opciones?.omitirFiltroHoraActual || fecha !== reloj.fecha) return soloActivas;
    const minAhora = minutosDesdeHHMM(reloj.hora);
    const minCorte = horarios.horaCorteMismoDia
      ? minutosDesdeHHMM(horarios.horaCorteMismoDia)
      : 24 * 60;
    if (minCorte > 0 && minAhora > minCorte) {
      return [];
    }
    const antelacion = horarios.antelacionMinimaMinutos ?? 60;
    return soloActivas.filter((f) => minutosDesdeHHMM(f.horaFin) - antelacion > minAhora);
  };

  if (matchAnual) {
    const franjasBase = matchAnual.cerradoTotal ? [] : filtrarSiEsHoy(matchAnual.franjas);
    return {
      negocio: config.negocio,
      fecha,
      esFechaEspecial: true,
      nombreFechaEspecial: matchAnual.nombre,
      cerradoTotal: matchAnual.cerradoTotal,
      permitirHoraExacta: matchAnual.cerradoTotal ? false : matchAnual.permitirHoraExacta,
      recargoHoraExactaUsd:
        !matchAnual.cerradoTotal && matchAnual.permitirHoraExacta ? recargoBase : 0,
      horaCorteMismoDia: horarios.horaCorteMismoDia,
      notaCliente: matchAnual.notaCliente ?? null,
      franjas: franjasBase,
    };
  }

  return {
    negocio: config.negocio,
    fecha,
    esFechaEspecial: false,
    nombreFechaEspecial: null,
    cerradoTotal: false,
    permitirHoraExacta: horarios.permitirHoraExacta,
    recargoHoraExactaUsd: horarios.permitirHoraExacta ? recargoBase : 0,
    horaCorteMismoDia: horarios.horaCorteMismoDia,
    notaCliente: null,
    franjas: filtrarSiEsHoy(horarios.franjasDefecto),
  };
}

function sumarDiasFechaIso(fechaIso: string, dias: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + dias));
  return dt.toISOString().slice(0, 10);
}

/**
 * Devuelve la primera fecha YYYY-MM-DD (hora Ecuador) con despacho activo y
 * al menos una franja disponible según los horarios configurados del comercio.
 */
export function obtenerPrimeraFechaEntregaDisponible(
  config: ConfiguracionLogisticaNegocio,
  ahoraEcuador?: { fecha: string; hora: string }
): { fecha: string; franjaSugerida: string } {
  const reloj = ahoraEcuador ?? obtenerFechaHoraEcuador();
  for (let offset = 0; offset <= 14; offset += 1) {
    const candidata = sumarDiasFechaIso(reloj.fecha, offset);
    const res = resolverHorariosRepartoParaFecha(config, candidata, reloj);
    if (!res.cerradoTotal && res.franjas.length > 0) {
      return {
        fecha: candidata,
        franjaSugerida: res.franjas[0]!.etiqueta,
      };
    }
  }
  const manana = sumarDiasFechaIso(reloj.fecha, 1);
  const horarios = normalizarHorariosReparto(config.horariosReparto);
  return {
    fecha: manana,
    franjaSugerida: horarios.franjasDefecto[0]?.etiqueta ?? "A) 09:00 - 13:00",
  };
}

export interface ResultadoValidacionFechaEntrega {
  valida: boolean;
  fechaNormalizada: string;
  franjaNormalizada: string;
  motivo?: string;
  fechaSugerida?: string;
  franjaSugerida?: string;
  horariosFecha: ResultadoHorariosRepartoFecha;
}

/**
 * Controla estrictamente la fecha y el rango horario de entrega (independiente de la
 * fecha de creación/pago de la orden): bloquea fechas pasadas, fechas cerradas,
 * solicitudes del mismo día fuera de corte y rangos no vigentes.
 */
export function validarFechaYHorarioEntrega(
  config: ConfiguracionLogisticaNegocio,
  fechaIso: string | null | undefined,
  franjaHoraria?: string | null,
  ahoraEcuador?: { fecha: string; hora: string }
): ResultadoValidacionFechaEntrega {
  const reloj = ahoraEcuador ?? obtenerFechaHoraEcuador();
  const limpia = String(fechaIso ?? "").trim().slice(0, 10);
  const sugerida = obtenerPrimeraFechaEntregaDisponible(config, reloj);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpia)) {
    const horariosSug = resolverHorariosRepartoParaFecha(config, sugerida.fecha, reloj);
    return {
      valida: false,
      fechaNormalizada: sugerida.fecha,
      franjaNormalizada: sugerida.franjaSugerida,
      motivo: "Selecciona una fecha de entrega válida.",
      fechaSugerida: sugerida.fecha,
      franjaSugerida: sugerida.franjaSugerida,
      horariosFecha: horariosSug,
    };
  }

  if (limpia < reloj.fecha) {
    const horariosSug = resolverHorariosRepartoParaFecha(config, sugerida.fecha, reloj);
    return {
      valida: false,
      fechaNormalizada: sugerida.fecha,
      franjaNormalizada: sugerida.franjaSugerida,
      motivo: `La fecha de entrega (${limpia}) ya pasó. Selecciona hoy (${reloj.fecha}) o una fecha futura.`,
      fechaSugerida: sugerida.fecha,
      franjaSugerida: sugerida.franjaSugerida,
      horariosFecha: horariosSug,
    };
  }

  const horariosFecha = resolverHorariosRepartoParaFecha(config, limpia, reloj);
  if (horariosFecha.cerradoTotal) {
    return {
      valida: false,
      fechaNormalizada: sugerida.fecha,
      franjaNormalizada: sugerida.franjaSugerida,
      motivo:
        horariosFecha.notaCliente ||
        `No realizamos entregas el ${limpia}${
          horariosFecha.nombreFechaEspecial ? ` (${horariosFecha.nombreFechaEspecial})` : ""
        }. Elige otra fecha disponible.`,
      fechaSugerida: sugerida.fecha,
      franjaSugerida: sugerida.franjaSugerida,
      horariosFecha,
    };
  }

  if (horariosFecha.franjas.length === 0) {
    return {
      valida: false,
      fechaNormalizada: sugerida.fecha,
      franjaNormalizada: sugerida.franjaSugerida,
      motivo:
        limpia === reloj.fecha
          ? `Para entregas el mismo día el corte es a las ${horariosFecha.horaCorteMismoDia} (hora Ecuador). Programa tu entrega a partir de ${sugerida.fecha}.`
          : `No hay franjas horarias disponibles para el ${limpia}.`,
      fechaSugerida: sugerida.fecha,
      franjaSugerida: sugerida.franjaSugerida,
      horariosFecha,
    };
  }

  const franjaLimpia = String(franjaHoraria ?? "").trim();
  const esHoraExacta = franjaLimpia.toLowerCase() === "hora_exacta";
  if (esHoraExacta) {
    if (!horariosFecha.permitirHoraExacta) {
      return {
        valida: false,
        fechaNormalizada: limpia,
        franjaNormalizada: horariosFecha.franjas[0]!.etiqueta,
        motivo: `En ${horariosFecha.nombreFechaEspecial || limpia} trabajamos únicamente en rangos de entrega (sin hora exacta).`,
        fechaSugerida: limpia,
        franjaSugerida: horariosFecha.franjas[0]!.etiqueta,
        horariosFecha,
      };
    }
    return {
      valida: true,
      fechaNormalizada: limpia,
      franjaNormalizada: "hora_exacta",
      horariosFecha,
    };
  }

  const etiquetasValidas = horariosFecha.franjas.map((f) => f.etiqueta);
  const coincide =
    franjaLimpia &&
    etiquetasValidas.find(
      (et) =>
        et.toLowerCase() === franjaLimpia.toLowerCase() ||
        et.toLowerCase().includes(franjaLimpia.toLowerCase())
    );

  if (!coincide && franjaLimpia) {
    return {
      valida: false,
      fechaNormalizada: limpia,
      franjaNormalizada: horariosFecha.franjas[0]!.etiqueta,
      motivo: `El rango "${franjaLimpia}" ya no está disponible para el ${limpia}. Elige uno de los rangos habilitados.`,
      fechaSugerida: limpia,
      franjaSugerida: horariosFecha.franjas[0]!.etiqueta,
      horariosFecha,
    };
  }

  return {
    valida: true,
    fechaNormalizada: limpia,
    franjaNormalizada: coincide || horariosFecha.franjas[0]!.etiqueta,
    horariosFecha,
  };
}

export function crearConfiguracionLogisticaPorDefecto(
  negocio: string
): ConfiguracionLogisticaNegocio {
  const negNorm = (negocio || "tinkay").trim().toLowerCase();
  const esFloristeria = negNorm === "tinkay" || negNorm === "margaritas";
  return {
    negocio: negNorm,
    activo: true,
    origenNombre:
      negNorm === "tinkay"
        ? "Taller Tinkay Floristería"
        : negNorm === "margaritas"
        ? "Taller Margaritas Floristería"
        : `Sede Matriz ${negNorm.charAt(0).toUpperCase() + negNorm.slice(1)}`,
    origenDireccion: "El Batán Alto / Monteserrín, Quito, Pichincha",
    origenMapaUrl: URL_TIENDA_TINKAY_DEFECTO,
    origenLat: COORDENADAS_TALLER_TINKAY_DEFECTO.lat,
    origenLng: COORDENADAS_TALLER_TINKAY_DEFECTO.lng,
    zonaGratisNombre: "Cobertura Gratuita 4km",
    etiquetaEnvioGratis: esFloristeria
      ? "🌸 Envío Gratis en Centro-Norte de Quito"
      : "🚚 Envío Gratis en Centro-Norte de Quito",
    tarifaPorKm: 0.75,
    subsidioBaseUsd: 3.0,
    recargoMinimoExtra: 0.75,
    tarifaBaseNoIncluido: 3.0,
    recargoHoraExacta: 10.0,
    radioMaximoKm: 45.0,
    factorVialRespaldo: 1.32,
    permitirRetiroLocal: true,
    mostrarKilometrosCliente: false,
    envioGratisSoloRegistrados: true,
    tarifaBaseNoRegistradoUsd: 1.0,
    tarifaPorKmNoRegistradoUsd: 0.5,
    horariosReparto: crearHorariosRepartoPorDefecto(),
    ubicacionesFrecuentes: normalizarUbicacionesFrecuentes(undefined, negNorm),
    sectoresReparto: esFloristeria ? normalizarSectoresReparto(undefined) : [],
    zonas: ZONAS_PICHINCHA_POR_DEFECTO.map((z) => ({
      ...z,
      sectoresReferencia: [...z.sectoresReferencia],
      poligono: z.poligono.map(([lat, lng]) => [lat, lng]),
    })),
    actualizadoEn: null,
  };
}

function redondearMoneda(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Redondeo comercial de tarifas de envío en tramos de $0.50 USD:
 *  - Menos de $0.25 (0 a 24 ctv)   -> aproxima hacia abajo al entero inferior ($X.00)
 *  - De $0.25 a $0.50 (25 a 50 ctv) -> aproxima a $X.50
 *  - Más de $0.50 (51 a 99 ctv)     -> aproxima al siguiente entero superior ($(X+1).00)
 */
export function redondearTarifaComercialEnvio(valor: number): number {
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  const totalCentavos = Math.round(valor * 100);
  const enteros = Math.floor(totalCentavos / 100);
  const centavos = totalCentavos % 100;

  if (centavos < 25) {
    return enteros;
  }
  if (centavos <= 50) {
    return enteros + 0.5;
  }
  return enteros + 1;
}

function redondearKm(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export function esCoordenadaValida(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Calcula la distancia geodésica en línea recta (Haversine) en kilómetros.
 */
export function distanciaHaversineKm(a: CoordenadaGeo, b: CoordenadaGeo): number {
  const R = 6371; // Radio medio de la Tierra en km
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return R * c;
}

/**
 * Algoritmo Ray-Casting para determinar si un punto (lat, lng) cae dentro de un polígono.
 */
export function puntoEnPoligono(
  punto: CoordenadaGeo,
  poligono: [number, number][]
): boolean {
  if (!Array.isArray(poligono) || poligono.length < 3) return false;

  const y = punto.lat;
  const x = punto.lng;
  let dentro = false;

  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const vertI = poligono[i];
    const vertJ = poligono[j];
    if (!vertI || !vertJ) continue;

    const yi = vertI[0];
    const xi = vertI[1];
    const yj = vertJ[0];
    const xj = vertJ[1];

    const intersecta =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersecta) dentro = !dentro;
  }

  return dentro;
}

/**
 * Detecta si un texto contiene una URL acortada de mapas que requiere resolución HTTP en servidor.
 */
export function esUrlMapaAcortada(texto: string): boolean {
  const limpio = (texto || "").trim();
  return /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|waze\.com\/ul|ul\.waze\.com|maps\.apple\.com\/\?[^#]*address=|bit\.ly|tinyurl\.com)\/[^\s]*/i.test(
    limpio
  );
}

/**
 * Extrae la primera URL HTTP/HTTPS de mapas encontrada dentro de un mensaje libre (ej. chat o WhatsApp).
 */
export function extraerPrimeraUrlDeTexto(texto: string): string | null {
  const match = (texto || "").match(/https?:\/\/[^\s<>"')]+/i);
  if (!match?.[0]) return null;
  return match[0].replace(/[.,;!?]+$/, "");
}

const OLC_ALFABETO = "23456789CFGHJMPQRVWX";
const OLC_RESOLUCIONES_PAR = [20, 1, 0.05, 0.0025, 0.000125] as const;

function normalizarTextoGeo(texto: string): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function textoIndicaContextoPichinchaOQuito(texto: string): boolean {
  const norm = normalizarTextoGeo(texto);
  return /\b(quito|pichincha|ecuador|cumbaya|tumbaco|sangolqui|conocoto|calderon|pomasqui|nayon|tanda|puembo|pifo|tababela|machachi|cayambe|mejia|ruminahui|amaguana|alangasi|san rafael|llano chico|zambiza|carapungo|carcelen|cotocollao|inaquito|mariscal|chillogallo|quitumbe|guamani|solanda|villaflora)\b/.test(
    norm
  );
}

function textoIndicaCiudadFueraDePichincha(texto: string): boolean {
  const norm = normalizarTextoGeo(texto);
  if (textoIndicaContextoPichinchaOQuito(norm)) return false;
  return /\b(guayaquil|cuenca|ambato|manta|machala|loja|riobamba|esmeraldas|portoviejo|ibarra|santo domingo|salinas|galapagos|latacunga|babahoyo|quevedo|milagro|daule|samborondon|tulcan|otavalo|colombia|bogota|medellin|cali|peru|lima|estados unidos|united states|usa|miami|virginia|new york|texas|california|espana|madrid|barcelona|mexico|chile|santiago|argentina|buenos aires)\b/.test(
    norm
  );
}

function codificarPrefijoOlc(lat: number, lng: number, longitudPrefijo: number): string {
  let latAjust = Math.min(90, Math.max(-90, lat)) + 90;
  let lngAjust = (((lng + 180) % 360) + 360) % 360;
  if (latAjust >= 180) latAjust = 179.999999;

  let salida = "";
  const pares = Math.min(4, Math.floor(longitudPrefijo / 2));
  for (let i = 0; i < pares; i++) {
    const res = OLC_RESOLUCIONES_PAR[i]!;
    const dLat = Math.min(19, Math.max(0, Math.floor(latAjust / res)));
    const dLng = Math.min(19, Math.max(0, Math.floor(lngAjust / res)));
    salida += OLC_ALFABETO[dLat]! + OLC_ALFABETO[dLng]!;
    latAjust -= dLat * res;
    lngAjust -= dLng * res;
  }
  return salida;
}

function decodificarPlusCodeCompleto(codigoCompleto: string): CoordenadaGeo | null {
  const limpio = codigoCompleto.replace(/\+/g, "").toUpperCase();
  if (limpio.length < 8) return null;

  let lat = 0;
  let lng = 0;
  let latRes = 20;
  let lngRes = 20;

  const limitePares = Math.min(10, limpio.length);
  for (let i = 0; i + 1 < limitePares; i += 2) {
    const chLat = limpio[i]!;
    const chLng = limpio[i + 1]!;
    if (chLat === "0" && chLng === "0") {
      break;
    }
    const idxLat = OLC_ALFABETO.indexOf(chLat);
    const idxLng = OLC_ALFABETO.indexOf(chLng);
    if (idxLat < 0 || idxLng < 0) return null;
    const res = OLC_RESOLUCIONES_PAR[i / 2]!;
    lat += idxLat * res;
    lng += idxLng * res;
    latRes = res;
    lngRes = res;
  }

  for (let i = 10; i < Math.min(15, limpio.length); i++) {
    const idx = OLC_ALFABETO.indexOf(limpio[i]!);
    if (idx < 0) return null;
    latRes /= 5;
    lngRes /= 4;
    const fila = Math.floor(idx / 4);
    const col = idx % 4;
    lat += fila * latRes;
    lng += col * lngRes;
  }

  const latFinal = Math.round((lat + latRes / 2 - 90) * 1e7) / 1e7;
  const lngFinal = Math.round((lng + lngRes / 2 - 180) * 1e7) / 1e7;
  if (!esCoordenadaValida(latFinal, lngFinal)) return null;
  return { lat: latFinal, lng: lngFinal };
}

/**
 * Decodifica un Google Plus Code (Open Location Code) completo (ej. "67F3RGH5+5PW")
 * o corto con referencia geográfica (ej. "RGH5+5PW" usando Taller Tinkay en Quito).
 * Precisión aproximada: ~14m × 14m (100% determinista y sin depender de la IP del servidor).
 */
export function decodificarPlusCode(
  codigo: string,
  referencia: CoordenadaGeo = COORDENADAS_TALLER_TINKAY_DEFECTO
): CoordenadaGeo | null {
  const limpio = (codigo || "").trim().toUpperCase();
  const idxMas = limpio.indexOf("+");
  if (idxMas < 4 || idxMas > 8 || idxMas % 2 !== 0 || limpio.indexOf("+", idxMas + 1) !== -1) {
    return null;
  }

  const antes = limpio.slice(0, idxMas);
  const despues = limpio.slice(idxMas + 1);
  if (despues.length > 5) return null;
  if (!/^[23456789CFGHJMPQRVWX0]+$/.test(antes)) return null;
  if (despues && !/^[23456789CFGHJMPQRVWX]+$/.test(despues)) return null;

  if (idxMas === 8) {
    return decodificarPlusCodeCompleto(limpio);
  }

  if (antes.includes("0") || !esCoordenadaValida(referencia.lat, referencia.lng)) {
    return null;
  }

  const longitudPrefijo = 8 - idxMas;
  const resolucion = Math.pow(20, 2 - longitudPrefijo / 2);
  const mediaResolucion = resolucion / 2;
  const prefijo = codificarPrefijoOlc(referencia.lat, referencia.lng, longitudPrefijo);
  const base = decodificarPlusCodeCompleto(`${prefijo}${limpio}`);
  if (!base) return null;

  let { lat, lng } = base;
  if (referencia.lat + mediaResolucion < lat && lat - resolucion >= -90) {
    lat -= resolucion;
  } else if (referencia.lat - mediaResolucion > lat && lat + resolucion <= 90) {
    lat += resolucion;
  }

  if (referencia.lng + mediaResolucion < lng) {
    lng -= resolucion;
  } else if (referencia.lng - mediaResolucion > lng) {
    lng += resolucion;
  }

  lat = Math.round(lat * 1e7) / 1e7;
  lng = Math.round(lng * 1e7) / 1e7;
  return esCoordenadaValida(lat, lng) ? { lat, lng } : null;
}

/**
 * Extrae un Google Plus Code (ej. "RGH5+5PW" o "67F3RGH5+5PW") desde una URL de Google Maps
 * (`/maps/place/RGH5%2B5PW+...`) o texto libre.
 */
export function extraerPlusCodeDeTextoOUrl(
  entrada: string
): { codigo: string; esCompleto: boolean; contexto: string } | null {
  if (!entrada || typeof entrada !== "string") return null;

  const evaluarTexto = (
    textoEvaluado: string,
    contexto: string
  ): { codigo: string; esCompleto: boolean; contexto: string } | null => {
    const match = textoEvaluado.match(
      /(?:^|[\s,(])([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,4})(?=$|[\s,.)!?;])/
    );
    if (!match?.[1]) return null;
    const codigo = match[1].toUpperCase();
    const idxMas = codigo.indexOf("+");
    if (idxMas !== 4 && idxMas !== 6 && idxMas !== 8) return null;
    return { codigo, esCompleto: idxMas === 8, contexto };
  };

  // 1. Segmento /maps/place/... (maneja %2B como "+" del Plus Code y "+" como espacio)
  const matchPlace = entrada.match(/\/maps\/place\/([^/?#]+)/i);
  if (matchPlace?.[1]) {
    const segmentoCrudo = matchPlace[1];
    let decodificadoConEspacios = segmentoCrudo.replace(/\+/g, " ");
    try {
      decodificadoConEspacios = decodeURIComponent(decodificadoConEspacios);
    } catch {
      // Conservar valor
    }
    const enPlace = evaluarTexto(decodificadoConEspacios, decodificadoConEspacios);
    if (enPlace) return enPlace;

    // Respaldo cuando el cliente ya decodificó %2B a "+" (ej. /maps/place/RGH5+5PW+Funeraria...)
    const matchPlaceMasLiteral = segmentoCrudo.match(
      /^([23456789CFGHJMPQRVWX]{4,8})\+([23456789CFGHJMPQRVWX]{2,4})(?:\+|%20|\s|,|$)/
    );
    if (matchPlaceMasLiteral?.[1] && matchPlaceMasLiteral?.[2]) {
      const codigo = `${matchPlaceMasLiteral[1]}+${matchPlaceMasLiteral[2]}`.toUpperCase();
      const idxMas = codigo.indexOf("+");
      if (idxMas === 4 || idxMas === 6 || idxMas === 8) {
        return { codigo, esCompleto: idxMas === 8, contexto: decodificadoConEspacios };
      }
    }
  }

  // 2. Parámetros de búsqueda (?q=RGH5%2B5PW+Quito)
  const matchQuery = entrada.match(/[?&](?:q|query)=([^&#]+)/i);
  if (matchQuery?.[1]) {
    let qDec = matchQuery[1].replace(/\+/g, " ");
    try {
      qDec = decodeURIComponent(qDec);
    } catch {
      // Conservar valor
    }
    const enQuery = evaluarTexto(qDec, qDec);
    if (enQuery) return enQuery;
  }

  // 3. Texto plano (fuera de URLs crudas sin Plus Code)
  if (!/^https?:\/\//i.test(entrada.trim())) {
    return evaluarTexto(entrada.trim(), entrada.trim());
  }

  return null;
}

export function limpiarPlusCodeDeNombreLugar(texto?: string): string | undefined {
  if (!texto) return undefined;
  const limpio = texto
    .replace(
      /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,4}(?:\s*[,·-]\s*|\s+)/i,
      ""
    )
    .trim();
  return limpio.length >= 3 ? limpio : texto.trim() || undefined;
}

function extraerMetaTagHtml(html: string, propiedad: string): string | undefined {
  const esc = propiedad.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patron1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${esc}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const patron2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${esc}["']`,
    "i"
  );
  const valor = html.match(patron1)?.[1] ?? html.match(patron2)?.[1];
  if (!valor) return undefined;
  return valor
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

/**
 * Extrae coordenadas (lat, lng) directamente de enlaces de Google Maps, Apple Maps, Waze,
 * OpenStreetMap, Plus Codes (ej. RGH5+5PW) o texto con coordenadas decimales.
 * Prioriza el pin exacto (!3d...!4d...) sobre el centro de cámara (@lat,lng).
 */
export function extraerCoordenadasDeTextoOUrl(
  entrada: string,
  referencia: CoordenadaGeo = COORDENADAS_TALLER_TINKAY_DEFECTO
): CoordenadaGeo | null {
  if (!entrada || typeof entrada !== "string") return null;
  let texto = entrada.trim();
  try {
    texto = decodeURIComponent(texto);
  } catch {
    // Conservar cadena original si contiene % aislados
  }

  // 1. Pin exacto de lugar en Google Maps: !3d-0.1648075!4d-78.466175 (el último par suele ser el lugar seleccionado)
  const matches3d4d = Array.from(
    texto.matchAll(/!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/g)
  );
  if (matches3d4d.length > 0) {
    const ultimo = matches3d4d[matches3d4d.length - 1];
    if (ultimo) {
      const lat = Number(ultimo[1]);
      const lng = Number(ultimo[2]);
      if (esCoordenadaValida(lat, lng)) return { lat, lng };
    }
  }

  // 2. Parámetros explícitos en Google Maps, Apple Maps o Waze: ?q=lat,lng | ?ll=lat,lng | ?query=lat,lng | ?destination=lat,lng | ?coordinate=lat,lng
  const matchQuery = texto.match(
    /[?&](?:q|query|ll|sll|destination|daddr|coordinate|center)=(?:loc:)?[\s+]*(-?\d{1,2}\.\d{3,})[\s+]*,[\s+]*(-?\d{1,3}\.\d{3,})/i
  );
  if (matchQuery) {
    const lat = Number(matchQuery[1]);
    const lng = Number(matchQuery[2]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }

  // 3. Ruta /maps/search/lat,lng o /maps/place/lat,lng (soporta separador URL ",+" como /maps/search/-0.216873,+-78.504598/)
  const matchSearchPath = texto.match(
    /\/maps\/(?:search|place|dir)\/[^\s/?#]*?(-?\d{1,2}\.\d{3,})[\s+]*,[\s+]*(-?\d{1,3}\.\d{3,})/i
  );
  if (matchSearchPath) {
    const lat = Number(matchSearchPath[1]);
    const lng = Number(matchSearchPath[2]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }

  // 4. Waze con parámetros separados lat=...&lon=...
  const matchWazeLat = texto.match(/[?&]lat=(-?\d{1,2}\.\d{3,})/i);
  const matchWazeLon = texto.match(/[?&](?:lon|lng)=(-?\d{1,3}\.\d{3,})/i);
  if (matchWazeLat && matchWazeLon) {
    const lat = Number(matchWazeLat[1]);
    const lng = Number(matchWazeLon[1]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }

  // 5. OpenStreetMap: #map=17/-0.18065/-78.46783 o mlat=...&mlon=...
  const matchOsmHash = texto.match(
    /#map=\d+(?:\.\d+)?\/(-?\d{1,2}\.\d{3,})\/(-?\d{1,3}\.\d{3,})/i
  );
  if (matchOsmHash) {
    const lat = Number(matchOsmHash[1]);
    const lng = Number(matchOsmHash[2]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }
  const matchOsmMlat = texto.match(/mlat=(-?\d{1,2}\.\d{3,}).*?mlon=(-?\d{1,3}\.\d{3,})/i);
  if (matchOsmMlat) {
    const lat = Number(matchOsmMlat[1]);
    const lng = Number(matchOsmMlat[2]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }

  // 6. Viewport de Google Maps: /@-0.1648075,-78.4687499,17z
  const matchViewport = texto.match(/\/@(-?\d{1,2}\.\d{3,})[\s+]*,[\s+]*(-?\d{1,3}\.\d{3,})/);
  if (matchViewport) {
    const lat = Number(matchViewport[1]);
    const lng = Number(matchViewport[2]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }

  // 7. Coordenadas directas pegadas en texto (ej. "-0.18065, -78.46783")
  const matchPlano = texto.match(
    /(?:^|[\s(])(-?\d{1,2}\.\d{4,})[\s+]*,[\s+]*(-?\d{1,3}\.\d{4,})(?:$|[\s)])/
  );
  if (matchPlano) {
    const lat = Number(matchPlano[1]);
    const lng = Number(matchPlano[2]);
    if (esCoordenadaValida(lat, lng)) return { lat, lng };
  }

  // 8. Google Plus Code en URL (/maps/place/RGH5%2B5PW+...) o texto ("RGH5+5PW Quito")
  const plusCode = extraerPlusCodeDeTextoOUrl(entrada);
  if (plusCode) {
    if (plusCode.esCompleto) {
      const dec = decodificarPlusCode(plusCode.codigo);
      if (dec) return dec;
    } else if (!textoIndicaCiudadFueraDePichincha(plusCode.contexto)) {
      const dec = decodificarPlusCode(plusCode.codigo, referencia);
      if (dec) return dec;
    }
  }

  return null;
}

/**
 * Extrae el nombre legible de lugar o calle codificado dentro de una URL expandida de Google Maps (`/maps/place/...`).
 */
export function extraerNombreLugarDeUrlMapa(urlOTexto: string): string | undefined {
  if (!urlOTexto || typeof urlOTexto !== "string") return undefined;
  const match = urlOTexto.match(/\/maps\/place\/([^/?#]+)/i);
  if (!match?.[1]) return undefined;
  let decodificado = match[1].replace(/\+/g, " ");
  try {
    decodificado = decodeURIComponent(decodificado);
  } catch {
    // Conservar valor
  }
  const limpio = limpiarPlusCodeDeNombreLugar(decodificado.trim()) || "";
  if (!limpio || limpio.length < 3) return undefined;
  // Descartar si son únicamente coordenadas DMS o decimales (ej. "-0.245,-78.518" o "0°14'42.0\"S")
  if (/^[-+\d.,\s°'"NSEW]+$/i.test(limpio)) return undefined;
  if (/^google\s*maps$/i.test(limpio)) return undefined;
  return limpio;
}

/**
 * Enlaces de «Compartir lugar» de Google Maps (maps.app.goo.gl/…?g_st=ic) redirigen a
 * `maps.google.com/?q=Nombre, dirección&ftid=0x…:0x…` SIN coordenadas, y la página completa
 * de Google Maps vista desde el servidor solo trae la ubicación por IP. Aquí se leen el texto
 * del lugar (q) y su identificador (ftid) para buscarlo después.
 */
export function extraerConsultaLugarDeUrlMapa(
  url: string
): { consulta?: string; ftid?: string } | null {
  if (!url || typeof url !== "string") return null;
  const urls = [url];
  try {
    const continuar = new URL(url).searchParams.get("continue");
    if (continuar) urls.push(continuar);
  } catch {
    // URL mal formada
  }
  let consulta: string | undefined;
  let ftid: string | undefined;
  for (const u of urls) {
    try {
      const params = new URL(u).searchParams;
      const q = (params.get("q") || params.get("query") || "").trim();
      if (!consulta && q && !/^[-+\d.,\s]+$/.test(q) && !/^loc:/i.test(q)) consulta = q;
      const f = (params.get("ftid") || "").trim();
      if (!ftid && /^0x[0-9a-f]+:0x[0-9a-f]+$/i.test(f)) ftid = f.toLowerCase();
    } catch {
      // Se ignora esta variante
    }
  }
  return consulta || ftid ? { consulta, ftid } : null;
}

/**
 * Busca el lugar en el buscador de Google Maps (`/search?tbm=map`), que sí devuelve las
 * coordenadas del lugar junto a su identificador: `[null,null,LAT,LNG],"0x…:0x…"`.
 * Si hay ftid se toma exactamente ese lugar; si no, el resultado más cercano a la referencia.
 * Se descartan resultados a más de 300 km (Pichincha).
 */
export async function buscarLugarGoogleMapsPorConsulta(
  consulta: string,
  ftid?: string,
  referencia: CoordenadaGeo = COORDENADAS_TALLER_TINKAY_DEFECTO
): Promise<CoordenadaGeo | null> {
  const texto = (consulta || "").trim();
  if (!texto) return null;
  try {
    const url =
      "https://www.google.com/search?tbm=map&hl=es&gl=ec&q=" +
      encodeURIComponent(texto) +
      (ftid ? `&ftid=${encodeURIComponent(ftid)}` : "");
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "es-EC,es;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const cuerpo = await res.text();
    const candidatos: Array<{ coord: CoordenadaGeo; id: string }> = [];
    // Google usa dos formas: [null,null,LAT,LNG],"0x…:0x…"  y  "0x…:0x…",[null,null,LAT,LNG]
    const patronCoordId =
      /\[null,null,(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})\],"(0x[0-9a-f]+:0x[0-9a-f]+)"/gi;
    const patronIdCoord =
      /"(0x[0-9a-f]+:0x[0-9a-f]+)",\[null,null,(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})\]/gi;
    const agregar = (latTxt?: string, lngTxt?: string, id?: string) => {
      const lat = Number(latTxt);
      const lng = Number(lngTxt);
      if (id && esCoordenadaValida(lat, lng)) {
        candidatos.push({ coord: { lat, lng }, id: id.toLowerCase() });
      }
    };
    for (const m of cuerpo.matchAll(patronCoordId)) agregar(m[1], m[2], m[3]);
    for (const m of cuerpo.matchAll(patronIdCoord)) agregar(m[2], m[3], m[1]);
    const cercanos = candidatos.filter((c) => distanciaHaversineKm(referencia, c.coord) <= 300);
    if (ftid) {
      const exacto = cercanos.find((c) => c.id === ftid.toLowerCase());
      if (exacto) return exacto.coord;
    }
    if (cercanos.length === 0) return null;
    cercanos.sort(
      (a, b) => distanciaHaversineKm(referencia, a.coord) - distanciaHaversineKm(referencia, b.coord)
    );
    return cercanos[0]!.coord;
  } catch {
    return null;
  }
}

/**
 * Resuelve en servidor enlaces acortados de Google Maps / Waze / Apple Maps siguiendo redirecciones HTTP.
 * Evita tomar las coordenadas de geolocalización por IP del servidor (ej. Vercel `iad1` en Virginia, EE. UU.)
 * cuando Google Maps devuelve su shell genérico SPA sin resolver el lugar en SSR.
 */
export async function resolverEnlaceMapaACoordenadas(
  entrada: string,
  opciones?: { referencia?: CoordenadaGeo }
): Promise<{ coordenadas: CoordenadaGeo | null; urlExpandida?: string; nombreLugar?: string }> {
  const referencia = opciones?.referencia ?? COORDENADAS_TALLER_TINKAY_DEFECTO;
  const directo = extraerCoordenadasDeTextoOUrl(entrada, referencia);
  if (directo) {
    return {
      coordenadas: directo,
      nombreLugar: extraerNombreLugarDeUrlMapa(entrada),
    };
  }

  const urlDetectada = extraerPrimeraUrlDeTexto(entrada);
  if (!urlDetectada) {
    return { coordenadas: null };
  }

  // 0. Seguir las redirecciones UNA A UNA leyendo la cabecera Location. Un enlace corto
  //    (maps.app.goo.gl/…) responde con la URL completa del lugar, que ya trae el pin
  //    (!3dLAT!4dLNG). Así no dependemos de cargar la página de Google Maps desde el servidor,
  //    que a veces termina en la pantalla de consentimiento (consent.google.com?continue=…,
  //    con la URL codificada) o en una página genérica sin coordenadas.
  let consultaLugar = extraerConsultaLugarDeUrlMapa(urlDetectada);
  const nombreDesdeConsulta = () =>
    consultaLugar?.consulta ? consultaLugar.consulta.split(",")[0]!.trim() || undefined : undefined;
  const buscarPorConsulta = async (urlBase?: string) => {
    if (!consultaLugar?.consulta) return null;
    const coord = await buscarLugarGoogleMapsPorConsulta(
      consultaLugar.consulta,
      consultaLugar.ftid,
      referencia
    );
    return coord
      ? { coordenadas: coord, urlExpandida: urlBase, nombreLugar: nombreDesdeConsulta() }
      : null;
  };
  try {
    let urlSalto = urlDetectada;
    for (let salto = 0; salto < 6; salto += 1) {
      const resSalto = await fetch(urlSalto, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(5000),
      });
      const location = resSalto.headers.get("location");
      if (!location || resSalto.status < 300 || resSalto.status >= 400) break;
      const siguiente = new URL(location, urlSalto).toString();
      consultaLugar = consultaLugar ?? extraerConsultaLugarDeUrlMapa(siguiente);
      const candidatos = [siguiente];
      try {
        candidatos.push(decodeURIComponent(siguiente));
        const continuar = new URL(siguiente).searchParams.get("continue");
        if (continuar) candidatos.push(continuar, decodeURIComponent(continuar));
      } catch {
        // URL mal formada: se prueban solo los candidatos que ya hay
      }
      for (const cand of candidatos) {
        const coord = extraerCoordenadasDeTextoOUrl(cand, referencia);
        if (coord) {
          return {
            coordenadas: coord,
            urlExpandida: cand,
            nombreLugar: extraerNombreLugarDeUrlMapa(cand),
          };
        }
      }
      urlSalto = siguiente;
    }
  } catch {
    // Sin respuesta en este paso: se intenta abajo cargando la página completa
  }

  // 0.b Enlace de «Compartir lugar» (q=nombre, dirección + ftid): buscar ese lugar exacto
  const porConsulta = await buscarPorConsulta(urlDetectada);
  if (porConsulta) return porConsulta;

  try {
    const respuesta = await fetch(urlDetectada, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(6000),
    });

    const urlFinal = respuesta.url || urlDetectada;
    const pistaUrl = extraerNombreLugarDeUrlMapa(urlFinal);
    let urlFinalDecodificada = urlFinal;
    try {
      urlFinalDecodificada = decodeURIComponent(urlFinal);
    } catch {
      // Se usa tal cual
    }
    const desdeUrlFinal =
      extraerCoordenadasDeTextoOUrl(urlFinal, referencia) ??
      extraerCoordenadasDeTextoOUrl(urlFinalDecodificada, referencia);
    if (desdeUrlFinal) {
      return {
        coordenadas: desdeUrlFinal,
        urlExpandida: urlFinal,
        nombreLugar: pistaUrl,
      };
    }

    const html = await respuesta.text();
    const tituloOg = extraerMetaTagHtml(html, "og:title");
    const descOg = extraerMetaTagHtml(html, "og:description");
    const imagenOg = extraerMetaTagHtml(html, "og:image") || "";
    const pistaLugar =
      pistaUrl ||
      (tituloOg &&
      !/^google\s*maps$/i.test(tituloOg) &&
      !/^[-+\d.,\s°'"NSEW]+$/i.test(tituloOg)
        ? limpiarPlusCodeDeNombreLugar(
            tituloOg.replace(/\s*[-·|]\s*Google Maps.*$/i, "").trim()
          )
        : undefined);

    // 1. Patrón explícito de pin exacto en HTML (!3dLAT!4dLNG) — nunca es geolocalización por IP
    const match3d4d = html.match(/!3d(-?\d{1,2}\.\d{4,})!4d(-?\d{1,3}\.\d{4,})/);
    if (match3d4d) {
      const lat = Number(match3d4d[1]);
      const lng = Number(match3d4d[2]);
      if (esCoordenadaValida(lat, lng)) {
        return {
          coordenadas: { lat, lng },
          urlExpandida: urlFinal,
          nombreLugar: pistaLugar,
        };
      }
    }

    // 2. Plus Code presente en los metadatos del lugar (og:title / og:description)
    const metaTexto = [tituloOg, descOg].filter(Boolean).join(" ");
    if (metaTexto) {
      const desdeMeta = extraerCoordenadasDeTextoOUrl(metaTexto, referencia);
      if (desdeMeta) {
        return {
          coordenadas: desdeMeta,
          urlExpandida: urlFinal,
          nombreLugar: pistaLugar,
        };
      }
    }

    // Detectar shell genérico SPA de Google Maps (cuando no resuelve el lugar en SSR,
    // `staticmap?center=` contiene la geolocalización IP del servidor Vercel en Virginia, EE. UU.)
    const esShellGenericoGoogleMaps =
      (!tituloOg || /^google\s*maps$/i.test(tituloOg)) &&
      (!descOg ||
        /find local businesses|encuentra negocios locales|view maps and get driving/i.test(
          descOg
        ));
    const staticMapTieneMarcador = /[?&]markers=/i.test(imagenOg);
    const pistaIndicaPichincha = Boolean(
      pistaLugar && textoIndicaContextoPichinchaOQuito(pistaLugar)
    );

    const esCoordenadaSospechosaDeIpServidor = (coord: CoordenadaGeo): boolean => {
      if (esShellGenericoGoogleMaps && !staticMapTieneMarcador) {
        return true;
      }
      if (pistaIndicaPichincha && distanciaHaversineKm(referencia, coord) > 300) {
        return true;
      }
      return false;
    };

    // 3. Meta og:image / staticmap de Google Maps (center=lat%2Clng) — solo si NO es shell IP genérico
    const matchCenter = (imagenOg || html).match(
      /center=(-?\d{1,2}\.\d{4,})(?:%2C|,)(-?\d{1,3}\.\d{4,})/i
    );
    if (matchCenter) {
      const lat = Number(matchCenter[1]);
      const lng = Number(matchCenter[2]);
      if (esCoordenadaValida(lat, lng) && !esCoordenadaSospechosaDeIpServidor({ lat, lng })) {
        return {
          coordenadas: { lat, lng },
          urlExpandida: urlFinal,
          nombreLugar: pistaLugar,
        };
      }
    }

    const matchArroba = html.match(/@(-?\d{1,2}\.\d{4,}),(-?\d{1,3}\.\d{4,})/);
    if (matchArroba) {
      const lat = Number(matchArroba[1]);
      const lng = Number(matchArroba[2]);
      if (esCoordenadaValida(lat, lng) && !esCoordenadaSospechosaDeIpServidor({ lat, lng })) {
        return {
          coordenadas: { lat, lng },
          urlExpandida: urlFinal,
          nombreLugar: pistaLugar,
        };
      }
    }

    if (!consultaLugar?.consulta) {
      consultaLugar = extraerConsultaLugarDeUrlMapa(urlFinal);
      const porConsultaFinal = await buscarPorConsulta(urlFinal);
      if (porConsultaFinal) return porConsultaFinal;
    }

    return {
      coordenadas: null,
      urlExpandida: urlFinal,
      nombreLugar: pistaLugar || nombreDesdeConsulta(),
    };
  } catch {
    return { coordenadas: null, nombreLugar: nombreDesdeConsulta() };
  }
}

/**
 * Calcula la distancia vial real en Quito / Pichincha usando OSRM (OpenStreetMap Routing Machine)
 * con respaldo instantáneo por Haversine × factor topográfico.
 */
export async function calcularRutaVialOsrm(
  origen: CoordenadaGeo,
  destino: CoordenadaGeo,
  factorRespaldo = 1.32
): Promise<{
  distanciaKm: number;
  duracionMinutos: number | null;
  geometria?: [number, number][];
  fuente: "OSRM" | "ESTIMACION_VIAL";
}> {
  const lineal = distanciaHaversineKm(origen, destino);
  if (lineal < 0.05) {
    return { distanciaKm: 0, duracionMinutos: 1, fuente: "OSRM" };
  }

  try {
    const endpoint = `https://router.project-osrm.org/route/v1/driving/${origen.lng},${origen.lat};${destino.lng},${destino.lat}?overview=simplified&geometries=geojson`;
    const res = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance?: number;
          duration?: number;
          geometry?: { coordinates?: [number, number][] };
        }>;
      };
      const ruta = json.routes?.[0];
      if (json.code === "Ok" && ruta && typeof ruta.distance === "number" && ruta.distance > 0) {
        const coords = Array.isArray(ruta.geometry?.coordinates)
          ? ruta.geometry!.coordinates!.map(
              ([lng, lat]) => [lat, lng] as [number, number]
            )
          : undefined;
        return {
          distanciaKm: redondearKm(ruta.distance / 1000),
          duracionMinutos:
            typeof ruta.duration === "number" ? Math.max(1, Math.round(ruta.duration / 60)) : null,
          geometria: coords,
          fuente: "OSRM",
        };
      }
    }
  } catch {
    // Respaldo topográfico si OSRM público está saturado o sin red
  }

  const estimada = redondearKm(lineal * (factorRespaldo > 1 ? factorRespaldo : 1.32));
  return {
    distanciaKm: estimada,
    duracionMinutos: Math.max(5, Math.round((estimada / 28) * 60)),
    fuente: "ESTIMACION_VIAL",
  };
}

/**
 * Busca calles, barrios, edificios o parroquias en Pichincha / Ecuador mediante Nominatim (OpenStreetMap).
 */
export async function buscarDireccionesPichincha(
  consulta: string
): Promise<SugerenciaDireccionMapa[]> {
  const qLimpia = limpiarPlusCodeDeNombreLugar((consulta || "").trim()) || (consulta || "").trim();
  const q = qLimpia.trim();
  if (q.length < 3 || /^https?:\/\//i.test(q)) return [];

  const terminoConContexto = /quito|pichincha|ecuador|cumbay|tumbaco|sangolqu|conocoto|calder/i.test(
    q
  )
    ? q
    : `${q}, Quito, Pichincha, Ecuador`;

  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=jsonv2` +
      `&countrycodes=ec&viewbox=-79.10,0.18,-78.10,-0.65&bounded=0&limit=6&addressdetails=1` +
      `&q=${encodeURIComponent(terminoConContexto)}`;

    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": "es",
        "User-Agent": "EcosistemaTinkayLogistica/1.0 (https://tinkay-web.vercel.app)",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return [];
    const items = (await res.json()) as Array<{
      display_name?: string;
      name?: string;
      lat?: string;
      lon?: string;
    }>;

    if (!Array.isArray(items)) return [];
    return items
      .map((it) => {
        const lat = Number(it.lat);
        const lng = Number(it.lon);
        if (!esCoordenadaValida(lat, lng)) return null;
        const completa = (it.display_name || "").trim();
        const partes = completa.split(",").map((p) => p.trim());
        const nombreCorto =
          (it.name && it.name.trim()) || partes.slice(0, 2).join(", ") || completa;
        return {
          nombreCorto,
          direccionCompleta: completa,
          lat,
          lng,
        };
      })
      .filter((x): x is SugerenciaDireccionMapa => x !== null);
  } catch {
    return [];
  }
}

/**
 * Geocodifica progresivamente un texto de lugar o dirección (útil cuando Google Maps
 * devuelve una cadena larga en `/maps/place/...` sin coordenadas explícitas ni Plus Code).
 */
export async function buscarMejorDireccionPichinchaConRespaldo(
  consulta: string
): Promise<SugerenciaDireccionMapa | null> {
  const base = limpiarPlusCodeDeNombreLugar((consulta || "").trim()) || (consulta || "").trim();
  if (!base || base.length < 3 || /^https?:\/\//i.test(base)) return null;

  const segmentos = base
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const candidatos: string[] = [base];
  if (segmentos.length >= 2) {
    candidatos.push(`${segmentos[0]}, Quito, Ecuador`);
    candidatos.push(`${segmentos[1]}, Quito, Ecuador`);
    if (segmentos.length >= 3) {
      candidatos.push(`${segmentos[0]}, ${segmentos[2]}, Quito, Ecuador`);
    }
  }

  const vistos = new Set<string>();
  for (const candidato of candidatos) {
    const clave = candidato.toLowerCase();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const res = await buscarDireccionesPichincha(candidato);
    if (res[0]) return res[0];
  }
  return null;
}

/**
 * Extrae calles, barrio/sector, parroquia y ciudad desde una respuesta de geocodificación inversa (Nominatim)
 * combinada opcionalmente con el nombre de lugar del enlace de Google Maps.
 */
export function construirDetalleDireccionDesdeNominatim(
  datos: {
    name?: string;
    display_name?: string;
    address?: Record<string, string | undefined>;
  } | null,
  nombreLugarPista?: string
): DetalleDireccionGeoespacial | null {
  const addr = datos?.address ?? {};
  const pista = (nombreLugarPista || "").trim();

  const limpiarAdmin = (txt?: string) => {
    const v = (txt || "").trim();
    if (!v) return "";
    if (/^administraci[oó]n\s+zonal/i.test(v)) return "";
    if (/^distrito\s+metropolitano\s+de\s+quito$/i.test(v)) return "";
    if (/^cant[oó]n\s+/i.test(v)) return v.replace(/^cant[oó]n\s+/i, "").trim();
    return v;
  };

  const calleBase = (
    addr.road ||
    addr.pedestrian ||
    addr.footway ||
    addr.street ||
    addr.path ||
    ""
  ).trim();
  const numeroCasa = (addr.house_number || "").trim();
  const viaConNumero =
    calleBase && numeroCasa ? `${calleBase} ${numeroCasa}` : calleBase;

  const poiONombre = (
    pista ||
    addr.building ||
    addr.amenity ||
    addr.shop ||
    addr.office ||
    addr.commercial ||
    datos?.name ||
    ""
  ).trim();

  let callePrincipal = viaConNumero;
  if (
    poiONombre &&
    (!callePrincipal ||
      !callePrincipal.toLowerCase().includes(poiONombre.toLowerCase())) &&
    (!callePrincipal ||
      !poiONombre.toLowerCase().includes(callePrincipal.toLowerCase()))
  ) {
    callePrincipal = callePrincipal
      ? `${poiONombre} (${callePrincipal})`
      : poiONombre;
  } else if (!callePrincipal && poiONombre) {
    callePrincipal = poiONombre;
  }

  // Sector / Barrio / Urbanización
  const candidatosSector = [
    addr.neighbourhood,
    addr.quarter,
    addr.residential,
    addr.hamlet,
    addr.allotments,
  ]
    .map(limpiarAdmin)
    .filter(Boolean);

  // Parroquia urbana o rural (ej. Chimbacalle, Iñaquito, Cumbayá, Tumbaco, Nayón, Conocoto, Calderón)
  const candidatosParroquia = [
    addr.suburb,
    addr.town,
    addr.village,
    addr.municipality,
    addr.city_district,
  ]
    .map(limpiarAdmin)
    .filter(Boolean);

  let sectorBarrio = candidatosSector[0] || "";
  let parroquia =
    candidatosParroquia.find(
      (p) => p.toLowerCase() !== sectorBarrio.toLowerCase()
    ) || "";

  // Si Nominatim puso el barrio en `suburb` y la parroquia en `town`/`village`/`city_district`
  if (!sectorBarrio && candidatosParroquia.length >= 2) {
    sectorBarrio = candidatosParroquia[0]!;
    parroquia =
      candidatosParroquia.find(
        (p) => p.toLowerCase() !== sectorBarrio.toLowerCase()
      ) || "";
  } else if (!sectorBarrio && candidatosParroquia.length === 1) {
    // Cuando solo existe una entidad sub-municipal (ej. Cumbayá o Nayón), funciona como parroquia/sector
    parroquia = candidatosParroquia[0]!;
  }

  const ciudadBruta =
    limpiarAdmin(addr.city) ||
    (addr.county && /rumi[ñn]ahui/i.test(addr.county)
      ? "Sangolquí"
      : addr.county && /quito/i.test(addr.county)
      ? "Quito"
      : limpiarAdmin(addr.county)) ||
    "";

  const ciudad =
    ciudadBruta &&
    ciudadBruta.toLowerCase() !== parroquia.toLowerCase() &&
    ciudadBruta.toLowerCase() !== sectorBarrio.toLowerCase()
      ? ciudadBruta
      : ciudadBruta || (addr.state && /pichincha/i.test(addr.state) ? "Quito" : "");

  const provincia = (addr.state || "").trim() || undefined;
  const codigoPostal = (addr.postcode || "").trim() || undefined;

  const vistos = new Set<string>();
  const partesResumen: string[] = [];
  const agregarUnico = (fragmento?: string, prefijo = "") => {
    const limpio = (fragmento || "").trim();
    if (!limpio) return;
    const clave = limpio.toLowerCase();
    if (vistos.has(clave)) return;
    vistos.add(clave);
    partesResumen.push(prefijo ? `${prefijo}${limpio}` : limpio);
  };

  agregarUnico(callePrincipal);
  agregarUnico(sectorBarrio);
  agregarUnico(parroquia, parroquia && sectorBarrio ? "Parroquia " : "");
  agregarUnico(ciudad);

  const direccionCompleta = (datos?.display_name || "").trim() || undefined;
  const resumenDireccion =
    partesResumen.join(", ") ||
    (direccionCompleta
      ? direccionCompleta
          .split(",")
          .map((s) => s.trim())
          .slice(0, 4)
          .join(", ")
      : "");

  if (!resumenDireccion) return null;

  return {
    resumenDireccion,
    ...(callePrincipal ? { callePrincipal } : {}),
    ...(sectorBarrio ? { sectorBarrio } : {}),
    ...(parroquia ? { parroquia } : {}),
    ...(ciudad ? { ciudad } : {}),
    ...(provincia ? { provincia } : {}),
    ...(codigoPostal ? { codigoPostal } : {}),
    ...(direccionCompleta ? { direccionCompleta } : {}),
  };
}

/**
 * Obtiene calles, sector/barrio y parroquia a partir de coordenadas GPS mediante Nominatim (OpenStreetMap).
 */
export async function geocodificarInversoCoordenadas(
  coordenadas: CoordenadaGeo,
  nombreLugarPista?: string
): Promise<DetalleDireccionGeoespacial | null> {
  if (!esCoordenadaValida(coordenadas.lat, coordenadas.lng)) {
    return null;
  }

  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
      `&lat=${encodeURIComponent(String(coordenadas.lat))}` +
      `&lon=${encodeURIComponent(String(coordenadas.lng))}` +
      `&zoom=18&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": "es",
        "User-Agent": "EcosistemaTinkayLogistica/1.0 (https://tinkay-web.vercel.app)",
      },
      signal: AbortSignal.timeout(3800),
    });

    if (!res.ok) {
      return nombreLugarPista
        ? construirDetalleDireccionDesdeNominatim(null, nombreLugarPista)
        : null;
    }

    const json = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: Record<string, string | undefined>;
    };

    return construirDetalleDireccionDesdeNominatim(json, nombreLugarPista);
  } catch {
    return nombreLugarPista
      ? construirDetalleDireccionDesdeNominatim(null, nombreLugarPista)
      : null;
  }
}

/**
 * Motor determinista de cotización de envío a domicilio.
 * Regla híbrida aprobada:
 *  1. Retiro en local -> $0.00.
 *  2. Fuera de radioMaximoKm -> bloquea cobro automático y solicita coordinación con asesora.
 *  3. Si el comprador NO está registrado (`clienteRegistrado === false` y `config.envioGratisSoloRegistrados !== false`):
 *     No existe zona de cobertura gratuita. Se cobra tarifa mínima (`tarifaBaseNoRegistradoUsd`, default $1.00)
 *     + (`distanciaVialKm × tarifaPorKmNoRegistradoUsd`, default $0.50/km), con redondeo comercial.
 *  4. Para clientes registrados (`clienteRegistrado !== false`):
 *     - Zona con modo GRATIS (ej. Centro-Norte de Quito) -> $0.00 si el producto incluye envío, o tarifaBaseNoIncluido si no lo incluye.
 *     - Zona con modo TARIFA_FIJA (ej. Cumbayá, Tumbaco, Los Chillos) -> tarifaFija de la zona (+ subsidioBaseUsd si el producto no incluía envío base).
 *     - Zona POR_KM o cualquier sector en Pichincha fuera de polígonos fijos ->
 *       Máx(recargoMinimoExtra, (distanciaVialKmDesdeTaller × tarifaPorKm) − subsidioBaseUsd),
 *       aplicando redondeo comercial (<25 ctv baja a entero, 25..50 ctv aproxima a .50, >50 ctv sube al siguiente entero).
 */
/**
 * Zona Económica Sur / Valle (isodistancia vial real de 4 km en auto vía OSRM
 * alrededor de -0.2382581, -78.4884935). Exclusiva para chats (WhatsApp / Chat Web):
 * no modifica las tarifas del e-commerce.
 */
export const ZONA_ECONOMICA_SUR_VALLE_TINKAY: ZonaCoberturaLogistica = {
  id: "zon-economica-sur-valle",
  codigo: "zona_economica_sur_valle",
  nombre: "Zona Económica Sur / Valle",
  provincia: "Pichincha",
  modoCobro: "TARIFA_FIJA",
  tarifaFija: 5.0,
  prioridad: 50,
  activo: true,
  color: "#7C3AED",
  sectoresReferencia: ["Puengasí", "Monjas", "Edén del Valle", "Conocoto Cercano", "Sur-Oriente"],
  soloChat: true,
  despachoProgramado: {
    tarifaUsd: 5.0,
    horaCorteMismoDia: "11:59",
    franjaCodigo: "C",
    franjaEtiqueta: "C) 17:00 - 20:00",
    motivoCliente: "tenemos otras entregas en el sector",
  },
  poligono: [
    [-0.221733, -78.488494],
    [-0.226205, -78.485264],
    [-0.226576, -78.481749],
    [-0.224427, -78.474662],
    [-0.228478, -78.471554],
    [-0.234243, -78.473509],
    [-0.238258, -78.476015],
    [-0.241488, -78.47644],
    [-0.243991, -78.478563],
    [-0.252089, -78.474662],
    [-0.249064, -78.482254],
    [-0.25422, -78.484216],
    [-0.267936, -78.488494],
    [-0.263015, -78.495127],
    [-0.262207, -78.502321],
    [-0.259243, -78.509479],
    [-0.251073, -78.510691],
    [-0.244892, -78.513251],
    [-0.238258, -78.511089],
    [-0.234243, -78.503478],
    [-0.231513, -78.500176],
    [-0.229435, -78.497317],
    [-0.226576, -78.495238],
    [-0.224251, -78.492247],
  ],
};

export function cotizarEnvioDomicilio(
  opciones: OpcionesCotizacionEnvio
): ResultadoCotizacionEnvio {
  const resultado = cotizarEnvioDomicilioSinSector(opciones);
  if (opciones.retiroEnLocal) return { ...resultado, sectorReparto: null };
  const sector = clasificarSectorReparto(
    opciones.config.sectoresReparto,
    opciones.destino,
    [opciones.detalleDireccion?.sectorBarrio, opciones.detalleDireccion?.parroquia].filter(Boolean).join(" ")
  );
  return {
    ...resultado,
    sectorReparto: sector ? { id: sector.id, nombre: sector.nombre, color: sector.color } : null,
  };
}

function cotizarEnvioDomicilioSinSector(
  opciones: OpcionesCotizacionEnvio
): ResultadoCotizacionEnvio {
  const {
    config,
    destino,
    distanciaVialKm: vialInyectada,
    fuenteDistancia = "ESTIMACION_VIAL",
    rutaGeometria,
    detalleDireccion = null,
    deliveryIncluidoProducto = true,
    recargoLogisticoProducto = 0,
    retiroEnLocal = false,
    clienteRegistrado = true,
  } = opciones;

  const origen: CoordenadaGeo = {
    lat: config.origenLat,
    lng: config.origenLng,
  };

  const urlGoogleMapsDestino = `https://www.google.com/maps?q=${destino.lat},${destino.lng}`;
  const recargoProd = Math.max(0, redondearMoneda(recargoLogisticoProducto || 0));

  if (retiroEnLocal) {
    return {
      ok: true,
      dentroCobertura: true,
      reglaAplicada: "RETIRO_LOCAL",
      origen,
      destino: origen,
      zonaDetectada: null,
      distanciaLinealKm: 0,
      distanciaVialKm: 0,
      fuenteDistancia: "OSRM",
      costoBaseEnvio: 0,
      recargoProducto: 0,
      costoTotalEnvio: 0,
      etiquetaResumen: `Retiro en ${config.origenNombre} ($0.00)`,
      formulaDetalle: "Retiro presencial en tienda física sin recargo de transporte.",
      urlGoogleMapsDestino: config.origenMapaUrl || urlGoogleMapsDestino,
      detalleDireccion: {
        resumenDireccion: config.origenDireccion
          ? `${config.origenNombre} (${config.origenDireccion})`
          : config.origenNombre,
        callePrincipal: config.origenDireccion || config.origenNombre,
      },
    };
  }

  const linealKm = redondearKm(distanciaHaversineKm(origen, destino));
  const vialKm =
    typeof vialInyectada === "number" && vialInyectada >= 0
      ? redondearKm(vialInyectada)
      : redondearKm(linealKm * (config.factorVialRespaldo > 1 ? config.factorVialRespaldo : 1.32));

  const mostrarKm = config.mostrarKilometrosCliente !== false;
  const sufijoKm = mostrarKm ? ` (${vialKm.toFixed(1)} km)` : "";

  if (linealKm > config.radioMaximoKm) {
    return {
      ok: false,
      dentroCobertura: false,
      reglaAplicada: "FUERA_DE_COBERTURA",
      origen,
      destino,
      zonaDetectada: null,
      distanciaLinealKm: linealKm,
      distanciaVialKm: vialKm,
      fuenteDistancia,
      costoBaseEnvio: 0,
      recargoProducto: recargoProd,
      costoTotalEnvio: 0,
      etiquetaResumen: mostrarKm
        ? `Fuera de cobertura (${linealKm.toFixed(1)} km)`
        : "Fuera de cobertura automática",
      formulaDetalle: `La ubicación está a ${linealKm.toFixed(1)} km del taller (máximo automático ${config.radioMaximoKm} km en Pichincha). Coordina entrega especial con nuestra asesora o elige retiro en tienda.`,
      rutaGeometria,
      urlGoogleMapsDestino,
      detalleDireccion,
    };
  }

  // Cálculo por km base con aproximación comercial (<25 ctv -> .00 | 25..50 ctv -> .50 | >50 ctv -> +1.00)
  const subsidioAplicado = deliveryIncluidoProducto ? config.subsidioBaseUsd : 0;
  const brutoPorKm = redondearMoneda(vialKm * config.tarifaPorKm);
  const netoPorKm = redondearMoneda(brutoPorKm - subsidioAplicado);
  const minimoExtra = deliveryIncluidoProducto
    ? config.recargoMinimoExtra
    : Math.max(config.tarifaBaseNoIncluido, config.recargoMinimoExtra);
  const costoExactoSinRedondeo = redondearMoneda(Math.max(minimoExtra, netoPorKm));
  const costoBaseKm = Math.max(
    redondearTarifaComercialEnvio(minimoExtra),
    redondearTarifaComercialEnvio(costoExactoSinRedondeo)
  );
  const totalKm = redondearTarifaComercialEnvio(costoBaseKm + recargoProd);

  const sufijoAproximacion =
    Math.abs(costoBaseKm - costoExactoSinRedondeo) >= 0.01
      ? ` → aproximado $${costoBaseKm.toFixed(2)}`
      : "";

  const formulaKmBase =
    subsidioAplicado > 0
      ? `${vialKm.toFixed(1)} km × $${config.tarifaPorKm.toFixed(2)}/km ($${brutoPorKm.toFixed(2)}) − $${subsidioAplicado.toFixed(2)} incluido = $${costoExactoSinRedondeo.toFixed(2)}${sufijoAproximacion} (mín. $${minimoExtra.toFixed(2)})${
          recargoProd > 0 ? ` + $${recargoProd.toFixed(2)} transporte especial` : ""
        }.`
      : `${vialKm.toFixed(1)} km × $${config.tarifaPorKm.toFixed(2)}/km = $${costoExactoSinRedondeo.toFixed(2)}${sufijoAproximacion}${
          recargoProd > 0 ? ` + $${recargoProd.toFixed(2)} transporte especial` : ""
        }.`;

  // Evaluar TODAS las áreas activas cuyo polígono contenga el punto (soporta solapamiento de áreas:
  // si 2 o más zonas se solapan en el destino, siempre se cobra la tarifa más baja).
  // Las zonas marcadas como `soloChat` NO alteran la tarifa estándar del e-commerce;
  // se evalúan aparte como `alternativaEconomicaChat` para WhatsApp y Chat Web.
  const todasZonasEnPunto = [...(config.zonas || [])].filter(
    (z) => z.activo && Array.isArray(z.poligono) && z.poligono.length >= 3 && puntoEnPoligono(destino, z.poligono)
  );
  const zonasEnPunto = todasZonasEnPunto.filter((z) => !z.soloChat);
  const zonasSoloChatEnPunto = todasZonasEnPunto.filter(
    (z) => Boolean(z.soloChat && z.despachoProgramado)
  );

  const construirAlternativaChat = (costoEstandar: number): AlternativaEconomicaChat | null => {
    if (zonasSoloChatEnPunto.length === 0) return null;
    const candidatas = zonasSoloChatEnPunto
      .map((z) => {
        const dp = z.despachoProgramado!;
        const tarifaTotal = redondearMoneda(dp.tarifaUsd + recargoProd);
        return { z, dp, tarifaTotal };
      })
      .filter((c) => c.tarifaTotal < costoEstandar)
      .sort((a, b) => a.tarifaTotal - b.tarifaTotal);

    const mejor = candidatas[0];
    if (!mejor) return null;

    const reloj = opciones.ahoraEcuador ?? obtenerFechaHoraEcuador();
    const minAhora = minutosDesdeHHMM(reloj.hora);
    const minCorte = minutosDesdeHHMM(mejor.dp.horaCorteMismoDia || "11:59");
    const aplicaHoy = minAhora <= minCorte;
    const motivo = mejor.dp.motivoCliente || "tenemos otras entregas en el sector";
    const disponibilidadTexto = aplicaHoy
      ? `Hoy en el Rango ${mejor.dp.franjaCodigo} (${mejor.dp.franjaEtiqueta.replace(/^[A-Z]\)\s*/i, "")}), lo antes posible, confirmando su pago hasta las ${mejor.dp.horaCorteMismoDia} (porque ${motivo}).`
      : `Para mañana (o el día que prefiera) en el Rango ${mejor.dp.franjaCodigo} (${mejor.dp.franjaEtiqueta.replace(/^[A-Z]\)\s*/i, "")}), lo antes posible.`;

    return {
      zonaId: mejor.z.id,
      zonaNombre: mejor.z.nombre,
      tarifaUsd: mejor.tarifaTotal,
      horaCorteMismoDia: mejor.dp.horaCorteMismoDia || "11:59",
      franjaCodigo: mejor.dp.franjaCodigo || "C",
      franjaEtiqueta: mejor.dp.franjaEtiqueta || "C) 17:00 - 20:00",
      aplicaHoy,
      disponibilidadTexto,
    };
  };

  if (zonasEnPunto.length > 0) {
    const pesoModo: Record<ModoCobroZona, number> = {
      GRATIS: 0,
      TARIFA_FIJA: 1,
      POR_KM: 2,
    };

    const evaluaciones = zonasEnPunto
      .map((z) => {
        if (z.modoCobro === "GRATIS") {
          if (deliveryIncluidoProducto) {
            const total = redondearTarifaComercialEnvio(recargoProd);
            return {
              zona: z,
              reglaAplicada: "ZONA_GRATIS" as const,
              costoBaseEnvio: 0,
              costoTotalEnvio: total,
              etiquetaResumen:
                total === 0
                  ? `${z.nombre}${sufijoKm} — Envío Gratis`
                  : `${z.nombre}${sufijoKm}`,
              formulaDetalle:
                recargoProd > 0
                  ? `Dentro de ${z.nombre} ($0.00 base) + $${recargoProd.toFixed(2)} por transporte especial del arreglo.`
                  : `Ubicación dentro de la zona de cobertura incluida (${z.nombre} · ${vialKm.toFixed(1)} km desde taller).`,
            };
          }

          const baseNoInc = redondearTarifaComercialEnvio(config.tarifaBaseNoIncluido);
          const total = redondearTarifaComercialEnvio(baseNoInc + recargoProd);
          return {
            zona: z,
            reglaAplicada: "TARIFA_BASE_PRODUCTO" as const,
            costoBaseEnvio: baseNoInc,
            costoTotalEnvio: total,
            etiquetaResumen: `${z.nombre}${sufijoKm}`,
            formulaDetalle: `Tarifa base en ${z.nombre}: $${baseNoInc.toFixed(2)}${
              recargoProd > 0 ? ` + $${recargoProd.toFixed(2)} transporte especial` : ""
            }.`,
          };
        }

        if (z.modoCobro === "TARIFA_FIJA") {
          const compensacionNoIncluido = deliveryIncluidoProducto ? 0 : config.subsidioBaseUsd;
          const baseZona = redondearMoneda(z.tarifaFija + compensacionNoIncluido);
          const total = redondearMoneda(baseZona + recargoProd);
          return {
            zona: z,
            reglaAplicada: "ZONA_TARIFA_FIJA" as const,
            costoBaseEnvio: baseZona,
            costoTotalEnvio: total,
            etiquetaResumen: `${z.nombre}${sufijoKm}`,
            formulaDetalle: `Tarifa zonificada para ${z.nombre}: $${baseZona.toFixed(2)} (${vialKm.toFixed(1)} km viales desde taller)${
              recargoProd > 0 ? ` + $${recargoProd.toFixed(2)} transporte especial` : ""
            }.`,
          };
        }

        return {
          zona: z,
          reglaAplicada: "CALCULO_POR_KM" as const,
          costoBaseEnvio: costoBaseKm,
          costoTotalEnvio: totalKm,
          etiquetaResumen: `${z.nombre}${sufijoKm}`,
          formulaDetalle: formulaKmBase,
        };
      })
      .sort((a, b) => {
        if (a.costoTotalEnvio !== b.costoTotalEnvio) {
          return a.costoTotalEnvio - b.costoTotalEnvio;
        }
        const diffModo = pesoModo[a.zona.modoCobro] - pesoModo[b.zona.modoCobro];
        if (diffModo !== 0) return diffModo;
        return a.zona.prioridad - b.zona.prioridad;
      });

    const ganadora = evaluaciones[0]!;
    const notaSolapamiento =
      evaluaciones.length > 1
        ? ` [Áreas solapadas: ${evaluaciones
            .map((ev) => `${ev.zona.nombre} ($${ev.costoTotalEnvio.toFixed(2)})`)
            .join(" vs ")} → aplicada tarifa más baja]`
        : "";

    const resultadoRegistradoEnZona: ResultadoCotizacionEnvio = {
      ok: true,
      dentroCobertura: true,
      reglaAplicada: ganadora.reglaAplicada,
      clienteRegistrado: true,
      origen,
      destino,
      zonaDetectada: {
        id: ganadora.zona.id,
        codigo: ganadora.zona.codigo,
        nombre: ganadora.zona.nombre,
        modoCobro: ganadora.zona.modoCobro,
      },
      zonasCoincidentes: evaluaciones.map((ev) => ({
        id: ev.zona.id,
        codigo: ev.zona.codigo,
        nombre: ev.zona.nombre,
        modoCobro: ev.zona.modoCobro,
        costoTotalEnvio: ev.costoTotalEnvio,
      })),
      distanciaLinealKm: linealKm,
      distanciaVialKm: vialKm,
      fuenteDistancia,
      costoBaseEnvio: ganadora.costoBaseEnvio,
      recargoProducto: recargoProd,
      costoTotalEnvio: ganadora.costoTotalEnvio,
      etiquetaResumen: ganadora.etiquetaResumen,
      formulaDetalle: `${ganadora.formulaDetalle}${notaSolapamiento}`,
      rutaGeometria,
      urlGoogleMapsDestino,
      detalleDireccion,
    };

    if (!clienteRegistrado && config.envioGratisSoloRegistrados !== false) {
      const resInv = aplicarTarifaVisitanteNoRegistrado({
        config,
        vialKm,
        sufijoKm,
        recargoProd,
        baseRegistrado: resultadoRegistradoEnZona,
      });
      return {
        ...resInv,
        alternativaEconomicaChat: construirAlternativaChat(resInv.costoTotalEnvio),
      };
    }

    return {
      ...resultadoRegistradoEnZona,
      alternativaEconomicaChat: construirAlternativaChat(resultadoRegistradoEnZona.costoTotalEnvio),
    };
  }

  // Fuera de polígonos zonificados (pero dentro del radio máximo en Pichincha): cálculo por km
  const resultadoRegistradoFueraPoligonos: ResultadoCotizacionEnvio = {
    ok: true,
    dentroCobertura: true,
    reglaAplicada: "CALCULO_POR_KM",
    clienteRegistrado: true,
    origen,
    destino,
    zonaDetectada: null,
    zonasCoincidentes: [],
    distanciaLinealKm: linealKm,
    distanciaVialKm: vialKm,
    fuenteDistancia,
    costoBaseEnvio: costoBaseKm,
    recargoProducto: recargoProd,
    costoTotalEnvio: totalKm,
    etiquetaResumen: `Envío a domicilio${sufijoKm}`,
    formulaDetalle: formulaKmBase,
    rutaGeometria,
    urlGoogleMapsDestino,
    detalleDireccion,
  };

  if (!clienteRegistrado && config.envioGratisSoloRegistrados !== false) {
    const resInv = aplicarTarifaVisitanteNoRegistrado({
      config,
      vialKm,
      sufijoKm,
      recargoProd,
      baseRegistrado: resultadoRegistradoFueraPoligonos,
    });
    return {
      ...resInv,
      alternativaEconomicaChat: construirAlternativaChat(resInv.costoTotalEnvio),
    };
  }

  return {
    ...resultadoRegistradoFueraPoligonos,
    alternativaEconomicaChat: construirAlternativaChat(
      resultadoRegistradoFueraPoligonos.costoTotalEnvio
    ),
  };
}

function aplicarTarifaVisitanteNoRegistrado(params: {
  config: ConfiguracionLogisticaNegocio;
  vialKm: number;
  sufijoKm: string;
  recargoProd: number;
  baseRegistrado: ResultadoCotizacionEnvio;
}): ResultadoCotizacionEnvio {
  const { config, vialKm, sufijoKm, recargoProd, baseRegistrado } = params;
  const baseMinima = Number.isFinite(Number(config.tarifaBaseNoRegistradoUsd))
    ? Math.max(0, Number(config.tarifaBaseNoRegistradoUsd))
    : 1.0;
  const costoKm = Number.isFinite(Number(config.tarifaPorKmNoRegistradoUsd))
    ? Math.max(0, Number(config.tarifaPorKmNoRegistradoUsd))
    : Number.isFinite(Number(config.tarifaPorKm))
    ? Math.max(0, Number(config.tarifaPorKm))
    : 0.5;

  const variableKm = redondearMoneda(vialKm * costoKm);
  const exactoSinRedondeo = redondearMoneda(baseMinima + variableKm);
  const costoBaseInvitado = Math.max(
    redondearMoneda(baseMinima),
    redondearTarifaComercialEnvio(exactoSinRedondeo)
  );
  const totalInvitado = redondearTarifaComercialEnvio(costoBaseInvitado + recargoProd);
  const costoReg = baseRegistrado.costoTotalEnvio;
  const ahorro = Math.max(0, redondearMoneda(totalInvitado - costoReg));

  const sufijoRedondeo =
    Math.abs(costoBaseInvitado - exactoSinRedondeo) >= 0.01
      ? ` → aproximado $${costoBaseInvitado.toFixed(2)}`
      : "";
  const nombreSector = baseRegistrado.zonaDetectada?.nombre || "Envío a domicilio";

  return {
    ...baseRegistrado,
    reglaAplicada: "TARIFA_NO_REGISTRADO_KM",
    clienteRegistrado: false,
    costoBaseEnvio: costoBaseInvitado,
    costoTotalEnvio: totalInvitado,
    costoSiFueraRegistradoUsd: costoReg,
    ahorroPorRegistrarseUsd: ahorro,
    etiquetaResumen: `${nombreSector}${sufijoKm}`,
    formulaDetalle: `Visitante no registrado (sin zona gratuita): $${baseMinima.toFixed(
      2
    )} base + (${vialKm.toFixed(1)} km × $${costoKm.toFixed(2)}/km = $${variableKm.toFixed(
      2
    )}) = $${exactoSinRedondeo.toFixed(2)}${sufijoRedondeo}${
      recargoProd > 0 ? ` + $${recargoProd.toFixed(2)} transporte especial` : ""
    } [Cliente registrado pagaría $${costoReg.toFixed(2)}].`,
  };
}



// =====================================================================================
// Sectores de reparto (organización de entregas; no cambian la tarifa)
// =====================================================================================

/**
 * Sectores de reparto de Quito por defecto: polígonos orgánicos que siguen los
 * accidentes geográficos y vías principales (faldas del Pichincha, Av. Simón Bolívar,
 * Av. Patria, Av. Mariscal Sucre, Río San Pedro, Río Chiche, Ilaló) compartiendo
 * exactamente las mismas líneas límite entre vecinos (cero solapamientos, cero huecos).
 */
export const SECTORES_REPARTO_QUITO_POR_DEFECTO: SectorRepartoLogistica[] = [
  {
    id: "sec-nayon-zambiza",
    nombre: "Nayón / Zámbiza",
    color: "#0EA5E9",
    activo: true,
    orden: 1,
    parroquias: ["nayon", "zambiza", "tanda"],
    poligono: [
      [-0.134, -78.452],
      [-0.136, -78.432],
      [-0.142, -78.414],
      [-0.182, -78.416],
      [-0.184, -78.436],
      [-0.188, -78.454],
      [-0.175, -78.45],
      [-0.156, -78.448],
    ],
  },
  {
    id: "sec-cumbaya",
    nombre: "Cumbayá",
    color: "#14B8A6",
    activo: true,
    orden: 2,
    parroquias: ["cumbaya", "lumbisi", "la primavera"],
    poligono: [
      [-0.188, -78.454],
      [-0.184, -78.436],
      [-0.182, -78.416],
      [-0.205, -78.416],
      [-0.226, -78.418],
      [-0.244, -78.422],
      [-0.24, -78.448],
      [-0.242, -78.474],
      [-0.222, -78.468],
      [-0.206, -78.462],
    ],
  },
  {
    id: "sec-tumbaco",
    nombre: "Tumbaco",
    color: "#22C55E",
    activo: true,
    orden: 3,
    parroquias: ["tumbaco", "la morita", "el arenal"],
    poligono: [
      [-0.142, -78.414],
      [-0.132, -78.39],
      [-0.122, -78.368],
      [-0.162, -78.37],
      [-0.205, -78.366],
      [-0.248, -78.362],
      [-0.252, -78.392],
      [-0.244, -78.422],
      [-0.226, -78.418],
      [-0.205, -78.416],
      [-0.182, -78.416],
    ],
  },
  {
    id: "sec-puembo",
    nombre: "Puembo",
    color: "#84CC16",
    activo: true,
    orden: 4,
    parroquias: ["puembo", "pifo", "tababela", "yaruqui", "checa", "aeropuerto"],
    poligono: [
      [-0.065, -78.352],
      [-0.082, -78.316],
      [-0.122, -78.294],
      [-0.185, -78.296],
      [-0.245, -78.312],
      [-0.248, -78.362],
      [-0.205, -78.366],
      [-0.162, -78.37],
      [-0.122, -78.368],
      [-0.095, -78.362],
    ],
  },
  {
    id: "sec-calderon",
    nombre: "Calderón",
    color: "#F59E0B",
    activo: true,
    orden: 5,
    parroquias: ["calderon", "carapungo", "llano chico", "llano grande", "guayllabamba"],
    poligono: [
      [0.018, -78.418],
      [0.008, -78.378],
      [-0.028, -78.358],
      [-0.065, -78.352],
      [-0.095, -78.362],
      [-0.122, -78.368],
      [-0.132, -78.39],
      [-0.142, -78.414],
      [-0.136, -78.432],
      [-0.134, -78.452],
      [-0.112, -78.456],
      [-0.088, -78.454],
      [-0.068, -78.442],
      [-0.044, -78.436],
      [-0.015, -78.426],
    ],
  },
  {
    id: "sec-pomasqui",
    nombre: "Pomasqui / Mitad del Mundo",
    color: "#EAB308",
    activo: true,
    orden: 6,
    parroquias: ["pomasqui", "san antonio de pichincha", "mitad del mundo", "calacali"],
    poligono: [
      [0.032, -78.498],
      [0.036, -78.456],
      [0.018, -78.418],
      [-0.015, -78.426],
      [-0.044, -78.436],
      [-0.068, -78.442],
      [-0.072, -78.476],
      [-0.078, -78.508],
      [-0.088, -78.538],
      [-0.035, -78.532],
      [0.012, -78.522],
    ],
  },
  {
    id: "sec-chillogallo",
    nombre: "Chillogallo",
    color: "#EF4444",
    activo: true,
    orden: 7,
    parroquias: ["chillogallo", "la ecuatoriana", "guamani"],
    poligono: [
      [-0.238, -78.556],
      [-0.241, -78.545],
      [-0.264, -78.55],
      [-0.288, -78.554],
      [-0.312, -78.552],
      [-0.324, -78.534],
      [-0.33, -78.516],
      [-0.358, -78.524],
      [-0.382, -78.532],
      [-0.382, -78.582],
      [-0.345, -78.602],
      [-0.295, -78.604],
      [-0.255, -78.584],
    ],
  },
  {
    id: "sec-valle-chillos",
    nombre: "Valle de los Chillos",
    color: "#8B5CF6",
    activo: true,
    orden: 8,
    parroquias: [
      "conocoto",
      "alangasi",
      "guangopolo",
      "la merced",
      "amaguana",
      "sangolqui",
      "san rafael",
      "capelo",
      "san pedro de taboada",
      "pintag",
      "valle de los chillos",
    ],
    poligono: [
      [-0.254, -78.484],
      [-0.242, -78.474],
      [-0.24, -78.448],
      [-0.244, -78.422],
      [-0.252, -78.392],
      [-0.248, -78.362],
      [-0.285, -78.355],
      [-0.345, -78.368],
      [-0.402, -78.405],
      [-0.408, -78.472],
      [-0.382, -78.532],
      [-0.358, -78.524],
      [-0.33, -78.516],
      [-0.305, -78.508],
      [-0.278, -78.496],
    ],
  },
  {
    id: "sec-centro",
    nombre: "Centro",
    color: "#A16207",
    activo: true,
    orden: 9,
    parroquias: ["centro historico", "san juan", "itchimbia", "puengasi", "la libertad", "guapulo", "la vicentina"],
    poligono: [
      [-0.194, -78.532],
      [-0.202, -78.514],
      [-0.207, -78.496],
      [-0.208, -78.478],
      [-0.206, -78.462],
      [-0.222, -78.468],
      [-0.242, -78.474],
      [-0.254, -78.484],
      [-0.246, -78.508],
      [-0.241, -78.545],
      [-0.238, -78.556],
      [-0.218, -78.546],
    ],
  },
  {
    id: "sec-sur",
    nombre: "Sur",
    color: "#DC2626",
    activo: true,
    orden: 10,
    parroquias: [
      "la magdalena",
      "chimbacalle",
      "la mena",
      "solanda",
      "la argelia",
      "san bartolo",
      "la ferroviaria",
      "chilibulo",
      "quitumbe",
      "turubamba",
      "sur de quito",
    ],
    poligono: [
      [-0.241, -78.545],
      [-0.246, -78.508],
      [-0.254, -78.484],
      [-0.278, -78.496],
      [-0.305, -78.508],
      [-0.33, -78.516],
      [-0.324, -78.534],
      [-0.312, -78.552],
      [-0.288, -78.554],
      [-0.264, -78.55],
    ],
  },
  {
    id: "sec-norte",
    nombre: "Norte",
    color: "#2563EB",
    activo: true,
    orden: 11,
    parroquias: [
      "inaquito",
      "rumipamba",
      "jipijapa",
      "cochapamba",
      "la concepcion",
      "kennedy",
      "san isidro del inca",
      "comite del pueblo",
      "ponceano",
      "cotocollao",
      "carcelen",
      "el condado",
      "belisario quevedo",
      "mariscal sucre",
      "la mariscal",
      "norte de quito",
    ],
    poligono: [
      [-0.088, -78.538],
      [-0.078, -78.508],
      [-0.072, -78.476],
      [-0.068, -78.442],
      [-0.088, -78.454],
      [-0.112, -78.456],
      [-0.134, -78.452],
      [-0.156, -78.448],
      [-0.175, -78.45],
      [-0.188, -78.454],
      [-0.206, -78.462],
      [-0.208, -78.478],
      [-0.207, -78.496],
      [-0.202, -78.514],
      [-0.194, -78.532],
      [-0.162, -78.53],
      [-0.126, -78.534],
    ],
  },
];

function normalizarTextoSector(valor: unknown): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Limpia los sectores guardados; si no hay ninguno, usa los de Quito por defecto. */
export function normalizarSectoresReparto(raw: unknown): SectorRepartoLogistica[] {
  const lista = Array.isArray(raw) ? raw : [];
  const limpios: SectorRepartoLogistica[] = [];
  lista.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const r = item as Record<string, unknown>;
    const nombre = String(r.nombre ?? "").trim();
    if (!nombre) return;
    const poligono = (Array.isArray(r.poligono) ? r.poligono : [])
      .map((v) => (Array.isArray(v) ? ([Number(v[0]), Number(v[1])] as [number, number]) : null))
      .filter(
        (v): v is [number, number] =>
          Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180
      );
    limpios.push({
      id: String(r.id ?? "").trim() || `sec-${normalizarTextoSector(nombre).replace(/\s+/g, "-")}-${idx}`,
      nombre: nombre.slice(0, 60),
      color: /^#[0-9a-f]{6}$/i.test(String(r.color ?? "")) ? String(r.color) : "#2563EB",
      activo: r.activo !== false,
      orden: Number.isFinite(Number(r.orden)) ? Number(r.orden) : idx + 1,
      parroquias: (Array.isArray(r.parroquias) ? r.parroquias : [])
        .map((x) => normalizarTextoSector(x))
        .filter(Boolean)
        .slice(0, 40),
      poligono,
    });
  });
  if (limpios.length > 0) return limpios.sort((a, b) => a.orden - b.orden);
  return SECTORES_REPARTO_QUITO_POR_DEFECTO.map((sct) => ({
    ...sct,
    parroquias: [...sct.parroquias],
    poligono: sct.poligono.map(([lat, lng]) => [lat, lng] as [number, number]),
  }));
}

/**
 * Sector de reparto de una entrega: por el punto en el mapa (si hay coordenadas) y, si no,
 * por la parroquia o el barrio que aparece en la dirección. Devuelve null si no cae en ninguno.
 */
export function clasificarSectorReparto(
  sectores: SectorRepartoLogistica[] | null | undefined,
  punto?: CoordenadaGeo | null,
  textoDireccion?: string | null
): SectorRepartoLogistica | null {
  const activos = (sectores ?? []).filter((sct) => sct.activo).sort((a, b) => a.orden - b.orden);
  if (activos.length === 0) return null;
  if (punto && esCoordenadaValida(punto.lat, punto.lng)) {
    const porPunto = activos.find((sct) => sct.poligono.length >= 3 && puntoEnPoligono(punto, sct.poligono));
    if (porPunto) return porPunto;
  }
  const texto = ` ${normalizarTextoSector(textoDireccion)} `;
  if (texto.trim()) {
    for (const sct of activos) {
      const alias = [normalizarTextoSector(sct.nombre), ...sct.parroquias].filter((a) => a.length >= 3);
      if (alias.some((a) => texto.includes(` ${a} `))) return sct;
    }
  }
  return null;
}

/** Coordenadas escritas en un enlace de mapa (…?q=-0.23,-78.48, …/@-0.23,-78.48,…), si las tiene. */
export function extraerCoordenadasDeTexto(texto: string | null | undefined): CoordenadaGeo | null {
  const t = String(texto ?? "");
  const m =
    t.match(/[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/i) ||
    t.match(/@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/) ||
    t.match(/(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return esCoordenadaValida(lat, lng) ? { lat, lng } : null;
}
