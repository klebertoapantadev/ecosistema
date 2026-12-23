import { cache } from "react";
import { cookies } from "next/headers";
import {
  obtenerPerfilActual,
  resolverOnboardingNegocio,
  type PerfilUsuario,
} from "@eco/identidad";
import { sincronizarAccesoRolTinkayAction } from "@eco/gestion-usuarios";

export const COOKIE_VISTA_ROL_TINKAY = "tinkay_preview_rol";

export type RolTinkayPortal =
  | "SUPERADMIN"
  | "ADMINISTRADOR"
  | "OPERADOR"
  | "VENTAS"
  | "TALLER"
  | "DELIVERY"
  | "DELIVERY_EXTERNO"
  | "CLIENTE";

export interface OpcionRolVistaPreviaTinkay {
  rol: RolTinkayPortal;
  etiqueta: string;
  etiquetaCorta: string;
  cantidadModulos: number;
}

export interface ContextoAccesoTinkay {
  perfil: PerfilUsuario | null;
  /** Rol efectivo mostrado en el menú y vistas (puede ser simulado si el usuario real es Admin). */
  rolPrincipal: RolTinkayPortal;
  /** Rol real del usuario en base de datos (nunca cambia por vista previa). */
  rolReal: RolTinkayPortal;
  /** true solo cuando el rol real en BDD es SUPERADMIN o ADMINISTRADOR. */
  esAdminReal: boolean;
  /** Rol actualmente previsualizado, o null si está viendo su rol real. */
  rolSimulado: RolTinkayPortal | null;
  etiquetaRol: string;
  rutaInicioRol: string;
  esSuperAdmin: boolean;
  esAdminTienda: boolean;
  esPersonalTienda: boolean;
  esCliente: boolean;
  clavesAutorizadas: Set<string>;
}

export const ETIQUETAS_ROL_TINKAY: Record<RolTinkayPortal, string> = {
  SUPERADMIN: "SuperAdmin de Plataforma",
  ADMINISTRADOR: "Admin Tinkay",
  OPERADOR: "Operador Tinkay",
  VENTAS: "Ventas Tinkay",
  TALLER: "Taller Floral Tinkay",
  DELIVERY: "Delivery Interno Tinkay",
  DELIVERY_EXTERNO: "Delivery Subcontratado Tinkay",
  CLIENTE: "Cliente Tinkay",
};

const ETIQUETAS_ROL = ETIQUETAS_ROL_TINKAY;

/**
 * Ruta de aterrizaje directo al abrir el portal o la PWA instalada (`/panel`).
 * Los roles operativos específicos entran directo a su herramienta sin pasar por un menú intermedio.
 */
export function obtenerRutaAterrizajePorRolTinkay(rol: RolTinkayPortal): string | null {
  switch (rol) {
    case "VENTAS":
      return "/panel/conversaciones";
    case "TALLER":
      return "/panel/taller";
    case "DELIVERY":
    case "DELIVERY_EXTERNO":
      return "/panel/entregas";
    default:
      return null;
  }
}

