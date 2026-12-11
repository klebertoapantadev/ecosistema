"use client";

import { useEffect, useState } from "react";
import { Bot, Building2, CheckCircle2, CircleDashed, CreditCard, FileCheck2, KeyRound, Mail, Megaphone, SlidersHorizontal, Truck, type LucideIcon } from "lucide-react";
import {
  ConfiguracionFacturacionSri,
  ConfiguracionPasarelaPayphone,
  FormularioLogisticaCobertura,
  type ConfiguracionLogisticaNegocio,
} from "@eco/comercio";
import type { Tables } from "@eco/db";
import type { ConfiguracionAriaVista } from "../esquema-aria";
import type { ConfiguracionMarketingMetaVista } from "../esquema-marketing-meta";
import { FormularioConfiguracionNegocio } from "./FormularioConfiguracionNegocio";
import { FormularioAria } from "./FormularioAria";
import { FormularioMarketingMeta } from "./FormularioMarketingMeta";
import { FormularioSmtp } from "./FormularioSmtp";
import { GestionTokensMcpWidget } from "./GestionTokensMcpWidget";
import { estiloTarjetaConfig } from "./estilos-configuracion";

type CfgNegocio = Tables<{ schema: "comun_configuracion" }, "cfg_negocio">;
type CfgSmtp = Tables<{ schema: "comun_configuracion" }, "cfg_smtp">;

export type SeccionConfiguracion =
  | "negocio"
  | "facturacion_sri"
  | "logistica"
  | "pasarelas"
  | "aria"
  | "marketing_meta"
  | "correo"
  | "tokens";

export interface PropsConsolaConfiguracionUnificada {
  negocio: string;
  nombreNegocioVisible?: string;
  seccionInicial?: SeccionConfiguracion;
  vistaInicial?: string;
  modoVistaIndividual?: boolean;
  configuracion: CfgNegocio | null;
  smtp: CfgSmtp | null;
  aria: ConfiguracionAriaVista | null;
  marketingMeta?: ConfiguracionMarketingMetaVista | null;
  logistica?: ConfiguracionLogisticaNegocio | null;
  mostrarFacturacionSri?: boolean;
  mostrarLogistica?: boolean;
  mostrarPasarelas?: boolean;
  mostrarCorreo?: boolean;
  mostrarAria?: boolean;
  mostrarMarketingMeta?: boolean;
  mostrarTokens?: boolean;
}

interface DefinicionTab {
  id: SeccionConfiguracion;
  etiqueta: string;
  ruta: string;
  icono: LucideIcon;
}

const TABS_CONFIGURACION: DefinicionTab[] = [
  {
    id: "negocio",
    etiqueta: "Datos del Negocio",
    ruta: "/panel/configuracion",
    icono: Building2,
  },
  {
    id: "facturacion_sri",
    etiqueta: "Facturación SRI",
    ruta: "/panel/facturacion-sri",
    icono: FileCheck2,
  },
  {
    id: "logistica",
    etiqueta: "Envíos y Cobertura",
    ruta: "/panel/logistica",
    icono: Truck,
  },
  {
    id: "pasarelas",
    etiqueta: "Pasarela de Pagos",
    ruta: "/panel/pasarelas",
    icono: CreditCard,
  },
  {
    id: "aria",
    etiqueta: "Agente ARIA",
    ruta: "/panel/aria",
    icono: Bot,
  },
  {
    id: "marketing_meta",
    etiqueta: "Marketing & Meta",
    ruta: "/panel/marketing-meta",
    icono: Megaphone,
  },
  {
    id: "correo",
    etiqueta: "Servidor de Correo",
    ruta: "/panel/correo",
    icono: Mail,
  },
  {
    id: "tokens",
    etiqueta: "Tokens & MCP",
    ruta: "/panel/tokens-mcp",
    icono: KeyRound,
  },
];

const DESCRIPCIONES_SECCION_INDIVIDUAL: Record<
  SeccionConfiguracion,
  { titulo: string; descripcion: string }
