"use client";

import React, { useState, useEffect } from "react";
import { X, Save, Pencil, Shield, Clock, Sparkles, FolderCode } from "lucide-react";
import { DICCIONARIO_ICONOS_WIDGET } from "./gestorTitulosWidgets";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  widgetId: string;
  tituloActual: string;
  subtituloActual: string;
  iconoActualKey?: string;
  requiereMfaActual?: boolean;
  tiempoMfaActualMinutos?: number;
  rutaFisicaActual?: string;
  panelId?: string;
  onGuardar: (
    id: string,
    nuevoTitulo: string,
    nuevoSubtitulo: string,
    nuevoIconoKey?: string,
    nuevoRequiereMfa?: boolean,
    nuevoTiempoMfaMinutos?: number,
    panelId?: string
  ) => void;
}

const OPCIONES_TIEMPO_MFA = [
  { minutos: 5, etiqueta: "5 minutos de inactividad" },
  { minutos: 15, etiqueta: "15 minutos (Recomendado)" },
  { minutos: 30, etiqueta: "30 minutos" },
  { minutos: 60, etiqueta: "60 minutos (1 hora)" },
  { minutos: 120, etiqueta: "120 minutos (2 horas)" },
  { minutos: 0, etiqueta: "Solicitar siempre (Sin persistencia)" },
];

