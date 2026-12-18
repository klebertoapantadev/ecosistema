"use client";
import React, { useState, useEffect, useRef } from "react";
import { SelectConBuscador } from "@eco/datagrid";
import { ModalConfirmarEliminacion } from "@eco/primitivas";
import {
  ShieldCheck, Users,
  CheckCircle2, ChevronDown, ChevronUp, Search, Sliders,
  Plus, Check, LayoutGrid, Layers, List, ExternalLink, PanelLeft, Eye, ArrowRight, ArrowLeft,
  Palette, UserCheck, X, Sparkles, Trash2, Star, Move, Copy, Package, GripVertical,
  Home, User, Settings, Shield, Folder, Wrench, Building, Briefcase, Bell, Database,
  Activity, Globe, Lock, KeyRound, CheckSquare, Terminal, Zap, Pencil, LogOut, LogIn,
  Forward, Inbox, FileText, Download, Printer, Share2, RotateCcw, Loader2, Scale, Bot, MapPin, ClipboardList, MessageSquare, MessageSquareHeart, Megaphone, CreditCard, type LucideIcon
} from "lucide-react";
import {
  guardarPerfil,
  guardarWidget,
  guardarAsignacionWidget,
  guardarConfiguracionPanelesPerfilAction,
  obtenerConfiguracionTodosPerfilesAction,
  obtenerDatosGestionUsuariosAction
} from "../acciones";
import { MATRIZ_FUNCIONAL_ROLES } from "../matriz-roles";
import type { UsuarioConMembresia } from "../consultas";
import {
  esPerfilPermitidoEnNegocio,
  esWidgetPermitidoEnNegocio,
  normalizarNegocioCanonico,
  obtenerNombrePerfilNegocio,
} from "../catalogo-perfiles-negocio";

export const CATALOGO_ICONOS_PANEL: Record<string, LucideIcon> = {
  Home,
  User,
  Settings,
  Shield,
  Sliders,
  Folder,
  Wrench,
  Building,
  Briefcase,
  Bell,
  Database,
  Activity,
  Globe,
  Sparkles,
  Lock,
  KeyRound,
  CheckSquare,
  Terminal,
  Zap,
  Eye,
  Search,
  Pencil,
  LogOut,
  LogIn,
  Forward,
  Inbox,
  Layers,
  LayoutGrid,
  PanelLeft,
  Bot,
};

export function IconoPanelDinamico({ nombreIcono, color, size = 18 }: { nombreIcono?: string; color?: string; size?: number }) {
  const IconoComp = (nombreIcono && CATALOGO_ICONOS_PANEL[nombreIcono]) || PanelLeft;
  return <IconoComp size={size} color={color} />;
}

export interface TemaPerfilDef {
  colorPrimario: string;
  colorFondoSuave: string;
  colorBorde: string;
  colorTexto: string;
  badgeBg: string;
  badgeTexto: string;
  iconoColor: string;
}

export const TEMAS_PERFIL: Record<string, TemaPerfilDef> = {
  CLIENTE: {
    colorPrimario: "#5000BA", // Violeta Púrpura Tranqi
    colorFondoSuave: "#F5F3FF",
    colorBorde: "#7C3AED",
    colorTexto: "#4C1D95",
    badgeBg: "#DDD6FE",
    badgeTexto: "#581C87",
    iconoColor: "#6D28D9"
  },
  DELIVERY_EXTERNO: {
    colorPrimario: "#C2410C",
    colorFondoSuave: "#FFF7ED",
    colorBorde: "#EA580C",
    colorTexto: "#9A3412",
    badgeBg: "#FFEDD5",
    badgeTexto: "#9A3412",
    iconoColor: "#C2410C"
  },
  DELIVERY: {
    colorPrimario: "#B45309",
    colorFondoSuave: "#FFFBEB",
    colorBorde: "#D97706",
    colorTexto: "#92400E",
    badgeBg: "#FEF3C7",
    badgeTexto: "#92400E",
    iconoColor: "#B45309"
  },
  TALLER: {
    colorPrimario: "#15803D",
    colorFondoSuave: "#F0FDF4",
    colorBorde: "#16A34A",
    colorTexto: "#166534",
    badgeBg: "#DCFCE7",
    badgeTexto: "#14532D",
    iconoColor: "#15803D"
  },
  VENTAS: {
    colorPrimario: "#1D4ED8",
    colorFondoSuave: "#EFF6FF",
    colorBorde: "#2563EB",
    colorTexto: "#1E40AF",
    badgeBg: "#DBEAFE",
    badgeTexto: "#1E3A8A",
    iconoColor: "#1D4ED8"
  },
  OPERADOR: {
    colorPrimario: "#0284C7", // Cyan / Azul Operativo
    colorFondoSuave: "#F0F9FF",
    colorBorde: "#0284C7",
    colorTexto: "#0369A1",
    badgeBg: "#BAE6FD",
    badgeTexto: "#075985",
    iconoColor: "#0284C7"
  },
  ABOGADO: {
    colorPrimario: "#05876E", // Verde Esmeralda Legal
    colorFondoSuave: "#ECFDF5",
    colorBorde: "#05876E",
    colorTexto: "#065F46",
    badgeBg: "#A7F3D0",
    badgeTexto: "#064E3B",
    iconoColor: "#05876E"
  },
  ADMINISTRADOR: {
    colorPrimario: "#D97706", // Ámbar / Oro Administración
    colorFondoSuave: "#FFFBEB",
    colorBorde: "#D97706",
    colorTexto: "#92400E",
    badgeBg: "#FDE68A",
    badgeTexto: "#78350F",
    iconoColor: "#B45309"
  },
  SUPERADMIN: {
    colorPrimario: "#111827", // Negro Ópalo / Plataforma Elite
    colorFondoSuave: "#F9FAFB",
    colorBorde: "#374151",
    colorTexto: "#111827",
    badgeBg: "#E5E7EB",
    badgeTexto: "#1F2937",
    iconoColor: "#111827"
  }
};

const TEMA_POR_DEFECTO: TemaPerfilDef = {
  colorPrimario: "#5000BA",
  colorFondoSuave: "#F5F3FF",
  colorBorde: "#5000BA",
  colorTexto: "#111111",
  badgeBg: "#E0E7FF",
  badgeTexto: "#3730A3",
  iconoColor: "#5000BA"
};

export interface PerfilDef {
  clave: string;
  nombre: string;
  nivel: number;
  ambito: string;
  descripcion: string;
  panelesAsignados: string[];
  widgetsAsignadosPorPanel: Record<string, string[]>;
  widgetsRetiradosPorPanel?: Record<string, string[]>;
  titulosWidgetsPorPanel?: Record<string, string>;
  actualizadoEn?: string;
  activo: boolean;
  esSuperAdmin?: boolean;
}

export interface PanelSidebarDef {
  id: string;
  nombre: string;
  ruta: string;
  descripcion: string;
  icono?: string;
  requiereMfa?: boolean;
  mostrarSinWidgets?: boolean;
  esPersonalizado?: boolean;
}

export interface WidgetInventarioDef {
  clave: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  ruta: string;
  rutaFisica?: string;
  panelId: string;
  activo: boolean;
  creadoEn?: string;
}

const PANELES_SIDEBAR_INICIALES: PanelSidebarDef[] = [
  {
    id: "panel_inicio",
    nombre: "Inicio (Tablero Principal)",
    ruta: "/panel",
    descripcion: "Pantalla principal que agrupa accesos rápidos y módulos según el rol del usuario.",
    icono: "Home",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_productos_servicios",
    nombre: "Productos Servicios",
    ruta: "/panel/productos-servicios",
    descripcion: "Catálogo completo de planes de protección, consultas jurídicas y trámites legales presentados de forma individual.",
    icono: "Layers",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_clientes",
    nombre: "Clientes",
    ruta: "/panel/clientes",
    descripcion: "Oferta comercial para personas naturales, citas, trámites familiares y opciones de clientes.",
    icono: "User",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_empresas",
    nombre: "Empresas",
    ruta: "/panel/empresas",
    descripcion: "Catálogo corporativo, constitución SAS, convenios de beneficios SATCOM y planes mensuales B2B.",
    icono: "Building",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_usuarios",
    nombre: "Usuarios",
    ruta: "/panel/usuarios",
    descripcion: "Directorio de usuarios, CRM Jurídico & Gestión de Clientes y Monitoreo de Notificaciones por Usuario.",
    icono: "Users",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_red_profesional",
    nombre: "Red profesional",
    ruta: "/panel/red-profesional",
    descripcion: "Aprobación de socios abogados y procesamiento de solicitudes de incorporación.",
    icono: "Briefcase",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_terminos",
    nombre: "Términos & Condiciones",
    ruta: "/panel/terminos",
    descripcion: "Términos, Consentimientos LOPDP y Configuración de Contrato de Socios.",
    icono: "FileText",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_agendamiento",
    nombre: "Agendamiento",
    ruta: "/panel/agendamiento",
    descripcion: "Mesa de asignaciones, contingencia de citas y disponibilidad horaria.",
    icono: "Calendar",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_administrar",
    nombre: "Administrar (Consola de Gestión)",
    ruta: "/panel/administrar",
    descripcion: "Consola de administración protegida para pagos, despacho de notificaciones, bitácoras y auditoría BDD.",
    icono: "Shield",
    requiereMfa: true,
    mostrarSinWidgets: true
  },
  {
    id: "panel_cuenta",
    nombre: "Mi Cuenta & Identidad",
    ruta: "/panel/cuenta",
    descripcion: "Perfil de usuario, conmutador de rol ('Ver como') e historial de accesos.",
    icono: "User",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_herramientas",
    nombre: "Herramientas",
    ruta: "/panel/herramientas",
    descripcion: "Herramientas digitales, firmado de documentos PDF y utilitarios del ecosistema.",
    icono: "Wrench",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_seguridad",
    nombre: "Seguridad",
    ruta: "/panel/seguridad",
    descripcion: "Seguridad MFA, autenticador e historial de accesos.",
    icono: "Shield",
    requiereMfa: false,
    mostrarSinWidgets: true
  },
  {
    id: "panel_configuracion",
    nombre: "Configuración & Gobernanza",
    ruta: "/panel/configuracion",
    descripcion: "Parámetros del negocio, servidor SMTP, perfiles y alertas de notificaciones.",
    icono: "Settings",
    requiereMfa: false,
    mostrarSinWidgets: true
  }
];

const PERFILES_INICIALES: PerfilDef[] = [
  {
    clave: "CLIENTE",
    nombre: "Cliente (Jerarquía Base)",
    nivel: 1,
    ambito: "Empresa",
    descripcion: "Perfil base de usuario. Acceso a paneles de Inicio, Productos Servicios, Agendamiento, Herramientas, Mi Cuenta y Preferencias de Notificaciones.",
    panelesAsignados: ["panel_inicio", "panel_productos_servicios", "panel_agendamiento", "panel_herramientas", "panel_cuenta", "panel_configuracion"],
    widgetsAsignadosPorPanel: {
      panel_inicio: ["favoritos"],
      panel_productos_servicios: ["productos_servicios"],
      panel_agendamiento: ["agendar_cita", "mis_citas"],
      panel_herramientas: ["firma_documentos_pdf", "billetera_documentos", "financiamiento"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_configuracion: ["notificaciones"]
    },
    activo: true
  },
  {
    clave: "DELIVERY_EXTERNO",
    nombre: "Delivery Subcontratado",
    nivel: 12,
    ambito: "Empresa",
    descripcion: "Repartidor externo subcontratado: ve únicamente los pedidos asignados explícitamente a su cuenta, comparte GPS en ruta, confirma entrega y participa en el Chat del Equipo.",
    panelesAsignados: ["panel_administrar", "panel_cuenta"],
    widgetsAsignadosPorPanel: {
      panel_administrar: ["confirmacion_entregas", "chat_equipo"],
      panel_cuenta: ["mi_cuenta", "mfa_seguridad", "historial_accesos"]
    },
    activo: true
  },
  {
    clave: "DELIVERY",
    nombre: "Delivery Interno",
    nivel: 15,
    ambito: "Empresa",
    descripcion: "Repartidor interno: ve pedidos listos y asignados, comparte GPS en ruta, confirma entrega con fotografía georreferenciada y participa en el Chat del Equipo.",
    panelesAsignados: ["panel_administrar", "panel_cuenta"],
    widgetsAsignadosPorPanel: {
      panel_administrar: ["confirmacion_entregas", "chat_equipo"],
      panel_cuenta: ["mi_cuenta", "mfa_seguridad", "historial_accesos"]
    },
    activo: true
  },
  {
    clave: "TALLER",
    nombre: "Taller Floral",
    nivel: 18,
    ambito: "Empresa",
    descripcion: "Producción floral enfocada: cola de elaboración sin precios, cambio de estado (En Preparación / Listo Entrega), Chat del Equipo, Inventario de Rosas y Entrega Inmediata.",
    panelesAsignados: ["panel_administrar", "panel_cuenta"],
    widgetsAsignadosPorPanel: {
      panel_administrar: ["taller_floral", "chat_equipo", "inventario_rosas", "galeria_inmediata"],
      panel_cuenta: ["mi_cuenta", "mfa_seguridad", "historial_accesos"]
    },
    activo: true
  },
  {
    clave: "VENTAS",
    nombre: "Ventas / Asesor Comercial",
    nivel: 20,
    ambito: "Empresa",
    descripcion: "Atención comercial enfocada en Ventas y Chats en Vivo, Chat del Equipo, Enviar Pedidos a Taller, Proformas (V2/V3), Entrega Inmediata e Inventario de Rosas.",
    panelesAsignados: ["panel_inicio", "panel_clientes", "panel_administrar", "panel_cuenta"],
    widgetsAsignadosPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["vitrina_comercial_personas", "crm_clientes"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "pedidos_tienda", "ventas_manuales", "cuentas_por_cobrar", "galeria_inmediata", "inventario_rosas"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "mfa_seguridad", "historial_accesos"]
    },
    activo: true
  },
  {
    clave: "OPERADOR",
    nombre: "Operador / Auxiliar",
    nivel: 30,
    ambito: "Empresa",
    descripcion: "Perfil operativo para atención al cliente, evaluación de solicitudes, configuración de términos, contratos y gestión de usuarios.",
    panelesAsignados: ["panel_inicio", "panel_clientes", "panel_empresas", "panel_usuarios", "panel_red_profesional", "panel_terminos", "panel_agendamiento", "panel_administrar", "panel_cuenta", "panel_herramientas", "panel_configuracion"],
    widgetsAsignadosPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["historial_pagos", "vitrina_comercial_personas", "muro_informativo_comunidad", "crm_clientes", "agendar_cita", "mis_citas", "billetera_documentos", "firma_documentos_pdf", "financiamiento"],
      panel_empresas: ["historial_pagos", "vitrina_comercial_empresas", "gestion_convenios_corporativos", "crm_clientes", "billetera_documentos", "firma_documentos_pdf"],
      panel_usuarios: ["consulta_usuarios_perfiles", "monitoreo_notificaciones_usuarios"],
      panel_red_profesional: ["gestion_red_abogados", "socios", "paquete_beneficios_abogados", "solicitud_socio"],
      panel_terminos: ["gestion_terminos_consentimientos", "configuracion_contrato_abogado"],
      panel_agendamiento: ["horarios_atencion_agenda", "disponibilidad_abogados", "asignaciones_agenda"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "taller_floral", "galeria_inmediata", "inventario_rosas", "gastos_proveedores", "ventas_manuales", "cuentas_por_cobrar", "confirmacion_entregas", "admin_exequiales", "pedidos_tienda", "gestion_red_abogados", "gestion_informativos", "gestion_convenios_corporativos", "disponibilidad_abogados", "historial_pagos", "emision_notificaciones", "bitacora_notificaciones"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_herramientas: ["historial_pagos", "catalogo_productos", "disponibilidad_abogados", "firma_documentos_pdf", "billetera_documentos"],
      panel_configuracion: ["notificaciones", "agentes_ia", "configuracion_facturacion_sri"]
    },
    activo: true
  },
  {
    clave: "ABOGADO",
    nombre: "Socio Abogado / Profesional",
    nivel: 50,
    ambito: "Empresa",
    descripcion: "Perfil profesional para atención legal de causas, citas, disponibilidad y especialidades.",
    panelesAsignados: ["panel_inicio", "panel_agendamiento", "panel_herramientas", "panel_cuenta"],
    widgetsAsignadosPorPanel: {
      panel_inicio: ["favoritos"],
      panel_agendamiento: ["mi_perfil_abogado", "disponibilidad", "citas_programadas", "paquete_beneficios_abogados", "billetera_documentos", "firma_documentos_pdf"],
      panel_herramientas: ["historial_pagos", "firma_documentos_pdf", "billetera_documentos"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "mfa_seguridad", "historial_accesos", "historial_pagos", "notificaciones"]
    },
    activo: true
  },
  {
    clave: "ADMINISTRADOR",
    nombre: "Administrador del Negocio",
    nivel: 80,
    ambito: "Empresa",
    descripcion: "Gestión completa del negocio: usuarios, red profesional, términos, agendamiento, módulos administrativos y gobernanza.",
    panelesAsignados: ["panel_inicio", "panel_clientes", "panel_empresas", "panel_usuarios", "panel_red_profesional", "panel_terminos", "panel_agendamiento", "panel_administrar", "panel_cuenta", "panel_herramientas", "panel_configuracion"],
    widgetsAsignadosPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["historial_pagos", "vitrina_comercial_personas", "muro_informativo_comunidad", "crm_clientes", "agendar_cita", "mis_citas", "billetera_documentos", "firma_documentos_pdf", "financiamiento"],
      panel_empresas: ["historial_pagos", "vitrina_comercial_empresas", "gestion_convenios_corporativos", "crm_clientes", "billetera_documentos", "firma_documentos_pdf"],
      panel_usuarios: ["gestion_usuarios", "consulta_usuarios_perfiles", "monitoreo_notificaciones_usuarios"],
      panel_red_profesional: ["gestion_red_abogados", "socios", "paquete_beneficios_abogados", "solicitud_socio"],
      panel_terminos: ["gestion_terminos_consentimientos", "configuracion_contrato_abogado"],
      panel_agendamiento: ["horarios_atencion_agenda", "disponibilidad_abogados", "asignaciones_agenda"],
      panel_administrar: ["estadisticas_ecommerce", "consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "taller_floral", "galeria_inmediata", "inventario_rosas", "gastos_proveedores", "ventas_manuales", "cuentas_por_cobrar", "confirmacion_entregas", "admin_exequiales", "pedidos_tienda", "gestion_red_abogados", "gestion_informativos", "gestion_convenios_corporativos", "disponibilidad_abogados", "historial_pagos", "emision_notificaciones", "bitacora_notificaciones", "perfiles", "auditoria"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_herramientas: ["historial_pagos", "catalogo_productos", "disponibilidad_abogados", "firma_documentos_pdf", "billetera_documentos"],
      panel_configuracion: ["configuracion_negocio", "configuracion_facturacion_sri", "configuracion_logistica", "configuracion_correo", "configuracion_aria", "configuracion_marketing_meta", "pasarela_payphone", "perfiles", "agentes_ia", "notificaciones", "tokens_mcp"]
    },
    activo: true
  },
  {
    clave: "SUPERADMIN",
    nombre: "SuperAdmin de Plataforma",
    nivel: 100,
    ambito: "Plataforma",
    descripcion: "Gobernanza exclusiva de la plataforma y matriz global de perfiles.",
    panelesAsignados: ["panel_inicio", "panel_clientes", "panel_empresas", "panel_usuarios", "panel_red_profesional", "panel_terminos", "panel_agendamiento", "panel_administrar", "panel_cuenta", "panel_herramientas", "panel_configuracion"],
    widgetsAsignadosPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["historial_pagos", "vitrina_comercial_personas", "muro_informativo_comunidad", "crm_clientes", "agendar_cita", "mis_citas", "billetera_documentos", "firma_documentos_pdf", "financiamiento"],
      panel_empresas: ["historial_pagos", "vitrina_comercial_empresas", "gestion_convenios_corporativos", "crm_clientes", "billetera_documentos", "firma_documentos_pdf"],
      panel_usuarios: ["gestion_usuarios", "consulta_usuarios_perfiles", "monitoreo_notificaciones_usuarios"],
      panel_red_profesional: ["gestion_red_abogados", "mi_perfil_abogado", "socios", "paquete_beneficios_abogados", "solicitud_socio"],
      panel_terminos: ["gestion_terminos_consentimientos", "configuracion_contrato_abogado"],
      panel_agendamiento: ["horarios_atencion_agenda", "mi_perfil_abogado", "disponibilidad_abogados", "asignaciones_agenda"],
      panel_administrar: ["estadisticas_ecommerce", "consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "taller_floral", "galeria_inmediata", "inventario_rosas", "gastos_proveedores", "ventas_manuales", "cuentas_por_cobrar", "confirmacion_entregas", "admin_exequiales", "pedidos_tienda", "gestion_red_abogados", "gestion_informativos", "gestion_convenios_corporativos", "disponibilidad_abogados", "historial_pagos", "emision_notificaciones", "bitacora_notificaciones", "perfiles", "auditoria"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_herramientas: ["historial_pagos", "catalogo_productos", "disponibilidad_abogados", "firma_documentos_pdf", "billetera_documentos"],
      panel_configuracion: ["configuracion_negocio", "configuracion_facturacion_sri", "configuracion_logistica", "configuracion_correo", "configuracion_aria", "configuracion_marketing_meta", "pasarela_payphone", "perfiles", "agentes_ia", "notificaciones", "tokens_mcp"]
    },
    activo: true,
    esSuperAdmin: true
  }
];

// MATRIZ CANÓNICA DE ASIGNACIÓN ESTRICTA POR ROL Y PANEL FUNCIONAL
export { MATRIZ_FUNCIONAL_ROLES };

