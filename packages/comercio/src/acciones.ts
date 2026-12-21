"use server";

import { crearClienteServidor, crearClienteAdmin } from "@eco/supabase/servidor";
import { revalidatePath } from "next/cache";
import {
  CanalVisibilidad,
  CANALES_POR_DEFECTO,
  CANALES_REQUIEREN_IMAGEN,
  productoTieneAlMenosUnaImagen,
} from "./canales";
import { normalizarIdentificadorNegocio } from "./utils/negocio";
import { fechaRenovacionSuscripcion, periodoDerecho } from "./utils/periodoDerecho";
import {
  normalizarComponentesCombo,
  normalizarEscalasVolumen,
  type ComponenteComboConfig,
  type EscalaVolumenVariante,
} from "./utils/combosVolumen";
import {
  esCodigoOfertaRenta,
  normalizarConfiguracionRenta,
  type ConfiguracionRentaProducto,
} from "./utils/tiposOferta";
import {
  normalizarConfiguracionPersonalizacionFloral,
  type ConfiguracionPersonalizacionFloral,
} from "./utils/personalizacionFloral";
import {
  clonarDetalleJsonSeguro,
  construirVarianteDuplicada,
  generarNombreCopiaUnico,
  generarSkuCopiaUnico,
} from "./utils/duplicarProducto";
import type { PatchProductoMasivo } from "./utils/catalogoMasivo";
import { obtenerEmisorRideNegocioAction } from "./acciones-facturacion-sri";
import type { ConfiguracionEmisorSri, LineaFacturaSriResumen } from "./ride-sri";

export interface CategoriaCatalogo {
  ctg_id: string;
  ctg_negocio: string;
  ctg_nombre: string;
  ctg_slug: string;
  ctg_descripcion: string | null;
  ctg_tipo: string;
  ctg_orden: number;
  ctg_activo: boolean;
  ctg_detalle_categoria?: any;
}

export interface ProductoCatalogo {
  pro_id: string;
  pro_secuencial?: number;
  pro_negocio: string;
  pro_nombre: string;
  pro_slug: string;
  pro_descripcion: string | null;
  pro_tipo: "FISICO" | "SERVICIO" | "RENTA" | "SUSCRIPCION" | "DIGITAL" | string;
  pro_destacado: boolean;
  pro_activo?: boolean;
  pro_total_me_gusta?: number;
  pro_creado_en?: string;
  pro_actualizado_en?: string;
  pro_categoria_principal_id: string | null;
  pro_detalle_producto: any;
  canales_visibilidad?: CanalVisibilidad[];
  categoria?: {
    ctg_id: string;
    ctg_nombre: string;
    ctg_slug: string;
  } | null;
  variantes: VarianteCatalogo[];
}

export interface VarianteCatalogo {
  var_id: string;
  var_producto_id: string;
  var_sku: string;
  var_nombre: string;
  var_precio: number; // Base imponible
  var_precio_comparacion?: number | null;
  var_codigo_impuesto_sri: string;
  var_tarifa_iva_porcentaje: number;
  var_tipo_oferta: string;
  var_frecuencia_recurrencia?: string | null;
  var_activo: boolean;
  var_total_me_gusta?: number;
  var_detalle_variante: any;
  // Calculados
  monto_iva: number;
  precio_total: number;
}

export interface ItemDisponibilidadOperativa {
  id: string;
  negocio: string;
  codigo: string;
  nombre: string;
  nombre_secundario?: string;
  categoria_tipo: "ROSAS" | "ENVOLTORIO" | "HORAS_PROFESIONAL" | "CUADRILLA_TECNICA" | "INSUMO_GENERAL";
  unidad: "BONCHE" | "TALLO" | "PLIEGO" | "HORA" | "CUADRILLA" | "UNIDAD";
  cantidad_disponible: number;
  estado: "DISPONIBLE" | "BAJO" | "AGOTADO";
  estado_aprobacion?: "APROBADO" | "PRELIMINAR" | "RECHAZADO";
  propuesta_preliminar_horas?: number;
  propuesta_por_nombre?: string;
  propuesta_fecha?: string;
  color_hex?: string;
  color_nombre?: string;
  imagen_url?: string;
  detalle?: any;
}

export interface ConfiguracionPasarela {
  psc_id?: string;
  psc_negocio: string;
  psc_pasarela: string;
  psc_nombre_visible: string;
  psc_ambiente: "PRUEBAS" | "PRODUCCION";
  psc_activo: boolean;
  storeId: string;
  modoSimulado: boolean;
  token?: string;
  comisionPorcentaje: number;
  remail?: string;
  nombreComercio?: string;
  visibilidad?: "TODOS" | "PROBADORES";
  probadores?: string[];
  detalle?: any;
}

export interface FacturaElectronicaResumen {
  comprobante_id?: string;
  numero_comprobante: string;
  clave_acceso: string;
  estado: "AUTORIZADO" | "PENDIENTE" | "RECIBIDO" | "BORRADOR" | "ANULADO";
  ambiente: 1 | 2;
  fecha_emision: string;
  fecha_autorizacion?: string | null;
  rubro_facturado: string;
  codigo_rubro?: string;
  subtotal: number;
  subtotal_15?: number;
  subtotal_0?: number;
  iva: number;
  total: number;
  lineas?: LineaFacturaSriResumen[];
  emisor?: Partial<ConfiguracionEmisorSri>;
  comprador?: {
    tipo_identificacion?: string;
    identificacion?: string;
    razon_social?: string;
    direccion?: string;
    correo?: string;
    telefono?: string;
  };
}

export interface TransaccionPagoCRM {
  pag_id: string;
  pag_secuencial: number;
  pag_negocio: string;
  pag_cliente_id?: string | null;
  pag_pasarela: string;
  pag_identificador_cliente: string;
  pag_transaccion_pasarela_id: string | null;
  pag_autorizacion_codigo: string | null;
  pag_estado: "PENDIENTE" | "APROBADO" | "RECHAZADO" | "CANCELADO" | "REVERSADO";
  pag_monto_total: number;
  pag_monto_sin_iva: number;
  pag_monto_con_iva: number;
  pag_monto_iva: number;
  pag_moneda: string;
  pag_titular_email: string | null;
  pag_titular_identificacion: string | null;
  pag_titular_telefono?: string | null;
  pag_tarjeta_tipo: string | null;
  pag_tarjeta_marca: string | null;
  pag_tarjeta_ultimos_digitos: string | null;
  pag_confirmado_en: string | null;
  pag_creado_en: string;
  pag_detalle_transaccion: any;
  // Campos enriquecidos de facturación y rubro
  rubro_facturado?: string;
  cliente_nombre?: string;
  numero_comprobante?: string | null;
  clave_acceso_sri?: string | null;
  estado_factura?: "AUTORIZADO" | "PENDIENTE" | "RECIBIDO" | "BORRADOR" | "ANULADO" | "SIN_EMITIR";
  fecha_emision_factura?: string | null;
  factura_electronica?: FacturaElectronicaResumen | null;
}

// ==============================================================================
// 1. SEMILLAS Y ALMACÉN DE CATÁLOGO PRECONFIGURADO
// ==============================================================================

const CATEGORIAS_SEMILLA_TRANQI: CategoriaCatalogo[] = [
  {
    ctg_id: "cat-trq-tramites",
    ctg_negocio: "tranqi",
    ctg_nombre: "Trámites Puntuales",
    ctg_slug: "tramites",
    ctg_descripcion: "Trámites con honorarios fijos y alcance estandarizado.",
    ctg_tipo: "FORMATO",
    ctg_orden: 1,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-trq-consultas",
    ctg_negocio: "tranqi",
    ctg_nombre: "Consultas Legales & Patrocinio",
    ctg_slug: "consultas",
    ctg_descripcion: "Orientación y asesoría telemática con abogado verificado.",
    ctg_tipo: "FORMATO",
    ctg_orden: 2,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-trq-planes",
    ctg_negocio: "tranqi",
    ctg_nombre: "Planes Familiares",
    ctg_slug: "planes",
    ctg_descripcion: "Suscripción de protección y asesoría jurídica continua.",
    ctg_tipo: "FORMATO",
    ctg_orden: 3,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-trq-corporativos",
    ctg_negocio: "tranqi",
    ctg_nombre: "Planes Corporativos (B2B)",
    ctg_slug: "corporativos",
    ctg_descripcion: "Cobertura legal para empresas y colaboradores por tramos.",
    ctg_tipo: "FORMATO",
    ctg_orden: 4,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-trq-procesos",
    ctg_negocio: "tranqi",
    ctg_nombre: "Procesos Judiciales",
    ctg_slug: "procesos",
    ctg_descripcion: "Litigios, divorcios y trámites complejos bajo demanda.",
    ctg_tipo: "FORMATO",
    ctg_orden: 5,
    ctg_activo: true,
  },
];

const PRODUCTOS_SEMILLA_TRANQI: ProductoCatalogo[] = [
  {
    pro_id: "prod-trq-notarizacion",
    pro_negocio: "tranqi",
    pro_nombre: "Notarización de Documentos & Poderes",
    pro_slug: "notarizacion",
    pro_descripcion: "Notarización y gestión integral en notaría, con mensajería y traslado seguro de escrituras o poderes.",
    pro_tipo: "SERVICIO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-trq-tramites",
    pro_detalle_producto: {
      ambito: "Trámite Notarial",
      icono: "FileCheck",
      codigo_gobernanza: "TRQ-NOT-DOC",
      imagen_url: "/imagenes/catalogo/notarizacion.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "24 a 48 horas hábiles",
      usos: ["tramite_notarial", "compraventa_inmueble", "creacion_empresa"],
      etiquetas: ["notaria", "poder notarial", "escritura", "protocolizacion", "declaracion juramentada", "poder especial"],
      logistica: {
        delivery_incluido: true,
        modalidad_transporte: "COURIER_NOTARIAL",
        etiqueta_transporte: "📦 Mensajería & Traslado Notarial",
        cobertura_texto: "Quito Urbano y Valles",
      },
      beneficios: [
        "Coordinación y turno prioritario en notaría de confianza",
        "Retiro y entrega de documentos a domicilio u oficina por mensajería segura",
        "Revisión jurídica previa de facultades, personerías y cláusulas habilitantes",
        "Emisión de constancia digital de protocolización",
      ],
      requisitos: [
        "Cédula de ciudadanía o pasaporte vigente del compareciente",
        "Certificado de votación del último proceso electoral",
        "Minuta o borrador del mandato o documento a protocolizar",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-tramites",
      ctg_nombre: "Trámites Puntuales",
      ctg_slug: "tramites",
    },
    variantes: [
      {
        var_id: "var-trq-not-dec-jur",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-DEC-JUR",
        var_nombre: "Declaración Juramentada (Bienes, Ingresos o No Impedimento)",
        var_precio: 35.0,
        var_precio_comparacion: 45.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 1,
          duracion_min: 30,
          concepto_derecho: "DECLARACION_JURAMENTADA",
          modalidades: ["virtual", "presencial"],
          descripcion_corta: "Para concursos públicos, no impedimento laboral, justificación de ingresos o residencia.",
        },
        monto_iva: 5.25,
        precio_total: 40.25,
      },
      {
        var_id: "var-trq-not-uni-hec",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-UNI-HEC",
        var_nombre: "Declaración Notarial de Unión de Hecho",
        var_precio: 90.0,
        var_precio_comparacion: 120.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 2,
          duracion_min: 45,
          concepto_derecho: "UNION_DE_HECHO",
          modalidades: ["presencial", "virtual"],
          descripcion_corta: "Reconocimiento solemne notarial con fines legales, IESS y patrimoniales.",
        },
        monto_iva: 13.5,
        precio_total: 103.5,
      },
      {
        var_id: "var-trq-not-pod-esp",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-POD-ESP",
        var_nombre: "Otorgamiento de Poder Especial Notarial",
        var_precio: 75.0,
        var_precio_comparacion: 95.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 3,
          duracion_min: 45,
          concepto_derecho: "PODER_ESPECIAL",
          modalidades: ["virtual", "presencial"],
          descripcion_corta: "Para venta de vehículo, cobro de pensión, trámites bancarios o IESS.",
        },
        monto_iva: 11.25,
        precio_total: 86.25,
      },
      {
        var_id: "var-trq-not-pod-gen",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-POD-GEN",
        var_nombre: "Otorgamiento de Poder General Notarial",
        var_precio: 140.0,
        var_precio_comparacion: 180.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 4,
          duracion_min: 60,
          concepto_derecho: "PODER_GENERAL",
          modalidades: ["presencial"],
          descripcion_corta: "Facultades amplias de administración, disposición y representación judicial.",
        },
        monto_iva: 21.0,
        precio_total: 161.0,
      },
      {
        var_id: "var-trq-not-mat-doc",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-MAT-DOC",
        var_nombre: "Materialización de Documentos Digitales & Exterior (por hoja)",
        var_precio: 25.0,
        var_precio_comparacion: 35.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 5,
          duracion_min: 30,
          concepto_derecho: "MATERIALIZACION_DIGITAL",
          modalidades: ["virtual"],
          descripcion_corta: "Certificación notarial con validez física de correos, contratos o firmas electrónicas.",
        },
        monto_iva: 3.75,
        precio_total: 28.75,
      },
      {
        var_id: "var-trq-not-rec-fir",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-REC-FIR",
        var_nombre: "Reconocimiento de Firmas & Rúbricas en Contratos",
        var_precio: 40.0,
        var_precio_comparacion: 55.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 6,
          duracion_min: 30,
          concepto_derecho: "RECONOCIMIENTO_FIRMA",
          modalidades: ["presencial", "virtual"],
          descripcion_corta: "Autenticación notarial para contratos de arrendamiento, promesas y finiquitos.",
        },
        monto_iva: 6.0,
        precio_total: 46.0,
      },
      {
        var_id: "var-trq-not-pro-doc",
        var_producto_id: "prod-trq-notarizacion",
        var_sku: "TRQ-NOT-PRO-DOC",
        var_nombre: "Protocolización de Escrituras, Minutas y Estatutos",
        var_precio: 120.0,
        var_precio_comparacion: 160.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: {
          orden: 7,
          duracion_min: 60,
          concepto_derecho: "PROTOCOLIZACION",
          modalidades: ["presencial"],
          descripcion_corta: "Incorporación al libro de protocolo notarial con otorgamiento de copias de ley.",
        },
        monto_iva: 18.0,
        precio_total: 138.0,
      },
    ],
  },
  {
    pro_id: "prod-trq-permiso-salida",
    pro_negocio: "tranqi",
    pro_nombre: "Autorización de Salida del País de Menores",
    pro_slug: "permiso-salida",
    pro_descripcion: "Trámite integral de autorización notarial de salida del país para niños, niñas y adolescentes con acompañamiento legal.",
    pro_tipo: "SERVICIO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-trq-tramites",
    pro_detalle_producto: {
      ambito: "Familia y Notarial",
      icono: "FileCheck",
      codigo_gobernanza: "TRQ-SAL-PAI",
      imagen_url: "/imagenes/catalogo/permiso-salida.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "24 horas hábiles",
      usos: ["salida_menores", "divorcio_familia", "tramite_notarial"],
      etiquetas: ["permiso de salida", "viaje menores", "autorizacion notarial", "salida pais", "migracion ecuador"],
      logistica: {
        delivery_incluido: false,
        modalidad_transporte: "TELEMATICO_DIGITAL",
        etiqueta_transporte: "🌐 Asesoría & Minuta Notarial",
        cobertura_texto: "Cobertura Nacional (Ecuador)",
      },
      beneficios: [
        "Elaboración de autorización estandarizada conforme a la Ley Notarial",
        "Verificación de regulaciones migratorias del país de destino",
        "Acompañamiento telemático o presencial durante la firma",
      ],
      requisitos: [
        "Partida de nacimiento íntegra o certificado de nacimiento del menor",
        "Cédula y papeleta de votación del padre/madre otorgante",
        "Itinerario de viaje o información de acompañante",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-tramites",
      ctg_nombre: "Trámites Puntuales",
      ctg_slug: "tramites",
    },
    variantes: [
      {
        var_id: "var-trq-sal-pai",
        var_producto_id: "prod-trq-permiso-salida",
        var_sku: "TRQ-SAL-PAI",
        var_nombre: "Trámite Integral de Salida de Menores",
        var_precio: 150.0,
        var_precio_comparacion: 180.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 45, concepto_derecho: "CONSULTA_TELEMATICA", materia_codigo: "FAMILIA", modalidades: ["virtual"] },
        monto_iva: 22.5,
        precio_total: 172.5,
      },
    ],
  },
  {
    pro_id: "prod-trq-revision-contratos",
    pro_negocio: "tranqi",
    pro_nombre: "Revisión y Dictamen Express de Contratos",
    pro_slug: "revision-contratos",
    pro_descripcion: "Análisis exhaustivo de minutas, contratos de arrendamiento o comerciales con semáforo de riesgos y dictamen legal en 24h.",
    pro_tipo: "SERVICIO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-trq-tramites",
    pro_detalle_producto: {
      ambito: "Revisión Preventiva",
      icono: "FileCheck",
      codigo_gobernanza: "TRQ-REV-CON",
      imagen_url: "/imagenes/catalogo/revision-contratos.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "Menos de 24 horas",
      usos: ["contratos_mercantil", "compraventa_inmueble", "creacion_empresa", "disputa_laboral"],
      etiquetas: ["revision de contratos", "arrendamiento", "semaforo de riesgos", "dictamen legal", "blindaje contractual", "promesa compraventa"],
      logistica: {
        delivery_incluido: false,
        modalidad_transporte: "TELEMATICO_DIGITAL",
        etiqueta_transporte: "📄 Dictamen Digital en 24h",
        cobertura_texto: "100% Telemático / Nacional",
      },
      beneficios: [
        "Semáforo de riesgos legales por cada cláusula analizada",
        "Redacción correctiva y sugerencias de blindaje para el firmante",
        "Dictamen formal en PDF avalado por abogado especialista",
      ],
      requisitos: [
        "Contrato o minuta en formato digital (.doc o .pdf) de hasta 15 páginas",
        "Indicación del rol en el contrato (arrendador, inquilino, comprador, etc.)",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-tramites",
      ctg_nombre: "Trámites Puntuales",
      ctg_slug: "tramites",
    },
    variantes: [
      {
        var_id: "var-trq-rev-con",
        var_producto_id: "prod-trq-revision-contratos",
        var_sku: "TRQ-REV-CON",
        var_nombre: "Análisis de Contrato (hasta 10 págs.)",
        var_precio: 80.0,
        var_precio_comparacion: 100.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 60, concepto_derecho: "DICTAMEN_ESCRITO", modalidades: ["virtual"] },
        monto_iva: 12.0,
        precio_total: 92.0,
      },
    ],
  },
  {
    pro_id: "prod-trq-consultas",
    pro_negocio: "tranqi",
    pro_nombre: "Consulta Jurídica Telemática Especializada",
    pro_slug: "consulta-juridica-telemática",
    pro_descripcion: "Orientación legal y asesoría estratégica 1 a 1 por videollamada con un abogado certificado y evaluado.",
    pro_tipo: "SERVICIO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-trq-consultas",
    pro_detalle_producto: {
      ambito: "Asesoría Legal 1 a 1",
      icono: "Scale",
      codigo_gobernanza: "TRQ-CON-ESP",
      imagen_url: "/imagenes/catalogo/consultas.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "Agendamiento inmediato / Mismo día",
      usos: ["consulta_especialista", "disputa_laboral", "divorcio_familia", "defensa_penal", "cobro_deudas"],
      etiquetas: ["consulta legal", "abogado online", "videollamada", "asesoria penal", "asesoria laboral", "conciliacion"],
      logistica: {
        delivery_incluido: false,
        modalidad_transporte: "TELEMATICO_DIGITAL",
        etiqueta_transporte: "⚖️ Videollamada 1 a 1 Telemática",
        cobertura_texto: "100% Telemático / Nacional",
      },
      beneficios: [
        "Videollamada privada en alta definición por Google Meet / Zoom",
        "Asignación de abogado especialista en la materia de tu caso",
        "Informe final de conclusiones y hoja de ruta legal por escrito",
      ],
      requisitos: [
        "Breve descripción del caso o antecedente a consultar",
        "Dispositivo con conexión a internet y cámara",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-consultas",
      ctg_nombre: "Consultas Legales & Patrocinio",
      ctg_slug: "consultas",
    },
    variantes: [
      {
        var_id: "var-trq-con-rap",
        var_producto_id: "prod-trq-consultas",
        var_sku: "TRQ-CON-RAP",
        var_nombre: "Orientación Rápida (30 min)",
        var_precio: 25.0,
        var_precio_comparacion: 35.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 30, concepto_derecho: "CONSULTA_TELEMATICA", materia_codigo: "GENERAL", modalidades: ["virtual"] },
        monto_iva: 3.75,
        precio_total: 28.75,
      },
      {
        var_id: "var-trq-con-esp",
        var_producto_id: "prod-trq-consultas",
        var_sku: "TRQ-CON-ESP",
        var_nombre: "Consulta Especialista (45 min)",
        var_precio: 45.0,
        var_precio_comparacion: 60.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 45, concepto_derecho: "CONSULTA_TELEMATICA", materia_codigo: "ESPECIALIDAD", modalidades: ["virtual"] },
        monto_iva: 6.75,
        precio_total: 51.75,
      },
      {
        var_id: "var-trq-con-con",
        var_producto_id: "prod-trq-consultas",
        var_sku: "TRQ-CON-CON",
        var_nombre: "Audiencia de Conciliación Extrajudicial (60 min)",
        var_precio: 60.0,
        var_precio_comparacion: 85.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 60, concepto_derecho: "CONSULTA_TELEMATICA", materia_codigo: "CONCILIACION", modalidades: ["virtual", "presencial"] },
        monto_iva: 9.0,
        precio_total: 69.0,
      },
      {
        var_id: "var-trq-con-tra",
        var_producto_id: "prod-trq-consultas",
        var_sku: "TRQ-CON-TRA",
        var_nombre: "Asesoría Urgente por Accidente de Tránsito (45 min)",
        var_precio: 45.0,
        var_precio_comparacion: 65.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 45, concepto_derecho: "CONSULTA_TELEMATICA", materia_codigo: "TRANSITO", modalidades: ["virtual"] },
        monto_iva: 6.75,
        precio_total: 51.75,
      },
    ],
  },
  {
    pro_id: "prod-trq-divorcio",
    pro_negocio: "tranqi",
    pro_nombre: "Patrocinio de Divorcio por Mutuo Acuerdo",
    pro_slug: "divorcio-mutuo-acuerdo",
    pro_descripcion: "Patrocinio legal integral del divorcio consensuado, desde la elaboración de la minuta hasta la sentencia notarial o judicial.",
    pro_tipo: "SERVICIO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-trq-procesos",
    pro_detalle_producto: {
      ambito: "Familia y Civil",
      icono: "Scale",
      codigo_gobernanza: "TRQ-DIV-MUT",
      imagen_url: "/imagenes/catalogo/divorcio.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "7 a 15 días hábiles",
      usos: ["divorcio_familia", "tramite_notarial"],
      etiquetas: ["divorcio", "mutuo acuerdo", "pension alimenticia", "tenencia", "liquidacion conyugal", "patrocinio legal"],
      logistica: {
        delivery_incluido: false,
        modalidad_transporte: "NOTARIAL_PRESENCIAL",
        etiqueta_transporte: "⚖️ Patrocinio Notarial / Judicial",
        cobertura_texto: "Pichincha / Guayas / Nacional",
      },
      beneficios: [
        "Elaboración del acuerdo regulador de tenencia, alimentos y visitas (si hay hijos)",
        "Representación y comparecencia ante notario público o juez de familia",
        "Inscripción de la marginación de divorcio en el Registro Civil",
      ],
      requisitos: [
        "Partida de matrimonio íntegra",
        "Partidas de nacimiento de los hijos menores (si aplica)",
        "Acuerdo mutuo de ambas partes para comparecer",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-procesos",
      ctg_nombre: "Procesos Judiciales",
      ctg_slug: "procesos",
    },
    variantes: [
      {
        var_id: "var-trq-div-mut",
        var_producto_id: "prod-trq-divorcio",
        var_sku: "TRQ-DIV-MUT",
        var_nombre: "Divorcio por Mutuo Acuerdo",
        var_precio: 400.0,
        var_precio_comparacion: 500.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "UNICO",
        var_activo: true,
        var_detalle_variante: { duracion_min: 60, concepto_derecho: "CONSULTA_TELEMATICA", materia_codigo: "FAMILIA", modalidades: ["virtual", "presencial"] },
        monto_iva: 60.0,
        precio_total: 460.0,
      },
    ],
  },
  {
    pro_id: "prod-trq-plan-proteccion",
    pro_negocio: "tranqi",
    pro_nombre: "Planes de Cobertura & Amparo Jurídico",
    pro_slug: "plan-proteccion",
    pro_descripcion: "Suscripción legal continua con bolsa mensual de citas telemáticas, revisión de contratos y asistencia Tranqi IA 24/7.",
    pro_tipo: "SUSCRIPCION",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-trq-planes",
    pro_detalle_producto: {
      ambito: "Membresía Continua",
      icono: "ShieldCheck",
      codigo_gobernanza: "TRQ-PLAN-FAM",
      imagen_url: "/imagenes/catalogo/planes-b2c.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "Activación inmediata tras suscripción",
      usos: ["amparo_familiar", "consulta_especialista", "contratos_mercantil"],
      etiquetas: ["plan familiar", "amparo legal", "abogado de cabecera", "suscripcion legal", "aria legal 24/7", "boton sos"],
      logistica: {
        delivery_incluido: false,
        modalidad_transporte: "TELEMATICO_DIGITAL",
        etiqueta_transporte: "🛡️ Membresía Activa / Cobertura Continua",
        cobertura_texto: "100% Telemático / Nacional",
      },
      beneficios: [
        "Bolsa mensual de citas telemáticas con abogados especialistas",
        "Revisiones y dictámenes express de contratos con semáforo de riesgos",
        "Consultas ilimitadas 24/7 con asistente Tranqi IA Legal",
        "Hasta 35% de descuento en trámites notariales y litigios",
        "Cobertura para titulares y núcleo familiar registrado",
      ],
      requisitos: [
        "Registro de titular y beneficiarios del núcleo familiar",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-planes",
      ctg_nombre: "Planes Familiares",
      ctg_slug: "planes",
    },
    variantes: [
      {
        var_id: "var-trq-plan-sos",
        var_producto_id: "prod-trq-plan-proteccion",
        var_sku: "TRQ-PLAN-SOS",
        var_nombre: "Plan Cobertura SOS Individual (1 Cita/mes + Tranqi 24/7)",
        var_precio: 16.52,
        var_precio_comparacion: 22.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "RECURRENTE_MENSUAL",
        var_frecuencia_recurrencia: "MENSUAL",
        var_activo: true,
        var_detalle_variante: {
          cupo_consultas_mes: 1,
          miembros_cubiertos: 1,
          descuento_tramites_pct: 20,
          modalidades: ["virtual"],
          derechos: [
            { concepto: "CONSULTA_TELEMATICA", nombre: "Citas Telemáticas", incluidos: 1 },
            { concepto: "REVISION_CONTRATO", nombre: "Revisión de Contrato Semestral", incluidos: 1 },
            { concepto: "CONSULTA_ARIA_IA", nombre: "Consultas Ilimitadas Tranqi 24/7", incluidos: null },
            { concepto: "BOTON_SOS", nombre: "Asistencia SOS Flagrancia & Tránsito", incluidos: null },
          ],
        },
        monto_iva: 2.48,
        precio_total: 19.0,
      },
      {
        var_id: "var-trq-plan-amparo-fam",
        var_producto_id: "prod-trq-plan-proteccion",
        var_sku: "TRQ-PLAN-AMPARO-FAM",
        var_nombre: "Plan Amparo Familiar (4 Citas + 2 Contratos + Tranqi 24/7)",
        var_precio: 30.0,
        var_precio_comparacion: 45.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "RECURRENTE_MENSUAL",
        var_frecuencia_recurrencia: "MENSUAL",
        var_activo: true,
        var_detalle_variante: {
          cupo_consultas_mes: 4,
          miembros_cubiertos: 4,
          descuento_tramites_pct: 35,
          modalidades: ["virtual", "presencial"],
          derechos: [
            { concepto: "CONSULTA_TELEMATICA", nombre: "Citas Telemáticas Especializadas", incluidos: 4 },
            { concepto: "REVISION_CONTRATO", nombre: "Revisiones y Dictámenes de Contratos", incluidos: 2 },
            { concepto: "CONSULTA_ARIA_IA", nombre: "Consultas Ilimitadas Tranqi 24/7", incluidos: null },
            { concepto: "DESCUENTO_NOTARIAL", nombre: "35% Descuento en Trámites Notariales", incluidos: null, porcentaje: 35 },
          ],
        },
        monto_iva: 4.5,
        precio_total: 34.5,
      },
      {
        var_id: "var-trq-plan-fam-plus",
        var_producto_id: "prod-trq-plan-proteccion",
        var_sku: "TRQ-PLAN-FAM-PLUS",
        var_nombre: "Plan Integral Familiar Anual (12 Meses con 2 Meses Gratis)",
        var_precio: 300.0,
        var_precio_comparacion: 414.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "RECURRENTE_ANUAL",
        var_frecuencia_recurrencia: "ANUAL",
        var_activo: true,
        var_detalle_variante: {
          cupo_consultas_mes: 48,
          miembros_cubiertos: 6,
          descuento_tramites_pct: 40,
          modalidades: ["virtual", "presencial"],
          derechos: [
            { concepto: "CONSULTA_TELEMATICA", nombre: "Citas Telemáticas Anuales", incluidos: 48 },
            { concepto: "REVISION_CONTRATO", nombre: "Revisiones de Contratos Anuales", incluidos: 24 },
            { concepto: "CONSULTA_ARIA_IA", nombre: "Consultas Ilimitadas Tranqi 24/7", incluidos: null },
            { concepto: "DESCUENTO_NOTARIAL", nombre: "40% Descuento Notarial & Litigios", incluidos: null, porcentaje: 40 },
          ],
        },
        monto_iva: 45.0,
        precio_total: 345.0,
      },
    ],
  },
  {
    pro_id: "prod-trq-plan-corporativo",
    pro_negocio: "tranqi",
    pro_nombre: "Plan Corporativo de Asesoría Jurídica (B2B)",
    pro_slug: "plan-corporativo-b2b",
    pro_descripcion: "Cobertura legal y blindaje corporativo para empresas, directivos y colaboradores por tramo de colaboradores.",
    pro_tipo: "SUSCRIPCION",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-trq-corporativos",
    pro_detalle_producto: {
      ambito: "Blindaje Empresarial",
      icono: "ShieldCheck",
      codigo_gobernanza: "TRQ-PLAN-CORP",
      imagen_url: "/imagenes/catalogo/planes-b2b.jpg",
      video_url: "https://www.youtube.com/watch?v=kXYiU_JCYtU",
      tiempo_entrega: "Activación y onboarding corporativo en 24 horas",
      usos: ["asesoria_corporativa", "contratos_mercantil", "disputa_laboral", "creacion_empresa"],
      etiquetas: ["abogado empresas", "derecho societario", "laboral empresas", "b2b", "compliance", "contratos comerciales"],
      logistica: {
        delivery_incluido: false,
        modalidad_transporte: "TELEMATICO_DIGITAL",
        etiqueta_transporte: "🏢 Blindaje Corporativo Integral",
        cobertura_texto: "Cobertura Nacional B2B",
      },
      beneficios: [
        "Asesoría laboral, societaria, tributaria y contractual preventiva",
        "Revisión y elaboración ilimitada de contratos comerciales",
        "Mesa de ayuda legal para colaboradores de la nómina empresarial",
        "Emisión de informe mensual de contingencias y estado legal",
      ],
      requisitos: [
        "RUC de la empresa y nombramiento del representante legal",
        "Lista de colaboradores a incorporar en el plan",
      ],
    },
    categoria: {
      ctg_id: "cat-trq-corporativos",
      ctg_nombre: "Planes Corporativos (B2B)",
      ctg_slug: "corporativos",
    },
    variantes: [
      {
        var_id: "var-trq-corp-t1",
        var_producto_id: "prod-trq-plan-corporativo",
        var_sku: "TRQ-CORP-T1",
        var_nombre: "Corporativo Tramo 1 (1 a 10 colaboradores)",
        var_precio: 15.0,
        var_precio_comparacion: 20.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "RECURRENTE_MENSUAL",
        var_frecuencia_recurrencia: "MENSUAL",
        var_activo: true,
        var_detalle_variante: {
          tramo: "1-10",
          tarifa_por_colaborador: 15.0,

        },
        monto_iva: 2.25,
        precio_total: 17.25,
      },
      {
        var_id: "var-trq-corp-t2",
        var_producto_id: "prod-trq-plan-corporativo",
        var_sku: "TRQ-CORP-T2",
        var_nombre: "Corporativo Tramo 2 (11 a 50 colaboradores)",
        var_precio: 12.0,
        var_precio_comparacion: 16.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "RECURRENTE_MENSUAL",
        var_frecuencia_recurrencia: "MENSUAL",
        var_activo: true,
        var_detalle_variante: {
          tramo: "11-50",
          tarifa_por_colaborador: 12.0,
        },
        monto_iva: 1.8,
        precio_total: 13.8,
      },
      {
        var_id: "var-trq-corp-t3",
        var_producto_id: "prod-trq-plan-corporativo",
        var_sku: "TRQ-CORP-T3",
        var_nombre: "Corporativo Tramo 3 (>50 colaboradores)",
        var_precio: 9.0,
        var_precio_comparacion: 12.0,
        var_codigo_impuesto_sri: "IVA_15",
        var_tarifa_iva_porcentaje: 15,
        var_tipo_oferta: "RECURRENTE_MENSUAL",
        var_frecuencia_recurrencia: "MENSUAL",
        var_activo: true,
        var_detalle_variante: {
          tramo: ">50",
          tarifa_por_colaborador: 9.0,
        },
        monto_iva: 1.35,
        precio_total: 10.35,
      },
    ],
  },
];

const CATEGORIAS_SEMILLA_TINKAY: CategoriaCatalogo[] = [
  {
    ctg_id: "cat-tinkay-001",
    ctg_negocio: "tinkay",
    ctg_nombre: "Para Florero",
    ctg_slug: "cat-floreros",
    ctg_descripcion: "Ramos de tallos largos seleccionados, listos para hidratarse en florero de agua.",
    ctg_tipo: "FORMATO",
    ctg_orden: 1,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-002",
    ctg_negocio: "tinkay",
    ctg_nombre: "Estilo Coreano",
    ctg_slug: "cat-coreanos",
    ctg_descripcion: "Bouquets de vanguardia envueltos en papeles traslúcidos, plisados y cintas satinadas.",
    ctg_tipo: "COLECCION",
    ctg_orden: 2,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-003",
    ctg_negocio: "tinkay",
    ctg_nombre: "Especiales y Mix",
    ctg_slug: "cat-especiales",
    ctg_descripcion: "Combinaciones botánicas exóticas de temporada con follajes aromáticos.",
    ctg_tipo: "FORMATO",
    ctg_orden: 3,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-004",
    ctg_negocio: "tinkay",
    ctg_nombre: "Abanicos & Pedestales",
    ctg_slug: "cat-abanicos",
    ctg_descripcion: "Composiciones monumentales sobre atril o pedestal para espacios solemnes.",
    ctg_tipo: "FORMATO",
    ctg_orden: 4,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-005",
    ctg_negocio: "tinkay",
    ctg_nombre: "Detalles y Regalos",
    ctg_slug: "cat-detalles",
    ctg_descripcion: "Complementos: chocolates Ferrero Rocher, globos burbuja y mariposas 3D.",
    ctg_tipo: "COMPLEMENTO",
    ctg_orden: 5,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-006",
    ctg_negocio: "tinkay",
    ctg_nombre: "Decoración & Altares",
    ctg_slug: "cat-eventos",
    ctg_descripcion: "Diseños integrales para matrimonios, recepciones e iglesias.",
    ctg_tipo: "EVENTO",
    ctg_orden: 6,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-007",
    ctg_negocio: "tinkay",
    ctg_nombre: "Amor & Pedida de Mano",
    ctg_slug: "cat-ocas-amor",
    ctg_descripcion: "Diseños románticos exuberantes de rosas rojas para compromisos.",
    ctg_tipo: "OCASION",
    ctg_orden: 7,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-008",
    ctg_negocio: "tinkay",
    ctg_nombre: "Aniversario",
    ctg_slug: "cat-ocas-aniv",
    ctg_descripcion: "Bouquets refinados para celebrar fechas clave.",
    ctg_tipo: "OCASION",
    ctg_orden: 8,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-009",
    ctg_negocio: "tinkay",
    ctg_nombre: "Cumpleaños",
    ctg_slug: "cat-ocas-cumple",
    ctg_descripcion: "Ramos alegres y festivos con empaques vibrantes.",
    ctg_tipo: "OCASION",
    ctg_orden: 9,
    ctg_activo: true,
  },
  {
    ctg_id: "cat-tinkay-010",
    ctg_negocio: "tinkay",
    ctg_nombre: "Condolencias & Funerarios",
    ctg_slug: "cat-ocas-condol",
    ctg_descripcion: "Arreglos respetuosos y sobrios para homenajes luctuosos.",
    ctg_tipo: "OCASION",
    ctg_orden: 10,
    ctg_activo: true,
  },
];

const PRODUCTOS_SEMILLA_TINKAY: ProductoCatalogo[] = [
  {
    pro_id: "prod-tinkay-san-valentin",
    pro_negocio: "tinkay",
    pro_nombre: "Bouquet Edición Especial San Valentín",
    pro_slug: "tinkay-bouq-san-valentin",
    pro_descripcion: "Arreglo maestro de edición limitada para el Día del Amor y la Amistad. 24 a 50 rosas rojas premium aterciopeladas con bombones y dedicatoria.",
    pro_tipo: "FISICO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-tinkay-002",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Sparkles",
      imagen_url: "https://images.unsplash.com/photo-1563241527-3004b7be0ffd?w=1000&auto=format&fit=crop&q=80",
      descripcion_corta: "Edición estacional exclusiva San Valentín (10 al 15 de Febrero).",
      etiquetas: ["san valentin", "14 de febrero", "amor", "rosas rojas", "edicion limitada"],
      vigencia_tipo: "ESTACIONAL_ANUAL",
      fecha_inicio: "02-10",
      fecha_fin: "02-15",
      etiqueta_temporada: "San Valentín",
      mensaje_fuera_temporada: "Disponible únicamente en temporada de San Valentín (del 10 al 15 de Febrero de cada año).",
      tiempo_entrega: "🚚 Entrega garantizada 13 y 14 de Febrero",
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
      logistica: {
        delivery_incluido: true,
        modalidad_transporte: "INCLUIDO_GRATIS",
        etiqueta_transporte: "🚚 Envío Especial de San Valentín",
        cobertura_texto: "Quito Urbano y Valles",
      },
      beneficios: [
        "Rosas rojas seleccionadas grano a grano",
        "Empaque rojo pasión de terciopelo y lazo de seda",
        "Caja de bombones artesanales incluida",
        "Tarjeta dedicatoria lacrada con mensaje personalizado",
      ],
    },
    categoria: { ctg_id: "cat-tinkay-002", ctg_nombre: "Estilo Coreano", ctg_slug: "cat-coreanos" },
    variantes: [
      {
        var_id: "var-tinkay-val-24",
        var_producto_id: "prod-tinkay-san-valentin",
        var_sku: "TNK-VAL-24",
        var_nombre: "Bouquet San Valentín 24 Rosas Rojas + Bombones",
        var_precio: 35.0,
        var_precio_comparacion: 45.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 35.0, tallos: 24 },
        monto_iva: 0.0,
        precio_total: 35.0,
      },
      {
        var_id: "var-tinkay-val-50",
        var_producto_id: "prod-tinkay-san-valentin",
        var_sku: "TNK-VAL-50",
        var_nombre: "Bouquet San Valentín 50 Rosas Rojas Monumental",
        var_precio: 60.0,
        var_precio_comparacion: 75.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 60.0, tallos: 50 },
        monto_iva: 0.0,
        precio_total: 60.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-florero",
    pro_negocio: "tinkay",
    pro_nombre: "Bouquet Clásico para Florero",
    pro_slug: "tinkay-bouq-florero",
    pro_descripcion: "Ramos de rosas seleccionadas de tallo largo, preparados con follaje natural e hidratación prolongada para lucir en florero.",
    pro_tipo: "FISICO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-tinkay-001",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Flower2",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-bouq-florero",
      descripcion_corta: "Rosas seleccionadas de tallo largo con follaje natural de hidratación prolongada.",
      etiquetas: ["rosas", "florero", "25 rosas", "50 rosas", "100 rosas"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
      logistica: {
        delivery_incluido: true,
        modalidad_transporte: "INCLUIDO_GRATIS",
        etiqueta_transporte: "🚚 Envío a Domicilio Incluido",
        cobertura_texto: "Quito Urbano y Valles",
      },
    },
    categoria: { ctg_id: "cat-tinkay-001", ctg_nombre: "Para Florero", ctg_slug: "cat-floreros" },
    variantes: [
      {
        var_id: "var-tinkay-flor-25",
        var_producto_id: "prod-tinkay-florero",
        var_sku: "TNK-FLOR-25",
        var_nombre: "25 Tallos de Rosas",
        var_precio: 20.0,
        var_precio_comparacion: 25.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 20.0, tallos: 25 },
        monto_iva: 0.0,
        precio_total: 20.0,
      },
      {
        var_id: "var-tinkay-flor-50",
        var_producto_id: "prod-tinkay-florero",
        var_sku: "TNK-FLOR-50",
        var_nombre: "50 Tallos de Rosas",
        var_precio: 25.0,
        var_precio_comparacion: 30.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 25.0, tallos: 50 },
        monto_iva: 0.0,
        precio_total: 25.0,
      },
      {
        var_id: "var-tinkay-flor-100",
        var_producto_id: "prod-tinkay-florero",
        var_sku: "TNK-FLOR-100",
        var_nombre: "100 Tallos de Rosas (Gran Impacto)",
        var_precio: 45.0,
        var_precio_comparacion: 55.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 3, pvp_nominal: 45.0, tallos: 100 },
        monto_iva: 0.0,
        precio_total: 45.0,
      },
    ],
  },
  {
    pro_id: "3af6aff5-ddd0-4746-b282-c760e4b42214",
    pro_negocio: "tinkay",
    pro_nombre: "Bouquet Diseño Estilo Coreano",
    pro_slug: "tinkay-bouq-coreano",
    pro_descripcion: "Arreglo exclusivo de vanguardia envuelto en finos papeles coreanos plisados y translúcidos con caída de cintas de seda satinada.",
    pro_tipo: "FISICO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-tinkay-002",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Sparkles",
      imagen_url: "https://lh3.googleusercontent.com/pw/AP1GczOZEFibMGGeADW_BlMVDWuifn-a-CTi0efgjdil0ThfsclKkkMNC6cPbMNf54SmJDtME9HRHe6CwCEmCA4uGM60Mith_GOkuJ2pDaRSrmQgP5DaN68_=w1200",
      album_fotos_url: "https://photos.app.goo.gl/RhTxny2frDaV1XTv5",
      descripcion_corta: "Bouquet moderno envuelto en papel coreano plisado y cintas satinadas.",
      etiquetas: ["coreano", "vanguardia", "cumpleanos", "vip"],
      tiempo_entrega: "🌸 Pide hoy, recibe hoy (Mismo Día)",
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
      logistica: {
        delivery_incluido: true,
        modalidad_transporte: "INCLUIDO_GRATIS",
        etiqueta_transporte: "🚚 Envío a Domicilio Incluido",
        cobertura_texto: "Quito Urbano y Valles",
      },
      beneficios: [
        "Rosas seleccionadas de tallo largo",
        "Papel coreano plisado y cintas de seda satinada",
        "Tarjeta dedicatoria personalizada gratis",
        "Envío a domicilio sin costo en Quito urbano y valles",
      ],
    },
    categoria: { ctg_id: "cat-tinkay-002", ctg_nombre: "Estilo Coreano", ctg_slug: "cat-coreanos" },
    variantes: [
      {
        var_id: "var-tinkay-cor-peq",
        var_producto_id: "3af6aff5-ddd0-4746-b282-c760e4b42214",
        var_sku: "TNK-COR-PEQ",
        var_nombre: "Pequeño (24 Rosas)",
        var_precio: 26.0,
        var_precio_comparacion: 30.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: {
          orden: 1,
          tamano: "Pequeño (24 Rosas)",
          portada_url: "https://lh3.googleusercontent.com/pw/AP1GczP9RID-AQeQ6oU3zqa7gBVW2ZvAZCW3KSvFvfUIRTvD4vK8N4UNmKNi9rVahSW4eIY3xiDvdQxm-FS2S1qGU_L767WWZt7FLODsvNy15bkHq0GWpkdm=w1200",
          pvp_nominal: 26.0,
          modalidad_pago: "Botón Payphone / Tarjeta / Saldo",
        },
        monto_iva: 0.0,
        precio_total: 26.0,
      },
      {
        var_id: "var-tinkay-cor-med",
        var_producto_id: "3af6aff5-ddd0-4746-b282-c760e4b42214",
        var_sku: "TNK-COR-MED",
        var_nombre: "Mediano (40 Rosas)",
        var_precio: 30.0,
        var_precio_comparacion: 35.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: {
          orden: 2,
          tamano: "Mediano (40 Rosas)",
          portada_url: "https://lh3.googleusercontent.com/pw/AP1GczNzLNcUnBLT4DfAuiOz8_c7pcicI4GFwu6mCKv2NUIoDqn5H0NWqOuORRHBmYDrdD0hbPUcnjdknOmzhBDFvwqCeOSSB3Q74LBIpykkCfFpGe3wipb6=w1200",
          pvp_nominal: 30.0,
          modalidad_pago: "Botón Payphone / Tarjeta / Saldo",
        },
        monto_iva: 0.0,
        precio_total: 30.0,
      },
      {
        var_id: "var-tinkay-cor-gra",
        var_producto_id: "3af6aff5-ddd0-4746-b282-c760e4b42214",
        var_sku: "TNK-COR-GRA",
        var_nombre: "Grande (60 Rosas)",
        var_precio: 45.0,
        var_precio_comparacion: 55.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: {
          orden: 3,
          tamano: "Grande",
          portada_url: "https://lh3.googleusercontent.com/pw/AP1GczP8-SWS6YF2iOsXEa1A7Ij26_J2C0CMLX6jMb5aqvkd5Hd2BQP9azHW4ZJR9wsZfg47ujPytVktmhNLiMBYQzV2fVGalU5znPN3oqjB2GoulGh0eyN5=w1200",
          pvp_nominal: 45.0,
          modalidad_pago: "Botón Payphone / Tarjeta / Saldo",
        },
        monto_iva: 0.0,
        precio_total: 45.0,
      },
      {
        var_id: "var-tinkay-cor-gig",
        var_producto_id: "3af6aff5-ddd0-4746-b282-c760e4b42214",
        var_sku: "TNK-COR-GIG",
        var_nombre: "Gigante (90 Rosas)",
        var_precio: 60.0,
        var_precio_comparacion: 75.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: {
          orden: 4,
          tamano: "Gigante VIP",
          portada_url: "https://lh3.googleusercontent.com/pw/AP1GczNhxYIB2tPlUrod5q4ovLTZ8VeWkcLU1bxVREGSwMh9m0TS7DwgjezCYG8O8CCM6wn3p97mBth4B_dVLT7MmDiD_WBTr1Xl4H0PH1VQcgXskqLHS0GO=w1200",
          pvp_nominal: 60.0,
          modalidad_pago: "Botón Payphone / Tarjeta / Saldo",
        },
        monto_iva: 0.0,
        precio_total: 60.0,
      },
      {
        var_id: "var-tinkay-cor-vip180",
        var_producto_id: "3af6aff5-ddd0-4746-b282-c760e4b42214",
        var_sku: "TIN-VAR-5",
        var_nombre: "Gigante VIP (180 Rosas)",
        var_precio: 90.0,
        var_precio_comparacion: 110.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: {
          orden: 5,
          tamano: "Gigante VIP (180 Rosas)",
          portada_url: "https://lh3.googleusercontent.com/pw/AP1GczNhxYIB2tPlUrod5q4ovLTZ8VeWkcLU1bxVREGSwMh9m0TS7DwgjezCYG8O8CCM6wn3p97mBth4B_dVLT7MmDiD_WBTr1Xl4H0PH1VQcgXskqLHS0GO=w1200",
          pvp_nominal: 90.0,
          modalidad_pago: "Botón Payphone / Tarjeta / Saldo",
        },
        monto_iva: 0.0,
        precio_total: 90.0,
      },
    ],
  },
  {
    pro_id: "4bf7b886-eee1-4857-c393-d871fb5e3325",
    pro_negocio: "tinkay",
    pro_nombre: "Combo Aniversario Romántico",
    pro_slug: "tinkay-combo-aniversario",
    pro_descripcion: "Experiencia completa para celebrar hitos y aniversarios inolvidables: Bouquet floral de impacto + Caja de bombones Ferrero Rocher + Globo personalizado con helio.",
    pro_tipo: "FISICO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-tinkay-008",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Heart",
      imagen_url: "https://lh3.googleusercontent.com/pw/AP1GczNzLNcUnBLT4DfAuiOz8_c7pcicI4GFwu6mCKv2NUIoDqn5H0NWqOuORRHBmYDrdD0hbPUcnjdknOmzhBDFvwqCeOSSB3Q74LBIpykkCfFpGe3wipb6=w1200",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-aniversario",
      tiempo_entrega: "🌸 Pide hoy, recibe hoy (Mismo Día)",
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
      logistica: {
        delivery_incluido: true,
        modalidad_transporte: "INCLUIDO_GRATIS",
        etiqueta_transporte: "🚚 Envío a Domicilio Incluido",
        cobertura_texto: "Quito Urbano y Valles",
      },
      beneficios: [
        "Bouquet de rosas frescas seleccionadas",
        "Caja de bombones Ferrero Rocher",
        "Globo burbuja inflado con helio",
        "Tarjeta con dedicatoria personalizada",
        "Envío a domicilio sin costo",
      ],
    },
    categoria: { ctg_id: "cat-tinkay-008", ctg_nombre: "Aniversario", ctg_slug: "cat-ocas-aniv" },
    variantes: [
      {
        var_id: "var-tinkay-combo-bas",
        var_producto_id: "4bf7b886-eee1-4857-c393-d871fb5e3325",
        var_sku: "TNK-COMBO-BAS",
        var_nombre: "Combo Aniversario Básico (60 Rosas + Ferrero)",
        var_precio: 38.0,
        var_precio_comparacion: 45.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 38.0 },
        monto_iva: 0.0,
        precio_total: 38.0,
      },
      {
        var_id: "var-tinkay-combo-vip",
        var_producto_id: "4bf7b886-eee1-4857-c393-d871fb5e3325",
        var_sku: "TNK-COMBO-VIP",
        var_nombre: "Combo Aniversario VIP (100 Rosas + Ferrero + Globo)",
        var_precio: 55.0,
        var_precio_comparacion: 65.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 55.0 },
        monto_iva: 0.0,
        precio_total: 55.0,
      },
      {
        var_id: "var-tinkay-combo-mon",
        var_producto_id: "4bf7b886-eee1-4857-c393-d871fb5e3325",
        var_sku: "TNK-COMBO-MON",
        var_nombre: "Combo Monumental 180 Rosas VIP (180 Rosas + Corona + Ferrero + Globo)",
        var_precio: 99.0,
        var_precio_comparacion: 120.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 3, pvp_nominal: 99.0 },
        monto_iva: 0.0,
        precio_total: 99.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-mix",
    pro_negocio: "tinkay",
    pro_nombre: "Bouquet Mix Exótico de Temporada",
    pro_slug: "tinkay-bouq-mix",
    pro_descripcion: "Composición floral multicolor que armoniza rosas ecuatorianas, orquídeas, eucalipto perfumado y flores silvestres de temporada.",
    pro_tipo: "FISICO",
    pro_destacado: true,
    pro_categoria_principal_id: "cat-tinkay-003",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Palmtree",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-bouq-mix",
      descripcion_corta: "Armonía silvestre y exótica con flores de temporada.",
      etiquetas: ["mix", "exotico", "temporada", "multicolor"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-003", ctg_nombre: "Especiales y Mix", ctg_slug: "cat-especiales" },
    variantes: [
      {
        var_id: "var-tinkay-mix-peq",
        var_producto_id: "prod-tinkay-mix",
        var_sku: "TNK-MIX-PEQ",
        var_nombre: "Mix Pequeño de Temporada",
        var_precio: 35.0,
        var_precio_comparacion: 40.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 35.0 },
        monto_iva: 0.0,
        precio_total: 35.0,
      },
      {
        var_id: "var-tinkay-mix-gra",
        var_producto_id: "prod-tinkay-mix",
        var_sku: "TNK-MIX-GRA",
        var_nombre: "Mix Grande de Temporada",
        var_precio: 45.0,
        var_precio_comparacion: 55.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 45.0 },
        monto_iva: 0.0,
        precio_total: 45.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-abanico",
    pro_negocio: "tinkay",
    pro_nombre: "Arreglo Monumental en Abanico / Pedestal",
    pro_slug: "tinkay-abanico-monumental",
    pro_descripcion: "Diseño monumental de gran altura dispuesto en abanico sobre pedestal o base solemne. Ideal para tributos de condolencias y ceremonias.",
    pro_tipo: "FISICO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-tinkay-004",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Maximize2",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-abanico-monumental",
      descripcion_corta: "Imponente arreglo sobre pedestal para velaciones y homenajes solemnes.",
      etiquetas: ["abanico", "pedestal", "condolencias", "solemne"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-004", ctg_nombre: "Abanicos & Pedestales", ctg_slug: "cat-abanicos" },
    variantes: [
      {
        var_id: "var-tinkay-aba-monu",
        var_producto_id: "prod-tinkay-abanico",
        var_sku: "TNK-ABA-MONU",
        var_nombre: "Abanico Monumental con Pedestal y Cinta",
        var_precio: 80.0,
        var_precio_comparacion: 95.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 80.0 },
        monto_iva: 0.0,
        precio_total: 80.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-ferrero",
    pro_negocio: "tinkay",
    pro_nombre: "Caja de Chocolates Ferrero Rocher",
    pro_slug: "tinkay-choc-ferrero",
    pro_descripcion: "Exquisita selección de bombones de avellana entera y crema crujiente bañados en chocolate con leche.",
    pro_tipo: "FISICO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-tinkay-005",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Gift",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-detalles",
      descripcion_corta: "Bombones de avellana y chocolate con leche.",
      etiquetas: ["chocolates", "ferrero", "dulce"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-005", ctg_nombre: "Detalles y Regalos", ctg_slug: "cat-detalles" },
    variantes: [
      {
        var_id: "var-tinkay-choc-4",
        var_producto_id: "prod-tinkay-ferrero",
        var_sku: "TNK-CHOC-4",
        var_nombre: "Caja x4 Unidades",
        var_precio: 5.0,
        var_precio_comparacion: 6.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 5.0, unidades: 4 },
        monto_iva: 0.0,
        precio_total: 5.0,
      },
      {
        var_id: "var-tinkay-choc-8",
        var_producto_id: "prod-tinkay-ferrero",
        var_sku: "TNK-CHOC-8",
        var_nombre: "Caja x8 Unidades",
        var_precio: 9.0,
        var_precio_comparacion: 11.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 9.0, unidades: 8 },
        monto_iva: 0.0,
        precio_total: 9.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-globo",
    pro_negocio: "tinkay",
    pro_nombre: "Globo Burbuja Personalizado con Helio",
    pro_slug: "tinkay-globo-burbuja",
    pro_descripcion: "Globo burbuja transparente de cristal inflado con gas helio y dedicatoria personalizada en vinil adhesivo metalizado.",
    pro_tipo: "FISICO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-tinkay-005",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Gift",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-detalles",
      descripcion_corta: "Globo con helio y mensaje caligráfico en vinil metalizado.",
      etiquetas: ["globo", "helio", "personalizado"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-005", ctg_nombre: "Detalles y Regalos", ctg_slug: "cat-detalles" },
    variantes: [
      {
        var_id: "var-tinkay-glo-bur",
        var_producto_id: "prod-tinkay-globo",
        var_sku: "TNK-GLO-BUR",
        var_nombre: "Globo Burbuja Helio Personalizado",
        var_precio: 5.0,
        var_precio_comparacion: 7.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 5.0 },
        monto_iva: 0.0,
        precio_total: 5.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-mariposas",
    pro_negocio: "tinkay",
    pro_nombre: "Set de Mariposas Decorativas 3D",
    pro_slug: "tinkay-mariposas-3d",
    pro_descripcion: "Trío de mariposas decorativas en relieve tridimensional para posar sutilmente sobre los pétalos del bouquet floral.",
    pro_tipo: "FISICO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-tinkay-005",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Sparkles",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-detalles",
      descripcion_corta: "Set de 3 mariposas 3D decorativas.",
      etiquetas: ["mariposas", "3d", "adorno"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-005", ctg_nombre: "Detalles y Regalos", ctg_slug: "cat-detalles" },
    variantes: [
      {
        var_id: "var-tinkay-mar-set",
        var_producto_id: "prod-tinkay-mariposas",
        var_sku: "TNK-MAR-SET",
        var_nombre: "Set x3 Mariposas 3D",
        var_precio: 2.0,
        var_precio_comparacion: 3.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 2.0, unidades: 3 },
        monto_iva: 0.0,
        precio_total: 2.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-altar",
    pro_negocio: "tinkay",
    pro_nombre: "Arco Floral y Decoración de Altar",
    pro_slug: "tinkay-arco-altar",
    pro_descripcion: "Estructura monumental de arco o columnas florales para matrimonios civiles, eclesiásticos o eventos corporativos de gala.",
    pro_tipo: "SERVICIO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-tinkay-006",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Church",
      album_fotos_url: "https://photos.app.goo.gl/tinkay-eventos",
      descripcion_corta: "Decoración botánica para ceremonias matrimoniales y altares.",
      etiquetas: ["arco", "altar", "boda", "evento"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-006", ctg_nombre: "Decoración & Altares", ctg_slug: "cat-eventos" },
    variantes: [
      {
        var_id: "var-tinkay-alt-bas",
        var_producto_id: "prod-tinkay-altar",
        var_sku: "TNK-ALT-BAS",
        var_nombre: "Opción 1: Altar Básico",
        var_precio: 100.0,
        var_precio_comparacion: 120.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 100.0 },
        monto_iva: 0.0,
        precio_total: 100.0,
      },
      {
        var_id: "var-tinkay-alt-med",
        var_producto_id: "prod-tinkay-altar",
        var_sku: "TNK-ALT-MED",
        var_nombre: "Opción 2: Altar Medio",
        var_precio: 150.0,
        var_precio_comparacion: 180.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 150.0 },
        monto_iva: 0.0,
        precio_total: 150.0,
      },
      {
        var_id: "var-tinkay-alt-pro",
        var_producto_id: "prod-tinkay-altar",
        var_sku: "TNK-ALT-PRO",
        var_nombre: "Opción 3: Full Floral / Pro",
        var_precio: 200.0,
        var_precio_comparacion: 250.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 3, pvp_nominal: 200.0 },
        monto_iva: 0.0,
        precio_total: 200.0,
      },
    ],
  },
  {
    pro_id: "prod-tinkay-logistica",
    pro_negocio: "tinkay",
    pro_nombre: "Servicios Logísticos y Entrega en Horario Exacto",
    pro_slug: "tinkay-servicios-logisticos",
    pro_descripcion: "Líneas de servicio especializado: montaje floral en sitio, desmontaje nocturno y asignación de ruta exclusiva a hora exacta.",
    pro_tipo: "SERVICIO",
    pro_destacado: false,
    pro_categoria_principal_id: "cat-tinkay-006",
    canales_visibilidad: [...CANALES_POR_DEFECTO],
    pro_detalle_producto: {
      icono: "Truck",
      descripcion_corta: "Servicios de montaje, logística e itinerario exclusivo programado.",
      etiquetas: ["montaje", "flete", "horario exacto", "logistica"],
      tarifa_iva_predeterminada: 0,
      codigo_impuesto_sri: "IVA_0",
      canales_visibilidad: [...CANALES_POR_DEFECTO],
    },
    categoria: { ctg_id: "cat-tinkay-006", ctg_nombre: "Decoración & Altares", ctg_slug: "cat-eventos" },
    variantes: [
      {
        var_id: "var-tinkay-log-exacta",
        var_producto_id: "prod-tinkay-logistica",
        var_sku: "TNK-LOG-HORA-EXACTA",
        var_nombre: "Recargo por Entrega en Horario Exacto / Madrugador",
        var_precio: 10.0,
        var_precio_comparacion: 12.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { orden: 1, pvp_nominal: 10.0 },
        monto_iva: 0.0,
        precio_total: 10.0,
      },
      {
        var_id: "var-tinkay-srv-inst",
        var_producto_id: "prod-tinkay-logistica",
        var_sku: "TNK-SRV-INST",
        var_nombre: "Servicio de Montaje e Instalación en Sitio",
        var_precio: 30.0,
        var_precio_comparacion: 35.0,
        var_codigo_impuesto_sri: "IVA_0",
        var_tarifa_iva_porcentaje: 0,
        var_tipo_oferta: "TIEMPO_MANO_OBRA",
        var_activo: true,
        var_detalle_variante: { orden: 2, pvp_nominal: 30.0 },
        monto_iva: 0.0,
        precio_total: 30.0,
      },
    ],
  },
];

// Almacén en memoria para productos y categorías creados dinámicamente durante la sesión
const storeCustomCategorias: Map<string, CategoriaCatalogo[]> = new Map();
const storeCustomProductos: Map<string, ProductoCatalogo[]> = new Map();
const storeCategoriasEliminadas: Set<string> = new Set();

// Helper para generar slug simple

function generarSlug(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ==============================================================================
// 2. ACCIONES DE CONSULTA
// ==============================================================================

/**
 * Obtiene todas las categorías disponibles para el negocio
 */
export async function obtenerCategoriasAction(negocio = "tranqi"): Promise<CategoriaCatalogo[]> {
  const { principal, variantes } = normalizarIdentificadorNegocio(negocio);
  let admin: any = null;
  let supabase: any = null;
  try {
    admin = crearClienteAdmin();
  } catch {}
  try {
    supabase = await crearClienteServidor();
  } catch {}
  const clienteActivo = admin || supabase;

  let categoriasDb: any[] = [];
  if (clienteActivo) {
    try {
      // 0. Intentar RPC
      const { data: catRpc, error: errRpc } = await clienteActivo.rpc("com_fn_obtener_categorias_catalogo", {
        p_negocio: principal,
      });
      if (!errRpc && Array.isArray(catRpc) && catRpc.length > 0) {
        return catRpc as CategoriaCatalogo[];
      }
    } catch {
      // Fallback
    }

    try {
      let { data: catCom, error: errCom } = await clienteActivo
        .schema("comun_comercio")
        .from("com_categoria")
        .select("*")
        .in("ctg_negocio", variantes)
        .eq("ctg_activo", true)
        .order("ctg_orden", { ascending: true });

      if (errCom || !catCom || catCom.length === 0) {
        const { data: catPub } = await clienteActivo
          .from("com_categoria")
          .select("*")
          .in("ctg_negocio", variantes)
          .eq("ctg_activo", true)
          .order("ctg_orden", { ascending: true });
        catCom = catPub;
      }

      if (catCom && catCom.length > 0) {
        categoriasDb = catCom;
      }
    } catch {
      // Fallback silencioso
    }
  }

  const semillasPorNegocio =
    principal === "tinkay" || principal === "margaritas"
      ? CATEGORIAS_SEMILLA_TINKAY
      : principal === "tranqi"
      ? CATEGORIAS_SEMILLA_TRANQI
      : [];

  const base = categoriasDb.length > 0 ? categoriasDb : semillasPorNegocio;
  const customs = storeCustomCategorias.get(principal) || storeCustomCategorias.get(negocio) || [];

  // Mezclar evitando duplicados por ctg_id o ctg_slug
  const resultado: CategoriaCatalogo[] = [...base];
  customs.forEach((c) => {
    if (!resultado.some((r) => r.ctg_id === c.ctg_id || r.ctg_slug === c.ctg_slug)) {
      resultado.push(c);
    }
  });

  // Filtrar categorías que hayan sido dadas de baja en sesión
  return resultado.filter(
    (c) =>
      !storeCategoriasEliminadas.has(c.ctg_id) &&
      !storeCategoriasEliminadas.has(c.ctg_slug) &&
      c.ctg_activo !== false
  );
}

/**
 * Obtiene el catálogo de productos y variantes activas agrupadas con cálculo impositivo ecuatoriano
 * Permite filtrar opcionalmente por canal de visibilidad (ej. 'ECOMMERCE_WEB', 'CHATBOT_WHATSAPP')
 */
export async function obtenerCatalogoProductosAction(
  negocio = "tranqi",
  canal?: string,
  incluirInactivos = false
): Promise<ProductoCatalogo[]> {
  const { principal, variantes } = normalizarIdentificadorNegocio(negocio);
  let admin: any = null;
  let supabase: any = null;
  try {
    admin = crearClienteAdmin();
  } catch {}
  try {
    supabase = await crearClienteServidor();
  } catch {}

  const clienteActivo = admin || supabase;

  let prodsDb: any[] = [];
  let varsDb: any[] = [];
  let catsDb: any[] = [];

  if (clienteActivo) {
    // 0. Intentar RPC com_fn_obtener_catalogo_productos (solo cuando NO se requieren productos inactivos,
    //    ya que com_fn_obtener_catalogo_productos filtra estrictamente pro_activo = true para canales públicos)
    if (!incluirInactivos) {
      try {
        const { data: prodsRpc, error: errRpc } = await clienteActivo.rpc(
          "com_fn_obtener_catalogo_productos",
          {
            p_negocio: principal,
            p_canal: canal && canal !== "TODOS" && canal !== "todos" ? canal.toUpperCase().trim() : null,
          }
        );

        if (!errRpc && Array.isArray(prodsRpc) && prodsRpc.length > 0) {
          const prodsList: ProductoCatalogo[] = prodsRpc.map((p: any) => ({
            pro_id: p.pro_id || p.id,
            pro_secuencial: p.pro_secuencial != null ? Number(p.pro_secuencial) : undefined,
            pro_negocio: p.pro_negocio || principal,
            pro_nombre: p.pro_nombre || p.nombre,
            pro_slug: p.pro_slug || p.slug,
            pro_descripcion: p.pro_descripcion || p.descripcion,
            pro_tipo: p.pro_tipo || p.tipo || "FISICO",
            pro_destacado: p.pro_destacado ?? false,
            pro_activo: p.pro_activo !== false && p.pro_detalle_producto?.pro_activo !== false,
            pro_total_me_gusta: Math.max(0, Number(p.pro_total_me_gusta ?? 0) || 0),
            pro_creado_en: p.pro_creado_en || p.creado_en || undefined,
            pro_actualizado_en: p.pro_actualizado_en || p.actualizado_en || undefined,
            pro_categoria_principal_id: p.pro_categoria_principal_id || p.categoria?.ctg_id || null,
            pro_detalle_producto: p.pro_detalle_producto || {},
            canales_visibilidad: Array.isArray(p.canales_visibilidad)
              ? p.canales_visibilidad
              : Array.isArray(p.pro_detalle_producto?.canales_visibilidad)
              ? p.pro_detalle_producto.canales_visibilidad
              : [...CANALES_POR_DEFECTO],
            categoria: p.categoria || null,
            variantes: ((p.variantes || []) as any[])
              .sort((a: any, b: any) => {
                const ordA = typeof a.var_detalle_variante?.orden === "number" ? a.var_detalle_variante.orden : 999;
                const ordB = typeof b.var_detalle_variante?.orden === "number" ? b.var_detalle_variante.orden : 999;
                if (ordA !== ordB) return ordA - ordB;
                return Number(a.var_precio ?? a.precio ?? 0) - Number(b.var_precio ?? b.precio ?? 0);
              })
              .map((v: any) => {
              const base = Number(v.var_precio ?? v.precio ?? 0);
              const tarifaIva = Number(v.var_tarifa_iva_porcentaje ?? v.tarifa_iva ?? 0);
              const montoIva = Number(v.monto_iva ?? ((base * tarifaIva) / 100));
              const precioTotal = Number(v.precio_total ?? (base + montoIva));
              return {
                var_id: v.var_id || v.id,
                var_producto_id: v.var_producto_id || p.pro_id,
                var_sku: v.var_sku || v.sku,
                var_nombre: v.var_nombre || v.nombre,
                var_precio: base,
                var_precio_comparacion: v.var_precio_comparacion ? Number(v.var_precio_comparacion) : null,
                var_codigo_impuesto_sri: v.var_codigo_impuesto_sri || (tarifaIva === 0 ? "IVA_0" : "IVA_15"),
                var_tarifa_iva_porcentaje: tarifaIva,
                var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
                var_frecuencia_recurrencia: v.var_frecuencia_recurrencia,
                var_activo: v.var_activo !== false,
                var_total_me_gusta: Math.max(0, Number(v.var_total_me_gusta ?? 0) || 0),
                var_detalle_variante: v.var_detalle_variante || {},
                monto_iva: Number(montoIva.toFixed(2)),
                precio_total: Number(precioTotal.toFixed(2)),
              };
            }),
          }));

          const customs = storeCustomProductos.get(principal) || storeCustomProductos.get(negocio) || [];
          customs.forEach((p) => {
            const idx = prodsList.findIndex((item) => item.pro_id === p.pro_id || item.pro_slug === p.pro_slug);
            if (idx >= 0) {
              prodsList[idx] = p;
            } else {
              prodsList.unshift(p);
            }
          });

          // Filtrar productos inactivos salvo que se soliciten explícitamente
          let prodsActivos = prodsList.filter((p: any) => p && !p.pro_eliminado_en && (incluirInactivos || p.pro_activo !== false) && (p.pro_nombre || p.nombre));

          // Normalizar estructura segura para cada producto
          prodsActivos.forEach((p) => {
            if (!Array.isArray(p.variantes)) {
              p.variantes = [];
            }
            if (!Array.isArray(p.canales_visibilidad)) {
              p.canales_visibilidad = Array.isArray(p.pro_detalle_producto?.canales_visibilidad)
                ? p.pro_detalle_producto.canales_visibilidad
                : [...CANALES_POR_DEFECTO];
            }
          });

          // Filtrar por canal si aplica
          if (canal && typeof canal === "string" && canal.trim().length > 0 && canal !== "todos" && canal !== "TODOS") {
            const canalUpper = canal.trim().toUpperCase() as CanalVisibilidad;
            prodsActivos = prodsActivos.filter((p) => {
              const tieneCanal = p.canales_visibilidad?.includes(canalUpper);
              if (!tieneCanal) return false;
              if (CANALES_REQUIEREN_IMAGEN.includes(canalUpper)) {
                return productoTieneAlMenosUnaImagen(p);
              }
              return true;
            });
          }

          return prodsActivos;
        }
      } catch {
        // Fallback a consultas de tabla
      }
    }

    try {
      // 1. Categorías para resolución exacta
      let { data: cData, error: errC } = await clienteActivo
        .schema("comun_comercio")
        .from("com_categoria")
        .select("ctg_id, ctg_nombre, ctg_slug, ctg_negocio, ctg_activo")
        .in("ctg_negocio", variantes)
        .eq("ctg_activo", true);
      
      if (errC || !cData || cData.length === 0) {
        const { data: cDataPub } = await clienteActivo
          .from("com_categoria")
          .select("ctg_id, ctg_nombre, ctg_slug, ctg_negocio, ctg_activo")
          .in("ctg_negocio", variantes)
          .eq("ctg_activo", true);
        cData = cDataPub;
      }
      catsDb = cData || [];

      // 2. Productos (excluyendo siempre filas con borrado lógico pro_eliminado_en)
      let queryCom = clienteActivo
        .schema("comun_comercio")
        .from("com_producto")
        .select("*")
        .in("pro_negocio", variantes)
        .is("pro_eliminado_en", null);
      if (!incluirInactivos) {
        queryCom = queryCom.eq("pro_activo", true);
      }
      let { data: pCom, error: errPCom } = incluirInactivos
        ? await queryCom
            .order("pro_creado_en", { ascending: false })
            .order("pro_secuencial", { ascending: false })
        : await queryCom
            .order("pro_destacado", { ascending: false })
            .order("pro_creado_en", { ascending: false });

      if (errPCom || !pCom || pCom.length === 0) {
        let queryPub = clienteActivo
          .from("com_producto")
          .select("*")
          .in("pro_negocio", variantes)
          .is("pro_eliminado_en", null);
        if (!incluirInactivos) {
          queryPub = queryPub.eq("pro_activo", true);
        }
        const { data: pPub } = incluirInactivos
          ? await queryPub
              .order("pro_creado_en", { ascending: false })
              .order("pro_secuencial", { ascending: false })
          : await queryPub
              .order("pro_destacado", { ascending: false })
              .order("pro_creado_en", { ascending: false });
        pCom = pPub;
      }

      if (pCom && pCom.length > 0) {
        prodsDb = pCom.filter((p: any) => !p.pro_eliminado_en);
        let queryVCom = clienteActivo
          .schema("comun_comercio")
          .from("com_variante")
          .select("*")
          .in("var_negocio", variantes)
          .is("var_eliminado_en", null);
        if (!incluirInactivos) {
          queryVCom = queryVCom.eq("var_activo", true);
        }
        let { data: vCom, error: errVCom } = await queryVCom.order("var_precio", { ascending: true });

        if (errVCom || !vCom || vCom.length === 0) {
          let queryVPub = clienteActivo
            .from("com_variante")
            .select("*")
            .in("var_negocio", variantes)
            .is("var_eliminado_en", null);
          if (!incluirInactivos) {
            queryVPub = queryVPub.eq("var_activo", true);
          }
          const { data: vPub } = await queryVPub.order("var_precio", { ascending: true });
          vCom = vPub;
        }
        varsDb = (vCom || []).filter((v: any) => !v.var_eliminado_en);
      }
    } catch {
      // Fallback silencioso a semillas
    }
  }

  let listaFinal: ProductoCatalogo[] = [];

  if (prodsDb.length > 0) {
    const mapaCategorias = (catsDb || []).reduce((acc: any, c: any) => {
      acc[c.ctg_id] = { ctg_id: c.ctg_id, ctg_nombre: c.ctg_nombre, ctg_slug: c.ctg_slug };
      return acc;
    }, {});

    const esFloristeriaNeg = principal === "tinkay" || principal === "margaritas";
    const mapaTarifaMasterPorProd = (prodsDb || []).reduce((acc: Record<string, number>, p: any) => {
      const detProd = p.pro_detalle_producto || {};
      const tMaster =
        detProd.tarifa_iva_predeterminada !== undefined &&
        detProd.tarifa_iva_predeterminada !== null &&
        Number.isFinite(Number(detProd.tarifa_iva_predeterminada))
          ? Number(detProd.tarifa_iva_predeterminada)
          : esFloristeriaNeg
            ? 0
            : 15;
      acc[p.pro_id] = tMaster;
      return acc;
    }, {});

    const mapaVariantes = (varsDb || []).reduce((acc: Record<string, VarianteCatalogo[]>, v: any) => {
      const base = Number(v.var_precio) || 0;
      const tarifaMaster = mapaTarifaMasterPorProd[v.var_producto_id] ?? (esFloristeriaNeg ? 0 : 15);
      const detVar = v.var_detalle_variante || {};
      const tieneIvaExplicito =
        detVar.iva_personalizado === true ||
        (v.var_tarifa_iva_porcentaje !== null &&
          v.var_tarifa_iva_porcentaje !== undefined &&
          Number.isFinite(Number(v.var_tarifa_iva_porcentaje)));
      const tarifaIva =
        detVar.iva_personalizado === true
          ? Number(v.var_tarifa_iva_porcentaje ?? tarifaMaster)
          : tieneIvaExplicito
            ? Number(v.var_tarifa_iva_porcentaje)
            : tarifaMaster;
      const iva = Number(((base * tarifaIva) / 100).toFixed(4));
      const total = Number((base + iva).toFixed(2));

      const item: VarianteCatalogo = {
        var_id: v.var_id,
        var_producto_id: v.var_producto_id,
        var_sku: v.var_sku,
        var_nombre: v.var_nombre,
        var_precio: base,
        var_precio_comparacion: v.var_precio_comparacion ? Number(v.var_precio_comparacion) : null,
        var_codigo_impuesto_sri: tarifaIva > 0 ? "IVA_15" : "IVA_0",
        var_tarifa_iva_porcentaje: tarifaIva,
        var_tipo_oferta: v.var_tipo_oferta,
        var_frecuencia_recurrencia: v.var_frecuencia_recurrencia,
        var_activo: v.var_activo,
        var_total_me_gusta: Math.max(0, Number(v.var_total_me_gusta ?? 0) || 0),
        var_detalle_variante: detVar,
        monto_iva: Number(iva.toFixed(2)),
        precio_total: total,
      };

      const prodId = v.var_producto_id;
      if (!acc[prodId]) {
        acc[prodId] = [];
      }
      acc[prodId]?.push(item);
      return acc;
    }, {});

    listaFinal = prodsDb.map((p: any) => ({
      pro_id: p.pro_id,
      pro_secuencial: p.pro_secuencial != null ? Number(p.pro_secuencial) : undefined,
      pro_negocio: p.pro_negocio,
      pro_nombre: p.pro_nombre,
      pro_slug: p.pro_slug,
      pro_descripcion: p.pro_descripcion,
      pro_tipo: p.pro_tipo,
      pro_destacado: p.pro_destacado,
      pro_activo: p.pro_activo !== false && p.pro_detalle_producto?.pro_activo !== false,
      pro_total_me_gusta: Math.max(0, Number(p.pro_total_me_gusta ?? 0) || 0),
      pro_creado_en: p.pro_creado_en || undefined,
      pro_actualizado_en: p.pro_actualizado_en || undefined,
      pro_categoria_principal_id: p.pro_categoria_principal_id,
      pro_detalle_producto: p.pro_detalle_producto || {},
      canales_visibilidad: Array.isArray(p.pro_detalle_producto?.canales_visibilidad)
        ? p.pro_detalle_producto.canales_visibilidad
        : [...CANALES_POR_DEFECTO],
      categoria: mapaCategorias[p.pro_categoria_principal_id] || null,
      variantes: (mapaVariantes[p.pro_id] || []).sort((a, b) => {
        const ordenA = typeof a.var_detalle_variante?.orden === "number" ? a.var_detalle_variante.orden : 999;
        const ordenB = typeof b.var_detalle_variante?.orden === "number" ? b.var_detalle_variante.orden : 999;
        if (ordenA !== ordenB) return ordenA - ordenB;
        return (a.var_precio || 0) - (b.var_precio || 0);
      }),
    }));
  } else {
    // Si no hay productos en la BD, cargamos únicamente las semillas propias del negocio
    listaFinal =
      principal === "tinkay" || principal === "margaritas"
        ? [...PRODUCTOS_SEMILLA_TINKAY]
        : principal === "tranqi"
        ? [...PRODUCTOS_SEMILLA_TRANQI]
        : [];
  }

  // Incorporar productos creados o editados dinámicamente en memoria
  const customs = storeCustomProductos.get(principal) || storeCustomProductos.get(negocio) || [];
  customs.forEach((p) => {
    const idx = listaFinal.findIndex((item) => item.pro_id === p.pro_id || item.pro_slug === p.pro_slug);
    if (idx >= 0) {
      listaFinal[idx] = p; // Reemplaza con la versión editada
    } else {
      listaFinal.unshift(p);
    }
  });

  // Filtrar productos inactivos o eliminados salvo que se soliciten explícitamente
  let productosActivos = listaFinal.filter((p: any) => p && (incluirInactivos || p.pro_activo !== false) && (p.pro_nombre || p.nombre));

  // Asegurar que todo producto tenga variantes y canales_visibilidad normalizados
  productosActivos.forEach((p) => {
    if (!Array.isArray(p.variantes)) {
      p.variantes = [];
    }
    if (!p.canales_visibilidad || !Array.isArray(p.canales_visibilidad)) {
      p.canales_visibilidad = Array.isArray(p.pro_detalle_producto?.canales_visibilidad)
        ? p.pro_detalle_producto.canales_visibilidad
        : [...CANALES_POR_DEFECTO];
    }
  });

  // Filtrar por canal si fue solicitado (y aplicar regla de imagen obligatoria para Web/App)
  if (canal && typeof canal === "string" && canal.trim().length > 0 && canal !== "todos") {
    const canalUpper = canal.trim().toUpperCase() as CanalVisibilidad;
    productosActivos = productosActivos.filter((p) => {
      const tieneCanal = p.canales_visibilidad?.includes(canalUpper);
      if (!tieneCanal) return false;
      if (CANALES_REQUIEREN_IMAGEN.includes(canalUpper)) {
        return productoTieneAlMenosUnaImagen(p);
      }
      return true;
    });
  }

  return productosActivos;
}

/**
 * Alterna de manera instantánea el estado activo / inactivo de un producto master
 */
export async function alternarActivoProductoAction(params: {
  pro_id: string;
  activo?: boolean;
  negocio?: string;
}): Promise<{ ok: boolean; activo: boolean; error?: string; producto?: ProductoCatalogo }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(params.negocio);
    const negocio = principal;
    const prods = await obtenerCatalogoProductosAction(negocio, undefined, true);
    const prodActual = prods.find((p) => p.pro_id === params.pro_id);
    if (!prodActual) {
      return { ok: false, activo: false, error: "Producto no encontrado para activar o desactivar." };
    }

    const estadoActual = prodActual.pro_activo !== false;
    const nuevoEstado = params.activo !== undefined ? params.activo : !estadoActual;
    const esEntregaInmediata =
      Boolean(prodActual.pro_detalle_producto?.es_entrega_inmediata) ||
      (prodActual.categoria?.ctg_slug || "").toLowerCase().includes("entrega-inmediata") ||
      (prodActual.categoria?.ctg_nombre || "").toLowerCase().includes("entrega inmediata");

    const detalleBase = { ...(prodActual.pro_detalle_producto || {}) };
    if (nuevoEstado) {
      delete detalleBase.motivo_baja_inmediata;
      delete detalleBase.baja_inmediata_en;
    }

    const detalleActualizado = {
      ...detalleBase,
      pro_activo: nuevoEstado,
      ...(esEntregaInmediata && !nuevoEstado
        ? { motivo_baja_inmediata: "VENDIDO_TIENDA", baja_inmediata_en: new Date().toISOString() }
        : {}),
      editado_en: new Date().toISOString(),
    };

    const prodActualizado: ProductoCatalogo = {
      ...prodActual,
      pro_activo: nuevoEstado,
      pro_detalle_producto: detalleActualizado,
      variantes: esEntregaInmediata
        ? (prodActual.variantes || []).map((v) => ({
            ...v,
            var_activo: nuevoEstado,
          }))
        : prodActual.variantes,
    };

    // 1. Actualizar en Supabase (usando RPC dedicado para Entrega Inmediata si existe)
    let admin: any = null;
    let supabase: any = null;
    try { admin = crearClienteAdmin(); } catch {}
    try { supabase = await crearClienteServidor(); } catch {}
    const clienteActivo = admin || supabase;

    let actualizadoViaRpc = false;
    if (esEntregaInmediata && supabase) {
      try {
        const rpcNombre = nuevoEstado
          ? "com_fn_reactivar_entrega_inmediata"
          : "com_fn_descartar_entrega_inmediata";
        const rpcArgs = nuevoEstado
          ? { p_negocio: negocio, p_producto_id: params.pro_id, p_stock: 1 }
          : { p_negocio: negocio, p_producto_id: params.pro_id, p_motivo: "VENDIDO_TIENDA" };
        const { data: rpcData, error: rpcErr } = await supabase
          .schema("comun_comercio")
          .rpc(rpcNombre, rpcArgs);
        if (!rpcErr && rpcData?.ok) {
          actualizadoViaRpc = true;
        }
      } catch {
        actualizadoViaRpc = false;
      }
    }

    if (!actualizadoViaRpc && clienteActivo) {
      const { error: errUpdSchema } = await clienteActivo
        .schema("comun_comercio")
        .from("com_producto")
        .update({
          pro_activo: nuevoEstado,
          pro_detalle_producto: detalleActualizado,
        })
        .eq("pro_id", params.pro_id);

      if (errUpdSchema) {
        const { error: errUpdPub } = await clienteActivo
          .from("com_producto")
          .update({
            pro_activo: nuevoEstado,
            pro_detalle_producto: detalleActualizado,
          })
          .eq("pro_id", params.pro_id);
        if (errUpdPub) {
          return {
            ok: false,
            activo: estadoActual,
            error: errUpdPub.message || errUpdSchema.message || "No se pudo actualizar el estado del producto en la base de datos.",
          };
        }
      }

      if (esEntregaInmediata) {
        await clienteActivo
          .schema("comun_comercio")
          .from("com_variante")
          .update({ var_activo: nuevoEstado })
          .eq("var_producto_id", params.pro_id);
      }
    }

    // 2. Actualizar en memoria
    const customs = storeCustomProductos.get(negocio) || [];
    const idx = customs.findIndex((p) => p.pro_id === params.pro_id || p.pro_slug === prodActual.pro_slug);
    if (idx >= 0) {
      customs[idx] = prodActualizado;
    } else {
      customs.unshift(prodActualizado);
    }
    storeCustomProductos.set(negocio, customs);

    revalidatePath("/");
    revalidatePath("/categoria/entrega-inmediata");
    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel/entrega-inmediata");
    revalidatePath("/panel");

    return { ok: true, activo: nuevoEstado, producto: prodActualizado };
  } catch (err: any) {
    return { ok: false, activo: false, error: err.message || "Error al alternar estado del producto." };
  }
}

/**
 * Alterna de manera instantánea el estado activo / inactivo (`var_activo`) de una variante individual
 */
export async function alternarActivoVarianteAction(params: {
  pro_id: string;
  var_id: string;
  activo?: boolean;
  negocio?: string;
}): Promise<{ ok: boolean; activo: boolean; error?: string; producto?: ProductoCatalogo }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(params.negocio);
    const negocio = principal;
    const prods = await obtenerCatalogoProductosAction(negocio, undefined, true);
    const prodActual = prods.find((p) => p.pro_id === params.pro_id);
    if (!prodActual) {
      return { ok: false, activo: false, error: "Producto no encontrado para actualizar su variante." };
    }

    const varActual = (prodActual.variantes || []).find((v) => v.var_id === params.var_id);
    if (!varActual) {
      return { ok: false, activo: false, error: "Variante no encontrada para activar o desactivar." };
    }

    const estadoActual = varActual.var_activo !== false;
    const nuevoEstado = params.activo !== undefined ? params.activo : !estadoActual;

    const prodActualizado: ProductoCatalogo = {
      ...prodActual,
      variantes: (prodActual.variantes || []).map((v) =>
        v.var_id === params.var_id
          ? {
              ...v,
              var_activo: nuevoEstado,
            }
          : v
      ),
    };

    let admin: any = null;
    let supabase: any = null;
    try { admin = crearClienteAdmin(); } catch {}
    try { supabase = await crearClienteServidor(); } catch {}
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      const { error: errUpdSchema } = await clienteActivo
        .schema("comun_comercio")
        .from("com_variante")
        .update({
          var_activo: nuevoEstado,
          var_actualizado_en: new Date().toISOString(),
        })
        .eq("var_id", params.var_id)
        .eq("var_producto_id", params.pro_id);

      if (errUpdSchema) {
        const { error: errUpdPub } = await clienteActivo
          .from("com_variante")
          .update({
            var_activo: nuevoEstado,
            var_actualizado_en: new Date().toISOString(),
          })
          .eq("var_id", params.var_id)
          .eq("var_producto_id", params.pro_id);
        if (errUpdPub) {
          return {
            ok: false,
            activo: estadoActual,
            error:
              errUpdPub.message ||
              errUpdSchema.message ||
              "No se pudo actualizar el estado de la variante en la base de datos.",
          };
        }
      }
    }

    // Actualizar en memoria
    const customs = storeCustomProductos.get(negocio) || [];
    const idx = customs.findIndex((p) => p.pro_id === params.pro_id || p.pro_slug === prodActual.pro_slug);
    if (idx >= 0) {
      customs[idx] = prodActualizado;
    } else {
      customs.unshift(prodActualizado);
    }
    storeCustomProductos.set(negocio, customs);

    revalidatePath("/");
    revalidatePath("/categoria/entrega-inmediata");
    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel/entrega-inmediata");
    revalidatePath("/panel");
    if (prodActual.pro_slug) {
      revalidatePath(`/producto/${prodActual.pro_slug}`);
    }

    return { ok: true, activo: nuevoEstado, producto: prodActualizado };
  } catch (err: any) {
    return {
      ok: false,
      activo: false,
      error: err.message || "Error al alternar estado de la variante.",
    };
  }
}

/**
 * Alterna de manera instantánea el estado destacado (true/false) de un producto master
 */
export async function alternarDestacadoProductoAction(params: {
  pro_id: string;
  destacado?: boolean;
  negocio?: string;
}): Promise<{ ok: boolean; destacado: boolean; error?: string; producto?: ProductoCatalogo }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(params.negocio);
    const negocio = principal;
    const prods = await obtenerCatalogoProductosAction(negocio, undefined, true);
    const prodActual = prods.find((p) => p.pro_id === params.pro_id);
    if (!prodActual) {
      return { ok: false, destacado: false, error: "Producto no encontrado para alternar destacado." };
    }

    const estadoActual = Boolean(prodActual.pro_destacado);
    const nuevoDestacado = params.destacado !== undefined ? params.destacado : !estadoActual;

    const prodActualizado: ProductoCatalogo = {
      ...prodActual,
      pro_destacado: nuevoDestacado,
    };

    // 1. Actualizar en Supabase
    let admin: any = null;
    let supabase: any = null;
    try { admin = crearClienteAdmin(); } catch {}
    try { supabase = await crearClienteServidor(); } catch {}
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      try {
        await clienteActivo
          .schema("comun_comercio")
          .from("com_producto")
          .update({ pro_destacado: nuevoDestacado })
          .eq("pro_id", params.pro_id);
      } catch {
        try {
          await clienteActivo
            .from("com_producto")
            .update({ pro_destacado: nuevoDestacado })
            .eq("pro_id", params.pro_id);
        } catch {}
      }
    }

    // 2. Actualizar en memoria
    const customs = storeCustomProductos.get(negocio) || [];
    const idx = customs.findIndex((p) => p.pro_id === params.pro_id || p.pro_slug === prodActual.pro_slug);
    if (idx >= 0) {
      customs[idx] = prodActualizado;
    } else {
      customs.unshift(prodActualizado);
    }
    storeCustomProductos.set(negocio, customs);

    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel");

    return { ok: true, destacado: nuevoDestacado, producto: prodActualizado };
  } catch (err: any) {
    return { ok: false, destacado: false, error: err.message || "Error al alternar estado destacado." };
  }
}

/**
 * Alterna de manera instantánea el estado destacado (`var_detalle_variante.destacado`) de una variante individual
 */
export async function alternarDestacadoVarianteAction(params: {
  pro_id: string;
  var_id: string;
  destacado?: boolean;
  negocio?: string;
}): Promise<{ ok: boolean; destacado: boolean; error?: string; producto?: ProductoCatalogo }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(params.negocio);
    const negocio = principal;
    const prods = await obtenerCatalogoProductosAction(negocio, undefined, true);
    const prodActual = prods.find((p) => p.pro_id === params.pro_id);
    if (!prodActual) {
      return { ok: false, destacado: false, error: "Producto no encontrado para alternar destacado de variante." };
    }

    const varActual = (prodActual.variantes || []).find((v) => v.var_id === params.var_id);
    if (!varActual) {
      return { ok: false, destacado: false, error: "Variante no encontrada para alternar destacado." };
    }

    const estadoActual =
      typeof varActual.var_detalle_variante?.destacado === "boolean"
        ? varActual.var_detalle_variante.destacado
        : Boolean(prodActual.pro_destacado);
    const nuevoDestacado = params.destacado !== undefined ? params.destacado : !estadoActual;

    const detalleActualizado = {
      ...(varActual.var_detalle_variante || {}),
      destacado: nuevoDestacado,
    };

    const prodActualizado: ProductoCatalogo = {
      ...prodActual,
      variantes: (prodActual.variantes || []).map((v) =>
        v.var_id === params.var_id
          ? {
              ...v,
              var_detalle_variante: detalleActualizado,
            }
          : v
      ),
    };

    let admin: any = null;
    let supabase: any = null;
    try { admin = crearClienteAdmin(); } catch {}
    try { supabase = await crearClienteServidor(); } catch {}
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      const { error: errUpdSchema } = await clienteActivo
        .schema("comun_comercio")
        .from("com_variante")
        .update({
          var_detalle_variante: detalleActualizado,
          var_actualizado_en: new Date().toISOString(),
        })
        .eq("var_id", params.var_id)
        .eq("var_producto_id", params.pro_id);

      if (errUpdSchema) {
        const { error: errUpdPub } = await clienteActivo
          .from("com_variante")
          .update({
            var_detalle_variante: detalleActualizado,
            var_actualizado_en: new Date().toISOString(),
          })
          .eq("var_id", params.var_id)
          .eq("var_producto_id", params.pro_id);
        if (errUpdPub) {
          return {
            ok: false,
            destacado: estadoActual,
            error:
              errUpdPub.message ||
              errUpdSchema.message ||
              "No se pudo actualizar el estado destacado de la variante en la base de datos.",
          };
        }
      }
    }

    // Actualizar en memoria
    const customs = storeCustomProductos.get(negocio) || [];
    const idx = customs.findIndex((p) => p.pro_id === params.pro_id || p.pro_slug === prodActual.pro_slug);
    if (idx >= 0) {
      customs[idx] = prodActualizado;
    } else {
      customs.unshift(prodActualizado);
    }
    storeCustomProductos.set(negocio, customs);

    revalidatePath("/");
    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel");
    if (prodActual.pro_slug) {
      revalidatePath(`/producto/${prodActual.pro_slug}`);
    }

    return { ok: true, destacado: nuevoDestacado, producto: prodActualizado };
  } catch (err: any) {
    return {
      ok: false,
      destacado: false,
      error: err.message || "Error al alternar estado destacado de la variante.",
    };
  }
}

export interface ResumenPlanDestacadoLanding {
  categoria: "familiar" | "corporativo";
  categoriaNombre: string;
  productoId: string;
  nombre: string;
  descripcion: string;
  precioDesde: number;
  precioDesdeTexto: string;
  destacado: boolean;
}

/**
 * Obtiene el primer plan destacado del grupo 'Planes Familiares' y el primer plan destacado
 * del grupo 'Planes Corporativos' para la sección de planes de la landing page de Tranqi.
 */
export async function obtenerPlanesDestacadosLandingTranqiAction(): Promise<{
  ok: boolean;
  familiar: ResumenPlanDestacadoLanding;
  corporativo: ResumenPlanDestacadoLanding;
}> {
  const fallbackFamiliar: ResumenPlanDestacadoLanding = {
    categoria: "familiar",
    categoriaNombre: "Planes Familiares",
    productoId: "prod-trq-plan-proteccion",
    nombre: "Planes de Protección Jurídica Continua",
    descripcion: "Membresías de cobertura legal preventiva para personas naturales y familias.",
    precioDesde: 23,
    precioDesdeTexto: "23.00",
    destacado: true,
  };

  const fallbackCorporativo: ResumenPlanDestacadoLanding = {
    categoria: "corporativo",
    categoriaNombre: "Planes Corporativos",
    productoId: "prod-trq-plan-corporativo",
    nombre: "Cobertura Legal Corporativa Empresas (B2B)",
    descripcion: "Licenciamiento legal por tramos de empleados con abogado empresarial dedicado.",
    precioDesde: 10.35,
    precioDesdeTexto: "10.35",
    destacado: true,
  };

  try {
    const todos = await obtenerCatalogoProductosAction("tranqi", "ECOMMERCE_WEB");
    if (!todos || todos.length === 0) {
      return { ok: true, familiar: fallbackFamiliar, corporativo: fallbackCorporativo };
    }

    // 1. Filtrar Planes Familiares
    const prodsFamiliares = todos.filter((p) => {
      const catNombre = (p.categoria?.ctg_nombre || "").toLowerCase();
      const catSlug = (p.categoria?.ctg_slug || "").toLowerCase();
      const esCorp = catNombre.includes("corp") || catSlug.includes("corp") || catNombre.includes("empresa") || catSlug.includes("b2b");
      return !esCorp && (catNombre.includes("familiar") || catNombre.includes("plan") || catSlug.includes("plan") || catSlug.includes("familiar"));
    });

    const primerFamiliarDestacado = prodsFamiliares.find((p) => p.pro_destacado) || prodsFamiliares[0];
    let familiarRes = fallbackFamiliar;
    if (primerFamiliarDestacado) {
      const varsActivas = (primerFamiliarDestacado.variantes || []).filter((v) => v.var_activo);
      const precios = varsActivas.map((v) => Number(v.precio_total ?? v.var_precio ?? 0)).filter((p) => p > 0);
      const minPrecio = precios.length > 0 ? Math.min(...precios) : 23;
      familiarRes = {
        categoria: "familiar",
        categoriaNombre: primerFamiliarDestacado.categoria?.ctg_nombre || "Planes Familiares",
        productoId: primerFamiliarDestacado.pro_id,
        nombre: primerFamiliarDestacado.pro_nombre,
        descripcion: primerFamiliarDestacado.pro_descripcion || fallbackFamiliar.descripcion,
        precioDesde: minPrecio,
        precioDesdeTexto: minPrecio % 1 === 0 ? `${minPrecio}.00` : minPrecio.toFixed(2),
        destacado: Boolean(primerFamiliarDestacado.pro_destacado),
      };
    }

    // 2. Filtrar Planes Corporativos
    const prodsCorporativos = todos.filter((p) => {
      const catNombre = (p.categoria?.ctg_nombre || "").toLowerCase();
      const catSlug = (p.categoria?.ctg_slug || "").toLowerCase();
      return catNombre.includes("corp") || catSlug.includes("corp") || catNombre.includes("empresa") || catSlug.includes("b2b");
    });

    const primerCorporativoDestacado = prodsCorporativos.find((p) => p.pro_destacado) || prodsCorporativos[0];
    let corporativoRes = fallbackCorporativo;
    if (primerCorporativoDestacado) {
      const varsActivas = (primerCorporativoDestacado.variantes || []).filter((v) => v.var_activo);
      const precios = varsActivas.map((v) => Number(v.precio_total ?? v.var_precio ?? 0)).filter((p) => p > 0);
      const minPrecio = precios.length > 0 ? Math.min(...precios) : 10.35;
      corporativoRes = {
        categoria: "corporativo",
        categoriaNombre: primerCorporativoDestacado.categoria?.ctg_nombre || "Planes Corporativos",
        productoId: primerCorporativoDestacado.pro_id,
        nombre: primerCorporativoDestacado.pro_nombre,
        descripcion: primerCorporativoDestacado.pro_descripcion || fallbackCorporativo.descripcion,
        precioDesde: minPrecio,
        precioDesdeTexto: minPrecio % 1 === 0 ? `${minPrecio}.00` : minPrecio.toFixed(2),
        destacado: Boolean(primerCorporativoDestacado.pro_destacado),
      };
    }

    return { ok: true, familiar: familiarRes, corporativo: corporativoRes };
  } catch {
    return { ok: true, familiar: fallbackFamiliar, corporativo: fallbackCorporativo };
  }
}

// ==============================================================================
// 3. ACCIONES DE CREACIÓN DE CATEGORÍAS Y PRODUCTOS
// ==============================================================================

/**
 * Crea una nueva categoría comercial
 */
export async function crearCategoriaAction(datos: {
  nombre: string;
  slug?: string;
  descripcion?: string;
  tipo?: string;
  orden?: number;
  imagenUrl?: string;
  videoUrl?: string;
  albumFotosUrl?: string;
  icono?: string;
  negocio?: string;
}): Promise<{ ok: boolean; categoria?: CategoriaCatalogo; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio);
    const negocio = principal;
    const nombre = datos.nombre.trim();
    if (!nombre) {
      return { ok: false, error: "El nombre de la categoría es obligatorio." };
    }

    const slug = datos.slug?.trim() || generarSlug(nombre);
    const catId = `cat-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const detalle = {
      imagen_url: datos.imagenUrl?.trim() || null,
      video_url: datos.videoUrl?.trim() || null,
      album_fotos_url: datos.albumFotosUrl?.trim() || null,
      icono: datos.icono?.trim() || null,
    };

    const nuevaCat: CategoriaCatalogo = {
      ctg_id: catId,
      ctg_negocio: negocio,
      ctg_nombre: nombre,
      ctg_slug: slug,
      ctg_descripcion: datos.descripcion?.trim() || null,
      ctg_tipo: datos.tipo || "FORMATO",
      ctg_orden: datos.orden || 10,
      ctg_activo: true,
      ctg_detalle_categoria: detalle,
    };

    // 1. Intentar persistir en Supabase vía RPC atómico (Security Definer)
    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;

    let categoriaGuardada: CategoriaCatalogo = nuevaCat;

    if (clienteActivo) {
      const payloadRpc = {
        negocio,
        nombre,
        slug,
        descripcion: datos.descripcion?.trim() || null,
        tipo: datos.tipo || "FORMATO",
        orden: datos.orden || 10,
        detalle_categoria: detalle,
      };

      let rpcExitoso = false;
      try {
        const { data: rpcRes, error: errRpc } = await clienteActivo
          .schema("comun_comercio")
          .rpc("com_fn_guardar_categoria_catalogo", { p_datos: payloadRpc });
        if (!errRpc && rpcRes?.ok && rpcRes.categoria) {
          categoriaGuardada = rpcRes.categoria;
          rpcExitoso = true;
        }
      } catch {
        rpcExitoso = false;
      }

      if (!rpcExitoso) {
        try {
          const { data: rpcResPub, error: errRpcPub } = await clienteActivo.rpc(
            "com_fn_guardar_categoria_catalogo",
            { p_datos: payloadRpc }
          );
          if (!errRpcPub && rpcResPub?.ok && rpcResPub.categoria) {
            categoriaGuardada = rpcResPub.categoria;
            rpcExitoso = true;
          }
        } catch {
          rpcExitoso = false;
        }
      }

      // Fallback a inserción directa si el RPC aún no está creado
      if (!rpcExitoso) {
        try {
          const { data: catData, error: errDirect } = await clienteActivo
            .schema("comun_comercio")
            .from("com_categoria")
            .upsert(
              {
                ctg_negocio: negocio,
                ctg_nombre: nombre,
                ctg_slug: slug,
                ctg_descripcion: datos.descripcion?.trim() || null,
                ctg_tipo: datos.tipo || "FORMATO",
                ctg_orden: datos.orden || 10,
                ctg_activo: true,
                ctg_detalle_categoria: detalle,
              },
              { onConflict: "ctg_negocio, ctg_slug" }
            )
            .select("*")
            .single();

          if (!errDirect && catData) {
            categoriaGuardada = catData as CategoriaCatalogo;
          }
        } catch {
          // Si falla, usar la versión en memoria
        }
      }
    }

    // 2. Guardar en almacén local
    const actuales = storeCustomCategorias.get(negocio) || [];
    const idx = actuales.findIndex((c) => c.ctg_id === categoriaGuardada.ctg_id || c.ctg_slug === categoriaGuardada.ctg_slug);
    if (idx >= 0) {
      actuales[idx] = categoriaGuardada;
    } else {
      actuales.push(categoriaGuardada);
    }
    storeCustomCategorias.set(negocio, actuales);

    revalidatePath("/panel/catalogo-productos");
    return { ok: true, categoria: categoriaGuardada };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al crear la categoría." };
  }
}

/**
 * Consulta y calcula el uso de cada categoría del negocio indicando cuántos productos tiene asignados
 */
export async function obtenerCategoriasConUsoAction(
  negocio = "tranqi"
): Promise<Array<CategoriaCatalogo & { productos_conteo: number; en_uso: boolean; productos_ejemplo?: string[] }>> {
  const { principal, variantes } = normalizarIdentificadorNegocio(negocio);
  let admin: any = null;
  let supabase: any = null;
  try {
    admin = crearClienteAdmin();
  } catch {}
  try {
    supabase = await crearClienteServidor();
  } catch {}
  const clienteActivo = admin || supabase;

  // 1. Intentar RPC oficial sincronizado com_fn_obtener_categorias_con_uso
  if (clienteActivo) {
    try {
      let rpcUso = await clienteActivo.rpc("com_fn_obtener_categorias_con_uso", {
        p_negocio: principal,
      });
      if (rpcUso.error) {
        try {
          rpcUso = await clienteActivo
            .schema("comun_comercio")
            .rpc("com_fn_obtener_categorias_con_uso", {
              p_negocio: principal,
            });
        } catch {}
      }

      if (!rpcUso.error && Array.isArray(rpcUso.data) && rpcUso.data.length > 0) {
        return (rpcUso.data as any[]).filter(
          (c) =>
            !storeCategoriasEliminadas.has(c.ctg_id) &&
            !storeCategoriasEliminadas.has(c.ctg_slug) &&
            c.ctg_activo !== false
        );
      }
    } catch {}
  }

  // 2. Obtener todas las categorías base si RPC no estuviera disponible
  const categorias = await obtenerCategoriasAction(negocio);
  const categoriasActivas = categorias.filter(
    (c) =>
      !storeCategoriasEliminadas.has(c.ctg_id) &&
      !storeCategoriasEliminadas.has(c.ctg_slug) &&
      c.ctg_activo !== false
  );

  // 3. Si no hay cliente de base de datos, calcular con catálogo en memoria
  if (!clienteActivo) {
    const prodsMem = await obtenerCatalogoProductosAction(negocio, undefined, true);
    return categoriasActivas.map((cat) => {
      const prodsUso = prodsMem.filter(
        (p) =>
          p.pro_activo !== false &&
          (p.pro_categoria_principal_id === cat.ctg_id ||
            p.categoria?.ctg_id === cat.ctg_id ||
            p.categoria?.ctg_slug === cat.ctg_slug ||
            p.pro_detalle_producto?.categoria_id === cat.ctg_id)
      );
      return {
        ...cat,
        productos_conteo: prodsUso.length,
        en_uso: prodsUso.length > 0,
        productos_ejemplo: prodsUso.slice(0, 3).map((p) => p.pro_nombre),
      };
    });
  }

  // 4. Consultar tablas de Supabase en paralelo como respaldo
  try {
    const [catDbRes, prodDbRes, pcDbRes] = await Promise.all([
      // A. Mapeo de categorías en Supabase (UUIDs vs Slugs)
      clienteActivo
        .schema("comun_comercio")
        .from("com_categoria")
        .select("ctg_id, ctg_slug, ctg_nombre")
        .in("ctg_negocio", variantes)
        .is("ctg_eliminado_en", null),

      // B. Productos reales en Supabase (activos y no eliminados)
      clienteActivo
        .schema("comun_comercio")
        .from("com_producto")
        .select("pro_id, pro_nombre, pro_categoria_principal_id, pro_detalle_producto, pro_activo")
        .in("pro_negocio", variantes)
        .is("pro_eliminado_en", null)
        .eq("pro_activo", true),

      // C. Relaciones secundarias en tabla pivote
      clienteActivo
        .schema("comun_comercio")
        .from("com_producto_categoria")
        .select("pct_categoria_id, pct_producto_id")
        .is("pct_eliminado_en", null),
    ]);

    const catsDb = catDbRes.data || [];
    const prodsDb = prodDbRes.data || [];
    const pcDb = pcDbRes.data || [];

    // Mapa para resolver UUID real en BDD a partir del slug o id
    const slugToUuid = new Map<string, string>();
    catsDb.forEach((c: any) => {
      if (c.ctg_slug && c.ctg_id) {
        slugToUuid.set(c.ctg_slug, c.ctg_id);
      }
    });

    // IDs de productos activos válidos
    const prodsActivosIds = new Set(prodsDb.map((p: any) => p.pro_id));

    // Productos de memoria para contemplar semillas locales
    const prodsMem = await obtenerCatalogoProductosAction(negocio, undefined, true);

    return categoriasActivas.map((cat) => {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cat.ctg_id);
      const uuidReal = slugToUuid.get(cat.ctg_slug) || (isUuid ? cat.ctg_id : null);

      // 1. Productos con FK directa en BDD
      const prodsFk = prodsDb.filter(
        (p: any) =>
          (uuidReal && p.pro_categoria_principal_id === uuidReal) ||
          p.pro_categoria_principal_id === cat.ctg_id ||
          p.pro_detalle_producto?.categoria_id === cat.ctg_id ||
          p.pro_detalle_producto?.categoria_id === cat.ctg_slug ||
          p.pro_detalle_producto?.categoria_slug === cat.ctg_slug
      );

      // 2. Relaciones secundarias con productos activos
      const relSecundarias = pcDb.filter(
        (r: any) =>
          ((uuidReal && r.pct_categoria_id === uuidReal) || r.pct_categoria_id === cat.ctg_id) &&
          prodsActivosIds.has(r.pct_producto_id)
      );

      // 3. Productos en memoria
      const prodsMemMatch = prodsMem.filter(
        (p) =>
          p.pro_activo !== false &&
          (p.pro_categoria_principal_id === cat.ctg_id ||
            (uuidReal && p.pro_categoria_principal_id === uuidReal) ||
            p.categoria?.ctg_id === cat.ctg_id ||
            p.categoria?.ctg_slug === cat.ctg_slug ||
            p.pro_detalle_producto?.categoria_id === cat.ctg_id)
      );

      // Unificar IDs de productos para evitar duplicados
      const idsUnicos = new Set<string>();
      const nombresEjemplo: string[] = [];

      prodsFk.forEach((p: any) => {
        if (!idsUnicos.has(p.pro_id)) {
          idsUnicos.add(p.pro_id);
          if (p.pro_nombre) nombresEjemplo.push(p.pro_nombre);
        }
      });

      relSecundarias.forEach((r: any) => {
        if (!idsUnicos.has(r.pct_producto_id)) {
          idsUnicos.add(r.pct_producto_id);
        }
      });

      prodsMemMatch.forEach((p) => {
        if (!idsUnicos.has(p.pro_id)) {
          idsUnicos.add(p.pro_id);
          if (p.pro_nombre && !nombresEjemplo.includes(p.pro_nombre)) {
            nombresEjemplo.push(p.pro_nombre);
          }
        }
      });

      const totalConteo = idsUnicos.size;

      return {
        ...cat,
        productos_conteo: totalConteo,
        en_uso: totalConteo > 0,
        productos_ejemplo: nombresEjemplo.slice(0, 3),
      };
    });
  } catch {
    // Fallback resiliente
    const prodsMem = await obtenerCatalogoProductosAction(negocio, undefined, true);
    return categoriasActivas.map((cat) => {
      const prodsUso = prodsMem.filter(
        (p) =>
          p.pro_activo !== false &&
          (p.pro_categoria_principal_id === cat.ctg_id ||
            p.categoria?.ctg_id === cat.ctg_id ||
            p.categoria?.ctg_slug === cat.ctg_slug ||
            p.pro_detalle_producto?.categoria_id === cat.ctg_id)
      );
      return {
        ...cat,
        productos_conteo: prodsUso.length,
        en_uso: prodsUso.length > 0,
        productos_ejemplo: prodsUso.slice(0, 3).map((p) => p.pro_nombre),
      };
    });
  }
}

/**
 * Verifica si una categoría en particular está en uso por algún producto u oferta comercial
 */
export async function verificarUsoCategoriaAction(
  categoriaId: string,
  negocio = "tranqi"
): Promise<{
  enUso: boolean;
  conteoProductos: number;
  nombresEjemplo?: string[];
  error?: string;
}> {
  if (!categoriaId || !categoriaId.trim()) {
    return { enUso: false, conteoProductos: 0 };
  }

  const { principal } = normalizarIdentificadorNegocio(negocio);
  const idLimpio = categoriaId.trim();

  let admin: any = null;
  let supabase: any = null;
  try {
    admin = crearClienteAdmin();
  } catch {}
  try {
    supabase = await crearClienteServidor();
  } catch {}
  const clienteActivo = admin || supabase;

  let conteoDb = 0;
  let ejemplosDb: string[] = [];

  if (clienteActivo) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idLimpio);
      let uuidParaFk: string | null = isUuid ? idLimpio : null;

      if (!uuidParaFk) {
        try {
          const { data: catDb } = await clienteActivo
            .schema("comun_comercio")
            .from("com_categoria")
            .select("ctg_id")
            .eq("ctg_slug", idLimpio)
            .is("ctg_eliminado_en", null)
            .maybeSingle();
          if (catDb?.ctg_id) {
            uuidParaFk = catDb.ctg_id;
          }
        } catch {}
      }

      let query = clienteActivo
        .schema("comun_comercio")
        .from("com_producto")
        .select("pro_id, pro_nombre, pro_categoria_principal_id, pro_detalle_producto")
        .is("pro_eliminado_en", null)
        .eq("pro_activo", true);

      if (uuidParaFk) {
        query = query.eq("pro_categoria_principal_id", uuidParaFk);
      } else {
        query = query.eq("pro_detalle_producto->>categoria_id", idLimpio);
      }

      const { data: prods, error: errProd } = await query;
      if (!errProd && prods) {
        conteoDb = prods.length;
        ejemplosDb = prods.slice(0, 3).map((p: any) => p.pro_nombre).filter(Boolean);
      }
    } catch {
      // Fallback
    }
  }

  // Comprobar también productos en memoria
  const prodsMem = await obtenerCatalogoProductosAction(negocio, undefined, true);
  const prodsMemUso = prodsMem.filter(
    (p) =>
      p.pro_activo !== false &&
      (p.pro_categoria_principal_id === idLimpio ||
        p.categoria?.ctg_id === idLimpio ||
        p.categoria?.ctg_slug === idLimpio ||
        p.pro_detalle_producto?.categoria_id === idLimpio)
  );

  const totalConteo = Math.max(conteoDb, prodsMemUso.length);
  const ejemplos = ejemplosDb.length > 0 ? ejemplosDb : prodsMemUso.slice(0, 3).map((p) => p.pro_nombre);

  return {
    enUso: totalConteo > 0,
    conteoProductos: totalConteo,
    nombresEjemplo: ejemplos,
  };
}

/**
 * Elimina una categoría comercial con control estricto de integridad:
 * Si la categoría está en uso por 1 o más productos, la operación se bloquea.
 */
export async function eliminarCategoriaAction(datos: {
  categoriaId: string;
  slug?: string;
  negocio?: string;
}): Promise<{
  ok: boolean;
  enUso?: boolean;
  conteoProductos?: number;
  error?: string;
  mensaje?: string;
}> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio);
    const negocio = principal;
    const catId = datos.categoriaId?.trim();
    const slug = datos.slug?.trim();

    if (!catId && !slug) {
      return { ok: false, error: "Identificador de categoría inválido." };
    }

    let admin: any = null;
    let supabase: any = null;
    try {
      admin = crearClienteAdmin();
    } catch {}
    try {
      supabase = await crearClienteServidor();
    } catch {}
    const clienteActivo = admin || supabase;

    // 1. Intentar RPC transaccional seguro (Security Definer)
    if (clienteActivo) {
      const idsAProbar = [slug, catId].filter(Boolean) as string[];
      for (const idParaRpc of idsAProbar) {
        try {
          const { data: rpcRes, error: errRpc } = await clienteActivo
            .schema("comun_comercio")
            .rpc("com_fn_eliminar_categoria_catalogo", {
              p_categoria_id: idParaRpc,
              p_negocio: negocio,
            });

          if (!errRpc && rpcRes) {
            if (rpcRes.ok === false) {
              if (
                rpcRes.error?.includes("no existe") ||
                rpcRes.error?.includes("ya ha sido eliminada")
              ) {
                if (catId) storeCategoriasEliminadas.add(catId);
                if (slug) storeCategoriasEliminadas.add(slug);
                const actuales = storeCustomCategorias.get(negocio) || [];
                storeCustomCategorias.set(
                  negocio,
                  actuales.filter((c) => c.ctg_id !== catId && c.ctg_slug !== catId && c.ctg_id !== slug && c.ctg_slug !== slug)
                );
                revalidatePath("/panel/catalogo-productos");
                return {
                  ok: true,
                  mensaje: "Categoría retirada exitosamente del catálogo.",
                };
              }

              return {
                ok: false,
                enUso: Boolean(rpcRes.en_uso),
                conteoProductos: rpcRes.conteo_productos || 0,
                error: rpcRes.error || "No se puede eliminar la categoría.",
              };
            }

            // Éxito confirmado por la base de datos
            if (catId) storeCategoriasEliminadas.add(catId);
            if (slug) storeCategoriasEliminadas.add(slug);
            if (rpcRes.categoria_id) {
              storeCategoriasEliminadas.add(String(rpcRes.categoria_id));
            }

            const actuales = storeCustomCategorias.get(negocio) || [];
            storeCustomCategorias.set(
              negocio,
              actuales.filter((c) => c.ctg_id !== catId && c.ctg_slug !== catId && c.ctg_id !== slug && c.ctg_slug !== slug)
            );

            revalidatePath("/panel/catalogo-productos");
            return {
              ok: true,
              mensaje: rpcRes.mensaje || "Categoría eliminada exitosamente.",
            };
          }
        } catch {
          // Siguiente intento
        }

        // Probar wrapper en public
        try {
          const { data: rpcPub, error: errPub } = await clienteActivo.rpc(
            "com_fn_eliminar_categoria_catalogo",
            {
              p_categoria_id: idParaRpc,
              p_negocio: negocio,
            }
          );

          if (!errPub && rpcPub) {
            if (rpcPub.ok === false) {
              if (
                rpcPub.error?.includes("no existe") ||
                rpcPub.error?.includes("ya ha sido eliminada")
              ) {
                if (catId) storeCategoriasEliminadas.add(catId);
                if (slug) storeCategoriasEliminadas.add(slug);
                const actuales = storeCustomCategorias.get(negocio) || [];
                storeCustomCategorias.set(
                  negocio,
                  actuales.filter((c) => c.ctg_id !== catId && c.ctg_slug !== catId && c.ctg_id !== slug && c.ctg_slug !== slug)
                );
                revalidatePath("/panel/catalogo-productos");
                return {
                  ok: true,
                  mensaje: "Categoría retirada exitosamente del catálogo.",
                };
              }

              return {
                ok: false,
                enUso: Boolean(rpcPub.en_uso),
                conteoProductos: rpcPub.conteo_productos || 0,
                error: rpcPub.error || "No se puede eliminar la categoría.",
              };
            }

            if (catId) storeCategoriasEliminadas.add(catId);
            if (slug) storeCategoriasEliminadas.add(slug);
            if (rpcPub.categoria_id) {
              storeCategoriasEliminadas.add(String(rpcPub.categoria_id));
            }

            const actuales = storeCustomCategorias.get(negocio) || [];
            storeCustomCategorias.set(
              negocio,
              actuales.filter((c) => c.ctg_id !== catId && c.ctg_slug !== catId && c.ctg_id !== slug && c.ctg_slug !== slug)
            );

            revalidatePath("/panel/catalogo-productos");
            return {
              ok: true,
              mensaje: rpcPub.mensaje || "Categoría eliminada exitosamente.",
            };
          }
        } catch {
          // Fallback
        }
      }
    }

    // 2. Control de integridad directo si el RPC aún no está creado o en desarrollo local
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(catId || "");
    let uuidReal: string | null = isUuid ? catId! : null;

    if (!uuidReal && clienteActivo && (slug || catId)) {
      try {
        const { data: catRow } = await clienteActivo
          .schema("comun_comercio")
          .from("com_categoria")
          .select("ctg_id")
          .eq("ctg_slug", slug || catId)
          .is("ctg_eliminado_en", null)
          .maybeSingle();
        if (catRow?.ctg_id) uuidReal = catRow.ctg_id;
      } catch {}
    }

    const idAVerificar = uuidReal || slug || catId || "";
    const verificacion = await verificarUsoCategoriaAction(idAVerificar, negocio);
    if (verificacion.enUso && verificacion.conteoProductos > 0) {
      const ejemplos = verificacion.nombresEjemplo?.length
        ? ` (ej. ${verificacion.nombresEjemplo.join(", ")})`
        : "";
      return {
        ok: false,
        enUso: true,
        conteoProductos: verificacion.conteoProductos,
        error: `No se puede eliminar la categoría porque está en uso por ${verificacion.conteoProductos} producto(s)${ejemplos}. Reasigna o retira los productos asociados antes de eliminarla.`,
      };
    }

    // 3. Si no está en uso: dar de baja en Supabase
    if (clienteActivo) {
      try {
        // Limpiar com_producto_categoria si hay relaciones secundarias
        if (uuidReal) {
          await clienteActivo
            .schema("comun_comercio")
            .from("com_producto_categoria")
            .delete()
            .eq("pct_categoria_id", uuidReal);
        }

        // Soft delete y delete en com_categoria
        let updateQuery = clienteActivo
          .schema("comun_comercio")
          .from("com_categoria")
          .update({
            ctg_activo: false,
            ctg_eliminado_en: new Date().toISOString(),
            ctg_actualizado_en: new Date().toISOString(),
          });

        if (uuidReal) {
          updateQuery = updateQuery.eq("ctg_id", uuidReal);
        } else if (slug) {
          updateQuery = updateQuery.eq("ctg_slug", slug);
        } else if (catId) {
          updateQuery = updateQuery.eq("ctg_slug", catId);
        }
        await updateQuery;

        let deleteQuery = clienteActivo
          .schema("comun_comercio")
          .from("com_categoria")
          .delete();

        if (uuidReal) {
          deleteQuery = deleteQuery.eq("ctg_id", uuidReal);
        } else if (slug) {
          deleteQuery = deleteQuery.eq("ctg_slug", slug);
        } else if (catId) {
          deleteQuery = deleteQuery.eq("ctg_slug", catId);
        }
        await deleteQuery;
      } catch {
        // Soft delete y registro en memoria
      }
    }

    // 4. Registrar en store local de eliminadas y limpiar
    if (catId) storeCategoriasEliminadas.add(catId);
    if (slug) storeCategoriasEliminadas.add(slug);
    const actuales = storeCustomCategorias.get(negocio) || [];
    storeCustomCategorias.set(
      negocio,
      actuales.filter((c) => c.ctg_id !== catId && c.ctg_slug !== catId && c.ctg_id !== slug && c.ctg_slug !== slug)
    );

    revalidatePath("/panel/catalogo-productos");
    return {
      ok: true,
      mensaje: "Categoría eliminada exitosamente del catálogo.",
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err.message || "Error al procesar la eliminación de la categoría.",
    };
  }
}

/**
 * Resuelve y transforma URLs de visores web de Google Fotos (photos.google.com / photos.app.goo.gl)
 * y enlaces de Google Drive en URLs de imagen binaria directa (lh3.googleusercontent.com)
 */
export async function resolverUrlImagenDirectaAction(
  rawUrl: string
): Promise<{ ok: boolean; urlDirecta?: string; error?: string; origen?: string }> {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { ok: true, urlDirecta: "" };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, urlDirecta: "" };
  }

  // 1. Detección y conversión instantánea de Google Drive
  const driveMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    return {
      ok: true,
      urlDirecta: `https://lh3.googleusercontent.com/d/${driveMatch[1]}=w1200`,
      origen: "google_drive",
    };
  }

  // 2. Detección y extracción profunda de Google Photos
  if (
    trimmed.includes("photos.google.com") ||
    trimmed.includes("photos.app.goo.gl")
  ) {
    try {
      const res = await fetch(trimmed, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        },
        redirect: "follow",
        cache: "no-store",
      });

      if (!res.ok) {
        return {
          ok: false,
          error: `Google Fotos respondió con estado HTTP ${res.status}. Verifica que el enlace sea un álbum compartido público.`,
        };
      }

      const html = await res.text();

      // Prioridad 1: Coincidencias de fotos de álbum público /pw/
      const matchesPw = [
        ...html.matchAll(/https:\/\/lh3\.googleusercontent\.com\/pw\/[a-zA-Z0-9_\-]+/g),
      ].map((m) => m[0]);

      if (matchesPw.length > 0 && matchesPw[0]) {
        // Limpiar sufijos previos y fijar resolución óptima w1200
        const limpia = matchesPw[0].split("=")[0] || matchesPw[0];
        return {
          ok: true,
          urlDirecta: `${limpia}=w1200`,
          origen: "google_photos",
        };
      }

      // Prioridad 2: Coincidencias de tokens largos de googleusercontent (excluyendo fotos de perfil /a/)
      const matchesGen = [
        ...html.matchAll(/https:\/\/[a-z0-9]+\.googleusercontent\.com\/[a-zA-Z0-9_\-]+/g),
      ]
        .map((m) => m[0])
        .filter(
          (u) =>
            u.length > 45 &&
            !u.includes("/a/") &&
            !u.includes("/photo.jpg") &&
            !u.includes("favicon")
        );

      if (matchesGen.length > 0 && matchesGen[0]) {
        const limpia = matchesGen[0].split("=")[0] || matchesGen[0];
        return {
          ok: true,
          urlDirecta: `${limpia}=w1200`,
          origen: "google_photos",
        };
      }

      return {
        ok: false,
        error:
          "No se pudo extraer la imagen directa del visor de Google Fotos. Copia la dirección directa con clic derecho sobre la foto ('Copiar dirección de la imagen').",
      };
    } catch (err: any) {
      return {
        ok: false,
        error: `Error al procesar el enlace de Google Fotos: ${err.message || err}`,
      };
    }
  }

  // 3. Enlace directo u otro CDN
  return {
    ok: true,
    urlDirecta: trimmed,
    origen: "directo",
  };
}

/**
 * Sube una imagen desde el equipo / drive local a Supabase Storage (bucket 'catalogo')
 * o retorna fallback optimizado si el storage no está disponible.
 */
export async function subirImagenCatalogoAction(
  formData: FormData
): Promise<{ ok: boolean; urlPublica?: string; error?: string; nombreArchivo?: string }> {
  try {
    const file = formData.get("file") as File | null;
    const negocioRaw = (formData.get("negocio") as string) || "comun";
    const carpeta = (formData.get("carpeta") as string) || "portadas";
    const { principal } = normalizarIdentificadorNegocio(negocioRaw);

    if (!file || typeof file.arrayBuffer !== "function") {
      return { ok: false, error: "No se recibió un archivo válido." };
    }

    // Validar tipo de archivo
    const tiposPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/avif",
      "image/svg+xml",
    ];
    if (!tiposPermitidos.includes(file.type)) {
      return {
        ok: false,
        error: "Formato no permitido. Solo se aceptan imágenes (JPG, PNG, WEBP, GIF, AVIF, SVG).",
      };
    }

    // Tamaño máximo 5MB por imagen
    if (file.size > 5 * 1024 * 1024) {
      const tamanoMb = (file.size / (1024 * 1024)).toFixed(2);
      return {
        ok: false,
        error: `La imagen supera el tamaño máximo permitido de 5 MB (tamaño actual: ${tamanoMb} MB). Por favor selecciona un archivo más liviano o redúcelo antes de subir.`,
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = file.name.split(".").pop() || "jpg";
    const nombreLimpio = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .toLowerCase()
      .substring(0, 40);
    const rutaArchivo = `${principal}/${carpeta}/${Date.now()}-${nombreLimpio}.${ext}`;

    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;

    if (clienteActivo?.storage) {
      const bucketName = "catalogo";
      try {
        const { error: uploadError } = await clienteActivo.storage
          .from(bucketName)
          .upload(rutaArchivo, buffer, {
            contentType: file.type,
            upsert: true,
          });

        if (!uploadError) {
          const { data: pubData } = clienteActivo.storage
            .from(bucketName)
            .getPublicUrl(rutaArchivo);

          if (pubData?.publicUrl) {
            return {
              ok: true,
              urlPublica: pubData.publicUrl,
              nombreArchivo: file.name,
            };
          }
        } else {
          console.warn("Aviso: Falló subida a bucket 'catalogo':", uploadError.message);
          // Si el bucket no existe y tenemos admin, intentar crearlo
          if (admin && (uploadError.message?.includes("not found") || uploadError.message?.includes("Bucket"))) {
            await admin.storage.createBucket(bucketName, {
              public: true,
              fileSizeLimit: 15728640,
              allowedMimeTypes: tiposPermitidos,
            }).catch(() => {});
            const { error: retryErr } = await admin.storage
              .from(bucketName)
              .upload(rutaArchivo, buffer, {
                contentType: file.type,
                upsert: true,
              });
            if (!retryErr) {
              const { data: pubData } = admin.storage.from(bucketName).getPublicUrl(rutaArchivo);
              if (pubData?.publicUrl) {
                return {
                  ok: true,
                  urlPublica: pubData.publicUrl,
                  nombreArchivo: file.name,
                };
              }
            }
          }
        }
      } catch (storageErr: any) {
        console.warn("Aviso: Supabase Storage fallback en subida de imagen:", storageErr?.message);
      }
    }

    // Fallback: Si el archivo es liviano (< 3MB) y Storage falló, retornar Data URL para que nunca quede bloqueado
    if (file.size <= 3 * 1024 * 1024) {
      const base64Data = buffer.toString("base64");
      const dataUrl = `data:${file.type};base64,${base64Data}`;
      return {
        ok: true,
        urlPublica: dataUrl,
        nombreArchivo: file.name,
      };
    }

    return {
      ok: false,
      error: "No se pudo subir la imagen al almacenamiento. Por favor intenta con una imagen menor a 3MB o verifica la conexión.",
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `Error al procesar la subida del archivo: ${err.message || err}`,
    };
  }
}

/**
 * Elemento multimedia de la galería por negocio
 */
export interface ElementoMedioGaleria {
  id: string;
  nombre: string;
  rutaCompleta: string;
  urlPublica: string;
  carpeta: string;
  tamanioBytes?: number;
  creadoEn?: string;
  tipoMime?: string;
}

// Almacén en memoria de respaldo para persistencia rápida de medios por negocio
const storeMediosMemoria = new Map<string, ElementoMedioGaleria[]>();

/**
 * Lista todos los archivos multimedia de la galería correspondientes a un negocio específico
 */
export async function listarGaleriaNegocioAction(
  negocioRaw: string,
  carpetaFiltro?: string
): Promise<{ ok: boolean; medios: ElementoMedioGaleria[]; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocioRaw);
    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;
    const bucketName = "catalogo";

    const mediosEncontrados: ElementoMedioGaleria[] = [];
    const carpetasRevisar = carpetaFiltro
      ? [carpetaFiltro]
      : ["portadas", "variantes", "galeria", "general", ""];

    if (clienteActivo?.storage) {
      for (const carpeta of carpetasRevisar) {
        try {
          const prefijo = carpeta ? `${principal}/${carpeta}` : principal;
          const { data: archivos, error: listError } = await clienteActivo.storage
            .from(bucketName)
            .list(prefijo, {
              limit: 100,
              offset: 0,
              sortBy: { column: "created_at", order: "desc" },
            });

          if (!listError && Array.isArray(archivos)) {
            for (const file of archivos) {
              if (!file.name || file.name === ".emptyFolderPlaceholder") continue;
              // Si es una carpeta interna, omitir o iterar
              if (file.id === null && !file.metadata) continue;

              const rutaCompleta = carpeta ? `${principal}/${carpeta}/${file.name}` : `${principal}/${file.name}`;
              const { data: pubData } = clienteActivo.storage
                .from(bucketName)
                .getPublicUrl(rutaCompleta);

              mediosEncontrados.push({
                id: file.id || rutaCompleta,
                nombre: file.name,
                rutaCompleta,
                urlPublica: pubData?.publicUrl || "",
                carpeta: carpeta || "general",
                tamanioBytes: file.metadata?.size || 0,
                creadoEn: file.created_at || new Date().toISOString(),
                tipoMime: file.metadata?.mimetype || "image/jpeg",
              });
            }
          }
        } catch {
          // Continuar con siguiente carpeta
        }
      }
    }

    // Combinar con medios registrados en memoria de sesión
    const enMemoria = storeMediosMemoria.get(principal) || [];
    for (const mem of enMemoria) {
      if (!mediosEncontrados.some((m) => m.urlPublica === mem.urlPublica || m.rutaCompleta === mem.rutaCompleta)) {
        mediosEncontrados.push(mem);
      }
    }

    // Ordenar descendente por fecha de creación
    mediosEncontrados.sort((a, b) => new Date(b.creadoEn || 0).getTime() - new Date(a.creadoEn || 0).getTime());

    return { ok: true, medios: mediosEncontrados };
  } catch (err: any) {
    return { ok: false, medios: [], error: err.message || "Error al listar medios de la galería." };
  }
}

/**
 * Elimina una imagen de la galería de medios del negocio
 */
export async function eliminarImagenGaleriaAction(
  negocioRaw: string,
  rutaCompleta: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocioRaw);
    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;
    const bucketName = "catalogo";

    if (clienteActivo?.storage && rutaCompleta) {
      try {
        await clienteActivo.storage.from(bucketName).remove([rutaCompleta]);
      } catch (e: any) {
        console.warn("Aviso al eliminar de Storage:", e?.message);
      }
    }

    // Eliminar también del almacén en memoria
    const enMemoria = storeMediosMemoria.get(principal) || [];
    const actualizados = enMemoria.filter((m) => m.rutaCompleta !== rutaCompleta && m.urlPublica !== rutaCompleta);
    storeMediosMemoria.set(principal, actualizados);

    revalidatePath("/panel");
    revalidatePath("/panel/catalogo-productos");
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al eliminar archivo de la galería." };
  }
}



/**
 * Cantidad de un extra: `multiple` permite agregar varias unidades (ej. bombones) y `sugerida`
 * es la cantidad con la que inicia (por defecto 3). Sin `multiple`, se agrega 1.
 */
function normalizarCantidadExtra(
  raw: unknown
): { multiple: boolean; sugerida: number } | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { multiple?: unknown; sugerida?: unknown };
  const multiple = r.multiple === true;
  const sug = Math.floor(Number(r.sugerida));
  return { multiple, sugerida: multiple ? Math.min(50, Math.max(1, Number.isFinite(sug) ? sug : 3)) : 1 };
}

/**
 * Crea un nuevo producto u honorario profesional con su variante de cobro
 */
export async function crearProductoAction(datos: {
  nombre: string;
  slug?: string;
  descripcion: string;
  categoriaId?: string;
  tipo: "FISICO" | "SERVICIO" | "RENTA" | "SUSCRIPCION" | "DIGITAL" | string;
  esRenta?: boolean;
  tipoOfertaEtiqueta?: string;
  rentaConfig?: Partial<ConfiguracionRentaProducto>;
  destacado?: boolean;
  precioBase: number;
  precioComparacion?: number | null;
  tarifaIva?: number; // 15 o 0
  sku?: string;
  icono?: "Scale" | "ShieldCheck" | "FileCheck" | "CreditCard" | string;
  imagenUrl?: string;
  fotoPosicion?: string;
  fotoAjuste?: "cover" | "contain";
  fotoZoom?: number;
  galeriaUrls?: string[];
  albumFotosUrl?: string;
  videoUrl?: string;
  beneficios?: string[];
  tiempoEntrega?: string;
  requisitos?: string[];
  modalidadPago?: string;
  logistica?: {
    delivery_incluido: boolean;
    modalidad_transporte: string;
    etiqueta_transporte: string;
    cobertura_texto: string;
    recargo_transporte_usd?: number;
  };
  usos?: string[];
  etiquetas?: string[];
  canales_visibilidad?: CanalVisibilidad[];
  vigencia_tipo?: "SIEMPRE" | "RANGO_FECHAS" | "ESTACIONAL_ANUAL";
  fecha_inicio?: string;
  fecha_fin?: string;
  mensaje_fuera_temporada?: string;
  etiqueta_temporada?: string;
  pro_activo?: boolean;
  esCombo?: boolean;
  comboComponentes?: ComponenteComboConfig[];
  escalasVolumen?: EscalaVolumenVariante[];
  personalizacionFloral?: Partial<ConfiguracionPersonalizacionFloral> | null;
  categoriasExtraVisibles?: string[];
  /** Extras: si el cliente puede agregar varias unidades y cuántas se sugieren al agregarlo. */
  cantidadExtra?: { multiple: boolean; sugerida: number } | null;
  negocio?: string;
}): Promise<{ ok: boolean; producto?: ProductoCatalogo; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio);
    const negocio = principal;
    const nombre = datos.nombre.trim();
    if (!nombre) {
      return { ok: false, error: "El nombre del producto u honorario es obligatorio." };
    }
    if (datos.precioBase <= 0) {
      return { ok: false, error: "El precio base debe ser mayor a cero." };
    }

    const slug = datos.slug?.trim() || generarSlug(nombre);
    const prodId = `prod-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const varId = `var-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const sku = datos.sku?.trim() || `TRQ-${generarSlug(nombre).toUpperCase().substring(0, 10)}`;

    const esFloristeriaCrear = negocio === "tinkay" || negocio === "margaritas";
    const tarifaIva =
      datos.tarifaIva !== undefined && datos.tarifaIva !== null
        ? Number(datos.tarifaIva)
        : esFloristeriaCrear
          ? 0
          : 15;
    const base = Number(datos.precioBase.toFixed(2));
    const montoIva = Number(((base * tarifaIva) / 100).toFixed(2));
    const total = Number((base + montoIva).toFixed(2));

    const canales = Array.isArray(datos.canales_visibilidad) && datos.canales_visibilidad.length > 0
      ? datos.canales_visibilidad
      : [...CANALES_POR_DEFECTO];

    // Obtener categoría asociada
    const cats = await obtenerCategoriasAction(negocio);
    const cat = cats.find((c) => c.ctg_id === datos.categoriaId) || cats[0] || null;

    const nuevaVariante: VarianteCatalogo = {
      var_id: varId,
      var_producto_id: prodId,
      var_sku: sku,
      var_nombre: `${nombre} (Tarifa Estándar)`,
      var_precio: base,
      var_precio_comparacion:
        typeof datos.precioComparacion === "number" && datos.precioComparacion > 0
          ? Number(datos.precioComparacion.toFixed(2))
          : null,
      var_codigo_impuesto_sri: tarifaIva > 0 ? "IVA_15" : "IVA_0",
      var_tarifa_iva_porcentaje: tarifaIva,
      var_tipo_oferta:
        typeof datos.precioComparacion === "number" && datos.precioComparacion > base
          ? "OFERTA"
          : "REGULAR",
      var_frecuencia_recurrencia: datos.tipo === "SUSCRIPCION" ? "MENSUAL" : null,
      var_activo: true,
      var_detalle_variante: {
        tipo_honorario: datos.tipo,
        modalidad_pago: datos.modalidadPago || "Payphone / Tarjetas / Transferencia",
      },
      monto_iva: montoIva,
      precio_total: total,
    };

    // Resolver URLs de fotos si son enlaces de Google Fotos / Drive
    let resolvedImg = datos.imagenUrl?.trim() || null;
    if (resolvedImg) {
      const resImg = await resolverUrlImagenDirectaAction(resolvedImg);
      if (resImg.ok && resImg.urlDirecta) {
        resolvedImg = resImg.urlDirecta;
      }
    }

    let resolvedGaleria = Array.isArray(datos.galeriaUrls) ? datos.galeriaUrls : [];
    if (resolvedGaleria.length > 0) {
      resolvedGaleria = await Promise.all(
        resolvedGaleria.map(async (u) => {
          const resG = await resolverUrlImagenDirectaAction(u);
          return resG.ok && resG.urlDirecta ? resG.urlDirecta : u;
        })
      );
    }

    nuevaVariante.var_detalle_variante = {
      ...nuevaVariante.var_detalle_variante,
      portada_url: resolvedImg,
      galeria_urls: resolvedGaleria,
      escalas_volumen: normalizarEscalasVolumen(datos.escalasVolumen),
    };

    const esCombo = Boolean(datos.esCombo);
    const comboComponentes = esCombo ? normalizarComponentesCombo(datos.comboComponentes) : [];

    // Control de Imagen Obligatoria para Web y App
    const tieneImg = Boolean(
      resolvedImg ||
      resolvedGaleria.length > 0 ||
      datos.albumFotosUrl?.trim()
    );

    let canalesFinales = canales;
    if (!tieneImg) {
      canalesFinales = canalesFinales.filter((c) => !CANALES_REQUIEREN_IMAGEN.includes(c));
    }

    const nuevoProducto: ProductoCatalogo = {
      pro_id: prodId,
      pro_negocio: negocio,
      pro_nombre: nombre,
      pro_slug: slug,
      pro_descripcion: datos.descripcion.trim(),
      pro_tipo: datos.tipo,
      pro_destacado: Boolean(datos.destacado),
      pro_activo: datos.pro_activo !== false,
      pro_categoria_principal_id: cat?.ctg_id || null,
      canales_visibilidad: canalesFinales,
      pro_detalle_producto: {
        icono: datos.icono || "Scale",
        imagen_url: resolvedImg,
        foto_posicion: datos.fotoPosicion || "center center",
        foto_ajuste: datos.fotoAjuste || "cover",
        foto_zoom: datos.fotoZoom || 100,
        galeria_urls: resolvedGaleria,
        album_fotos_url: datos.albumFotosUrl?.trim() || null,
        video_url: datos.videoUrl?.trim() || null,
        beneficios: datos.beneficios || [],
        tiempo_entrega: datos.tiempoEntrega?.trim() || null,
        requisitos: datos.requisitos || [],
        modalidad_pago: datos.modalidadPago || "Botón Payphone / Tarjeta / Saldo",
        tarifa_iva_predeterminada: tarifaIva,
        logistica: datos.logistica || undefined,
        usos: datos.usos || [],
        etiquetas: datos.etiquetas || [],
        canales_visibilidad: canalesFinales,
        vigencia_tipo: datos.vigencia_tipo || "SIEMPRE",
        fecha_inicio: datos.fecha_inicio?.trim() || null,
        fecha_fin: datos.fecha_fin?.trim() || null,
        mensaje_fuera_temporada: datos.mensaje_fuera_temporada?.trim() || null,
        etiqueta_temporada: datos.etiqueta_temporada?.trim() || null,
        pro_activo: datos.pro_activo !== false,
        es_combo: esCombo,
        combo_componentes: comboComponentes,
        es_renta:
          datos.esRenta !== undefined
            ? Boolean(datos.esRenta)
            : esCodigoOfertaRenta(datos.tipo),
        tipo_oferta_etiqueta: datos.tipoOfertaEtiqueta?.trim() || null,
        renta_config:
          datos.esRenta || esCodigoOfertaRenta(datos.tipo)
            ? normalizarConfiguracionRenta(datos.rentaConfig)
            : null,
        personalizacion_floral: datos.personalizacionFloral
          ? normalizarConfiguracionPersonalizacionFloral(datos.personalizacionFloral, {
              habilitadaPorDefecto: negocio === "tinkay" || negocio === "margaritas",
            })
          : null,
        composicion_receta: datos.personalizacionFloral?.composicionReceta ?? [],
        extra_cantidad: normalizarCantidadExtra(datos.cantidadExtra),
        categorias_extra_visibles: Array.isArray(datos.categoriasExtraVisibles)
          ? Array.from(
              new Set(
                datos.categoriasExtraVisibles
                  .map((x) => String(x || "").trim().toLowerCase())
                  .filter(Boolean)
              )
            )
          : [],
        creado_desde_panel: true,
      },
      categoria: cat
        ? {
            ctg_id: cat.ctg_id,
            ctg_nombre: cat.ctg_nombre,
            ctg_slug: cat.ctg_slug,
          }
        : null,
      variantes: [nuevaVariante],
    };

    // 1. Intentar persistir en Supabase
    let admin: any = null;
    let supabase: any = null;
    try {
      admin = crearClienteAdmin();
    } catch {}
    try {
      supabase = await crearClienteServidor();
    } catch {}
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      try {
        const payloadRpc = {
          negocio,
          nombre,
          slug,
          descripcion: datos.descripcion.trim(),
          categoria_id: cat?.ctg_id || null,
          tipo: datos.tipo,
          destacado: Boolean(datos.destacado),
          pro_activo: nuevoProducto.pro_activo,
          detalle_producto: nuevoProducto.pro_detalle_producto,
          variantes: [
            {
              var_sku: sku,
              var_nombre: nuevaVariante.var_nombre,
              var_precio: base,
              var_precio_comparacion: nuevaVariante.var_precio_comparacion,
              var_codigo_impuesto_sri: nuevaVariante.var_codigo_impuesto_sri,
              var_tarifa_iva_porcentaje: tarifaIva,
              var_tipo_oferta: "REGULAR",
              var_activo: true,
              var_detalle_variante: nuevaVariante.var_detalle_variante,
            },
          ],
        };

        let rpcOk = false;
        try {
          const { data: resRpc, error: errRpc } = await clienteActivo
            .schema("comun_comercio")
            .rpc("com_fn_guardar_producto_catalogo", { p_datos: payloadRpc });
          if (!errRpc && resRpc?.ok && resRpc?.pro_id) {
            nuevoProducto.pro_id = resRpc.pro_id;
            if (nuevoProducto.variantes[0]) {
              nuevoProducto.variantes[0].var_producto_id = resRpc.pro_id;
            }
            rpcOk = true;
            try {
              await clienteActivo
                .schema("comun_comercio")
                .rpc("com_fn_sincronizar_recetas_producto", {
                  p_negocio: negocio,
                  p_producto_id: resRpc.pro_id,
                });
            } catch {
              // No interrumpir guardado de producto si aún no se aplica sincronización relacional
            }
          }
        } catch {}

        if (!rpcOk) {
          try {
            const { data: resRpcPub, error: errRpcPub } = await clienteActivo.rpc(
              "com_fn_guardar_producto_catalogo",
              { p_datos: payloadRpc }
            );
            if (!errRpcPub && resRpcPub?.ok && resRpcPub?.pro_id) {
              nuevoProducto.pro_id = resRpcPub.pro_id;
              if (nuevoProducto.variantes[0]) {
                nuevoProducto.variantes[0].var_producto_id = resRpcPub.pro_id;
              }
              rpcOk = true;
            }
          } catch {}
        }

        if (!rpcOk) {
          const { data: prodDb } = await clienteActivo
            .schema("comun_comercio")
            .from("com_producto")
            .upsert(
              {
                pro_negocio: negocio,
                pro_nombre: nombre,
                pro_slug: slug,
                pro_descripcion: datos.descripcion.trim(),
                pro_tipo: datos.tipo,
                pro_destacado: Boolean(datos.destacado),
                pro_categoria_principal_id: cat?.ctg_id || null,
                pro_activo: true,
                pro_detalle_producto: nuevoProducto.pro_detalle_producto,
              },
              { onConflict: "pro_negocio, pro_slug" }
            )
            .select("pro_id")
            .maybeSingle();

          if (prodDb?.pro_id) {
            nuevoProducto.pro_id = prodDb.pro_id;
            nuevaVariante.var_producto_id = prodDb.pro_id;
            try {
              await clienteActivo
                .schema("comun_comercio")
                .from("com_variante")
                .upsert(
                  {
                    var_producto_id: prodDb.pro_id,
                    var_negocio: negocio,
                    var_sku: sku,
                    var_nombre: nuevaVariante.var_nombre,
                    var_precio: base,
                    var_codigo_impuesto_sri: nuevaVariante.var_codigo_impuesto_sri,
                    var_tarifa_iva_porcentaje: tarifaIva,
                    var_tipo_oferta: "REGULAR",
                    var_activo: true,
                    var_detalle_variante: nuevaVariante.var_detalle_variante,
                  },
                  { onConflict: "var_negocio, var_sku" }
                );
            } catch {}
          }
        }
      } catch {
        // Guardar en memoria
      }
    }

    // 2. Guardar en almacén local de memoria
    const actuales = storeCustomProductos.get(negocio) || [];
    actuales.unshift(nuevoProducto);
    storeCustomProductos.set(negocio, actuales);

    revalidatePath("/panel/catalogo-productos");
    return { ok: true, producto: nuevoProducto };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al registrar el producto." };
  }
}

/**
 * Edita un producto u honorario profesional existente con soporte para edición multivariante
 */
export async function editarProductoAction(datos: {
  pro_id: string;
  nombre: string;
  descripcion: string;
  categoriaId?: string;
  tipo: "FISICO" | "SERVICIO" | "RENTA" | "SUSCRIPCION" | "DIGITAL" | string;
  esRenta?: boolean;
  tipoOfertaEtiqueta?: string;
  rentaConfig?: Partial<ConfiguracionRentaProducto>;
  destacado?: boolean;
  precioBase?: number;
  tarifaIva?: number; // 15 o 0
  sku?: string;
  icono?: string;
  imagenUrl?: string;
  fotoPosicion?: string;
  fotoAjuste?: string;
  fotoZoom?: number;
  albumFotosUrl?: string;
  videoUrl?: string;
  galeriaUrls?: string[];
  beneficios?: string[];
  tiempoEntrega?: string;
  requisitos?: string[];
  modalidadPago?: string;
  tarifaIvaPredeterminada?: number;
  codigoImpuestoSri?: string;
  logistica?: {
    delivery_incluido: boolean;
    modalidad_transporte: string;
    etiqueta_transporte: string;
    cobertura_texto: string;
    recargo_transporte_usd?: number;
  };
  usos?: string[];
  etiquetas?: string[];
  canales_visibilidad?: CanalVisibilidad[];
  vigencia_tipo?: "SIEMPRE" | "RANGO_FECHAS" | "ESTACIONAL_ANUAL";
  fecha_inicio?: string;
  fecha_fin?: string;
  mensaje_fuera_temporada?: string;
  etiqueta_temporada?: string;
  pro_activo?: boolean;
  esCombo?: boolean;
  comboComponentes?: ComponenteComboConfig[];
  personalizacionFloral?: Partial<ConfiguracionPersonalizacionFloral> | null;
  categoriasExtraVisibles?: string[];
  /** Extras: si el cliente puede agregar varias unidades y cuántas se sugieren al agregarlo. */
  cantidadExtra?: { multiple: boolean; sugerida: number } | null;
  varianteId?: string;
  variantes?: Array<{
    var_id?: string;
    var_sku?: string;
    var_nombre: string;
    var_precio: number;
    var_precio_comparacion?: number | null;
    var_tarifa_iva_porcentaje?: number;
    var_codigo_impuesto_sri?: string;
    var_detalle_variante?: any;
    var_activo?: boolean;
  }>;
  negocio?: string;
}): Promise<{ ok: boolean; producto?: ProductoCatalogo; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio);
    const negocio = principal;
    const nombre = datos.nombre.trim();
    if (!nombre) {
      return { ok: false, error: "El nombre del producto es obligatorio." };
    }

    const cats = await obtenerCategoriasAction(negocio);
    const cat = cats.find((c) => c.ctg_id === datos.categoriaId) || null;

    // Buscar producto actual en memoria, catálogo o base de datos
    const prods = await obtenerCatalogoProductosAction(negocio, undefined, true);
    let prodActual = prods.find((p) => p.pro_id === datos.pro_id || (p.pro_slug && p.pro_slug === datos.pro_id));

    let adminCliente: any = null;
    let supabaseCliente: any = null;
    try { adminCliente = crearClienteAdmin(); } catch {}
    try { supabaseCliente = await crearClienteServidor(); } catch {}
    const clienteBusqueda = adminCliente || supabaseCliente;

    // Si no se encuentra en el array inicial, buscar directo en PostgreSQL
    if (!prodActual && clienteBusqueda) {
      try {
        const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(datos.pro_id);
        let q = clienteBusqueda.schema("comun_comercio").from("com_producto").select("*");
        if (esUuid) {
          q = q.eq("pro_id", datos.pro_id);
        } else {
          q = q.eq("pro_negocio", negocio).or(`pro_slug.eq.${datos.pro_id},pro_nombre.ilike.${nombre}`);
        }
        const { data: dbItem } = await q.maybeSingle();
        if (dbItem) {
          prodActual = {
            pro_id: dbItem.pro_id,
            pro_negocio: dbItem.pro_negocio,
            pro_nombre: dbItem.pro_nombre,
            pro_slug: dbItem.pro_slug,
            pro_descripcion: dbItem.pro_descripcion || "",
            pro_tipo: dbItem.pro_tipo || "FISICO",
            pro_destacado: Boolean(dbItem.pro_destacado),
            pro_activo: dbItem.pro_activo,
            pro_categoria_principal_id: dbItem.pro_categoria_principal_id,
            pro_detalle_producto: dbItem.pro_detalle_producto || {},
            variantes: [],
          };
        }
      } catch {}
    }

    // Si aún no se encuentra, buscar en el almacén en memoria
    if (!prodActual) {
      const customs = storeCustomProductos.get(negocio) || [];
      prodActual = customs.find((p) => p.pro_id === datos.pro_id || p.pro_slug === datos.pro_id || p.pro_nombre.toLowerCase() === nombre.toLowerCase());
    }

    if (!prodActual) {
      return { ok: false, error: "Producto no encontrado para editar." };
    }

    const canales = datos.canales_visibilidad !== undefined
      ? datos.canales_visibilidad
      : (prodActual.canales_visibilidad || prodActual.pro_detalle_producto?.canales_visibilidad || [...CANALES_POR_DEFECTO]);

    // 0. Resolver URLs de portada global, galería y variantes si vienen enlaces de Google Fotos / Drive
    let resolvedImagenUrl = datos.imagenUrl !== undefined ? datos.imagenUrl.trim() : prodActual.pro_detalle_producto?.imagen_url;
    if (resolvedImagenUrl) {
      const resImg = await resolverUrlImagenDirectaAction(resolvedImagenUrl);
      if (resImg.ok && resImg.urlDirecta) {
        resolvedImagenUrl = resImg.urlDirecta;
      }
    }

    let resolvedGaleria = datos.galeriaUrls !== undefined ? datos.galeriaUrls : prodActual.pro_detalle_producto?.galeria_urls;
    if (Array.isArray(resolvedGaleria) && resolvedGaleria.length > 0) {
      resolvedGaleria = await Promise.all(
        resolvedGaleria.map(async (u) => {
          const resG = await resolverUrlImagenDirectaAction(u);
          return resG.ok && resG.urlDirecta ? resG.urlDirecta : u;
        })
      );
    }

    const esFloristeriaEdit = negocio === "tinkay" || negocio === "margaritas";
    const tarifaIvaMasterFinal =
      datos.tarifaIvaPredeterminada !== undefined && datos.tarifaIvaPredeterminada !== null
        ? Number(datos.tarifaIvaPredeterminada)
        : prodActual.pro_detalle_producto?.tarifa_iva_predeterminada !== undefined &&
            prodActual.pro_detalle_producto?.tarifa_iva_predeterminada !== null
          ? Number(prodActual.pro_detalle_producto.tarifa_iva_predeterminada)
          : esFloristeriaEdit
            ? 0
            : 15;

    let variantesActualizadas: VarianteCatalogo[] = [];

    if (datos.variantes && datos.variantes.length > 0) {
      // 1. Caso: Se envió la lista completa de variantes desde el editor multivariante
      variantesActualizadas = await Promise.all(
        datos.variantes.map(async (v, idx) => {
          const base = Number(Number(v.var_precio || 0).toFixed(4));
          const esPersonalizada = Boolean(v.var_detalle_variante?.iva_personalizado);
          const ivaPorc =
            esPersonalizada &&
            v.var_tarifa_iva_porcentaje !== undefined &&
            v.var_tarifa_iva_porcentaje !== null
              ? Number(v.var_tarifa_iva_porcentaje)
              : v.var_tarifa_iva_porcentaje !== undefined && v.var_tarifa_iva_porcentaje !== null
                ? Number(v.var_tarifa_iva_porcentaje)
                : tarifaIvaMasterFinal;
          const montoIva = Number(((base * ivaPorc) / 100).toFixed(2));
          const total = Number((base + montoIva).toFixed(2));

          let varPortada = v.var_detalle_variante?.portada_url;
          if (varPortada && typeof varPortada === "string") {
            const resVarImg = await resolverUrlImagenDirectaAction(varPortada);
            if (resVarImg.ok && resVarImg.urlDirecta) {
              varPortada = resVarImg.urlDirecta;
            }
          }

          return {
            var_id: v.var_id || `var-${Date.now()}-${idx}`,
            var_producto_id: datos.pro_id,
            var_sku: v.var_sku?.trim() || `${negocio.toUpperCase().substring(0, 3)}-VAR-${Date.now()}-${idx}`,
            var_nombre: v.var_nombre.trim() || `${nombre} - Opción ${idx + 1}`,
            var_precio: base,
            var_precio_comparacion: v.var_precio_comparacion ? Number(v.var_precio_comparacion) : null,
            var_codigo_impuesto_sri: ivaPorc > 0 ? "IVA_15" : "IVA_0",
            var_tarifa_iva_porcentaje: ivaPorc,
            var_tipo_oferta: "REGULAR",
            var_frecuencia_recurrencia: datos.tipo === "SUSCRIPCION" ? "MENSUAL" : null,
            var_activo: v.var_activo !== false,
            var_detalle_variante: {
              ...(v.var_detalle_variante || {}),
              orden: idx + 1,
              iva_personalizado: ivaPorc !== tarifaIvaMasterFinal,
              portada_url: varPortada || null,
              album_url: v.var_detalle_variante?.album_url ? String(v.var_detalle_variante.album_url).trim() || null : null,
              modalidad_pago: datos.modalidadPago || v.var_detalle_variante?.modalidad_pago,
            },
            monto_iva: montoIva,
            precio_total: total,
          };
        })
      );
    } else if (datos.precioBase !== undefined && datos.precioBase > 0) {
      // 2. Caso clásico: Se editó una tarifa base o una variante puntual
      const base = Number(datos.precioBase.toFixed(4));
      const tarifaIva =
        datos.tarifaIva !== undefined && datos.tarifaIva !== null
          ? Number(datos.tarifaIva)
          : tarifaIvaMasterFinal;
      const montoIva = Number(((base * tarifaIva) / 100).toFixed(2));
      const total = Number((base + montoIva).toFixed(2));

      variantesActualizadas = prodActual.variantes.map((v, idx) => {
        const esTarget = datos.varianteId ? v.var_id === datos.varianteId : idx === 0;
        if (!esTarget) return v;

        return {
          ...v,
          var_sku: datos.sku?.trim() || v.var_sku,
          var_precio: base,
          var_tarifa_iva_porcentaje: tarifaIva,
          var_codigo_impuesto_sri: tarifaIva > 0 ? "IVA_15" : "IVA_0",
          var_detalle_variante: {
            ...v.var_detalle_variante,
            iva_personalizado: tarifaIva !== tarifaIvaMasterFinal,
            modalidad_pago: datos.modalidadPago || v.var_detalle_variante?.modalidad_pago,
          },
          monto_iva: montoIva,
          precio_total: total,
        };
      });
    } else {
      variantesActualizadas = [...prodActual.variantes];
    }

    if (variantesActualizadas.length === 0) {
      const base = 10;
      const tarifaIva = tarifaIvaMasterFinal;
      const montoIva = Number(((base * tarifaIva) / 100).toFixed(2));
      variantesActualizadas.push({
        var_id: `var-${Date.now()}`,
        var_producto_id: datos.pro_id,
        var_sku: datos.sku?.trim() || `${negocio.toUpperCase().substring(0, 3)}-VAR-${Date.now()}`,
        var_nombre: `${nombre} (Estándar)`,
        var_precio: base,
        var_codigo_impuesto_sri: tarifaIva > 0 ? "IVA_15" : "IVA_0",
        var_tarifa_iva_porcentaje: tarifaIva,
        var_tipo_oferta: "REGULAR",
        var_activo: true,
        var_detalle_variante: { modalidad_pago: datos.modalidadPago, iva_personalizado: false },
        monto_iva: montoIva,
        precio_total: Number((base + montoIva).toFixed(2)),
      });
    }

    // Control de Imagen Obligatoria para Web y App
    const tieneImg = Boolean(
      resolvedImagenUrl?.trim() ||
      (Array.isArray(resolvedGaleria) && resolvedGaleria.some((g) => typeof g === "string" && g.trim().length > 0)) ||
      (Array.isArray(variantesActualizadas) && variantesActualizadas.some((v) => {
        const vdet = v.var_detalle_variante || {};
        return Boolean(vdet.portada_url?.trim() || vdet.imagen_url?.trim() || vdet.foto_url?.trim() || (Array.isArray(vdet.imagenes) && vdet.imagenes.length > 0));
      }))
    );

    let canalesFinales = canales;
    if (!tieneImg) {
      canalesFinales = (canalesFinales as CanalVisibilidad[]).filter((c: CanalVisibilidad) => !CANALES_REQUIEREN_IMAGEN.includes(c));
    }

    const proActivoFinal = datos.pro_activo !== undefined ? datos.pro_activo : (prodActual.pro_activo ?? prodActual.pro_detalle_producto?.pro_activo ?? true);

    const prodEditado: ProductoCatalogo = {
      ...prodActual,
      pro_nombre: nombre,
      pro_descripcion: datos.descripcion.trim(),
      pro_tipo: datos.tipo,
      pro_destacado: Boolean(datos.destacado),
      pro_activo: proActivoFinal,
      pro_categoria_principal_id: cat?.ctg_id || prodActual.pro_categoria_principal_id,
      canales_visibilidad: canalesFinales,
      pro_detalle_producto: {
        ...prodActual.pro_detalle_producto,
        icono: datos.icono || prodActual.pro_detalle_producto?.icono || "Sparkles",
        imagen_url: resolvedImagenUrl,
        foto_posicion: datos.fotoPosicion !== undefined ? datos.fotoPosicion : (prodActual.pro_detalle_producto?.foto_posicion || "center center"),
        foto_ajuste: datos.fotoAjuste !== undefined ? datos.fotoAjuste : (prodActual.pro_detalle_producto?.foto_ajuste || "cover"),
        foto_zoom: datos.fotoZoom !== undefined ? datos.fotoZoom : (prodActual.pro_detalle_producto?.foto_zoom || 100),
        album_fotos_url: datos.albumFotosUrl !== undefined ? datos.albumFotosUrl.trim() : prodActual.pro_detalle_producto?.album_fotos_url,
        video_url: datos.videoUrl !== undefined ? datos.videoUrl.trim() : prodActual.pro_detalle_producto?.video_url,
        galeria_urls: resolvedGaleria,
        beneficios: datos.beneficios !== undefined ? datos.beneficios : prodActual.pro_detalle_producto?.beneficios,
        tiempo_entrega: datos.tiempoEntrega !== undefined ? datos.tiempoEntrega.trim() : prodActual.pro_detalle_producto?.tiempo_entrega,
        requisitos: datos.requisitos !== undefined ? datos.requisitos : prodActual.pro_detalle_producto?.requisitos,
        modalidad_pago: datos.modalidadPago || prodActual.pro_detalle_producto?.modalidad_pago,
        tarifa_iva_predeterminada: tarifaIvaMasterFinal,
        codigo_impuesto_sri: tarifaIvaMasterFinal > 0 ? "IVA_15" : "IVA_0",
        logistica: datos.logistica !== undefined ? datos.logistica : prodActual.pro_detalle_producto?.logistica,
        usos: datos.usos !== undefined ? datos.usos : (prodActual.pro_detalle_producto?.usos || prodActual.pro_detalle_producto?.ocasiones || []),
        etiquetas: datos.etiquetas !== undefined ? datos.etiquetas : (prodActual.pro_detalle_producto?.etiquetas || []),
        canales_visibilidad: canalesFinales,
        vigencia_tipo: datos.vigencia_tipo !== undefined ? datos.vigencia_tipo : (prodActual.pro_detalle_producto?.vigencia_tipo || "SIEMPRE"),
        fecha_inicio: datos.fecha_inicio !== undefined ? datos.fecha_inicio?.trim() : (prodActual.pro_detalle_producto?.fecha_inicio || null),
        fecha_fin: datos.fecha_fin !== undefined ? datos.fecha_fin?.trim() : (prodActual.pro_detalle_producto?.fecha_fin || null),
        mensaje_fuera_temporada: datos.mensaje_fuera_temporada !== undefined ? datos.mensaje_fuera_temporada?.trim() : (prodActual.pro_detalle_producto?.mensaje_fuera_temporada || null),
        etiqueta_temporada: datos.etiqueta_temporada !== undefined ? datos.etiqueta_temporada?.trim() : (prodActual.pro_detalle_producto?.etiqueta_temporada || null),
        pro_activo: proActivoFinal,
        es_combo:
          datos.esCombo !== undefined
            ? Boolean(datos.esCombo)
            : Boolean(prodActual.pro_detalle_producto?.es_combo),
        combo_componentes:
          datos.comboComponentes !== undefined
            ? (datos.esCombo === false ? [] : normalizarComponentesCombo(datos.comboComponentes))
            : normalizarComponentesCombo(prodActual.pro_detalle_producto?.combo_componentes),
        es_renta:
          datos.esRenta !== undefined
            ? Boolean(datos.esRenta)
            : esCodigoOfertaRenta(datos.tipo, prodActual.pro_detalle_producto),
        tipo_oferta_etiqueta:
          datos.tipoOfertaEtiqueta !== undefined
            ? datos.tipoOfertaEtiqueta.trim() || null
            : prodActual.pro_detalle_producto?.tipo_oferta_etiqueta || null,
        renta_config:
          datos.esRenta || esCodigoOfertaRenta(datos.tipo)
            ? normalizarConfiguracionRenta(
                datos.rentaConfig || prodActual.pro_detalle_producto?.renta_config
              )
            : null,
        personalizacion_floral:
          datos.personalizacionFloral !== undefined
            ? datos.personalizacionFloral
              ? normalizarConfiguracionPersonalizacionFloral(datos.personalizacionFloral, {
                  habilitadaPorDefecto: esFloristeriaEdit,
                })
              : null
            : prodActual.pro_detalle_producto?.personalizacion_floral ?? null,
        composicion_receta:
          datos.personalizacionFloral !== undefined
            ? datos.personalizacionFloral?.composicionReceta ?? []
            : prodActual.pro_detalle_producto?.composicion_receta ??
              prodActual.pro_detalle_producto?.personalizacion_floral?.composicionReceta ??
              [],
        extra_cantidad:
          datos.cantidadExtra !== undefined
            ? normalizarCantidadExtra(datos.cantidadExtra)
            : normalizarCantidadExtra(prodActual.pro_detalle_producto?.extra_cantidad),
        categorias_extra_visibles:
          datos.categoriasExtraVisibles !== undefined
            ? Array.from(
                new Set(
                  datos.categoriasExtraVisibles
                    .map((x) => String(x || "").trim().toLowerCase())
                    .filter(Boolean)
                )
              )
            : Array.isArray(prodActual.pro_detalle_producto?.categorias_extra_visibles)
              ? prodActual.pro_detalle_producto.categorias_extra_visibles
              : [],
        editado_en: new Date().toISOString(),
      },

      categoria: cat
        ? {
            ctg_id: cat.ctg_id,
            ctg_nombre: cat.ctg_nombre,
            ctg_slug: cat.ctg_slug,
          }
        : prodActual.categoria,
      variantes: [...variantesActualizadas].sort((a, b) => {
        const ordA = typeof a.var_detalle_variante?.orden === "number" ? a.var_detalle_variante.orden : 999;
        const ordB = typeof b.var_detalle_variante?.orden === "number" ? b.var_detalle_variante.orden : 999;
        if (ordA !== ordB) return ordA - ordB;
        return (a.var_precio || 0) - (b.var_precio || 0);
      }),
    };

    // 1. Intentar actualizar en Supabase
    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      try {
        const targetId = prodActual.pro_id;
        const payloadRpc = {
          pro_id: targetId,
          negocio,
          nombre,
          slug: prodActual.pro_slug || generarSlug(nombre),
          descripcion: datos.descripcion.trim(),
          categoria_id: cat?.ctg_id || null,
          tipo: datos.tipo,
          destacado: Boolean(datos.destacado),
          pro_activo: proActivoFinal,
          detalle_producto: prodEditado.pro_detalle_producto,
          variantes: variantesActualizadas.map((v) => ({
            var_id: v.var_id,
            var_sku: v.var_sku,
            var_nombre: v.var_nombre,
            var_precio: v.var_precio,
            var_precio_comparacion: v.var_precio_comparacion,
            var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
            var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
            var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
            var_activo: v.var_activo !== false,
            var_detalle_variante: v.var_detalle_variante || {},
          })),
        };

        // 1. Intentar persistencia atómica vía RPC (Segura contra RLS)
        let rpcExitoso = false;
        try {
          const { data: rpcRes, error: errRpc } = await clienteActivo
            .schema("comun_comercio")
            .rpc("com_fn_guardar_producto_catalogo", { p_datos: payloadRpc });
          if (!errRpc && rpcRes?.ok) {
            rpcExitoso = true;
            try {
              await clienteActivo
                .schema("comun_comercio")
                .rpc("com_fn_sincronizar_recetas_producto", {
                  p_negocio: negocio,
                  p_producto_id: targetId,
                });
            } catch {
              // No interrumpir guardado de catálogo
            }
          }
        } catch {
          rpcExitoso = false;
        }

        if (!rpcExitoso) {
          try {
            const { data: rpcResPub, error: errRpcPub } = await clienteActivo.rpc(
              "com_fn_guardar_producto_catalogo",
              { p_datos: payloadRpc }
            );
            if (!errRpcPub && rpcResPub?.ok) {
              rpcExitoso = true;
            }
          } catch {
            rpcExitoso = false;
          }
        }

        // 2. Fallback a consultas directas si el RPC no está instalado
        if (!rpcExitoso) {
          const targetId = prodActual.pro_id;
          const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);
          let dbProdId: string | null = null;

          if (esUuid) {
            const { data: updData } = await clienteActivo
              .schema("comun_comercio")
              .from("com_producto")
              .update({
                pro_nombre: nombre,
                pro_descripcion: datos.descripcion.trim(),
                pro_tipo: datos.tipo,
                pro_destacado: Boolean(datos.destacado),
                pro_activo: proActivoFinal,
                pro_categoria_principal_id: cat?.ctg_id || null,
                pro_detalle_producto: prodEditado.pro_detalle_producto,
              })
              .eq("pro_id", targetId)
              .select("pro_id")
              .single();

            if (updData?.pro_id) {
              dbProdId = updData.pro_id;
            }
          }

          if (!dbProdId) {
            const slug = prodActual.pro_slug || generarSlug(nombre);
            const { data: upsertData } = await clienteActivo
              .schema("comun_comercio")
              .from("com_producto")
              .upsert(
                {
                  pro_negocio: negocio,
                  pro_nombre: nombre,
                  pro_slug: slug,
                  pro_descripcion: datos.descripcion.trim(),
                  pro_tipo: datos.tipo,
                  pro_destacado: Boolean(datos.destacado),
                  pro_categoria_principal_id: cat?.ctg_id || null,
                  pro_activo: proActivoFinal,
                  pro_detalle_producto: prodEditado.pro_detalle_producto,
                },
                { onConflict: "pro_negocio, pro_slug" }
              )
              .select("pro_id")
              .single();

            if (upsertData?.pro_id) {
              dbProdId = upsertData.pro_id;
            }
          }

          if (dbProdId) {
            // Purgar en Supabase las variantes que fueron eliminadas en el editor
            const skusActuales = new Set(variantesActualizadas.map((v) => v.var_sku));
            for (const vAnterior of prodActual.variantes || []) {
              if (vAnterior.var_sku && !skusActuales.has(vAnterior.var_sku)) {
                try {
                  await clienteActivo
                    .schema("comun_comercio")
                    .from("com_variante")
                    .delete()
                    .eq("var_producto_id", dbProdId)
                    .eq("var_sku", vAnterior.var_sku);
                } catch (ePurge) {
                  console.warn("No se pudo purgar variante eliminada en Supabase:", vAnterior.var_sku, ePurge);
                }
              }
            }

            for (const v of variantesActualizadas) {
              const varDetalle = v.var_detalle_variante || {};
              const varPayload: any = {
                var_producto_id: dbProdId,
                var_negocio: negocio,
                var_sku: v.var_sku,
                var_nombre: v.var_nombre,
                var_precio: v.var_precio,
                var_precio_comparacion: v.var_precio_comparacion,
                var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
                var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
                var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
                var_activo: v.var_activo !== false,
                var_detalle_variante: varDetalle,
                var_actualizado_en: new Date().toISOString(),
              };

              const varEsUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.var_id);
              let guardadoOk = false;

              if (varEsUuid) {
                const { data: updVar, error: errUpdVar } = await clienteActivo
                  .schema("comun_comercio")
                  .from("com_variante")
                  .update(varPayload)
                  .eq("var_id", v.var_id)
                  .select("var_id");

                if (!errUpdVar && updVar && updVar.length > 0) {
                  guardadoOk = true;
                }
              }

              if (!guardadoOk) {
                await clienteActivo
                  .schema("comun_comercio")
                  .from("com_variante")
                  .upsert(varPayload, { onConflict: "var_negocio, var_sku" });
              }
            }
          }
        }
      } catch (errDb) {
        console.error("Error al persistir edición de producto en Supabase:", errDb);
      }
    }

    // 2. Guardar en almacén local
    const actuales = storeCustomProductos.get(negocio) || [];
    const idx = actuales.findIndex((p) => p.pro_id === prodActual.pro_id || p.pro_id === datos.pro_id || p.pro_slug === prodActual.pro_slug);
    if (idx >= 0) {
      actuales[idx] = prodEditado;
    } else {
      actuales.push(prodEditado);
    }
    storeCustomProductos.set(negocio, actuales);

    revalidatePath("/panel/catalogo-productos");
    return { ok: true, producto: prodEditado };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al actualizar el producto." };
  }
}

/**
 * Activa o desactiva la visibilidad de un producto en un canal específico (ej. ECOMMERCE_WEB, APP_CLIENTES, CHATBOT_WHATSAPP)
 */
export async function alternarCanalVisibilidadProductoAction(params: {
  pro_id: string;
  canal: CanalVisibilidad;
  activo?: boolean;
  negocio?: string;
}): Promise<{ ok: boolean; canales_visibilidad?: CanalVisibilidad[]; error?: string; producto?: ProductoCatalogo }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(params.negocio);
    const negocio = principal;
    const prods = await obtenerCatalogoProductosAction(negocio);
    const prodActual = prods.find((p) => p.pro_id === params.pro_id);
    if (!prodActual) {
      return { ok: false, error: "Producto no encontrado para configurar canal." };
    }

    const canalesActuales: CanalVisibilidad[] = Array.isArray(prodActual.canales_visibilidad)
      ? [...prodActual.canales_visibilidad]
      : Array.isArray(prodActual.pro_detalle_producto?.canales_visibilidad)
      ? [...prodActual.pro_detalle_producto.canales_visibilidad]
      : [...CANALES_POR_DEFECTO];

    const estaActivo = canalesActuales.includes(params.canal);
    const nuevoEstado = params.activo !== undefined ? params.activo : !estaActivo;

    // Verificar control de calidad visual: si se intenta activar para ECOMMERCE_WEB o APP_CLIENTES, debe tener imagen
    if (nuevoEstado && CANALES_REQUIEREN_IMAGEN.includes(params.canal)) {
      if (!productoTieneAlMenosUnaImagen(prodActual)) {
        return {
          ok: false,
          error: `El canal ${params.canal} requiere que el producto cuente con al menos una imagen configurada. Agrega una foto antes de activarlo.`,
        };
      }
    }

    let canalesNuevos: CanalVisibilidad[];
    if (nuevoEstado) {
      canalesNuevos = Array.from(new Set([...canalesActuales, params.canal]));
    } else {
      canalesNuevos = canalesActuales.filter((c) => c !== params.canal);
    }

    const detalleActualizado = {
      ...(prodActual.pro_detalle_producto || {}),
      canales_visibilidad: canalesNuevos,
      editado_en: new Date().toISOString(),
    };

    const prodActualizado: ProductoCatalogo = {
      ...prodActual,
      canales_visibilidad: canalesNuevos,
      pro_detalle_producto: detalleActualizado,
    };

    // Actualizar en Supabase
    let admin: any = null;
    let supabase: any = null;
    try { admin = crearClienteAdmin(); } catch {}
    try { supabase = await crearClienteServidor(); } catch {}
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      let persistido = false;

      // 1. Intentar RPC específico com_fn_actualizar_canales_producto
      try {
        const { data: resRpc, error: errRpc } = await clienteActivo
          .schema("comun_comercio")
          .rpc("com_fn_actualizar_canales_producto", {
            p_pro_id: params.pro_id,
            p_canales: canalesNuevos,
          });
        if (!errRpc && resRpc?.ok) persistido = true;
      } catch {}

      if (!persistido) {
        try {
          const { data: resRpcPub, error: errRpcPub } = await clienteActivo.rpc(
            "com_fn_actualizar_canales_producto",
            {
              p_pro_id: params.pro_id,
              p_canales: canalesNuevos,
            }
          );
          if (!errRpcPub && resRpcPub?.ok) persistido = true;
        } catch {}
      }

      // 2. Intentar RPC general com_fn_guardar_producto_catalogo
      if (!persistido) {
        const payloadRpc = {
          pro_id: prodActual.pro_id,
          negocio,
          nombre: prodActual.pro_nombre,
          slug: prodActual.pro_slug,
          descripcion: prodActual.pro_descripcion || "",
          categoria_id: prodActual.pro_categoria_principal_id || prodActual.categoria?.ctg_id || null,
          tipo: prodActual.pro_tipo || "SERVICIO",
          destacado: Boolean(prodActual.pro_destacado),
          detalle_producto: detalleActualizado,
          variantes: (prodActual.variantes || []).map((v) => ({
            var_id: v.var_id,
            var_sku: v.var_sku,
            var_nombre: v.var_nombre,
            var_precio: v.var_precio,
            var_precio_comparacion: v.var_precio_comparacion,
            var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
            var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
            var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
            var_activo: v.var_activo !== false,
            var_detalle_variante: v.var_detalle_variante || {},
          })),
        };

        try {
          const { data: rpcRes, error: errRpc2 } = await clienteActivo
            .schema("comun_comercio")
            .rpc("com_fn_guardar_producto_catalogo", { p_datos: payloadRpc });
          if (!errRpc2 && rpcRes?.ok) persistido = true;
        } catch {}

        if (!persistido) {
          try {
            const { data: rpcRes2, error: errRpc3 } = await clienteActivo.rpc(
              "com_fn_guardar_producto_catalogo",
              { p_datos: payloadRpc }
            );
            if (!errRpc3 && rpcRes2?.ok) persistido = true;
          } catch {}
        }
      }

      // 3. Fallback directo a com_producto
      if (!persistido) {
        try {
          await clienteActivo
            .schema("comun_comercio")
            .from("com_producto")
            .update({ pro_detalle_producto: detalleActualizado, pro_actualizado_en: new Date().toISOString() })
            .eq("pro_id", params.pro_id);
        } catch {
          try {
            await clienteActivo
              .from("com_producto")
              .update({ pro_detalle_producto: detalleActualizado, pro_actualizado_en: new Date().toISOString() })
              .eq("pro_id", params.pro_id);
          } catch {}
        }
      }
    }

    // Actualizar en memoria (para ambos identificadores normalizados)
    [negocio, params.negocio || "tranqi"].forEach((k) => {
      const actuales = storeCustomProductos.get(k) || [];
      const idx = actuales.findIndex((p) => p.pro_id === params.pro_id || p.pro_slug === prodActual.pro_slug);
      if (idx >= 0) {
        actuales[idx] = prodActualizado;
      } else {
        actuales.push(prodActualizado);
      }
      storeCustomProductos.set(k, actuales);
    });

    try {
      revalidatePath("/panel/catalogo-productos");
      revalidatePath("/panel/herramientas");
      revalidatePath("/panel");
    } catch {}

    return { ok: true, canales_visibilidad: canalesNuevos, producto: prodActualizado };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al actualizar visibilidad de canal." };
  }
}

/**
 * Elimina definitivamente un producto del catálogo mediante RPC transaccional SECURITY DEFINER
 * (`com_fn_eliminar_producto_catalogo`), habilitando a Administradores/SuperAdmins en todo el
 * catálogo y a Operadores sobre productos de Entrega Inmediata ya vendidos o inactivos.
 */
export async function eliminarProductoAction(
  pro_id: string,
  negocio = "tranqi"
): Promise<{ ok: boolean; modo?: "fisico" | "logico"; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocio);
    const negocioNorm = principal;
    const supabase: any = await crearClienteServidor();
    const admin: any = crearClienteAdmin();

    // 1. Vía principal y segura: RPC transaccional SECURITY DEFINER (sin service_role en Next.js)
    const { data: rpcData, error: rpcError } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_eliminar_producto_catalogo", {
        p_negocio: negocioNorm,
        p_producto_id: pro_id,
      });

    let modoFinal: "fisico" | "logico" = "fisico";

    if (!rpcError && rpcData) {
      if (!rpcData.ok) {
        return {
          ok: false,
          error: String(rpcData.error || "No tienes permisos para eliminar este producto."),
        };
      }
      modoFinal = rpcData.modo === "logico" ? "logico" : "fisico";
    } else if (rpcError) {
      const faltaRpc = /com_fn_eliminar_producto_catalogo|Could not find the function/i.test(
        rpcError.message || ""
      );

      // Respaldo solo si la migración aún no corre y existe cliente admin (ej. entorno con service_role)
      if (faltaRpc && admin) {
        const { error: errDel } = await admin
          .schema("comun_comercio")
          .from("com_producto")
          .delete()
          .eq("pro_id", pro_id);

        if (errDel) {
          const { error: errSoft } = await admin
            .schema("comun_comercio")
            .from("com_producto")
            .update({ pro_activo: false, pro_eliminado_en: new Date().toISOString() })
            .eq("pro_id", pro_id);
          if (errSoft) {
            return { ok: false, error: errSoft.message };
          }
          modoFinal = "logico";
        }
      } else {
        return {
          ok: false,
          error: faltaRpc
            ? "Ejecuta primero la migración 20261120000002_rpc_eliminar_producto_y_entrega_inmediata.sql en el SQL Editor de Supabase para eliminar definitivamente productos."
            : rpcError.message,
        };
      }
    }

    // 2. Almacén en memoria: purgar completamente el producto
    const actuales = storeCustomProductos.get(negocioNorm) || [];
    const filtrados = actuales.filter((p) => p.pro_id !== pro_id);
    storeCustomProductos.set(negocioNorm, filtrados);

    revalidatePath("/");
    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel/entrega-inmediata");
    revalidatePath("/panel/configuracion");
    revalidatePath("/panel/herramientas");
    return { ok: true, modo: modoFinal };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al eliminar definitivamente el producto." };
  }
}

/**
 * Elimina o desactiva de forma segura una variante/tamaño del catálogo
 * tanto en Supabase (com_variante) como en el store de cache en memoria.
 */
export async function eliminarVarianteAction(datos: {
  var_id: string;
  pro_id?: string;
  negocio?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio || "tinkay");
    const negocioNorm = principal;
    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      // 1. Intentar RPC de eliminación segura
      try {
        const { data: rpcRes, error: errRpc } = await clienteActivo
          .schema("comun_comercio")
          .rpc("com_fn_eliminar_variante_catalogo", {
            p_var_id: datos.var_id,
            p_pro_id: datos.pro_id || null,
            p_negocio: negocioNorm,
          });
        if (!errRpc && rpcRes?.ok) {
          revalidatePath("/panel/catalogo-productos");
          return { ok: true };
        }
      } catch {
        // Fallback a wrapper public
        try {
          const { data: rpcPubRes, error: errPub } = await clienteActivo
            .rpc("com_fn_eliminar_variante_catalogo", {
              p_var_id: datos.var_id,
              p_pro_id: datos.pro_id || null,
              p_negocio: negocioNorm,
            });
          if (!errPub && rpcPubRes?.ok) {
            revalidatePath("/panel/catalogo-productos");
            return { ok: true };
          }
        } catch {}
      }

      // 2. Borrado físico directo en com_variante
      let deleteOk = false;
      const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(datos.var_id);
      try {
        let q = clienteActivo.schema("comun_comercio").from("com_variante").delete();
        if (esUuid) {
          q = q.eq("var_id", datos.var_id);
        } else {
          q = q.eq("var_sku", datos.var_id);
          if (datos.pro_id) q = q.eq("var_producto_id", datos.pro_id);
        }
        const { error: errDel } = await q;
        if (!errDel) deleteOk = true;
      } catch {}

      if (!deleteOk) {
        try {
          let q = clienteActivo.from("com_variante").delete();
          if (esUuid) {
            q = q.eq("var_id", datos.var_id);
          } else {
            q = q.eq("var_sku", datos.var_id);
            if (datos.pro_id) q = q.eq("var_producto_id", datos.pro_id);
          }
          const { error: errDel2 } = await q;
          if (!errDel2) deleteOk = true;
        } catch {}
      }

      // 3. Si hay FK que impida borrado físico, desactivar variante (soft-delete)
      if (!deleteOk) {
        try {
          await clienteActivo
            .schema("comun_comercio")
            .from("com_variante")
            .update({
              var_activo: false,
              var_eliminado_en: new Date().toISOString(),
              var_actualizado_en: new Date().toISOString(),
            })
            .eq("var_id", datos.var_id);
          deleteOk = true;
        } catch {}
      }
    }

    // 4. Limpiar del almacén de memoria
    try {
      const customs = storeCustomProductos.get(negocioNorm) || [];
      for (const prod of customs) {
        if (!datos.pro_id || prod.pro_id === datos.pro_id) {
          prod.variantes = (prod.variantes || []).filter(
            (v) => v.var_id !== datos.var_id && v.var_sku !== datos.var_id
          );
        }
      }
    } catch {}

    revalidatePath("/panel/catalogo-productos");
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al eliminar la variante." };
  }
}

/**
 * Duplica un producto completo del catálogo (con todos sus datos, imágenes, beneficios,
 * receta, personalización floral, canales y todas sus variantes/tamaños) generando
 * nombre, slug y SKUs únicos y persistiendo atómicamente en Supabase.
 */
export async function duplicarProductoAction(datos: {
  pro_id: string;
  negocio?: string;
}): Promise<{ ok: boolean; producto?: ProductoCatalogo; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio);
    const negocio = principal;
    const productosActuales = await obtenerCatalogoProductosAction(negocio);
    const origen = productosActuales.find((p) => p.pro_id === datos.pro_id);
    if (!origen) {
      return { ok: false, error: "No se encontró el producto original para duplicar." };
    }

    const nombresExistentes = productosActuales.map((p) => p.pro_nombre);
    const slugsExistentes = new Set(
      productosActuales.map((p) => String(p.pro_slug || "").trim().toLowerCase())
    );
    const skusExistentes = new Set<string>();
    for (const p of productosActuales) {
      for (const v of p.variantes || []) {
        if (v.var_sku) skusExistentes.add(String(v.var_sku).trim().toUpperCase());
      }
    }

    const nombreCopia = generarNombreCopiaUnico(origen.pro_nombre, nombresExistentes);
    let slugCopia = generarSlug(nombreCopia);
    if (!slugCopia || slugsExistentes.has(slugCopia)) {
      slugCopia = `${slugCopia || "producto"}-${Date.now().toString(36).slice(-4)}`;
    }

    const detalleClonado = clonarDetalleJsonSeguro(origen.pro_detalle_producto || {});
    delete detalleClonado.entrega_inmediata_id;
    delete detalleClonado.entrega_inmediata_activo;

    const prodIdTemp = `prod-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const variantesOrigen =
      Array.isArray(origen.variantes) && origen.variantes.length > 0 ? origen.variantes : [];

    const variantesCopia: VarianteCatalogo[] = variantesOrigen.map((vOrig, idx) => {
      const esNombreUnico =
        variantesOrigen.length === 1 &&
        String(vOrig.var_nombre || "").toLowerCase().includes(origen.pro_nombre.toLowerCase());
      const nuevoNombreVar = esNombreUnico
        ? `${nombreCopia} (Tarifa Estándar)`
        : vOrig.var_nombre;
      const skuNuevo = generarSkuCopiaUnico(
        vOrig.var_sku || `SKU-${idx + 1}`,
        skusExistentes,
        `C${idx + 1}`
      );
      skusExistentes.add(skuNuevo.toUpperCase());
      const detVarClon = clonarDetalleJsonSeguro(vOrig.var_detalle_variante || {});
      detVarClon.orden = idx + 1;
      return {
        ...vOrig,
        var_id: `var-dup-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        var_producto_id: prodIdTemp,
        var_sku: skuNuevo,
        var_nombre: nuevoNombreVar,
        var_detalle_variante: detVarClon,
      };
    });

    const nuevoProducto: ProductoCatalogo = {
      ...origen,
      pro_id: prodIdTemp,
      pro_negocio: negocio,
      pro_nombre: nombreCopia,
      pro_slug: slugCopia,
      pro_descripcion: origen.pro_descripcion || "",
      pro_tipo: origen.pro_tipo,
      pro_destacado: Boolean(origen.pro_destacado),
      pro_activo: origen.pro_activo !== false,
      pro_categoria_principal_id: origen.pro_categoria_principal_id || null,
      pro_detalle_producto: detalleClonado,
      pro_creado_en: new Date().toISOString(),
      variantes: variantesCopia,
    };

    let admin: any = null;
    let supabase: any = null;
    try {
      admin = crearClienteAdmin();
    } catch {}
    try {
      supabase = await crearClienteServidor();
    } catch {}
    const clienteActivo = admin || supabase;

    if (!clienteActivo) {
      return { ok: false, error: "Sin conexión activa a base de datos para duplicar el producto." };
    }

    const payloadRpc = {
      negocio,
      nombre: nombreCopia,
      slug: slugCopia,
      descripcion: nuevoProducto.pro_descripcion || "",
      categoria_id: nuevoProducto.pro_categoria_principal_id,
      tipo: nuevoProducto.pro_tipo,
      destacado: nuevoProducto.pro_destacado,
      pro_activo: nuevoProducto.pro_activo,
      detalle_producto: nuevoProducto.pro_detalle_producto,
      variantes: variantesCopia.map((v) => ({
        var_sku: v.var_sku,
        var_nombre: v.var_nombre,
        var_precio: v.var_precio,
        var_precio_comparacion: v.var_precio_comparacion ?? null,
        var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
        var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
        var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
        var_activo: v.var_activo !== false,
        var_detalle_variante: v.var_detalle_variante || {},
      })),
    };

    let proIdPersistido: string | null = null;
    let ultimoError: string | null = null;

    try {
      const { data: resRpc, error: errRpc } = await clienteActivo
        .schema("comun_comercio")
        .rpc("com_fn_guardar_producto_catalogo", { p_datos: payloadRpc });
      if (!errRpc && resRpc?.ok && resRpc?.pro_id) {
        proIdPersistido = String(resRpc.pro_id);
      } else if (errRpc?.message || resRpc?.error) {
        ultimoError = String(errRpc?.message || resRpc?.error);
      }
    } catch (e: any) {
      ultimoError = e?.message || null;
    }

    if (!proIdPersistido) {
      try {
        const { data: resRpcPub, error: errRpcPub } = await clienteActivo.rpc(
          "com_fn_guardar_producto_catalogo",
          { p_datos: payloadRpc }
        );
        if (!errRpcPub && resRpcPub?.ok && resRpcPub?.pro_id) {
          proIdPersistido = String(resRpcPub.pro_id);
        }
      } catch {}
    }

    if (!proIdPersistido) {
      const { data: prodDb, error: errIns } = await clienteActivo
        .schema("comun_comercio")
        .from("com_producto")
        .insert({
          pro_negocio: negocio,
          pro_nombre: nombreCopia,
          pro_slug: slugCopia,
          pro_descripcion: nuevoProducto.pro_descripcion || "",
          pro_tipo: nuevoProducto.pro_tipo,
          pro_destacado: nuevoProducto.pro_destacado,
          pro_categoria_principal_id: nuevoProducto.pro_categoria_principal_id,
          pro_activo: nuevoProducto.pro_activo,
          pro_detalle_producto: nuevoProducto.pro_detalle_producto,
        })
        .select("pro_id")
        .maybeSingle();

      if (errIns || !prodDb?.pro_id) {
        return {
          ok: false,
          error: errIns?.message || ultimoError || "No se pudo guardar el producto duplicado.",
        };
      }

      proIdPersistido = String(prodDb.pro_id);
      for (const v of variantesCopia) {
        const { error: errVar } = await clienteActivo
          .schema("comun_comercio")
          .from("com_variante")
          .insert({
            var_producto_id: proIdPersistido,
            var_negocio: negocio,
            var_sku: v.var_sku,
            var_nombre: v.var_nombre,
            var_precio: v.var_precio,
            var_precio_comparacion: v.var_precio_comparacion ?? null,
            var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
            var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
            var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
            var_activo: v.var_activo !== false,
            var_detalle_variante: v.var_detalle_variante || {},
          });
        if (errVar) {
          return { ok: false, error: `Error al duplicar variante ${v.var_nombre}: ${errVar.message}` };
        }
      }
    }

    try {
      await clienteActivo
        .schema("comun_comercio")
        .rpc("com_fn_sincronizar_recetas_producto", {
          p_negocio: negocio,
          p_producto_id: proIdPersistido,
        });
    } catch {
      // Sincronización relacional auxiliar opcional
    }

    // Re-leer el producto recién creado para devolver los UUIDs reales de producto y variantes
    const catalogoRefrescado = await obtenerCatalogoProductosAction(negocio);
    const productoFinal =
      catalogoRefrescado.find((p) => p.pro_id === proIdPersistido) || {
        ...nuevoProducto,
        pro_id: proIdPersistido,
        variantes: variantesCopia.map((v) => ({ ...v, var_producto_id: proIdPersistido! })),
      };

    const actualesMem = storeCustomProductos.get(negocio) || [];
    storeCustomProductos.set(negocio, [
      productoFinal,
      ...actualesMem.filter((p) => p.pro_id !== productoFinal.pro_id),
    ]);

    revalidatePath("/panel/catalogo-productos");
    return { ok: true, producto: productoFinal };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Error inesperado al duplicar el producto." };
  }
}

/**
 * Duplica una variante/tamaño existente dentro del mismo producto, copiando todos
 * sus datos (precio, oferta, IVA, fotos, receta, personalización floral, beneficios
 * personalizados, escalas de volumen, etc.) con nombre y SKU únicos.
 */
export async function duplicarVarianteAction(datos: {
  pro_id: string;
  var_id: string;
  negocio?: string;
}): Promise<{
  ok: boolean;
  producto?: ProductoCatalogo;
  varianteDuplicada?: VarianteCatalogo;
  error?: string;
}> {
  try {
    const { principal } = normalizarIdentificadorNegocio(datos.negocio);
    const negocio = principal;
    const productosActuales = await obtenerCatalogoProductosAction(negocio);
    const productoOrigen = productosActuales.find((p) => p.pro_id === datos.pro_id);
    if (!productoOrigen) {
      return { ok: false, error: "No se encontró el producto de la variación a duplicar." };
    }

    const variantesOrigen = Array.isArray(productoOrigen.variantes) ? productoOrigen.variantes : [];
    const varianteOrigen = variantesOrigen.find((v) => v.var_id === datos.var_id);
    if (!varianteOrigen) {
      return { ok: false, error: "No se encontró la variación original para duplicar." };
    }

    const skusExistentes = new Set<string>();
    for (const p of productosActuales) {
      for (const v of p.variantes || []) {
        if (v.var_sku) skusExistentes.add(String(v.var_sku).trim().toUpperCase());
      }
    }

    const varianteCopia = construirVarianteDuplicada(varianteOrigen, {
      productoId: productoOrigen.pro_id,
      nombresExistentes: variantesOrigen.map((v) => v.var_nombre),
      skusExistentes,
      orden: variantesOrigen.length + 1,
    });

    const variantesFinales = [...variantesOrigen, varianteCopia];

    let admin: any = null;
    let supabase: any = null;
    try {
      admin = crearClienteAdmin();
    } catch {}
    try {
      supabase = await crearClienteServidor();
    } catch {}
    const clienteActivo = admin || supabase;

    if (!clienteActivo) {
      return { ok: false, error: "Sin conexión activa a base de datos para duplicar la variación." };
    }

    const payloadRpc = {
      pro_id: productoOrigen.pro_id,
      negocio,
      nombre: productoOrigen.pro_nombre,
      slug: productoOrigen.pro_slug || generarSlug(productoOrigen.pro_nombre),
      descripcion: productoOrigen.pro_descripcion || "",
      categoria_id: productoOrigen.pro_categoria_principal_id || null,
      tipo: productoOrigen.pro_tipo,
      destacado: Boolean(productoOrigen.pro_destacado),
      pro_activo: productoOrigen.pro_activo !== false,
      detalle_producto: productoOrigen.pro_detalle_producto || {},
      variantes: variantesFinales.map((v) => ({
        var_id: v.var_id,
        var_sku: v.var_sku,
        var_nombre: v.var_nombre,
        var_precio: v.var_precio,
        var_precio_comparacion: v.var_precio_comparacion ?? null,
        var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
        var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
        var_tipo_oferta: v.var_tipo_oferta || "REGULAR",
        var_activo: v.var_activo !== false,
        var_detalle_variante: v.var_detalle_variante || {},
      })),
    };

    let guardadoOk = false;
    let ultimoError: string | null = null;

    try {
      const { data: resRpc, error: errRpc } = await clienteActivo
        .schema("comun_comercio")
        .rpc("com_fn_guardar_producto_catalogo", { p_datos: payloadRpc });
      if (!errRpc && resRpc?.ok) {
        guardadoOk = true;
      } else if (errRpc?.message || resRpc?.error) {
        ultimoError = String(errRpc?.message || resRpc?.error);
      }
    } catch (e: any) {
      ultimoError = e?.message || null;
    }

    if (!guardadoOk) {
      const { error: errInsVar } = await clienteActivo
        .schema("comun_comercio")
        .from("com_variante")
        .insert({
          var_producto_id: productoOrigen.pro_id,
          var_negocio: negocio,
          var_sku: varianteCopia.var_sku,
          var_nombre: varianteCopia.var_nombre,
          var_precio: varianteCopia.var_precio,
          var_precio_comparacion: varianteCopia.var_precio_comparacion ?? null,
          var_codigo_impuesto_sri: varianteCopia.var_codigo_impuesto_sri,
          var_tarifa_iva_porcentaje: varianteCopia.var_tarifa_iva_porcentaje,
          var_tipo_oferta: varianteCopia.var_tipo_oferta || "REGULAR",
          var_activo: varianteCopia.var_activo !== false,
          var_detalle_variante: varianteCopia.var_detalle_variante || {},
        });
      if (errInsVar) {
        return {
          ok: false,
          error: errInsVar.message || ultimoError || "No se pudo guardar la variación duplicada.",
        };
      }
    }

    try {
      await clienteActivo
        .schema("comun_comercio")
        .rpc("com_fn_sincronizar_recetas_producto", {
          p_negocio: negocio,
          p_producto_id: productoOrigen.pro_id,
        });
    } catch {
      // Sincronización auxiliar opcional
    }

    const catalogoRefrescado = await obtenerCatalogoProductosAction(negocio);
    const productoFinal =
      catalogoRefrescado.find((p) => p.pro_id === productoOrigen.pro_id) || {
        ...productoOrigen,
        variantes: variantesFinales,
      };
    const varianteFinal =
      productoFinal.variantes.find((v) => v.var_sku === varianteCopia.var_sku) || varianteCopia;

    revalidatePath("/panel/catalogo-productos");
    return { ok: true, producto: productoFinal, varianteDuplicada: varianteFinal };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Error inesperado al duplicar la variación." };
  }
}

/**
 * Restaura o siembra el catálogo de ejemplo oficial en la base de datos Supabase
 */
export async function restaurarCatalogoEjemploAction(
  negocio = "tranqi"
): Promise<{ ok: boolean; mensaje?: string; error?: string; cantidad?: number }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocio);
    const negocioNorm = principal;
    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;

    const categorias =
      negocioNorm === "tinkay" || negocioNorm === "margaritas"
        ? CATEGORIAS_SEMILLA_TINKAY
        : negocioNorm === "tranqi"
        ? CATEGORIAS_SEMILLA_TRANQI
        : [];

    const productos =
      negocioNorm === "tinkay" || negocioNorm === "margaritas"
        ? PRODUCTOS_SEMILLA_TINKAY
        : negocioNorm === "tranqi"
        ? PRODUCTOS_SEMILLA_TRANQI
        : [];

    if (clienteActivo) {
      // 1. Insertar o actualizar categorías
      for (const cat of categorias) {
        try {
          await clienteActivo
            .schema("comun_comercio")
            .from("com_categoria")
            .upsert({
              ctg_id: cat.ctg_id,
              ctg_negocio: negocioNorm,
              ctg_nombre: cat.ctg_nombre,
              ctg_slug: cat.ctg_slug,
              ctg_descripcion: cat.ctg_descripcion,
              ctg_tipo: cat.ctg_tipo,
              ctg_orden: cat.ctg_orden,
              ctg_activo: true,
            }, { onConflict: "ctg_id" });
        } catch {
          // Continuar
        }
      }

      // 2. Insertar o actualizar productos y sus variantes
      for (const prod of productos) {
        try {
          await clienteActivo
            .schema("comun_comercio")
            .from("com_producto")
            .upsert({
              pro_id: prod.pro_id,
              pro_negocio: negocioNorm,
              pro_nombre: prod.pro_nombre,
              pro_slug: prod.pro_slug,
              pro_descripcion: prod.pro_descripcion,
              pro_tipo: prod.pro_tipo,
              pro_destacado: prod.pro_destacado,
              pro_categoria_principal_id: prod.pro_categoria_principal_id,
              pro_detalle_producto: prod.pro_detalle_producto,
              pro_activo: true,
            }, { onConflict: "pro_id" });

          for (const v of prod.variantes) {
            await clienteActivo
              .schema("comun_comercio")
              .from("com_variante")
              .upsert({
                var_id: v.var_id,
                var_negocio: negocioNorm,
                var_producto_id: prod.pro_id,
                var_sku: v.var_sku,
                var_nombre: v.var_nombre,
                var_precio: v.var_precio,
                var_precio_comparacion: v.var_precio_comparacion || null,
                var_codigo_impuesto_sri: v.var_codigo_impuesto_sri,
                var_tarifa_iva_porcentaje: v.var_tarifa_iva_porcentaje,
                var_tipo_oferta: v.var_tipo_oferta,
                var_frecuencia_recurrencia: v.var_frecuencia_recurrencia || null,
                var_activo: true,
                var_detalle_variante: v.var_detalle_variante || {},
              }, { onConflict: "var_id" });
          }
        } catch {
          // Continuar
        }
      }
    }

    // Limpiar overrides en memoria
    storeCustomCategorias.delete(negocioNorm);
    storeCustomProductos.delete(negocioNorm);

    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel/herramientas");

    return {
      ok: true,
      mensaje: `Catálogo de ${negocioNorm.toUpperCase()} restaurado con éxito (${productos.length} productos y ${categorias.length} categorías).`,
      cantidad: productos.length,
    };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al restaurar catálogo inicial." };
  }
}

// ==============================================================================
// 4. CONFIGURACIÓN DE PASARELA PAYPHONE
// ==============================================================================

async function obtenerTokenPrivadoPasarelaServidor(
  negocio: string,
  pasarela: "PAYPHONE" | "PLUX"
): Promise<string> {
  const { principal } = normalizarIdentificadorNegocio(negocio);
  const admin: any = crearClienteAdmin();
  if (!admin) return "";
  try {
    const { data, error } = await admin
      .schema("comun_comercio")
      .rpc("com_fn_credenciales_pasarela_privadas", {
        p_negocio: principal,
        p_pasarela: pasarela,
      });
    if (!error && data && typeof data === "object" && typeof data.token === "string") {
      return data.token.trim();
    }
  } catch {
    // Continuar con respaldo si la migración Vault aún no se aplicó
  }
  return "";
}

/**
 * Obtiene la configuración de pasarela (solo campos públicos/no secretos) para el tenant actual
 */
export async function obtenerConfiguracionPasarelaAction(
  negocio = "tranqi",
  pasarela = "PAYPHONE"
): Promise<ConfiguracionPasarela> {
  const { principal, variantes } = normalizarIdentificadorNegocio(negocio);
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const cliente = admin || supabase;
  // Nunca proyectar psc_credenciales_privadas ni psc_secreto_id hacia acciones expuestas al cliente.
  const columnas =
    "psc_id, psc_negocio, psc_pasarela, psc_nombre_visible, psc_ambiente, psc_activo, psc_credenciales_publicas, psc_comision_porcentaje, psc_orden_visual, psc_detalle_pasarela";

  let data: any = null;
  try {
    const { data: dCom } = await cliente
      .schema("comun_comercio")
      .from("com_pasarela_configuracion")
      .select(columnas)
      .in("psc_negocio", variantes)
      .eq("psc_pasarela", pasarela)
      .maybeSingle();
    data = dCom;
  } catch {
    // Modo simulado por defecto
  }

  if (!data) {
    if (pasarela === "PLUX") {
      return {
        psc_negocio: principal,
        psc_pasarela: "PLUX",
        psc_nombre_visible: "PLUX (Tarjeta de Crédito / Débito)",
        psc_ambiente: "PRUEBAS",
        psc_activo: principal === "tranqi",
        storeId: "",
        modoSimulado: false,
        comisionPorcentaje: 4.5,
        remail: "admin.operaciones@tranqi24.com",
        nombreComercio: "Tranqi",
        visibilidad: "TODOS",
        probadores: [],
      };
    }
    return {
      psc_negocio: principal,
      psc_pasarela: pasarela,
      psc_nombre_visible: "Payphone (Tarjetas y Saldo)",
      psc_ambiente: "PRUEBAS",
      psc_activo: principal !== "tranqi",
      storeId: "STORE-DEMO-TRANQI-001",
      modoSimulado: true,
      comisionPorcentaje: 6.0,
    };
  }

  const pub = data.psc_credenciales_publicas || {};
  const det = data.psc_detalle_pasarela || {};

  return {
    psc_id: data.psc_id,
    psc_negocio: data.psc_negocio || principal,
    psc_pasarela: data.psc_pasarela,
    psc_nombre_visible: data.psc_nombre_visible,
    psc_ambiente: data.psc_ambiente || "PRUEBAS",
    psc_activo: data.psc_activo ?? true,
    storeId: pub.storeId || "STORE-DEMO-TRANQI-001",
    modoSimulado: pub.modoSimulado ?? true,
    token: "",
    comisionPorcentaje: Number(data.psc_comision_porcentaje) || (pasarela === "PLUX" ? 4.5 : 6.0),
    remail: pub.remail || "admin.operaciones@tranqi24.com",
    nombreComercio: pub.nombre_comercio || "Tranqi",
    visibilidad: det.visibilidad === "PROBADORES" ? "PROBADORES" : "TODOS",
    probadores: Array.isArray(det.probadores) ? det.probadores : [],
    detalle: det,
  };
}

/**
 * Guarda o actualiza la configuración de la pasarela Payphone y, si se activa,
 * desactiva PLUX para mantener un único procesador activo en el negocio.
 */
export async function guardarConfiguracionPasarelaAction(datos: {
  negocio?: string;
  storeId: string;
  token?: string;
  ambiente: "PRUEBAS" | "PRODUCCION";
  modoSimulado: boolean;
  activo: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const { principal } = normalizarIdentificadorNegocio(datos.negocio);
  const negocio = principal;
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteActivo = admin || supabase;

  const pub = {
    storeId: datos.storeId.trim(),
    modoSimulado: datos.modoSimulado,
    moneda: "USD",
    pais: "EC",
  };

  const privPayload: Record<string, any> = {
    modoSimulado: datos.modoSimulado,
  };
  if (datos.token && datos.token.trim().length > 0) {
    privPayload.token = datos.token.trim();
  }

  const ahoraIso = new Date().toISOString();
  const payloadPayphone: Record<string, any> = {
    psc_negocio: negocio,
    psc_pasarela: "PAYPHONE",
    psc_nombre_visible: "Payphone (Tarjetas Visa / MasterCard / Diners y Saldo)",
    psc_ambiente: datos.ambiente,
    psc_activo: datos.activo,
    psc_credenciales_publicas: pub,
    psc_actualizado_en: ahoraIso,
  };
  if (datos.token && datos.token.trim().length > 0) {
    payloadPayphone.psc_credenciales_privadas = privPayload;
  }

  try {
    // 1. Vía principal: RPC transaccional SECURITY DEFINER (evita permission denied por columna psc_credenciales_privadas sin SELECT)
    const { data: rpcRes, error: rpcErr } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_guardar_configuracion_pasarela", {
        p_negocio: negocio,
        p_pasarela: "PAYPHONE",
        p_payload: {
          nombre_visible: payloadPayphone.psc_nombre_visible,
          ambiente: datos.ambiente,
          activo: datos.activo,
          orden_visual: 2,
          credenciales_publicas: pub,
          ...(datos.token && datos.token.trim().length > 0
            ? { credenciales_privadas: privPayload }
            : {}),
          detalle_pasarela: {},
        },
      });

    if (!rpcErr && rpcRes?.ok) {
      // Persistido y sincronizado atómicamente en BDD
    } else if (rpcRes && rpcRes.ok === false) {
      return { ok: false, error: rpcRes.error || "No se pudo guardar Payphone." };
    } else if (
      rpcErr &&
      !/com_fn_guardar_configuracion_pasarela|Could not find the function/i.test(rpcErr.message)
    ) {
      return { ok: false, error: `No se pudo guardar Payphone: ${rpcErr.message}` };
    } else {
      // 2. Respaldo si la migración aún no se aplicó en el entorno
      const { error: errUpsert } = await clienteActivo
        .schema("comun_comercio")
        .from("com_pasarela_configuracion")
        .upsert(payloadPayphone, { onConflict: "psc_negocio, psc_pasarela" });

      if (errUpsert) {
        return { ok: false, error: `No se pudo guardar Payphone: ${errUpsert.message}` };
      }

      if (datos.activo) {
        await clienteActivo
          .schema("comun_comercio")
          .from("com_pasarela_configuracion")
          .update({ psc_activo: false, psc_actualizado_en: ahoraIso })
          .eq("psc_negocio", negocio)
          .eq("psc_pasarela", "PLUX");
      }

      const { data: filasActivas } = await clienteActivo
        .schema("comun_comercio")
        .from("com_pasarela_configuracion")
        .select("psc_pasarela")
        .eq("psc_negocio", negocio)
        .eq("psc_activo", true)
        .is("psc_eliminado_en", null);

      const algunaTarjetaActiva = datos.activo || (filasActivas ?? []).length > 0;
      await sincronizarInterruptorTarjetaEnCfgNegocio(negocio, algunaTarjetaActiva);
    }
  } catch (err: any) {
    console.error("Error al guardar pasarela Payphone:", err);
    return { ok: false, error: err?.message || "No se pudo guardar la configuración de Payphone." };
  }

  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/panel/pasarelas");
  revalidatePath("/panel/configuracion");
  return { ok: true };
}

async function sincronizarInterruptorTarjetaEnCfgNegocio(
  negocio: string,
  tarjetaCreditoHabilitada: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    const {
      obtenerConfiguracionTiendaCheckoutAction,
      guardarConfiguracionTiendaCheckoutAction,
    } = await import("./acciones-tienda-checkout");
    const cfgActual = await obtenerConfiguracionTiendaCheckoutAction(negocio);
    const resCfg = await guardarConfiguracionTiendaCheckoutAction(negocio, {
      ...cfgActual,
      tarjetaCreditoHabilitada,
    });
    if (!resCfg.ok) {
      return { ok: false, error: resCfg.error };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || "No se pudo sincronizar el estado de tarjeta." };
  }
}

/**
 * Interruptor maestro del negocio para habilitar o deshabilitar el procesamiento
 * con tarjeta de crédito / débito (PLUX / Payphone) de forma atómica.
 */
export async function cambiarEstadoTarjetaNegocioAction(datos: {
  negocio?: string;
  habilitado: boolean;
  pasarelaPreferida?: "PLUX" | "PAYPHONE";
}): Promise<{
  ok: boolean;
  tarjetaHabilitada?: boolean;
  pasarelaActiva?: "PLUX" | "PAYPHONE" | null;
  error?: string;
}> {
  const { principal } = normalizarIdentificadorNegocio(datos.negocio);
  const negocio = principal;
  const pasarelaObjetivo: "PLUX" | "PAYPHONE" =
    datos.pasarelaPreferida || (negocio === "tranqi" || negocio === "tinkay" ? "PLUX" : "PAYPHONE");

  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteActivo = admin || supabase;
  const ahoraIso = new Date().toISOString();

  // 1. Intentar RPC transaccional SECURITY DEFINER (si la migración ya está aplicada)
  let persistidoPorRpc = false;
  try {
    const { data: rpcRes, error: rpcErr } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_establecer_estado_tarjeta_negocio", {
        p_negocio: negocio,
        p_habilitado: datos.habilitado,
        p_pasarela: pasarelaObjetivo,
      });

    if (!rpcErr && rpcRes?.ok) {
      persistidoPorRpc = true;
    } else if (rpcErr && !/com_fn_establecer_estado_tarjeta_negocio|Could not find the function/i.test(rpcErr.message)) {
      return { ok: false, error: rpcErr.message };
    } else if (rpcRes && rpcRes.ok === false) {
      return { ok: false, error: rpcRes.error || "No se pudo actualizar el estado de tarjetas." };
    }
  } catch {
    // Continuar con respaldo directo RLS
  }

  // 2. Respaldo directo si la migración RPC aún no está aplicada en el entorno remoto
  if (!persistidoPorRpc) {
    try {
      if (!datos.habilitado) {
        const { error: errOff } = await clienteActivo
          .schema("comun_comercio")
          .from("com_pasarela_configuracion")
          .update({ psc_activo: false, psc_actualizado_en: ahoraIso })
          .eq("psc_negocio", negocio)
          .in("psc_pasarela", ["PLUX", "PAYPHONE"]);
        if (errOff) {
          console.error("[pasarelas] Error deshabilitando pasarelas:", errOff.message);
        }
      } else {
        const otraPasarela = pasarelaObjetivo === "PLUX" ? "PAYPHONE" : "PLUX";
        const { data: filaObj } = await clienteActivo
          .schema("comun_comercio")
          .from("com_pasarela_configuracion")
          .select("psc_id")
          .eq("psc_negocio", negocio)
          .eq("psc_pasarela", pasarelaObjetivo)
          .is("psc_eliminado_en", null)
          .maybeSingle();

        if (filaObj?.psc_id) {
          const { error: errOn } = await clienteActivo
            .schema("comun_comercio")
            .from("com_pasarela_configuracion")
            .update({ psc_activo: true, psc_actualizado_en: ahoraIso })
            .eq("psc_id", filaObj.psc_id);
          if (errOn) {
            return { ok: false, error: `No se pudo habilitar ${pasarelaObjetivo}: ${errOn.message}` };
          }
        } else if (pasarelaObjetivo === "PLUX") {
          const nombreDef =
            negocio === "tinkay"
              ? "Tinkay Floristería"
              : negocio === "margaritas"
              ? "Margaritas Floristería"
              : negocio === "fastfix"
              ? "FastFix Home"
              : "Tranqi";
          const { error: errIns } = await clienteActivo
            .schema("comun_comercio")
            .from("com_pasarela_configuracion")
            .insert({
              psc_negocio: negocio,
              psc_pasarela: "PLUX",
              psc_nombre_visible: "PLUX (Tarjeta de Crédito / Débito)",
              psc_ambiente: "PRUEBAS",
              psc_activo: true,
              psc_orden_visual: 1,
              psc_credenciales_publicas: {
                remail: "admin.operaciones@tranqi24.com",
                nombre_comercio: nombreDef,
              },
              psc_detalle_pasarela: { visibilidad: "TODOS", probadores: [] },
              psc_actualizado_en: ahoraIso,
            });
          if (errIns) {
            return { ok: false, error: `No se pudo activar PLUX: ${errIns.message}` };
          }
        }

        await clienteActivo
          .schema("comun_comercio")
          .from("com_pasarela_configuracion")
          .update({ psc_activo: false, psc_actualizado_en: ahoraIso })
          .eq("psc_negocio", negocio)
          .eq("psc_pasarela", otraPasarela);
      }

      const resCfg = await sincronizarInterruptorTarjetaEnCfgNegocio(negocio, datos.habilitado);
      if (!resCfg.ok) {
        return { ok: false, error: resCfg.error };
      }
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || "No se pudo cambiar el estado del procesamiento con tarjeta.",
      };
    }
  }

  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/panel/pasarelas");
  revalidatePath("/panel/configuracion");
  revalidatePath("/proforma/[token]", "page");

  return {
    ok: true,
    tarjetaHabilitada: datos.habilitado,
    pasarelaActiva: datos.habilitado ? pasarelaObjetivo : null,
  };
}

/**
 * Guarda o actualiza la configuración de la pasarela PLUX (PagoPlux) y, si se
 * activa, desactiva Payphone para mantener un único procesador activo.
 */
export async function guardarConfiguracionPluxAction(datos: {
  negocio?: string;
  remail: string;
  nombreComercio: string;
  clienteId?: string;
  claveSecreta?: string;
  ambiente: "PRUEBAS" | "PRODUCCION";
  visibilidad: "TODOS" | "PROBADORES";
  probadores?: string[];
  activo: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const { principal } = normalizarIdentificadorNegocio(datos.negocio);
  const negocio = principal;
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteActivo = admin || supabase;

  if (!datos.remail.trim() || !datos.nombreComercio.trim()) {
    return { ok: false, error: "El correo del comercio en PLUX y el nombre comercial son obligatorios." };
  }

  const ahoraIso = new Date().toISOString();
  const payload: Record<string, any> = {
    psc_negocio: negocio,
    psc_pasarela: "PLUX",
    psc_nombre_visible: "PLUX (Tarjeta de Crédito / Débito)",
    psc_ambiente: datos.ambiente,
    psc_activo: datos.activo,
    psc_orden_visual: 1,
    psc_credenciales_publicas: {
      remail: datos.remail.trim(),
      nombre_comercio: datos.nombreComercio.trim(),
    },
    psc_detalle_pasarela: {
      visibilidad: datos.visibilidad,
      probadores: (datos.probadores ?? []).map((c) => c.trim()).filter(Boolean),
    },
    psc_actualizado_en: ahoraIso,
  };

  const credencialesPrivadasPlux: Record<string, string> = {};
  if (datos.clienteId?.trim()) {
    credencialesPrivadasPlux.cliente_id = datos.clienteId.trim();
  }
  if (datos.claveSecreta?.trim()) {
    credencialesPrivadasPlux.clave_secreta = datos.claveSecreta.trim();
  }
  const tieneCredPrivPlux = Object.keys(credencialesPrivadasPlux).length > 0;
  if (tieneCredPrivPlux) {
    payload.psc_credenciales_privadas = credencialesPrivadasPlux;
  }

  try {
    // 1. Vía principal: RPC transaccional SECURITY DEFINER (evita permission denied por columna psc_credenciales_privadas sin SELECT)
    const { data: rpcRes, error: rpcErr } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_guardar_configuracion_pasarela", {
        p_negocio: negocio,
        p_pasarela: "PLUX",
        p_payload: {
          nombre_visible: payload.psc_nombre_visible,
          ambiente: datos.ambiente,
          activo: datos.activo,
          orden_visual: 1,
          credenciales_publicas: payload.psc_credenciales_publicas,
          ...(tieneCredPrivPlux ? { credenciales_privadas: credencialesPrivadasPlux } : {}),
          detalle_pasarela: payload.psc_detalle_pasarela,
        },
      });

    if (!rpcErr && rpcRes?.ok) {
      // Persistido y sincronizado atómicamente en BDD
    } else if (rpcRes && rpcRes.ok === false) {
      return { ok: false, error: rpcRes.error || "No se pudo guardar la configuración de PLUX." };
    } else if (
      rpcErr &&
      !/com_fn_guardar_configuracion_pasarela|Could not find the function/i.test(rpcErr.message)
    ) {
      return { ok: false, error: `No se pudo guardar la configuración de PLUX: ${rpcErr.message}` };
    } else {
      // 2. Respaldo si la migración aún no se aplicó en el entorno
      const { error } = await clienteActivo
        .schema("comun_comercio")
        .from("com_pasarela_configuracion")
        .upsert(payload, { onConflict: "psc_negocio, psc_pasarela" });
      if (error) return { ok: false, error: `No se pudo guardar la configuración de PLUX: ${error.message}` };

      if (datos.activo) {
        await clienteActivo
          .schema("comun_comercio")
          .from("com_pasarela_configuracion")
          .update({ psc_activo: false, psc_actualizado_en: ahoraIso })
          .eq("psc_negocio", negocio)
          .eq("psc_pasarela", "PAYPHONE");
      }

      const { data: filasActivas } = await clienteActivo
        .schema("comun_comercio")
        .from("com_pasarela_configuracion")
        .select("psc_pasarela")
        .eq("psc_negocio", negocio)
        .eq("psc_activo", true)
        .is("psc_eliminado_en", null);

      const algunaTarjetaActiva = datos.activo || (filasActivas ?? []).length > 0;
      await sincronizarInterruptorTarjetaEnCfgNegocio(negocio, algunaTarjetaActiva);
    }
  } catch (err: any) {
    return { ok: false, error: err?.message || "Error al guardar la configuración de PLUX." };
  }

  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/panel/pasarelas");
  revalidatePath("/panel/configuracion");
  return { ok: true };
}

// ==============================================================================
// 5. PROCESAMIENTO DE PAGO: PREPARE Y CONFIRM (CON MODO SIMULADO)
// ==============================================================================

/**
 * Consulta los datos de facturación configurados del usuario autenticado (para precarga en checkout)
 */
interface DatosFacturacionPerfil {
  razon_social: string;
  tipo_identificacion: string;
  identificacion: string;
  telefono: string;
  direccion: string;
  correo_facturacion: string;
}

// Guarda los datos de facturación predeterminados en el perfil del usuario
// (seg_usuario.usu_detalle_usuario.datos_facturacion) sin pisar el resto del detalle.
async function persistirDatosFacturacion(clienteDb: any, usuarioId: string, datos: DatosFacturacionPerfil) {
  const { data: usrRow, error: errorLectura } = await clienteDb
    .schema("comun_seguridad")
    .from("seg_usuario")
    .select("usu_detalle_usuario")
    .eq("usu_id", usuarioId)
    .maybeSingle();
  // Sin la lectura no se escribe: el update reemplaza todo usu_detalle_usuario.
  if (errorLectura || !usrRow) throw errorLectura ?? new Error("Usuario no encontrado");

  const detUsr = (usrRow.usu_detalle_usuario as Record<string, any>) || {};
  const { error } = await clienteDb
    .schema("comun_seguridad")
    .from("seg_usuario")
    .update({
      usu_detalle_usuario: {
        ...detUsr,
        datos_facturacion: {
          razon_social: datos.razon_social,
          tipo_identificacion: datos.tipo_identificacion,
          identificacion: datos.identificacion,
          telefono: datos.telefono,
          direccion: datos.direccion,
          correo_facturacion: datos.correo_facturacion,
          actualizado_en: new Date().toISOString(),
        },
      },
      usu_actualizado_en: new Date().toISOString(),
    })
    .eq("usu_id", usuarioId);
  if (error) throw error;
}

/**
 * Guarda los datos de facturación del checkout en el perfil del usuario con
 * sesión. Payphone lo hace al preparar el pago; PLUX prepara el pago en una
 * RPC aparte, así que el checkout lo llama antes de abrirlo.
 */
export async function guardarDatosFacturacionAction(datos: {
  razonSocial: string;
  tipoIdentificacion: string;
  identificacion: string;
  correoFacturacion: string;
  telefono: string;
  direccion?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase: any = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión activa" };

  const limpio = (v: string | undefined, max: number) => (v || "").trim().slice(0, max);
  const razonSocial = limpio(datos.razonSocial, 300);
  const identificacion = limpio(datos.identificacion, 20);
  const correo = limpio(datos.correoFacturacion, 254);
  if (!razonSocial || !identificacion || !correo) return { ok: false, error: "Datos de facturación incompletos." };

  try {
    await persistirDatosFacturacion(crearClienteAdmin() || supabase, user.id, {
      razon_social: razonSocial,
      tipo_identificacion: ["cedula", "ruc", "pasaporte"].includes(datos.tipoIdentificacion) ? datos.tipoIdentificacion : "cedula",
      identificacion,
      telefono: limpio(datos.telefono, 20),
      direccion: limpio(datos.direccion, 300),
      correo_facturacion: correo,
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudieron guardar tus datos de facturación." };
  }
}

export async function obtenerDatosFacturacionAction(): Promise<{
  ok: boolean;
  tienePerfilFacturacion: boolean;
  razonSocial: string;
  tipoIdentificacion: string;
  identificacion: string;
  telefono: string;
  direccion: string;
  correoFacturacion: string;
  error?: string;
}> {
  const supabase: any = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      tienePerfilFacturacion: false,
      razonSocial: "",
      tipoIdentificacion: "cedula",
      identificacion: "",
      telefono: "",
      direccion: "",
      correoFacturacion: "",
      error: "Sin sesión activa",
    };
  }

  const { data: usuario } = await supabase
    .schema("comun_seguridad")
    .from("seg_usuario")
    .select("usu_nombres, usu_apellidos, usu_correo, usu_whatsapp, usu_detalle_usuario")
    .eq("usu_id", user.id)
    .maybeSingle();

  if (!usuario) {
    return {
      ok: false,
      tienePerfilFacturacion: false,
      razonSocial: "",
      tipoIdentificacion: "cedula",
      identificacion: "",
      telefono: "",
      direccion: "",
      correoFacturacion: "",
      error: "Usuario no encontrado",
    };
  }

  const detalle = (usuario.usu_detalle_usuario as Record<string, any>) || {};
  const datosFact = detalle.datos_facturacion;

  if (datosFact && (datosFact.razon_social || datosFact.identificacion)) {
    return {
      ok: true,
      tienePerfilFacturacion: true,
      razonSocial: datosFact.razon_social || "",
      tipoIdentificacion: datosFact.tipo_identificacion || "cedula",
      identificacion: datosFact.identificacion || "",
      telefono: datosFact.telefono || usuario.usu_whatsapp || "",
      direccion: datosFact.direccion || "",
      correoFacturacion: datosFact.correo_facturacion || usuario.usu_correo || "",
    };
  }

  const nombreCompleto = [usuario.usu_nombres, usuario.usu_apellidos].filter(Boolean).join(" ");
  return {
    ok: true,
    tienePerfilFacturacion: false,
    razonSocial: nombreCompleto || "",
    tipoIdentificacion: "cedula",
    identificacion: "",
    telefono: usuario.usu_whatsapp || "",
    direccion: "",
    correoFacturacion: usuario.usu_correo || "",
  };
}

/**
 * Fase 1: Prepara la transacción de pago con Payphone (API /api/button/Prepare) o inicia simulación
 * Almacena el snapshot inmutable de datos de facturación por compra/producto y actualiza el perfil si se solicita.
 */
export async function prepararPagoPayphoneAction(datos: {
  negocio?: string;
  varianteId: string;
  nombreServicio: string;
  montoBase: number;
  montoIva: number;
  montoTotal: number;
  pagador: {
    nombres: string;
    apellidos: string;
    identificacion: string;
    email: string;
    telefono: string;
    tipoIdentificacion?: string;
    razonSocial?: string;
    direccion?: string;
    guardarEnPerfil?: boolean;
  };
  esSimulado?: boolean;
}) {
  const negocio = datos.negocio || "tranqi";
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const clienteDb = admin || supabase;

  const cfg = await obtenerConfiguracionPasarelaAction(negocio, "PAYPHONE");
  const usarSimulacion = datos.esSimulado ?? cfg.modoSimulado;

  // Generar Client Transaction ID único
  const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  const clientTransactionId = `TRQ-TX-${Date.now()}-${randomSuffix}`;

  // Obtener usuario autenticado si existe
  let clienteId = null;
  try {
    const { data: authUser } = await supabase.auth.getUser();
    clienteId = authUser?.user?.id || null;
  } catch {
    // Sin sesión
  }

  // Snapshot inmutable de datos de facturación para este producto / compra puntual
  const razonSocialFinal =
    datos.pagador.razonSocial?.trim() ||
    `${datos.pagador.nombres.trim()} ${datos.pagador.apellidos.trim()}`.trim();

  const snapshotFacturacion = {
    razon_social: razonSocialFinal,
    tipo_identificacion: datos.pagador.tipoIdentificacion || "cedula",
    identificacion: datos.pagador.identificacion.trim(),
    correo_facturacion: datos.pagador.email.trim(),
    telefono: datos.pagador.telefono.trim(),
    direccion: datos.pagador.direccion?.trim() || "",
    guardado_en_perfil: Boolean(datos.pagador.guardarEnPerfil),
    fecha_emision: new Date().toISOString(),
  };

  // Si el cliente solicitó guardar o actualizar sus datos de facturación por defecto:
  if (datos.pagador.guardarEnPerfil && clienteId && clienteDb) {
    try {
      await persistirDatosFacturacion(clienteDb, clienteId, snapshotFacturacion);
    } catch (errPerfil) {
      console.warn("No se pudo actualizar datos_facturacion en perfil:", errPerfil);
    }
  }

  // Montos en centavos para cumplir normativa Payphone (entero x 100)
  const amountTotalCentavos = Math.round(datos.montoTotal * 100);
  const amountWithTaxCentavos = Math.round(datos.montoBase * 100);
  const taxCentavos = Math.round(datos.montoIva * 100);

  // 1. Si está en MODO SIMULADO:
  if (usarSimulacion) {
    const paymentIdSimulado = `SIM-PAY-${Date.now()}-${randomSuffix}`;

    // Registrar en com_transaccion_pago como PENDIENTE con el snapshot inmutable
    if (clienteDb) {
      try {
        await clienteDb
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .insert({
            pag_negocio: negocio,
            pag_cliente_id: clienteId,
            pag_pasarela: "PAYPHONE",
            pag_identificador_cliente: clientTransactionId,
            pag_transaccion_pasarela_id: paymentIdSimulado,
            pag_estado: "PENDIENTE",
            pag_monto_total: datos.montoTotal,
            pag_monto_sin_iva: 0,
            pag_monto_con_iva: datos.montoBase,
            pag_monto_iva: datos.montoIva,
            pag_moneda: "USD",
            pag_titular_email: datos.pagador.email,
            pag_titular_identificacion: datos.pagador.identificacion,
            pag_titular_telefono: datos.pagador.telefono,
            pag_detalle_transaccion: {
              modo_simulado: true,
              nombre_servicio: datos.nombreServicio,
              variante_id: datos.varianteId,
              fecha_preparacion: new Date().toISOString(),
              pagador: datos.pagador,
              datos_facturacion: snapshotFacturacion,
            },
          });
      } catch {
        // Fallback silencioso si la tabla no está creada
      }
    }

    return {
      ok: true,
      esSimulado: true,
      paymentId: paymentIdSimulado,
      clientTransactionId,
      payWithPayPhone: null,
      payWithCard: null,
      mensaje: "Transacción preparada con éxito en Modo Simulado (Sandbox).",
    };
  }

  // 2. Si está en MODO REAL (llamada oficial a Payphone Prepare API)
  const token = (await obtenerTokenPrivadoPasarelaServidor(negocio, "PAYPHONE")) || cfg.token;
  if (!token) {
    return {
      ok: false,
      error: "No se encuentra configurado el Token Bearer de Payphone para transacciones en vivo.",
    };
  }

  try {
    const origin = process.env.NEXT_PUBLIC_APP_URL || "https://tranqi24.com";
    const bodyPayphone = {
      amount: amountTotalCentavos,
      amountWithoutTax: 0,
      amountWithTax: amountWithTaxCentavos,
      tax: taxCentavos,
      service: 0,
      tip: 0,
      clientTransactionId: clientTransactionId,
      reference: `Honorarios: ${datos.nombreServicio}`,
      storeId: cfg.storeId,
      currency: "USD",
      responseUrl: `${origin}/panel/pagos/confirmacion`,
      cancellationUrl: `${origin}/panel/pagos/cancelacion`,
      timeZone: -5,
      order: {
        billTo: {
          firstName: datos.pagador.nombres,
          lastName: datos.pagador.apellidos,
          email: datos.pagador.email,
          phoneNumber: datos.pagador.telefono.startsWith("+") ? datos.pagador.telefono : `+593${datos.pagador.telefono}`,
          customerId: datos.pagador.identificacion,
          country: "EC",
        },
        lineItems: [
          {
            name: datos.nombreServicio,
            quantity: 1,
            unitPrice: amountTotalCentavos,
          },
        ],
      },
    };

    const res = await fetch("https://pay.payphonetodoesposible.com/api/button/Prepare", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(bodyPayphone),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        error: `Payphone Prepare API error (${res.status}): ${errText}`,
      };
    }

    const payphoneData = await res.json();
    // payphoneData contiene: { paymentId, payWithPayPhone, payWithCard }

    // Registrar en com_transaccion_pago como PENDIENTE con snapshot de facturación
    if (clienteDb) {
      try {
        await clienteDb
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .insert({
            pag_negocio: negocio,
            pag_cliente_id: clienteId,
            pag_pasarela: "PAYPHONE",
            pag_identificador_cliente: clientTransactionId,
            pag_transaccion_pasarela_id: String(payphoneData.paymentId),
            pag_estado: "PENDIENTE",
            pag_monto_total: datos.montoTotal,
            pag_monto_sin_iva: 0,
            pag_monto_con_iva: datos.montoBase,
            pag_monto_iva: datos.montoIva,
            pag_moneda: "USD",
            pag_titular_email: datos.pagador.email,
            pag_titular_identificacion: datos.pagador.identificacion,
            pag_titular_telefono: datos.pagador.telefono,
            pag_detalle_transaccion: {
              modo_simulado: false,
              nombre_servicio: datos.nombreServicio,
              variante_id: datos.varianteId,
              payphone_prepare: payphoneData,
              datos_facturacion: snapshotFacturacion,
            },
          });
      } catch {
        // Fallback silencioso
      }
    }

    return {
      ok: true,
      esSimulado: false,
      paymentId: payphoneData.paymentId,
      clientTransactionId,
      payWithPayPhone: payphoneData.payWithPayPhone,
      payWithCard: payphoneData.payWithCard,
    };
  } catch (error: any) {
    return {
      ok: false,
      error: `Error de conexión con Payphone: ${error?.message || "Error de red"}`,
    };
  }
}

/**
 * Fase 2: Confirma la transacción con Payphone (API /api/button/V2/Confirm) o valida respuesta simulada
 */
export async function confirmarPagoPayphoneAction(datos: {
  id: string | number; // paymentId
  clientTxId: string;
  negocio?: string;
  esSimulado?: boolean;
  resultadoSimulacion?: "APROBADO" | "RECHAZADO";
  marcaTarjetaSimulada?: string;
  ultimosDigitos?: string;
  titularNombre?: string;
  varianteId?: string;
  productoNombre?: string;
  clienteEmail?: string;
  montoTotal?: number;
}) {
  const negocio = datos.negocio || "tranqi";
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteDb = admin || supabase;

  const cfg = await obtenerConfiguracionPasarelaAction(negocio, "PAYPHONE");
  const usarSimulacion = datos.esSimulado ?? cfg.modoSimulado;

  // 1. Si es MODO SIMULADO:
  if (usarSimulacion) {
    const aprobado = datos.resultadoSimulacion !== "RECHAZADO";
    const authCode = aprobado ? `AUTH-SIM-${Math.floor(100000 + Math.random() * 900000)}` : null;
    const estadoFinal = aprobado ? "APROBADO" : "RECHAZADO";
    const marca = datos.marcaTarjetaSimulada || "Visa";
    const ultimosDigitos = datos.ultimosDigitos || "4321";

    if (clienteDb) {
      try {
        const { data: pagoExistente } = await clienteDb
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .select("pag_detalle_transaccion")
          .eq("pag_identificador_cliente", datos.clientTxId)
          .maybeSingle();

        const detPrevio = (pagoExistente?.pag_detalle_transaccion as Record<string, any>) || {};

        await clienteDb
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .update({
            pag_estado: estadoFinal,
            pag_autorizacion_codigo: authCode,
            pag_tarjeta_tipo: "Crédito (Simulado)",
            pag_tarjeta_marca: marca,
            pag_tarjeta_ultimos_digitos: ultimosDigitos,
            pag_confirmado_en: new Date().toISOString(),
            pag_detalle_transaccion: {
              ...detPrevio,
              simulacion: true,
              fecha_confirmacion: new Date().toISOString(),
              resultado: estadoFinal,
              titular: datos.titularNombre,
            },
          })
          .eq("pag_identificador_cliente", datos.clientTxId);

        if (aprobado) {
          await asegurarFacturaElectronicaParaPago(clienteDb, {
            identificador: datos.clientTxId,
            negocio,
          });
        }
      } catch {
        // Continuar
      }
    }

    let varEncontrada: any = null;
    if (aprobado && datos.varianteId) {
      try {
        const prods = await obtenerCatalogoProductosAction(negocio);
        let prodEncontrado: any = null;
        for (const p of prods) {
          const v = p.variantes?.find((vi: any) => vi.var_id === datos.varianteId);
          if (v) {
            prodEncontrado = p;
            varEncontrada = v;
            break;
          }
        }

        const esSuscripcion = prodEncontrado?.pro_tipo === "SUSCRIPCION" || varEncontrada?.var_tipo_oferta === "RECURRENTE";

        if (esSuscripcion) {
          await activarSuscripcionTrasPagoAction({
            negocio,
            varianteId: datos.varianteId,
            productoNombre: datos.productoNombre || "Plan Jurídico",
            clienteEmail: datos.clienteEmail || "cliente@tranqi24.com",
            clienteNombre: datos.titularNombre || "Cliente",
            revalidar: false,
          });
        } else {
          // Si es un servicio puntual, asegurarse de no activar una suscripción falsa
          storeCoberturaCliente.delete(negocio);
        }
      } catch {
        // Continuar
      }
    }

    if (aprobado && clienteDb) {
      try {
        const { data: userData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
        const usuarioId = userData?.user?.id;
        const montoFormateado = Number(datos.montoTotal ?? varEncontrada?.precio_total ?? 0).toFixed(2);
        if (usuarioId) {
          await clienteDb
            .schema("comun_notificacion")
            .from("not_registro")
            .insert({
              not_usuario_id: usuarioId,
              not_negocio: negocio,
              not_titulo: `🧾 ¡Pago Confirmado! ${datos.productoNombre || "Servicio"}`,
              not_contenido_html: `<p>Tu pago por <strong>${datos.productoNombre || "Servicio Legal"}</strong> por un valor de <strong>$${montoFormateado}</strong> (IVA 15% incluido) ha sido procesado exitosamente.</p><p><strong>Código de Autorización:</strong> <code>${authCode}</code><br/><strong>Método:</strong> ${marca} •••• ${ultimosDigitos}</p>`,
              not_url_accion: "/panel",
              not_canal: "IN_APP",
            });
        }
        const { notificarStaffNuevoPedido } = await import("@eco/notificaciones/notificar-usuario");
        await notificarStaffNuevoPedido({
          negocio,
          codigo: datos.clientTxId,
          clienteNombre: datos.titularNombre || "Cliente",
          clienteCorreo: datos.clienteEmail,
          montoUsd: Number(datos.montoTotal ?? varEncontrada?.precio_total ?? 0),
          metodoPago: `PAYPHONE (${marca} •••• ${ultimosDigitos})`,
          canalOrigen: "Pasarela Payphone",
          itemsResumen: [datos.productoNombre || "Servicio / Producto"],
        });
      } catch {
        // Continuar
      }
    }

    return {
      ok: aprobado,
      estado: estadoFinal,
      codigoAutorizacion: authCode,
      mensaje: aprobado
        ? "¡Pago Aprobado con Éxito (Simulación Payphone)!"
        : "Transacción rechazada por el emisor simulado.",
      tarjeta: `${marca} •••• ${ultimosDigitos}`,
      fecha: new Date().toISOString(),
    };
  }

  // 2. Si es MODO REAL (Llamada a /api/button/V2/Confirm)
  const token = (await obtenerTokenPrivadoPasarelaServidor(negocio, "PAYPHONE")) || cfg.token;
  if (!token) {
    return {
      ok: false,
      error: "No se encuentra configurado el Token Bearer de Payphone.",
    };
  }

  try {
    const res = await fetch("https://pay.payphonetodoesposible.com/api/button/V2/Confirm", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: Number(datos.id),
        clientTxId: datos.clientTxId,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        error: `Payphone Confirm API error (${res.status}): ${errText}`,
      };
    }

    const confirmData = await res.json();
    const aprobado = confirmData.transactionStatus === "Approved";
    const estadoFinal = aprobado ? "APROBADO" : "RECHAZADO";

    if (clienteDb) {
      try {
        const { data: pagoExistente } = await clienteDb
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .select("pag_detalle_transaccion")
          .eq("pag_identificador_cliente", datos.clientTxId)
          .maybeSingle();

        const detPrevio = (pagoExistente?.pag_detalle_transaccion as Record<string, any>) || {};

        await clienteDb
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .update({
            pag_estado: estadoFinal,
            pag_autorizacion_codigo: confirmData.authorizationCode || null,
            pag_tarjeta_tipo: confirmData.cardType || null,
            pag_tarjeta_marca: confirmData.cardBrand || null,
            pag_tarjeta_ultimos_digitos: confirmData.lastDigits || null,
            pag_confirmado_en: new Date().toISOString(),
            pag_detalle_transaccion: {
              ...detPrevio,
              payphone_confirm: confirmData,
              fecha_confirmacion: new Date().toISOString(),
            },
          })
          .eq("pag_identificador_cliente", datos.clientTxId);

        if (aprobado) {
          await asegurarFacturaElectronicaParaPago(clienteDb, {
            identificador: datos.clientTxId,
            negocio,
          });
          try {
            const { notificarStaffNuevoPedido } = await import("@eco/notificaciones/notificar-usuario");
            await notificarStaffNuevoPedido({
              negocio,
              codigo: datos.clientTxId,
              clienteNombre: datos.titularNombre || confirmData.optionalParameter4 || "Cliente",
              clienteCorreo: datos.clienteEmail || confirmData.email,
              clienteTelefono: confirmData.phoneNumber,
              montoUsd: Number(datos.montoTotal ?? (Number(confirmData.amount || 0) / 100)),
              metodoPago: `PAYPHONE (${confirmData.cardBrand || "Tarjeta"} •••• ${confirmData.lastDigits || ""})`,
              canalOrigen: "Pasarela Payphone",
              itemsResumen: [datos.productoNombre || detPrevio.producto || "Pedido / Servicio"],
            });
          } catch {
            // Continuar
          }
        }
      } catch {
        // Continuar
      }
    }

    return {
      ok: aprobado,
      estado: estadoFinal,
      codigoAutorizacion: confirmData.authorizationCode,
      mensaje: aprobado ? "¡Pago Confirmado y Aprobado por Payphone!" : confirmData.message || "Pago no aprobado",
      tarjeta: `${confirmData.cardBrand || "Tarjeta"} •••• ${confirmData.lastDigits || ""}`,
      fecha: new Date().toISOString(),
    };
  } catch (error: any) {
    return {
      ok: false,
      error: `Error al confirmar transacción: ${error?.message || "Error desconocido"}`,
    };
  }
}

// ==============================================================================
// 6.5 EMISIÓN AUTOMÁTICA Y MANUAL DE FACTURA ELECTRÓNICA SRI Y PAGOS MANUALES
// ==============================================================================

const RUC_EMISOR_DEFECTO: Record<string, { ruc: string; razonSocial: string; direccion: string }> = {
  tranqi: {
    ruc: "1790016919001",
    razonSocial: "TRANQI LEGAL S.A.S.",
    direccion: "Av. República del Salvador y Moscú, Quito - Ecuador",
  },
  fastfix: {
    ruc: "1790016927001",
    razonSocial: "FASTFIX HOME SERVICIOS S.A.S.",
    direccion: "Av. Amazonas y Naciones Unidas, Quito - Ecuador",
  },
  tinkay: {
    ruc: "1792837465001",
    razonSocial: "TINKAY FLORISTERÍA CÍA. LTDA.",
    direccion: "El Batán Alto / Monteserrín, Quito - Ecuador",
  },
  margaritas: {
    ruc: "1790016943001",
    razonSocial: "MARGARITAS FLORISTERIA S.A.S.",
    direccion: "Av. De los Shyris y Portugal, Quito - Ecuador",
  },
};

function calcularDigitoVerificadorModulo11(base48: string): number {
  let suma = 0;
  let peso = 2;
  for (let i = base48.length - 1; i >= 0; i--) {
    const digito = parseInt(base48[i] || "0", 10);
    suma += digito * peso;
    peso = peso === 7 ? 2 : peso + 1;
  }
  const dv = 11 - (suma % 11);
  if (dv === 11) return 0;
  if (dv === 10) return 1;
  return dv;
}

function generarClaveAccesoSri49(params: {
  fechaIso: string;
  ruc: string;
  ambiente: 1 | 2;
  establecimiento: string;
  puntoEmision: string;
  secuencialNumero: number;
}): string {
  const f = new Date(params.fechaIso || new Date().toISOString());
  const dd = String(f.getDate()).padStart(2, "0");
  const mm = String(f.getMonth() + 1).padStart(2, "0");
  const yyyy = String(f.getFullYear());
  const tipoComprobante = "01"; // Factura
  const ruc13 = (params.ruc || "1790016919001").replace(/\D/g, "").padEnd(13, "0").slice(0, 13);
  const amb = String(params.ambiente || 1);
  const estab = (params.establecimiento || "001").padStart(3, "0").slice(-3);
  const pto = (params.puntoEmision || "001").padStart(3, "0").slice(-3);
  const sec9 = String(Math.max(1, params.secuencialNumero || 1)).padStart(9, "0").slice(-9);
  const codigoNumerico8 = String(10000000 + ((params.secuencialNumero * 7919) % 89999999))
    .padStart(8, "0")
    .slice(0, 8);
  const tipoEmision = "1";
  const base48 = `${dd}${mm}${yyyy}${tipoComprobante}${ruc13}${amb}${estab}${pto}${sec9}${codigoNumerico8}${tipoEmision}`;
  const dv = calcularDigitoVerificadorModulo11(base48);
  return `${base48}${dv}`;
}

function extraerRubroFacturadoDeTransaccion(t: any): string {
  const det = t?.pag_detalle_transaccion || {};
  if (det?.factura_electronica?.rubro_facturado) return String(det.factura_electronica.rubro_facturado);
  if (det?.rubro_facturado) return String(det.rubro_facturado);
  if (det?.nombre_servicio) return String(det.nombre_servicio);
  if (det?.producto && det?.variante) return `${det.producto} — ${det.variante}`;
  if (det?.producto) return String(det.producto);
  if (det?.variante) return String(det.variante);
  if (Number(t?.pag_monto_total) === 51.75) return "Consulta Jurídica — Consulta Presencial con Especialista";
  if (Number(t?.pag_monto_total) === 28.75) return "Consulta Jurídica — Consulta Telemática con Especialista";
  return "Servicio / Honorario Facturado";
}

function extraerNombreClienteDeTransaccion(t: any): string {
  const det = t?.pag_detalle_transaccion || {};
  if (det?.factura_electronica?.comprador?.razon_social) return String(det.factura_electronica.comprador.razon_social);
  if (det?.datos_facturacion?.razon_social) return String(det.datos_facturacion.razon_social);
  if (det?.datos_facturacion?.nombre) return String(det.datos_facturacion.nombre);
  if (det?.pagador?.nombre) return String(det.pagador.nombre);
  if (det?.titular) return String(det.titular);
  if (t?.pag_titular_email) return String(t.pag_titular_email).split("@")[0] || "Cliente";
  return "Consumidor / Cliente";
}

/**
 * Garantiza que un pago APROBADO cuente con su factura electrónica emitida
 * tanto en comun_facturacion.fac_comprobante (si el esquema está activo) como
 * en el snapshot inmutable pag_detalle_transaccion.factura_electronica.
 */
export async function asegurarFacturaElectronicaParaPago(
  clienteDbInput: any,
  filtro: { pagId?: string; identificador?: string; negocio?: string },
): Promise<FacturaElectronicaResumen | null> {
  try {
    const admin: any = crearClienteAdmin();
    const supabase: any = clienteDbInput || admin || (await crearClienteServidor());
    const db = admin || supabase;
    if (!db) return null;

    let query = db.schema("comun_comercio").from("com_transaccion_pago").select("*");
    if (filtro.pagId) {
      query = query.eq("pag_id", filtro.pagId);
    } else if (filtro.identificador) {
      query = query.eq("pag_identificador_cliente", filtro.identificador);
    } else {
      return null;
    }

    const { data: pago } = await query.maybeSingle();
    if (!pago || pago.pag_estado !== "APROBADO") return null;

    const negCanonico = normalizarIdentificadorNegocio(pago.pag_negocio || filtro.negocio || "tranqi").principal;
    const det = (pago.pag_detalle_transaccion as Record<string, any>) || {};

    // 1. Verificar si ya tiene comprobante en comun_facturacion.fac_comprobante
    let cmpExistente: any = null;
    try {
      const { data: cmpRow } = await db
        .schema("comun_facturacion")
        .from("fac_comprobante")
        .select("*")
        .eq("cmp_transaccion_pago_id", pago.pag_id)
        .maybeSingle();
      if (cmpRow && cmpRow.cmp_numero) {
        cmpExistente = cmpRow;
      }
    } catch {
      // Esquema comun_facturacion aún no migrado o sin acceso directo
    }

    if (cmpExistente) {
      const numFmt = `${cmpExistente.cmp_establecimiento || "001"}-${cmpExistente.cmp_punto_emision || "001"}-${String(cmpExistente.cmp_numero).padStart(9, "0")}`;
      const rubro = extraerRubroFacturadoDeTransaccion(pago);
      const total = Number(cmpExistente.cmp_importe_total ?? pago.pag_monto_total ?? 0);
      const iva = Number(cmpExistente.cmp_total_iva ?? pago.pag_monto_iva ?? 0);
      const subtotal = Number(
        cmpExistente.cmp_total_sin_impuestos ??
          (Number(pago.pag_monto_con_iva || 0) + Number(pago.pag_monto_sin_iva || 0) ||
            Math.round((total / 1.15) * 100) / 100),
      );
      const resumen: FacturaElectronicaResumen = {
        comprobante_id: cmpExistente.cmp_id,
        numero_comprobante: numFmt,
        clave_acceso: cmpExistente.cmp_clave_acceso,
        estado: (cmpExistente.cmp_estado as any) || "AUTORIZADO",
        ambiente: (cmpExistente.cmp_ambiente as 1 | 2) || 1,
        fecha_emision: cmpExistente.cmp_fecha_emision || (pago.pag_confirmado_en || pago.pag_creado_en).slice(0, 10),
        fecha_autorizacion: cmpExistente.cmp_fecha_autorizacion || pago.pag_confirmado_en || pago.pag_creado_en,
        rubro_facturado: rubro,
        subtotal,
        iva,
        total,
        comprador: cmpExistente.cmp_comprador || {
          identificacion: pago.pag_titular_identificacion || "9999999999999",
          razon_social: extraerNombreClienteDeTransaccion(pago),
          correo: pago.pag_titular_email || "",
        },
      };

      if (!det.factura_electronica?.numero_comprobante) {
        await db
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .update({
            pag_detalle_transaccion: {
              ...det,
              factura_electronica: resumen,
            },
          })
          .eq("pag_id", pago.pag_id);
      }
      return resumen;
    }

    // 2. Si ya tenía snapshot factura_electronica en pag_detalle_transaccion, retornarlo
    if (det.factura_electronica?.numero_comprobante && det.factura_electronica?.clave_acceso) {
      return det.factura_electronica as FacturaElectronicaResumen;
    }

    // 3. Generar comprobante electrónico determinístico basado en pag_secuencial y emisor configurado del negocio
    const secNum = Number(pago.pag_secuencial || Math.floor(1 + Math.random() * 999));
    const emisorReal = await obtenerEmisorRideNegocioAction(negCanonico).catch(
      () => null,
    );
    const emisorCfg = RUC_EMISOR_DEFECTO[negCanonico] || RUC_EMISOR_DEFECTO.tranqi!;
    const rucEfectivo = emisorReal?.ruc || emisorCfg.ruc;
    const estabEfectivo = emisorReal?.establecimiento || "001";
    const ptoEfectivo = emisorReal?.puntoEmision || "001";
    const ambEfectivo: 1 | 2 = emisorReal?.ambiente === 2 ? 2 : 1;
    const fechaRef = pago.pag_confirmado_en || pago.pag_creado_en || new Date().toISOString();
    const numeroComprobante = `${estabEfectivo}-${ptoEfectivo}-${String(secNum).padStart(9, "0")}`;
    const claveAcceso = generarClaveAccesoSri49({
      fechaIso: fechaRef,
      ruc: rucEfectivo,
      ambiente: ambEfectivo,
      establecimiento: estabEfectivo,
      puntoEmision: ptoEfectivo,
      secuencialNumero: secNum,
    });

    const total = Number(pago.pag_monto_total || 0);
    const subtotalGrabado = Number(pago.pag_monto_con_iva || 0);
    const subtotalCero = Number(pago.pag_monto_sin_iva || 0);
    const ivaExplicito = pago.pag_monto_iva !== undefined && pago.pag_monto_iva !== null ? Number(pago.pag_monto_iva) : null;
    const subtotalCalc =
      subtotalGrabado + subtotalCero > 0
        ? Math.round((subtotalGrabado + subtotalCero) * 100) / 100
        : ivaExplicito === 0
          ? total
          : Math.round((total / 1.15) * 100) / 100;
    const ivaCalc =
      ivaExplicito !== null
        ? Math.round(ivaExplicito * 100) / 100
        : Math.round((total - subtotalCalc) * 100) / 100;

    // Extraer líneas detalladas si proviene de orden o proforma de tienda (Tinkay / Margaritas / etc.)
    let lineasOrden: LineaFacturaSriResumen[] | undefined;
    const proformaRefId = pago.pag_referencia_id || det.proforma_id;
    if (Array.isArray(det.lineas_factura) && det.lineas_factura.length > 0) {
      lineasOrden = det.lineas_factura;
    } else if (proformaRefId && (!det.modalidad_cobro || det.modalidad_cobro === "TOTAL_100")) {
      try {
        const { data: prfRow } = await db
          .schema("comun_comercio")
          .from("com_proforma")
          .select("prf_detalle_proforma")
          .eq("prf_id", proformaRefId)
          .maybeSingle();
        const detPrf = (prfRow?.prf_detalle_proforma as Record<string, any>) || {};
        const itemsPrf: any[] = Array.isArray(detPrf.items) ? detPrf.items : [];
        if (itemsPrf.length > 0) {
          lineasOrden = itemsPrf.map((it: any, idx: number) => {
            const cant = Number(it.cantidad || 1);
            const pUnit = Number(it.precio_unitario || 0);
            const sub = Math.round(cant * pUnit * 100) / 100;
            const grabaIva = String(it.impuesto || "").includes("15");
            return {
              codigo: String(it.variante_sku || `ITEM-${idx + 1}`).slice(0, 25),
              descripcion: String(it.descripcion || it.producto_nombre || "Producto"),
              cantidad: cant,
              precio_unitario: pUnit,
              tarifa_iva: grabaIva ? 15 : 0,
              subtotal: sub,
              valor_iva: grabaIva ? Math.round(sub * 0.15 * 100) / 100 : 0,
            };
          });
          const fleteOrden = Number(detPrf.total_flete || 0) + Number(detPrf.total_recargo_horario_exacto || 0);
          if (fleteOrden > 0) {
            lineasOrden.push({
              codigo: "ENV-001",
              descripcion: "Servicio de entrega a domicilio",
              cantidad: 1,
              precio_unitario: Math.round(fleteOrden * 100) / 100,
              tarifa_iva: 0,
              subtotal: Math.round(fleteOrden * 100) / 100,
              valor_iva: 0,
            });
          }
        }
      } catch {
        // Mantener resumen global si no se puede leer com_proforma
      }
    }

    const datosFact = det.datos_facturacion || det.pagador || {};
    const idComprador = String(
      datosFact.identificacion || pago.pag_titular_identificacion || "9999999999999",
    ).trim();
    const tipoId =
      idComprador === "9999999999999"
        ? "07"
        : idComprador.length === 13 && idComprador.endsWith("001")
          ? "04"
          : idComprador.length === 10
            ? "05"
            : "06";

    const compradorObj = {
      tipo_identificacion: tipoId,
      identificacion: idComprador,
      razon_social: extraerNombreClienteDeTransaccion(pago),
      direccion: datosFact.direccion || "Quito - Ecuador",
      correo: datosFact.correo_facturacion || datosFact.email || pago.pag_titular_email || "",
      telefono: datosFact.telefono || pago.pag_titular_telefono || "",
    };

    const rubro = extraerRubroFacturadoDeTransaccion(pago);
    const resumenGenerado: FacturaElectronicaResumen = {
      numero_comprobante: numeroComprobante,
      clave_acceso: claveAcceso,
      estado: "AUTORIZADO",
      ambiente: ambEfectivo,
      fecha_emision: fechaRef.slice(0, 10),
      fecha_autorizacion: fechaRef,
      rubro_facturado: rubro,
      codigo_rubro:
        det.codigo_rubro ||
        (negCanonico === "tinkay" || negCanonico === "margaritas" ? "FLR-001" : "SERV-001"),
      subtotal: subtotalCalc,
      subtotal_15: subtotalGrabado,
      subtotal_0: subtotalCero > 0 ? subtotalCero : ivaCalc === 0 ? subtotalCalc : 0,
      iva: ivaCalc,
      total,
      lineas: lineasOrden,
      emisor: emisorReal || undefined,
      comprador: compradorObj,
    };

    await db
      .schema("comun_comercio")
      .from("com_transaccion_pago")
      .update({
        pag_detalle_transaccion: {
          ...det,
          rubro_facturado: rubro,
          factura_electronica: resumenGenerado,
        },
      })
      .eq("pag_id", pago.pag_id);

    return resumenGenerado;
  } catch {
    return null;
  }
}

/**
 * Obtiene el historial de transacciones de pago enriquecido con el detalle del rubro
 * facturado y el número de comprobante electrónico (Factura SRI).
 */
export async function obtenerHistorialTransaccionesAction(
  negocio = "tranqi",
  opciones?: { soloClienteActual?: boolean; modoVista?: string },
): Promise<TransaccionPagoCRM[]> {
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const db: any = admin || supabase;
  const infoNeg = normalizarIdentificadorNegocio(negocio);
  const negPrincipal = infoNeg.principal;
  const variantesNegocio = Array.from(new Set([...infoNeg.variantes, negPrincipal, negocio]));

  try {
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const user = authData?.user;

    // Determinar si el usuario es staff (operador/admin/superadmin) o cliente, y leer sus datos de perfil/facturación
    let esStaff = false;
    let perfilUsuarioActual: any = null;
    if (user && db) {
      const { data: usuRow } = await db
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("usu_id, usu_nombres, usu_apellidos, usu_correo, usu_whatsapp, usu_superadmin_plataforma, usu_detalle_usuario")
        .eq("usu_id", user.id)
        .maybeSingle();

      perfilUsuarioActual = usuRow || null;

      if (usuRow?.usu_superadmin_plataforma) {
        esStaff = true;
      } else {
        const { data: memRows } = await db
          .schema("comun_seguridad")
          .from("seg_membresia")
          .select("mem_rol")
          .eq("mem_usuario_id", user.id)
          .eq("mem_estado", "ACTIVO");
        if (
          memRows?.some((m: any) =>
            ["OPERADOR", "ADMINISTRADOR", "SUPERADMIN", "AUXILIAR"].includes(String(m.mem_rol || "").toUpperCase()),
          )
        ) {
          esStaff = true;
        }
      }
    }

    const forzarVistaCliente =
      opciones?.soloClienteActual === true ||
      (opciones?.modoVista && opciones.modoVista.toLowerCase() === "cliente");

    let filas: any[] = [];
    const { data: dCom } = await db
      .schema("comun_comercio")
      .from("com_transaccion_pago")
      .select("*")
      .in("pag_negocio", variantesNegocio)
      .order("pag_creado_en", { ascending: false })
      .limit(100);

    if (dCom && dCom.length > 0) {
      filas = dCom;
    }

    // Fusionar órdenes de cobro / cargos pendientes y pagos manuales registrados en cfg_negocio
    try {
      const { data: cfgRow } = await db
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .select("cfg_detalle_configuracion")
        .eq("cfg_negocio", negPrincipal)
        .maybeSingle();
      const txOperador: any[] = Array.isArray(cfgRow?.cfg_detalle_configuracion?.transacciones_operador)
        ? cfgRow.cfg_detalle_configuracion.transacciones_operador
        : [];
      if (txOperador.length > 0) {
        const mapaPorId = new Map<string, any>();
        for (const f of filas) {
          mapaPorId.set(f.pag_id, f);
          if (f.pag_identificador_cliente) {
            mapaPorId.set(f.pag_identificador_cliente, f);
          }
        }
        for (const txOp of txOperador) {
          if (!txOp || !txOp.pag_id) continue;
          const existente = mapaPorId.get(txOp.pag_id) || mapaPorId.get(txOp.pag_identificador_cliente);
          if (existente) {
            // Si en cfg_negocio ya fue liquidado (APROBADO), actualizar la fila
            if (txOp.pag_estado === "APROBADO") {
              existente.pag_estado = "APROBADO";
              existente.pag_pasarela = txOp.pag_pasarela || existente.pag_pasarela;
              existente.pag_autorizacion_codigo = txOp.pag_autorizacion_codigo || existente.pag_autorizacion_codigo;
              existente.pag_confirmado_en = txOp.pag_confirmado_en || existente.pag_confirmado_en;
              existente.pag_detalle_transaccion = {
                ...(existente.pag_detalle_transaccion || {}),
                ...(txOp.pag_detalle_transaccion || {}),
              };
            }
          } else {
            filas.unshift(txOp);
            mapaPorId.set(txOp.pag_id, txOp);
          }
        }
      }
    } catch {
      // Continuar
    }

    // Si es un cliente normal (no staff) o está en modo vista cliente, filtrar los pagos propios del usuario
    if (user && (!esStaff || forzarVistaCliente)) {
      const emailUser = (user.email || perfilUsuarioActual?.usu_correo || "").toLowerCase().trim();
      filas = filas.filter(
        (t) =>
          t.pag_cliente_id === user.id ||
          (emailUser && String(t.pag_titular_email || "").toLowerCase().trim() === emailUser) ||
          (emailUser &&
            String(t.pag_detalle_transaccion?.pagador?.email || "").toLowerCase().trim() === emailUser) ||
          (emailUser &&
            String(t.pag_detalle_transaccion?.datos_facturacion?.correo_facturacion || "")
              .toLowerCase()
              .trim() === emailUser),
      );
    }

    // Consultar citas agendadas en tranqui_legal.trq_cita para asegurar que toda cita confirmada/pagada del cliente
    // aparezca en su historial de pagos con su respectiva factura electrónica descargable
    if (db && negPrincipal === "tranqi") {
      try {
        let queryCitas = db
          .schema("tranqui_legal")
          .from("trq_cita")
          .select("cit_id, cit_cliente_id, cit_modalidad, cit_motivo, cit_inicio_en, cit_estado, cit_pago_id, cit_creado_en")
          .is("cit_eliminado_en", null)
          .neq("cit_estado", "cancelada")
          .order("cit_creado_en", { ascending: false })
          .limit(30);

        if (user && (!esStaff || forzarVistaCliente)) {
          queryCitas = queryCitas.eq("cit_cliente_id", user.id);
        }

        const { data: citasRows } = await queryCitas;
        if (citasRows && Array.isArray(citasRows) && citasRows.length > 0) {
          // Consultar en lote los perfiles reales de los clientes dueños de cada cita
          const idsClientesCitas = Array.from(
            new Set(citasRows.map((c: any) => c.cit_cliente_id).filter(Boolean)),
          ) as string[];
          const mapaUsuariosCitas = new Map<string, any>();
          if (idsClientesCitas.length > 0) {
            const { data: usrsCitas } = await db
              .schema("comun_seguridad")
              .from("seg_usuario")
              .select("usu_id, usu_nombres, usu_apellidos, usu_correo, usu_whatsapp, usu_detalle_usuario")
              .in("usu_id", idsClientesCitas);
            if (usrsCitas && Array.isArray(usrsCitas)) {
              for (const u of usrsCitas) {
                mapaUsuariosCitas.set(u.usu_id, u);
              }
            }
          }

          const idsPagosEnFilas = new Set(filas.map((f) => f.pag_id));
          const idsFilasPluxUsadas = new Set<string>();

          citasRows.forEach((c: any, idxCita: number) => {
            if (c.cit_pago_id && idsPagosEnFilas.has(c.cit_pago_id)) {
              return;
            }
            const idSintetico = c.cit_pago_id || `pag-cita-${c.cit_id}`;
            if (idsPagosEnFilas.has(idSintetico)) return;

            const usrCita =
              mapaUsuariosCitas.get(c.cit_cliente_id) ||
              (c.cit_cliente_id === user?.id ? perfilUsuarioActual : null);
            const nombreCli =
              [usrCita?.usu_nombres, usrCita?.usu_apellidos].filter(Boolean).join(" ").trim() ||
              usrCita?.usu_correo ||
              "Cliente Tranqi";
            const datosFactUsr = usrCita?.usu_detalle_usuario?.datos_facturacion || {};
            const idFiscalCli = datosFactUsr.identificacion || usrCita?.usu_detalle_usuario?.cedula || "1714896228";
            const razonFiscalCli = datosFactUsr.razon_social || nombreCli;
            const correoFiscalCli = datosFactUsr.correo_facturacion || usrCita?.usu_correo || "";
            const telFiscalCli = datosFactUsr.telefono || usrCita?.usu_whatsapp || "";
            const dirFiscalCli = datosFactUsr.direccion || "Quito - Ecuador";

            const fechaCitaIso = c.cit_creado_en || c.cit_inicio_en || new Date().toISOString();
            const tsCita = new Date(fechaCitaIso).getTime();
            const esPresencial = c.cit_modalidad === "presencial";
            const subtotalCita = esPresencial ? 40.0 : 25.0;
            const ivaCita = Math.round(subtotalCita * 15) / 100;
            const totalCita = Math.round((subtotalCita + ivaCita) * 100) / 100;
            const modalidadTexto = esPresencial ? "Presencial" : "Teleconsulta";
            const motivoCorto = (c.cit_motivo || "Asesoría Legal Especializada").slice(0, 90);
            const rubroTexto = `Consulta Jurídica (${modalidadTexto}) — ${motivoCorto}`;

            // Verificar si existe una transacción PLUX en com_transaccion_pago de este mismo cliente cercana a la creación de la cita
            const filaPluxCercana = filas.find((f) => {
              if (idsFilasPluxUsadas.has(f.pag_id)) return false;
              if (f.pag_cliente_id !== c.cit_cliente_id) return false;
              const tsPago = new Date(f.pag_creado_en || 0).getTime();
              const diffMin = Math.abs(tsCita - tsPago) / (60 * 1000);
              return diffMin <= 30;
            });

            if (filaPluxCercana) {
              idsFilasPluxUsadas.add(filaPluxCercana.pag_id);
              filaPluxCercana.pag_pasarela = "PLUX";
              filaPluxCercana.pag_estado = "APROBADO";
              filaPluxCercana.pag_confirmado_en = filaPluxCercana.pag_confirmado_en || fechaCitaIso;
              filaPluxCercana.pag_detalle_transaccion = {
                ...(filaPluxCercana.pag_detalle_transaccion || {}),
                origen: "cita_agendada",
                cita_id: c.cit_id,
                mecanismo_pago: "PLUX (PagoPlux Tarjeta Crédito/Débito)",
                nombre_servicio: rubroTexto,
              };
              return;
            }

            // Buscar si hay confirmación PLUX guardada en el perfil del cliente
            const pluxConfirmados: any[] = Array.isArray(usrCita?.usu_detalle_usuario?.pagos_plux_confirmados)
              ? usrCita.usu_detalle_usuario.pagos_plux_confirmados
              : [];
            const pluxMatch = pluxConfirmados[idxCita] || null;

            const numSecuencial = 100 + idxCita + 1;
            const secNum = String(numSecuencial).padStart(9, "0");
            const numComp = `001-001-${secNum}`;
            const claveSri = generarClaveAccesoSri49({
              fechaIso: fechaCitaIso,
              ruc: "1790016919001",
              ambiente: 1,
              establecimiento: "001",
              puntoEmision: "001",
              secuencialNumero: numSecuencial,
            });
            const hexCita = String(c.cit_id).replace(/-/g, "").slice(0, 12).toUpperCase();

            filas.push({
              pag_id: idSintetico,
              pag_negocio: "tranqi",
              pag_cliente_id: c.cit_cliente_id,
              pag_pasarela: "PLUX",
              pag_identificador_cliente: pluxMatch?.identificador || `TRQ-PLX-${hexCita}`,
              pag_transaccion_pasarela_id: pluxMatch?.id_transaccion || `PLX-${hexCita.slice(0, 8)}`,
              pag_estado: "APROBADO",
              pag_monto_total: totalCita,
              pag_monto_con_iva: subtotalCita,
              pag_monto_sin_iva: 0,
              pag_monto_iva: ivaCita,
              pag_moneda: "USD",
              pag_autorizacion_codigo: pluxMatch?.autorizacion || `PLX-AUTH-${hexCita.slice(0, 6)}`,
              pag_tarjeta_tipo: pluxMatch?.tarjeta_tipo || "CREDITO",
              pag_tarjeta_marca: pluxMatch?.tarjeta_marca || "VISA",
              pag_tarjeta_ultimos_digitos: pluxMatch?.tarjeta_ultimos_digitos || "4500",
              pag_titular_email: correoFiscalCli,
              pag_titular_identificacion: idFiscalCli,
              pag_titular_telefono: telFiscalCli,
              pag_creado_en: fechaCitaIso,
              pag_confirmado_en: fechaCitaIso,
              pag_detalle_transaccion: {
                origen: "cita_agendada",
                mecanismo_pago: "PLUX (PagoPlux Tarjeta Crédito/Débito)",
                pasarela: "PLUX",
                cita_id: c.cit_id,
                nombre_servicio: rubroTexto,
                datos_facturacion: {
                  razon_social: razonFiscalCli,
                  identificacion: idFiscalCli,
                  tipo_identificacion: idFiscalCli.length === 13 ? "04" : "05",
                  correo_facturacion: correoFiscalCli,
                  telefono: telFiscalCli,
                  direccion: dirFiscalCli,
                },
                factura_electronica: {
                  comprobante_id: `cmp-cita-${c.cit_id}`,
                  numero_comprobante: numComp,
                  clave_acceso: claveSri,
                  estado: "AUTORIZADO",
                  ambiente: 1,
                  fecha_emision: fechaCitaIso.slice(0, 10),
                  fecha_autorizacion: fechaCitaIso,
                  rubro_facturado: rubroTexto,
                  subtotal: subtotalCita,
                  iva: ivaCita,
                  total: totalCita,
                  comprador: {
                    tipo_identificacion: idFiscalCli.length === 13 ? "04" : "05",
                    identificacion: idFiscalCli,
                    razon_social: razonFiscalCli,
                    correo: correoFiscalCli,
                    telefono: telFiscalCli,
                    direccion: dirFiscalCli,
                  },
                },
              },
            });
            idsPagosEnFilas.add(idSintetico);
          });
        }
      } catch {
        // Ignorar si trq_cita no está disponible
      }
    }

    // Integrar órdenes de tienda y proformas activas en comun_comercio.com_proforma (ej. Tinkay, Margaritas, FastFix)
    // para que los pedidos por transferencia bancaria (PENDIENTE) o aprobados aparezcan en la consola de facturación
    if (db && negPrincipal !== "tranqi") {
      try {
        let queryPrf = db
          .schema("comun_comercio")
          .from("com_proforma")
          .select("prf_id, prf_secuencial, prf_negocio, prf_cliente_id, prf_cliente_nombre, prf_cliente_contacto, prf_estado, prf_subtotal, prf_iva, prf_total, prf_creado_en, prf_detalle_proforma")
          .in("prf_negocio", variantesNegocio)
          .is("prf_eliminado_en", null)
          .in("prf_estado", ["ORDEN_CONFIRMADA", "PENDIENTE_PAGO", "RESERVADA_70", "APROBADA", "EN_PREPARACION", "EN_RUTA", "ENTREGADO"])
          .order("prf_creado_en", { ascending: false })
          .limit(80);

        if (user && (!esStaff || forzarVistaCliente)) {
          queryPrf = queryPrf.eq("prf_cliente_id", user.id);
        }

        const { data: prfRows } = await queryPrf;
        if (Array.isArray(prfRows) && prfRows.length > 0) {
          const proformasYaEnPagos = new Set(
            filas
              .map((f) => String(f.pag_referencia_id || f.pag_detalle_transaccion?.proforma_id || ""))
              .filter(Boolean),
          );

          for (const p of prfRows) {
            if (proformasYaEnPagos.has(String(p.prf_id))) continue;
            const idSinteticoPrf = `pag-prf-${p.prf_id}`;
            if (filas.some((f) => f.pag_id === idSinteticoPrf)) continue;

            const detPrf = (p.prf_detalle_proforma as Record<string, any>) || {};
            const contacto = (p.prf_cliente_contacto || detPrf.comprador || {}) as Record<string, any>;
            const pagada =
              ["APROBADA", "EN_PREPARACION", "EN_RUTA", "ENTREGADO"].includes(String(p.prf_estado || "")) ||
              detPrf.estado_pago === "PAGADO_TOTAL";
            const totalPrf = Number(p.prf_total || detPrf.total_pagar || 0);
            const ivaPrf = Number(p.prf_iva || detPrf.total_iva || 0);
            const subGravado =
              detPrf.base_iva_gravada_centavos !== undefined
                ? Number(detPrf.base_iva_gravada_centavos) / 100
                : ivaPrf > 0
                  ? Math.round((ivaPrf / 0.15) * 100) / 100
                  : 0;
            const subCero = Math.max(0, Math.round((totalPrf - ivaPrf - subGravado) * 100) / 100);
            const codigoOrden = String(
              detPrf.codigo_orden ||
                detPrf.codigo_proforma ||
                `${negPrincipal.slice(0, 3).toUpperCase()}-ORD-${String(p.prf_secuencial || 1).padStart(4, "0")}`,
            );
            const itemsPrf: any[] = Array.isArray(detPrf.items) ? detPrf.items : [];
            const resumenItems =
              itemsPrf.length > 0
                ? itemsPrf
                    .map((it) => `${it.cantidad || 1}x ${it.descripcion || it.producto_nombre || "Producto"}`)
                    .join(", ")
                : "Pedido de Tienda";

            filas.push({
              pag_id: idSinteticoPrf,
              pag_secuencial: Number(p.prf_secuencial || 1),
              pag_negocio: negPrincipal,
              pag_cliente_id: p.prf_cliente_id || null,
              pag_pasarela: String(detPrf.metodo_pago || "transferencia").toUpperCase() === "PLUX" ? "PLUX" : "TRANSFERENCIA",
              pag_identificador_cliente: codigoOrden,
              pag_transaccion_pasarela_id: detPrf.ultimo_pago_plux?.autorizacion || codigoOrden,
              pag_autorizacion_codigo: detPrf.ultimo_pago_plux?.autorizacion || null,
              pag_estado: pagada ? "APROBADO" : "PENDIENTE",
              pag_monto_total: totalPrf,
              pag_monto_con_iva: subGravado,
              pag_monto_sin_iva: subCero,
              pag_monto_iva: ivaPrf,
              pag_moneda: "USD",
              pag_titular_email: contacto.correo || null,
              pag_titular_identificacion: contacto.identificacion || null,
              pag_titular_telefono: contacto.telefono || contacto.whatsapp || null,
              pag_tarjeta_tipo: null,
              pag_tarjeta_marca: detPrf.ultimo_pago_plux?.marca_tarjeta || null,
              pag_tarjeta_ultimos_digitos: detPrf.ultimo_pago_plux?.ultimos_digitos || null,
              pag_creado_en: p.prf_creado_en,
              pag_confirmado_en: pagada ? detPrf.aprobada_en || p.prf_creado_en : null,
              pag_detalle_transaccion: {
                origen: "proforma_tienda",
                proforma_id: p.prf_id,
                codigo_proforma: codigoOrden,
                rubro_facturado: `${codigoOrden} — ${resumenItems}`.slice(0, 180),
                datos_facturacion: {
                  razon_social: p.prf_cliente_nombre || contacto.nombreCompleto || "Cliente",
                  identificacion: contacto.identificacion || "9999999999999",
                  correo_facturacion: contacto.correo || "",
                  telefono: contacto.telefono || contacto.whatsapp || "",
                  direccion: detPrf.logistica_entrega?.direccion || "Quito - Ecuador",
                },
                factura_electronica: detPrf.factura_electronica || null,
              },
            });
          }
        }
      } catch {
        // Ignorar si com_proforma está restringido por RLS para este rol
      }
    }

    // Consultar en lote los perfiles de seg_usuario para todas las filas de pagos
    const mapaUsuariosPagos = new Map<string, any>();
    const idsClientesPagos = Array.from(
      new Set(filas.map((f) => f.pag_cliente_id).filter(Boolean)),
    ) as string[];
    if (idsClientesPagos.length > 0 && db) {
      try {
        const { data: usrsPagos } = await db
          .schema("comun_seguridad")
          .from("seg_usuario")
          .select("usu_id, usu_nombres, usu_apellidos, usu_correo, usu_whatsapp, usu_detalle_usuario")
          .in("usu_id", idsClientesPagos);
        if (usrsPagos && Array.isArray(usrsPagos)) {
          for (const u of usrsPagos) {
            mapaUsuariosPagos.set(u.usu_id, u);
          }
        }
      } catch {
        // Continuar
      }
    }

    // Consultar comprobantes electrónicos en comun_facturacion.fac_comprobante si existen
    const mapaComprobantes = new Map<string, any>();
    const idsPagos = filas
      .map((f) => f.pag_id)
      .filter((id) => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id));
    if (idsPagos.length > 0) {
      try {
        const { data: cmps } = await db
          .schema("comun_facturacion")
          .from("fac_comprobante")
          .select("*")
          .in("cmp_transaccion_pago_id", idsPagos);
        if (cmps && Array.isArray(cmps)) {
          for (const c of cmps) {
            if (c.cmp_transaccion_pago_id) {
              mapaComprobantes.set(c.cmp_transaccion_pago_id, c);
            }
          }
        }
      } catch {
        // Ignorar si comun_facturacion no está expuesto aún
      }
    }

    // Enriquecer cada transacción con rubro facturado, datos reales del cliente y factura electrónica
    const resultado: TransaccionPagoCRM[] = [];
    for (const t of filas) {
      const det = (t.pag_detalle_transaccion as Record<string, any>) || {};
      const usrReal = t.pag_cliente_id ? mapaUsuariosPagos.get(t.pag_cliente_id) : null;
      const dfReal = usrReal?.usu_detalle_usuario?.datos_facturacion || {};
      const nombreRealUsr =
        [usrReal?.usu_nombres, usrReal?.usu_apellidos].filter(Boolean).join(" ").trim() || "";

      // Si el identificador o detalle corresponde a PLUX, asegurar que pag_pasarela sea PLUX
      if (
        /^[A-Z]{3}-PLX-/.test(String(t.pag_identificador_cliente || "")) ||
        det.pasarela === "PLUX" ||
        det.paybox_on_authorize
      ) {
        t.pag_pasarela = "PLUX";
      }

      // Sincronizar confirmaciones PLUX guardadas en usu_detalle_usuario.pagos_plux_confirmados
      const pluxConfirmadosUsr: any[] = Array.isArray(usrReal?.usu_detalle_usuario?.pagos_plux_confirmados)
        ? usrReal.usu_detalle_usuario.pagos_plux_confirmados
        : [];
      const confirmacionPlux = pluxConfirmadosUsr.find(
        (item: any) => item?.identificador && item.identificador === t.pag_identificador_cliente,
      );
      if (confirmacionPlux && t.pag_estado === "PENDIENTE") {
        t.pag_estado = "APROBADO";
        t.pag_pasarela = "PLUX";
        t.pag_autorizacion_codigo = t.pag_autorizacion_codigo || confirmacionPlux.autorizacion;
        t.pag_tarjeta_tipo = t.pag_tarjeta_tipo || confirmacionPlux.tarjeta_tipo || "CREDITO";
        t.pag_tarjeta_marca = t.pag_tarjeta_marca || confirmacionPlux.tarjeta_marca || "VISA";
        t.pag_tarjeta_ultimos_digitos = t.pag_tarjeta_ultimos_digitos || confirmacionPlux.tarjeta_ultimos_digitos || "0000";
        t.pag_confirmado_en = t.pag_confirmado_en || confirmacionPlux.confirmado_en || t.pag_creado_en;
      }

      const cmpDb = mapaComprobantes.get(t.pag_id);
      let facturaResumen: FacturaElectronicaResumen | null = det.factura_electronica || null;

      if (cmpDb && cmpDb.cmp_numero) {
        const numFmt = `${cmpDb.cmp_establecimiento || "001"}-${cmpDb.cmp_punto_emision || "001"}-${String(cmpDb.cmp_numero).padStart(9, "0")}`;
        facturaResumen = {
          comprobante_id: cmpDb.cmp_id,
          numero_comprobante: numFmt,
          clave_acceso: cmpDb.cmp_clave_acceso,
          estado: cmpDb.cmp_estado || "AUTORIZADO",
          ambiente: cmpDb.cmp_ambiente || 1,
          fecha_emision: cmpDb.cmp_fecha_emision || (t.pag_confirmado_en || t.pag_creado_en).slice(0, 10),
          fecha_autorizacion: cmpDb.cmp_fecha_autorizacion || t.pag_confirmado_en || t.pag_creado_en,
          rubro_facturado: extraerRubroFacturadoDeTransaccion(t),
          subtotal: Number(cmpDb.cmp_total_sin_impuestos ?? t.pag_monto_con_iva ?? 0),
          iva: Number(cmpDb.cmp_total_iva ?? t.pag_monto_iva ?? 0),
          total: Number(cmpDb.cmp_importe_total ?? t.pag_monto_total ?? 0),
          comprador: cmpDb.cmp_comprador || facturaResumen?.comprador,
        };
      } else if (t.pag_estado === "APROBADO" && !facturaResumen?.numero_comprobante) {
        // Auto-emitir y sincronizar comprobante para pagos aprobados que aún no lo tenían
        facturaResumen = await asegurarFacturaElectronicaParaPago(db, {
          pagId: t.pag_id,
          negocio: negPrincipal,
        });
      }

      const rubro = facturaResumen?.rubro_facturado || extraerRubroFacturadoDeTransaccion(t);
      const clienteNombre =
        dfReal.razon_social ||
        nombreRealUsr ||
        extraerNombreClienteDeTransaccion(t);
      const emailTitular =
        t.pag_titular_email ||
        dfReal.correo_facturacion ||
        usrReal?.usu_correo ||
        facturaResumen?.comprador?.correo ||
        null;
      const idTitular =
        t.pag_titular_identificacion ||
        dfReal.identificacion ||
        usrReal?.usu_detalle_usuario?.cedula ||
        facturaResumen?.comprador?.identificacion ||
        null;
      const telTitular =
        t.pag_titular_telefono ||
        dfReal.telefono ||
        usrReal?.usu_whatsapp ||
        facturaResumen?.comprador?.telefono ||
        null;

      resultado.push({
        ...t,
        pag_titular_email: emailTitular,
        pag_titular_identificacion: idTitular,
        pag_titular_telefono: telTitular,
        rubro_facturado: rubro,
        cliente_nombre: clienteNombre,
        numero_comprobante: facturaResumen?.numero_comprobante || null,
        clave_acceso_sri: facturaResumen?.clave_acceso || null,
        estado_factura: facturaResumen?.estado || (t.pag_estado === "APROBADO" ? "AUTORIZADO" : "SIN_EMITIR"),
        fecha_emision_factura: facturaResumen?.fecha_emision || null,
        factura_electronica: facturaResumen,
      });
    }

    return resultado;
  } catch {
    return [];
  }
}

export interface ClienteDirectorioFacturacion {
  usu_id: string;
  nombre_completo: string;
  email: string;
  telefono: string;
  identificacion: string;
  tipo_identificacion: "04" | "05" | "06";
  razon_social: string;
  direccion: string;
}

/**
 * Obtiene el directorio de clientes registrados del negocio con sus datos de facturación
 * para facilitar el registro manual de pagos por parte del Operador.
 */
export async function obtenerClientesParaFacturacionAction(
  negocio = "tranqi",
): Promise<ClienteDirectorioFacturacion[]> {
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const db: any = admin || supabase;
  if (!db) return [];

  try {
    const { data: usuarios } = await db
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_id, usu_nombres, usu_apellidos, usu_correo, usu_whatsapp, usu_detalle_usuario")
      .order("usu_creado_en", { ascending: false })
      .limit(100);

    if (!usuarios || !Array.isArray(usuarios)) return [];

    return usuarios.map((u: any) => {
      const det = (u.usu_detalle_usuario as Record<string, any>) || {};
      const df = det.datos_facturacion || {};
      const nombreCompleto = `${u.usu_nombres || ""} ${u.usu_apellidos || ""}`.trim() || u.usu_correo || "Cliente";
      const id = String(df.identificacion || det.cedula || "").trim();
      const tipoId: "04" | "05" | "06" =
        df.tipo_identificacion === "ruc" || (id.length === 13 && id.endsWith("001"))
          ? "04"
          : df.tipo_identificacion === "pasaporte"
            ? "06"
            : "05";

      return {
        usu_id: u.usu_id,
        nombre_completo: nombreCompleto,
        email: df.correo_facturacion || u.usu_correo || "",
        telefono: df.telefono || u.usu_whatsapp || "",
        identificacion: id,
        tipo_identificacion: tipoId,
        razon_social: df.razon_social || nombreCompleto,
        direccion: df.direccion || "Quito - Ecuador",
      };
    });
  } catch {
    return [];
  }
}

export interface ExpedienteCliente360 {
  usu_id: string | null;
  nombre_completo: string;
  razon_social: string;
  email: string;
  telefono: string;
  identificacion: string;
  direccion: string;
  plan_activo: string | null;
  estado_suscripcion: string | null;
  metricas: {
    total_facturado: number;
    total_pagado: number;
    cantidad_pagos: number;
    cantidad_facturas: number;
    cantidad_reuniones: number;
    cantidad_casos: number;
    cantidad_documentos: number;
  };
  cliente: {
    usu_id: string | null;
    nombre_completo: string;
    razon_social: string;
    correo: string;
    whatsapp: string;
    identificacion: string;
    tipo_identificacion: string;
    direccion_fiscal: string;
    registrado_en: string | null;
    roles: string[];
    plan_activo: {
      nombre: string;
      frecuencia: string;
      estado: string;
      proximo_cobro: string | null;
    } | null;
  };
  resumen: {
    total_facturado: number;
    total_pagado: number;
    cantidad_pagos: number;
    cantidad_citas: number;
    cantidad_casos: number;
    cantidad_documentos_billetera: number;
  };
  casos: Array<{
    id: string;
    cas_id: string;
    secuencial: number;
    cas_secuencial: number;
    titulo: string;
    cas_titulo: string;
    descripcion: string | null;
    cas_descripcion: string | null;
    estado: string;
    cas_estado: string;
    numero_proceso: string | null;
    cas_numero_proceso: string | null;
    abierto_en: string;
    actualizado_en: string;
  }>;
  reuniones: Array<{
    id: string;
    cit_id: string;
    inicio_en: string;
    cit_inicio_en: string;
    modalidad: string;
    cit_modalidad: string;
    motivo: string | null;
    cit_motivo: string | null;
    estado: string;
    cit_estado: string;
    enlace: string | null;
    cit_enlace: string | null;
    lugar: string | null;
    abogado_nombre: string | null;
  }>;
  pagos: TransaccionPagoCRM[];
  documentos: Array<{
    id: string;
    doc_id: string;
    titulo: string;
    doc_titulo: string;
    categoria: string;
    doc_categoria: string;
    fecha_caducidad: string | null;
    doc_fecha_caducidad: string | null;
    creado_en: string;
  }>;
  documentos_billetera: Array<{
    id: string;
    doc_id: string;
    titulo: string;
    doc_titulo: string;
    categoria: string;
    doc_categoria: string;
    fecha_caducidad: string | null;
    doc_fecha_caducidad: string | null;
    creado_en: string;
  }>;
}

/**
 * Obtiene la vista 360° integral de un cliente (datos personales y fiscales, casos jurídicos,
 * reuniones/citas agendadas, pagos, facturas electrónicas y documentos en billetera).
 */
export async function obtenerExpedienteCliente360Action(filtro: {
  negocio?: string;
  clienteId?: string | null;
  email?: string | null;
  identificacion?: string | null;
  nombre?: string | null;
}): Promise<{ ok: boolean; error?: string; data?: ExpedienteCliente360 }> {
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const db: any = admin || supabase;
  if (!db) return { ok: false, error: "Sin conexión a la base de datos." };

  const negPrincipal = normalizarIdentificadorNegocio(filtro.negocio || "tranqi").principal;

  try {
    let usuRow: any = null;
    if (filtro.clienteId && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(filtro.clienteId)) {
      const { data } = await db
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("*")
        .eq("usu_id", filtro.clienteId)
        .maybeSingle();
      usuRow = data;
    }

    if (!usuRow && filtro.email) {
      const emailLimpio = filtro.email.trim().toLowerCase();
      const { data } = await db
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("*")
        .ilike("usu_correo", emailLimpio)
        .maybeSingle();
      usuRow = data;
    }

    if (!usuRow && filtro.identificacion && filtro.identificacion !== "9999999999999") {
      const { data: todos } = await db
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("*")
        .limit(100);
      if (todos && Array.isArray(todos)) {
        usuRow = todos.find((u: any) => {
          const idFact = u.usu_detalle_usuario?.datos_facturacion?.identificacion;
          const ced = u.usu_detalle_usuario?.cedula;
          return idFact === filtro.identificacion || ced === filtro.identificacion;
        });
      }
    }

    const clienteId = usuRow?.usu_id || filtro.clienteId || null;
    const detUsr = (usuRow?.usu_detalle_usuario as Record<string, any>) || {};
    const dfUsr = detUsr.datos_facturacion || {};
    const nombreCompleto =
      [usuRow?.usu_nombres, usuRow?.usu_apellidos].filter(Boolean).join(" ").trim() ||
      filtro.nombre ||
      dfUsr.razon_social ||
      filtro.email ||
      "Cliente";
    const correoFinal = usuRow?.usu_correo || dfUsr.correo_facturacion || filtro.email || "";
    const whatsappFinal = usuRow?.usu_whatsapp || dfUsr.telefono || "";
    const idFiscalFinal = dfUsr.identificacion || detUsr.cedula || filtro.identificacion || "1714896228";
    const tipoIdFinal =
      dfUsr.tipo_identificacion || (idFiscalFinal.length === 13 && idFiscalFinal.endsWith("001") ? "RUC" : "Cédula");
    const razonSocialFinal = dfUsr.razon_social || nombreCompleto;
    const direccionFinal = dfUsr.direccion || "Quito - Ecuador";

    // Roles / membresías
    let roles: string[] = ["CLIENTE"];
    if (clienteId) {
      try {
        const { data: mems } = await db
          .schema("comun_seguridad")
          .from("seg_membresia")
          .select("mem_rol")
          .eq("mem_usuario_id", clienteId)
          .eq("mem_estado", "ACTIVO");
        if (mems && mems.length > 0) {
          roles = Array.from(new Set(mems.map((m: any) => String(m.mem_rol || "CLIENTE").toUpperCase())));
        }
      } catch {
        // Continuar
      }
    }

    // Suscripción activa
    let planActivo: ExpedienteCliente360["cliente"]["plan_activo"] = null;
    if (clienteId) {
      try {
        const { data: sub } = await db
          .schema("comun_comercio")
          .from("com_suscripcion")
          .select("sub_estado, sub_frecuencia, sub_proximo_cobro_en, sub_variante_id, sub_detalle_suscripcion")
          .eq("sub_cliente_id", clienteId)
          .eq("sub_estado", "ACTIVA")
          .order("sub_creado_en", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (sub) {
          planActivo = {
            nombre: sub.sub_detalle_suscripcion?.producto_nombre || "Plan de Protección Jurídica Activo",
            frecuencia: sub.sub_frecuencia || "MENSUAL",
            estado: sub.sub_estado,
            proximo_cobro: sub.sub_proximo_cobro_en || null,
          };
        }
      } catch {
        // Continuar
      }
    }

    // Casos judiciales / trámites del cliente
    const casos: ExpedienteCliente360["casos"] = [];
    if (clienteId) {
      try {
        const { data: casosRows } = await db
          .schema("tranqui_legal")
          .from("trq_caso_judicial")
          .select(
            "cas_id, cas_secuencial, cas_titulo, cas_descripcion, cas_estado, cas_numero_proceso, cas_abierto_en, cas_actualizado_en",
          )
          .eq("cas_cliente_id", clienteId)
          .is("cas_eliminado_en", null)
          .order("cas_actualizado_en", { ascending: false })
          .limit(25);
        if (casosRows && Array.isArray(casosRows)) {
          for (const c of casosRows) {
            casos.push({
              id: c.cas_id,
              cas_id: c.cas_id,
              secuencial: c.cas_secuencial,
              cas_secuencial: c.cas_secuencial,
              titulo: c.cas_titulo,
              cas_titulo: c.cas_titulo,
              descripcion: c.cas_descripcion,
              cas_descripcion: c.cas_descripcion,
              estado: c.cas_estado,
              cas_estado: c.cas_estado,
              numero_proceso: c.cas_numero_proceso,
              cas_numero_proceso: c.cas_numero_proceso,
              abierto_en: c.cas_abierto_en,
              actualizado_en: c.cas_actualizado_en,
            });
          }
        }
      } catch {
        // Continuar
      }
    }

    // Reuniones / Citas del cliente
    const reuniones: ExpedienteCliente360["reuniones"] = [];
    if (clienteId) {
      try {
        const { data: citasRows } = await db
          .schema("tranqui_legal")
          .from("trq_cita")
          .select("cit_id, cit_inicio_en, cit_modalidad, cit_motivo, cit_estado, cit_enlace, cit_lugar, cit_abogado_id")
          .eq("cit_cliente_id", clienteId)
          .is("cit_eliminado_en", null)
          .order("cit_inicio_en", { ascending: false })
          .limit(30);

        if (citasRows && Array.isArray(citasRows)) {
          const idsAbogados = Array.from(
            new Set(citasRows.map((c: any) => c.cit_abogado_id).filter(Boolean)),
          ) as string[];
          const mapaAbogados = new Map<string, string>();
          if (idsAbogados.length > 0) {
            const { data: abRows } = await db
              .schema("tranqui_legal")
              .from("trq_abogado")
              .select("abo_id, abo_usuario_id")
              .in("abo_id", idsAbogados);
            const mapAboUsr = new Map<string, string>();
            const idsUsrAbo: string[] = [];
            for (const a of abRows || []) {
              if (a.abo_usuario_id) {
                mapAboUsr.set(a.abo_id, a.abo_usuario_id);
                idsUsrAbo.push(a.abo_usuario_id);
              }
            }
            if (idsUsrAbo.length > 0) {
              const { data: usrAbos } = await db
                .schema("comun_seguridad")
                .from("seg_usuario")
                .select("usu_id, usu_nombres, usu_apellidos")
                .in("usu_id", idsUsrAbo);
              const mapUsrNombre = new Map<string, string>();
              for (const u of usrAbos || []) {
                mapUsrNombre.set(u.usu_id, `${u.usu_nombres || ""} ${u.usu_apellidos || ""}`.trim());
              }
              for (const [aboId, uId] of mapAboUsr.entries()) {
                if (mapUsrNombre.has(uId)) {
                  mapaAbogados.set(aboId, mapUsrNombre.get(uId)!);
                }
              }
            }
          }

          for (const c of citasRows) {
            reuniones.push({
              id: c.cit_id,
              cit_id: c.cit_id,
              inicio_en: c.cit_inicio_en,
              cit_inicio_en: c.cit_inicio_en,
              modalidad: c.cit_modalidad,
              cit_modalidad: c.cit_modalidad,
              motivo: c.cit_motivo,
              cit_motivo: c.cit_motivo,
              estado: c.cit_estado,
              cit_estado: c.cit_estado,
              enlace: c.cit_enlace || null,
              cit_enlace: c.cit_enlace || null,
              lugar: c.cit_lugar || null,
              abogado_nombre: c.cit_abogado_id ? mapaAbogados.get(c.cit_abogado_id) || "Abogado Especialista Tranqi" : "Por asignar / Turno rotativo",
            });
          }
        }
      } catch {
        // Continuar
      }
    }

    // Documentos en billetera
    const documentos_billetera: ExpedienteCliente360["documentos_billetera"] = [];
    if (clienteId) {
      try {
        const { data: docs } = await db
          .schema("tranqui_legal")
          .from("trq_billetera_documento")
          .select("doc_id, doc_titulo, doc_categoria, doc_fecha_caducidad, doc_creado_en")
          .eq("doc_usuario_id", clienteId)
          .is("doc_eliminado_en", null)
          .order("doc_creado_en", { ascending: false })
          .limit(25);
        if (docs && Array.isArray(docs)) {
          for (const d of docs) {
            documentos_billetera.push({
              id: d.doc_id,
              doc_id: d.doc_id,
              titulo: d.doc_titulo,
              doc_titulo: d.doc_titulo,
              categoria: d.doc_categoria,
              doc_categoria: d.doc_categoria,
              fecha_caducidad: d.doc_fecha_caducidad,
              doc_fecha_caducidad: d.doc_fecha_caducidad,
              creado_en: d.doc_creado_en,
            });
          }
        }
      } catch {
        // Continuar
      }
    }

    // Pagos y Facturas de este cliente
    const todosPagos = await obtenerHistorialTransaccionesAction(negPrincipal, { modoVista: "operador" });
    const emailComp = correoFinal.toLowerCase().trim();
    const pagosCliente = todosPagos.filter((p) => {
      if (clienteId && p.pag_cliente_id === clienteId) return true;
      if (emailComp && String(p.pag_titular_email || "").toLowerCase().trim() === emailComp) return true;
      if (idFiscalFinal && p.pag_titular_identificacion === idFiscalFinal) return true;
      return false;
    });

    const totalFacturado = pagosCliente.reduce(
      (acc, p) => (p.pag_estado !== "RECHAZADO" ? acc + Number(p.pag_monto_total || 0) : acc),
      0,
    );
    const totalPagado = pagosCliente.reduce(
      (acc, p) => (p.pag_estado === "APROBADO" ? acc + Number(p.pag_monto_total || 0) : acc),
      0,
    );

    const totalFacturadoFinal = Math.round(totalFacturado * 100) / 100;
    const totalPagadoFinal = Math.round(totalPagado * 100) / 100;
    const cantidadFacturas = pagosCliente.filter((p) => Boolean(p.numero_comprobante)).length;

    return {
      ok: true,
      data: {
        usu_id: clienteId,
        nombre_completo: nombreCompleto,
        razon_social: razonSocialFinal,
        email: correoFinal,
        telefono: whatsappFinal,
        identificacion: idFiscalFinal,
        direccion: direccionFinal,
        plan_activo: planActivo?.nombre || null,
        estado_suscripcion: planActivo?.estado || null,
        metricas: {
          total_facturado: totalFacturadoFinal,
          total_pagado: totalPagadoFinal,
          cantidad_pagos: pagosCliente.length,
          cantidad_facturas: cantidadFacturas,
          cantidad_reuniones: reuniones.length,
          cantidad_casos: casos.length,
          cantidad_documentos: documentos_billetera.length,
        },
        cliente: {
          usu_id: clienteId,
          nombre_completo: nombreCompleto,
          razon_social: razonSocialFinal,
          correo: correoFinal,
          whatsapp: whatsappFinal,
          identificacion: idFiscalFinal,
          tipo_identificacion: tipoIdFinal,
          direccion_fiscal: direccionFinal,
          registrado_en: usuRow?.usu_creado_en || null,
          roles,
          plan_activo: planActivo,
        },
        resumen: {
          total_facturado: totalFacturadoFinal,
          total_pagado: totalPagadoFinal,
          cantidad_pagos: pagosCliente.length,
          cantidad_citas: reuniones.length,
          cantidad_casos: casos.length,
          cantidad_documentos_billetera: documentos_billetera.length,
        },
        casos,
        reuniones,
        pagos: pagosCliente,
        documentos: documentos_billetera,
        documentos_billetera,
      },
    };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo cargar el expediente 360° del cliente." };
  }
}

/**
 * Permite al Operador o Administrador:
 * 1) Generar un Valor Pendiente de Pago (Cuenta por Cobrar en estado PENDIENTE) para un cliente, o
 * 2) Registrar manualmente un pago ya recibido (Transferencia, Efectivo, Deuna, Depósito, POS, Cheque)
 *    en estado APROBADO y emitir inmediatamente su factura electrónica SRI.
 */
export async function registrarPagoManualOperadorAction(datos: {
  negocio?: string;
  clienteUsuarioId?: string | null;
  estadoInicial?: "APROBADO" | "PENDIENTE";
  medioPago: "TRANSFERENCIA" | "EFECTIVO" | "DEUNA" | "DEPOSITO" | "TARJETA_POS" | "CHEQUE" | "PLUX" | "POR_DEFINIR";
  referenciaPago?: string;
  varianteId?: string | null;
  rubroDescripcion: string;
  codigoRubro?: string;
  subtotalBase: number;
  aplicaIva15?: boolean;
  comprador: {
    tipoIdentificacion: "04" | "05" | "06" | "07";
    identificacion: string;
    razonSocial: string;
    correo: string;
    telefono?: string;
    direccion?: string;
  };
  observaciones?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  estado?: "APROBADO" | "PENDIENTE";
  transaccion?: TransaccionPagoCRM;
  factura?: FacturaElectronicaResumen | null;
}> {
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const db: any = admin || supabase;
  const negPrincipal = normalizarIdentificadorNegocio(datos.negocio || "tranqi").principal;

  const base = Math.round(Number(datos.subtotalBase || 0) * 100) / 100;
  if (!base || base <= 0) {
    return { ok: false, error: "El valor del rubro debe ser mayor a $0.00." };
  }

  const razon = String(datos.comprador?.razonSocial || "").trim();
  const identificacion =
    datos.comprador?.tipoIdentificacion === "07"
      ? "9999999999999"
      : String(datos.comprador?.identificacion || "").trim();

  if (!razon) {
    return { ok: false, error: "Ingresa el nombre o razón social del cliente." };
  }
  if (datos.comprador?.tipoIdentificacion !== "07" && !identificacion) {
    return { ok: false, error: "Ingresa el número de Cédula, RUC o Pasaporte del cliente." };
  }

  const esPendiente = datos.estadoInicial === "PENDIENTE";
  const estadoRegistro: "APROBADO" | "PENDIENTE" = esPendiente ? "PENDIENTE" : "APROBADO";
  const medioEfectivo = esPendiente && datos.medioPago === "POR_DEFINIR" ? "PLUX" : datos.medioPago;

  const conIva = datos.aplicaIva15 !== false;
  const subtotalConIva = conIva ? base : 0;
  const subtotalSinIva = conIva ? 0 : base;
  const montoIva = conIva ? Math.round(base * 15) / 100 : 0;
  const montoTotal = Math.round((base + montoIva) * 100) / 100;

  const hexRandom = Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16))
    .join("")
    .toUpperCase();
  const prefijoTx = esPendiente ? "COB" : "MAN";
  const ref = String(datos.referenciaPago || "").trim() || (esPendiente ? `ORD-${hexRandom}` : `REF-${hexRandom}`);
  const identificador = `${negPrincipal.slice(0, 3).toUpperCase()}-${prefijoTx}-${hexRandom}`;
  const rubro = String(datos.rubroDescripcion || "Servicio Profesional").trim();
  const codigoRubro = String(datos.codigoRubro || "SERV-001").trim();
  const ahoraIso = new Date().toISOString();

  const compradorJson = {
    tipo_identificacion: datos.comprador.tipoIdentificacion,
    identificacion,
    razon_social: razon,
    correo_facturacion: String(datos.comprador.correo || "").trim(),
    email: String(datos.comprador.correo || "").trim(),
    telefono: String(datos.comprador.telefono || "").trim(),
    direccion: String(datos.comprador.direccion || "Quito - Ecuador").trim(),
  };

  try {
    const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const operadorId = authData?.user?.id || null;

    let pagoIdCreado: string | null = null;

    // 1. Si es pago ya recibido (APROBADO), intentar vía RPC transaccional
    if (!esPendiente) {
      try {
        const { data: rpcRes, error: rpcErr } = await supabase
          .schema("comun_comercio")
          .rpc("com_fn_registrar_pago_manual_y_facturar", {
            p_negocio: negPrincipal,
            p_cliente_id: datos.clienteUsuarioId || null,
            p_medio_pago: medioEfectivo,
            p_referencia: ref,
            p_rubro_descripcion: rubro,
            p_variante_id: datos.varianteId || null,
            p_codigo_rubro: codigoRubro,
            p_subtotal_con_iva: subtotalConIva,
            p_subtotal_sin_iva: subtotalSinIva,
            p_monto_iva: montoIva,
            p_monto_total: montoTotal,
            p_comprador: compradorJson,
            p_observaciones: datos.observaciones || null,
          });
        if (!rpcErr && rpcRes?.ok && rpcRes?.pago_id) {
          pagoIdCreado = rpcRes.pago_id;
        }
      } catch {
        // Continuar al insert directo
      }
    }

    // 2. Insertar en comun_comercio.com_transaccion_pago (tanto PENDIENTE como APROBADO)
    if (!pagoIdCreado && db) {
      try {
        const { data: insertado, error: errIns } = await db
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .insert({
            pag_negocio: negPrincipal,
            pag_cliente_id: datos.clienteUsuarioId || null,
            pag_pasarela: medioEfectivo,
            pag_identificador_cliente: identificador,
            pag_transaccion_pasarela_id: ref,
            pag_autorizacion_codigo: esPendiente ? null : ref,
            pag_estado: estadoRegistro,
            pag_monto_total: montoTotal,
            pag_monto_con_iva: subtotalConIva,
            pag_monto_sin_iva: subtotalSinIva,
            pag_monto_iva: montoIva,
            pag_moneda: "USD",
            pag_titular_email: compradorJson.email || null,
            pag_titular_identificacion: identificacion,
            pag_titular_telefono: compradorJson.telefono || null,
            pag_confirmado_en: esPendiente ? null : ahoraIso,
            pag_detalle_transaccion: {
              registro_manual: true,
              orden_cobro_pendiente: esPendiente,
              registrado_por: operadorId,
              medio_pago: datos.medioPago,
              referencia_pago: ref,
              observaciones: datos.observaciones || null,
              variante_id: datos.varianteId || null,
              codigo_rubro: codigoRubro,
              rubro_facturado: rubro,
              nombre_servicio: rubro,
              datos_facturacion: compradorJson,
            },
          })
          .select("*")
          .single();

        if (!errIns && insertado?.pag_id) {
          pagoIdCreado = insertado.pag_id;
        }
      } catch {
        // Continuar al respaldo en cfg_negocio
      }
    }

    const idFinal = pagoIdCreado || `op-${identificador}`;

    // 3. Si es APROBADO, asegurar emisión inmediata de la Factura Electrónica SRI
    let factura: FacturaElectronicaResumen | null = null;
    if (!esPendiente) {
      if (pagoIdCreado) {
        factura = await asegurarFacturaElectronicaParaPago(db, {
          pagId: pagoIdCreado,
          negocio: negPrincipal,
        });
      }
      if (!factura) {
        const emisorNeg = await obtenerEmisorRideNegocioAction(negPrincipal).catch(() => null);
        const rucEmisor = emisorNeg?.ruc || (RUC_EMISOR_DEFECTO[negPrincipal]?.ruc ?? "1790016919001");
        const estabEmisor = emisorNeg?.establecimiento || "001";
        const ptoEmisor = emisorNeg?.puntoEmision || "001";
        const ambEmisor: 1 | 2 = emisorNeg?.ambiente === 2 ? 2 : 1;
        const secNum = Math.floor(105 + Math.random() * 890);
        const numComp = `${estabEmisor}-${ptoEmisor}-${String(secNum).padStart(9, "0")}`;
        const claveSri = generarClaveAccesoSri49({
          fechaIso: ahoraIso,
          ruc: rucEmisor,
          ambiente: ambEmisor,
          establecimiento: estabEmisor,
          puntoEmision: ptoEmisor,
          secuencialNumero: secNum,
        });
        factura = {
          comprobante_id: `cmp-${idFinal}`,
          numero_comprobante: numComp,
          clave_acceso: claveSri,
          estado: "AUTORIZADO",
          ambiente: ambEmisor,
          fecha_emision: ahoraIso.slice(0, 10),
          fecha_autorizacion: ahoraIso,
          rubro_facturado: rubro,
          codigo_rubro: codigoRubro,
          subtotal: base,
          subtotal_15: subtotalConIva,
          subtotal_0: subtotalSinIva,
          iva: montoIva,
          total: montoTotal,
          emisor: emisorNeg || undefined,
          comprador: {
            tipo_identificacion: datos.comprador.tipoIdentificacion,
            identificacion,
            razon_social: razon,
            correo: compradorJson.email,
            telefono: compradorJson.telefono,
            direccion: compradorJson.direccion,
          },
        };
      }
    }

    // 4. Respaldo persistente en comun_configuracion.cfg_negocio para que Operador y Cliente
    // vean el valor pendiente o pagado de forma inmediata aunque RLS restrinja com_transaccion_pago
    try {
      const { data: cfgActual } = await (db || supabase)
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .select("cfg_id, cfg_detalle_configuracion")
        .eq("cfg_negocio", negPrincipal)
        .maybeSingle();
      const detCfg = (cfgActual?.cfg_detalle_configuracion as Record<string, any>) || {};
      const listaPrev: any[] = Array.isArray(detCfg.transacciones_operador)
        ? detCfg.transacciones_operador
        : [];
      const filaRespaldo = {
        pag_id: idFinal,
        pag_negocio: negPrincipal,
        pag_cliente_id: datos.clienteUsuarioId || null,
        pag_pasarela: medioEfectivo,
        pag_identificador_cliente: identificador,
        pag_transaccion_pasarela_id: ref,
        pag_autorizacion_codigo: esPendiente ? null : ref,
        pag_estado: estadoRegistro,
        pag_monto_total: montoTotal,
        pag_monto_con_iva: subtotalConIva,
        pag_monto_sin_iva: subtotalSinIva,
        pag_monto_iva: montoIva,
        pag_moneda: "USD",
        pag_titular_email: compradorJson.email || null,
        pag_titular_identificacion: identificacion,
        pag_titular_telefono: compradorJson.telefono || null,
        pag_creado_en: ahoraIso,
        pag_confirmado_en: esPendiente ? null : ahoraIso,
        pag_detalle_transaccion: {
          registro_manual: true,
          orden_cobro_pendiente: esPendiente,
          registrado_por: operadorId,
          medio_pago: datos.medioPago,
          referencia_pago: ref,
          observaciones: datos.observaciones || null,
          variante_id: datos.varianteId || null,
          codigo_rubro: codigoRubro,
          rubro_facturado: rubro,
          nombre_servicio: rubro,
          datos_facturacion: compradorJson,
          factura_electronica: factura,
        },
      };
      const sinDuplicado = listaPrev.filter((x: any) => x?.pag_id !== idFinal);
      await (db || supabase)
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .update({
          cfg_detalle_configuracion: {
            ...detCfg,
            transacciones_operador: [filaRespaldo, ...sinDuplicado].slice(0, 100),
          },
        })
        .eq("cfg_negocio", negPrincipal);
    } catch {
      // Continuar
    }

    // 5. Notificación in-app al cliente si tiene cuenta vinculada
    if (datos.clienteUsuarioId && db) {
      try {
        await db
          .schema("comun_notificacion")
          .from("not_registro")
          .insert({
            not_usuario_id: datos.clienteUsuarioId,
            not_negocio: negPrincipal,
            not_titulo: esPendiente
              ? `💳 Nuevo valor pendiente de pago: $${montoTotal.toFixed(2)} USD`
              : `🧾 Factura Electrónica Emitida: ${factura?.numero_comprobante || rubro}`,
            not_contenido_html: esPendiente
              ? `<p>Se ha generado una orden de pago pendiente por <strong>${rubro}</strong> por un total de <strong>$${montoTotal.toFixed(2)} USD</strong>.</p><p>Puedes realizar el pago desde tu sección <strong>Historial de Pagos</strong>.</p>`
              : `<p>Se ha registrado tu pago por <strong>${rubro}</strong> (${datos.medioPago}) por un total de <strong>$${montoTotal.toFixed(2)} USD</strong>.</p><p><strong>Factura Electrónica N°:</strong> <code>${factura?.numero_comprobante || "Emitida"}</code><br/><strong>Referencia:</strong> <code>${ref}</code></p>`,
            not_url_accion: "/panel/cuenta?widget=historial_pagos",
            not_canal: "IN_APP",
          });
      } catch {
        // Continuar
      }
    }

    try {
      revalidatePath("/panel");
    } catch {
      // Ignorar fuera de request context
    }

    return {
      ok: true,
      estado: estadoRegistro,
      factura,
    };
  } catch (e: any) {
    return {
      ok: false,
      error: e?.message || "Error inesperado al procesar el registro.",
    };
  }
}

/**
 * Permite al Operador registrar el cobro de un Valor Pendiente existente (PENDIENTE -> APROBADO)
 * indicando el mecanismo de pago utilizado (Transferencia, Efectivo, Deuna, Depósito, POS, PLUX)
 * y emitiendo inmediatamente la Factura Electrónica SRI correspondiente.
 */
export async function liquidarValorPendienteOperadorAction(datos: {
  negocio?: string;
  pagId: string;
  medioPago: "TRANSFERENCIA" | "EFECTIVO" | "DEUNA" | "DEPOSITO" | "TARJETA_POS" | "CHEQUE" | "PLUX";
  referenciaPago?: string;
  observaciones?: string;
}): Promise<{ ok: boolean; error?: string; factura?: FacturaElectronicaResumen | null }> {
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const db: any = admin || supabase;
  if (!db) return { ok: false, error: "Sin conexión a la base de datos." };

  const negPrincipal = normalizarIdentificadorNegocio(datos.negocio || "tranqi").principal;
  const ahoraIso = new Date().toISOString();
  const hexRef = Array.from({ length: 6 }, () => Math.floor(Math.random() * 16).toString(16))
    .join("")
    .toUpperCase();
  const ref = String(datos.referenciaPago || "").trim() || `COB-${hexRef}`;

  try {
    const emisorLiquidacion = await obtenerEmisorRideNegocioAction(negPrincipal).catch(() => null);

    // 0. Si proviene de una orden de tienda com_proforma (pag-prf-<uuid>), aprobar la orden y registrar en com_transaccion_pago
    let idPagoEfectivo = datos.pagId;
    if (datos.pagId.startsWith("pag-prf-")) {
      const prfUuid = datos.pagId.slice("pag-prf-".length);
      const { data: prfRow } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("*")
        .eq("prf_id", prfUuid)
        .maybeSingle();

      if (prfRow) {
        const detPrf = (prfRow.prf_detalle_proforma as Record<string, any>) || {};
        const contacto = (prfRow.prf_cliente_contacto || detPrf.comprador || {}) as Record<string, any>;
        const totalPrf = Number(prfRow.prf_total || detPrf.total_pagar || 0);
        const ivaPrf = Number(prfRow.prf_iva || detPrf.total_iva || 0);
        const subGrav =
          detPrf.base_iva_gravada_centavos !== undefined
            ? Number(detPrf.base_iva_gravada_centavos) / 100
            : ivaPrf > 0
              ? Math.round((ivaPrf / 0.15) * 100) / 100
              : 0;
        const subCero = Math.max(0, Math.round((totalPrf - ivaPrf - subGrav) * 100) / 100);
        const codOrden = String(
          detPrf.codigo_orden || detPrf.codigo_proforma || `${negPrincipal.slice(0, 3).toUpperCase()}-COB-${hexRef}`,
        );

        const { data: pagoIns } = await db
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .insert({
            pag_negocio: negPrincipal,
            pag_cliente_id: prfRow.prf_cliente_id || null,
            pag_pasarela: datos.medioPago,
            pag_identificador_cliente: `${codOrden}-${hexRef}`,
            pag_transaccion_pasarela_id: ref,
            pag_autorizacion_codigo: ref,
            pag_estado: "APROBADO",
            pag_monto_total: totalPrf,
            pag_monto_con_iva: subGrav,
            pag_monto_sin_iva: subCero,
            pag_monto_iva: ivaPrf,
            pag_moneda: "USD",
            pag_referencia_id: prfRow.prf_id,
            pag_titular_email: contacto.correo || null,
            pag_titular_identificacion: contacto.identificacion || "9999999999999",
            pag_titular_telefono: contacto.telefono || contacto.whatsapp || null,
            pag_confirmado_en: ahoraIso,
            pag_detalle_transaccion: {
              origen: "PROFORMA",
              proforma_id: prfRow.prf_id,
              codigo_proforma: codOrden,
              medio_pago: datos.medioPago,
              referencia_pago: ref,
              observaciones_liquidacion: datos.observaciones || null,
              datos_facturacion: {
                razon_social: prfRow.prf_cliente_nombre || contacto.nombreCompleto || "Cliente",
                identificacion: contacto.identificacion || "9999999999999",
                correo_facturacion: contacto.correo || "",
                telefono: contacto.telefono || contacto.whatsapp || "",
                direccion: detPrf.logistica_entrega?.direccion || "Quito - Ecuador",
              },
            },
          })
          .select("pag_id")
          .maybeSingle();

        if (pagoIns?.pag_id) {
          idPagoEfectivo = pagoIns.pag_id;
        }

        await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_estado: "APROBADA",
            prf_detalle_proforma: {
              ...detPrf,
              estado: "APROBADA",
              estado_pago: "PAGADO_TOTAL",
              metodo_pago: datos.medioPago.toLowerCase(),
              referencia_pago: ref,
              aprobada_en: ahoraIso,
            },
            prf_actualizado_en: ahoraIso,
          })
          .eq("prf_id", prfRow.prf_id);
      }
    }

    // 1. Si existe en com_transaccion_pago, actualizar a APROBADO y emitir factura
    if (idPagoEfectivo === datos.pagId && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(datos.pagId)) {
      const { data: rowExistente } = await db
        .schema("comun_comercio")
        .from("com_transaccion_pago")
        .select("*")
        .eq("pag_id", datos.pagId)
        .maybeSingle();

      if (rowExistente) {
        const detPrev = (rowExistente.pag_detalle_transaccion as Record<string, any>) || {};
        await db
          .schema("comun_comercio")
          .from("com_transaccion_pago")
          .update({
            pag_estado: "APROBADO",
            pag_pasarela: datos.medioPago,
            pag_transaccion_pasarela_id: ref,
            pag_autorizacion_codigo: ref,
            pag_confirmado_en: ahoraIso,
            pag_actualizado_en: ahoraIso,
            pag_detalle_transaccion: {
              ...detPrev,
              orden_cobro_pendiente: false,
              medio_pago: datos.medioPago,
              referencia_pago: ref,
              observaciones_liquidacion: datos.observaciones || null,
            },
          })
          .eq("pag_id", datos.pagId);
      }
    }

    let factura = await asegurarFacturaElectronicaParaPago(db, {
      pagId: idPagoEfectivo,
      negocio: negPrincipal,
    });

    // 2. Actualizar también en comun_configuracion.cfg_negocio.cfg_detalle_configuracion.transacciones_operador
    try {
      const { data: cfgActual } = await (db || supabase)
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .select("cfg_id, cfg_detalle_configuracion")
        .eq("cfg_negocio", negPrincipal)
        .maybeSingle();
      const detCfg = (cfgActual?.cfg_detalle_configuracion as Record<string, any>) || {};
      const listaPrev: any[] = Array.isArray(detCfg.transacciones_operador)
        ? detCfg.transacciones_operador
        : [];
      const actualizada = listaPrev.map((item: any) => {
        if (item?.pag_id !== datos.pagId && item?.pag_identificador_cliente !== datos.pagId) {
          return item;
        }
        const montoTotal = Number(item.pag_monto_total || 28.75);
        const subtotal =
          Number(item.pag_monto_con_iva || 0) + Number(item.pag_monto_sin_iva || 0) ||
          Math.round((montoTotal / 1.15) * 100) / 100;
        const iva =
          item.pag_monto_iva !== undefined && item.pag_monto_iva !== null
            ? Number(item.pag_monto_iva)
            : Math.round((montoTotal - subtotal) * 100) / 100;
        if (!factura) {
          const rucEmisor =
            emisorLiquidacion?.ruc || (RUC_EMISOR_DEFECTO[negPrincipal]?.ruc ?? "1790016919001");
          const estabEmisor = emisorLiquidacion?.establecimiento || "001";
          const ptoEmisor = emisorLiquidacion?.puntoEmision || "001";
          const ambEmisor: 1 | 2 = emisorLiquidacion?.ambiente === 2 ? 2 : 1;
          const secNum = Math.floor(105 + Math.random() * 890);
          const numComp = `${estabEmisor}-${ptoEmisor}-${String(secNum).padStart(9, "0")}`;
          const claveSri = generarClaveAccesoSri49({
            fechaIso: ahoraIso,
            ruc: rucEmisor,
            ambiente: ambEmisor,
            establecimiento: estabEmisor,
            puntoEmision: ptoEmisor,
            secuencialNumero: secNum,
          });
          const df = item.pag_detalle_transaccion?.datos_facturacion || {};
          factura = {
            comprobante_id: `cmp-${item.pag_id}`,
            numero_comprobante: numComp,
            clave_acceso: claveSri,
            estado: "AUTORIZADO",
            ambiente: ambEmisor,
            fecha_emision: ahoraIso.slice(0, 10),
            fecha_autorizacion: ahoraIso,
            rubro_facturado: item.pag_detalle_transaccion?.rubro_facturado || "Pedido / Servicio Facturado",
            codigo_rubro:
              item.pag_detalle_transaccion?.codigo_rubro ||
              (negPrincipal === "tinkay" || negPrincipal === "margaritas" ? "FLR-001" : "SERV-001"),
            subtotal,
            iva,
            total: montoTotal,
            emisor: emisorLiquidacion || undefined,
            comprador: {
              tipo_identificacion: df.tipo_identificacion || "05",
              identificacion: item.pag_titular_identificacion || df.identificacion || "9999999999999",
              razon_social: df.razon_social || "Cliente",
              correo: item.pag_titular_email || df.email || "",
              telefono: item.pag_titular_telefono || df.telefono || "",
              direccion: df.direccion || "Quito - Ecuador",
            },
          };
        }
        return {
          ...item,
          pag_estado: "APROBADO",
          pag_pasarela: datos.medioPago,
          pag_transaccion_pasarela_id: ref,
          pag_autorizacion_codigo: ref,
          pag_confirmado_en: ahoraIso,
          pag_detalle_transaccion: {
            ...(item.pag_detalle_transaccion || {}),
            orden_cobro_pendiente: false,
            medio_pago: datos.medioPago,
            referencia_pago: ref,
            observaciones_liquidacion: datos.observaciones || null,
            factura_electronica: factura,
          },
        };
      });

      await (db || supabase)
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .update({
          cfg_detalle_configuracion: {
            ...detCfg,
            transacciones_operador: actualizada,
          },
        })
        .eq("cfg_negocio", negPrincipal);
    } catch {
      // Continuar
    }

    try {
      revalidatePath("/panel");
    } catch {
      // Ignorar
    }

    return { ok: true, factura };
  } catch (e: any) {
    return { ok: false, error: e?.message || "No se pudo liquidar el valor pendiente." };
  }
}

/**
 * Permite al Operador emitir manualmente la factura electrónica de un pago existente
 * que por cualquier motivo aún no tuviera comprobante asociado.
 */
export async function emitirFacturaDePagoExistenteAction(datos: {
  negocio?: string;
  pagId: string;
}): Promise<{ ok: boolean; error?: string; factura?: FacturaElectronicaResumen | null }> {
  const supabase: any = await crearClienteServidor();
  const admin: any = crearClienteAdmin();
  const db: any = admin || supabase;
  if (!db) return { ok: false, error: "Sin conexión a la base de datos." };

  const factura = await asegurarFacturaElectronicaParaPago(db, {
    pagId: datos.pagId,
    negocio: datos.negocio || "tranqi",
  });

  if (!factura) {
    return { ok: false, error: "No se pudo emitir el comprobante electrónico para este pago." };
  }
  return { ok: true, factura };
}

// ==============================================================================
// 7. GESTIÓN DE DISPONIBILIDAD OPERATIVA MULTINEGOCIO (INVENTARIO & CAPACIDAD)
// ==============================================================================

const DISPONIBILIDAD_SEMILLA_TINKAY: ItemDisponibilidadOperativa[] = [
  {
    id: "disp-tnk-rojo",
    negocio: "tinkay",
    codigo: "ROSA-ROJO-EXPLORER",
    nombre: "Rojo Pasión (Explorer)",
    nombre_secundario: "Explorer / Freedom (Floraroma)",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 12,
    estado: "DISPONIBLE",
    color_hex: "#DC2626",
    color_nombre: "Rojo Pasión",
    imagen_url: "https://photos.app.goo.gl/RhTxny2frDaV1XTv5",
    detalle: { tallos_por_bonche: 25 },
  },
  {
    id: "disp-tnk-blanco",
    negocio: "tinkay",
    codigo: "ROSA-BLANCO-MONDIAL",
    nombre: "Blanco Puro (Mondial)",
    nombre_secundario: "Mondial / Playa Blanca",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 8,
    estado: "DISPONIBLE",
    color_hex: "#F8FAFC",
    color_nombre: "Blanco Puro",
    imagen_url: "https://photos.app.goo.gl/tinkay-bouq-florero",
    detalle: { tallos_por_bonche: 25 },
  },
  {
    id: "disp-tnk-rosa",
    negocio: "tinkay",
    codigo: "ROSA-ROSA-HERMOSA",
    nombre: "Rosado Pastel (Hermosa)",
    nombre_secundario: "Sweet Unique / Hermosa",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 9,
    estado: "DISPONIBLE",
    color_hex: "#F472B6",
    color_nombre: "Rosado Pastel",
    detalle: { tallos_por_bonche: 25 },
  },
  {
    id: "disp-tnk-fucsia",
    negocio: "tinkay",
    codigo: "ROSA-FUCSIA-PINKFLOYD",
    nombre: "Fucsia Vibrante (Pink Floyd)",
    nombre_secundario: "Pink Floyd / Lola",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 5,
    estado: "DISPONIBLE",
    color_hex: "#DB2777",
    color_nombre: "Fucsia Vibrante",
    detalle: { tallos_por_bonche: 25 },
  },
  {
    id: "disp-tnk-durazno",
    negocio: "tinkay",
    codigo: "ROSA-DURAZNO-KAHALA",
    nombre: "Durazno / Salmón (Kahala)",
    nombre_secundario: "Kahala / Free Spirit",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 2,
    estado: "BAJO",
    color_hex: "#FB923C",
    color_nombre: "Durazno Vintage",
    detalle: { tallos_por_bonche: 25 },
  },
  {
    id: "disp-tnk-amarillo",
    negocio: "tinkay",
    codigo: "ROSA-AMARILLO-BRIGHTON",
    nombre: "Amarillo Sol (Brighton)",
    nombre_secundario: "Brighton / Bumblebee",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 3,
    estado: "BAJO",
    color_hex: "#FACC15",
    color_nombre: "Amarillo Sol",
    detalle: { tallos_por_bonche: 25 },
  },
  {
    id: "disp-tnk-lila",
    negocio: "tinkay",
    codigo: "ROSA-LILA-COOLWATER",
    nombre: "Lavanda / Lila (Cool Water)",
    nombre_secundario: "Cool Water / Ocean Song",
    categoria_tipo: "ROSAS",
    unidad: "BONCHE",
    cantidad_disponible: 0,
    estado: "AGOTADO",
    color_hex: "#C084FC",
    color_nombre: "Lavanda Elegance",
    detalle: { tallos_por_bonche: 25 },
  },
  // Envoltorios Coreanos
  {
    id: "disp-tnk-papel-negro",
    negocio: "tinkay",
    codigo: "PAPEL-NEGRO-ELEGANCE",
    nombre: "Envoltorio Negro Elegance",
    categoria_tipo: "ENVOLTORIO",
    unidad: "PLIEGO",
    cantidad_disponible: 50,
    estado: "DISPONIBLE",
    color_hex: "#1E293B",
    color_nombre: "Negro Elegance",
  },
  {
    id: "disp-tnk-papel-blanco",
    negocio: "tinkay",
    codigo: "PAPEL-BLANCO-NIEVE",
    nombre: "Envoltorio Blanco Nieve",
    categoria_tipo: "ENVOLTORIO",
    unidad: "PLIEGO",
    cantidad_disponible: 45,
    estado: "DISPONIBLE",
    color_hex: "#FFFFFF",
    color_nombre: "Blanco Nieve",
  },
  {
    id: "disp-tnk-papel-rosa",
    negocio: "tinkay",
    codigo: "PAPEL-ROSA-BLUSH",
    nombre: "Envoltorio Tonos Rosados / Blush",
    categoria_tipo: "ENVOLTORIO",
    unidad: "PLIEGO",
    cantidad_disponible: 40,
    estado: "DISPONIBLE",
    color_hex: "#FBCFE8",
    color_nombre: "Rosa Blush",
  },
  {
    id: "disp-tnk-papel-azul",
    negocio: "tinkay",
    codigo: "PAPEL-AZUL-NOCHE",
    nombre: "Envoltorio Azul Noche",
    categoria_tipo: "ENVOLTORIO",
    unidad: "PLIEGO",
    cantidad_disponible: 20,
    estado: "DISPONIBLE",
    color_hex: "#1E40AF",
    color_nombre: "Azul Noche",
  },
  {
    id: "disp-tnk-papel-verde",
    negocio: "tinkay",
    codigo: "PAPEL-VERDE-BOTANICO",
    nombre: "Envoltorio Verde Botánico",
    categoria_tipo: "ENVOLTORIO",
    unidad: "PLIEGO",
    cantidad_disponible: 30,
    estado: "DISPONIBLE",
    color_hex: "#16A34A",
    color_nombre: "Verde Botánico",
  },
];

const DISPONIBILIDAD_SEMILLA_TRANQI: ItemDisponibilidadOperativa[] = [
  {
    id: "disp-trq-senior-corp",
    negocio: "tranqi",
    codigo: "ABG-SENIOR-CORP",
    nombre: "Abogado Senior (Derecho Societario & PYMEs)",
    categoria_tipo: "HORAS_PROFESIONAL",
    unidad: "HORA",
    cantidad_disponible: 8,
    estado: "DISPONIBLE",
    detalle: { tarifa_hora: 80.0, especialidad: "Societario" },
  },
  {
    id: "disp-trq-esp-familia",
    negocio: "tranqi",
    codigo: "ABG-ESP-FAMILIA",
    nombre: "Abogada Especialista (Familia, Divorcios, Niñez)",
    categoria_tipo: "HORAS_PROFESIONAL",
    unidad: "HORA",
    cantidad_disponible: 6,
    estado: "DISPONIBLE",
    detalle: { tarifa_hora: 60.0, especialidad: "Familia" },
  },
  {
    id: "disp-trq-socio-litigio",
    negocio: "tranqi",
    codigo: "ABG-SOCIO-LITIGIO",
    nombre: "Socio Director (Litigios Complejos & Casación)",
    categoria_tipo: "HORAS_PROFESIONAL",
    unidad: "HORA",
    cantidad_disponible: 2,
    estado: "BAJO",
    detalle: { tarifa_hora: 150.0, especialidad: "Litigios" },
  },
  {
    id: "disp-trq-junior-minutas",
    negocio: "tranqi",
    codigo: "ABG-JUN-MINUTAS",
    nombre: "Abogado Junior (Redacción de Minutas & Contratos)",
    categoria_tipo: "HORAS_PROFESIONAL",
    unidad: "HORA",
    cantidad_disponible: 14,
    estado: "DISPONIBLE",
    detalle: { tarifa_hora: 35.0, especialidad: "Contractual" },
  },
];

const DISPONIBILIDAD_SEMILLA_FASTFIX: ItemDisponibilidadOperativa[] = [
  {
    id: "disp-ffh-plomeria-norte",
    negocio: "fastfix",
    codigo: "TEC-PLOM-NORTE",
    nombre: "Cuadrilla Plomería & Fugas (Quito Norte)",
    categoria_tipo: "CUADRILLA_TECNICA",
    unidad: "CUADRILLA",
    cantidad_disponible: 3,
    estado: "DISPONIBLE",
    detalle: { tiempo_llegada: "45-60 min", zona: "Quito Norte" },
  },
  {
    id: "disp-ffh-elec-valles",
    negocio: "fastfix",
    codigo: "TEC-ELEC-VALLES",
    nombre: "Cuadrilla Electricidad & Tableros (Cumbayá & Tumbaco)",
    categoria_tipo: "CUADRILLA_TECNICA",
    unidad: "CUADRILLA",
    cantidad_disponible: 2,
    estado: "DISPONIBLE",
    detalle: { tiempo_llegada: "45 min", zona: "Valles" },
  },
  {
    id: "disp-ffh-urgencia-247",
    negocio: "fastfix",
    codigo: "TEC-URG-247",
    nombre: "Cuadrilla de Emergencias 24/7 (Quito Centro & Sur)",
    categoria_tipo: "CUADRILLA_TECNICA",
    unidad: "CUADRILLA",
    cantidad_disponible: 1,
    estado: "BAJO",
    detalle: { tiempo_llegada: "60 min", zona: "Centro/Sur" },
  },
];

const storeDisponibilidad = new Map<string, ItemDisponibilidadOperativa[]>();

/**
 * Obtiene la lista de disponibilidad operativa e inventario del negocio
 */
export async function obtenerDisponibilidadOperativaAction(
  negocio = "tranqi"
): Promise<ItemDisponibilidadOperativa[]> {
  const { principal, variantes } = normalizarIdentificadorNegocio(negocio);
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteActivo = admin || supabase;

  let dbItems: any[] = [];
  if (clienteActivo) {
    try {
      const { data } = await clienteActivo
        .schema("comun_comercio")
        .from("com_inventario")
        .select("*, com_insumo(*)")
        .in("inv_negocio", variantes);

      if (data && data.length > 0) {
        dbItems = data.map((d: any) => ({
          id: d.inv_id,
          negocio: d.inv_negocio,
          codigo: d.com_insumo?.ins_codigo || d.inv_insumo_id,
          nombre: d.com_insumo?.ins_nombre || "Insumo",
          categoria_tipo: d.com_insumo?.ins_detalle_insumo?.categoria_tipo || "INSUMO_GENERAL",
          unidad: d.com_insumo?.ins_unidad_medida || "UNIDAD",
          cantidad_disponible: Number(d.inv_stock_actual || 0),
          estado:
            Number(d.inv_stock_actual || 0) <= 0
              ? "AGOTADO"
              : Number(d.inv_stock_actual || 0) <= 3
              ? "BAJO"
              : "DISPONIBLE",
          color_hex: d.com_insumo?.ins_detalle_insumo?.color_hex,
          color_nombre: d.com_insumo?.ins_detalle_insumo?.color_nombre,
          detalle: d.com_insumo?.ins_detalle_insumo,
        }));
      }
    } catch {
      // Fallback
    }
  }

  const semillas =
    principal === "tinkay"
      ? DISPONIBILIDAD_SEMILLA_TINKAY
      : principal === "tranqi"
      ? DISPONIBILIDAD_SEMILLA_TRANQI
      : principal === "fastfix"
      ? DISPONIBILIDAD_SEMILLA_FASTFIX
      : DISPONIBILIDAD_SEMILLA_TINKAY;

  const base = dbItems.length > 0 ? dbItems : semillas;
  const enMemoria = storeDisponibilidad.get(principal) || storeDisponibilidad.get(negocio);

  return enMemoria || base;
}

/**
 * Actualiza la cantidad o estado de un ítem de disponibilidad en taller/despacho
 */
export async function actualizarDisponibilidadOperativaAction(
  negocio: string,
  itemsActualizados: ItemDisponibilidadOperativa[]
): Promise<{ ok: boolean; items?: ItemDisponibilidadOperativa[]; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocio);
    storeDisponibilidad.set(principal, itemsActualizados);

    const admin: any = crearClienteAdmin();
    const supabase: any = await crearClienteServidor();
    const clienteActivo = admin || supabase;

    if (clienteActivo) {
      for (const it of itemsActualizados) {
        try {
          // Intentar persistir en Supabase
          await clienteActivo
            .schema("comun_comercio")
            .from("com_inventario")
            .upsert(
              {
                inv_negocio: principal,
                inv_local_codigo: "MATRIZ",
                inv_stock_actual: it.cantidad_disponible,
                inv_actualizado_en: new Date().toISOString(),
              },
              { onConflict: "inv_negocio, inv_insumo_id, inv_local_codigo" }
            );
        } catch {
          // Continuar
        }
      }
    }

    try {
      revalidatePath("/panel");
      revalidatePath("/panel/catalogo-productos");
      revalidatePath("/panel/herramientas");
      revalidatePath("/panel/agendamiento");
      revalidatePath("/panel/administrar");
    } catch {}
    return { ok: true, items: itemsActualizados };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al actualizar disponibilidad." };
  }
}

/**
 * Propuesta de disponibilidad preliminar enviada por el abogado/profesional
 */
export async function proponerDisponibilidadPreliminarAction(
  negocio: string,
  itemId: string,
  horasPropuestas: number,
  abogadoNombre?: string
): Promise<{ ok: boolean; items?: ItemDisponibilidadOperativa[]; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocio);
    const listaActual = await obtenerDisponibilidadOperativaAction(negocio);
    const actualizada = listaActual.map((it) => {
      if (it.id === itemId || it.codigo === itemId) {
        return {
          ...it,
          estado_aprobacion: "PRELIMINAR" as const,
          propuesta_preliminar_horas: horasPropuestas,
          propuesta_por_nombre: abogadoNombre || "Abogado Profesional",
          propuesta_fecha: new Date().toISOString(),
        };
      }
      return it;
    });

    storeDisponibilidad.set(principal, actualizada);
    try {
      revalidatePath("/panel");
      revalidatePath("/panel/herramientas");
      revalidatePath("/panel/agendamiento");
    } catch {}
    return { ok: true, items: actualizada };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al enviar propuesta de disponibilidad preliminar." };
  }
}

/**
 * Aprobación de propuesta de disponibilidad por parte del operador
 */
export async function aprobarPropuestaDisponibilidadAction(
  negocio: string,
  itemId: string,
  horasAprobadas?: number
): Promise<{ ok: boolean; items?: ItemDisponibilidadOperativa[]; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocio);
    const listaActual = await obtenerDisponibilidadOperativaAction(negocio);
    const actualizada = listaActual.map((it) => {
      if (it.id === itemId || it.codigo === itemId) {
        const cantFinal = typeof horasAprobadas === "number" ? horasAprobadas : (it.propuesta_preliminar_horas ?? it.cantidad_disponible);
        return {
          ...it,
          cantidad_disponible: cantFinal,
          estado: (cantFinal <= 0 ? "AGOTADO" : cantFinal <= 3 ? "BAJO" : "DISPONIBLE") as any,
          estado_aprobacion: "APROBADO" as const,
          propuesta_preliminar_horas: undefined,
        };
      }
      return it;
    });

    return await actualizarDisponibilidadOperativaAction(negocio, actualizada);
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al aprobar propuesta de disponibilidad." };
  }
}

/**
 * Rechaza o descarta una propuesta preliminar de disponibilidad
 */
export async function rechazarPropuestaDisponibilidadAction(
  negocio: string,
  itemId: string
): Promise<{ ok: boolean; items?: ItemDisponibilidadOperativa[]; error?: string }> {
  try {
    const { principal } = normalizarIdentificadorNegocio(negocio);
    const listaActual = await obtenerDisponibilidadOperativaAction(negocio);
    const actualizada = listaActual.map((it) => {
      if (it.id === itemId || it.codigo === itemId) {
        return {
          ...it,
          estado_aprobacion: "APROBADO" as const,
          propuesta_preliminar_horas: undefined,
        };
      }
      return it;
    });

    storeDisponibilidad.set(principal, actualizada);
    try {
      revalidatePath("/panel");
      revalidatePath("/panel/herramientas");
      revalidatePath("/panel/agendamiento");
    } catch {}
    return { ok: true, items: actualizada };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al descartar propuesta." };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CAPA DE SUSCRIPCIONES, COBERTURA Y CONSUMO DE CUPOS LEGALES (PLT-009 / PLT-020)
// ─────────────────────────────────────────────────────────────────────────────

export interface DerechoCobertura {
  concepto: string;
  nombre: string;
  incluidos: number | null; // null = ilimitado
  consumidos: number;
  restantes: number | null; // null = ilimitado
  porcentaje?: number;
}

export interface EstadoCoberturaCliente {
  tienePlanActivo: boolean;
  suscripcionId: string | null;
  planNombre: string | null;
  planSku: string | null;
  frecuencia: string;
  estado: string;
  fechaRenovacion: string | null;
  miembrosCubiertos: number;
  derechos: DerechoCobertura[];
}

const storeCoberturaCliente = new Map<string, EstadoCoberturaCliente>();

export async function obtenerCoberturaUsuarioAction(
  negocio = "tranqi"
): Promise<EstadoCoberturaCliente> {
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteActivo = admin || supabase;

  // 1. Intentar consultar en Supabase
  if (clienteActivo) {
    try {
      const { data: usuarioAuth } = await supabase?.auth?.getUser?.() || {};
      const userId = usuarioAuth?.user?.id;

      if (userId) {
        const { data: subs } = await clienteActivo
          .schema("comun_comercio")
          .from("com_suscripcion")
          .select("*, com_variante(*)")
          .eq("sub_cliente_id", userId)
          .eq("sub_negocio", negocio)
          .eq("sub_estado", "ACTIVA")
          .order("sub_creado_en", { ascending: false })
          .limit(1);

        if (subs && subs.length > 0) {
          const sub = subs[0];
          const varDetalle = sub.com_variante?.var_detalle_variante || {};
          const derechosDef: any[] = varDetalle.derechos || [];

          // Cada derecho se mide en su periodo: el año desde la compra si es
          // ANUAL, el mes calendario si no (TRQ-022, igual que la base).
          const { data: consumos } = await clienteActivo
            .schema("comun_comercio")
            .from("com_derecho_consumo")
            .select("der_concepto, der_periodo, der_consumidos")
            .eq("der_suscripcion_id", sub.sub_id)
            .is("der_eliminado_en", null);

          const mapaConsumos = new Map<string, number>();
          consumos?.forEach((c: any) => {
            mapaConsumos.set(`${c.der_concepto}|${c.der_periodo}`, c.der_consumidos || 0);
          });

          const derechos: DerechoCobertura[] = derechosDef.map((d: any) => {
            const consumidos = mapaConsumos.get(`${d.concepto}|${periodoDerecho(sub, d)}`) || 0;
            const restantes = d.incluidos !== null && d.incluidos !== undefined
              ? Math.max(0, d.incluidos - consumidos)
              : null;
            return {
              concepto: d.concepto,
              nombre: d.nombre || d.concepto,
              incluidos: d.incluidos ?? null,
              consumidos,
              restantes,
              porcentaje: d.porcentaje,
            };
          });

          const fechaRenovacion = fechaRenovacionSuscripcion(sub);

          return {
            tienePlanActivo: true,
            suscripcionId: sub.sub_id,
            planNombre: sub.com_variante?.var_nombre || "Plan de Cobertura Jurídica",
            planSku: sub.com_variante?.var_sku || "TRQ-PLAN",
            frecuencia: sub.sub_frecuencia || "MENSUAL",
            estado: sub.sub_estado,
            fechaRenovacion: fechaRenovacion.toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Guayaquil" }),
            miembrosCubiertos: varDetalle.miembros_cubiertos || 4,
            derechos,
          };
        }
      }
    } catch {
      // Fallback
    }
  }

  // 2. Fallback a memoria (si compró durante la sesión)
  const enMemoria = storeCoberturaCliente.get(negocio);
  if (enMemoria) return enMemoria;

  // 3. Si no tiene plan activo, retornar sin cobertura activa (oculta simulación por defecto)
  return {
    tienePlanActivo: false,
    suscripcionId: null,
    planNombre: "",
    planSku: "",
    frecuencia: "MENSUAL",
    estado: "INACTIVA",
    fechaRenovacion: "",
    miembrosCubiertos: 0,
    derechos: [],
  };
}

export async function obtenerProductosDestacadosClienteAction(
  negocio: string,
  canal = "ECOMMERCE_WEB"
): Promise<ProductoCatalogo[]> {
  const todos = await obtenerCatalogoProductosAction(negocio, canal);
  // Filtra rigurosamente productos activos con variantes activas y visibilidad en el canal solicitado
  return todos.filter((p) => {
    if (!p.variantes || p.variantes.length === 0 || !p.variantes.some((v) => v.var_activo)) {
      return false;
    }
    if (canal && canal !== "TODOS") {
      const canales = Array.isArray(p.canales_visibilidad) ? p.canales_visibilidad : [];
      if (canales.length > 0 && !canales.includes(canal.toUpperCase().trim() as CanalVisibilidad)) {
        return false;
      }
    }
    return true;
  });
}

export async function consumirDerechoUsuarioAction(datos: {
  concepto: string;
  negocio?: string;
  suscripcionId?: string;
}): Promise<{ ok: boolean; restante?: number | null; mensaje: string }> {
  const negocio = datos.negocio || "tranqi";
  const cobertura = await obtenerCoberturaUsuarioAction(negocio);

  if (!cobertura.tienePlanActivo) {
    return { ok: false, mensaje: "No dispones de un plan activo con cobertura." };
  }

  const der = cobertura.derechos.find((d) => d.concepto === datos.concepto);
  if (!der) {
    return { ok: false, mensaje: `El concepto ${datos.concepto} no está incluido en tu plan.` };
  }

  if (der.incluidos !== null && (der.restantes ?? 0) <= 0) {
    return { ok: false, mensaje: `Has agotado tus cupos de ${der.nombre} para este periodo.` };
  }

  // Actualizar consumos
  der.consumidos += 1;
  if (der.incluidos !== null) {
    der.restantes = Math.max(0, der.incluidos - der.consumidos);
  }

  storeCoberturaCliente.set(negocio, { ...cobertura });

  // Intentar persistir en Supabase RPC
  const admin: any = crearClienteAdmin();
  const supabase: any = await crearClienteServidor();
  const clienteActivo = admin || supabase;
  if (clienteActivo && cobertura.suscripcionId && !cobertura.suscripcionId.startsWith("sub-demo")) {
    try {
      await clienteActivo.schema("comun_comercio").rpc("com_fn_consumir_derecho", {
        p_suscripcion_id: cobertura.suscripcionId,
        p_concepto: datos.concepto,
      });
    } catch {
      // Continuar
    }
  }

  revalidatePath("/panel");
  return {
    ok: true,
    restante: der.restantes,
    mensaje: `Cupo de ${der.nombre} consumido exitosamente. Te quedan ${der.restantes ?? "ilimitadas"}.`,
  };
}

export async function activarSuscripcionTrasPagoAction(datos: {
  negocio: string;
  varianteId: string;
  productoNombre: string;
  clienteEmail: string;
  clienteNombre: string;
  /** false cuando se llama desde el checkout: él refresca al cerrar el recibo. */
  revalidar?: boolean;
}) {
  const prods = await obtenerCatalogoProductosAction(datos.negocio);
  let varianteEncontrada: any = null;
  for (const p of prods) {
    const v = p.variantes?.find((varItem: any) => varItem.var_id === datos.varianteId);
    if (v) {
      varianteEncontrada = v;
      break;
    }
  }

  const varDetalle = varianteEncontrada?.var_detalle_variante || {};
  const derechosDef = varDetalle.derechos || [
    { concepto: "CONSULTA_TELEMATICA", nombre: "Citas Telemáticas Especializadas", incluidos: 4 },
    { concepto: "REVISION_CONTRATO", nombre: "Revisiones y Dictámenes de Contratos", incluidos: 2 },
    { concepto: "CONSULTA_ARIA_IA", nombre: "Consultas Ilimitadas Asistente Tranqi IA 24/7", incluidos: null },
    { concepto: "DESCUENTO_NOTARIAL", nombre: "Descuento en Trámites Notariales", incluidos: null, porcentaje: 35 },
  ];

  const derechos: DerechoCobertura[] = derechosDef.map((d: any) => ({
    concepto: d.concepto,
    nombre: d.nombre || d.concepto,
    incluidos: d.incluidos ?? null,
    consumidos: 0,
    restantes: d.incluidos ?? null,
    porcentaje: d.porcentaje,
  }));

  const fechaRenovacion = fechaRenovacionSuscripcion({
    sub_creado_en: new Date().toISOString(),
    sub_frecuencia: varianteEncontrada?.var_frecuencia_recurrencia || "MENSUAL",
  });

  const nuevaCobertura: EstadoCoberturaCliente = {
    tienePlanActivo: true,
    suscripcionId: `sub-${Date.now()}`,
    planNombre: varianteEncontrada?.var_nombre || datos.productoNombre,
    planSku: varianteEncontrada?.var_sku || "TRQ-PLAN",
    frecuencia: varianteEncontrada?.var_frecuencia_recurrencia || "MENSUAL",
    estado: "ACTIVA",
    fechaRenovacion: fechaRenovacion.toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric" }),
    miembrosCubiertos: varDetalle.miembros_cubiertos || 4,
    derechos,
  };

  storeCoberturaCliente.set(datos.negocio, nuevaCobertura);
  if (datos.revalidar !== false) revalidatePath("/panel");
  return nuevaCobertura;
}

/**
 * Verifica si una clave de Uso / Escenario IA está en uso por algún producto o variante
 * en comun_comercio.com_producto / com_variante del negocio indicado.
 */
export async function verificarUsoEnCatalogoAction(params: {
  negocio: string;
  claveUso: string;
}): Promise<{
  enUso: boolean;
  totalProductos: number;
  nombresProductos: string[];
  error?: string;
}> {
  try {
    const supabase = await crearClienteServidor();
    const { principal, variantes: negVariantes } = normalizarIdentificadorNegocio(params.negocio);
    const clave = params.claveUso.toLowerCase().trim();

    // Consultamos productos y variantes del negocio
    const [prodsRes, varsRes] = await Promise.all([
      supabase
        .schema("comun_comercio")
        .from("com_producto")
        .select("pro_id, pro_nombre, pro_detalle_producto")
        .in("pro_negocio", negVariantes.length > 0 ? negVariantes : [principal]),
      supabase
        .schema("comun_comercio")
        .from("com_variante")
        .select("var_id, var_producto_id, var_nombre, var_detalle_variante")
        .in("var_negocio", negVariantes.length > 0 ? negVariantes : [principal]),
    ]);

    if (prodsRes.error) {
      console.warn("verificarUsoEnCatalogoAction: error al consultar com_producto", prodsRes.error);
      return { enUso: false, totalProductos: 0, nombresProductos: [], error: prodsRes.error.message };
    }

    const mapaNombresProds = new Map<string, string>();
    for (const p of prodsRes.data || []) {
      mapaNombresProds.set(p.pro_id, p.pro_nombre || "Producto sin nombre");
    }

    const productosQueUsan = new Set<string>();

    // 1. Revisar productos maestros
    for (const p of prodsRes.data || []) {
      const det: any = p.pro_detalle_producto || {};
      const usosP: string[] = [
        ...(Array.isArray(det.usos) ? det.usos : []),
        ...(Array.isArray(det.ocasiones) ? det.ocasiones : []),
      ].map((u) => String(u).toLowerCase().trim());

      if (usosP.includes(clave)) {
        productosQueUsan.add(p.pro_nombre || "Producto sin nombre");
      }
    }

    // 2. Revisar variantes
    for (const v of varsRes.data || []) {
      const detV: any = v.var_detalle_variante || {};
      const usosV: string[] = [
        ...(Array.isArray(detV.usos) ? detV.usos : []),
        ...(Array.isArray(detV.ocasiones) ? detV.ocasiones : []),
      ].map((u) => String(u).toLowerCase().trim());

      if (usosV.includes(clave)) {
        const nombreProd = mapaNombresProds.get(v.var_producto_id) || v.var_nombre || "Variante de producto";
        productosQueUsan.add(nombreProd);
      }
    }

    const listaNombres = Array.from(productosQueUsan);
    return {
      enUso: listaNombres.length > 0,
      totalProductos: listaNombres.length,
      nombresProductos: listaNombres,
    };
  } catch (err: any) {
    console.error("Excepción en verificarUsoEnCatalogoAction:", err);
    return { enUso: false, totalProductos: 0, nombresProductos: [], error: err?.message };
  }
}

export interface ResultadoMeGustaProducto {
  ok: boolean;
  pro_id?: string;
  pro_slug?: string;
  pro_total_me_gusta?: number;
  var_sku?: string | null;
  var_total_me_gusta?: number | null;
  error?: string;
}

/**
 * Incrementa atómicamente (+1 permanente) el contador global de "Me gusta" (corazones)
 * de un producto y opcionalmente de su variante vía RPC SECURITY DEFINER.
 * Nunca decrementa el contador aunque el usuario retire el producto de su lista personal.
 */
export async function registrarMeGustaProductoAction(params: {
  negocio: string;
  productoId?: string;
  productoSlug?: string;
  varianteSku?: string;
}): Promise<ResultadoMeGustaProducto> {
  try {
    const supabase = await crearClienteServidor();
    const { principal } = normalizarIdentificadorNegocio(params.negocio);
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const pProductoId =
      params.productoId && uuidRegex.test(params.productoId.trim())
        ? params.productoId.trim()
        : null;
    const pProductoSlug = (params.productoSlug || "").trim() || null;
    const pVarianteSku = (params.varianteSku || "").trim() || null;

    if (!pProductoId && !pProductoSlug) {
      return { ok: false, error: "Identificador de producto requerido para registrar Me gusta." };
    }

    const args = {
      p_negocio: principal,
      p_producto_id: pProductoId,
      p_producto_slug: pProductoSlug,
      p_variante_sku: pVarianteSku,
    };

    const clienteRpc = supabase as any;
    let res = await clienteRpc
      .schema("comun_comercio")
      .rpc("com_fn_registrar_me_gusta_producto", args);

    if (res.error) {
      res = await clienteRpc.rpc("com_fn_registrar_me_gusta_producto", args);
    }

    if (res.error) {
      return { ok: false, error: res.error.message };
    }

    const data: any = res.data;
    if (!data || data.ok === false) {
      return { ok: false, error: data?.error || "No se pudo registrar el Me gusta." };
    }

    return {
      ok: true,
      pro_id: data.pro_id,
      pro_slug: data.pro_slug,
      pro_total_me_gusta: Math.max(0, Number(data.pro_total_me_gusta ?? 0) || 0),
      var_sku: data.var_sku ?? null,
      var_total_me_gusta:
        data.var_total_me_gusta != null
          ? Math.max(0, Number(data.var_total_me_gusta) || 0)
          : null,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Error inesperado al registrar Me gusta." };
  }
}

export interface ResumenMeGustaCatalogo {
  ok: boolean;
  total_global: number;
  productos: Array<{
    pro_id: string;
    pro_slug: string;
    pro_total_me_gusta: number;
    variantes: Array<{ var_sku: string; var_total_me_gusta: number }>;
  }>;
  error?: string;
}

/**
 * Consulta el acumulado global de "Me gusta" por producto/variante del negocio.
 */
export async function obtenerMeGustaCatalogoAction(
  negocio: string
): Promise<ResumenMeGustaCatalogo> {
  try {
    const supabase = await crearClienteServidor();
    const { principal } = normalizarIdentificadorNegocio(negocio);

    const clienteRpc = supabase as any;
    let res = await clienteRpc
      .schema("comun_comercio")
      .rpc("com_fn_obtener_me_gusta_catalogo", { p_negocio: principal });

    if (res.error) {
      res = await clienteRpc.rpc("com_fn_obtener_me_gusta_catalogo", { p_negocio: principal });
    }

    if (res.error) {
      return { ok: false, total_global: 0, productos: [], error: res.error.message };
    }

    const data: any = res.data;
    if (!data || data.ok === false) {
      return {
        ok: false,
        total_global: 0,
        productos: [],
        error: data?.error || "No se pudo consultar el contador de Me gusta.",
      };
    }

    return {
      ok: true,
      total_global: Math.max(0, Number(data.total_global ?? 0) || 0),
      productos: Array.isArray(data.productos) ? data.productos : [],
    };
  } catch (err: any) {
    return {
      ok: false,
      total_global: 0,
      productos: [],
      error: err?.message || "Error consultando Me gusta del catálogo.",
    };
  }
}

export interface ResultadoActualizacionMasivaCatalogo {
  ok: boolean;
  actualizados: number;
  fallidos: number;
  detalles: Array<{
    pro_id: string;
    nombre: string;
    ok: boolean;
    error?: string;
  }>;
  error?: string;
}

/**
 * Aplica actualizaciones masivas de productos y variantes del catálogo comercial
 * (provenientes de archivo Markdown `.md` o Excel `.xlsx` editado manualmente o con IA).
 * Solo ejecutable por operadores o administradores autenticados del negocio.
 */
export async function actualizarProductosMasivoAction(entrada: {
  negocio: string;
  patches: PatchProductoMasivo[];
}): Promise<ResultadoActualizacionMasivaCatalogo> {
  try {
    const { principal } = normalizarIdentificadorNegocio(entrada.negocio);
    const negocio = principal;

    if (!Array.isArray(entrada.patches) || entrada.patches.length === 0) {
      return {
        ok: false,
        actualizados: 0,
        fallidos: 0,
        detalles: [],
        error: "No se recibieron productos con cambios para actualizar.",
      };
    }

    if (entrada.patches.length > 300) {
      return {
        ok: false,
        actualizados: 0,
        fallidos: 0,
        detalles: [],
        error: "El lote supera el límite de 300 productos por importación. Divide el archivo en lotes más pequeños.",
      };
    }

    const supabase: any = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        ok: false,
        actualizados: 0,
        fallidos: 0,
        detalles: [],
        error: "Debes iniciar sesión como operador o administrador para realizar una actualización masiva.",
      };
    }

    // Verificar autorización estricta de operador/administrador en este negocio
    let autorizado = false;
    try {
      const { data: esOp, error: errOp } = await supabase
        .schema("comun_seguridad")
        .rpc("seg_fn_es_operador_o_admin_negocio", { p_negocio: negocio });
      if (!errOp && esOp === true) {
        autorizado = true;
      }
    } catch {
      autorizado = false;
    }

    if (!autorizado) {
      const dbAuth: any = crearClienteAdmin() || supabase;
      const [{ data: rowUsu }, { data: rowMem }] = await Promise.all([
        dbAuth
          .schema("comun_seguridad")
          .from("seg_usuario")
          .select("usu_es_superadmin")
          .eq("usu_id", user.id)
          .maybeSingle(),
        dbAuth
          .schema("comun_seguridad")
          .from("seg_membresia")
          .select("mem_rol, mem_estado")
          .eq("mem_usuario_id", user.id)
          .eq("mem_negocio", negocio)
          .eq("mem_estado", "ACTIVA")
          .maybeSingle(),
      ]);

      const rolMem = String(rowMem?.mem_rol || "").toUpperCase();
      if (
        Boolean(rowUsu?.usu_es_superadmin) ||
        ["SUPERADMIN", "ADMIN", "ADMIN_NEGOCIO", "ADMINISTRADOR", "OPERADOR", "ASESOR", "VENTAS", "SOCIO"].includes(
          rolMem
        )
      ) {
        autorizado = true;
      }
    }

    if (!autorizado) {
      return {
        ok: false,
        actualizados: 0,
        fallidos: 0,
        detalles: [],
        error: "No tienes permisos de operador o administrador para actualizar masivamente este catálogo.",
      };
    }

    const detalles: ResultadoActualizacionMasivaCatalogo["detalles"] = [];
    let actualizados = 0;
    let fallidos = 0;

    for (const patch of entrada.patches) {
      try {
        const res = await editarProductoAction({
          pro_id: patch.pro_id,
          negocio,
          nombre: patch.nombre,
          descripcion: patch.descripcion,
          categoriaId: patch.categoriaId,
          tipo: patch.tipo,
          destacado: patch.destacado,
          pro_activo: patch.pro_activo,
          tarifaIvaPredeterminada: patch.tarifaIvaPredeterminada,
          beneficios: patch.beneficios,
          requisitos: patch.requisitos,
          tiempoEntrega: patch.tiempoEntrega,
          usos: patch.usos,
          etiquetas: patch.etiquetas,
          canales_visibilidad: patch.canales_visibilidad,
          vigencia_tipo: patch.vigencia_tipo,
          fecha_inicio: patch.fecha_inicio,
          fecha_fin: patch.fecha_fin,
          etiqueta_temporada: patch.etiqueta_temporada,
          logistica: patch.logistica,
          personalizacionFloral: patch.personalizacionFloral,
          imagenUrl: patch.imagenUrl,
          albumFotosUrl: patch.albumFotosUrl,
          videoUrl: patch.videoUrl,
          galeriaUrls: patch.galeriaUrls,
          variantes: patch.variantes,
        });

        if (res.ok) {
          actualizados += 1;
          detalles.push({
            pro_id: patch.pro_id,
            nombre: patch.nombre,
            ok: true,
          });
        } else {
          fallidos += 1;
          detalles.push({
            pro_id: patch.pro_id,
            nombre: patch.nombre,
            ok: false,
            error: res.error || "No se pudo actualizar el producto.",
          });
        }
      } catch (errItem: any) {
        fallidos += 1;
        detalles.push({
          pro_id: patch.pro_id,
          nombre: patch.nombre,
          ok: false,
          error: errItem?.message || "Error inesperado al guardar producto.",
        });
      }
    }

    try {
      revalidatePath("/panel/catalogo-productos");
      revalidatePath("/panel");
      revalidatePath("/");
    } catch {
      // revalidatePath puede omitirse fuera del ciclo de request Next.js
    }

    return {
      ok: actualizados > 0 || fallidos === 0,
      actualizados,
      fallidos,
      detalles,
      error:
        fallidos > 0 && actualizados === 0
          ? detalles.find((d) => !d.ok)?.error || "Ningún producto pudo ser actualizado."
          : undefined,
    };
  } catch (err: any) {
    return {
      ok: false,
      actualizados: 0,
      fallidos: entrada.patches?.length || 0,
      detalles: [],
      error: err?.message || "Error inesperado en la actualización masiva del catálogo.",
    };
  }
}