const MAPA_RUTAS_FISICAS_WIDGETS: Record<string, string> = {
  auditoria: "packages/auditoria/src/componentes/TablaAuditoria.tsx",
  "tabla-auditoria": "packages/auditoria/src/componentes/TablaAuditoria.tsx",
  "auditoria-tabla": "packages/auditoria/src/componentes/TablaAuditoria.tsx",
  auditoria_tabla: "packages/auditoria/src/componentes/TablaAuditoria.tsx",
  vitrina_comercial_personas: "packages/comercio/src/componentes/VitrinaComercialVisual.tsx",
  vitrina_comercial_empresas: "packages/comercio/src/componentes/VitrinaComercialVisual.tsx",
  gestion_convenios_corporativos: "packages/comercio/src/componentes/GestionConveniosCorporativos.tsx",
  convenios_corporativos: "packages/comercio/src/componentes/GestionConveniosCorporativos.tsx",
  convenios: "packages/comercio/src/componentes/GestionConveniosCorporativos.tsx",
  compliance_score_legal: "packages/comercio/src/componentes/ComplianceScoreEmpresarial.tsx",
  compliance: "packages/comercio/src/componentes/ComplianceScoreEmpresarial.tsx",
  compliance_empresarial: "packages/comercio/src/componentes/ComplianceScoreEmpresarial.tsx",
  legal_hr_laboral: "packages/comercio/src/componentes/LegalHRLaboral.tsx",
  legal_hr: "packages/comercio/src/componentes/LegalHRLaboral.tsx",
  laboral: "packages/comercio/src/componentes/LegalHRLaboral.tsx",
  gestion_informativos: "packages/comercio/src/componentes/ConsolaGestionInformativosWidget.tsx",
  informativos: "packages/comercio/src/componentes/ConsolaGestionInformativosWidget.tsx",
  paquete_beneficios_abogados: "packages/comercio/src/componentes/TableroBeneficiosAvisosWidget.tsx",
  beneficios_abogados: "packages/comercio/src/componentes/TableroBeneficiosAvisosWidget.tsx",
  muro_informativo_comunidad: "packages/comercio/src/componentes/TableroBeneficiosAvisosWidget.tsx",
  alertas_comunidad: "packages/comercio/src/componentes/TableroBeneficiosAvisosWidget.tsx",
  disponibilidad_abogados: "packages/comercio/src/componentes/TableroDisponibilidadOperativa.tsx",
  disponibilidad_operativa: "packages/comercio/src/componentes/TableroDisponibilidadOperativa.tsx",
  horarios_atencion_agenda: "apps/tranqi-web/modulos/agenda/componentes/ConfiguracionHorariosAtencionWidget.tsx",
  gestion_usuarios: "packages/gestion-usuarios/src/componentes/AdministracionPerfilesWidget.tsx",
  perfiles: "packages/gestion-usuarios/src/componentes/AdministracionPerfilesWidget.tsx",
  "admin-perfiles": "packages/gestion-usuarios/src/componentes/AdministracionPerfilesWidget.tsx",
  admin_perfiles: "packages/gestion-usuarios/src/componentes/AdministracionPerfilesWidget.tsx",
  perfil: "packages/identidad/src/componentes/FormularioPerfil.tsx",
  "perfil-usuario": "packages/identidad/src/componentes/FormularioPerfil.tsx",
  perfil_usuario: "packages/identidad/src/componentes/FormularioPerfil.tsx",
  "historial-accesos": "packages/identidad/src/componentes/HistorialAccesos.tsx",
  historial_accesos: "packages/identidad/src/componentes/HistorialAccesos.tsx",
  "configuracion-mfa": "packages/identidad/src/componentes/WidgetConfiguracionMfa.tsx",
  configuracion_mfa: "packages/identidad/src/componentes/WidgetConfiguracionMfa.tsx",
  "datos-facturacion": "packages/identidad/src/componentes/FormularioDatosFacturacion.tsx",
  datos_facturacion: "packages/identidad/src/componentes/FormularioDatosFacturacion.tsx",
  "configuracion-negocio": "packages/identidad/src/componentes/ConfiguracionNegocioWidget.tsx",
  configuracion_negocio: "packages/identidad/src/componentes/ConfiguracionNegocioWidget.tsx",
  "gestion_terminos_consentimientos": "packages/identidad/src/componentes/GestionTerminosConsentimientosWidget.tsx",
  "gestion-terminos-consentimientos": "packages/identidad/src/componentes/GestionTerminosConsentimientosWidget.tsx",
  "modal-terminos-notificaciones": "packages/identidad/src/componentes/ModalTerminosNotificaciones.tsx",
  "emision_notificaciones": "packages/notificaciones/src/componentes/EmisionNotificacionesWidget.tsx",
  "emision-notificaciones": "packages/notificaciones/src/componentes/EmisionNotificacionesWidget.tsx",
  "configuracion-smtp": "packages/notificaciones/src/componentes/ConfiguracionSmtpWidget.tsx",
  configuracion_smtp: "packages/notificaciones/src/componentes/ConfiguracionSmtpWidget.tsx",
  socios: "apps/tranqi-web/modulos/socios/componentes/GestionRedProfesionalWidget.tsx",
  gestion_red_abogados: "apps/tranqi-web/modulos/socios/componentes/GestionRedProfesionalWidget.tsx",
  "gestion-red-abogados": "apps/tranqi-web/modulos/socios/componentes/GestionRedProfesionalWidget.tsx",
  mi_perfil_abogado: "apps/tranqi-web/modulos/socios/componentes/MiPerfilRedAbogadoWidget.tsx",
  "mi-perfil-abogado": "apps/tranqi-web/modulos/socios/componentes/MiPerfilRedAbogadoWidget.tsx",
  "aprobacion-socios": "apps/tranqi-web/modulos/socios/componentes/AprobacionSociosWidget.tsx",
  aprobacion_socios: "apps/tranqi-web/modulos/socios/componentes/AprobacionSociosWidget.tsx",
  solicitud_socio: "apps/tranqi-web/modulos/socios/componentes/FormularioSolicitudSocio.tsx",
  "solicitud-socio": "apps/tranqi-web/modulos/socios/componentes/FormularioSolicitudSocio.tsx",
  favoritos: "apps/tranqi-web/app/panel/SeccionFavoritosInicio.tsx",
  "seccion-favoritos": "apps/tranqi-web/app/panel/SeccionFavoritosInicio.tsx",
  "selector-rol": "apps/tranqi-web/app/panel/SelectorRolActivo.tsx",
  "selector-rol-activo": "apps/tranqi-web/app/panel/SelectorRolActivo.tsx",
  "crm_clientes": "apps/tranqi-web/modulos/crm-clientes/componentes/BandejaClientesCRM.tsx",
  "crm-clientes": "apps/tranqi-web/modulos/crm-clientes/componentes/BandejaClientesCRM.tsx",
  "vitrina_comercial": "packages/comercio/src/componentes/VitrinaComercialVisual.tsx",
  "vitrina": "packages/comercio/src/componentes/VitrinaComercialVisual.tsx",
  "gestion_catalogo": "packages/comercio/src/componentes/ConsolaGestionCatalogo.tsx",
  "gestion-catalogo": "packages/comercio/src/componentes/ConsolaGestionCatalogo.tsx",
  "catalogo_productos": "packages/comercio/src/componentes/ConsolaGestionCatalogo.tsx",
  "catalogo-productos": "packages/comercio/src/componentes/ConsolaGestionCatalogo.tsx",
  "catalogo": "packages/comercio/src/componentes/ConsolaGestionCatalogo.tsx",
  "honorarios": "packages/comercio/src/componentes/ConsolaGestionCatalogo.tsx",
  "pasarela_payphone": "packages/comercio/src/componentes/ConfiguracionPasarelaPayphone.tsx",
  "configuracion_pasarela": "packages/comercio/src/componentes/ConfiguracionPasarelaPayphone.tsx",
  "pasarela-payphone": "packages/comercio/src/componentes/ConfiguracionPasarelaPayphone.tsx",
  "payphone": "packages/comercio/src/componentes/ConfiguracionPasarelaPayphone.tsx",
  "configuracion_facturacion_sri": "packages/comercio/src/componentes/ConfiguracionFacturacionSri.tsx",
  "configuracion-facturacion-sri": "packages/comercio/src/componentes/ConfiguracionFacturacionSri.tsx",
  "facturacion-sri": "packages/comercio/src/componentes/ConfiguracionFacturacionSri.tsx",
  "historial_pagos": "packages/comercio/src/componentes/HistorialTransaccionesPago.tsx",
  "historial-pagos": "packages/comercio/src/componentes/HistorialTransaccionesPago.tsx",
  "pagos": "packages/comercio/src/componentes/HistorialTransaccionesPago.tsx",
  "configuracion_aria": "packages/configuracion-negocio/src/componentes/FormularioAria.tsx",
  "configuracion-aria": "packages/configuracion-negocio/src/componentes/FormularioAria.tsx",
  "aria": "packages/configuracion-negocio/src/componentes/FormularioAria.tsx",
  "configuracion_marketing_meta": "packages/configuracion-negocio/src/componentes/FormularioMarketingMeta.tsx",
  "configuracion-marketing-meta": "packages/configuracion-negocio/src/componentes/FormularioMarketingMeta.tsx",
  "marketing_meta": "packages/configuracion-negocio/src/componentes/FormularioMarketingMeta.tsx",
  "configuracion_logistica": "packages/comercio/src/componentes/FormularioLogisticaCobertura.tsx",
  "configuracion-logistica": "packages/comercio/src/componentes/FormularioLogisticaCobertura.tsx",
  "logistica": "packages/comercio/src/componentes/FormularioLogisticaCobertura.tsx",
  "consola_chat": "packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx",
  "consola-chat": "packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx",
  "conversaciones": "packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx",
  "ventas_omnicanal": "packages/comercio/src/componentes/ConsolaVentasOmnicanal.tsx",
  "directorio_contactos": "packages/comercio/src/componentes/ConsolaDirectorioContactos.tsx",
  "directorio-contactos": "packages/comercio/src/componentes/ConsolaDirectorioContactos.tsx",
  "contactos": "packages/comercio/src/componentes/ConsolaDirectorioContactos.tsx",
  "galeria_inmediata": "packages/comercio/src/componentes/ConsolaEntregaInmediata.tsx",
  "entrega_inmediata": "packages/comercio/src/componentes/ConsolaEntregaInmediata.tsx",
  "inventario_rosas": "packages/comercio/src/componentes/ConsolaInventarioRosas.tsx",
  "envio_pedidos_taller": "packages/comercio/src/componentes/ConsolaEnvioPedidosTaller.tsx",
  "envio-pedidos": "packages/comercio/src/componentes/ConsolaEnvioPedidosTaller.tsx",
  "chat_equipo": "packages/comercio/src/componentes/ChatEquipoInterno.tsx",
  "chat-equipo": "packages/comercio/src/componentes/ChatEquipoInterno.tsx",
  "taller_floral": "packages/comercio/src/componentes/ConsolaTallerFloral.tsx",
  "taller": "packages/comercio/src/componentes/ConsolaTallerFloral.tsx",
  "confirmacion_entregas": "packages/comercio/src/componentes/WizardEntregaExequial.tsx",
  "entregas": "packages/comercio/src/componentes/WizardEntregaExequial.tsx",
  "admin_exequiales": "packages/comercio/src/componentes/ConsolaAdminExequiales.tsx",
  "exequiales-admin": "packages/comercio/src/componentes/ConsolaAdminExequiales.tsx",
  "pedidos_tienda": "packages/comercio/src/componentes/BandejaPedidosTienda.tsx",
  "pedidos-tienda": "packages/comercio/src/componentes/BandejaPedidosTienda.tsx",
  "pedidos": "packages/comercio/src/componentes/BandejaPedidosTienda.tsx",
  "testimonios_clientes": "packages/comercio/src/componentes/ConsolaTestimoniosClientes.tsx",
  "testimonios-clientes": "packages/comercio/src/componentes/ConsolaTestimoniosClientes.tsx",
  "testimonios": "packages/comercio/src/componentes/ConsolaTestimoniosClientes.tsx",
  "tokens_mcp": "packages/configuracion-negocio/src/componentes/GestionTokensMcpWidget.tsx",
  "tokens-mcp": "packages/configuracion-negocio/src/componentes/GestionTokensMcpWidget.tsx",
  "mcp_tokens": "packages/configuracion-negocio/src/componentes/GestionTokensMcpWidget.tsx",
  "mcp-tokens": "packages/configuracion-negocio/src/componentes/GestionTokensMcpWidget.tsx",
  "financiamiento": "apps/tranqi-web/app/panel/WidgetProximamente.tsx",
  "proximamente": "apps/tranqi-web/app/panel/WidgetProximamente.tsx",
};

