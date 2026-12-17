/**
 * Matriz canónica de asignación estricta por rol y panel funcional.
 * Define qué widgets pertenecen a cada panel para cada rol en el ecosistema.
 */
export const MATRIZ_FUNCIONAL_ROLES: Record<string, { paneles: string[]; widgetsPorPanel: Record<string, string[]> }> = {
  CLIENTE: {
    paneles: ["panel_inicio", "panel_productos_servicios", "panel_agendamiento", "panel_herramientas", "panel_cuenta", "panel_configuracion"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_productos_servicios: ["productos_servicios"],
      panel_agendamiento: ["agendar_cita", "mis_citas"],
      panel_herramientas: ["firma_documentos_pdf", "billetera_documentos", "financiamiento"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_configuracion: ["notificaciones"]
    }
  },
  DELIVERY_EXTERNO: {
    paneles: ["panel_administrar", "panel_cuenta"],
    widgetsPorPanel: {
      panel_administrar: ["confirmacion_entregas", "chat_equipo"],
      panel_cuenta: ["mi_cuenta", "mfa_seguridad", "historial_accesos"]
    }
  },
  DELIVERY: {
    paneles: ["panel_administrar", "panel_cuenta"],
    widgetsPorPanel: {
      panel_administrar: ["confirmacion_entregas", "chat_equipo"],
      panel_cuenta: ["mi_cuenta", "mfa_seguridad", "historial_accesos"]
    }
  },
  TALLER: {
    paneles: ["panel_administrar", "panel_cuenta"],
    widgetsPorPanel: {
      panel_administrar: ["taller_floral", "chat_equipo", "inventario_rosas", "galeria_inmediata"],
      panel_cuenta: ["mi_cuenta", "mfa_seguridad", "historial_accesos"]
    }
  },
  VENDEDOR: {
    paneles: ["panel_inicio", "panel_clientes", "panel_administrar", "panel_cuenta"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["vitrina_comercial_personas", "crm_clientes"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "pedidos_tienda", "galeria_inmediata", "inventario_rosas"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "mfa_seguridad", "historial_accesos"]
    }
  },
  VENTAS: {
    paneles: ["panel_inicio", "panel_clientes", "panel_administrar", "panel_cuenta"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["vitrina_comercial_personas", "crm_clientes"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "pedidos_tienda", "galeria_inmediata", "inventario_rosas"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "mfa_seguridad", "historial_accesos"]
    }
  },
  ABOGADO: {
    paneles: ["panel_inicio", "panel_agendamiento", "panel_herramientas", "panel_cuenta"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_agendamiento: ["mi_perfil_abogado", "disponibilidad", "citas_programadas", "paquete_beneficios_abogados", "billetera_documentos", "firma_documentos_pdf"],
      panel_herramientas: ["historial_pagos", "firma_documentos_pdf", "billetera_documentos"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos", "notificaciones"]
    }
  },
  OPERADOR: {
    paneles: ["panel_inicio", "panel_clientes", "panel_empresas", "panel_usuarios", "panel_red_profesional", "panel_terminos", "panel_agendamiento", "panel_administrar", "panel_cuenta", "panel_herramientas", "panel_configuracion"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["historial_pagos", "vitrina_comercial_personas", "muro_informativo_comunidad", "crm_clientes", "agendar_cita", "mis_citas", "billetera_documentos", "firma_documentos_pdf", "financiamiento"],
      panel_empresas: ["historial_pagos", "vitrina_comercial_empresas", "gestion_convenios_corporativos", "crm_clientes", "billetera_documentos", "firma_documentos_pdf"],
      panel_usuarios: ["consulta_usuarios_perfiles", "monitoreo_notificaciones_usuarios"],
      panel_red_profesional: ["gestion_red_abogados", "socios", "paquete_beneficios_abogados", "solicitud_socio"],
      panel_terminos: ["gestion_terminos_consentimientos", "configuracion_contrato_abogado"],
      panel_agendamiento: ["horarios_atencion_agenda", "disponibilidad_abogados", "asignaciones_agenda"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "admin_exequiales", "pedidos_tienda", "testimonios_clientes", "gestion_red_abogados", "gestion_informativos", "gestion_convenios_corporativos", "disponibilidad_abogados", "historial_pagos", "emision_notificaciones", "bitacora_notificaciones"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_herramientas: ["historial_pagos", "catalogo_productos", "disponibilidad_abogados", "firma_documentos_pdf", "billetera_documentos"],
      panel_configuracion: ["notificaciones", "agentes_ia", "configuracion_facturacion_sri"]
    }
  },
  ADMINISTRADOR: {
    paneles: ["panel_inicio", "panel_clientes", "panel_empresas", "panel_usuarios", "panel_red_profesional", "panel_terminos", "panel_agendamiento", "panel_administrar", "panel_cuenta", "panel_herramientas", "panel_configuracion"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["historial_pagos", "vitrina_comercial_personas", "muro_informativo_comunidad", "crm_clientes", "agendar_cita", "mis_citas", "billetera_documentos", "firma_documentos_pdf", "financiamiento"],
      panel_empresas: ["historial_pagos", "vitrina_comercial_empresas", "gestion_convenios_corporativos", "crm_clientes", "billetera_documentos", "firma_documentos_pdf"],
      panel_usuarios: ["gestion_usuarios", "consulta_usuarios_perfiles", "monitoreo_notificaciones_usuarios"],
      panel_red_profesional: ["gestion_red_abogados", "socios", "paquete_beneficios_abogados", "solicitud_socio"],
      panel_terminos: ["gestion_terminos_consentimientos", "configuracion_contrato_abogado"],
      panel_agendamiento: ["horarios_atencion_agenda", "disponibilidad_abogados", "asignaciones_agenda"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "admin_exequiales", "pedidos_tienda", "testimonios_clientes", "gestion_red_abogados", "gestion_informativos", "gestion_convenios_corporativos", "disponibilidad_abogados", "historial_pagos", "emision_notificaciones", "bitacora_notificaciones", "perfiles", "auditoria"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_herramientas: ["historial_pagos", "catalogo_productos", "disponibilidad_abogados", "firma_documentos_pdf", "billetera_documentos"],
      panel_configuracion: ["configuracion_negocio", "configuracion_facturacion_sri", "configuracion_logistica", "configuracion_correo", "configuracion_aria", "configuracion_marketing_meta", "pasarela_payphone", "perfiles", "agentes_ia", "notificaciones", "tokens_mcp"]
    }
  },
  SUPERADMIN: {
    paneles: ["panel_inicio", "panel_clientes", "panel_empresas", "panel_usuarios", "panel_red_profesional", "panel_terminos", "panel_agendamiento", "panel_administrar", "panel_cuenta", "panel_herramientas", "panel_configuracion"],
    widgetsPorPanel: {
      panel_inicio: ["favoritos"],
      panel_clientes: ["historial_pagos", "vitrina_comercial_personas", "muro_informativo_comunidad", "crm_clientes", "agendar_cita", "mis_citas", "billetera_documentos", "firma_documentos_pdf", "financiamiento"],
      panel_empresas: ["historial_pagos", "vitrina_comercial_empresas", "gestion_convenios_corporativos", "crm_clientes", "billetera_documentos", "firma_documentos_pdf"],
      panel_usuarios: ["gestion_usuarios", "consulta_usuarios_perfiles", "monitoreo_notificaciones_usuarios"],
      panel_red_profesional: ["gestion_red_abogados", "mi_perfil_abogado", "socios", "paquete_beneficios_abogados", "solicitud_socio"],
      panel_terminos: ["gestion_terminos_consentimientos", "configuracion_contrato_abogado"],
      panel_agendamiento: ["horarios_atencion_agenda", "mi_perfil_abogado", "disponibilidad_abogados", "asignaciones_agenda"],
      panel_administrar: ["consola_chat", "directorio_contactos", "chat_equipo", "admin_exequiales", "pedidos_tienda", "testimonios_clientes", "gestion_red_abogados", "gestion_informativos", "gestion_convenios_corporativos", "disponibilidad_abogados", "historial_pagos", "emision_notificaciones", "bitacora_notificaciones", "perfiles", "auditoria"],
      panel_cuenta: ["ver_como", "mi_cuenta", "datos_facturacion", "historial_pagos", "mfa_seguridad", "historial_accesos"],
      panel_herramientas: ["historial_pagos", "catalogo_productos", "disponibilidad_abogados", "firma_documentos_pdf", "billetera_documentos"],
      panel_configuracion: ["configuracion_negocio", "configuracion_facturacion_sri", "configuracion_logistica", "configuracion_correo", "configuracion_aria", "configuracion_marketing_meta", "pasarela_payphone", "perfiles", "agentes_ia", "notificaciones", "tokens_mcp"]
    }
  }
};
