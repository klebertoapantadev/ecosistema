import {
  MODELO_ESTUDIO_IA_DEFECTO_GEMINI,
  MODELO_ESTUDIO_IA_DEFECTO_OPENROUTER,
  URL_ARIA_DEFECTO,
  type ConfiguracionAriaVista,
  type ProveedorEstudioIa,
} from "./esquema-aria";
import type { ConfiguracionMarketingMetaVista } from "./esquema-marketing-meta";

interface FilaCfgAria {
  ari_negocio: string;
  ari_base_url: string | null;
  ari_agente_id: string | null;
  ari_nombre_agente: string | null;
  ari_secreto_id: string | null;
  ari_tenant_secreto_id: string | null;
  ari_gate_secreto_id: string | null;
  ari_ycloud_api_secreto_id?: string | null;
  ari_ycloud_webhook_secreto_id?: string | null;
  ari_whatsapp_agente_secreto_id?: string | null;
  ari_stt_secreto_id?: string | null;
  ari_estudio_ia_secreto_id?: string | null;
  ari_meta_page_token_secreto_id?: string | null;
  ari_meta_ig_token_secreto_id?: string | null;
  ari_meta_app_secret_secreto_id?: string | null;
  ari_detalle_aria?: Record<string, unknown> | null;
  ari_activo: boolean;
  ari_actualizado_en: string | null;
}

interface ConsultaCfgAria {
  from(tabla: "cfg_aria"): {
    select(columnas: string): {
      eq(columna: string, valor: string): {
        maybeSingle(): Promise<{ data: FilaCfgAria | null; error: { message: string } | null }>;
      };
    };
  };
}

export async function obtenerConfiguracionNegocio(negocio: string) {
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .schema("comun_configuracion")
    .from("cfg_negocio")
    .select("*")
    .eq("cfg_negocio", negocio)
    .maybeSingle();

  return data;
}

export async function obtenerSmtpNegocio(negocio: string) {
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .schema("comun_configuracion")
    .from("cfg_smtp")
    .select("*")
    .eq("smt_negocio", negocio)
    .maybeSingle();

  return data;
}

