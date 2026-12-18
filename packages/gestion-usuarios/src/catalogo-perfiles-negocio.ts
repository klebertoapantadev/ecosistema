export type NegocioCanonico = "tranqi" | "tinkay" | "fastfix" | "margaritas";

export interface DefinicionPerfilNegocio {
  clave: string;
  nombre: string;
  nivel: number;
  asignable: boolean;
  descripcion: string;
}

export const ETIQUETA_NEGOCIO_CORTA: Record<NegocioCanonico, string> = {
  tranqi: "Tranqi",
  tinkay: "Tinkay",
  fastfix: "FastFix",
  margaritas: "Margaritas",
};

export function normalizarNegocioCanonico(negocio?: string | null): NegocioCanonico {
  const limpio = (negocio || "tranqi").trim().toLowerCase();
  if (limpio === "tinkay" || limpio === "tnk" || limpio.startsWith("tink")) return "tinkay";
  if (limpio === "fastfix" || limpio === "ffh" || limpio.startsWith("fast")) return "fastfix";
  if (limpio === "margaritas" || limpio === "mrg" || limpio.startsWith("marga")) return "margaritas";
  return "tranqi";
}

export const CATALOGO_PERFILES_POR_NEGOCIO: Record<NegocioCanonico, DefinicionPerfilNegocio[]> = {
  tranqi: [
    {
      clave: "CLIENTE",
      nombre: "Cliente Tranqi",
      nivel: 10,
      asignable: true,
      descripcion: "Perfil base de usuario en Tranqi. Acceso a planes legales, agendamiento, billetera, firma digital y mi cuenta.",
    },
    {
      clave: "OPERADOR",
      nombre: "Operador Tranqi",
      nivel: 30,
      asignable: true,
      descripcion: "Perfil operativo de Tranqi para atención al cliente, revisión de solicitudes de socios, términos y agenda.",
    },
    {
      clave: "ABOGADO",
      nombre: "Abogado Tranqi",
      nivel: 50,
      asignable: true,
      descripcion: "Socio abogado acreditado en Tranqi para atención legal de causas, citas, disponibilidad y especialidades.",
    },
    {
      clave: "ADMINISTRADOR",
      nombre: "Admin Tranqi",
      nivel: 80,
      asignable: true,
      descripcion: "Administrador de Tranqi: gestión de usuarios, red profesional, términos, facturación SRI y gobernanza.",
    },
    {
      clave: "SUPERADMIN",
      nombre: "SuperAdmin de Plataforma",
      nivel: 100,
      asignable: false,
      descripcion: "Gobernanza global de la plataforma y matriz de perfiles.",
    },
  ],
  tinkay: [
    {
      clave: "CLIENTE",
      nombre: "Cliente Tinkay",
      nivel: 10,
      asignable: true,
      descripcion: "Cliente de la tienda e-commerce de Tinkay Floristería.",
    },
    {
      clave: "DELIVERY_EXTERNO",
      nombre: "Delivery Subcontratado Tinkay",
      nivel: 12,
      asignable: true,
      descripcion: "Repartidor externo subcontratado en Tinkay: ve solo pedidos asignados, comparte GPS y confirma entrega.",
    },
    {
      clave: "DELIVERY",
      nombre: "Delivery Interno Tinkay",
      nivel: 15,
      asignable: true,
      descripcion: "Repartidor interno de Tinkay: ve pedidos listos/asignados, comparte GPS y confirma entregas con foto.",
    },
    {
      clave: "TALLER",
      nombre: "Taller Floral Tinkay",
      nivel: 18,
      asignable: true,
      descripcion: "Producción floral de Tinkay: cola de elaboración sin precios, estados de preparación e inventario de rosas.",
    },
    {
      clave: "VENTAS",
      nombre: "Ventas Tinkay",
      nivel: 20,
      asignable: true,
      descripcion: "Asesor comercial de Tinkay: conversaciones omnicanal, proformas, despacho a taller y entregas inmediatas.",
    },
    {
      clave: "OPERADOR",
      nombre: "Operador Tinkay",
      nivel: 30,
      asignable: true,
      descripcion: "Coordinación operativa integral en Tinkay: pedidos, taller, entregas, inventario, logística y clientes.",
    },
    {
      clave: "ADMINISTRADOR",
      nombre: "Admin Tinkay",
      nivel: 80,
      asignable: true,
      descripcion: "Administrador de Tinkay Floristería: control completo de operación, facturación SRI, equipo y configuración.",
    },
    {
      clave: "SUPERADMIN",
      nombre: "SuperAdmin de Plataforma",
      nivel: 100,
      asignable: false,
      descripcion: "Gobernanza global de la plataforma y matriz de perfiles.",
    },
  ],
  fastfix: [
    {
      clave: "CLIENTE",
      nombre: "Cliente FastFix",
      nivel: 10,
      asignable: true,
      descripcion: "Cliente de servicios de mantenimiento y reparaciones FastFix Home.",
    },
    {
      clave: "OPERADOR",
      nombre: "Operador FastFix",
      nivel: 30,
      asignable: true,
      descripcion: "Operador de coordinación y atención al cliente en FastFix Home.",
    },
    {
      clave: "TECNICO",
      nombre: "Técnico FastFix",
      nivel: 50,
      asignable: true,
      descripcion: "Técnico especialista habilitado para atender órdenes y servicios en FastFix Home.",
    },
    {
      clave: "ADMINISTRADOR",
      nombre: "Admin FastFix",
      nivel: 80,
      asignable: true,
      descripcion: "Administrador de FastFix Home: gestión de equipo, órdenes, facturación y configuración.",
    },
    {
      clave: "SUPERADMIN",
      nombre: "SuperAdmin de Plataforma",
      nivel: 100,
      asignable: false,
      descripcion: "Gobernanza global de la plataforma y matriz de perfiles.",
    },
  ],
  margaritas: [
    {
      clave: "CLIENTE",
      nombre: "Cliente Margaritas",
      nivel: 10,
      asignable: true,
      descripcion: "Cliente de la tienda e-commerce de Margaritas Floristería.",
    },
    {
      clave: "DELIVERY_EXTERNO",
      nombre: "Delivery Subcontratado Margaritas",
      nivel: 12,
      asignable: true,
      descripcion: "Repartidor externo subcontratado en Margaritas Floristería.",
    },
    {
      clave: "DELIVERY",
      nombre: "Delivery Interno Margaritas",
      nivel: 15,
      asignable: true,
      descripcion: "Repartidor interno de Margaritas Floristería.",
    },
    {
      clave: "TALLER",
      nombre: "Taller Floral Margaritas",
      nivel: 18,
      asignable: true,
      descripcion: "Equipo de producción floral de Margaritas Floristería.",
    },
    {
      clave: "VENTAS",
      nombre: "Ventas Margaritas",
      nivel: 20,
      asignable: true,
      descripcion: "Asesor comercial de Margaritas Floristería.",
    },
    {
      clave: "OPERADOR",
      nombre: "Operador Margaritas",
      nivel: 30,
      asignable: true,
      descripcion: "Operador integral de Margaritas Floristería.",
    },
    {
      clave: "ADMINISTRADOR",
      nombre: "Admin Margaritas",
      nivel: 80,
      asignable: true,
      descripcion: "Administrador de Margaritas Floristería.",
    },
    {
      clave: "SUPERADMIN",
      nombre: "SuperAdmin de Plataforma",
      nivel: 100,
      asignable: false,
      descripcion: "Gobernanza global de la plataforma y matriz de perfiles.",
    },
  ],
};