const MODULOS_POR_ROL: Record<RolTinkayPortal, string[]> = {
  SUPERADMIN: [
    "resumen",
    "estadisticas_ecommerce",
    "consola_chat",
    "directorio_contactos",
    "chat_equipo",
    "envio_pedidos_taller",
    "taller_floral",
    "confirmacion_entregas",
    "admin_exequiales",
    "galeria_inmediata",
    "inventario_rosas",
    "pedidos_tienda",
    "facturacion_electronica",
    "gastos_proveedores",
    "ventas_manuales",
    "cuentas_por_cobrar",
    "catalogo_productos",
    "galeria_medios",
    "gestion_usuarios",
    "testimonios_clientes",
    "configuracion_negocio",
    "configuracion_facturacion_sri",
    "configuracion_logistica",
    "pasarelas_pago",
    "configuracion_aria",
    "configuracion_marketing_meta",
    "servidor_correo",
    "tokens_mcp",
    "cuenta",
  ],
  ADMINISTRADOR: [
    "resumen",
    "estadisticas_ecommerce",
    "consola_chat",
    "directorio_contactos",
    "chat_equipo",
    "envio_pedidos_taller",
    "taller_floral",
    "confirmacion_entregas",
    "admin_exequiales",
    "galeria_inmediata",
    "inventario_rosas",
    "pedidos_tienda",
    "facturacion_electronica",
    "gastos_proveedores",
    "ventas_manuales",
    "cuentas_por_cobrar",
    "catalogo_productos",
    "galeria_medios",
    "gestion_usuarios",
    "testimonios_clientes",
    "configuracion_negocio",
    "configuracion_facturacion_sri",
    "configuracion_logistica",
    "pasarelas_pago",
    "configuracion_aria",
    "configuracion_marketing_meta",
    "servidor_correo",
    "tokens_mcp",
    "cuenta",
  ],
  OPERADOR: [
    "resumen",
    "consola_chat",
    "directorio_contactos",
    "chat_equipo",
    "envio_pedidos_taller",
    "taller_floral",
    "confirmacion_entregas",
    "admin_exequiales",
    "galeria_inmediata",
    "inventario_rosas",
    "pedidos_tienda",
    "facturacion_electronica",
    "gastos_proveedores",
    "ventas_manuales",
    "cuentas_por_cobrar",
    "catalogo_productos",
    "galeria_medios",
    "testimonios_clientes",
    "configuracion_logistica",
    "cuenta",
  ],
  // Ventas: concentrado en chats, chat del equipo, envío de órdenes de trabajo, proformas/pedidos, entrega inmediata e inventario
  VENTAS: [
    "consola_chat",
    "directorio_contactos",
    "chat_equipo",
    "envio_pedidos_taller",
    "pedidos_tienda",
    "ventas_manuales",
    "cuentas_por_cobrar",
    "galeria_inmediata",
    "galeria_medios",
    "inventario_rosas",
    "cuenta",
  ],
  // Taller: producción floral sin precios + chat del equipo + inventario de rosas + entrega inmediata
  TALLER: ["taller_floral", "chat_equipo", "inventario_rosas", "galeria_inmediata", "cuenta"],
  // Delivery Interno y Subcontratado: confirmación de entregas + GPS en ruta + chat del equipo
  DELIVERY: ["confirmacion_entregas", "chat_equipo", "cuenta"],
  DELIVERY_EXTERNO: ["confirmacion_entregas", "chat_equipo", "cuenta"],
  CLIENTE: ["resumen", "mis_compras", "mi_carrito", "mis_proformas", "promociones_cliente", "cuenta"],
};

export const ROLES_VISTA_PREVIA_ADMIN_TINKAY: readonly OpcionRolVistaPreviaTinkay[] = [
  {
    rol: "ADMINISTRADOR",
    etiqueta: "Admin Tinkay",
    etiquetaCorta: "Admin",
    cantidadModulos: MODULOS_POR_ROL.ADMINISTRADOR.length,
  },
  {
    rol: "OPERADOR",
    etiqueta: "Operador Tinkay",
    etiquetaCorta: "Operador",
    cantidadModulos: MODULOS_POR_ROL.OPERADOR.length,
  },
  {
    rol: "VENTAS",
    etiqueta: "Ventas Tinkay",
    etiquetaCorta: "Ventas",
    cantidadModulos: MODULOS_POR_ROL.VENTAS.length,
  },
  {
    rol: "TALLER",
    etiqueta: "Taller Floral",
    etiquetaCorta: "Taller",
    cantidadModulos: MODULOS_POR_ROL.TALLER.length,
  },
  {
    rol: "DELIVERY",
    etiqueta: "Delivery Interno",
    etiquetaCorta: "Delivery",
    cantidadModulos: MODULOS_POR_ROL.DELIVERY.length,
  },
  {
    rol: "DELIVERY_EXTERNO",
    etiqueta: "Delivery Subcontratado",
    etiquetaCorta: "Delivery Ext.",
    cantidadModulos: MODULOS_POR_ROL.DELIVERY_EXTERNO.length,
  },
  {
    rol: "CLIENTE",
    etiqueta: "Cliente (Portal Web)",
    etiquetaCorta: "Cliente",
    cantidadModulos: MODULOS_POR_ROL.CLIENTE.length,
  },
];