const WIDGETS_INVENTARIO_INICIALES: WidgetInventarioDef[] = [
  {
    clave: "productos_servicios",
    nombre: "Productos y Servicios",
    descripcion: "Presentación individual de todos los planes de protección, consultas jurídicas y trámites legales.",
    categoria: "Comercio",
    ruta: "/panel/productos-servicios",
    rutaFisica: "/modulos/inicio-cliente/componentes/RejillaPlanes.tsx",
    panelId: "panel_productos_servicios",
    activo: true,
    creadoEn: "2026-11-10"
  },
  {
    clave: "mis_beneficios_corporativos",
    nombre: "Mis Beneficios Corporativos & Convenio",
    descripcion: "Consultas telemáticas gratuitas ($0.00) y descuentos corporativos activos por convenio empresarial.",
    categoria: "Comercio",
    ruta: "/panel/clientes?widget=mis_beneficios_corporativos",
    rutaFisica: "/comercio/componentes/TarjetaBeneficiosCorporativosCliente.tsx",
    panelId: "panel_clientes",
    activo: true,
    creadoEn: "2026-10-01"
  },
  {
    clave: "vitrina_comercial_personas",
    nombre: "Oferta para Personas Naturales & Familias",
    descripcion: "Trámites notariales, videoconsultas individuales, defensa legal y planes familiares.",
    categoria: "Comercio",
    ruta: "/panel/clientes?widget=vitrina_comercial_personas",
    rutaFisica: "/comercio/componentes/VitrinaComercialVisual.tsx",
    panelId: "panel_clientes",
    activo: true,
    creadoEn: "2026-09-29"
  },
  {
    clave: "vitrina_comercial_empresas",
    nombre: "Oferta Corporativa & Planes Empresas",
    descripcion: "Planes legales corporativos, constitución SAS, convenios de beneficios y asesoría empresarial.",
    categoria: "Comercio B2B",
    ruta: "/panel/empresas?widget=vitrina_comercial_empresas",
    rutaFisica: "/comercio/componentes/VitrinaComercialVisual.tsx",
    panelId: "panel_empresas",
    activo: true,
    creadoEn: "2026-09-29"
  },
  {
    clave: "gestion_convenios_corporativos",
    nombre: "Convenios y Beneficios Corporativos",
    descripcion: "Administración de empresas asociadas, paquetes de beneficios B2B, reglas de descuento y nómina de colaboradores.",
    categoria: "Operaciones",
    ruta: "/panel/administrar?widget=gestion_convenios_corporativos",
    rutaFisica: "/comercio/componentes/GestionConveniosCorporativos.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-09-29"
  },
  {
    clave: "disponibilidad_abogados",
    nombre: "Disponibilidad de Abogados & Turnos",
    descripcion: "Control de horas disponibles por especialista. Modo postulación preliminar de abogados y aprobación por operadores.",
    categoria: "Operaciones",
    ruta: "/panel/agendamiento?widget=disponibilidad_abogados",
    rutaFisica: "/comercio/componentes/TableroDisponibilidadOperativa.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-29"
  },
  {
    clave: "disponibilidad_operativa",
    nombre: "Disponibilidad Operativa & Especialistas",
    descripcion: "Control de stock de horas y cuadrillas de atención técnica o profesional.",
    categoria: "Operaciones",
    ruta: "/panel/agendamiento?widget=disponibilidad_operativa",
    rutaFisica: "/comercio/componentes/TableroDisponibilidadOperativa.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-29"
  },
  {
    clave: "favoritos",
    nombre: "Gestor de Accesos Rápidos & Favoritos",
    descripcion: "Rejilla dinámica de accesos rápidos marcados con estrella.",
    categoria: "Inicio",
    ruta: "/panel",
    rutaFisica: "/plataforma/SeccionFavoritosInicio.tsx",
    panelId: "panel_inicio",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "ver_como",
    nombre: "Selector 'Ver Como' (Conmutador de Rol)",
    descripcion: "Conmutador de rol activo asignado para cambiar de perspectiva.",
    categoria: "Identidad",
    ruta: "/panel/cuenta",
    rutaFisica: "/plataforma/SelectorRolActivo.tsx",
    panelId: "panel_cuenta",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "mi_cuenta",
    nombre: "Datos Personales & Perfil",
    descripcion: "Edición de perfil de usuario y preferencias de contacto.",
    categoria: "Identidad",
    ruta: "/panel/cuenta",
    rutaFisica: "/identidad/FormularioPerfil.tsx",
    panelId: "panel_cuenta",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "historial_accesos",
    nombre: "Historial de Accesos & Sesiones",
    descripcion: "Bitácora de inicios de sesión, navegador e IP.",
    categoria: "Seguridad",
    ruta: "/panel/cuenta",
    rutaFisica: "/identidad/HistorialAccesos.tsx",
    panelId: "panel_cuenta",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "mfa_seguridad",
    nombre: "Seguridad MFA & Autenticador",
    descripcion: "Configuración TOTP y reseteo estándar vía correo.",
    categoria: "Seguridad",
    ruta: "/panel/cuenta",
    rutaFisica: "/identidad/WidgetConfiguracionMfa.tsx",
    panelId: "panel_cuenta",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "datos_facturacion",
    nombre: "Datos de Facturación SRI & Comprobantes",
    descripcion: "Razón Social, RUC/Cédula, dirección fiscal y correo SRI.",
    categoria: "Facturación",
    ruta: "/panel/cuenta",
    rutaFisica: "/identidad/FormularioDatosFacturacion.tsx",
    panelId: "panel_cuenta",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "vitrina_comercial",
    nombre: "Oferta de Servicios & Tarifario",
    descripcion: "Vitrina visual de servicios y planes con imágenes, videos y botón Payphone para clientes.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/catalogo-productos",
    rutaFisica: "/comercio/componentes/VitrinaComercialVisual.tsx",
    panelId: "panel_herramientas",
    activo: true,
    creadoEn: "2026-09-07"
  },
  {
    clave: "gestion_catalogo",
    nombre: "Gestión del Catálogo Comercial",
    descripcion: "Consola de administración de honorarios, tarifas SRI IVA 15%, variantes y recursos digitales.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/configuracion?widget=gestion_catalogo",
    rutaFisica: "/comercio/componentes/ConsolaGestionCatalogo.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-09-07"
  },
  {
    clave: "catalogo_productos",
    nombre: "Catálogo Comercial & Honorarios",
    descripcion: "Catálogo unificado de servicios, liquidación de honorarios y suscripciones legales con cálculo de IVA 15%.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/configuracion?widget=gestion_catalogo",
    rutaFisica: "/comercio/componentes/ConsolaGestionCatalogo.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-08-20"
  },
  {
    clave: "configuracion_aria",
    nombre: "Agente Conversacional ARIA",
    descripcion: "Parámetros de conexión ARIA (ARIA_BASE, ARIA_AGENT_ID y claves en Vault) propios de este negocio.",
    categoria: "Seguridad & Integraciones",
    ruta: "/panel/aria",
    rutaFisica: "/configuracion-negocio/componentes/FormularioAria.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-11-11"
  },
  {
    clave: "configuracion_marketing_meta",
    nombre: "Marketing & Meta (Pixel / Catálogo)",
    descripcion: "Meta Pixel, Conversions API (CAPI) en Vault, verificación de dominio, feed de catálogo Facebook/WhatsApp y atribución ARIA.",
    categoria: "Seguridad & Integraciones",
    ruta: "/panel/marketing-meta",
    rutaFisica: "/configuracion-negocio/componentes/FormularioMarketingMeta.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-11-19"
  },
  {
    clave: "configuracion_logistica",
    nombre: "Envíos, Zonas y Cobertura GPS",
    descripcion: "Polígonos de cobertura en Pichincha, sector de envío gratis por defecto, tarifa por kilómetro vial y simulador GPS.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/logistica",
    rutaFisica: "/comercio/componentes/FormularioLogisticaCobertura.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-11-12"
  },
  {
    clave: "estadisticas_ecommerce",
    nombre: "Estadísticas de Uso del E-Commerce",
    descripcion: "Analítica en tiempo real de uso de la tienda web: usuarios que navegan, registros, compras, redirecciones a WhatsApp y llegadas desde WhatsApp.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/estadisticas",
    rutaFisica: "/comercio/componentes/TableroEstadisticasEcommerce.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-29"
  },
  {
    clave: "consola_chat",
    nombre: "Ventas Omnicanal & Conversaciones (HITL)",
    descripcion: "Bandeja unificada (reemplazo ManyChat): chats web en vivo, intervención humana vs ARIA, etiquetas, respuestas rápidas, usuarios registrados y compras web.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/conversaciones",
    rutaFisica: "/comercio/componentes/ConsolaVentasOmnicanal.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-15"
  },
  {
    clave: "directorio_contactos",
    nombre: "Contactos y Listas WhatsApp (Join/Merge)",
    descripcion: "Extracción multi-fuente (.vcf, .csv, .xlsx, Android Contact Picker), consolidación Join/Merge, lista personal a ignorar (Ignorar Total) y gestión multi-celular WhatsApp.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/contactos",
    rutaFisica: "/comercio/componentes/ConsolaDirectorioContactos.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-26"
  },
  {
    clave: "galeria_inmediata",
    nombre: "Galería de Entrega Inmediata (1–2h)",
    descripcion: "Publicación rápida de arreglos listos en tienda con precio especial y baja automática al venderse en web.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/entrega-inmediata",
    rutaFisica: "/comercio/componentes/ConsolaEntregaInmediata.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-15"
  },
  {
    clave: "inventario_rosas",
    nombre: "Inventario de Rosas (Conteo IA)",
    descripcion: "Conteo fotográfico de bonches de rosas por color asistido por ARIA Visión y consolidado del último corte.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/inventario-rosas",
    rutaFisica: "/comercio/componentes/ConsolaInventarioRosas.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-15"
  },
  {
    clave: "gastos_proveedores",
    nombre: "Gastos y Proveedores (IA)",
    descripcion: "Registro diario de gastos con lectura IA de comprobantes y directorio de proveedores.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/gastos",
    rutaFisica: "/comercio/componentes/ConsolaGastosProveedores.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-12-17"
  },
  {
    clave: "ventas_manuales",
    nombre: "Ventas y Transferencias",
    descripcion: "Registro de ventas directas del local, transferencias con lectura IA, validación bancaria, enlace a pedidos y KPIs.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/ventas",
    rutaFisica: "/comercio/componentes/ConsolaVentasManuales.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-12-17"
  },
  {
    clave: "cuentas_por_cobrar",
    nombre: "Cuentas por Cobrar",
    descripcion: "Cartera pendiente de clientes con crédito (VIP) y convenio Exequiales IESS, estados de cuenta y registro de cobros.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/cuentas-por-cobrar",
    rutaFisica: "/comercio/componentes/ConsolaCuentasPorCobrar.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-12-18"
  },
  {
    clave: "envio_pedidos_taller",
    nombre: "Enviar Pedidos a Taller",
    descripcion: "Validación de ventas, calendario de entregas (Hoy/Semana/Mes), llamadas Exequiales y despacho diario a Taller.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/envio-pedidos",
    rutaFisica: "/comercio/componentes/ConsolaEnvioPedidosTaller.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-16"
  },
  {
    clave: "chat_equipo",
    nombre: "Chat del Equipo",
    descripcion: "Sala grupal interna de trabajo (Ventas, Taller, Delivery y Administración) con @menciones, fotos y reenvío de consultas.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/chat-equipo",
    rutaFisica: "/comercio/componentes/ChatEquipoInterno.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-16"
  },
  {
    clave: "taller_floral",
    nombre: "Taller — Producción y Elaboración",
    descripcion: "Consola de producción con notificaciones en tiempo real, calendario de elaboración y cambio de estado (En preparación / Listo entrega).",
    categoria: "Comercio y Pagos",
    ruta: "/panel/taller",
    rutaFisica: "/comercio/componentes/ConsolaTallerFloral.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-16"
  },
  {
    clave: "confirmacion_entregas",
    nombre: "Confirmación de Entregas e Informes GPS",
    descripcion: "PWA Offline-First para evidencias georreferenciadas, órdenes de trabajo Exequiales IESS e informes quincenales PDF.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/entregas",
    rutaFisica: "/comercio/componentes/WizardEntregaExequial.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-15"
  },
  {
    clave: "admin_exequiales",
    nombre: "Administrar Exequiales e Informes",
    descripcion: "Consola independiente para filtrar entregas por fecha, gestionar fotos, completar datos, confirmar y enviar informes PDF por correo.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/exequiales-admin",
    rutaFisica: "/comercio/componentes/ConsolaAdminExequiales.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-12-08"
  },
  {
    clave: "pedidos_tienda",
    nombre: "Pedidos de Tienda y Despachos",
    descripcion: "Bandeja operativa de pedidos e-commerce con ubicación GPS, dedicatorias y desglose interno de logística.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/pedidos",
    rutaFisica: "/comercio/componentes/BandejaPedidosTienda.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-12"
  },
  {
    clave: "tokens_mcp",
    nombre: "Tokens & APIs MCP",
    descripcion: "Gestión y emisión de tokens de acceso (API Keys) para integrar herramientas MCP con agentes externos y bots.",
    categoria: "Seguridad & Integraciones",
    ruta: "/panel/configuracion?widget=tokens_mcp",
    rutaFisica: "/configuracion-negocio/componentes/GestionTokensMcpWidget.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-09-16"
  },
  {
    clave: "gestion_informativos",
    nombre: "Gestión de Informativos & Beneficios",
    descripcion: "Consola de administración de alertas de instituciones, noticias tributarias y convenios de capacitación.",
    categoria: "Comercio & Comunicación",
    ruta: "/panel/administrar?widget=gestion_informativos",
    rutaFisica: "/comercio/componentes/ConsolaGestionInformativosWidget.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-10-02"
  },
  {
    clave: "paquete_beneficios_abogados",
    nombre: "Paquete de Beneficios & Convenios",
    descripcion: "Listado de convenios de capacitación, maestrías, herramientas y beneficios gremiales para la red profesional.",
    categoria: "Red Profesional",
    ruta: "/panel/red-profesional?widget=paquete_beneficios_abogados",
    rutaFisica: "/comercio/componentes/TableroBeneficiosAvisosWidget.tsx",
    panelId: "panel_red_profesional",
    activo: true,
    creadoEn: "2026-10-02"
  },
  {
    clave: "muro_informativo_comunidad",
    nombre: "Avisos & Alertas de la Comunidad",
    descripcion: "Panel informativo con alertas de instituciones públicas, noticias tributarias y oportunidades de ahorro.",
    categoria: "Información & Comunidad",
    ruta: "/panel/clientes?widget=muro_informativo_comunidad",
    rutaFisica: "/comercio/componentes/TableroBeneficiosAvisosWidget.tsx",
    panelId: "panel_clientes",
    activo: true,
    creadoEn: "2026-10-02"
  },
  {
    clave: "pasarela_payphone",
    nombre: "Pasarelas de Pago (PLUX / Payphone)",
    descripcion: "Configuración independiente por empresa de PLUX (PagoPlux) y Payphone, ambiente, visibilidad y webhook.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/configuracion?widget=pasarela_payphone",
    rutaFisica: "/comercio/componentes/ConfiguracionPasarelaPayphone.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-08-20"
  },
  {
    clave: "configuracion_facturacion_sri",
    nombre: "Parámetros de Facturación Electrónica SRI",
    descripcion: "Configuración por negocio de RUC, régimen RIMPE/General, serie 001-001, secuenciales, ambiente SRI y firma electrónica .p12 en Vault.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/configuracion?widget=configuracion_facturacion_sri",
    rutaFisica: "/comercio/componentes/ConfiguracionFacturacionSri.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-11-15"
  },
  {
    clave: "testimonios_clientes",
    nombre: "Testimonios y Reseñas de Clientes",
    descripcion: "Gestión de capturas de WhatsApp, fotos de entregas y reseñas reales con sincronización al carrusel público y álbum de Google Photos.",
    categoria: "Comercio y Marketing",
    ruta: "/panel/testimonios",
    rutaFisica: "/comercio/componentes/ConsolaTestimoniosClientes.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-11-15"
  },
  {
    clave: "historial_pagos",
    nombre: "Historial de Pagos",
    descripcion: "Valores generados, valores pagados, detalle del rubro facturado y descarga/emisión de facturas electrónicas SRI.",
    categoria: "Comercio y Pagos",
    ruta: "/panel/herramientas?widget=historial_pagos",
    rutaFisica: "/comercio/componentes/HistorialTransaccionesPago.tsx",
    panelId: "panel_herramientas",
    activo: true,
    creadoEn: "2026-08-21"
  },
  {
    clave: "crm_clientes",
    nombre: "CRM Jurídico & Gestión de Clientes",
    descripcion: "Directorio 360°, KPIs, expedientes y verificación de conflictos (conflict check) en vivo.",
    categoria: "Gestión Legal",
    ruta: "/panel/usuarios?widget=crm_clientes",
    rutaFisica: "/crm-clientes/componentes/BandejaClientesCRM.tsx",
    panelId: "panel_usuarios",
    activo: true,
    creadoEn: "2026-08-22"
  },
  {
    clave: "monitoreo_notificaciones_usuarios",
    nombre: "Monitoreo de Notificaciones por Usuario",
    descripcion: "Auditoría en tiempo real de notificaciones, fechas de confirmación, tiempo de pospuesto y eliminados.",
    categoria: "Comunicación",
    ruta: "/panel/usuarios?widget=monitoreo_notificaciones_usuarios",
    rutaFisica: "/notificaciones/MonitoreoNotificacionesUsuariosWidget.tsx",
    panelId: "panel_usuarios",
    activo: true,
    creadoEn: "2026-08-23"
  },
  {
    clave: "agentes_ia",
    nombre: "Agentes de Inteligencia Artificial (Tranqi)",
    descripcion: "Configuración y gobernanza de asistentes Tranqi: prompts, modelo y herramientas conectadas.",
    categoria: "Configuración",
    ruta: "/panel/agentes",
    rutaFisica: "/agentes/page.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-08-23"
  },
  {
    clave: "gestion_usuarios",
    nombre: "Gestión de Usuarios & Membresías",
    descripcion: "Asignación de perfiles, roles y techo jerárquico.",
    categoria: "Usuarios & Permisos",
    ruta: "/panel/usuarios?widget=gestion_usuarios",
    rutaFisica: "/gestion-usuarios/AdministracionPerfilesWidget.tsx",
    panelId: "panel_usuarios",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "consulta_usuarios_perfiles",
    nombre: "Consulta de Usuarios & Perfiles",
    descripcion: "Directorio de miembros, matriz de roles y consulta de permisos (Solo Lectura).",
    categoria: "Usuarios & Permisos",
    ruta: "/panel/usuarios?widget=consulta_usuarios_perfiles",
    rutaFisica: "/gestion-usuarios/ConsultaUsuariosPerfilesWidget.tsx",
    panelId: "panel_usuarios",
    activo: true,
    creadoEn: "2026-07-31"
  },
  {
    clave: "socios",
    nombre: "Aprobación de Socios Abogados",
    descripcion: "Revisión de matrículas y verificación de credenciales.",
    categoria: "Operación Legal",
    ruta: "/panel/red-profesional?widget=socios",
    rutaFisica: "/tranqi/AprobacionSociosWidget.tsx",
    panelId: "panel_red_profesional",
    activo: true,
    creadoEn: "2026-07-28"
  },
  {
    clave: "solicitud_socio",
    nombre: "Solicitudes de Socios",
    descripcion: "Revisión y procesamiento de formularios de solicitud.",
    categoria: "Operación Legal",
    ruta: "/panel/red-profesional?widget=solicitud_socio",
    rutaFisica: "/tranqi/SolicitudSocioWidget.tsx",
    panelId: "panel_red_profesional",
    activo: true,
    creadoEn: "2026-07-28"
  },
  {
    clave: "auditoria",
    nombre: "Auditoría por Triggers BDD",
    descripcion: "Registro inmutable de transacciones, diffs JSONB e IP.",
    categoria: "Seguridad & Auditoría",
    ruta: "/panel/administrar?widget=auditoria",
    rutaFisica: "/auditoria/TablaAuditoria.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-07-28"
  },
  {
    clave: "emision_notificaciones",
    nombre: "Emisión de Notificaciones Multicanal",
    descripcion: "Despacho masivo multicanal (In-App, Push, Email y WhatsApp).",
    categoria: "Comunicación",
    ruta: "/panel/administrar?widget=emision_notificaciones",
    rutaFisica: "/notificaciones/EmisionNotificacionesWidget.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-08-02"
  },
  {
    clave: "configuracion_negocio",
    nombre: "Configuración del Negocio",
    descripcion: "Identidad legal, WhatsApp, redes sociales y locales.",
    categoria: "Configuración",
    ruta: "/panel/configuracion",
    rutaFisica: "/identidad/ConfiguracionNegocioWidget.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "configuracion_correo",
    nombre: "Servidor de Correo SMTP",
    descripcion: "Credenciales Vault para envío de emails transaccionales.",
    categoria: "Infraestructura",
    ruta: "/panel/configuracion",
    rutaFisica: "/notificaciones/ConfiguracionSmtpWidget.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-07-30"
  },
  {
    clave: "perfiles",
    nombre: "Administración de Perfiles & Permisos",
    descripcion: "Matriz de perfiles, jerarquía (1-100) y asignación de widgets.",
    categoria: "Gobernanza",
    ruta: "/panel/administrar?widget=perfiles",
    rutaFisica: "/gestion-usuarios/AdministracionPerfilesWidget.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-07-31"
  },
  {
    clave: "notificaciones",
    nombre: "Preferencias de Alertas & Notificaciones",
    descripcion: "Canales de recepción de correo saliente, WhatsApp y Push.",
    categoria: "Comunicación",
    ruta: "/panel/configuracion",
    rutaFisica: "/identidad/ModalTerminosNotificaciones.tsx",
    panelId: "panel_configuracion",
    activo: true,
    creadoEn: "2026-07-27"
  },
  {
    clave: "gestion_terminos_consentimientos",
    nombre: "Términos, Consentimientos & LOPDP",
    descripcion: "Configuración centralizada de cláusulas LOPDP, notificaciones, WhatsApp y contrato de socios.",
    categoria: "Gobernanza & Legales",
    ruta: "/panel/terminos?widget=gestion_terminos_consentimientos",
    rutaFisica: "/identidad/GestionTerminosConsentimientosWidget.tsx",
    panelId: "panel_terminos",
    activo: true,
    creadoEn: "2026-08-13"
  },
  {
    clave: "configuracion_contrato_abogado",
    nombre: "Configuración de Contrato de Socios",
    descripcion: "Administración de la plantilla del contrato de sociedad de abogados (.MD/HTML).",
    categoria: "Gobernanza & Legales",
    ruta: "/panel/terminos?widget=configuracion_contrato_abogado",
    rutaFisica: "/tranqi/ConfiguracionContratoAbogadoWidget.tsx",
    panelId: "panel_terminos",
    activo: true,
    creadoEn: "2026-08-13"
  },
  {
    clave: "bitacora_notificaciones",
    nombre: "Bitácora & Historial de Notificaciones",
    descripcion: "Consulta auditada e historial en tiempo real de notificaciones emitidas.",
    categoria: "Comunicación",
    ruta: "/panel/administrar?widget=bitacora_notificaciones",
    rutaFisica: "/notificaciones/BitacoraNotificacionesWidget.tsx",
    panelId: "panel_administrar",
    activo: true,
    creadoEn: "2026-08-13"
  },
  {
    clave: "firma_documentos_pdf",
    nombre: "Firma Electrónica de Documentos PDF",
    descripcion: "Firmado digital avanzado de archivos PDF locales con certificado .p12 y estampa QR oficial.",
    categoria: "Herramientas Digitales",
    ruta: "/panel/firma-documentos",
    rutaFisica: "/firma-documentos/WidgetFirmaDocumentosPdf.tsx",
    panelId: "panel_herramientas",
    activo: true,
    creadoEn: "2026-08-19"
  },
  {
    clave: "billetera_documentos",
    nombre: "Billetera Digital de Documentos Seguros",
    descripcion: "Bóveda digital de documentos personales, vehiculares, contratos y profesionales con extracción OCR y enlaces efímeros (TTL).",
    categoria: "Herramientas Digitales",
    ruta: "/panel/billetera-documentos",
    rutaFisica: "/billetera-documentos/componentes/WidgetBilleteraDocumentos.tsx",
    panelId: "panel_herramientas",
    activo: true,
    creadoEn: "2026-08-23"
  },
  {
    clave: "agendar_cita",
    nombre: "Agendar una Consulta",
    descripcion: "Elección de materia, servicio y hora libre. El abogado se asigna por turno rotativo, no lo elige el afiliado.",
    categoria: "Agenda",
    ruta: "/panel/agendar",
    rutaFisica: "/agenda/componentes/FormularioAgendar.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-05"
  },
  {
    clave: "mis_citas",
    nombre: "Mis Citas",
    descripcion: "Próximas consultas del afiliado, enlace de videollamada dentro de su ventana y cancelación.",
    categoria: "Agenda",
    ruta: "/panel/mis-citas",
    rutaFisica: "/agenda/componentes/ListaCitasCliente.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-05"
  },
  {
    clave: "citas_programadas",
    nombre: "Citas Programadas",
    descripcion: "Agenda del profesional: confirmar, reagendar, cerrar. Widget de plataforma compartido por ABOGADO y TECNICO (PLT-011 regla 8).",
    categoria: "Agenda",
    ruta: "/panel/agenda",
    rutaFisica: "/agenda/componentes/BandejaCitasAbogado.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-05"
  },
  {
    clave: "disponibilidad",
    nombre: "Mi Disponibilidad",
    descripcion: "Horas operativas, duración de cita, antelación mínima y bloqueos por audiencia. Sin franjas activas el profesional no aparece disponible.",
    categoria: "Agenda",
    ruta: "/panel/agenda/disponibilidad",
    rutaFisica: "/agenda/componentes/EditorDisponibilidad.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-05"
  },
  {
    clave: "horarios_atencion_agenda",
    nombre: "Horarios de Atención (Telemático y Presencial)",
    descripcion: "Configuración de horarios por defecto para consultas telemáticas y presenciales, especialidad por defecto para Tranqi y agendamiento sin abogado disponible.",
    categoria: "Agenda",
    ruta: "/panel/agendamiento?widget=horarios_atencion_agenda",
    rutaFisica: "/agenda/componentes/ConfiguracionHorariosAtencionWidget.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-11-08"
  },
  {
    clave: "asignaciones_agenda",
    nombre: "Agenda, Citas Abogados",
    descripcion: "Calendario de citas confirmadas (telemáticas vs presenciales), asignación de abogados e historial.",
    categoria: "Agenda",
    ruta: "/panel/agendamiento?widget=asignaciones_agenda",
    rutaFisica: "/agenda/componentes/MesaAsignaciones.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-09-05"
  },
  {
    clave: "gestion_red_abogados",
    nombre: "Red Profesional & Registro de Abogados",
    descripcion: "Búsqueda de usuarios registrados para convertirlos en socios abogados, alta manual con datos mínimos, gestión de especialidades, provincias y disponibilidad de citas.",
    categoria: "Red Profesional",
    ruta: "/panel/red-profesional?widget=gestion_red_abogados",
    rutaFisica: "/socios/componentes/GestionRedProfesionalWidget.tsx",
    panelId: "panel_red_profesional",
    activo: true,
    creadoEn: "2026-11-08"
  },
  {
    clave: "mi_perfil_abogado",
    nombre: "Mis Especialidades, Cobertura y Disponibilidad",
    descripcion: "Autogestión del socio abogado: configuración de materias legales, provincias de cobertura y disponibilidad de citas presenciales y teleconsulta.",
    categoria: "Red Profesional",
    ruta: "/panel/agendamiento?widget=mi_perfil_abogado",
    rutaFisica: "/socios/componentes/MiPerfilRedAbogadoWidget.tsx",
    panelId: "panel_agendamiento",
    activo: true,
    creadoEn: "2026-11-08"
  },
  {
    clave: "financiamiento",
    nombre: "Crédito y Pagos Diferidos",
    descripcion: "Información de pagos diferidos a 3, 6, 9 y 12 meses con tarjeta de crédito para servicios profesionales y trámites jurídicos.",
    categoria: "Comercio",
    ruta: "/panel/clientes?widget=financiamiento",
    rutaFisica: "/panel/WidgetFinanciamientoCredito.tsx",
    panelId: "panel_clientes",
    activo: true,
    creadoEn: "2026-11-08"
  }
];

// COMPONENTE PARA RENDERIZAR LA INTERFAZ REAL INTERACTIVA EN EL MODAL DE PREVISUALIZACIÓN
function RenderizadorWidgetReal({ clave, negocio }: { clave: string; negocio: string }) {
  switch (clave) {
    case "financiamiento":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #5000BA", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, #5000BA)", marginBottom: "10px" }}>
            <CreditCard size={18} /> Crédito y Pagos Diferidos
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Difiere tus servicios profesionales y trámites jurídicos a 3, 6, 9 o 12 meses de plazo con tarjeta de crédito.
          </p>
          <div style={{ padding: "12px", background: "var(--exito-diluido, #ECFDF5)", borderRadius: "8px", border: "1px dashed var(--exito-linea, #A7F3D0)", textAlign: "center", fontSize: "0.82rem", color: "var(--exito-texto, #0E6648)", fontWeight: 700 }}>
            Disponible · 3, 6, 9 y 12 meses · Tarjeta de Crédito
          </div>
        </div>
      );

    case "catalogo_productos":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #0284C7", boxShadow: "0 4px 12px rgba(2,132,199,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-0284c7, #0284C7)", marginBottom: "10px" }}>
            <Briefcase size={18} /> Catálogo Comercial & Honorarios
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Servicios jurídicos, tarifario de honorarios, suscripciones y cálculo automático de IVA 15%.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f0f9ff, #F0F9FF)", borderRadius: "8px", border: "1px dashed var(--cb-bae6fd, #BAE6FD)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-0369a1, #0369A1)", fontWeight: 700 }}>
            Servicios Disponibles · Planes de Suscripción · Tarifario Oficial
          </div>
        </div>
      );

    case "disponibilidad_abogados":
    case "disponibilidad_operativa":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #5000BA", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, #5000BA)", marginBottom: "10px" }}>
            <Scale size={18} /> Disponibilidad de Abogados & Turnos
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Gestión de turnos y cupos. Postulación preliminar por abogados y aprobación por operadores con sincronización Tranqi.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f5f3ff, #F5F3FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-5b21b6, #5B21B6)", fontWeight: 700 }}>
            Postulación Preliminar · Aprobación Operador · Sincronización Tranqi MCP
          </div>
        </div>
      );

    case "gestion_red_abogados":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #05876E", boxShadow: "0 4px 12px rgba(5,135,110,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-05876e, #05876E)", marginBottom: "10px" }}>
            <Scale size={18} /> Red Profesional & Registro de Abogados
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Búsqueda de usuarios registrados para convertirlos en socios abogados, alta manual con datos mínimos, gestión de especialidades, cobertura y disponibilidad.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-ecfdf5, #ECFDF5)", borderRadius: "8px", border: "1px dashed var(--cb-a7f3d0, #A7F3D0)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-047857, #047857)", fontWeight: 700 }}>
            Convertir Usuario · Alta Manual · Especialidades & Provincias · Disponibilidad Citas
          </div>
        </div>
      );

    case "mi_perfil_abogado":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #05876E", boxShadow: "0 4px 12px rgba(5,135,110,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-05876e, #05876E)", marginBottom: "10px" }}>
            <Scale size={18} /> Mis Especialidades, Cobertura y Disponibilidad
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Autogestión del socio abogado: materias legales atendidas, provincias de cobertura y configuración de horarios presenciales y teleconsulta.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-ecfdf5, #ECFDF5)", borderRadius: "8px", border: "1px dashed var(--cb-a7f3d0, #A7F3D0)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-047857, #047857)", fontWeight: 700 }}>
            Especialidades Legales · Provincias de Cobertura · Citas Presenciales / Teleconsulta
          </div>
        </div>
      );

    case "configuracion_aria":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #059669", boxShadow: "0 4px 12px rgba(5,150,105,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-059669, #059669)", marginBottom: "10px" }}>
            <Bot size={18} /> Agente Conversacional ARIA
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Parámetros de conexión ARIA (ARIA_BASE, ARIA_AGENT_ID y API Key cifrada en Supabase Vault) aislados por negocio.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-ecfdf5, #ECFDF5)", borderRadius: "8px", border: "1px dashed var(--cb-a7f3d0, #A7F3D0)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-065f46, #065F46)", fontWeight: 700 }}>
            ARIA_BASE · ARIA_AGENT_ID · Vault (ARIA_AGENT_KEY) · Prueba en Vivo
          </div>
        </div>
      );

    case "configuracion_marketing_meta":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #2563EB", boxShadow: "0 4px 12px rgba(37,99,235,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-1d4ed8, #1D4ED8)", marginBottom: "10px" }}>
            <Megaphone size={18} /> Marketing & Meta (Pixel / Catálogo)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Meta Pixel, Conversions API (CAPI) en Vault, feed XML para Facebook/WhatsApp Business y atribución de campañas para ARIA.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-eff6ff, #EFF6FF)", borderRadius: "8px", border: "1px dashed var(--cb-bfdbfe, #BFDBFE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-1e40af, #1E40AF)", fontWeight: 700 }}>
            Pixel ID · Vault CAPI · Feed Catálogo XML · Intención ARIA
          </div>
        </div>
      );

    case "configuracion_logistica":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #16A34A", boxShadow: "0 4px 12px rgba(22,163,74,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-15803d, #15803D)", marginBottom: "10px" }}>
            <MapPin size={18} /> Envíos, Zonas y Cobertura GPS
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Configuración de polígonos de cobertura en Pichincha, zona de envío gratis por defecto, recargo por km vial y simulador de mapas.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f0fdf4, #F0FDF4)", borderRadius: "8px", border: "1px dashed #86EFAC", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-166534, #166534)", fontWeight: 700 }}>
            Zona Gratis · Polígonos Pichincha · Cálculo por Km OSRM · MCP WhatsApp
          </div>
        </div>
      );

    case "estadisticas_ecommerce":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #2F4737", boxShadow: "0 4px 12px rgba(47,71,55,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "#2F4737", marginBottom: "10px" }}>
            <Activity size={18} /> Estadísticas de Uso del E-Commerce
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Embudo en tiempo real de usuarios que navegan, se registran, compran, se redirigen a WhatsApp y llegan desde WhatsApp con serie diaria y exportación CSV.
          </p>
          <div style={{ padding: "12px", background: "#EDF3EE", borderRadius: "8px", border: "1px dashed #2F4737", textAlign: "center", fontSize: "0.82rem", color: "#2F4737", fontWeight: 700 }}>
            Navegan · Registran · Compran · → WhatsApp · ← Desde WhatsApp
          </div>
        </div>
      );

    case "consola_chat":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #DB2777", boxShadow: "0 4px 12px rgba(219,39,119,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-be185d, #BE185D)", marginBottom: "10px" }}>
            <MessageSquare size={18} /> Ventas Omnicanal & Conversaciones (HITL)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Bandeja en vivo estilo ManyChat: monitoreo multi-vendedor, intervención humana vs IA ARIA, etiquetas de clientes, atajos (/comando), compras web y conectores YCloud / Meta / TikTok.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-fdf2f8, #FDF2F8)", borderRadius: "8px", border: "1px dashed var(--cb-f9a8d4, #F9A8D4)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-9d174d, #9D174D)", fontWeight: 700 }}>
            Inbox en Vivo · IA ARIA vs Humano · Etiquetas · /Atajos · Compras & Usuarios 360°
          </div>
        </div>
      );

    case "directorio_contactos":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #7C3AED", boxShadow: "0 4px 12px rgba(124,58,237,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-6d28d9, #6D28D9)", marginBottom: "10px" }}>
            <Users size={18} /> Contactos y Listas WhatsApp (Join/Merge)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Extracción .vcf / .csv / .xlsx / libreta celular, consolidación Join/Merge, lista personal a ignorar (Ignorar Total) y gestión de múltiples teléfonos WhatsApp.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-faf5ff, #FAF5FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-6b21a8, #6B21A8)", fontWeight: 700 }}>
            Extracción Multi-Fuente · Join/Merge E.164 · Ignorar Total · Multi-Línea WA
          </div>
        </div>
      );

    case "galeria_inmediata":
    case "inventario_rosas":
    case "envio_pedidos_taller":
    case "chat_equipo":
    case "taller_floral":
    case "confirmacion_entregas":
    case "admin_exequiales":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #059669", boxShadow: "0 4px 12px rgba(5,150,105,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-047857, #047857)", marginBottom: "10px" }}>
            <ClipboardList size={18} /> Operaciones de Taller & Entregas GPS ({clave})
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "0" }}>
            Inventario fotográfico de rosas con ARIA, galería de entrega inmediata (1–2h) y confirmación de entregas offline con informes quincenales PDF.
          </p>
        </div>
      );

    case "pedidos_tienda":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #0284C7", boxShadow: "0 4px 12px rgba(2,132,199,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-0369a1, #0369A1)", marginBottom: "10px" }}>
            <ClipboardList size={18} /> Pedidos de Tienda y Despachos
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Bandeja de órdenes e-commerce con enlace GPS directo, dedicatorias y desglose interno de cálculo logístico.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f0f9ff, #F0F9FF)", borderRadius: "8px", border: "1px dashed var(--cb-7dd3fc, #7DD3FC)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-0369a1, #0369A1)", fontWeight: 700 }}>
            Órdenes · Ruta GPS · Fórmula Logística Interna · Estados de Despacho
          </div>
        </div>
      );

    case "tokens_mcp":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #5000BA", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, #5000BA)", marginBottom: "10px" }}>
            <KeyRound size={18} /> Tokens & APIs MCP
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Gestión y emisión de tokens de acceso (API Keys) para integrar herramientas MCP con agentes externos y bots.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f5f3ff, #F5F3FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-5b21b6, #5B21B6)", fontWeight: 700 }}>
            Tokens de Negocio · Validación SHA-256 · Endpoint POST /api/mcp/catalogo
          </div>
        </div>
      );

    case "pasarela_payphone":
    case "configuracion_pasarela":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #D97706", boxShadow: "0 4px 12px rgba(217,119,6,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-d97706, #D97706)", marginBottom: "10px" }}>
            <KeyRound size={18} /> Pasarela Payphone (Botón de Pago)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Configuración de credenciales de cobro Payphone, Token Bearer y simulador de cobro con tarjeta de crédito/débito.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-fffbeb, #FFFBEB)", borderRadius: "8px", border: "1px dashed var(--cb-fde68a, #FDE68A)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-92400e, #92400E)", fontWeight: 700 }}>
            Credenciales API · Modo Producción / Sandbox · Simulador en Vivo
          </div>
        </div>
      );

    case "configuracion_facturacion_sri":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #059669", boxShadow: "0 4px 12px rgba(5,150,105,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-059669, #059669)", marginBottom: "10px" }}>
            <FileText size={18} /> Parámetros de Facturación Electrónica SRI
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            RUC, razón social, régimen RIMPE/General, serie 001-001, secuenciales y certificado .p12 custodiado en Supabase Vault.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-ecfdf5, #ECFDF5)", borderRadius: "8px", border: "1px dashed var(--cb-a7f3d0, #A7F3D0)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-065f46, #065F46)", fontWeight: 700 }}>
            Emisor SRI · Firma Electrónica .p12 (Vault) · Ambiente Pruebas / Producción
          </div>
        </div>
      );

    case "testimonios_clientes":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #D97706", boxShadow: "0 4px 12px rgba(217,119,6,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-d97706, #D97706)", marginBottom: "10px" }}>
            <MessageSquareHeart size={18} /> Testimonios y Reseñas de Clientes
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Gestión de capturas de WhatsApp, fotos de entregas reales y sincronización con el carrusel público y álbum de Google Photos.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-fffbeb, #FFFBEB)", borderRadius: "8px", border: "1px dashed var(--cb-fde68a, #FDE68A)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-92400e, #92400E)", fontWeight: 700 }}>
            Capturas de Pantalla · Calificaciones 5★ · Lightbox · Google Photos
          </div>
        </div>
      );

    case "historial_pagos":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #05876E", boxShadow: "0 4px 12px rgba(5,135,110,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-05876e, #05876E)", marginBottom: "10px" }}>
            <FileText size={18} /> Historial de Transacciones & Pagos
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Registro inmutable de cobros autorizados por Payphone, estados de conciliación bancaria y auditoría contable.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-ecfdf5, #ECFDF5)", borderRadius: "8px", border: "1px dashed var(--cb-a7f3d0, #A7F3D0)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-065f46, #065F46)", fontWeight: 700 }}>
            Transacciones Aprobadas · Comprobantes Digitales · Conciliación Bancaria
          </div>
        </div>
      );

    case "crm_clientes":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--violeta, #5000BA)", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "10px" }}>
            <Users size={18} /> CRM Jurídico & Gestión de Clientes
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Directorio 360° de clientes, verificación de conflictos en vivo (conflict check) y seguimiento de expedientes.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f5f3ff, #F5F3FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-4c1d95, #4C1D95)", fontWeight: 700 }}>
            Bandeja 360° · Detección de Conflictos · Historial de Causas
          </div>
        </div>
      );

    case "monitoreo_notificaciones_usuarios":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #1F6FEB", boxShadow: "0 4px 12px rgba(31,111,235,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-1f6feb, #1F6FEB)", marginBottom: "10px" }}>
            <Bell size={18} /> Monitoreo de Notificaciones por Usuario
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Auditoría en tiempo real de apertura, lectura, confirmación, posposición y descarte de notificaciones.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-eff6ff, #EFF6FF)", borderRadius: "8px", border: "1px dashed var(--cb-bfdbfe, #BFDBFE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-1e40af, #1E40AF)", fontWeight: 700 }}>
            Telemetría In-App · Estados de Lectura · Tiempos de Respuesta
          </div>
        </div>
      );

    case "agentes_ia":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--violeta, #5000BA)", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "10px" }}>
            <Sparkles size={18} /> Agentes de Inteligencia Artificial (Tranqi)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Gestión de prompts maestros, temperatura, herramientas conectadas y memoria contextual de Tranqi para {negocio.toUpperCase()}.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f5f3ff, #F5F3FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-4c1d95, #4C1D95)", fontWeight: 700 }}>
            Agente Tranqi · Integración WhatsApp YCloud · Memoria Conversacional
          </div>
        </div>
      );

    case "billetera_documentos":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--violeta, #5000BA)", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "10px" }}>
            <Folder size={18} /> Billetera Digital de Documentos Seguros (OCR / TTL)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Bóveda cifrada para almacenamiento y gestión inteligente de cédulas, matrículas, licencias, contratos y certificados con extracción OCR y enlaces efímeros protegidos.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f8fafc, #F8FAFC)", borderRadius: "8px", border: "1px dashed var(--cb-cbd5e1, #CBD5E1)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-334155, #334155)", fontWeight: 700 }}>
            Categorías Inteligentes · Extracción OCR · Enlaces TTL Efímeros
          </div>
        </div>
      );

    case "firma_documentos_pdf":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--violeta, #5000BA)", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "10px" }}>
            <FileText size={18} /> Firma Electrónica de Documentos PDF (.p12 / QR)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Herramienta criptográfica PAdES con procesamiento Zero-Custody en memoria local para firmado de contratos, actas e informes en PDF.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f8fafc, #F8FAFC)", borderRadius: "8px", border: "1px dashed var(--cb-cbd5e1, #CBD5E1)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-334155, #334155)", fontWeight: 700 }}>
            Subir Archivo PDF · Cargar Firma .p12 · Ubicar QR · Descargar PDF Firmado
          </div>
        </div>
      );

    case "ver_como":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--violeta, #5000BA)", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "10px" }}>
            <Users size={18} /> Selector "Ver Como" (Conmutador de Rol Activo)
          </div>
          <p style={{ fontSize: "0.8rem", color: "var(--panel-gris, #737373)", marginBottom: "12px" }}>
            Selecciona el rol con el que deseas navegar la plataforma para simular permisos y vistas:
          </p>
          <SelectConBuscador style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "2px solid var(--violeta, #5000BA)", fontSize: "0.88rem", fontWeight: 800, background: "var(--cf-f5f3ff, #F5F3FF)", color: "var(--ct-4c1d95, #4C1D95)", cursor: "pointer" }}>
            <option>{obtenerNombrePerfilNegocio("CLIENTE", negocio)} - Nivel 10</option>
            <option>{obtenerNombrePerfilNegocio("OPERADOR", negocio)} - Nivel 30</option>
            <option>{obtenerNombrePerfilNegocio("ADMINISTRADOR", negocio)} - Nivel 80</option>
            <option>SuperAdmin de Plataforma - Nivel 100</option>
          </SelectConBuscador>
        </div>
      );

    case "notificaciones":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #0284C7", boxShadow: "0 4px 12px rgba(2,132,199,0.08)" }}>
          <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-0369a1, #0369A1)", marginBottom: "10px" }}>
            Preferencias de Alertas & Notificaciones Multicanal
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.84rem" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" defaultChecked style={{ accentColor: "var(--ct-0284c7, #0284C7)" }} /> Correo Electrónico Saliente (Email Transaccional)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" defaultChecked style={{ accentColor: "var(--ct-0284c7, #0284C7)" }} /> WhatsApp Directo al Celular (+593)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" defaultChecked style={{ accentColor: "var(--ct-0284c7, #0284C7)" }} /> Notificaciones Push In-App
            </label>
          </div>
        </div>
      );

    case "configuracion_negocio":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #D97706" }}>
          <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-92400e, #92400E)", marginBottom: "10px" }}>
            Datos del Negocio ({negocio.toUpperCase()})
          </div>
          <div style={{ display: "grid", gap: "10px" }}>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ct-737373, #737373)", display: "block" }}>Razón Social / Nombre Comercial:</label>
              <input type="text" defaultValue="TRANQUI LEGAL ECUADOR S.A.S." style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", fontSize: "0.84rem", fontWeight: 700 }} />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ct-737373, #737373)", display: "block" }}>WhatsApp de Soporte:</label>
              <input type="text" defaultValue="+593 99 999 9999" style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", fontSize: "0.84rem" }} />
            </div>
          </div>
        </div>
      );

    case "configuracion_correo":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--cb-374151, #374151)" }}>
          <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-111827, #111827)", marginBottom: "10px" }}>
            Servidor SMTP de Correo Transaccional (Credenciales Vault)
          </div>
          <div style={{ display: "grid", gap: "10px" }}>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ct-737373, #737373)", display: "block" }}>Servidor Host SMTP:</label>
              <input type="text" defaultValue="smtp.resend.com:587" style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", fontSize: "0.84rem", fontWeight: 700 }} />
            </div>
            <div>
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ct-737373, #737373)", display: "block" }}>Remitente Oficial:</label>
              <input type="text" defaultValue="notificaciones@tranqi24.com" style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", fontSize: "0.84rem" }} />
            </div>
          </div>
        </div>
      );

    case "gestion_usuarios":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #05876E" }}>
          <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-065f46, #065F46)", marginBottom: "10px" }}>
            Administración de Usuarios & Membresías
          </div>
          <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: "320px", fontSize: "0.78rem", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--cf-ecfdf5, #ECFDF5)", borderBottom: "1px solid var(--cb-a7f3d0, #A7F3D0)" }}>
                <th style={{ textAlign: "left", padding: "6px 10px" }}>Usuario</th>
                <th style={{ textAlign: "left", padding: "6px 10px" }}>Perfil Activo</th>
                <th style={{ textAlign: "center", padding: "6px 10px" }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: "6px 10px", fontWeight: 700 }}>Kleber Toapanta</td>
                <td style={{ padding: "6px 10px" }}>SuperAdmin (Nivel 100)</td>
                <td style={{ padding: "6px 10px", textAlign: "center", color: "var(--ct-05876e, #05876e)", fontWeight: 800 }}>Activo</td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>
      );

    case "gestion_informativos":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #D97706", boxShadow: "0 4px 12px rgba(217,119,6,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-b45309, #B45309)", marginBottom: "10px" }}>
            <Bell size={18} /> Gestión de Informativos, Alertas & Beneficios
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Consola administrativa para crear avisos institucionales (ANT, SRI, Municipios), novedades tributarias y convenios de capacitación para abogados o clientes.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-fef3c7, #FEF3C7)", borderRadius: "8px", border: "1px dashed var(--cb-fde68a, #FDE68A)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-92400e, #92400E)", fontWeight: 700 }}>
            Segmentación por Audiencia · Control de Fechas & Vigencia · Ticker de Alertas
          </div>
        </div>
      );

    case "paquete_beneficios_abogados":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #5000BA", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, #5000BA)", marginBottom: "10px" }}>
            <Sparkles size={18} /> Paquete de Beneficios & Convenios para Abogados
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Muro exclusivo con descuentos en posgrados, maestrías, herramientas jurídicas, firma digital y convenios gremiales para socios.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f5f3ff, #F5F3FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-5b21b6, #5B21B6)", fontWeight: 700 }}>
            Capacitación Continua · Descuentos Académicos · Enlaces a Beneficios
          </div>
        </div>
      );

    case "horarios_atencion_agenda":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #5000BA", boxShadow: "0 4px 12px rgba(80,0,186,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, #5000BA)", marginBottom: "10px" }}>
            <Sliders size={18} /> Horarios de Atención (Telemático y Presencial)
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Configuración de franjas por defecto para consultas telemáticas y presenciales, especialidad por defecto para Tranqi y agendamiento sin abogado disponible.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f5f3ff, #F5F3FF)", borderRadius: "8px", border: "1px dashed var(--cb-ddd6fe, #DDD6FE)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-5b21b6, #5B21B6)", fontWeight: 700 }}>
            Horario Telemático · Horario Presencial · Especialidad por Defecto Tranqi
          </div>
        </div>
      );

    case "muro_informativo_comunidad":
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid #0284C7", boxShadow: "0 4px 12px rgba(2,132,199,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-0284c7, #0284C7)", marginBottom: "10px" }}>
            <Bell size={18} /> Avisos & Alertas de la Comunidad
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--ct-64748b, #64748B)", marginBottom: "12px" }}>
            Cartelera informativa con alertas ciudadanas, suspensiones de trámites públicos y beneficios tributarios vigentes.
          </p>
          <div style={{ padding: "12px", background: "var(--cf-f0f9ff, #F0F9FF)", borderRadius: "8px", border: "1px dashed var(--cb-bae6fd, #BAE6FD)", textAlign: "center", fontSize: "0.82rem", color: "var(--ct-0369a1, #0369A1)", fontWeight: 700 }}>
            Alertas ANT · Descuentos Patentes · Calendario de Trámites
          </div>
        </div>
      );

    default:
      return (
        <div style={{ background: "var(--cf-ffffff, #ffffff)", padding: "18px", borderRadius: "12px", border: "1.5px solid var(--violeta, #5000BA)" }}>
          <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "8px" }}>
            Componente Real: {clave.toUpperCase()}
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--panel-gris, #737373)", margin: 0 }}>
            Widget autosuficiente desacoplado. Puede asignarse a cualquier panel del sistema.
          </p>
        </div>
      );
  }
}