> = {
  negocio: {
    titulo: "Datos de la Floristería",
    descripcion: "Identidad comercial, correo de atención, teléfonos y datos legales del negocio.",
  },
  facturacion_sri: {
    titulo: "Facturación Electrónica SRI",
    descripcion: "Datos del emisor tributario, certificado .p12 cifrado y secuenciales autorizados.",
  },
  logistica: {
    titulo: "Envíos y Cobertura",
    descripcion: "Zonas de reparto en Quito y Valles, funerarias frecuentes, tarifas y horarios.",
  },
  pasarelas: {
    titulo: "Pasarela y Medios de Pago",
    descripcion: "Cobro con tarjeta de crédito/débito y cuentas bancarias o QR DeUna de la tienda.",
  },
  aria: {
    titulo: "Agente ARIA (Mía) y Canales",
    descripcion: "Asistente conversacional, WhatsApp Business YCloud, Messenger, Instagram y Estudio IA.",
  },
  marketing_meta: {
    titulo: "Marketing & Meta",
    descripcion: "Meta Pixel, Conversions API (CAPI), catálogo vivo y parámetros de atribución.",
  },
  correo: {
    titulo: "Servidor de Correo (SMTP)",
    descripcion: "Configuración cifrada para envío automático de facturas, avisos e informes.",
  },
  tokens: {
    titulo: "Tokens & Servidor MCP",
    descripcion: "Llaves de acceso para conectar herramientas automatizadas con tu catálogo.",
  },
};