export function esRolTinkayValido(valor: unknown): valor is RolTinkayPortal {
  return (
    typeof valor === "string" &&
    Object.prototype.hasOwnProperty.call(MODULOS_POR_ROL, valor)
  );
}

/**
 * El layout del panel y cada página lo piden en la misma solicitud: con `cache` se
 * resuelve una sola vez (antes: 2× sesión, perfil, membresía y sincronización de rol).
 */
export const obtenerContextoAccesoTinkay = cache(obtenerContextoAccesoTinkayInterno);

async function obtenerContextoAccesoTinkayInterno(): Promise<ContextoAccesoTinkay> {
  // Sincronizar primero cualquier invitación pendiente o normalización de rol en BDD
  // antes de leer el perfil y membresía actuales (evita condición de carrera al ingresar por primera vez).
  const sync = await sincronizarAccesoRolTinkayAction();
  const perfilBase = await obtenerPerfilActual("tinkay");

  if (!perfilBase) {
    return {
      perfil: null,
      rolPrincipal: "CLIENTE",
      rolReal: "CLIENTE",
      esAdminReal: false,
      rolSimulado: null,
      etiquetaRol: "Cliente",
      rutaInicioRol: "/panel",
      esSuperAdmin: false,
      esAdminTienda: false,
      esPersonalTienda: false,
      esCliente: true,
      clavesAutorizadas: new Set(MODULOS_POR_ROL.CLIENTE),
    };
  }

  const perfil: PerfilUsuario =
    !perfilBase.tiene_membresia_negocio && sync.tieneMembresia
      ? {
          ...perfilBase,
          tiene_membresia_negocio: true,
          usu_onboarding_completo: resolverOnboardingNegocio(perfilBase, true, "tinkay"),
        }
      : perfilBase;

  const rolReal: RolTinkayPortal = sync.rolEfectivo || "CLIENTE";
  const esAdminReal = rolReal === "SUPERADMIN" || rolReal === "ADMINISTRADOR";

  // Solo Administradores / SuperAdmins reales pueden previsualizar el menú de otro rol
  let rolSimulado: RolTinkayPortal | null = null;
  if (esAdminReal) {
    try {
      const store = await cookies();
      const rawCookie = store.get(COOKIE_VISTA_ROL_TINKAY)?.value?.trim().toUpperCase();
      if (esRolTinkayValido(rawCookie) && rawCookie !== rolReal) {
        // Un ADMINISTRADOR no puede simular SUPERADMIN
        if (rawCookie !== "SUPERADMIN" || rolReal === "SUPERADMIN") {
          rolSimulado = rawCookie;
        }
      }
    } catch {
      // Fuera de contexto de request HTTP, mantener rol real
    }
  }

  const rolPrincipal: RolTinkayPortal = rolSimulado ?? rolReal;
  const esSuperAdmin = rolPrincipal === "SUPERADMIN";
  const esAdminTienda = rolPrincipal === "SUPERADMIN" || rolPrincipal === "ADMINISTRADOR";
  const esPersonalTienda =
    esAdminTienda ||
    rolPrincipal === "OPERADOR" ||
    rolPrincipal === "VENTAS" ||
    rolPrincipal === "TALLER" ||
    rolPrincipal === "DELIVERY" ||
    rolPrincipal === "DELIVERY_EXTERNO";
  const esCliente = rolPrincipal === "CLIENTE";

  return {
    perfil,
    rolPrincipal,
    rolReal,
    esAdminReal,
    rolSimulado,
    etiquetaRol: ETIQUETAS_ROL[rolPrincipal] || "Cliente",
    rutaInicioRol: obtenerRutaAterrizajePorRolTinkay(rolPrincipal) || "/panel",
    esSuperAdmin,
    esAdminTienda,
    esPersonalTienda,
    esCliente,
    clavesAutorizadas: new Set(MODULOS_POR_ROL[rolPrincipal] || MODULOS_POR_ROL.CLIENTE),
  };
}
