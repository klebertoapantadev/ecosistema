import type {
  ComponenteComboConfig,
  ConfiguracionPersonalizacionFloral,
  ConfiguracionRentaProducto,
  EscalaVolumenVariante,
  ItemComposicionReceta,
  SeleccionPersonalizacionFloral,
} from '@eco/comercio';

export type TipoCategoria = 'FORMATO' | 'COLECCION' | 'OCASION' | 'COMPLEMENTO' | 'EVENTO';

export interface CategoriaEcommerce {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  tipo: TipoCategoria;
  icono?: string;
  modoVisualSobrio?: boolean;
  orden?: number;
  palabrasClave?: string[];
}

export interface VarianteEcommerce {
  varId?: string;
  sku: string;
  nombre: string;
  pvp: number; // Precio de Venta al Público con IVA incluido
  pvpNominalSinVolumen?: number; // PVP unitario base antes de escalas por cantidad
  baseImponible: number; // PVP / (1 + IVA)
  tarifaIva: number;
  detalle?: string;
  beneficiosCustom?: string[];
  recetaBom?: string;
  unidadesFlores?: number;
  foto?: string;
  fotos?: string[]; // Galería completa configurada para esta variante (portada + galeria_urls)
  albumFotosUrl?: string; // Enlace a álbum de Google Photos con más ejemplos reales de esta presentación
  precioComparacion?: number;
  escalasVolumen?: EscalaVolumenVariante[];
  usos?: string[];
  usosModo?: 'heredar' | 'personalizado';
  personalizacionFloral?: ConfiguracionPersonalizacionFloral;
  personalizacionFloralModo?: 'heredar' | 'personalizado';
  composicionReceta?: ItemComposicionReceta[];
  composicionDescripcion?: string;
  destacado?: boolean;
  totalMeGusta?: number;
}

export interface ProductoEcommerce {
  id: string;
  proIdUuid?: string;
  slug: string;
  nombre: string;
  nombreBase?: string; // Nombre original del producto antes del desglose individual por variantes
  descripcionCorta: string;
  descripcionMasterCorta?: string; // Descripción corta original de la ficha maestra
  descripcionLarga: string;
  beneficios?: string[];
  requisitos?: string[];
  etiquetaTemporada?: string;
  palabrasClaveCategoria?: string[];
  categoriaPrincipal: string;
  categoriaNombre?: string;
  categoriasSecundarias: string[];
  fotos: string[]; // Carrusel de fotos reales en alta definición
  fotosMaster?: string[]; // Fotos globales configuradas en la ficha maestra del producto
  fotosModal?: string[]; // Galería completa para el modal de detalle
  albumFotosUrl?: string; // Enlace a álbum de Google Photos configurado en el producto maestro
  varianteInicialSku?: string; // Variante preseleccionada en caso de desglose individual
  variantes: VarianteEcommerce[];
  destacado: boolean;
  nuevo?: boolean;
  entregaHoy?: boolean;
  esEntregaInmediata?: boolean;
  esCondolencias?: boolean;
  esComplemento?: boolean;
  esExtra?: boolean; // Pertenece a categoría "Extras"
  categoriasExtraVisibles?: string[]; // Slugs/IDs de categorías donde se presenta este extra (vacío = todas según ocasión)
  extraCantidad?: { multiple: boolean; sugerida: number }; // Extras que se agregan por varias unidades (ej. bombones)
  esCombo?: boolean; // Set / Combo compuesto por múltiples productos individuales
  comboComponentes?: ComponenteComboConfig[];
  comboAhorroPorcentaje?: number;
  comboSumaIndividualPvp?: number;
  tipoOferta?: string; // 'FISICO' | 'SERVICIO' | 'RENTA' | 'SUSCRIPCION' | 'DIGITAL' | custom
  esRenta?: boolean; // Modalidad de Renta de Mobiliario / Alquiler temporal
  esEvento?: boolean; // Producto o servicio de Eventos y Ceremonias (flujo de Proforma)
  etiquetaTipoOferta?: string;
  rentaConfig?: ConfiguracionRentaProducto;
  usos?: string[]; // Usos recomendados (ej. 'condolencias', 'cumpleanos')
  ocasionRecomendada?: string;
  etiquetas: string[];
  etiquetasBusqueda?: string[]; // Etiquetas semánticas de búsqueda (Keywords IA) configuradas en el producto
  deliveryIncluido?: boolean;
  modalidadTransporte?: string;
  etiquetaTransporte?: string;
  coberturaTexto?: string;
  recargoLogisticoUsd?: number;
  totalMeGusta?: number;
  personalizacionFloral?: ConfiguracionPersonalizacionFloral;
  composicionReceta?: ItemComposicionReceta[];
  composicionDescripcion?: string;
  /** Colores asignados a mano por foto ({ url: ["rojo"] }) para precios de temporada */
  coloresFotos?: Record<string, string[]>;
  /** Nombre y descripción originales del producto (para deducir colores igual que el servidor) */
  nombreColores?: string;
  descripcionColores?: string;
}