export async function obtenerAriaNegocio(negocio: string): Promise<ConfiguracionAriaVista | null> {
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaCfg = supabase.schema("comun_configuracion") as unknown as ConsultaCfgAria;
  const negNorm = negocio.trim().toLowerCase();
  const { data } = await esquemaCfg
    .from("cfg_aria")
    .select("*")
    .eq("ari_negocio", negNorm)
    .maybeSingle();

  if (!data) return null;

  const det = (data.ari_detalle_aria ?? {}) as Record<string, unknown>;
  const est = (det.estudio_ia && typeof det.estudio_ia === "object"
    ? det.estudio_ia
    : {}) as Record<string, unknown>;
  const estudioIaProveedor: ProveedorEstudioIa =
    est.proveedor === "gemini" ? "gemini" : "openrouter";
  const estudioIaModelo =
    typeof est.modelo === "string" && est.modelo.trim()
      ? est.modelo.trim()
      : estudioIaProveedor === "gemini"
        ? MODELO_ESTUDIO_IA_DEFECTO_GEMINI
        : MODELO_ESTUDIO_IA_DEFECTO_OPENROUTER;

  return {
    negocio: data.ari_negocio,
    baseUrl: data.ari_base_url ?? URL_ARIA_DEFECTO,
    agenteId: data.ari_agente_id ?? "",
    nombreAgente: data.ari_nombre_agente ?? "",
    activo: Boolean(data.ari_activo),
    tieneApiKey: data.ari_secreto_id != null,
    tieneTenantKey: data.ari_tenant_secreto_id != null,
    tieneGateKey: data.ari_gate_secreto_id != null,
    actualizadoEn: data.ari_actualizado_en,
    ycloudHabilitado: Boolean(det.ycloud_habilitado),
    ycloudModoManualDefecto: Boolean(det.ycloud_modo_manual_defecto),
    ycloudNumeroEmisor:
      typeof det.ycloud_numero_emisor === "string"
        ? det.ycloud_numero_emisor
        : negNorm === "tinkay"
          ? "+593996438873"
          : "",
    ycloudNumerosPermitidos:
      typeof det.ycloud_numeros_permitidos === "string"
        ? det.ycloud_numeros_permitidos
        : negNorm === "tinkay"
          ? "+593 99 972 7844"
          : "",
    whatsappAgenteId:
      typeof det.whatsapp_agente_id === "string" ? det.whatsapp_agente_id : "",
    ycloudWebhookToken:
      typeof det.ycloud_webhook_token === "string" ? det.ycloud_webhook_token : "",
    respaldoWebhookAriaPrevio:
      typeof det.respaldo_webhook_aria_previo === "string"
        ? det.respaldo_webhook_aria_previo
        : negNorm === "tinkay"
          ? "https://aria.midomo.site/v1/channels/whatsapp/webhook/c023d946ca1549a5899c6d6faf883ebf"
          : "",
    tieneYcloudApiKey: data.ari_ycloud_api_secreto_id != null,
    tieneYcloudWebhookSecret: data.ari_ycloud_webhook_secreto_id != null,
    tieneWhatsappAgenteKey: data.ari_whatsapp_agente_secreto_id != null,
    tieneSttApiKey: data.ari_stt_secreto_id != null,
    metaFbHabilitado: Boolean(det.meta_fb_habilitado),
    metaIgHabilitado: Boolean(det.meta_ig_habilitado),
    metaFbAutoIa:
      typeof det.meta_fb_auto_ia === "boolean"
        ? det.meta_fb_auto_ia
        : det.meta_modo_manual_defecto === false,
    metaIgAutoIa:
      typeof det.meta_ig_auto_ia === "boolean"
        ? det.meta_ig_auto_ia
        : det.meta_modo_manual_defecto === false,
    metaModoManualDefecto: det.meta_modo_manual_defecto !== false,
    metaPageId:
      typeof det.meta_page_id === "string" && det.meta_page_id.trim()
        ? det.meta_page_id.trim()
        : negNorm === "tinkay"
          ? "109525757999859"
          : "",
    metaIgAccountId:
      typeof det.meta_ig_account_id === "string" && det.meta_ig_account_id.trim()
        ? det.meta_ig_account_id.trim()
        : negNorm === "tinkay"
          ? "17841448407645348"
          : "",
    metaWebhookToken:
      typeof det.meta_webhook_token === "string" ? det.meta_webhook_token : "",
    metaVerifyToken:
      typeof det.meta_webhook_verify_token === "string" ? det.meta_webhook_verify_token : "",
    tieneMetaPageToken: data.ari_meta_page_token_secreto_id != null,
    tieneMetaIgToken: data.ari_meta_ig_token_secreto_id != null,
    tieneMetaAppSecret: data.ari_meta_app_secret_secreto_id != null,
    metaComentariosHabilitado: Boolean(det.meta_comentarios_habilitado),
    metaComentariosModo: det.meta_comentarios_modo === "TODOS" ? "TODOS" : "PALABRAS_CLAVE",
    metaComentariosSoloRaiz: det.meta_comentarios_solo_raiz !== false,
    metaComentariosPalabrasClave:
      typeof det.meta_comentarios_palabras_clave === "string"
        ? det.meta_comentarios_palabras_clave
        : "precio, precios, info, informacion, información, catalogo, catálogo, cuanto, cuánto, valor, costo, envio, envío, disponible, rosas, arreglo, arreglos, ramo, ramos, donde, dónde, ubicacion, ubicación, horario, quiero, pedir, comprar, whatsapp, ?",
    metaComentariosUrlTienda:
      typeof det.meta_comentarios_url_tienda === "string" && det.meta_comentarios_url_tienda.trim()
        ? det.meta_comentarios_url_tienda.trim()
        : negNorm === "tinkay"
          ? "https://www.tinkay.net"
          : `https://${negNorm}-web.vercel.app`,
    metaComentariosRespuestaCorta:
      typeof det.meta_comentarios_respuesta_corta === "string" &&
      det.meta_comentarios_respuesta_corta.trim()
        ? det.meta_comentarios_respuesta_corta
        : "¡Hola {{nombre}}! 🌹 Mira modelos y precios y pide en línea 👉 {{url_tienda}} · Escríbenos al WhatsApp {{whatsapp}} o envíanos tu número por mensaje y te contactamos.",
    metaComentariosRespuestaCondolencias:
      typeof det.meta_comentarios_respuesta_condolencias === "string" &&
      det.meta_comentarios_respuesta_condolencias.trim()
        ? det.meta_comentarios_respuesta_condolencias
        : "Hola {{nombre}}, con todo respeto puedes revisar nuestros arreglos de condolencias y entregas prioritarias aquí: {{url_tienda}}/categoria/condolencias",
    metaComentariosRespuestaEventos:
      typeof det.meta_comentarios_respuesta_eventos === "string" &&
      det.meta_comentarios_respuesta_eventos.trim()
        ? det.meta_comentarios_respuesta_eventos
        : "¡Hola {{nombre}}! Con gusto cotizamos tu evento. Revisa opciones y arma tu proforma en línea aquí: {{url_tienda}}",
    metaComentariosEnviarDm: Boolean(det.meta_comentarios_enviar_dm),
    metaComentariosPlantillaDm:
      typeof det.meta_comentarios_plantilla_dm === "string" &&
      det.meta_comentarios_plantilla_dm.trim()
        ? det.meta_comentarios_plantilla_dm
        : "¡Hola {{nombre}}! 🌹 Gracias por escribirnos. Aquí tienes nuestro catálogo con precios y entregas en Quito: {{url_tienda}} ¿Nos dejas tu número de WhatsApp para contactarte? También puedes escribirnos directo: {{whatsapp}}",
    estudioIaProveedor,
    estudioIaModelo,
    estudioIaActivo: Boolean(est.activo),
    tieneEstudioIaApiKey: data.ari_estudio_ia_secreto_id != null,
  };
}