export function obtenerCatalogoPerfilesNegocio(
  negocio?: string | null,
  incluirSuperAdmin: boolean = false
): DefinicionPerfilNegocio[] {
  const canon = normalizarNegocioCanonico(negocio);
  const lista = CATALOGO_PERFILES_POR_NEGOCIO[canon] ?? CATALOGO_PERFILES_POR_NEGOCIO.tranqi;
  return incluirSuperAdmin ? [...lista] : lista.filter((p) => p.asignable);
}

export function esPerfilPermitidoEnNegocio(
  clave: string,
  negocio?: string | null,
  permitirSuperAdmin: boolean = false
): boolean {
  const claveUpper = (clave || "").trim().toUpperCase();
  if (!claveUpper) return false;
  const lista = obtenerCatalogoPerfilesNegocio(negocio, permitirSuperAdmin);
  return lista.some((p) => p.clave === claveUpper);
}

export function obtenerNombrePerfilNegocio(clave: string, negocio?: string | null): string {
  const claveUpper = (clave || "").trim().toUpperCase();
  const canon = normalizarNegocioCanonico(negocio);
  const match = (CATALOGO_PERFILES_POR_NEGOCIO[canon] ?? []).find((p) => p.clave === claveUpper);
  if (match) return match.nombre;
  if (claveUpper === "ADMIN") {
    return `Admin ${ETIQUETA_NEGOCIO_CORTA[canon]}`;
  }
  if (claveUpper === "SUPERADMIN") return "SuperAdmin de Plataforma";
  return clave;
}

export const WIDGETS_EXCLUSIVOS_FLORISTERIA = new Set<string>([
  "taller_floral",
  "inventario_rosas",
  "gastos_proveedores",
  "ventas_manuales",
  "cuentas_por_cobrar",
  "galeria_inmediata",
  "envio_pedidos_taller",
  "confirmacion_entregas",
  "admin_exequiales",
  "mi_carrito",
  "mis_compras",
  "mis_proformas",
  "promociones_cliente",
]);

export const WIDGETS_EXCLUSIVOS_LEGAL = new Set<string>([
  "socios",
  "solicitud_socio",
  "paquete_beneficios_abogados",
  "configuracion_contrato_abogado",
  "gestion_red_abogados",
  "mi_perfil_abogado",
  "disponibilidad_abogados",
  "compliance_score_legal",
  "legal_hr_laboral",
  "billetera_documentos",
  "firma_documentos_pdf",
]);

export const WIDGETS_EXCLUIDOS_POR_NEGOCIO: Record<NegocioCanonico, Set<string>> = {
  tranqi: new Set<string>([
    ...WIDGETS_EXCLUSIVOS_FLORISTERIA,
    "configuracion_marketing_meta",
    "configuracion_logistica",
    "consola_chat",
    "directorio_contactos",
    "chat_equipo",
    "pedidos_tienda",
    "testimonios_clientes",
    "estadisticas_ecommerce",
  ]),
  tinkay: new Set<string>([...WIDGETS_EXCLUSIVOS_LEGAL]),
  margaritas: new Set<string>([...WIDGETS_EXCLUSIVOS_LEGAL]),
  fastfix: new Set<string>([...WIDGETS_EXCLUSIVOS_LEGAL, ...WIDGETS_EXCLUSIVOS_FLORISTERIA]),
};

export function esWidgetPermitidoEnNegocio(widgetClave: string, negocio?: string | null): boolean {
  const clave = (widgetClave || "").trim().toLowerCase();
  if (!clave) return false;
  const canon = normalizarNegocioCanonico(negocio);
  const excluidos = WIDGETS_EXCLUIDOS_POR_NEGOCIO[canon];
  return !excluidos.has(clave);
}