export type TipoTarjetaPedido = 'IMPRESA' | 'DIGITAL' | 'IMPRESA_Y_DIGITAL' | 'CONDOLENCIAS';

export interface DedicatoriaArreglo {
  para: string;
  de: string;
  mensaje: string;
  ocasion?: string;
  tipoTarjeta?: TipoTarjetaPedido;
  musicaUrl?: string;
  musicaTitulo?: string;
  lyricsTexto?: string;
}

export type FranjaHoraria =
  | 'A) 09:00 - 13:00'
  | 'B) 13:00 - 17:00'
  | 'C) 17:00 - 20:00'
  | 'manana'
  | 'tarde'
  | 'noche'
  | 'hora_exacta'
  | (string & {});

export interface DatosEntrega {
  destinatarioNombre: string;
  destinatarioTelefono: string;
  direccion: string;
  referencia: string;
  colores?: string;
  ciudad: string;
  fechaEntrega: string;
  franjaHoraria: FranjaHoraria;
  horaExacta?: string;
  enlaceMapa?: string;
  lat?: number;
  lng?: number;
  retiroEnLocal?: boolean;
  zonaDetectadaNombre?: string;
  reglaLogisticaAplicada?: string;
  distanciaVialKm?: number;
  costoEnvioCalculado?: number;
  dentroCobertura?: boolean;
  etiquetaCotizacion?: string;
  formulaCalculoInterno?: string;
  detalleDireccionGeo?: {
    resumenDireccion: string;
    callePrincipal?: string;
    sectorBarrio?: string;
    parroquia?: string;
    ciudad?: string;
    provincia?: string;
    codigoPostal?: string;
  } | null;
}

export interface ItemCarrito {
  id: string; // Identificador único por línea de carrito
  producto: ProductoEcommerce;
  variante: VarianteEcommerce;
  cantidad: number;
  /** Precio de temporada aplicado (calculado por fecha de entrega y color; no se guarda) */
  temporada?: {
    etiqueta: string;
    porcentaje: number;
    pvpSinTemporada: number;
  };
  dedicatoria?: DedicatoriaArreglo;
  personalizacionFloral?: SeleccionPersonalizacionFloral;
  entregaIndividual?: DatosEntrega;
}

export type ModalidadEntrega = 'unificada' | 'individual';

export interface DatosEventoProforma {
  tipoEvento: string;
  fechaEvento: string;
  horaEvento: string;
  invitadosEstimados: string;
  paletaColores: string;
  notasEvento: string;
}

export interface MensajeChat {
  id: string;
  remitente: 'usuario' | 'aria' | 'asesora';
  autorNombre?: string;
  texto: string;
  timestamp: string;
  productosSugeridos?: {
    producto: ProductoEcommerce;
    variantePorDefecto: VarianteEcommerce;
    mensajeMotivo?: string;
  }[];
  sugerenciaDedicatoria?: {
    para: string;
    mensaje: string;
  };
  cotizacionEnvio?: {
    etiquetaResumen: string;
    costoTotalEnvio: number;
    dentroCobertura: boolean;
    zonaDetectadaNombre?: string;
    distanciaVialKm?: number;
    direccionReferencial?: string;
    callePrincipal?: string;
    sectorBarrio?: string;
    parroquia?: string;
    enlaceMapa: string;
    lat: number;
    lng: number;
  };
  reintentarTexto?: string;
}