export function ConsolaConfiguracionUnificada({
  negocio,
  nombreNegocioVisible,
  seccionInicial = "negocio",
  vistaInicial,
  modoVistaIndividual = false,
  configuracion,
  smtp,
  aria,
  marketingMeta = null,
  logistica = null,
  mostrarFacturacionSri = true,
  mostrarLogistica = true,
  mostrarPasarelas = true,
  mostrarCorreo = true,
  mostrarAria = true,
  mostrarMarketingMeta = true,
  mostrarTokens = true,
}: PropsConsolaConfiguracionUnificada) {
  const [seccionActiva, setSeccionActiva] = useState<SeccionConfiguracion>(seccionInicial);

  useEffect(() => {
    setSeccionActiva(seccionInicial);
  }, [seccionInicial]);

  const tabsVisibles = TABS_CONFIGURACION.filter((tab) => {
    if (tab.id === "facturacion_sri" && !mostrarFacturacionSri) return false;
    if (tab.id === "logistica" && !mostrarLogistica) return false;
    if (tab.id === "pasarelas" && !mostrarPasarelas) return false;
    if (tab.id === "correo" && !mostrarCorreo) return false;
    if (tab.id === "aria" && !mostrarAria) return false;
    if (tab.id === "marketing_meta" && !mostrarMarketingMeta) return false;
    if (tab.id === "tokens" && !mostrarTokens) return false;
    return true;
  });

  function cambiarSeccion(tab: DefinicionTab) {
    setSeccionActiva(tab.id);
    if (typeof window !== "undefined" && window.location.pathname !== tab.ruta) {
      window.history.replaceState(null, "", tab.ruta);
    }
  }

  function cambiarSeccionPorId(id: SeccionConfiguracion) {
    const tab = TABS_CONFIGURACION.find((t) => t.id === id);
    if (tab) cambiarSeccion(tab);
  }

  const etiquetaNegocio = nombreNegocioVisible ?? negocio.charAt(0).toUpperCase() + negocio.slice(1);
  const negocioNorm = negocio.trim().toLowerCase();
  const negocioListo = Boolean(configuracion?.cfg_nombre_comercial || configuracion?.cfg_razon_social);
  const ariaActiva = Boolean(aria?.activo && aria?.tieneApiKey);
  const ariaEnVault = Boolean(aria?.tieneApiKey);
  const estudioIaActivo = Boolean(aria?.estudioIaActivo && aria?.tieneEstudioIaApiKey);
  const estudioIaEnVault = Boolean(aria?.tieneEstudioIaApiKey);
  const smtpActivo = Boolean(smtp?.smt_activo && smtp?.smt_secreto_id);

  const tabActivaDef = TABS_CONFIGURACION.find((t) => t.id === seccionActiva) ?? TABS_CONFIGURACION[0]!;
  const IconoSeccionActiva = tabActivaDef.icono;
  const infoSeccionIndividual = DESCRIPCIONES_SECCION_INDIVIDUAL[seccionActiva];

  return (
    <div
      style={{
        maxWidth: seccionActiva === "logistica" ? "1260px" : modoVistaIndividual ? "1040px" : "960px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "18px",
        transition: "max-width 0.2s ease",
      }}
    >
      {/* Cabecera Ejecutiva Sobria */}
      {modoVistaIndividual ? (
        <section
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "14px",
            padding: "clamp(14px, 3vw, 20px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "var(--cf-f8f7f4, #F8F7F4)",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--ct-1f1c19, #1F1C19)",
                flexShrink: 0,
              }}
            >
              <IconoSeccionActiva size={19} />
            </div>
            <div>
              <h1
                style={{
                  margin: 0,
                  fontSize: "1.12rem",
                  fontWeight: 600,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  lineHeight: 1.25,
                }}
              >
                {infoSeccionIndividual.titulo}
              </h1>
              <p
                style={{
                  margin: "3px 0 0 0",
                  fontSize: "0.8rem",
                  color: "var(--ct-6e6861, #6E6861)",
                  lineHeight: 1.45,
                }}
              >
                {infoSeccionIndividual.descripcion}
              </p>
            </div>
          </div>

          <span
            style={{
              padding: "4px 10px",
              borderRadius: "999px",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              border: "1px solid var(--cb-ddd8ce, #DDD8CE)",
              color: "var(--ct-57524c, #57524C)",
              fontSize: "0.74rem",
              fontWeight: 600,
            }}
          >
            {etiquetaNegocio}
          </span>
        </section>
      ) : (
      <>
      <section
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-e5e7eb, #E5E7EB)",
          borderRadius: "14px",
          padding: "clamp(14px, 3.5vw, 24px)",
          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "10px",
                background: "var(--cf-f4f4f5, #F4F4F5)",
                border: "1px solid var(--cb-e4e4e7, #E4E4E7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--ct-18181b, #18181B)",
                flexShrink: 0,
              }}
            >
              <SlidersHorizontal size={20} />
            </div>
            <div>
              <div
                style={{
                  fontSize: "0.73rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--ct-6b7280, #6B7280)",
                  marginBottom: "4px",
                }}
              >
                Configuración del Sistema · {etiquetaNegocio}
              </div>
              <h1
                style={{
                  margin: 0,
                  fontSize: "1.12rem",
                  fontWeight: 600,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  lineHeight: 1.25,
                }}
              >
                Parámetros Generales e Integraciones
              </h1>
              <p
                style={{
                  margin: "4px 0 0 0",
                  fontSize: "0.8rem",
                  color: "var(--ct-6e6861, #6E6861)",
                  lineHeight: 1.45,
                  maxWidth: "640px",
                }}
              >
                Gestiona la identidad comercial, las credenciales cifradas en Vault del asistente ARIA, el
                despacho de correos y los tokens MCP exclusivos de este negocio.
              </p>
            </div>
          </div>
        </div>

        {/* Resumen compacto de estado */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            paddingTop: "14px",
            borderTop: "1px solid var(--cb-f3f4f6, #F3F4F6)",
          }}
        >
          <IndicadorResumen
            etiqueta="Identidad"
            valor={negocioListo ? "Configurada" : "Pendiente"}
            activo={negocioListo}
            onClick={() => cambiarSeccionPorId("negocio")}
          />
          {mostrarLogistica && (
            <IndicadorResumen
              etiqueta="Envío Gratis"
              valor={logistica?.zonaGratisNombre ?? "Centro-Norte de Quito"}
              activo={true}
              onClick={() => cambiarSeccionPorId("logistica")}
            />
          )}
          {mostrarAria && (
            <IndicadorResumen
              etiqueta="Agente ARIA"
              valor={ariaActiva ? "Activo" : ariaEnVault ? "En Vault (Inactivo)" : "Sin clave"}
              activo={ariaActiva}
              onClick={() => cambiarSeccionPorId("aria")}
            />
          )}
          {mostrarAria && negocioNorm === "tinkay" && (
            <IndicadorResumen
              etiqueta="Estudio IA"
              valor={
                estudioIaActivo
                  ? aria?.estudioIaProveedor === "gemini"
                    ? "Activo (Gemini)"
                    : "Activo (OpenRouter)"
                  : estudioIaEnVault
                    ? "En Vault (Inactivo)"
                    : "Pendiente"
              }
              activo={estudioIaActivo}
              onClick={() => {
                cambiarSeccionPorId("aria");
                setTimeout(() => {
                  if (typeof document !== "undefined") {
                    document.getElementById("estudio-ia")?.scrollIntoView({ behavior: "smooth" });
                  }
                }, 80);
              }}
            />
          )}
          {mostrarMarketingMeta && (
            <IndicadorResumen
              etiqueta="Meta Pixel"
              valor={
                marketingMeta?.activo && marketingMeta?.pixelId
                  ? "Activo"
                  : marketingMeta?.pixelId
                    ? "Pausado"
                    : "Pendiente"
              }
              activo={Boolean(marketingMeta?.activo && marketingMeta?.pixelId)}
              onClick={() => cambiarSeccionPorId("marketing_meta")}
            />
          )}
          {mostrarCorreo && (
            <IndicadorResumen
              etiqueta="Correo SMTP"
              valor={smtpActivo ? "Activo" : "Inactivo"}
              activo={smtpActivo}
              onClick={() => cambiarSeccionPorId("correo")}
            />
          )}
        </div>
      </section>

      {/* Barra de Navegación por Pestañas (Agrupación de Configuración) */}
      <nav
        aria-label="Secciones de configuración"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px",
          padding: "6px",
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-e5e7eb, #E5E7EB)",
          borderRadius: "12px",
          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.03)",
        }}
      >
        {tabsVisibles.map((tab) => {
          const Icono = tab.icono;
          const esActiva = seccionActiva === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => cambiarSeccion(tab)}
              aria-current={esActiva ? "page" : undefined}
              title={tab.etiqueta}
              aria-label={tab.etiqueta}
              style={{
                flex: "1 1 auto",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                padding: "10px 16px",
                borderRadius: "8px",
                border: esActiva ? "1px solid var(--cb-18181b, #18181B)" : "1px solid transparent",
                background: esActiva ? "#18181B" : "transparent",
                color: esActiva ? "#FFFFFF" : "#4B5563",
                fontFamily: "inherit",
                fontSize: "0.85rem",
                fontWeight: esActiva ? 600 : 500,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              <Icono size={16} />
              <span>{tab.etiqueta}</span>
            </button>
          );
        })}
      </nav>
      </>
      )}

      {/* Contenido de la Sección Seleccionada */}
      <div>
        {seccionActiva === "negocio" && (
          <FormularioConfiguracionNegocio inicial={configuracion} negocio={negocio} />
        )}

        {seccionActiva === "facturacion_sri" && mostrarFacturacionSri && (
          <ConfiguracionFacturacionSri negocio={negocio} vistaInicial={vistaInicial} />
        )}

        {seccionActiva === "logistica" && mostrarLogistica && (
          <div style={{ ...estiloTarjetaConfig, padding: "clamp(14px, 2.5vw, 22px)" }}>
            <FormularioLogisticaCobertura
              negocio={negocio}
              configuracionInicial={logistica}
              vistaInicial={vistaInicial}
            />
          </div>
        )}

        {seccionActiva === "pasarelas" && mostrarPasarelas && (
          <ConfiguracionPasarelaPayphone negocio={negocio} vistaInicial={vistaInicial} />
        )}

        {seccionActiva === "aria" && mostrarAria && (
          <FormularioAria inicial={aria} negocio={negocio} vistaInicial={vistaInicial} />
        )}

        {seccionActiva === "marketing_meta" && mostrarMarketingMeta && (
          <FormularioMarketingMeta
            inicial={marketingMeta}
            negocio={negocio}
            vistaInicial={vistaInicial}
          />
        )}

        {seccionActiva === "correo" && mostrarCorreo && (
          <FormularioSmtp inicial={smtp} negocio={negocio} />
        )}

        {seccionActiva === "tokens" && mostrarTokens && (
          <div style={{ ...estiloTarjetaConfig, padding: "24px" }}>
            <GestionTokensMcpWidget negocio={negocio} />
          </div>
        )}
      </div>
    </div>
  );
}

function IndicadorResumen({
  etiqueta,
  valor,
  activo,
  onClick,
}: {
  etiqueta: string;
  valor: string;
  activo: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${etiqueta}: ${valor}`}
      aria-label={`${etiqueta}: ${valor}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        padding: "5px 11px",
        borderRadius: "999px",
        border: `1px solid ${activo ? "var(--cb-bbf7d0, #BBF7D0)" : "var(--cb-e5e7eb, #E5E7EB)"}`,
        background: activo ? "var(--cf-f0fdf4, #F0FDF4)" : "var(--cf-f9fafb, #F9FAFB)",
        color: activo ? "var(--ct-166534, #166534)" : "var(--ct-4b5563, #4B5563)",
        fontFamily: "inherit",
        fontSize: "0.76rem",
        cursor: "pointer",
      }}
    >
      {activo ? <CheckCircle2 size={13} color="#16A34A" /> : <CircleDashed size={13} color="#9CA3AF" />}
      <span style={{ color: "var(--ct-6b7280, #6B7280)", fontWeight: 500 }}>{etiqueta}:</span>
      <strong style={{ fontWeight: 600 }}>{valor}</strong>
    </button>
  );
}