export function ModalEditarWidget({
  abierto,
  onCerrar,
  widgetId,
  tituloActual,
  subtituloActual,
  iconoActualKey,
  requiereMfaActual = false,
  tiempoMfaActualMinutos = 15,
  rutaFisicaActual,
  panelId,
  onGuardar,
}: Props) {
  const [titulo, setTitulo] = useState(tituloActual);
  const [subtitulo, setSubtitulo] = useState(subtituloActual);
  const [iconoKey, setIconoKey] = useState<string | undefined>(iconoActualKey);
  const [requiereMfa, setRequiereMfa] = useState(requiereMfaActual);
  const [tiempoMfaMinutos, setTiempoMfaMinutos] = useState(tiempoMfaActualMinutos);

  useEffect(() => {
    setTitulo(tituloActual);
    setSubtitulo(subtituloActual);
    setIconoKey(iconoActualKey);
    setRequiereMfa(requiereMfaActual);
    setTiempoMfaMinutos(tiempoMfaActualMinutos);
  }, [tituloActual, subtituloActual, iconoActualKey, requiereMfaActual, tiempoMfaActualMinutos, abierto]);

  if (!abierto) return null;

  const rutaFisicaResuelta =
    rutaFisicaActual ||
    MAPA_RUTAS_FISICAS_WIDGETS[widgetId] ||
    MAPA_RUTAS_FISICAS_WIDGETS[widgetId.toLowerCase()] ||
    `/packages/${widgetId}.tsx`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGuardar(widgetId, titulo, subtitulo, iconoKey, requiereMfa, tiempoMfaMinutos, panelId);
    onCerrar();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        backdropFilter: "blur(4px)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        animation: "fadeIn 0.15s ease",
      }}
      onClick={onCerrar}
    >
      <div
        style={{
          background: "var(--cf-ffffff, var(--blanco, #ffffff))",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "540px",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          border: "1px solid var(--panel-linea, var(--linea))",
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header del Modal */}
        <div
          style={{
            padding: "16px 20px",
            background: "var(--panel-papel, var(--fondo-suave))",
            borderBottom: "1px solid var(--panel-linea, var(--linea))",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                padding: "6px",
                borderRadius: "8px",
                background: "var(--violeta-suave, var(--acento-diluido))",
                color: "var(--ct-5000ba, var(--violeta, #5000BA))",
                display: "flex",
              }}
            >
              <Pencil size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: "1rem", fontWeight: 800, margin: 0, color: "var(--ct-111111, var(--negro, #111111))" }}>
                Editar Configuración del Widget
              </h3>
              <span style={{ fontSize: "0.75rem", color: "var(--panel-gris, var(--texto-suave))" }}>
                Personaliza título, ícono y seguridad MFA para todos los perfiles
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              padding: "4px",
              color: "var(--panel-gris, var(--texto-suave))",
              display: "flex",
              borderRadius: "50%",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulario con Scroll */}
        <form onSubmit={handleSubmit} style={{ padding: "20px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Ruta Física del Componente Fuente (.tsx) */}
          <div
            style={{
              padding: "10px 14px",
              background: "var(--panel-papel, var(--fondo-suave))",
              borderRadius: "10px",
              border: "1px solid var(--panel-linea, var(--linea))",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "0.76rem",
                fontWeight: 800,
                color: "var(--panel-gris, var(--texto-suave))",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              <FolderCode size={14} color="var(--violeta, #5000BA)" />
              Ruta Física del Componente Fuente (.tsx)
            </label>
            <code
              style={{
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--ct-5000ba, var(--violeta, #5000BA))",
                background: "var(--cf-ffffff, #ffffff)",
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid rgba(80, 0, 186, 0.25)",
                wordBreak: "break-all",
                fontFamily: "monospace",
                display: "block",
              }}
            >
              {rutaFisicaResuelta}
            </code>
          </div>

          {/* Título */}
          <div>
            <label
              htmlFor="input-titulo-widget"
              style={{
                display: "block",
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--ct-111111, var(--negro, #111111))",
                marginBottom: "6px",
              }}
            >
              Título del Widget
            </label>
            <input
              id="input-titulo-widget"
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
              placeholder="Escribe el título visible..."
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid var(--panel-linea, var(--linea))",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
          </div>

          {/* Subtítulo */}
          <div>
            <label
              htmlFor="textarea-subtitulo-widget"
              style={{
                display: "block",
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--ct-111111, var(--negro, #111111))",
                marginBottom: "6px",
              }}
            >
              Descripción / Subtítulo del Widget
            </label>
            <textarea
              id="textarea-subtitulo-widget"
              rows={2}
              value={subtitulo}
              onChange={(e) => setSubtitulo(e.target.value)}
              required
              placeholder="Escribe la descripción explicativa..."
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid var(--panel-linea, var(--linea))",
                fontSize: "0.88rem",
                outline: "none",
                resize: "vertical",
                fontFamily: "inherit",
              }}
            />
          </div>

          {/* Selector Gráfico de Ícono */}
          <div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--ct-111111, var(--negro, #111111))",
                marginBottom: "8px",
              }}
            >
              <Sparkles size={15} color="var(--violeta, #5000BA)" />
              Ícono del Widget (Paquete Lucide)
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))",
                gap: "8px",
                padding: "10px",
                background: "var(--panel-papel, var(--fondo-suave))",
                borderRadius: "10px",
                border: "1px solid var(--panel-linea, var(--linea))",
                maxHeight: "140px",
                overflowY: "auto",
              }}
            >
              {Object.entries(DICCIONARIO_ICONOS_WIDGET).map(([key, item]) => {
                const IconComp = item.icono;
                const seleccionado = iconoKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={item.nombre}
                    onClick={() => setIconoKey(key)}
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "8px",
                      border: seleccionado ? "2px solid var(--violeta, #5000BA)" : "1px solid var(--panel-linea, var(--linea))",
                      background: seleccionado ? "var(--violeta-suave, var(--acento-diluido))" : "var(--cf-ffffff, var(--blanco, #ffffff))",
                      color: seleccionado ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--ct-111111, var(--negro, #111111))",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "all 0.12s ease",
                    }}
                  >
                    <IconComp size={20} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bloque de Configuración de MFA & Inactividad */}
          <div
            style={{
              padding: "14px",
              background: requiereMfa ? "rgba(80, 0, 186, 0.04)" : "var(--panel-papel, var(--fondo-suave))",
              borderRadius: "12px",
              border: requiereMfa ? "1px solid var(--violeta-suave, var(--acento-diluido))" : "1px solid var(--panel-linea, var(--linea))",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <label className="campo-casilla" style={{ cursor: "pointer", display: "flex", alignItems: "flex-start", gap: "10px" }}>
              <input
                type="checkbox"
                checked={requiereMfa}
                onChange={(e) => setRequiereMfa(e.target.checked)}
                style={{ marginTop: "2px" }}
              />
              <div>
                <strong style={{ fontSize: "0.86rem", color: "var(--ct-111111, var(--negro, #111111))", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Shield size={16} color="var(--violeta, #5000BA)" /> Requerir Autenticación MFA (Doble Factor)
                </strong>
                <span style={{ fontSize: "0.78rem", color: "var(--panel-gris, var(--texto-suave))", display: "block", marginTop: "2px" }}>
                  Exige verificar un código de 6 dígitos antes de desplegar el contenido sensible de este widget.
                </span>
              </div>
            </label>

            {requiereMfa && (
              <div style={{ marginTop: "4px", paddingLeft: "28px" }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    color: "var(--ct-111111, var(--negro, #111111))",
                    marginBottom: "4px",
                  }}
                >
                  <Clock size={14} color="var(--violeta, #5000BA)" /> Tiempo de Validez por Inactividad
                </label>
                <select
                  value={tiempoMfaMinutos}
                  onChange={(e) => setTiempoMfaMinutos(Number(e.target.value))}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "6px",
                    border: "1px solid var(--panel-linea, var(--linea))",
                    fontSize: "0.84rem",
                    fontWeight: 600,
                  }}
                >
                  {OPCIONES_TIEMPO_MFA.map((opt) => (
                    <option key={opt.minutos} value={opt.minutos}>
                      {opt.etiqueta}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: "0.74rem", color: "var(--panel-gris, var(--texto-suave))", marginTop: "4px", display: "block" }}>
                  Tras este periodo de inactividad, se volverá a solicitar el código MFA obligatoriamente.
                </span>
              </div>
            )}
          </div>

          {/* Acciones */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
            <button
              type="button"
              onClick={onCerrar}
              className="btn-mini"
              style={{
                background: "var(--panel-papel, var(--fondo-suave))",
                border: "1px solid var(--panel-linea, var(--linea))",
                color: "var(--ct-111111, var(--negro, #111111))",
                padding: "8px 16px",
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-mini"
              style={{
                background: "var(--violeta, #5000BA)",
                border: "none",
                color: "#FFFFFF",
                padding: "8px 16px",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontWeight: 700,
              }}
            >
              <Save size={15} /> Guardar Cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