export async function obtenerMarketingMetaNegocio(
  negocio: string
): Promise<ConfiguracionMarketingMetaVista | null> {
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase: any = await crearClienteServidor();
  const negNorm = negocio.trim().toLowerCase();

  try {
    const { data, error } = await supabase
      .schema("comun_configuracion")
      .from("cfg_marketing_meta")
      .select("*")
      .eq("mkm_negocio", negNorm)
      .maybeSingle();

    if (!error && data) {
      return {
        negocio: String(data.mkm_negocio || negNorm),
        pixelId: String(data.mkm_pixel_id || ""),
        dominioVerificacion: String(data.mkm_dominio_verificacion || ""),
        testEventCode: String(data.mkm_test_event_code || ""),
        catalogoActivo: data.mkm_catalogo_activo !== false,
        activo: Boolean(data.mkm_activo),
        tieneCapiToken: data.mkm_capi_secreto_id != null,
        actualizadoEn: data.mkm_actualizado_en ?? null,
      };
    }

    const { data: filaNeg } = await supabase
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", negNorm)
      .maybeSingle();

    const mkm = (filaNeg?.cfg_detalle_configuracion as any)?.marketing_meta;
    if (mkm && typeof mkm === "object") {
      return {
        negocio: negNorm,
        pixelId: String(mkm.pixel_id || ""),
        dominioVerificacion: String(mkm.dominio_verificacion || ""),
        testEventCode: String(mkm.test_event_code || ""),
        catalogoActivo: mkm.catalogo_activo !== false,
        activo: Boolean(mkm.activo),
        tieneCapiToken: false,
        actualizadoEn: null,
      };
    }
  } catch {
    // Tabla aún no migrada o sin fila
  }

  return null;
}