interface Props {
  esAdmin: boolean;
  negocio: string;
}

export function AdministracionPerfilesWidget({ esAdmin, negocio }: Props) {
  const negocioCanon = normalizarNegocioCanonico(negocio);
  const inventarioWidgetsNegocio = WIDGETS_INVENTARIO_INICIALES.filter((w) =>
    esWidgetPermitidoEnNegocio(w.clave, negocioCanon)
  );
  const perfilesInicialesNegocio: PerfilDef[] = PERFILES_INICIALES.filter((p) =>
    esPerfilPermitidoEnNegocio(p.clave, negocioCanon, true)
  ).map((p) => {
    const widgetsFiltrados: Record<string, string[]> = {};
    for (const [panKey, list] of Object.entries(p.widgetsAsignadosPorPanel || {})) {
      widgetsFiltrados[panKey] = list.filter((w) => esWidgetPermitidoEnNegocio(w, negocioCanon));
    }
    return {
      ...p,
      nombre: obtenerNombrePerfilNegocio(p.clave, negocioCanon),
      widgetsAsignadosPorPanel: widgetsFiltrados,
    };
  });

  const [tabActiva, setTabActiva] = useState<"matriz_paneles" | "matriz_widgets" | "inventario_widgets" | "perfiles" | "reporte_gobernanza">("matriz_widgets");
  // Estado local
  const [perfiles, setPerfiles] = useState<PerfilDef[]>(perfilesInicialesNegocio);
  const [panelesSidebar, setPanelesSidebar] = useState<PanelSidebarDef[]>(PANELES_SIDEBAR_INICIALES);
  const [inventarioWidgets, setInventarioWidgets] = useState<WidgetInventarioDef[]>(inventarioWidgetsNegocio);
  const [criterioOrden, setCriterioOrden] = useState<"fecha" | "nombre" | "directorio">("fecha");

  // Estado del Reporte de Gobernanza
  const [usuariosReporte, setUsuariosReporte] = useState<UsuarioConMembresia[]>([]);
  const [cargandoUsuariosReporte, setCargandoUsuariosReporte] = useState(false);
  const [filtroPerfilReporte, setFiltroPerfilReporte] = useState<string>("TODOS");
  const [busquedaReporte, setBusquedaReporte] = useState<string>("");

  const cargarUsuariosParaReporte = async () => {
    setCargandoUsuariosReporte(true);
    try {
      const res = await obtenerDatosGestionUsuariosAction("", negocio);
      if (res.ok && res.data?.usuarios) {
        setUsuariosReporte(res.data.usuarios);
      }
    } catch (e) {
      console.warn("Error cargando usuarios para reporte:", e);
    } finally {
      setCargandoUsuariosReporte(false);
    }
  };

  useEffect(() => {
    cargarUsuariosParaReporte();
  }, [negocio]);

  const copiarReporteMarkdown = () => {
    let md = `# REPORTE DE GOBERNANZA — MATRIZ DE PERFILES, PANELES, WIDGETS Y USUARIOS (${negocio.toUpperCase()})\n\n`;
    md += `*Fecha de Generación:* ${new Date().toLocaleString("es-EC")}\n\n`;

    const perfilesFiltrados = filtroPerfilReporte === "TODOS" ? perfiles : perfiles.filter(p => p.clave === filtroPerfilReporte);

    perfilesFiltrados.forEach(p => {
      md += `## PERFIL: ${p.nombre.toUpperCase()} (Nivel ${p.nivel})\n`;
      md += `- **Clave:** \`${p.clave}\`\n`;
      md += `- **Ámbito:** ${p.ambito}\n`;
      md += `- **Descripción:** ${p.descripcion || "Sin descripción"}\n\n`;

      // Paneles y Widgets
      md += `### Paneles y Widgets Asignados:\n`;
      const panelesDelPerfil = panelesSidebar.filter(pan => p.panelesAsignados.includes(pan.id));
      if (panelesDelPerfil.length === 0) {
        md += `*Sin paneles asignados.*\n\n`;
      } else {
        panelesDelPerfil.forEach(pan => {
          const widgetsDelPanel = (p.widgetsAsignadosPorPanel[pan.id] || []).map(wClave => {
            const wObj = inventarioWidgets.find(w => w.clave === wClave);
            return wObj ? `${wObj.nombre} (\`${wObj.clave}\` - ${wObj.categoria})` : `\`${wClave}\``;
          });
          md += `- **Panel:** **${pan.nombre}** (\`${pan.ruta}\`) ${pan.requiereMfa ? "[MFA Requerido]" : ""}\n`;
          if (widgetsDelPanel.length > 0) {
            widgetsDelPanel.forEach(w => {
              md += `  - ${w}\n`;
            });
          } else {
            md += `  - *(Sin widgets asignados)*\n`;
          }
        });
        md += `\n`;
      }

      // Usuarios Asignados
      const usuariosDelPerfil = usuariosReporte.filter(u => {
        if (p.clave === "SUPERADMIN") return u.perfiles.includes("SUPERADMIN");
        return u.perfiles.map(x => x.toUpperCase()).includes(p.clave.toUpperCase());
      });

      md += `### Usuarios Asignados (${usuariosDelPerfil.length}):\n`;
      if (usuariosDelPerfil.length === 0) {
        md += `*No hay usuarios con este perfil asignado.*\n\n`;
      } else {
        usuariosDelPerfil.forEach(u => {
          const nombreCompleto = [u.usu_nombres, u.usu_apellidos].filter(Boolean).join(" ") || "Sin Nombre";
          md += `- **${nombreCompleto}** — \`${u.usu_correo}\` (Estado: ${u.mem_estado || "ACTIVO"})\n`;
        });
        md += `\n`;
      }
      md += `---\n\n`;
    });

    if (navigator?.clipboard) {
      navigator.clipboard.writeText(md);
      setMensajeExito("Reporte copiado al portapapeles en formato Markdown.");
      setTimeout(() => setMensajeExito(null), 4000);
    }
  };

  const exportarReporteCSV = () => {
    const filas: string[][] = [
      ["Perfil", "Nivel", "Ambito", "Panel", "Ruta Panel", "MFA Panel", "Widget Clave", "Widget Nombre", "Categoria Widget", "Usuario Nombre", "Usuario Correo", "Usuario Estado"]
    ];

    const perfilesFiltrados = filtroPerfilReporte === "TODOS" ? perfiles : perfiles.filter(p => p.clave === filtroPerfilReporte);

    perfilesFiltrados.forEach(p => {
      const panelesDelPerfil = panelesSidebar.filter(pan => p.panelesAsignados.includes(pan.id));
      const usuariosDelPerfil = usuariosReporte.filter(u => {
        if (p.clave === "SUPERADMIN") return u.perfiles.includes("SUPERADMIN");
        return u.perfiles.map(x => x.toUpperCase()).includes(p.clave.toUpperCase());
      });

      panelesDelPerfil.forEach(pan => {
        const widgets = p.widgetsAsignadosPorPanel[pan.id] || [];
        if (widgets.length === 0) {
          filas.push([
            p.nombre,
            String(p.nivel),
            p.ambito,
            pan.nombre,
            pan.ruta,
            pan.requiereMfa ? "SI" : "NO",
            "-",
            "Sin widgets",
            "-",
            usuariosDelPerfil.length > 0 ? usuariosDelPerfil.map(u => [u.usu_nombres, u.usu_apellidos].filter(Boolean).join(" ")).join("; ") : "Sin usuarios",
            usuariosDelPerfil.length > 0 ? usuariosDelPerfil.map(u => u.usu_correo).join("; ") : "-",
            "-"
          ]);
        } else {
          widgets.forEach(wClave => {
            const wObj = inventarioWidgets.find(w => w.clave === wClave);
            filas.push([
              p.nombre,
              String(p.nivel),
              p.ambito,
              pan.nombre,
              pan.ruta,
              pan.requiereMfa ? "SI" : "NO",
              wClave,
              wObj?.nombre || wClave,
              wObj?.categoria || "General",
              usuariosDelPerfil.length > 0 ? usuariosDelPerfil.map(u => [u.usu_nombres, u.usu_apellidos].filter(Boolean).join(" ")).join("; ") : "Sin usuarios",
              usuariosDelPerfil.length > 0 ? usuariosDelPerfil.map(u => u.usu_correo).join("; ") : "-",
              "-"
            ]);
          });
        }
      });
    });

    const csvContent = "data:text/csv;charset=utf-8," + filas.map(e => e.map(cell => `"${(cell || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Reporte_Gobernanza_Perfiles_${negocio}_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CLAVES LOCALSTORAGE PERSISTENCIA POR NEGOCIO
  const KEY_PANELES = `tranqi_paneles_sidebar_${negocio}`;
  const KEY_PERFILES = `tranqi_perfiles_${negocio}`;
  const KEY_INVENTARIO = `tranqi_inventario_widgets_${negocio}`;
  const KEY_TITULOS_WIDGETS = `ecosistema_titulos_widgets_paneles_${negocio}`;
  const hidratadoRef = useRef<boolean>(false);

  const obtenerClavesLocalStoragePerfiles = () => {
    const nLower = (negocio || "tranqi").toLowerCase().trim();
    const nUpper = (negocio || "TRANQ").toUpperCase().trim();
    const base = [KEY_PERFILES, `tranqi_perfiles_${nLower}`, `tranqi_perfiles_${nUpper}`];
    if (nLower.startsWith("tranq")) {
      base.push("tranqi_perfiles_tranqi", "tranqi_perfiles_TRANQ", "tranqi_perfiles_tranq");
    }
    return Array.from(new Set(base));
  };

  const persistirPerfilesEnLocalStorage = (listaPerfiles: PerfilDef[]) => {
    if (typeof window === "undefined") return;
    const serializado = JSON.stringify(listaPerfiles);
    for (const k of obtenerClavesLocalStoragePerfiles()) {
      try {
        localStorage.setItem(k, serializado);
      } catch {
        // Ignorar errores de cuota
      }
    }
  };

  // FUNCIÓN PARA FORZAR SINCRONIZACIÓN INMEDIATA DEL CATÁLOGO MAESTRO (WIDGETS, PANELES Y PERFILES)
  const sincronizarCatalogoMaestro = () => {
    try {
      const clavesActuales = new Set(inventarioWidgets.map(w => w.clave));
      const faltantesInventario = inventarioWidgetsNegocio.filter(w => !clavesActuales.has(w.clave));
      const inventarioActualizado = [
        ...inventarioWidgets
          .filter(w => esWidgetPermitidoEnNegocio(w.clave, negocioCanon))
          .map(w => {
            const original = inventarioWidgetsNegocio.find(o => o.clave === w.clave);
            return original ? { ...w, ...original, nombre: w.nombre || original.nombre } : w;
          }),
        ...faltantesInventario
      ];
      setInventarioWidgets(inventarioActualizado);
      localStorage.setItem(`tranqi_inventario_widgets_${negocio}`, JSON.stringify(inventarioActualizado));

      const perfilesActualizados = perfiles
        .filter(p => esPerfilPermitidoEnNegocio(p.clave, negocioCanon, true))
        .map(p => {
          const base = perfilesInicialesNegocio.find(b => b.clave === p.clave);
          if (!base) return p;
          const panelesMerged = Array.isArray(p.panelesAsignados) && p.panelesAsignados.length > 0
            ? p.panelesAsignados
            : [...base.panelesAsignados];
          const retiradosPorPanel = p.widgetsRetiradosPorPanel || {};
          const widgetsMerged: Record<string, string[]> = { ...(p.widgetsAsignadosPorPanel || {}) };
          Object.entries(base.widgetsAsignadosPorPanel || {}).forEach(([panelKey, listBase]) => {
            const retiradosSet = new Set(retiradosPorPanel[panelKey] || []);
            const currentList = widgetsMerged[panelKey];
            if (currentList === undefined) {
              widgetsMerged[panelKey] = listBase.filter(w => !retiradosSet.has(w) && esWidgetPermitidoEnNegocio(w, negocioCanon));
            } else {
              widgetsMerged[panelKey] = currentList.filter(w => !retiradosSet.has(w) && esWidgetPermitidoEnNegocio(w, negocioCanon));
            }
          });
          return {
            ...p,
            nombre: obtenerNombrePerfilNegocio(p.clave, negocioCanon),
            panelesAsignados: panelesMerged,
            widgetsAsignadosPorPanel: widgetsMerged
          };
        });
      setPerfiles(perfilesActualizados);
      persistirPerfilesEnLocalStorage(perfilesActualizados);

      const idsPaneles = new Set(panelesSidebar.map(p => p.id));
      const faltantesPaneles = PANELES_SIDEBAR_INICIALES.filter(p => !idsPaneles.has(p.id));
      const panelesActualizados = [...panelesSidebar, ...faltantesPaneles];
      setPanelesSidebar(panelesActualizados);
      localStorage.setItem(`tranqi_paneles_sidebar_${negocio}`, JSON.stringify(panelesActualizados));

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("storage"));
      }

      alert(`Catálogo Maestro Sincronizado: ${inventarioActualizado.length} widgets del sistema disponibles para asignar.`);
    } catch (err) {
      console.error("Error al sincronizar catálogo:", err);
    }
  };

  // Gestión de Títulos Personalizados por Panel Individual
  const [titulosPersonalizados, setTitulosPersonalizados] = useState<Record<string, string>>({});
  const [widgetEditarNombre, setWidgetEditarNombre] = useState<{
    panelId: string;
    panelNombre: string;
    widgetClave: string;
    widgetNombreBase: string;
  } | null>(null);
  const [inputNuevoNombre, setInputNuevoNombre] = useState<string>("");
  const [guardandoNombreWidget, setGuardandoNombreWidget] = useState<boolean>(false);

  // Cargar estado persistido al cargar el componente (LocalStorage + Sincronización con PostgreSQL seg_perfil)
  useEffect(() => {
    let cancelado = false;

    const normalizarPerfilesCargados = (parsed: any[]): PerfilDef[] => {
      const filtrados = parsed.filter((p: any) => esPerfilPermitidoEnNegocio(String(p?.clave || ""), negocioCanon, true));
      const normalizados = filtrados.map((p: any) => {
        const base = perfilesInicialesNegocio.find(b => b.clave === p.clave);
        if (!base) return p;

        // Respetar los paneles asignados configurados por el usuario; solo usar base si nunca se definieron
        const panelesMerged = Array.isArray(p.panelesAsignados)
          ? Array.from(new Set(p.panelesAsignados.map(String)))
          : [...base.panelesAsignados];

        const retiradosPorPanel: Record<string, string[]> = { ...(p.widgetsRetiradosPorPanel || {}) };
        const widgetsMerged: Record<string, string[]> = { ...(p.widgetsAsignadosPorPanel || {}) };

        Object.entries(base.widgetsAsignadosPorPanel || {}).forEach(([panelKey, listBase]) => {
          if (widgetsMerged[panelKey] === undefined) {
            // Solo asignar por defecto si el panel nunca fue configurado
            widgetsMerged[panelKey] = [...listBase];
          }
        });

        Object.entries(widgetsMerged).forEach(([panelKey, currentList]) => {
          if (Array.isArray(currentList)) {
            const retiradosSet = new Set<string>(
              Array.isArray(retiradosPorPanel[panelKey]) ? retiradosPorPanel[panelKey].map(String) : []
            );
            widgetsMerged[panelKey] = Array.from(
              new Set(
                currentList
                  .map((w: string) => (w === "facturacion_electronica" ? "historial_pagos" : w))
                  .filter(
                    (w: string) =>
                      esWidgetPermitidoEnNegocio(w, negocioCanon) &&
                      !retiradosSet.has(w) &&
                      !(w === "historial_pagos" && retiradosSet.has("facturacion_electronica"))
                  )
              )
            );
          }
        });

        // Sanitización estricta: asegurar que crm_clientes no esté en panel_usuarios para OPERADOR
        if (p.clave?.toUpperCase() === "OPERADOR" && widgetsMerged["panel_usuarios"]) {
          widgetsMerged["panel_usuarios"] = widgetsMerged["panel_usuarios"].filter((w: string) => w !== "crm_clientes");
        }

        return {
          ...base,
          ...p,
          nombre: obtenerNombrePerfilNegocio(p.clave, negocioCanon),
          panelesAsignados: panelesMerged,
          widgetsAsignadosPorPanel: widgetsMerged,
          widgetsRetiradosPorPanel: retiradosPorPanel
        };
      });
      const existentes = new Set(normalizados.map((p: PerfilDef) => p.clave));
      const faltantes = perfilesInicialesNegocio.filter((b) => !existentes.has(b.clave));
      return [...normalizados, ...faltantes];
    };

    try {
      const savedPaneles = localStorage.getItem(KEY_PANELES) || localStorage.getItem("tranqi_paneles_sidebar_TRANQ") || localStorage.getItem("tranqi_paneles_sidebar_tranqi");
      if (savedPaneles) {
        const parsed = JSON.parse(savedPaneles);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const idsExistentes = new Set(parsed.map((p: any) => p.id));
          const faltantes = PANELES_SIDEBAR_INICIALES.filter(p => !idsExistentes.has(p.id));
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const saneados = [...parsed, ...faltantes].map((p: any) => {
            let r = p.ruta || "/panel";
            if (r === "/panel/" || r === "/panel") {
              const slugClean = (p.id || "").replace(/^panel_/, "");
              if (slugClean) r = `/panel/${slugClean}`;
            }
            return { ...p, ruta: r };
          });
          setPanelesSidebar(saneados);
        }
      }

      // Buscar la copia más reciente entre todas las claves posibles de localStorage para este negocio
      let mejorListaLocal: PerfilDef[] | null = null;
      let mejorTimestampLocal = 0;

      for (const k of obtenerClavesLocalStoragePerfiles()) {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const maxTs = parsed.reduce((acc: number, item: any) => {
              const t = item?.actualizadoEn ? Date.parse(item.actualizadoEn) : 0;
              return Number.isFinite(t) && t > acc ? t : acc;
            }, 0);
            if (!mejorListaLocal || maxTs > mejorTimestampLocal) {
              mejorListaLocal = normalizarPerfilesCargados(parsed);
              mejorTimestampLocal = maxTs;
            }
          }
        } catch {
          // Ignorar JSON corrupto
        }
      }

      if (mejorListaLocal) {
        setPerfiles(mejorListaLocal);
        persistirPerfilesEnLocalStorage(mejorListaLocal);
      }

      const savedInventario = localStorage.getItem(KEY_INVENTARIO);
      if (savedInventario) {
        const parsed = JSON.parse(savedInventario);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const parsedPermitidos = parsed.filter((w: any) => esWidgetPermitidoEnNegocio(String(w?.clave || ""), negocioCanon));
          const clavesExistentes = new Set(parsedPermitidos.map((w: any) => w.clave));
          const nuevosWidgets = inventarioWidgetsNegocio.filter(w => !clavesExistentes.has(w.clave));
          const actualizados = parsedPermitidos.map((w: any) => {
            const original = inventarioWidgetsNegocio.find(o => o.clave === w.clave);
            return original ? { ...w, creadoEn: original.creadoEn, rutaFisica: original.rutaFisica } : w;
          });
          setInventarioWidgets([...actualizados, ...nuevosWidgets]);
        }
      }

      // Cargar títulos personalizados por panel
      const savedTitulos = localStorage.getItem(KEY_TITULOS_WIDGETS);
      if (savedTitulos) {
        try {
          const parsedTitulos = JSON.parse(savedTitulos);
          if (parsedTitulos && typeof parsedTitulos === "object") {
            setTitulosPersonalizados(parsedTitulos);
          }
        } catch (e) {}
      } else {
        try {
          const rawCustom = localStorage.getItem("tranqi_custom_widgets_config");
          if (rawCustom) {
            const parsed = JSON.parse(rawCustom);
            const extraidos: Record<string, string> = {};
            Object.entries(parsed).forEach(([k, v]: [string, any]) => {
              if (k.includes(":") && v?.titulo) {
                extraidos[k] = v.titulo;
              }
            });
            if (Object.keys(extraidos).length > 0) {
              setTitulosPersonalizados(extraidos);
            }
          }
        } catch (e) {}
      }
    } catch (err) {
      console.warn("Error cargando configuración persistida:", err);
    } finally {
      hidratadoRef.current = true;
    }

    // Sincronizar con PostgreSQL (comun_configuracion.cfg_negocio / comun_seguridad.seg_perfil) para asegurar consistencia multi-dispositivo y tras recargas
    obtenerConfiguracionTodosPerfilesAction(negocio)
      .then((resBdd) => {
        if (cancelado || !resBdd.ok || !resBdd.data) return;
        const mapaBdd = resBdd.data;

        setPerfiles((prevPerfiles) => {
          let huboCambiosDesdeBdd = false;
          const fusionados = prevPerfiles.map((p) => {
            const bdd = mapaBdd[p.clave.toUpperCase()];
            if (!bdd || !bdd.configuradoExplicitamente) {
              // Si en BDD aún no figura, empujar la configuración actual del administrador a BDD en segundo plano
              guardarConfiguracionPanelesPerfilAction(
                p.clave,
                negocio,
                p.panelesAsignados,
                p.widgetsAsignadosPorPanel,
                p.titulosWidgetsPorPanel,
                p.widgetsRetiradosPorPanel
              ).catch(() => {});
              return p;
            }

            const tsLocal = p.actualizadoEn ? Date.parse(p.actualizadoEn) : 0;
            const tsBdd = bdd.actualizadoEn ? Date.parse(bdd.actualizadoEn) : 0;

            // Si la copia local tiene una edición más reciente que la BDD, preservar la copia local y sincronizar BDD
            if (tsLocal > 0 && tsLocal > tsBdd) {
              guardarConfiguracionPanelesPerfilAction(
                p.clave,
                negocio,
                p.panelesAsignados,
                p.widgetsAsignadosPorPanel,
                p.titulosWidgetsPorPanel,
                p.widgetsRetiradosPorPanel
              ).catch(() => {});
              return p;
            }

            // Aplicar la configuración persistida en BDD (respetando los widgets retirados)
            const retiradosCombinados: Record<string, string[]> = {
              ...(p.widgetsRetiradosPorPanel || {}),
              ...(bdd.widgetsRetiradosPorPanel || {})
            };

            const widgetsFuente = bdd.widgetsAsignadosPorPanel || p.widgetsAsignadosPorPanel;
            const widgetsLimpios: Record<string, string[]> = {};
            for (const [panelKey, wList] of Object.entries(widgetsFuente)) {
              if (Array.isArray(wList)) {
                const retSet = new Set<string>(
                  Array.isArray(retiradosCombinados[panelKey]) ? retiradosCombinados[panelKey].map(String) : []
                );
                  widgetsLimpios[panelKey] = Array.from(
                  new Set(
                    wList
                      .map((w: string) => (w === "facturacion_electronica" ? "historial_pagos" : w))
                      .filter(
                        (w: string) =>
                          esWidgetPermitidoEnNegocio(w, negocioCanon) &&
                          !retSet.has(w) &&
                          !(w === "historial_pagos" && retSet.has("facturacion_electronica"))
                      )
                  )
                );
              }
            }

            const panelesNuevos = Array.isArray(bdd.panelesAsignados) && bdd.panelesAsignados.length > 0
              ? bdd.panelesAsignados
              : p.panelesAsignados;

            huboCambiosDesdeBdd = true;
            return {
              ...p,
              panelesAsignados: panelesNuevos,
              widgetsAsignadosPorPanel: widgetsLimpios,
              widgetsRetiradosPorPanel: retiradosCombinados,
              actualizadoEn: bdd.actualizadoEn || p.actualizadoEn
            };
          });

          if (huboCambiosDesdeBdd) {
            persistirPerfilesEnLocalStorage(fusionados);
          }
          return huboCambiosDesdeBdd ? fusionados : prevPerfiles;
        });
      })
      .catch((err) => {
        console.warn("Aviso sincronizando perfiles desde BDD:", err);
      });

    return () => {
      cancelado = true;
    };
  }, [negocio, KEY_PANELES, KEY_PERFILES, KEY_INVENTARIO, KEY_TITULOS_WIDGETS]);

  // Suscribirse a cambios en vivo de títulos de widgets
  useEffect(() => {
    const recargarTitulos = () => {
      try {
        const saved = localStorage.getItem(KEY_TITULOS_WIDGETS);
        if (saved) {
          setTitulosPersonalizados(JSON.parse(saved));
        } else {
          const rawCustom = localStorage.getItem("tranqi_custom_widgets_config");
          if (rawCustom) {
            const parsed = JSON.parse(rawCustom);
            const extraidos: Record<string, string> = {};
            Object.entries(parsed).forEach(([k, v]: [string, any]) => {
              if (k.includes(":") && v?.titulo) {
                extraidos[k] = v.titulo;
              }
            });
            if (Object.keys(extraidos).length > 0) {
              setTitulosPersonalizados(extraidos);
            }
          }
        }
      } catch (e) {}
    };

    window.addEventListener("storage", recargarTitulos);
    window.addEventListener("ecosistema_titulos_widgets_updated", recargarTitulos);
    window.addEventListener("tranqi_widget_custom_updated", recargarTitulos);

    return () => {
      window.removeEventListener("storage", recargarTitulos);
      window.removeEventListener("ecosistema_titulos_widgets_updated", recargarTitulos);
      window.removeEventListener("tranqi_widget_custom_updated", recargarTitulos);
    };
  }, [KEY_TITULOS_WIDGETS]);

  // Guardar dinámicamente ante cualquier cambio de estado (solo tras hidratar para evitar sobrescribir con valores por defecto)
  useEffect(() => {
    if (!hidratadoRef.current) return;
    try {
      localStorage.setItem(KEY_PANELES, JSON.stringify(panelesSidebar));
    } catch (e) {}
  }, [panelesSidebar, negocio, KEY_PANELES]);

  useEffect(() => {
    if (!hidratadoRef.current) return;
    try {
      persistirPerfilesEnLocalStorage(perfiles);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("storage"));
      }
    } catch (e) {}
  }, [perfiles, negocio, KEY_PERFILES]);

  useEffect(() => {
    if (!hidratadoRef.current) return;
    try {
      localStorage.setItem(KEY_INVENTARIO, JSON.stringify(inventarioWidgets));
    } catch (e) {}
  }, [inventarioWidgets, negocio, KEY_INVENTARIO]);

  // Helper para obtener el nombre visible de un widget en un panel específico
  const obtenerNombreVisualWidget = (panelId: string, widgetClave: string, nombrePorDefecto: string) => {
    const panelNorm = panelId.startsWith("panel_") ? panelId.replace("panel_", "") : `panel_${panelId}`;
    const custom = titulosPersonalizados[`${panelId}:${widgetClave}`] || titulosPersonalizados[`${panelNorm}:${widgetClave}`];
    if (custom && custom.trim()) return custom.trim();

    try {
      const raw = localStorage.getItem("tranqi_custom_widgets_config");
      if (raw) {
        const parsed = JSON.parse(raw);
        const c = parsed[`${panelId}:${widgetClave}`] || parsed[`${panelNorm}:${widgetClave}`];
        if (c?.titulo?.trim()) return c.titulo.trim();
      }
    } catch (e) {}

    return nombrePorDefecto;
  };

  // Abrir modal de edición de nombre individual
  const abrirModalEditarNombre = (panelId: string, panelNombre: string, widget: WidgetInventarioDef) => {
    const nombreActual = obtenerNombreVisualWidget(panelId, widget.clave, widget.nombre);
    setWidgetEditarNombre({
      panelId,
      panelNombre,
      widgetClave: widget.clave,
      widgetNombreBase: widget.nombre
    });
    setInputNuevoNombre(nombreActual);
  };

  // Guardar nombre personalizado del widget para el panel
  const handleGuardarNombreWidget = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!widgetEditarNombre) return;

    const { panelId, widgetClave, widgetNombreBase } = widgetEditarNombre;
    const panelNorm = panelId.startsWith("panel_") ? panelId.replace("panel_", "") : `panel_${panelId}`;
    const nuevoNombreLimpio = inputNuevoNombre.trim();

    setGuardandoNombreWidget(true);
    try {
      const nuevosTitulos = { ...titulosPersonalizados };

      if (!nuevoNombreLimpio || nuevoNombreLimpio === widgetNombreBase) {
        delete nuevosTitulos[`${panelId}:${widgetClave}`];
        delete nuevosTitulos[`${panelNorm}:${widgetClave}`];
      } else {
        nuevosTitulos[`${panelId}:${widgetClave}`] = nuevoNombreLimpio;
        nuevosTitulos[`${panelNorm}:${widgetClave}`] = nuevoNombreLimpio;
      }

      setTitulosPersonalizados(nuevosTitulos);
      localStorage.setItem(KEY_TITULOS_WIDGETS, JSON.stringify(nuevosTitulos));

      try {
        const rawCustom = localStorage.getItem("tranqi_custom_widgets_config");
        const parsedCustom = rawCustom ? JSON.parse(rawCustom) : {};
        const k1 = `${panelId}:${widgetClave}`;
        const k2 = `${panelNorm}:${widgetClave}`;
        if (!nuevoNombreLimpio || nuevoNombreLimpio === widgetNombreBase) {
          delete parsedCustom[k1];
          delete parsedCustom[k2];
        } else {
          parsedCustom[k1] = { ...(parsedCustom[k1] || {}), titulo: nuevoNombreLimpio };
          parsedCustom[k2] = { ...(parsedCustom[k2] || {}), titulo: nuevoNombreLimpio };
        }
        localStorage.setItem("tranqi_custom_widgets_config", JSON.stringify(parsedCustom));
      } catch (e) {}

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("tranqi_widget_custom_updated", {
          detail: {
            panelId,
            widgetId: widgetClave,
            titulo: nuevoNombreLimpio || widgetNombreBase
          }
        }));
        window.dispatchEvent(new CustomEvent("ecosistema_titulos_widgets_updated", {
          detail: {
            panelId,
            widgetClave,
            titulo: nuevoNombreLimpio || widgetNombreBase
          }
        }));
      }

      const perfilActivoObj = perfiles.find(p => p.clave === perfilSeleccionado);
      if (perfilActivoObj) {
        await guardarConfiguracionPanelesPerfilAction(
          perfilSeleccionado,
          negocio,
          perfilActivoObj.panelesAsignados || [],
          perfilActivoObj.widgetsAsignadosPorPanel || {},
          nuevosTitulos
        );
      }

      setWidgetEditarNombre(null);
    } catch (err) {
      console.error("Error al guardar título personalizado del widget:", err);
      alert("Hubo un problema al guardar el título. Por favor intente nuevamente.");
    } finally {
      setGuardandoNombreWidget(false);
    }
  };

  // Restaurar nombre original del widget para este panel
  const handleRestaurarNombreOriginal = async () => {
    if (!widgetEditarNombre) return;
    const { panelId, widgetClave, widgetNombreBase } = widgetEditarNombre;
    const panelNorm = panelId.startsWith("panel_") ? panelId.replace("panel_", "") : `panel_${panelId}`;

    setGuardandoNombreWidget(true);
    try {
      const nuevosTitulos = { ...titulosPersonalizados };
      delete nuevosTitulos[`${panelId}:${widgetClave}`];
      delete nuevosTitulos[`${panelNorm}:${widgetClave}`];

      setTitulosPersonalizados(nuevosTitulos);
      localStorage.setItem(KEY_TITULOS_WIDGETS, JSON.stringify(nuevosTitulos));

      try {
        const rawCustom = localStorage.getItem("tranqi_custom_widgets_config");
        const parsedCustom = rawCustom ? JSON.parse(rawCustom) : {};
        delete parsedCustom[`${panelId}:${widgetClave}`];
        delete parsedCustom[`${panelNorm}:${widgetClave}`];
        localStorage.setItem("tranqi_custom_widgets_config", JSON.stringify(parsedCustom));
      } catch (e) {}

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("tranqi_widget_custom_updated", {
          detail: { panelId, widgetId: widgetClave, titulo: widgetNombreBase }
        }));
        window.dispatchEvent(new CustomEvent("ecosistema_titulos_widgets_updated", {
          detail: { panelId, widgetClave, titulo: widgetNombreBase }
        }));
      }

      const perfilActivoObj = perfiles.find(p => p.clave === perfilSeleccionado);
      if (perfilActivoObj) {
        await guardarConfiguracionPanelesPerfilAction(
          perfilSeleccionado,
          negocio,
          perfilActivoObj.panelesAsignados || [],
          perfilActivoObj.widgetsAsignadosPorPanel || {},
          nuevosTitulos
        );
      }

      setWidgetEditarNombre(null);
    } catch (err) {
      console.error("Error al restaurar nombre:", err);
    } finally {
      setGuardandoNombreWidget(false);
    }
  };

  // Estado Drag & Drop HTML5 (Reorganización Gráfica para Web Desktop)
  const [widgetArrastrado, setWidgetArrastrado] = useState<{ widgetClave: string; panelOrigenId: string } | null>(null);
  const [panelOverId, setPanelOverId] = useState<string | null>(null);

  const handleDropWidget = (widgetClave: string, panelOrigenId: string, panelDestinoId: string) => {
    if (panelOrigenId === panelDestinoId) return;

    if (panelOrigenId === "DISPONIBLES") {
      agregarWidgetAPanel(perfilSeleccionado, widgetClave, panelDestinoId);
      return;
    }

    const wObj = inventarioWidgets.find(w => w.clave === widgetClave);
    if (!wObj) return;

    setWidgetTransferir({ widget: wObj, panelOrigenId });
    setPanelDestinoId(panelDestinoId);
    setAccionTransferir("mover");
  };

  // Modal Crear y Editar Panel
  const [mostrarModalPanel, setMostrarModalPanel] = useState(false);
  const [panelEditarModal, setPanelEditarModal] = useState<PanelSidebarDef | null>(null);
  const [nuevoPanel, setNuevoPanel] = useState({
    nombre: "",
    ruta: "/panel/",
    descripcion: "",
    icono: "Wrench",
    requiereMfa: false,
    mostrarSinWidgets: true
  });

  const toggleMfaPanel = (panelId: string) => {
    setPanelesSidebar(panelesSidebar.map(p => {
      if (p.id === panelId) {
        const nuevoEstado = !p.requiereMfa;
        setMensajeExito(`Autenticación MFA (TOTP) ${nuevoEstado ? "ACTIVADA" : "DESACTIVADA"} para el panel '${p.nombre}'.`);
        setTimeout(() => setMensajeExito(null), 3500);
        return { ...p, requiereMfa: nuevoEstado };
      }
      return p;
    }));
  };

  const handleGuardarPanel = () => {
    if (!nuevoPanel.nombre.trim()) return;
    const slug = nuevoPanel.nombre.toLowerCase().replace(/[^a-z0-9]/g, "_");
    const panelId = `panel_${slug}`;
    let rutaFormateada = nuevoPanel.ruta.startsWith("/") ? nuevoPanel.ruta : `/${nuevoPanel.ruta}`;
    if (rutaFormateada === "/panel/" || rutaFormateada === "/panel") {
      rutaFormateada = `/panel/${slug}`;
    }

    const creado: PanelSidebarDef = {
      id: panelId,
      nombre: nuevoPanel.nombre,
      ruta: rutaFormateada,
      descripcion: nuevoPanel.descripcion || `Panel personalizado ${nuevoPanel.nombre}`,
      requiereMfa: nuevoPanel.requiereMfa,
      esPersonalizado: true
    };

    setPanelesSidebar([...panelesSidebar, creado]);

    // Asignar por defecto a ADMINISTRADOR y SUPERADMIN
    setPerfiles(perfiles.map(p => {
      if (p.clave === "ADMINISTRADOR" || p.clave === "SUPERADMIN") {
        return {
          ...p,
          panelesAsignados: [...p.panelesAsignados, panelId],
          widgetsAsignadosPorPanel: {
            ...p.widgetsAsignadosPorPanel,
            [panelId]: []
          }
        };
      }
      return p;
    }));

    setMostrarModalPanel(false);
    setNuevoPanel({ nombre: "", ruta: "/panel/", descripcion: "", icono: "Wrench", requiereMfa: false, mostrarSinWidgets: true });
    setMensajeExito(`Panel '${nuevoPanel.nombre}' creado exitosamente.`);
    setTimeout(() => setMensajeExito(null), 3000);
  };

  // Perfil seleccionado en pestaña 2 (Widgets por Panel & Perfil)
  const [perfilSeleccionado, setPerfilSeleccionado] = useState<string>("CLIENTE");

  // Widget para previsualizar en Modal Flotante En Vivo
  const [widgetPrevisualizar, setWidgetPrevisualizar] = useState<WidgetInventarioDef | null>(null);

  // Panel seleccionado para abrir modal "+ Agregar Widget a este Panel"
  const [panelAgregarWidget, setPanelAgregarWidget] = useState<PanelSidebarDef | null>(null);
  const [busquedaWidgetAgregar, setBusquedaWidgetAgregar] = useState<string>("");

  // Modal de Reorganización / Transferencia entre Paneles (Mover vs Duplicar)
  const [widgetTransferir, setWidgetTransferir] = useState<{
    widget: WidgetInventarioDef;
    panelOrigenId: string;
  } | null>(null);
  const [panelDestinoId, setPanelDestinoId] = useState<string>("");
  const [accionTransferir, setAccionTransferir] = useState<"mover" | "duplicar">("mover");

  // Tema del perfil activo seleccionado
  const temaPerfilActivo = TEMAS_PERFIL[perfilSeleccionado] || TEMA_POR_DEFECTO;

  // Sincronizar cambios en perfiles tanto en localStorage como en base de datos (seg_perfil)
  const sincronizarConfiguracionPerfil = (
    nuevosPerfiles: PerfilDef[],
    perfilClave: string,
    mapaActualizado: Record<string, string[]>,
    panelesActualizados?: string[],
    retiradosActualizados?: Record<string, string[]>
  ) => {
    const ahoraIso = new Date().toISOString();
    const perfilesConFecha = nuevosPerfiles.map(p =>
      p.clave === perfilClave
        ? {
            ...p,
            actualizadoEn: ahoraIso,
            ...(retiradosActualizados !== undefined ? { widgetsRetiradosPorPanel: retiradosActualizados } : {})
          }
        : p
    );

    setPerfiles(perfilesConFecha);
    try {
      persistirPerfilesEnLocalStorage(perfilesConFecha);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("tranqi_perfiles_updated"));
      }
    } catch (e) {
      console.error("Error guardando perfiles en localStorage:", e);
    }

    const perfilObj = perfilesConFecha.find(p => p.clave === perfilClave);
    const paneles = panelesActualizados || perfilObj?.panelesAsignados || [];
    const retirados = retiradosActualizados !== undefined ? retiradosActualizados : perfilObj?.widgetsRetiradosPorPanel;
    guardarConfiguracionPanelesPerfilAction(
      perfilClave,
      negocio,
      paneles,
      mapaActualizado,
      titulosPersonalizados,
      retirados
    ).catch(err => {
      console.error("Error persistiendo configuración en seg_perfil:", err);
    });
  };

  // Reordenar posición interna de un widget dentro de un panel (Izquierda / Derecha)
  const reordenarWidgetEnPanel = (
    perfilClave: string,
    panelId: string,
    widgetClave: string,
    direccion: "izquierda" | "derecha"
  ) => {
    const perfil = perfiles.find(p => p.clave === perfilClave);
    if (!perfil) return;

    const asignados = Array.from(new Set(perfil.widgetsAsignadosPorPanel[panelId] || []));
    const idx = asignados.indexOf(widgetClave);
    if (idx === -1) return;

    const targetIdx = direccion === "izquierda" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= asignados.length) return;

    const reordenados = [...asignados];
    const elemActual = reordenados[idx];
    const elemDestino = reordenados[targetIdx];
    if (elemActual && elemDestino) {
      reordenados[idx] = elemDestino;
      reordenados[targetIdx] = elemActual;
    }

    const mapaActualizado = {
      ...perfil.widgetsAsignadosPorPanel,
      [panelId]: reordenados
    };

    const nuevosPerfiles = perfiles.map(p => p.clave === perfilClave ? { ...p, widgetsAsignadosPorPanel: mapaActualizado } : p);
    sincronizarConfiguracionPerfil(
      nuevosPerfiles,
      perfilClave,
      mapaActualizado,
      perfil.panelesAsignados,
      perfil.widgetsRetiradosPorPanel
    );
  };

  // Ejecutar Transferencia (Mover o Duplicar entre Paneles)
  const handleEjecutarTransferencia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!widgetTransferir || !panelDestinoId) return;

    const { widget, panelOrigenId } = widgetTransferir;
    const perfilClave = perfilSeleccionado;
    const perfil = perfiles.find(p => p.clave === perfilClave);
    if (!perfil) return;

    const origenList = Array.from(new Set(perfil.widgetsAsignadosPorPanel[panelOrigenId] || []));
    const destinoList = Array.from(new Set(perfil.widgetsAsignadosPorPanel[panelDestinoId] || []));
    const retiradosActuales: Record<string, string[]> = { ...(perfil.widgetsRetiradosPorPanel || {}) };

    let nuevoOrigenList = origenList;
    if (accionTransferir === "mover") {
      nuevoOrigenList = origenList.filter(w => w !== widget.clave);
      const prevRetOrigen = retiradosActuales[panelOrigenId] || [];
      retiradosActuales[panelOrigenId] = Array.from(new Set([...prevRetOrigen, widget.clave]));
      await guardarAsignacionWidget(perfilClave, widget.clave, negocio, false, panelOrigenId);
    }

    let nuevoDestinoList = destinoList;
    if (!destinoList.includes(widget.clave)) {
      nuevoDestinoList = [...destinoList, widget.clave];
      await guardarAsignacionWidget(perfilClave, widget.clave, negocio, true, panelDestinoId);
    }
    if (Array.isArray(retiradosActuales[panelDestinoId])) {
      retiradosActuales[panelDestinoId] = retiradosActuales[panelDestinoId].filter(w => w !== widget.clave);
    }

    const mapaActualizado = {
      ...perfil.widgetsAsignadosPorPanel,
      [panelOrigenId]: nuevoOrigenList,
      [panelDestinoId]: nuevoDestinoList,
    };

    const nuevosPerfiles = perfiles.map(p =>
      p.clave === perfilClave
        ? { ...p, widgetsAsignadosPorPanel: mapaActualizado, widgetsRetiradosPorPanel: retiradosActuales }
        : p
    );
    sincronizarConfiguracionPerfil(
      nuevosPerfiles,
      perfilClave,
      mapaActualizado,
      perfil.panelesAsignados,
      retiradosActuales
    );

    const nombreOrigen = panelesSidebar.find(p => p.id === panelOrigenId)?.nombre || panelOrigenId;
    const nombreDestino = panelesSidebar.find(p => p.id === panelDestinoId)?.nombre || panelDestinoId;

    setMensajeExito(
      `Widget '${widget.nombre}' ${accionTransferir === "mover" ? "MOVIDO" : "DUPLICADO"} de '${nombreOrigen}' a '${nombreDestino}'.`
    );
    setTimeout(() => setMensajeExito(null), 4000);
    setWidgetTransferir(null);
  };

  // Filtros
  const [filtroTexto, setFiltroTexto] = useState<string>("");
  const [perfilDetalle, setPerfilDetalle] = useState<string | null>(null);

  // Modales
  const [mostrarModalPerfil, setMostrarModalPerfil] = useState(false);
  const [mostrarModalWidget, setMostrarModalWidget] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [isAsignando, setIsAsignando] = useState(false);

  // Modos de Vista de Widgets y Paneles Colapsables (Por defecto: Lista Detallada)
  const [modoVistaWidgets, setModoVistaWidgets] = useState<"rejilla" | "lista" | "botones">(() => {
    if (typeof window !== "undefined") {
      const guardado = localStorage.getItem("tranqi_modo_vista_widgets");
      if (guardado === "rejilla" || guardado === "lista" || guardado === "botones") {
        return guardado;
      }
    }
    return "lista";
  });
  const [panelesColapsados, setPanelesColapsados] = useState<Record<string, boolean>>({});
  const [filtroBusquedaWidgets, setFiltroBusquedaWidgets] = useState<string>("");

  const cambiarModoVista = (modo: "rejilla" | "lista" | "botones") => {
    setModoVistaWidgets(modo);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("tranqi_modo_vista_widgets", modo);
      }
    } catch { /* Ignorar */ }
  };

  const toggleColapsarPanel = (panelId: string) => {
    setPanelesColapsados(prev => ({
      ...prev,
      [panelId]: !prev[panelId]
    }));
  };

  const colapsarTodosPaneles = () => {
    const todos: Record<string, boolean> = {};
    panelesSidebar.forEach(p => {
      todos[p.id] = true;
    });
    setPanelesColapsados(todos);
  };

  const expandirTodosPaneles = () => {
    setPanelesColapsados({});
  };

  const copiarRutaFisica = (ruta: string, nombre: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(ruta);
      setMensajeExito(`Ruta de '${nombre}' copiada al portapapeles.`);
      setTimeout(() => setMensajeExito(null), 3000);
    }
  };

  const descargarExcelWidgets = (soloPerfilActual: boolean = false) => {
    try {
      const perfilesAProcesar = soloPerfilActual
        ? perfiles.filter(p => p.clave === perfilSeleccionado)
        : perfiles;

      const filas: string[][] = [
        ["Perfil Clave", "Nombre Perfil", "Nivel", "ID Panel", "Nombre Panel", "Ruta Panel", "Posición", "Clave Widget", "Nombre Widget", "Categoría", "Ruta Física"]
      ];

      for (const p of perfilesAProcesar) {
        for (const panel of panelesSidebar) {
          const widgetsDelPanel = p.widgetsAsignadosPorPanel[panel.id] || [];
          widgetsDelPanel.forEach((wClave, idx) => {
            const wObj = inventarioWidgets.find(w => w.clave === wClave);
            filas.push([
              p.clave,
              p.nombre,
              String(p.nivel),
              panel.id,
              panel.nombre,
              panel.ruta,
              `#${idx + 1}`,
              wClave,
              wObj?.nombre || wClave,
              wObj?.categoria || "General",
              wObj?.rutaFisica || `/plataforma/${wClave}.tsx`
            ]);
          });
        }
      }

      const csvContent = "\uFEFF" + filas.map(f => f.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      const fecha = new Date().toISOString().slice(0, 10);
      const sufijo = soloPerfilActual ? `-${perfilSeleccionado.toLowerCase()}` : "-todos-perfiles";
      link.setAttribute("download", `widgets-perfiles-${negocio.toLowerCase()}${sufijo}-${fecha}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setMensajeExito(`Archivo Excel descargado con éxito (${filas.length - 1} widgets exportados).`);
      setTimeout(() => setMensajeExito(null), 3500);
    } catch (err) {
      console.error("Error al descargar Excel de widgets:", err);
    }
  };

  const copiarTextoWidgets = (soloPerfilActual: boolean = false) => {
    try {
      const perfilesAProcesar = soloPerfilActual
        ? perfiles.filter(p => p.clave === perfilSeleccionado)
        : perfiles;

      let texto = `=== MATRIZ DE WIDGETS CONFIGURADOS POR PERFIL (${negocio}) ===\n\n`;

      for (const p of perfilesAProcesar) {
        texto += `## PERFIL: ${p.nombre} (${p.clave}) - Nivel ${p.nivel}\n`;
        let totalPerfil = 0;
        for (const panel of panelesSidebar) {
          const widgetsDelPanel = p.widgetsAsignadosPorPanel[panel.id] || [];
          if (widgetsDelPanel.length > 0) {
            totalPerfil += widgetsDelPanel.length;
            texto += `\n### Panel: ${panel.nombre} (${panel.ruta}) [${widgetsDelPanel.length} widgets]\n`;
            texto += `| # | Nombre Widget | Clave | Categoría | Ruta Física |\n`;
            texto += `|---|---------------|-------|-----------|-------------|\n`;
            widgetsDelPanel.forEach((wClave, idx) => {
              const wObj = inventarioWidgets.find(w => w.clave === wClave);
              texto += `| #${idx + 1} | ${wObj?.nombre || wClave} | ${wClave} | ${wObj?.categoria || "General"} | ${wObj?.rutaFisica || `/plataforma/${wClave}.tsx`} |\n`;
            });
          }
        }
        texto += `\nTotal widgets en perfil ${p.nombre}: ${totalPerfil}\n`;
        texto += `------------------------------------------------------------\n\n`;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard.writeText(texto);
        setMensajeExito(`Matriz de widgets copiada al portapapeles en formato tabla.`);
        setTimeout(() => setMensajeExito(null), 3500);
      }
    } catch (err) {
      console.error("Error al copiar texto de widgets:", err);
    }
  };

  // Formulario Perfil
  const [nuevoPerfil, setNuevoPerfil] = useState({
    clave: "",
    nombre: "",
    nivel: 50,
    ambito: "Empresa",
    descripcion: ""
  });

  // Formulario Widget
  const [nuevoWidget, setNuevoWidget] = useState({
    clave: "",
    nombre: "",
    descripcion: "",
    categoria: "General",
    ruta: "/panel/",
    panelId: "panel_configuracion"
  });

  const [nuevoWidgetPerfiles, setNuevoWidgetPerfiles] = useState<string[]>(["ADMINISTRADOR", "SUPERADMIN"]);
  const [perfilPendienteEliminar, setPerfilPendienteEliminar] = useState<string | null>(null);

  // Alternar asignación de Panel al Sidebar de un Perfil
  const togglePanelPerfil = (perfilClave: string, panelId: string) => {
    const perfil = perfiles.find(p => p.clave === perfilClave);
    if (!perfil) return;

    const asignado = perfil.panelesAsignados.includes(panelId);
    const nuevosPaneles = asignado
      ? perfil.panelesAsignados.filter(id => id !== panelId)
      : [...perfil.panelesAsignados, panelId];

    const nuevosPerfiles = perfiles.map(p => p.clave === perfilClave ? { ...p, panelesAsignados: nuevosPaneles } : p);
    sincronizarConfiguracionPerfil(
      nuevosPerfiles,
      perfilClave,
      perfil.widgetsAsignadosPorPanel,
      nuevosPaneles,
      perfil.widgetsRetiradosPorPanel
    );
    setMensajeExito(`Panel '${panelId}' ${asignado ? "retirado de" : "asignado a"} la navegación del perfil '${perfilClave}'.`);
    setTimeout(() => setMensajeExito(null), 3000);
  };

  // AGREGAR WIDGET A UN PANEL ESPECÍFICO DE UN PERFIL
  const agregarWidgetAPanel = async (perfilClave: string, widgetClave: string, panelId: string) => {
    const perfil = perfiles.find(p => p.clave === perfilClave);
    if (!perfil) return;

    const asignadosPanel = perfil.widgetsAsignadosPorPanel[panelId] || [];
    if (asignadosPanel.includes(widgetClave)) return;

    const nuevosAsignados = [...asignadosPanel, widgetClave];
    const mapaActualizado = {
      ...perfil.widgetsAsignadosPorPanel,
      [panelId]: nuevosAsignados
    };
    const panelesActualizados = perfil.panelesAsignados.includes(panelId)
      ? perfil.panelesAsignados
      : [...perfil.panelesAsignados, panelId];

    // Al agregar un widget explícitamente, retirarlo de la lista de excluidos de ese panel
    const retiradosActuales: Record<string, string[]> = { ...(perfil.widgetsRetiradosPorPanel || {}) };
    if (Array.isArray(retiradosActuales[panelId])) {
      retiradosActuales[panelId] = retiradosActuales[panelId].filter(
        w => w !== widgetClave && !(widgetClave === "historial_pagos" && w === "facturacion_electronica")
      );
    }

    const nuevosPerfiles = perfiles.map(p =>
      p.clave === perfilClave
        ? {
            ...p,
            panelesAsignados: panelesActualizados,
            widgetsAsignadosPorPanel: mapaActualizado,
            widgetsRetiradosPorPanel: retiradosActuales
          }
        : p
    );
    sincronizarConfiguracionPerfil(nuevosPerfiles, perfilClave, mapaActualizado, panelesActualizados, retiradosActuales);

    await guardarAsignacionWidget(perfilClave, widgetClave, negocio, true, panelId);

    const nombrePanel = panelesSidebar.find(p => p.id === panelId)?.nombre || panelId;
    setMensajeExito(`Widget '${widgetClave}' asignado exitosamente a '${nombrePanel}' para '${perfilClave}'.`);
    setTimeout(() => setMensajeExito(null), 3500);
  };

  // RESTAURAR CONFIGURACIÓN ÓPTIMA Y ESTRICTA SEGÚN EL ROL (REPARA ASIGNACIONES ERRÓNEAS)
  const restaurarConfiguracionOptimaPerfil = async (perfilClave: string) => {
    const matriz = MATRIZ_FUNCIONAL_ROLES[perfilClave];
    if (!matriz) {
      alert(`No existe una matriz canónica predefinida para el perfil '${perfilClave}'.`);
      return;
    }

    setIsAsignando(true);
    try {
      const perfilActual = perfiles.find(p => p.clave === perfilClave);
      if (!perfilActual) return;

      // Desasignar en BD los widgets que estaban asignados pero no pertenecen al rol
      const panelesActuales = Object.keys(perfilActual.widgetsAsignadosPorPanel || {});
      for (const pId of panelesActuales) {
        const actuales = perfilActual.widgetsAsignadosPorPanel[pId] || [];
        const autorizados = matriz.widgetsPorPanel[pId] || [];
        const sobrantes = actuales.filter(w => !autorizados.includes(w));
        for (const wSob of sobrantes) {
          await guardarAsignacionWidget(perfilClave, wSob, negocio, false, pId);
        }
      }

      // Asignar en BD los widgets autorizados
      for (const [pId, listW] of Object.entries(matriz.widgetsPorPanel)) {
        for (const wClave of listW) {
          await guardarAsignacionWidget(perfilClave, wClave, negocio, true, pId);
        }
      }

      const nuevosPerfiles = perfiles.map(p =>
        p.clave === perfilClave
          ? {
              ...p,
              panelesAsignados: [...matriz.paneles],
              widgetsAsignadosPorPanel: { ...matriz.widgetsPorPanel },
              widgetsRetiradosPorPanel: {}
            }
          : p
      );

      sincronizarConfiguracionPerfil(nuevosPerfiles, perfilClave, matriz.widgetsPorPanel, matriz.paneles, {});

      const nombrePerfil = perfilActual.nombre;
      setMensajeExito(`⚡ Perfil '${nombrePerfil}' restaurado a su configuración funcional óptima según rol.`);
      setTimeout(() => setMensajeExito(null), 4500);
    } catch (err) {
      console.error("Error restaurando configuración del perfil:", err);
    } finally {
      setIsAsignando(false);
    }
  };

  // AUTO-ASIGNAR WIDGETS AUTORIZADOS SEGÚN EL ROL
  const autoAsignarWidgetsPorFuncionalidad = async (perfilClave: string, widgetsClaves?: string[]) => {
    const perfil = perfiles.find(p => p.clave === perfilClave);
    if (!perfil) return;

    setIsAsignando(true);
    try {
      const matrizRol = MATRIZ_FUNCIONAL_ROLES[perfilClave];

      // Si se especifica un widget individual
      if (widgetsClaves && widgetsClaves.length === 1) {
        const wClave = widgetsClaves[0];
        if (!wClave) return;
        const wObj = inventarioWidgets.find(w => w.clave === wClave);
        if (!wObj) return;

        // Comprobar si el widget es compatible con este rol
        const esPermitido = matrizRol
          ? Object.values(matrizRol.widgetsPorPanel).flat().includes(wClave)
          : true;

        if (!esPermitido && ["CLIENTE", "ABOGADO"].includes(perfilClave)) {
          const confirmar = confirm(
            `El módulo '${wObj.nombre}' está diseñado para roles de gestión u operación y no forma parte del perfil '${perfil.nombre}'. ¿Deseas asignarlo de todas formas?`
          );
          if (!confirmar) {
            setIsAsignando(false);
            return;
          }
        }

        let targetPanel = wObj.panelId;
        if (!panelesSidebar.some(p => p.id === targetPanel)) {
          targetPanel = "panel_herramientas";
        }
        await agregarWidgetAPanel(perfilClave, wClave, targetPanel);
        setIsAsignando(false);
        return;
      }

      // Si es asignación para el perfil activo:
      // Solo asignar aquellos widgets que SÍ corresponden funcionalmente a este rol según su matriz
      if (!matrizRol) {
        const todasAsignadas = new Set(Object.values(perfil.widgetsAsignadosPorPanel || {}).flat());
        const huerfanos = inventarioWidgets.filter(w => !todasAsignadas.has(w.clave));
        for (const w of huerfanos) {
          const panelTarget = panelesSidebar.some(p => p.id === w.panelId) ? w.panelId : "panel_configuracion";
          await agregarWidgetAPanel(perfilClave, w.clave, panelTarget);
        }
        setIsAsignando(false);
        return;
      }

      // Para perfiles del sistema: asegurar que todos sus widgets autorizados estén asignados
      let countAsignados = 0;
      const mapaActualizado = { ...perfil.widgetsAsignadosPorPanel };
      const panelesNuevos = new Set(perfil.panelesAsignados || []);

      for (const [panelId, widgetsAutorizados] of Object.entries(matrizRol.widgetsPorPanel)) {
        const actuales = mapaActualizado[panelId] || [];
        const faltantes = widgetsAutorizados.filter(w => !actuales.includes(w));
        if (faltantes.length > 0) {
          mapaActualizado[panelId] = [...actuales, ...faltantes];
          panelesNuevos.add(panelId);
          for (const wClave of faltantes) {
            await guardarAsignacionWidget(perfilClave, wClave, negocio, true, panelId);
            countAsignados++;
          }
        }
      }

      const nuevosPerfiles = perfiles.map(p =>
        p.clave === perfilClave
          ? {
              ...p,
              panelesAsignados: Array.from(panelesNuevos),
              widgetsAsignadosPorPanel: mapaActualizado,
              widgetsRetiradosPorPanel: {}
            }
          : p
      );

      sincronizarConfiguracionPerfil(nuevosPerfiles, perfilClave, mapaActualizado, Array.from(panelesNuevos), {});

      if (countAsignados > 0) {
        setMensajeExito(`⚡ Se auto-asignaron ${countAsignados} widgets autorizados para '${perfil.nombre}'.`);
      } else {
        setMensajeExito(`El perfil '${perfil.nombre}' ya cuenta con todos sus widgets funcionales autorizados asignados.`);
      }
      setTimeout(() => setMensajeExito(null), 4000);
    } catch (err) {
      console.error("Error en auto-asignación por rol:", err);
    } finally {
      setIsAsignando(false);
    }
  };

  // AUTO-ASIGNAR TODOS LOS PERFILES DEL ECOSISTEMA SEGÚN SU MATRIZ FUNCIONAL
  // Garantiza que cada uno de los 28 módulos esté asignado al menos a un perfil diferente de SuperAdmin
  const autoAsignarTodosLosPerfiles = async () => {
    setIsAsignando(true);
    try {
      let totalAsignados = 0;
      const ahoraIso = new Date().toISOString();
      const perfilesActualizados = perfiles.map(p => {
        const matriz = MATRIZ_FUNCIONAL_ROLES[p.clave];
        if (!matriz) return p;
        return {
          ...p,
          panelesAsignados: [...matriz.paneles],
          widgetsAsignadosPorPanel: { ...matriz.widgetsPorPanel },
          widgetsRetiradosPorPanel: {},
          actualizadoEn: ahoraIso
        };
      });

      // Sincronizar en base de datos para cada perfil del sistema
      for (const [rolClave, matriz] of Object.entries(MATRIZ_FUNCIONAL_ROLES)) {
        for (const [panelId, widgets] of Object.entries(matriz.widgetsPorPanel)) {
          for (const wClave of widgets) {
            await guardarAsignacionWidget(rolClave, wClave, negocio, true, panelId);
            totalAsignados++;
          }
        }
        guardarConfiguracionPanelesPerfilAction(rolClave, negocio, matriz.paneles, matriz.widgetsPorPanel, undefined, {}).catch(console.error);
      }

      setPerfiles(perfilesActualizados);
      persistirPerfilesEnLocalStorage(perfilesActualizados);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("storage"));
        window.dispatchEvent(new CustomEvent("tranqi_perfiles_updated"));
      }

      setMensajeExito(`⚡ Ecosistema alineado: 28 módulos funcionales asignados a sus perfiles operativos correspondientes.`);
      setTimeout(() => setMensajeExito(null), 5000);
    } catch (err) {
      console.error("Error en asignación global:", err);
    } finally {
      setIsAsignando(false);
    }
  };

  // RETIRAR WIDGET DE UN PANEL ESPECÍFICO DE UN PERFIL
  const retirarWidgetDePanel = async (perfilClave: string, widgetClave: string, panelId: string) => {
    const perfil = perfiles.find(p => p.clave === perfilClave);
    if (!perfil) return;

    const asignadosPanel = perfil.widgetsAsignadosPorPanel[panelId] || [];
    const nuevosAsignados = asignadosPanel.filter(
      w => w !== widgetClave && !(widgetClave === "historial_pagos" && w === "facturacion_electronica")
    );
    const mapaActualizado = {
      ...perfil.widgetsAsignadosPorPanel,
      [panelId]: nuevosAsignados
    };

    const retiradosActuales: Record<string, string[]> = { ...(perfil.widgetsRetiradosPorPanel || {}) };
    const listaRetPanel = retiradosActuales[panelId] || [];
    const clavesARetirar = widgetClave === "historial_pagos" || widgetClave === "facturacion_electronica"
      ? ["historial_pagos", "facturacion_electronica"]
      : [widgetClave];
    retiradosActuales[panelId] = Array.from(new Set([...listaRetPanel, ...clavesARetirar]));

    const nuevosPerfiles = perfiles.map(p =>
      p.clave === perfilClave
        ? { ...p, widgetsAsignadosPorPanel: mapaActualizado, widgetsRetiradosPorPanel: retiradosActuales }
        : p
    );
    sincronizarConfiguracionPerfil(nuevosPerfiles, perfilClave, mapaActualizado, perfil.panelesAsignados, retiradosActuales);

    await guardarAsignacionWidget(perfilClave, widgetClave, negocio, false, panelId);

    const nombrePanel = panelesSidebar.find(p => p.id === panelId)?.nombre || panelId;
    setMensajeExito(`Widget '${widgetClave}' retirado de '${nombrePanel}' para '${perfilClave}'.`);
    setTimeout(() => setMensajeExito(null), 3500);
  };

  // Guardar nuevo Perfil
  const handleGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoPerfil.clave.trim() || !nuevoPerfil.nombre.trim()) return;

    const claveUpper = nuevoPerfil.clave.toUpperCase().trim();
    const perfilNuevoDef: PerfilDef = {
      clave: claveUpper,
      nombre: nuevoPerfil.nombre.trim(),
      nivel: Number(nuevoPerfil.nivel),
      ambito: nuevoPerfil.ambito,
      descripcion: nuevoPerfil.descripcion.trim(),
      panelesAsignados: ["panel_inicio", "panel_cuenta", "panel_configuracion"],
      widgetsAsignadosPorPanel: {
        panel_inicio: ["favoritos"],
        panel_cuenta: ["ver_como", "mi_cuenta"],
        panel_configuracion: ["notificaciones"]
      },
      activo: true
    };

    setPerfiles([...perfiles, perfilNuevoDef]);
    setMostrarModalPerfil(false);
    setNuevoPerfil({ clave: "", nombre: "", nivel: 50, ambito: "Empresa", descripcion: "" });

    await guardarPerfil({
      clave: claveUpper,
      nombre: perfilNuevoDef.nombre,
      nivel: perfilNuevoDef.nivel,
      ambito: perfilNuevoDef.ambito,
      descripcion: perfilNuevoDef.descripcion,
      activo: true
    });

    setMensajeExito(`Perfil '${claveUpper}' creado exitosamente.`);
    setTimeout(() => setMensajeExito(null), 4000);
  };

  // Eliminar Perfil Personalizado
  const handleEliminarPerfil = async (clave: string) => {
    const esBase = ["CLIENTE", "OPERADOR", "ABOGADO", "ADMINISTRADOR", "SUPERADMIN"].includes(clave.toUpperCase());
    if (esBase) {
      alert(`El perfil base "${clave}" es un rol protegido del sistema y no puede eliminarse.`);
      return;
    }
    setPerfilPendienteEliminar(clave);
  };

  const confirmarEliminarPerfilPersonalizado = () => {
    if (!perfilPendienteEliminar) return;
    const clave = perfilPendienteEliminar;
    setPerfilPendienteEliminar(null);
    const actualizados = perfiles.filter(p => p.clave.toUpperCase() !== clave.toUpperCase());
    setPerfiles(actualizados);
    try {
      localStorage.setItem(`tranqi_perfiles_${negocio}`, JSON.stringify(actualizados));
    } catch (e) {
      console.error("Error guardando perfiles en localStorage:", e);
    }
    setMensajeExito(`Perfil '${clave}' eliminado exitosamente.`);
    setTimeout(() => setMensajeExito(null), 4000);
  };

  // Guardar nuevo Widget
  const handleGuardarWidget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoWidget.clave.trim() || !nuevoWidget.nombre.trim()) return;

    const claveLower = nuevoWidget.clave.toLowerCase().trim();
    const widgetNuevoDef: WidgetInventarioDef = {
      clave: claveLower,
      nombre: nuevoWidget.nombre.trim(),
      descripcion: nuevoWidget.descripcion.trim(),
      categoria: nuevoWidget.categoria,
      ruta: nuevoWidget.ruta.trim(),
      panelId: nuevoWidget.panelId,
      activo: true
    };

    setInventarioWidgets([...inventarioWidgets, widgetNuevoDef]);

    setPerfiles(perfiles.map(p => {
      if (nuevoWidgetPerfiles.includes(p.clave)) {
        const prevList = p.widgetsAsignadosPorPanel[nuevoWidget.panelId] || [];
        return {
          ...p,
          widgetsAsignadosPorPanel: {
            ...p.widgetsAsignadosPorPanel,
            [nuevoWidget.panelId]: [...prevList, claveLower]
          }
        };
      }
      return p;
    }));

    setMostrarModalWidget(false);
    setNuevoWidget({ clave: "", nombre: "", descripcion: "", categoria: "General", ruta: "/panel/", panelId: "panel_configuracion" });

    await guardarWidget({
      clave: claveLower,
      nombre: widgetNuevoDef.nombre,
      descripcion: widgetNuevoDef.descripcion,
      categoria: widgetNuevoDef.categoria,
      ruta: widgetNuevoDef.ruta,
      negocio
    });

    for (const perfClave of nuevoWidgetPerfiles) {
      await guardarAsignacionWidget(perfClave, claveLower, negocio, true, nuevoWidget.panelId);
    }

    setMensajeExito(`Widget '${claveLower}' registrado en el inventario.`);
    setTimeout(() => setMensajeExito(null), 4000);
  };

  const togglePerfilNuevoWidget = (clave: string) => {
    if (nuevoWidgetPerfiles.includes(clave)) {
      setNuevoWidgetPerfiles(nuevoWidgetPerfiles.filter(c => c !== clave));
    } else {
      setNuevoWidgetPerfiles([...nuevoWidgetPerfiles, clave]);
    }
  };

  const perfilActualObj = perfiles.find(p => p.clave === perfilSeleccionado);

  const perfilesFiltrados = perfiles.filter(p => {
    return p.nombre.toLowerCase().includes(filtroTexto.toLowerCase()) ||
           p.clave.toLowerCase().includes(filtroTexto.toLowerCase()) ||
           p.descripcion.toLowerCase().includes(filtroTexto.toLowerCase());
  });

  return (
    <div style={{ width: "100%", color: "var(--ct-111111, var(--negro, #111111))" }}>
      {/* Notificación de Éxito Flotante */}
      {mensajeExito && (
        <div
          style={{
            background: "#05876e",
            color: "#ffffff",
            padding: "10px 16px",
            borderRadius: "8px",
            marginBottom: "16px",
            fontSize: "0.85rem",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            animation: "fadeIn 0.2s ease"
          }}
        >
          <CheckCircle2 size={18} /> {mensajeExito}
        </div>
      )}

      {/* Banner de Arquitectura de Gobernanza */}
      <div
        style={{
          background: "var(--panel-papel, #F7F6FA)",
          border: "1px solid var(--panel-linea, #E4E4E4)",
          borderRadius: "12px",
          padding: "16px 20px",
          marginBottom: "20px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
          <Sliders size={20} color="var(--violeta, #5000BA)" />
          <h3 style={{ fontSize: "0.98rem", fontWeight: 800, margin: 0 }}>
            Arquitectura de Gobernanza: Perfil Paneles (Sidebar) Widgets
          </h3>
        </div>
        <div style={{ fontSize: "0.82rem", color: "var(--panel-gris, #737373)", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
          <span style={{ padding: "3px 10px", borderRadius: "6px", background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--panel-linea, #E4E4E4)", fontWeight: 700, color: "var(--ct-111111, #111)" }}>
            1. Perfil / Rol
          </span>
          <ArrowRight size={14} />
          <span style={{ padding: "3px 10px", borderRadius: "6px", background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--panel-linea, #E4E4E4)", fontWeight: 700, color: "var(--ct-5000ba, var(--violeta, #5000BA))" }}>
            2. Paneles Asignados al Sidebar
          </span>
          <ArrowRight size={14} />
          <span style={{ padding: "3px 10px", borderRadius: "6px", background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--panel-linea, #E4E4E4)", fontWeight: 700, color: "var(--ct-05876e, #05876e)" }}>
            3. Widgets Contenidos por Panel
          </span>
        </div>
      </div>

      {/* Tabs Principales de Gobernanza */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid var(--panel-linea, #E4E4E4)",
          marginBottom: "20px",
          flexWrap: "wrap"
        }}
      >
        <button
          type="button"
          onClick={() => setTabActiva("matriz_widgets")}
          style={{
            padding: "10px 16px",
            border: "none",
            borderBottom: tabActiva === "matriz_widgets" ? "3px solid var(--violeta, #5000BA)" : "3px solid transparent",
            background: "transparent",
            color: tabActiva === "matriz_widgets" ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--panel-gris, #737373)",
            fontWeight: tabActiva === "matriz_widgets" ? 800 : 600,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <Layers size={18} /> 2. Módulos por Panel & Perfil
        </button>

        <button
          type="button"
          onClick={() => setTabActiva("matriz_paneles")}
          style={{
            padding: "10px 16px",
            border: "none",
            borderBottom: tabActiva === "matriz_paneles" ? "3px solid var(--violeta, #5000BA)" : "3px solid transparent",
            background: "transparent",
            color: tabActiva === "matriz_paneles" ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--panel-gris, #737373)",
            fontWeight: tabActiva === "matriz_paneles" ? 800 : 600,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <PanelLeft size={18} /> 1. Matriz Perfil Paneles (Sidebar)
        </button>

        <button
          type="button"
          onClick={() => setTabActiva("inventario_widgets")}
          style={{
            padding: "10px 16px",
            border: "none",
            borderBottom: tabActiva === "inventario_widgets" ? "3px solid var(--violeta, #5000BA)" : "3px solid transparent",
            background: "transparent",
            color: tabActiva === "inventario_widgets" ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--panel-gris, #737373)",
            fontWeight: tabActiva === "inventario_widgets" ? 800 : 600,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <LayoutGrid size={18} /> Catálogo de Módulos ({inventarioWidgets.length})
        </button>

        <button
          type="button"
          onClick={() => setTabActiva("perfiles")}
          style={{
            padding: "10px 16px",
            border: "none",
            borderBottom: tabActiva === "perfiles" ? "3px solid var(--violeta, #5000BA)" : "3px solid transparent",
            background: "transparent",
            color: tabActiva === "perfiles" ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--panel-gris, #737373)",
            fontWeight: tabActiva === "perfiles" ? 800 : 600,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <Users size={18} /> Catálogo de Perfiles ({perfiles.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setTabActiva("reporte_gobernanza");
            cargarUsuariosParaReporte();
          }}
          style={{
            padding: "10px 16px",
            border: "none",
            borderBottom: tabActiva === "reporte_gobernanza" ? "3px solid var(--violeta, #5000BA)" : "3px solid transparent",
            background: "transparent",
            color: tabActiva === "reporte_gobernanza" ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--panel-gris, #737373)",
            fontWeight: tabActiva === "reporte_gobernanza" ? 800 : 600,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}
        >
          <FileText size={18} /> Reporte Integral de Gobernanza
        </button>
      </div>

      {/* TAB 2: ASIGNACIÓN DE WIDGETS POR PANEL & PERFIL (100% CORREGIDO POR PANEL ESPECÍFICO) */}
      {tabActiva === "matriz_widgets" && (
        <div>
          {/* BANNER DINÁMICO DE TEMATIZACIÓN SEGÚN EL PERFIL SELECCIONADO */}
          <div
            style={{
              display: "flex",
              gap: "16px",
              alignItems: "center",
              marginBottom: "20px",
              flexWrap: "wrap",
              background: temaPerfilActivo.colorFondoSuave,
              padding: "16px 20px",
              borderRadius: "14px",
              border: `2px solid ${temaPerfilActivo.colorBorde}`,
              boxShadow: `0 4px 12px ${temaPerfilActivo.colorPrimario}15`,
              transition: "all 0.25s ease"
            }}
          >
            <div style={{ minWidth: "min(280px, 100%)", flex: "1 1 260px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                <Palette size={18} color={temaPerfilActivo.colorPrimario} />
                <label style={{ fontSize: "0.82rem", fontWeight: 800, color: temaPerfilActivo.colorTexto, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  Perfil / Rol Activo a Configurar:
                </label>
              </div>

              <SelectConBuscador
                value={perfilSeleccionado}
                onChange={e => setPerfilSeleccionado(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: `2px solid ${temaPerfilActivo.colorBorde}`,
                  fontWeight: 800,
                  fontSize: "0.92rem",
                  background: "var(--cf-ffffff, #ffffff)",
                  color: temaPerfilActivo.colorTexto,
                  cursor: "pointer",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.05)"
                }}
              >
                {perfiles.map(p => {
                  const t = TEMAS_PERFIL[p.clave] || TEMA_POR_DEFECTO;
                  return (
                    <option key={p.clave} value={p.clave} style={{ color: t.colorTexto, fontWeight: 700 }}>
                      {p.nombre} (Nivel {p.nivel})
                    </option>
                  );
                })}
              </SelectConBuscador>
            </div>

            <div style={{ flex: "2 1 240px", minWidth: "min(240px, 100%)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "6px" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: temaPerfilActivo.badgeBg, color: temaPerfilActivo.badgeTexto, padding: "4px 12px", borderRadius: "999px", fontWeight: 800, fontSize: "0.78rem" }}>
                  <UserCheck size={14} /> MODO CONFIGURACIÓN: {perfilActualObj?.nombre.toUpperCase()} (NIVEL {perfilActualObj?.nivel})
                </div>

                <button
                  type="button"
                  onClick={() => restaurarConfiguracionOptimaPerfil(perfilSeleccionado)}
                  disabled={isAsignando}
                  title={`Restaura exactamente los módulos autorizados para el perfil ${perfilActualObj?.nombre}, retirando asignaciones indebidas`}
                  style={{
                    fontSize: "0.74rem",
                    fontWeight: 800,
                    background: "var(--cf-ffffff, #ffffff)",
                    color: temaPerfilActivo.colorTexto,
                    border: `1.5px solid ${temaPerfilActivo.colorBorde}`,
                    borderRadius: "6px",
                    padding: "4px 10px",
                    cursor: isAsignando ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    opacity: isAsignando ? 0.6 : 1,
                    transition: "all 0.15s ease"
                  }}
                >
                  {isAsignando ? <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> : <RotateCcw size={13} />}
                  {isAsignando ? "Restaurando..." : "Restaurar Configuración Óptima"}
                </button>
              </div>
              <p style={{ fontSize: "0.82rem", color: temaPerfilActivo.colorTexto, margin: 0, lineHeight: 1.4, opacity: 0.9 }}>
                Mostrando únicamente los widgets asignados para <strong>{perfilActualObj?.nombre}</strong>. En el tablero principal, <strong>Favoritos</strong> se ubica siempre en <strong>Posición #1</strong>.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h4 style={{ fontSize: "0.95rem", fontWeight: 800, margin: "0 0 2px 0" }}>Paneles & Módulos Operativos</h4>
              <p style={{ fontSize: "0.8rem", color: "var(--panel-gris, #737373)", margin: 0 }}>
                Administra los módulos de cada panel y configura la exigencia opcional de MFA (TOTP).
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={sincronizarCatalogoMaestro}
                title="Sincroniza todos los widgets y perfiles registrados en el código con el inventario del navegador"
                style={{
                  background: "var(--cf-f5f3ff, #F5F3FF)",
                  color: "var(--ct-5000ba, var(--violeta, #5000BA))",
                  border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                  borderRadius: "8px",
                  padding: "9px 14px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "all 0.15s ease"
                }}
              >
                <RotateCcw size={15} /> Sincronizar Catálogo Maestro
              </button>

              <button
                type="button"
                onClick={autoAsignarTodosLosPerfiles}
                disabled={isAsignando}
                title="Alinea la matriz completa: 28 módulos asignados a sus perfiles operativos correspondientes (diferentes de SuperAdmin)"
                style={{
                  background: "linear-gradient(135deg, #05876E, #047857)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "9px 14px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: isAsignando ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  boxShadow: "0 2px 6px rgba(5,135,110,0.25)",
                  opacity: isAsignando ? 0.7 : 1,
                  transition: "all 0.15s ease"
                }}
              >
                {isAsignando ? <Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} /> : <Zap size={15} />}
                {isAsignando ? "Alineando Ecosistema..." : "Auto-Asignar Todo el Ecosistema"}
              </button>

              <button
                type="button"
                onClick={() => setMostrarModalPanel(true)}
                style={{
                  background: "var(--violeta, #5000BA)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "9px 16px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <Plus size={16} /> + Crear Nuevo Panel
              </button>
            </div>
          </div>

          {/* BARRA DE HERRAMIENTAS DE VISUALIZACIÓN: BUSCADOR EN VIVO, SELECTOR DE VISTA (TARJETAS / LISTA / BOTONES) Y COLAPSAR/EXPANDIR */}
          <div
            style={{
              background: "var(--cf-ffffff, #ffffff)",
              border: "1px solid var(--panel-linea, #E4E4E4)",
              borderRadius: "12px",
              padding: "10px 14px",
              marginBottom: "16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
              boxShadow: "0 1px 3px rgba(0,0,0,0.04)"
            }}
          >
            {/* Buscador de widgets dentro de los paneles */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1, minWidth: "220px", maxWidth: "420px" }}>
              <div style={{ position: "relative", width: "100%" }}>
                <Search size={14} color="var(--panel-gris, #737373)" style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }} />
                <input
                  type="text"
                  placeholder="Buscar widget por nombre, clave o ruta física..."
                  value={filtroBusquedaWidgets}
                  onChange={(e) => setFiltroBusquedaWidgets(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 28px 7px 32px",
                    borderRadius: "8px",
                    border: "1.5px solid var(--panel-linea, #E4E4E4)",
                    fontSize: "0.8rem",
                    outline: "none",
                    background: "var(--cf-fafafa, #FAFAFA)"
                  }}
                />
                {filtroBusquedaWidgets && (
                  <button
                    type="button"
                    onClick={() => setFiltroBusquedaWidgets("")}
                    style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--ct-737373, #737373)" }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Grupo de Controles: Modo de Vista + Expandir/Colapsar */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              {/* Segmented Control para Modo de Vista */}
              <div style={{ display: "inline-flex", background: "var(--panel-papel, #F7F6FA)", padding: "3px", borderRadius: "8px", border: "1px solid var(--panel-linea, #E4E4E4)" }}>
                <button
                  type="button"
                  onClick={() => cambiarModoVista("rejilla")}
                  title="Vista Tarjetas (Rejilla)"
                  style={{
                    background: modoVistaWidgets === "rejilla" ? "var(--cf-ffffff, #ffffff)" : "transparent",
                    color: modoVistaWidgets === "rejilla" ? "var(--ct-111111, var(--negro, #111111))" : "var(--panel-gris, #737373)",
                    border: "none",
                    borderRadius: "6px",
                    padding: "5px 10px",
                    fontSize: "0.76rem",
                    fontWeight: modoVistaWidgets === "rejilla" ? 800 : 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    boxShadow: modoVistaWidgets === "rejilla" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"
                  }}
                >
                  <LayoutGrid size={13} /> <span>Tarjetas</span>
                </button>

                <button
                  type="button"
                  onClick={() => cambiarModoVista("lista")}
                  title="Vista Lista Detallada (Rutas físicas completas y máxima legibilidad)"
                  style={{
                    background: modoVistaWidgets === "lista" ? "var(--cf-ffffff, #ffffff)" : "transparent",
                    color: modoVistaWidgets === "lista" ? "var(--ct-111111, var(--negro, #111111))" : "var(--panel-gris, #737373)",
                    border: "none",
                    borderRadius: "6px",
                    padding: "5px 10px",
                    fontSize: "0.76rem",
                    fontWeight: modoVistaWidgets === "lista" ? 800 : 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    boxShadow: modoVistaWidgets === "lista" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"
                  }}
                >
                  <List size={13} /> <span>Lista Detallada</span>
                </button>

                <button
                  type="button"
                  onClick={() => cambiarModoVista("botones")}
                  title="Vista Botones / Compacta (Botones de acceso ágil)"
                  style={{
                    background: modoVistaWidgets === "botones" ? "var(--cf-ffffff, #ffffff)" : "transparent",
                    color: modoVistaWidgets === "botones" ? "var(--ct-111111, var(--negro, #111111))" : "var(--panel-gris, #737373)",
                    border: "none",
                    borderRadius: "6px",
                    padding: "5px 10px",
                    fontSize: "0.76rem",
                    fontWeight: modoVistaWidgets === "botones" ? 800 : 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                    boxShadow: modoVistaWidgets === "botones" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"
                  }}
                >
                  <Layers size={13} /> <span>Botones</span>
                </button>
              </div>

              {/* Botones de Colapsar / Expandir Todos */}
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button
                  type="button"
                  onClick={colapsarTodosPaneles}
                  title="Colapsar todos los paneles para ver resumen compacto"
                  style={{
                    background: "var(--cf-ffffff, #ffffff)",
                    border: "1px solid var(--panel-linea, #E4E4E4)",
                    color: "var(--panel-gris, #737373)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <ChevronUp size={13} /> <span>Colapsar Todos</span>
                </button>

                <button
                  type="button"
                  onClick={expandirTodosPaneles}
                  title="Expandir todos los paneles"
                  style={{
                    background: "var(--cf-ffffff, #ffffff)",
                    border: "1px solid var(--panel-linea, #E4E4E4)",
                    color: "var(--panel-gris, #737373)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <ChevronDown size={13} /> <span>Expandir Todos</span>
                </button>
              </div>

              {/* Botones de Exportación Excel (CSV) y Copiar Texto */}
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button
                  type="button"
                  onClick={() => descargarExcelWidgets(true)}
                  title={`Descargar archivo Excel (CSV) con los widgets configurados para ${perfilActualObj?.nombre}`}
                  style={{
                    background: "var(--cf-ecfdf5, #ECFDF5)",
                    border: "1px solid var(--cb-a7f3d0, #A7F3D0)",
                    color: "var(--ct-047857, #047857)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    transition: "all 0.15s ease"
                  }}
                >
                  <Download size={13} /> <span>Excel (Perfil)</span>
                </button>

                <button
                  type="button"
                  onClick={() => descargarExcelWidgets(false)}
                  title="Descargar archivo Excel (CSV) con la matriz completa de todos los perfiles"
                  style={{
                    background: "var(--cf-ecfdf5, #ECFDF5)",
                    border: "1px solid var(--cb-a7f3d0, #A7F3D0)",
                    color: "var(--ct-047857, #047857)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    transition: "all 0.15s ease"
                  }}
                >
                  <Download size={13} /> <span>Excel (Todos)</span>
                </button>

                <button
                  type="button"
                  onClick={() => copiarTextoWidgets(true)}
                  title={`Copiar al portapapeles en formato tabla los widgets configurados para ${perfilActualObj?.nombre}`}
                  style={{
                    background: "var(--cf-eff6ff, #EFF6FF)",
                    border: "1px solid var(--cb-bfdbfe, #BFDBFE)",
                    color: "var(--ct-1d4ed8, #1D4ED8)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    transition: "all 0.15s ease"
                  }}
                >
                  <Copy size={13} /> <span>Copiar Texto</span>
                </button>
              </div>
            </div>
          </div>

          {/* LISTADO LIMPIO DE PANELES CON SUS WIDGETS AUTORIZADOS POR PANEL */}
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            {panelesSidebar.map(panel => {
              // Obtener la lista de claves asignadas a este panel específico para este perfil (DESDUPLICADAS)
              const clavesAsignadasBrutas = perfilActualObj?.widgetsAsignadosPorPanel[panel.id] || [];
              const clavesAsignadasPanel = Array.from(new Set(clavesAsignadasBrutas));

              // Mapear exactamente en el orden personalizado registrado en el perfil
              const widgetsOrdenados: WidgetInventarioDef[] = [];
              clavesAsignadasPanel.forEach(clave => {
                const def = inventarioWidgets.find(w => w.clave === clave);
                if (def && !widgetsOrdenados.some(w => w.clave === clave)) {
                  widgetsOrdenados.push(def);
                }
              });

              // Si es el panel de inicio y contiene "favoritos", mantener "favoritos" en Posición #1
              if (panel.id === "panel_inicio" && widgetsOrdenados.some(w => w.clave === "favoritos")) {
                const favIdx = widgetsOrdenados.findIndex(w => w.clave === "favoritos");
                if (favIdx > 0) {
                  const [fav] = widgetsOrdenados.splice(favIdx, 1);
                  if (fav) widgetsOrdenados.unshift(fav);
                }
              }

              // Filtrar si hay término de búsqueda activo
              const widgetsFiltrados = widgetsOrdenados.filter(w => {
                if (!filtroBusquedaWidgets) return true;
                const q = filtroBusquedaWidgets.toLowerCase();
                return (
                  w.nombre.toLowerCase().includes(q) ||
                  w.clave.toLowerCase().includes(q) ||
                  (w.categoria && w.categoria.toLowerCase().includes(q)) ||
                  (w.rutaFisica && w.rutaFisica.toLowerCase().includes(q))
                );
              });

              const estaColapsado = !!panelesColapsados[panel.id];
              const esDestinoDropOver = panelOverId === panel.id && widgetArrastrado?.panelOrigenId !== panel.id;

              return (
                <div
                  key={panel.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (widgetArrastrado && widgetArrastrado.panelOrigenId !== panel.id) {
                      setPanelOverId(panel.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (panelOverId === panel.id) setPanelOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    try {
                      const raw = e.dataTransfer.getData("text/plain");
                      if (raw) {
                        const parsed = JSON.parse(raw);
                        handleDropWidget(parsed.widgetClave, parsed.panelOrigenId, panel.id);
                      }
                    } catch (err) {}
                    setPanelOverId(null);
                    setWidgetArrastrado(null);
                  }}
                  style={{
                    border: esDestinoDropOver
                      ? "2.5px dashed var(--violeta, #5000BA)"
                      : `1.5px solid ${temaPerfilActivo.colorBorde}44`,
                    borderRadius: "14px",
                    padding: estaColapsado ? "12px 16px" : "16px",
                    background: esDestinoDropOver ? "var(--cf-f5f3ff, #F5F3FF)" : "var(--cf-ffffff, #ffffff)",
                    transition: "all 0.2s ease",
                    position: "relative",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
                  }}
                >
                  {esDestinoDropOver && (
                    <div style={{ position: "absolute", top: "12px", right: "140px", background: "var(--violeta, #5000BA)", color: "#ffffff", padding: "4px 12px", borderRadius: "999px", fontSize: "0.74rem", fontWeight: 800, zIndex: 10, display: "flex", alignItems: "center", gap: "6px", boxShadow: "0 4px 12px rgba(80,0,186,0.2)" }}>
                      <Move size={14} /> Soltar aquí para transferir a {panel.nombre}
                    </div>
                  )}

                  {/* ENCABEZADO DEL PANEL CON CONMUTADOR MFA, CONFIGURAR ÍCONO, COLAPSABLE Y BOTÓN "+ AGREGAR WIDGET" */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: estaColapsado ? 0 : "12px", flexWrap: "wrap", gap: "10px" }}>
                    <div
                      style={{ display: "flex", alignItems: "center", gap: "10px" }}
                    >
                      {/* Botón expandir/colapsar */}
                      <button
                        type="button"
                        onClick={() => toggleColapsarPanel(panel.id)}
                        title={estaColapsado ? `Expandir panel ${panel.nombre}` : `Colapsar panel ${panel.nombre}`}
                        style={{
                          background: "var(--panel-papel, #F7F6FA)",
                          border: "1px solid var(--panel-linea, #E4E4E4)",
                          borderRadius: "8px",
                          width: "30px",
                          height: "30px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          color: "var(--ct-111111, var(--negro, #111111))"
                        }}
                      >
                        {estaColapsado ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                      </button>

                      <span
                        onClick={() => setPanelEditarModal(panel)}
                        style={{
                          background: "rgba(80, 0, 186, 0.12)",
                          padding: "6px 8px",
                          borderRadius: "8px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: "1px solid rgba(80, 0, 186, 0.25)",
                          cursor: "pointer"
                        }}
                        title="Haz clic para seleccionar el ícono del sidebar"
                      >
                        <IconoPanelDinamico nombreIcono={panel.icono} size={20} color={temaPerfilActivo.colorPrimario} />
                      </span>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <strong
                            onClick={() => toggleColapsarPanel(panel.id)}
                            style={{ fontSize: "0.95rem", color: "var(--ct-111111, #111111)", cursor: "pointer" }}
                          >
                            {panel.nombre}
                          </strong>
                          <span style={{
                            background: widgetsOrdenados.length > 0 ? "rgba(80,0,186,0.08)" : "var(--panel-linea-suave, #FAFAF9)",
                            color: widgetsOrdenados.length > 0 ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--panel-gris, #737373)",
                            fontSize: "0.72rem",
                            fontWeight: 800,
                            padding: "2px 8px",
                            borderRadius: "999px",
                            border: "1px solid rgba(80,0,186,0.15)"
                          }}>
                            {widgetsOrdenados.length} {widgetsOrdenados.length === 1 ? "widget" : "widgets"}
                          </span>
                        </div>
                        <code style={{ fontSize: "0.72rem", color: "var(--panel-gris, #737373)" }}>{panel.ruta}</code>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPanelEditarModal(panel);
                        }}
                        style={{
                          background: "var(--cf-ffffff, #ffffff)",
                          border: "1px solid var(--violeta, #5000BA)",
                          color: "var(--ct-5000ba, var(--violeta, #5000BA))",
                          borderRadius: "6px",
                          padding: "3px 8px",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px"
                        }}
                      >
                        <Pencil size={12} /> <span>Ícono</span>
                      </button>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => setPanelEditarModal(panel)}
                        title={`Configurar ícono de sidebar (${panel.icono || "PanelLeft"}) y visibilidad del panel`}
                        style={{
                          background: "rgba(80, 0, 186, 0.08)",
                          color: "var(--violeta, #5000BA)",
                          border: "1px solid rgba(80, 0, 186, 0.25)",
                          borderRadius: "8px",
                          padding: "5px 10px",
                          fontSize: "0.74rem",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px"
                        }}
                      >
                        <IconoPanelDinamico nombreIcono={panel.icono} size={14} color="var(--violeta, #5000BA)" />
                        <span>Ícono & Visibilidad</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleMfaPanel(panel.id)}
                        title={panel.requiereMfa ? "MFA (TOTP) Requerido. Haz clic para cambiar a opcional" : "MFA (TOTP) Opcional. Haz clic para requerir MFA"}
                        style={{
                          background: panel.requiereMfa ? "rgba(220, 38, 38, 0.12)" : "var(--panel-linea-suave, #FAFAF9)",
                          color: panel.requiereMfa ? "var(--ct-dc2626, #DC2626)" : "var(--panel-gris, #737373)",
                          border: panel.requiereMfa ? "1.5px solid rgba(239, 68, 68, 0.4)" : "1px solid var(--panel-linea, #E4E4E4)",
                          borderRadius: "999px",
                          padding: "4px 10px",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "4px"
                        }}
                      >
                        {panel.requiereMfa ? "MFA Requerido" : "MFA Opcional"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPanelAgregarWidget(panel);
                          setBusquedaWidgetAgregar("");
                        }}
                        style={{
                          background: temaPerfilActivo.colorPrimario,
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "8px",
                          padding: "6px 14px",
                          fontSize: "0.78rem",
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          boxShadow: `0 2px 6px ${temaPerfilActivo.colorPrimario}33`
                        }}
                      >
                        <Plus size={15} /> <span className="txt-btn-movil">Agregar</span>
                      </button>
                    </div>
                  </div>

                  {!estaColapsado && (
                    <>
                      <p style={{ fontSize: "0.78rem", color: "var(--panel-gris, #737373)", margin: "0 0 14px 0" }}>{panel.descripcion}</p>

                      {/* RENDERIZADO SEGÚN EL MODO DE VISTA SELECCIONADO */}
                      {widgetsFiltrados.length > 0 ? (
                        <>
                          {/* 1. MODO LISTA DETALLADA (MÁXIMA LEGIBILIDAD, RUTAS COMPLETAS) */}
                          {modoVistaWidgets === "lista" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                              {widgetsFiltrados.map((w, idx) => {
                                const esFavoritos = w.clave === "favoritos";
                                const esArrastrando = widgetArrastrado?.widgetClave === w.clave;

                                return (
                                  <div
                                    key={w.clave}
                                    draggable={true}
                                    onDragStart={(e) => {
                                      e.dataTransfer.setData("text/plain", JSON.stringify({ widgetClave: w.clave, panelOrigenId: panel.id }));
                                      setWidgetArrastrado({ widgetClave: w.clave, panelOrigenId: panel.id });
                                    }}
                                    onDragEnd={() => {
                                      setWidgetArrastrado(null);
                                      setPanelOverId(null);
                                    }}
                                    style={{
                                      background: esFavoritos ? `${temaPerfilActivo.colorFondoSuave}` : "var(--cf-ffffff, #ffffff)",
                                      padding: "10px 14px",
                                      borderRadius: "10px",
                                      border: esArrastrando
                                        ? "2px dashed var(--violeta, #5000BA)"
                                        : esFavoritos
                                        ? `2px solid ${temaPerfilActivo.colorBorde}`
                                        : "1.5px solid var(--panel-linea, #E4E4E4)",
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: "12px",
                                      cursor: "grab",
                                      opacity: esArrastrando ? 0.45 : 1,
                                      transition: "all 0.15s ease",
                                      flexWrap: "wrap"
                                    }}
                                  >
                                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, minWidth: "min(220px, 100%)" }}>
                                      <span title="Arrastrar para mover entre paneles" style={{ display: "inline-flex", cursor: "grab", flexShrink: 0 }}>
                                        <GripVertical size={16} color="var(--panel-gris, #737373)" style={{ opacity: 0.6 }} />
                                      </span>

                                      <span style={{
                                        background: "var(--panel-papel, #F7F6FA)",
                                        border: "1px solid var(--panel-linea, #E4E4E4)",
                                        color: temaPerfilActivo.colorPrimario,
                                        fontWeight: 800,
                                        fontSize: "0.72rem",
                                        padding: "2px 6px",
                                        borderRadius: "6px",
                                        flexShrink: 0
                                      }}>
                                        #{idx + 1}
                                      </span>

                                      <div style={{ minWidth: 0, flex: 1 }}>
                                        {(() => {
                                          const nombreVisual = obtenerNombreVisualWidget(panel.id, w.clave, w.nombre);
                                          const esNombreCustom = nombreVisual !== w.nombre;
                                          return (
                                            <>
                                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                <strong style={{ fontWeight: 800, fontSize: "0.88rem", color: temaPerfilActivo.colorTexto }}>
                                                  {nombreVisual}
                                                </strong>
                                                {esNombreCustom && (
                                                  <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "var(--cf-fef3c7, #FEF3C7)", color: "var(--ct-92400e, #92400E)", padding: "1px 6px", borderRadius: "4px", border: "1px solid var(--cb-fde68a, #FDE68A)" }}>
                                                    ✏️ Personalizado
                                                  </span>
                                                )}
                                                <code style={{ fontSize: "0.72rem", color: "var(--panel-gris, #737373)", background: "rgba(0,0,0,0.05)", padding: "1px 6px", borderRadius: "4px" }}>
                                                  {w.clave}
                                                </code>
                                                {w.categoria && (
                                                  <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "var(--cf-eef2ff, #EEF2FF)", color: "var(--ct-4f46e5, #4F46E5)", padding: "1px 6px", borderRadius: "4px" }}>
                                                    {w.categoria}
                                                  </span>
                                                )}
                                                {w.creadoEn && (
                                                  <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "var(--cf-fef3c7, #FEF3C7)", color: "var(--ct-92400e, #92400E)", padding: "1px 7px", borderRadius: "4px", border: "1px solid var(--cb-fde68a, #FDE68A)", display: "inline-flex", alignItems: "center", gap: "3px" }}>
                                                    📅 {w.creadoEn}
                                                  </span>
                                                )}
                                              </div>

                                              <div style={{ marginTop: "4px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                                <span style={{ fontSize: "0.72rem", color: "var(--panel-gris, #737373)" }}>Ruta Física:</span>
                                                <code style={{ fontSize: "0.72rem", color: "var(--ct-047857, #047857)", background: "var(--cf-ecfdf5, #ECFDF5)", padding: "1px 6px", borderRadius: "4px", border: "1px solid var(--cb-a7f3d0, #A7F3D0)" }}>
                                                  {w.rutaFisica || `/plataforma/${w.clave}.tsx`}
                                                </code>
                                                <button
                                                  type="button"
                                                  onClick={() => copiarRutaFisica(w.rutaFisica || `/plataforma/${w.clave}.tsx`, w.nombre)}
                                                  title="Copiar ruta física"
                                                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--panel-gris, #737373)", display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "0.68rem" }}
                                                >
                                                  <Copy size={11} /> <span>Copiar</span>
                                                </button>
                                              </div>
                                            </>
                                          );
                                        })()}
                                      </div>
                                    </div>

                                    {/* Botones de acción */}
                                    <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap", flexShrink: 0 }}>
                                      <a
                                        href={w.clave === "favoritos" ? (panel.ruta || "/panel") : `${panel.ruta || "/panel"}?widget=${w.clave}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={`Abrir y probar ${w.nombre} directamente en ${panel.nombre} (Nueva pestaña)`}
                                        aria-label={`Abrir ${w.nombre} en ${panel.nombre}`}
                                        className="btn-responsive-accion"
                                        style={{
                                          background: "var(--cf-eff6ff, #EFF6FF)",
                                          border: "1px solid var(--cb-bfdbfe, #BFDBFE)",
                                          color: "var(--ct-1d4ed8, #1D4ED8)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          textDecoration: "none",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "4px",
                                          fontSize: "0.72rem",
                                          fontWeight: 700,
                                          cursor: "pointer",
                                          transition: "all 0.15s ease"
                                        }}
                                      >
                                        <ExternalLink size={13} />
                                        <span className="btn-texto-responsive">Abrir</span>
                                      </a>

                                      <button
                                        type="button"
                                        title={`Editar nombre de visualización en ${panel.nombre}`}
                                        aria-label={`Editar nombre en ${panel.nombre}`}
                                        onClick={() => abrirModalEditarNombre(panel.id, panel.nombre, w)}
                                        className="btn-responsive-accion"
                                        style={{
                                          background: "var(--cf-f5f3ff, #F5F3FF)",
                                          border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                                          color: "var(--ct-5000ba, #5000BA)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          cursor: "pointer",
                                          fontSize: "0.72rem",
                                          fontWeight: 700,
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "3px"
                                        }}
                                      >
                                        <Pencil size={13} />
                                        <span className="btn-texto-responsive">Editar</span>
                                      </button>

                                      <button
                                        type="button"
                                        title="Subir posición"
                                        disabled={idx === 0}
                                        onClick={() => reordenarWidgetEnPanel(perfilSeleccionado, panel.id, w.clave, "izquierda")}
                                        style={{
                                          background: "var(--cf-ffffff, #ffffff)",
                                          border: "1px solid var(--panel-linea, #E4E4E4)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          cursor: idx === 0 ? "not-allowed" : "pointer",
                                          opacity: idx === 0 ? 0.3 : 1,
                                          display: "flex",
                                          alignItems: "center"
                                        }}
                                      >
                                        <ArrowLeft size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        title="Bajar posición"
                                        disabled={idx === widgetsFiltrados.length - 1}
                                        onClick={() => reordenarWidgetEnPanel(perfilSeleccionado, panel.id, w.clave, "derecha")}
                                        style={{
                                          background: "var(--cf-ffffff, #ffffff)",
                                          border: "1px solid var(--panel-linea, #E4E4E4)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          cursor: idx === widgetsFiltrados.length - 1 ? "not-allowed" : "pointer",
                                          opacity: idx === widgetsFiltrados.length - 1 ? 0.3 : 1,
                                          display: "flex",
                                          alignItems: "center"
                                        }}
                                      >
                                        <ArrowRight size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        title="Reorganizar: Mover o duplicar este widget a otro panel"
                                        onClick={() => {
                                          setWidgetTransferir({ widget: w, panelOrigenId: panel.id });
                                          const primerDestino = panelesSidebar.find(p => p.id !== panel.id)?.id || "";
                                          setPanelDestinoId(primerDestino);
                                          setAccionTransferir("mover");
                                        }}
                                        style={{
                                          background: "var(--cf-f3e8ff, #F3E8FF)",
                                          border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                                          color: "var(--ct-5000ba, #5000BA)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          cursor: "pointer",
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "4px",
                                          fontSize: "0.72rem",
                                          fontWeight: 700
                                        }}
                                      >
                                        <Move size={13} /> <span>Mover</span>
                                      </button>

                                      <button
                                        type="button"
                                        title={`Retirar ${w.nombre} de ${panel.nombre}`}
                                        aria-label={`Retirar ${w.nombre} de ${panel.nombre}`}
                                        onClick={() => retirarWidgetDePanel(perfilSeleccionado, w.clave, panel.id)}
                                        className="btn-responsive-accion"
                                        style={{
                                          background: "var(--cf-fef2f2, #FEF2F2)",
                                          border: "1px solid var(--cb-fca5a5, #FCA5A5)",
                                          color: "var(--ct-dc2626, #DC2626)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          cursor: "pointer",
                                          fontSize: "0.72rem",
                                          fontWeight: 800,
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "3px"
                                        }}
                                      >
                                        <Trash2 size={13} />
                                        <span className="btn-texto-responsive">Retirar</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* 2. MODO BOTONES / COMPACTO (CHIPS INTERACTIVOS PARA VISIÓN RÁPIDA) */}
                          {modoVistaWidgets === "botones" && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                              {widgetsFiltrados.map((w, idx) => {
                                const esFavoritos = w.clave === "favoritos";
                                const esArrastrando = widgetArrastrado?.widgetClave === w.clave;
                                const nombreVisual = obtenerNombreVisualWidget(panel.id, w.clave, w.nombre);
                                const esNombreCustom = nombreVisual !== w.nombre;

                                return (
                                  <div
                                    key={w.clave}
                                    draggable={true}
                                    onDragStart={(e) => {
                                      e.dataTransfer.setData("text/plain", JSON.stringify({ widgetClave: w.clave, panelOrigenId: panel.id }));
                                      setWidgetArrastrado({ widgetClave: w.clave, panelOrigenId: panel.id });
                                    }}
                                    onDragEnd={() => {
                                      setWidgetArrastrado(null);
                                      setPanelOverId(null);
                                    }}
                                    style={{
                                      background: esFavoritos ? `${temaPerfilActivo.colorFondoSuave}` : "var(--cf-ffffff, #ffffff)",
                                      border: esArrastrando
                                        ? "2px dashed var(--violeta, #5000BA)"
                                        : esFavoritos
                                        ? `1.5px solid ${temaPerfilActivo.colorBorde}`
                                        : "1px solid var(--panel-linea, #E4E4E4)",
                                      borderRadius: "8px",
                                      padding: "6px 10px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "8px",
                                      boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                                      cursor: "grab",
                                      opacity: esArrastrando ? 0.45 : 1
                                    }}
                                  >
                                    <span style={{ fontSize: "0.68rem", fontWeight: 800, color: temaPerfilActivo.colorPrimario, background: "rgba(80,0,186,0.06)", padding: "1px 5px", borderRadius: "4px" }}>
                                      #{idx + 1}
                                    </span>
                                    <strong style={{ fontSize: "0.82rem", color: temaPerfilActivo.colorTexto }}>
                                      {nombreVisual}
                                    </strong>
                                    {esNombreCustom && (
                                      <span style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--ct-b45309, #B45309)" }} title="Nombre personalizado para este panel">
                                        ✏️
                                      </span>
                                    )}
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                                      <button
                                        type="button"
                                        title={`Editar nombre en ${panel.nombre}`}
                                        onClick={() => abrirModalEditarNombre(panel.id, panel.nombre, w)}
                                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ct-5000ba, #5000BA)", padding: "1px" }}
                                      >
                                        <Pencil size={11} />
                                      </button>
                                      <button
                                        type="button"
                                        title="Subir"
                                        disabled={idx === 0}
                                        onClick={() => reordenarWidgetEnPanel(perfilSeleccionado, panel.id, w.clave, "izquierda")}
                                        style={{ background: "none", border: "none", cursor: idx === 0 ? "not-allowed" : "pointer", opacity: idx === 0 ? 0.2 : 0.7, padding: "1px" }}
                                      >
                                        <ArrowLeft size={11} />
                                      </button>
                                      <button
                                        type="button"
                                        title="Bajar"
                                        disabled={idx === widgetsFiltrados.length - 1}
                                        onClick={() => reordenarWidgetEnPanel(perfilSeleccionado, panel.id, w.clave, "derecha")}
                                        style={{ background: "none", border: "none", cursor: idx === widgetsFiltrados.length - 1 ? "not-allowed" : "pointer", opacity: idx === widgetsFiltrados.length - 1 ? 0.2 : 0.7, padding: "1px" }}
                                      >
                                        <ArrowRight size={11} />
                                      </button>
                                      <button
                                        type="button"
                                        title="Mover de panel"
                                        onClick={() => {
                                          setWidgetTransferir({ widget: w, panelOrigenId: panel.id });
                                          const primerDestino = panelesSidebar.find(p => p.id !== panel.id)?.id || "";
                                          setPanelDestinoId(primerDestino);
                                          setAccionTransferir("mover");
                                        }}
                                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ct-5000ba, #5000BA)", padding: "1px" }}
                                      >
                                        <Move size={11} />
                                      </button>
                                      <button
                                        type="button"
                                        title={`Retirar de ${panel.nombre}`}
                                        onClick={() => retirarWidgetDePanel(perfilSeleccionado, w.clave, panel.id)}
                                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ct-dc2626, #DC2626)", padding: "1px" }}
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* 3. MODO TARJETAS / REJILLA MEJORADA */}
                          {modoVistaWidgets === "rejilla" && (
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(275px, 100%), 1fr))", gap: "12px" }}>
                              {widgetsFiltrados.map((w, idx) => {
                                const esFavoritos = w.clave === "favoritos";
                                const esArrastrando = widgetArrastrado?.widgetClave === w.clave;
                                const nombreVisual = obtenerNombreVisualWidget(panel.id, w.clave, w.nombre);
                                const esNombreCustom = nombreVisual !== w.nombre;

                                return (
                                  <div
                                    key={w.clave}
                                    draggable={true}
                                    onDragStart={(e) => {
                                      e.dataTransfer.setData("text/plain", JSON.stringify({ widgetClave: w.clave, panelOrigenId: panel.id }));
                                      setWidgetArrastrado({ widgetClave: w.clave, panelOrigenId: panel.id });
                                    }}
                                    onDragEnd={() => {
                                      setWidgetArrastrado(null);
                                      setPanelOverId(null);
                                    }}
                                    style={{
                                      background: esFavoritos ? `${temaPerfilActivo.colorFondoSuave}` : "var(--cf-ffffff, #ffffff)",
                                      padding: "12px 14px",
                                      borderRadius: "10px",
                                      border: esArrastrando
                                        ? "2px dashed var(--violeta, #5000BA)"
                                        : esFavoritos
                                        ? `2px solid ${temaPerfilActivo.colorBorde}`
                                        : "1.5px solid var(--panel-linea, #E4E4E4)",
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: "10px",
                                      cursor: "grab",
                                      opacity: esArrastrando ? 0.45 : 1,
                                      transform: esArrastrando ? "scale(0.98)" : "none",
                                      transition: "all 0.15s ease"
                                    }}
                                  >
                                    <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "flex-start", gap: "6px" }}>
                                      <span title="Arrastrar para mover entre paneles" style={{ display: "inline-flex", cursor: "grab", flexShrink: 0 }}>
                                        <GripVertical size={16} color="var(--panel-gris, #737373)" style={{ marginTop: "2px", opacity: 0.6, flexShrink: 0 }} />
                                      </span>
                                      <div style={{ minWidth: 0, flex: 1 }}>
                                        <div title={nombreVisual} style={{ fontWeight: 800, fontSize: "0.85rem", color: temaPerfilActivo.colorTexto, display: "flex", alignItems: "center", gap: "6px" }}>
                                          {esFavoritos && <Star size={14} fill={temaPerfilActivo.colorPrimario} color={temaPerfilActivo.colorPrimario} style={{ flexShrink: 0 }} />}
                                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombreVisual}</span>
                                          {esNombreCustom && (
                                            <span style={{ fontSize: "0.64rem", fontWeight: 700, background: "var(--cf-fef3c7, #FEF3C7)", color: "var(--ct-92400e, #92400E)", padding: "1px 5px", borderRadius: "4px" }} title="Nombre personalizado para este panel">
                                              ✏️
                                            </span>
                                          )}
                                        </div>
                                        <div style={{ fontSize: "0.68rem", color: temaPerfilActivo.colorPrimario, fontWeight: 700, opacity: 0.85, marginTop: "2px", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                          <span>Posición #{idx + 1} • {w.clave}</span>
                                          <code
                                            title={`Clic para copiar: ${w.rutaFisica || `/plataforma/${w.clave}.tsx`}`}
                                            onClick={() => copiarRutaFisica(w.rutaFisica || `/plataforma/${w.clave}.tsx`, w.nombre)}
                                            style={{ fontSize: "0.66rem", color: "var(--panel-gris, #737373)", background: "rgba(0,0,0,0.05)", padding: "1px 6px", borderRadius: "4px", fontWeight: 600, maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-block", cursor: "pointer" }}
                                          >
                                            {w.rutaFisica || `/plataforma/${w.clave}.tsx`}
                                          </code>
                                        </div>
                                      </div>
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                                      <button
                                        type="button"
                                        title={`Editar nombre de ${nombreVisual} en ${panel.nombre}`}
                                        onClick={() => abrirModalEditarNombre(panel.id, panel.nombre, w)}
                                        style={{
                                          background: "var(--cf-f5f3ff, #F5F3FF)",
                                          border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                                          color: "var(--ct-5000ba, #5000BA)",
                                          borderRadius: "6px",
                                          padding: "5px 7px",
                                          cursor: "pointer",
                                          display: "flex",
                                          alignItems: "center"
                                        }}
                                      >
                                        <Pencil size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        title="Subir posición / Mover a la izquierda"
                                        disabled={idx === 0}
                                        onClick={() => reordenarWidgetEnPanel(perfilSeleccionado, panel.id, w.clave, "izquierda")}
                                        style={{
                                          background: "var(--cf-ffffff, #ffffff)",
                                          border: "1px solid var(--panel-linea, #E4E4E4)",
                                          borderRadius: "6px",
                                          padding: "5px 7px",
                                          cursor: idx === 0 ? "not-allowed" : "pointer",
                                          opacity: idx === 0 ? 0.3 : 1,
                                          color: "var(--ct-111111, var(--negro, #111111))",
                                          display: "flex",
                                          alignItems: "center"
                                        }}
                                      >
                                        <ArrowLeft size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        title="Bajar posición / Mover a la derecha"
                                        disabled={idx === widgetsFiltrados.length - 1}
                                        onClick={() => reordenarWidgetEnPanel(perfilSeleccionado, panel.id, w.clave, "derecha")}
                                        style={{
                                          background: "var(--cf-ffffff, #ffffff)",
                                          border: "1px solid var(--panel-linea, #E4E4E4)",
                                          borderRadius: "6px",
                                          padding: "5px 7px",
                                          cursor: idx === widgetsFiltrados.length - 1 ? "not-allowed" : "pointer",
                                          opacity: idx === widgetsFiltrados.length - 1 ? 0.3 : 1,
                                          color: "var(--ct-111111, var(--negro, #111111))",
                                          display: "flex",
                                          alignItems: "center"
                                        }}
                                      >
                                        <ArrowRight size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        title="Reorganizar: Mover o duplicar este widget a otro panel"
                                        onClick={() => {
                                          setWidgetTransferir({ widget: w, panelOrigenId: panel.id });
                                          const primerDestino = panelesSidebar.find(p => p.id !== panel.id)?.id || "";
                                          setPanelDestinoId(primerDestino);
                                          setAccionTransferir("mover");
                                        }}
                                        style={{
                                          background: "var(--cf-f3e8ff, #F3E8FF)",
                                          border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                                          color: "var(--ct-5000ba, #5000BA)",
                                          borderRadius: "6px",
                                          padding: "5px 7px",
                                          cursor: "pointer",
                                          display: "flex",
                                          alignItems: "center"
                                        }}
                                      >
                                        <Move size={14} />
                                      </button>

                                      <button
                                        type="button"
                                        title={`Retirar ${w.nombre} de ${panel.nombre}`}
                                        aria-label={`Retirar ${w.nombre} de ${panel.nombre}`}
                                        onClick={() => retirarWidgetDePanel(perfilSeleccionado, w.clave, panel.id)}
                                        className="btn-responsive-accion"
                                        style={{
                                          background: "var(--cf-fef2f2, #FEF2F2)",
                                          border: "1px solid var(--cb-fca5a5, #FCA5A5)",
                                          color: "var(--ct-dc2626, #DC2626)",
                                          borderRadius: "6px",
                                          padding: "5px 8px",
                                          cursor: "pointer",
                                          fontSize: "0.72rem",
                                          fontWeight: 800,
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "3px",
                                          flexShrink: 0
                                        }}
                                      >
                                        <Trash2 size={13} />
                                        <span className="btn-texto-responsive">Retirar</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      ) : (
                        <div
                          style={{
                            padding: "16px",
                            borderRadius: "10px",
                            background: "var(--panel-papel, #F7F6FA)",
                            border: "1px dashed var(--panel-linea, #E4E4E4)",
                            textAlign: "center",
                            fontSize: "0.8rem",
                            color: "var(--panel-gris, #737373)"
                          }}
                        >
                          {filtroBusquedaWidgets
                            ? `No se encontraron widgets que coincidan con "${filtroBusquedaWidgets}" en este panel.`
                            : `No hay widgets asignados a este panel para ${perfilActualObj?.nombre}. Haz clic en el botón + Agregar Widget para vincular uno.`}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* SECCIÓN 3: BLOQUE DESTACADO DE WIDGETS DISPONIBLES SIN ASIGNAR */}
          {(() => {
            const todasLasClavesAsignadas = new Set(
              Object.values(perfilActualObj?.widgetsAsignadosPorPanel || {}).flat()
            );
            const widgetsDisponiblesSinAsignar = inventarioWidgets.filter(
              w => !todasLasClavesAsignadas.has(w.clave)
            );

            // Ordenamiento dinámico
            const widgetsOrdenados = [...widgetsDisponiblesSinAsignar].sort((a, b) => {
              if (criterioOrden === "fecha") {
                const dateA = a.creadoEn ? new Date(a.creadoEn).getTime() : 0;
                const dateB = b.creadoEn ? new Date(b.creadoEn).getTime() : 0;
                return dateB - dateA; // Más nuevos primero
              }
              if (criterioOrden === "nombre") {
                return a.nombre.localeCompare(b.nombre);
              }
              if (criterioOrden === "directorio") {
                const pathA = a.rutaFisica || "";
                const pathB = b.rutaFisica || "";
                return pathA.localeCompare(pathB);
              }
              return 0;
            });

            const esCreadoHoy = (fechaStr?: string) => {
              if (!fechaStr) return false;
              try {
                const hoy = new Date().toISOString().split("T")[0]; // "2026-08-13"
                const creado = new Date(fechaStr).toISOString().split("T")[0];
                return hoy === creado;
              } catch {
                return false;
              }
            };

            return (
              <div
                style={{
                  marginTop: "24px",
                  background: "var(--cf-f7f6fa, #F7F6FA)",
                  borderRadius: "14px",
                  border: "1.5px dashed var(--cb-e4e4e4, #E4E4E4)",
                  padding: "18px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
                  <div>
                    <h4 style={{ fontSize: "0.95rem", fontWeight: 800, margin: "0 0 2px 0", color: "var(--ct-111111, #111111)", display: "flex", alignItems: "center", gap: "8px" }}>
                      <Package size={18} color="#5000BA" /> Widgets Disponibles Sin Asignar
                    </h4>
                    <p style={{ fontSize: "0.78rem", color: "var(--ct-737373, #737373)", margin: 0 }}>
                      Widgets del inventario que no están vinculados a ningún panel para el perfil <strong>{perfilActualObj?.nombre}</strong>.
                    </p>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--ct-737373, #737373)", fontWeight: 600 }}>Ordenar por:</span>
                      <SelectConBuscador
                        value={criterioOrden}
                        onChange={(e) => setCriterioOrden(e.target.value as any)}
                        style={{
                          fontSize: "0.75rem",
                          padding: "4px 8px",
                          borderRadius: "6px",
                          border: "1px solid var(--cb-d1d5db, #D1D5DB)",
                          background: "var(--cf-ffffff, #FFF)",
                          outline: "none",
                          fontWeight: 600,
                          color: "var(--ct-374151, #374151)",
                          cursor: "pointer"
                        }}
                      >
                        <option value="fecha">Fecha de Registro</option>
                        <option value="nombre">Nombre</option>
                        <option value="directorio">Directorio Real</option>
                      </SelectConBuscador>
                    </div>
                    <button
                      type="button"
                      onClick={sincronizarCatalogoMaestro}
                      title="Sincronizar inventario con el catálogo maestro de código"
                      style={{
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        background: "var(--cf-ffffff, #ffffff)",
                        color: "var(--ct-5000ba, #5000BA)",
                        border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                        borderRadius: "6px",
                        padding: "4px 8px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px"
                      }}
                    >
                      <RotateCcw size={12} /> Sincronizar
                    </button>

                    <button
                      type="button"
                      onClick={() => restaurarConfiguracionOptimaPerfil(perfilSeleccionado)}
                      disabled={isAsignando}
                      title={`Restaura exactamente la configuración canónica autorizada para ${perfilActualObj?.nombre}`}
                      style={{
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        background: "var(--cf-ffffff, #ffffff)",
                        color: "var(--ct-05876e, #05876E)",
                        border: "1px solid var(--cb-a7f3d0, #A7F3D0)",
                        borderRadius: "6px",
                        padding: "4px 8px",
                        cursor: isAsignando ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        opacity: isAsignando ? 0.6 : 1
                      }}
                    >
                      {isAsignando ? <Loader2 size={12} style={{ animation: "spin 1s linear infinite" }} /> : <RotateCcw size={12} />}
                      Restaurar Perfil Óptimo
                    </button>

                    {widgetsDisponiblesSinAsignar.length > 0 && (
                      <button
                        type="button"
                        onClick={() => autoAsignarWidgetsPorFuncionalidad(perfilSeleccionado)}
                        disabled={isAsignando}
                        title="Asigna únicamente los módulos que corresponden funcionalmente a este rol según su especificación"
                        style={{
                          fontSize: "0.74rem",
                          fontWeight: 800,
                          background: "linear-gradient(135deg, #5000BA, #7C3AED)",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "6px",
                          padding: "5px 12px",
                          cursor: isAsignando ? "not-allowed" : "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                          boxShadow: "0 2px 6px rgba(80,0,186,0.25)",
                          opacity: isAsignando ? 0.7 : 1,
                          transition: "all 0.15s ease"
                        }}
                      >
                        {isAsignando ? <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> : <Zap size={13} />}
                        {isAsignando ? "Asignando..." : `Auto-Asignar según Rol (${widgetsDisponiblesSinAsignar.length})`}
                      </button>
                    )}

                    <span style={{ fontSize: "0.78rem", fontWeight: 800, background: "var(--cf-f3e8ff, #F3E8FF)", color: "var(--ct-5000ba, #5000BA)", padding: "4px 12px", borderRadius: "999px" }}>
                      {widgetsDisponiblesSinAsignar.length} Disponibles
                    </span>
                  </div>
                </div>

                {widgetsOrdenados.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(265px, 100%), 1fr))", gap: "12px" }}>
                    {widgetsOrdenados.map(w => {
                      const esArrastrando = widgetArrastrado?.widgetClave === w.clave;
                      const nuevo = esCreadoHoy(w.creadoEn);

                      return (
                        <div
                          key={w.clave}
                          draggable={true}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", JSON.stringify({ widgetClave: w.clave, panelOrigenId: "DISPONIBLES" }));
                            setWidgetArrastrado({ widgetClave: w.clave, panelOrigenId: "DISPONIBLES" });
                          }}
                          onDragEnd={() => {
                            setWidgetArrastrado(null);
                            setPanelOverId(null);
                          }}
                          style={{
                            background: "var(--cf-ffffff, #FFFFFF)",
                            borderRadius: "10px",
                            border: esArrastrando ? "2px dashed #5000BA" : "1px solid var(--cb-e4e4e4, #E4E4E4)",
                            padding: "12px 14px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                            cursor: "grab",
                            opacity: esArrastrando ? 0.45 : 1,
                            transform: esArrastrando ? "scale(0.98)" : "none",
                            transition: "all 0.15s ease",
                            position: "relative"
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "flex-start", gap: "6px" }}>
                            <span title="Arrastrar a cualquier panel para asignar" style={{ display: "inline-flex", cursor: "grab" }}>
                              <GripVertical size={16} color="#737373" style={{ marginTop: "2px", opacity: 0.6, flexShrink: 0 }} />
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                <strong style={{ fontSize: "0.85rem", color: "var(--ct-111111, #111111)" }}>{w.nombre}</strong>
                                {nuevo && (
                                  <span
                                    style={{
                                      fontSize: "0.58rem",
                                      fontWeight: 800,
                                      background: "linear-gradient(135deg, #10B981, #05876E)",
                                      color: "#FFF",
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      letterSpacing: "0.05em",
                                      boxShadow: "0 1px 3px rgba(16,185,129,0.25)"
                                    }}
                                  >
                                    NUEVO
                                  </span>
                                )}
                              </div>
                              <p style={{ fontSize: "0.75rem", color: "var(--ct-737373, #737373)", margin: "2px 0 6px 0", lineHeight: 1.3 }}>{w.descripcion}</p>
                              
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", fontSize: "0.68rem", marginTop: "6px" }}>
                                <code>{w.clave}</code>
                                <span style={{ color: "var(--ct-737373, #737373)" }}>• Cat: <strong>{w.categoria}</strong></span>
                                {w.creadoEn && (
                                  <span style={{ color: "var(--ct-737373, #737373)" }}>
                                    • Reg: <strong>{new Date(w.creadoEn).toLocaleDateString("es-EC", { timeZone: "UTC" })}</strong>
                                  </span>
                                )}
                              </div>

                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", fontSize: "0.68rem", marginTop: "4px" }}>
                                <span style={{ color: "var(--ct-737373, #737373)" }}>Dir:</span>
                                <code style={{ background: "rgba(0,0,0,0.05)", padding: "1px 5px", borderRadius: "4px", color: "#4B5563", wordBreak: "break-all" }}>
                                  {w.rutaFisica || `/plataforma/${w.clave}.tsx`}
                                </code>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: "6px", alignItems: "center", marginTop: "auto", paddingTop: "8px", borderTop: "1px solid var(--cb-e4e4e4, #E4E4E4)", flexWrap: "wrap" }}>
                            {(() => {
                              const panelSugerido = panelesSidebar.find(p => p.id === w.panelId) || panelesSidebar[0];
                              const etiquetaPanel = panelSugerido?.nombre?.split(" ")[0] || "Panel";
                              return (
                                <button
                                  type="button"
                                  onClick={() => autoAsignarWidgetsPorFuncionalidad(perfilSeleccionado, [w.clave])}
                                  title={`Asignar inmediatamente a su panel funcional: ${panelSugerido?.nombre || w.panelId}`}
                                  style={{
                                    padding: "6px 10px",
                                    borderRadius: "6px",
                                    border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                                    background: "var(--cf-f5f3ff, #F5F3FF)",
                                    color: "var(--ct-5000ba, #5000BA)",
                                    fontSize: "0.73rem",
                                    fontWeight: 800,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    whiteSpace: "nowrap"
                                  }}
                                >
                                  <Zap size={12} /> {etiquetaPanel}
                                </button>
                              );
                            })()}

                            <SelectConBuscador
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  agregarWidgetAPanel(perfilSeleccionado, w.clave, e.target.value);
                                  e.target.value = "";
                                }
                              }}
                              style={{
                                flex: 1,
                                minWidth: "130px",
                                padding: "6px 8px",
                                borderRadius: "6px",
                                border: "1px solid var(--cb-e4e4e4, #E4E4E4)",
                                fontSize: "0.75rem",
                                fontWeight: 700,
                                cursor: "pointer",
                                background: "var(--cf-ffffff, #FFFFFF)"
                              }}
                            >
                              <option value="" disabled>+ Asignar a Panel...</option>
                              {panelesSidebar.map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.nombre}
                                </option>
                              ))}
                            </SelectConBuscador>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ textAlign: "center", padding: "14px", fontSize: "0.8rem", color: "var(--ct-05876e, #05876E)", fontWeight: 700 }}>
                    ¡Excelente! Todos los widgets del inventario están asignados a algún panel de navegación para este perfil.
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* MODAL DE SELECCIÓN CORREGIDO 100%: EVALÚA ASIGNACIÓN ESPECÍFICA POR PANEL */}
      {panelAgregarWidget && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: "20px" }}>
          <div style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "18px", padding: "24px", maxWidth: "650px", width: "100%", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid var(--panel-linea, #E4E4E4)", paddingBottom: "12px" }}>
              <div>
                <h3 style={{ fontSize: "1.08rem", fontWeight: 800, margin: 0, color: temaPerfilActivo.colorPrimario, display: "flex", alignItems: "center", gap: "8px" }}>
                  <Plus size={20} /> Vincular Widget a: {panelAgregarWidget.nombre}
                </h3>
                <span style={{ fontSize: "0.78rem", color: "var(--panel-gris, #737373)" }}>
                  Perfil Activo: <strong>{perfilActualObj?.nombre}</strong> (Nivel {perfilActualObj?.nivel})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPanelAgregarWidget(null)}
                style={{ background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--panel-linea, #E4E4E4)", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={16} />
              </button>
            </div>

            {/* BUSCADOR DENTRO DEL MODAL */}
            <div style={{ position: "relative", marginBottom: "16px" }}>
              <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--panel-gris, #737373)" }} />
              <input
                type="text"
                placeholder="Buscar widget disponible por nombre o categoría..."
                value={busquedaWidgetAgregar}
                onChange={e => setBusquedaWidgetAgregar(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px 9px 36px",
                  borderRadius: "8px",
                  border: "1px solid var(--panel-linea, #E4E4E4)",
                  fontSize: "0.85rem"
                }}
              />
            </div>

            {/* LISTA DE WIDGETS DISPONIBLES (EVALÚA ÚNICAMENTE ESTE PANEL ESPECÍFICO) */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "380px", overflowY: "auto" }}>
              {inventarioWidgets
                .filter(w => w.nombre.toLowerCase().includes(busquedaWidgetAgregar.toLowerCase()) || w.categoria.toLowerCase().includes(busquedaWidgetAgregar.toLowerCase()))
                .map(w => {
                  // CORRECCIÓN CENTRAL: Evalúa si el widget YA está en la lista de asignados DE ESTE PANEL ESPECÍFICO
                  const asignadosPanelActual = perfilActualObj?.widgetsAsignadosPorPanel[panelAgregarWidget.id] || [];
                  const yaAsignadoEnEstePanel = asignadosPanelActual.includes(w.clave);

                  return (
                    <div
                      key={w.clave}
                      style={{
                        padding: "12px 16px",
                        borderRadius: "10px",
                        border: yaAsignadoEnEstePanel ? "1px solid var(--cb-a7f3d0, #A7F3D0)" : "1px solid var(--panel-linea, #E4E4E4)",
                        background: yaAsignadoEnEstePanel ? "var(--cf-ecfdf5, #ECFDF5)" : "var(--cf-ffffff, #ffffff)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px"
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "0.88rem", color: yaAsignadoEnEstePanel ? "var(--ct-065f46, #065F46)" : "var(--ct-111111, #111111)" }}>
                          {w.nombre}
                        </div>
                        <div style={{ fontSize: "0.74rem", color: "var(--panel-gris, #737373)", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
                          <code>{w.clave}</code> • Categoría: <strong>{w.categoria}</strong> • <code style={{ fontSize: "0.68rem", background: "rgba(0,0,0,0.05)", padding: "1px 5px", borderRadius: "4px" }}>{w.rutaFisica || `/plataforma/${w.clave}.tsx`}</code>
                        </div>
                      </div>

                      {yaAsignadoEnEstePanel ? (
                        <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--ct-05876e, #05876E)", display: "flex", alignItems: "center", gap: "4px", background: "var(--cf-ffffff, #ffffff)", padding: "4px 10px", borderRadius: "6px", border: "1px solid var(--cb-a7f3d0, #A7F3D0)" }}>
                          <Check size={14} /> Ya Asignado
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            agregarWidgetAPanel(perfilSeleccionado, w.clave, panelAgregarWidget.id);
                            setPanelAgregarWidget(null);
                          }}
                          style={{
                            background: temaPerfilActivo.colorPrimario,
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "6px",
                            padding: "6px 12px",
                            fontSize: "0.78rem",
                            fontWeight: 800,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "4px"
                          }}
                        >
                          <Plus size={14} /> Asignar a {panelAgregarWidget.nombre.split(" ")[0]}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>

            <div style={{ marginTop: "20px", display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setPanelAgregarWidget(null)}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid var(--panel-linea, #E4E4E4)", background: "var(--cf-ffffff, #fff)", fontWeight: 700, cursor: "pointer", fontSize: "0.82rem" }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: PASO 1 - MATRIZ PERFIL -> PANELES DEL SIDEBAR */}
      {tabActiva === "matriz_paneles" && (
        <div>
          <div style={{ background: "var(--panel-linea-suave, #FAFAF9)", padding: "14px 18px", borderRadius: "10px", border: "1px solid var(--panel-linea, #E4E4E4)", marginBottom: "20px", fontSize: "0.82rem", color: "var(--panel-gris, #737373)" }}>
            <span style={{ fontWeight: 800, color: "var(--ct-111111, var(--negro, #111111))" }}>Paso 1: Configurar Opciones del Menú Lateral (Sidebar) por Perfil</span>
            <br />
            Marca qué <strong>Paneles / Opciones</strong> aparecerán visibles en el Sidebar izquierdo para cada perfil de usuario.
          </div>

          <div style={{ overflowX: "auto", border: "1px solid var(--panel-linea, #E4E4E4)", borderRadius: "12px" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
              <thead>
                <tr style={{ background: "var(--panel-papel, #F7F6FA)", borderBottom: "1px solid var(--panel-linea, #E4E4E4)" }}>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontWeight: 800 }}>Perfil / Rol</th>
                  {panelesSidebar.map(p => (
                    <th key={p.id} style={{ textAlign: "center", padding: "12px 8px", fontWeight: 800, minWidth: "120px" }} title={`${p.nombre} (${p.ruta})`}>
                      <div style={{ fontSize: "0.78rem" }}>{p.nombre.split(" ")[0]}</div>
                      <a href={p.ruta} target="_blank" rel="noopener noreferrer" style={{ fontSize: "0.65rem", color: "var(--ct-5000ba, var(--violeta, #5000BA))", textDecoration: "none", fontWeight: 700 }}>
                        {p.ruta} ↗
                      </a>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {perfiles.map(p => {
                  const t = TEMAS_PERFIL[p.clave] || TEMA_POR_DEFECTO;
                  return (
                    <tr key={p.clave} style={{ borderBottom: "1px solid var(--panel-linea, #E4E4E4)" }}>
                      <td style={{ padding: "14px 16px", fontWeight: 700 }}>
                        <span style={{ color: t.colorTexto, fontWeight: 800 }}>{p.nombre}</span>
                        <div style={{ fontSize: "0.7rem", color: "var(--panel-gris, #737373)" }}>Nivel {p.nivel}</div>
                      </td>
                      {panelesSidebar.map(panel => {
                        const asignado = p.panelesAsignados.includes(panel.id);
                        return (
                          <td key={panel.id} style={{ textAlign: "center", padding: "10px" }}>
                            <input
                              type="checkbox"
                              checked={asignado}
                              onChange={() => togglePanelPerfil(p.clave, panel.id)}
                              style={{ width: "18px", height: "18px", cursor: "pointer", accentColor: t.colorPrimario }}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INVENTARIO COMPLETO DE WIDGETS CON PREVISUALIZACIÓN EN VIVO DE INTERFAZ REAL */}
      {tabActiva === "inventario_widgets" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h4 style={{ fontSize: "0.95rem", fontWeight: 800, margin: "0 0 4px 0" }}>Inventario Completo de Widgets ({inventarioWidgets.length})</h4>
              <p style={{ fontSize: "0.82rem", color: "var(--panel-gris, #737373)", margin: 0 }}>
                Componentes independientes y desacoplados reutilizables libremente en cualquier panel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMostrarModalWidget(true)}
              style={{
                background: "var(--violeta, #5000BA)",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "10px 18px",
                fontSize: "0.85rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}
            >
              <Plus size={16} /> Registrar Nuevo Widget
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(275px, 100%), 1fr))", gap: "16px" }}>
            {inventarioWidgets.map(w => (
              <div key={w.clave} style={{ border: "1px solid var(--panel-linea, #E4E4E4)", borderRadius: "12px", padding: "16px", background: "var(--cf-ffffff, #ffffff)", display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                  <div>
                    <span style={{ fontWeight: 800, fontSize: "0.95rem", display: "block" }}>{w.nombre}</span>
                    <code style={{ fontSize: "0.72rem", color: "var(--panel-gris, #737373)" }}>{w.clave}</code>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "4px" }}>
                    <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "var(--panel-linea-suave, #FAFAF9)", padding: "2px 8px", borderRadius: "999px", border: "1px solid var(--panel-linea, #E4E4E4)" }}>
                      {w.categoria}
                    </span>
                    {w.creadoEn && (
                      <span style={{ fontSize: "0.66rem", fontWeight: 800, color: "var(--ct-047857, #047857)", background: "var(--cf-ecfdf5, #ECFDF5)", padding: "2px 7px", borderRadius: "6px", border: "1px solid var(--cb-a7f3d0, #A7F3D0)", display: "inline-flex", alignItems: "center", gap: "3px" }}>
                        📅 Reg: {w.creadoEn}
                      </span>
                    )}
                  </div>
                </div>

                <p style={{ fontSize: "0.8rem", color: "var(--panel-gris, #737373)", margin: "0 0 12px 0", lineHeight: 1.4, flex: 1 }}>
                  {w.descripcion}
                </p>

                {/* BOTÓN PREVISUALIZAR EN VIVO (MODAL FLOTANTE) */}
                <button
                  type="button"
                  onClick={() => setWidgetPrevisualizar(w)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    width: "100%",
                    padding: "9px 12px",
                    background: "var(--violeta, #5000BA)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "8px",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "all 0.15s ease"
                  }}
                >
                  <Eye size={16} /> Pre-visualizar Widget Real
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: CATÁLOGO DE PERFILES */}
      {tabActiva === "perfiles" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
            <div style={{ position: "relative", minWidth: "min(220px, 100%)", flex: 1 }}>
              <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--panel-gris, #737373)" }} />
              <input
                type="text"
                placeholder="Buscar perfil..."
                value={filtroTexto}
                onChange={e => setFiltroTexto(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px 9px 36px",
                  borderRadius: "8px",
                  border: "1px solid var(--panel-linea, #E4E4E4)",
                  fontSize: "0.85rem",
                  background: "var(--cf-ffffff, #ffffff)"
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setMostrarModalPerfil(true)}
              style={{
                background: "var(--violeta, #5000BA)",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "10px 18px",
                fontSize: "0.85rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}
            >
              <Plus size={16} /> Crear Nuevo Perfil
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {perfilesFiltrados.map(p => {
              const desplegado = perfilDetalle === p.clave;
              const t = TEMAS_PERFIL[p.clave] || TEMA_POR_DEFECTO;

              return (
                <div
                  key={p.clave}
                  style={{
                    border: `1px solid ${t.colorBorde}44`,
                    borderRadius: "12px",
                    background: "var(--cf-ffffff, #ffffff)",
                    overflow: "hidden"
                  }}
                >
                  <div
                    onClick={() => setPerfilDetalle(desplegado ? null : p.clave)}
                    style={{
                      padding: "16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      cursor: "pointer",
                      background: desplegado ? t.colorFondoSuave : "var(--cf-ffffff, #ffffff)",
                      gap: "12px",
                      flexWrap: "wrap"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
                      <div
                        style={{
                          width: "38px",
                          height: "38px",
                          borderRadius: "10px",
                          background: t.badgeBg,
                          color: t.badgeTexto,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: `1px solid ${t.colorBorde}33`,
                          flexShrink: 0
                        }}
                      >
                        {p.esSuperAdmin ? <ShieldCheck size={20} /> : <Users size={20} />}
                      </div>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 800, fontSize: "0.95rem", color: t.colorTexto }}>{p.nombre}</span>
                          <span style={{ fontSize: "0.68rem", fontWeight: 800, padding: "2px 8px", borderRadius: "999px", background: t.badgeBg, color: t.badgeTexto }}>
                            Nivel {p.nivel}
                          </span>
                          <span style={{ fontSize: "0.68rem", padding: "2px 8px", borderRadius: "999px", border: "1px solid var(--panel-linea, #E4E4E4)", color: "var(--panel-gris, #737373)" }}>
                            {p.clave}
                          </span>
                        </div>
                        <span style={{ fontSize: "0.78rem", color: "var(--panel-gris, #737373)", marginTop: "2px", display: "block" }}>
                          {p.descripcion}
                        </span>
                      </div>
                    </div>
                    {desplegado ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </div>

                  {desplegado && (
                    <div style={{ padding: "16px 20px", borderTop: "1px solid var(--panel-linea, #E4E4E4)", background: "var(--cf-ffffff, #ffffff)" }}>
                      <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "var(--panel-gris, #737373)", textTransform: "uppercase", marginBottom: "8px" }}>
                        Paneles y Widgets Configurados:
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
                        {Object.entries(p.widgetsAsignadosPorPanel).flatMap(([panId, list]) => list.map(w => `${panId}:${w}`)).map(wKey => (
                          <span key={wKey} style={{ fontSize: "0.75rem", fontWeight: 700, background: t.colorFondoSuave, color: t.colorTexto, border: `1px solid ${t.colorBorde}33`, padding: "4px 10px", borderRadius: "6px" }}>
                            <Check size={12} style={{ marginRight: 4, color: t.colorPrimario }} /> {wKey}
                          </span>
                        ))}
                      </div>

                      {/* Pie con Estado del Perfil y Botón Eliminar para Perfiles Personalizados */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--cb-f3f4f6, #F3F4F6)", paddingTop: "12px", flexWrap: "wrap", gap: "8px" }}>
                        <span style={{ fontSize: "0.74rem", color: "var(--ct-6b7280, #6B7280)", fontWeight: 600 }}>
                          {["CLIENTE", "OPERADOR", "ABOGADO", "ADMINISTRADOR", "SUPERADMIN"].includes(p.clave.toUpperCase())
                            ? "Perfil base nativo del sistema (Protegido)."
                            : "Perfil personalizado configurable."}
                        </span>

                        {!["CLIENTE", "OPERADOR", "ABOGADO", "ADMINISTRADOR", "SUPERADMIN"].includes(p.clave.toUpperCase()) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEliminarPerfil(p.clave);
                            }}
                            className="btn-responsive-accion"
                            style={{
                              background: "var(--cf-fef2f2, #FEF2F2)",
                              border: "1px solid var(--cb-fca5a5, #FCA5A5)",
                              color: "var(--ct-dc2626, #DC2626)",
                              borderRadius: "8px",
                              padding: "6px 12px",
                              fontSize: "0.75rem",
                              fontWeight: 800,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px"
                            }}
                            title={`Eliminar perfil personalizado ${p.nombre}`}
                            aria-label={`Eliminar perfil personalizado ${p.nombre}`}
                          >
                            <Trash2 size={13} />
                            <span className="btn-texto-responsive">Eliminar Perfil</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: REPORTE INTEGRAL DE GOBERNANZA (PERFILES, PANELES, WIDGETS Y USUARIOS ASIGNADOS) */}
      {tabActiva === "reporte_gobernanza" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* CABECERA HERO DEL REPORTE */}
          <div
            style={{
              background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)",
              borderRadius: "16px",
              padding: "24px",
              color: "#ffffff",
              boxShadow: "0 10px 30px rgba(30, 27, 75, 0.25)"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
              <div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(255,255,255,0.15)", padding: "4px 12px", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#c7d2fe", marginBottom: "8px" }}>
                  <ShieldCheck size={14} /> GOBERNANZA TRANSVERSAL ({negocio.toUpperCase()})
                </div>
                <h2 style={{ fontSize: "1.3rem", fontWeight: 900, margin: "0 0 6px 0", color: "#ffffff" }}>
                  Reporte de Perfiles, Paneles, Widgets y Usuarios Asignados
                </h2>
                <p style={{ fontSize: "0.85rem", color: "#c7d2fe", margin: 0, maxWidth: "680px", lineHeight: 1.5 }}>
                  Consolidado integral de la matriz de seguridad, jerarquías de perfiles (1-100), rutas de paneles, módulos widget activos y lista de usuarios con membresía vinculada.
                </p>
              </div>

              {/* BOTONES DE ACCIÓN: COPIAR, EXPORTAR CSV, IMPRIMIR */}
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={copiarReporteMarkdown}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "rgba(255,255,255,0.12)",
                    border: "1px solid var(--cb-ffffff-a250, rgba(255,255,255,0.25))",
                    color: "#ffffff",
                    padding: "9px 16px",
                    borderRadius: "10px",
                    fontSize: "0.82rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    transition: "all 0.2s ease"
                  }}
                  title="Copiar reporte en formato Markdown al portapapeles"
                >
                  <Copy size={16} /> Copiar Reporte
                </button>

                <button
                  type="button"
                  onClick={exportarReporteCSV}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#05876E",
                    border: "none",
                    color: "#ffffff",
                    padding: "9px 16px",
                    borderRadius: "10px",
                    fontSize: "0.82rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: "0 4px 12px rgba(5,135,110,0.3)"
                  }}
                  title="Descargar matriz en formato CSV / Excel"
                >
                  <Download size={16} /> Exportar CSV
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#5000BA",
                    border: "none",
                    color: "#ffffff",
                    padding: "9px 16px",
                    borderRadius: "10px",
                    fontSize: "0.82rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: "0 4px 12px rgba(80,0,186,0.3)"
                  }}
                  title="Imprimir o guardar como PDF"
                >
                  <Printer size={16} /> Imprimir / PDF
                </button>
              </div>
            </div>

            {/* FILTROS Y BÚSQUEDA DEL REPORTE */}
            <div style={{ display: "flex", gap: "12px", marginTop: "20px", flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: "240px", position: "relative" }}>
                <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--ct-94a3b8, #94a3b8)" }} />
                <input
                  type="text"
                  placeholder="Buscar en el reporte por perfil, panel, widget o usuario..."
                  value={busquedaReporte}
                  onChange={e => setBusquedaReporte(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 12px 9px 36px",
                    borderRadius: "10px",
                    border: "1px solid var(--cb-ffffff-a200, rgba(255,255,255,0.2))",
                    background: "rgba(255,255,255,0.08)",
                    color: "#ffffff",
                    fontSize: "0.85rem",
                    outline: "none"
                  }}
                />
              </div>

              <div style={{ minWidth: "220px" }}>
                <SelectConBuscador
                  value={filtroPerfilReporte}
                  onChange={e => setFiltroPerfilReporte(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 14px",
                    borderRadius: "10px",
                    border: "1px solid var(--cb-ffffff-a200, rgba(255,255,255,0.2))",
                    background: "#312e81",
                    color: "#ffffff",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  <option value="TODOS">Todos los Perfiles ({perfiles.length})</option>
                  {perfiles.map(p => (
                    <option key={p.clave} value={p.clave}>
                      {p.nombre} (Nivel {p.nivel})
                    </option>
                  ))}
                </SelectConBuscador>
              </div>

              <button
                type="button"
                onClick={cargarUsuariosParaReporte}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid var(--cb-ffffff-a200, rgba(255,255,255,0.2))",
                  color: "#ffffff",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                {cargandoUsuariosReporte ? "Cargando..." : "↻ Actualizar"}
              </button>
            </div>
          </div>

          {/* LISTADO DE TARJETAS DE REPORTE POR PERFIL */}
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            {perfiles
              .filter(p => {
                if (filtroPerfilReporte !== "TODOS" && p.clave !== filtroPerfilReporte) return false;
                if (!busquedaReporte.trim()) return true;
                const txt = busquedaReporte.toLowerCase();
                const coincidePerfil = p.nombre.toLowerCase().includes(txt) || p.clave.toLowerCase().includes(txt);
                const coincideWidget = Object.values(p.widgetsAsignadosPorPanel).flat().some(w => w.toLowerCase().includes(txt));
                const coincideUsuario = usuariosReporte.some(u => {
                  const tieneP = p.clave === "SUPERADMIN" ? u.perfiles.includes("SUPERADMIN") : u.perfiles.map(x => x.toUpperCase()).includes(p.clave.toUpperCase());
                  return tieneP && ((u.usu_correo || "").toLowerCase().includes(txt) || (u.usu_nombres || "").toLowerCase().includes(txt) || (u.usu_apellidos || "").toLowerCase().includes(txt));
                });
                return coincidePerfil || coincideWidget || coincideUsuario;
              })
              .map(p => {
                const t = TEMAS_PERFIL[p.clave] || TEMA_POR_DEFECTO;
                const panelesDelPerfil = panelesSidebar.filter(pan => p.panelesAsignados.includes(pan.id));
                const usuariosDelPerfil = usuariosReporte.filter(u => {
                  if (p.clave === "SUPERADMIN") return u.perfiles.includes("SUPERADMIN");
                  return u.perfiles.map(x => x.toUpperCase()).includes(p.clave.toUpperCase());
                });

                const totalWidgets = Object.values(p.widgetsAsignadosPorPanel).reduce((acc, list) => acc + list.length, 0);

                return (
                  <div
                    key={p.clave}
                    style={{
                      border: `2px solid ${t.colorBorde}44`,
                      borderRadius: "16px",
                      background: "var(--cf-ffffff, #ffffff)",
                      boxShadow: "0 4px 16px rgba(0,0,0,0.04)",
                      overflow: "hidden"
                    }}
                  >
                    {/* CABECERA DE PERFIL */}
                    <div
                      style={{
                        padding: "18px 24px",
                        background: t.colorFondoSuave,
                        borderBottom: `1.5px solid ${t.colorBorde}33`,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "12px"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                        <div
                          style={{
                            width: "44px",
                            height: "44px",
                            borderRadius: "12px",
                            background: t.badgeBg,
                            color: t.badgeTexto,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            border: `1.5px solid ${t.colorBorde}44`
                          }}
                        >
                          {p.esSuperAdmin ? <ShieldCheck size={24} /> : <Users size={24} />}
                        </div>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            <h3 style={{ fontSize: "1.15rem", fontWeight: 900, color: t.colorTexto, margin: 0 }}>
                              {p.nombre}
                            </h3>
                            <span style={{ fontSize: "0.72rem", fontWeight: 800, padding: "3px 10px", borderRadius: "999px", background: t.badgeBg, color: t.badgeTexto, border: `1px solid ${t.colorBorde}33` }}>
                              Nivel {p.nivel} (Jerarquía 1-100)
                            </span>
                            <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "3px 10px", borderRadius: "999px", background: "var(--cf-ffffff, #ffffff)", color: "var(--ct-555555, #555)", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                              {p.clave}
                            </span>
                            <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "3px 10px", borderRadius: "999px", background: "var(--cf-ffffff, #ffffff)", color: "var(--ct-555555, #555)", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                              Ámbito: {p.ambito}
                            </span>
                          </div>
                          <p style={{ fontSize: "0.82rem", color: t.colorTexto, margin: "4px 0 0 0", opacity: 0.85 }}>
                            {p.descripcion || "Perfil configurado para el sistema."}
                          </p>
                        </div>
                      </div>

                      {/* BADGES METRICAS */}
                      <div style={{ display: "flex", gap: "10px" }}>
                        <div style={{ textAlign: "center", padding: "6px 14px", background: "var(--cf-ffffff, #ffffff)", borderRadius: "10px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                          <span style={{ fontSize: "1.1rem", fontWeight: 900, color: t.colorPrimario, display: "block", lineHeight: 1 }}>{panelesDelPerfil.length}</span>
                          <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--ct-737373, #737373)", textTransform: "uppercase" }}>Paneles</span>
                        </div>
                        <div style={{ textAlign: "center", padding: "6px 14px", background: "var(--cf-ffffff, #ffffff)", borderRadius: "10px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                          <span style={{ fontSize: "1.1rem", fontWeight: 900, color: t.colorPrimario, display: "block", lineHeight: 1 }}>{totalWidgets}</span>
                          <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--ct-737373, #737373)", textTransform: "uppercase" }}>Widgets</span>
                        </div>
                        <div style={{ textAlign: "center", padding: "6px 14px", background: "var(--cf-ffffff, #ffffff)", borderRadius: "10px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                          <span style={{ fontSize: "1.1rem", fontWeight: 900, color: "var(--ct-05876e, #05876E)", display: "block", lineHeight: 1 }}>{usuariosDelPerfil.length}</span>
                          <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--ct-737373, #737373)", textTransform: "uppercase" }}>Usuarios</span>
                        </div>
                      </div>
                    </div>

                    {/* CUERPO DEL REPORTE: PANELES / WIDGETS Y USUARIOS */}
                    <div style={{ padding: "clamp(14px, 3vw, 20px) clamp(14px, 3.5vw, 24px)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(270px, 100%), 1fr))", gap: "20px" }}>
                      {/* COLUMNA 1: PANELES & WIDGETS ASIGNADOS */}
                      <div style={{ background: "var(--cf-fbfbfe, #FBFBFE)", padding: "18px", borderRadius: "12px", border: "1px solid var(--cb-eae8f2, #EAE8F2)" }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--ct-1e1b4b, #1e1b4b)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
                          <Layers size={16} color={t.colorPrimario} /> Paneles del Menú & Módulos Asignados ({panelesDelPerfil.length})
                        </div>

                        {panelesDelPerfil.length === 0 ? (
                          <p style={{ fontSize: "0.82rem", color: "var(--ct-888888, #888)", fontStyle: "italic", margin: 0 }}>
                            Este perfil no tiene paneles de navegación asignados actualmente.
                          </p>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                            {panelesDelPerfil.map(pan => {
                              const widgetsDeEstePanel = (p.widgetsAsignadosPorPanel[pan.id] || []).map(wClave => {
                                return inventarioWidgets.find(w => w.clave === wClave) || {
                                  clave: wClave,
                                  nombre: wClave,
                                  categoria: "General",
                                  descripcion: "",
                                  ruta: pan.ruta
                                };
                              });

                              return (
                                <div key={pan.id} style={{ background: "var(--cf-ffffff, #ffffff)", padding: "12px", borderRadius: "10px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                      <IconoPanelDinamico nombreIcono={pan.icono} color={t.colorPrimario} size={16} />
                                      <strong style={{ fontSize: "0.88rem", color: "var(--ct-111111, #111)" }}>{pan.nombre}</strong>
                                      <code style={{ fontSize: "0.72rem", color: "var(--ct-666666, #666)", background: "var(--cf-f1f1f1, #f1f1f1)", padding: "1px 6px", borderRadius: "4px" }}>{pan.ruta}</code>
                                    </div>
                                    {pan.requiereMfa && (
                                      <span style={{ fontSize: "0.68rem", fontWeight: 800, color: "var(--ct-dc2626, #dc2626)", background: "var(--cf-fef2f2, #fef2f2)", padding: "2px 8px", borderRadius: "999px", border: "1px solid var(--cb-fecaca, #fecaca)" }}>
                                        MFA TOTP
                                      </span>
                                    )}
                                  </div>

                                  {widgetsDeEstePanel.length === 0 ? (
                                    <span style={{ fontSize: "0.75rem", color: "var(--ct-999999, #999)", fontStyle: "italic" }}>
                                      (Sin widgets configurados en este panel)
                                    </span>
                                  ) : (
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                                      {widgetsDeEstePanel.map((w, idx) => (
                                        <span
                                          key={idx}
                                          style={{
                                            fontSize: "0.74rem",
                                            fontWeight: 700,
                                            padding: "4px 8px",
                                            borderRadius: "6px",
                                            background: t.colorFondoSuave,
                                            color: t.colorTexto,
                                            border: `1px solid ${t.colorBorde}33`,
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "4px"
                                          }}
                                          title={`Clave: ${w.clave} | Categoría: ${w.categoria}`}
                                        >
                                          <Check size={12} color={t.colorPrimario} /> {w.nombre}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* COLUMNA 2: USUARIOS ASIGNADOS AL PERFIL */}
                      <div style={{ background: "var(--cf-fbfbfe, #FBFBFE)", padding: "18px", borderRadius: "12px", border: "1px solid var(--cb-eae8f2, #EAE8F2)" }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--ct-1e1b4b, #1e1b4b)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
                          <Users size={16} color="#05876E" /> Usuarios con este Perfil ({usuariosDelPerfil.length})
                        </div>

                        {usuariosDelPerfil.length === 0 ? (
                          <div style={{ padding: "24px", textAlign: "center", background: "var(--cf-ffffff, #ffffff)", borderRadius: "10px", border: "1px dashed var(--cb-d1d5db, #D1D5DB)" }}>
                            <UserCheck size={28} color="#9CA3AF" style={{ margin: "0 auto 8px" }} />
                            <p style={{ fontSize: "0.82rem", color: "var(--ct-6b7280, #6B7280)", margin: 0, fontWeight: 600 }}>
                              No hay usuarios registrados que tengan asignado este perfil actualmente.
                            </p>
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "380px", overflowY: "auto", paddingRight: "4px" }}>
                            {usuariosDelPerfil.map((u, idx) => {
                              const nombreCompleto = [u.usu_nombres, u.usu_apellidos].filter(Boolean).join(" ") || "Usuario Registrado";
                              const iniciales = (u.usu_nombres?.[0] || u.usu_correo?.[0] || "U").toUpperCase();

                              return (
                                <div
                                  key={u.usu_id || idx}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    padding: "10px 12px",
                                    background: "var(--cf-ffffff, #ffffff)",
                                    borderRadius: "8px",
                                    border: "1px solid var(--cb-e4e4e4, #E4E4E4)",
                                    gap: "10px"
                                  }}
                                >
                                  <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                                    <div
                                      style={{
                                        width: "32px",
                                        height: "32px",
                                        borderRadius: "50%",
                                        background: t.badgeBg,
                                        color: t.badgeTexto,
                                        fontWeight: 800,
                                        fontSize: "0.82rem",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0
                                      }}
                                    >
                                      {iniciales}
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                      <strong style={{ fontSize: "0.84rem", color: "var(--ct-111111, #111)", display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {nombreCompleto}
                                      </strong>
                                      <span style={{ fontSize: "0.74rem", color: "var(--ct-737373, #737373)", display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {u.usu_correo}
                                      </span>
                                    </div>
                                  </div>

                                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                                    <span style={{ fontSize: "0.68rem", fontWeight: 800, padding: "2px 8px", borderRadius: "999px", background: "var(--cf-ecfdf5, #ECFDF5)", color: "var(--ct-059669, #059669)", border: "1px solid var(--cb-a7f3d0, #A7F3D0)" }}>
                                      {u.mem_estado || "ACTIVO"}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* MODAL DE PREVISUALIZACIÓN FLOTANTE EN VIVO CON RENDERIZADO INTERACTIVO DEL WIDGET REAL */}
      {widgetPrevisualizar && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: "20px" }}>
          <div style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "18px", padding: "24px", maxWidth: "720px", width: "100%", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 20px 50px rgba(0,0,0,0.35)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", borderBottom: "1px solid var(--panel-linea, #E4E4E4)", paddingBottom: "14px" }}>
              <div>
                <h3 style={{ fontSize: "1.1rem", fontWeight: 800, margin: 0, color: "var(--ct-5000ba, var(--violeta, #5000BA))", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Sparkles size={20} color="var(--violeta, #5000BA)" /> Vista Previa del Widget Real: {widgetPrevisualizar.nombre}
                </h3>
                <span style={{ fontSize: "0.78rem", color: "var(--panel-gris, #737373)", marginTop: "2px", display: "block" }}>
                  Clave: <code>{widgetPrevisualizar.clave}</code> | Categoría: {widgetPrevisualizar.categoria}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWidgetPrevisualizar(null)}
                style={{ background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--panel-linea, #E4E4E4)", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: "0.85rem", color: "var(--panel-gris, #737373)", marginBottom: "16px", lineHeight: 1.5 }}>
              {widgetPrevisualizar.descripcion}
            </p>

            {/* CONTENEDOR CON EL COMPONENTE REACT REAL INTERACTIVO */}
            <div style={{ border: "1px solid var(--panel-linea, #E4E4E4)", borderRadius: "14px", padding: "20px", background: "var(--panel-papel, #F7F6FA)", marginBottom: "20px" }}>
              <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "var(--ct-5000ba, var(--violeta, #5000BA))", marginBottom: "12px", textTransform: "uppercase", letterSpacing: "0.04em", display: "flex", alignItems: "center", gap: "6px" }}>
                <Eye size={16} /> Interfaz Interactiva Real del Componente
              </div>

              {/* RENDERIZADO DEL COMPONENTE DE SOFTWARE REAL */}
              <RenderizadorWidgetReal clave={widgetPrevisualizar.clave} negocio={negocio} />
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", flexWrap: "wrap" }}>
              <a
                href={widgetPrevisualizar.ruta}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "8px",
                  border: "1.5px solid var(--violeta, #5000BA)",
                  color: "var(--ct-5000ba, var(--violeta, #5000BA))",
                  fontWeight: 700,
                  textDecoration: "none",
                  fontSize: "0.82rem"
                }}
              >
                Abrir en Panel Contenedor ({widgetPrevisualizar.ruta}) <ExternalLink size={14} />
              </a>
              <button
                type="button"
                onClick={() => setWidgetPrevisualizar(null)}
                style={{
                  padding: "9px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--violeta, #5000BA)",
                  color: "#ffffff",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: "0.82rem"
                }}
              >
                Cerrar Vista Previa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR PERFIL */}
      {mostrarModalPerfil && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
          <form onSubmit={handleGuardarPerfil} style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "16px", padding: "24px", maxWidth: "500px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "16px" }}>+ Crear Nuevo Perfil</h3>
            
            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Clave del Perfil (ej: COORDINADOR):</label>
              <input
                type="text"
                required
                value={nuevoPerfil.clave}
                onChange={e => setNuevoPerfil({ ...nuevoPerfil, clave: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)" }}
              />
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Nombre del Perfil:</label>
              <input
                type="text"
                required
                value={nuevoPerfil.nombre}
                onChange={e => setNuevoPerfil({ ...nuevoPerfil, nombre: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)" }}
              />
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Nivel Jerárquico (1 - 100):</label>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={nuevoPerfil.nivel}
                onChange={e => setNuevoPerfil({ ...nuevoPerfil, nivel: Number(e.target.value) })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)" }}
              />
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Descripción:</label>
              <textarea
                value={nuevoPerfil.descripcion}
                onChange={e => setNuevoPerfil({ ...nuevoPerfil, descripcion: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)", minHeight: "60px" }}
              />
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setMostrarModalPerfil(false)} style={{ padding: "8px 16px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)", background: "var(--cf-ffffff, #fff)", cursor: "pointer" }}>Cancelar</button>
              <button type="submit" style={{ padding: "8px 16px", borderRadius: "6px", border: "none", background: "var(--violeta, #5000BA)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Guardar Perfil</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CREAR WIDGET CON SELECCIÓN DE PERFILES AUTORIZADOS */}
      {mostrarModalWidget && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
          <form onSubmit={handleGuardarWidget} style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "16px", padding: "24px", maxWidth: "520px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "16px" }}>+ Registrar Nuevo Widget</h3>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Clave (ej: reportes_avanzados):</label>
              <input
                type="text"
                required
                value={nuevoWidget.clave}
                onChange={e => setNuevoWidget({ ...nuevoWidget, clave: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)" }}
              />
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Nombre del Widget:</label>
              <input
                type="text"
                required
                value={nuevoWidget.nombre}
                onChange={e => setNuevoWidget({ ...nuevoWidget, nombre: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)" }}
              />
            </div>

            <div style={{ marginBottom: "12px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Panel Contenedor:</label>
              <SelectConBuscador
                value={nuevoWidget.panelId}
                onChange={e => setNuevoWidget({ ...nuevoWidget, panelId: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)" }}
              >
                {panelesSidebar.map(p => (
                  <option key={p.id} value={p.id}>{p.nombre} ({p.ruta})</option>
                ))}
              </SelectConBuscador>
            </div>

            {/* SELECTOR DE PERFILES AUTORIZADOS CON COLORES */}
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "6px", color: "var(--ct-5000ba, var(--violeta, #5000BA))" }}>
                Perfiles Autorizados para este Widget:
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {perfiles.map(p => {
                  const seleccionado = nuevoWidgetPerfiles.includes(p.clave);
                  const t = TEMAS_PERFIL[p.clave] || TEMA_POR_DEFECTO;

                  return (
                    <label
                      key={p.clave}
                      style={{
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        background: seleccionado ? t.colorFondoSuave : "var(--cf-ffffff, #ffffff)",
                        padding: "6px 10px",
                        borderRadius: "6px",
                        border: seleccionado ? `1.5px solid ${t.colorBorde}` : "1px solid var(--panel-linea, #E4E4E4)",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        cursor: "pointer",
                        color: seleccionado ? t.colorTexto : "var(--ct-111111, #111)"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={seleccionado}
                        onChange={() => togglePerfilNuevoWidget(p.clave)}
                        style={{ accentColor: t.colorPrimario }}
                      />
                      {p.nombre}
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Descripción:</label>
              <textarea
                value={nuevoWidget.descripcion}
                onChange={e => setNuevoWidget({ ...nuevoWidget, descripcion: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)", minHeight: "50px" }}
              />
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setMostrarModalWidget(false)} style={{ padding: "8px 16px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)", background: "var(--cf-ffffff, #fff)", cursor: "pointer" }}>Cancelar</button>
              <button type="submit" style={{ padding: "8px 16px", borderRadius: "6px", border: "none", background: "var(--violeta, #5000BA)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Guardar Widget & Permisos</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CREAR NUEVO PANEL CON CONFIGURACIÓN MFA (PLT-002) */}
      {mostrarModalPanel && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
          <form onSubmit={e => { e.preventDefault(); handleGuardarPanel(); }} style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "16px", padding: "24px", maxWidth: "480px", width: "100%", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
              <LayoutGrid size={20} color="var(--violeta, #5000BA)" /> + Crear Nuevo Panel Personalizado
            </h3>

            <div style={{ marginBottom: "14px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Nombre del Panel (ej: Gestión, Reportes, Operación):</label>
              <input
                type="text"
                required
                value={nuevoPanel.nombre}
                onChange={e => {
                  const val = e.target.value;
                  const slug = val.toLowerCase().trim().replace(/[^a-z0-9]/g, "_");
                  setNuevoPanel({
                    ...nuevoPanel,
                    nombre: val,
                    ruta: `/panel/${slug || "nuevo"}`
                  });
                }}
                style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--cb-d1d5db, #D1D5DB)", fontSize: "0.88rem", fontWeight: 700 }}
                placeholder="Ej. Gestión"
              />
            </div>

            {/* Ruta del Panel (Auto-generada) */}
            <div style={{ marginBottom: "16px", background: "var(--cf-f3f4f6, #F3F4F6)", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--cb-e5e7eb, #E5E7EB)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--ct-4b5563, #4B5563)", textTransform: "uppercase" }}>
                    Ruta de Navegación (Generada Automáticamente):
                  </span>
                  <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "var(--ct-5000ba, #5000BA)", fontFamily: "monospace", marginTop: "2px" }}>
                    {nuevoPanel.ruta || `/panel/${nuevoPanel.nombre.toLowerCase().trim().replace(/[^a-z0-9]/g, "_") || "nuevo"}`}
                  </div>
                </div>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-05876e, #05876E)", background: "var(--cf-d1fae5, #D1FAE5)", padding: "4px 8px", borderRadius: "6px" }}>
                  Automática
                </span>
              </div>
              <p style={{ fontSize: "0.74rem", color: "var(--ct-6b7280, #6B7280)", margin: "4px 0 0 0" }}>
                No necesitas escribir rutas técnicas. Los widgets vinculados a este panel se renderizarán automáticamente en esta dirección.
              </p>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Descripción:</label>
              <textarea
                value={nuevoPanel.descripcion}
                onChange={e => setNuevoPanel({ ...nuevoPanel, descripcion: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)", minHeight: "50px" }}
                placeholder="Consola de administración y módulos operativos..."
              />
            </div>

            {/* SELECTOR DE ÍCONO DE SIDEBAR */}
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 800, display: "block", marginBottom: "6px", color: "var(--ct-5000ba, var(--violeta, #5000BA))" }}>
                Seleccionar Ícono para Visualizar en el Sidebar:
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(75px, 1fr))", gap: "8px", maxHeight: "150px", overflowY: "auto", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", borderRadius: "8px", padding: "8px", background: "var(--cf-ffffff, #ffffff)" }}>
                {Object.keys(CATALOGO_ICONOS_PANEL).map(iconKey => {
                  const esSeleccionado = nuevoPanel.icono === iconKey;
                  return (
                    <button
                      key={iconKey}
                      type="button"
                      onClick={() => setNuevoPanel({ ...nuevoPanel, icono: iconKey })}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "4px",
                        padding: "8px 4px",
                        borderRadius: "6px",
                        border: esSeleccionado ? "2px solid #5000BA" : "1px solid var(--cb-e4e4e4, #E4E4E4)",
                        background: esSeleccionado ? "var(--cf-f3e8ff, #F3E8FF)" : "var(--cf-ffffff, #ffffff)",
                        cursor: "pointer"
                      }}
                    >
                      <IconoPanelDinamico nombreIcono={iconKey} color={esSeleccionado ? "#5000BA" : "#555555"} size={18} />
                      <span style={{ fontSize: "0.64rem", fontWeight: esSeleccionado ? 800 : 500, color: esSeleccionado ? "var(--ct-5000ba, #5000BA)" : "var(--ct-666666, #666)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "65px" }}>
                        {iconKey}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CHECKBOX REQUERIR MFA TOTP (PLT-002) */}
            <div style={{ marginBottom: "20px", background: "var(--panel-papel, #F7F6FA)", padding: "12px", borderRadius: "8px", border: "1px solid var(--panel-linea, #E4E4E4)" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "var(--ct-111111, #111)" }}>
                <input
                  type="checkbox"
                  checked={nuevoPanel.requiereMfa}
                  onChange={e => setNuevoPanel({ ...nuevoPanel, requiereMfa: e.target.checked })}
                  style={{ width: "18px", height: "18px", accentColor: "var(--ct-dc2626, #DC2626)" }}
                />
                Requerir Autenticación Multifactor MFA (TOTP) al ingresar (PLT-002)
              </label>
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setMostrarModalPanel(false)} style={{ padding: "8px 16px", borderRadius: "6px", border: "1px solid var(--panel-linea, #E4E4E4)", background: "var(--cf-ffffff, #fff)", cursor: "pointer" }}>Cancelar</button>
              <button type="submit" style={{ padding: "8px 16px", borderRadius: "6px", border: "none", background: "var(--violeta, #5000BA)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Crear Panel</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CONFIGURAR ÍCONO DE SIDEBAR Y DETALLES DEL PANEL */}
      {panelEditarModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1200, padding: "20px" }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPanelesSidebar(panelesSidebar.map(p => p.id === panelEditarModal.id ? panelEditarModal : p));
              setPanelEditarModal(null);
              setMensajeExito(`Panel '${panelEditarModal.nombre}' e ícono '${panelEditarModal.icono || "PanelLeft"}' actualizados.`);
              setTimeout(() => setMensajeExito(null), 3500);
            }}
            style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "18px", padding: "24px", maxWidth: "560px", width: "100%", boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid var(--cb-e4e4e4, #E4E4E4)", paddingBottom: "12px" }}>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 800, margin: 0, color: "var(--ct-5000ba, var(--violeta, #5000BA))", display: "flex", alignItems: "center", gap: "8px" }}>
                <IconoPanelDinamico nombreIcono={panelEditarModal.icono} color="var(--violeta, #5000BA)" size={20} /> Configurar Ícono & Panel: {panelEditarModal.nombre}
              </h3>
              <button type="button" onClick={() => setPanelEditarModal(null)} style={{ background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <X size={16} />
              </button>
            </div>

            {/* Selector de Ícono para el Sidebar */}
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 800, display: "block", marginBottom: "6px", color: "var(--ct-5000ba, var(--violeta, #5000BA))" }}>
                Seleccionar Ícono para Visualizar en el Sidebar:
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(75px, 1fr))", gap: "8px", maxHeight: "160px", overflowY: "auto", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", borderRadius: "8px", padding: "8px" }}>
                {Object.keys(CATALOGO_ICONOS_PANEL).map(iconKey => {
                  const esSeleccionado = panelEditarModal.icono === iconKey;
                  return (
                    <button
                      key={iconKey}
                      type="button"
                      onClick={() => setPanelEditarModal({ ...panelEditarModal, icono: iconKey })}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "4px",
                        padding: "8px 4px",
                        borderRadius: "6px",
                        border: esSeleccionado ? "2px solid #5000BA" : "1px solid var(--cb-e4e4e4, #E4E4E4)",
                        background: esSeleccionado ? "var(--cf-f3e8ff, #F3E8FF)" : "var(--cf-ffffff, #ffffff)",
                        cursor: "pointer"
                      }}
                    >
                      <IconoPanelDinamico nombreIcono={iconKey} color={esSeleccionado ? "#5000BA" : "#555555"} size={18} />
                      <span style={{ fontSize: "0.64rem", fontWeight: esSeleccionado ? 800 : 500, color: esSeleccionado ? "var(--ct-5000ba, #5000BA)" : "var(--ct-666666, #666)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "65px" }}>
                        {iconKey}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nombre del Panel */}
            <div style={{ marginBottom: "14px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Nombre del Panel:</label>
              <input
                type="text"
                required
                value={panelEditarModal.nombre}
                onChange={e => {
                  const val = e.target.value;
                  const slug = val.toLowerCase().trim().replace(/[^a-z0-9]/g, "_");
                  const esBase = ["panel_inicio", "panel_administrar", "panel_configuracion", "panel_cuenta", "panel_herramientas", "panel_seguridad"].includes(panelEditarModal.id);
                  const rutaAuto = esBase ? panelEditarModal.ruta : `/panel/${slug || "nuevo"}`;
                  setPanelEditarModal({ ...panelEditarModal, nombre: val, ruta: rutaAuto });
                }}
                style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--cb-d1d5db, #D1D5DB)", fontSize: "0.88rem", fontWeight: 700 }}
              />
            </div>

            {/* Ruta de Navegación (Auto-generada) */}
            <div style={{ marginBottom: "16px", background: "var(--cf-f3f4f6, #F3F4F6)", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--cb-e5e7eb, #E5E7EB)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--ct-4b5563, #4B5563)", textTransform: "uppercase" }}>
                    Ruta de Navegación (Generada Automáticamente):
                  </span>
                  <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "var(--ct-5000ba, #5000BA)", fontFamily: "monospace", marginTop: "2px" }}>
                    {panelEditarModal.ruta}
                  </div>
                </div>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-05876e, #05876E)", background: "var(--cf-d1fae5, #D1FAE5)", padding: "4px 8px", borderRadius: "6px" }}>
                  Automática
                </span>
              </div>
              <p style={{ fontSize: "0.74rem", color: "var(--ct-6b7280, #6B7280)", margin: "4px 0 0 0" }}>
                No necesitas escribir rutas técnicas. Los widgets vinculados a este panel se renderizarán automáticamente en esta dirección.
              </p>
            </div>

            {/* Descripción */}
            <div style={{ marginBottom: "16px" }}>
              <label style={{ fontSize: "0.8rem", fontWeight: 700, display: "block", marginBottom: "4px" }}>Descripción del Panel:</label>
              <textarea
                value={panelEditarModal.descripcion}
                onChange={e => setPanelEditarModal({ ...panelEditarModal, descripcion: e.target.value })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", minHeight: "50px", fontSize: "0.82rem" }}
              />
            </div>

            {/* Mostrar u Ocultar si no tiene widgets */}
            <div style={{ marginBottom: "12px", background: "var(--cf-f7f6fa, #F7F6FA)", padding: "10px 12px", borderRadius: "8px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", color: "var(--ct-111111, #111111)" }}>
                <input
                  type="checkbox"
                  checked={panelEditarModal.mostrarSinWidgets !== false}
                  onChange={e => setPanelEditarModal({ ...panelEditarModal, mostrarSinWidgets: e.target.checked })}
                  style={{ width: "16px", height: "16px", accentColor: "var(--ct-5000ba, #5000BA)" }}
                />
                Mostrar este panel en el sidebar aunque no tenga widgets asignados (como 'Próximamente')
              </label>
            </div>

            {/* Requerir MFA */}
            <div style={{ marginBottom: "18px", background: "var(--cf-f7f6fa, #F7F6FA)", padding: "10px 12px", borderRadius: "8px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={!!panelEditarModal.requiereMfa}
                  onChange={e => setPanelEditarModal({ ...panelEditarModal, requiereMfa: e.target.checked })}
                  style={{ width: "16px", height: "16px", accentColor: "var(--ct-dc2626, #DC2626)" }}
                />
                Requerir MFA TOTP al ingresar a este panel
              </label>
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setPanelEditarModal(null)} style={{ padding: "8px 16px", borderRadius: "6px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", background: "var(--cf-ffffff, #fff)", cursor: "pointer" }}>Cancelar</button>
              <button type="submit" style={{ padding: "8px 18px", borderRadius: "6px", border: "none", background: "var(--violeta, #5000BA)", color: "#fff", fontWeight: 800, cursor: "pointer" }}>Guardar Ajustes</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL REORGANIZAR / TRANSFERIR WIDGET ENTRE PANELES (MOVER VS DUPLICAR) */}
      {widgetTransferir && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1200, padding: "20px" }}>
          <div style={{ background: "var(--cf-ffffff, #ffffff)", borderRadius: "18px", padding: "24px", maxWidth: "520px", width: "100%", boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid var(--cb-e4e4e4, #E4E4E4)", paddingBottom: "12px" }}>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 800, margin: 0, color: "var(--ct-5000ba, #5000BA)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Move size={18} /> Reorganizar / Transferir Widget
                </h3>
                <span style={{ fontSize: "0.78rem", color: "var(--ct-737373, #737373)" }}>
                  Perfil: <strong>{perfilActualObj?.nombre}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWidgetTransferir(null)}
                style={{ background: "var(--cf-ffffff, #ffffff)", border: "1px solid var(--cb-e4e4e4, #E4E4E4)", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleEjecutarTransferencia} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {/* Información del Widget */}
              <div style={{ background: "var(--cf-f7f6fa, #F7F6FA)", padding: "12px 14px", borderRadius: "10px", border: "1px solid var(--cb-e4e4e4, #E4E4E4)" }}>
                <strong style={{ fontSize: "0.88rem", display: "block", color: "var(--ct-111111, #111111)" }}>{widgetTransferir.widget.nombre}</strong>
                <span style={{ fontSize: "0.75rem", color: "var(--ct-737373, #737373)", display: "block", marginTop: "2px" }}>
                  Panel Origen Actual: <strong>{panelesSidebar.find(p => p.id === widgetTransferir.panelOrigenId)?.nombre || widgetTransferir.panelOrigenId}</strong>
                </span>
              </div>

              {/* Selección de Acción: Mover (por defecto) vs Duplicar */}
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--ct-111111, #111111)", display: "block", marginBottom: "8px" }}>
                  ¿Qué deseas hacer con este widget?
                </label>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: accionTransferir === "mover" ? "1.5px solid #5000BA" : "1px solid var(--cb-e4e4e4, #E4E4E4)",
                      background: accionTransferir === "mover" ? "var(--cf-f3e8ff, #F3E8FF)" : "var(--cf-ffffff, #FFFFFF)",
                      cursor: "pointer",
                      fontSize: "0.84rem",
                      fontWeight: 700
                    }}
                  >
                    <input
                      type="radio"
                      name="accionTransferir"
                      value="mover"
                      checked={accionTransferir === "mover"}
                      onChange={() => setAccionTransferir("mover")}
                    />
                    <div>
                      <span>⇄ Mover Widget (Por Defecto)</span>
                      <span style={{ display: "block", fontSize: "0.74rem", fontWeight: 500, color: "var(--ct-737373, #737373)" }}>
                        Quita el widget del panel origen y lo transfiere al panel destino.
                      </span>
                    </div>
                  </label>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: accionTransferir === "duplicar" ? "1.5px solid #5000BA" : "1px solid var(--cb-e4e4e4, #E4E4E4)",
                      background: accionTransferir === "duplicar" ? "var(--cf-f3e8ff, #F3E8FF)" : "var(--cf-ffffff, #FFFFFF)",
                      cursor: "pointer",
                      fontSize: "0.84rem",
                      fontWeight: 700
                    }}
                  >
                    <input
                      type="radio"
                      name="accionTransferir"
                      value="duplicar"
                      checked={accionTransferir === "duplicar"}
                      onChange={() => setAccionTransferir("duplicar")}
                    />
                    <div>
                      <span>Duplicar Widget</span>
                      <span style={{ display: "block", fontSize: "0.74rem", fontWeight: 500, color: "var(--ct-737373, #737373)" }}>
                        Conserva el widget en el panel origen y lo añade también al panel destino.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Selección del Panel Destino */}
              <div>
                <label style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--ct-111111, #111111)", display: "block", marginBottom: "6px" }}>
                  Seleccionar Panel Destino
                </label>
                <SelectConBuscador
                  value={panelDestinoId}
                  onChange={(e) => setPanelDestinoId(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-e4e4e4, #E4E4E4)",
                    fontSize: "0.88rem",
                    fontWeight: 700,
                    background: "var(--cf-ffffff, #FFFFFF)"
                  }}
                >
                  {panelesSidebar
                    .filter(p => p.id !== widgetTransferir.panelOrigenId)
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.ruta})
                      </option>
                    ))}
                </SelectConBuscador>
              </div>

              {/* Botones de Acción */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={() => setWidgetTransferir(null)}
                  style={{
                    background: "var(--cf-f7f6fa, #F7F6FA)",
                    border: "1px solid var(--cb-e4e4e4, #E4E4E4)",
                    borderRadius: "8px",
                    padding: "8px 16px",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  style={{
                    background: "#5000BA",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "8px",
                    padding: "8px 20px",
                    fontSize: "0.82rem",
                    fontWeight: 800,
                    cursor: "pointer"
                  }}
                >
                  {accionTransferir === "mover" ? "⇄ Mover Widget" : "Duplicar Widget"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal para Editar Nombre de Widget por Panel Individual */}
      {widgetEditarNombre && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.55)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000,
            padding: "20px"
          }}
          onClick={() => !guardandoNombreWidget && setWidgetEditarNombre(null)}
        >
          <div
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              borderRadius: "16px",
              padding: "24px",
              maxWidth: "520px",
              width: "100%",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.2)",
              border: "1px solid var(--cb-e4e4e4, #E4E4E4)"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "var(--cf-f5f3ff, #F5F3FF)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ct-5000ba, #5000BA)" }}>
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800, margin: 0, color: "var(--ct-111111, #111111)" }}>
                    Editar Nombre en Panel
                  </h3>
                  <p style={{ fontSize: "0.78rem", color: "var(--ct-737373, #737373)", margin: "2px 0 0 0" }}>
                    Panel: <strong style={{ color: "var(--ct-5000ba, #5000BA)" }}>{widgetEditarNombre.panelNombre}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWidgetEditarNombre(null)}
                disabled={guardandoNombreWidget}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ct-737373, #737373)", padding: "4px" }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleGuardarNombreWidget} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ background: "var(--cf-f8fafc, #F8FAFC)", borderRadius: "10px", padding: "12px", border: "1px solid var(--cb-e2e8f0, #E2E8F0)", fontSize: "0.82rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                  <span style={{ color: "var(--ct-64748b, #64748B)", fontWeight: 600 }}>Identificador Clave:</span>
                  <code style={{ color: "var(--ct-0f172a, #0F172A)", fontWeight: 700 }}>{widgetEditarNombre.widgetClave}</code>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--ct-64748b, #64748B)", fontWeight: 600 }}>Nombre Original Base:</span>
                  <span style={{ color: "var(--ct-334155, #334155)", fontWeight: 700 }}>{widgetEditarNombre.widgetNombreBase}</span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: "0.84rem", fontWeight: 800, color: "var(--ct-111111, #111111)", display: "block", marginBottom: "6px" }}>
                  Nombre Visual para este Panel
                </label>
                <input
                  type="text"
                  value={inputNuevoNombre}
                  onChange={(e) => setInputNuevoNombre(e.target.value)}
                  placeholder={`Ej: ${widgetEditarNombre.widgetNombreBase}`}
                  autoFocus
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1.5px solid var(--cb-ddd6fe, #DDD6FE)",
                    fontSize: "0.92rem",
                    fontWeight: 600,
                    outline: "none",
                    boxSizing: "border-box"
                  }}
                />
                <span style={{ display: "block", fontSize: "0.74rem", color: "var(--ct-737373, #737373)", marginTop: "5px" }}>
                  💡 Este nombre personalizado solo se aplicará al visualizar este widget dentro del panel <strong>{widgetEditarNombre.panelNombre}</strong>.
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleRestaurarNombreOriginal}
                  disabled={guardandoNombreWidget}
                  style={{
                    background: "var(--cf-fef2f2, #FEF2F2)",
                    border: "1px solid var(--cb-fecaca, #FECACA)",
                    color: "var(--ct-dc2626, #DC2626)",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px"
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Restaurar Original</span>
                </button>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setWidgetEditarNombre(null)}
                    disabled={guardandoNombreWidget}
                    style={{
                      background: "var(--cf-f7f6fa, #F7F6FA)",
                      border: "1px solid var(--cb-e4e4e4, #E4E4E4)",
                      borderRadius: "8px",
                      padding: "8px 14px",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: "pointer"
                    }}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={guardandoNombreWidget}
                    style={{
                      background: "#5000BA",
                      color: "#FFFFFF",
                      border: "none",
                      borderRadius: "8px",
                      padding: "8px 18px",
                      fontSize: "0.82rem",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    {guardandoNombreWidget ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <Check size={14} />
                        <span>Guardar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      <ModalConfirmarEliminacion
        abierto={Boolean(perfilPendienteEliminar)}
        titulo={`Eliminar perfil "${perfilPendienteEliminar || ""}"`}
        descripcion={`Se eliminará el perfil personalizado "${perfilPendienteEliminar || ""}" junto con sus accesos y asignaciones.`}
        codigoRegistro={perfilPendienteEliminar}
        onCancelar={() => setPerfilPendienteEliminar(null)}
        onConfirmar={confirmarEliminarPerfilPersonalizado}
      />
    </div>
  );
}
