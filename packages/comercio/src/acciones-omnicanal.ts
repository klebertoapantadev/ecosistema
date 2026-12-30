"use server";

import {
  ETIQUETAS_OMNICANAL_POR_DEFECTO,
  RESPUESTAS_RAPIDAS_POR_DEFECTO,
  analizarContextoCatalogoEnChat,
  anexarParametroRefUrl,
  aplicarTarifaMinimaAdicionalEnvio,
  autoCompletarDatosVentaDesdeMensajes,
  calcularTotalDatosVenta,
  clasificarTipoVentaOmnicanal,
  clienteSolicitaCambiarOCancelarArreglo,
  clientePreguntaCambiarPedidoSinDetalle,
  construirMensajesCambioPedidoAutoservicio,
  clienteSolicitaMasOpcionesCatalogo,
  construirBloqueFiltroRelevanciaFloralParaAria,
  construirBloquePrioridadEntregaInmediataParaAria,
  construirBloqueReglasTipoVentaParaAria,
  construirFraseCatalogoWebVariada,
  construirLineasLogDatosPedido,
  construirMemoriaVisualChat,
  construirNotaVisitaWebDesdeWhatsapp,
  construirMensajeInmediataOtraFecha,
  construirReglasHorariosYBotonesParaAria,
  ariaConfirmaFechaSinGuardar,
  esPreguntaDeFechaExactaBot,
  esProductoDeEntregaInmediata,
  evaluarFeriadoEntregaTinkay,
  extraerFechaDeMensajesPreviosCliente,
  formatearFechaConDiaSemanaEspanol,
  MENSAJE_ESPERA_ESCALAMIENTO_HUMANO,
  INSTRUCCION_REINTENTO_SIN_FOTOS_REPETIDAS,
  normalizarFechaEntregaEspanol,
  construirPedidoConfirmarUbicacion,
  construirEnlaceMapaSimple,
  construirSolicitudUbicacionMapsParaEstarSeguros,
  clienteIndicaNoPuedeEnviarMaps,
  esDireccionEscritaPorCliente,
  productoDesdeMensajesWebCliente,
  pareceDireccionOUbicacionCliente,
  adaptarTextoWhatsappSegunTipoVenta,
  construirBloquePedidosClienteParaAria,
  normalizarPedidosClienteChat,
  interpolarRespuestaRapida,
  buscarPreguntaFrecuenteCliente,
  construirBloquePreguntasFrecuentesParaAria,
  construirRespuestaMetodosPagoDisponibles,
  detectarConsultaMetodoPagoDisponible,
  normalizarPreguntasCliente,
  type PreguntaFrecuenteChat,
  construirDatosVentaDesdeOrdenTaller,
  datosVentaTienenPedido,
  construirBloquePreguntarFechaAntesDeOfrecer,
  construirListaFechasWhatsapp,
  parsearIdListaFecha,
  construirBloqueConsultaProductoFoto,
  construirLineasCambiosDatosVentaManual,
  anexarWrefEnlacesTinkay,
  construirRespuestaHoraExactaCliente,
  esPedidoUrgenteSinHora,
  extraerProductoConfirmadoPorAria,
  resolverOfertaInicialArreglos,
  chatYaRecibioMensajeConfianza,
  construirMensajeConfianzaPagoTinkay,
  detectarConsultaPagoParcialCliente,
  detectarSolicitudEntregaMuyTemprana,
  construirBloqueProformasEventosParaAria,
  type ProformaEventoClienteChat,
  detectarIntencionNuevoPedidoCliente,
  type PedidoClienteChat,
  resolverPuntuacionConCita,
  construirRespuestaEnvioClienteSinKm,
  construirRespuestaIncluirTarjetaChat,
  construirRespuestaIntroduccionEventosChat,
  construirRespuestaServicioDomicilioChat,
  construirResumenEstadoChatParaReanudacion,
  construirSaludoInicialSinIntencionEcuador,
  construirSaludoPresentacionCarolinaEcuador,
  construirUrlCatalogoFiltradaPorConsulta,
  detectarContenidoSpamONoRelacionadoChat,
  detectarIntencionExplicitaChat,
  detectarPagoYaSolicitadoEnChat,
  detectarPreguntaComoPagar,
  detectarPreguntaIncluirTarjeta,
  detectarPreguntaRepetidaCliente,
  detectarPreguntaServicioDomicilio,
  detectarPreguntaSiEsBotOIA,
  RESPUESTA_CONSULTA_BOT_O_IA,
  detectarSeleccionMetodoPagoBoton,
  construirMensajeDatosPagoDesdeRespuestaRapida,
  REGLA_ORDEN_RECOMENDACIONES_ARIA,
  detectarSolicitudHorarioEspecifico,
  DEBOUNCE_RAFAGA_CLIENTE_MS,
  consolidarRafagaMensajesCliente,
  esCanalRedSocialOmnicanal,
  esSaludoSimpleSinIntencion,
  esSeleccionProductoPorCitaCorta,
  esUserAgentBotPreview,
  evaluarDisponibilidadEntregaHoyEcuador,
  evaluarRespuestaSimpleRedSocial,
  evaluarSaludoRetornoPorInactividad,
  extraerDatosEntregaYTarjetaEspontaneos,
  extraerRafagaPendienteClienteDesdeMensajes,
  filtrarArreglosEntregaInmediataParaConsulta,
  limpiarNombreProductoConversacional,
  limpiarNombreProductoDesdeBoton,
  normalizarCategoriasRespuestasConfig,
  resolverSiguientePasoFlujoGuiadoChat,
  type CategoriaRespuestaRapidaConfig,
  ultimoMensajeBotYaPidioPaso,
  yaMostroIntroduccionEventosEnChat,
  esPedidoUsuarioRegistrado,
  evaluarAlertaDistanciaEntregaKm,
  extraerCodigoRefWebDeTexto,
  extraerReferenciaProformaEventoDeTexto,
  describirProformaEventoWhatsapp,
  extraerProductoYPrecioDeTexto,
  UMBRAL_ALERTA_DISTANCIA_HUMANA_KM,
  formatearTelefonoEstandarOmnicanal,
  emparejarComprasConConversacion,
  esMensajeCierrePostEntrega,
  esMensajeSoloCortesia,
  componerObservacionesTallerDatosVenta,
  generarCodigoRefVisitanteWeb,
  generarCodigoRefWhatsapp,
  nombreCanalRealtimeChatEquipo,
  nombreCanalRealtimeOmnicanal,
  nombreCanalRealtimeOmnicanalPrivado,
  normalizarTelefonoOmnicanal,
  obtenerDefinicionMotivoCierre,
  parsearRetornoCompraWebWhatsapp,
  type ArregloEntregaInmediataMatchInput,
  type CitaRespuestaChatEquipo,
  type ContactoUnificadoOmnicanal,
  type ContextoReenvioChatEquipo,
  type ConversacionOmnicanal,
  type ConversacionWhatsappResumen,
  type DatosCierreConversacion,
  type DatosVentaConversacion,
  type EstadoAtencionOmnicanal,
  type EstadisticasRespuestasYClicsOmnicanal,
  type EtiquetaOmnicanal,
  type EventoBroadcastChatEquipo,
  type EventoBroadcastChatWeb,
  type ClasificacionContactoFicha,
  type FichaClienteOmnicanal,
  type MensajeChatEquipo,
  type MensajeOmnicanal,
  type MiembroChatEquipo,
  type MiembroEquipoOmnicanal,
  type ModoAccionReanudacionIa,
  type PuenteOmnicanalCliente,
  type RegistroVisitaWebOmnicanal,
  type RespuestaRapidaOmnicanal,
  type ResumenReanudacionIaChat,
  type TipoVentaOmnicanal,
  receptorDesdeContactoCompartido,
  extraerContactosCompartidos,
} from "./omnicanal";
import { obtenerPedidosTiendaAction, type PedidoTiendaRegistrado } from "./acciones-logistica";
import {
  type ClasificacionContacto,
  type ContactoDirectorioRegistro,
  type ContactoFuenteRegistro,
  type LineaWhatsappConfig,
  type OrigenImportacionContacto,
  type PoliticaIaContacto,
  type PoliticaPersonalesLinea,
  type RolLineaWhatsapp,
  type SemillaCrmContacto,
  type VisibilidadContacto,
  type VisibilidadConversacion,
} from "./contactos-omnicanal";
import { normalizarIdentificadorNegocio } from "./utils/negocio";
import {
  ahoraEcuadorExequiales,
  describirPedidoExequial,
  interpretarLoteExequialesWhatsapp,
  ultimos9TelefonoExequiales,
  type OrdenExequialAbierta,
  type PedidoExequialInterpretado,
} from "./exequiales-whatsapp";
import { inferirFranjaDesdeHoraExacta } from "./operaciones-taller";
import { resolverUrlDirectaPedidoPorRol } from "./omnicanal";
import { obtenerPreciosTemporadaTiendaAction } from "./acciones-precios-temporada";
import { describirPreciosTemporadaParaAria } from "./utils/preciosTemporada";
import { detectarPedidoFotoCliente, textoEnvioFotoTaller } from "./fotos-taller";
import {
  construirBloqueClienteVipParaAria,
  contarEntregasPedidas,
  equipoRespondioReciente,
  esConfirmacionEntregaTexto,
  esFueraDeHorarioAtencionVip,
  motivoAlertaClienteVip,
  textoAcuseVipFueraDeHorario,
} from "./cliente-vip";
import { chatTienePedidoRecienteServidor, esClienteVipChatServidor } from "./cliente-vip-servidor";
import {
  detectarSolicitudFacturaCliente,
  esMensajeSoloFactura,
  facturaEmitidaVigente,
  textoFacturaYaEmitida,
  MENSAJE_FACTURA_DATOS_YA_RECIBIDOS,
  normalizarDatosFacturacionCliente,
  textoMensajeEnlaceFacturacion,
  urlFormularioFacturacion,
} from "./facturacion-cliente";

/** Temporadas vigentes y próximas para Carolina (vacío si no hay o si falla la lectura). */
async function construirBloquePreciosTemporadaParaAria(negocio: string): Promise<string> {
  try {
    const reglas = await obtenerPreciosTemporadaTiendaAction(negocio, { cacheSegundos: 60 });
    if (!reglas.length) return "";
    const hoy = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const bloque = describirPreciosTemporadaParaAria(reglas, hoy);
    return bloque ? `\n${bloque}\n` : "";
  } catch {
    return "";
  }
}

/**
 * Obtiene (o crea) el enlace web de pago `/pagar/<token>` del pedido pendiente del chat.
 * Reutiliza el enlace ya creado si el total no cambió, para no duplicar pedidos pendientes
 * cuando el cliente pasa de transferencia a tarjeta o viceversa.
 */
async function obtenerOCrearTokenLinkPagoChatWa(params: {
  esquemaComercio: any;
  tokenWebhook: string;
  conversacionId: string;
  datosVenta: DatosVentaConversacion;
  totalUsd: number;
  concepto: string;
  clienteNombre: string;
  clienteTelefono: string;
}): Promise<{ tokenAprobacion: string; codigo: string | null } | null> {
  const dv = params.datosVenta;
  if (
    dv.linkPagoToken &&
    typeof dv.linkPagoTotal === "number" &&
    Math.abs(dv.linkPagoTotal - params.totalUsd) < 0.005 &&
    dv.estadoCobro !== "PAGADO"
  ) {
    return { tokenAprobacion: String(dv.linkPagoToken), codigo: dv.codigoPedido || null };
  }
  const { data } = await params.esquemaComercio.rpc("com_fn_omnicanal_crear_link_pago_webhook", {
    p_token: params.tokenWebhook,
    p_conversacion_id: params.conversacionId,
    p_monto_total: params.totalUsd,
    p_concepto: params.concepto,
    p_costo_envio: dv.costoEnvio != null ? Number(dv.costoEnvio) : 0,
    p_cliente_nombre: params.clienteNombre,
    p_cliente_telefono: params.clienteTelefono,
    p_fecha_entrega: dv.fechaEntrega || null,
    p_franja_hora: dv.franjaHora || null,
    p_direccion_entrega: [dv.sector, dv.direccionReferencia].filter(Boolean).join(" · ") || null,
  });
  if (!data?.ok || !data?.tokenAprobacion) return null;
  const tokenAprobacion = String(data.tokenAprobacion);
  try {
    await params.esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
      p_token: params.tokenWebhook,
      p_conversacion_id: params.conversacionId,
      p_parcial: { linkPagoToken: tokenAprobacion, linkPagoTotal: params.totalUsd },
    });
  } catch {
    // No bloquear el envío del enlace
  }
  return { tokenAprobacion, codigo: data.codigo ? String(data.codigo) : null };
}

function normalizarNegocioComercio(negocio?: string): string {
  return normalizarIdentificadorNegocio(negocio).principal;
}

/**
 * Ejecuta cualquier consulta o RPC de Supabase (`PostgrestFilterBuilder` implementa
 * `PromiseLike` con `.then`, pero NO `.catch()`) de forma segura sin lanzar TypeError.
 */
async function ejecutarRpcSeguro<T = any>(
  consulta: PromiseLike<T>,
  respaldo?: T
): Promise<T> {
  try {
    return await consulta;
  } catch (err) {
    console.error("[ejecutarRpcSeguro] Error en llamada RPC:", err);
    return respaldo as T;
  }
}

async function emitirBroadcastServidorOmnicanal(
  supabase: any,
  negocio: string,
  evento: string,
  payload: Record<string, unknown>,
  privado = false
): Promise<void> {
  try {
    const nombreCanal = privado
      ? nombreCanalRealtimeOmnicanalPrivado(negocio)
      : nombreCanalRealtimeOmnicanal(negocio);
    const canal = supabase.channel(nombreCanal);
    await Promise.race([
      canal.send({
        type: "broadcast",
        event: evento,
        payload,
      }),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
    void supabase.removeChannel?.(canal);
  } catch {
    // El cliente también emite por WebSocket directo; no interrumpir flujo principal
  }
}

/**
 * Despacha notificaciones Push estilo WhatsApp (OS Web Push RFC 8291/8292 + Campana In-App)
 * con enlace directo hacia el chat exacto en la app de Tinkay.
 */
async function despacharPushYCampanaStaffOmnicanal(params: {
  supabase: any;
  negocio: string;
  tokenWebhook?: string | null;
  excluirUsuarioId?: string | null;
  soloVentas: boolean;
  soloAdmins?: boolean;
  soloUsuarioId?: string | null;
  titulo: string;
  cuerpoPlano: string;
  contenidoHtml: string;
  tag: string;
  claveRefBase: string;
  resolverUrlPorRol: (rol: string) => string;
}): Promise<void> {
  try {
    const esquemaComercio = params.supabase.schema("comun_comercio") as any;
    const argsPush: Record<string, unknown> = {
      p_negocio: params.negocio,
      p_token_webhook: params.tokenWebhook ?? null,
      p_excluir_usuario_id:
        params.excluirUsuarioId && /^[0-9a-f-]{36}$/i.test(params.excluirUsuarioId)
          ? params.excluirUsuarioId
          : null,
      p_solo_ventas: params.soloVentas,
      p_solo_admins: Boolean(params.soloAdmins),
      p_solo_usuario_id:
        params.soloUsuarioId && /^[0-9a-f-]{36}$/i.test(params.soloUsuarioId)
          ? params.soloUsuarioId
          : null,
    };
    let { data: ctx, error: errPushCtx } = await esquemaComercio.rpc(
      "com_fn_push_obtener_contexto_envio_staff_v2",
      argsPush
    );
    if (errPushCtx && esFuncionRpcPendienteMigracion(errPushCtx.message)) {
      // Si la migración 20261126000009 aún no se ha aplicado, NO enviar push si era chat privado
      if (params.soloAdmins || params.soloUsuarioId) return;
      const retry = await esquemaComercio.rpc("com_fn_push_obtener_contexto_envio_staff", {
        p_negocio: params.negocio,
        p_token_webhook: params.tokenWebhook ?? null,
        p_excluir_usuario_id: argsPush.p_excluir_usuario_id,
        p_solo_ventas: params.soloVentas,
      });
      ctx = retry.data;
    }

    const miembros: Array<{ usuarioId: string; rol: string }> =
      ctx?.ok && Array.isArray(ctx.miembros) ? ctx.miembros : [];
    const suscripciones: Array<{
      usuarioId: string;
      rol: string;
      endpoint: string;
      p256dh: string;
      auth: string;
    }> = ctx?.ok && Array.isArray(ctx.suscripciones) ? ctx.suscripciones : [];

    // 1. Enviar Web Push nativo a teléfonos/navegadores suscritos (incluso con app cerrada)
    const vapidPub =
      (
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
        process.env.VAPID_PUBLIC_KEY ||
        ctx?.vapidPublicKey ||
        ""
      ).trim();
    const vapidPriv = (process.env.VAPID_PRIVATE_KEY || ctx?.vapidPrivateKey || "").trim();

    if (vapidPub && vapidPriv && suscripciones.length > 0) {
      const { enviarNotificacionWebPushNativa } = await import(
        "@eco/notificaciones/web-push-nativo"
      );
      await Promise.allSettled(
        suscripciones.map(async (sub) => {
          const refUsuario = `${params.claveRefBase}-${String(sub.usuarioId || "").slice(0, 8)}`;
          const notIdPush = `inapp-${refUsuario}`;
          const urlBase = params.resolverUrlPorRol(String(sub.rol || "OPERADOR"));
          const sep = urlBase.includes("?") ? "&" : "?";
          const urlDestino = `${urlBase}${sep}not_id=${encodeURIComponent(notIdPush)}`;
          const resPush = await enviarNotificacionWebPushNativa(
            {
              endpoint: sub.endpoint,
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
            {
              title: params.titulo,
              body: params.cuerpoPlano.slice(0, 160),
              url: urlDestino,
              notId: notIdPush,
              negocio: params.negocio,
              tag: params.tag,
              icon: "/icons/icon-192.png",
              badge: "/icons/icon-192.png",
              renotify: true,
            },
            {
              publicKey: vapidPub,
              privateKey: vapidPriv,
            }
          );
          if (resPush.suscripcionExpirada) {
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_push_desactivar_suscripcion", {
                p_negocio: params.negocio,
                p_endpoint: sub.endpoint,
              })
            );
          }
        })
      );
    }

    // 2. Registrar en CampanaNotificaciones (IN_APP + PUSH) con urlAccion directa al chat
    if (miembros.length > 0) {
      const { persistirNotificacionesInternasResiliente } = await import(
        "@eco/notificaciones/notificar-usuario"
      );
      const itemsNotif = miembros.flatMap((m) => {
        const urlDestino = params.resolverUrlPorRol(String(m.rol || "OPERADOR"));
        const ref = `${params.claveRefBase}-${m.usuarioId.slice(0, 8)}`;
        return [
          {
            usuarioId: m.usuarioId,
            negocioCode: params.negocio.toUpperCase(),
            canal: "IN_APP" as const,
            titulo: params.titulo,
            contenidoHtml: params.contenidoHtml,
            urlAccion: urlDestino,
            claveReferencia: `inapp-${ref}`,
          },
          {
            usuarioId: m.usuarioId,
            negocioCode: params.negocio.toUpperCase(),
            canal: "PUSH" as const,
            titulo: params.titulo,
            contenidoHtml: params.cuerpoPlano,
            urlAccion: urlDestino,
            claveReferencia: `push-${ref}`,
          },
        ];
      });
      await persistirNotificacionesInternasResiliente(params.negocio, itemsNotif);
    }
  } catch {
    // Nunca interrumpir el flujo conversacional si falla el despacho secundario de notificación
  }
}

export interface PedidoWebConTipoCliente extends PedidoTiendaRegistrado {
  esUsuarioRegistrado: boolean;
}

export interface DatosTableroOmnicanal {
  usuarioActualId: string | null;
  usuarioActualNombre: string;
  esAdminEtiquetas?: boolean;
  esAdminAplicacion?: boolean;
  conversaciones: ConversacionOmnicanal[];
  etiquetas: EtiquetaOmnicanal[];
  respuestasRapidas: RespuestaRapidaOmnicanal[];
  categoriasRespuestas?: CategoriaRespuestaRapidaConfig[];
  equipo: MiembroEquipoOmnicanal[];
  lineasWhatsapp?: LineaWhatsappConfig[];
  usuariosYClientes: ContactoUnificadoOmnicanal[];
  pedidosWeb: PedidoWebConTipoCliente[];
  usandoRespaldoHibrido?: boolean;
  avisoMigracionSql?: string | null;
  /**
   * Total de contactos del directorio cuando el tablero se pide sin la lista
   * (`incluirContactos: false`); la lista llega aparte con obtenerContactosOmnicanalAction.
   */
  totalContactos?: number;
  /**
   * Resumen de pedidos web cuando el tablero se pide sin la lista (`incluirPedidos: false`);
   * la lista llega aparte con obtenerPedidosWebOmnicanalAction.
   */
  resumenPedidosWeb?: {
    total: number;
    deUsuariosRegistrados: number;
    montoTotalVentasUsd: number;
  };
  /** Diagnóstico: milisegundos por etapa al armar el tablero (auth, rpc, pedidos, …). */
  tiemposMs?: Record<string, number>;
}

interface AlmacenRespaldoOmnicanal {
  conversaciones: ConversacionOmnicanal[];
  mensajesPorConversacion: Record<string, MensajeOmnicanal[]>;
  etiquetas: EtiquetaOmnicanal[];
  respuestasRapidas: RespuestaRapidaOmnicanal[];
}

function esFuncionRpcPendienteMigracion(mensajeError?: string | null): boolean {
  const m = String(mensajeError ?? "").toLowerCase();
  return (
    m.includes("com_fn_omnicanal_") ||
    m.includes("could not find the function") ||
    m.includes("pgrst202") ||
    m.includes("pgrst106") ||
    m.includes("invalid schema") ||
    m.includes("schema must be one of") ||
    m.includes("does not exist") ||
    m.includes("invalid input syntax")
  );
}

function esErrorTransitorioSupabase(mensajeError?: string | null): boolean {
  const m = String(mensajeError ?? "").toLowerCase();
  if (!m) return false;
  return (
    m.includes("<!doctype html") ||
    m.includes("<html") ||
    m.includes("cloudflare") ||
    /\berror code 5(?:0[234]|2[0-6])\b/.test(m) ||
    /\b5(?:0[234]|2[0-6])\s*:\s*/.test(m) ||
    m.includes("web server is returning an unknown error") ||
    m.includes("bad gateway") ||
    m.includes("service unavailable") ||
    m.includes("gateway time-out") ||
    m.includes("fetch failed") ||
    m.includes("econnreset") ||
    m.includes("etimedout") ||
    m.includes("socket hang up")
  );
}

function sanitizarMensajeErrorSupabase(
  mensajeError?: string | null,
  respaldo = "Conexión temporalmente inestable con el servidor. Reintenta en unos segundos."
): string {
  const raw = String(mensajeError ?? "").trim();
  if (!raw) return respaldo;
  if (esErrorTransitorioSupabase(raw)) {
    const codMatch = raw.match(/\b(5(?:0[234]|2[0-6]))\b/);
    const cod = codMatch?.[1] ? ` (HTTP ${codMatch[1]})` : "";
    return `Conexión temporalmente inestable con Supabase${cod}. Tus datos están seguros; reintenta en unos segundos.`;
  }
  const sinHtml = raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!sinHtml) return respaldo;
  return sinHtml.length > 220 ? `${sinHtml.slice(0, 217)}…` : sinHtml;
}

function variantesCodigoNegocio(negocioCanonico: string): string[] {
  switch (negocioCanonico) {
    case "tinkay":
      return ["tinkay", "tnk", "TINKAY", "TNK"];
    case "tranqi":
      return ["tranqi", "tranq", "legal", "TRANQI", "TRANQ", "LEGAL"];
    case "fastfix":
      return ["fastfix", "ffh", "FASTFIX", "FFH"];
    case "margaritas":
      return ["margaritas", "mrg", "MARGARITAS", "MRG"];
    default:
      return [negocioCanonico, negocioCanonico.toUpperCase()];
  }
}

async function leerAlmacenRespaldoCfg(negocio: string): Promise<AlmacenRespaldoOmnicanal> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const cliente: any = crearClienteAdmin() ?? (await crearClienteServidor());

    const { data } = await cliente
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", negocio)
      .maybeSingle();

    const detalle = (data?.cfg_detalle_configuracion ?? {}) as Record<string, any>;
    const guardado = (detalle.omnicanal_inbox ?? {}) as Partial<AlmacenRespaldoOmnicanal>;

    return {
      conversaciones: Array.isArray(guardado.conversaciones)
        ? guardado.conversaciones.map((c) => ({
            ...c,
            etiquetasIds: Array.isArray(c?.etiquetasIds) ? c.etiquetasIds : [],
          }))
        : [],
      mensajesPorConversacion:
        guardado.mensajesPorConversacion && typeof guardado.mensajesPorConversacion === "object"
          ? guardado.mensajesPorConversacion
          : {},
      etiquetas:
        Array.isArray(guardado.etiquetas) && guardado.etiquetas.length > 0
          ? guardado.etiquetas
          : ETIQUETAS_OMNICANAL_POR_DEFECTO,
      respuestasRapidas:
        Array.isArray(guardado.respuestasRapidas) && guardado.respuestasRapidas.length > 0
          ? guardado.respuestasRapidas
          : RESPUESTAS_RAPIDAS_POR_DEFECTO,
    };
  } catch {
    return {
      conversaciones: [],
      mensajesPorConversacion: {},
      etiquetas: ETIQUETAS_OMNICANAL_POR_DEFECTO,
      respuestasRapidas: RESPUESTAS_RAPIDAS_POR_DEFECTO,
    };
  }
}

async function escribirAlmacenRespaldoCfg(
  negocio: string,
  almacen: AlmacenRespaldoOmnicanal
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const cliente: any = crearClienteAdmin() ?? (await crearClienteServidor());

    const { data: actual } = await cliente
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_id, cfg_detalle_configuracion")
      .eq("cfg_negocio", negocio)
      .maybeSingle();

    const detallePrevio = (actual?.cfg_detalle_configuracion ?? {}) as Record<string, unknown>;
    const nuevoDetalle = {
      ...detallePrevio,
      omnicanal_inbox: {
        conversaciones: almacen.conversaciones.slice(0, 200),
        mensajesPorConversacion: almacen.mensajesPorConversacion,
        etiquetas: almacen.etiquetas,
        respuestasRapidas: almacen.respuestasRapidas,
      },
    };

    if (actual?.cfg_id) {
      const { error } = await cliente
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .update({ cfg_detalle_configuracion: nuevoDetalle })
        .eq("cfg_id", actual.cfg_id);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al respaldar configuración",
    };
  }
}

function extraerDatosContactoDesdeMensajeWeb(texto: string): {
  correoDetectado?: string;
  telefonoDetectado?: string;
} {
  const matchCorreo = texto.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const matchTel = texto.match(/(?:\+?593[\s-]?9\d{2}[\s-]?\d{3}[\s-]?\d{3}|09\d{2}[\s-]?\d{3}[\s-]?\d{3}|\+\d{10,15})/);
  return {
    correoDetectado: matchCorreo ? matchCorreo[0].trim().toLowerCase() : undefined,
    telefonoDetectado: matchTel ? matchTel[0].replace(/[\s-]+/g, "").trim() : undefined,
  };
}

/**
 * Registra cada interacción del Chat Web (entrada del cliente, respuesta de IA ARIA
 * o evento de compra web) y devuelve si ARIA debe silenciarse porque un vendedor
 * humano tomó el control de la conversación (`EN_ATENCION_ASESORA`).
 */
export async function registrarInteraccionChatWebAction(entrada: {
  negocio: string;
  claveHilo: string;
  fase: "ENTRADA_CLIENTE" | "RESPUESTA_ARIA" | "EVENTO_ORDEN";
  contenido: string;
  metadatos?: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  conversacionId?: string;
  estadoAtencion: EstadoAtencionOmnicanal;
  asesoraNombre?: string | null;
  silenciarAria: boolean;
  error?: string;
}> {
  const neg = normalizarNegocioComercio(entrada.negocio);
  const hilo = (entrada.claveHilo || "").trim().slice(0, 96);
  const texto = (entrada.contenido || "").trim();

  if (!hilo || !texto) {
    return {
      ok: false,
      estadoAtencion: "BOT_ACTIVO",
      silenciarAria: false,
      error: "Conversación o contenido vacío",
    };
  }

  const autoContacto =
    entrada.fase === "ENTRADA_CLIENTE" ? extraerDatosContactoDesdeMensajeWeb(texto) : {};
  const metaBase = entrada.metadatos ?? {};
  const nombreMeta = String(metaBase.nombre_cliente || metaBase.nombre || "").trim();
  const correoMeta =
    String(metaBase.correo || "").trim().toLowerCase() || autoContacto.correoDetectado || "";
  const telMeta =
    String(metaBase.telefono || "").trim() || autoContacto.telefonoDetectado || "";

  const metadatosEfectivos: Record<string, unknown> = {
    ...metaBase,
    canal: "web",
    ...(nombreMeta ? { nombre_cliente: nombreMeta } : {}),
    ...(correoMeta ? { correo: correoMeta } : {}),
    ...(telMeta ? { telefono: telMeta } : {}),
  };

  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_registrar_interaccion_web", {
    p_negocio: neg,
    p_clave_hilo: hilo,
    p_fase: entrada.fase,
    p_contenido: texto,
    p_metadatos: metadatosEfectivos,
  });

  if (!error && data?.ok) {
    const ahoraIso = new Date().toISOString();
    const payloadRt: EventoBroadcastChatWeb = {
      eventoId: String(data.mensaje_id || `${hilo}:${entrada.fase}:${ahoraIso}`),
      claveHilo: hilo,
      conversacionId: String(data.conversacion_id),
      fase: entrada.fase,
      contenido: texto,
      autorNombre:
        entrada.fase === "RESPUESTA_ARIA"
          ? String(entrada.metadatos?.nombre_agente || "ARIA IA")
          : entrada.fase === "EVENTO_ORDEN"
            ? "E-Commerce Web"
            : nombreMeta || null,
      remitenteNombre: nombreMeta || null,
      remitenteCorreo: correoMeta || null,
      remitenteTelefono: telMeta || null,
      estadoAtencion: (data.estado_atencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
      creadoEn: ahoraIso,
    };
    await emitirBroadcastServidorOmnicanal(
      supabase,
      neg,
      "actividad_chat_web",
      payloadRt as unknown as Record<string, unknown>
    );

    if (entrada.fase === "ENTRADA_CLIENTE" && data.conversacion_id) {
      const convIdStr = String(data.conversacion_id);
      const msgIdStr = String(data.mensaje_id || Date.now());
      const nombreVis = nombreMeta || "Visitante Web";
      const extracto = texto.replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "Foto").slice(0, 150);
      await despacharPushYCampanaStaffOmnicanal({
        supabase,
        negocio: neg,
        soloVentas: true,
        titulo: `${nombreVis} · Chat Web`,
        cuerpoPlano: extracto,
        contenidoHtml: `<p><strong>${nombreVis}:</strong> ${extracto}</p>`,
        tag: `wa-conv-${convIdStr}`,
        claveRefBase: `msg-web-${msgIdStr}`,
        resolverUrlPorRol: () =>
          `/panel/conversaciones?chat=${encodeURIComponent(convIdStr)}&msg=${encodeURIComponent(msgIdStr)}`,
      });
    }

    return {
      ok: true,
      conversacionId: String(data.conversacion_id),
      estadoAtencion: (data.estado_atencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
      asesoraNombre: data.asesora_nombre ? String(data.asesora_nombre) : null,
      silenciarAria: Boolean(data.silenciar_aria),
    };
  }

  if (error && !esFuncionRpcPendienteMigracion(error.message)) {
    return {
      ok: false,
      estadoAtencion: "BOT_ACTIVO",
      silenciarAria: false,
      error: error.message,
    };
  }

  // Respaldo híbrido en cfg_negocio mientras se aplica la migración SQL remota
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const almacen = await leerAlmacenRespaldoCfg(neg);
  const ahora = new Date().toISOString();
  let conv = almacen.conversaciones.find((c) => c.canal === "web" && c.claveHilo === hilo);

  if (!conv) {
    const idNuevo =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `cnv-${Date.now()}`;
    conv = {
      id: idNuevo,
      negocio: neg,
      canal: "web",
      claveHilo: hilo,
      remitenteId: user?.id ?? hilo,
      remitenteNombre:
        nombreMeta ||
        user?.email?.split("@")[0] ||
        `Visitante Web #${hilo.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase()}`,
      remitenteCorreo: correoMeta || user?.email || null,
      remitenteTelefono: telMeta || null,
      usuarioId: user?.id ?? null,
      estadoAtencion: "BOT_ACTIVO",
      ultimoMensajeTexto: texto.slice(0, 280),
      ultimoMensajeOrigen:
        entrada.fase === "RESPUESTA_ARIA"
          ? "BOT_ARIA"
          : entrada.fase === "EVENTO_ORDEN"
            ? "SISTEMA"
            : "CLIENTE",
      ultimoMensajeEn: ahora,
      noLeidosAsesora: entrada.fase === "ENTRADA_CLIENTE" ? 1 : 0,
      mensajesClienteConteo: entrada.fase === "ENTRADA_CLIENTE" ? 1 : 0,
      mensajesIaConteo: entrada.fase === "RESPUESTA_ARIA" ? 1 : 0,
      mensajesHumanoConteo: 0,
      creadoEn: ahora,
      etiquetasIds: ["etq-web"],
    };
    almacen.conversaciones.unshift(conv);
  } else {
    if (nombreMeta && conv.remitenteNombre.startsWith("Visitante Web")) {
      conv.remitenteNombre = nombreMeta;
    }
    if (correoMeta && !conv.remitenteCorreo) {
      conv.remitenteCorreo = correoMeta;
    }
    if (telMeta && !conv.remitenteTelefono) {
      conv.remitenteTelefono = telMeta;
    }
    if (user?.id && !conv.usuarioId) {
      conv.usuarioId = user.id;
    }
    const pideHumano =
      entrada.fase === "ENTRADA_CLIENTE" &&
      /(hablar con (un |una )?(asesor|humano|persona|vendedor)|atencion humana|reclamo|queja)/i.test(
        texto
      );
    if (pideHumano && conv.estadoAtencion !== "EN_ATENCION_ASESORA") {
      conv.estadoAtencion = "ESCALADO_HUMANO";
      conv.motivoEscalamiento = "Solicitud directa de atención humana";
    }
    conv.ultimoMensajeTexto = texto.slice(0, 280);
    conv.ultimoMensajeEn = ahora;
    if (entrada.fase === "ENTRADA_CLIENTE") {
      conv.ultimoMensajeOrigen = "CLIENTE";
      conv.noLeidosAsesora = (conv.noLeidosAsesora || 0) + 1;
      conv.mensajesClienteConteo = (conv.mensajesClienteConteo || 0) + 1;
    } else if (entrada.fase === "RESPUESTA_ARIA") {
      conv.ultimoMensajeOrigen = "BOT_ARIA";
      conv.mensajesIaConteo = (conv.mensajesIaConteo || 0) + 1;
    } else {
      conv.ultimoMensajeOrigen = "SISTEMA";
      conv.noLeidosAsesora = (conv.noLeidosAsesora || 0) + 1;
    }
  }

  const listaMsgs = almacen.mensajesPorConversacion[conv.id] ?? [];
  listaMsgs.push({
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    origen:
      entrada.fase === "RESPUESTA_ARIA"
        ? "BOT_ARIA"
        : entrada.fase === "EVENTO_ORDEN"
          ? "SISTEMA"
          : "CLIENTE",
    autorNombre:
      entrada.fase === "RESPUESTA_ARIA"
        ? String(entrada.metadatos?.nombre_agente || "ARIA IA")
        : entrada.fase === "EVENTO_ORDEN"
          ? "E-Commerce Web"
          : conv.remitenteNombre,
    contenido: texto,
    tipoContenido: entrada.fase === "EVENTO_ORDEN" ? "ORDEN_WEB" : "TEXTO",
    estadoEntrega: "ENVIADO",
    detalle: entrada.metadatos,
    creadoEn: ahora,
  });
  almacen.mensajesPorConversacion[conv.id] = listaMsgs;

  await escribirAlmacenRespaldoCfg(neg, almacen);

  const payloadFallbackRt: EventoBroadcastChatWeb = {
    eventoId: `fb-${hilo}-${entrada.fase}-${ahora}`,
    claveHilo: hilo,
    conversacionId: conv.id.startsWith("cnv-") ? null : conv.id,
    fase: entrada.fase,
    contenido: texto,
    autorNombre:
      entrada.fase === "RESPUESTA_ARIA"
        ? String(entrada.metadatos?.nombre_agente || "ARIA IA")
        : entrada.fase === "EVENTO_ORDEN"
          ? "E-Commerce Web"
          : conv.remitenteNombre,
    remitenteNombre: conv.remitenteNombre,
    remitenteCorreo: conv.remitenteCorreo ?? null,
    remitenteTelefono: conv.remitenteTelefono ?? null,
    estadoAtencion: conv.estadoAtencion,
    creadoEn: ahora,
  };
  await emitirBroadcastServidorOmnicanal(
    supabase,
    neg,
    "actividad_chat_web",
    payloadFallbackRt as unknown as Record<string, unknown>
  );

  return {
    ok: true,
    conversacionId: conv.id,
    estadoAtencion: conv.estadoAtencion,
    asesoraNombre: conv.asesoraNombre ?? null,
    silenciarAria: conv.estadoAtencion === "EN_ATENCION_ASESORA",
  };
}

/**
 * Permite al widget de Chat Web del cliente sincronizar en vivo cualquier
 * respuesta enviada por un vendedor humano desde la Consola Omnicanal.
 */
export async function sincronizarHiloPublicoChatWebAction(
  negocio: string,
  claveHilo: string
): Promise<{
  ok: boolean;
  existe: boolean;
  estadoAtencion: EstadoAtencionOmnicanal;
  asesoraNombre?: string | null;
  mensajesHumanos: Array<{
    id: string;
    autorNombre: string;
    contenido: string;
    creadoEn: string;
  }>;
}> {
  const neg = normalizarNegocioComercio(negocio);
  const hilo = (claveHilo || "").trim();
  if (!hilo) {
    return { ok: true, existe: false, estadoAtencion: "BOT_ACTIVO", mensajesHumanos: [] };
  }

  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_sincronizar_hilo_publico", {
    p_negocio: neg,
    p_clave_hilo: hilo,
  });

  if (!error && data?.ok) {
    return {
      ok: true,
      existe: Boolean(data.existe),
      estadoAtencion: (data.estado_atencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
      asesoraNombre: data.asesora_nombre ? String(data.asesora_nombre) : null,
      mensajesHumanos: Array.isArray(data.mensajes_humanos) ? data.mensajes_humanos : [],
    };
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  const conv = almacen.conversaciones.find((c) => c.canal === "web" && c.claveHilo === hilo);
  if (!conv) {
    return { ok: true, existe: false, estadoAtencion: "BOT_ACTIVO", mensajesHumanos: [] };
  }

  const msgs = (almacen.mensajesPorConversacion[conv.id] ?? [])
    .filter((m) => m.origen === "ASESORA_HUMANA")
    .map((m) => ({
      id: m.id,
      autorNombre: m.autorNombre || conv.asesoraNombre || "Asesor Comercial",
      contenido: m.contenido,
      creadoEn: m.creadoEn,
    }));

  return {
    ok: true,
    existe: true,
    estadoAtencion: conv.estadoAtencion,
    asesoraNombre: conv.asesoraNombre ?? null,
    mensajesHumanos: msgs,
  };
}

/**
 * Obtiene el Tablero Unificado de Ventas Omnicanal:
 * - Conversaciones en vivo (Web + conectores futuros WhatsApp/IG/FB/TikTok)
 * - Equipo de ventas con carga activa
 * - Etiquetas personalizables y Mensajes Predeterminados (/atajos)
 * - Usuarios registrados en la web + Compradores invitados (No Registrados)
 * - Todas las compras y proformas realizadas desde la web
 */
/**
 * Tablero de la consola de chats.
 *
 * `incluirContactos: false` (usado por Tinkay): NO envía el directorio completo de
 * clientes (nombre, correo, teléfono, identificación, montos) al navegador. Cada
 * conversación lleva solo su `contactoVinculado` y el tablero trae `totalContactos`.
 * Sin la opción, el comportamiento es el de siempre (otras marcas).
 */
export async function obtenerTableroOmnicanalAction(
  negocio: string,
  opciones?: { incluirContactos?: boolean; incluirPedidos?: boolean }
): Promise<{ ok: true; datos: DatosTableroOmnicanal } | { ok: false; error: string }> {
  const res = await obtenerTableroOmnicanalCompleto(negocio);
  if (!res.ok) return res;
  let datos = res.datos;
  if (opciones?.incluirContactos === false) datos = recortarContactosTableroOmnicanal(datos);
  if (opciones?.incluirPedidos === false) datos = recortarPedidosTableroOmnicanal(datos);
  return { ok: true, datos };
}

/**
 * Pedidos web completos, pedidos solo al abrir Compras, Estadísticas o la ficha de un
 * cliente. Mismos permisos que el tablero.
 */
export async function obtenerPedidosWebOmnicanalAction(
  negocio: string
): Promise<{ ok: true; pedidos: PedidoWebConTipoCliente[] } | { ok: false; error: string }> {
  const res = await obtenerTableroOmnicanalCompleto(negocio);
  if (!res.ok) return res;
  return { ok: true, pedidos: res.datos.pedidosWeb };
}

/**
 * Sin la lista completa de pedidos web (~500 KB en Tinkay): cada conversación lleva
 * solo sus compras vinculadas (mismo emparejamiento que la consola).
 */
function recortarPedidosTableroOmnicanal(datos: DatosTableroOmnicanal): DatosTableroOmnicanal {
  const pedidos = datos.pedidosWeb;
  const conversaciones = datos.conversaciones.map((c) => ({
    ...c,
    comprasVinculadas: emparejarComprasConConversacion(c, pedidos) as PedidoWebConTipoCliente[],
  }));
  const deUsuariosRegistrados = pedidos.filter((p) => Boolean(p.esUsuarioRegistrado)).length;
  const montoTotalVentasUsd =
    Math.round(
      pedidos
        .filter((p) => p.estado !== "CANCELADO" && p.estado !== "NO_ACEPTADA")
        .reduce((acc, p) => acc + (Number(p.total) || 0), 0) * 100
    ) / 100;
  return {
    ...datos,
    conversaciones,
    pedidosWeb: [],
    resumenPedidosWeb: { total: pedidos.length, deUsuariosRegistrados, montoTotalVentasUsd },
  };
}

/**
 * Directorio completo de contactos, pedido solo cuando el usuario abre una vista
 * que lo necesita (Clientes, Estadísticas). Mismos permisos que el tablero.
 */
export async function obtenerContactosOmnicanalAction(
  negocio: string
): Promise<{ ok: true; contactos: ContactoUnificadoOmnicanal[] } | { ok: false; error: string }> {
  const res = await obtenerTableroOmnicanalCompleto(negocio);
  if (!res.ok) return res;
  return { ok: true, contactos: res.datos.usuariosYClientes };
}

function recortarContactosTableroOmnicanal(datos: DatosTableroOmnicanal): DatosTableroOmnicanal {
  const contactos = datos.usuariosYClientes;
  const porUsuario = new Map<string, ContactoUnificadoOmnicanal>();
  const porCliente = new Map<string, ContactoUnificadoOmnicanal>();
  const porCorreo = new Map<string, ContactoUnificadoOmnicanal>();
  for (const u of contactos) {
    if (u.usuarioId && !porUsuario.has(u.usuarioId)) porUsuario.set(u.usuarioId, u);
    if (u.clienteId && !porCliente.has(u.clienteId)) porCliente.set(u.clienteId, u);
    const correo = (u.correo || "").trim().toLowerCase();
    if (correo && !porCorreo.has(correo)) porCorreo.set(correo, u);
  }
  const conversaciones = datos.conversaciones.map((c) => {
    const correo = (c.remitenteCorreo || "").trim().toLowerCase();
    const vinculado =
      (c.usuarioId ? porUsuario.get(c.usuarioId) : undefined) ??
      (c.clienteId ? porCliente.get(c.clienteId) : undefined) ??
      (correo ? porCorreo.get(correo) : undefined) ??
      null;
    return { ...c, contactoVinculado: vinculado };
  });
  return {
    ...datos,
    conversaciones,
    usuariosYClientes: [],
    totalContactos: contactos.length,
  };
}

async function obtenerTableroOmnicanalCompleto(
  negocio: string
): Promise<{ ok: true; datos: DatosTableroOmnicanal } | { ok: false; error: string }> {
  const tiemposMs: Record<string, number> = {};
  let marcaMs = Date.now();
  const inicioMs = marcaMs;
  const marcar = (etapa: string) => {
    const ahora = Date.now();
    tiemposMs[etapa] = ahora - marcaMs;
    marcaMs = ahora;
  };
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    marcar("auth");
    if (!user) {
      return { ok: false, error: "Inicia sesión en el portal para acceder al monitoreo de ventas." };
    }

    // Los pedidos se piden en paralelo con la RPC del tablero (antes se esperaban antes de
    // empezarla, sumando ambos tiempos en cada recarga).
    const pedidosEnCurso = obtenerPedidosTiendaAction(neg)
      .catch(() => ({
        ok: false as const,
        pedidos: [] as PedidoTiendaRegistrado[],
      }))
      .finally(() => {
        tiemposMs.pedidosDesdeInicio = Date.now() - inicioMs;
      });
    const dbCfgCat: any = crearClienteAdmin() ?? supabase;
    const [resPerfilActual, resCfgCat] = await Promise.all([
      supabase
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma")
        .eq("usu_id", user.id)
        .maybeSingle(),
      Promise.resolve(
        dbCfgCat
          .schema("comun_configuracion")
          .from("cfg_negocio")
          .select("cfg_detalle_configuracion")
          .eq("cfg_negocio", neg)
          .maybeSingle()
      ).catch(() => ({ data: null })),
    ]);
    const categoriasRespuestasCfg = normalizarCategoriasRespuestasConfig(
      (resCfgCat?.data?.cfg_detalle_configuracion as Record<string, unknown> | undefined)
        ?.categorias_respuestas_rapidas
    );

    const usuarioActualNombre =
      [resPerfilActual.data?.usu_nombres, resPerfilActual.data?.usu_apellidos]
        .filter(Boolean)
        .join(" ")
        .trim() ||
      resPerfilActual.data?.usu_correo ||
      user.email ||
      "Tú";

    const esquemaComercio = supabase.schema("comun_comercio") as any;

    marcar("perfil");
    let { data: rpcTablero, error: errRpc } = await esquemaComercio.rpc(
      "com_fn_omnicanal_obtener_tablero",
      { p_negocio: neg }
    );
    if (errRpc && esErrorTransitorioSupabase(errRpc.message)) {
      await new Promise((r) => setTimeout(r, 700));
      const reintentoRpc = await esquemaComercio.rpc("com_fn_omnicanal_obtener_tablero", {
        p_negocio: neg,
      });
      rpcTablero = reintentoRpc.data;
      errRpc = reintentoRpc.error;
    }
    marcar("rpcTablero");
    const resPedidos = await pedidosEnCurso;
    marcar("esperaPedidos");
    const pedidosBase = resPedidos.ok ? resPedidos.pedidos : [];

    if (!errRpc && rpcTablero?.ok) {
      const contactos: ContactoUnificadoOmnicanal[] = Array.isArray(rpcTablero.usuariosYClientes)
        ? rpcTablero.usuariosYClientes.map((u: any) => ({
            ...u,
            etiquetasIds: Array.isArray(u?.etiquetasIds) ? u.etiquetasIds : [],
          }))
        : [];
      let conversacionesNormalizadas: ConversacionOmnicanal[] = Array.isArray(
        rpcTablero.conversaciones
      )
        ? rpcTablero.conversaciones.map((c: any) => ({
            ...c,
            etiquetasIds: Array.isArray(c?.etiquetasIds) ? c.etiquetasIds : [],
            datosVenta:
              c?.datosVenta && typeof c.datosVenta === "object"
                ? (c.datosVenta as DatosVentaConversacion)
                : {},
            cierre:
              c?.cierre && typeof c.cierre === "object"
                ? (c.cierre as DatosCierreConversacion)
                : null,
            fichaCliente:
              c?.fichaCliente && typeof c.fichaCliente === "object"
                ? (c.fichaCliente as FichaClienteOmnicanal)
                : null,
            puenteOmnicanal:
              c?.puenteOmnicanal && typeof c.puenteOmnicanal === "object"
                ? (c.puenteOmnicanal as PuenteOmnicanalCliente)
                : null,
          }))
        : [];

      // Enriquecimiento resiliente de fichaCliente y puenteOmnicanal incluso antes de aplicar migración SQL
      if (
        conversacionesNormalizadas.length > 0 &&
        conversacionesNormalizadas.every((c) => !c.fichaCliente && !c.puenteOmnicanal)
      ) {
        try {
          const dbAux: any = crearClienteAdmin() ?? supabase;
          const idsUuid = conversacionesNormalizadas
            .map((c) => c.id)
            .filter((id) => /^[0-9a-f-]{36}$/i.test(id));
          if (idsUuid.length > 0) {
            const { data: filasDet } = await dbAux
              .schema("comun_agentes")
              .from("agc_conversacion")
              .select("cnv_id, cnv_detalle_conversacion")
              .in("cnv_id", idsUuid);
            if (Array.isArray(filasDet) && filasDet.length > 0) {
              const mapaDet = new Map<string, Record<string, any>>();
              for (const f of filasDet) {
                if (f?.cnv_id && f.cnv_detalle_conversacion && typeof f.cnv_detalle_conversacion === "object") {
                  mapaDet.set(String(f.cnv_id), f.cnv_detalle_conversacion as Record<string, any>);
                }
              }
              conversacionesNormalizadas = conversacionesNormalizadas.map((c) => {
                const det = mapaDet.get(c.id);
                if (!det) return c;
                return {
                  ...c,
                  fichaCliente:
                    det.ficha_cliente && typeof det.ficha_cliente === "object"
                      ? (det.ficha_cliente as FichaClienteOmnicanal)
                      : c.fichaCliente ?? null,
                  puenteOmnicanal:
                    det.puente_omnicanal && typeof det.puente_omnicanal === "object"
                      ? (det.puente_omnicanal as PuenteOmnicanalCliente)
                      : c.puenteOmnicanal ?? null,
                };
              });
            }
          }
        } catch {
          // Ignorar si falla enriquecimiento opcional
        }
      }

      // Último humano que respondió (lo mantiene un trigger en cnv_detalle_conversacion.ultimo_humano).
      try {
        const dbUlt: any = crearClienteAdmin() ?? supabase;
        const idsUlt = conversacionesNormalizadas
          .map((c) => c.id)
          .filter((id) => /^[0-9a-f-]{36}$/i.test(id));
        if (idsUlt.length > 0) {
          const { data: filasUlt } = await dbUlt
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_id, ultimo_humano:cnv_detalle_conversacion->ultimo_humano")
            .in("cnv_id", idsUlt);
          if (Array.isArray(filasUlt) && filasUlt.length > 0) {
            const mapaUlt = new Map<string, { nombre: string | null; en: string | null; usuarioId: string | null }>();
            for (const f of filasUlt) {
              const u = f?.ultimo_humano;
              if (!f?.cnv_id || !u || typeof u !== "object") continue;
              mapaUlt.set(String(f.cnv_id), {
                nombre: u.nombre ? String(u.nombre) : null,
                en: u.en ? String(u.en) : null,
                usuarioId: u.usuario_id ? String(u.usuario_id) : null,
              });
            }
            const nombresEquipo = new Map<string, string>(
              (Array.isArray(rpcTablero.equipo) ? rpcTablero.equipo : [])
                .filter((m: any) => m?.usuarioId && m?.nombre)
                .map((m: any) => [String(m.usuarioId), String(m.nombre)] as [string, string])
            );
            conversacionesNormalizadas = conversacionesNormalizadas.map((c) => {
              const u = mapaUlt.get(c.id);
              if (!u) return c;
              return {
                ...c,
                ultimoHumanoNombre: (u.usuarioId ? nombresEquipo.get(u.usuarioId) : null) ?? u.nombre,
                ultimoHumanoEn: u.en,
              };
            });
          }
        }
      } catch {
        // Sin dato de último humano si la migración aún no está aplicada.
      }

      marcar("detalleConversaciones");
      conversacionesNormalizadas = propagarFichaClienteEntreCanales(conversacionesNormalizadas);

      const pedidosWeb: PedidoWebConTipoCliente[] = pedidosBase.map((p) => ({
        ...p,
        esUsuarioRegistrado: esPedidoUsuarioRegistrado(p, contactos),
      }));

      const contactosEnriquecidos = enriquecerContactosConFichaCliente(
        enriquecerContactosConPedidos(contactos, pedidosWeb),
        conversacionesNormalizadas
      );
      const miembroActual = Array.isArray(rpcTablero.equipo)
        ? rpcTablero.equipo.find((m: any) => m?.usuarioId === user.id)
        : null;
      const esAdminEtiquetasInferido =
        typeof rpcTablero.esAdminEtiquetas === "boolean"
          ? rpcTablero.esAdminEtiquetas
          : Boolean(resPerfilActual.data?.usu_superadmin_plataforma) ||
            ["SUPERADMIN", "ADMINISTRADOR", "ADMIN", "OPERADOR"].includes(
              String(miembroActual?.rol || "").toUpperCase()
            );
      const esAdminAplicacionInferido =
        typeof rpcTablero.esAdminAplicacion === "boolean"
          ? rpcTablero.esAdminAplicacion
          : Boolean(resPerfilActual.data?.usu_superadmin_plataforma) ||
            (neg === "tinkay" &&
              String(resPerfilActual.data?.usu_correo || user.email || "")
                .trim()
                .toLowerCase() === "tinkay.uio@gmail.com") ||
            ["SUPERADMIN", "ADMINISTRADOR", "ADMIN"].includes(
              String(miembroActual?.rol || "").toUpperCase()
            );

      const etiquetasFiltradas = (
        Array.isArray(rpcTablero.etiquetas) && rpcTablero.etiquetas.length > 0
          ? rpcTablero.etiquetas
          : ETIQUETAS_OMNICANAL_POR_DEFECTO
      ).filter(
        (e: any) => e?.slug !== "origen-whatsapp" && e?.slug !== "origen-web"
      );

      marcar("enriquecerJs");
      // Proyectar comentarios públicos de Facebook / Instagram (`agc_comentario_meta`)
      // agrupados por (canal + autor) en 1 solo hilo cronológico en Bandeja de Chats
      try {
        const { data: dataCmm } = await esquemaComercio.rpc(
          "com_fn_omnicanal_listar_comentarios_meta",
          { p_negocio: neg, p_limite: 80 }
        );
        const itemsCmm = Array.isArray(dataCmm?.items)
          ? (dataCmm.items as import("./omnicanal").RegistroComentarioMetaOmnicanal[])
          : [];
        if (itemsCmm.length > 0) {
          const gruposPorAutor = new Map<
            string,
            import("./omnicanal").RegistroComentarioMetaOmnicanal[]
          >();
          for (const it of itemsCmm) {
            const canalCmm = it.canal === "instagram" ? "instagram" : "facebook";
            const autorClave = (it.autorNombre || it.comentarioExternoId || it.id)
              .trim()
              .toLowerCase()
              .replace(/\s+/g, "-");
            const keyGrupo = `${canalCmm}:${autorClave}`;
            const lista = gruposPorAutor.get(keyGrupo);
            if (lista) lista.push(it);
            else gruposPorAutor.set(keyGrupo, [it]);
          }

          const clavesExistentes = new Set(conversacionesNormalizadas.map((c) => c.claveHilo));
          const proyectados: ConversacionOmnicanal[] = [];

          for (const [keyGrupo, listaGrupo] of gruposPorAutor.entries()) {
            const ordenados = [...listaGrupo].sort(
              (a, b) => new Date(b.creadoEn || 0).getTime() - new Date(a.creadoEn || 0).getTime()
            );
            const reciente = ordenados[0]!;
            const clave = `cmm:${keyGrupo}`;
            if (clavesExistentes.has(clave)) continue;

            const canalCmm = reciente.canal === "instagram" ? "instagram" : "facebook";
            const respondidos = ordenados.filter(
              (x) => Boolean(x.respuestaPublica && x.respuestaPublica.trim())
            );
            const ultimoConResp = respondidos[0] ?? null;
            const hayError = ordenados.some((x) => x.estado === "ERROR");
            const detReciente =
              reciente.detalle && typeof reciente.detalle === "object"
                ? (reciente.detalle as Record<string, any>)
                : null;
            const estadoGuardadoRaw = String(detReciente?.estado_atencion || "").toUpperCase();
            const estadoAtencionCmm: EstadoAtencionOmnicanal =
              estadoGuardadoRaw === "CERRADO" ||
              estadoGuardadoRaw === "EN_ATENCION_ASESORA" ||
              estadoGuardadoRaw === "ESCALADO_HUMANO" ||
              estadoGuardadoRaw === "BOT_ACTIVO"
                ? (estadoGuardadoRaw as EstadoAtencionOmnicanal)
                : hayError
                  ? "ESCALADO_HUMANO"
                  : "BOT_ACTIVO";
            const cierreCmm =
              estadoAtencionCmm === "CERRADO" &&
              detReciente?.cierre &&
              typeof detReciente.cierre === "object"
                ? (detReciente.cierre as DatosCierreConversacion)
                : null;
            const previa =
              reciente.respuestaPublica && reciente.respuestaPublica.trim()
                ? `💬 ${reciente.textoComentario} → ${reciente.respuestaPublica}`
                : ultimoConResp
                  ? `💬 ${reciente.textoComentario} · última resp: ${ultimoConResp.respuestaPublica}`
                  : `💬 ${reciente.textoComentario}`;

            proyectados.push({
              id: `cmm-${encodeURIComponent(keyGrupo)}`,
              negocio: neg,
              canal: canalCmm,
              claveHilo: clave,
              remitenteId: reciente.comentarioExternoId || reciente.id,
              remitenteNombre:
                reciente.autorNombre?.trim() ||
                (canalCmm === "instagram" ? "Usuario Instagram" : "Usuario Facebook"),
              estadoAtencion: estadoAtencionCmm,
              cierre: cierreCmm,
              ultimoMensajeTexto: previa.slice(0, 220),
              ultimoMensajeOrigen:
                reciente.respuestaPublica && reciente.respuestaPublica.trim()
                  ? "BOT_ARIA"
                  : "CLIENTE",
              ultimoMensajeEn: reciente.creadoEn,
              noLeidosAsesora: estadoAtencionCmm === "CERRADO" ? 0 : hayError ? 1 : 0,
              mensajesClienteConteo: ordenados.length,
              mensajesIaConteo: respondidos.length,
              mensajesHumanoConteo: 0,
              creadoEn: ordenados[ordenados.length - 1]?.creadoEn || reciente.creadoEn,
              etiquetasIds: [],
            });
          }

          if (proyectados.length > 0) {
            conversacionesNormalizadas = [...conversacionesNormalizadas, ...proyectados].sort(
              (a, b) =>
                new Date(b.ultimoMensajeEn || 0).getTime() -
                new Date(a.ultimoMensajeEn || 0).getTime()
            );
          }
        }
      } catch {
        // Si RPC aún no existe, continuar sin bloquear la bandeja
      }
      marcar("comentariosMeta");
      tiemposMs.total = Date.now() - inicioMs;

      return {
        ok: true,
        datos: {
          tiemposMs,
          usuarioActualId: user.id,
          usuarioActualNombre,
          esAdminEtiquetas: esAdminEtiquetasInferido,
          esAdminAplicacion: esAdminAplicacionInferido,
          conversaciones: conversacionesNormalizadas,
          etiquetas: etiquetasFiltradas,
          respuestasRapidas:
            Array.isArray(rpcTablero.respuestasRapidas) && rpcTablero.respuestasRapidas.length > 0
              ? rpcTablero.respuestasRapidas
              : RESPUESTAS_RAPIDAS_POR_DEFECTO,
          categoriasRespuestas: categoriasRespuestasCfg,
          equipo: Array.isArray(rpcTablero.equipo) ? rpcTablero.equipo : [],
          lineasWhatsapp: Array.isArray(rpcTablero.lineasWhatsapp)
            ? (rpcTablero.lineasWhatsapp as LineaWhatsappConfig[])
            : [],
          usuariosYClientes: contactosEnriquecidos,
          pedidosWeb,
        },
      };
    }

    if (rpcTablero && rpcTablero.ok === false) {
      return { ok: false, error: String(rpcTablero.error || "Acceso no autorizado") };
    }

    // Si Supabase/Cloudflare devolvió un error transitorio (520/502/503/504/red) y no falta ninguna migración,
    // devolver error limpio sin activar el respaldo vacío ni mostrar el aviso de SQL pendiente.
    if (errRpc && !esFuncionRpcPendienteMigracion(errRpc.message)) {
      return {
        ok: false,
        error: sanitizarMensajeErrorSupabase(
          errRpc.message,
          "No se pudo actualizar los chats por un fallo temporal de conexión. Reintenta en unos segundos."
        ),
      };
    }

    // Respaldo resiliente (sin service_role requerido): usa crearClienteAdmin() ?? supabase
    const adminDb: any = crearClienteAdmin() ?? supabase;
    const codigos = variantesCodigoNegocio(neg);

    const [
      almacen,
      resMembresias,
      resClientes,
      resConvsTabla,
      resEtiquetasTabla,
      resRespuestasTabla,
      resConvEtqTabla,
    ] = await Promise.all([
      leerAlmacenRespaldoCfg(neg),
      Promise.resolve(
        adminDb
          .schema("comun_seguridad")
          .from("seg_membresia")
          .select(
            "mem_usuario_id, mem_rol, mem_creado_en, seg_usuario(usu_id, usu_nombres, usu_apellidos, usu_correo, usu_whatsapp, usu_cedula, usu_autorizacion_whatsapp, usu_superadmin_plataforma, usu_detalle_usuario)"
          )
          .in("mem_negocio", codigos)
          .eq("mem_estado", "ACTIVO")
      ).catch(() => ({ data: null })),
      Promise.resolve(
        adminDb
          .schema("comun_comercio")
          .from("com_cliente")
          .select("*")
          .eq("cli_negocio", neg)
          .is("cli_eliminado_en", null)
          .limit(300)
      ).catch(() => ({ data: null })),
      Promise.resolve(
        adminDb
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("*")
          .eq("cnv_negocio", neg)
          .is("cnv_eliminado_en", null)
          .order("cnv_ultimo_mensaje_en", { ascending: false })
          .limit(250)
      ).catch(() => ({ data: null })),
      Promise.resolve(
        adminDb
          .schema("comun_agentes")
          .from("agc_etiqueta")
          .select("*")
          .eq("etq_negocio", neg)
          .eq("etq_activo", true)
          .is("etq_eliminado_en", null)
          .order("etq_orden", { ascending: true })
      ).catch(() => ({ data: null })),
      Promise.resolve(
        adminDb
          .schema("comun_agentes")
          .from("agc_respuesta_rapida")
          .select("*")
          .eq("rrp_negocio", neg)
          .eq("rrp_activo", true)
          .is("rrp_eliminado_en", null)
          .order("rrp_atajo", { ascending: true })
      ).catch(() => ({ data: null })),
      Promise.resolve(
        adminDb
          .schema("comun_agentes")
          .from("agc_conversacion_etiqueta")
          .select("cet_conversacion_id, cet_etiqueta_id")
          .is("cet_eliminado_en", null)
      ).catch(() => ({ data: null })),
    ]);

    const membresias = Array.isArray(resMembresias?.data) ? resMembresias.data : [];
    const clientesTabla = Array.isArray(resClientes?.data) ? resClientes.data : [];
    const convsTabla = Array.isArray(resConvsTabla?.data) ? resConvsTabla.data : null;
    const etiquetasTabla = Array.isArray(resEtiquetasTabla?.data) ? resEtiquetasTabla.data : null;
    const respuestasTabla = Array.isArray(resRespuestasTabla?.data) ? resRespuestasTabla.data : null;
    const convEtqTabla = Array.isArray(resConvEtqTabla?.data) ? resConvEtqTabla.data : [];

    const mapaEtqPorConv = new Map<string, string[]>();
    for (const rel of convEtqTabla) {
      if (!rel?.cet_conversacion_id || !rel?.cet_etiqueta_id) continue;
      const arr = mapaEtqPorConv.get(String(rel.cet_conversacion_id)) ?? [];
      arr.push(String(rel.cet_etiqueta_id));
      mapaEtqPorConv.set(String(rel.cet_conversacion_id), arr);
    }

    const nombresUsuariosMap = new Map<string, string>();
    const equipo: MiembroEquipoOmnicanal[] = [];
    const contactosMap = new Map<string, ContactoUnificadoOmnicanal>();

    for (const m of membresias) {
      const u = Array.isArray(m.seg_usuario) ? m.seg_usuario[0] : m.seg_usuario;
      if (!u?.usu_id) continue;
      const esSuperAdminCorreo =
        Boolean(u.usu_superadmin_plataforma) ||
        (neg === "tinkay" &&
          String(u.usu_correo || "")
            .trim()
            .toLowerCase() === "tinkay.uio@gmail.com");
      const rol = esSuperAdminCorreo
        ? "SUPERADMIN"
        : String(m.mem_rol || "CLIENTE").toUpperCase();
      const detalleUsu =
        u.usu_detalle_usuario && typeof u.usu_detalle_usuario === "object"
          ? (u.usu_detalle_usuario as Record<string, any>)
          : {};
      const regNegocio = detalleUsu.registros_negocio?.[neg] ?? {};
      const nombreCompleto =
        [regNegocio.nombres || u.usu_nombres, regNegocio.apellidos || u.usu_apellidos]
          .filter(Boolean)
          .join(" ")
          .trim() ||
        u.usu_correo ||
        "Usuario";

      nombresUsuariosMap.set(String(u.usu_id), nombreCompleto);

      if (
        ["VENTAS", "VENDEDOR", "ASESOR", "OPERADOR", "ADMINISTRADOR", "ADMIN", "SUPERADMIN"].includes(
          rol
        )
      ) {
        equipo.push({
          usuarioId: u.usu_id,
          nombre: nombreCompleto,
          correo: u.usu_correo || "",
          avatarUrl: typeof detalleUsu.foto === "string" ? detalleUsu.foto : null,
          rol,
          chatsActivos: 0,
        });
      }

      contactosMap.set(`usu:${u.usu_id}`, {
        claveUnica: `usu:${u.usu_id}`,
        usuarioId: u.usu_id,
        clienteId: null,
        tipoCuenta: "USUARIO_REGISTRADO",
        nombre: nombreCompleto,
        correo: u.usu_correo || null,
        telefono: String(regNegocio.whatsapp || u.usu_whatsapp || "").trim() || null,
        identificacion: u.usu_cedula || null,
        autorizaWhatsapp: Boolean(
          regNegocio.autorizacion_whatsapp ?? u.usu_autorizacion_whatsapp
        ),
        rolNegocio: rol,
        totalCompras: 0,
        montoAcumulado: 0,
        creadoEn: m.mem_creado_en || new Date().toISOString(),
        etiquetasIds: [],
      });
    }

    const conversacionesFinales: ConversacionOmnicanal[] =
      convsTabla !== null
        ? convsTabla
            .filter((c: any) => c.cnv_canal !== "interno")
            .map((c: any) => ({
              id: String(c.cnv_id),
              secuencial: Number(c.cnv_secuencial) || undefined,
              negocio: String(c.cnv_negocio || neg),
              canal: (c.cnv_canal as ConversacionOmnicanal["canal"]) || "web",
              claveHilo: String(c.cnv_clave_hilo || ""),
              remitenteId: String(c.cnv_remitente_id || ""),
              remitenteNombre: String(c.cnv_remitente_nombre || "Visitante Web"),
              remitenteCorreo: c.cnv_remitente_correo ?? null,
              remitenteTelefono: c.cnv_remitente_telefono ?? null,
              usuarioId: c.cnv_usuario_id ?? null,
              clienteId: c.cnv_cliente_id ?? null,
              estadoAtencion:
                (c.cnv_estado_atencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
              asesoraAsignadaId: c.cnv_asesora_asignada_id ?? null,
              asesoraNombre: c.cnv_asesora_asignada_id
                ? nombresUsuariosMap.get(String(c.cnv_asesora_asignada_id)) ?? null
                : null,
              ultimoHumanoNombre: c.cnv_detalle_conversacion?.ultimo_humano?.usuario_id
                ? nombresUsuariosMap.get(String(c.cnv_detalle_conversacion.ultimo_humano.usuario_id)) ??
                  (c.cnv_detalle_conversacion?.ultimo_humano?.nombre
                    ? String(c.cnv_detalle_conversacion.ultimo_humano.nombre)
                    : null)
                : c.cnv_detalle_conversacion?.ultimo_humano?.nombre
                  ? String(c.cnv_detalle_conversacion.ultimo_humano.nombre)
                  : null,
              ultimoHumanoEn: c.cnv_detalle_conversacion?.ultimo_humano?.en
                ? String(c.cnv_detalle_conversacion.ultimo_humano.en)
                : null,
              ultimoMensajeTexto: c.cnv_ultimo_mensaje_texto ?? null,
              ultimoMensajeOrigen: c.cnv_ultimo_mensaje_origen ?? null,
              ultimoMensajeEn: c.cnv_ultimo_mensaje_en || c.cnv_creado_en || new Date().toISOString(),
              noLeidosAsesora: Number(c.cnv_no_leidos_asesora) || 0,
              mensajesClienteConteo: Number(c.cnv_mensajes_cliente_conteo) || 0,
              mensajesIaConteo: Number(c.cnv_mensajes_ia_conteo) || 0,
              mensajesHumanoConteo: Number(c.cnv_mensajes_humano_conteo) || 0,
              motivoEscalamiento: c.cnv_motivo_escalamiento ?? null,
              recordatorioEn: c.cnv_recordatorio_en ?? null,
              recordatorioNota: c.cnv_recordatorio_nota ?? null,
              ventana24hExpiraEn: c.cnv_ventana_24h_expira_en ?? null,
              creadoEn: c.cnv_creado_en || new Date().toISOString(),
              etiquetasIds: mapaEtqPorConv.get(String(c.cnv_id)) ?? [],
              datosVenta:
                c.cnv_detalle_conversacion?.datos_venta &&
                typeof c.cnv_detalle_conversacion.datos_venta === "object"
                  ? (c.cnv_detalle_conversacion.datos_venta as DatosVentaConversacion)
                  : {},
              cierre:
                c.cnv_detalle_conversacion?.cierre &&
                typeof c.cnv_detalle_conversacion.cierre === "object"
                  ? (c.cnv_detalle_conversacion.cierre as DatosCierreConversacion)
                  : null,
              fichaCliente:
                c.cnv_detalle_conversacion?.ficha_cliente &&
                typeof c.cnv_detalle_conversacion.ficha_cliente === "object"
                  ? (c.cnv_detalle_conversacion.ficha_cliente as FichaClienteOmnicanal)
                  : null,
              puenteOmnicanal:
                c.cnv_detalle_conversacion?.puente_omnicanal &&
                typeof c.cnv_detalle_conversacion.puente_omnicanal === "object"
                  ? (c.cnv_detalle_conversacion.puente_omnicanal as PuenteOmnicanalCliente)
                  : null,
            }))
        : almacen.conversaciones;

    const conversacionesPropagadas = propagarFichaClienteEntreCanales(conversacionesFinales);

    for (const miembro of equipo) {
      miembro.chatsActivos = conversacionesFinales.filter(
        (c) => c.asesoraAsignadaId === miembro.usuarioId && c.estadoAtencion !== "CERRADO"
      ).length;
    }

    const etiquetasFinales: EtiquetaOmnicanal[] = (
      etiquetasTabla && etiquetasTabla.length > 0
        ? etiquetasTabla.map((e: any) => ({
            id: String(e.etq_id),
            slug: String(e.etq_slug || ""),
            nombre: String(e.etq_nombre || ""),
            color: String(e.etq_color || "#2563EB"),
            icono: String(e.etq_icono || "🏷️"),
            orden: Number(e.etq_orden) || 0,
          }))
        : almacen.etiquetas
    ).filter((e: EtiquetaOmnicanal) => e.slug !== "origen-whatsapp" && e.slug !== "origen-web");

    const respuestasFinales: RespuestaRapidaOmnicanal[] =
      respuestasTabla && respuestasTabla.length > 0
        ? respuestasTabla.map((r: any) => ({
            id: String(r.rrp_id),
            atajo: String(r.rrp_atajo || ""),
            titulo: String(r.rrp_titulo || ""),
            categoria: String(r.rrp_categoria || "Ventas"),
            contenido: String(r.rrp_contenido || ""),
            usoConteo: Number(r.rrp_uso_conteo) || 0,
            botonTexto: r.rrp_detalle_respuesta?.boton_texto
              ? String(r.rrp_detalle_respuesta.boton_texto)
              : null,
            botonUrl: r.rrp_detalle_respuesta?.boton_url
              ? String(r.rrp_detalle_respuesta.boton_url)
              : null,
            imagenUrl: r.rrp_detalle_respuesta?.imagen_url
              ? String(r.rrp_detalle_respuesta.imagen_url)
              : null,
            preguntasCliente: normalizarPreguntasCliente(r.rrp_detalle_respuesta?.preguntas_cliente ?? []),
            clicsConteo: 0,
          }))
        : almacen.respuestasRapidas;

    for (const c of clientesTabla) {
      const correoNorm = String(c.cli_correo || "").trim().toLowerCase();
      const existentePorCorreo = Array.from(contactosMap.values()).find(
        (item) => correoNorm && (item.correo || "").trim().toLowerCase() === correoNorm
      );
      if (existentePorCorreo) {
        existentePorCorreo.clienteId = c.cli_id;
        existentePorCorreo.identificacion = c.cli_identificacion || existentePorCorreo.identificacion;
        existentePorCorreo.totalCompras = Number(c.cli_total_compras) || 0;
        existentePorCorreo.montoAcumulado = Number(c.cli_monto_acumulado) || 0;
        existentePorCorreo.ultimaCompraEn = c.cli_ultima_compra_en;
        existentePorCorreo.tieneCredito = Boolean(c.cli_tiene_credito);
        existentePorCorreo.etiquetaCredito = c.cli_etiqueta_credito || null;
        continue;
      }

      if (!c.cli_usuario_id) {
        contactosMap.set(`cli:${c.cli_id}`, {
          claveUnica: `cli:${c.cli_id}`,
          usuarioId: null,
          clienteId: c.cli_id,
          tipoCuenta: "INVITADO_NO_REGISTRADO",
          nombre: c.cli_nombre || "Comprador Invitado",
          correo: c.cli_correo || null,
          telefono: c.cli_telefono || null,
          identificacion: c.cli_identificacion || null,
          autorizaWhatsapp: false,
          rolNegocio: "INVITADO",
          totalCompras: Number(c.cli_total_compras) || 0,
          montoAcumulado: Number(c.cli_monto_acumulado) || 0,
          ultimaCompraEn: c.cli_ultima_compra_en,
          creadoEn: c.cli_creado_en || new Date().toISOString(),
          etiquetasIds: [],
          tieneCredito: Boolean(c.cli_tiene_credito),
          etiquetaCredito: c.cli_etiqueta_credito || null,
        });
      }
    }

    const contactosBase = Array.from(contactosMap.values());
    const pedidosWeb: PedidoWebConTipoCliente[] = pedidosBase.map((p) => ({
      ...p,
      esUsuarioRegistrado: esPedidoUsuarioRegistrado(p, contactosBase),
    }));

    const rolUsuarioActualFallback = equipo.find((m) => m.usuarioId === user.id)?.rol || "";
    const esAdminEtiquetasFallback =
      Boolean(resPerfilActual.data?.usu_superadmin_plataforma) ||
      ["SUPERADMIN", "ADMINISTRADOR", "ADMIN", "OPERADOR"].includes(
        rolUsuarioActualFallback.toUpperCase()
      );
    const esAdminAplicacionFallback =
      Boolean(resPerfilActual.data?.usu_superadmin_plataforma) ||
      (neg === "tinkay" &&
        String(resPerfilActual.data?.usu_correo || user.email || "")
          .trim()
          .toLowerCase() === "tinkay.uio@gmail.com") ||
      ["SUPERADMIN", "ADMINISTRADOR", "ADMIN"].includes(
        rolUsuarioActualFallback.toUpperCase()
      );

    return {
      ok: true,
      datos: {
        usuarioActualId: user.id,
        usuarioActualNombre,
        esAdminEtiquetas: esAdminEtiquetasFallback,
        esAdminAplicacion: esAdminAplicacionFallback,
        conversaciones: conversacionesPropagadas,
        etiquetas: etiquetasFinales,
        respuestasRapidas: respuestasFinales,
        categoriasRespuestas: categoriasRespuestasCfg,
        equipo,
        usuariosYClientes: enriquecerContactosConFichaCliente(
          enriquecerContactosConPedidos(contactosBase, pedidosWeb),
          conversacionesPropagadas
        ),
        pedidosWeb,
        usandoRespaldoHibrido: convsTabla === null,
        avisoMigracionSql:
          convsTabla === null && errRpc ? sanitizarMensajeErrorSupabase(errRpc.message) : null,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizarMensajeErrorSupabase(
        err instanceof Error ? err.message : null,
        "No se pudo cargar el tablero de monitoreo de conversaciones."
      ),
    };
  }
}

function claveIdentidadCruzadaConversacion(c: ConversacionOmnicanal): string[] {
  const claves: string[] = [];
  if (c.usuarioId) claves.push(`usu:${c.usuarioId}`);
  const tel = normalizarTelefonoOmnicanal(c.remitenteTelefono);
  if (tel.length >= 9) claves.push(`tel:${tel.slice(-9)}`);
  const cor = (c.remitenteCorreo || "").trim().toLowerCase();
  if (cor) claves.push(`cor:${cor}`);
  const refWeb = (c.puenteOmnicanal?.refWeb || "").trim().toUpperCase();
  if (refWeb) claves.push(`ref:${refWeb}`);
  return claves;
}

function propagarFichaClienteEntreCanales(
  conversaciones: ConversacionOmnicanal[]
): ConversacionOmnicanal[] {
  if (conversaciones.length <= 1) return conversaciones;
  const mejorFichaPorClave = new Map<string, FichaClienteOmnicanal>();

  for (const c of conversaciones) {
    const fc = c.fichaCliente;
    if (
      !fc ||
      (!fc.calificacionEstrellas &&
        !fc.notasCliente &&
        !fc.nombrePersonalizado &&
        !fc.clasificacionContacto &&
        !fc.tieneCredito)
    ) {
      continue;
    }
    for (const k of claveIdentidadCruzadaConversacion(c)) {
      const prev = mejorFichaPorClave.get(k);
      if (
        !prev ||
        String(fc.actualizadoEn || "") >= String(prev.actualizadoEn || "")
      ) {
        mejorFichaPorClave.set(k, fc);
      }
    }
  }

  if (mejorFichaPorClave.size === 0) return conversaciones;

  return conversaciones.map((c) => {
    const tienePropia = Boolean(
      c.fichaCliente &&
        (c.fichaCliente.calificacionEstrellas ||
          c.fichaCliente.notasCliente ||
          c.fichaCliente.nombrePersonalizado ||
          c.fichaCliente.clasificacionContacto ||
          c.fichaCliente.tieneCredito)
    );
    if (tienePropia) {
      const nombreNuevo =
        c.fichaCliente?.nombrePersonalizado &&
        c.fichaCliente.nombrePersonalizado.trim() &&
        c.remitenteNombre !== c.fichaCliente.nombrePersonalizado.trim()
          ? c.fichaCliente.nombrePersonalizado.trim()
          : c.remitenteNombre;
      const clasifNueva =
        c.fichaCliente?.clasificacionContacto ?? c.contactoClasificacion ?? null;
      const tieneCredNuevo = Boolean(c.tieneCredito || c.fichaCliente?.tieneCredito);
      const etiquetaCredNueva = c.etiquetaCredito ?? c.fichaCliente?.etiquetaCredito ?? null;
      if (
        nombreNuevo !== c.remitenteNombre ||
        clasifNueva !== c.contactoClasificacion ||
        tieneCredNuevo !== Boolean(c.tieneCredito) ||
        etiquetaCredNueva !== (c.etiquetaCredito ?? null)
      ) {
        return {
          ...c,
          remitenteNombre: nombreNuevo,
          contactoClasificacion: clasifNueva,
          tieneCredito: tieneCredNuevo,
          etiquetaCredito: etiquetaCredNueva,
        };
      }
      return c;
    }

    for (const k of claveIdentidadCruzadaConversacion(c)) {
      const compartida = mejorFichaPorClave.get(k);
      if (compartida) {
        return {
          ...c,
          remitenteNombre:
            compartida.nombrePersonalizado?.trim() || c.remitenteNombre,
          contactoClasificacion:
            compartida.clasificacionContacto ?? c.contactoClasificacion ?? null,
          tieneCredito: Boolean(c.tieneCredito || compartida.tieneCredito),
          etiquetaCredito: c.etiquetaCredito ?? compartida.etiquetaCredito ?? null,
          fichaCliente: compartida,
        };
      }
    }
    return c;
  });
}

function enriquecerContactosConFichaCliente(
  contactos: ContactoUnificadoOmnicanal[],
  conversaciones: ConversacionOmnicanal[]
): ContactoUnificadoOmnicanal[] {
  if (contactos.length === 0 || conversaciones.length === 0) return contactos;
  return contactos.map((ct) => {
    const telCt = normalizarTelefonoOmnicanal(ct.telefono);
    const corCt = (ct.correo || "").trim().toLowerCase();
    const convMatch = conversaciones.find((cv) => {
      if (!cv.fichaCliente) return false;
      if (ct.usuarioId && cv.usuarioId === ct.usuarioId) return true;
      if (corCt && (cv.remitenteCorreo || "").trim().toLowerCase() === corCt) return true;
      const telCv = normalizarTelefonoOmnicanal(cv.remitenteTelefono);
      return telCt.length >= 9 && telCv.length >= 9 && telCt.slice(-9) === telCv.slice(-9);
    });
    if (!convMatch?.fichaCliente) return ct;
    const fc = convMatch.fichaCliente;
    return {
      ...ct,
      nombre: fc.nombrePersonalizado?.trim() || ct.nombre,
      calificacionEstrellas: fc.calificacionEstrellas ?? ct.calificacionEstrellas ?? null,
      notasCliente: fc.notasCliente ?? ct.notasCliente ?? null,
      clasificacionContacto:
        fc.clasificacionContacto ??
        (convMatch.contactoClasificacion as ClasificacionContactoFicha | null) ??
        ct.clasificacionContacto ??
        null,
      prioridadDelivery: fc.prioridadDelivery ?? ct.prioridadDelivery ?? null,
      tieneCredito: Boolean(ct.tieneCredito || convMatch.tieneCredito || fc.tieneCredito),
      etiquetaCredito: ct.etiquetaCredito ?? convMatch.etiquetaCredito ?? fc.etiquetaCredito ?? null,
    };
  });
}

function enriquecerContactosConPedidos(
  contactos: ContactoUnificadoOmnicanal[],
  pedidos: PedidoWebConTipoCliente[]
): ContactoUnificadoOmnicanal[] {
  const resultado = contactos.map((c) => ({ ...c }));

  for (const ped of pedidos) {
    if (ped.estado === "CANCELADO" || ped.estado === "NO_ACEPTADA") continue;
    const correoPed = (ped.compradorCorreo || "").trim().toLowerCase();
    const telPed = normalizarTelefonoOmnicanal(ped.compradorTelefono);

    let match = resultado.find((c) => {
      if (correoPed && (c.correo || "").trim().toLowerCase() === correoPed) return true;
      if (telPed.length >= 9 && normalizarTelefonoOmnicanal(c.telefono) === telPed) return true;
      return false;
    });

    if (!match) {
      const claveInvitado = `ped:${correoPed || telPed || ped.id}`;
      match = {
        claveUnica: claveInvitado,
        usuarioId: null,
        clienteId: null,
        tipoCuenta: "INVITADO_NO_REGISTRADO",
        nombre: ped.compradorNombre || "Comprador Invitado",
        correo: ped.compradorCorreo || null,
        telefono: ped.compradorTelefono || null,
        identificacion: ped.compradorIdentificacion || null,
        autorizaWhatsapp: Boolean(ped.autorizaWhatsapp),
        rolNegocio: "INVITADO",
        totalCompras: 1,
        montoAcumulado: Number(ped.total) || 0,
        ultimaCompraEn: ped.creadoEn,
        creadoEn: ped.creadoEn,
        etiquetasIds: [],
      };
      resultado.push(match);
    } else if (match.totalCompras === 0) {
      const pedidosDelContacto = pedidos.filter((x) => {
        if (x.estado === "CANCELADO" || x.estado === "NO_ACEPTADA") return false;
        const cx = (x.compradorCorreo || "").trim().toLowerCase();
        const tx = normalizarTelefonoOmnicanal(x.compradorTelefono);
        return (
          (correoPed && cx === correoPed) || (telPed.length >= 9 && tx.length >= 9 && tx === telPed)
        );
      });
      match.totalCompras = pedidosDelContacto.length;
      match.montoAcumulado =
        Math.round(
          pedidosDelContacto.reduce((acc, item) => acc + (Number(item.total) || 0), 0) * 100
        ) / 100;
      match.ultimaCompraEn = pedidosDelContacto[0]?.creadoEn ?? match.ultimaCompraEn;
    }
  }

  return resultado;
}

export async function obtenerMensajesConversacionAction(
  negocio: string,
  conversacionId: string
): Promise<{ ok: true; mensajes: MensajeOmnicanal[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    if (conversacionId.startsWith("cmm-")) {
      const claveDecodificada = decodeURIComponent(conversacionId.slice(4));
      const { data: dataCmm } = await esquemaComercio.rpc(
        "com_fn_omnicanal_listar_comentarios_meta",
        { p_negocio: neg, p_limite: 100 }
      );
      const itemsCmm = Array.isArray(dataCmm?.items)
        ? (dataCmm.items as import("./omnicanal").RegistroComentarioMetaOmnicanal[])
        : [];

      const delHilo = itemsCmm
        .filter((it) => {
          if (it.id === claveDecodificada) return true;
          const canalCmm = it.canal === "instagram" ? "instagram" : "facebook";
          const autorClave = (it.autorNombre || it.comentarioExternoId || it.id)
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "-");
          return `${canalCmm}:${autorClave}` === claveDecodificada;
        })
        .sort((a, b) => new Date(a.creadoEn || 0).getTime() - new Date(b.creadoEn || 0).getTime());

      if (delHilo.length === 0) {
        return { ok: true, mensajes: [] };
      }

      const msgs: MensajeOmnicanal[] = [];
      for (const encontrado of delHilo) {
        const etiquetaRed = encontrado.canal === "instagram" ? "Instagram" : "Facebook";
        msgs.push({
          id: `cmm-in-${encontrado.id}`,
          origen: "CLIENTE",
          autorNombre: encontrado.autorNombre || `Usuario ${etiquetaRed}`,
          contenido: `💬 Comentario en publicación de ${etiquetaRed}:\n${encontrado.textoComentario}`,
          tipoContenido: "TEXTO",
          estadoEntrega: "LEIDO",
          creadoEn: encontrado.creadoEn,
        });

        if (encontrado.respuestaPublica && encontrado.respuestaPublica.trim()) {
          msgs.push({
            id: `cmm-out-${encontrado.id}`,
            origen: "BOT_ARIA",
            autorNombre: `Carolina · Respuesta en ${etiquetaRed}`,
            contenido: encontrado.respuestaPublica.trim(),
            tipoContenido: "TEXTO",
            estadoEntrega: encontrado.estado === "RESPONDIDO" ? "ENVIADO" : "FALLIDO",
            creadoEn: encontrado.creadoEn,
          });
        }

        const detalle = (encontrado.detalle ?? {}) as Record<string, any>;
        const notasExtra: string[] = [];
        if (encontrado.reglaAplicada) {
          notasExtra.push(`Regla: ${encontrado.reglaAplicada}`);
        }
        notasExtra.push(`Estado: ${encontrado.estado}`);
        if (encontrado.respuestaDm && detalle.dm_enviado) {
          notasExtra.push(`📩 DM privado enviado: "${encontrado.respuestaDm}"`);
        } else if (detalle.dm_error) {
          notasExtra.push(`⚠️ DM privado no enviado: ${String(detalle.dm_error)}`);
        }
        if (detalle.error_meta) {
          notasExtra.push(`⚠️ Error Meta: ${String(detalle.error_meta)}`);
        }

        msgs.push({
          id: `cmm-meta-${encontrado.id}`,
          origen: "NOTA_INTERNA",
          autorNombre: "Registro Comentario Meta",
          contenido: notasExtra.join(" · "),
          tipoContenido: "NOTA",
          estadoEntrega: "ENVIADO",
          creadoEn: encontrado.creadoEn,
        });
      }

      return { ok: true, mensajes: msgs };
    }

    if (/^[0-9a-f-]{36}$/i.test(conversacionId)) {
      const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_obtener_mensajes", {
        p_negocio: neg,
        p_conversacion_id: conversacionId,
      });

      if (!error && data?.ok) {
        return { ok: true, mensajes: Array.isArray(data.mensajes) ? data.mensajes : [] };
      }
      if (error && !esFuncionRpcPendienteMigracion(error.message)) {
        return { ok: false, error: error.message };
      }
      if (data && data.ok === false) {
        return { ok: false, error: String(data.error) };
      }
    }

    const almacen = await leerAlmacenRespaldoCfg(neg);
    const conv = almacen.conversaciones.find((c) => c.id === conversacionId);
    if (conv && conv.noLeidosAsesora > 0) {
      conv.noLeidosAsesora = 0;
      await escribirAlmacenRespaldoCfg(neg, almacen);
    }
    return { ok: true, mensajes: almacen.mensajesPorConversacion[conversacionId] ?? [] };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudieron cargar los mensajes.",
    };
  }
}

export async function reaccionarMensajeOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  mensajeId: string;
  emoji: string;
}): Promise<
  | {
      ok: true;
      mensajeId: string;
      emoji: string;
      reacciones: import("./omnicanal").ReaccionMensajeOmnicanal[];
      enviadoWhatsapp: boolean;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    if (
      !/^[0-9a-f-]{36}$/i.test(entrada.conversacionId) ||
      !/^[0-9a-f-]{36}$/i.test(entrada.mensajeId)
    ) {
      return { ok: false, error: "Identificador de conversación o mensaje inválido." };
    }
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_reaccionar_mensaje", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_mensaje_id: entrada.mensajeId,
      p_emoji: entrada.emoji,
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo registrar la reacción.") };
    }

    return {
      ok: true,
      mensajeId: String(data.mensajeId || entrada.mensajeId),
      emoji: String(data.emoji ?? ""),
      reacciones: Array.isArray(data.reacciones) ? data.reacciones : [],
      enviadoWhatsapp: Boolean(data.enviadoWhatsapp),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error enviando reacción al mensaje.",
    };
  }
}

export async function enviarMensajeAsesorOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  contenido: string;
  esNotaInterna?: boolean;
  respuestaRapidaId?: string | null;
  imagenUrl?: string | null;
  documentoUrl?: string | null;
  documentoNombre?: string | null;
  botonUrlTexto?: string | null;
  botonUrlDestino?: string | null;
  botonUrlTitulo?: string | null;
  responderAMensajeId?: string | null;
}): Promise<
  | {
      ok: true;
      mensaje: MensajeOmnicanal;
      estadoAtencion: EstadoAtencionOmnicanal;
      asesoraAsignadaId?: string | null;
      mensajesHumanoConteo: number;
      avisoWhatsApp?: string | null;
      avisoCanal?: string | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const imgUrl = (entrada.imagenUrl || "").trim() || null;
    const docUrl = (entrada.documentoUrl || "").trim() || null;
    const docNombre = (entrada.documentoNombre || "").trim() || null;
    let texto = (entrada.contenido || "").trim();

    if (!texto && !imgUrl && !docUrl) {
      return { ok: false, error: "Escribe un mensaje o selecciona un adjunto antes de enviar." };
    }

    if (!texto) {
      if (docUrl) {
        texto = `📄 [${docNombre || "Documento adjunto"}](${docUrl})`;
      } else if (imgUrl) {
        texto = `![Fotografía adjunta](${imgUrl})`;
      }
    }

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    // Enlaces a la web en chats de WhatsApp: con el código del chat (wref), para que la web muestre
    // "Comprar" por WhatsApp y el cliente vuelva a este mismo chat con su selección.
    if (
      !entrada.esNotaInterna &&
      /tinkay\.net/i.test(texto) &&
      /^[0-9a-f-]{36}$/i.test(entrada.conversacionId)
    ) {
      try {
        const { data: cnvCanal } = await (supabase as any)
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_canal")
          .eq("cnv_id", entrada.conversacionId)
          .maybeSingle();
        if (cnvCanal?.cnv_canal === "whatsapp") {
          texto = anexarWrefEnlacesTinkay(texto, generarCodigoRefWhatsapp(entrada.conversacionId));
        }
      } catch {
        // Enviar sin el código si no se pudo leer el canal.
      }
    }

    if (/^[0-9a-f-]{36}$/i.test(entrada.conversacionId)) {
      const argsBase5 = {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_contenido: texto,
        p_es_nota_interna: Boolean(entrada.esNotaInterna),
        p_respuesta_rapida_id:
          entrada.respuestaRapidaId && /^[0-9a-f-]{36}$/i.test(entrada.respuestaRapidaId)
            ? entrada.respuestaRapidaId
            : null,
      };

      const responderAId =
        !entrada.esNotaInterna &&
        entrada.responderAMensajeId &&
        /^[0-9a-f-]{36}$/i.test(entrada.responderAMensajeId)
          ? entrada.responderAMensajeId
          : null;

      const args11 = {
        ...argsBase5,
        p_imagen_url: imgUrl,
        p_documento_url: docUrl,
        p_documento_nombre: docNombre,
        p_boton_url_texto: entrada.botonUrlTexto?.trim() || null,
        p_boton_url_destino: entrada.botonUrlDestino?.trim() || null,
        p_boton_url_titulo: entrada.botonUrlTitulo?.trim() || null,
      };

      let { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_enviar_mensaje_asesor", {
        ...args11,
        p_responder_a_mensaje_id: responderAId,
      });

      if (error && esFuncionRpcPendienteMigracion(error.message)) {
        const intento11 = await esquemaComercio.rpc("com_fn_omnicanal_enviar_mensaje_asesor", args11);
        data = intento11.data;
        error = intento11.error;
      }

      if (error && esFuncionRpcPendienteMigracion(error.message)) {
        const intento8 = await esquemaComercio.rpc("com_fn_omnicanal_enviar_mensaje_asesor", {
          ...argsBase5,
          p_imagen_url: imgUrl,
          p_documento_url: docUrl,
          p_documento_nombre: docNombre,
        });
        data = intento8.data;
        error = intento8.error;
      }

      if (error && esFuncionRpcPendienteMigracion(error.message)) {
        const intento5 = await esquemaComercio.rpc(
          "com_fn_omnicanal_enviar_mensaje_asesor",
          argsBase5
        );
        data = intento5.data;
        error = intento5.error;
      }

      if (!error && data?.ok) {
        return {
          ok: true,
          mensaje: data.mensaje as MensajeOmnicanal,
          estadoAtencion: (data.estadoAtencion as EstadoAtencionOmnicanal) || "EN_ATENCION_ASESORA",
          asesoraAsignadaId: data.asesoraAsignadaId ? String(data.asesoraAsignadaId) : null,
          mensajesHumanoConteo: Number(data.mensajesHumanoConteo) || 1,
          avisoWhatsApp: data.avisoWhatsApp ? String(data.avisoWhatsApp) : null,
          avisoCanal: data.avisoCanal
            ? String(data.avisoCanal)
            : data.avisoWhatsApp
              ? String(data.avisoWhatsApp)
              : null,
        };
      }
      if (error && !esFuncionRpcPendienteMigracion(error.message)) {
        return { ok: false, error: error.message };
      }
      if (data && data.ok === false) {
        return { ok: false, error: String(data.error) };
      }
    }

    // Respaldo híbrido
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Sesión expirada." };

    const almacen = await leerAlmacenRespaldoCfg(neg);
    const conv = almacen.conversaciones.find((c) => c.id === entrada.conversacionId);
    if (!conv) return { ok: false, error: "Conversación no encontrada." };

    const ahora = new Date().toISOString();
    const msg: MensajeOmnicanal = {
      id: `msg-${Date.now()}`,
      origen: entrada.esNotaInterna ? "NOTA_INTERNA" : "ASESORA_HUMANA",
      autorUsuarioId: user.id,
      autorNombre: user.email?.split("@")[0] || "Asesor",
      contenido: texto,
      tipoContenido: docUrl ? "DOCUMENTO" : imgUrl ? "IMAGEN" : "TEXTO",
      estadoEntrega: "ENVIADO",
      detalle: {
        ...(imgUrl ? { imagen_url: imgUrl } : {}),
        ...(docUrl ? { documento_url: docUrl, documento_nombre: docNombre || "documento" } : {}),
      },
      creadoEn: ahora,
    };

    const lista = almacen.mensajesPorConversacion[conv.id] ?? [];
    lista.push(msg);
    almacen.mensajesPorConversacion[conv.id] = lista;

    if (!entrada.esNotaInterna) {
      conv.estadoAtencion = "EN_ATENCION_ASESORA";
      conv.asesoraAsignadaId = conv.asesoraAsignadaId || user.id;
      conv.asesoraNombre = conv.asesoraNombre || msg.autorNombre;
      conv.ultimoMensajeTexto = texto.slice(0, 280);
      conv.ultimoMensajeOrigen = "ASESORA_HUMANA";
      conv.ultimoMensajeEn = ahora;
      conv.mensajesHumanoConteo = (conv.mensajesHumanoConteo || 0) + 1;
    }

    const resEsc = await escribirAlmacenRespaldoCfg(neg, almacen);
    if (!resEsc.ok) return { ok: false, error: resEsc.error || "No se pudo guardar la respuesta" };

    return {
      ok: true,
      mensaje: msg,
      estadoAtencion: conv.estadoAtencion,
      asesoraAsignadaId: conv.asesoraAsignadaId,
      mensajesHumanoConteo: conv.mensajesHumanoConteo,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al enviar mensaje.",
    };
  }
}

async function buscarFilasComentarioMetaPorHilo(
  adminDb: any,
  negocio: string,
  conversacionId: string
): Promise<Array<{ cmm_id: string; cmm_detalle_comentario: Record<string, any> | null }>> {
  const claveGrupo = decodeURIComponent(conversacionId.slice(4));
  const { data: filas } = await adminDb
    .schema("comun_agentes")
    .from("agc_comentario_meta")
    .select("cmm_id, cmm_canal, cmm_autor_nombre, cmm_comentario_externo_id, cmm_detalle_comentario")
    .eq("cmm_negocio", negocio)
    .is("cmm_eliminado_en", null);

  const lista = Array.isArray(filas) ? filas : [];
  return lista
    .filter((it: any) => {
      const canalCmm = it.cmm_canal === "instagram" ? "instagram" : "facebook";
      const autorClave = String(it.cmm_autor_nombre || it.cmm_comentario_externo_id || it.cmm_id || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");
      return `${canalCmm}:${autorClave}` === claveGrupo;
    })
    .map((it: any) => ({
      cmm_id: String(it.cmm_id),
      cmm_detalle_comentario:
        it.cmm_detalle_comentario && typeof it.cmm_detalle_comentario === "object"
          ? (it.cmm_detalle_comentario as Record<string, any>)
          : {},
    }));
}

export async function actualizarConversacionOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  nuevoEstado?: EstadoAtencionOmnicanal;
  asesoraId?: string | null;
  desasignar?: boolean;
  recordatorioEn?: string | null;
  recordatorioNota?: string | null;
  limpiarRecordatorio?: boolean;
  marcarNoLeido?: boolean;
  motivoCierre?: string | null;
  notaCierre?: string | null;
}): Promise<
  | {
      ok: true;
      estadoAtencion: EstadoAtencionOmnicanal;
      noLeidosAsesora?: number;
      cierre?: DatosCierreConversacion | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    // Hilos proyectados de comentarios públicos de Facebook / Instagram (`cmm-...`)
    if (entrada.conversacionId.startsWith("cmm-")) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
      }
      const claveGrupo = decodeURIComponent(entrada.conversacionId.slice(4));
      const estadoFinal: EstadoAtencionOmnicanal = entrada.nuevoEstado ?? "BOT_ACTIVO";
      const defMotivo = entrada.motivoCierre
        ? obtenerDefinicionMotivoCierre(entrada.motivoCierre)
        : null;
      const ahoraIso = new Date().toISOString();
      const cierreResuelto: DatosCierreConversacion | null =
        estadoFinal === "CERRADO"
          ? {
              motivoCodigo: defMotivo?.codigo || entrada.motivoCierre || "OTRO",
              motivoEtiqueta: defMotivo
                ? `${defMotivo.icono} ${defMotivo.etiqueta}`
                : "Cerrado",
              nota: entrada.notaCierre?.trim() || null,
              cerradoEn: ahoraIso,
            }
          : null;

      const { data: resCmm, error: errUpdCmm } = await esquemaComercio.rpc(
        "com_fn_omnicanal_gestionar_comentario_meta",
        {
          p_negocio: neg,
          p_clave_grupo: claveGrupo,
          p_accion: "ACTUALIZAR",
          p_detalle: {
            estado_atencion: estadoFinal,
            cierre: cierreResuelto,
          },
        }
      );
      if (errUpdCmm) {
        return { ok: false, error: `No se pudo actualizar el comentario: ${errUpdCmm.message}` };
      }
      if (resCmm && resCmm.ok === false) {
        return { ok: false, error: String(resCmm.error || "No se pudo actualizar el comentario.") };
      }

      return {
        ok: true,
        estadoAtencion: estadoFinal,
        noLeidosAsesora: estadoFinal === "CERRADO" ? 0 : undefined,
        cierre: cierreResuelto,
      };
    }

    if (/^[0-9a-f-]{36}$/i.test(entrada.conversacionId)) {
      const argsBase9 = {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_nuevo_estado: entrada.nuevoEstado ?? null,
        p_asesora_id: entrada.asesoraId ?? null,
        p_desasignar: Boolean(entrada.desasignar),
        p_recordatorio_en: entrada.recordatorioEn ?? null,
        p_recordatorio_nota: entrada.recordatorioNota ?? null,
        p_limpiar_recordatorio: Boolean(entrada.limpiarRecordatorio),
        p_marcar_no_leido: Boolean(entrada.marcarNoLeido),
      };

      let { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_actualizar_conversacion", {
        ...argsBase9,
        p_motivo_cierre: entrada.motivoCierre ?? null,
        p_nota_cierre: entrada.notaCierre ?? null,
      });

      if (error && esFuncionRpcPendienteMigracion(error.message)) {
        const intento9 = await esquemaComercio.rpc(
          "com_fn_omnicanal_actualizar_conversacion",
          argsBase9
        );
        data = intento9.data;
        error = intento9.error;
      }

      if (!error && data?.ok) {
        const defMotivo = entrada.motivoCierre
          ? obtenerDefinicionMotivoCierre(entrada.motivoCierre)
          : null;
        const cierreResuelto: DatosCierreConversacion | null =
          data.cierre && typeof data.cierre === "object"
            ? (data.cierre as DatosCierreConversacion)
            : entrada.nuevoEstado === "CERRADO" && defMotivo
              ? {
                  motivoCodigo: defMotivo.codigo,
                  motivoEtiqueta: `${defMotivo.icono} ${defMotivo.etiqueta}`,
                  nota: entrada.notaCierre?.trim() || null,
                  cerradoEn: new Date().toISOString(),
                }
              : null;

        return {
          ok: true,
          estadoAtencion: (data.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
          noLeidosAsesora:
            typeof data.noLeidosAsesora === "number" ? data.noLeidosAsesora : undefined,
          cierre: cierreResuelto,
        };
      }
      if (error && !esFuncionRpcPendienteMigracion(error.message)) {
        return { ok: false, error: error.message };
      }
      if (data && data.ok === false) {
        return { ok: false, error: String(data.error) };
      }
    }

    const almacen = await leerAlmacenRespaldoCfg(neg);
    const conv = almacen.conversaciones.find((c) => c.id === entrada.conversacionId);
    if (!conv) return { ok: false, error: "Conversación no encontrada." };

    if (entrada.nuevoEstado) {
      conv.estadoAtencion = entrada.nuevoEstado;
      if (entrada.nuevoEstado === "CERRADO") {
        const def = obtenerDefinicionMotivoCierre(entrada.motivoCierre);
        conv.cierre = {
          motivoCodigo: def.codigo,
          motivoEtiqueta: `${def.icono} ${def.etiqueta}`,
          nota: entrada.notaCierre?.trim() || null,
          cerradoEn: new Date().toISOString(),
        };
        conv.noLeidosAsesora = 0;
        conv.recordatorioEn = null;
        conv.recordatorioNota = null;
      } else {
        conv.cierre = null;
      }
    }
    if (entrada.desasignar) {
      conv.asesoraAsignadaId = null;
      conv.asesoraNombre = null;
    } else if (entrada.asesoraId) {
      conv.asesoraAsignadaId = entrada.asesoraId;
    }
    if (entrada.limpiarRecordatorio) {
      conv.recordatorioEn = null;
      conv.recordatorioNota = null;
    } else if (entrada.recordatorioEn) {
      conv.recordatorioEn = entrada.recordatorioEn;
      conv.recordatorioNota = entrada.recordatorioNota ?? null;
    }
    if (entrada.marcarNoLeido) {
      conv.noLeidosAsesora = Math.max(conv.noLeidosAsesora || 0, 1);
    }

    const resEsc = await escribirAlmacenRespaldoCfg(neg, almacen);
    if (!resEsc.ok) return { ok: false, error: resEsc.error || "Error al actualizar conversación" };

    return {
      ok: true,
      estadoAtencion: conv.estadoAtencion,
      noLeidosAsesora: conv.noLeidosAsesora,
      cierre: conv.cierre ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al actualizar conversación.",
    };
  }
}

/**
 * Elimina de forma completa una conversación y todos sus mensajes de la Bandeja Omnicanal.
 * Exclusivo para Administradores (`SUPERADMIN` / `ADMINISTRADOR`).
 */
/**
 * Pedidos ligados a un chat (para el diálogo de eliminar chat): cuáles se eliminarían con el chat
 * (no pagados) y cuáles se conservan (pagados, convenio, crédito o ya en taller).
 */
export async function obtenerPedidosChatParaEliminarAction(entrada: {
  negocio: string;
  conversacionId: string;
}): Promise<
  | { ok: true; pedidos: import("./pedidos-conversacion-servidor").PedidoDeChat[] }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const convId = String(entrada.conversacionId || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(convId)) return { ok: true, pedidos: [] };
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
    const db: any = crearClienteAdmin();
    if (!db) return { ok: true, pedidos: [] };
    const { data: cnv } = await db
      .schema("comun_agentes")
      .from("agc_conversacion")
      .select("cnv_detalle_conversacion")
      .eq("cnv_id", convId)
      .eq("cnv_negocio", neg)
      .maybeSingle();
    const { listarPedidosDeConversacion } = await import("./pedidos-conversacion-servidor");
    const pedidos = await listarPedidosDeConversacion(
      db,
      neg,
      convId,
      (cnv?.cnv_detalle_conversacion as any)?.datos_venta ?? null
    );
    return { ok: true, pedidos };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudieron consultar los pedidos." };
  }
}

export async function eliminarConversacionOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  claveHilo?: string | null;
  /** Eliminar también los datos del pedido (panel y pedidos sin pagar). Por defecto sí. */
  eliminarPedidos?: boolean;
}): Promise<
  | {
      ok: true;
      conversacionId: string;
      remitenteNombre?: string;
      pedidosEliminados?: string[];
      pedidosConservados?: string[];
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const convId = String(entrada.conversacionId || "").trim();
    if (!convId) {
      return { ok: false, error: "Conversación no especificada." };
    }
    const eliminarPedidos = entrada.eliminarPedidos !== false;
    let decisionRespaldo: { eliminados: string[]; conservados: string[] } | null = null;

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
    }

    // Si es un hilo efímero en memoria `rt-...`, validar permiso de Administrador y confirmar limpieza
    const codigosNeg = variantesCodigoNegocio(neg);
    const adminDb: any = crearClienteAdmin() ?? supabase;

    const verificarPermisoAdminServidor = async (): Promise<{
      permitido: boolean;
      actorNombre: string;
    }> => {
      const [resUsu, resMem] = await Promise.all([
        adminDb
          .schema("comun_seguridad")
          .from("seg_usuario")
          .select("usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma")
          .eq("usu_id", user.id)
          .maybeSingle(),
        adminDb
          .schema("comun_seguridad")
          .from("seg_membresia")
          .select("mem_rol, seg_membresia_perfil(seg_perfil(per_clave))")
          .eq("mem_usuario_id", user.id)
          .eq("mem_estado", "ACTIVO")
          .in("mem_negocio", codigosNeg),
      ]);

      const u = resUsu?.data;
      const actorNombre =
        [u?.usu_nombres, u?.usu_apellidos].filter(Boolean).join(" ").trim() ||
        u?.usu_correo ||
        user.email ||
        "Administrador";

      if (
        Boolean(u?.usu_superadmin_plataforma) ||
        (neg === "tinkay" &&
          String(u?.usu_correo || user.email || "")
            .trim()
            .toLowerCase() === "tinkay.uio@gmail.com")
      ) {
        return { permitido: true, actorNombre };
      }

      const mems = Array.isArray(resMem?.data) ? resMem.data : [];
      for (const m of mems) {
        const rolBase = String(m?.mem_rol || "").toUpperCase();
        if (["SUPERADMIN", "ADMINISTRADOR", "ADMIN"].includes(rolBase)) {
          return { permitido: true, actorNombre };
        }
        const perfiles = Array.isArray(m?.seg_membresia_perfil) ? m.seg_membresia_perfil : [];
        for (const mp of perfiles) {
          const per = Array.isArray(mp?.seg_perfil) ? mp.seg_perfil[0] : mp?.seg_perfil;
          const clave = String(per?.per_clave || "").toUpperCase();
          if (["SUPERADMIN", "ADMINISTRADOR", "ADMIN"].includes(clave)) {
            return { permitido: true, actorNombre };
          }
        }
      }

      return { permitido: false, actorNombre };
    };

    // Datos del pedido del chat, leídos ANTES de eliminarlo (al eliminar el chat se borra datos_venta).
    let datosVentaPrevios: Record<string, any> | null = null;
    let pedidosDelChat: import("./pedidos-conversacion-servidor").PedidoDeChat[] = [];
    if (/^[0-9a-f-]{36}$/i.test(convId)) {
      try {
        const { data: filaPrev } = await adminDb
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_detalle_conversacion")
          .eq("cnv_id", convId)
          .maybeSingle();
        const dvPrev = (filaPrev?.cnv_detalle_conversacion as any)?.datos_venta;
        datosVentaPrevios = dvPrev && typeof dvPrev === "object" ? { ...dvPrev } : null;
        const { listarPedidosDeConversacion } = await import("./pedidos-conversacion-servidor");
        pedidosDelChat = await listarPedidosDeConversacion(adminDb, neg, convId, datosVentaPrevios);
      } catch {
        pedidosDelChat = [];
      }
    }

    /**
     * Tras eliminar el chat: si se pidió, elimina los pedidos NO pagados del chat (los pagados se
     * conservan siempre); si no se pidió, devuelve los datos del pedido al chat eliminado.
     */
    const aplicarDecisionPedidos = async (): Promise<{ eliminados: string[]; conservados: string[] }> => {
      if (!/^[0-9a-f-]{36}$/i.test(convId)) return { eliminados: [], conservados: [] };
      if (!eliminarPedidos) {
        if (datosVentaPrevios) {
          try {
            const { data: filaPost } = await adminDb
              .schema("comun_agentes")
              .from("agc_conversacion")
              .select("cnv_detalle_conversacion")
              .eq("cnv_id", convId)
              .maybeSingle();
            const detPost = { ...((filaPost?.cnv_detalle_conversacion as Record<string, unknown>) ?? {}) };
            detPost.datos_venta = datosVentaPrevios;
            await adminDb
              .schema("comun_agentes")
              .from("agc_conversacion")
              .update({ cnv_detalle_conversacion: detPost })
              .eq("cnv_id", convId);
          } catch {
            // No bloquear.
          }
        }
        return { eliminados: [], conservados: pedidosDelChat.map((p) => p.codigo) };
      }
      try {
        const { eliminarPedidosNoPagados } = await import("./pedidos-conversacion-servidor");
        const r = await eliminarPedidosNoPagados(adminDb, pedidosDelChat);
        return { eliminados: r.eliminados.map((p) => p.codigo), conservados: r.conservados.map((p) => p.codigo) };
      } catch {
        return { eliminados: [], conservados: pedidosDelChat.map((p) => p.codigo) };
      }
    };

    if (/^[0-9a-f-]{36}$/i.test(convId)) {
      const esquemaComercio = supabase.schema("comun_comercio") as any;
      const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_eliminar_conversacion", {
        p_negocio: neg,
        p_conversacion_id: convId,
      });

      if (!error && data?.ok) {
        // Garantizar limpieza de datos_venta obsoletos incluso antes de ejecutar la migración SQL más reciente
        try {
          const { data: filaDel } = await adminDb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_detalle_conversacion")
            .eq("cnv_id", convId)
            .maybeSingle();
          const detActual =
            filaDel?.cnv_detalle_conversacion &&
            typeof filaDel.cnv_detalle_conversacion === "object"
              ? { ...(filaDel.cnv_detalle_conversacion as Record<string, unknown>) }
              : {};
          if (eliminarPedidos && "datos_venta" in detActual) {
            delete detActual.datos_venta;
            await adminDb
              .schema("comun_agentes")
              .from("agc_conversacion")
              .update({ cnv_detalle_conversacion: detActual })
              .eq("cnv_id", convId);
          }
        } catch {
          // Continuar sin bloquear eliminación
        }

        const decision = await aplicarDecisionPedidos();
        await emitirBroadcastServidorOmnicanal(supabase, neg, "intervencion_asesor", {
          eventoId: `del-${Date.now()}`,
          claveHilo: entrada.claveHilo || "",
          conversacionId: convId,
          estadoAtencion: "CERRADO",
          eliminada: true,
        });
        return {
          ok: true,
          conversacionId: convId,
          remitenteNombre: data.remitenteNombre ? String(data.remitenteNombre) : undefined,
          pedidosEliminados: decision.eliminados,
          pedidosConservados: decision.conservados,
        };
      }

      if (data && data.ok === false) {
        return { ok: false, error: String(data.error) };
      }

      if (error && !esFuncionRpcPendienteMigracion(error.message)) {
        return { ok: false, error: error.message };
      }

      // Respaldo inmediato si la migración 20261117000004 aún no se ha ejecutado en Supabase SQL Editor
      const checkAdmin = await verificarPermisoAdminServidor();
      if (!checkAdmin.permitido) {
        return {
          ok: false,
          error:
            "Permiso denegado: solo un Administrador de la aplicación puede eliminar conversaciones.",
        };
      }

      const ahoraIso = new Date().toISOString();
      await Promise.all([
        Promise.resolve(
          adminDb
            .schema("comun_agentes")
            .from("agc_conversacion_etiqueta")
            .update({ cet_eliminado_en: ahoraIso })
            .eq("cet_conversacion_id", convId)
            .is("cet_eliminado_en", null)
        ).catch(() => null),
        Promise.resolve(
          adminDb
            .schema("comun_agentes")
            .from("agc_mensaje")
            .update({ msg_eliminado_en: ahoraIso, msg_actualizado_en: ahoraIso })
            .eq("msg_conversacion_id", convId)
            .is("msg_eliminado_en", null)
        ).catch(() => null),
      ]);

      const { error: errDelConv } = await adminDb
        .schema("comun_agentes")
        .from("agc_conversacion")
        .update({
          cnv_eliminado_en: ahoraIso,
          cnv_actualizado_en: ahoraIso,
          cnv_no_leidos_asesora: 0,
          cnv_recordatorio_en: null,
          cnv_recordatorio_nota: null,
        })
        .eq("cnv_id", convId)
        .eq("cnv_negocio", neg)
        .neq("cnv_canal", "interno");

      if (errDelConv) {
        return { ok: false, error: errDelConv.message };
      }
      decisionRespaldo = await aplicarDecisionPedidos();
    } else {
      const checkAdmin = await verificarPermisoAdminServidor();
      if (!checkAdmin.permitido) {
        return {
          ok: false,
          error:
            "Permiso denegado: solo un Administrador de la aplicación puede eliminar conversaciones.",
        };
      }
      if (convId.startsWith("cmm-")) {
        const claveGrupo = decodeURIComponent(convId.slice(4));
        const { data: resDelCmm, error: errDelCmm } = await (
          supabase.schema("comun_comercio") as any
        ).rpc("com_fn_omnicanal_gestionar_comentario_meta", {
          p_negocio: neg,
          p_clave_grupo: claveGrupo,
          p_accion: "ELIMINAR",
          p_detalle: {},
        });
        if (errDelCmm) {
          return { ok: false, error: errDelCmm.message };
        }
        if (resDelCmm && resDelCmm.ok === false) {
          return { ok: false, error: String(resDelCmm.error || "No se pudo eliminar el comentario.") };
        }
      }
    }

    // Limpiar también del almacén híbrido si existía copia allí
    const almacen = await leerAlmacenRespaldoCfg(neg);
    if (almacen.conversaciones.some((c) => c.id === convId)) {
      almacen.conversaciones = almacen.conversaciones.filter((c) => c.id !== convId);
      delete almacen.mensajesPorConversacion[convId];
      await escribirAlmacenRespaldoCfg(neg, almacen);
    }

    await emitirBroadcastServidorOmnicanal(supabase, neg, "intervencion_asesor", {
      eventoId: `del-${Date.now()}`,
      claveHilo: entrada.claveHilo || "",
      conversacionId: convId,
      estadoAtencion: "CERRADO",
      eliminada: true,
    });

    return {
      ok: true,
      conversacionId: convId,
      pedidosEliminados: decisionRespaldo?.eliminados ?? [],
      pedidosConservados: decisionRespaldo?.conservados ?? [],
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al eliminar conversación.",
    };
  }
}

export async function guardarEtiquetaOmnicanalAction(entrada: {
  negocio: string;
  id?: string | null;
  nombre: string;
  color: string;
  icono: string;
}): Promise<{ ok: true; etiqueta: EtiquetaOmnicanal } | { ok: false; error: string }> {
  const neg = normalizarNegocioComercio(entrada.negocio);
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_etiqueta", {
    p_negocio: neg,
    p_nombre: entrada.nombre,
    p_color: entrada.color,
    p_icono: entrada.icono,
    p_etiqueta_id: entrada.id && /^[0-9a-f-]{36}$/i.test(entrada.id) ? entrada.id : null,
  });

  if (!error && data?.ok) {
    return { ok: true, etiqueta: data.etiqueta as EtiquetaOmnicanal };
  }
  if (data && data.ok === false) {
    return { ok: false, error: String(data.error) };
  }
  if (error && !esFuncionRpcPendienteMigracion(error.message)) {
    return { ok: false, error: error.message };
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  const slug = entrada.nombre
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const existenteIdx = entrada.id
    ? almacen.etiquetas.findIndex((e) => e.id === entrada.id)
    : -1;
  const nueva: EtiquetaOmnicanal = {
    id: entrada.id || `etq-${slug}-${Date.now()}`,
    slug,
    nombre: entrada.nombre.trim(),
    color: entrada.color || "#2563EB",
    icono: entrada.icono || "🏷️",
    orden: existenteIdx >= 0 ? almacen.etiquetas[existenteIdx]!.orden : almacen.etiquetas.length + 1,
  };
  if (existenteIdx >= 0) almacen.etiquetas[existenteIdx] = nueva;
  else almacen.etiquetas.push(nueva);
  await escribirAlmacenRespaldoCfg(neg, almacen);
  return { ok: true, etiqueta: nueva };
}

export async function eliminarEtiquetaOmnicanalAction(
  negocio: string,
  etiquetaId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const neg = normalizarNegocioComercio(negocio);
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  if (/^[0-9a-f-]{36}$/i.test(etiquetaId)) {
    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_eliminar_etiqueta", {
      p_negocio: neg,
      p_etiqueta_id: etiquetaId,
    });
    if (!error && data?.ok) {
      return { ok: true };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error) };
    }
    if (error && !esFuncionRpcPendienteMigracion(error.message)) {
      return { ok: false, error: error.message };
    }
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  almacen.etiquetas = almacen.etiquetas.filter((e) => e.id !== etiquetaId);
  await escribirAlmacenRespaldoCfg(neg, almacen);
  return { ok: true };
}

export async function guardarDatosVentaOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  datosVenta: DatosVentaConversacion;
  /**
   * Datos guardados antes de este cambio. Si se envían, se deja en el chat una nota interna
   * con lo que cambió y quién lo cambió (autor = usuario de la sesión).
   */
  datosAnteriores?: DatosVentaConversacion | null;
  /** Texto corto del origen del cambio para la nota (ej. "autoguardado"). */
  origenCambio?: string | null;
}): Promise<
  | { ok: true; datosVenta: DatosVentaConversacion; remitenteNombre?: string }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    if (/^[0-9a-f-]{36}$/i.test(entrada.conversacionId)) {
      const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_datos_venta", {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_datos_venta: entrada.datosVenta,
      });
      if (!error && data?.ok) {
        const datosGuardados = (data.datosVenta as DatosVentaConversacion) || entrada.datosVenta;
        // Sincronizar TODOS los campos actualizados en el chat hacia el pedido vinculado (com_orden_taller y com_proforma)
        try {
          const { crearClienteAdmin } = await import("@eco/supabase/servidor");
          const dbSync: any = crearClienteAdmin() ?? supabase;
          // Solo se sincroniza el pedido que el chat trabaja (codigoPedido). Sin número, los campos
          // son de un pedido nuevo y NO deben pisar los pedidos anteriores del cliente.
          const codigoPed = String(datosGuardados?.codigoPedido || "").trim();
          const filtroOr = `ota_codigo.eq.${codigoPed || "__SIN_PEDIDO__"}`;
          const { data: ordenesVinc } = await dbSync
            .schema("comun_comercio")
            .from("com_orden_taller")
            .select("*")
            .eq("ota_negocio", neg)
            .is("ota_eliminado_en", null)
            .or(filtroOr)
            .order("ota_creado_en", { ascending: false })
            .limit(5);

          if (Array.isArray(ordenesVinc) && ordenesVinc.length > 0) {
            // Priorizar coincidencia exacta por codigoPedido; si no hay código, sincronizar la orden activa más reciente
            const listaOrd = ordenesVinc as any[];
            const ordObjetivo = codigoPed
              ? listaOrd.find(
                  (o) =>
                    String(o.ota_codigo || "").trim() === codigoPed &&
                    (!o.ota_conversacion_id || String(o.ota_conversacion_id) === entrada.conversacionId) &&
                    o.ota_estado_taller !== "ANULADO"
                ) ?? null
              : null;

            if (ordObjetivo?.ota_id) {
              const prevDatos = entrada.datosAnteriores ?? null;
              const resolverCampoTxt = (
                nuevoRaw: unknown,
                anteriorRaw: unknown,
                actualEnOrden: string | null | undefined
              ): string => {
                const nuevo = String(nuevoRaw ?? "").trim();
                const anterior = String(anteriorRaw ?? "").trim();
                if (nuevo) return nuevo;
                if (prevDatos && anterior) return "";
                return String(actualEnOrden ?? "").trim();
              };

              const detPrev =
                ordObjetivo.ota_detalle_orden && typeof ordObjetivo.ota_detalle_orden === "object"
                  ? { ...ordObjetivo.ota_detalle_orden }
                  : {};
              const ahoraSync = new Date().toISOString();

              const prodNuevo = resolverCampoTxt(
                datosGuardados.producto,
                prevDatos?.producto,
                ordObjetivo.ota_producto_resumen
              );
              const coloresNuevo = resolverCampoTxt(
                datosGuardados.preferenciasDetalle,
                prevDatos?.preferenciasDetalle,
                ordObjetivo.ota_colores
              );
              const extrasNuevo = resolverCampoTxt(
                datosGuardados.extras,
                prevDatos?.extras,
                ordObjetivo.ota_extras
              );
              const fechaNueva = resolverCampoTxt(
                datosGuardados.fechaEntrega,
                prevDatos?.fechaEntrega,
                String(ordObjetivo.ota_fecha_entrega || "").slice(0, 10)
              ).slice(0, 10);
              const franjaNueva = resolverCampoTxt(
                datosGuardados.franjaHora,
                prevDatos?.franjaHora,
                ordObjetivo.ota_franja_horaria
              );
              const horaNueva = resolverCampoTxt(
                datosGuardados.horaExacta,
                prevDatos?.horaExacta,
                ordObjetivo.ota_hora_especifica
              );
              const salaNueva = resolverCampoTxt(
                datosGuardados.salaServicio,
                prevDatos?.salaServicio,
                ordObjetivo.ota_sala_servicio
              );
              const clienteNuevo = resolverCampoTxt(
                datosGuardados.nombreCliente,
                prevDatos?.nombreCliente,
                ordObjetivo.ota_cliente_solicita
              );
              const mapaNuevo = resolverCampoTxt(
                datosGuardados.ubicacionUrl,
                prevDatos?.ubicacionUrl,
                ordObjetivo.ota_enlace_mapa
              );
              const sectorRepartoNuevo = resolverCampoTxt(
                datosGuardados.sectorReparto,
                prevDatos?.sectorReparto,
                detPrev.sector_reparto
              );
              const fotoRefNueva = resolverCampoTxt(
                datosGuardados.fotoReferenciaUrl,
                prevDatos?.fotoReferenciaUrl,
                detPrev.foto_referencia_url
              );
              const notasEntregaNueva = resolverCampoTxt(
                datosGuardados.notasEntrega,
                prevDatos?.notasEntrega,
                detPrev.instrucciones_entrega
              );
              // Notas del pedido: solo se reescriben las observaciones del taller si cambiaron en el chat
              const cambioNotasPedido =
                String(datosGuardados.notasPedido ?? "").trim() !== String(prevDatos?.notasPedido ?? "").trim() ||
                String(datosGuardados.preferenciasDetalle ?? "").trim() !==
                  String(prevDatos?.preferenciasDetalle ?? "").trim();
              const observacionesNuevas = cambioNotasPedido
                ? componerObservacionesTallerDatosVenta(datosGuardados)
                : String(ordObjetivo.ota_observaciones ?? "").trim();
              // Tarjeta escrita o editada por el cliente en su enlace: el chat no la cambia ni la
              // borra (los campos del chat pueden estar desactualizados). Si la diseñó el equipo,
              // el chat puede cambiar el texto pero no dejarla vacía.
              const metaTarjetaOrden =
                ordObjetivo.ota_tarjeta_metadata && typeof ordObjetivo.ota_tarjeta_metadata === "object"
                  ? (ordObjetivo.ota_tarjeta_metadata as Record<string, unknown>)
                  : {};
              const tarjetaDelCliente = Boolean(metaTarjetaOrden.editado_por_cliente);
              const tarjetaDelEquipo = Boolean(metaTarjetaOrden.editado_por_staff);
              const dedicatoriaOrden = String(ordObjetivo.ota_dedicatoria ?? "").trim();
              const dedicatoriaChat = resolverCampoTxt(
                datosGuardados.dedicatoriaTarjeta,
                prevDatos?.dedicatoriaTarjeta,
                ordObjetivo.ota_dedicatoria
              );
              const dedicatoriaNueva =
                dedicatoriaOrden && (tarjetaDelCliente || (tarjetaDelEquipo && !dedicatoriaChat))
                  ? dedicatoriaOrden
                  : dedicatoriaChat;
              const firmaOrden = String(ordObjetivo.ota_cliente_solicita ?? "").trim();
              const firmaChat = resolverCampoTxt(
                datosGuardados.firmaTarjeta,
                prevDatos?.firmaTarjeta,
                ordObjetivo.ota_cliente_solicita
              );
              const firmaNueva = tarjetaDelCliente && firmaOrden ? firmaOrden : firmaChat;

              // Construir ubicación combinando sector tarifario + dirección si aplica
              const dirChat = String(datosGuardados.direccionReferencia ?? "").trim();
              const dirPrevChat = String(prevDatos?.direccionReferencia ?? "").trim();
              const sectorTarifaChat = String(datosGuardados.sector ?? "").trim();
              const ubicacionCompuestaChat = dirChat
                ? sectorTarifaChat && !dirChat.toLowerCase().includes(sectorTarifaChat.toLowerCase())
                  ? `${sectorTarifaChat} · ${dirChat}`
                  : dirChat
                : "";
              const ubicacionNueva = ubicacionCompuestaChat
                ? ubicacionCompuestaChat
                : prevDatos && dirPrevChat
                  ? ""
                  : String(ordObjetivo.ota_ubicacion_entrega ?? "").trim();

              // Separar nombre y teléfono cuando quienRecibe trae ambos (ej. "Andrea Gonzalez 0998086695")
              const recibeChatRaw = String(datosGuardados.quienRecibe ?? "").trim();
              const recibePrevRaw = String(prevDatos?.quienRecibe ?? "").trim();
              let destNombreNuevo = String(ordObjetivo.ota_destinatario_fallecido ?? "").trim();
              let destTelNuevo = String(detPrev.destinatario_telefono ?? "").trim();
              if (recibeChatRaw) {
                const matchTel = recibeChatRaw.match(/((?:\+?593|0)[\s\-]?\d(?:[\s\-]?\d){7,9})\s*$/);
                if (matchTel && matchTel[1]) {
                  const telLimpio = matchTel[1].replace(/[^\d+]/g, "");
                  const nomSinTel = recibeChatRaw
                    .slice(0, matchTel.index ?? recibeChatRaw.length)
                    .replace(/[\s\-–—:,/·]+$/, "")
                    .trim();
                  if (nomSinTel) destNombreNuevo = nomSinTel;
                  if (telLimpio) destTelNuevo = telLimpio;
                } else {
                  destNombreNuevo = recibeChatRaw;
                }
              } else if (prevDatos && recibePrevRaw) {
                destNombreNuevo = "";
              }
              // El "Para" que escribió el cliente en su tarjeta se conserva
              if (tarjetaDelCliente && String(ordObjetivo.ota_destinatario_fallecido ?? "").trim()) {
                destNombreNuevo = String(ordObjetivo.ota_destinatario_fallecido).trim();
              }

              // Precios y total (solo si cambiaron o están definidos en el chat)
              const pProdChat =
                typeof datosGuardados.precioProducto === "number" && Number.isFinite(datosGuardados.precioProducto)
                  ? datosGuardados.precioProducto
                  : null;
              const pExtrasChat =
                typeof datosGuardados.precioExtras === "number" && Number.isFinite(datosGuardados.precioExtras)
                  ? datosGuardados.precioExtras
                  : null;
              const pEnvioChat =
                typeof datosGuardados.costoEnvio === "number" && Number.isFinite(datosGuardados.costoEnvio)
                  ? datosGuardados.costoEnvio
                  : null;
              const pManualChat =
                typeof datosGuardados.totalManual === "number" && Number.isFinite(datosGuardados.totalManual) && datosGuardados.totalManual > 0
                  ? datosGuardados.totalManual
                  : null;
              const desgPrev =
                detPrev.desglose_valores && typeof detPrev.desglose_valores === "object"
                  ? { ...detPrev.desglose_valores }
                  : {};
              const hayPrecioChat =
                pProdChat != null || pExtrasChat != null || pEnvioChat != null || pManualChat != null;
              const precioProdFinal = pProdChat ?? desgPrev.precioProductoUsd ?? null;
              const precioExtrasFinal = pExtrasChat ?? desgPrev.precioExtrasUsd ?? 0;
              const costoEnvioFinal = pEnvioChat ?? desgPrev.costoEnvioUsd ?? 0;
              const totalCalculadoSync = hayPrecioChat
                ? Number(
                    (
                      pManualChat ??
                      (precioProdFinal ?? 0) + (precioExtrasFinal ?? 0) + (costoEnvioFinal ?? 0)
                    ).toFixed(2)
                  )
                : Number(ordObjetivo.ota_total_usd ?? 0);

              const itemsPrev = Array.isArray(ordObjetivo.ota_items) ? [...ordObjetivo.ota_items] : [];
              const itemsAct =
                itemsPrev.length > 0
                  ? itemsPrev.map((it: any, idx: number) =>
                      idx === 0
                        ? {
                            ...it,
                            ...(prodNuevo && itemsPrev.length === 1 ? { descripcion: prodNuevo } : {}),
                            ...(pProdChat != null && itemsPrev.length === 1 ? { precioUnitario: pProdChat } : {}),
                            ...(fotoRefNueva
                              ? { imagenUrl: fotoRefNueva, fotoReferenciaUrl: fotoRefNueva }
                              : {}),
                          }
                        : it
                    )
                  : [
                      {
                        descripcion: prodNuevo || String(ordObjetivo.ota_producto_resumen || "Arreglo floral"),
                        cantidad: 1,
                        ...(pProdChat != null ? { precioUnitario: pProdChat } : {}),
                        ...(fotoRefNueva
                          ? { imagenUrl: fotoRefNueva, fotoReferenciaUrl: fotoRefNueva }
                          : {}),
                      },
                    ];

              // Registrar cambios en el historial de la orden si hubo diferencias reales
              const cambiosSync: Array<{ campo: string; antes: string; despues: string }> = [];
              const registrarDiffSync = (campo: string, a: unknown, b: unknown) => {
                const sa = String(a ?? "").trim();
                const sb = String(b ?? "").trim();
                if (sa !== sb) cambiosSync.push({ campo, antes: sa || "(vacío)", despues: sb || "(vacío)" });
              };
              registrarDiffSync("Producto", ordObjetivo.ota_producto_resumen, prodNuevo);
              registrarDiffSync("Colores", ordObjetivo.ota_colores, coloresNuevo);
              registrarDiffSync("Extras", ordObjetivo.ota_extras, extrasNuevo);
              registrarDiffSync("Fecha entrega", String(ordObjetivo.ota_fecha_entrega || "").slice(0, 10), fechaNueva);
              registrarDiffSync("Rango horario", ordObjetivo.ota_franja_horaria, franjaNueva);
              registrarDiffSync("Hora exacta", ordObjetivo.ota_hora_especifica, horaNueva);
              registrarDiffSync("Sector reparto", detPrev.sector_reparto, sectorRepartoNuevo);
              registrarDiffSync("Dirección", ordObjetivo.ota_ubicacion_entrega, ubicacionNueva);
              registrarDiffSync("Link Maps", ordObjetivo.ota_enlace_mapa, mapaNuevo);
              registrarDiffSync("Destinatario", ordObjetivo.ota_destinatario_fallecido, destNombreNuevo);
              registrarDiffSync("Tel. destinatario", detPrev.destinatario_telefono, destTelNuevo);
              registrarDiffSync("Comprador", ordObjetivo.ota_cliente_solicita, clienteNuevo);
              registrarDiffSync("Tarjeta", ordObjetivo.ota_dedicatoria, dedicatoriaNueva);
              registrarDiffSync("Foto referencia", detPrev.foto_referencia_url, fotoRefNueva);
              registrarDiffSync("Notas de la entrega", detPrev.instrucciones_entrega, notasEntregaNueva);
              if (cambioNotasPedido) {
                registrarDiffSync("Notas del pedido", ordObjetivo.ota_observaciones, observacionesNuevas);
              }
              if (hayPrecioChat && totalCalculadoSync > 0 && Number(ordObjetivo.ota_total_usd ?? 0) !== totalCalculadoSync) {
                registrarDiffSync(
                  "Total USD",
                  `$${Number(ordObjetivo.ota_total_usd ?? 0).toFixed(2)}`,
                  `$${totalCalculadoSync.toFixed(2)}`
                );
              }

              if (cambiosSync.length > 0 || !ordObjetivo.ota_conversacion_id) {
                const histPrev = Array.isArray(detPrev.historial_cambios_pedido)
                  ? [...detPrev.historial_cambios_pedido]
                  : [];
                if (cambiosSync.length > 0) {
                  histPrev.unshift({
                    fecha: ahoraSync,
                    autor: "Sincronizado desde Chat",
                    rol: "CHAT_VENTAS",
                    nota: entrada.origenCambio ? `Chat (${entrada.origenCambio})` : "Actualizado en Chat de ventas",
                    cambios: cambiosSync,
                  });
                }

                const detOtaActualizado: Record<string, any> = {
                  ...detPrev,
                  conversacion_id: entrada.conversacionId,
                  foto_referencia_url: fotoRefNueva || null,
                  instrucciones_entrega: notasEntregaNueva || null,
                  ...(sectorRepartoNuevo ? { sector_reparto: sectorRepartoNuevo } : {}),
                  ...(destTelNuevo ? { destinatario_telefono: destTelNuevo } : {}),
                  ...(hayPrecioChat
                    ? {
                        desglose_valores: {
                          ...desgPrev,
                          ...(precioProdFinal != null ? { precioProductoUsd: precioProdFinal } : {}),
                          precioExtrasUsd: precioExtrasFinal ?? 0,
                          costoEnvioUsd: costoEnvioFinal ?? 0,
                          totalUsd: totalCalculadoSync > 0 ? totalCalculadoSync : desgPrev.totalUsd,
                        },
                      }
                    : {}),
                  historial_cambios_pedido: histPrev.slice(0, 60),
                  ultima_edicion_en: ahoraSync,
                };

                await dbSync
                  .schema("comun_comercio")
                  .from("com_orden_taller")
                  .update({
                    ...(datosGuardados.clasificacionPedido
                      ? { ota_clasificacion_pedido: datosGuardados.clasificacionPedido }
                      : {}),
                    ota_producto_resumen: prodNuevo || ordObjetivo.ota_producto_resumen,
                    ota_colores: coloresNuevo || null,
                    ...(cambioNotasPedido ? { ota_observaciones: observacionesNuevas || null } : {}),
                    ota_extras: extrasNuevo || null,
                    ...(fechaNueva && /^\d{4}-\d{2}-\d{2}$/.test(fechaNueva)
                      ? { ota_fecha_entrega: fechaNueva }
                      : {}),
                    ota_franja_horaria: franjaNueva || null,
                    ota_hora_especifica: horaNueva || null,
                    ota_sala_servicio: salaNueva || null,
                    ota_cliente_solicita: firmaNueva || clienteNuevo || ordObjetivo.ota_cliente_solicita,
                    ota_destinatario_fallecido: destNombreNuevo || ordObjetivo.ota_destinatario_fallecido,
                    ota_ubicacion_entrega: ubicacionNueva || null,
                    ota_enlace_mapa: mapaNuevo || null,
                    ota_dedicatoria: dedicatoriaNueva || null,
                    ...(hayPrecioChat && totalCalculadoSync > 0 ? { ota_total_usd: totalCalculadoSync } : {}),
                    ota_items: itemsAct,
                    ota_conversacion_id: entrada.conversacionId,
                    ota_detalle_orden: detOtaActualizado,
                    ota_actualizado_en: ahoraSync,
                  })
                  .eq("ota_id", ordObjetivo.ota_id);

                // Si la orden está vinculada a com_proforma, espejar también ahí para que Pedidos tienda muestre el mismo dato
                if (ordObjetivo.ota_proforma_id && /^[0-9a-f-]{36}$/i.test(String(ordObjetivo.ota_proforma_id))) {
                  const { data: prfVinc } = await dbSync
                    .schema("comun_comercio")
                    .from("com_proforma")
                    .select("prf_id, prf_detalle_proforma, prf_cliente_nombre, prf_total")
                    .eq("prf_id", ordObjetivo.ota_proforma_id)
                    .maybeSingle();

                  if (prfVinc?.prf_id) {
                    const detPrfPrev =
                      prfVinc.prf_detalle_proforma && typeof prfVinc.prf_detalle_proforma === "object"
                        ? { ...prfVinc.prf_detalle_proforma }
                        : {};
                    const logPrfPrev =
                      detPrfPrev.logistica_entrega && typeof detPrfPrev.logistica_entrega === "object"
                        ? { ...detPrfPrev.logistica_entrega }
                        : {};
                    const tarPrfPrev =
                      detPrfPrev.tarjeta && typeof detPrfPrev.tarjeta === "object"
                        ? { ...detPrfPrev.tarjeta }
                        : {};
                    const itemsPrfPrev = Array.isArray(detPrfPrev.items) ? [...detPrfPrev.items] : [];
                    const itemsPrfAct =
                      itemsPrfPrev.length > 0
                        ? itemsPrfPrev.map((it: any, idx: number) =>
                            idx === 0
                              ? {
                                  ...it,
                                  ...(prodNuevo && itemsPrfPrev.length === 1 ? { descripcion: prodNuevo } : {}),
                                  ...(fotoRefNueva ? { imagen: fotoRefNueva, imagenUrl: fotoRefNueva } : {}),
                                }
                              : it
                          )
                        : itemsPrfPrev;

                    await dbSync
                      .schema("comun_comercio")
                      .from("com_proforma")
                      .update({
                        ...(clienteNuevo ? { prf_cliente_nombre: clienteNuevo } : {}),
                        ...(hayPrecioChat && totalCalculadoSync > 0 ? { prf_total: totalCalculadoSync } : {}),
                        prf_detalle_proforma: {
                          ...detPrfPrev,
                          conversacion_id: entrada.conversacionId,
                          colores: coloresNuevo || null,
                          extras: extrasNuevo || null,
                          foto_referencia_url: fotoRefNueva || null,
                          ...(detOtaActualizado.desglose_valores
                            ? { desglose_valores: detOtaActualizado.desglose_valores }
                            : {}),
                          historial_cambios_pedido: histPrev.slice(0, 60),
                          logistica_entrega: {
                            ...logPrfPrev,
                            ...(destNombreNuevo ? { destinatario_nombre: destNombreNuevo } : {}),
                            ...(destTelNuevo ? { destinatario_telefono: destTelNuevo } : {}),
                            ...(sectorRepartoNuevo ? { sector_reparto: sectorRepartoNuevo } : {}),
                            ...(ubicacionNueva ? { direccion: ubicacionNueva } : {}),
                            ...(mapaNuevo ? { enlace_mapa: mapaNuevo } : {}),
                            ...(fechaNueva ? { fecha_entrega: fechaNueva } : {}),
                            ...(franjaNueva ? { franja_horaria: franjaNueva } : {}),
                            ...(horaNueva ? { hora_exacta: horaNueva } : {}),
                            ...(salaNueva ? { sala_servicio: salaNueva } : {}),
                            ...(pEnvioChat != null ? { costo_envio_usd: pEnvioChat } : {}),
                          },
                          ...(itemsPrfAct.length > 0 ? { items: itemsPrfAct } : {}),
                          tarjeta: {
                            ...tarPrfPrev,
                            ...(dedicatoriaNueva || datosGuardados.dedicatoriaTarjeta !== undefined
                              ? { mensaje: dedicatoriaNueva || "" }
                              : {}),
                            ...(firmaNueva ? { de: firmaNueva } : {}),
                            ...(destNombreNuevo ? { para: destNombreNuevo } : {}),
                          },
                        },
                        prf_actualizado_en: ahoraSync,
                      })
                      .eq("prf_id", prfVinc.prf_id);
                  }
                }

                try {
                  const { revalidatePath } = await import("next/cache");
                  revalidatePath("/panel/pedidos");
                  revalidatePath("/panel/taller");
                  revalidatePath("/panel/enviar-taller");
                } catch {}
              }
            }
          }
        } catch {
          // No bloquear el guardado de datosVenta si falla la sincronización opcional hacia Pedidos/Taller
        }
        // Log en el chat interno: qué cambió y quién lo cambió (la nota no pausa la IA).
        if (entrada.datosAnteriores) {
          try {
            const lineasCambio = construirLineasCambiosDatosVentaManual(
              entrada.datosAnteriores,
              datosGuardados
            );
            if (lineasCambio.length > 0) {
              await enviarMensajeAsesorOmnicanalAction({
                negocio: neg,
                conversacionId: entrada.conversacionId,
                esNotaInterna: true,
                contenido:
                  `✏️ Datos del pedido actualizados${entrada.origenCambio ? ` (${entrada.origenCambio})` : ""}:\n` +
                  lineasCambio.map((l) => `• ${l}`).join("\n"),
              });
            }
          } catch {
            // El guardado ya se hizo; si la nota falla no se bloquea al operador.
          }
        }
        return {
          ok: true,
          datosVenta: datosGuardados,
          remitenteNombre: data.remitenteNombre ? String(data.remitenteNombre) : undefined,
        };
      }
      if (data && data.ok === false) {
        return { ok: false, error: String(data.error) };
      }
      if (error && !esFuncionRpcPendienteMigracion(error.message)) {
        return { ok: false, error: error.message };
      }
    }

    const almacen = await leerAlmacenRespaldoCfg(neg);
    const conv = almacen.conversaciones.find((c) => c.id === entrada.conversacionId);
    if (conv) {
      conv.datosVenta = entrada.datosVenta;
      await escribirAlmacenRespaldoCfg(neg, almacen);
    }
    return { ok: true, datosVenta: entrada.datosVenta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudieron guardar los campos de venta.",
    };
  }
}

export async function alternarEtiquetaOmnicanalAction(entrada: {
  negocio: string;
  etiquetaId: string;
  conversacionId?: string | null;
  clienteId?: string | null;
}): Promise<{ ok: true; asignada: boolean } | { ok: false; error: string }> {
  const neg = normalizarNegocioComercio(entrada.negocio);
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  if (/^[0-9a-f-]{36}$/i.test(entrada.etiquetaId)) {
    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_alternar_etiqueta", {
      p_negocio: neg,
      p_etiqueta_id: entrada.etiquetaId,
      p_conversacion_id: entrada.conversacionId ?? null,
      p_cliente_id: entrada.clienteId ?? null,
    });

    if (!error && data?.ok) {
      return { ok: true, asignada: Boolean(data.asignada) };
    }
    if (error && !esFuncionRpcPendienteMigracion(error.message)) {
      return { ok: false, error: error.message };
    }
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  const conv = almacen.conversaciones.find((c) => c.id === entrada.conversacionId);
  if (!conv) return { ok: true, asignada: false };

  const yaTiene = conv.etiquetasIds.includes(entrada.etiquetaId);
  conv.etiquetasIds = yaTiene
    ? conv.etiquetasIds.filter((id) => id !== entrada.etiquetaId)
    : [...conv.etiquetasIds, entrada.etiquetaId];
  await escribirAlmacenRespaldoCfg(neg, almacen);
  return { ok: true, asignada: !yaTiene };
}

export async function guardarCategoriasRespuestasOmnicanalAction(entrada: {
  negocio: string;
  categorias: CategoriaRespuestaRapidaConfig[];
  renombrar?: { de: string; a: string } | null;
  eliminarReasignar?: { eliminar: string; destino?: string } | null;
}): Promise<
  | { ok: true; categorias: CategoriaRespuestaRapidaConfig[] }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Inicia sesión para administrar las categorías." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const categoriasNorm = normalizarCategoriasRespuestasConfig(
      entrada.categorias.map((c, idx) => ({
        nombre: c.nombre,
        mostrarEnChat: c.mostrarEnChat,
        orden: idx + 1,
      }))
    );

    const { data: cfgActual, error: errSel } = await db
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_id, cfg_detalle_configuracion")
      .eq("cfg_negocio", neg)
      .maybeSingle();

    if (errSel) {
      return { ok: false, error: errSel.message };
    }

    const detPrev =
      cfgActual?.cfg_detalle_configuracion &&
      typeof cfgActual.cfg_detalle_configuracion === "object"
        ? (cfgActual.cfg_detalle_configuracion as Record<string, unknown>)
        : {};

    if (cfgActual?.cfg_id) {
      const { error: errUpd } = await db
        .schema("comun_configuracion")
        .from("cfg_negocio")
        .update({
          cfg_detalle_configuracion: {
            ...detPrev,
            categorias_respuestas_rapidas: categoriasNorm,
          },
        })
        .eq("cfg_id", cfgActual.cfg_id);
      if (errUpd) {
        return { ok: false, error: errUpd.message };
      }
    }

    if (entrada.renombrar?.de?.trim() && entrada.renombrar?.a?.trim()) {
      const de = entrada.renombrar.de.trim();
      const a = entrada.renombrar.a.trim();
      if (de.toLowerCase() !== a.toLowerCase()) {
        await db
          .schema("comun_agentes")
          .from("agc_respuesta_rapida")
          .update({ rrp_categoria: a })
          .eq("rrp_negocio", neg)
          .ilike("rrp_categoria", de);
      }
    }

    if (entrada.eliminarReasignar?.eliminar?.trim()) {
      const elim = entrada.eliminarReasignar.eliminar.trim();
      const destino = (entrada.eliminarReasignar.destino || "General").trim() || "General";
      await db
        .schema("comun_agentes")
        .from("agc_respuesta_rapida")
        .update({ rrp_categoria: destino })
        .eq("rrp_negocio", neg)
        .ilike("rrp_categoria", elim);
    }

    return { ok: true, categorias: categoriasNorm };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudieron guardar las categorías.",
    };
  }
}

export async function guardarRespuestaRapidaOmnicanalAction(entrada: {
  negocio: string;
  id?: string | null;
  atajo: string;
  titulo: string;
  categoria: string;
  contenido: string;
  botonTexto?: string | null;
  botonUrl?: string | null;
  imagenUrl?: string | null;
  /** Preguntas del cliente que contesta (una por elemento). undefined = no cambiarlas. */
  preguntasCliente?: string[] | null;
}): Promise<
  | { ok: true; respuesta: RespuestaRapidaOmnicanal; aviso?: string }
  | { ok: false; error: string }
> {
  const neg = normalizarNegocioComercio(entrada.negocio);
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;
  const preguntasEnviar =
    entrada.preguntasCliente === undefined || entrada.preguntasCliente === null
      ? undefined
      : normalizarPreguntasCliente(entrada.preguntasCliente);
  let avisoPreguntas: string | undefined;

  const parametrosBase = {
    p_negocio: neg,
    p_atajo: entrada.atajo,
    p_titulo: entrada.titulo,
    p_categoria: entrada.categoria,
    p_contenido: entrada.contenido,
    p_id: entrada.id && /^[0-9a-f-]{36}$/i.test(entrada.id) ? entrada.id : null,
    p_boton_texto: entrada.botonTexto?.trim() || null,
    p_boton_url: entrada.botonUrl?.trim() || null,
    p_imagen_url: entrada.imagenUrl?.trim() || null,
  };
  let { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_respuesta_rapida", {
    ...parametrosBase,
    ...(preguntasEnviar !== undefined ? { p_preguntas_cliente: preguntasEnviar } : {}),
  });
  // Base sin la migración de preguntas frecuentes: guardar igual, sin las preguntas.
  if (error && preguntasEnviar !== undefined && esFuncionRpcPendienteMigracion(error.message)) {
    const sinPreguntas = await esquemaComercio.rpc("com_fn_omnicanal_guardar_respuesta_rapida", parametrosBase);
    data = sinPreguntas.data;
    error = sinPreguntas.error;
    if (!error && data?.ok && preguntasEnviar.length > 0) {
      avisoPreguntas =
        "Se guardó la respuesta, pero las preguntas del cliente necesitan la actualización de la base (migración 20261223000007).";
    }
  }

  if (error && esFuncionRpcPendienteMigracion(error.message)) {
    const intento6 = await esquemaComercio.rpc("com_fn_omnicanal_guardar_respuesta_rapida", {
      p_negocio: neg,
      p_atajo: entrada.atajo,
      p_titulo: entrada.titulo,
      p_categoria: entrada.categoria,
      p_contenido: entrada.contenido,
      p_id: entrada.id && /^[0-9a-f-]{36}$/i.test(entrada.id) ? entrada.id : null,
    });
    data = intento6.data;
    error = intento6.error;
  }

  if (!error && data?.ok) {
    const respuestaGuardada = data.respuesta as RespuestaRapidaOmnicanal;
    return {
      ok: true,
      respuesta: {
        ...respuestaGuardada,
        preguntasCliente: normalizarPreguntasCliente(respuestaGuardada?.preguntasCliente ?? []),
      },
      ...(avisoPreguntas ? { aviso: avisoPreguntas } : {}),
    };
  }
  if (error && !esFuncionRpcPendienteMigracion(error.message)) {
    return { ok: false, error: error.message };
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  const atajoNorm = entrada.atajo.trim().startsWith("/")
    ? entrada.atajo.trim().toLowerCase()
    : `/${entrada.atajo.trim().toLowerCase()}`;
  const item: RespuestaRapidaOmnicanal = {
    id: entrada.id || `rrp-${Date.now()}`,
    atajo: atajoNorm,
    titulo: entrada.titulo.trim() || atajoNorm,
    categoria: entrada.categoria.trim() || "Ventas",
    contenido: entrada.contenido.trim(),
    usoConteo: 0,
    botonTexto: entrada.botonTexto?.trim() || null,
    botonUrl: entrada.botonUrl?.trim() || null,
    imagenUrl: entrada.imagenUrl?.trim() || null,
    preguntasCliente: preguntasEnviar ?? [],
    clicsConteo: 0,
  };
  const idx = almacen.respuestasRapidas.findIndex(
    (r) => r.id === entrada.id || r.atajo.toLowerCase() === atajoNorm
  );
  if (idx >= 0) almacen.respuestasRapidas[idx] = item;
  else almacen.respuestasRapidas.push(item);

  await escribirAlmacenRespaldoCfg(neg, almacen);
  return { ok: true, respuesta: item };
}

export async function eliminarRespuestaRapidaOmnicanalAction(
  negocio: string,
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const neg = normalizarNegocioComercio(negocio);
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  if (/^[0-9a-f-]{36}$/i.test(id)) {
    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_eliminar_respuesta_rapida",
      { p_negocio: neg, p_id: id }
    );
    if (!error && data?.ok) return { ok: true };
    if (error && !esFuncionRpcPendienteMigracion(error.message)) {
      return { ok: false, error: error.message };
    }
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  almacen.respuestasRapidas = almacen.respuestasRapidas.filter((r) => r.id !== id);
  await escribirAlmacenRespaldoCfg(neg, almacen);
  return { ok: true };
}

export async function abrirSeguimientoContactoOmnicanalAction(entrada: {
  negocio: string;
  nombre: string;
  correo?: string | null;
  telefono?: string | null;
  usuarioId?: string | null;
  clienteId?: string | null;
  contextoOrden?: string | null;
}): Promise<{ ok: true; conversacionId: string } | { ok: false; error: string }> {
  const neg = normalizarNegocioComercio(entrada.negocio);
  const { crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const esquemaComercio = supabase.schema("comun_comercio") as any;

  const { data, error } = await esquemaComercio.rpc(
    "com_fn_omnicanal_abrir_seguimiento_contacto",
    {
      p_negocio: neg,
      p_nombre: entrada.nombre,
      p_correo: entrada.correo ?? null,
      p_telefono: entrada.telefono ?? null,
      p_usuario_id:
        entrada.usuarioId && /^[0-9a-f-]{36}$/i.test(entrada.usuarioId) ? entrada.usuarioId : null,
      p_cliente_id:
        entrada.clienteId && /^[0-9a-f-]{36}$/i.test(entrada.clienteId) ? entrada.clienteId : null,
      p_contexto_orden: entrada.contextoOrden ?? null,
    }
  );

  if (!error && data?.ok) {
    return { ok: true, conversacionId: String(data.conversacionId) };
  }
  if (error && !esFuncionRpcPendienteMigracion(error.message)) {
    return { ok: false, error: error.message };
  }

  const almacen = await leerAlmacenRespaldoCfg(neg);
  const correoNorm = (entrada.correo || "").trim().toLowerCase();
  const telNorm = normalizarTelefonoOmnicanal(entrada.telefono);
  let conv = almacen.conversaciones.find(
    (c) =>
      (correoNorm && (c.remitenteCorreo || "").toLowerCase() === correoNorm) ||
      (telNorm.length >= 9 && normalizarTelefonoOmnicanal(c.remitenteTelefono) === telNorm)
  );

  if (!conv) {
    const ahora = new Date().toISOString();
    const nuevoId = `cnv-${Date.now()}`;
    conv = {
      id: nuevoId,
      negocio: neg,
      canal: "web",
      claveHilo: `crm-${Date.now()}`,
      remitenteId: entrada.telefono || entrada.correo || nuevoId,
      remitenteNombre: entrada.nombre || "Cliente Web",
      remitenteCorreo: entrada.correo ?? null,
      remitenteTelefono: entrada.telefono ?? null,
      usuarioId: entrada.usuarioId ?? null,
      clienteId: entrada.clienteId ?? null,
      estadoAtencion: "EN_ATENCION_ASESORA",
      ultimoMensajeTexto: entrada.contextoOrden || "Seguimiento comercial abierto",
      ultimoMensajeOrigen: "SISTEMA",
      ultimoMensajeEn: ahora,
      noLeidosAsesora: 0,
      mensajesClienteConteo: 0,
      mensajesIaConteo: 0,
      mensajesHumanoConteo: 0,
      creadoEn: ahora,
      etiquetasIds: ["etq-seguimiento"],
    };
    almacen.conversaciones.unshift(conv);
    almacen.mensajesPorConversacion[conv.id] = [
      {
        id: `msg-${Date.now()}`,
        origen: "SISTEMA",
        autorNombre: "Ventas",
        contenido: entrada.contextoOrden || "Ficha de seguimiento comercial abierta desde el panel.",
        tipoContenido: entrada.contextoOrden ? "ORDEN_WEB" : "TEXTO",
        estadoEntrega: "ENVIADO",
        creadoEn: ahora,
      },
    ];
    await escribirAlmacenRespaldoCfg(neg, almacen);
  }

  return { ok: true, conversacionId: conv.id };
}

/**
 * Importa las conversaciones previas ejecutadas directamente en la consola de ARIA (/v1/runs)
 * hacia comun_agentes.agc_conversacion y agc_mensaje.
 */
export async function sincronizarHistorialAriaOmnicanalAction(
  negocio: string,
  limite = 80
): Promise<
  | {
      ok: true;
      interaccionesImportadas: number;
      totalConversacionesWhatsApp: number;
    }
  | { ok: false; error: string; requiereTenantKey?: boolean }
> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_sincronizar_historial_aria",
      {
        p_negocio: neg,
        p_limite: Math.max(10, Math.min(150, Number(limite) || 80)),
      }
    );

    if (error) {
      return {
        ok: false,
        error: esFuncionRpcPendienteMigracion(error.message)
          ? "Ejecuta primero la migración 20261116000003_omnicanal_whatsapp_ycloud_orquestacion_e_historial.sql en el SQL Editor de Supabase."
          : error.message,
      };
    }

    if (!data?.ok) {
      return {
        ok: false,
        error: String(data?.error || "No se pudo sincronizar el historial desde ARIA."),
        requiereTenantKey: Boolean(data?.requiereTenantKey),
      };
    }

    return {
      ok: true,
      interaccionesImportadas: Number(data.interaccionesImportadas) || 0,
      totalConversacionesWhatsApp: Number(data.totalConversacionesWhatsApp) || 0,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al importar historial de ARIA.",
    };
  }
}

const PROMPT_STT_OMNICANAL =
  "Transcribe exactamente en español lo que dice el cliente en esta nota de voz para nuestra tienda. Devuelve ÚNICAMENTE el texto transcrito literal sin comillas ni explicaciones adicionales.";

function extensionDesdeMimeMultimedia(mime: string, respaldo = "bin"): string {
  const m = (mime || "").toLowerCase();
  if (m.includes("ogg") || m.includes("opus")) return "ogg";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("mp4") || m.includes("m4a") || m.includes("aac")) return "m4a";
  if (m.includes("wav")) return "wav";
  if (m.includes("webm")) return "webm";
  if (m.includes("pdf")) return "pdf";
  if (m.includes("wordprocessingml")) return "docx";
  if (m.includes("msword")) return "doc";
  if (m.includes("spreadsheetml")) return "xlsx";
  if (m.includes("ms-excel")) return "xls";
  if (m.includes("csv")) return "csv";
  if (m.includes("plain")) return "txt";
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
  return respaldo;
}

/**
 * Transcribe audio usando variables de entorno del servidor si están configuradas
 * (GEMINI_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, GROQ_API_KEY, OPENAI_API_KEY).
 * Si no están configuradas, devuelve `null` para que PostgreSQL use la clave cifrada en Vault.
 */
function esTranscripcionAudioClara(texto: string | null | undefined): boolean {
  const limpio = String(texto ?? "").trim();
  if (limpio.length < 6) return false;
  const sinSimbolos = limpio.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (sinSimbolos.length < 5) return false;
  if (
    /^(\[?(inaudible|silencio|ruido|música|musica|sin audio|audio vac[ií]o|no se entiende|no entendible)\]?\.?)$/i.test(
      limpio
    ) ||
    /subt[ií]tulos realizados por|gracias por ver el v[ií]deo/i.test(limpio)
  ) {
    return false;
  }
  return true;
}

async function resolverOpenRouterKeyParaAudio(negocio?: string): Promise<string | null> {
  const envKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (envKey) return envKey;
  if (!negocio) return null;
  try {
    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const adminDb: any = crearClienteAdmin();
    if (!adminDb) return null;
    const negNorm = normalizarNegocioComercio(negocio);
    const { data: filaAria } = await adminDb
      .schema("comun_configuracion")
      .from("cfg_aria")
      .select("ari_estudio_ia_secreto_id, ari_detalle_aria")
      .eq("ari_negocio", negNorm)
      .is("ari_eliminado_en", null)
      .maybeSingle();
    const secretoId = filaAria?.ari_estudio_ia_secreto_id
      ? String(filaAria.ari_estudio_ia_secreto_id)
      : null;
    if (!secretoId) return null;
    const estDetalle =
      filaAria?.ari_detalle_aria &&
      typeof filaAria.ari_detalle_aria === "object" &&
      filaAria.ari_detalle_aria.estudio_ia
        ? (filaAria.ari_detalle_aria.estudio_ia as Record<string, unknown>)
        : {};
    const proveedor = String(estDetalle.proveedor || "openrouter").toLowerCase();
    if (proveedor !== "openrouter") return null;
    const { data: sec } = await adminDb
      .schema("vault")
      .from("decrypted_secrets")
      .select("decrypted_secret")
      .eq("id", secretoId)
      .maybeSingle();
    const clave = String(sec?.decrypted_secret || "").trim();
    return clave || null;
  } catch {
    return null;
  }
}

async function transcribirAudioConEnvOpcional(
  bytes: Buffer,
  mimeType: string,
  negocio?: string
): Promise<string | null> {
  const mimeLimpio = (mimeType || "audio/ogg").split(";")[0]!.trim().toLowerCase() || "audio/ogg";

  // Prioridad 1: OpenRouter multimodal (google/gemini-2.5-flash -> google/gemini-2.0-flash-001)
  const openRouterKey = await resolverOpenRouterKeyParaAudio(negocio);
  if (openRouterKey) {
    try {
      const b64 = bytes.toString("base64");
      const formatoAudio = extensionDesdeMimeMultimedia(mimeLimpio, "ogg");
      for (const modelo of [
        "google/gemini-3.8-flash",
        "google/gemini-3.7-flash",
        "google/gemini-4-hydrogen",
      ]) {
        const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openRouterKey}`,
            "HTTP-Referer": "https://tinkay-web.vercel.app",
            "X-Title": "Tinkay Omnicanal Audio STT",
          },
          body: JSON.stringify({
            model: modelo,
            temperature: 0,
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: PROMPT_STT_OMNICANAL },
                  {
                    type: "input_audio",
                    input_audio: {
                      data: b64,
                      format: formatoAudio,
                    },
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(35000),
        });
        if (resp.ok) {
          const j: any = await resp.json().catch(() => null);
          const content = j?.choices?.[0]?.message?.content;
          const txt =
            typeof content === "string"
              ? content.trim()
              : Array.isArray(content)
              ? content
                  .map((p: any) => (typeof p?.text === "string" ? p.text : ""))
                  .join(" ")
                  .trim()
              : "";
          if (txt) return txt;
        }
      }
    } catch {
      // Continuar al siguiente proveedor si falla
    }
  }

  const geminiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ""
  ).trim();
  if (geminiKey) {
    try {
      const b64 = bytes.toString("base64");
      for (const modelo of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: PROMPT_STT_OMNICANAL },
                    { inline_data: { mime_type: mimeLimpio, data: b64 } },
                  ],
                },
              ],
            }),
            signal: AbortSignal.timeout(35000),
          }
        );
        if (resp.ok) {
          const j: any = await resp.json().catch(() => null);
          const txt = String(j?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
          if (txt) return txt;
        }
      }
    } catch {
      // Continuar al siguiente proveedor si falla
    }
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    try {
      const ext = extensionDesdeMimeMultimedia(mimeLimpio, "ogg");
      const fd = new FormData();
      fd.append(
        "file",
        new Blob([new Uint8Array(bytes)], { type: mimeLimpio }),
        `nota-voz.${ext}`
      );
      fd.append("model", "whisper-large-v3-turbo");
      fd.append("language", "es");
      const resp = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}` },
        body: fd,
        signal: AbortSignal.timeout(35000),
      });
      if (resp.ok) {
        const j: any = await resp.json().catch(() => null);
        const txt = String(j?.text || "").trim();
        if (txt) return txt;
      }
    } catch {
      // Continuar
    }
  }

  const openaiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (openaiKey) {
    try {
      const ext = extensionDesdeMimeMultimedia(mimeLimpio, "ogg");
      const fd = new FormData();
      fd.append(
        "file",
        new Blob([new Uint8Array(bytes)], { type: mimeLimpio }),
        `nota-voz.${ext}`
      );
      fd.append("model", "whisper-1");
      fd.append("language", "es");
      const resp = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${openaiKey}` },
        body: fd,
        signal: AbortSignal.timeout(35000),
      });
      if (resp.ok) {
        const j: any = await resp.json().catch(() => null);
        const txt = String(j?.text || "").trim();
        if (txt) return txt;
      }
    } catch {
      // Continuar
    }
  }

  return null;
}

/**
 * Procesa un evento de Webhook entrante desde YCloud (WhatsApp Business API v2),
 * espeja multimedia (imágenes, audios/notas de voz, documentos), transcribe notas de voz
 * como `NOTA_INTERNA`, emite broadcast en tiempo real hacia `/panel/conversaciones`
 * y delega la respuesta a Mía (ARIA) salvo cuando una asesora humana haya pulsado `Tomar Control`.
 */
/** Esperas (cada ~3 s) mientras Carolina termina de enviar una respuesta antes de atender lo nuevo. */
const MAX_ESPERAS_RESPUESTA_EN_CURSO = 5;
const ESPERA_RESPUESTA_EN_CURSO_MS = 3000;

export async function procesarWebhookYcloudOmnicanalAction(entrada: {
  token: string;
  firmaHeader?: string | null;
  cuerpoRaw: string;
  payload: Record<string, unknown>;
  origenTiendaUrl?: string;
  /**
   * Callback opcional para despachar el post-procesamiento pesado (descarga de media,
   * transcripción de audio, broadcast, push, ARIA + retardo humano) en segundo plano
   * usando `after()` de Next.js 15, devolviendo HTTP 200 a YCloud en < 1s y evitando
   * `Client.Timeout exceeded` (~5-6s de YCloud).
   */
  ejecutarEnSegundoPlano?: (tarea: () => Promise<void>) => void;
}): Promise<{ ok: boolean; status: number; accion?: string; error?: string }> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = crearClienteAdmin() ?? (await crearClienteServidor());
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data: rec, error: errRec } = await esquemaComercio.rpc(
      "com_fn_omnicanal_procesar_webhook_ycloud",
      {
        p_token: entrada.token,
        p_firma: entrada.firmaHeader ?? null,
        p_cuerpo_raw: entrada.cuerpoRaw,
        p_payload: entrada.payload,
      }
    );

    if (errRec) {
      return { ok: false, status: 500, error: errRec.message };
    }
    if (!rec?.ok) {
      return {
        ok: false,
        status: Number(rec?.status) || 401,
        error: String(rec?.error || "Webhook no autorizado"),
      };
    }

    const accion = String(rec.accion || "OK");
    const negocio = String(rec.negocio || "tinkay");

    // Acciones terminales rápidas (sin media, broadcast ni ARIA): responder de inmediato
    if (
      accion === "IGNORADO_CONTACTO_PERSONAL" ||
      accion === "IGNORADO_LINEA_INTERNA" ||
      accion === "LINEA_DESHABILITADA" ||
      accion === "DUPLICADO" ||
      accion === "ESTADO_ACTUALIZADO" ||
      accion === "EVENTO_IGNORADO"
    ) {
      return { ok: true, status: 200, accion };
    }

    const ejecutarPostProcesoWebhook = async (): Promise<{
      ok: boolean;
      status: number;
      accion?: string;
      error?: string;
    }> => {

    const visibilidadChat: VisibilidadConversacion =
      rec.visibilidad === "SOLO_ADMIN" || rec.visibilidad === "SOLO_TITULAR"
        ? rec.visibilidad
        : "EQUIPO_VENTAS";
    const esChatPrivado = visibilidadChat !== "EQUIPO_VENTAS";
    const titularPrivadoId = rec.titularPrivadoId ? String(rec.titularPrivadoId) : null;
    const lineaWhatsappNombre = rec.lineaWhatsappNombre ? String(rec.lineaWhatsappNombre) : null;
    const lineaWhatsappCodigo = rec.lineaWhatsappCodigo ? String(rec.lineaWhatsappCodigo) : null;
    const lineaWhatsappColor = rec.lineaWhatsappColor ? String(rec.lineaWhatsappColor) : null;
    const lineaWhatsappId = rec.lineaWhatsappId ? String(rec.lineaWhatsappId) : null;
    const inboundWa: any =
      (entrada.payload as any)?.whatsappInboundMessage ??
      (entrada.payload as any)?.whatsappMessage ??
      null;
    const {
      construirBloqueReferralWhatsappParaAria,
      etiquetaIntencionLegible,
      extraerReferralMetaDePayloadYcloud,
    } = await import("./marketing-meta");
    const referralMeta = extraerReferralMetaDePayloadYcloud(entrada.payload);

    let imagenUrlCliente: string | null = rec.imagenUrl ? String(rec.imagenUrl) : null;
    let audioUrlCliente: string | null = rec.audioUrl
      ? String(rec.audioUrl)
      : inboundWa?.audio?.link || inboundWa?.voice?.link || null;
    let audioMimeCliente: string | null = rec.audioMime
      ? String(rec.audioMime)
      : inboundWa?.audio?.mime_type || inboundWa?.voice?.mime_type || null;
    let documentoUrlCliente: string | null = rec.documentoUrl
      ? String(rec.documentoUrl)
      : inboundWa?.document?.link || null;
    const documentoNombreCliente: string | null = rec.documentoNombre
      ? String(rec.documentoNombre)
      : inboundWa?.document?.filename || null;
    let contenidoCliente = String(rec.contenido || "");

    // 0. Mensaje eliminado por el cliente en WhatsApp (`type: "revoke"`):
    // marcar el mensaje original en BD (preservando contenido original para auditoría interna — Opción A),
    // emitir broadcast en tiempo real y NO invocar ARIA.
    const tipoEntranteInicialWa = String(inboundWa?.type || "").toLowerCase();
    const esMensajeRevocadoClienteWa =
      tipoEntranteInicialWa === "revoke" ||
      /^mensaje\s*\(\s*revoke\s*\)$/i.test(contenidoCliente.trim());

    if (esMensajeRevocadoClienteWa && rec.conversacionId) {
      const wamidOriginalRev = String(
        inboundWa?.revoke?.original_message_id ||
          inboundWa?.revoke?.originalMessageId ||
          inboundWa?.revoke?.message_id ||
          inboundWa?.revoke?.id ||
          inboundWa?.context?.id ||
          ""
      ).trim();
      const wamidEventoRev = String(inboundWa?.wamid || inboundWa?.id || "").trim();
      const { data: resRev } = await esquemaComercio.rpc(
        "com_fn_omnicanal_procesar_revoke_whatsapp_webhook",
        {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_mensaje_revoke_id: rec.mensajeId ?? null,
          p_wamid_original: wamidOriginalRev || null,
          p_wamid_evento: wamidEventoRev || null,
        }
      );

      const encontroOrigRev = Boolean(resRev?.encontroOriginal);
      const eliminadoIdRev = resRev?.mensajeEliminadoId
        ? String(resRev.mensajeEliminadoId)
        : rec.mensajeId
          ? String(rec.mensajeId)
          : null;
      const eliminadoEnRev = resRev?.eliminadoEn
        ? String(resRev.eliminadoEn)
        : new Date().toISOString();

      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        {
          eventoId: `wa-revoke-${eliminadoIdRev || Date.now()}`,
          claveHilo: String(rec.claveHilo || ""),
          conversacionId: String(rec.conversacionId),
          canal: "whatsapp",
          fase: "MENSAJE_ELIMINADO_CLIENTE",
          contenido: encontroOrigRev
            ? "🚫 Mensaje eliminado por el cliente"
            : "🚫 El cliente eliminó un mensaje",
          mensajeEliminadoId: eliminadoIdRev,
          eliminadoEn: eliminadoEnRev,
          sinOriginal: !encontroOrigRev,
          remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
          estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
          visibilidad: visibilidadChat,
          titularPrivadoId,
          lineaWhatsappId,
          lineaWhatsappNombre,
          lineaWhatsappCodigo,
          lineaWhatsappColor,
          creadoEn: eliminadoEnRev,
        },
        esChatPrivado
      );

      return { ok: true, status: 200, accion: "MENSAJE_REVOCADO_CLIENTE" };
    }

    let bytesAudioDescargados: Buffer | null = null;
    const adminClient: any = crearClienteAdmin();

    // 1. Espejado permanente de imagen entrante en comun-publico si adminClient está disponible
    if (imagenUrlCliente && rec.mensajeId && adminClient) {
      try {
        const respImg = await fetch(imagenUrlCliente, {
          headers: { Accept: "image/*,*/*;q=0.8" },
          signal: AbortSignal.timeout(15000),
        });
        if (respImg.ok) {
          const mime = (respImg.headers.get("content-type") || "image/jpeg")
            .split(";")[0]!
            .trim();
          if (mime.startsWith("image/")) {
            const ext = extensionDesdeMimeMultimedia(mime, "jpg");
            const rutaStorage = `omnicanal-media/${negocio}/${rec.mensajeId}.${ext}`;
            const bytes = Buffer.from(await respImg.arrayBuffer());
            const { error: errUp } = await adminClient.storage
              .from("comun-publico")
              .upload(rutaStorage, bytes, { contentType: mime, upsert: true });
            if (!errUp) {
              const { data: pub } = adminClient.storage
                .from("comun-publico")
                .getPublicUrl(rutaStorage);
              if (pub?.publicUrl) {
                await esquemaComercio.rpc("com_fn_omnicanal_actualizar_imagen_mensaje", {
                  p_token: entrada.token,
                  p_mensaje_id: rec.mensajeId,
                  p_imagen_publica_url: pub.publicUrl,
                });
                contenidoCliente = contenidoCliente.split(imagenUrlCliente).join(pub.publicUrl);
                imagenUrlCliente = pub.publicUrl;
              }
            }
          }
        }
      } catch {
        // Mantener URL original de YCloud
      }
    }

    // 2. Descargar audio entrante (para transcripción + espejado permanente en comun-publico)
    if (audioUrlCliente) {
      try {
        const respAud = await fetch(audioUrlCliente, {
          headers: { Accept: "audio/*,video/ogg,application/ogg,*/*;q=0.8" },
          signal: AbortSignal.timeout(20000),
        });
        if (respAud.ok) {
          const mimeResp = (
            respAud.headers.get("content-type") ||
            audioMimeCliente ||
            "audio/ogg"
          )
            .split(";")[0]!
            .trim();
          const buf = Buffer.from(await respAud.arrayBuffer());
          if (buf.byteLength > 0 && buf.byteLength <= 10 * 1024 * 1024) {
            bytesAudioDescargados = buf;
            audioMimeCliente = mimeResp;
            if (adminClient && rec.mensajeId) {
              const ext = extensionDesdeMimeMultimedia(mimeResp, "ogg");
              const rutaStorage = `omnicanal-media/${negocio}/${rec.mensajeId}.${ext}`;
              const { error: errUpAud } = await adminClient.storage
                .from("comun-publico")
                .upload(rutaStorage, buf, { contentType: mimeResp, upsert: true });
              if (!errUpAud) {
                const { data: pubAud } = adminClient.storage
                  .from("comun-publico")
                  .getPublicUrl(rutaStorage);
                if (pubAud?.publicUrl) {
                  await ejecutarRpcSeguro(
                    esquemaComercio.rpc("com_fn_omnicanal_actualizar_media_mensaje", {
                      p_token: entrada.token,
                      p_mensaje_id: rec.mensajeId,
                      p_audio_url: pubAud.publicUrl,
                    })
                  );
                  audioUrlCliente = pubAud.publicUrl;
                }
              }
            }
          }
        }
      } catch {
        // Mantener URL original de YCloud
      }
    }

    // 3. Espejado permanente de documento entrante en comun-publico si adminClient está disponible
    if (documentoUrlCliente && rec.mensajeId && adminClient) {
      try {
        const respDoc = await fetch(documentoUrlCliente, {
          signal: AbortSignal.timeout(20000),
        });
        if (respDoc.ok) {
          const mimeDoc = (respDoc.headers.get("content-type") || "application/pdf")
            .split(";")[0]!
            .trim();
          const bufDoc = Buffer.from(await respDoc.arrayBuffer());
          if (bufDoc.byteLength > 0 && bufDoc.byteLength <= 15 * 1024 * 1024) {
            const extDoc = extensionDesdeMimeMultimedia(mimeDoc, "pdf");
            const rutaStorage = `omnicanal-media/${negocio}/${rec.mensajeId}.${extDoc}`;
            const { error: errUpDoc } = await adminClient.storage
              .from("comun-publico")
              .upload(rutaStorage, bufDoc, { contentType: mimeDoc, upsert: true });
            if (!errUpDoc) {
              const { data: pubDoc } = adminClient.storage
                .from("comun-publico")
                .getPublicUrl(rutaStorage);
              if (pubDoc?.publicUrl) {
                await ejecutarRpcSeguro(
                  esquemaComercio.rpc("com_fn_omnicanal_actualizar_media_mensaje", {
                    p_token: entrada.token,
                    p_mensaje_id: rec.mensajeId,
                    p_documento_url: pubDoc.publicUrl,
                  })
                );
                documentoUrlCliente = pubDoc.publicUrl;
              }
            }
          }
        }
      } catch {
        // Mantener URL original de YCloud
      }
    }

    // 3.5. Resolver cita de WhatsApp (swipe-to-reply sobre una foto o mensaje enviado antes, `context.id`)
    let respuestaACitaWa: {
      wamid?: string | null;
      mensaje_id?: string | null;
      texto?: string | null;
      imagen_url?: string | null;
      autor?: string | null;
    } | null = null;
    let datosProductoCitadoWa: Partial<DatosVentaConversacion> | undefined;
    const replyWamidEntrante = String(
      rec.replyToWamid || inboundWa?.context?.id || ""
    ).trim();

    if (rec.replyToTexto || rec.replyToImagenUrl) {
      respuestaACitaWa = {
        wamid: replyWamidEntrante || null,
        texto: rec.replyToTexto ? String(rec.replyToTexto) : null,
        imagen_url: rec.replyToImagenUrl ? String(rec.replyToImagenUrl) : null,
        autor: rec.replyToAutor ? String(rec.replyToAutor) : null,
      };
    } else if (replyWamidEntrante && rec.conversacionId && adminClient) {
      try {
        const { data: candMsgs } = await adminClient
          .schema("comun_agentes")
          .from("agc_mensaje")
          .select("msg_id, msg_id_externo, msg_contenido, msg_autor_nombre, msg_detalle_mensaje")
          .eq("msg_conversacion_id", rec.conversacionId)
          .is("msg_eliminado_en", null)
          .order("msg_creado_en", { ascending: false })
          .limit(30);
        const listaCand = Array.isArray(candMsgs) ? candMsgs : [];
        for (const cm of listaCand) {
          const detCm = (cm?.msg_detalle_mensaje ?? {}) as Record<string, any>;
          const envArr = Array.isArray(detCm.mensajes_enviados) ? detCm.mensajes_enviados : [];
          const matchSub = envArr.find(
            (e: any) => String(e?.wamid || e?.id || "").trim() === replyWamidEntrante
          );
          if (matchSub) {
            respuestaACitaWa = {
              wamid: replyWamidEntrante,
              mensaje_id: cm?.msg_id ? String(cm.msg_id) : null,
              texto: String(matchSub.caption || matchSub.texto || "").trim() || null,
              imagen_url: String(matchSub.imagenUrl || matchSub.imagen_url || "").trim() || null,
              autor: String(cm?.msg_autor_nombre || "Tinkay"),
            };
            break;
          }
          if (String(cm?.msg_id_externo || "").trim() === replyWamidEntrante) {
            const imgCm =
              String(detCm.imagen_url || "").trim() ||
              (Array.isArray(detCm.imagenes_urls) && detCm.imagenes_urls[0]
                ? String(detCm.imagenes_urls[0])
                : null);
            respuestaACitaWa = {
              wamid: replyWamidEntrante,
              mensaje_id: cm?.msg_id ? String(cm.msg_id) : null,
              texto:
                String(cm?.msg_contenido || "")
                  .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                  .trim()
                  .slice(0, 220) || null,
              imagen_url: imgCm,
              autor: String(cm?.msg_autor_nombre || "Tinkay"),
            };
            break;
          }
        }
        if (respuestaACitaWa && rec.mensajeId) {
          const { data: msgAct } = await adminClient
            .schema("comun_agentes")
            .from("agc_mensaje")
            .select("msg_detalle_mensaje")
            .eq("msg_id", rec.mensajeId)
            .maybeSingle();
          const detAct =
            msgAct?.msg_detalle_mensaje && typeof msgAct.msg_detalle_mensaje === "object"
              ? { ...(msgAct.msg_detalle_mensaje as Record<string, unknown>) }
              : {};
          await ejecutarRpcSeguro(
            adminClient
              .schema("comun_agentes")
              .from("agc_mensaje")
              .update({ msg_detalle_mensaje: { ...detAct, respuesta_a: respuestaACitaWa } })
              .eq("msg_id", rec.mensajeId)
          );
        }
      } catch {
        // Continuar sin bloquear webhook
      }
    }

    let productoSeleccionadoBotonWa: { producto: string; precioProducto: number } | null = null;
    let infoProductoSolicitadaBotonWa: { producto: string; precioHint: number | null } | null = null;
    const btnReplyIdEntrante = String(
      rec.buttonReplyId ||
        inboundWa?.interactive?.button_reply?.id ||
        inboundWa?.interactive?.list_reply?.id ||
        ""
    ).trim();
    if (btnReplyIdEntrante.startsWith("info_prod::")) {
      const partesInfo = btnReplyIdEntrante.split("::");
      const nombreInfo = limpiarNombreProductoDesdeBoton(partesInfo[1]);
      const precioInfo = Number(String(partesInfo[2] || "").replace(",", "."));
      if (nombreInfo) {
        infoProductoSolicitadaBotonWa = {
          producto: nombreInfo.slice(0, 140),
          precioHint: Number.isFinite(precioInfo) && precioInfo > 0 ? precioInfo : null,
        };
      }
    } else if (btnReplyIdEntrante.startsWith("sel_prod::")) {
      const partesBtn = btnReplyIdEntrante.split("::");
      const nombreBtn = limpiarNombreProductoDesdeBoton(partesBtn[1]);
      const precioBtn = Number(String(partesBtn[2] || "").replace(",", "."));
      if (nombreBtn) {
        productoSeleccionadoBotonWa = {
          producto: nombreBtn.slice(0, 140),
          precioProducto: Number.isFinite(precioBtn) && precioBtn > 0 ? precioBtn : 0,
        };
        datosProductoCitadoWa = {
          producto: productoSeleccionadoBotonWa.producto,
          ...(productoSeleccionadoBotonWa.precioProducto > 0
            ? { precioProducto: productoSeleccionadoBotonWa.precioProducto }
            : {}),
        };
        if (!respuestaACitaWa) {
          respuestaACitaWa = {
            wamid: replyWamidEntrante || null,
            texto:
              productoSeleccionadoBotonWa.precioProducto > 0
                ? `${productoSeleccionadoBotonWa.producto}, $${productoSeleccionadoBotonWa.precioProducto.toFixed(2)}`
                : productoSeleccionadoBotonWa.producto,
            imagen_url: null,
            autor: "Catálogo",
          };
        }
        if (rec.conversacionId) {
          await ejecutarRpcSeguro(
            esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
              p_token: entrada.token,
              p_conversacion_id: rec.conversacionId,
              p_parcial: datosProductoCitadoWa,
            })
          );
        }
      }
    } else if (
      respuestaACitaWa?.texto &&
      rec.conversacionId &&
      /^(?:👆\s*)?comprar\s+\$\s*(\d+(?:[.,]\d{1,2})?)/i.test(
        String(rec.caption || contenidoCliente || "").trim()
      )
    ) {
      // Botón "👆Comprar $XX" enviado desde la ficha de "Más información" (llega como btn_1 citando la ficha)
      const txtBtnComprar = String(rec.caption || contenidoCliente || "").trim();
      const matchPrecioBtn = txtBtnComprar.match(/\$\s*(\d+(?:[.,]\d{1,2})?)/);
      const precioFallbackBtn = matchPrecioBtn?.[1]
        ? Number(matchPrecioBtn[1].replace(",", "."))
        : 0;
      const prodDesdeFicha = extraerProductoYPrecioDeTexto(respuestaACitaWa.texto, {
        permitirSinPrecio: true,
      });
      if (prodDesdeFicha?.producto) {
        const precioFinalBtn =
          prodDesdeFicha.precioProducto && prodDesdeFicha.precioProducto > 0
            ? prodDesdeFicha.precioProducto
            : Number.isFinite(precioFallbackBtn) && precioFallbackBtn > 0
              ? precioFallbackBtn
              : 0;
        productoSeleccionadoBotonWa = {
          producto: prodDesdeFicha.producto.slice(0, 140),
          precioProducto: precioFinalBtn,
        };
        datosProductoCitadoWa = {
          producto: productoSeleccionadoBotonWa.producto,
          ...(precioFinalBtn > 0 ? { precioProducto: precioFinalBtn } : {}),
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: datosProductoCitadoWa,
          })
        );
      }
    } else if (
      respuestaACitaWa?.texto &&
      rec.conversacionId &&
      !/^btn_\d+$/i.test(btnReplyIdEntrante) &&
      (Boolean(respuestaACitaWa.imagen_url) || /\$\s*\d+/.test(respuestaACitaWa.texto))
    ) {
      const prodCitado = extraerProductoYPrecioDeTexto(respuestaACitaWa.texto, {
        permitirSinPrecio: Boolean(respuestaACitaWa.imagen_url),
      });
      if (prodCitado) {
        datosProductoCitadoWa = {
          producto: prodCitado.producto,
          ...(prodCitado.precioProducto ? { precioProducto: prodCitado.precioProducto } : {}),
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: datosProductoCitadoWa,
          })
        );
      }
    }

    // Cliente VIP (con crédito o con la etiqueta "Cliente VIP"): aviso destacado al equipo,
    // alerta "⭐ VIP" y Carolina sin catálogo (ver más abajo).
    const esMensajeDeClienteWa =
      Boolean(rec.conversacionId) &&
      ["INVOCAR_ARIA", "SILENCIADO_HUMANO", "FUERA_LISTA_BLANCA", "CORTE_BUCLE_DESPEDIDA"].includes(accion);
    const vipWa =
      negocio === "tinkay" && esMensajeDeClienteWa
        ? await esClienteVipChatServidor(String(rec.conversacionId))
        : { vip: false, conCredito: false };

    // 4. Emitir actualización instantánea (<50ms) a la Consola de Ventas (o canal privado Admin/Titular sin fuga a Ventas)
    if (
      rec.conversacionId &&
      [
        "INVOCAR_ARIA",
        "SILENCIADO_HUMANO",
        "SILENCIADO_CONTACTO_PERSONAL",
        "CANAL_SOLO_MONITOREO",
        "FUERA_LISTA_BLANCA",
        "CORTE_BUCLE_DESPEDIDA",
        "ECO_MOVIL_REGISTRADO",
      ].includes(accion)
    ) {
      const eventoEntrada: EventoBroadcastChatWeb = {
        eventoId: String(rec.mensajeId || `wa-in-${Date.now()}`),
        claveHilo: String(rec.claveHilo || ""),
        conversacionId: String(rec.conversacionId),
        canal: "whatsapp",
        fase: accion === "ECO_MOVIL_REGISTRADO" ? "INTERVENCION_HUMANA" : "ENTRADA_CLIENTE",
        contenido: contenidoCliente,
        imagenUrl: imagenUrlCliente,
        audioUrl: audioUrlCliente,
        audioMime: audioMimeCliente,
        documentoUrl: documentoUrlCliente,
        documentoNombre: documentoNombreCliente,
        ...(respuestaACitaWa ? { respuestaA: respuestaACitaWa } : {}),
        ...(datosProductoCitadoWa ? { datosVentaParcial: datosProductoCitadoWa } : {}),
        ...(vipWa.vip ? { esClienteVip: true } : {}),
        autorNombre:
          accion === "ECO_MOVIL_REGISTRADO"
            ? lineaWhatsappNombre || "WhatsApp Móvil Tienda"
            : String(rec.remitenteNombre || "Cliente WhatsApp"),
        remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
        remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
        estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
        visibilidad: visibilidadChat,
        titularPrivadoId,
        lineaWhatsappId,
        lineaWhatsappNombre,
        lineaWhatsappCodigo,
        lineaWhatsappColor,
        creadoEn: new Date().toISOString(),
      };
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        eventoEntrada as unknown as Record<string, unknown>,
        esChatPrivado
      );

      // Si es eco móvil o contacto personal silenciado, NO enviar Push a Ventas (queda en el celular / canal privado)
      if (accion !== "ECO_MOVIL_REGISTRADO" && accion !== "SILENCIADO_CONTACTO_PERSONAL") {
        const convIdWa = String(rec.conversacionId);
        const msgIdWa = String(rec.mensajeId || Date.now());
        const remitenteWa = String(rec.remitenteNombre || "Cliente WhatsApp");
        const etiquetaLinea = lineaWhatsappNombre ? ` (${lineaWhatsappNombre})` : "";
        const resumenWa = contenidoCliente
          .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "Imagen")
          .slice(0, 150);
        await despacharPushYCampanaStaffOmnicanal({
          supabase,
          negocio,
          tokenWebhook: entrada.token,
          soloVentas: !esChatPrivado,
          soloAdmins: visibilidadChat === "SOLO_ADMIN",
          soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
          titulo: `${vipWa.vip ? "⭐ VIP · " : ""}${remitenteWa} · WhatsApp${etiquetaLinea}`,
          cuerpoPlano: resumenWa || "Nuevo mensaje recibido",
          contenidoHtml: `<p><strong>${remitenteWa}${etiquetaLinea}:</strong> ${resumenWa || "Nuevo mensaje recibido"}</p>`,
          tag: `wa-conv-${convIdWa}`,
          claveRefBase: `msg-wa-${msgIdWa}`,
          resolverUrlPorRol: () =>
            `/panel/conversaciones?chat=${encodeURIComponent(convIdWa)}&msg=${encodeURIComponent(msgIdWa)}`,
        });

        try {
          const { data: resMulti } = await esquemaComercio.rpc(
            "com_fn_omnicanal_detectar_multiples_lineas_whatsapp_webhook",
            {
              p_token: entrada.token,
              p_conversacion_id: convIdWa,
            }
          );
          if (resMulti?.ok && resMulti?.alertaNueva) {
            const totalLineas = Number(resMulti.totalLineas || 2);
            const lineasTexto = String(resMulti.lineas || "");
            const motivoMulti = String(
              resMulti.motivo ||
                `Este contacto escribió a ${totalLineas} números de WhatsApp${lineasTexto ? ` (${lineasTexto})` : ""} — alerta informativa; la IA continúa atendiendo en ambos chats.`
            );
            // Cambio 12: deduplicar nota/alerta Multi-WhatsApp si ya fue registrada con el mismo motivo
            const dvPrevMulti =
              rec.datosVenta && typeof rec.datosVenta === "object"
                ? (rec.datosVenta as Partial<DatosVentaConversacion>)
                : {};
            const yaAlertadoMultiIgual =
              dvPrevMulti.alertaAtencionHumanaTipo === "MULTIPLES_LINEAS_WHATSAPP" &&
              String(dvPrevMulti.alertaAtencionHumanaMotivo || "").trim() ===
                motivoMulti.trim();
            if (!yaAlertadoMultiIgual) {
            const parcialMulti: Partial<DatosVentaConversacion> = {
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "MULTIPLES_LINEAS_WHATSAPP",
              alertaAtencionHumanaMotivo: motivoMulti,
              alertaAtencionHumanaRevisada: false,
            };
            const idsHermanos: string[] = Array.isArray(resMulti.conversacionesIds)
              ? resMulti.conversacionesIds.map((x: unknown) => String(x)).filter(Boolean)
              : [convIdWa];

            for (const cidTarget of idsHermanos) {
              const esPrincipal = cidTarget === convIdWa;
              await emitirBroadcastServidorOmnicanal(
                supabase,
                negocio,
                "actividad_chat_web",
                {
                  eventoId: `alerta-multi-wa-${cidTarget}-${Date.now()}`,
                  claveHilo: esPrincipal ? String(rec.claveHilo || "") : "",
                  conversacionId: cidTarget,
                  canal: "whatsapp",
                  fase: esPrincipal ? "NOTA_INTERNA" : "DATOS_VENTA_ACTUALIZADOS",
                  ...(esPrincipal
                    ? {
                        contenido: `⚠️ ${motivoMulti}`,
                        autorNombre: "Alerta Multi-WhatsApp",
                        estadoAtencion:
                          (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
                      }
                    : {}),
                  remitenteNombre: remitenteWa,
                  remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
                  datosVentaParcial: parcialMulti,
                  creadoEn: new Date().toISOString(),
                },
                esChatPrivado
              );
            }

            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloVentas: !esChatPrivado,
              soloAdmins: visibilidadChat === "SOLO_ADMIN",
              soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
              titulo: `📱 Contacto en ${totalLineas} WhatsApp · ${remitenteWa}`,
              cuerpoPlano: motivoMulti,
              contenidoHtml: `<p><strong>Múltiples líneas WhatsApp:</strong> ${motivoMulti}</p>`,
              tag: `wa-multi-${convIdWa}`,
              claveRefBase: `alerta-multi-${msgIdWa}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(convIdWa)}`,
            });
            }
          }
        } catch {
          // No interrumpir flujo entrante de WhatsApp si la alerta auxiliar falla
        }
      }
    }

    // Alerta "⭐ VIP": una persona debe confirmar los pedidos del cliente VIP.
    if (vipWa.vip && rec.conversacionId) {
      await registrarAlertaClienteVipWa({
        esquemaComercio,
        token: entrada.token,
        conversacionId: String(rec.conversacionId),
        datosPrevios:
          rec.datosVenta && typeof rec.datosVenta === "object"
            ? (rec.datosVenta as DatosVentaConversacion)
            : {},
        texto: contenidoCliente,
        remitenteNombre: String(rec.remitenteNombre || ""),
      });
    }

    // Entrega confirmada desde el WhatsApp del celular en un chat sin pedido registrado: la venta
    // no cuenta en Pedidos ni Caja. Alerta "Sin pedido" (una vez) para registrarla.
    if (
      accion === "ECO_MOVIL_REGISTRADO" &&
      negocio === "tinkay" &&
      rec.conversacionId &&
      esConfirmacionEntregaTexto(contenidoCliente)
    ) {
      try {
        const dvEco =
          rec.datosVenta && typeof rec.datosVenta === "object"
            ? (rec.datosVenta as DatosVentaConversacion)
            : {};
        const yaAlertadoSinPedido =
          dvEco.alertaAtencionHumanaTipo === "VENTA_SIN_PEDIDO" && !dvEco.alertaAtencionHumanaRevisada;
        if (
          !yaAlertadoSinPedido &&
          !String(dvEco.codigoPedido || "").trim() &&
          !(await chatTienePedidoRecienteServidor(String(rec.conversacionId)))
        ) {
          const motivoSinPedidoEco =
            "Se confirmó una entrega desde el celular, pero este chat no tiene pedido registrado: regístrelo (Enviar a taller) para que cuente en Pedidos y Caja.";
          await ejecutarRpcSeguro(
            esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
              p_token: entrada.token,
              p_conversacion_id: rec.conversacionId,
              p_parcial: {
                alertaAtencionHumana: true,
                alertaAtencionHumanaTipo: "VENTA_SIN_PEDIDO",
                alertaAtencionHumanaMotivo: motivoSinPedidoEco,
                alertaAtencionHumanaRevisada: false,
              },
            })
          );
          await ejecutarRpcSeguro(
            esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
              p_token: entrada.token,
              p_conversacion_id: rec.conversacionId,
              p_autor: "Alerta Venta sin Pedido",
              p_contenido: `⚠️ ${motivoSinPedidoEco}`,
              p_detalle: { tipo_nota: "VENTA_SIN_PEDIDO", origen: "WHATSAPP_MOVIL" },
            })
          );
        }
      } catch {
        // La alerta es un respaldo: nunca bloquear el webhook
      }
    }

    // 5. Si el cliente envió una NOTA DE VOZ / AUDIO, escucharla y guardar su transcripción como "NOTA_INTERNA"
    let transcripcionNotaVoz: string | null = null;
    if (
      audioUrlCliente &&
      rec.conversacionId &&
      accion !== "ECO_MOVIL_REGISTRADO" &&
      bytesAudioDescargados &&
      bytesAudioDescargados.byteLength <= 8 * 1024 * 1024
    ) {
      try {
        const textoEnv = await transcribirAudioConEnvOpcional(
          bytesAudioDescargados,
          audioMimeCliente || "audio/ogg",
          negocio
        );
        const audioBase64 = textoEnv ? null : bytesAudioDescargados.toString("base64");
        const { data: resStt } = await esquemaComercio.rpc(
          "com_fn_omnicanal_transcribir_y_guardar_nota_voz",
          {
            p_negocio: negocio,
            p_conversacion_id: rec.conversacionId,
            p_mensaje_audio_id: rec.mensajeId ?? null,
            p_audio_base64: audioBase64,
            p_mime_type: audioMimeCliente || "audio/ogg",
            p_transcripcion_precalculada: textoEnv,
            p_token_webhook: entrada.token,
          }
        );

        if (resStt?.ok && resStt.transcripcion) {
          transcripcionNotaVoz = String(resStt.transcripcion).trim();
          const notaInternaMsg = resStt.notaInterna as MensajeOmnicanal | undefined;
          const eventoNotaVoz: EventoBroadcastChatWeb = {
            eventoId: String(notaInternaMsg?.id || `stt-${Date.now()}`),
            claveHilo: String(rec.claveHilo || ""),
            conversacionId: String(rec.conversacionId),
            canal: "whatsapp",
            fase: "NOTA_INTERNA",
            contenido:
              notaInternaMsg?.contenido
                ? notaInternaMsg.contenido.replace(
                    /🎙️\s*Transcripción de nota de voz\s*:/i,
                    "🎙️ Audio:"
                  )
                : `🎙️ Audio: «${transcripcionNotaVoz}»`,
            autorNombre: notaInternaMsg?.autorNombre || "ARIA · Transcripción de Voz",
            remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
            remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
            estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
            creadoEn: notaInternaMsg?.creadoEn || new Date().toISOString(),
          };
          await emitirBroadcastServidorOmnicanal(
            supabase,
            negocio,
            "actividad_chat_web",
            eventoNotaVoz as unknown as Record<string, unknown>,
            esChatPrivado
          );
        }
      } catch {
        // Si aún no se configuró clave STT o migración 20261117000005, continuar sin bloquear webhook
      }
    }

    // 5.5. Puente Bidireccional Web -> WhatsApp: si el mensaje trae código `TNK-XXXXXX`, vincular identidad y producto visto en la web
    let bloquePuenteWeb = "";
    const textoBrutoEntrante = String(rec.caption || contenidoCliente || transcripcionNotaVoz || "");
    const codigoRefWebDetectado = extraerCodigoRefWebDeTexto(textoBrutoEntrante);
    if (codigoRefWebDetectado && rec.conversacionId && accion !== "ECO_MOVIL_REGISTRADO") {
      try {
        const ctxPuente = await vincularConversacionWhatsappConRefWebInterno({
          supabase,
          negocio,
          conversacionWhatsappId: String(rec.conversacionId),
          claveHiloWhatsapp: String(rec.claveHilo || ""),
          telefonoCliente: String(rec.remitenteTelefono || ""),
          refWeb: codigoRefWebDetectado,
        });
        if (ctxPuente?.bloquePromptAria) {
          bloquePuenteWeb = ctxPuente.bloquePromptAria;
        }
      } catch {
        // Nunca bloquear webhook por enlace auxiliar
      }
    }

    // 5.6. Proforma de evento enviada desde la web («Hola Tinkay, quiero confirmar mi proforma TNK-PRF-0012 …
    //      /proforma/<token>»): etiquetas Evento / Proforma Evento / Seguimiento, alerta y nota en el chat.
    const refProformaEventoWa = extraerReferenciaProformaEventoDeTexto(textoBrutoEntrante);
    if (refProformaEventoWa && rec.conversacionId && accion !== "ECO_MOVIL_REGISTRADO") {
      try {
        const { data: prfWa } = await ejecutarRpcSeguro<any>(
          esquemaComercio.rpc("com_fn_omnicanal_proforma_evento_whatsapp_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_token_proforma: refProformaEventoWa.token,
            p_codigo_proforma: refProformaEventoWa.codigo,
          }),
          { data: null, error: { message: "sin respuesta" } }
        );
        if (prfWa?.ok && prfWa.encontrada) {
          const resumenPrf = describirProformaEventoWhatsapp(prfWa, negocio);
          bloquePuenteWeb += resumenPrf.bloqueAria;
          if (!prfWa.yaVinculada) {
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: {
                  clasificacionPedido: "EVENTOS",
                  ...(resumenPrf.fechaEvento ? { fechaEntrega: resumenPrf.fechaEvento } : {}),
                  alertaAtencionHumana: true,
                  alertaAtencionHumanaTipo: "PROFORMA_EVENTO",
                  alertaAtencionHumanaMotivo: resumenPrf.motivoAlerta,
                  alertaAtencionHumanaRevisada: false,
                } satisfies Partial<DatosVentaConversacion>,
              })
            );
            const { data: notaPrf } = await ejecutarRpcSeguro<any>(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Proforma de Evento",
                p_contenido: resumenPrf.nota,
                p_detalle: {
                  tipo_nota: "PROFORMA_EVENTO_WHATSAPP",
                  proforma_id: prfWa.proformaId,
                  codigo: prfWa.codigo,
                  token: prfWa.token,
                },
              }),
              { data: null }
            );
            await emitirBroadcastServidorOmnicanal(
              supabase,
              negocio,
              "actividad_chat_web",
              {
                eventoId: String(notaPrf?.mensajeId || notaPrf?.id || `prf-${prfWa.proformaId}`),
                claveHilo: String(rec.claveHilo || ""),
                conversacionId: String(rec.conversacionId),
                canal: "whatsapp",
                fase: "NOTA_INTERNA",
                contenido: resumenPrf.nota,
                autorNombre: "Proforma de Evento",
                remitenteNombre: rec.remitenteNombre ? String(rec.remitenteNombre) : null,
                remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
                estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
                creadoEn: new Date().toISOString(),
              },
              esChatPrivado
            );
            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloVentas: true,
              titulo: `📋 Proforma de evento por WhatsApp: ${prfWa.codigo}`,
              cuerpoPlano: resumenPrf.motivoAlerta,
              contenidoHtml: `<p><strong>Proforma ${String(prfWa.codigo)}</strong> recibida por WhatsApp.</p><p>${resumenPrf.motivoAlerta}</p>`,
              tag: `prf-wa-${String(prfWa.proformaId)}`,
              claveRefBase: `alerta-prf-${String(prfWa.proformaId).slice(0, 8)}-${String(rec.conversacionId).slice(0, 8)}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
            });
          }
        }
      } catch {
        // Nunca bloquear el webhook por la proforma
      }
    }

    // 5.8. Manejo seguro de NOTAS DE VOZ:
    // - Si el audio NO se pudo transcribir o NO es claro: NO responder automáticamente al cliente;
    //   solo registrar una alerta interna para que una asesora lo escuche.
    // - Si el audio SÍ es claro: mantener la transcripción ("🎙️ Audio: ...") y continuar con el
    //   flujo automático normal de ARIA para que responda usando el texto transcrito.
    if (audioUrlCliente && rec.conversacionId) {
      const audioClaro = esTranscripcionAudioClara(transcripcionNotaVoz);

      if (!audioClaro) {
        const msgAlerta =
          "🎙️ Nota de voz recibida sin transcripción clara — IA en silencio; requiere revisión manual de un asesor.";
        const parcialAudioNoClaro: Partial<DatosVentaConversacion> = {
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: "AUDIO_NO_CLARO",
          alertaAtencionHumanaMotivo:
            "Nota de voz no clara o sin transcripción legible — revisar manualmente.",
          alertaAtencionHumanaRevisada: false,
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: parcialAudioNoClaro,
          })
        );
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_autor: "Alerta de Audio",
            p_contenido: msgAlerta,
            p_detalle: {
              tipo_nota: "ALERTA_AUDIO_NO_CLARO",
              audio_url: audioUrlCliente,
              transcripcion_cruda: transcripcionNotaVoz,
            },
          })
        );
        await emitirBroadcastServidorOmnicanal(
          supabase,
          negocio,
          "actividad_chat_web",
          {
            eventoId: `alerta-audio-${Date.now()}`,
            claveHilo: String(rec.claveHilo || ""),
            conversacionId: String(rec.conversacionId),
            canal: "whatsapp",
            fase: "NOTA_INTERNA",
            contenido: msgAlerta,
            autorNombre: "Alerta de Audio",
            remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
            remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
            estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
            datosVentaParcial: parcialAudioNoClaro,
            creadoEn: new Date().toISOString(),
          },
          esChatPrivado
        );
        await despacharPushYCampanaStaffOmnicanal({
          supabase,
          negocio,
          tokenWebhook: entrada.token,
          soloVentas: !esChatPrivado,
          soloAdmins: visibilidadChat === "SOLO_ADMIN",
          soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
          titulo: `🎙️ Audio por revisar · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
          cuerpoPlano: msgAlerta,
          contenidoHtml: `<p><strong>Audio no claro:</strong> ${msgAlerta}</p>`,
          tag: `wa-aud-${String(rec.conversacionId)}`,
          claveRefBase: `alerta-aud-${String(rec.mensajeId || Date.now())}`,
          resolverUrlPorRol: () =>
            `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
        });
        return { ok: true, status: 200, accion: "AUDIO_NO_CLARO_ALERTA_EQUIPO" };
      }
      // Audio claro: continuar automáticamente hacia ARIA usando `transcripcionNotaVoz`
    }

    // Coordinadores de Exequiales (convenio IESS): sus mensajes crean los pedidos directo a Taller y
    // Carolina nunca les responde, esté el chat con la IA activa, en pausa o cerrado.
    if (
      negocio === "tinkay" &&
      rec.conversacionId &&
      ["INVOCAR_ARIA", "SILENCIADO_HUMANO", "FUERA_LISTA_BLANCA", "CORTE_BUCLE_DESPEDIDA"].includes(accion) &&
      (await esCoordinadorExequialesWa(esquemaComercio, entrada.token, String(rec.remitenteTelefono || "")))
    ) {
      const accionExequiales = await atenderRafagaCoordinadorExequialesWa({
        supabase,
        esquemaComercio,
        negocio,
        token: entrada.token,
        conversacionId: String(rec.conversacionId),
        claveHilo: String(rec.claveHilo || ""),
        mensajeId: rec.mensajeId ? String(rec.mensajeId) : null,
        textoActual: textoBrutoEntrante,
        remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
        remitenteTelefono: String(rec.remitenteTelefono || ""),
        estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "EN_ATENCION_ASESORA",
        esChatPrivado,
        inboundMessageId: String(inboundWa?.id || inboundWa?.wamid || "").trim() || null,
      });
      return { ok: true, status: 200, accion: accionExequiales };
    }

    // Chat atendido por una persona (IA en pausa): igual se guardan en el pedido los datos que
    // llegan claros, sin responder nada al cliente: el producto elegido en la web y la ubicación
    // (pin de WhatsApp o link de mapa, guardado como link simple con el pin).
    if (accion === "SILENCIADO_HUMANO" && negocio === "tinkay" && rec.conversacionId) {
      try {
        await capturarDatosChatManualWhatsapp({
          esquemaComercio,
          supabase,
          negocio,
          token: entrada.token,
          conversacionId: String(rec.conversacionId),
          claveHilo: String(rec.claveHilo || ""),
          remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: String(rec.remitenteTelefono || ""),
          estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "EN_ATENCION_ASESORA",
          esChatPrivado,
          texto: textoBrutoEntrante,
          latitud: rec.latitud != null ? Number(rec.latitud) : null,
          longitud: rec.longitud != null ? Number(rec.longitud) : null,
        });
      } catch {
        // Nunca bloquear el webhook por la captura de datos
      }
    }

    if (accion !== "INVOCAR_ARIA") {
      return { ok: true, status: 200, accion };
    }

    // No disparar respuestas automáticas de ARIA sobre avisos no compatibles de Meta (ej. alertas de Facebook, bancos, OTPs, encuestas)
    const tipoEntranteWa = String(inboundWa?.type || "").toLowerCase();
    if (
      tipoEntranteWa === "unsupported" ||
      /^mensaje\s*\(\s*unsupported\s*\)$/i.test(String(contenidoCliente || "").trim())
    ) {
      return { ok: true, status: 200, accion: "IGNORADO_UNSUPPORTED_SIN_IA" };
    }
    // Un mensaje editado por el cliente lo ve la asesora; Carolina no vuelve a responder.
    if (tipoEntranteWa === "edit" || /^✏️/u.test(String(contenidoCliente || "").trim())) {
      return { ok: true, status: 200, accion: "IGNORADO_MENSAJE_EDITADO_SIN_IA" };
    }

    // 5.9. Debounce obligatorio (>= 5 s) y consolidación de ráfagas de mensajes cortos del cliente
    //      (ej. "Saludos" -> "busco" -> "algo para cumpleaños"). Los clics de botón interactivo
    //      se procesan sin demora; texto libre, fotos, audios y ubicaciones esperan 5.5 s.
    let textoRafagaConsolidadoWa: string | null = null;
    if (!btnReplyIdEntrante && rec.conversacionId && rec.mensajeId) {
      await new Promise((resolve) => setTimeout(resolve, DEBOUNCE_RAFAGA_CLIENTE_MS));
      const reclamarRafagaWa = async (ignorarEnCurso: boolean) => {
        const { data } = await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_reclamar_rafaga_cliente_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_mensaje_id: rec.mensajeId,
            p_espera_minima_seg: 4.5,
            ...(ignorarEnCurso ? { p_ignorar_en_curso: true } : {}),
          }),
          { data: null }
        );
        return data && typeof data === "object" ? (data as Record<string, unknown>) : null;
      };
      let resRafaga = await reclamarRafagaWa(false);
      // Si Carolina todavía está enviando la respuesta anterior (fotos y textos), esperar a que
      // termine para responder lo nuevo con esa respuesta en el historial y sin mezclar mensajes.
      for (
        let intentoEnCurso = 0;
        intentoEnCurso < MAX_ESPERAS_RESPUESTA_EN_CURSO &&
        resRafaga?.ok &&
        resRafaga.debeProcesar === false &&
        resRafaga.motivo === "RESPUESTA_EN_CURSO";
        intentoEnCurso += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, ESPERA_RESPUESTA_EN_CURSO_MS));
        resRafaga = await reclamarRafagaWa(false);
      }
      if (resRafaga?.ok && resRafaga.debeProcesar === false && resRafaga.motivo === "RESPUESTA_EN_CURSO") {
        // La respuesta anterior no terminó (o se cortó): responder igual para no dejar al cliente sin respuesta.
        resRafaga = await reclamarRafagaWa(true);
      }
      if (resRafaga?.ok && resRafaga.debeProcesar === false) {
        return {
          ok: true,
          status: 200,
          accion: `DEBOUNCE_RAFAGA_${String(resRafaga.motivo || "ESPERANDO")}`,
        };
      }
      if (resRafaga?.ok && resRafaga.debeProcesar === true) {
        const listaRafaga = Array.isArray(resRafaga.mensajesRafaga)
          ? (resRafaga.mensajesRafaga as Array<{
              contenido?: string | null;
              imagenUrl?: string | null;
              tipoContenido?: string | null;
            }>)
          : [];
        const cons = consolidarRafagaMensajesCliente(listaRafaga);
        if (cons.textoConsolidado) {
          textoRafagaConsolidadoWa = cons.textoConsolidado;
        } else if (typeof resRafaga.textoConsolidado === "string" && resRafaga.textoConsolidado.trim()) {
          textoRafagaConsolidadoWa = resRafaga.textoConsolidado.trim();
        }
        if (!imagenUrlCliente && cons.imagenUrlPrincipal) {
          imagenUrlCliente = cons.imagenUrlPrincipal;
        }
      }
    }

    // 5.10. Mensaje de solo cortesía / agradecimiento tras entrega o durante la atención:
    //       (a) Si el chat se cerró por entrega hace < 48 h y el cliente solo responde cortesía
    //           («gracias», «ok», «buen trabajo», reacciones, emojis), el chat permanece CERRADO
    //           sin reabrirse ni activar la IA; el mensaje igual queda guardado en el historial.
    //       (b) En otros casos de solo agradecimiento (Tinkay), la IA no responde y queda alerta
    //           «🙏 Agradece» para el vendedor.
    const textoEntranteCortesia =
      textoRafagaConsolidadoWa || String(rec.caption || contenidoCliente || "");
    if (
      rec.conversacionId &&
      !btnReplyIdEntrante &&
      !imagenUrlCliente &&
      !audioUrlCliente &&
      !documentoUrlCliente &&
      rec.latitud == null &&
      rec.longitud == null &&
      esMensajeCierrePostEntrega(textoEntranteCortesia)
    ) {
      let mantenerCerradoPostEntrega = false;
      try {
        const dbPost: any = adminClient ?? supabase;
        const { data: cnvPost } = await dbPost
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_detalle_conversacion")
          .eq("cnv_id", rec.conversacionId)
          .maybeSingle();
        const detPost = (cnvPost?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
        const cerradoEntregaIso =
          String(detPost?.datos_venta?.entregadoCerradoEn || "").trim() ||
          (detPost?.cierre?.motivoCodigo === "VENTA_COMPLETADA"
            ? String(detPost?.cierre?.cerradoEn || "").trim()
            : "");
        if (cerradoEntregaIso) {
          const msDesdeEntrega = Date.now() - new Date(cerradoEntregaIso).getTime();
          if (Number.isFinite(msDesdeEntrega) && msDesdeEntrega >= 0 && msDesdeEntrega <= 48 * 60 * 60 * 1000) {
            mantenerCerradoPostEntrega = true;
            await dbPost
              .schema("comun_agentes")
              .from("agc_conversacion")
              .update({
                cnv_estado_atencion: "CERRADO",
                cnv_no_leidos_asesora: 0,
                cnv_actualizado_en: new Date().toISOString(),
              })
              .eq("cnv_id", rec.conversacionId);
          }
        }
      } catch {
        // Si falla la consulta, continuar con flujo normal
      }

      if (mantenerCerradoPostEntrega) {
        return { ok: true, status: 200, accion: "CORTESIA_POST_ENTREGA_MANTIENE_CERRADO" };
      }

      if (negocio === "tinkay" && esMensajeSoloCortesia(textoEntranteCortesia)) {
        const textoCortesia = textoEntranteCortesia
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 90);
        const parcialCortesia: Partial<DatosVentaConversacion> = {
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: "MENSAJE_CORTESIA",
          alertaAtencionHumanaMotivo: `El cliente agradeció («${textoCortesia}»). La IA no respondió: contesta tú si hace falta o cierra el chat.`,
          alertaAtencionHumanaRevisada: false,
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: parcialCortesia,
          })
        );
        await emitirBroadcastServidorOmnicanal(
          supabase,
          negocio,
          "actividad_chat_web",
          {
            eventoId: `alerta-cortesia-${String(rec.mensajeId || Date.now())}`,
            claveHilo: String(rec.claveHilo || ""),
            conversacionId: String(rec.conversacionId),
            canal: "whatsapp",
            fase: "DATOS_VENTA_ACTUALIZADOS",
            remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
            remitenteTelefono: rec.remitenteTelefono ? String(rec.remitenteTelefono) : null,
            estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
            datosVentaParcial: parcialCortesia,
            creadoEn: new Date().toISOString(),
          },
          esChatPrivado
        );
        return { ok: true, status: 200, accion: "CORTESIA_SIN_IA_ALERTA_VENDEDOR" };
      }
    }

    // Construir prompt para Mía (ARIA) con el formato exacto de WhatsApp + Entrega Inmediata + Cotización GPS
    const tel = String(rec.remitenteTelefono || "");
    const nombreCorto = String(rec.remitenteNombre || "Cliente").slice(0, 48);
    const wrefActual = rec.conversacionId
      ? generarCodigoRefWhatsapp(String(rec.conversacionId))
      : null;
    const sufijoWref = wrefActual ? `?wref=${encodeURIComponent(wrefActual)}` : "";
    const textoBaseActualWa = String(rec.caption || contenidoCliente || "").trim();
    let textoCliente = transcripcionNotaVoz
      ? textoRafagaConsolidadoWa &&
        !textoRafagaConsolidadoWa.toLowerCase().includes(transcripcionNotaVoz.toLowerCase())
        ? `${textoRafagaConsolidadoWa}\n[NOTA DE VOZ ENVIADA POR EL CLIENTE — TRANSCRIPCIÓN]: ${transcripcionNotaVoz}`
        : `[NOTA DE VOZ ENVIADA POR EL CLIENTE — TRANSCRIPCIÓN]: ${transcripcionNotaVoz}`
      : audioUrlCliente
        ? `[SISTEMA: El cliente acaba de enviar una nota de voz de audio por WhatsApp pero la transcripción automática aún no pudo ejecutarse. Pídele con mucha calidez en 1 línea si te puede escribir brevemente su consulta o indícale que una asesora escuchará su audio enseguida.]`
        : textoRafagaConsolidadoWa || textoBaseActualWa;

    // Cambio 8: mensajes de solo puntuación SIN cita se siguen ignorando; CON cita (swipe-to-reply)
    // se procesan usando el texto citado (ej. "." citando "23 de diciembre").
    const textoCitadoEntradaWa = String(
      (rec as any)?.respuestaA?.texto ||
        (rec as any)?.detalle?.respuesta_a?.texto ||
        (rec as any)?.textoCitado ||
        ""
    ).trim();
    if (
      !imagenUrlCliente &&
      !audioUrlCliente &&
      !documentoUrlCliente &&
      !btnReplyIdEntrante &&
      rec.latitud == null &&
      rec.longitud == null &&
      !/[a-zA-ZáéíóúñÁÉÍÓÚÑ0-9]/.test(textoCliente)
    ) {
      const resueltoCita = resolverPuntuacionConCita(textoCliente, textoCitadoEntradaWa);
      if (!resueltoCita) {
        return { ok: true, status: 200, accion: "MENSAJE_SOLO_PUNTUACION_IGNORADO" };
      }
      textoCliente = resueltoCita;
    }

    // Filtro anti-spam / publicidad / contenido ajeno a la floristería:
    // NO responder automáticamente al remitente; solo alertar al equipo humano.
    const textoFiltroSpamWa =
      transcripcionNotaVoz || textoRafagaConsolidadoWa || String(rec.caption || contenidoCliente || "");
    const evalSpamWa = detectarContenidoSpamONoRelacionadoChat(textoFiltroSpamWa);
    if (evalSpamWa.esNoRelacionado && rec.conversacionId && !btnReplyIdEntrante) {
      const motivoSpamWa =
        evalSpamWa.motivo ||
        "Mensaje o publicidad ajena a la venta de flores — IA en silencio; revisar manualmente.";
      const parcialSpamWa: Partial<DatosVentaConversacion> = {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "CONTENIDO_NO_RELACIONADO",
        alertaAtencionHumanaMotivo: motivoSpamWa,
        alertaAtencionHumanaRevisada: false,
      };
      await ejecutarRpcSeguro(
        esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_parcial: parcialSpamWa,
        })
      );
      // El chat no es sobre la floristería: pausar la IA (como si una persona tomara el chat)
      // para que no siga respondiendo los mensajes siguientes.
      await ejecutarRpcSeguro(
        esquemaComercio.rpc("com_fn_omnicanal_pausar_ia_webhook", {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_motivo: motivoSpamWa,
          p_tipo_alerta: "CONTENIDO_NO_RELACIONADO",
        })
      );
      await ejecutarRpcSeguro(
        esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_autor: "Filtro Anti-Spam / Relevancia",
          p_contenido: `🚫 ${motivoSpamWa} — IA en pausa: el chat no es sobre la floristería. Revíselo y reanude la IA si corresponde.`,
          p_detalle: {
            tipo_nota: "ALERTA_CONTENIDO_NO_RELACIONADO",
            motivo: motivoSpamWa,
          },
        })
      );
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        {
          eventoId: `alerta-spam-wa-${Date.now()}`,
          claveHilo: String(rec.claveHilo || ""),
          conversacionId: String(rec.conversacionId),
          canal: "whatsapp",
          fase: "NOTA_INTERNA",
          contenido: `🚫 ${motivoSpamWa} — IA en pausa: el chat no es sobre la floristería. Revíselo y reanude la IA si corresponde.`,
          autorNombre: "Filtro Anti-Spam / Relevancia",
          remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: tel || null,
          estadoAtencion: "EN_ATENCION_ASESORA",
          datosVentaParcial: parcialSpamWa,
          creadoEn: new Date().toISOString(),
        },
        esChatPrivado
      );
      await despacharPushYCampanaStaffOmnicanal({
        supabase,
        negocio,
        tokenWebhook: entrada.token,
        soloVentas: !esChatPrivado,
        soloAdmins: visibilidadChat === "SOLO_ADMIN",
        soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
        titulo: `🚫 IA en pausa · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
        cuerpoPlano: `${motivoSpamWa}. El chat no es sobre la floristería: la IA quedó en pausa.`,
        contenidoHtml: `<p><strong>IA en pausa (el chat no es sobre la floristería):</strong> ${motivoSpamWa}</p>`,
        tag: `wa-spam-${String(rec.conversacionId)}`,
        claveRefBase: `alerta-spam-${String(rec.mensajeId || Date.now())}`,
        resolverUrlPorRol: () =>
          `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
      });
      return { ok: true, status: 200, accion: "CONTENIDO_NO_RELACIONADO_ALERTA_HUMANO" };
    }
    const origenTienda = (entrada.origenTiendaUrl || "https://tinkay-web.vercel.app").replace(
      /\/+$/,
      ""
    );

    const encabezadoUsuario = `[USUARIO ACTUAL: chat_id=${
      rec.conversacionId || tel
    } | telefono=${tel} | canal=whatsapp${
      lineaWhatsappNombre ? ` | linea_whatsapp=${lineaWhatsappNombre}` : ""
    } | nombre_corto=${nombreCorto}]`;

    let itemsEntregaInmediataWa: ArregloEntregaInmediataMatchInput[] = [];
    let imagenesYaEnviadasWa: string[] = [];
    try {
      const { listarEntregaInmediataAction } = await import("./acciones-operaciones-taller");
      const resInm = await listarEntregaInmediataAction(negocio, false);
      if (resInm.ok && resInm.items.length > 0) {
        itemsEntregaInmediataWa = resInm.items;
      }
    } catch {
      // Ignorar
    }

    let bloqueCotizacionGps = "";
    let datosUbicacionParcialWa: Partial<DatosVentaConversacion> | undefined;
    let fraseEnvioReconocidoWa: string | null = null;
    let funerariaAmbiguaWa: {
      marca: string;
      opciones: Array<{ id: string; etiqueta: string }>;
    } | null = null;
    try {
      const { cotizarEnvioDesdeEntradaAction, obtenerConfiguracionLogisticaAction } = await import(
        "./acciones-logistica"
      );
      const {
        buscarUbicacionFrecuenteEnTexto,
        extraerCoordenadasDeTextoOUrl,
        extraerPrimeraUrlDeTexto,
      } = await import("./logistica");
      const latPin = rec.latitud != null ? Number(rec.latitud) : null;
      const lngPin = rec.longitud != null ? Number(rec.longitud) : null;
      const urlMapa = extraerPrimeraUrlDeTexto(textoCliente);
      const tieneMapa =
        (latPin != null && lngPin != null && !Number.isNaN(latPin) && !Number.isNaN(lngPin)) ||
        Boolean(
          urlMapa &&
            /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|waze\.com)/i.test(
              urlMapa
            )
        ) ||
        Boolean(extraerCoordenadasDeTextoOUrl(textoCliente));

      let ubicacionCatalogoWa: Awaited<
        ReturnType<typeof buscarUbicacionFrecuenteEnTexto>
      >["coincidencia"] = null;
      if (!tieneMapa && textoCliente.trim().length >= 3) {
        const cfgLogWa = await obtenerConfiguracionLogisticaAction(negocio).catch(() => null);
        const busqUbiWa = buscarUbicacionFrecuenteEnTexto(
          textoCliente,
          cfgLogWa?.ubicacionesFrecuentes
        );
        if (busqUbiWa.coincidencia) {
          ubicacionCatalogoWa = busqUbiWa.coincidencia;
        } else if (busqUbiWa.ambiguas.length >= 2 && busqUbiWa.marcaAmbigua) {
          funerariaAmbiguaWa = {
            marca: busqUbiWa.marcaAmbigua,
            opciones: busqUbiWa.ambiguas.slice(0, 3).map((u) => ({
              id: u.id,
              etiqueta: (u.etiquetaBoton || u.nombre).slice(0, 20),
            })),
          };
        }
      }

      if (tieneMapa || ubicacionCatalogoWa) {
        const entradaUbicacion = ubicacionCatalogoWa
          ? ubicacionCatalogoWa.urlMaps || ubicacionCatalogoWa.nombre
          : latPin != null && lngPin != null && !Number.isNaN(latPin) && !Number.isNaN(lngPin)
            ? `${latPin},${lngPin}`
            : urlMapa ?? textoCliente;
        const cot = await cotizarEnvioDesdeEntradaAction({
          negocio,
          enlaceOTexto: entradaUbicacion,
          clienteRegistrado: true,
        });
        if (cot.ok) {
          const c = cot.cotizacion;
          const ubiDet = ubicacionCatalogoWa ?? cot.ubicacionFrecuenteDetectada;
          const dirRef = ubiDet
            ? [ubiDet.nombre, ubiDet.direccion].filter(Boolean).join(", ")
            : c.detalleDireccion?.resumenDireccion || cot.direccionDetectada || "Pin GPS verificado";
          const tieneTarifaFijaUbi =
            ubiDet &&
            typeof ubiDet.tarifaEnvioUsd === "number" &&
            Number.isFinite(ubiDet.tarifaEnvioUsd) &&
            ubiDet.tarifaEnvioUsd >= 0;
          const costoEnvioCliente = tieneTarifaFijaUbi
            ? Math.round(ubiDet.tarifaEnvioUsd! * 100) / 100
            : aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
          const fraseEnvioLimpia = construirRespuestaEnvioClienteSinKm({
            direccionReferencial: dirRef,
            costoEnvioUsd: costoEnvioCliente,
            dentroCobertura: c.dentroCobertura,
          });
          fraseEnvioReconocidoWa = fraseEnvioLimpia;
          const notaAltEcon = c.alternativaEconomicaChat
            ? ` ALTERNATIVA ECONÓMICA (${c.alternativaEconomicaChat.zonaNombre}): $${c.alternativaEconomicaChat.tarifaUsd.toFixed(2)} USD — ${c.alternativaEconomicaChat.disponibilidadTexto} Ofrece brevemente ambas opciones (envío estándar $${costoEnvioCliente.toFixed(2)} o tarifa económica $${c.alternativaEconomicaChat.tarifaUsd.toFixed(2)}).`
            : "";
          bloqueCotizacionGps = `\n[COTIZACIÓN OFICIAL DE ENVÍO (PROHIBIDO mencionar kilómetros ni distancia al cliente, es dato interno): Responde exactamente usando esta frase: "${fraseEnvioLimpia}"${notaAltEcon}]`;

          // Auto-poblar y actualizar SIEMPRE con los últimos valores de ubicación/envío entregados por el cliente
          // Link simple con el pin exacto (https://www.google.com/maps?q=lat,lng): los links cortos
          // del cliente pueden abrir Street View o una búsqueda difícil de ver. El original se conserva aparte.
          const linkGuardar = ubiDet?.urlMaps || construirEnlaceMapaSimple(c.destino) || urlMapa || c.urlGoogleMapsDestino;
          const linkOriginalCliente =
            !ubiDet?.urlMaps && urlMapa && urlMapa !== linkGuardar ? urlMapa : undefined;
          // Si convertimos el link del cliente en un pin, pedirle que confirme el punto
          if (linkOriginalCliente && linkGuardar) {
            const pedirConfirmarPin = construirPedidoConfirmarUbicacion(linkGuardar);
            fraseEnvioReconocidoWa = `${fraseEnvioLimpia}\n\n${pedirConfirmarPin}`;
            bloqueCotizacionGps = bloqueCotizacionGps.replace(
              `"${fraseEnvioLimpia}"`,
              `"${fraseEnvioLimpia}" y, en un párrafo aparte, pide confirmar el punto con exactamente: "${pedirConfirmarPin}"`
            );
          }
          const supera10Km = evaluarAlertaDistanciaEntregaKm({
            distanciaVialKm: c.distanciaVialKm,
            distanciaLinealKm: c.distanciaLinealKm,
            dentroCobertura: c.dentroCobertura,
          });
          const motivoAlertaKm = supera10Km
            ? c.dentroCobertura
              ? `Entrega a ${c.distanciaVialKm.toFixed(1)} km (> ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km) — ${dirRef}`
              : `Dirección fuera de cobertura automática (${c.distanciaVialKm.toFixed(1)} km) — ${dirRef}`
            : null;
          datosUbicacionParcialWa = {
            ubicacionUrl: linkGuardar || undefined,
            costoEnvio: costoEnvioCliente,
            sector:
              ubiDet?.sector ||
              c.zonaDetectada?.nombre ||
              c.detalleDireccion?.parroquia ||
              c.etiquetaResumen.replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "").trim(),
            direccionReferencia: dirRef,
            distanciaVialKm: c.distanciaVialKm,
            alertaRevisionHumanaKm: supera10Km,
            alertaRevisionHumanaMotivo: motivoAlertaKm,
            alertaRevisionHumanaRevisada: false,
          };

          await ejecutarRpcSeguro(
            esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
              p_token: entrada.token,
              p_conversacion_id: rec.conversacionId,
              p_parcial: {
                ubicacionUrl: linkGuardar,
                ...(linkOriginalCliente ? { ubicacionUrlOriginal: linkOriginalCliente } : {}),
                costoEnvio: costoEnvioCliente,
                sector: datosUbicacionParcialWa.sector,
                sectorReparto: c.sectorReparto?.nombre ?? "",
                sectorRepartoManual: false,
                direccionReferencia: dirRef,
                distanciaVialKm: c.distanciaVialKm,
                alertaRevisionHumanaKm: supera10Km,
                alertaRevisionHumanaMotivo: motivoAlertaKm ?? "",
                alertaRevisionHumanaRevisada: false,
              },
            })
          );

          if (supera10Km && rec.conversacionId) {
            const textoAlertaKm = `⚠️ Alerta logística (>10 km): dirección del cliente a ${c.distanciaVialKm.toFixed(1)} km (${dirRef}). Revisar la dirección y la ubicación; la venta continúa normalmente.`;
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Alerta Logística (>10 km)",
                p_contenido: textoAlertaKm,
                p_detalle: {
                  tipo_nota: "ALERTA_ENTREGA_LEJANA_10KM",
                  distancia_vial_km: c.distanciaVialKm,
                  direccion: dirRef,
                  enlace_mapa: linkGuardar,
                },
              })
            );

            await emitirBroadcastServidorOmnicanal(
              supabase,
              negocio,
              "actividad_chat_web",
              {
                eventoId: `alerta-10km-${Date.now()}`,
                claveHilo: String(rec.claveHilo || ""),
                conversacionId: String(rec.conversacionId),
                canal: "whatsapp",
                fase: "NOTA_INTERNA",
                contenido: textoAlertaKm,
                autorNombre: "Alerta Logística (>10 km)",
                remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
                remitenteTelefono: tel || null,
                estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
                datosVentaParcial: datosUbicacionParcialWa,
                creadoEn: new Date().toISOString(),
              },
              esChatPrivado
            );

            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloVentas: !esChatPrivado,
              soloAdmins: visibilidadChat === "SOLO_ADMIN",
              soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
              titulo: `⚠️ Entrega >10 km · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
              cuerpoPlano: `${c.distanciaVialKm.toFixed(1)} km (${dirRef}). Revisar chat.`,
              contenidoHtml: `<p><strong>Alerta logística (&gt;10 km):</strong> ${String(
                rec.remitenteNombre || "Cliente WhatsApp"
              )} envió una dirección a <strong>${c.distanciaVialKm.toFixed(
                1
              )} km</strong> (${dirRef}). Requiere revisión humana.</p>`,
              tag: `wa-10km-${String(rec.conversacionId)}`,
              claveRefBase: `alerta-10km-${String(rec.mensajeId || Date.now())}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
            });
          }
        }
      }
    } catch {
      // Ignorar si la cotización tarda
    }

    const bloqueReferralMeta = construirBloqueReferralWhatsappParaAria(referralMeta);
    if (referralMeta && rec.conversacionId) {
      const resumenRef = [
        `📢 Meta Ads (${etiquetaIntencionLegible(referralMeta.intencionDetectada)})`,
        referralMeta.headline ? `"${referralMeta.headline}"` : null,
        referralMeta.ctwaClid ? `CTWA: ${referralMeta.ctwaClid.slice(0, 18)}…` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
        eventoId: `ref-meta-${rec.mensajeId || Date.now()}`,
        claveHilo: String(rec.claveHilo || ""),
        conversacionId: String(rec.conversacionId),
        canal: "whatsapp",
        fase: "NOTA_INTERNA",
        contenido: resumenRef,
        autorNombre: "Atribución Meta Ads",
        remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
        remitenteTelefono: tel || null,
        estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
        creadoEn: new Date().toISOString(),
      }, esChatPrivado);
    }

    // Detectar:
    // 1) Si aún no existe respuesta (saludo inicial obligatorio),
    // 2) Si ya se compartió el link de la tienda una vez,
    // 3) Si el cliente repitió una pregunta ya respondida (NO responder 2 veces -> alertar humano),
    // 4) Si el cliente solicitó un horario específico/fijo (-> alertar humano),
    // 5) Memoria visual/citas de fotos + contexto de reanudación tras pausa humana,
    // 6) Flujo rápido de pago con 2 botones (Vía Transferencia | Tarjeta Crédito).
    let bloqueSaludoInicial = "";
    let bloqueHorarioEspecificoWa = "";
    let bloqueMemoriaVisualWa = "";
    let bloqueReanudacionIaWa = "";
    let bloqueFacturaWa = "";
    let bloqueVipWa = "";
    let bloqueFotoTallerWa = "";
    let yaCompartioLinkTiendaWa = false;
    let conteoLinksTiendaPreviosWa = 0;
    let yaMostroCatalogoOpcionesWa = false;
    // Primera oferta (ocasiones): textos recientes del cliente y última respuesta del bot.
    let textosClienteOfertaWa: string[] = [];
    let ultimoBotOfertaWa = "";
    let clientePidioCambiarArregloWa = false;
    let cambioCategoriaCatalogoWa = false;
    let productoYaIdentificadoWa: string | null = datosProductoCitadoWa?.producto ?? null;
    let alertaHumanaParcialWa: Partial<DatosVentaConversacion> | undefined;
    let datosEspontaneosParcialWa: Partial<DatosVentaConversacion> | undefined;
    let datosVentaActualesWa: DatosVentaConversacion = {
      ...(datosProductoCitadoWa ?? {}),
      ...(datosUbicacionParcialWa ?? {}),
    };

    const registrarLogDatosPedidoWa = async (
      anterior: DatosVentaConversacion | null | undefined,
      parcial: Partial<DatosVentaConversacion>,
      textoForzado?: string | null
    ): Promise<void> => {
      if (!rec.conversacionId) return;
      const lineasLog = textoForzado
        ? [textoForzado]
        : construirLineasLogDatosPedido({
            anterior,
            parcial,
            tipoVenta: tipoVentaActualWa,
          });
      if (lineasLog.length === 0) return;
      const contenidoLog = lineasLog.join(" · ");
      await ejecutarRpcSeguro(
        esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_autor: "Log Pedido",
          p_contenido: contenidoLog,
          p_detalle: { tipo_nota: "LOG_DATO_PEDIDO", items: lineasLog },
        })
      );
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        {
          eventoId: `log-ped-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          claveHilo: String(rec.claveHilo || ""),
          conversacionId: String(rec.conversacionId),
          canal: "whatsapp",
          fase: "NOTA_INTERNA",
          contenido: contenidoLog,
          autorNombre: "Log Pedido",
          remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: tel || null,
          estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
          datosVentaParcial: parcial,
          creadoEn: new Date().toISOString(),
        },
        esChatPrivado
      );
    };

    // Preguntas frecuentes del equipo (Respuestas Rápidas con "preguntas del cliente").
    let preguntasFrecuentesWaCache: PreguntaFrecuenteChat[] | null = null;
    const obtenerPreguntasFrecuentesWa = async (): Promise<PreguntaFrecuenteChat[]> => {
      if (preguntasFrecuentesWaCache) return preguntasFrecuentesWaCache;
      try {
        const { data: resFaq } = await esquemaComercio.rpc(
          "com_fn_omnicanal_preguntas_frecuentes_webhook",
          { p_token: entrada.token }
        );
        preguntasFrecuentesWaCache =
          resFaq?.ok && Array.isArray(resFaq.preguntasFrecuentes)
            ? (resFaq.preguntasFrecuentes as any[])
                .map((f) => ({
                  atajo: String(f?.atajo || ""),
                  titulo: f?.titulo ? String(f.titulo) : null,
                  contenido: String(f?.contenido || ""),
                  imagenUrl: f?.imagenUrl ? String(f.imagenUrl) : null,
                  preguntas: normalizarPreguntasCliente(f?.preguntas ?? []),
                }))
                .filter((f) => f.contenido.trim() && f.preguntas.length > 0)
            : [];
      } catch {
        // Sin la migración de preguntas frecuentes: se sigue sin ellas
        preguntasFrecuentesWaCache = [];
      }
      return preguntasFrecuentesWaCache;
    };

    const despacharRespuestaRapidaSistemaWa = async (
      textoRespuestaOriginal: string,
      imagenUrlResp?: string | null
    ): Promise<boolean> => {
      if (!rec.conversacionId) return false;
      // Negrita de WhatsApp con un asterisco y condolencias sin emojis.
      // + código del chat en los enlaces de la web para que muestren "Volver a WhatsApp".
      const textoRespuesta = anexarWrefEnlacesTinkay(
        adaptarTextoWhatsappSegunTipoVenta(textoRespuestaOriginal, tipoVentaActualWa),
        wrefActual
      );
      const { data: resSys, error: errSys } = await esquemaComercio.rpc(
        "com_fn_omnicanal_enviar_respuesta_sistema_whatsapp",
        {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_texto: textoRespuesta,
          p_imagen_url: imagenUrlResp ?? null,
          p_inbound_message_id: String(inboundWa?.id || inboundWa?.wamid || "").trim() || null,
        }
      );
      if (errSys || !resSys?.ok) return false;
      const parcialFusion =
        datosProductoCitadoWa || datosUbicacionParcialWa || datosEspontaneosParcialWa
          ? {
              ...(datosProductoCitadoWa ?? {}),
              ...(datosUbicacionParcialWa ?? {}),
              ...(datosEspontaneosParcialWa ?? {}),
            }
          : undefined;
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        {
          eventoId: String(resSys.mensajeId || `wa-sys-${Date.now()}`),
          claveHilo: String(resSys.claveHilo || rec.claveHilo || ""),
          conversacionId: String(resSys.conversacionId || rec.conversacionId),
          canal: "whatsapp",
          fase: "RESPUESTA_ARIA",
          contenido: textoRespuesta,
          ...(imagenUrlResp ? { imagenUrl: imagenUrlResp } : {}),
          autorNombre: String(resSys.autorNombre || "Carolina · ARIA"),
          remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: tel || null,
          estadoAtencion: (resSys.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
          ...(parcialFusion ? { datosVentaParcial: parcialFusion } : {}),
          creadoEn: new Date().toISOString(),
        },
        esChatPrivado
      );
      return true;
    };

    let tipoVentaActualWa: TipoVentaOmnicanal = clasificarTipoVentaOmnicanal({
      datosVenta: datosVentaActualesWa,
      textoAdicional: textoCliente,
    });
    let esClienteCreditoWa =
      datosVentaActualesWa.estadoCobro === "CREDITO_PENDIENTE";

    if (rec.conversacionId) {
      try {
        const { data: ctxRpc } = await esquemaComercio.rpc(
          "com_fn_omnicanal_obtener_contexto_webhook_whatsapp",
          {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
          }
        );

        if (ctxRpc?.ok) {
          esClienteCreditoWa =
            Boolean(ctxRpc.tieneCredito) ||
            datosVentaActualesWa.estadoCobro === "CREDITO_PENDIENTE";
          const listaHist = Array.isArray(ctxRpc.mensajes) ? ctxRpc.mensajes : [];
          const mensajesHistTipados: MensajeOmnicanal[] = listaHist.map((r: any) => ({
            id: String(r?.msg_id || ""),
            conversacionId: String(rec.conversacionId || ""),
            origen: String(r?.msg_origen || "CLIENTE") as MensajeOmnicanal["origen"],
            autorNombre: String(r?.msg_autor_nombre || ""),
            tipoContenido: String(r?.msg_tipo_contenido || "TEXTO") as MensajeOmnicanal["tipoContenido"],
            contenido: String(r?.msg_contenido || ""),
            estadoEntrega: "ENTREGADO",
            creadoEn: String(r?.msg_creado_en || new Date().toISOString()),
            detalle:
              r?.msg_detalle_mensaje && typeof r.msg_detalle_mensaje === "object"
                ? (r.msg_detalle_mensaje as Record<string, unknown>)
                : {},
          }));
          const datosDesdeDb =
            ctxRpc.datosVenta && typeof ctxRpc.datosVenta === "object"
              ? (ctxRpc.datosVenta as DatosVentaConversacion)
              : {};
          // Estado real persistido antes de este turno: siempre comparar contra esta base
          // al emitir logs `✅ ...` para evitar falsos negativos por `datosInferidosHist`.
          let datosPersistidosWa: DatosVentaConversacion = { ...datosDesdeDb };
          const datosInferidosHist = autoCompletarDatosVentaDesdeMensajes(
            datosDesdeDb,
            mensajesHistTipados
          );
          const clasifPreviaDb = datosDesdeDb.clasificacionPedido || null;
          datosVentaActualesWa = {
            ...datosInferidosHist,
            ...datosDesdeDb,
            ...datosVentaActualesWa,
          };

          // Cliente VIP: fuera de horario, acuse corto (una sola vez) y se guardan sus datos sin
          // venderle; en horario, Carolina lo atiende sin catálogo y una persona confirma.
          if (vipWa.vip) {
            if (esFueraDeHorarioAtencionVip()) {
              if (!equipoRespondioReciente(mensajesHistTipados, new Date(), 8)) {
                await despacharRespuestaRapidaSistemaWa(
                  textoAcuseVipFueraDeHorario(String(rec.remitenteNombre || ""))
                );
              }
              try {
                await capturarDatosChatManualWhatsapp({
                  esquemaComercio,
                  supabase,
                  negocio,
                  token: entrada.token,
                  conversacionId: String(rec.conversacionId),
                  claveHilo: String(rec.claveHilo || ""),
                  remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
                  remitenteTelefono: String(rec.remitenteTelefono || ""),
                  estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
                  esChatPrivado,
                  texto: textoCliente,
                  latitud: rec.latitud != null ? Number(rec.latitud) : null,
                  longitud: rec.longitud != null ? Number(rec.longitud) : null,
                });
              } catch {
                // Los datos se pueden completar luego en el chat
              }
              return { ok: true, status: 200, accion: "VIP_FUERA_DE_HORARIO" };
            }
            bloqueVipWa = construirBloqueClienteVipParaAria({
              nombre: String(rec.remitenteNombre || ""),
              conCredito: vipWa.conCredito || esClienteCreditoWa,
              entregas: contarEntregasPedidas(textoCliente),
            });
          }

          // Producto consultado desde la Tienda Web ("deseo más información sobre *X* — $Y"):
          // dejarlo en el pedido desde el primer mensaje (también si llegó con la IA en pausa).
          if (!limpiarNombreProductoConversacional(datosDesdeDb.producto)) {
            const prodWebWa = productoDesdeMensajesWebCliente([
              ...mensajesHistTipados.filter((m) => m.origen === "CLIENTE").map((m) => m.contenido),
              textoCliente,
            ]);
            if (prodWebWa) {
              const parcialProdWeb: Partial<DatosVentaConversacion> = {
                producto: prodWebWa.producto,
                ...(prodWebWa.precioProducto ? { precioProducto: prodWebWa.precioProducto } : {}),
              };
              const prevProdWeb = { ...datosPersistidosWa };
              datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialProdWeb };
              datosPersistidosWa = { ...datosPersistidosWa, ...parcialProdWeb };
              productoYaIdentificadoWa = productoYaIdentificadoWa || prodWebWa.producto;
              await ejecutarRpcSeguro(
                esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                  p_token: entrada.token,
                  p_conversacion_id: rec.conversacionId,
                  p_parcial: parcialProdWeb,
                })
              );
              await registrarLogDatosPedidoWa(prevProdWeb, parcialProdWeb);
            }
          }

          // Dirección escrita en texto SIN link/pin de Google Maps (ej. "Estación metro labrador"):
          // 1) Nunca dar por confirmada la ubicación sin Maps: guardar la referencia y pedir amablemente
          //    la ubicación de Google Maps / pin de WhatsApp para estar seguros.
          // 2) Si ya insistimos por Maps y el cliente vuelve a responder sin Maps (texto o "no tengo maps"),
          //    alertar al equipo humano para validar el punto exacto y costo de envío.
          const ultimoMsgEquipoWa = [...mensajesHistTipados]
            .reverse()
            .find((m) => m.origen === "BOT_ARIA" || m.origen === "ASESORA_HUMANA");
          const esRetiroEnLocalTextoWa =
            /\b(?:retiro\s+en\s+(?:local|tienda|florister[ií]a)|paso\s+a\s+retirar|voy\s+a\s+retirar|retiro\s+personal)\b/i.test(
              textoCliente
            );
          const yaInsistioMapsWa = Boolean(datosDesdeDb.ubicacionMapsInsistida);
          const clienteNoPuedeMapsWa = clienteIndicaNoPuedeEnviarMaps(textoCliente);
          const clienteEscribioDireccionSinMapsWa =
            negocio === "tinkay" &&
            !datosUbicacionParcialWa &&
            !datosDesdeDb.ubicacionUrl &&
            !esRetiroEnLocalTextoWa &&
            (esDireccionEscritaPorCliente(textoCliente, ultimoMsgEquipoWa?.contenido) ||
              (yaInsistioMapsWa && clienteNoPuedeMapsWa));

          if (clienteEscribioDireccionSinMapsWa) {
            const dirClienteTxt = textoCliente.trim().slice(0, 160);
            const dirAcumulada =
              datosDesdeDb.direccionReferencia &&
              !datosDesdeDb.direccionReferencia.toLowerCase().includes(dirClienteTxt.toLowerCase()) &&
              !clienteNoPuedeMapsWa
                ? `${datosDesdeDb.direccionReferencia} · ${dirClienteTxt}`.slice(0, 220)
                : clienteNoPuedeMapsWa && datosDesdeDb.direccionReferencia
                  ? datosDesdeDb.direccionReferencia
                  : dirClienteTxt;

            if (!yaInsistioMapsWa && !clienteNoPuedeMapsWa) {
              // Primer intento: guardar referencia escrita y pedir ubicación de Google Maps para estar seguros
              const parcialPedirMaps: Partial<DatosVentaConversacion> = {
                direccionReferencia: dirAcumulada,
                ubicacionMapsInsistida: true,
              };
              const prevDirTxt = { ...datosPersistidosWa };
              datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialPedirMaps };
              datosPersistidosWa = { ...datosPersistidosWa, ...parcialPedirMaps };
              await ejecutarRpcSeguro(
                esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                  p_token: entrada.token,
                  p_conversacion_id: rec.conversacionId,
                  p_parcial: parcialPedirMaps,
                })
              );
              await registrarLogDatosPedidoWa(prevDirTxt, parcialPedirMaps);

              const msgPedirMaps = construirSolicitudUbicacionMapsParaEstarSeguros();
              const envPedirMaps = await despacharRespuestaRapidaSistemaWa(msgPedirMaps);
              if (envPedirMaps) {
                return { ok: true, status: 200, accion: "SOLICITAR_UBICACION_MAPS" };
              }
            } else {
              // Segundo intento sin Maps (o el cliente indica que no puede enviar Maps): alertar a un humano
              const motivoSinMaps = `Cliente indicó dirección en texto ("${dirAcumulada}") sin enviar ubicación de Google Maps — validar punto exacto y costo de envío.`;
              const parcialAlertaMaps: Partial<DatosVentaConversacion> = {
                direccionReferencia: dirAcumulada,
                ubicacionMapsInsistida: true,
                alertaAtencionHumana: true,
                alertaAtencionHumanaTipo: "UBICACION_SIN_MAPS",
                alertaAtencionHumanaMotivo: motivoSinMaps,
                alertaAtencionHumanaRevisada: false,
              };
              const prevDirTxt = { ...datosPersistidosWa };
              datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialAlertaMaps };
              datosPersistidosWa = { ...datosPersistidosWa, ...parcialAlertaMaps };
              await ejecutarRpcSeguro(
                esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                  p_token: entrada.token,
                  p_conversacion_id: rec.conversacionId,
                  p_parcial: parcialAlertaMaps,
                })
              );
              await registrarLogDatosPedidoWa(
                prevDirTxt,
                parcialAlertaMaps,
                `📍 Sin ubicación de Google Maps: "${dirAcumulada}" — requiere revisión humana`
              );
              try {
                await esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_sistema_webhook", {
                  p_token: entrada.token,
                  p_conversacion_id: rec.conversacionId,
                  p_contenido: `⚠️ ${motivoSinMaps}`,
                  p_detalle: { tipo_nota: "ALERTA_UBICACION_SIN_MAPS" },
                });
              } catch {
                // Continuar aunque no exista la RPC de nota
              }
              const msgValidandoDir =
                "🙏🏼 Gracias por indicarnos. Permítame validar esa dirección en el mapa con mis compañeros de entregas y en unos minutos le confirmo el costo exacto del envío.";
              const envAlertaMaps = await despacharRespuestaRapidaSistemaWa(msgValidandoDir);
              if (envAlertaMaps) {
                return { ok: true, status: 200, accion: "ALERTA_UBICACION_SIN_MAPS" };
              }
            }
          }

          // Ciclos de pedido: si el pedido actual ya está pagado y el cliente elige otro arreglo
          // o pide explícitamente otro pedido, el chat pasa a un pedido NUEVO. El anterior queda
          // vinculado al cliente (com_orden_taller.ota_conversacion_id) hasta su entrega.
          const pedidoActualPagadoWa =
            datosDesdeDb.estadoCobro === "PAGADO" ||
            datosDesdeDb.estadoCobro === "CREDITO_PENDIENTE";
          // Eventos: se cotizan por proforma y el cliente suele agregar elementos al mismo evento
          // ("también necesito una arco"); no se cambia de pedido automáticamente.
          const esChatEventosWa =
            datosDesdeDb.clasificacionPedido === "EVENTOS" ||
            clasificarTipoVentaOmnicanal({ datosVenta: datosDesdeDb, mensajes: mensajesHistTipados }) ===
              "EVENTOS";
          if (
            pedidoActualPagadoWa &&
            !esChatEventosWa &&
            (Boolean(productoSeleccionadoBotonWa) || detectarIntencionNuevoPedidoCliente(textoCliente))
          ) {
            try {
              const { data: resNuevoPedido } = await esquemaComercio.rpc(
                "com_fn_omnicanal_iniciar_nuevo_pedido_chat",
                {
                  p_negocio: negocio,
                  p_conversacion_id: rec.conversacionId,
                  p_token: entrada.token,
                  p_motivo: productoSeleccionadoBotonWa
                    ? `El cliente eligió ${productoSeleccionadoBotonWa.producto}`
                    : textoCliente.slice(0, 140),
                }
              );
              if (resNuevoPedido?.ok) {
                const baseNueva =
                  resNuevoPedido.datosVenta && typeof resNuevoPedido.datosVenta === "object"
                    ? (resNuevoPedido.datosVenta as DatosVentaConversacion)
                    : {};
                datosPersistidosWa = { ...baseNueva };
                // Sin datos inferidos del historial: pertenecen al pedido anterior.
                datosVentaActualesWa = {
                  ...baseNueva,
                  ...(datosProductoCitadoWa ?? {}),
                  ...(datosUbicacionParcialWa ?? {}),
                };
              }
            } catch {
              // Si la migración aún no está aplicada, continuar con el flujo actual.
            }
          }

          const listaResp = listaHist.filter(
            (r: any) => r?.msg_origen === "BOT_ARIA" || r?.msg_origen === "ASESORA_HUMANA"
          );

          // 0a) Primer mensaje que es SOLO un saludo sin intención ("Hola", "Buenas tardes", "Hola .. quiero información"):
          // responder cordialmente preguntando en qué podemos servir SIN volcar el catálogo todavía.
          if (
            listaResp.length === 0 &&
            !imagenUrlCliente &&
            !audioUrlCliente &&
            !documentoUrlCliente &&
            !datosUbicacionParcialWa &&
            !productoSeleccionadoBotonWa &&
            !infoProductoSolicitadaBotonWa &&
            !referralMeta &&
            esSaludoSimpleSinIntencion(textoCliente)
          ) {
            const msgSaludoSolo = construirSaludoInicialSinIntencionEcuador(new Date());
            const envSal = await despacharRespuestaRapidaSistemaWa(msgSaludoSolo);
            if (envSal) {
              return { ok: true, status: 200, accion: "SALUDO_INICIAL_SIN_INTENCION" };
            }
          }

          // Detectar intención explícita (Eventos / Condolencias / Otros pedidos) y registrar Log en el chat
          const intencionExplicitaWa = detectarIntencionExplicitaChat(textoCliente);
          if (intencionExplicitaWa) {
            if (clasifPreviaDb && clasifPreviaDb !== intencionExplicitaWa) {
              cambioCategoriaCatalogoWa = true;
            }
            if (datosPersistidosWa.clasificacionPedido !== intencionExplicitaWa) {
              const prevAntesInt = { ...datosPersistidosWa };
              datosVentaActualesWa = {
                ...datosVentaActualesWa,
                clasificacionPedido: intencionExplicitaWa,
              };
              datosPersistidosWa = {
                ...datosPersistidosWa,
                clasificacionPedido: intencionExplicitaWa,
              };
              await ejecutarRpcSeguro(
                esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                  p_token: entrada.token,
                  p_conversacion_id: rec.conversacionId,
                  p_parcial: { clasificacionPedido: intencionExplicitaWa },
                })
              );
              await registrarLogDatosPedidoWa(prevAntesInt, {
                clasificacionPedido: intencionExplicitaWa,
              });
            }
          }

          tipoVentaActualWa = clasificarTipoVentaOmnicanal({
            datosVenta: datosVentaActualesWa,
            mensajes: mensajesHistTipados,
            textoAdicional: textoCliente,
          });

          // "¿Puedo cambiar mi pedido?" (sin pagar y sin decir por cuál): sí; puede elegir y personalizar
          // otro arreglo en la web (vuelve al chat con "Comprar") o contarnos qué quiere cambiar.
          if (
            !productoSeleccionadoBotonWa &&
            !infoProductoSolicitadaBotonWa &&
            datosVentaActualesWa.estadoCobro !== "PAGADO" &&
            datosVentaActualesWa.estadoCobro !== "CREDITO_PENDIENTE" &&
            !esClienteCreditoWa &&
            clientePreguntaCambiarPedidoSinDetalle(textoCliente)
          ) {
            const urlCambioWa = construirUrlCatalogoFiltradaPorConsulta({
              dominioWeb: negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda,
              textoCliente: "",
              tipoVenta: tipoVentaActualWa,
              wref: wrefActual,
            });
            const [msgCambio1, msgCambio2] = construirMensajesCambioPedidoAutoservicio({
              urlCatalogo: urlCambioWa,
              esCondolencias: tipoVentaActualWa === "CONDOLENCIAS",
            });
            const envCambio1 = await despacharRespuestaRapidaSistemaWa(msgCambio1);
            if (envCambio1) {
              await despacharRespuestaRapidaSistemaWa(msgCambio2);
              return { ok: true, status: 200, accion: "CAMBIO_PEDIDO_AUTOSERVICIO_WEB" };
            }
          }

          // Si el cliente pidió explícitamente cambiar o cancelar el arreglo actual, limpiar producto
          // para que pueda explorar otras opciones/categorías sin quedar atrapado en el anterior.
          if (
            !productoSeleccionadoBotonWa &&
            !infoProductoSolicitadaBotonWa &&
            clienteSolicitaCambiarOCancelarArreglo(textoCliente)
          ) {
            clientePidioCambiarArregloWa = true;
            const prevCambio = { ...datosPersistidosWa };
            const parcialLimpiar: Partial<DatosVentaConversacion> = {
              producto: "",
              precioProducto: null,
              estadoCobro: "COTIZANDO",
            };
            datosVentaActualesWa = {
              ...datosVentaActualesWa,
              ...parcialLimpiar,
            };
            datosPersistidosWa = {
              ...datosPersistidosWa,
              ...parcialLimpiar,
            };
            productoYaIdentificadoWa = null;
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialLimpiar,
              })
            );
            await registrarLogDatosPedidoWa(
              prevCambio,
              parcialLimpiar,
              "🔄 Cliente solicitó cambiar o cancelar el arreglo"
            );
          }

          // Registrar log de producto (botón Comprar) o ubicación GPS/Funeraria recién capturada en este turno.
          // Como ambos se fusionan en BD antes de leer `datosDesdeDb`, pasamos `anterior: null`
          // para emitir siempre la pastilla compacta `✅ Producto:` / `✅ Ubicación:` del dato recién recibido.
          if (datosProductoCitadoWa?.producto) {
            await registrarLogDatosPedidoWa(null, datosProductoCitadoWa);
            datosPersistidosWa = { ...datosPersistidosWa, ...datosProductoCitadoWa };
          }
          if (
            datosUbicacionParcialWa &&
            (datosUbicacionParcialWa.sector || datosUbicacionParcialWa.direccionReferencia)
          ) {
            await registrarLogDatosPedidoWa(null, datosUbicacionParcialWa);
            datosPersistidosWa = { ...datosPersistidosWa, ...datosUbicacionParcialWa };
          }

          const ctxRean = ctxRpc.contextoReanudacionIa;
          if (ctxRean && typeof ctxRean === "object" && ctxRean.contexto && !ctxRean.consumido) {
            bloqueReanudacionIaWa = `\n${String(ctxRean.contexto)}`;
          }
          const msgsClientePrevios = listaHist
            .filter(
              (r: any) =>
                r?.msg_origen === "CLIENTE" &&
                String(r?.msg_id || "") !== String(rec.mensajeId || "")
            )
            .map((r: any) => String(r?.msg_contenido || ""));
          const respBotPrevias = listaResp.map((r: any) => String(r?.msg_contenido || ""));
          const ultimoBotCreadoEn =
            listaResp.length > 0
              ? String(listaResp[listaResp.length - 1]?.msg_creado_en || "") || null
              : null;
          const saludoRetornoWa = evaluarSaludoRetornoPorInactividad({
            ultimoMensajeBotEn: ultimoBotCreadoEn,
            ahora: new Date(),
            umbralHoras: 3,
          });

          bloqueMemoriaVisualWa = construirMemoriaVisualChat(
            listaHist.map((r: any) => ({
              origen: String(r?.msg_origen || ""),
              contenido: String(r?.msg_contenido || ""),
              detalle:
                r?.msg_detalle_mensaje && typeof r.msg_detalle_mensaje === "object"
                  ? (r.msg_detalle_mensaje as Record<string, unknown>)
                  : null,
            }))
          );

          // 00) Consulta si somos un chatbot / IA / robot: responder con el mensaje oficial de
          //     equipo de ventas + propuesta de contacto telefónico, escalar a humano y generar alerta visual.
          if (detectarPreguntaSiEsBotOIA(textoCliente)) {
            const motivoBotIaWa = `Cliente preguntó si somos un chatbot/IA ("${textoCliente.slice(
              0,
              90
            )}") — se respondió que somos un equipo de ventas con herramientas de automatización y se ofreció contacto telefónico.`;
            const parcialBotIaWa: Partial<DatosVentaConversacion> = {
              ...(datosUbicacionParcialWa ?? {}),
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "CONSULTA_BOT_O_IA",
              alertaAtencionHumanaMotivo: motivoBotIaWa,
              alertaAtencionHumanaRevisada: false,
            };
            const { data: resBotIa, error: errBotIa } = await esquemaComercio.rpc(
              "com_fn_omnicanal_responder_y_escalar_sistema_webhook",
              {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_texto: RESPUESTA_CONSULTA_BOT_O_IA,
                p_tipo_alerta: "CONSULTA_BOT_O_IA",
                p_motivo_alerta: motivoBotIaWa,
                p_inbound_message_id:
                  String(inboundWa?.id || inboundWa?.wamid || "").trim() || null,
              }
            );
            if (!errBotIa && resBotIa?.ok) {
              await emitirBroadcastServidorOmnicanal(
                supabase,
                negocio,
                "actividad_chat_web",
                {
                  eventoId: String(resBotIa.mensajeId || `wa-botia-${Date.now()}`),
                  claveHilo: String(resBotIa.claveHilo || rec.claveHilo || ""),
                  conversacionId: String(resBotIa.conversacionId || rec.conversacionId),
                  canal: "whatsapp",
                  fase: "RESPUESTA_ARIA",
                  contenido: RESPUESTA_CONSULTA_BOT_O_IA,
                  autorNombre: String(resBotIa.autorNombre || "Carolina · ARIA"),
                  remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
                  remitenteTelefono: tel || null,
                  estadoAtencion: "ESCALADO_HUMANO",
                  datosVentaParcial: parcialBotIaWa,
                  creadoEn: new Date().toISOString(),
                },
                esChatPrivado
              );
              await despacharPushYCampanaStaffOmnicanal({
                supabase,
                negocio,
                tokenWebhook: entrada.token,
                soloVentas: !esChatPrivado,
                soloAdmins: visibilidadChat === "SOLO_ADMIN",
                soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
                titulo: `📞 Atender / Llamar · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
                cuerpoPlano: motivoBotIaWa,
                contenidoHtml: `<p><strong>Atención humana requerida (consulta Bot/IA · ofrecer llamada):</strong> ${motivoBotIaWa}</p>`,
                tag: `wa-botia-${String(rec.conversacionId)}`,
                claveRefBase: `alerta-botia-${String(rec.mensajeId || Date.now())}`,
                resolverUrlPorRol: () =>
                  `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
              });
              return { ok: true, status: 200, accion: "CONSULTA_BOT_O_IA_ESCALADA" };
            }
          }

          // 0) Botón "Más información" en tarjeta de producto -> enviar detalle de la web + "Ejemplos Reales 📸" (Google Photos)
          if (infoProductoSolicitadaBotonWa) {
            const dominioInfo =
              negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
            const resInfoRpc = await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_obtener_info_producto_whatsapp", {
                p_token: entrada.token,
                p_nombre_busqueda: infoProductoSolicitadaBotonWa.producto,
                p_precio_hint: infoProductoSolicitadaBotonWa.precioHint,
              }),
              { data: null }
            );
            let infoProd: any = resInfoRpc?.data ?? null;

            // Respaldo directo contra comun_comercio.com_producto si la RPC aún no estuviera disponible
            if (!infoProd?.ok) {
              try {
                const qBase = infoProductoSolicitadaBotonWa.producto
                  .replace(/\s*[\(,—–\-].*$/, "")
                  .trim();
                const resProds: any = await ejecutarRpcSeguro(
                  esquemaComercio
                    .from("com_producto")
                    .select(
                      "pro_id, pro_nombre, pro_slug, pro_descripcion, pro_detalle_producto, com_variante(var_nombre, var_sku, var_precio, var_detalle_variante, var_activo, var_eliminado_en)"
                    )
                    .eq("pro_negocio", negocio)
                    .eq("pro_activo", true)
                    .is("pro_eliminado_en", null)
                    .ilike("pro_nombre", `%${qBase || infoProductoSolicitadaBotonWa.producto}%`)
                    .limit(3),
                  { data: null as any }
                );
                const prodMatch: any = Array.isArray(resProds?.data) ? resProds.data[0] : null;
                if (prodMatch) {
                  const varsAct = (Array.isArray(prodMatch.com_variante) ? prodMatch.com_variante : []).filter(
                    (v: any) => v && v.var_activo !== false && !v.var_eliminado_en
                  );
                  const varPreferida =
                    (infoProductoSolicitadaBotonWa.precioHint
                      ? varsAct.find(
                          (v: any) =>
                            Math.abs(Number(v.var_precio) - infoProductoSolicitadaBotonWa!.precioHint!) < 0.5
                        )
                      : null) ?? varsAct[0];
                  const detProd = (prodMatch.pro_detalle_producto ?? {}) as Record<string, any>;
                  const detVar = (varPreferida?.var_detalle_variante ?? {}) as Record<string, any>;
                  infoProd = {
                    ok: true,
                    nombre: prodMatch.pro_nombre,
                    slug: prodMatch.pro_slug,
                    descripcionCorta: prodMatch.pro_descripcion,
                    descripcionLarga: detProd.descripcion_larga || detProd.descripcionLarga || null,
                    varianteNombre: varPreferida?.var_nombre || null,
                    sku: varPreferida?.var_sku || null,
                    precio: varPreferida?.var_precio ? Number(varPreferida.var_precio) : null,
                    detalleVariante:
                      detVar.descripcion || detVar.detalle || detVar.caracteristicas || null,
                    albumFotosUrl:
                      detProd.album_google_photos ||
                      detProd.google_photos_url ||
                      detProd.albumFotosUrl ||
                      detProd.ejemplos_reales_url ||
                      null,
                    variantes: varsAct.map((v: any) => ({
                      nombre: v.var_nombre,
                      precio: Number(v.var_precio || 0),
                    })),
                  };
                }
              } catch {
                // Continuar con datos del botón
              }
            }

            const nombreBaseInfo = infoProd?.ok
              ? String(infoProd.nombre || "").trim()
              : infoProductoSolicitadaBotonWa.producto;
            const varianteLimpiaInfo = infoProd?.ok
              ? String(infoProd.varianteNombre || "")
                  .replace(/\s*\(\s*tarifa\s+est[aá]ndar\s*\)/gi, "")
                  .replace(/\s*\(\s*est[aá]ndar\s*\)/gi, "")
                  .trim()
              : "";
            const nombreMostrar =
              varianteLimpiaInfo &&
              !nombreBaseInfo.toLowerCase().includes(varianteLimpiaInfo.toLowerCase()) &&
              !varianteLimpiaInfo.toLowerCase().includes(nombreBaseInfo.toLowerCase())
                ? `${nombreBaseInfo} (${varianteLimpiaInfo})`
                : nombreBaseInfo;
            const precioMostrar =
              infoProd?.ok && Number(infoProd.precio) > 0
                ? Number(infoProd.precio)
                : infoProductoSolicitadaBotonWa.precioHint;
            const precioTxt =
              precioMostrar && precioMostrar > 0
                ? Number.isInteger(precioMostrar)
                  ? String(precioMostrar)
                  : precioMostrar.toFixed(2)
                : null;

            const iconoFichaInfo = tipoVentaActualWa === "CONDOLENCIAS" ? "🤍" : "🌸";
            const lineasInfo: string[] = [
              `${iconoFichaInfo} *${nombreMostrar}*${precioTxt ? ` — *$${precioTxt}*` : ""}`,
            ];

            const descWeb =
              infoProd?.detalleVariante ||
              infoProd?.descripcionLarga ||
              infoProd?.descripcionCorta ||
              "";
            if (descWeb) {
              // Cambio 11: limitar descripción a 220 caracteres para no recortar el enlace "Ejemplos Reales 📸" en WhatsApp
              lineasInfo.push(String(descWeb).trim().slice(0, 220));
            }

            if (Array.isArray(infoProd?.variantes) && infoProd.variantes.length > 1) {
              const listaVars = infoProd.variantes
                .slice(0, 5)
                .map((v: any) => {
                  const pVal = Number(v?.precio || 0);
                  const nombreVar = String(v?.nombre || "").trim();
                  if (!nombreVar) return "";
                  return `  · ${nombreVar}${pVal > 0 ? ` ($${Number.isInteger(pVal) ? pVal : pVal.toFixed(2)})` : ""}`;
                })
                .filter(Boolean)
                .join("\n");
              if (listaVars) {
                lineasInfo.push(`📏 Tamaños disponibles:\n${listaVars}`);
              }
            }

            if (infoProd?.slug) {
              const qsVar = infoProd.sku ? `?variante=${encodeURIComponent(String(infoProd.sku))}` : "";
              lineasInfo.push(`🌐 Ver en la web:\n${dominioInfo}/producto/${String(infoProd.slug)}${qsVar}`);
            }

            const albumReal =
              infoProd?.albumFotosUrl && /^https?:\/\//i.test(String(infoProd.albumFotosUrl))
                ? String(infoProd.albumFotosUrl).trim()
                : "https://photos.app.goo.gl/pARRDFJCASyUW4vRA";
            lineasInfo.push(`Ejemplos Reales 📸:\n${albumReal}`);

            if (precioTxt) {
              lineasInfo.push(`[BOTONES: 👆Comprar $${precioTxt}]`);
            }

            const envInfo = await despacharRespuestaRapidaSistemaWa(lineasInfo.join("\n\n"));
            if (envInfo) {
              return { ok: true, status: 200, accion: "INFO_PRODUCTO_BOTON" };
            }
          }

          // 1) Comprobante de pago por transferencia enviado por el cliente -> alerta a Administrador para validar
          const estadoPagoPrevioWa = detectarPagoYaSolicitadoEnChat(
            datosVentaActualesWa,
            listaHist.map((r: any) => ({
              origen: String(r?.msg_origen || "") as MensajeOmnicanal["origen"],
              contenido: String(r?.msg_contenido || ""),
            }))
          );
          const esStickerWa =
            /!\[Sticker\]\(/i.test(contenidoCliente) ||
            /^🏷️\s*Sticker$/i.test(contenidoCliente.trim()) ||
            /^mensaje\s*\(\s*sticker\s*\)$/i.test(contenidoCliente.trim());
          const esAdjuntoPagoTransferencia =
            !esStickerWa &&
            (Boolean(imagenUrlCliente) || Boolean(rec.documentoUrl)) &&
            (estadoPagoPrevioWa === "SOLICITADO" ||
              /\b(?:comprobante|transferencia|deuna|recibo|pagado|ya\s+pague|ya\s+pagu[eé]|baucher|voucher)\b/i.test(
                textoCliente
              ));
          if (esAdjuntoPagoTransferencia && datosVentaActualesWa.estadoCobro !== "PAGADO") {
            const motivoComp =
              "Comprobante de transferencia recibido — requiere validación de un Administrador para confirmar el pago.";
            const parcialComp: Partial<DatosVentaConversacion> = {
              estadoCobro: "PAGO_SOLICITADO",
              comprobantePendienteValidacion: true,
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "VALIDAR_COMPROBANTE_PAGO",
              alertaAtencionHumanaMotivo: motivoComp,
              alertaAtencionHumanaRevisada: false,
            };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialComp,
              })
            );
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Validación de Pago (Admin)",
                p_contenido: `🧾 ${motivoComp}`,
                p_detalle: {
                  tipo_nota: "VALIDAR_COMPROBANTE_PAGO",
                  imagen_url: imagenUrlCliente || rec.documentoUrl || null,
                },
              })
            );
            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloAdmins: true,
              soloVentas: false,
              titulo: `🧾 Validar comprobante · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
              cuerpoPlano: motivoComp,
              contenidoHtml: `<p><strong>Validación de pago requerida:</strong> ${motivoComp}</p>`,
              tag: `wa-comp-${String(rec.conversacionId)}`,
              claveRefBase: `alerta-comp-${String(rec.mensajeId || Date.now())}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
            });
            const msgRecibo =
              tipoVentaActualWa === "CONDOLENCIAS"
                ? "Gracias, recibimos su comprobante. En unos minutos lo validamos y le confirmamos su pedido."
                : "¡Gracias! Recibimos su comprobante. En unos minutos lo validamos y le confirmamos su pedido 🌸";
            const envRecibo = await despacharRespuestaRapidaSistemaWa(msgRecibo);
            if (envRecibo) {
              return { ok: true, status: 200, accion: "COMPROBANTE_PENDIENTE_VALIDACION_ADMIN" };
            }
          }

          // 2) Imagen citada que no pudimos reconocer -> alertar ayuda humana inmediatamente
          if (
            replyWamidEntrante &&
            !respuestaACitaWa &&
            !productoSeleccionadoBotonWa &&
            /\b(?:este|esta|ese|esa|quiero\s+este|mejor\s+este|el\s+de\s+la\s+foto)\b/i.test(
              textoCliente
            )
          ) {
            const motivoImg =
              "El cliente respondió sobre una imagen/mensaje que el sistema no pudo identificar — requiere ayuda humana.";
            const parcialImg: Partial<DatosVentaConversacion> = {
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "IMAGEN_NO_RECONOCIDA",
              alertaAtencionHumanaMotivo: motivoImg,
              alertaAtencionHumanaRevisada: false,
            };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialImg,
              })
            );
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Alerta Imagen No Reconocida",
                p_contenido: `🖼️ ${motivoImg}`,
                p_detalle: { tipo_nota: "ALERTA_IMAGEN_NO_RECONOCIDA", reply_wamid: replyWamidEntrante },
              })
            );
            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloVentas: !esChatPrivado,
              soloAdmins: visibilidadChat === "SOLO_ADMIN",
              soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
              titulo: `🖼️ Imagen sin reconocer · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
              cuerpoPlano: motivoImg,
              contenidoHtml: `<p><strong>Atención humana:</strong> ${motivoImg}</p>`,
              tag: `wa-img-${String(rec.conversacionId)}`,
              claveRefBase: `alerta-img-${String(rec.mensajeId || Date.now())}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
            });
            return { ok: true, status: 200, accion: "ALERTA_IMAGEN_NO_RECONOCIDA" };
          }

          // 3) Detección determinista de selección por botones (Fecha / Horario / Comprar $XX / Cambio de producto citado)
          const txtLimpioPaso = textoCliente.trim();
          const ahoraEcPaso = new Date();
          const dispHoyPaso = evaluarDisponibilidadEntregaHoyEcuador(
            ahoraEcPaso,
            tipoVentaActualWa
          );
          const hoyIsoPaso = dispHoyPaso.hoyIso;
          const mananaIsoPaso = dispHoyPaso.mananaIso;

          let esBotonFechaHoyOManana = false;
          let esBotonHoyFueraDeHorario = false;
          let esBotonDeseoReservar = false;
          let esBotonHorarioPaso = false;
          let prefijoFechaFeriadoWa: string | null = null;
          let fechaGuardadaEnEsteTurnoWa = false;
          const parcialPasoActual: Partial<DatosVentaConversacion> = {};

          const ultimoBotAntesPaso = String(respBotPrevias[respBotPrevias.length - 1] || "");
          const botPidioFechaExacta = esPreguntaDeFechaExactaBot(ultimoBotAntesPaso);

          // Cambio 7: aceptar botón "Sí, el 26" (día alternativo de feriado)
          const matchSiDiaAlt = txtLimpioPaso.match(/^s[ií],?\s+el\s+(\d{1,2})$/i);
          // Fecha elegida en la lista interactiva de WhatsApp ("Elegir fecha").
          const fechaListaWa = parsearIdListaFecha(btnReplyIdEntrante);
          if (fechaListaWa?.tipo === "otra") {
            const envOtraLista = await despacharRespuestaRapidaSistemaWa(
              "Con gusto 📅 Escríbame la fecha que necesita (por ejemplo: 28 de diciembre)."
            );
            if (envOtraLista) {
              return { ok: true, status: 200, accion: "LISTA_FECHA_OTRA" };
            }
          } else if (fechaListaWa?.tipo === "fecha") {
            const evalLista = evaluarFeriadoEntregaTinkay(fechaListaWa.fechaIso, hoyIsoPaso);
            if (!evalLista.ok) {
              const envFerLista = await despacharRespuestaRapidaSistemaWa(evalLista.mensajeCliente);
              if (envFerLista) {
                return { ok: true, status: 200, accion: "FERIADO_SIN_ANTICIPACION" };
              }
            } else if (fechaListaWa.fechaIso === hoyIsoPaso && !dispHoyPaso.disponibleHoy) {
              esBotonHoyFueraDeHorario = true;
            } else {
              parcialPasoActual.fechaEntrega = fechaListaWa.fechaIso;
              esBotonFechaHoyOManana = true;
              fechaGuardadaEnEsteTurnoWa = true;
              if (evalLista.esFeriado) {
                prefijoFechaFeriadoWa = evalLista.mensajeDentroPlazo;
              }
            }
          } else if (matchSiDiaAlt?.[1]) {
            const resAlt = normalizarFechaEntregaEspanol(
              `${matchSiDiaAlt[1]} de ${hoyIsoPaso.slice(5, 7) === "12" ? "diciembre" : "enero"}`,
              ahoraEcPaso
            );
            if (resAlt.ok) {
              parcialPasoActual.fechaEntrega = resAlt.fechaIso;
              esBotonFechaHoyOManana = true;
              fechaGuardadaEnEsteTurnoWa = true;
            }
          } else if (/^(?:hoy|para\s+hoy|hoy\s+mismo)$/i.test(txtLimpioPaso)) {
            const evalHoyFeriado = evaluarFeriadoEntregaTinkay(hoyIsoPaso, hoyIsoPaso);
            if (!evalHoyFeriado.ok) {
              const envFerHoy = await despacharRespuestaRapidaSistemaWa(evalHoyFeriado.mensajeCliente);
              if (envFerHoy) {
                return { ok: true, status: 200, accion: "FERIADO_HOY_NO_DISPONIBLE" };
              }
            }
            if (dispHoyPaso.disponibleHoy) {
              parcialPasoActual.fechaEntrega = hoyIsoPaso;
              esBotonFechaHoyOManana = true;
              fechaGuardadaEnEsteTurnoWa = true;
            } else {
              // Pasado el corte horario del día (17:30 general / 20:00 condolencias):
              // NO guardar fecha de hoy ni ofrecer rangos vencidos — redirigir a Mañana / Otra fecha.
              esBotonHoyFueraDeHorario = true;
            }
          } else if (/^(?:ma[ñn]ana|para\s+ma[ñn]ana)$/i.test(txtLimpioPaso)) {
            const evalMan = evaluarFeriadoEntregaTinkay(mananaIsoPaso, hoyIsoPaso);
            if (!evalMan.ok) {
              const envFerMan = await despacharRespuestaRapidaSistemaWa(evalMan.mensajeCliente);
              if (envFerMan) {
                return { ok: true, status: 200, accion: "FERIADO_SIN_ANTICIPACION" };
              }
            }
            parcialPasoActual.fechaEntrega = mananaIsoPaso;
            esBotonFechaHoyOManana = true;
            fechaGuardadaEnEsteTurnoWa = true;
          } else if (/^(?:deseo\s+reservar|otra\s+fecha)$/i.test(txtLimpioPaso)) {
            esBotonDeseoReservar = true;
          } else if (
            /^(?:9:00\s*am\s*a\s*1:00\s*pm|0?9:00\s*[-–a]\s*13:00|rango\s*a)$/i.test(txtLimpioPaso)
          ) {
            parcialPasoActual.franjaHora = "A) 09:00 - 13:00";
            esBotonHorarioPaso = true;
          } else if (
            /^(?:1:00\s*pm\s*a\s*5(?::00)?\s*pm|13:00\s*[-–a]\s*17:00|rango\s*b)$/i.test(
              txtLimpioPaso
            )
          ) {
            parcialPasoActual.franjaHora = "B) 13:00 - 17:00";
            esBotonHorarioPaso = true;
          } else if (
            /^(?:5(?::00)?\s*pm\s*a\s*8(?::00)?\s*pm|17:00\s*[-–a]\s*20:00|rango\s*c)$/i.test(
              txtLimpioPaso
            )
          ) {
            parcialPasoActual.franjaHora = "C) 17:00 - 20:00";
            esBotonHorarioPaso = true;
          } else if (
            botPidioFechaExacta ||
            (!datosVentaActualesWa.fechaEntrega && !pareceDireccionOUbicacionCliente(txtLimpioPaso))
          ) {
            // Cambio 1 (respaldo determinista en webhook) + Cambio 7 (feriados).
            // No leer fechas dentro de direcciones (ej. "Casa Girón 12 de octubre").
            const resFechaTxt = normalizarFechaEntregaEspanol(txtLimpioPaso, ahoraEcPaso);
            if (resFechaTxt.ok) {
              const evalFeriado = evaluarFeriadoEntregaTinkay(resFechaTxt.fechaIso, hoyIsoPaso);
              if (!evalFeriado.ok) {
                const envFer = await despacharRespuestaRapidaSistemaWa(evalFeriado.mensajeCliente);
                if (envFer) {
                  return { ok: true, status: 200, accion: "FERIADO_SIN_ANTICIPACION" };
                }
              } else {
                parcialPasoActual.fechaEntrega = resFechaTxt.fechaIso;
                esBotonFechaHoyOManana = true;
                fechaGuardadaEnEsteTurnoWa = true;
                if (evalFeriado.esFeriado) {
                  prefijoFechaFeriadoWa = evalFeriado.mensajeDentroPlazo;
                }
              }
            } else if (botPidioFechaExacta && !/\?/.test(txtLimpioPaso)) {
              const envAclFecha = await despacharRespuestaRapidaSistemaWa(
                "¿Me confirma la fecha, por favor? (por ejemplo: 24 de diciembre)"
              );
              if (envAclFecha) {
                return { ok: true, status: 200, accion: "ACLARAR_FECHA_RESERVA" };
              }
            }
          }

          // Cambio 4: si sigue faltando fechaEntrega y ya no viene en el turno actual, revisar los
          // últimos 6 mensajes del cliente antes de volver a preguntar la fecha.
          if (
            !datosVentaActualesWa.fechaEntrega &&
            !parcialPasoActual.fechaEntrega &&
            msgsClientePrevios.length > 0
          ) {
            const fechaRecuperada = extraerFechaDeMensajesPreviosCliente(
              msgsClientePrevios,
              ahoraEcPaso,
              6
            );
            if (fechaRecuperada) {
              const evalRec = evaluarFeriadoEntregaTinkay(fechaRecuperada.fechaIso, hoyIsoPaso);
              if (evalRec.ok) {
                parcialPasoActual.fechaEntrega = fechaRecuperada.fechaIso;
                fechaGuardadaEnEsteTurnoWa = true;
              }
            }
          }

          // Si el cliente eligió un rango horario luego de que el bot confirmara entrega "para hoy",
          // inferir fechaEntrega = hoy para avanzar directo a Ubicación sin retroceder a pedir fecha.
          if (esBotonHorarioPaso && !datosVentaActualesWa.fechaEntrega && dispHoyPaso.disponibleHoy) {
            const ultimoBotPaso = String(respBotPrevias[respBotPrevias.length - 1] || "");
            if (
              /\b(?:para\s+entrega\s+hoy|entrega\s+hoy|disponible\s+para\s+(?:entrega\s+)?hoy|para\s+hoy)\b/i.test(
                ultimoBotPaso
              ) &&
              !/\b(?:ya\s+cerramos|no\s+recibimos|cerramos\s+los\s+rangos)\b/i.test(ultimoBotPaso)
            ) {
              parcialPasoActual.fechaEntrega = hoyIsoPaso;
            }
          }

          if (Object.keys(parcialPasoActual).length > 0) {
            const prevPaso = { ...datosPersistidosWa };
            datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialPasoActual };
            datosPersistidosWa = { ...datosPersistidosWa, ...parcialPasoActual };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialPasoActual,
              })
            );
            await registrarLogDatosPedidoWa(prevPaso, parcialPasoActual);
          }

          // 3b) Capturar datos de entrega/tarjeta enviados espontáneamente (antes o después del pago)
          // o al responder una pregunta individual post-pago (fallecido / sala / quién recibe).
          const datosEspontaneosDetectados = extraerDatosEntregaYTarjetaEspontaneos(textoCliente, {
            tipoVenta: tipoVentaActualWa,
            ultimoMensajeBot: respBotPrevias[respBotPrevias.length - 1] ?? null,
            yaPagado:
              datosVentaActualesWa.estadoCobro === "PAGADO" ||
              datosVentaActualesWa.estadoCobro === "CREDITO_PENDIENTE" ||
              esClienteCreditoWa,
            datosExistentes: datosVentaActualesWa,
          });
          if (Object.keys(datosEspontaneosDetectados).length > 0) {
            const prevEsp = { ...datosPersistidosWa };
            datosEspontaneosParcialWa = datosEspontaneosDetectados;
            datosVentaActualesWa = { ...datosVentaActualesWa, ...datosEspontaneosDetectados };
            datosPersistidosWa = { ...datosPersistidosWa, ...datosEspontaneosDetectados };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: datosEspontaneosDetectados,
              })
            );
            await registrarLogDatosPedidoWa(prevEsp, datosEspontaneosDetectados);

            // Si el cliente dictó mensaje/firma de tarjeta y ya existe una orden de taller vinculada,
            // sincronizar la dedicatoria directamente en `com_orden_taller` para que aparezca al abrir `/tarjeta-editar/<token>`.
            if (
              (datosEspontaneosDetectados.dedicatoriaTarjeta ||
                datosEspontaneosDetectados.firmaTarjeta) &&
              datosVentaActualesWa.codigoPedido
            ) {
              const dedCompSync = [
                datosVentaActualesWa.dedicatoriaTarjeta?.trim(),
                datosVentaActualesWa.firmaTarjeta?.trim()
                  ? `— ${datosVentaActualesWa.firmaTarjeta.trim()}`
                  : null,
              ]
                .filter(Boolean)
                .join("\n");
              if (dedCompSync) {
                await ejecutarRpcSeguro(
                  esquemaComercio.rpc("com_fn_omnicanal_actualizar_dedicatoria_orden_webhook", {
                    p_token: entrada.token,
                    p_codigo_pedido: datosVentaActualesWa.codigoPedido,
                    p_dedicatoria: dedCompSync,
                  })
                );
              }
            }

            // Si el pago ya está confirmado o es cliente con crédito y se acaba de registrar un dato individual de entrega
            // o el texto de la tarjeta, responder determinísticamente (NUNCA pedir pago).
            if (
              datosVentaActualesWa.estadoCobro === "PAGADO" ||
              datosVentaActualesWa.estadoCobro === "CREDITO_PENDIENTE" ||
              esClienteCreditoWa
            ) {
              if (
                datosEspontaneosDetectados.quienRecibe ||
                datosEspontaneosDetectados.salaServicio
              ) {
                const pasoPostPagoSig = resolverSiguientePasoFlujoGuiadoChat({
                  datosVenta: datosVentaActualesWa,
                  ahora: ahoraEcPaso,
                  prefijoConfirmacion: saludoRetornoWa.debeSaludarRetorno
                    ? saludoRetornoWa.saludoCorto
                    : null,
                  tipoVenta: tipoVentaActualWa,
                  urlTarjetaVirtual: datosVentaActualesWa.urlTarjetaVirtual || null,
                  esClienteCredito: esClienteCreditoWa,
                });
                if (pasoPostPagoSig) {
                  const envPost = await despacharRespuestaRapidaSistemaWa(pasoPostPagoSig.mensaje);
                  if (envPost) {
                    return {
                      ok: true,
                      status: 200,
                      accion: `FLUJO_POSTPAGO_INDIVIDUAL_${pasoPostPagoSig.paso}`,
                    };
                  }
                }
              } else if (
                datosEspontaneosDetectados.dedicatoriaTarjeta ||
                datosEspontaneosDetectados.firmaTarjeta
              ) {
                const esCondTarj = tipoVentaActualWa === "CONDOLENCIAS";
                const textoTarjGuardado = [
                  datosEspontaneosDetectados.dedicatoriaTarjeta,
                  datosEspontaneosDetectados.firmaTarjeta
                    ? `— ${datosEspontaneosDetectados.firmaTarjeta}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" ");
                const urlEdTarj = (datosVentaActualesWa.urlTarjetaVirtual || "").trim();
                const tieneLinkEdReal = /\/tarjeta-editar\//i.test(urlEdTarj);
                const notaLinkEd = tieneLinkEdReal
                  ? `\n\n✏️ Puede revisar o editar su ${
                      esCondTarj ? "tarjeta de condolencias" : "tarjeta de dedicatoria"
                    } aquí (editable hasta momentos antes de coordinar la entrega):\n${urlEdTarj}`
                  : "";
                const prefRetTarj = saludoRetornoWa.debeSaludarRetorno
                  ? `${saludoRetornoWa.saludoCorto}\n\n`
                  : "";
                const msgTarjOk = `${prefRetTarj}Gracias. ${
                  esCondTarj ? "🤍" : "🌸"
                } Quedó registrado el mensaje para su tarjeta: "${textoTarjGuardado}".${notaLinkEd}`;
                const envTarjOk = await despacharRespuestaRapidaSistemaWa(msgTarjOk);
                if (envTarjOk) {
                  return { ok: true, status: 200, accion: "POSTPAGO_TARJETA_REGISTRADA" };
                }
              }
            }
          }

          if (funerariaAmbiguaWa && funerariaAmbiguaWa.opciones.length >= 2) {
            const botonesSede = funerariaAmbiguaWa.opciones.map((o) => o.etiqueta).join(" | ");
            const msgSede = `¿En cuál sede de *${funerariaAmbiguaWa.marca}* sería la entrega? 📍\n[BOTONES: ${botonesSede}]`;
            const envSede = await despacharRespuestaRapidaSistemaWa(msgSede);
            if (envSede) {
              return { ok: true, status: 200, accion: "DESAMBIGUAR_SEDE_FUNERARIA" };
            }
          }

          if (esBotonHoyFueraDeHorario) {
            const prefSaludoCerrado = saludoRetornoWa.debeSaludarRetorno
              ? `${saludoRetornoWa.saludoCorto}\n\n`
              : "";
            const msgHoyCerrado =
              tipoVentaActualWa === "CONDOLENCIAS"
                ? `${prefSaludoCerrado}Para hoy ya cerramos las entregas del día (nuestra tienda atiende de 9:00 am a 6:00 pm y las entregas de condolencias disponibles hasta las 8:00 pm). 🤍 ¿Desea agendar su pedido para mañana o para otra fecha?\n[BOTONES: Mañana | Otra fecha]`
                : `${prefSaludoCerrado}Para hoy ya cerramos el horario de entregas del mismo día (recibimos pedidos para el mismo día hasta las 5:00 pm). 🌸 ¿Desea agendar su pedido para mañana o para otra fecha?\n[BOTONES: Mañana | Otra fecha]`;
            const envCerrado = await despacharRespuestaRapidaSistemaWa(msgHoyCerrado);
            if (envCerrado) {
              return { ok: true, status: 200, accion: "FLUJO_GUIADO_HOY_FUERA_DE_HORARIO" };
            }
          }

          if (esBotonDeseoReservar) {
            const prefSaludoRes = saludoRetornoWa.debeSaludarRetorno
              ? `${saludoRetornoWa.saludoCorto}\n\n`
              : "";
            const listaFechasRes = construirListaFechasWhatsapp({
              hoyIso: hoyIsoPaso,
              incluirHoy: false,
              incluirManana: false,
              cantidadFechas: 9,
            });
            const msgReservar =
              (tipoVentaActualWa === "CONDOLENCIAS"
                ? `${prefSaludoRes}Con gusto. 📅 Elija la fecha de entrega o escríbala.`
                : `${prefSaludoRes}¡Con gusto! 📅 Elija la fecha de entrega o escríbala 👇`) +
              (listaFechasRes ? `\n${listaFechasRes}` : "");
            const envRes = await despacharRespuestaRapidaSistemaWa(msgReservar);
            if (envRes) {
              return { ok: true, status: 200, accion: "FLUJO_GUIADO_PEDIR_FECHA_RESERVA" };
            }
          }

          // 3c) Regreso desde la Tienda Web mediante el botón `Comprar [WhatsApp]`:
          // `Hola, deseo comprar: *Corona XXL (Solo Rosas)* — $150 💐 ...`
          const retornoCompraWebWa = parsearRetornoCompraWebWhatsapp(textoCliente);
          if (retornoCompraWebWa?.producto) {
            const prevRetWeb = { ...datosPersistidosWa };
            datosProductoCitadoWa = retornoCompraWebWa;
            datosVentaActualesWa = { ...datosVentaActualesWa, ...retornoCompraWebWa };
            productoYaIdentificadoWa = retornoCompraWebWa.producto;
            tipoVentaActualWa = clasificarTipoVentaOmnicanal({
              datosVenta: datosVentaActualesWa,
              mensajes: mensajesHistTipados,
              textoAdicional: textoCliente,
            });
            const parcialRetWeb: Partial<DatosVentaConversacion> = {
              ...retornoCompraWebWa,
              clasificacionPedido:
                datosVentaActualesWa.clasificacionPedido || tipoVentaActualWa,
            };
            datosPersistidosWa = { ...datosPersistidosWa, ...parcialRetWeb };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialRetWeb,
              })
            );
            await registrarLogDatosPedidoWa(prevRetWeb, parcialRetWeb);
          }

          const esCambioProductoCitadoWa = Boolean(
            !retornoCompraWebWa &&
              datosProductoCitadoWa &&
              !productoSeleccionadoBotonWa &&
              esSeleccionProductoPorCitaCorta(txtLimpioPaso)
          );

          const esUbicacionReconocidaFlujoWa = Boolean(
            fraseEnvioReconocidoWa && datosUbicacionParcialWa
          );

          if (
            productoSeleccionadoBotonWa ||
            retornoCompraWebWa?.producto ||
            esBotonFechaHoyOManana ||
            esBotonHorarioPaso ||
            esCambioProductoCitadoWa ||
            esUbicacionReconocidaFlujoWa
          ) {
            const esCondPrefijo = tipoVentaActualWa === "CONDOLENCIAS";
            const notaInmediataOtraFecha =
              datosVentaActualesWa.fechaEntrega &&
              datosVentaActualesWa.fechaEntrega > hoyIsoPaso &&
              datosVentaActualesWa.producto &&
              esProductoDeEntregaInmediata(datosVentaActualesWa.producto)
                ? construirMensajeInmediataOtraFecha(
                    datosVentaActualesWa.producto,
                    datosVentaActualesWa.fechaEntrega,
                    datosVentaActualesWa.precioProducto
                  )
                : null;
            const prefijoBase = productoSeleccionadoBotonWa
              ? esCondPrefijo
                ? `Muy bien, el *${limpiarNombreProductoConversacional(productoSeleccionadoBotonWa.producto) || productoSeleccionadoBotonWa.producto}*.`
                : `¡Excelente elección! 🌸 Seleccionó *${limpiarNombreProductoConversacional(productoSeleccionadoBotonWa.producto) || productoSeleccionadoBotonWa.producto}*.`
              : retornoCompraWebWa?.producto
                ? esCondPrefijo
                  ? `Muy bien, recibimos su selección desde la web: *${limpiarNombreProductoConversacional(retornoCompraWebWa.producto) || retornoCompraWebWa.producto}*.`
                  : `¡Excelente elección! 🌸 Recibimos su selección desde la web: *${limpiarNombreProductoConversacional(retornoCompraWebWa.producto) || retornoCompraWebWa.producto}*.`
                : esCambioProductoCitadoWa && datosProductoCitadoWa?.producto
                  ? esCondPrefijo
                    ? `Con gusto, actualizamos su selección a *${limpiarNombreProductoConversacional(datosProductoCitadoWa.producto) || datosProductoCitadoWa.producto}*. 🤍`
                    : `¡Con gusto! 🌸 Actualizamos su pedido a *${limpiarNombreProductoConversacional(datosProductoCitadoWa.producto) || datosProductoCitadoWa.producto}*.`
                  : esUbicacionReconocidaFlujoWa && fraseEnvioReconocidoWa
                    ? fraseEnvioReconocidoWa
                    : prefijoFechaFeriadoWa
                      ? [prefijoFechaFeriadoWa, notaInmediataOtraFecha].filter(Boolean).join("\n\n")
                      : notaInmediataOtraFecha
                        ? notaInmediataOtraFecha
                        : fechaGuardadaEnEsteTurnoWa && datosVentaActualesWa.fechaEntrega
                          ? `Perfecto, entrega el *${formatearFechaConDiaSemanaEspanol(
                              datosVentaActualesWa.fechaEntrega
                            )}*${esCondPrefijo ? "" : " 🌸"}`
                          : null;
            const prefijoPaso = saludoRetornoWa.debeSaludarRetorno
              ? [saludoRetornoWa.saludoCorto, prefijoBase].filter(Boolean).join("\n\n")
              : prefijoBase;
            const fechaSinOpcionesAunWa =
              esBotonFechaHoyOManana &&
              !productoSeleccionadoBotonWa &&
              !retornoCompraWebWa?.producto &&
              !datosVentaActualesWa.producto &&
              tipoVentaActualWa === "FLORISTERIA_OCASIONES" &&
              !analizarContextoCatalogoEnChat(respBotPrevias, null).yaMostroCatalogoOpciones;
            const siguientePaso = fechaSinOpcionesAunWa
              ? null
              : resolverSiguientePasoFlujoGuiadoChat({
              datosVenta: datosVentaActualesWa,
              ahora: ahoraEcPaso,
              prefijoConfirmacion: prefijoPaso,
              tipoVenta: tipoVentaActualWa,
              esClienteCredito: esClienteCreditoWa,
              urlTarjetaVirtual:
                datosVentaActualesWa.urlTarjetaVirtual ||
                `${negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda}/tarjeta-ejemplo/virtual`,
            });
            if (siguientePaso) {
              // Si el cliente presionó "Comprar $XX" y el bot YA había preguntado exactamente el siguiente paso
              // (ej. ya había enviado [Hoy | Deseo Reservar]), solo registramos el producto/precio y confirmamos "Listo 👍🏼"
              if (
                (productoSeleccionadoBotonWa || esCambioProductoCitadoWa) &&
                ultimoMensajeBotYaPidioPaso(respBotPrevias, siguientePaso.paso)
              ) {
                const msgListo = saludoRetornoWa.debeSaludarRetorno
                  ? `${saludoRetornoWa.saludoCorto}\n\nListo 👍🏼`
                  : "Listo 👍🏼";
                const envListo = await despacharRespuestaRapidaSistemaWa(msgListo);
                if (envListo) {
                  return { ok: true, status: 200, accion: "PRODUCTO_REGISTRADO_SIN_REPETIR_PASO" };
                }
              }
              if (siguientePaso.marcarPagoSolicitado) {
                const parcialPagoSol: Partial<DatosVentaConversacion> = {
                  estadoCobro: "PAGO_SOLICITADO",
                  pagoSolicitadoEn: new Date().toISOString(),
                  alertaAtencionHumanaRevisada: false,
                };
                datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialPagoSol };
                await ejecutarRpcSeguro(
                  esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                    p_token: entrada.token,
                    p_conversacion_id: rec.conversacionId,
                    p_parcial: parcialPagoSol,
                  })
                );
              } else if (
                siguientePaso.marcarCreditoPendiente &&
                datosVentaActualesWa.estadoCobro !== "PAGADO" &&
                datosVentaActualesWa.estadoCobro !== "CREDITO_PENDIENTE"
              ) {
                const parcialCredito: Partial<DatosVentaConversacion> = {
                  estadoCobro: "CREDITO_PENDIENTE",
                };
                datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialCredito };
                await ejecutarRpcSeguro(
                  esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                    p_token: entrada.token,
                    p_conversacion_id: rec.conversacionId,
                    p_parcial: parcialCredito,
                  })
                );
              }
              const ultimoBotParaMenu = String(respBotPrevias[respBotPrevias.length - 1] || "").trim();
              const esMenuIdenticoAlUltimo =
                siguientePaso.mensaje.includes("[BOTONES:") &&
                ultimoBotParaMenu.length > 0 &&
                ultimoBotParaMenu.replace(/\s+/g, " ").toLowerCase() ===
                  siguientePaso.mensaje.replace(/\s+/g, " ").toLowerCase();
              if (!esMenuIdenticoAlUltimo) {
                const enviadoPaso = await despacharRespuestaRapidaSistemaWa(siguientePaso.mensaje);
                if (enviadoPaso) {
                  return { ok: true, status: 200, accion: `FLUJO_GUIADO_${siguientePaso.paso}` };
                }
              }
            }
          }

          // 4) Pregunta sobre incluir tarjeta o mensaje: respuesta exacta y concisa con enlace de ejemplo
          // (sin pedir todavía datos de entrega ni texto de tarjeta antes de confirmar el pago)
          if (detectarPreguntaIncluirTarjeta(textoCliente)) {
            const dominioTarjWa =
              negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
            const msgTarjBase = construirRespuestaIncluirTarjetaChat({
              tipoVenta: tipoVentaActualWa,
              estadoCobro: datosVentaActualesWa.estadoCobro,
              urlTarjetaVirtual: datosVentaActualesWa.urlTarjetaVirtual,
              dominioWeb: dominioTarjWa,
            });
            const msgTarjFinal = saludoRetornoWa.debeSaludarRetorno
              ? `${saludoRetornoWa.saludoCorto}\n\n${msgTarjBase}`
              : msgTarjBase;
            const envTarj = await despacharRespuestaRapidaSistemaWa(msgTarjFinal);
            if (envTarj) {
              return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_INCLUIR_TARJETA" };
            }
          }

          // 4b) Pregunta sobre servicio a domicilio / envíos: respuesta rápida reutilizable
          // con foto del auto de reparto (pedestal en condolencias, box en resto de productos)
          if (
            negocio === "tinkay" &&
            detectarPreguntaServicioDomicilio(textoCliente) &&
            !datosUbicacionParcialWa
          ) {
            const atajoDom =
              tipoVentaActualWa === "CONDOLENCIAS"
                ? "/DomicilioCondolencias"
                : "/Domicilio";
            let rrpGuardadaDom: { contenido: string; imagenUrl?: string | null } | null = null;
            try {
              const { data: resRrpDom } = await esquemaComercio.rpc(
                "com_fn_omnicanal_obtener_respuesta_rapida_webhook",
                {
                  p_token: entrada.token,
                  p_atajo: atajoDom,
                }
              );
              if (resRrpDom?.ok && resRrpDom?.encontrada && resRrpDom?.contenido) {
                rrpGuardadaDom = {
                  contenido: String(resRrpDom.contenido),
                  imagenUrl: resRrpDom.imagenUrl ? String(resRrpDom.imagenUrl) : null,
                };
              }
            } catch {
              // Usar plantilla por defecto si aún no aplica el RPC
            }
            const domRes = construirRespuestaServicioDomicilioChat({
              tipoVenta: tipoVentaActualWa,
              respuestaGuardada: rrpGuardadaDom,
              dominioWeb: "https://www.tinkay.net",
            });
            const msgDomFinal = saludoRetornoWa.debeSaludarRetorno
              ? `${saludoRetornoWa.saludoCorto}\n\n${domRes.texto}`
              : domRes.texto;
            const envDom = await despacharRespuestaRapidaSistemaWa(msgDomFinal, domRes.imagenUrl);
            if (envDom) {
              return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_SERVICIO_DOMICILIO" };
            }
          }

          // Política de pago completo: si el cliente pide abonar, pagar una parte o contra entrega,
          // se le explica la política y se comparte el mensaje de confianza (tienda física + testimonios).
          if (
            negocio === "tinkay" &&
            !esClienteCreditoWa &&
            datosVentaActualesWa.estadoCobro !== "PAGADO" &&
            detectarConsultaPagoParcialCliente(textoCliente)
          ) {
            const envPolitica = await despacharRespuestaRapidaSistemaWa(
              construirMensajeConfianzaPagoTinkay({ incluirPoliticaPagoCompleto: true })
            );
            if (envPolitica) {
              return { ok: true, status: 200, accion: "POLITICA_PAGO_COMPLETO_CONFIANZA" };
            }
          }

          // Flujo automático de pago con 2 botones:
          // A) "¿Cómo pago / cómo realizo el pago?" -> 2 botones: Vía Transferencia | Tarjeta Crédito
          const preguntaComoPagar = detectarPreguntaComoPagar(textoCliente);
          const seleccionPago = preguntaComoPagar
            ? null
            : detectarSeleccionMetodoPagoBoton(textoCliente);
          const cobroListoWa =
            Number(datosVentaActualesWa.totalManual) > 0 ||
            Boolean(
              limpiarNombreProductoConversacional(datosVentaActualesWa.producto) &&
                Number(datosVentaActualesWa.precioProducto) > 0
            );

          // Factura: el cliente la pide → enlace del formulario de datos (nunca se piden en el chat).
          if (!btnReplyIdEntrante && rec.conversacionId && detectarSolicitudFacturaCliente(textoCliente)) {
            const datosFacturaYaWa = normalizarDatosFacturacionCliente(datosVentaActualesWa.datosFacturacion);
            const facturaEmitidaWa = facturaEmitidaVigente(datosVentaActualesWa.facturaEmitida);
            const { generarTokenFacturacionServidor } = await import("./token-orden-firmada");
            const tokenFacturaWa = generarTokenFacturacionServidor("CNV", String(rec.conversacionId));
            const urlFacturaWa = tokenFacturaWa
              ? urlFormularioFacturacion(
                  negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda,
                  tokenFacturaWa
                )
              : null;
            const parcialFacturaWa: Partial<DatosVentaConversacion> = facturaEmitidaWa
              ? {
                  alertaAtencionHumana: true,
                  alertaAtencionHumanaTipo: "FACTURA_PENDIENTE",
                  alertaAtencionHumanaMotivo: `El cliente volvió a preguntar por su factura${
                    facturaEmitidaWa.numero ? ` N° ${facturaEmitidaWa.numero}` : ""
                  } (ya emitida): confirme que le llegó.`,
                  alertaAtencionHumanaRevisada: false,
                }
              : datosFacturaYaWa
              ? {
                  facturaSolicitada: true,
                  alertaAtencionHumana: true,
                  alertaAtencionHumanaTipo: "FACTURA_PENDIENTE",
                  alertaAtencionHumanaMotivo: "El cliente pide su factura y ya envió sus datos: falta emitirla.",
                  alertaAtencionHumanaRevisada: false,
                }
              : { facturaSolicitada: true };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialFacturaWa,
              })
            );
            datosVentaActualesWa = { ...datosVentaActualesWa, ...parcialFacturaWa };
            const msgFacturaWa = facturaEmitidaWa
              ? textoFacturaYaEmitida(facturaEmitidaWa.numero)
              : datosFacturaYaWa
              ? MENSAJE_FACTURA_DATOS_YA_RECIBIDOS
              : urlFacturaWa
                ? textoMensajeEnlaceFacturacion(urlFacturaWa, {
                    condolencias: tipoVentaActualWa === "CONDOLENCIAS",
                  })
                : null;
            // Mensaje que solo pide la factura: respuesta directa. Si trae más cosas, Carolina
            // responde todo y comparte el enlace.
            const soloPideFacturaWa = esMensajeSoloFactura(textoCliente);
            if (msgFacturaWa && soloPideFacturaWa) {
              const envFacturaWa = await despacharRespuestaRapidaSistemaWa(msgFacturaWa);
              if (envFacturaWa) {
                return { ok: true, status: 200, accion: "FACTURA_ENLACE_FORMULARIO" };
              }
            }
            bloqueFacturaWa = facturaEmitidaWa
              ? `\n[FACTURA: su factura${facturaEmitidaWa.numero ? ` N° ${facturaEmitidaWa.numero}` : ""} ya fue emitida y le llega a su correo. Si no la encuentra, dile que avise y se la reenviamos por este medio. NO pidas datos.]`
              : datosFacturaYaWa
              ? `\n[FACTURA: el cliente ya envió sus datos de facturación. Dile que la factura se está emitiendo y se la enviamos por este medio y a su correo. NO pidas datos.]`
              : urlFacturaWa
                ? `\n[FACTURA: el cliente pidió factura. NO le pidas los datos en el chat: comparte EXACTAMENTE este enlace para que los llene (nombre o razón social, cédula o RUC, teléfono, correo y dirección): ${urlFacturaWa}]`
                : "";
          }

          // Foto de su arreglo o de su tarjeta: si el taller ya la subió se envía; si no, alerta.
          const pideFotoWa =
            !btnReplyIdEntrante && rec.conversacionId ? detectarPedidoFotoCliente(textoCliente) : null;
          if (pideFotoWa) {
            const { buscarFotosTallerDeChatServidor } = await import("./fotos-taller-servidor");
            const infoFotoWa = await buscarFotosTallerDeChatServidor(String(rec.conversacionId));
            if (infoFotoWa) {
              const quiereWa: Array<"arreglo" | "tarjeta"> =
                pideFotoWa === "ambas" ? ["arreglo", "tarjeta"] : [pideFotoWa];
              const urlDeWa = (c: "arreglo" | "tarjeta") =>
                c === "tarjeta" ? infoFotoWa.fotos?.tarjetaUrl ?? null : infoFotoWa.fotos?.arregloUrl ?? null;
              const faltanWa = quiereWa.filter((c) => !urlDeWa(c));
              let enviadasWa = 0;
              for (const c of quiereWa) {
                const u = urlDeWa(c);
                if (u && (await despacharRespuestaRapidaSistemaWa(textoEnvioFotoTaller(c), u))) enviadasWa += 1;
              }
              const nombresFaltanWa = faltanWa.map((c) => (c === "tarjeta" ? "la tarjeta" : "el arreglo")).join(" y ");
              if (faltanWa.length > 0) {
                const alertaOtraWa =
                  Boolean(datosVentaActualesWa.alertaAtencionHumana) &&
                  !datosVentaActualesWa.alertaAtencionHumanaRevisada &&
                  !["PREGUNTA_REPETIDA", "CATALOGO_REPETIDO", "MENSAJE_CORTESIA", "FOTO_PEDIDO_CLIENTE"].includes(
                    String(datosVentaActualesWa.alertaAtencionHumanaTipo || "")
                  );
                if (!alertaOtraWa) {
                  await ejecutarRpcSeguro(
                    esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                      p_token: entrada.token,
                      p_conversacion_id: rec.conversacionId,
                      p_parcial: {
                        alertaAtencionHumana: true,
                        alertaAtencionHumanaTipo: "FOTO_PEDIDO_CLIENTE",
                        alertaAtencionHumanaMotivo: `El cliente pide foto de ${nombresFaltanWa} (pedido ${infoFotoWa.codigo}) y el taller aún no la sube.`,
                        alertaAtencionHumanaRevisada: false,
                      },
                    })
                  );
                }
              }
              if (faltanWa.length === 0 && enviadasWa === quiereWa.length && textoCliente.trim().length <= 90) {
                return { ok: true, status: 200, accion: "FOTO_TALLER_ENVIADA" };
              }
              bloqueFotoTallerWa =
                (enviadasWa > 0
                  ? `\n[FOTO: ya le enviamos la foto que pidió. No la vuelvas a mencionar; responde solo lo demás.]`
                  : "") +
                (faltanWa.length > 0
                  ? `\n[FOTO: el cliente pide foto de ${nombresFaltanWa} de su pedido. El taller aún no la sube: dile que se la compartimos en cuanto esté lista. NO digas que no se toman fotos.]`
                  : "");
            }
          }

          // Preguntas frecuentes del equipo: si el mensaje es solo esa pregunta, se responde con la
          // respuesta aprobada. Si ya hay monto para cobrar y pregunta cómo pagar, sigue el flujo de pago.
          if (!btnReplyIdEntrante && !(cobroListoWa && (preguntaComoPagar || seleccionPago))) {
            const faqEncontradaWa = buscarPreguntaFrecuenteCliente(
              textoCliente,
              await obtenerPreguntasFrecuentesWa()
            );
            if (faqEncontradaWa) {
              const textoFaq = interpolarRespuestaRapida(faqEncontradaWa.faq.contenido, {
                nombre: datosVentaActualesWa.nombreCliente || nombreCorto,
                negocio,
                producto: datosVentaActualesWa.producto || productoYaIdentificadoWa,
              }).trim();
              const msgFaqFinal = saludoRetornoWa.debeSaludarRetorno
                ? `${saludoRetornoWa.saludoCorto}\n\n${textoFaq}`
                : textoFaq;
              const envFaq = await despacharRespuestaRapidaSistemaWa(
                msgFaqFinal,
                faqEncontradaWa.faq.imagenUrl ?? null
              );
              if (envFaq) {
                return { ok: true, status: 200, accion: "RESPUESTA_PREGUNTA_FRECUENTE" };
              }
            }
          }

          // "¿Puedo pagar con tarjeta?" sin monto para cobrar: es una pregunta, se responde primero
          // (en Eventos se habla de la proforma, no de un arreglo).
          const consultaMetodoPagoWa = detectarConsultaMetodoPagoDisponible(textoCliente);
          if (consultaMetodoPagoWa && !cobroListoWa) {
            const envConsultaPago = await despacharRespuestaRapidaSistemaWa(
              construirRespuestaMetodosPagoDisponibles({
                tipoVenta: tipoVentaActualWa,
                metodo: consultaMetodoPagoWa,
                faltaProducto: !limpiarNombreProductoConversacional(
                  datosVentaActualesWa.producto || productoYaIdentificadoWa
                ),
              })
            );
            if (envConsultaPago) {
              return { ok: true, status: 200, accion: "RESPUESTA_METODOS_PAGO_DISPONIBLES" };
            }
          }

          // Nunca cobrar sin el arreglo: sin producto y precio el total sería solo el envío.
          const faltaProductoParaCobroWa = (preguntaComoPagar || seleccionPago) && !cobroListoWa;
          if (faltaProductoParaCobroWa && tipoVentaActualWa === "EVENTOS") {
            const envEventoPago = await despacharRespuestaRapidaSistemaWa(
              construirRespuestaMetodosPagoDisponibles({ tipoVenta: "EVENTOS", metodo: "GENERAL" })
            );
            if (envEventoPago) {
              return { ok: true, status: 200, accion: "PAGO_EVENTO_SIN_PROFORMA" };
            }
          }
          if (faltaProductoParaCobroWa) {
            const envSinProducto = await despacharRespuestaRapidaSistemaWa(
              tipoVentaActualWa === "CONDOLENCIAS"
                ? "Antes de enviarle los datos de pago, ¿me confirma qué arreglo eligió? Puede tocar «Comprar» en la foto del arreglo o escribirme su nombre."
                : "Antes de enviarle los datos de pago, ¿me confirma qué arreglo eligió? Puede tocar «Comprar» en la foto del arreglo o escribirme su nombre 🌸"
            );
            if (envSinProducto) {
              return { ok: true, status: 200, accion: "PAGO_SIN_PRODUCTO_CONFIRMAR_ARREGLO" };
            }
          }

          if (preguntaComoPagar) {
            const { construirMensajeComoPagarConBotonesChat } = await import(
              "./configuracion-tienda-checkout"
            );
            const totalAct = calcularTotalDatosVenta(datosVentaActualesWa);
            const msgBotonesPago = construirMensajeComoPagarConBotonesChat({
              producto: datosVentaActualesWa.producto || productoYaIdentificadoWa,
              montoTotal: totalAct > 0 ? totalAct : null,
            });
            const enviado = await despacharRespuestaRapidaSistemaWa(msgBotonesPago);
            if (enviado) {
              return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_COMO_PAGAR" };
            }
          } else if (seleccionPago === "TRANSFERENCIA") {
            const {
              construirMensajeDatosPagoChat,
              crearConfiguracionTiendaCheckoutPorDefecto,
            } = await import("./configuracion-tienda-checkout");
            const { obtenerConfiguracionTiendaCheckoutAction } = await import(
              "./acciones-tienda-checkout"
            );
            const cfgCheckout =
              (await obtenerConfiguracionTiendaCheckoutAction(negocio).catch(() => null)) ??
              crearConfiguracionTiendaCheckoutPorDefecto(negocio);
            const totalAct = calcularTotalDatosVenta(datosVentaActualesWa);
            const conceptoTransfer =
              limpiarNombreProductoConversacional(
                datosVentaActualesWa.producto || productoYaIdentificadoWa
              ) || null;
            // Los datos de pago salen siempre de la respuesta rápida oficial /datospago (la misma
            // que usan las asesoras). Solo si todavía no existe se arman desde la configuración.
            let rrDatosPago: { contenido: string; imagenUrl: string | null } | null = null;
            try {
              const { data: resRrPago } = await esquemaComercio.rpc(
                "com_fn_omnicanal_datos_pago_webhook",
                { p_token: entrada.token }
              );
              if (resRrPago?.ok && String(resRrPago.contenido || "").trim()) {
                rrDatosPago = {
                  contenido: String(resRrPago.contenido),
                  imagenUrl: resRrPago.imagenUrl ? String(resRrPago.imagenUrl) : null,
                };
              }
            } catch {
              // Sin la migración 20261228000001: se usan los datos de la configuración.
            }
            const msgTransfer = rrDatosPago
              ? construirMensajeDatosPagoDesdeRespuestaRapida(rrDatosPago.contenido, {
                  montoTotal: totalAct > 0 ? totalAct : null,
                  concepto: conceptoTransfer,
                  nombre: datosVentaActualesWa.nombreCliente || nombreCorto,
                })
              : construirMensajeDatosPagoChat(cfgCheckout, {
                  montoTotal: totalAct > 0 ? totalAct : null,
                  concepto: conceptoTransfer,
                  incluirOpcionTarjeta: false,
                });
            // Enlace web del pedido: transferencia primero (subir comprobante) y Plux al final, listo para pagar.
            let urlWebTransferencia: string | null = null;
            if (totalAct > 0) {
              try {
                const resLinkTr = await obtenerOCrearTokenLinkPagoChatWa({
                  esquemaComercio,
                  tokenWebhook: entrada.token,
                  conversacionId: String(rec.conversacionId),
                  datosVenta: datosVentaActualesWa,
                  totalUsd: totalAct,
                  concepto:
                    limpiarNombreProductoConversacional(
                      datosVentaActualesWa.producto || productoYaIdentificadoWa
                    ) || "Pedido Floral Tinkay",
                  clienteNombre:
                    datosVentaActualesWa.nombreCliente || nombreCorto || "Cliente WhatsApp",
                  clienteTelefono: tel || "",
                });
                if (resLinkTr) {
                  const dominioWebTr =
                    negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
                  urlWebTransferencia = `${dominioWebTr}/pagar/${String(
                    resLinkTr.tokenAprobacion
                  )}?metodo=transferencia`;
                }
              } catch {
                // Si falla, se envían solo los datos bancarios por el chat
              }
            }
            const msgTransferFinal = urlWebTransferencia
              ? `${msgTransfer}\n\nTambién puede subir su comprobante aquí o, si prefiere, pagar con tarjeta:\n${urlWebTransferencia}`
              : msgTransfer;
            const dominioQr =
              negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
            const qrRaw = (
              rrDatosPago ? rrDatosPago.imagenUrl || "" : cfgCheckout.transferencia.qrDeunaUrl || ""
            ).trim();
            const qrUrl = qrRaw
              ? /^https?:\/\//i.test(qrRaw)
                ? qrRaw
                : `${dominioQr}${qrRaw.startsWith("/") ? qrRaw : `/${qrRaw}`}`
              : null;
            const enviado = await despacharRespuestaRapidaSistemaWa(msgTransferFinal, qrUrl);
            if (enviado) {
              // Como en la atención manual: tras pedir el pago, mensaje de confianza (una sola vez).
              if (negocio === "tinkay" && !chatYaRecibioMensajeConfianza(respBotPrevias)) {
                await despacharRespuestaRapidaSistemaWa(construirMensajeConfianzaPagoTinkay());
              }
              return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_TRANSFERENCIA" };
            }
          } else if (seleccionPago === "TARJETA") {
            const totalAct = calcularTotalDatosVenta(datosVentaActualesWa);
            const dominioPago =
              negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
            const conceptoPago =
              limpiarNombreProductoConversacional(
                datosVentaActualesWa.producto || productoYaIdentificadoWa
              ) || "Pedido Floral Tinkay";

            // Verificar si el negocio tiene activo el Link Único de Pago editable (alternativa al botón integrado)
            try {
              const {
                construirMensajeLinkUnicoPagoChat,
                construirUrlGuiaLinkUnicoPago,
                esLinkUnicoPagoTarjetaActivo,
              } = await import("./configuracion-tienda-checkout");
              const { obtenerConfiguracionTiendaCheckoutAction } = await import(
                "./acciones-tienda-checkout"
              );
              const cfgCheckoutTarj = await obtenerConfiguracionTiendaCheckoutAction(negocio).catch(
                () => null
              );
              if (esLinkUnicoPagoTarjetaActivo(cfgCheckoutTarj)) {
                const urlLinkUnico = String(cfgCheckoutTarj!.linkUnicoPagoTarjeta!.url).trim();
                const msgLinkUnico = construirMensajeLinkUnicoPagoChat({
                  urlLinkUnico,
                  montoTotal: totalAct > 0 ? totalAct : null,
                  concepto: conceptoPago,
                });
                const imgGuiaUrl = construirUrlGuiaLinkUnicoPago(
                  dominioPago,
                  totalAct > 0 ? totalAct : null
                );
                const enviadoUnico = await despacharRespuestaRapidaSistemaWa(
                  msgLinkUnico,
                  imgGuiaUrl
                );
                if (enviadoUnico) {
                  if (negocio === "tinkay" && !chatYaRecibioMensajeConfianza(respBotPrevias)) {
                    await despacharRespuestaRapidaSistemaWa(construirMensajeConfianzaPagoTinkay());
                  }
                  return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_LINK_UNICO_TARJETA" };
                }
              }
            } catch {
              // Continuar con flujo estándar si falla consulta auxiliar
            }

            if (totalAct > 0) {
              try {
                const direccionEntregaPago =
                  [
                    datosVentaActualesWa.sector,
                    datosVentaActualesWa.direccionReferencia,
                  ]
                    .filter(Boolean)
                    .join(" · ") || null;

                let urlPagoGenerada: string | null = null;
                let codigoLinkGenerado: string | null = null;

                // Vía principal: RPC transaccional SECURITY DEFINER (reutiliza el enlace pendiente si el total no cambió)
                const resLinkRpc = await obtenerOCrearTokenLinkPagoChatWa({
                  esquemaComercio,
                  tokenWebhook: entrada.token,
                  conversacionId: String(rec.conversacionId),
                  datosVenta: datosVentaActualesWa,
                  totalUsd: totalAct,
                  concepto: conceptoPago,
                  clienteNombre:
                    datosVentaActualesWa.nombreCliente || nombreCorto || "Cliente WhatsApp",
                  clienteTelefono: tel || "",
                });

                if (resLinkRpc) {
                  urlPagoGenerada = `${dominioPago}/pagar/${String(resLinkRpc.tokenAprobacion)}?metodo=tarjeta`;
                  codigoLinkGenerado = resLinkRpc.codigo ? String(resLinkRpc.codigo) : null;
                } else {
                  // Respaldo secundario si hubiera service_role configurado
                  const { crearPedidoPendienteChatMcpAction } = await import("./acciones-plux");
                  const resLink = await crearPedidoPendienteChatMcpAction({
                    negocio,
                    chatId: String(rec.conversacionId),
                    concepto: conceptoPago,
                    montoTotalUsd: totalAct,
                    costoEnvioUsd:
                      datosVentaActualesWa.costoEnvio != null
                        ? Number(datosVentaActualesWa.costoEnvio)
                        : undefined,
                    metodoPago: "tarjeta",
                    clienteNombre:
                      datosVentaActualesWa.nombreCliente || nombreCorto || undefined,
                    clienteTelefono: tel || undefined,
                    fechaEntrega: datosVentaActualesWa.fechaEntrega || undefined,
                    franjaHora: datosVentaActualesWa.franjaHora || undefined,
                    direccionEntrega: direccionEntregaPago || undefined,
                    originUrl: dominioPago,
                  });
                  if (resLink.ok && resLink.urlPedidoYPago) {
                    urlPagoGenerada = resLink.urlPedidoYPago.includes("?")
                      ? resLink.urlPedidoYPago
                      : `${resLink.urlPedidoYPago}?metodo=tarjeta`;
                    codigoLinkGenerado = resLink.codigoPedido;
                  }
                }

                if (urlPagoGenerada) {
                  const refCodigo = codigoLinkGenerado ? ` · Ref. ${codigoLinkGenerado}` : "";
                  const cierreLinkTarjeta =
                    tipoVentaActualWa === "CONDOLENCIAS"
                      ? "Apenas se confirme el pago avanzamos con los datos del servicio funerario y la tarjeta de condolencias. 🤍"
                      : "Apenas se confirme el pago avanzamos con los detalles de su dedicatoria y preparación. 🌿";
                  const msgLinkTarjeta = `💳 ¡Con gusto! Aquí tiene su enlace seguro para pagar con tarjeta de crédito/débito por *$${totalAct.toFixed(
                    2
                  )} USD* (${conceptoPago}${refCodigo}):\n\n${urlPagoGenerada}\n\n${cierreLinkTarjeta}`;
                  const enviado = await despacharRespuestaRapidaSistemaWa(msgLinkTarjeta);
                  if (enviado) {
                    if (negocio === "tinkay" && !chatYaRecibioMensajeConfianza(respBotPrevias)) {
                      await despacharRespuestaRapidaSistemaWa(construirMensajeConfianzaPagoTinkay());
                    }
                    return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_LINK_TARJETA" };
                  }
                }
              } catch {
                // Continuar hacia ARIA si falla generación automática
              }
            }
          }

          // 4c) Categoría Eventos: introducción con foto de decoración de eventos, consulta del tipo
          // de evento y enlace directo al catálogo web de la categoría Eventos (editable vía /Eventos)
          if (
            negocio === "tinkay" &&
            tipoVentaActualWa === "EVENTOS" &&
            !productoYaIdentificadoWa &&
            !datosVentaActualesWa.producto &&
            !datosUbicacionParcialWa &&
            !yaMostroIntroduccionEventosEnChat(respBotPrevias)
          ) {
            let rrpGuardadaEv: { contenido: string; imagenUrl?: string | null } | null = null;
            try {
              const { data: resRrpEv } = await esquemaComercio.rpc(
                "com_fn_omnicanal_obtener_respuesta_rapida_webhook",
                {
                  p_token: entrada.token,
                  p_atajo: "/Eventos",
                }
              );
              if (resRrpEv?.ok && resRrpEv?.encontrada && resRrpEv?.contenido) {
                rrpGuardadaEv = {
                  contenido: String(resRrpEv.contenido),
                  imagenUrl: resRrpEv.imagenUrl ? String(resRrpEv.imagenUrl) : null,
                };
              }
            } catch {
              // Usar plantilla por defecto si aún no aplica la migración
            }
            const urlCatEventosWa = sufijoWref
              ? `https://www.tinkay.net/categoria/eventos${sufijoWref}`
              : "https://www.tinkay.net/categoria/eventos";
            const saludoEvWa =
              listaResp.length === 0
                ? construirSaludoPresentacionCarolinaEcuador(new Date())
                : saludoRetornoWa.debeSaludarRetorno
                  ? saludoRetornoWa.saludoCorto
                  : null;
            const evRes = construirRespuestaIntroduccionEventosChat({
              respuestaGuardada: rrpGuardadaEv,
              dominioWeb: "https://www.tinkay.net",
              urlCatalogoEventos: urlCatEventosWa,
              saludoInicial: saludoEvWa,
            });
            const envEv = await despacharRespuestaRapidaSistemaWa(evRes.texto, evRes.imagenUrl);
            if (envEv) {
              return { ok: true, status: 200, accion: "RESPUESTA_RAPIDA_INTRO_EVENTOS" };
            }
          }

          // Control estricto anti-repetición: nunca responder 2 veces la misma pregunta del cliente.
          // Cambio 5: si la repetición fue causada por el bot, NO silenciar la IA ni culpar al cliente.
          const chequeoRepeticion = detectarPreguntaRepetidaCliente(
            textoCliente,
            msgsClientePrevios,
            respBotPrevias
          );
          if (chequeoRepeticion.causadaPorBot) {
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Diagnóstico ARIA",
                p_contenido: `🔁 Pregunta repetida por el bot (no se silenció la IA). Similitud: ${chequeoRepeticion.similitud}`,
                p_detalle: {
                  tipo_nota: "REPETICION_CAUSADA_POR_BOT",
                  similitud: chequeoRepeticion.similitud,
                },
              })
            );
          } else if (chequeoRepeticion.repetida) {
            const motivoRep = `El cliente repitió una consulta ya respondida ("${textoCliente.slice(
              0,
              90
            )}") — requiere atención humana.`;
            const parcialRep: Partial<DatosVentaConversacion> = {
              ...(datosUbicacionParcialWa ?? {}),
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "PREGUNTA_REPETIDA",
              alertaAtencionHumanaMotivo: motivoRep,
              alertaAtencionHumanaRevisada: false,
            };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: parcialRep,
              })
            );
            // Cambio 6: escalar a ESCALADO_HUMANO y enviar mensaje de espera una sola vez
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_escalar_humano_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_motivo: motivoRep,
              })
            );
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Alerta Atención Humana",
                p_contenido: `🔁 ${motivoRep} (IA silenciada y escalada a humana).`,
                p_detalle: {
                  tipo_nota: "ALERTA_PREGUNTA_REPETIDA",
                  similitud: chequeoRepeticion.similitud,
                },
              })
            );
            const yaEnvioEsperaRep = respBotPrevias
              .slice(-2)
              .some((m: string) => m.includes("Gracias por su paciencia"));
            if (!yaEnvioEsperaRep) {
              await despacharRespuestaRapidaSistemaWa(MENSAJE_ESPERA_ESCALAMIENTO_HUMANO);
            }
            await emitirBroadcastServidorOmnicanal(
              supabase,
              negocio,
              "actividad_chat_web",
              {
                eventoId: `alerta-rep-${Date.now()}`,
                claveHilo: String(rec.claveHilo || ""),
                conversacionId: String(rec.conversacionId),
                canal: "whatsapp",
                fase: "NOTA_INTERNA",
                contenido: `🔁 ${motivoRep}`,
                autorNombre: "Alerta Atención Humana",
                remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
                remitenteTelefono: tel || null,
                estadoAtencion: "ESCALADO_HUMANO",
                datosVentaParcial: parcialRep,
                creadoEn: new Date().toISOString(),
              },
              esChatPrivado
            );
            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloVentas: !esChatPrivado,
              soloAdmins: visibilidadChat === "SOLO_ADMIN",
              soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
              titulo: `🔁 Atención humana · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
              cuerpoPlano: motivoRep,
              contenidoHtml: `<p><strong>Atención humana requerida:</strong> ${motivoRep}</p>`,
              tag: `wa-rep-${String(rec.conversacionId)}`,
              claveRefBase: `alerta-rep-${String(rec.mensajeId || Date.now())}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
            });
            return { ok: true, status: 200, accion: "PREGUNTA_REPETIDA_ALERTA_HUMANA" };
          }

          // Control de horario específico. Se evalúa SOLO el mensaje actual (no la ráfaga ya respondida),
          // para no repetir alertas ni respuestas con mensajes anteriores.
          const textoHoraWa = transcripcionNotaVoz ? textoCliente : textoBaseActualWa || textoCliente;
          const urgenteSinHoraWa = esPedidoUrgenteSinHora(textoHoraWa);
          if (urgenteSinHoraWa) {
            bloqueHorarioEspecificoWa =
              "\n[URGENCIA SIN HORA: el cliente quiere la entrega lo antes posible. NO digas que una asesora revisará ni pidas hora exacta. Si el arreglo elegido está listo en el taller (entrega inmediata), di que se entrega en 1 a 2 horas (antes de las 9:00 am: que se entrega desde las 9:00 am, en el primer rango, porque la tienda abre a esa hora); si es bajo pedido o todavía no eligió, dile que lo priorizamos para el primer rango disponible de hoy. Luego pide solo el siguiente dato que falta.]";
          }
          const yaAlertadoHoraWa = Boolean(
            datosVentaActualesWa.alertaAtencionHumana &&
              datosVentaActualesWa.alertaAtencionHumanaTipo === "HORARIO_ESPECIFICO" &&
              !datosVentaActualesWa.alertaAtencionHumanaRevisada
          );
          if (!urgenteSinHoraWa && detectarSolicitudHorarioEspecifico(textoHoraWa)) {
            const motivoHora = `El cliente solicitó un horario específico ("${textoHoraWa.slice(
              0,
              90
            )}") — requiere confirmación humana.`;
            if (!yaAlertadoHoraWa) {
            alertaHumanaParcialWa = {
              alertaAtencionHumana: true,
              alertaAtencionHumanaTipo: "HORARIO_ESPECIFICO",
              alertaAtencionHumanaMotivo: motivoHora,
              alertaAtencionHumanaRevisada: false,
            };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_parcial: alertaHumanaParcialWa,
              })
            );
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
                p_token: entrada.token,
                p_conversacion_id: rec.conversacionId,
                p_autor: "Alerta Horario Específico",
                p_contenido: `⏰ ${motivoHora}`,
                p_detalle: { tipo_nota: "ALERTA_HORARIO_ESPECIFICO" },
              })
            );
            await emitirBroadcastServidorOmnicanal(
              supabase,
              negocio,
              "actividad_chat_web",
              {
                eventoId: `alerta-hora-${Date.now()}`,
                claveHilo: String(rec.claveHilo || ""),
                conversacionId: String(rec.conversacionId),
                canal: "whatsapp",
                fase: "NOTA_INTERNA",
                contenido: `⏰ ${motivoHora}`,
                autorNombre: "Alerta Horario Específico",
                remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
                remitenteTelefono: tel || null,
                estadoAtencion: (rec.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
                datosVentaParcial: {
                  ...(datosUbicacionParcialWa ?? {}),
                  ...alertaHumanaParcialWa,
                },
                creadoEn: new Date().toISOString(),
              },
              esChatPrivado
            );
            await despacharPushYCampanaStaffOmnicanal({
              supabase,
              negocio,
              tokenWebhook: entrada.token,
              soloVentas: !esChatPrivado,
              soloAdmins: visibilidadChat === "SOLO_ADMIN",
              soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
              titulo: `⏰ Horario específico · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
              cuerpoPlano: motivoHora,
              contenidoHtml: `<p><strong>Horario específico solicitado:</strong> ${motivoHora}</p>`,
              tag: `wa-hora-${String(rec.conversacionId)}`,
              claveRefBase: `alerta-hora-${String(rec.mensajeId || Date.now())}`,
              resolverUrlPorRol: () =>
                `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
            });
            }
            // Política: no horas exactas; se propone un rango de 1 hora y una asesora valida.
            const respuestaHoraExactaWa = construirRespuestaHoraExactaCliente({
              texto: textoHoraWa,
              ultimoMensajeBot: respBotPrevias[respBotPrevias.length - 1] || "",
            });
            const mensajeSoloHoraWa =
              textoHoraWa.length <= 140 && !/https?:\/\//i.test(textoHoraWa);
            if (respuestaHoraExactaWa && mensajeSoloHoraWa) {
              const envHoraExacta = await despacharRespuestaRapidaSistemaWa(respuestaHoraExactaWa);
              if (envHoraExacta) {
                return { ok: true, status: 200, accion: "HORA_EXACTA_RANGO_UNA_HORA" };
              }
            }
            bloqueHorarioEspecificoWa = respuestaHoraExactaWa
              ? `\n[HORA EXACTA PEDIDA — el equipo ya está validando: NO confirmes una hora fija. Responde con este texto (puedes adaptarlo mínimamente si el cliente preguntó algo más): "${respuestaHoraExactaWa.replace(/\n+/g, " ")}"]`
              : "\n[ALERTA INTERNA: El cliente pidió un horario específico/fijo y ya alertamos a una asesora humana. NO confirmes una hora fija. Explica en 1 o 2 líneas que no manejamos horas exactas (por movilidad y tráfico en la ciudad necesitamos al menos un rango de 1 hora) y di: «permítame revisar si podemos coordinar la entrega en ese horario (tendría un costo adicional)». NUNCA digas que una asesora o alguien más le escribirá.]";
          }

          conteoLinksTiendaPreviosWa = listaResp.filter((r: any) =>
            /(?:tinkay\.net|tinkay-web\.vercel\.app)\/(?:\?buscar=|categoria\/|#catalogo)/i.test(
              String(r?.msg_contenido || "")
            )
          ).length;
          yaCompartioLinkTiendaWa = conteoLinksTiendaPreviosWa > 0;
          const ctxCatalogoWa = analizarContextoCatalogoEnChat(
            respBotPrevias,
            clientePidioCambiarArregloWa
              ? null
              : datosVentaActualesWa.producto || productoYaIdentificadoWa
          );
          yaMostroCatalogoOpcionesWa = ctxCatalogoWa.yaMostroCatalogoOpciones;
          imagenesYaEnviadasWa = ctxCatalogoWa.imagenesYaEnviadas;
          ultimoBotOfertaWa = String(respBotPrevias[respBotPrevias.length - 1] || "");
          textosClienteOfertaWa = mensajesHistTipados
            .filter((m) => m.origen === "CLIENTE")
            .slice(-6)
            .map((m) => String(m.contenido || ""));
          if (!clientePidioCambiarArregloWa) {
            productoYaIdentificadoWa =
              productoYaIdentificadoWa || ctxCatalogoWa.productoYaIdentificado;
          }
          if (listaResp.length === 0) {
            const ahoraEc = new Date();
            const horaEcNum = Number(
              new Intl.DateTimeFormat("en-US", {
                hour: "numeric",
                hour12: false,
                timeZone: "America/Guayaquil",
              }).format(ahoraEc)
            );
            const horaTextoEc = new Intl.DateTimeFormat("es-EC", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
              timeZone: "America/Guayaquil",
            }).format(ahoraEc);
            const saludoSegunHora =
              horaEcNum >= 4 && horaEcNum < 12
                ? "buenos días"
                : horaEcNum >= 12 && horaEcNum < 19
                  ? "buenas tardes"
                  : "buenas noches";

            bloqueSaludoInicial =
              `\n[INICIO DE CONVERSACIÓN NUEVA — HORA ACTUAL EN QUITO/ECUADOR: ${horaTextoEc} (${saludoSegunHora}): Esta es la PRIMERA respuesta de esta conversación (cliente nuevo o chat reiniciado tras borrar el anterior). OBLIGATORIO: inicia tu respuesta saludando cordialmente con "¡Hola, ${saludoSegunHora}!" y presentándote brevemente ("soy Carolina de Tinkay Floristería en Quito") ANTES de responder su consulta.]`;
          } else if (saludoRetornoWa.debeSaludarRetorno) {
            bloqueSaludoInicial =
              `\n[RETORNO TRAS PAUSA / CAMBIO DE DÍA (${Math.round(
                saludoRetornoWa.horasInactivo
              )}h sin actividad): El cliente acaba de retomar la conversación tras una desconexión prolongada o cambio de fecha. OBLIGATORIO: inicia tu respuesta con el saludo corto "${saludoRetornoWa.saludoCorto}" ANTES de continuar con la consulta o el siguiente paso del pedido (sin presentarte de nuevo desde cero).]`;
          } else {
            bloqueSaludoInicial =
              `\n[CONVERSACIÓN EN CURSO — PROHIBIDO VOLVER A SALUDAR: Ya saludaste y te presentaste como Carolina de Tinkay en un mensaje anterior de este chat. NO vuelvas a decir "Hola", "buenos días/tardes/noches" ni "Soy Carolina de Tinkay Floristería". Responde directamente a lo que solicita el cliente.]`;
          }
        }
      } catch {
        // Continuar sin bloquear webhook
      }
    }

    const dominioWebPublico =
      negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
    const pideMasOpcionesWa = clienteSolicitaMasOpcionesCatalogo(textoCliente);
    const permitirCatalogoOpcionesWa =
      !yaMostroCatalogoOpcionesWa ||
      pideMasOpcionesWa ||
      clientePidioCambiarArregloWa ||
      cambioCategoriaCatalogoWa;
    const tieneProductoAntesPromptWa = Boolean(
      (datosVentaActualesWa.producto || productoYaIdentificadoWa || "").trim()
    );
    const yaPagadoWa = datosVentaActualesWa.estadoCobro === "PAGADO";
    const esCreditoWaPrompt =
      esClienteCreditoWa || datosVentaActualesWa.estadoCobro === "CREDITO_PENDIENTE";
    const reglasHorarioBotonesWa = construirReglasHorariosYBotonesParaAria(
      new Date(),
      "whatsapp",
      {
        yaPagado: yaPagadoWa || esCreditoWaPrompt,
        esCatalogoInicial:
          !yaPagadoWa &&
          !esCreditoWaPrompt &&
          permitirCatalogoOpcionesWa &&
          !tieneProductoAntesPromptWa,
        tipoVenta: tipoVentaActualWa,
        fechaEntrega: datosVentaActualesWa.fechaEntrega || null,
      }
    );

    const urlFiltroPlantillaWa = construirUrlCatalogoFiltradaPorConsulta({
      dominioWeb: dominioWebPublico,
      textoCliente,
      tipoVenta: tipoVentaActualWa,
      wref: sufijoWref ? wrefActual : null,
    });
    const fraseLinkVariadaWa = construirFraseCatalogoWebVariada(
      urlFiltroPlantillaWa,
      conteoLinksTiendaPreviosWa
    );

    const permitirNuevoLinkTiendaWa =
      !yaCompartioLinkTiendaWa ||
      pideMasOpcionesWa ||
      clientePidioCambiarArregloWa ||
      cambioCategoriaCatalogoWa;

    const cierrePostCatalogoWa =
      tipoVentaActualWa === "CONDOLENCIAS"
        ? "¿Me podría indicar en dónde se realizarán los servicios funerarios?"
        : "Quedo pendiente a cualquier consulta.";
    const reglaLinkTiendaUnicoWa = !permitirNuevoLinkTiendaWa
      ? `3) YA SE COMPARTIÓ EL LINK DE LA TIENDA PARA ESTA BÚSQUEDA: NO repitas el mismo enlace (${dominioWebPublico}) ni frases vacías.`
      : `3) Al cerrar las opciones, en un párrafo separado usa EXACTAMENTE este texto y enlace sin modificar ni agregar palabras de filtro en la URL: "${fraseLinkVariadaWa}". NO agregues ninguna pregunta, NO agregues "¿Para cuándo desea realizar su pedido?" ni botones [Hoy | Deseo Reservar] debajo del enlace porque el cierre "${cierrePostCatalogoWa}" se envía en un mensaje separado.`;

    // Ocasiones: preguntar primero para cuándo lo necesita; si es para otra fecha, no ofrecer
    // arreglos de entrega inmediata. Condolencias: siempre lo que está listo en el taller.
    const ofertaInicialWa = resolverOfertaInicialArreglos({
      tipoVenta: tipoVentaActualWa,
      fechaEntrega: datosVentaActualesWa.fechaEntrega || null,
      hoyYmd: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" }),
      textosCliente: [...textosClienteOfertaWa, textoCliente],
      ultimoMensajeBot: ultimoBotOfertaWa,
      clienteEnvioFoto: Boolean(imagenUrlCliente),
    });
    const consultaProductoFotoWa =
      ofertaInicialWa === "CONSULTA_PRODUCTO" && !datosVentaActualesWa.producto;
    const preguntarFechaPrimeroWa =
      ofertaInicialWa === "PREGUNTAR_FECHA" &&
      !yaMostroCatalogoOpcionesWa &&
      !productoYaIdentificadoWa &&
      !datosVentaActualesWa.producto;
    const itemsInmediataCoincidentesWa = filtrarArreglosEntregaInmediataParaConsulta(
      ofertaInicialWa === "CATALOGO_BAJO_PEDIDO" || consultaProductoFotoWa ? [] : itemsEntregaInmediataWa,
      {
        textoCliente,
        tipoVenta: tipoVentaActualWa,
        urlsYaEnviadas: imagenesYaEnviadasWa,
        limite: 3,
      }
    );
    const bloqueInmediataPrioritarioWa = construirBloquePrioridadEntregaInmediataParaAria({
      itemsCoincidentes: itemsInmediataCoincidentesWa,
      canal: "whatsapp",
      urlCatalogoCompletoPlantilla: urlFiltroPlantillaWa,
      tipoVenta: tipoVentaActualWa,
    });

    const bloqueProductosCatalogoWa = consultaProductoFotoWa
      ? construirBloqueConsultaProductoFoto()
      : preguntarFechaPrimeroWa
      ? construirBloquePreguntarFechaAntesDeOfrecer(
          (() => {
            const dispListaWa = evaluarDisponibilidadEntregaHoyEcuador(new Date(), tipoVentaActualWa);
            return construirListaFechasWhatsapp({
              hoyIso: dispListaWa.hoyIso,
              incluirHoy: dispListaWa.disponibleHoy,
              cantidadFechas: 8,
            });
          })()
        )
      : permitirCatalogoOpcionesWa
      ? `${
          pideMasOpcionesWa || clientePidioCambiarArregloWa || cambioCategoriaCatalogoWa
            ? "[PERMITIR_NUEVAS_OPCIONES_CATALOGO: El cliente pidió ver opciones de otra categoría/ocasión o cambiar de arreglo. Muestra hasta 3 opciones NUEVAS acordes a lo que acaba de pedir.]\n"
            : ""
        }${bloqueInmediataPrioritarioWa}\n${REGLA_ORDEN_RECOMENDACIONES_ARIA}\n[FORMATO OBLIGATORIO AL MOSTRAR OPCIONES DE PRODUCTOS EN WHATSAPP: 1) Primero confirma que entiendes la intención del cliente (Eventos, Condolencias u Otros pedidos); si el cliente aún no expresó qué busca, NO muestres catálogo y pregunta primero en qué le puedes servir. 2) Cuando sí pidió opciones/arreglos, escribe una breve línea introductoria y muestra NUNCA MÁS DE 3 PRODUCTOS, SIN numerar ("1.", "2.", "3.") y SIN incluir URL individual por cada producto (PROHIBIDO poner links /producto/... en cada opción). Para cada producto escribe exactamente ![Nombre del arreglo](url_foto) seguido en la siguiente línea de *Nombre del arreglo* — $XX.XX y opcionalmente una breve descripción aparte en la línea siguiente (ej. "*Bouquet de Girasoles* — $25.00\nCon flores blancas y follaje natural."). NO menciones "con entrega incluida" ni "entrega a domicilio" en las opciones de productos (solo indica "listo en taller, entrega en 1 a 2 horas" si es un Arreglo Listo de entrega inmediata). ${reglaLinkTiendaUnicoWa}]`
      : `[PROHIBIDO REENVIAR CATÁLOGO O FOTOS: Ya mostraste opciones del catálogo anteriormente en este chat${
          productoYaIdentificadoWa
            ? ` y el cliente ya consultó/eligió "${productoYaIdentificadoWa}"`
            : ""
        }. El cliente NO pidió más opciones de catálogo. QUEDA ESTRICTAMENTE PROHIBIDO volver a enviar fotos ![...](...) de productos o volver a preguntar qué arreglo le interesa. Responde ÚNICAMENTE la consulta actual del cliente (ej. confirmar que sí tenemos envío a domicilio, pedir la ubicación GPS o el rango horario) avanzando con el producto ya elegido. Si NO tienes certeza de cómo continuar o necesitas criterio humano, responde ÚNICAMENTE [ESCALAR_HUMANO] para alertar a una asesora humana.]`;

    const bloqueCitaActualWa = productoSeleccionadoBotonWa
      ? `\n[SELECCIÓN CONFIRMADA POR BOTÓN DEL CLIENTE: El cliente presionó "${textoCliente}" en la tarjeta del producto "${productoSeleccionadoBotonWa.producto}" ($${productoSeleccionadoBotonWa.precioProducto.toFixed(2)} USD). El producto YA está elegido y guardado. PROHIBIDO volver a mostrar catálogo o fotos. Confirma brevemente el arreglo elegido y pide ÚNICAMENTE el dato faltante para coordinar entrega y pago (fecha, rango horario o ubicación GPS).]`
      : respuestaACitaWa?.texto
        ? `\n[REFERENCIA EXACTA DEL CLIENTE (RESPONDIÓ CITANDO ESTA FOTO/MENSAJE EN WHATSAPP): "${respuestaACitaWa.texto}". Cuando el cliente dice "este", "ese" o "el de la foto", se refiere EXACTAMENTE a este producto.]`
        : "";

    const lineasDatosConfirmadosWa: string[] = [];
    if (yaPagadoWa) {
      lineasDatosConfirmadosWa.push(
        "- ESTADO DE PAGO: PAGADO Y CONFIRMADO (PROHIBIDO volver a pedir pago, datos bancarios o botones [BOTONES: Vía Transferencia | Tarjeta Crédito])."
      );
    } else if (esCreditoWaPrompt) {
      lineasDatosConfirmadosWa.push(
        "- CLIENTE CON CRÉDITO HABILITADO (VIP / CONVENIO): PROHIBIDO pedir pago, transferencia o link de pago. Recolecta datos de entrega y despacha el pedido directo."
      );
    }
    if (datosVentaActualesWa.producto || productoYaIdentificadoWa) {
      const pConf = datosVentaActualesWa.producto || productoYaIdentificadoWa;
      const prConf =
        datosVentaActualesWa.precioProducto != null && Number(datosVentaActualesWa.precioProducto) > 0
          ? ` ($${Number(datosVentaActualesWa.precioProducto).toFixed(2)})`
          : "";
      lineasDatosConfirmadosWa.push(`- Producto elegido: ${pConf}${prConf}`);
    }
    if (datosVentaActualesWa.fechaEntrega) {
      lineasDatosConfirmadosWa.push(`- Fecha de entrega: ${datosVentaActualesWa.fechaEntrega}`);
    }
    if (datosVentaActualesWa.franjaHora) {
      lineasDatosConfirmadosWa.push(`- Rango horario: ${datosVentaActualesWa.franjaHora}`);
    }
    if (
      datosVentaActualesWa.direccionReferencia ||
      datosVentaActualesWa.sector ||
      datosVentaActualesWa.ubicacionUrl
    ) {
      const ubiConf = [
        datosVentaActualesWa.direccionReferencia,
        datosVentaActualesWa.sector &&
        !(datosVentaActualesWa.direccionReferencia || "")
          .toLowerCase()
          .includes(datosVentaActualesWa.sector.toLowerCase())
          ? datosVentaActualesWa.sector
          : null,
      ]
        .filter(Boolean)
        .join(" · ");
      lineasDatosConfirmadosWa.push(
        `- Ubicación de entrega YA CONFIRMADA: ${ubiConf || datosVentaActualesWa.ubicacionUrl}`
      );
      if (datosVentaActualesWa.costoEnvio != null) {
        const cEnv = Number(datosVentaActualesWa.costoEnvio);
        lineasDatosConfirmadosWa.push(
          `- Costo de envío YA COTIZADO E INFORMADO AL CLIENTE: ${
            cEnv === 0 ? "Gratuito ($0.00)" : `$${cEnv.toFixed(2)} USD`
          }`
        );
      }
    }
    if (datosVentaActualesWa.quienRecibe) {
      lineasDatosConfirmadosWa.push(
        `- ${tipoVentaActualWa === "CONDOLENCIAS" ? "Persona fallecida" : "Quién recibe"} YA GUARDADO: ${datosVentaActualesWa.quienRecibe}`
      );
    }
    if (datosVentaActualesWa.salaServicio) {
      lineasDatosConfirmadosWa.push(`- Sala de velación YA GUARDADA: ${datosVentaActualesWa.salaServicio}`);
    }
    if (datosVentaActualesWa.dedicatoriaTarjeta) {
      lineasDatosConfirmadosWa.push(
        `- Mensaje de tarjeta YA GUARDADO: "${datosVentaActualesWa.dedicatoriaTarjeta}"`
      );
    }
    if (datosVentaActualesWa.firmaTarjeta) {
      lineasDatosConfirmadosWa.push(`- Firma de tarjeta YA GUARDADA: ${datosVentaActualesWa.firmaTarjeta}`);
    }
    const bloqueDatosConfirmadosWa =
      lineasDatosConfirmadosWa.length > 0
        ? `\n[DATOS YA CONFIRMADOS EN ESTE CHAT — PROHIBIDO VOLVER A PEDIR CUALQUIER DATO QUE YA FIGURE AQUÍ:\n${lineasDatosConfirmadosWa.join(
            "\n"
          )}\nINSTRUCCIÓN ESTRICTA: Si la Ubicación de entrega y el costo de envío ya figuran arriba, NUNCA vuelvas a pedir la dirección ni el enlace de ubicación ni vuelvas a cotizar envío. Solicita ÚNICAMENTE los datos que todavía falten.]`
        : "";

    const tieneProductoConfWa = Boolean(
      (datosVentaActualesWa.producto || productoYaIdentificadoWa || "").trim()
    );
    const tieneUbicacionConfWa = Boolean(
      (
        datosVentaActualesWa.direccionReferencia ||
        datosVentaActualesWa.sector ||
        datosVentaActualesWa.ubicacionUrl ||
        ""
      ).trim()
    );
    const lineasDatosFaltantesWa: string[] = [];
    if (!tieneProductoConfWa) {
      lineasDatosFaltantesWa.push(
        "- Producto / arreglo: AÚN NO SELECCIONADO (PROHIBIDO pedir pago o confirmar pedido sin producto elegido)."
      );
    }
    if (!datosVentaActualesWa.fechaEntrega) {
      lineasDatosFaltantesWa.push("- Fecha de entrega: AÚN NO DEFINIDA.");
    }
    if (!datosVentaActualesWa.franjaHora) {
      lineasDatosFaltantesWa.push("- Rango horario: AÚN NO DEFINIDO.");
    }
    if (!tieneUbicacionConfWa) {
      lineasDatosFaltantesWa.push(
        "- Ubicación de entrega: AÚN NO ENTREGADA POR EL CLIENTE (si pregunta por servicio a domicilio, confirma que sí contamos con domicilio gratuito en el Centro-Norte de Quito y pídele su ubicación de entrega — dirección, sector o enlace de Google Maps; PROHIBIDO afirmar que su dirección específica es gratuita, indicar tarifa exacta o pedir pago hasta recibir la ubicación real)."
      );
    }
    const bloqueDatosFaltantesWa =
      lineasDatosFaltantesWa.length > 0
        ? `\n[DATOS FALTANTES OBLIGATORIOS ANTES DE COTIZAR ENVÍO O COBRAR:\n${lineasDatosFaltantesWa.join(
            "\n"
          )}]`
        : "";

    const bloqueTipoVentaWa = `\n${construirBloqueReglasTipoVentaParaAria({
      tipoVenta: tipoVentaActualWa,
      estadoCobro: datosVentaActualesWa.estadoCobro,
      esClienteCredito: esCreditoWaPrompt,
      urlTarjetaVirtual: datosVentaActualesWa.urlTarjetaVirtual,
      dominioWeb: dominioWebPublico,
      wref: wrefActual,
    })}`;

    const bloqueFiltroRelevanciaWa = construirBloqueFiltroRelevanciaFloralParaAria(negocio);
    const bloqueComprobanteEnValidacionWa =
      datosVentaActualesWa.comprobantePendienteValidacion &&
      datosVentaActualesWa.estadoCobro !== "PAGADO"
        ? `\n[COMPROBANTE EN VALIDACIÓN: el cliente YA envió su comprobante de pago y un administrador lo está validando. PROHIBIDO pedir pago, mostrar métodos de pago, mostrar catálogo o fotos${
            datosVentaActualesWa.producto
              ? `, o preguntar de nuevo qué arreglo eligió (eligió: ${datosVentaActualesWa.producto})`
              : ". Si todavía no tenemos registrado el arreglo, pregunta en UNA línea cuál eligió (sin fotos ni precios) y guárdalo con actualizar_campos_venta_chat"
          }. Si el cliente envía el texto de la tarjeta o datos de entrega, agradécelo en una línea y guárdalos con actualizar_campos_venta_chat. Si pregunta por su pedido, dile que su comprobante está en validación y que en unos minutos le confirmamos.]`
        : "";
    const bloqueRescateTempranoWa = detectarSolicitudEntregaMuyTemprana(textoCliente)
      ? `\n[ENTREGA MUY TEMPRANO SOLICITADA: no confirmes una hora antes de las 9:00 am. Dile que fuera de nuestros rangos sí podemos coordinarlo con anticipación y un costo adicional, sujeto a confirmación del taller; como alternativa, ofrece entregar la noche anterior entre 5:00 pm y 8:00 pm${
          tipoVentaActualWa === "CONDOLENCIAS"
            ? "; en condolencias, si todavía es hoy antes de las 8:00 pm y el arreglo está listo en el taller, ofrece llevarlo hoy mismo"
            : ""
        }. Si el cliente insiste en una hora exacta, di que lo revisas con el taller (rango de 1 hora, costo adicional) y le confirmas.]`
      : "";
    let bloquePedidosClienteWa = "";
    try {
      const { data: resPedidosCli } = await esquemaComercio.rpc(
        "com_fn_omnicanal_pedidos_cliente_chat",
        {
          p_negocio: negocio,
          p_conversacion_id: rec.conversacionId,
          p_token: entrada.token,
        }
      );
      if (resPedidosCli?.ok && Array.isArray(resPedidosCli.pedidos)) {
        bloquePedidosClienteWa =
          construirBloquePedidosClienteParaAria(resPedidosCli.pedidos as PedidoClienteChat[], {
            dominioWeb: dominioWebPublico,
            codigoPedidoActual: datosVentaActualesWa.codigoPedido || null,
            codigoPedidoReciente: datosVentaActualesWa.pedidoAnteriorCodigo || null,
            textoCliente,
          }) +
          construirBloqueProformasEventosParaAria(
            Array.isArray(resPedidosCli.proformasEventos)
              ? (resPedidosCli.proformasEventos as ProformaEventoClienteChat[])
              : [],
            dominioWebPublico
          );
      }
    } catch {
      // Sin bloque de pedidos si la migración aún no está aplicada.
    }
    const bloquePreguntasFrecuentesWa = construirBloquePreguntasFrecuentesParaAria(
      await obtenerPreguntasFrecuentesWa()
    );
    const bloquePreciosTemporadaWa = await construirBloquePreciosTemporadaParaAria(negocio);
    const promptCompleto =
      `${encabezadoUsuario}${bloqueFiltroRelevanciaWa}${bloqueSaludoInicial}${bloqueTipoVentaWa}${bloqueReanudacionIaWa}${bloqueCitaActualWa}${bloqueDatosConfirmadosWa}${bloqueDatosFaltantesWa}${bloqueMemoriaVisualWa}${bloqueHorarioEspecificoWa}${bloqueReferralMeta}${bloquePuenteWeb}\n${textoCliente}\n\n` +
      `${bloqueComprobanteEnValidacionWa}${bloqueRescateTempranoWa}${bloqueVipWa}${bloqueFacturaWa}${bloqueFotoTallerWa}${bloquePedidosClienteWa}${bloquePreguntasFrecuentesWa}${bloquePreciosTemporadaWa}${reglasHorarioBotonesWa}\n` +
      bloqueProductosCatalogoWa +
      bloqueCotizacionGps;

    const imagenParaAriaWa = imagenUrlCliente || respuestaACitaWa?.imagen_url || null;
    const inboundMessageIdWa =
      String(inboundWa?.id || inboundWa?.wamid || "").trim() || null;

    let { data: resAria, error: errResAria } = await esquemaComercio.rpc(
      "com_fn_omnicanal_responder_whatsapp_con_aria",
      {
        p_token: entrada.token,
        p_conversacion_id: rec.conversacionId,
        p_prompt: promptCompleto,
        p_imagen_url: imagenParaAriaWa,
        p_inbound_message_id: inboundMessageIdWa,
      }
    );

    if (errResAria && esFuncionRpcPendienteMigracion(errResAria.message)) {
      const fallback4 = await esquemaComercio.rpc(
        "com_fn_omnicanal_responder_whatsapp_con_aria",
        {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_prompt: promptCompleto,
          p_imagen_url: imagenParaAriaWa,
        }
      );
      resAria = fallback4.data;
    }

    // Si ARIA quiso reenviar las mismas fotos, se reintenta una vez pidiendo solo texto, en lugar de
    // pausar la IA y decirle al cliente que una asesora le escribirá.
    if (resAria?.ok && resAria?.alertaAtencionHumana && resAria?.tipoAlerta === "CATALOGO_REPETIDO") {
      const { data: resReintento } = await esquemaComercio.rpc(
        "com_fn_omnicanal_responder_whatsapp_con_aria",
        {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_prompt: `${promptCompleto}${INSTRUCCION_REINTENTO_SIN_FOTOS_REPETIDAS}`,
          p_imagen_url: imagenParaAriaWa,
          p_inbound_message_id: inboundMessageIdWa,
        }
      );
      if (resReintento?.ok && !resReintento?.alertaAtencionHumana && !resReintento?.silenciado) {
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: {
              alertaAtencionHumana: false,
              alertaAtencionHumanaRevisada: true,
            },
          })
        );
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_autor: "Log Pedido",
            p_contenido: "↪️ Se evitó repetir las mismas fotos: Carolina respondió solo con texto.",
            p_detalle: { tipo_nota: "REINTENTO_SIN_FOTOS_REPETIDAS" },
          })
        );
        resAria = resReintento;
      }
    }

    // Si ARIA falló, no dejar el chat en silencio: nota interna + alerta para que el equipo
    // revise qué recibió el cliente. Cubre dos casos: la RPC no terminó (tiempo de espera) y la
    // RPC respondió ok:false porque el proveedor de IA dio error (ej. sin créditos en OpenRouter).
    // Si la falla es general (créditos, clave, servicio caído), se registra la alerta del panel
    // y se avisa a los administradores una sola vez.
    const errorRpcAriaWa =
      errResAria && !esFuncionRpcPendienteMigracion(errResAria.message) && !resAria
        ? String(errResAria.message || "error")
        : null;
    const errorRespuestaAriaWa =
      !errorRpcAriaWa &&
      resAria &&
      resAria.ok === false &&
      !/token de webhook inv[aá]lido|conversaci[oó]n no encontrada/i.test(String(resAria.error || ""))
        ? String(resAria.error || "ARIA no respondió")
        : null;
    const errorIaWa = errorRpcAriaWa ?? errorRespuestaAriaWa;
    if (errorIaWa) {
      const { registrarFallaIaServidor } = await import("./estado-ia");
      const regFallaIaWa = await registrarFallaIaServidor({
        supabase,
        negocio,
        error: errorIaWa,
        origen: "whatsapp",
        tokenWebhook: entrada.token,
      });
      const motivoFalloIa =
        regFallaIaWa.falla.tipo === "TIEMPO_AGOTADO"
          ? "Carolina no alcanzó a completar su respuesta (tiempo de espera). Revisa qué recibió el cliente y responde lo que falte."
          : regFallaIaWa.falla.afectaATodos
            ? `Carolina no pudo responder: ${regFallaIaWa.falla.titulo}. Responde este chat a mano. Para el administrador: ${regFallaIaWa.falla.queHacer}`
            : `Carolina no pudo responder (${errorIaWa.slice(0, 120)}). Revisa el chat y responde manualmente.`;
      await ejecutarRpcSeguro(
        esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_parcial: {
            alertaAtencionHumana: true,
            alertaAtencionHumanaTipo: "ESCALADO_IA",
            alertaAtencionHumanaMotivo: motivoFalloIa,
            alertaAtencionHumanaRevisada: false,
          },
        })
      );
      await ejecutarRpcSeguro(
        esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
          p_token: entrada.token,
          p_conversacion_id: rec.conversacionId,
          p_autor: "Alerta Atención Humana",
          p_contenido: `⚠️ ${motivoFalloIa}`,
          p_detalle: { tipo_nota: "ALERTA_RESPUESTA_IA_FALLIDA" },
        })
      );
    }

    const datosParcialesBroadcastWa: Partial<DatosVentaConversacion> | undefined =
      datosProductoCitadoWa ||
      datosUbicacionParcialWa ||
      datosEspontaneosParcialWa ||
      alertaHumanaParcialWa
        ? {
            ...(datosProductoCitadoWa ?? {}),
            ...(datosUbicacionParcialWa ?? {}),
            ...(datosEspontaneosParcialWa ?? {}),
            ...(alertaHumanaParcialWa ?? {}),
          }
        : undefined;

    if (resAria?.ok && resAria?.alertaAtencionHumana) {
      const motivoSql = String(
        resAria.motivoAlerta ||
          "Respuesta repetida bloqueada automáticamente — requiere atención humana."
      );
      const tipoAlertaSql: DatosVentaConversacion["alertaAtencionHumanaTipo"] =
        resAria.tipoAlerta === "CATALOGO_REPETIDO"
          ? "CATALOGO_REPETIDO"
          : resAria.tipoAlerta === "CONTENIDO_NO_RELACIONADO"
            ? "CONTENIDO_NO_RELACIONADO"
            : resAria.tipoAlerta === "AUDIO_NO_CLARO"
              ? "AUDIO_NO_CLARO"
              : resAria.tipoAlerta === "ESCALADO_IA"
                ? "ESCALADO_IA"
                : "PREGUNTA_REPETIDA";
      const iconoAlertaSql =
        tipoAlertaSql === "CATALOGO_REPETIDO"
          ? "🖼️"
          : tipoAlertaSql === "CONTENIDO_NO_RELACIONADO"
            ? "🚫"
            : tipoAlertaSql === "AUDIO_NO_CLARO"
              ? "🎙️"
              : tipoAlertaSql === "ESCALADO_IA"
                ? "⚠️"
                : "🔁";
      const parcialDup: Partial<DatosVentaConversacion> = {
        ...(datosParcialesBroadcastWa ?? {}),
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: tipoAlertaSql,
        alertaAtencionHumanaMotivo: motivoSql,
        alertaAtencionHumanaRevisada: false,
      };
      // Tema ajeno a la floristería: la IA ya quedó en pausa (SQL). No escalar ni escribirle
      // "estoy revisando su pedido" a alguien que no es cliente.
      const iaPausadaFueraTemaWa =
        tipoAlertaSql === "CONTENIDO_NO_RELACIONADO" &&
        (resAria.iaPausada === true || resAria.estadoAtencion === "EN_ATENCION_ASESORA");
      if (iaPausadaFueraTemaWa) {
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_pausar_ia_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_motivo: motivoSql,
            p_tipo_alerta: "CONTENIDO_NO_RELACIONADO",
          })
        );
      } else {
        // Cambio 6: escalar a ESCALADO_HUMANO y enviar mensaje de espera una sola vez
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_escalar_humano_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_motivo: motivoSql,
          })
        );
        await despacharRespuestaRapidaSistemaWa(MENSAJE_ESPERA_ESCALAMIENTO_HUMANO);
      }
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        {
          eventoId: `alerta-dup-sql-${Date.now()}`,
          claveHilo: String(resAria.claveHilo || rec.claveHilo || ""),
          conversacionId: String(resAria.conversacionId || rec.conversacionId),
          canal: "whatsapp",
          fase: "NOTA_INTERNA",
          contenido: iaPausadaFueraTemaWa
            ? `${iconoAlertaSql} ${motivoSql} — IA en pausa: el chat no es sobre la floristería. Revíselo y reanude la IA si corresponde.`
            : `${iconoAlertaSql} ${motivoSql}`,
          autorNombre: "Alerta Atención Humana",
          remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: tel || null,
          estadoAtencion: iaPausadaFueraTemaWa ? "EN_ATENCION_ASESORA" : "ESCALADO_HUMANO",
          datosVentaParcial: parcialDup,
          creadoEn: new Date().toISOString(),
        },
        esChatPrivado
      );
      await despacharPushYCampanaStaffOmnicanal({
        supabase,
        negocio,
        tokenWebhook: entrada.token,
        soloVentas: !esChatPrivado,
        soloAdmins: visibilidadChat === "SOLO_ADMIN",
        soloUsuarioId: visibilidadChat === "SOLO_TITULAR" ? titularPrivadoId : null,
        titulo: iaPausadaFueraTemaWa
          ? `🚫 IA en pausa · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`
          : `${iconoAlertaSql} Atención humana · ${String(rec.remitenteNombre || "Cliente WhatsApp")}`,
        cuerpoPlano: iaPausadaFueraTemaWa
          ? `${motivoSql}. El chat no es sobre la floristería: la IA quedó en pausa.`
          : motivoSql,
        contenidoHtml: `<p><strong>Atención humana requerida:</strong> ${motivoSql}</p>`,
        tag: `wa-hum-${String(rec.conversacionId)}`,
        claveRefBase: `alerta-hum-${String(rec.mensajeId || Date.now())}`,
        resolverUrlPorRol: () =>
          `/panel/conversaciones?chat=${encodeURIComponent(String(rec.conversacionId))}`,
      });
      return { ok: true, status: 200, accion: "ALERTA_ATENCION_HUMANA_BLOQUEADO" };
    }

    if (resAria?.ok && !resAria?.silenciado && resAria?.respuestaAria) {
      const respTextoAria = String(resAria.respuestaAria);
      // Cambio 2: guarda de salida — ARIA no puede afirmar que registró/reservó una fecha si no está guardada.
      if (ariaConfirmaFechaSinGuardar(respTextoAria, datosVentaActualesWa.fechaEntrega)) {
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_autor: "Guarda de Fecha ARIA",
            p_contenido:
              "⚠️ Se bloqueó una confirmación de fecha de ARIA porque datos_venta.fechaEntrega no estaba guardada.",
            p_detalle: { tipo_nota: "GUARDA_FECHA_NO_GUARDADA" },
          })
        );
        await despacharRespuestaRapidaSistemaWa(
          "¿Me confirma la fecha exacta de entrega, por favor? (por ejemplo: 24 de diciembre)"
        );
        return { ok: true, status: 200, accion: "GUARDA_FECHA_NO_GUARDADA" };
      }
      let datosBroadcastConPago = datosParcialesBroadcastWa;
      // Red de seguridad: si ARIA confirmó un producto con precio y no quedó guardado, guardarlo.
      // Sin esto, el flujo vuelve a preguntar qué arreglo eligió y el cobro sale sin el valor del arreglo.
      const productoConfirmadoAria = !datosVentaActualesWa.producto
        ? extraerProductoConfirmadoPorAria(respTextoAria)
        : null;
      if (rec.conversacionId && productoConfirmadoAria) {
        const prevProdAria = { ...datosVentaActualesWa };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: productoConfirmadoAria,
          })
        );
        datosVentaActualesWa = { ...datosVentaActualesWa, ...productoConfirmadoAria };
        await registrarLogDatosPedidoWa(prevProdAria, productoConfirmadoAria);
        datosBroadcastConPago = { ...(datosBroadcastConPago ?? {}), ...productoConfirmadoAria };
      }
      if (
        rec.conversacionId &&
        !datosVentaActualesWa.pagoSolicitadoEn &&
        datosVentaActualesWa.estadoCobro !== "PAGADO" &&
        !esCreditoWaPrompt &&
        detectarPagoYaSolicitadoEnChat(datosVentaActualesWa, [
          { origen: "BOT_ARIA", contenido: respTextoAria },
        ]) === "SOLICITADO"
      ) {
        const parcialPagoAria: Partial<DatosVentaConversacion> = {
          estadoCobro: "PAGO_SOLICITADO",
          pagoSolicitadoEn: new Date().toISOString(),
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: entrada.token,
            p_conversacion_id: rec.conversacionId,
            p_parcial: parcialPagoAria,
          })
        );
        datosBroadcastConPago = { ...(datosBroadcastConPago ?? {}), ...parcialPagoAria };
      }

      const eventoBot: EventoBroadcastChatWeb = {
        eventoId: String(resAria.mensajeId || `wa-bot-${Date.now()}`),
        claveHilo: String(resAria.claveHilo || rec.claveHilo || ""),
        conversacionId: String(resAria.conversacionId || rec.conversacionId),
        canal: "whatsapp",
        fase: "RESPUESTA_ARIA",
        contenido: respTextoAria,
        imagenesUrls: Array.isArray(resAria.imagenesUrls)
          ? resAria.imagenesUrls.map((u: unknown) => String(u))
          : undefined,
        autorNombre: String(resAria.autorNombre || "Carolina · ARIA"),
        remitenteNombre: String(rec.remitenteNombre || "Cliente WhatsApp"),
        remitenteTelefono: tel || null,
        estadoAtencion: (resAria.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
        ...(datosBroadcastConPago ? { datosVentaParcial: datosBroadcastConPago } : {}),
        creadoEn: new Date().toISOString(),
      };
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        eventoBot as unknown as Record<string, unknown>,
        esChatPrivado
      );
      // Nota: El mensaje independiente "Quedo pendiente a cualquier consulta." tras el enlace
      // del catálogo filtrado ahora se despacha directamente dentro de
      // `com_fn_interno_despachar_whatsapp_ycloud_linea` (3.2s después del enlace, dentro del
      // mismo turno BOT_ARIA para evitar retrasos de 34s y no inflar `participacion.mensajesIa`).
    }

      return { ok: true, status: 200, accion: "RESPONDIDO_ARIA" };
    };

    if (entrada.ejecutarEnSegundoPlano) {
      entrada.ejecutarEnSegundoPlano(async () => {
        try {
          await ejecutarPostProcesoWebhook();
        } catch (errBg) {
          console.error("[webhook-ycloud-after] Error en post-procesamiento:", errBg);
        }
      });
      return {
        ok: true,
        status: 200,
        accion: accion === "INVOCAR_ARIA" ? "ENCOLADO_ARIA" : accion,
      };
    }

    return await ejecutarPostProcesoWebhook();
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Error interno en webhook YCloud",
    };
  }
}

/**
 * Verificación GET oficial del Webhook de Meta (Facebook Messenger & Instagram Direct).
 * Valida `hub.mode=subscribe` y `hub.verify_token` contra `comun_configuracion.cfg_aria`.
 */
export async function verificarWebhookMetaOmnicanalAction(entrada: {
  token?: string | null;
  mode?: string | null;
  verifyToken?: string | null;
  challenge?: string | null;
}): Promise<{ ok: boolean; status: number; challenge?: string; negocio?: string; error?: string }> {
  try {
    if ((entrada.mode || "").trim() !== "subscribe") {
      return { ok: false, status: 400, error: "hub.mode debe ser subscribe." };
    }
    const verifyToken = (entrada.verifyToken || "").trim();
    const challenge = (entrada.challenge || "").trim();
    if (!verifyToken || !challenge) {
      return { ok: false, status: 400, error: "Faltan hub.verify_token o hub.challenge." };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = crearClienteAdmin() ?? (await crearClienteServidor());
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_verificar_webhook_meta",
      {
        p_token: entrada.token?.trim() || null,
        p_verify_token: verifyToken,
      }
    );

    if (error) {
      return { ok: false, status: 500, error: error.message };
    }
    if (!data?.ok) {
      return {
        ok: false,
        status: 403,
        error: String(data?.error || "Verify token de Meta inválido."),
      };
    }

    return {
      ok: true,
      status: 200,
      challenge,
      negocio: data.negocio ? String(data.negocio) : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Error verificando webhook Meta",
    };
  }
}

// =============================================================================================
// Coordinadores de Exequiales (convenio IESS): sus mensajes de WhatsApp crean los pedidos
// directo a Taller. Carolina nunca les responde; el equipo recibe notas y alertas en el chat.
// =============================================================================================

/** Espera tras el último mensaje del coordinador (escriben en ráfagas de varios mensajes). */
const ESPERA_RAFAGA_EXEQUIALES_MS = 20_000;
const ESPERA_LOTE_OCUPADO_EXEQUIALES_MS = 3_000;
const MAX_ESPERAS_LOTE_EXEQUIALES = 5;

let cacheCoordinadoresExequialesWa: {
  token: string;
  hasta: number;
  activo: boolean;
  telefonos: string[];
} | null = null;

/** ¿El remitente es coordinador de Exequiales? (lista en caché 2 min por instancia) */
async function esCoordinadorExequialesWa(
  esquemaComercio: any,
  token: string,
  telefono: string
): Promise<boolean> {
  const tel9 = ultimos9TelefonoExequiales(telefono);
  if (tel9.length < 9 || !token) return false;
  const ahora = Date.now();
  if (
    !cacheCoordinadoresExequialesWa ||
    cacheCoordinadoresExequialesWa.token !== token ||
    cacheCoordinadoresExequialesWa.hasta < ahora
  ) {
    const { data, error } = await ejecutarRpcSeguro<any>(
      esquemaComercio.rpc("com_fn_omnicanal_exequiales_config_webhook", { p_token: token }),
      { data: null, error: { message: "sin respuesta" } }
    );
    cacheCoordinadoresExequialesWa =
      error || !data?.ok
        ? // Migración pendiente o error: nadie es coordinador; se vuelve a consultar en 1 minuto
          { token, hasta: ahora + 60_000, activo: false, telefonos: [] }
        : {
            token,
            hasta: ahora + 120_000,
            activo: Boolean(data.activo),
            telefonos: Array.isArray(data.telefonos) ? data.telefonos.map((t: unknown) => String(t)) : [],
          };
  }
  return cacheCoordinadoresExequialesWa.activo && cacheCoordinadoresExequialesWa.telefonos.includes(tel9);
}

export interface EstadoCoordinadorExequialesChat {
  esCoordinador: boolean;
  nombre: string | null;
  saludo: string | null;
  confirmacionAutomatica: boolean;
  esWhatsapp: boolean;
  puedeEditar: boolean;
}

/** ¿El chat es de un coordinador de Exequiales? (panel del chat) */
export async function obtenerEstadoCoordinadorExequialesAction(
  negocio: string,
  conversacionId: string
): Promise<{ ok: true; estado: EstadoCoordinadorExequialesChat } | { ok: false; error: string }> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(String(conversacionId || ""))) return { ok: false, error: "Chat inválido." };
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const { data, error } = await (supabase.schema("comun_comercio") as any).rpc(
      "com_fn_omnicanal_exequiales_estado_coordinador",
      { p_negocio: normalizarNegocioComercio(negocio), p_conversacion_id: conversacionId }
    );
    if (error) {
      return {
        ok: false,
        error: esFuncionRpcPendienteMigracion(error.message)
          ? "Falta aplicar la migración 20261224000001 (Exequiales por WhatsApp)."
          : error.message,
      };
    }
    if (!data?.ok) return { ok: false, error: String(data?.error || "No disponible") };
    return {
      ok: true,
      estado: {
        esCoordinador: Boolean(data.esCoordinador),
        nombre: data.nombre ? String(data.nombre) : null,
        saludo: data.saludo ? String(data.saludo) : null,
        confirmacionAutomatica: data.confirmacionAutomatica !== false,
        esWhatsapp: Boolean(data.esWhatsapp),
        puedeEditar: Boolean(data.puedeEditar),
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error inesperado" };
  }
}

/** Marca o quita el chat como coordinador de Exequiales (solo administradores). */
export async function marcarCoordinadorExequialesAction(entrada: {
  negocio: string;
  conversacionId: string;
  activo: boolean;
  nombre?: string | null;
  saludo?: string | null;
}): Promise<{ ok: true; esCoordinador: boolean } | { ok: false; error: string }> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(String(entrada.conversacionId || ""))) return { ok: false, error: "Chat inválido." };
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const { data, error } = await (supabase.schema("comun_comercio") as any).rpc(
      "com_fn_omnicanal_exequiales_marcar_coordinador",
      {
        p_negocio: normalizarNegocioComercio(entrada.negocio),
        p_conversacion_id: entrada.conversacionId,
        p_activo: Boolean(entrada.activo),
        p_nombre: String(entrada.nombre || "").trim().slice(0, 80) || null,
        p_saludo: String(entrada.saludo || "").trim().slice(0, 30) || null,
      }
    );
    if (error) return { ok: false, error: error.message };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo guardar") };
    cacheCoordinadoresExequialesWa = null;
    return { ok: true, esCoordinador: Boolean(data.esCoordinador) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error inesperado" };
  }
}

/** «Cris Geo😅» → «Cris»; nombres raros o siglas («IESS») → sin saludo */
function saludoDesdeNombreWhatsapp(nombre: string): string | null {
  const primera = String(nombre || "").trim().split(/\s+/)[0] || "";
  if (!/^[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,15}$/.test(primera)) return null;
  if (primera === primera.toUpperCase()) return null;
  return primera.charAt(0).toUpperCase() + primera.slice(1).toLowerCase();
}

async function atenderRafagaCoordinadorExequialesWa(p: {
  supabase: any;
  esquemaComercio: any;
  negocio: string;
  token: string;
  conversacionId: string;
  claveHilo: string;
  mensajeId: string | null;
  textoActual: string;
  remitenteNombre: string;
  remitenteTelefono: string;
  estadoAtencion: EstadoAtencionOmnicanal;
  esChatPrivado: boolean;
  inboundMessageId: string | null;
}): Promise<string> {
  const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  await esperar(ESPERA_RAFAGA_EXEQUIALES_MS);

  // Gana el último mensaje de la ráfaga; si otro lote está creando pedidos, esperar a que termine
  let lote: any = null;
  for (let intento = 0; intento <= MAX_ESPERAS_LOTE_EXEQUIALES; intento += 1) {
    const { data, error } = await ejecutarRpcSeguro<any>(
      p.esquemaComercio.rpc("com_fn_omnicanal_exequiales_tomar_lote_webhook", {
        p_token: p.token,
        p_conversacion_id: p.conversacionId,
        p_mensaje_id: p.mensajeId,
        p_texto_actual: p.textoActual || null,
      }),
      { data: null, error: { message: "sin respuesta" } }
    );
    if (error || !data?.ok) return "EXEQUIALES_ERROR_LOTE";
    if (data.esCoordinador === false) return "EXEQUIALES_NO_COORDINADOR";
    if (data.debeProcesar) {
      lote = data;
      break;
    }
    if (data.motivo !== "OCUPADO") return `EXEQUIALES_${String(data.motivo || "SIN_LOTE")}`;
    await esperar(ESPERA_LOTE_OCUPADO_EXEQUIALES_MS);
  }
  if (!lote) return "EXEQUIALES_OCUPADO";

  const notas: string[] = [];
  const codigosCreados: string[] = [];
  const codigosActualizados: string[] = [];
  let hayAlerta = false;
  let motivoAlerta = "";

  try {
    const coordinador = (lote.coordinador || {}) as {
      nombre?: string | null;
      saludo?: string | null;
      confirmacionAutomatica?: boolean;
    };
    const ordenesAbiertas: OrdenExequialAbierta[] = Array.isArray(lote.ordenesAbiertas)
      ? (lote.ordenesAbiertas as OrdenExequialAbierta[])
      : [];
    const ahora = ahoraEcuadorExequiales();
    const resultado = interpretarLoteExequialesWhatsapp({
      mensajes: (Array.isArray(lote.mensajes) ? lote.mensajes : []).map((m: any) => ({
        id: String(m?.id || ""),
        texto: String(m?.texto || ""),
        creadoEn: m?.creadoEn ? String(m.creadoEn) : null,
      })),
      ordenesAbiertas,
      ahora,
      saludo:
        String(coordinador.saludo || "").trim() ||
        saludoDesdeNombreWhatsapp(String(lote.remitenteNombre || p.remitenteNombre || "")),
    });

    const guardar = async (orden: Record<string, unknown>) => {
      const { data, error } = await ejecutarRpcSeguro<any>(
        p.esquemaComercio.rpc("com_fn_omnicanal_exequiales_guardar_orden_webhook", {
          p_token: p.token,
          p_conversacion_id: p.conversacionId,
          p_orden: orden,
        }),
        { data: null, error: { message: "sin respuesta" } }
      );
      if (error || !data?.ok) {
        return { ok: false as const, error: String(data?.error || error?.message || "No se pudo guardar") };
      }
      return { ok: true as const, data };
    };
    const descripcion = (x: PedidoExequialInterpretado) => describirPedidoExequial(x, ahora.fecha);

    // 1) Pedidos nuevos: directo a Taller
    const creadosOk: Array<{ codigo: string; ordenId: string; pedido: PedidoExequialInterpretado }> = [];
    for (const c of resultado.crear) {
      const res = await guardar({
        fechaEntrega: c.fechaEntrega,
        ...(c.hora ? { horaEspecifica: c.hora, franjaHoraria: inferirFranjaDesdeHoraExacta(c.hora) } : {}),
        ...(c.sala ? { salaServicio: c.sala } : {}),
        // Sin nombre ni sala: «Por confirmar» (si no, el pedido diría «Capilla / Oficina» sin serlo)
        ...(c.fallecido ? { destinatarioFallecido: c.fallecido } : c.sala ? {} : { destinatarioFallecido: "Por confirmar" }),
        ...(c.observaciones ? { observaciones: c.observaciones } : {}),
        productoResumen: c.producto,
        mensajeIds: c.mensajeIds,
      });
      if (!res.ok) {
        hayAlerta = true;
        motivoAlerta = motivoAlerta || `No se pudo crear un pedido de Exequiales: ${res.error}`;
        notas.push(`❌ No se pudo crear el pedido (${descripcion(c)}): ${res.error}. Créelo a mano desde Pedidos.`);
        continue;
      }
      const codigo = String(res.data.codigo || "");
      codigosCreados.push(codigo);
      creadosOk.push({ codigo, ordenId: String(res.data.ordenId || ""), pedido: c });
      notas.push(`🕯️ Pedido ${codigo} creado y enviado a Taller: ${descripcion(c)}.`);
    }

    // 2) Datos nuevos para pedidos existentes (solo lo que cambió)
    const etiquetasCambio: Record<string, string> = {
      fecha: "fecha",
      hora: "hora",
      sala: "sala",
      fallecido: "fallecido",
      genero: "hombre/mujer",
    };
    for (const a of resultado.actualizar) {
      const original = ordenesAbiertas.find((o) => o.ordenId === a.ordenId);
      const cambioObs = String(original?.observaciones || "") !== String(a.observaciones || "");
      const res = await guardar({
        ordenId: a.ordenId,
        ...(a.cambios.includes("fecha") ? { fechaEntrega: a.fechaEntrega } : {}),
        ...(a.cambios.includes("hora") && a.hora
          ? { horaEspecifica: a.hora, franjaHoraria: inferirFranjaDesdeHoraExacta(a.hora) }
          : {}),
        ...(a.cambios.includes("sala") && a.sala ? { salaServicio: a.sala } : {}),
        ...(a.cambios.includes("fallecido") && a.fallecido ? { destinatarioFallecido: a.fallecido } : {}),
        ...(cambioObs ? { observaciones: a.observaciones || "" } : {}),
        mensajeIds: a.mensajeIds,
      });
      if (!res.ok) {
        hayAlerta = true;
        motivoAlerta = motivoAlerta || `No se pudo actualizar ${a.codigo}: ${res.error}`;
        notas.push(`❌ No se pudo actualizar ${a.codigo || "el pedido"} (${descripcion(a)}): ${res.error}.`);
        continue;
      }
      codigosActualizados.push(String(a.codigo || res.data.codigo || ""));
      notas.push(
        `✏️ ${a.codigo} actualizado (${a.cambios.map((c) => etiquetasCambio[c] || c).join(", ")}): ${descripcion(a)}.`
      );
    }

    for (const al of resultado.alertas) {
      hayAlerta = true;
      motivoAlerta = motivoAlerta || al.mensaje;
      notas.push(`⚠️ ${al.mensaje}`);
    }
    for (const av of resultado.avisos) notas.push(`ℹ️ ${av}`);

    // 3) Nota interna en el chat (solo equipo)
    if (notas.length) {
      const contenidoNota = notas.join("\n");
      const { data: resNota } = await ejecutarRpcSeguro<any>(
        p.esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
          p_token: p.token,
          p_conversacion_id: p.conversacionId,
          p_autor: "Exequiales por WhatsApp",
          p_contenido: contenidoNota,
          p_detalle: {
            tipo_nota: "EXEQUIALES_WHATSAPP",
            creados: codigosCreados,
            actualizados: codigosActualizados,
            alertas: resultado.alertas.map((x) => x.tipo),
          },
        }),
        { data: null }
      );
      await emitirBroadcastServidorOmnicanal(
        p.supabase,
        p.negocio,
        "actividad_chat_web",
        {
          eventoId: String(resNota?.mensajeId || `exeq-nota-${Date.now()}`),
          claveHilo: p.claveHilo,
          conversacionId: p.conversacionId,
          canal: "whatsapp",
          fase: "NOTA_INTERNA",
          contenido: contenidoNota,
          autorNombre: "Exequiales por WhatsApp",
          remitenteNombre: p.remitenteNombre,
          remitenteTelefono: p.remitenteTelefono || null,
          estadoAtencion: p.estadoAtencion,
          creadoEn: new Date().toISOString(),
        },
        p.esChatPrivado
      );
    }

    // 4) Alerta en la lista de chats (cancelación, consulta por las flores, facturas…)
    if (hayAlerta) {
      const parcialAlerta: Partial<DatosVentaConversacion> = {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "EXEQUIALES_REVISAR",
        alertaAtencionHumanaMotivo: motivoAlerta.slice(0, 400),
        alertaAtencionHumanaRevisada: false,
      };
      await ejecutarRpcSeguro(
        p.esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
          p_token: p.token,
          p_conversacion_id: p.conversacionId,
          p_parcial: parcialAlerta,
        })
      );
      await emitirBroadcastServidorOmnicanal(
        p.supabase,
        p.negocio,
        "actividad_chat_web",
        {
          eventoId: `exeq-alerta-${Date.now()}`,
          claveHilo: p.claveHilo,
          conversacionId: p.conversacionId,
          canal: "whatsapp",
          fase: "NOTA_INTERNA",
          contenido: "",
          autorNombre: "Exequiales por WhatsApp",
          remitenteNombre: p.remitenteNombre,
          remitenteTelefono: p.remitenteTelefono || null,
          estadoAtencion: p.estadoAtencion,
          datosVentaParcial: parcialAlerta,
          creadoEn: new Date().toISOString(),
        },
        p.esChatPrivado
      );
    }

    // 5) Taller: aviso urgente en pantalla y push a todo el equipo por cada pedido nuevo
    for (const c of creadosOk) {
      const resumen = `${c.pedido.producto} · ${describirPedidoExequial(c.pedido, ahora.fecha, { conGenero: false })}`;
      try {
        const canalTaller = p.supabase.channel(`eco-taller-${p.negocio}`);
        await Promise.race([
          canalTaller.send({
            type: "broadcast",
            event: "nuevo_pedido_taller",
            payload: { codigo: c.codigo, resumen, esExequiales: true, emitidoEn: new Date().toISOString() },
          }),
          new Promise((resolve) => setTimeout(resolve, 1500)),
        ]);
        void p.supabase.removeChannel?.(canalTaller);
      } catch {
        // La pantalla del taller también se actualiza sola cada pocos minutos
      }
      await despacharPushYCampanaStaffOmnicanal({
        supabase: p.supabase,
        negocio: p.negocio,
        tokenWebhook: p.token,
        soloVentas: false,
        titulo: `🕯️ URGENTE Exequiales (${c.pedido.lugar || c.pedido.sala || "sala por confirmar"}): ${c.codigo}`,
        cuerpoPlano: `${c.codigo} · ${resumen}`,
        contenidoHtml: `<p><strong>Orden Exequiales por WhatsApp:</strong> ${c.codigo}</p><p>${resumen}</p>`,
        tag: `exeq-${c.codigo}`,
        claveRefBase: `exeq-${c.codigo}`,
        resolverUrlPorRol: (rol: string) => resolverUrlDirectaPedidoPorRol(rol, c.codigo),
      });
    }

    // 6) Confirmación automática al coordinador (desde la línea del chat)
    const respuestaFinal =
      creadosOk.length === resultado.crear.length && !notas.some((n) => n.startsWith("❌"))
        ? resultado.respuesta
        : null;
    if (respuestaFinal && coordinador.confirmacionAutomatica !== false) {
      const { data: resResp } = await ejecutarRpcSeguro<any>(
        p.esquemaComercio.rpc("com_fn_omnicanal_exequiales_responder_webhook", {
          p_token: p.token,
          p_conversacion_id: p.conversacionId,
          p_texto: respuestaFinal,
          p_inbound_message_id: p.inboundMessageId,
        }),
        { data: null }
      );
      if (resResp?.ok && resResp.mensajeId) {
        await emitirBroadcastServidorOmnicanal(
          p.supabase,
          p.negocio,
          "actividad_chat_web",
          {
            eventoId: String(resResp.mensajeId),
            claveHilo: String(resResp.claveHilo || p.claveHilo),
            conversacionId: p.conversacionId,
            canal: "whatsapp",
            fase: "RESPUESTA_ARIA",
            contenido: respuestaFinal,
            autorNombre: String(resResp.autorNombre || "Confirmación automática · Exequiales"),
            remitenteNombre: p.remitenteNombre,
            remitenteTelefono: p.remitenteTelefono || null,
            estadoAtencion: (resResp.estadoAtencion as EstadoAtencionOmnicanal) || p.estadoAtencion,
            creadoEn: new Date().toISOString(),
          },
          p.esChatPrivado
        );
      }
    }
  } finally {
    await ejecutarRpcSeguro(
      p.esquemaComercio.rpc("com_fn_omnicanal_exequiales_cerrar_lote_webhook", {
        p_token: p.token,
        p_conversacion_id: p.conversacionId,
        p_resumen: { creados: codigosCreados, actualizados: codigosActualizados, alerta: hayAlerta },
      })
    );
  }

  if (codigosCreados.length) return "EXEQUIALES_PEDIDO_CREADO";
  if (codigosActualizados.length) return "EXEQUIALES_PEDIDO_ACTUALIZADO";
  return hayAlerta ? "EXEQUIALES_ALERTA_EQUIPO" : "EXEQUIALES_SIN_ACCION";
}

/**
 * Captura silenciosa de datos en un chat de WhatsApp atendido por una persona (IA en pausa):
 * producto traído desde la Tienda Web y ubicación (pin o link de mapa). No envía nada al cliente;
 * solo actualiza los datos del pedido, deja el "Log Pedido" y avisa al panel en vivo.
 */
/**
 * Alerta "⭐ VIP" en el chat: se levanta con el primer mensaje del cliente VIP y se actualiza
 * con las entregas que vaya pidiendo (contactos compartidos, "los tres puntos de entrega").
 * No tapa alertas más importantes (pago por validar, sin pedido, factura…).
 */
async function registrarAlertaClienteVipWa(p: {
  esquemaComercio: any;
  token: string;
  conversacionId: string;
  datosPrevios: DatosVentaConversacion;
  texto: string;
  remitenteNombre: string;
}): Promise<void> {
  try {
    const dv = p.datosPrevios ?? {};
    const tipoActual = String(dv.alertaAtencionHumanaTipo || "");
    const activa = Boolean(dv.alertaAtencionHumana) && !dv.alertaAtencionHumanaRevisada;
    const reemplazables = ["", "PREGUNTA_REPETIDA", "CATALOGO_REPETIDO", "MENSAJE_CORTESIA", "MULTIPLES_LINEAS_WHATSAPP", "CLIENTE_VIP"];
    if (activa && !reemplazables.includes(tipoActual)) return;
    const misma = activa && tipoActual === "CLIENTE_VIP";
    const destinatarios = Array.from(
      new Set([
        ...(misma && Array.isArray(dv.vipDestinatarios) ? dv.vipDestinatarios : []),
        ...extraerContactosCompartidos(p.texto).map((c) => c.nombre).filter(Boolean),
      ])
    ).slice(0, 8);
    const entregas = Math.max(
      misma ? Number(dv.vipEntregas || 1) : 1,
      contarEntregasPedidas(p.texto),
      destinatarios.length,
      1
    );
    const motivo = motivoAlertaClienteVip({
      nombre: p.remitenteNombre,
      entregas,
      destinatarios,
      fueraDeHorario: esFueraDeHorarioAtencionVip(),
    });
    if (misma && String(dv.alertaAtencionHumanaMotivo || "") === motivo) return;
    const parcial: Partial<DatosVentaConversacion> = {
      alertaAtencionHumana: true,
      alertaAtencionHumanaTipo: "CLIENTE_VIP",
      alertaAtencionHumanaMotivo: motivo,
      alertaAtencionHumanaRevisada: false,
      vipEntregas: entregas,
      vipDestinatarios: destinatarios,
      ...(misma ? {} : { vipAlertaEn: new Date().toISOString(), vipRecordatorios: 0 }),
    };
    await ejecutarRpcSeguro(
      p.esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
        p_token: p.token,
        p_conversacion_id: p.conversacionId,
        p_parcial: parcial,
      })
    );
  } catch {
    // La alerta es un apoyo: nunca bloquear el webhook
  }
}

async function capturarDatosChatManualWhatsapp(p: {
  esquemaComercio: any;
  supabase: any;
  negocio: string;
  token: string | null | undefined;
  conversacionId: string;
  claveHilo: string;
  remitenteNombre: string;
  remitenteTelefono: string;
  estadoAtencion: EstadoAtencionOmnicanal;
  esChatPrivado: boolean;
  texto: string;
  latitud: number | null;
  longitud: number | null;
}): Promise<void> {
  const texto = String(p.texto || "");
  const pideFactura = detectarSolicitudFacturaCliente(texto);
  const pideFoto = detectarPedidoFotoCliente(texto);
  const receptorContacto = receptorDesdeContactoCompartido(texto);
  const prodWeb = productoDesdeMensajesWebCliente([texto]);
  const { extraerPrimeraUrlDeTexto } = await import("./logistica");
  const urlMapa = extraerPrimeraUrlDeTexto(texto);
  const esLinkMapa = Boolean(
    urlMapa &&
      /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|waze\.com)/i.test(urlMapa)
  );
  const tienePin =
    p.latitud != null &&
    p.longitud != null &&
    Number.isFinite(p.latitud) &&
    Number.isFinite(p.longitud) &&
    !(p.latitud === 0 && p.longitud === 0);
  if (!prodWeb && !esLinkMapa && !tienePin && !pideFactura && !pideFoto && !receptorContacto) return;

  const { data: ctx } = await p.esquemaComercio.rpc("com_fn_omnicanal_obtener_contexto_webhook_whatsapp", {
    p_token: p.token,
    p_conversacion_id: p.conversacionId,
  });
  const datosActuales: DatosVentaConversacion =
    ctx?.datosVenta && typeof ctx.datosVenta === "object" ? (ctx.datosVenta as DatosVentaConversacion) : {};

  const parcial: Partial<DatosVentaConversacion> = {};
  // El cliente pide factura mientras lo atiende una persona: alerta para que no se olvide
  // (sin tapar alertas más importantes, como validar un pago).
  if (pideFactura) {
    const yaTieneDatos = Boolean(normalizarDatosFacturacionCliente(datosActuales.datosFacturacion));
    const alertaActivaOtra =
      Boolean(datosActuales.alertaAtencionHumana) &&
      !datosActuales.alertaAtencionHumanaRevisada &&
      !["PREGUNTA_REPETIDA", "CATALOGO_REPETIDO", "MENSAJE_CORTESIA", "FACTURA_PENDIENTE"].includes(
        String(datosActuales.alertaAtencionHumanaTipo || "")
      );
    parcial.facturaSolicitada = true;
    if (!alertaActivaOtra) {
      Object.assign(parcial, {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "FACTURA_PENDIENTE",
        alertaAtencionHumanaMotivo: yaTieneDatos
          ? "El cliente pide su factura y ya envió sus datos: falta emitirla."
          : "El cliente pidió factura: envíele el enlace de datos con /Factura.",
        alertaAtencionHumanaRevisada: false,
      } satisfies Partial<DatosVentaConversacion>);
    }
  }
  // Pide foto de su arreglo o tarjeta: la asesora la envía desde «Pedidos del cliente».
  if (pideFoto && !parcial.alertaAtencionHumanaTipo) {
    const { buscarFotosTallerDeChatServidor } = await import("./fotos-taller-servidor");
    const info = await buscarFotosTallerDeChatServidor(p.conversacionId);
    const alertaOtra =
      Boolean(datosActuales.alertaAtencionHumana) &&
      !datosActuales.alertaAtencionHumanaRevisada &&
      !["PREGUNTA_REPETIDA", "CATALOGO_REPETIDO", "MENSAJE_CORTESIA", "FOTO_PEDIDO_CLIENTE"].includes(
        String(datosActuales.alertaAtencionHumanaTipo || "")
      );
    if (info && !alertaOtra) {
      const quiere = pideFoto === "ambas" ? ["arreglo", "tarjeta"] : [pideFoto];
      const tiene = quiere.every((c) => (c === "tarjeta" ? info.fotos?.tarjetaUrl : info.fotos?.arregloUrl));
      const nombre = pideFoto === "ambas" ? "el arreglo y la tarjeta" : pideFoto === "tarjeta" ? "la tarjeta" : "el arreglo";
      Object.assign(parcial, {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "FOTO_PEDIDO_CLIENTE",
        alertaAtencionHumanaMotivo: tiene
          ? `El cliente pide foto de ${nombre} (pedido ${info.codigo}): ya está en «Pedidos del cliente», envíela.`
          : `El cliente pide foto de ${nombre} (pedido ${info.codigo}) y el taller aún no la sube.`,
        alertaAtencionHumanaRevisada: false,
      } satisfies Partial<DatosVentaConversacion>);
    }
  }
  // Contacto de WhatsApp compartido: quién recibe (nombre y celular).
  if (receptorContacto && receptorContacto !== String(datosActuales.quienRecibe || "").trim()) {
    parcial.quienRecibe = receptorContacto;
  }
  const yaPagadoManual = datosActuales.estadoCobro === "PAGADO";
  if (!yaPagadoManual && prodWeb && !limpiarNombreProductoConversacional(datosActuales.producto)) {
    parcial.producto = prodWeb.producto;
    if (prodWeb.precioProducto) parcial.precioProducto = prodWeb.precioProducto;
  }

  if (!yaPagadoManual && (esLinkMapa || tienePin)) {
    const { cotizarEnvioDesdeEntradaAction } = await import("./acciones-logistica");
    const cot = await cotizarEnvioDesdeEntradaAction({
      negocio: p.negocio,
      enlaceOTexto: tienePin ? `${p.latitud},${p.longitud}` : String(urlMapa),
      clienteRegistrado: true,
    });
    if (cot.ok) {
      const c = cot.cotizacion;
      const ubiDet = cot.ubicacionFrecuenteDetectada;
      const dirRef = ubiDet
        ? [ubiDet.nombre, ubiDet.direccion].filter(Boolean).join(", ")
        : c.detalleDireccion?.resumenDireccion || cot.direccionDetectada || "Pin GPS verificado";
      const tarifaFija =
        ubiDet &&
        typeof ubiDet.tarifaEnvioUsd === "number" &&
        Number.isFinite(ubiDet.tarifaEnvioUsd) &&
        ubiDet.tarifaEnvioUsd >= 0;
      const costoEnvio = tarifaFija
        ? Math.round(ubiDet!.tarifaEnvioUsd! * 100) / 100
        : aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
      const linkSimple = ubiDet?.urlMaps || construirEnlaceMapaSimple(c.destino) || urlMapa || c.urlGoogleMapsDestino;
      const supera10Km = evaluarAlertaDistanciaEntregaKm({
        distanciaVialKm: c.distanciaVialKm,
        distanciaLinealKm: c.distanciaLinealKm,
        dentroCobertura: c.dentroCobertura,
      });
      Object.assign(parcial, {
        ubicacionUrl: linkSimple,
        ...(!ubiDet?.urlMaps && urlMapa && urlMapa !== linkSimple ? { ubicacionUrlOriginal: urlMapa } : {}),
        costoEnvio,
        sector:
          ubiDet?.sector ||
          c.zonaDetectada?.nombre ||
          c.detalleDireccion?.parroquia ||
          c.etiquetaResumen.replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "").trim(),
        sectorReparto: c.sectorReparto?.nombre ?? "",
        sectorRepartoManual: false,
        direccionReferencia: dirRef,
        distanciaVialKm: c.distanciaVialKm,
        alertaRevisionHumanaKm: supera10Km,
        alertaRevisionHumanaMotivo: supera10Km
          ? `Entrega a ${c.distanciaVialKm.toFixed(1)} km (> ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km) — ${dirRef}`
          : "",
        alertaRevisionHumanaRevisada: false,
      } satisfies Partial<DatosVentaConversacion>);
    }
  }
  if (Object.keys(parcial).length === 0) return;

  await ejecutarRpcSeguro(
    p.esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
      p_token: p.token,
      p_conversacion_id: p.conversacionId,
      p_parcial: parcial,
    })
  );
  const lineasLog = construirLineasLogDatosPedido({
    anterior: datosActuales,
    parcial,
    tipoVenta: clasificarTipoVentaOmnicanal({ datosVenta: datosActuales, textoAdicional: texto }),
  });
  const contenidoLog = lineasLog.length > 0 ? lineasLog.join(" · ") : null;
  if (contenidoLog) {
    await ejecutarRpcSeguro(
      p.esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
        p_token: p.token,
        p_conversacion_id: p.conversacionId,
        p_autor: "Log Pedido",
        p_contenido: contenidoLog,
        p_detalle: { tipo_nota: "LOG_DATO_PEDIDO", items: lineasLog, captura_chat_manual: true },
      })
    );
  }
  await emitirBroadcastServidorOmnicanal(
    p.supabase,
    p.negocio,
    "actividad_chat_web",
    {
      eventoId: `log-ped-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      claveHilo: p.claveHilo,
      conversacionId: p.conversacionId,
      canal: "whatsapp",
      fase: "NOTA_INTERNA",
      contenido: contenidoLog ?? "Datos del pedido actualizados",
      autorNombre: "Log Pedido",
      remitenteNombre: p.remitenteNombre,
      remitenteTelefono: p.remitenteTelefono || null,
      estadoAtencion: p.estadoAtencion,
      datosVentaParcial: parcial,
      creadoEn: new Date().toISOString(),
    },
    p.esChatPrivado
  );
}

/**
 * Procesador de eventos entrantes POST desde Meta Graph API (Facebook Messenger e Instagram Direct).
 * - Por defecto todo chat nuevo entra en modo Manual (`EN_ATENCION_ASESORA`) para que las asesoras
 *   respondan directamente desde `/panel/conversaciones`.
 * - Si la asesora activa IA individualmente (`Activar IA` -> `BOT_ACTIVO`) en un chat específico,
 *   Mía (ARIA) responderá automáticamente únicamente a ese hilo.
 */
export async function procesarWebhookMetaOmnicanalAction(entrada: {
  token?: string | null;
  firmaSha256?: string | null;
  cuerpoRaw: string;
  payload: Record<string, unknown>;
  origenTiendaUrl?: string;
  ejecutarEnSegundoPlano?: (tarea: () => Promise<void>) => void;
}): Promise<{
  ok: boolean;
  status: number;
  accion?: string;
  procesados?: number;
  error?: string;
}> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = crearClienteAdmin() ?? (await crearClienteServidor());
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data: rec, error: errRec } = await esquemaComercio.rpc(
      "com_fn_omnicanal_procesar_webhook_meta",
      {
        p_token: entrada.token?.trim() || null,
        p_firma_sha256: entrada.firmaSha256 ?? null,
        p_cuerpo_raw: entrada.cuerpoRaw,
        p_payload: entrada.payload,
      }
    );

    if (errRec) {
      return { ok: false, status: 500, error: errRec.message };
    }
    if (!rec?.ok) {
      return {
        ok: false,
        status: Number(rec?.status) || 401,
        error: String(rec?.error || "Webhook Meta no autorizado."),
      };
    }

    const negocio = String(rec.negocio || "tinkay");
    const tokenWebhook = String(rec.tokenWebhook || entrada.token || "");
    const eventos = Array.isArray(rec.eventos) ? (rec.eventos as Array<Record<string, any>>) : [];
    const comentarios = Array.isArray(rec.comentarios)
      ? (rec.comentarios as Array<Record<string, any>>)
      : [];

    // Emitir broadcast en tiempo real por cada comentario público procesado (FB/IG)
    // para que aparezca al instante en la Bandeja de Chats de /panel/conversaciones
    for (const cmm of comentarios) {
      const cmmId = String(cmm.comentarioId || cmm.comentarioExternoId || Date.now());
      const canalCmm: "facebook" | "instagram" =
        cmm.canal === "instagram" ? "instagram" : "facebook";
      const textoCmm = String(cmm.texto || "");
      const respCmm = cmm.respuestaPublica ? String(cmm.respuestaPublica) : "";
      const eventoCmm: EventoBroadcastChatWeb = {
        eventoId: `cmm-${cmmId}`,
        claveHilo: `cmm:${String(cmm.comentarioExternoId || cmmId)}`,
        conversacionId: `cmm-${cmmId}`,
        canal: canalCmm,
        fase: respCmm ? "RESPUESTA_ARIA" : "ENTRADA_CLIENTE",
        contenido: respCmm ? `💬 ${textoCmm} → ${respCmm}` : `💬 ${textoCmm}`,
        remitenteNombre: String(cmm.autorNombre || `Usuario ${canalCmm === "instagram" ? "Instagram" : "Facebook"}`),
        estadoAtencion: respCmm ? "BOT_ACTIVO" : "ESCALADO_HUMANO",
        creadoEn: new Date().toISOString(),
      };
      await emitirBroadcastServidorOmnicanal(
        supabase,
        negocio,
        "actividad_chat_web",
        eventoCmm as unknown as Record<string, unknown>
      );
    }

    if (eventos.length === 0) {
      return {
        ok: true,
        status: 200,
        accion: comentarios.length > 0 ? "COMENTARIOS_META_PROCESADOS" : String(rec.accion || "SIN_EVENTOS"),
        procesados: comentarios.length,
      };
    }

    const {
      construirBloqueReferralWhatsappParaAria,
      etiquetaIntencionLegible,
      extraerReferralMetaDeEventoMessenger,
    } = await import("./marketing-meta");
    const adminClient: any = crearClienteAdmin();
    const origenTienda = (entrada.origenTiendaUrl || "https://www.tinkay.net").replace(/\/+$/, "");

    for (const ev of eventos) {
      const accion = String(ev.accion || "SILENCIADO_HUMANO");
      const canalEv: "facebook" | "instagram" =
        ev.canal === "instagram" ? "instagram" : "facebook";
      const etiquetaCanal = canalEv === "instagram" ? "Instagram" : "Facebook";
      const conversacionId = ev.conversacionId ? String(ev.conversacionId) : "";
      const mensajeId = ev.mensajeId ? String(ev.mensajeId) : "";
      const claveHilo = String(ev.claveHilo || "");
      const remitenteNombre = String(ev.remitenteNombre || `Cliente ${etiquetaCanal}`);
      const estadoAtencion =
        (ev.estadoAtencion as EstadoAtencionOmnicanal) || "EN_ATENCION_ASESORA";

      let imagenUrlCliente: string | null = ev.imagenUrl ? String(ev.imagenUrl) : null;
      let audioUrlCliente: string | null = ev.audioUrl ? String(ev.audioUrl) : null;
      let audioMimeCliente: string | null = ev.audioMime ? String(ev.audioMime) : null;
      let documentoUrlCliente: string | null = ev.documentoUrl ? String(ev.documentoUrl) : null;
      const documentoNombreCliente: string | null = ev.documentoNombre
        ? String(ev.documentoNombre)
        : null;
      let contenidoCliente = String(ev.contenido || "");
      let bytesAudioDescargados: Buffer | null = null;

      // 1. Espejado permanente de imagen entrante en comun-publico
      if (imagenUrlCliente && mensajeId && adminClient && tokenWebhook) {
        try {
          const respImg = await fetch(imagenUrlCliente, {
            headers: { Accept: "image/*,*/*;q=0.8" },
            signal: AbortSignal.timeout(15000),
          });
          if (respImg.ok) {
            const mime = (respImg.headers.get("content-type") || "image/jpeg")
              .split(";")[0]!
              .trim();
            if (mime.startsWith("image/")) {
              const ext = extensionDesdeMimeMultimedia(mime, "jpg");
              const rutaStorage = `omnicanal-media/${negocio}/${mensajeId}.${ext}`;
              const bytes = Buffer.from(await respImg.arrayBuffer());
              const { error: errUp } = await adminClient.storage
                .from("comun-publico")
                .upload(rutaStorage, bytes, { contentType: mime, upsert: true });
              if (!errUp) {
                const { data: pub } = adminClient.storage
                  .from("comun-publico")
                  .getPublicUrl(rutaStorage);
                if (pub?.publicUrl) {
                  await esquemaComercio.rpc("com_fn_omnicanal_actualizar_imagen_mensaje", {
                    p_token: tokenWebhook,
                    p_mensaje_id: mensajeId,
                    p_imagen_publica_url: pub.publicUrl,
                  });
                  contenidoCliente = contenidoCliente.split(imagenUrlCliente).join(pub.publicUrl);
                  imagenUrlCliente = pub.publicUrl;
                }
              }
            }
          }
        } catch {
          // Conservar URL original de Meta CDN
        }
      }

      // 2. Descargar y espejar audio entrante (notas de voz de Messenger / Instagram)
      if (audioUrlCliente) {
        try {
          const respAud = await fetch(audioUrlCliente, {
            headers: { Accept: "audio/*,video/mp4,*/*;q=0.8" },
            signal: AbortSignal.timeout(20000),
          });
          if (respAud.ok) {
            const mimeResp = (
              respAud.headers.get("content-type") ||
              audioMimeCliente ||
              "audio/mp4"
            )
              .split(";")[0]!
              .trim();
            const buf = Buffer.from(await respAud.arrayBuffer());
            if (buf.byteLength > 0 && buf.byteLength <= 10 * 1024 * 1024) {
              bytesAudioDescargados = buf;
              audioMimeCliente = mimeResp;
              if (adminClient && mensajeId && tokenWebhook) {
                const ext = extensionDesdeMimeMultimedia(mimeResp, "m4a");
                const rutaStorage = `omnicanal-media/${negocio}/${mensajeId}.${ext}`;
                const { error: errUpAud } = await adminClient.storage
                  .from("comun-publico")
                  .upload(rutaStorage, buf, { contentType: mimeResp, upsert: true });
                if (!errUpAud) {
                  const { data: pubAud } = adminClient.storage
                    .from("comun-publico")
                    .getPublicUrl(rutaStorage);
                  if (pubAud?.publicUrl) {
                    await ejecutarRpcSeguro(
                      esquemaComercio.rpc("com_fn_omnicanal_actualizar_media_mensaje", {
                        p_token: tokenWebhook,
                        p_mensaje_id: mensajeId,
                        p_audio_url: pubAud.publicUrl,
                      })
                    );
                    audioUrlCliente = pubAud.publicUrl;
                  }
                }
              }
            }
          }
        } catch {
          // Conservar URL original de Meta CDN
        }
      }

      // 3. Espejar documento entrante en comun-publico
      if (documentoUrlCliente && mensajeId && adminClient && tokenWebhook) {
        try {
          const respDoc = await fetch(documentoUrlCliente, {
            signal: AbortSignal.timeout(20000),
          });
          if (respDoc.ok) {
            const mimeDoc = (respDoc.headers.get("content-type") || "application/pdf")
              .split(";")[0]!
              .trim();
            const bufDoc = Buffer.from(await respDoc.arrayBuffer());
            if (bufDoc.byteLength > 0 && bufDoc.byteLength <= 15 * 1024 * 1024) {
              const extDoc = extensionDesdeMimeMultimedia(mimeDoc, "pdf");
              const rutaStorage = `omnicanal-media/${negocio}/${mensajeId}.${extDoc}`;
              const { error: errUpDoc } = await adminClient.storage
                .from("comun-publico")
                .upload(rutaStorage, bufDoc, { contentType: mimeDoc, upsert: true });
              if (!errUpDoc) {
                const { data: pubDoc } = adminClient.storage
                  .from("comun-publico")
                  .getPublicUrl(rutaStorage);
                if (pubDoc?.publicUrl) {
                  await ejecutarRpcSeguro(
                    esquemaComercio.rpc("com_fn_omnicanal_actualizar_media_mensaje", {
                      p_token: tokenWebhook,
                      p_mensaje_id: mensajeId,
                      p_documento_url: pubDoc.publicUrl,
                    })
                  );
                  documentoUrlCliente = pubDoc.publicUrl;
                }
              }
            }
          }
        } catch {
          // Conservar URL original
        }
      }

      // 4. Broadcast en tiempo real (<50ms) hacia /panel/conversaciones + Push + Campana
      if (conversacionId) {
        const eventoEntrada: EventoBroadcastChatWeb = {
          eventoId: mensajeId || `meta-in-${Date.now()}`,
          claveHilo,
          conversacionId,
          canal: canalEv,
          fase: accion === "ECO_MOVIL_REGISTRADO" ? "INTERVENCION_HUMANA" : "ENTRADA_CLIENTE",
          contenido: contenidoCliente,
          imagenUrl: imagenUrlCliente,
          audioUrl: audioUrlCliente,
          audioMime: audioMimeCliente,
          documentoUrl: documentoUrlCliente,
          documentoNombre: documentoNombreCliente,
          autorNombre:
            accion === "ECO_MOVIL_REGISTRADO"
              ? `${etiquetaCanal} App Tienda`
              : remitenteNombre,
          remitenteNombre,
          remitenteTelefono: null,
          estadoAtencion,
          creadoEn: new Date().toISOString(),
        };
        await emitirBroadcastServidorOmnicanal(
          supabase,
          negocio,
          "actividad_chat_web",
          eventoEntrada as unknown as Record<string, unknown>
        );

        if (accion !== "ECO_MOVIL_REGISTRADO" && tokenWebhook) {
          const resumenMsg = contenidoCliente
            .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "Imagen")
            .slice(0, 150);
          await despacharPushYCampanaStaffOmnicanal({
            supabase,
            negocio,
            tokenWebhook,
            soloVentas: true,
            titulo: `${remitenteNombre} · ${etiquetaCanal}`,
            cuerpoPlano: resumenMsg || "Nuevo mensaje recibido",
            contenidoHtml: `<p><strong>${remitenteNombre} (${etiquetaCanal}):</strong> ${resumenMsg || "Nuevo mensaje recibido"}</p>`,
            tag: `${canalEv}-conv-${conversacionId}`,
            claveRefBase: `msg-${canalEv}-${mensajeId || Date.now()}`,
            resolverUrlPorRol: () =>
              `/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}&msg=${encodeURIComponent(mensajeId || String(Date.now()))}`,
          });
        }
      }

      // 5. Transcripción automática de notas de voz de Messenger / Instagram como Nota Interna
      let transcripcionNotaVoz: string | null = null;
      if (
        audioUrlCliente &&
        conversacionId &&
        tokenWebhook &&
        accion !== "ECO_MOVIL_REGISTRADO" &&
        bytesAudioDescargados &&
        bytesAudioDescargados.byteLength <= 8 * 1024 * 1024
      ) {
        try {
          const textoEnv = await transcribirAudioConEnvOpcional(
            bytesAudioDescargados,
            audioMimeCliente || "audio/mp4"
          );
          const audioBase64 = textoEnv ? null : bytesAudioDescargados.toString("base64");
          const { data: resStt } = await esquemaComercio.rpc(
            "com_fn_omnicanal_transcribir_y_guardar_nota_voz",
            {
              p_negocio: negocio,
              p_conversacion_id: conversacionId,
              p_mensaje_audio_id: mensajeId || null,
              p_audio_base64: audioBase64,
              p_mime_type: audioMimeCliente || "audio/mp4",
              p_transcripcion_precalculada: textoEnv,
              p_token_webhook: tokenWebhook,
            }
          );

          if (resStt?.ok && resStt.transcripcion) {
            transcripcionNotaVoz = String(resStt.transcripcion).trim();
            const notaInternaMsg = resStt.notaInterna as MensajeOmnicanal | undefined;
            const eventoNotaVoz: EventoBroadcastChatWeb = {
              eventoId: String(notaInternaMsg?.id || `stt-meta-${Date.now()}`),
              claveHilo,
              conversacionId,
              canal: canalEv,
              fase: "NOTA_INTERNA",
              contenido:
                notaInternaMsg?.contenido ||
                `🎙️ Audio: «${transcripcionNotaVoz}»`,
              autorNombre: notaInternaMsg?.autorNombre || "ARIA · Transcripción de Voz",
              remitenteNombre,
              remitenteTelefono: null,
              estadoAtencion,
              creadoEn: notaInternaMsg?.creadoEn || new Date().toISOString(),
            };
            await emitirBroadcastServidorOmnicanal(
              supabase,
              negocio,
              "actividad_chat_web",
              eventoNotaVoz as unknown as Record<string, unknown>
            );
          }
        } catch {
          // Continuar sin bloquear webhook si STT no está configurado
        }
      }

      // 6. Atribución de anuncio Meta Ads (si el cliente llegó desde un anuncio FB/IG)
      const referralMeta = extraerReferralMetaDeEventoMessenger(ev.referralMeta);
      if (referralMeta && conversacionId && accion !== "ECO_MOVIL_REGISTRADO") {
        const resumenRef = [
          `📢 Meta Ads · ${etiquetaCanal} (${etiquetaIntencionLegible(referralMeta.intencionDetectada)})`,
          referralMeta.headline ? `"${referralMeta.headline}"` : null,
          referralMeta.sourceId ? `Ad ID: ${referralMeta.sourceId}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
          eventoId: `ref-meta-${canalEv}-${mensajeId || Date.now()}`,
          claveHilo,
          conversacionId,
          canal: canalEv,
          fase: "NOTA_INTERNA",
          contenido: resumenRef,
          autorNombre: "Atribución Meta Ads",
          remitenteNombre,
          remitenteTelefono: null,
          estadoAtencion,
          creadoEn: new Date().toISOString(),
        });
      }

      // 7. Invocar a ARIA ÚNICAMENTE si este chat específico está en BOT_ACTIVO
      if (accion !== "INVOCAR_ARIA" || !conversacionId || !tokenWebhook) {
        continue;
      }

      const procesarRespuestaMetaEvento = async () => {
      // 7.0. Debounce obligatorio (>= 5 s) y consolidación de ráfagas en Facebook/Instagram
      let textoRafagaConsolidadoMeta: string | null = null;
      let imagenUrlEfectivaMeta = imagenUrlCliente;
      if (mensajeId) {
        await new Promise((resolve) => setTimeout(resolve, DEBOUNCE_RAFAGA_CLIENTE_MS));
        const { data: resRafagaMetaRaw } = await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_reclamar_rafaga_cliente_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_mensaje_id: mensajeId,
            p_espera_minima_seg: 4.5,
          }),
          { data: null }
        );
        const resRafagaMeta =
          resRafagaMetaRaw && typeof resRafagaMetaRaw === "object"
            ? (resRafagaMetaRaw as Record<string, unknown>)
            : null;
        if (resRafagaMeta?.ok && resRafagaMeta.debeProcesar === false) {
          return;
        }
        if (resRafagaMeta?.ok && resRafagaMeta.debeProcesar === true) {
          const listaRafagaMeta = Array.isArray(resRafagaMeta.mensajesRafaga)
            ? (resRafagaMeta.mensajesRafaga as Array<{
                contenido?: string | null;
                imagenUrl?: string | null;
                tipoContenido?: string | null;
              }>)
            : [];
          const consMeta = consolidarRafagaMensajesCliente(listaRafagaMeta);
          if (consMeta.textoConsolidado) {
            textoRafagaConsolidadoMeta = consMeta.textoConsolidado;
          } else if (
            typeof resRafagaMeta.textoConsolidado === "string" &&
            resRafagaMeta.textoConsolidado.trim()
          ) {
            textoRafagaConsolidadoMeta = resRafagaMeta.textoConsolidado.trim();
          }
          if (!imagenUrlEfectivaMeta && consMeta.imagenUrlPrincipal) {
            imagenUrlEfectivaMeta = consMeta.imagenUrlPrincipal;
          }
        }
      }

      // 7.1. Audio recibido sin transcripción clara en Meta (FB/IG): NO responder automáticamente;
      //      alertar al equipo humano para que escuche la nota de voz.
      if (audioUrlCliente && !esTranscripcionAudioClara(transcripcionNotaVoz)) {
        const msgAlertaAudioMeta = `🎙️ Nota de voz en ${etiquetaCanal} sin transcripción clara — IA en silencio; requiere revisión manual de un asesor.`;
        const parcialAudioMeta: Partial<DatosVentaConversacion> = {
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: "AUDIO_NO_CLARO",
          alertaAtencionHumanaMotivo: `Nota de voz no clara por ${etiquetaCanal} — revisar manualmente.`,
          alertaAtencionHumanaRevisada: false,
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_parcial: parcialAudioMeta,
          })
        );
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_autor: "Alerta de Audio",
            p_contenido: msgAlertaAudioMeta,
            p_detalle: {
              tipo_nota: "ALERTA_AUDIO_NO_CLARO",
              canal: canalEv,
              audio_url: audioUrlCliente,
              transcripcion_cruda: transcripcionNotaVoz,
            },
          })
        );
        await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
          eventoId: `alerta-audio-meta-${Date.now()}`,
          claveHilo,
          conversacionId,
          canal: canalEv,
          fase: "NOTA_INTERNA",
          contenido: msgAlertaAudioMeta,
          autorNombre: "Alerta de Audio",
          remitenteNombre,
          remitenteTelefono: null,
          estadoAtencion,
          datosVentaParcial: parcialAudioMeta,
          creadoEn: new Date().toISOString(),
        });
        await despacharPushYCampanaStaffOmnicanal({
          supabase,
          negocio,
          tokenWebhook,
          soloVentas: true,
          titulo: `🎙️ Audio por revisar · ${remitenteNombre} (${etiquetaCanal})`,
          cuerpoPlano: msgAlertaAudioMeta,
          contenidoHtml: `<p><strong>Audio no claro (${etiquetaCanal}):</strong> ${msgAlertaAudioMeta}</p>`,
          tag: `${canalEv}-aud-${conversacionId}`,
          claveRefBase: `alerta-aud-${canalEv}-${mensajeId || Date.now()}`,
          resolverUrlPorRol: () =>
            `/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}`,
        });
        return;
      }

      // 7.2. Filtro determinístico anti-spam / publicidad / contenido ajeno en Meta (FB/IG)
      const textoFiltroSpamMeta =
        transcripcionNotaVoz || textoRafagaConsolidadoMeta || contenidoCliente;
      const evalSpamMeta = detectarContenidoSpamONoRelacionadoChat(textoFiltroSpamMeta);
      if (evalSpamMeta.esNoRelacionado) {
        const motivoSpamMeta =
          evalSpamMeta.motivo ||
          `Contenido o publicidad en ${etiquetaCanal} ajeno a la venta de flores — revisar manualmente.`;
        const parcialSpamMeta: Partial<DatosVentaConversacion> = {
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: "CONTENIDO_NO_RELACIONADO",
          alertaAtencionHumanaMotivo: motivoSpamMeta,
          alertaAtencionHumanaRevisada: false,
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_parcial: parcialSpamMeta,
          })
        );
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_pausar_ia_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_motivo: motivoSpamMeta,
            p_tipo_alerta: "CONTENIDO_NO_RELACIONADO",
          })
        );
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_registrar_nota_interna_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_autor: "Filtro Anti-Spam / Relevancia",
            p_contenido: `🚫 ${motivoSpamMeta} — IA en pausa: el chat no es sobre la floristería. Revíselo y reanude la IA si corresponde.`,
            p_detalle: {
              tipo_nota: "ALERTA_CONTENIDO_NO_RELACIONADO",
              canal: canalEv,
              motivo: motivoSpamMeta,
            },
          })
        );
        await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
          eventoId: `alerta-spam-meta-${Date.now()}`,
          claveHilo,
          conversacionId,
          canal: canalEv,
          fase: "NOTA_INTERNA",
          contenido: `🚫 ${motivoSpamMeta} — IA en pausa: el chat no es sobre la floristería. Revíselo y reanude la IA si corresponde.`,
          autorNombre: "Filtro Anti-Spam / Relevancia",
          remitenteNombre,
          remitenteTelefono: null,
          estadoAtencion: "EN_ATENCION_ASESORA",
          datosVentaParcial: parcialSpamMeta,
          creadoEn: new Date().toISOString(),
        });
        await despacharPushYCampanaStaffOmnicanal({
          supabase,
          negocio,
          tokenWebhook,
          soloVentas: true,
          titulo: `🚫 IA en pausa · ${remitenteNombre} (${etiquetaCanal})`,
          cuerpoPlano: `${motivoSpamMeta}. El chat no es sobre la floristería: la IA quedó en pausa.`,
          contenidoHtml: `<p><strong>IA en pausa (${etiquetaCanal}, el chat no es sobre la floristería):</strong> ${motivoSpamMeta}</p>`,
          tag: `${canalEv}-spam-${conversacionId}`,
          claveRefBase: `alerta-spam-${canalEv}-${mensajeId || Date.now()}`,
          resolverUrlPorRol: () =>
            `/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}`,
        });
        return;
      }

      // 7.3. Consulta si somos un chatbot / IA / robot en Meta (FB/IG): responder que somos un
      //      equipo de ventas con herramientas de automatización + propuesta telefónica y alertar humano.
      if (detectarPreguntaSiEsBotOIA(textoFiltroSpamMeta)) {
        const motivoBotIaMeta = `Cliente en ${etiquetaCanal} preguntó si somos un chatbot/IA ("${textoFiltroSpamMeta.slice(
          0,
          90
        )}") — se respondió que somos un equipo de ventas con herramientas de automatización y se ofreció contacto telefónico.`;
        const parcialBotIaMeta: Partial<DatosVentaConversacion> = {
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: "CONSULTA_BOT_O_IA",
          alertaAtencionHumanaMotivo: motivoBotIaMeta,
          alertaAtencionHumanaRevisada: false,
        };
        const { data: resBotIaMeta, error: errBotIaMeta } = await esquemaComercio.rpc(
          "com_fn_omnicanal_responder_y_escalar_sistema_webhook",
          {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_texto: RESPUESTA_CONSULTA_BOT_O_IA,
            p_tipo_alerta: "CONSULTA_BOT_O_IA",
            p_motivo_alerta: motivoBotIaMeta,
            p_inbound_message_id: null,
          }
        );
        if (!errBotIaMeta && resBotIaMeta?.ok) {
          await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
            eventoId: String(resBotIaMeta.mensajeId || `meta-botia-${Date.now()}`),
            claveHilo: String(resBotIaMeta.claveHilo || claveHilo),
            conversacionId: String(resBotIaMeta.conversacionId || conversacionId),
            canal: canalEv,
            fase: "RESPUESTA_ARIA",
            contenido: RESPUESTA_CONSULTA_BOT_O_IA,
            autorNombre: String(resBotIaMeta.autorNombre || "Carolina · ARIA"),
            remitenteNombre,
            remitenteTelefono: null,
            estadoAtencion: "ESCALADO_HUMANO",
            datosVentaParcial: parcialBotIaMeta,
            creadoEn: new Date().toISOString(),
          });
          await despacharPushYCampanaStaffOmnicanal({
            supabase,
            negocio,
            tokenWebhook,
            soloVentas: true,
            titulo: `📞 Atender / Llamar · ${remitenteNombre} (${etiquetaCanal})`,
            cuerpoPlano: motivoBotIaMeta,
            contenidoHtml: `<p><strong>Atención humana requerida (${etiquetaCanal} · consulta Bot/IA):</strong> ${motivoBotIaMeta}</p>`,
            tag: `${canalEv}-botia-${conversacionId}`,
            claveRefBase: `alerta-botia-${canalEv}-${mensajeId || Date.now()}`,
            resolverUrlPorRol: () =>
              `/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}`,
          });
          return;
        }
      }

      // 7.4. Política de redes sociales (Facebook, Instagram, TikTok):
      //      - Responder únicamente consultas simples (ubicación, envío a domicilio, pago con tarjeta,
      //        horarios, catálogo/saludo) SIEMPRE redirigiendo al catálogo web + WhatsApp oficial.
      //      - Si el cliente realiza más consultas después de la primera respuesta, envía una foto
      //        o hace preguntas específicas, alertar silenciosamente para que atienda un humano.
      if (esCanalRedSocialOmnicanal(canalEv)) {
        const [{ data: conteosSocial }, cfgLogSocial, cfgCheckoutSocial] = await Promise.all([
          ejecutarRpcSeguro(
            esquemaComercio.rpc("com_fn_omnicanal_obtener_conteos_hilo_webhook", {
              p_token: tokenWebhook,
              p_conversacion_id: conversacionId,
            }),
            { data: null }
          ),
          (async () => {
            try {
              const { obtenerConfiguracionLogisticaAction } = await import("./acciones-logistica");
              return await obtenerConfiguracionLogisticaAction(negocio);
            } catch {
              return null;
            }
          })(),
          (async () => {
            try {
              const { obtenerConfiguracionTiendaCheckoutAction } = await import(
                "./acciones-tienda-checkout"
              );
              return await obtenerConfiguracionTiendaCheckoutAction(negocio);
            } catch {
              return null;
            }
          })(),
        ]);

        const conteosSocialObj =
          conteosSocial && typeof conteosSocial === "object"
            ? (conteosSocial as Record<string, unknown>)
            : null;
        const respuestasPreviasIaSocial = Number(conteosSocialObj?.mensajesIaConteo || 0);
        const tieneAdjuntoVisualSocial = Boolean(imagenUrlEfectivaMeta || documentoUrlCliente);
        const evalSocial = evaluarRespuestaSimpleRedSocial({
          canal: canalEv,
          texto: textoFiltroSpamMeta,
          tieneAdjuntoVisual: tieneAdjuntoVisualSocial,
          respuestasPreviasIa: respuestasPreviasIaSocial,
          direccionTienda: cfgLogSocial?.origenDireccion || undefined,
          mapaUrl: cfgLogSocial?.origenMapaUrl || undefined,
          urlWeb: negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda,
          whatsappNumero: cfgCheckoutSocial?.whatsappTienda || "+593 99 292 2343",
        });

        if (evalSocial.accion === "RESPONDER_SIMPLE" && evalSocial.respuesta) {
          const { data: resSocial, error: errSocial } = await esquemaComercio.rpc(
            "com_fn_omnicanal_enviar_respuesta_sistema_red_social",
            {
              p_token: tokenWebhook,
              p_conversacion_id: conversacionId,
              p_texto: evalSocial.respuesta,
            }
          );
          if (!errSocial && resSocial?.ok && !resSocial?.silenciado) {
            await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
              eventoId: String(resSocial.mensajeId || `meta-faq-${Date.now()}`),
              claveHilo: String(resSocial.claveHilo || claveHilo),
              conversacionId: String(resSocial.conversacionId || conversacionId),
              canal: canalEv,
              fase: "RESPUESTA_ARIA",
              contenido: evalSocial.respuesta,
              autorNombre: String(resSocial.autorNombre || "Carolina · ARIA"),
              remitenteNombre,
              remitenteTelefono: null,
              estadoAtencion:
                (resSocial.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
              creadoEn: new Date().toISOString(),
            });
          }
          return;
        }

        // Escalamiento silencioso con alerta visual para que atienda un humano
        const motivoEscSocial =
          evalSocial.motivoEscalamiento ||
          `Cliente realizó consultas adicionales en ${etiquetaCanal} — requiere atención humana.`;
        const parcialSocialHum: Partial<DatosVentaConversacion> = {
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: "SEGUIMIENTO_RED_SOCIAL",
          alertaAtencionHumanaMotivo: motivoEscSocial,
          alertaAtencionHumanaRevisada: false,
        };
        await ejecutarRpcSeguro(
          esquemaComercio.rpc("com_fn_omnicanal_escalar_alerta_silenciosa_webhook", {
            p_token: tokenWebhook,
            p_conversacion_id: conversacionId,
            p_tipo_alerta: "SEGUIMIENTO_RED_SOCIAL",
            p_motivo_alerta: motivoEscSocial,
          })
        );
        await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
          eventoId: `alerta-social-${Date.now()}`,
          claveHilo,
          conversacionId,
          canal: canalEv,
          fase: "NOTA_INTERNA",
          contenido: `📱 ${motivoEscSocial}`,
          autorNombre: "Alerta Atención Humana",
          remitenteNombre,
          remitenteTelefono: null,
          estadoAtencion: "ESCALADO_HUMANO",
          datosVentaParcial: parcialSocialHum,
          creadoEn: new Date().toISOString(),
        });
        await despacharPushYCampanaStaffOmnicanal({
          supabase,
          negocio,
          tokenWebhook,
          soloVentas: true,
          titulo: `📱 Atender ${etiquetaCanal} · ${remitenteNombre}`,
          cuerpoPlano: motivoEscSocial,
          contenidoHtml: `<p><strong>Atención humana en ${etiquetaCanal}:</strong> ${motivoEscSocial}</p>`,
          tag: `${canalEv}-soc-${conversacionId}`,
          claveRefBase: `alerta-soc-${canalEv}-${mensajeId || Date.now()}`,
          resolverUrlPorRol: () =>
            `/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}`,
        });
        return;
      }

      const nombreCorto = remitenteNombre.slice(0, 48);
      const remitenteExtId = String(ev.remitenteId || claveHilo);
      let textoCliente = transcripcionNotaVoz
        ? `[NOTA DE VOZ ENVIADA POR EL CLIENTE — TRANSCRIPCIÓN]: ${transcripcionNotaVoz}`
        : textoRafagaConsolidadoMeta || contenidoCliente;

      const encabezadoUsuario = `[USUARIO ACTUAL: chat_id=${remitenteExtId} | canal=${canalEv} | nombre_corto=${nombreCorto}]`;

      let itemsEntregaInmediataMeta: ArregloEntregaInmediataMatchInput[] = [];
      try {
        const { listarEntregaInmediataAction } = await import("./acciones-operaciones-taller");
        const resInm = await listarEntregaInmediataAction(negocio, false);
        if (resInm.ok && resInm.items.length > 0) {
          itemsEntregaInmediataMeta = resInm.items;
        }
      } catch {
        // Ignorar
      }

      let bloqueCotizacionGps = "";
      let datosUbicacionParcialMeta: Partial<DatosVentaConversacion> | undefined;
      try {
        const { cotizarEnvioDesdeEntradaAction, obtenerConfiguracionLogisticaAction } =
          await import("./acciones-logistica");
        const {
          buscarUbicacionFrecuenteEnTexto,
          extraerCoordenadasDeTextoOUrl,
          extraerPrimeraUrlDeTexto,
        } = await import("./logistica");
        const latPin = ev.latitud != null ? Number(ev.latitud) : null;
        const lngPin = ev.longitud != null ? Number(ev.longitud) : null;
        const urlMapa = extraerPrimeraUrlDeTexto(textoCliente);
        const tieneMapa =
          (latPin != null && lngPin != null && !Number.isNaN(latPin) && !Number.isNaN(lngPin)) ||
          Boolean(
            urlMapa &&
              /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|waze\.com)/i.test(
                urlMapa
              )
          ) ||
          Boolean(extraerCoordenadasDeTextoOUrl(textoCliente));

        let ubicacionCatalogoMeta: Awaited<
          ReturnType<typeof buscarUbicacionFrecuenteEnTexto>
        >["coincidencia"] = null;
        if (!tieneMapa && textoCliente.trim().length >= 3) {
          const cfgLogMeta = await obtenerConfiguracionLogisticaAction(negocio).catch(() => null);
          const busqMeta = buscarUbicacionFrecuenteEnTexto(
            textoCliente,
            cfgLogMeta?.ubicacionesFrecuentes
          );
          if (busqMeta.coincidencia) {
            ubicacionCatalogoMeta = busqMeta.coincidencia;
          }
        }

        if (tieneMapa || ubicacionCatalogoMeta) {
          const entradaUbicacion = ubicacionCatalogoMeta
            ? ubicacionCatalogoMeta.urlMaps || ubicacionCatalogoMeta.nombre
            : latPin != null && lngPin != null && !Number.isNaN(latPin) && !Number.isNaN(lngPin)
              ? `${latPin},${lngPin}`
              : urlMapa ?? textoCliente;
          const cot = await cotizarEnvioDesdeEntradaAction({
            negocio,
            enlaceOTexto: entradaUbicacion,
            clienteRegistrado: true,
          });
          if (cot.ok) {
            const c = cot.cotizacion;
            const ubiDetMeta = ubicacionCatalogoMeta ?? cot.ubicacionFrecuenteDetectada;
            const dirRef = ubiDetMeta
              ? [ubiDetMeta.nombre, ubiDetMeta.direccion].filter(Boolean).join(", ")
              : c.detalleDireccion?.resumenDireccion ||
                cot.direccionDetectada ||
                "Pin GPS verificado";
            const tieneTarifaFijaMeta =
              ubiDetMeta &&
              typeof ubiDetMeta.tarifaEnvioUsd === "number" &&
              Number.isFinite(ubiDetMeta.tarifaEnvioUsd) &&
              ubiDetMeta.tarifaEnvioUsd >= 0;
            const costoEnvioMeta = tieneTarifaFijaMeta
              ? Math.round(ubiDetMeta.tarifaEnvioUsd! * 100) / 100
              : aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
            const fraseEnvioMeta = construirRespuestaEnvioClienteSinKm({
              direccionReferencial: dirRef,
              costoEnvioUsd: costoEnvioMeta,
              dentroCobertura: c.dentroCobertura,
            });
            const notaAltEcon = c.alternativaEconomicaChat
            ? ` ALTERNATIVA ECONÓMICA (${c.alternativaEconomicaChat.zonaNombre}): $${c.alternativaEconomicaChat.tarifaUsd.toFixed(2)} USD — ${c.alternativaEconomicaChat.disponibilidadTexto} Ofrece brevemente ambas opciones (envío estándar $${costoEnvioMeta.toFixed(2)} o tarifa económica $${c.alternativaEconomicaChat.tarifaUsd.toFixed(2)}).`
            : "";
          bloqueCotizacionGps = `\n[COTIZACIÓN OFICIAL DE ENVÍO (PROHIBIDO mencionar km al cliente): Responde usando exactamente: "${fraseEnvioMeta}"${notaAltEcon}]`;

            // Link simple con el pin exacto (https://www.google.com/maps?q=lat,lng): los links cortos
            // del cliente pueden abrir Street View o una búsqueda difícil de ver. El original se conserva aparte.
            const linkGuardar = ubiDetMeta?.urlMaps || construirEnlaceMapaSimple(c.destino) || urlMapa || c.urlGoogleMapsDestino;
            const linkOriginalCliente =
              !ubiDetMeta?.urlMaps && urlMapa && urlMapa !== linkGuardar ? urlMapa : undefined;
            if (linkOriginalCliente && linkGuardar) {
              const pedirConfirmarPinMeta = construirPedidoConfirmarUbicacion(linkGuardar);
              bloqueCotizacionGps = bloqueCotizacionGps.replace(
                `"${fraseEnvioMeta}"`,
                `"${fraseEnvioMeta}" y, en un párrafo aparte, pide confirmar el punto con exactamente: "${pedirConfirmarPinMeta}"`
              );
            }
            const supera10Km = evaluarAlertaDistanciaEntregaKm({
              distanciaVialKm: c.distanciaVialKm,
              distanciaLinealKm: c.distanciaLinealKm,
              dentroCobertura: c.dentroCobertura,
            });
            const motivoAlertaKm = supera10Km
              ? c.dentroCobertura
                ? `Entrega a ${c.distanciaVialKm.toFixed(1)} km (> ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km) — ${dirRef}`
                : `Dirección fuera de cobertura automática (${c.distanciaVialKm.toFixed(1)} km) — ${dirRef}`
              : null;
            datosUbicacionParcialMeta = {
              ubicacionUrl: linkGuardar || undefined,
              costoEnvio: costoEnvioMeta,
              sector:
                ubiDetMeta?.sector ||
                c.zonaDetectada?.nombre ||
                c.detalleDireccion?.parroquia ||
                c.etiquetaResumen.replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "").trim(),
              direccionReferencia: dirRef,
              distanciaVialKm: c.distanciaVialKm,
              alertaRevisionHumanaKm: supera10Km,
              alertaRevisionHumanaMotivo: motivoAlertaKm,
              alertaRevisionHumanaRevisada: false,
            };
            await ejecutarRpcSeguro(
              esquemaComercio.rpc("com_fn_omnicanal_fusionar_datos_venta_webhook", {
                p_token: tokenWebhook,
                p_conversacion_id: conversacionId,
                p_parcial: {
                  ubicacionUrl: linkGuardar,
                  ...(linkOriginalCliente ? { ubicacionUrlOriginal: linkOriginalCliente } : {}),
                  costoEnvio: costoEnvioMeta,
                  sector: datosUbicacionParcialMeta.sector,
                sectorReparto: c.sectorReparto?.nombre ?? "",
                sectorRepartoManual: false,
                  direccionReferencia: dirRef,
                  distanciaVialKm: c.distanciaVialKm,
                  alertaRevisionHumanaKm: supera10Km,
                  alertaRevisionHumanaMotivo: motivoAlertaKm ?? "",
                  alertaRevisionHumanaRevisada: false,
                },
              })
            );

            if (supera10Km && conversacionId) {
              const textoAlertaKm = `⚠️ Alerta logística (>10 km): dirección del cliente a ${c.distanciaVialKm.toFixed(1)} km (${dirRef}). Revisar la dirección y la ubicación; la venta continúa normalmente.`;
              try {
                const { crearClienteAdmin } = await import("@eco/supabase/servidor");
                const adminKm: any = crearClienteAdmin();
                if (adminKm) {
                  await ejecutarRpcSeguro(
                    adminKm
                      .schema("comun_agentes")
                      .from("agc_mensaje")
                      .insert({
                        msg_negocio: negocio,
                        msg_conversacion_id: conversacionId,
                        msg_origen: "NOTA_INTERNA",
                        msg_autor_nombre: "Alerta Logística (>10 km)",
                        msg_contenido: textoAlertaKm,
                        msg_tipo_contenido: "TEXTO",
                        msg_estado_entrega: "ENTREGADO",
                        msg_detalle_mensaje: {
                          tipo_nota: "ALERTA_ENTREGA_LEJANA_10KM",
                          distancia_vial_km: c.distanciaVialKm,
                          direccion: dirRef,
                          enlace_mapa: linkGuardar,
                        },
                      })
                  );
                }
              } catch {
                // Ignorar
              }
              await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
                eventoId: `alerta-meta-10km-${Date.now()}`,
                claveHilo,
                conversacionId,
                canal: canalEv,
                fase: "NOTA_INTERNA",
                contenido: textoAlertaKm,
                autorNombre: "Alerta Logística (>10 km)",
                remitenteNombre,
                remitenteTelefono: null,
                datosVentaParcial: datosUbicacionParcialMeta,
                creadoEn: new Date().toISOString(),
              });
            }
          }
        }
      } catch {
        // Ignorar
      }

      let bloqueSaludoMeta = "";
      let yaCompartioLinkTiendaMeta = false;
      let imagenesYaEnviadasMeta: string[] = [];
      if (conversacionId) {
        try {
          const { crearClienteAdmin } = await import("@eco/supabase/servidor");
          const adminMetaCnt: any = crearClienteAdmin();
          if (adminMetaCnt) {
            const { data: respMeta } = await adminMetaCnt
              .schema("comun_agentes")
              .from("agc_mensaje")
              .select("msg_origen, msg_contenido")
              .eq("msg_conversacion_id", conversacionId)
              .is("msg_eliminado_en", null)
              .in("msg_origen", ["BOT_ARIA", "ASESORA_HUMANA"])
              .limit(40);
            const listaRespMeta = Array.isArray(respMeta) ? respMeta : [];
            const ctxCatMeta = analizarContextoCatalogoEnChat(
              listaRespMeta.map((r: any) => String(r?.msg_contenido || ""))
            );
            imagenesYaEnviadasMeta = ctxCatMeta.imagenesYaEnviadas;
            yaCompartioLinkTiendaMeta = listaRespMeta.some((r: any) =>
              /(?:tinkay\.net|tinkay-web\.vercel\.app)\/(?:\?buscar=|categoria\/|#catalogo)/i.test(
                String(r?.msg_contenido || "")
              )
            );
            if (listaRespMeta.length === 0) {
              bloqueSaludoMeta =
                `\n[INICIO DE CONVERSACIÓN NUEVA: Esta es la PRIMERA respuesta de esta conversación en ${canalEv}. Saluda brevemente presentándote ("Hola, buenos días/tardes/noches, soy Carolina de Tinkay Floristería en Quito") ANTES de responder su consulta.]`;
            }
          }
        } catch {
          // Continuar sin bloquear
        }
      }

      const dominioMetaPublico = negocio === "tinkay" ? "https://www.tinkay.net" : origenTienda;
      const tipoVentaMeta = clasificarTipoVentaOmnicanal({ textoAdicional: textoCliente });
      const itemsInmediataCoincidentesMeta = filtrarArreglosEntregaInmediataParaConsulta(
        itemsEntregaInmediataMeta,
        {
          textoCliente,
          tipoVenta: tipoVentaMeta,
          urlsYaEnviadas: imagenesYaEnviadasMeta,
          limite: 3,
        }
      );
      const urlCatalogoExactaMeta = construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: dominioMetaPublico,
        textoCliente,
        tipoVenta: tipoVentaMeta,
      });
      const bloqueInmediata = construirBloquePrioridadEntregaInmediataParaAria({
        itemsCoincidentes: itemsInmediataCoincidentesMeta,
        canal: canalEv,
        urlCatalogoCompletoPlantilla: urlCatalogoExactaMeta,
        tipoVenta: tipoVentaMeta,
      });
      const bloqueReferralMeta = construirBloqueReferralWhatsappParaAria(referralMeta, canalEv);
      const bloqueFiltroRelevanciaMeta = construirBloqueFiltroRelevanciaFloralParaAria(negocio);
      const cierrePostCatalogoMeta =
        tipoVentaMeta === "CONDOLENCIAS"
          ? "¿Me podría indicar en dónde se realizarán los servicios funerarios?"
          : "Quedo pendiente a cualquier consulta.";
      const reglaLinksMeta = yaCompartioLinkTiendaMeta
        ? `[REGLA DE ENLACES: NO incluyas URLs individuales por producto y NO repitas el link de la tienda (ya fue compartido una vez en este chat).]`
        : `[REGLA DE ENLACES: NO incluyas URL individual por cada producto. Luego de mostrar opciones (solo por ÚNICA VEZ en este chat), comparte al final EXACTAMENTE este enlace sin modificar filtros: ${urlCatalogoExactaMeta} y cierra con "${cierrePostCatalogoMeta}"]`;
      const promptCompleto =
        `${encabezadoUsuario}${bloqueFiltroRelevanciaMeta}${bloqueSaludoMeta}${bloqueReferralMeta}\n${textoCliente}\n\n` +
        `${reglaLinksMeta}` +
        (await construirBloquePreciosTemporadaParaAria(negocio)) +
        bloqueInmediata +
        `\n${REGLA_ORDEN_RECOMENDACIONES_ARIA}` +
        bloqueCotizacionGps;

      const { data: resAria } = await esquemaComercio.rpc(
        "com_fn_omnicanal_responder_meta_con_aria",
        {
          p_token: tokenWebhook,
          p_conversacion_id: conversacionId,
          p_prompt: promptCompleto,
          p_imagen_url: imagenUrlEfectivaMeta,
        }
      );

      if (resAria?.ok && resAria?.alertaAtencionHumana) {
        const motivoMetaSql = String(
          resAria.motivoAlerta ||
            `Contenido no claro o ajeno a la venta de flores en ${etiquetaCanal} — requiere revisión humana.`
        );
        const tipoAlertaMetaSql: DatosVentaConversacion["alertaAtencionHumanaTipo"] =
          resAria.tipoAlerta === "CONTENIDO_NO_RELACIONADO"
            ? "CONTENIDO_NO_RELACIONADO"
            : resAria.tipoAlerta === "AUDIO_NO_CLARO"
              ? "AUDIO_NO_CLARO"
              : "ESCALADO_IA";
        const iconoAlertaMetaSql =
          tipoAlertaMetaSql === "CONTENIDO_NO_RELACIONADO"
            ? "🚫"
            : tipoAlertaMetaSql === "AUDIO_NO_CLARO"
              ? "🎙️"
              : "⚠️";
        const parcialAlertaMeta: Partial<DatosVentaConversacion> = {
          ...(datosUbicacionParcialMeta ?? {}),
          alertaAtencionHumana: true,
          alertaAtencionHumanaTipo: tipoAlertaMetaSql,
          alertaAtencionHumanaMotivo: motivoMetaSql,
          alertaAtencionHumanaRevisada: false,
        };
        await emitirBroadcastServidorOmnicanal(supabase, negocio, "actividad_chat_web", {
          eventoId: `alerta-meta-aria-${Date.now()}`,
          claveHilo: String(resAria.claveHilo || claveHilo),
          conversacionId: String(resAria.conversacionId || conversacionId),
          canal: canalEv,
          fase: "NOTA_INTERNA",
          contenido: `${iconoAlertaMetaSql} ${motivoMetaSql}`,
          autorNombre: "Alerta Atención Humana",
          remitenteNombre,
          remitenteTelefono: null,
          estadoAtencion:
            (resAria.estadoAtencion as EstadoAtencionOmnicanal) || "ESCALADO_HUMANO",
          datosVentaParcial: parcialAlertaMeta,
          creadoEn: new Date().toISOString(),
        });
        await despacharPushYCampanaStaffOmnicanal({
          supabase,
          negocio,
          tokenWebhook,
          soloVentas: true,
          titulo:
            resAria.estadoAtencion === "EN_ATENCION_ASESORA"
              ? `🚫 IA en pausa · ${remitenteNombre} (${etiquetaCanal})`
              : `${iconoAlertaMetaSql} Revisar chat · ${remitenteNombre} (${etiquetaCanal})`,
          cuerpoPlano: motivoMetaSql,
          contenidoHtml: `<p><strong>Atención humana requerida (${etiquetaCanal}, sin respuesta IA):</strong> ${motivoMetaSql}</p>`,
          tag: `${canalEv}-hum-${conversacionId}`,
          claveRefBase: `alerta-hum-${canalEv}-${mensajeId || Date.now()}`,
          resolverUrlPorRol: () =>
            `/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}`,
        });
        return;
      }

      if (resAria?.ok && !resAria?.silenciado && resAria?.respuestaAria) {
        const eventoBot: EventoBroadcastChatWeb = {
          eventoId: String(resAria.mensajeId || `meta-bot-${Date.now()}`),
          claveHilo: String(resAria.claveHilo || claveHilo),
          conversacionId: String(resAria.conversacionId || conversacionId),
          canal: canalEv,
          fase: "RESPUESTA_ARIA",
          contenido: String(resAria.respuestaAria),
          imagenesUrls: Array.isArray(resAria.imagenesUrls)
            ? resAria.imagenesUrls.map((u: unknown) => String(u))
            : undefined,
          autorNombre: String(resAria.autorNombre || "Carolina · ARIA"),
          remitenteNombre,
          remitenteTelefono: null,
          ...(datosUbicacionParcialMeta ? { datosVentaParcial: datosUbicacionParcialMeta } : {}),
          estadoAtencion: (resAria.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
          creadoEn: new Date().toISOString(),
        };
        await emitirBroadcastServidorOmnicanal(
          supabase,
          negocio,
          "actividad_chat_web",
          eventoBot as unknown as Record<string, unknown>
        );
      }
      };

      if (entrada.ejecutarEnSegundoPlano) {
        entrada.ejecutarEnSegundoPlano(async () => {
          try {
            await procesarRespuestaMetaEvento();
          } catch (errBg) {
            console.error("[webhook-meta-after] Error en post-procesamiento:", errBg);
          }
        });
      } else {
        await procesarRespuestaMetaEvento();
      }
    }

    return {
      ok: true,
      status: 200,
      accion: "PROCESADO_META",
      procesados: eventos.length + comentarios.length,
    };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Error interno en webhook Meta",
    };
  }
}

/**
 * Simulador interactivo de chat con Mía (ARIA) en modo Sandbox multi-turno.
 * Inyecta exactamente el mismo contexto de producción (Entrega Inmediata, Cotización GPS,
 * enlaces e-commerce y atribución publicitaria) usando un `sesionId` descartable que se
 * reinicia en 1 clic sin crear conversaciones falsas ni enviar mensajes a clientes reales.
 */
export async function simularTurnoChatAriaAction(entrada: {
  negocio: string;
  sesionId: string;
  canal: "whatsapp" | "facebook" | "instagram" | "web";
  mensaje: string;
  nombreSimulado?: string;
  intencionAnuncio?: "GENERAL" | "CONDOLENCIAS" | "EVENTOS" | "ENTREGA_INMEDIATA";
  usarAgenteWhatsapp?: boolean;
  origenTiendaUrl?: string;
  imagenUrl?: string | null;
}): Promise<
  | {
      ok: true;
      sesionId: string;
      respuesta: string;
      agenteNombre: string;
      agenteOrigen: string;
      runId?: string | null;
      latenciaMs: number;
      escaloHumano: boolean;
      contextosInyectados: string[];
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const texto = (entrada.mensaje || "").trim();
    if (!texto) {
      return { ok: false, error: "Escribe un mensaje de prueba para consultar a ARIA." };
    }

    const sesion =
      (entrada.sesionId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48) ||
      `s${Date.now()}`;
    const canal = entrada.canal || "whatsapp";
    const nombreCorto = (entrada.nombreSimulado || "Cliente Prueba").trim().slice(0, 40);
    const origenTienda = (
      entrada.origenTiendaUrl ||
      (neg === "tinkay" ? "https://www.tinkay.net" : `https://${neg}-web.vercel.app`)
    ).replace(/\/+$/, "");

    const contextosInyectados: string[] = [`Canal: ${canal}`];

    let bloqueAnuncio = "";
    if (entrada.intencionAnuncio && entrada.intencionAnuncio !== "GENERAL") {
      const { construirBloqueReferralWhatsappParaAria, etiquetaIntencionLegible } = await import(
        "./marketing-meta"
      );
      const headlineSim =
        entrada.intencionAnuncio === "CONDOLENCIAS"
          ? "Arreglos y Coronas de Condolencias con entrega prioritaria"
          : entrada.intencionAnuncio === "EVENTOS"
            ? "Decoración Floral para Bodas y Eventos Corporativos"
            : "Arreglos Listos para Entrega Inmediata en 1 a 2 horas";
      bloqueAnuncio = construirBloqueReferralWhatsappParaAria(
        {
          sourceType: "ad",
          headline: headlineSim,
          intencionDetectada: entrada.intencionAnuncio,
        },
        canal === "web" ? "whatsapp" : canal
      );
      contextosInyectados.push(
        `Anuncio: ${etiquetaIntencionLegible(entrada.intencionAnuncio)}`
      );
    }

    let bloqueInmediata = "";
    try {
      const { listarEntregaInmediataAction } = await import("./acciones-operaciones-taller");
      const resInm = await listarEntregaInmediataAction(neg, false);
      if (resInm.ok && resInm.items.length > 0) {
        const lista = resInm.items
          .slice(0, 6)
          .map(
            (i) =>
              `"${i.nombre}" a $${Number(i.precio).toFixed(2)} USD (${i.tiempoEntregaTexto}${
                i.imagenUrl && /^https?:\/\//i.test(i.imagenUrl)
                  ? `, foto markdown para adjuntar: ![${i.nombre}](${i.imagenUrl})`
                  : ""
              })`
          )
          .join("; ");
        bloqueInmediata = `\n[ARREGLOS LISTOS EN TIENDA PARA ENTREGA INMEDIATA 1-2h: ${lista}. Cuando recomiendes uno incluye su foto markdown ![Nombre](url) y NO agregues URL individual por producto.]`;
        contextosInyectados.push(`Entrega Inmediata (${resInm.items.length})`);
      }
    } catch {
      // Continuar sin bloquear simulador
    }

    let bloqueCotizacionGps = "";
    try {
      const { cotizarEnvioDesdeEntradaAction, obtenerConfiguracionLogisticaAction } = await import(
        "./acciones-logistica"
      );
      const {
        buscarUbicacionFrecuenteEnTexto,
        extraerCoordenadasDeTextoOUrl,
        extraerPrimeraUrlDeTexto,
      } = await import("./logistica");
      const urlMapa = extraerPrimeraUrlDeTexto(texto);
      const tieneMapa =
        Boolean(
          urlMapa &&
            /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|waze\.com)/i.test(
              urlMapa
            )
        ) || Boolean(extraerCoordenadasDeTextoOUrl(texto));

      let ubicacionCatalogoSim: Awaited<
        ReturnType<typeof buscarUbicacionFrecuenteEnTexto>
      >["coincidencia"] = null;
      if (!tieneMapa && texto.trim().length >= 3) {
        const cfgLogSim = await obtenerConfiguracionLogisticaAction(neg).catch(() => null);
        const busqSim = buscarUbicacionFrecuenteEnTexto(texto, cfgLogSim?.ubicacionesFrecuentes);
        if (busqSim.coincidencia) {
          ubicacionCatalogoSim = busqSim.coincidencia;
        }
      }

      if (tieneMapa || ubicacionCatalogoSim) {
        const cot = await cotizarEnvioDesdeEntradaAction({
          negocio: neg,
          enlaceOTexto: ubicacionCatalogoSim
            ? ubicacionCatalogoSim.urlMaps || ubicacionCatalogoSim.nombre
            : urlMapa ?? texto,
          clienteRegistrado: true,
        });
        if (cot.ok) {
          const c = cot.cotizacion;
          const ubiDetSim = ubicacionCatalogoSim ?? cot.ubicacionFrecuenteDetectada;
          const dirRef = ubiDetSim
            ? [ubiDetSim.nombre, ubiDetSim.direccion].filter(Boolean).join(", ")
            : c.detalleDireccion?.resumenDireccion || cot.direccionDetectada || "Pin GPS verificado";
          const tieneTarifaFijaSim =
            ubiDetSim &&
            typeof ubiDetSim.tarifaEnvioUsd === "number" &&
            Number.isFinite(ubiDetSim.tarifaEnvioUsd) &&
            ubiDetSim.tarifaEnvioUsd >= 0;
          const costoEnvioSim = tieneTarifaFijaSim
            ? Math.round(ubiDetSim.tarifaEnvioUsd! * 100) / 100
            : aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
          const fraseEnvioSim = construirRespuestaEnvioClienteSinKm({
            direccionReferencial: dirRef,
            costoEnvioUsd: costoEnvioSim,
            dentroCobertura: c.dentroCobertura,
          });
          const notaAltEcon = c.alternativaEconomicaChat
            ? ` ALTERNATIVA ECONÓMICA (${c.alternativaEconomicaChat.zonaNombre}): $${c.alternativaEconomicaChat.tarifaUsd.toFixed(2)} USD — ${c.alternativaEconomicaChat.disponibilidadTexto} Ofrece brevemente ambas opciones (envío estándar $${costoEnvioSim.toFixed(2)} o tarifa económica $${c.alternativaEconomicaChat.tarifaUsd.toFixed(2)}).`
            : "";
          bloqueCotizacionGps = `\n[COTIZACIÓN OFICIAL DE ENVÍO (PROHIBIDO mencionar km al cliente): Responde exactamente: "${fraseEnvioSim}"${notaAltEcon}]`;
          contextosInyectados.push(
            c.dentroCobertura
              ? `${ubiDetSim ? `Funeraria (${ubiDetSim.nombre})` : "Envío GPS"}: $${costoEnvioSim.toFixed(2)}`
              : "Envío GPS: Fuera de cobertura"
          );
        }
      }
    } catch {
      // Continuar sin bloquear simulador
    }

    const urlCatalogoExactaSim = construirUrlCatalogoFiltradaPorConsulta({
      dominioWeb: origenTienda,
      textoCliente: texto,
      tipoVenta: clasificarTipoVentaOmnicanal({ textoAdicional: texto }),
    });
    const encabezadoUsuario = `[USUARIO ACTUAL: chat_id=sim-${sesion} | canal=${canal} | nombre_corto=${nombreCorto}]`;
    const promptCompleto =
      `${encabezadoUsuario}${bloqueAnuncio}\n${texto}\n\n` +
      `[REGLA DE ENLACES: NO incluyas URL individual por producto. Comparte EXACTAMENTE este enlace (${urlCatalogoExactaSim}) SOLO UNA VEZ en la conversación tras mostrar opciones, sin inventar ni agregar otros parámetros de filtro.]` +
      (await construirBloquePreciosTemporadaParaAria(neg)) +
      bloqueInmediata +
      bloqueCotizacionGps;

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_simular_chat_aria", {
      p_negocio: neg,
      p_sesion_id: sesion,
      p_canal: canal,
      p_prompt: promptCompleto,
      p_usar_agente_whatsapp: entrada.usarAgenteWhatsapp !== false,
      p_imagen_url: entrada.imagenUrl?.trim() || null,
    });

    if (error) {
      return {
        ok: false,
        error: error.message.includes("com_fn_omnicanal_simular_chat_aria")
          ? "Ejecuta primero la migración 20261126000008_omnicanal_simulador_aria_y_comentarios_meta.sql en Supabase."
          : error.message,
      };
    }

    if (!data?.ok) {
      return {
        ok: false,
        error: String(data?.error || "No se recibió respuesta del agente ARIA."),
      };
    }

    return {
      ok: true,
      sesionId: String(data.sesionId || sesion),
      respuesta: String(data.respuesta || ""),
      agenteNombre: String(data.agenteNombre || "Carolina · ARIA"),
      agenteOrigen: String(data.agenteOrigen || "principal"),
      runId: data.runId ? String(data.runId) : null,
      latenciaMs: Number(data.latenciaMs) || 0,
      escaloHumano: Boolean(data.escaloHumano),
      contextosInyectados,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado en el simulador de ARIA",
    };
  }
}

export async function listarComentariosMetaOmnicanalAction(
  negocio: string,
  limite = 25
): Promise<
  | { ok: true; items: import("./omnicanal").RegistroComentarioMetaOmnicanal[] }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_listar_comentarios_meta",
      {
        p_negocio: neg,
        p_limite: limite,
      }
    );

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo leer el historial de comentarios") };
    }

    return {
      ok: true,
      items: Array.isArray(data.items)
        ? (data.items as import("./omnicanal").RegistroComentarioMetaOmnicanal[])
        : [],
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error consultando historial de comentarios",
    };
  }
}

/**
 * Permite que cualquier operador desde `/panel/conversaciones` escuche/transcriba bajo demanda
 * una nota de voz en una `NOTA_INTERNA` y, si lo solicita, haga que Mía (ARIA) responda al cliente.
 */
export async function transcribirYResponderNotaVozOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  mensajeAudioId?: string | null;
  audioUrl: string;
  mimeType?: string | null;
  remitenteNombre?: string | null;
  remitenteTelefono?: string | null;
  claveHilo?: string | null;
  responderConAria?: boolean;
  origenTiendaUrl?: string | null;
}): Promise<
  | {
      ok: true;
      transcripcion: string;
      notaInterna: MensajeOmnicanal;
      mensajeAria?: MensajeOmnicanal | null;
    }
  | { ok: false; error: string; requiereClaveStt?: boolean }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const urlAudio = (entrada.audioUrl || "").trim();
    if (!urlAudio || !/^https?:\/\//i.test(urlAudio)) {
      return { ok: false, error: "Este mensaje de voz no tiene una URL de audio descargable." };
    }

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const respAudio = await fetch(urlAudio, {
      headers: { Accept: "audio/*,video/ogg,application/ogg,*/*;q=0.8" },
      signal: AbortSignal.timeout(25000),
    });
    if (!respAudio.ok) {
      return {
        ok: false,
        error: `No se pudo descargar la nota de voz (HTTP ${respAudio.status}). Es posible que el enlace temporal haya expirado.`,
      };
    }

    const mimeEfectivo = (
      respAudio.headers.get("content-type") ||
      entrada.mimeType ||
      "audio/ogg"
    )
      .split(";")[0]!
      .trim();
    const bytes = Buffer.from(await respAudio.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 8 * 1024 * 1024) {
      return { ok: false, error: "El archivo de audio está vacío o supera los 8 MB permitidos." };
    }

    const textoEnv = await transcribirAudioConEnvOpcional(bytes, mimeEfectivo, neg);
    const audioBase64 = textoEnv ? null : bytes.toString("base64");

    const { data: resStt, error: errStt } = await esquemaComercio.rpc(
      "com_fn_omnicanal_transcribir_y_guardar_nota_voz",
      {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_mensaje_audio_id:
          entrada.mensajeAudioId && /^[0-9a-f-]{36}$/i.test(entrada.mensajeAudioId)
            ? entrada.mensajeAudioId
            : null,
        p_audio_base64: audioBase64,
        p_mime_type: mimeEfectivo,
        p_transcripcion_precalculada: textoEnv,
        p_token_webhook: null,
      }
    );

    let transcripcionFinal = "";
    let notaInternaFinal: MensajeOmnicanal | null = null;

    if (!errStt && resStt?.ok) {
      transcripcionFinal = String(resStt.transcripcion || "").trim();
      notaInternaFinal = resStt.notaInterna as MensajeOmnicanal;
    } else if (errStt && esFuncionRpcPendienteMigracion(errStt.message) && textoEnv) {
      // Si la migración 20261117000005 aún no se ha corrido pero el servidor ya transcribió con env
      const resNotaFallback = await enviarMensajeAsesorOmnicanalAction({
        negocio: neg,
        conversacionId: entrada.conversacionId,
        contenido: `🎙️ Audio: «${textoEnv}»`,
        esNotaInterna: true,
      });
      if (!resNotaFallback.ok) {
        return { ok: false, error: resNotaFallback.error };
      }
      transcripcionFinal = textoEnv;
      notaInternaFinal = resNotaFallback.mensaje;
    } else {
      const msgErr = errStt
        ? esFuncionRpcPendienteMigracion(errStt.message)
          ? "Ejecuta primero la migración 20261117000005_omnicanal_audio_transcripcion_adjuntos_y_catalogo.sql en el SQL Editor de Supabase y guarda tu clave IA de voz en /panel/aria."
          : errStt.message
        : String(resStt?.error || "No se pudo transcribir la nota de voz.");
      return {
        ok: false,
        error: msgErr,
        requiereClaveStt: Boolean(resStt?.requiereClaveStt),
      };
    }

    if (!notaInternaFinal || !transcripcionFinal) {
      return { ok: false, error: "No se obtuvo transcripción válida del audio." };
    }

    await emitirBroadcastServidorOmnicanal(supabase, neg, "actividad_chat_web", {
      eventoId: notaInternaFinal.id,
      claveHilo: entrada.claveHilo || "",
      conversacionId: entrada.conversacionId,
      fase: "NOTA_INTERNA",
      contenido: notaInternaFinal.contenido,
      autorNombre: notaInternaFinal.autorNombre || "ARIA · Transcripción de Voz",
      creadoEn: notaInternaFinal.creadoEn,
    });

    let mensajeAria: MensajeOmnicanal | null = null;

    if (entrada.responderConAria) {
      const tel = String(entrada.remitenteTelefono || "");
      const nombreCorto = String(entrada.remitenteNombre || "Cliente").slice(0, 48);
      const origenTienda = (entrada.origenTiendaUrl || "https://tinkay-web.vercel.app").replace(
        /\/+$/,
        ""
      );
      const promptPanel =
        `[USUARIO ACTUAL: chat_id=${tel || entrada.conversacionId} | canal=whatsapp | nombre_corto=${nombreCorto}]\n` +
        `[NOTA DE VOZ ENVIADA POR EL CLIENTE — TRANSCRIPCIÓN]: ${transcripcionFinal}\n\n` +
        `[ENLACES DIRECTOS E-COMMERCE TINKAY: Categorías ${origenTienda}/categoria/{slug}, Entrega Inmediata ${origenTienda}/categoria/entrega-inmediata, Producto ${origenTienda}/producto/{slug}]`;

      const { data: resAriaPanel, error: errAriaPanel } = await esquemaComercio.rpc(
        "com_fn_omnicanal_responder_con_aria_panel",
        {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
          p_prompt: promptPanel,
        }
      );

      if (!errAriaPanel && resAriaPanel?.ok && resAriaPanel.mensaje) {
        mensajeAria = resAriaPanel.mensaje as MensajeOmnicanal;
        await emitirBroadcastServidorOmnicanal(supabase, neg, "actividad_chat_web", {
          eventoId: mensajeAria.id,
          claveHilo: entrada.claveHilo || "",
          conversacionId: entrada.conversacionId,
          fase: "RESPUESTA_ARIA",
          contenido: mensajeAria.contenido,
          autorNombre: mensajeAria.autorNombre || "Carolina · ARIA",
          creadoEn: mensajeAria.creadoEn,
        });
      } else if (errAriaPanel && esFuncionRpcPendienteMigracion(errAriaPanel.message)) {
        const { invocarAgentePorNegocio } = await import("@eco/agentes-ia");
        const inv = await invocarAgentePorNegocio(neg, promptPanel, {
          conversationId: `wa-${(tel || entrada.conversacionId).replace(/[^A-Za-z0-9_-]/g, "")}`,
          tiempoMaximoMs: 45000,
        });
        if (inv.response?.trim()) {
          const envioFallback = await enviarMensajeAsesorOmnicanalAction({
            negocio: neg,
            conversacionId: entrada.conversacionId,
            contenido: inv.response.trim(),
            esNotaInterna: false,
          });
          if (envioFallback.ok) {
            mensajeAria = envioFallback.mensaje;
          }
        }
      } else if (errAriaPanel || resAriaPanel?.ok === false) {
        return {
          ok: false,
          error: String(
            errAriaPanel?.message || resAriaPanel?.error || "ARIA no pudo enviar la respuesta."
          ),
        };
      }
    }

    return {
      ok: true,
      transcripcion: transcripcionFinal,
      notaInterna: notaInternaFinal,
      mensajeAria,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al procesar la nota de voz.",
    };
  }
}

export interface DatosSalaChatEquipo {
  conversacionId: string;
  sala: string;
  nombreSala: string;
  usuarioActual: {
    usuarioId: string;
    nombre: string;
    handle: string;
    rol: string;
  };
  miembros: MiembroChatEquipo[];
  mensajes: MensajeChatEquipo[];
  conversacionesWhatsapp: ConversacionWhatsappResumen[];
  migracionPendiente?: boolean;
}

export async function obtenerSalaChatEquipoAction(
  negocio: string,
  sala = "equipo-general"
): Promise<{ ok: true; datos: DatosSalaChatEquipo } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_chat_equipo_obtener_sala", {
      p_negocio: neg,
      p_sala: sala,
    });

    if (error) {
      if (esFuncionRpcPendienteMigracion(error.message) || error.message.includes("com_fn_chat_equipo_")) {
        return {
          ok: false,
          error:
            "Ejecuta la migración 20261116000005_omnicanal_visor_imagenes_y_chat_grupal_equipo.sql en el SQL Editor de Supabase para activar el Chat Grupal del Equipo.",
        };
      }
      return { ok: false, error: error.message };
    }

    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "Sin acceso al chat del equipo.") };
    }

    return {
      ok: true,
      datos: {
        conversacionId: String(data.conversacionId),
        sala: String(data.sala || sala),
        nombreSala: String(data.nombreSala || "Chat del Equipo"),
        usuarioActual: {
          usuarioId: String(data.usuarioActual?.usuarioId || ""),
          nombre: String(data.usuarioActual?.nombre || "Equipo"),
          handle: String(data.usuarioActual?.handle || "equipo"),
          rol: String(data.usuarioActual?.rol || "OPERADOR"),
        },
        miembros: Array.isArray(data.miembros) ? (data.miembros as MiembroChatEquipo[]) : [],
        mensajes: Array.isArray(data.mensajes) ? (data.mensajes as MensajeChatEquipo[]) : [],
        conversacionesWhatsapp: Array.isArray(data.conversacionesWhatsapp)
          ? (data.conversacionesWhatsapp as ConversacionWhatsappResumen[])
          : [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error cargando el chat del equipo.",
    };
  }
}

export interface PedidoCreadoDesdeChatEquipo {
  ordenId: string;
  codigo: string;
  estado: string;
  productoResumen: string;
  clasificacionPedido: string;
  faltantes: string[];
}

export async function enviarMensajeChatEquipoAction(entrada: {
  negocio: string;
  contenido: string;
  imagenUrl?: string | null;
  respuestaA?: CitaRespuestaChatEquipo | null;
  reenviadoDe?: ContextoReenvioChatEquipo | null;
  sala?: string;
}): Promise<
  | {
      ok: true;
      mensaje: MensajeChatEquipo;
      mencionadosUsuariosIds: string[];
      handlesMencionados: string[];
      pedidoCreado?: PedidoCreadoDesdeChatEquipo | null;
      avisoPedidoError?: string | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const sala = entrada.sala || "equipo-general";
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_chat_equipo_enviar_mensaje", {
      p_negocio: neg,
      p_contenido: entrada.contenido,
      p_imagen_url: entrada.imagenUrl ?? null,
      p_respuesta_a: entrada.respuestaA ?? null,
      p_reenviado_de: entrada.reenviadoDe ?? null,
      p_sala: sala,
    });

    if (error) {
      return {
        ok: false,
        error:
          error.message.includes("com_fn_chat_equipo_") || esFuncionRpcPendienteMigracion(error.message)
            ? "Ejecuta primero la migración 20261116000005_omnicanal_visor_imagenes_y_chat_grupal_equipo.sql en Supabase."
            : error.message,
      };
    }

    if (!data?.ok || !data?.mensaje) {
      return { ok: false, error: String(data?.error || "No se pudo enviar el mensaje.") };
    }

    const mensaje = data.mensaje as MensajeChatEquipo;
    const mencionadosIds: string[] = Array.isArray(data.mencionadosUsuariosIds)
      ? data.mencionadosUsuariosIds.map((u: unknown) => String(u)).filter(Boolean)
      : [];
    const handles: string[] = Array.isArray(data.handlesMencionados)
      ? data.handlesMencionados.map((h: unknown) => String(h)).filter(Boolean)
      : [];

    // 1. Emitir broadcast en tiempo real (<50ms) a toda la sala del equipo
    try {
      const canalEq = (supabase as any).channel(nombreCanalRealtimeChatEquipo(neg));
      const payloadEq: EventoBroadcastChatEquipo = {
        eventoId: mensaje.id,
        sala,
        mensaje,
        mencionadosUsuariosIds: mencionadosIds,
        handlesMencionados: handles,
      };
      await Promise.race([
        canalEq.send({
          type: "broadcast",
          event: "mensaje_equipo",
          payload: payloadEq,
        }),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
      void (supabase as any).removeChannel?.(canalEq);
    } catch {
      // El cliente también publica en el canal activo
    }

    // 2. Despachar notificación Push estilo WhatsApp + Campana a todo el equipo activo (con acceso directo al Chat Grupal)
    {
      const extracto = String(entrada.contenido || "Imagen compartida")
        .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "Imagen")
        .slice(0, 180);
      const tieneMenciones = mencionadosIds.length > 0;
      const tituloEquipo = tieneMenciones
        ? `Equipo Tinkay · ${mensaje.autorNombre} (@mención)`
        : `Equipo Tinkay · ${mensaje.autorNombre}`;
      await despacharPushYCampanaStaffOmnicanal({
        supabase,
        negocio: neg,
        excluirUsuarioId: mensaje.autorUsuarioId ?? null,
        soloVentas: false,
        titulo: tituloEquipo,
        cuerpoPlano: extracto,
        contenidoHtml: `<p><strong>${mensaje.autorNombre}:</strong> ${extracto}</p>${
          entrada.reenviadoDe?.clienteNombre
            ? `<p style="font-size:12px;color:#52525B;">Cliente: ${entrada.reenviadoDe.clienteNombre}</p>`
            : ""
        }`,
        tag: `eq-sala-${sala}`,
        claveRefBase: `msg-eq-${mensaje.id}`,
        resolverUrlPorRol: (rol) =>
          ["TALLER", "DELIVERY", "DELIVERY_EXTERNO"].includes(rol.toUpperCase())
            ? `/panel/chat-equipo?msg=${encodeURIComponent(mensaje.id)}`
            : `/panel/conversaciones?pestana=chat_equipo&msg=${encodeURIComponent(mensaje.id)}`,
      });
    }

    // 3. Si el mensaje inicia con "Nuevo Pedido:", ARIA estructura y crea el pedido en "Nuevo - Por Confirmar"
    let pedidoCreado: PedidoCreadoDesdeChatEquipo | null = null;
    let avisoPedidoError: string | null = null;
    const matchNuevoPedido = String(entrada.contenido || "")
      .trim()
      .match(/^nuevo\s+pedido\s*:\s*([\s\S]+)$/i);

    if (matchNuevoPedido && matchNuevoPedido[1]!.trim().length >= 4) {
      try {
        const { crearPedidoDesdeMensajeAriaAction } = await import(
          "./acciones-operaciones-taller"
        );
        const resPed = await crearPedidoDesdeMensajeAriaAction({
          negocio: neg,
          textoMensaje: matchNuevoPedido[1]!.trim(),
        });
        if (resPed.ok) {
          pedidoCreado = {
            ordenId: resPed.ordenId,
            codigo: resPed.codigo,
            estado: "Nuevo - Por Confirmar",
            productoResumen: resPed.datos.productoResumen,
            clasificacionPedido: resPed.datos.clasificacionPedido,
            faltantes: resPed.datos.faltantes,
          };
        } else {
          avisoPedidoError = resPed.error;
        }
      } catch (errPed) {
        avisoPedidoError =
          errPed instanceof Error ? errPed.message : "No se pudo crear el pedido desde el chat.";
      }
    }

    return {
      ok: true,
      mensaje,
      mencionadosUsuariosIds: mencionadosIds,
      handlesMencionados: handles,
      pedidoCreado,
      avisoPedidoError,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error enviando mensaje al equipo.",
    };
  }
}

export async function reenviarMensajeAClienteWhatsappAction(entrada: {
  negocio: string;
  conversacionDestinoId: string;
  texto?: string;
  imagenUrl?: string | null;
  tituloImagen?: string | null;
}): Promise<{ ok: true; avisoWhatsApp?: string | null } | { ok: false; error: string }> {
  const comentario = (entrada.texto || "").trim();
  const img = (entrada.imagenUrl || "").trim();
  const alt = (entrada.tituloImagen || "Imagen").trim().replace(/[\[\]]/g, "");

  if (!comentario && !img) {
    return { ok: false, error: "Selecciona una imagen o escribe un mensaje para reenviar." };
  }

  const cuerpoFinal = img
    ? `${comentario ? `${comentario}\n\n` : ""}![${alt}](${img})`
    : comentario;

  const res = await enviarMensajeAsesorOmnicanalAction({
    negocio: entrada.negocio,
    conversacionId: entrada.conversacionDestinoId,
    contenido: cuerpoFinal,
    esNotaInterna: false,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  return { ok: true, avisoWhatsApp: res.avisoWhatsApp };
}

// =============================================================================
// FICHA UNIFICADA DEL CLIENTE (ESTRELLAS + NOTAS + NOMBRE EDITABLE) Y PUENTE
// BIDIRECCIONAL WEB <-> WHATSAPP
// =============================================================================

interface SnapshotPuenteWebCfg {
  refWeb: string;
  claveHiloWeb?: string | null;
  productoNombre?: string | null;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlPagina?: string | null;
  visitanteNombre?: string | null;
  visitanteCorreo?: string | null;
  visitanteTelefono?: string | null;
  registradoEn: string;
}

function normalizarEstrellasFicha(valor?: number | null): number | null {
  if (valor == null) return null;
  const num = Math.round(Number(valor));
  if (!Number.isFinite(num) || num < 1 || num > 5) return null;
  return num;
}

async function vincularConversacionWhatsappConRefWebInterno(params: {
  supabase: any;
  negocio: string;
  conversacionWhatsappId: string;
  claveHiloWhatsapp: string;
  telefonoCliente: string;
  refWeb: string;
}): Promise<{ bloquePromptAria: string } | null> {
  const { crearClienteAdmin } = await import("@eco/supabase/servidor");
  const adminDb: any = crearClienteAdmin() ?? params.supabase;
  const refWeb = String(params.refWeb || "").trim().toUpperCase();
  if (!refWeb) return null;

  const ahoraIso = new Date().toISOString();

  // 1. Buscar snapshot temporal registrado al pulsar el botón WhatsApp en la Web
  let snap: SnapshotPuenteWebCfg | null = null;
  try {
    const { data: cfgRow } = await adminDb
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", params.negocio)
      .maybeSingle();
    const mapa = (cfgRow?.cfg_detalle_configuracion?.omnicanal_puentes_web ?? {}) as Record<
      string,
      SnapshotPuenteWebCfg
    >;
    if (mapa && mapa[refWeb]) {
      snap = mapa[refWeb] ?? null;
    }
  } catch {
    // Continuar con búsqueda directa en conversaciones Web
  }

  // 2. Buscar conversación Web existente vinculada al mismo `claveHiloWeb` o `refWeb`
  let convWeb: any = null;
  try {
    if (snap?.claveHiloWeb) {
      const { data } = await adminDb
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select(
          "cnv_id, cnv_clave_hilo, cnv_remitente_nombre, cnv_remitente_correo, cnv_remitente_telefono, cnv_usuario_id, cnv_cliente_id, cnv_detalle_conversacion"
        )
        .eq("cnv_negocio", params.negocio)
        .eq("cnv_canal", "web")
        .eq("cnv_clave_hilo", snap.claveHiloWeb)
        .is("cnv_eliminado_en", null)
        .maybeSingle();
      convWeb = data ?? null;
    }
    if (!convWeb) {
      const { data: candidatasWeb } = await adminDb
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select(
          "cnv_id, cnv_clave_hilo, cnv_remitente_nombre, cnv_remitente_correo, cnv_remitente_telefono, cnv_usuario_id, cnv_cliente_id, cnv_detalle_conversacion"
        )
        .eq("cnv_negocio", params.negocio)
        .eq("cnv_canal", "web")
        .is("cnv_eliminado_en", null)
        .order("cnv_ultimo_mensaje_en", { ascending: false })
        .limit(80);
      if (Array.isArray(candidatasWeb)) {
        convWeb =
          candidatasWeb.find((cw: any) => {
            const pRef = cw?.cnv_detalle_conversacion?.puente_omnicanal?.refWeb;
            const genRef = generarCodigoRefVisitanteWeb(String(cw?.cnv_clave_hilo || ""), params.negocio);
            return pRef === refWeb || genRef === refWeb;
          }) ?? null;
      }
    }
  } catch {
    // Ignorar si tabla aún no existe
  }

  // 3. Cargar conversación WhatsApp actual y fusionar puente + ficha + producto de interés
  const { data: convWa } = await adminDb
    .schema("comun_agentes")
    .from("agc_conversacion")
    .select(
      "cnv_id, cnv_remitente_nombre, cnv_remitente_correo, cnv_usuario_id, cnv_cliente_id, cnv_detalle_conversacion"
    )
    .eq("cnv_id", params.conversacionWhatsappId)
    .maybeSingle();

  if (!convWa) return null;

  const detalleWa = (convWa.cnv_detalle_conversacion ?? {}) as Record<string, any>;
  const puentePrevio = (detalleWa.puente_omnicanal ?? {}) as PuenteOmnicanalCliente;
  const yaVinculadoMismoRef = puentePrevio.refWeb === refWeb && Boolean(puentePrevio.vinculadoEn);

  const visitaProducto: RegistroVisitaWebOmnicanal | null =
    snap?.productoNombre || snap?.urlPagina
      ? {
          productoNombre: snap.productoNombre ?? null,
          productoSlug: snap.productoSlug ?? null,
          varianteNombre: snap.varianteNombre ?? null,
          pvp: snap.pvp != null ? Number(snap.pvp) : null,
          urlPagina: snap.urlPagina ?? null,
          vistoEn: snap.registradoEn || ahoraIso,
        }
      : (convWeb?.cnv_detalle_conversacion?.puente_omnicanal?.ultimoProductoVistoWeb ?? null);

  const historialPrevio = Array.isArray(puentePrevio.historialVisitasWeb)
    ? puentePrevio.historialVisitasWeb
    : [];
  const nuevoHistorial = visitaProducto
    ? [
        visitaProducto,
        ...historialPrevio.filter(
          (h) =>
            !(
              h.productoSlug &&
              visitaProducto.productoSlug &&
              h.productoSlug === visitaProducto.productoSlug
            )
        ),
      ].slice(0, 15)
    : historialPrevio;

  const nuevoPuenteWa: PuenteOmnicanalCliente = {
    ...puentePrevio,
    refWeb,
    wref: generarCodigoRefWhatsapp(params.conversacionWhatsappId),
    claveHiloWebVinculado: convWeb?.cnv_clave_hilo ?? snap?.claveHiloWeb ?? puentePrevio.claveHiloWebVinculado ?? null,
    conversacionWebVinculadaId: convWeb?.cnv_id ? String(convWeb.cnv_id) : (puentePrevio.conversacionWebVinculadaId ?? null),
    origenInicial: puentePrevio.origenInicial || "WEB_A_WHATSAPP",
    ultimoProductoVistoWeb: visitaProducto ?? puentePrevio.ultimoProductoVistoWeb ?? null,
    historialVisitasWeb: nuevoHistorial,
    vinculadoEn: puentePrevio.vinculadoEn || ahoraIso,
  };

  const fichaWeb = (convWeb?.cnv_detalle_conversacion?.ficha_cliente ?? null) as FichaClienteOmnicanal | null;
  const fichaWaPrevia = (detalleWa.ficha_cliente ?? null) as FichaClienteOmnicanal | null;
  const fichaCombinada = fichaWaPrevia ?? fichaWeb ?? undefined;

  const datosVentaPrev = (detalleWa.datos_venta ?? {}) as DatosVentaConversacion;
  const datosVentaActualizados: DatosVentaConversacion = {
    ...datosVentaPrev,
    ...(visitaProducto?.productoNombre && !datosVentaPrev.producto
      ? {
          producto: visitaProducto.varianteNombre
            ? `${visitaProducto.productoNombre} (${visitaProducto.varianteNombre})`
            : visitaProducto.productoNombre,
        }
      : {}),
    ...(visitaProducto?.pvp != null && !datosVentaPrev.precioProducto
      ? { precioProducto: Number(visitaProducto.pvp) }
      : {}),
  };

  const nombreWaActual = String(convWa.cnv_remitente_nombre || "");
  const nombreVisitanteCandidato =
    fichaCombinada?.nombrePersonalizado ||
    (convWeb?.cnv_remitente_nombre && !/^Visitante Web/i.test(String(convWeb.cnv_remitente_nombre))
      ? String(convWeb.cnv_remitente_nombre)
      : null) ||
    snap?.visitanteNombre ||
    null;

  const patchWa: Record<string, any> = {
    cnv_detalle_conversacion: {
      ...detalleWa,
      puente_omnicanal: nuevoPuenteWa,
      datos_venta: datosVentaActualizados,
      ...(fichaCombinada ? { ficha_cliente: fichaCombinada } : {}),
    },
    cnv_actualizado_en: ahoraIso,
  };

  if (nombreVisitanteCandidato && /^WhatsApp \+/i.test(nombreWaActual)) {
    patchWa.cnv_remitente_nombre = nombreVisitanteCandidato;
  }
  if (!convWa.cnv_remitente_correo && (convWeb?.cnv_remitente_correo || snap?.visitanteCorreo)) {
    patchWa.cnv_remitente_correo = convWeb?.cnv_remitente_correo || snap?.visitanteCorreo;
  }
  if (!convWa.cnv_usuario_id && convWeb?.cnv_usuario_id) {
    patchWa.cnv_usuario_id = convWeb.cnv_usuario_id;
  }
  if (!convWa.cnv_cliente_id && convWeb?.cnv_cliente_id) {
    patchWa.cnv_cliente_id = convWeb.cnv_cliente_id;
  }

  await adminDb
    .schema("comun_agentes")
    .from("agc_conversacion")
    .update(patchWa)
    .eq("cnv_id", params.conversacionWhatsappId);

  // 4. Vincular de vuelta en la conversación Web (si existe)
  if (convWeb?.cnv_id) {
    const detWeb = (convWeb.cnv_detalle_conversacion ?? {}) as Record<string, any>;
    const puenteWebPrev = (detWeb.puente_omnicanal ?? {}) as PuenteOmnicanalCliente;
    const patchWeb: Record<string, any> = {
      cnv_detalle_conversacion: {
        ...detWeb,
        puente_omnicanal: {
          ...puenteWebPrev,
          refWeb,
          wref: generarCodigoRefWhatsapp(params.conversacionWhatsappId),
          conversacionWhatsappVinculadaId: params.conversacionWhatsappId,
          origenInicial: puenteWebPrev.origenInicial || "WEB_A_WHATSAPP",
          vinculadoEn: puenteWebPrev.vinculadoEn || ahoraIso,
        },
      },
      cnv_actualizado_en: ahoraIso,
    };
    if (!convWeb.cnv_remitente_telefono && params.telefonoCliente) {
      patchWeb.cnv_remitente_telefono = params.telefonoCliente;
    }
    await adminDb
      .schema("comun_agentes")
      .from("agc_conversacion")
      .update(patchWeb)
      .eq("cnv_id", convWeb.cnv_id);
  }

  // 5. Registrar nota interna de trazabilidad (solo la primera vez que se enlaza este refWeb)
  if (!yaVinculadoMismoRef) {
    const descProd = visitaProducto?.productoNombre
      ? ` · Viendo en tienda: ${visitaProducto.productoNombre}${
          visitaProducto.varianteNombre ? ` (${visitaProducto.varianteNombre})` : ""
        }${visitaProducto.pvp != null ? ` — $${Number(visitaProducto.pvp).toFixed(2)}` : ""}`
      : "";
    const notaPuente = `🔗 Cliente vinculado desde la Tienda Web (${refWeb})${descProd}`;

    try {
      await adminDb
        .schema("comun_agentes")
        .from("agc_mensaje")
        .insert({
          msg_conversacion_id: params.conversacionWhatsappId,
          msg_negocio: params.negocio,
          msg_origen: "SISTEMA",
          msg_autor_nombre: "Puente Web ↔ WhatsApp",
          msg_contenido: notaPuente,
          msg_es_nota_interna: true,
          msg_detalle_mensaje: {
            tipo: "puente_web_whatsapp",
            refWeb,
            producto: visitaProducto,
          },
        });
    } catch {
      // Ignorar si esquema varía
    }

    await emitirBroadcastServidorOmnicanal(params.supabase, params.negocio, "actividad_chat_web", {
      eventoId: `puente-web-${refWeb}-${Date.now()}`,
      claveHilo: params.claveHiloWhatsapp,
      conversacionId: params.conversacionWhatsappId,
      canal: "whatsapp",
      fase: "NOTA_INTERNA",
      contenido: notaPuente,
      autorNombre: "Puente Web ↔ WhatsApp",
      remitenteNombre: patchWa.cnv_remitente_nombre || convWa.cnv_remitente_nombre || "Cliente WhatsApp",
      remitenteTelefono: params.telefonoCliente || null,
      estadoAtencion: "BOT_ACTIVO",
      creadoEn: ahoraIso,
    });
  }

  const resumenProductoAria = visitaProducto?.productoNombre
    ? `Estaba revisando en la web el arreglo "${visitaProducto.productoNombre}"${
        visitaProducto.varianteNombre ? ` (variante: ${visitaProducto.varianteNombre})` : ""
      }${visitaProducto.pvp != null ? ` con precio $${Number(visitaProducto.pvp).toFixed(2)} USD` : ""}${
        visitaProducto.urlPagina ? ` (${visitaProducto.urlPagina})` : ""
      }.`
    : "Viene directamente desde nuestra tienda web oficial.";

  return {
    bloquePromptAria: `\n[CONTEXTO OMNICANAL WEB → WHATSAPP (${refWeb}): ${resumenProductoAria} Atiéndelo con continuidad inmediata sin pedirle repetir qué arreglo vio.]`,
  };
}

export interface EntradaGuardarFichaClienteOmnicanal {
  negocio: string;
  conversacionId?: string | null;
  clienteId?: string | null;
  usuarioId?: string | null;
  nombre: string;
  nombreConfirmado?: boolean | null;
  nombreSaludo?: string | null;
  telefono?: string | null;
  correo?: string | null;
  calificacionEstrellas?: number | null;
  notasCliente?: string | null;
  clasificacionContacto?: ClasificacionContactoFicha | null;
  prioridadDelivery?: number | null;
  tieneCredito?: boolean | null;
  etiquetaCredito?: string | null;
}

export interface RespuestaGuardarFichaClienteOmnicanal {
  fichaCliente: FichaClienteOmnicanal;
  remitenteNombre: string;
  remitenteTelefono: string | null;
  remitenteCorreo: string | null;
  clasificacionContacto: ClasificacionContactoFicha | null;
  prioridadDelivery: number | null;
  tieneCredito?: boolean;
  etiquetaCredito?: string | null;
  clienteId?: string | null;
  conversacionesActualizadasIds: string[];
}

/**
 * Guarda la Ficha Unificada del Cliente (nombre editable para registro interno,
 * WhatsApp/teléfono, correo, calificación de 1 a 5 estrellas y notas operativas)
 * y la sincroniza automáticamente en todos los canales asociados al mismo cliente.
 */
export async function guardarFichaClienteOmnicanalAction(
  entrada: EntradaGuardarFichaClienteOmnicanal
): Promise<
  | ({ ok: true } & RespuestaGuardarFichaClienteOmnicanal)
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const nombreLimpio = String(entrada.nombre || "").trim().slice(0, 140);
    if (!nombreLimpio) {
      return { ok: false, error: "Ingresa un nombre válido para el registro del cliente." };
    }

    const telefonoLimpio =
      formatearTelefonoEstandarOmnicanal(String(entrada.telefono || "").trim().slice(0, 40)) || null;
    const correoLimpio = String(entrada.correo || "").trim().toLowerCase().slice(0, 160) || null;
    const estrellas = normalizarEstrellasFicha(entrada.calificacionEstrellas);
    const notasLimpias = String(entrada.notasCliente || "").trim().slice(0, 2000) || null;
    const clasifRaw = String(entrada.clasificacionContacto || "")
      .trim()
      .toUpperCase();
    const clasificacionLimpia: ClasificacionContactoFicha | null =
      clasifRaw === "CLIENTE" ||
      clasifRaw === "PROVEEDOR" ||
      clasifRaw === "PERSONAL" ||
      clasifRaw === "DELIVERY_AUTO" ||
      clasifRaw === "DELIVERY_MOTO"
        ? (clasifRaw as ClasificacionContactoFicha)
        : null;
    const esDelivery =
      clasificacionLimpia === "DELIVERY_AUTO" || clasificacionLimpia === "DELIVERY_MOTO";
    const prioridadNum = Number(entrada.prioridadDelivery);
    const prioridadLimpia: number | null =
      esDelivery && Number.isFinite(prioridadNum) && prioridadNum >= 1
        ? Math.min(99, Math.round(prioridadNum))
        : esDelivery
          ? 1
          : null;

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
    }

    const adminDb: any = crearClienteAdmin() ?? supabase;
    const codigosNeg = variantesCodigoNegocio(neg);

    // Verificar pertenencia al equipo del negocio (Ventas / Operador / Admin / Superadmin)
    const [resUsu, resMem] = await Promise.all([
      adminDb
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma")
        .eq("usu_id", user.id)
        .maybeSingle(),
      adminDb
        .schema("comun_seguridad")
        .from("seg_membresia")
        .select("mem_rol, seg_membresia_perfil(seg_perfil(per_clave))")
        .eq("mem_usuario_id", user.id)
        .eq("mem_estado", "ACTIVO")
        .in("mem_negocio", codigosNeg),
    ]);

    const uActor = resUsu?.data;
    const actorNombre =
      [uActor?.usu_nombres, uActor?.usu_apellidos].filter(Boolean).join(" ").trim() ||
      uActor?.usu_correo ||
      user.email ||
      "Equipo";

    const esSuper =
      Boolean(uActor?.usu_superadmin_plataforma) ||
      (neg === "tinkay" &&
        String(uActor?.usu_correo || user.email || "")
          .trim()
          .toLowerCase() === "tinkay.uio@gmail.com");

    const rolesPermitidos = new Set([
      "SUPERADMIN",
      "ADMINISTRADOR",
      "ADMIN",
      "VENTAS",
      "VENDEDOR",
      "ASESOR",
      "OPERADOR",
    ]);
    const mems = Array.isArray(resMem?.data) ? resMem.data : [];
    const tieneRolStaff =
      esSuper ||
      mems.some((m: any) => {
        const rolDirecto = String(m?.mem_rol || "").toUpperCase();
        if (rolesPermitidos.has(rolDirecto)) return true;
        const perfiles = Array.isArray(m?.seg_membresia_perfil) ? m.seg_membresia_perfil : [];
        return perfiles.some((mp: any) =>
          rolesPermitidos.has(String(mp?.seg_perfil?.per_clave || "").toUpperCase())
        );
      });

    if (!tieneRolStaff) {
      return { ok: false, error: "Acceso restringido al equipo comercial y administrativo." };
    }

    const rolesAdminCredito = new Set(["SUPERADMIN", "ADMINISTRADOR", "ADMIN"]);
    const esAdminCredito =
      esSuper ||
      mems.some((m: any) => {
        const rolDirecto = String(m?.mem_rol || "").toUpperCase();
        if (rolesAdminCredito.has(rolDirecto)) return true;
        const perfiles = Array.isArray(m?.seg_membresia_perfil) ? m.seg_membresia_perfil : [];
        return perfiles.some((mp: any) =>
          rolesAdminCredito.has(String(mp?.seg_perfil?.per_clave || "").toUpperCase())
        );
      });

    const solicitaCambioCredito =
      entrada.tieneCredito !== undefined && entrada.tieneCredito !== null;
    if (solicitaCambioCredito && !esAdminCredito) {
      return {
        ok: false,
        error: "Solo Administradores o SuperAdmins pueden habilitar o revocar crédito a clientes.",
      };
    }

    const tieneCreditoSolicitado = solicitaCambioCredito ? Boolean(entrada.tieneCredito) : undefined;
    const etiquetaCreditoSolicitada =
      tieneCreditoSolicitado === true
        ? String(entrada.etiquetaCredito || "VIP").trim().slice(0, 40) || "VIP"
        : tieneCreditoSolicitado === false
          ? null
          : undefined;

    const ahoraIso = new Date().toISOString();
    const nombreConfirmadoSolicitado =
      entrada.nombreConfirmado !== undefined && entrada.nombreConfirmado !== null
        ? Boolean(entrada.nombreConfirmado)
        : undefined;
    const nombreSaludoLimpio =
      entrada.nombreSaludo !== undefined
        ? String(entrada.nombreSaludo || "").trim().slice(0, 60) || null
        : undefined;
    const fichaCliente: FichaClienteOmnicanal = {
      nombrePersonalizado: nombreLimpio,
      ...(nombreConfirmadoSolicitado !== undefined
        ? { nombreConfirmado: nombreConfirmadoSolicitado }
        : {}),
      ...(nombreSaludoLimpio !== undefined ? { nombreSaludo: nombreSaludoLimpio } : {}),
      calificacionEstrellas: estrellas,
      notasCliente: notasLimpias,
      clasificacionContacto: clasificacionLimpia,
      prioridadDelivery: prioridadLimpia,
      ...(tieneCreditoSolicitado !== undefined
        ? {
            tieneCredito: tieneCreditoSolicitado,
            etiquetaCredito: etiquetaCreditoSolicitada ?? null,
          }
        : {}),
      actualizadoEn: ahoraIso,
      actualizadoPorNombre: actorNombre,
    };

    const convId = String(entrada.conversacionId || "").trim();
    const esUuidConv = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(convId);

    // Helper para sincronizar campos extendidos de ficha_cliente (nombreConfirmado, nombreSaludo,
    // clasificación CLIENTE / PROVEEDOR / PERSONAL / DELIVERY y prioridad) en `agc_conversacion`
    // y en `agc_contacto_directorio`, ya que la RPC base no recibe todos estos campos.
    const sincronizarClasificacionContacto = async (idsConvs: string[], telRef: string | null) => {
      const hayCamposExtendidos =
        Boolean(clasificacionLimpia) ||
        nombreConfirmadoSolicitado !== undefined ||
        nombreSaludoLimpio !== undefined;
      if (!hayCamposExtendidos) return;
      try {
        const uuidsValidos = idsConvs.filter((x) =>
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
        );
        if (uuidsValidos.length > 0) {
          const { data: filasCnv } = await adminDb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_id, cnv_detalle_conversacion")
            .in("cnv_id", uuidsValidos);
          for (const f of Array.isArray(filasCnv) ? filasCnv : []) {
            const detPrev = (f.cnv_detalle_conversacion ?? {}) as Record<string, any>;
            const fichaPrev = (detPrev.ficha_cliente ?? {}) as Record<string, any>;
            await adminDb
              .schema("comun_agentes")
              .from("agc_conversacion")
              .update({
                cnv_detalle_conversacion: {
                  ...detPrev,
                  ficha_cliente: {
                    ...fichaPrev,
                    nombrePersonalizado: nombreLimpio,
                    ...(nombreConfirmadoSolicitado !== undefined
                      ? { nombreConfirmado: nombreConfirmadoSolicitado }
                      : {}),
                    ...(nombreSaludoLimpio !== undefined
                      ? { nombreSaludo: nombreSaludoLimpio }
                      : {}),
                    ...(clasificacionLimpia
                      ? {
                          clasificacionContacto: clasificacionLimpia,
                          prioridadDelivery: prioridadLimpia,
                        }
                      : {}),
                  },
                },
                cnv_actualizado_en: ahoraIso,
              })
              .eq("cnv_id", f.cnv_id);
          }
        }
      } catch {
        // Ignorar si falla actualización complementaria en agc_conversacion
      }

      if (!clasificacionLimpia) return;

      try {
        const telDigitos = normalizarTelefonoOmnicanal(telRef);
        const ult9 = telDigitos.length >= 9 ? telDigitos.slice(-9) : "";
        if (ult9) {
          const { data: filasDir } = await adminDb
            .schema("comun_agentes")
            .from("agc_contacto_directorio")
            .select("cdo_id")
            .eq("cdo_negocio", neg)
            .eq("cdo_telefono_ultimos9", ult9)
            .is("cdo_eliminado_en", null)
            .limit(5);
          const idsDir = (Array.isArray(filasDir) ? filasDir : [])
            .map((r: any) => String(r.cdo_id || ""))
            .filter(Boolean);
          if (idsDir.length > 0) {
            const clasifDir =
              clasificacionLimpia === "DELIVERY_AUTO" || clasificacionLimpia === "DELIVERY_MOTO"
                ? "PROVEEDOR"
                : clasificacionLimpia;
            const esCliente = clasifDir === "CLIENTE";
            const visibilidadDir = esCliente ? "EQUIPO_VENTAS" : "IGNORAR_TOTAL";
            const politicaIaDir = esCliente ? "SEGUN_LINEA" : "SIEMPRE_MANUAL";

            await adminDb
              .schema("comun_agentes")
              .from("agc_contacto_directorio")
              .update({
                cdo_clasificacion: clasifDir,
                cdo_visibilidad: visibilidadDir,
                cdo_politica_ia: politicaIaDir,
                cdo_nombre_consolidado: nombreLimpio,
                cdo_actualizado_en: ahoraIso,
              })
              .in("cdo_id", idsDir);

            // Sincronizar también las fuentes por línea (`agc_contacto_fuente`) que el webhook evalúa primero
            await adminDb
              .schema("comun_agentes")
              .from("agc_contacto_fuente")
              .update({
                cfu_clasificacion_origen: clasifDir,
                cfu_politica_personal: visibilidadDir,
                cfu_actualizado_en: ahoraIso,
              })
              .in("cfu_contacto_id", idsDir)
              .is("cfu_eliminado_en", null);
          }
        }
      } catch {
        // Ignorar si la tabla o fila del directorio no existe aún
      }
    };

    const sincronizarCreditoClienteOmnicanal = async (paramsCred: {
      idsConvs: string[];
      telRef: string | null;
      correoRef: string | null;
      clienteIdRef?: string | null;
      usuarioIdRef?: string | null;
    }): Promise<{
      clienteId: string | null;
      tieneCredito: boolean;
      etiquetaCredito: string | null;
    }> => {
      let cliRow: any = null;
      try {
        const cliCand = String(paramsCred.clienteIdRef || "").trim();
        const usrCand = String(paramsCred.usuarioIdRef || "").trim();
        const mailCand = String(paramsCred.correoRef || "").trim().toLowerCase();
        const telCand = normalizarTelefonoOmnicanal(paramsCred.telRef);

        if (cliCand && /^[0-9a-f-]{36}$/i.test(cliCand)) {
          const { data } = await adminDb
            .schema("comun_comercio")
            .from("com_cliente")
            .select("cli_id, cli_telefono, cli_correo, cli_tiene_credito, cli_etiqueta_credito, cli_detalle_cliente")
            .eq("cli_id", cliCand)
            .maybeSingle();
          cliRow = data ?? null;
        }
        if (!cliRow && usrCand && /^[0-9a-f-]{36}$/i.test(usrCand)) {
          const { data } = await adminDb
            .schema("comun_comercio")
            .from("com_cliente")
            .select("cli_id, cli_telefono, cli_correo, cli_tiene_credito, cli_etiqueta_credito, cli_detalle_cliente")
            .eq("cli_negocio", neg)
            .eq("cli_usuario_id", usrCand)
            .is("cli_eliminado_en", null)
            .order("cli_tiene_credito", { ascending: false })
            .limit(1)
            .maybeSingle();
          cliRow = data ?? null;
        }
        if (!cliRow && mailCand) {
          const { data } = await adminDb
            .schema("comun_comercio")
            .from("com_cliente")
            .select("cli_id, cli_telefono, cli_correo, cli_tiene_credito, cli_etiqueta_credito, cli_detalle_cliente")
            .eq("cli_negocio", neg)
            .ilike("cli_correo", mailCand)
            .is("cli_eliminado_en", null)
            .order("cli_tiene_credito", { ascending: false })
            .limit(1)
            .maybeSingle();
          cliRow = data ?? null;
        }
        if (!cliRow && telCand.length >= 8) {
          const ult9 = telCand.slice(-9);
          const { data: filasTel } = await adminDb
            .schema("comun_comercio")
            .from("com_cliente")
            .select("cli_id, cli_telefono, cli_correo, cli_tiene_credito, cli_etiqueta_credito, cli_detalle_cliente")
            .eq("cli_negocio", neg)
            .is("cli_eliminado_en", null)
            .not("cli_telefono", "is", null)
            .limit(400);
          cliRow =
            (Array.isArray(filasTel) ? filasTel : []).find(
              (r: any) => normalizarTelefonoOmnicanal(r?.cli_telefono).slice(-9) === ult9
            ) ?? null;
        }

        if (!cliRow && tieneCreditoSolicitado === true) {
          const { data: nuevoCli } = await adminDb
            .schema("comun_comercio")
            .from("com_cliente")
            .insert({
              cli_negocio: neg,
              cli_usuario_id: usrCand && /^[0-9a-f-]{36}$/i.test(usrCand) ? usrCand : null,
              cli_tipo_registro:
                usrCand && /^[0-9a-f-]{36}$/i.test(usrCand)
                  ? "USUARIO_REGISTRADO"
                  : "USUARIO_NO_AUTORIZADO",
              cli_nombre: nombreLimpio,
              cli_telefono: paramsCred.telRef || telefonoLimpio,
              cli_correo: mailCand || null,
              cli_tiene_credito: true,
              cli_etiqueta_credito: etiquetaCreditoSolicitada ?? "VIP",
              cli_detalle_cliente: { ficha_cliente: fichaCliente },
            })
            .select("cli_id, cli_tiene_credito, cli_etiqueta_credito")
            .single();
          cliRow = nuevoCli ?? null;
        } else if (cliRow?.cli_id && tieneCreditoSolicitado !== undefined) {
          const detCliPrev = (cliRow.cli_detalle_cliente ?? {}) as Record<string, any>;
          const { data: updCli } = await adminDb
            .schema("comun_comercio")
            .from("com_cliente")
            .update({
              cli_nombre: nombreLimpio,
              ...(paramsCred.telRef ? { cli_telefono: paramsCred.telRef } : {}),
              ...(mailCand ? { cli_correo: mailCand } : {}),
              cli_tiene_credito: tieneCreditoSolicitado,
              cli_etiqueta_credito: etiquetaCreditoSolicitada ?? null,
              cli_detalle_cliente: {
                ...detCliPrev,
                ficha_cliente: {
                  ...(detCliPrev.ficha_cliente ?? {}),
                  ...fichaCliente,
                  tieneCredito: tieneCreditoSolicitado,
                  etiquetaCredito: etiquetaCreditoSolicitada ?? null,
                },
              },
              cli_actualizado_en: ahoraIso,
            })
            .eq("cli_id", cliRow.cli_id)
            .select("cli_id, cli_tiene_credito, cli_etiqueta_credito")
            .single();
          if (updCli) cliRow = updCli;
        }

        const uuidsConvs = paramsCred.idsConvs.filter((x) =>
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
        );
        const credFinal =
          tieneCreditoSolicitado !== undefined
            ? tieneCreditoSolicitado
            : Boolean(cliRow?.cli_tiene_credito);
        const etiqFinal =
          tieneCreditoSolicitado !== undefined
            ? (etiquetaCreditoSolicitada ?? null)
            : (cliRow?.cli_etiqueta_credito ?? null);

        if (uuidsConvs.length > 0 && (tieneCreditoSolicitado !== undefined || cliRow?.cli_id)) {
          const { data: filasCnv } = await adminDb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_id, cnv_cliente_id, cnv_detalle_conversacion")
            .in("cnv_id", uuidsConvs);
          for (const f of Array.isArray(filasCnv) ? filasCnv : []) {
            const detPrev = (f.cnv_detalle_conversacion ?? {}) as Record<string, any>;
            const fichaPrev = (detPrev.ficha_cliente ?? {}) as Record<string, any>;
            await adminDb
              .schema("comun_agentes")
              .from("agc_conversacion")
              .update({
                ...(!f.cnv_cliente_id && cliRow?.cli_id ? { cnv_cliente_id: cliRow.cli_id } : {}),
                ...(tieneCreditoSolicitado !== undefined
                  ? {
                      cnv_detalle_conversacion: {
                        ...detPrev,
                        ficha_cliente: {
                          ...fichaPrev,
                          tieneCredito: credFinal,
                          etiquetaCredito: etiqFinal,
                        },
                      },
                    }
                  : {}),
                cnv_actualizado_en: ahoraIso,
              })
              .eq("cnv_id", f.cnv_id);
          }
        }

        return {
          clienteId: cliRow?.cli_id ? String(cliRow.cli_id) : (cliCand || null),
          tieneCredito: credFinal,
          etiquetaCredito: etiqFinal,
        };
      } catch {
        return {
          clienteId: paramsCred.clienteIdRef || null,
          tieneCredito: Boolean(tieneCreditoSolicitado),
          etiquetaCredito: etiquetaCreditoSolicitada ?? null,
        };
      }
    };

    // 1. Intentar primero RPC transaccional en BD (si la migración 20261122000003 ya está aplicada)
    if (esUuidConv) {
      try {
        const esquemaComercio = supabase.schema("comun_comercio") as any;
        const { data: rpcData, error: rpcErr } = await esquemaComercio.rpc(
          "com_fn_omnicanal_guardar_ficha_cliente",
          {
            p_negocio: neg,
            p_conversacion_id: convId,
            p_nombre: nombreLimpio,
            p_telefono: telefonoLimpio,
            p_correo: correoLimpio,
            p_calificacion_estrellas: estrellas,
            p_notas_cliente: notasLimpias,
          }
        );
        if (!rpcErr && rpcData?.ok) {
          const idsRpc = Array.isArray(rpcData.conversacionesActualizadasIds)
            ? rpcData.conversacionesActualizadasIds.map((x: unknown) => String(x))
            : [convId];
          const telFinalRpc =
            rpcData.remitenteTelefono !== undefined ? rpcData.remitenteTelefono : telefonoLimpio;
          const correoFinalRpc =
            rpcData.remitenteCorreo !== undefined ? rpcData.remitenteCorreo : correoLimpio;
          await sincronizarClasificacionContacto(idsRpc, telFinalRpc);
          const syncCredRpc = await sincronizarCreditoClienteOmnicanal({
            idsConvs: idsRpc,
            telRef: telFinalRpc,
            correoRef: correoFinalRpc,
            clienteIdRef: entrada.clienteId ?? null,
            usuarioIdRef: entrada.usuarioId ?? null,
          });
          const fichaRpc: FichaClienteOmnicanal = {
            ...((rpcData.fichaCliente as FichaClienteOmnicanal) ?? fichaCliente),
            nombrePersonalizado: nombreLimpio,
            ...(nombreConfirmadoSolicitado !== undefined
              ? { nombreConfirmado: nombreConfirmadoSolicitado }
              : {}),
            ...(nombreSaludoLimpio !== undefined ? { nombreSaludo: nombreSaludoLimpio } : {}),
            clasificacionContacto: clasificacionLimpia,
            prioridadDelivery: prioridadLimpia,
            tieneCredito: syncCredRpc.tieneCredito,
            etiquetaCredito: syncCredRpc.etiquetaCredito,
          };
          return {
            ok: true,
            fichaCliente: fichaRpc,
            remitenteNombre: String(rpcData.remitenteNombre || nombreLimpio),
            remitenteTelefono: telFinalRpc,
            remitenteCorreo: correoFinalRpc,
            clasificacionContacto: clasificacionLimpia,
            prioridadDelivery: prioridadLimpia,
            tieneCredito: syncCredRpc.tieneCredito,
            etiquetaCredito: syncCredRpc.etiquetaCredito,
            clienteId: syncCredRpc.clienteId,
            conversacionesActualizadasIds: idsRpc,
          };
        }
      } catch {
        // Continuar con sincronización directa resiliente
      }
    }

    // 2. Sincronización directa resiliente en `comun_agentes.agc_conversacion` + `com_cliente` + respaldo híbrido
    const conversacionesActualizadasIds = new Set<string>();
    let telSemilla = normalizarTelefonoOmnicanal(telefonoLimpio);
    let correoSemilla = correoLimpio || "";
    let usuarioSemilla = String(entrada.usuarioId || "").trim();
    let clienteSemilla = String(entrada.clienteId || "").trim();
    let refWebSemilla = "";

    try {
      const { data: todasConvs } = await adminDb
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select(
          "cnv_id, cnv_canal, cnv_remitente_nombre, cnv_remitente_telefono, cnv_remitente_correo, cnv_usuario_id, cnv_cliente_id, cnv_detalle_conversacion"
        )
        .eq("cnv_negocio", neg)
        .neq("cnv_canal", "interno")
        .is("cnv_eliminado_en", null)
        .limit(300);

      const listaConvs: any[] = Array.isArray(todasConvs) ? todasConvs : [];
      const convObjetivo = esUuidConv
        ? listaConvs.find((c) => String(c.cnv_id) === convId)
        : null;

      if (convObjetivo) {
        if (!telSemilla) {
          telSemilla = normalizarTelefonoOmnicanal(convObjetivo.cnv_remitente_telefono);
        }
        if (!correoSemilla && convObjetivo.cnv_remitente_correo) {
          correoSemilla = String(convObjetivo.cnv_remitente_correo).trim().toLowerCase();
        }
        if (!usuarioSemilla && convObjetivo.cnv_usuario_id) {
          usuarioSemilla = String(convObjetivo.cnv_usuario_id);
        }
        if (!clienteSemilla && convObjetivo.cnv_cliente_id) {
          clienteSemilla = String(convObjetivo.cnv_cliente_id);
        }
        const refDeObj = convObjetivo?.cnv_detalle_conversacion?.puente_omnicanal?.refWeb;
        if (refDeObj) refWebSemilla = String(refDeObj);
      }

      const convsHermanas = listaConvs.filter((c) => {
        const idActual = String(c.cnv_id);
        if (esUuidConv && idActual === convId) return true;
        const telC = normalizarTelefonoOmnicanal(c.cnv_remitente_telefono);
        if (telSemilla && telSemilla.length >= 8 && telC === telSemilla) return true;
        const mailC = String(c.cnv_remitente_correo || "").trim().toLowerCase();
        if (correoSemilla && mailC && mailC === correoSemilla) return true;
        if (usuarioSemilla && c.cnv_usuario_id && String(c.cnv_usuario_id) === usuarioSemilla) {
          return true;
        }
        if (clienteSemilla && c.cnv_cliente_id && String(c.cnv_cliente_id) === clienteSemilla) {
          return true;
        }
        const refC = c?.cnv_detalle_conversacion?.puente_omnicanal?.refWeb;
        if (refWebSemilla && refC && String(refC) === refWebSemilla) return true;
        return false;
      });

      for (const fila of convsHermanas) {
        const esPrincipal = esUuidConv && String(fila.cnv_id) === convId;
        const detPrev = (fila.cnv_detalle_conversacion ?? {}) as Record<string, any>;
        const datosVentaPrev = (detPrev.datos_venta ?? {}) as Record<string, any>;
        const patchFila: Record<string, any> = {
          cnv_remitente_nombre: nombreLimpio,
          cnv_detalle_conversacion: {
            ...detPrev,
            ficha_cliente: fichaCliente,
            datos_venta: {
              ...datosVentaPrev,
              nombreCliente: nombreLimpio,
            },
          },
          cnv_actualizado_en: ahoraIso,
        };

        if (esPrincipal) {
          patchFila.cnv_remitente_telefono = telefonoLimpio;
          patchFila.cnv_remitente_correo = correoLimpio;
        } else {
          if (!fila.cnv_remitente_telefono && telefonoLimpio) {
            patchFila.cnv_remitente_telefono = telefonoLimpio;
          }
          if (!fila.cnv_remitente_correo && correoLimpio) {
            patchFila.cnv_remitente_correo = correoLimpio;
          }
        }

        const { error: errUpd } = await adminDb
          .schema("comun_agentes")
          .from("agc_conversacion")
          .update(patchFila)
          .eq("cnv_id", fila.cnv_id);

        if (!errUpd) {
          conversacionesActualizadasIds.add(String(fila.cnv_id));
        }
      }
    } catch {
      // Continuar con actualización en com_cliente y respaldo híbrido
    }

    // 3. Sincronizar también en `comun_comercio.com_cliente` si existe ficha comercial
    try {
      let cliObjetivo: any = null;
      if (clienteSemilla && /^[0-9a-f-]{36}$/i.test(clienteSemilla)) {
        const { data } = await adminDb
          .schema("comun_comercio")
          .from("com_cliente")
          .select("cli_id, cli_telefono, cli_correo, cli_detalle_cliente")
          .eq("cli_id", clienteSemilla)
          .maybeSingle();
        cliObjetivo = data ?? null;
      } else if (usuarioSemilla && /^[0-9a-f-]{36}$/i.test(usuarioSemilla)) {
        const { data } = await adminDb
          .schema("comun_comercio")
          .from("com_cliente")
          .select("cli_id, cli_telefono, cli_correo, cli_detalle_cliente")
          .eq("cli_negocio", neg)
          .eq("cli_usuario_id", usuarioSemilla)
          .is("cli_eliminado_en", null)
          .maybeSingle();
        cliObjetivo = data ?? null;
      } else if (correoSemilla) {
        const { data } = await adminDb
          .schema("comun_comercio")
          .from("com_cliente")
          .select("cli_id, cli_telefono, cli_correo, cli_detalle_cliente")
          .eq("cli_negocio", neg)
          .ilike("cli_correo", correoSemilla)
          .is("cli_eliminado_en", null)
          .maybeSingle();
        cliObjetivo = data ?? null;
      }

      if (cliObjetivo?.cli_id) {
        const detCli = (cliObjetivo.cli_detalle_cliente ?? {}) as Record<string, any>;
        await adminDb
          .schema("comun_comercio")
          .from("com_cliente")
          .update({
            cli_nombre: nombreLimpio,
            ...(telefonoLimpio ? { cli_telefono: telefonoLimpio } : {}),
            ...(correoLimpio ? { cli_correo: correoLimpio } : {}),
            cli_detalle_cliente: {
              ...detCli,
              ficha_cliente: fichaCliente,
            },
            cli_actualizado_en: ahoraIso,
          })
          .eq("cli_id", cliObjetivo.cli_id);
      }
    } catch {
      // No interrumpir si com_cliente no tiene fila aún
    }

    // 4. Actualizar respaldo híbrido en `cfg_negocio` si existiera la conversación ahí
    try {
      const almacen = await leerAlmacenRespaldoCfg(neg);
      let tocoRespaldo = false;
      for (const c of almacen.conversaciones) {
        const telC = normalizarTelefonoOmnicanal(c.remitenteTelefono);
        const mailC = String(c.remitenteCorreo || "").trim().toLowerCase();
        const coincide =
          (convId && c.id === convId) ||
          (telSemilla && telSemilla.length >= 8 && telC === telSemilla) ||
          (correoSemilla && mailC && mailC === correoSemilla);
        if (coincide) {
          c.remitenteNombre = nombreLimpio;
          if (convId && c.id === convId) {
            c.remitenteTelefono = telefonoLimpio;
            c.remitenteCorreo = correoLimpio;
          } else {
            if (!c.remitenteTelefono && telefonoLimpio) c.remitenteTelefono = telefonoLimpio;
            if (!c.remitenteCorreo && correoLimpio) c.remitenteCorreo = correoLimpio;
          }
          c.fichaCliente = fichaCliente;
          conversacionesActualizadasIds.add(c.id);
          tocoRespaldo = true;
        }
      }
      if (tocoRespaldo) {
        await escribirAlmacenRespaldoCfg(neg, almacen);
      }
    } catch {
      // Ignorar respaldo secundario
    }

    if (convId) {
      conversacionesActualizadasIds.add(convId);
    }

    await sincronizarClasificacionContacto(
      Array.from(conversacionesActualizadasIds),
      telefonoLimpio
    );
    const syncCredFb = await sincronizarCreditoClienteOmnicanal({
      idsConvs: Array.from(conversacionesActualizadasIds),
      telRef: telefonoLimpio,
      correoRef: correoLimpio,
      clienteIdRef: entrada.clienteId ?? null,
      usuarioIdRef: entrada.usuarioId ?? null,
    });
    const fichaFinalFb: FichaClienteOmnicanal = {
      ...fichaCliente,
      tieneCredito: syncCredFb.tieneCredito,
      etiquetaCredito: syncCredFb.etiquetaCredito,
    };

    return {
      ok: true,
      fichaCliente: fichaFinalFb,
      remitenteNombre: nombreLimpio,
      remitenteTelefono: telefonoLimpio,
      remitenteCorreo: correoLimpio,
      clasificacionContacto: clasificacionLimpia,
      prioridadDelivery: prioridadLimpia,
      tieneCredito: syncCredFb.tieneCredito,
      etiquetaCredito: syncCredFb.etiquetaCredito,
      clienteId: syncCredFb.clienteId,
      conversacionesActualizadasIds: Array.from(conversacionesActualizadasIds),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo guardar la ficha del cliente.",
    };
  }
}

/**
 * Registra eventos públicos de correlación entre Tienda Web y WhatsApp:
 * - `WEB_A_WHATSAPP`: visitante en la web pulsa un botón hacia WhatsApp (`TNK-XXXXXX`).
 * - `WHATSAPP_A_WEB`: cliente de WhatsApp abre un link enviado desde el chat (`?wref=WA-XXXXXX`).
 */
export interface ResultadoResolverLineaWref {
  ok: boolean;
  encontrado?: boolean;
  wref?: string | null;
  lineaTelefono?: string | null;
  lineaNombre?: string | null;
  lineaCodigo?: string | null;
}

/**
 * Resuelve de forma pública (SECURITY DEFINER, sin exponer datos personales del cliente)
 * a qué línea comercial de WhatsApp pertenece un código `wref` (`WA-XXXXXX`) para que la
 * Tienda Web pueda mostrar "Comprar [WhatsApp]" apuntando al mismo chat del cliente.
 */
export async function resolverLineaWhatsappPorWrefPublicoAction(entrada: {
  negocio?: string;
  wref: string;
  visita?: Record<string, unknown> | null;
}): Promise<ResultadoResolverLineaWref> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio || "tinkay");
    const wrefLimpio = String(entrada.wref || "")
      .trim()
      .toUpperCase()
      .slice(0, 24);
    if (!/^WA-[A-Z0-9]{4,10}$/.test(wrefLimpio)) {
      return { ok: false };
    }
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = crearClienteAdmin() ?? (await crearClienteServidor());
    const { data, error } = await supabase
      .schema("comun_comercio")
      .rpc("com_fn_omnicanal_resolver_linea_por_wref", {
        p_negocio: neg,
        p_wref: wrefLimpio,
        p_visita: entrada.visita ?? null,
      });

    if (error || !data?.ok) {
      return { ok: false };
    }

    if (data?.notaInsertada === true && data?.conversacionId && data?.notaTexto) {
      try {
        await emitirBroadcastServidorOmnicanal(supabase, neg, "actividad_chat_web", {
          eventoId: `wref-actividad-${wrefLimpio}-${Date.now()}`,
          claveHilo: String(data.claveHilo || ""),
          conversacionId: String(data.conversacionId),
          canal: "whatsapp",
          fase: "NOTA_INTERNA",
          contenido: String(data.notaTexto),
          autorNombre: String(data.notaAutor || "Actividad Web"),
          remitenteNombre: String(data.remitenteNombre || "Cliente WhatsApp"),
          remitenteTelefono: data.remitenteTelefono ? String(data.remitenteTelefono) : null,
          estadoAtencion:
            (data.estadoAtencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
          creadoEn: new Date().toISOString(),
        });
      } catch {
        // No bloquear si falla broadcast en vivo
      }
    }

    return {
      ok: true,
      encontrado: Boolean(data.encontrado),
      wref: data.wref ? String(data.wref) : wrefLimpio,
      lineaTelefono: data.lineaTelefono ? String(data.lineaTelefono) : null,
      lineaNombre: data.lineaNombre ? String(data.lineaNombre) : null,
      lineaCodigo: data.lineaCodigo ? String(data.lineaCodigo) : null,
    };
  } catch {
    return { ok: false };
  }
}

export async function registrarEventoPuenteOmnicanalPublicoAction(entrada: {
  negocio?: string;
  direccion: "WEB_A_WHATSAPP" | "WHATSAPP_A_WEB";
  refWeb?: string | null;
  wref?: string | null;
  claveHiloWeb?: string | null;
  productoNombre?: string | null;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlPagina?: string | null;
  visitanteNombre?: string | null;
  visitanteCorreo?: string | null;
  visitanteTelefono?: string | null;
}): Promise<{
  ok: boolean;
  lineaTelefono?: string | null;
  lineaNombre?: string | null;
  lineaCodigo?: string | null;
}> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio || "tinkay");
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = crearClienteAdmin() ?? (await crearClienteServidor());
    const ahoraIso = new Date().toISOString();

    const refWeb = String(entrada.refWeb || "")
      .trim()
      .toUpperCase()
      .slice(0, 24);
    const wref = String(entrada.wref || "")
      .trim()
      .toUpperCase()
      .slice(0, 24);
    const claveHiloWeb = String(entrada.claveHiloWeb || "").trim().slice(0, 120) || null;

    const visitaActual: RegistroVisitaWebOmnicanal | null =
      entrada.productoNombre || entrada.urlPagina
        ? {
            productoNombre: entrada.productoNombre ? String(entrada.productoNombre).slice(0, 160) : null,
            productoSlug: entrada.productoSlug ? String(entrada.productoSlug).slice(0, 160) : null,
            varianteNombre: entrada.varianteNombre ? String(entrada.varianteNombre).slice(0, 120) : null,
            pvp:
              entrada.pvp != null && Number.isFinite(Number(entrada.pvp))
                ? Number(entrada.pvp)
                : null,
            urlPagina: entrada.urlPagina ? String(entrada.urlPagina).slice(0, 500) : null,
            vistoEn: ahoraIso,
          }
        : null;

    // A) Visitante en Tienda Web salta a WhatsApp -> guardar snapshot indexado por `refWeb`
    if (entrada.direccion === "WEB_A_WHATSAPP" && refWeb) {
      try {
        const { data: cfgActual } = await supabase
          .schema("comun_configuracion")
          .from("cfg_negocio")
          .select("cfg_id, cfg_detalle_configuracion")
          .eq("cfg_negocio", neg)
          .maybeSingle();

        if (cfgActual?.cfg_id) {
          const detPrev = (cfgActual.cfg_detalle_configuracion ?? {}) as Record<string, any>;
          const puentesPrev = (detPrev.omnicanal_puentes_web ?? {}) as Record<
            string,
            SnapshotPuenteWebCfg
          >;
          const entradasOrdenadas = Object.entries(puentesPrev)
            .sort((a, b) =>
              String(b[1]?.registradoEn || "").localeCompare(String(a[1]?.registradoEn || ""))
            )
            .slice(0, 149);
          const nuevoMapa: Record<string, SnapshotPuenteWebCfg> = Object.fromEntries(entradasOrdenadas);
          nuevoMapa[refWeb] = {
            refWeb,
            claveHiloWeb,
            productoNombre: visitaActual?.productoNombre ?? null,
            productoSlug: visitaActual?.productoSlug ?? null,
            varianteNombre: visitaActual?.varianteNombre ?? null,
            pvp: visitaActual?.pvp ?? null,
            urlPagina: visitaActual?.urlPagina ?? null,
            visitanteNombre: entrada.visitanteNombre ? String(entrada.visitanteNombre).slice(0, 120) : null,
            visitanteCorreo: entrada.visitanteCorreo
              ? String(entrada.visitanteCorreo).trim().toLowerCase().slice(0, 160)
              : null,
            visitanteTelefono: entrada.visitanteTelefono
              ? String(entrada.visitanteTelefono).trim().slice(0, 40)
              : null,
            registradoEn: ahoraIso,
          };

          await supabase
            .schema("comun_configuracion")
            .from("cfg_negocio")
            .update({
              cfg_detalle_configuracion: {
                ...detPrev,
                omnicanal_puentes_web: nuevoMapa,
              },
            })
            .eq("cfg_id", cfgActual.cfg_id);
        }
      } catch {
        // No bloquear si cfg_negocio no es editable con sesión anónima
      }

      // Estampar `refWeb` y producto visto en la conversación Web activa (si existe)
      if (claveHiloWeb) {
        try {
          const { data: convWeb } = await supabase
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_id, cnv_detalle_conversacion")
            .eq("cnv_negocio", neg)
            .eq("cnv_canal", "web")
            .eq("cnv_clave_hilo", claveHiloWeb)
            .is("cnv_eliminado_en", null)
            .maybeSingle();

          if (convWeb?.cnv_id) {
            const det = (convWeb.cnv_detalle_conversacion ?? {}) as Record<string, any>;
            const puentePrev = (det.puente_omnicanal ?? {}) as PuenteOmnicanalCliente;
            const histPrev = Array.isArray(puentePrev.historialVisitasWeb)
              ? puentePrev.historialVisitasWeb
              : [];
            await supabase
              .schema("comun_agentes")
              .from("agc_conversacion")
              .update({
                cnv_detalle_conversacion: {
                  ...det,
                  puente_omnicanal: {
                    ...puentePrev,
                    refWeb,
                    origenInicial: puentePrev.origenInicial || "WEB_A_WHATSAPP",
                    ultimoProductoVistoWeb: visitaActual ?? puentePrev.ultimoProductoVistoWeb ?? null,
                    historialVisitasWeb: visitaActual
                      ? [visitaActual, ...histPrev].slice(0, 15)
                      : histPrev,
                  },
                },
                cnv_actualizado_en: ahoraIso,
              })
              .eq("cnv_id", convWeb.cnv_id);
          }
        } catch {
          // Ignorar
        }
      }
      return { ok: true };
    }

    // B) Cliente de WhatsApp visita la Tienda Web mediante un link con `?wref=WA-XXXXXX`
    if (entrada.direccion === "WHATSAPP_A_WEB" && /^WA-[A-Z0-9]{4,10}$/.test(wref)) {
      const { data: convsWa } = await supabase
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select(
          "cnv_id, cnv_clave_hilo, cnv_remitente_nombre, cnv_remitente_telefono, cnv_estado_atencion, cnv_detalle_conversacion"
        )
        .eq("cnv_negocio", neg)
        .eq("cnv_canal", "whatsapp")
        .is("cnv_eliminado_en", null)
        .order("cnv_ultimo_mensaje_en", { ascending: false })
        .limit(400);

      const convWa = Array.isArray(convsWa)
        ? convsWa.find(
            (c: any) =>
              String(c.cnv_detalle_conversacion?.puente_omnicanal?.wref || "")
                .trim()
                .toUpperCase() === wref || generarCodigoRefWhatsapp(String(c.cnv_id)) === wref
          )
        : null;

      if (convWa?.cnv_id) {
        const detWa = (convWa.cnv_detalle_conversacion ?? {}) as Record<string, any>;
        const puentePrev = (detWa.puente_omnicanal ?? {}) as PuenteOmnicanalCliente;
        const histPrev = Array.isArray(puentePrev.historialVisitasWeb)
          ? puentePrev.historialVisitasWeb
          : [];
        const yaVioMismoProductoReciente =
          Boolean(visitaActual?.productoSlug) &&
          puentePrev.ultimoProductoVistoWeb?.productoSlug === visitaActual?.productoSlug;

        const nuevoHistorial = visitaActual
          ? [
              visitaActual,
              ...histPrev.filter(
                (h) =>
                  !(
                    h.productoSlug &&
                    visitaActual.productoSlug &&
                    h.productoSlug === visitaActual.productoSlug
                  )
              ),
            ].slice(0, 15)
          : histPrev;

        await supabase
          .schema("comun_agentes")
          .from("agc_conversacion")
          .update({
            cnv_detalle_conversacion: {
              ...detWa,
              puente_omnicanal: {
                ...puentePrev,
                wref,
                ...(refWeb ? { refWeb } : {}),
                ...(claveHiloWeb ? { claveHiloWebVinculado: claveHiloWeb } : {}),
                origenInicial: puentePrev.origenInicial || "WHATSAPP_A_WEB",
                ultimoProductoVistoWeb: visitaActual ?? puentePrev.ultimoProductoVistoWeb ?? null,
                historialVisitasWeb: nuevoHistorial,
                vinculadoEn: puentePrev.vinculadoEn || ahoraIso,
              },
            },
            cnv_actualizado_en: ahoraIso,
          })
          .eq("cnv_id", convWa.cnv_id);

        // Registrar trazabilidad en vivo cuando el cliente abre el catálogo o inspecciona un producto desde `?wref=`
        if (visitaActual && (!visitaActual.productoSlug || !yaVioMismoProductoReciente)) {
          const notaVisita = construirNotaVisitaWebDesdeWhatsapp(visitaActual);
          const hace10MinIso = new Date(Date.now() - 10 * 60_000).toISOString();

          try {
            const { data: notaReciente } = await supabase
              .schema("comun_agentes")
              .from("agc_mensaje")
              .select("msg_id")
              .eq("msg_conversacion_id", convWa.cnv_id)
              .eq("msg_origen", "NOTA_INTERNA")
              .eq("msg_contenido", notaVisita)
              .gte("msg_creado_en", hace10MinIso)
              .is("msg_eliminado_en", null)
              .limit(1)
              .maybeSingle();

            if (!notaReciente?.msg_id) {
              await supabase
                .schema("comun_agentes")
                .from("agc_mensaje")
                .insert({
                  msg_conversacion_id: convWa.cnv_id,
                  msg_negocio: neg,
                  msg_origen: "NOTA_INTERNA",
                  msg_autor_nombre: "Enlace",
                  msg_contenido: notaVisita,
                  msg_tipo_contenido: "TEXTO",
                  msg_estado_entrega: "ENTREGADO",
                  msg_detalle_mensaje: {
                    tipo_nota: "CLIC_ENLACE",
                    tipo: "visita_web_desde_whatsapp",
                    wref,
                    url_destino: visitaActual.urlPagina ?? null,
                    producto: visitaActual.productoNombre ? visitaActual : null,
                  },
                });

              await emitirBroadcastServidorOmnicanal(supabase, neg, "actividad_chat_web", {
                eventoId: `wref-visita-${wref}-${Date.now()}`,
                claveHilo: String(convWa.cnv_clave_hilo || ""),
                conversacionId: String(convWa.cnv_id),
                canal: "whatsapp",
                fase: "NOTA_INTERNA",
                contenido: notaVisita,
                autorNombre: "Enlace",
                remitenteNombre: String(convWa.cnv_remitente_nombre || "Cliente WhatsApp"),
                remitenteTelefono: convWa.cnv_remitente_telefono
                  ? String(convWa.cnv_remitente_telefono)
                  : null,
                estadoAtencion:
                  (convWa.cnv_estado_atencion as EstadoAtencionOmnicanal) || "BOT_ACTIVO",
                creadoEn: ahoraIso,
              });
            }
          } catch {
            // No bloquear retorno del puente web si falla inserción de trazabilidad
          }
        }
      }
    }

    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// =============================================================================
// MULTI-LÍNEA WHATSAPP BUSINESS Y DIRECTORIO CONSOLIDADO DE CONTACTOS (PLT-010)
// =============================================================================

export async function listarLineasWhatsappOmnicanalAction(
  negocio: string
): Promise<
  | {
      ok: true;
      esAdmin: boolean;
      lineas: LineaWhatsappConfig[];
      equipo: Array<{ usuarioId: string; nombre: string; correo: string; rol: string }>;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_listar_lineas_whatsapp", {
      p_negocio: neg,
    });

    if (error) {
      return {
        ok: false,
        error: esFuncionRpcPendienteMigracion(error.message)
          ? "Ejecuta primero la migración 20261126000009_omnicanal_multilinea_whatsapp_y_directorio_contactos.sql en Supabase."
          : error.message,
      };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudieron listar las líneas WhatsApp.") };
    }

    return {
      ok: true,
      esAdmin: Boolean(data.esAdmin),
      lineas: Array.isArray(data.lineas) ? (data.lineas as LineaWhatsappConfig[]) : [],
      equipo: Array.isArray(data.equipo) ? data.equipo : [],
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error cargando líneas WhatsApp.",
    };
  }
}

export async function guardarLineaWhatsappOmnicanalAction(entrada: {
  negocio: string;
  lineaId?: string | null;
  codigo?: string | null;
  nombre: string;
  rolLinea: RolLineaWhatsapp;
  numeroE164: string;
  titularUsuarioId?: string | null;
  esPrincipal?: boolean;
  habilitado?: boolean;
  iaDesconocidosActiva: boolean;
  iaClientesActiva: boolean;
  politicaPersonales: PoliticaPersonalesLinea;
  visibilidadClientes: VisibilidadConversacion;
  colorBadge?: string;
  agenteIaId?: string | null;
  ycloudApiKey?: string | null;
  ycloudWebhookSecret?: string | null;
}): Promise<
  | { ok: true; lineaId: string; codigo: string; numeroE164: string; esPrincipal: boolean }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_linea_whatsapp", {
      p_negocio: neg,
      p_linea_id: entrada.lineaId || null,
      p_codigo: entrada.codigo || null,
      p_nombre: entrada.nombre.trim(),
      p_rol_linea: entrada.rolLinea,
      p_numero_e164: entrada.numeroE164.trim(),
      p_titular_usuario_id:
        entrada.titularUsuarioId && /^[0-9a-f-]{36}$/i.test(entrada.titularUsuarioId)
          ? entrada.titularUsuarioId
          : null,
      p_es_principal: Boolean(entrada.esPrincipal),
      p_habilitado: entrada.habilitado !== false,
      p_ia_desconocidos_activa: Boolean(entrada.iaDesconocidosActiva),
      p_ia_clientes_activa: Boolean(entrada.iaClientesActiva),
      p_politica_personales: entrada.politicaPersonales,
      p_visibilidad_clientes: entrada.visibilidadClientes,
      p_color_badge: entrada.colorBadge || "var(--ct-16a34a, #16A34A)",
      p_agente_ia_id: entrada.agenteIaId?.trim() || null,
      p_ycloud_api_key: entrada.ycloudApiKey?.trim() || null,
      p_ycloud_webhook_secret: entrada.ycloudWebhookSecret?.trim() || null,
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo guardar la línea WhatsApp.") };
    }

    return {
      ok: true,
      lineaId: String(data.lineaId),
      codigo: String(data.codigo || ""),
      numeroE164: String(data.numeroE164 || ""),
      esPrincipal: Boolean(data.esPrincipal),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error guardando línea WhatsApp.",
    };
  }
}

export async function eliminarLineaWhatsappOmnicanalAction(
  negocio: string,
  lineaId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_eliminar_linea_whatsapp", {
      p_negocio: neg,
      p_linea_id: lineaId,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo eliminar la línea WhatsApp.") };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error eliminando línea WhatsApp.",
    };
  }
}

function compactarContactoDirectorio(c: ContactoDirectorioRegistro): ContactoDirectorioRegistro {
  const detalleOrig = (c.detalle ?? {}) as Record<string, unknown>;
  const detalleCompacto: Record<string, unknown> = {};
  if (Array.isArray(detalleOrig.alias) && detalleOrig.alias.length > 0) {
    detalleCompacto.alias = detalleOrig.alias;
  }
  if (typeof detalleOrig.notas === "string" && detalleOrig.notas.trim()) {
    detalleCompacto.notas = detalleOrig.notas;
  }
  if (typeof detalleOrig.etiquetaGoogle === "string" && detalleOrig.etiquetaGoogle.trim()) {
    detalleCompacto.etiquetaGoogle = detalleOrig.etiquetaGoogle;
  }
  if (typeof detalleOrig.fotoUrl === "string" && /^https?:\/\//i.test(detalleOrig.fotoUrl)) {
    detalleCompacto.fotoUrl = detalleOrig.fotoUrl;
  }

  const fuentesCompactas = (Array.isArray(c.fuentes) ? c.fuentes : []).map((f) => {
    const fOut: ContactoDirectorioRegistro["fuentes"][number] = {
      origen: f.origen,
      nombreOriginal: f.nombreOriginal,
      clasificacionOrigen: f.clasificacionOrigen,
      politicaPersonal: f.politicaPersonal,
    };
    if (typeof f.lineaNombre === "string" && f.lineaNombre.trim()) {
      fOut.lineaNombre = f.lineaNombre;
    }
    if (typeof f.propietarioNombre === "string" && f.propietarioNombre.trim()) {
      fOut.propietarioNombre = f.propietarioNombre;
    }
    return fOut;
  });

  const out: ContactoDirectorioRegistro = {
    id: c.id,
    telefonoE164: c.telefonoE164,
    telefonoUltimos9: c.telefonoUltimos9,
    nombreConsolidado: c.nombreConsolidado,
    clasificacion: c.clasificacion,
    politicaIa: c.politicaIa,
    visibilidad: c.visibilidad,
    fuentes: fuentesCompactas,
  };
  if (typeof c.correo === "string" && c.correo.trim()) {
    out.correo = c.correo;
  }
  if (typeof c.titularNombre === "string" && c.titularNombre.trim()) {
    out.titularNombre = c.titularNombre;
  }
  if (Number(c.totalComprasCrm) > 0) {
    out.totalComprasCrm = Number(c.totalComprasCrm);
  }
  if (Number(c.montoAcumuladoCrm) > 0) {
    out.montoAcumuladoCrm = Number(c.montoAcumuladoCrm);
  }
  if (Object.keys(detalleCompacto).length > 0) {
    out.detalle = detalleCompacto;
  }
  return out;
}

export interface KpisDirectorioContactos {
  total: number;
  personales: number;
  ignorarTotal: number;
  clientes: number;
  proveedores: number;
  equipo: number;
}

export async function buscarDirectorioContactosAction(entrada: {
  negocio: string;
  busqueda?: string;
  clasificacion?: string;
  letra?: string;
  limite?: number;
  offset?: number;
}): Promise<
  | {
      ok: true;
      esAdmin: boolean;
      usuarioActualId: string | null;
      contactos: ContactoDirectorioRegistro[];
      totalFiltrado: number;
      kpis: KpisDirectorioContactos;
      lineasWhatsapp: LineaWhatsappConfig[];
      totalCrmSemilla: number;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_buscar_directorio_contactos",
      {
        p_negocio: neg,
        p_busqueda: entrada.busqueda?.trim() || null,
        p_clasificacion: entrada.clasificacion?.trim() || null,
        p_letra: entrada.letra?.trim() || null,
        p_limite: entrada.limite ?? 200,
        p_offset: entrada.offset ?? 0,
      }
    );

    if (error) {
      return {
        ok: false,
        error: esFuncionRpcPendienteMigracion(error.message)
          ? "Ejecuta primero la migración 20261218000007_directorio_contactos_busqueda_servidor.sql en Supabase."
          : error.message,
      };
    }
    if (!data?.ok) {
      return {
        ok: false,
        error: String(data?.error || "No se pudo consultar el directorio de contactos."),
      };
    }

    const kRaw = (data.kpis ?? {}) as Record<string, unknown>;
    return {
      ok: true,
      esAdmin: Boolean(data.esAdmin),
      usuarioActualId: data.usuarioActualId ? String(data.usuarioActualId) : null,
      contactos: (Array.isArray(data.contactos)
        ? (data.contactos as ContactoDirectorioRegistro[])
        : []
      ).map(compactarContactoDirectorio),
      totalFiltrado: Number(data.totalFiltrado ?? 0),
      kpis: {
        total: Number(kRaw.total ?? 0),
        personales: Number(kRaw.personales ?? 0),
        ignorarTotal: Number(kRaw.ignorarTotal ?? 0),
        clientes: Number(kRaw.clientes ?? 0),
        proveedores: Number(kRaw.proveedores ?? 0),
        equipo: Number(kRaw.equipo ?? 0),
      },
      lineasWhatsapp: Array.isArray(data.lineasWhatsapp)
        ? (data.lineasWhatsapp as LineaWhatsappConfig[])
        : [],
      totalCrmSemilla: Number(data.totalCrmSemilla ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error consultando directorio de contactos.",
    };
  }
}

export async function listarDirectorioContactosAction(
  negocio: string,
  opciones?: { incluirSemillaCrm?: boolean; soloSemillaCrm?: boolean }
): Promise<
  | {
      ok: true;
      esAdmin: boolean;
      usuarioActualId: string | null;
      contactos: ContactoDirectorioRegistro[];
      crmSemilla: SemillaCrmContacto[];
      totalCrmSemilla: number;
      lineasWhatsapp: LineaWhatsappConfig[];
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const incluirSemillaCrm = opciones?.incluirSemillaCrm !== false;
    const soloSemillaCrm = opciones?.soloSemillaCrm === true;
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_listar_directorio_contactos",
      { p_negocio: neg }
    );

    if (error) {
      return {
        ok: false,
        error: esFuncionRpcPendienteMigracion(error.message)
          ? "Ejecuta primero la migración 20261126000009_omnicanal_multilinea_whatsapp_y_directorio_contactos.sql en Supabase."
          : error.message,
      };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo cargar el directorio de contactos.") };
    }

    const crmSemillaCruda = Array.isArray(data.crmSemilla)
      ? (data.crmSemilla as SemillaCrmContacto[])
      : [];
    const totalCrmSemilla = crmSemillaCruda.length;

    const contactosCompactos: ContactoDirectorioRegistro[] = soloSemillaCrm
      ? []
      : (Array.isArray(data.contactos) ? (data.contactos as ContactoDirectorioRegistro[]) : []).map(
          compactarContactoDirectorio
        );

    return {
      ok: true,
      esAdmin: Boolean(data.esAdmin),
      usuarioActualId: data.usuarioActualId ? String(data.usuarioActualId) : null,
      contactos: contactosCompactos,
      crmSemilla: incluirSemillaCrm ? crmSemillaCruda : [],
      totalCrmSemilla,
      lineasWhatsapp: Array.isArray(data.lineasWhatsapp)
        ? (data.lineasWhatsapp as LineaWhatsappConfig[])
        : [],
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error consultando directorio de contactos.",
    };
  }
}

export async function importarContactosDirectorioLoteAction(entrada: {
  negocio: string;
  lineaWhatsappId?: string | null;
  origen: OrigenImportacionContacto;
  ocultarChatsPersonalesExistentes?: boolean;
  contactos: Array<{
    telefonoE164: string;
    nombreConsolidado: string;
    correo?: string | null;
    clasificacion: ClasificacionContacto;
    politicaIa: PoliticaIaContacto;
    visibilidad: VisibilidadContacto;
    detalle?: Record<string, unknown>;
    fuentes?: ContactoFuenteRegistro[];
  }>;
}): Promise<
  | { ok: true; creados: number; actualizados: number; omitidos: number; hilosProtegidos: number }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    if (!Array.isArray(entrada.contactos) || entrada.contactos.length === 0) {
      return { ok: false, error: "No hay contactos seleccionados para importar." };
    }

    // Procesar en bloques de 250 para evitar timeouts en agendas grandes (>1000 contactos)
    let creados = 0;
    let actualizados = 0;
    let omitidos = 0;
    let hilosProtegidos = 0;
    const tamanoBloque = 250;

    for (let i = 0; i < entrada.contactos.length; i += tamanoBloque) {
      const bloque = entrada.contactos.slice(i, i + tamanoBloque);
      const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_importar_contactos_lote", {
        p_negocio: neg,
        p_linea_whatsapp_id:
          entrada.lineaWhatsappId && /^[0-9a-f-]{36}$/i.test(entrada.lineaWhatsappId)
            ? entrada.lineaWhatsappId
            : null,
        p_origen: entrada.origen,
        p_contactos: bloque,
        p_ocultar_chats_personales_existentes: entrada.ocultarChatsPersonalesExistentes !== false,
      });

      if (error) return { ok: false, error: error.message };
      if (!data?.ok) {
        return { ok: false, error: String(data?.error || "Error guardando lote de contactos.") };
      }

      creados += Number(data.creados || 0);
      actualizados += Number(data.actualizados || 0);
      omitidos += Number(data.omitidos || 0);
      hilosProtegidos += Number(data.hilosProtegidos || 0);
    }

    return { ok: true, creados, actualizados, omitidos, hilosProtegidos };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error importando lote de contactos.",
    };
  }
}

export async function actualizarContactoDirectorioAction(entrada: {
  negocio: string;
  contactoId: string;
  nombre?: string | null;
  correo?: string | null;
  clasificacion?: ClasificacionContacto | null;
  politicaIa?: PoliticaIaContacto | null;
  visibilidad?: VisibilidadContacto | null;
  notas?: string | null;
  eliminar?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_actualizar_contacto_directorio",
      {
        p_negocio: neg,
        p_contacto_id: entrada.contactoId,
        p_nombre: entrada.nombre ?? null,
        p_correo: entrada.correo ?? null,
        p_clasificacion: entrada.clasificacion ?? null,
        p_politica_ia: entrada.politicaIa ?? null,
        p_visibilidad: entrada.visibilidad ?? null,
        p_notas: entrada.notas ?? null,
        p_eliminar: Boolean(entrada.eliminar),
      }
    );

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar el contacto.") };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error actualizando contacto del directorio.",
    };
  }
}

export async function marcarChatPrivacidadOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  claveHilo?: string;
  accion: "MARCAR_PERSONAL" | "PASAR_A_VENTAS" | "ACTIVAR_IA_CLIENTE";
  politicaPersonal?: PoliticaPersonalesLinea;
}): Promise<
  | {
      ok: true;
      accion: string;
      visibilidad: VisibilidadConversacion;
      titularPrivadoId?: string | null;
      ocultoConsola?: boolean;
      estadoAtencion?: EstadoAtencionOmnicanal;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_marcar_chat_privacidad", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_accion: entrada.accion,
      p_politica_personal: entrada.politicaPersonal ?? "SOLO_TITULAR",
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar la privacidad del chat.") };
    }

    const visFinal = (data.visibilidad as VisibilidadConversacion) || "EQUIPO_VENTAS";
    const titularId = data.titularPrivadoId ? String(data.titularPrivadoId) : null;

    // Si pasó a Personal (SOLO_TITULAR, SOLO_ADMIN o IGNORAR_TOTAL), emitir señal de retiro inmediato
    // para que desaparezca en vivo de las pantallas de los demás usuarios (sin recargar).
    // Si volvió a Ventas / IA Cliente, emitir actualización para que aparezca de inmediato al equipo.
    if (entrada.accion === "MARCAR_PERSONAL") {
      await emitirBroadcastServidorOmnicanal(supabase, neg, "intervencion_asesor", {
        eventoId: `priv-${entrada.conversacionId}-${Date.now()}`,
        claveHilo: entrada.claveHilo || "",
        conversacionId: entrada.conversacionId,
        estadoAtencion: "EN_ATENCION_ASESORA",
        eliminada: true,
        visibilidad: Boolean(data.ocultoConsola) ? undefined : visFinal,
        titularPrivadoId: Boolean(data.ocultoConsola) ? null : titularId,
      });
    } else {
      await emitirBroadcastServidorOmnicanal(supabase, neg, "intervencion_asesor", {
        eventoId: `ventas-${entrada.conversacionId}-${Date.now()}`,
        claveHilo: entrada.claveHilo || "",
        conversacionId: entrada.conversacionId,
        estadoAtencion:
          (data.estadoAtencion as EstadoAtencionOmnicanal | undefined) || "EN_ATENCION_ASESORA",
        eliminada: false,
        visibilidad: visFinal,
        titularPrivadoId: null,
      });
    }

    return {
      ok: true,
      accion: String(data.accion || entrada.accion),
      visibilidad: visFinal,
      titularPrivadoId: titularId,
      ocultoConsola: Boolean(data.ocultoConsola),
      estadoAtencion: data.estadoAtencion as EstadoAtencionOmnicanal | undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error aplicando regla de privacidad al chat.",
    };
  }
}

export interface ResultadoSincronizacionMetaPage {
  paginaId: string;
  paginaNombre: string | null;
  igId: string | null;
  igUsername: string | null;
  suscripcionActualizada: boolean;
  errorSuscripcion: string | null;
  camposSuscritosPage: string[];
  feedSuscrito: boolean;
  permisosConcedidos: string[];
}

export async function sincronizarSuscripcionMetaOmnicanalAction(
  negocio: string,
  suscribirFeed = true
): Promise<
  | { ok: true; datos: ResultadoSincronizacionMetaPage }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_sincronizar_meta_page", {
      p_negocio: neg,
      p_suscribir_feed: Boolean(suscribirFeed),
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return {
        ok: false,
        error: String(data?.error || "No se pudo verificar o suscribir la Página en Meta."),
      };
    }

    return {
      ok: true,
      datos: {
        paginaId: String(data.paginaId || ""),
        paginaNombre: data.paginaNombre ? String(data.paginaNombre) : null,
        igId: data.igId ? String(data.igId) : null,
        igUsername: data.igUsername ? String(data.igUsername) : null,
        suscripcionActualizada: Boolean(data.suscripcionActualizada),
        errorSuscripcion: data.errorSuscripcion ? String(data.errorSuscripcion) : null,
        camposSuscritosPage: Array.isArray(data.camposSuscritosPage)
          ? data.camposSuscritosPage.map((x: unknown) => String(x))
          : [],
        feedSuscrito: Boolean(data.feedSuscrito),
        permisosConcedidos: Array.isArray(data.permisosConcedidos)
          ? data.permisosConcedidos.map((x: unknown) => String(x))
          : [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado sincronizando suscripción de Página en Meta.",
    };
  }
}

/**
 * Envía un mensaje de WhatsApp a un contacto de Delivery (Auto/Moto) dentro del flujo de
 * despacho en cascada por prioridad. Localiza automáticamente su conversación de WhatsApp
 * activa en `agc_conversacion` (por ID o últimos 9 dígitos del teléfono) y envía el mensaje
 * mediante `enviarMensajeAsesorOmnicanalAction` para que salga por WhatsApp real y quede
 * registrado en el historial.
 */
export async function enviarMensajeDeliveryCascadaAction(entrada: {
  negocio: string;
  conversacionId?: string | null;
  telefono?: string | null;
  nombre?: string | null;
  mensaje: string;
}): Promise<
  | {
      ok: true;
      conversacionId: string;
      enviadoEn: string;
      avisoCanal?: string | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const texto = String(entrada.mensaje || "").trim();
    if (!texto) {
      return { ok: false, error: "El mensaje para el delivery está vacío." };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Sesión expirada. Inicia sesión nuevamente." };
    }

    const adminDb: any = crearClienteAdmin() ?? supabase;
    let convDestinoId =
      entrada.conversacionId && /^[0-9a-f-]{36}$/i.test(entrada.conversacionId)
        ? entrada.conversacionId
        : "";

    // Si no tenemos UUID de conversación (o no es de WhatsApp), buscar por teléfono (últimos 9 dígitos)
    if (!convDestinoId && entrada.telefono) {
      const telNorm = normalizarTelefonoOmnicanal(entrada.telefono);
      const ult9 = telNorm.length >= 9 ? telNorm.slice(-9) : "";
      if (ult9) {
        const { data: filas } = await adminDb
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_id, cnv_canal, cnv_remitente_telefono, cnv_ultimo_mensaje_en")
          .eq("cnv_negocio", neg)
          .eq("cnv_canal", "whatsapp")
          .is("cnv_eliminado_en", null)
          .order("cnv_ultimo_mensaje_en", { ascending: false })
          .limit(200);

        const match = (Array.isArray(filas) ? filas : []).find((f: any) => {
          const t = normalizarTelefonoOmnicanal(f.cnv_remitente_telefono);
          return t.length >= 9 && t.slice(-9) === ult9;
        });
        if (match?.cnv_id) {
          convDestinoId = String(match.cnv_id);
        }
      }
    }

    // Si aún no existe conversación de WhatsApp para ese delivery, abrirla vía seguimiento
    if (!convDestinoId) {
      const resAbrir = await abrirSeguimientoContactoOmnicanalAction({
        negocio: neg,
        nombre: entrada.nombre || "Delivery",
        telefono: entrada.telefono || null,
        contextoOrden: "Despacho de delivery por prioridad",
      });
      if (!resAbrir.ok) {
        return {
          ok: false,
          error:
            resAbrir.error ||
            "No existe un chat de WhatsApp previo con este delivery. Escríbele primero o usa el enlace directo de WhatsApp.",
        };
      }
      convDestinoId = resAbrir.conversacionId;
    }

    const resEnvio = await enviarMensajeAsesorOmnicanalAction({
      negocio: neg,
      conversacionId: convDestinoId,
      contenido: texto,
    });

    if (!resEnvio.ok) {
      return { ok: false, error: resEnvio.error };
    }

    return {
      ok: true,
      conversacionId: convDestinoId,
      enviadoEn: resEnvio.mensaje.creadoEn || new Date().toISOString(),
      avisoCanal: resEnvio.avisoCanal ?? resEnvio.avisoWhatsApp ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "No se pudo enviar la solicitud al delivery.",
    };
  }
}

/**
 * Consulta si alguno de los deliveries ya contactados ha respondido (mensaje entrante `CLIENTE`)
 * después de la hora en que fue contactado (`desdeIso`).
 */
export async function verificarRespuestasDeliveryCascadaAction(entrada: {
  negocio: string;
  consultas: Array<{
    clave: string;
    conversacionId: string;
    desdeIso: string;
  }>;
}): Promise<
  | {
      ok: true;
      respuestas: Record<string, { texto: string; creadoEn: string }>;
    }
  | { ok: false; error: string }
> {
  try {
    const consultasValidas = (entrada.consultas ?? []).filter(
      (c) => /^[0-9a-f-]{36}$/i.test(c.conversacionId) && Boolean(c.desdeIso)
    );
    if (consultasValidas.length === 0) {
      return { ok: true, respuestas: {} };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Sesión expirada." };

    const adminDb: any = crearClienteAdmin() ?? supabase;
    const ids = Array.from(new Set(consultasValidas.map((c) => c.conversacionId)));
    const minDesde = consultasValidas
      .map((c) => c.desdeIso)
      .sort()[0];

    const { data: msgs, error } = await adminDb
      .schema("comun_agentes")
      .from("agc_mensaje")
      .select("msg_conversacion_id, msg_contenido, msg_creado_en, msg_origen")
      .in("msg_conversacion_id", ids)
      .eq("msg_origen", "CLIENTE")
      .gte("msg_creado_en", minDesde)
      .order("msg_creado_en", { ascending: false })
      .limit(80);

    if (error) return { ok: false, error: error.message };

    const respuestas: Record<string, { texto: string; creadoEn: string }> = {};
    const listaMsgs = Array.isArray(msgs) ? msgs : [];

    for (const q of consultasValidas) {
      const encontrado = listaMsgs.find(
        (m: any) =>
          String(m.msg_conversacion_id) === q.conversacionId &&
          String(m.msg_creado_en || "") > q.desdeIso
      );
      if (encontrado) {
        respuestas[q.clave] = {
          texto: String(encontrado.msg_contenido || "").trim(),
          creadoEn: String(encontrado.msg_creado_en || ""),
        };
      }
    }

    return { ok: true, respuestas };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "No se pudieron verificar respuestas de deliveries.",
    };
  }
}

export interface DeliveryRegistradoCascadaItem {
  clave: string;
  nombre: string;
  telefono: string;
  tipo: "DELIVERY_AUTO" | "DELIVERY_MOTO";
  prioridad: number;
  conversacionId: string | null;
}

/**
 * Carga el catálogo de repartidores configurados (`DELIVERY_AUTO` y `DELIVERY_MOTO`)
 * con su prioridad de despacho en cascada y su última conversación de WhatsApp si existe,
 * para poder despachar directamente desde un pedido confirmado sin depender del inbox.
 */
export async function obtenerDeliveriesRegistradosCascadaAction(
  negocio: string
): Promise<
  | { ok: true; deliveries: DeliveryRegistradoCascadaItem[] }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
    }

    const adminDb: any = crearClienteAdmin() ?? supabase;
    const porClave = new Map<string, DeliveryRegistradoCascadaItem>();

    const registrar = (item: {
      nombre: string;
      telefono?: string | null;
      clasif?: string | null;
      prioridad?: number | null;
      conversacionId?: string | null;
    }) => {
      const c = String(item.clasif || "").trim().toUpperCase();
      if (c !== "DELIVERY_AUTO" && c !== "DELIVERY_MOTO") return;
      const tel = String(item.telefono || "").trim();
      const telNorm = normalizarTelefonoOmnicanal(tel);
      const clave = telNorm.length >= 8 ? telNorm.slice(-9) : item.conversacionId || item.nombre;
      if (!clave) return;

      const prioridadNum = Math.max(1, Number(item.prioridad ?? 1) || 1);
      const existente = porClave.get(clave);
      if (!existente) {
        porClave.set(clave, {
          clave,
          nombre: item.nombre || tel || "Delivery",
          telefono: tel,
          tipo: c,
          prioridad: prioridadNum,
          conversacionId: item.conversacionId ?? null,
        });
      } else {
        porClave.set(clave, {
          ...existente,
          nombre: item.nombre || existente.nombre,
          telefono: tel || existente.telefono,
          tipo: c,
          prioridad: Math.min(existente.prioridad, prioridadNum),
          conversacionId: item.conversacionId || existente.conversacionId,
        });
      }
    };

    const [resConvs, resDir, resCli, almacenRespaldo] = await Promise.all([
      adminDb
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select(
          "cnv_id, cnv_canal, cnv_remitente_nombre, cnv_remitente_telefono, cnv_detalle_conversacion, cnv_ultimo_mensaje_en"
        )
        .eq("cnv_negocio", neg)
        .is("cnv_eliminado_en", null)
        .order("cnv_ultimo_mensaje_en", { ascending: false })
        .limit(600),
      adminDb
        .schema("comun_agentes")
        .from("agc_contacto_directorio")
        .select("cdo_nombre_consolidado, cdo_telefono_e164, cdo_clasificacion, cdo_detalle_contacto")
        .eq("cdo_negocio", neg)
        .is("cdo_eliminado_en", null)
        .limit(400),
      adminDb
        .schema("comun_comercio")
        .from("com_cliente")
        .select("cli_nombre, cli_telefono, cli_detalle_cliente")
        .eq("cli_negocio", neg)
        .is("cli_eliminado_en", null)
        .limit(400),
      leerAlmacenRespaldoCfg(neg).catch(() => ({ conversaciones: [] as ConversacionOmnicanal[] })),
    ]);

    for (const row of Array.isArray(resConvs?.data) ? resConvs.data : []) {
      const det = (row.cnv_detalle_conversacion ?? {}) as Record<string, any>;
      const fc = (det.ficha_cliente ?? det.fichaCliente ?? {}) as Record<string, any>;
      const clasif = fc.clasificacionContacto ?? det.contactoClasificacion ?? det.contacto_clasificacion;
      registrar({
        nombre: String(fc.nombrePersonalizado || row.cnv_remitente_nombre || "Delivery"),
        telefono: row.cnv_remitente_telefono ? String(row.cnv_remitente_telefono) : null,
        clasif: clasif ? String(clasif) : null,
        prioridad: fc.prioridadDelivery != null ? Number(fc.prioridadDelivery) : null,
        conversacionId:
          String(row.cnv_canal || "").toLowerCase() === "whatsapp" ? String(row.cnv_id) : null,
      });
    }

    for (const row of Array.isArray(resDir?.data) ? resDir.data : []) {
      const det = (row.cdo_detalle_contacto ?? {}) as Record<string, any>;
      const fc = (det.ficha_cliente ?? det.fichaCliente ?? {}) as Record<string, any>;
      const clasif =
        fc.clasificacionContacto ??
        det.clasificacionContacto ??
        det.clasificacion_contacto ??
        row.cdo_clasificacion;
      const prio = fc.prioridadDelivery ?? det.prioridadDelivery ?? det.prioridad_delivery ?? null;
      registrar({
        nombre: String(fc.nombrePersonalizado || row.cdo_nombre_consolidado || "Delivery"),
        telefono: row.cdo_telefono_e164 ? String(row.cdo_telefono_e164) : null,
        clasif: clasif ? String(clasif) : null,
        prioridad: prio != null ? Number(prio) : null,
        conversacionId: null,
      });
    }

    for (const row of Array.isArray(resCli?.data) ? resCli.data : []) {
      const det = (row.cli_detalle_cliente ?? {}) as Record<string, any>;
      const fc = (det.ficha_cliente ?? det.fichaCliente ?? {}) as Record<string, any>;
      const clasif = fc.clasificacionContacto ?? det.clasificacionContacto;
      const prio = fc.prioridadDelivery ?? null;
      registrar({
        nombre: String(fc.nombrePersonalizado || row.cli_nombre || "Delivery"),
        telefono: row.cli_telefono ? String(row.cli_telefono) : null,
        clasif: clasif ? String(clasif) : null,
        prioridad: prio != null ? Number(prio) : null,
        conversacionId: null,
      });
    }

    for (const conv of almacenRespaldo?.conversaciones ?? []) {
      registrar({
        nombre: conv.fichaCliente?.nombrePersonalizado || conv.remitenteNombre,
        telefono: conv.remitenteTelefono,
        clasif: conv.fichaCliente?.clasificacionContacto ?? conv.contactoClasificacion ?? null,
        prioridad: conv.fichaCliente?.prioridadDelivery ?? null,
        conversacionId: conv.canal === "whatsapp" ? conv.id : null,
      });
    }

    const deliveries = Array.from(porClave.values()).sort((a, b) => {
      if (a.prioridad !== b.prioridad) return a.prioridad - b.prioridad;
      return a.nombre.localeCompare(b.nombre, "es");
    });

    return { ok: true, deliveries };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los repartidores configurados.",
    };
  }
}

/**
 * Actualiza progresivamente los campos útiles de venta/entrega de una conversación
 * desde el servidor MCP de Carolina (ARIA) para que las asesoras los vean en vivo
 * en el panel "Campos de Venta" del chat.
 */
export async function actualizarCamposVentaChatMcpAction(entrada: {
  negocio: string;
  chatId?: string | null;
  datosParciales: Partial<DatosVentaConversacion>;
}): Promise<{ ok: true; conversacionId: string; camposActualizados: string[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const chatIdRaw = String(entrada.chatId || "").trim();
    const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(chatIdRaw);
    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const adminDb: any = crearClienteAdmin();
    if (!adminDb) {
      return { ok: false, error: "Cliente administrativo de Supabase no disponible en este entorno." };
    }

    let fila: any = null;
    if (esUuid) {
      const { data } = await adminDb
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select("cnv_id, cnv_detalle_conversacion")
        .eq("cnv_id", chatIdRaw)
        .eq("cnv_negocio", neg)
        .is("cnv_eliminado_en", null)
        .maybeSingle();
      fila = data;
    } else {
      const dig = chatIdRaw.replace(/\D/g, "");
      const ult9 = dig.length >= 9 ? dig.slice(-9) : dig;
      if (ult9.length >= 7) {
        const { data } = await adminDb
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_id, cnv_detalle_conversacion")
          .eq("cnv_negocio", neg)
          .or(`cnv_remitente_telefono.ilike.%${ult9}%,cnv_remitente_id.ilike.%${ult9}%`)
          .is("cnv_eliminado_en", null)
          .order("cnv_ultimo_mensaje_en", { ascending: false })
          .limit(1)
          .maybeSingle();
        fila = data;
      }
    }

    if (!fila?.cnv_id) {
      return { ok: false, error: "Conversación no encontrada para actualizar campos de venta." };
    }
    const convIdFinal = String(fila.cnv_id);

    const limpio: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(entrada.datosParciales || {})) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        limpio[k] = v;
      }
    }
    const camposActualizados = Object.keys(limpio);
    if (camposActualizados.length === 0) {
      return { ok: true, conversacionId: convIdFinal, camposActualizados: [] };
    }

    const detPrev = (fila.cnv_detalle_conversacion ?? {}) as Record<string, any>;
    const datosVentaPrev = (detPrev.datos_venta ?? {}) as Record<string, any>;
    const nuevoDetalle = {
      ...detPrev,
      datos_venta: {
        ...datosVentaPrev,
        ...limpio,
      },
    };

    const { error: errUpd } = await adminDb
      .schema("comun_agentes")
      .from("agc_conversacion")
      .update({
        cnv_detalle_conversacion: nuevoDetalle,
        cnv_actualizado_en: new Date().toISOString(),
      })
      .eq("cnv_id", convIdFinal);

    if (errUpd) {
      return { ok: false, error: errUpd.message };
    }

    return { ok: true, conversacionId: convIdFinal, camposActualizados };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudieron actualizar los campos de venta.",
    };
  }
}

/**
 * Re-lee el chat completo activo (incluyendo lo conversado por el vendedor durante la pausa)
 * y genera un resumen estructurado para presentar al vendedor antes de confirmar la reanudación de IA.
 */
export async function prepararReanudacionIaOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  remitenteNombre?: string | null;
  canal?: string | null;
  datosVenta?: DatosVentaConversacion | null;
}): Promise<
  | { ok: true; resumen: ResumenReanudacionIaChat; canal: string }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      return { ok: false, error: "Debes iniciar sesión para reanudar la IA." };
    }

    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const { data: rpcMsgs, error: errMsgs } = await esquemaComercio.rpc(
      "com_fn_omnicanal_obtener_mensajes",
      {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
      }
    );

    if (errMsgs || !rpcMsgs?.ok) {
      return {
        ok: false,
        error: errMsgs?.message || rpcMsgs?.error || "No se pudo leer el historial del chat.",
      };
    }

    const listaRaw = Array.isArray(rpcMsgs.mensajes) ? rpcMsgs.mensajes : [];
    const mensajes = listaRaw.map((r: any) => ({
      origen: String(r.origen || "CLIENTE") as MensajeOmnicanal["origen"],
      autorNombre: r.autorNombre ? String(r.autorNombre) : null,
      contenido: String(r.contenido || ""),
      detalle:
        r.detalle && typeof r.detalle === "object"
          ? (r.detalle as Record<string, unknown>)
          : undefined,
      creadoEn: String(r.creadoEn || new Date().toISOString()),
    }));

    const resumen = construirResumenEstadoChatParaReanudacion({
      mensajes,
      datosVenta: entrada.datosVenta ?? null,
      remitenteNombre: entrada.remitenteNombre ?? null,
    });

    return {
      ok: true,
      resumen,
      canal: String(entrada.canal || "whatsapp"),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo analizar el historial del chat.",
    };
  }
}

/**
 * Confirma la reanudación de la IA tras una pausa humana:
 * 1) Guarda el resumen completo del estado en `contexto_reanudacion_ia` y reactiva `BOT_ACTIVO`.
 * 2) Registra nota interna de traspaso con el resumen aprobado por el vendedor.
 * 3) Si `responderPendiente` es true y hay un mensaje pendiente del cliente en WhatsApp,
 *    invoca a ARIA inmediatamente con todo el contexto para responder al cliente.
 */
export async function confirmarReanudacionIaOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  contextoParaAria: string;
  resumenEjecutivo: string;
  responderPendiente?: boolean;
  modoAccion?: ModoAccionReanudacionIa;
  mensajeRetomar?: string | null;
  ultimoMensajeCliente?: string | null;
  ultimoMensajeBotEn?: string | null;
  canal?: string | null;
  datosVenta?: DatosVentaConversacion | null;
  /**
   * El vendedor confirmó que Carolina responda los mensajes del cliente que llegaron durante
   * la pausa, aunque después haya respondido una asesora (ej. la ubicación que nadie atendió).
   */
  forzarRespuestaPendiente?: boolean;
}): Promise<
  | {
      ok: true;
      respondioPendiente: boolean;
      iaNoRespondio?: boolean;
      errorAria?: string | null;
      envioMensajeDirecto?: boolean;
      yaRespondido?: boolean;
      respuestaAria?: string | null;
    }
  | { ok: false; error: string }
> {
  const inicioReanMs = Date.now();
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      return { ok: false, error: "Debes iniciar sesión para confirmar la reanudación de IA." };
    }

    const modoEfectivo: ModoAccionReanudacionIa = entrada.forzarRespuestaPendiente
      ? "RESPONDER_IA"
      : entrada.modoAccion ??
      (entrada.mensajeRetomar?.trim()
        ? "MENSAJE_RETOMAR"
        : entrada.responderPendiente
          ? "RESPONDER_IA"
          : "SILENCIOSO");

    let mensajeDirectoLimpio =
      modoEfectivo === "MENSAJE_RETOMAR" ? String(entrada.mensajeRetomar || "").trim() : "";

    if (modoEfectivo === "MENSAJE_RETOMAR" && !mensajeDirectoLimpio) {
      return {
        ok: false,
        error: "Escribe o elige una frase de reactivación antes de enviar.",
      };
    }

    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const ahoraRean = new Date();
    const canalEntrada = String(entrada.canal || "whatsapp").trim().toLowerCase();
    let debeInvocarAriaAhora = modoEfectivo === "RESPONDER_IA";
    let promptRean: string | null = null;
    let imagenDirectaLimpia: string | null = null;
    // Foto que mandó el cliente mientras el chat estaba en pausa (se envía a ARIA para identificarla).
    let imagenClienteRean: string | null = null;
    let clasificacionDirectaRean: TipoVentaOmnicanal | null = null;

    if (debeInvocarAriaAhora) {
      // Re-leer el historial en vivo para consolidar ráfagas de mensajes pendientes del cliente
      // (ej. "Saludos" + "Busco algo para un cumpleaños") y detectar si es primer contacto real.
      let mensajesHistRean: Array<{
        origen: string;
        contenido: string;
        detalle?: Record<string, unknown>;
        creadoEn?: string;
      }> = [];
      try {
        const { data: rpcMsgsRean } = await esquemaComercio.rpc(
          "com_fn_omnicanal_obtener_mensajes",
          {
            p_negocio: neg,
            p_conversacion_id: entrada.conversacionId,
          }
        );
        if (rpcMsgsRean?.ok && Array.isArray(rpcMsgsRean.mensajes)) {
          mensajesHistRean = rpcMsgsRean.mensajes.map((r: any) => ({
            origen: String(r.origen || "CLIENTE"),
            contenido: String(r.contenido || ""),
            detalle: r.detalle && typeof r.detalle === "object" ? r.detalle : undefined,
            creadoEn: r.creadoEn ? String(r.creadoEn) : undefined,
          }));
        }
      } catch {
        // Continuar con fallback de entrada
      }

      const rafagaPendiente = extraerRafagaPendienteClienteDesdeMensajes(mensajesHistRean);
      imagenClienteRean = rafagaPendiente.imagenUrlPendiente || null;
      // Si el vendedor pidió responder lo pendiente y después de esos mensajes respondió una asesora,
      // tomar los mensajes del cliente posteriores a la última respuesta de Carolina.
      let textoForzadoRean = "";
      if (entrada.forzarRespuestaPendiente && !rafagaPendiente.textoConsolidado) {
        let idxUltimoBotRean = -1;
        mensajesHistRean.forEach((m, i) => {
          if (String(m.origen || "").toUpperCase() === "BOT_ARIA") idxUltimoBotRean = i;
        });
        textoForzadoRean = mensajesHistRean
          .slice(idxUltimoBotRean + 1)
          .filter((m) => String(m.origen || "").toUpperCase() === "CLIENTE")
          .map((m) => String(m.contenido || "").trim())
          .filter(Boolean)
          .join("\n");
      }
      const textoPendienteConsolidado =
        rafagaPendiente.textoConsolidado ||
        textoForzadoRean ||
        String(entrada.ultimoMensajeCliente || "").trim();
      const esPrimerContactoBot =
        mensajesHistRean.length > 0
          ? rafagaPendiente.mensajesIaPrevios === 0
          : !entrada.ultimoMensajeBotEn;

      // 1) Redes sociales (FB/IG/TikTok): aplicar la política ligera de FAQ + Web + WhatsApp
      if (esCanalRedSocialOmnicanal(canalEntrada) && textoPendienteConsolidado) {
        const [cfgLogRean, cfgChkRean] = await Promise.all([
          (async () => {
            try {
              const { obtenerConfiguracionLogisticaAction } = await import("./acciones-logistica");
              return await obtenerConfiguracionLogisticaAction(neg);
            } catch {
              return null;
            }
          })(),
          (async () => {
            try {
              const { obtenerConfiguracionTiendaCheckoutAction } = await import(
                "./acciones-tienda-checkout"
              );
              return await obtenerConfiguracionTiendaCheckoutAction(neg);
            } catch {
              return null;
            }
          })(),
        ]);
        const evalSocRean = evaluarRespuestaSimpleRedSocial({
          canal: canalEntrada,
          texto: textoPendienteConsolidado,
          tieneAdjuntoVisual: Boolean(rafagaPendiente.imagenUrlPendiente),
          respuestasPreviasIa: rafagaPendiente.mensajesIaPrevios,
          direccionTienda: cfgLogRean?.origenDireccion || undefined,
          mapaUrl: cfgLogRean?.origenMapaUrl || undefined,
          urlWeb: neg === "tinkay" ? "https://www.tinkay.net" : undefined,
          whatsappNumero: cfgChkRean?.whatsappTienda || "+593 99 292 2343",
          ahora: ahoraRean,
        });
        if (evalSocRean.accion === "RESPONDER_SIMPLE" && evalSocRean.respuesta) {
          mensajeDirectoLimpio = evalSocRean.respuesta;
          debeInvocarAriaAhora = false;
        }
      }

      // 2) Consulta sobre si somos un chatbot/IA -> respuesta oficial exacta
      if (debeInvocarAriaAhora && detectarPreguntaSiEsBotOIA(textoPendienteConsolidado)) {
        mensajeDirectoLimpio = RESPUESTA_CONSULTA_BOT_O_IA;
        debeInvocarAriaAhora = false;
      }

      // 3) Primer contacto y el cliente solo envió un saludo simple sin intención
      if (
        debeInvocarAriaAhora &&
        esPrimerContactoBot &&
        textoPendienteConsolidado &&
        esSaludoSimpleSinIntencion(textoPendienteConsolidado)
      ) {
        mensajeDirectoLimpio = construirSaludoInicialSinIntencionEcuador(ahoraRean);
        debeInvocarAriaAhora = false;
      }

      // 4) Flujo comercial completo hacia ARIA con el mismo contexto del webhook en vivo
      //    (Eventos con foto + catálogo, Entrega Inmediata, tipo de venta, enlace filtrado y formato foto+precio)
      if (debeInvocarAriaAhora) {
        const tipoVentaRean = clasificarTipoVentaOmnicanal({
          datosVenta: entrada.datosVenta ?? null,
          mensajes: mensajesHistRean.map((m) => ({
            origen: m.origen as MensajeOmnicanal["origen"],
            contenido: m.contenido,
          })),
          textoAdicional: textoPendienteConsolidado,
        });

        const msgsBotPrevRean = mensajesHistRean
          .filter((m) => m.origen === "BOT_ARIA")
          .map((m) => m.contenido);
        const wrefRean = generarCodigoRefWhatsapp(entrada.conversacionId);

        // 4a) Categoría Eventos: enviar introducción oficial con foto de decoración de eventos,
        // preguntar qué tipo de evento desea decorar y compartir el catálogo web de Eventos.
        if (
          neg === "tinkay" &&
          tipoVentaRean === "EVENTOS" &&
          !esCanalRedSocialOmnicanal(canalEntrada) &&
          !entrada.datosVenta?.producto &&
          !yaMostroIntroduccionEventosEnChat(msgsBotPrevRean)
        ) {
          let rrpGuardadaEvRean: { contenido: string; imagenUrl?: string | null } | null = null;
          try {
            const { data: filaEv } = await (supabase as any)
              .schema("comun_agentes")
              .from("agc_respuesta_rapida")
              .select("rrp_contenido, rrp_detalle_respuesta")
              .eq("rrp_negocio", neg)
              .eq("rrp_activo", true)
              .is("rrp_eliminado_en", null)
              .ilike("rrp_atajo", "/eventos")
              .limit(1)
              .maybeSingle();
            if (filaEv?.rrp_contenido) {
              const detEv =
                filaEv.rrp_detalle_respuesta && typeof filaEv.rrp_detalle_respuesta === "object"
                  ? (filaEv.rrp_detalle_respuesta as Record<string, unknown>)
                  : {};
              rrpGuardadaEvRean = {
                contenido: String(filaEv.rrp_contenido),
                imagenUrl:
                  typeof detEv.imagen_url === "string" && detEv.imagen_url.trim()
                    ? detEv.imagen_url.trim()
                    : null,
              };
            }
          } catch {
            // Continuar con plantilla por defecto
          }

          const urlEventosRean =
            canalEntrada === "whatsapp"
              ? `https://www.tinkay.net/categoria/eventos?wref=${encodeURIComponent(wrefRean)}`
              : "https://www.tinkay.net/categoria/eventos";
          const saludoRetornoEvRean = !esPrimerContactoBot
            ? evaluarSaludoRetornoPorInactividad({
                ultimoMensajeBotEn: entrada.ultimoMensajeBotEn,
                ahora: ahoraRean,
                umbralHoras: 3,
              })
            : null;
          const saludoInicialEvRean = esPrimerContactoBot
            ? construirSaludoPresentacionCarolinaEcuador(ahoraRean)
            : saludoRetornoEvRean?.debeSaludarRetorno
              ? saludoRetornoEvRean.saludoCorto
              : null;

          const evResRean = construirRespuestaIntroduccionEventosChat({
            respuestaGuardada: rrpGuardadaEvRean,
            dominioWeb: "https://www.tinkay.net",
            urlCatalogoEventos: urlEventosRean,
            saludoInicial: saludoInicialEvRean,
          });
          mensajeDirectoLimpio = evResRean.texto;
          imagenDirectaLimpia = evResRean.imagenUrl;
          clasificacionDirectaRean = "EVENTOS";
          debeInvocarAriaAhora = false;
        }

        if (debeInvocarAriaAhora) {
        const imgsYaEnviadasRean: string[] = [];
        for (const m of mensajesHistRean) {
          if (m.origen !== "BOT_ARIA") continue;
          const urlsDet = Array.isArray(m.detalle?.imagenes_urls)
            ? (m.detalle?.imagenes_urls as unknown[])
            : [];
          for (const u of urlsDet) {
            if (typeof u === "string" && u.trim()) imgsYaEnviadasRean.push(u.trim());
          }
          const matchesImg = m.contenido.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g) ?? [];
          for (const tag of matchesImg) {
            const urlM = tag.match(/\((https?:\/\/[^)\s]+)\)/)?.[1];
            if (urlM) imgsYaEnviadasRean.push(urlM);
          }
        }

        const ctxCatRean = analizarContextoCatalogoEnChat(
          msgsBotPrevRean,
          entrada.datosVenta?.producto ?? null
        );
        const esCatalogoInicialRean =
          (esPrimerContactoBot || !ctxCatRean.yaMostroCatalogoOpciones) &&
          !entrada.datosVenta?.producto;

        const dominioRean =
          neg === "tinkay" ? "https://www.tinkay.net" : "https://www.tinkay.net";
        const urlCatalogoExactaRean = construirUrlCatalogoFiltradaPorConsulta({
          dominioWeb: dominioRean,
          textoCliente: textoPendienteConsolidado,
          tipoVenta: tipoVentaRean,
          wref: canalEntrada === "whatsapp" ? wrefRean : undefined,
        });

        const canalInmediataRean: "whatsapp" | "instagram" | "facebook" | "web" =
          canalEntrada === "facebook" || canalEntrada === "instagram" || canalEntrada === "web"
            ? canalEntrada
            : "whatsapp";

        // Ocasiones: preguntar primero la fecha; condolencias: siempre lo listo en el taller.
        const ofertaInicialRean = resolverOfertaInicialArreglos({
          tipoVenta: tipoVentaRean,
          fechaEntrega: entrada.datosVenta?.fechaEntrega || null,
          hoyYmd: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" }),
          textosCliente: [textoPendienteConsolidado],
          ultimoMensajeBot: msgsBotPrevRean[msgsBotPrevRean.length - 1] || "",
          clienteEnvioFoto: Boolean(imagenClienteRean),
        });
        const consultaProductoFotoRean =
          ofertaInicialRean === "CONSULTA_PRODUCTO" && !entrada.datosVenta?.producto;
        const preguntarFechaPrimeroRean =
          esCatalogoInicialRean && ofertaInicialRean === "PREGUNTAR_FECHA";

        let bloqueInmediataRean = "";
        if (
          !preguntarFechaPrimeroRean &&
          !consultaProductoFotoRean &&
          ofertaInicialRean !== "CATALOGO_BAJO_PEDIDO" &&
          (esCatalogoInicialRean || clienteSolicitaMasOpcionesCatalogo(textoPendienteConsolidado))
        ) {
          try {
            const { listarEntregaInmediataAction } = await import("./acciones-operaciones-taller");
            const resInmRean = await listarEntregaInmediataAction(neg, false);
            if (resInmRean.ok && resInmRean.items.length > 0) {
              const itemsMatchRean = filtrarArreglosEntregaInmediataParaConsulta(resInmRean.items, {
                textoCliente: textoPendienteConsolidado,
                tipoVenta: tipoVentaRean,
                urlsYaEnviadas: imgsYaEnviadasRean,
                limite: 3,
              });
              bloqueInmediataRean = construirBloquePrioridadEntregaInmediataParaAria({
                itemsCoincidentes: itemsMatchRean,
                canal: canalInmediataRean,
                urlCatalogoCompletoPlantilla: urlCatalogoExactaRean,
                tipoVenta: tipoVentaRean,
              });
            }
          } catch {
            // Continuar sin bloquear si falla Entrega Inmediata
          }
        }

        const bloqueTipoVentaRean = construirBloqueReglasTipoVentaParaAria({
          tipoVenta: tipoVentaRean,
          estadoCobro: entrada.datosVenta?.estadoCobro,
          esClienteCredito: entrada.datosVenta?.estadoCobro === "CREDITO_PENDIENTE",
          urlTarjetaVirtual: entrada.datosVenta?.urlTarjetaVirtual,
          dominioWeb: dominioRean,
          wref: generarCodigoRefWhatsapp(entrada.conversacionId),
        });
        const reglasWa = construirReglasHorariosYBotonesParaAria(ahoraRean, "whatsapp", {
          yaPagado:
            entrada.datosVenta?.estadoCobro === "PAGADO" ||
            entrada.datosVenta?.estadoCobro === "CREDITO_PENDIENTE",
          esCatalogoInicial: esCatalogoInicialRean,
          tipoVenta: tipoVentaRean,
          // Cambio 13: la reanudación también debe respetar la fecha de reserva guardada.
          fechaEntrega: entrada.datosVenta?.fechaEntrega || null,
        });

        const cierrePostCatalogoRean =
          tipoVentaRean === "CONDOLENCIAS"
            ? "¿Me podría indicar en dónde se realizarán los servicios funerarios?"
            : "Quedo pendiente a cualquier consulta.";

        const reglaCatalogoYFotosRean = consultaProductoFotoRean
          ? `${
              esCatalogoInicialRean
                ? `[INICIO DE CONVERSACIÓN — PRIMER CONTACTO REAL]: inicia EXACTAMENTE con este saludo: "${construirSaludoPresentacionCarolinaEcuador(ahoraRean)}". `
                : ""
            }${construirBloqueConsultaProductoFoto().trim()}`
          : preguntarFechaPrimeroRean
          ? `[INICIO DE CONVERSACIÓN — PRIMER CONTACTO REAL]: El chat inició en modo manual y todavía NO se ha saludado al cliente. ` +
            `1) Inicia EXACTAMENTE con este saludo según la hora real de Ecuador: "${construirSaludoPresentacionCarolinaEcuador(ahoraRean)}". ` +
            `2) ${construirBloquePreguntarFechaAntesDeOfrecer(
              (() => {
                if (canalEntrada !== "whatsapp") return null;
                const dispListaRean = evaluarDisponibilidadEntregaHoyEcuador(ahoraRean, tipoVentaRean);
                return construirListaFechasWhatsapp({
                  hoyIso: dispListaRean.hoyIso,
                  incluirHoy: dispListaRean.disponibleHoy,
                  cantidadFechas: 8,
                });
              })()
            ).trim()}`
          : esCatalogoInicialRean
          ? `[INICIO DE CONVERSACIÓN — PRIMER CONTACTO REAL]: El chat inició en modo manual y todavía NO se ha saludado ni mostrado catálogo al cliente. ` +
            `1) Inicia EXACTAMENTE con este saludo según la hora real de Ecuador: "${construirSaludoPresentacionCarolinaEcuador(ahoraRean)}"${tipoVentaRean === "CONDOLENCIAS" ? " (en condolencias, sin signos de exclamación ni emojis)" : ""}. ` +
            `2) Muestra MÁXIMO 3 opciones relevantes (${REGLA_ORDEN_RECOMENDACIONES_ARIA}) y OBLIGATORIAMENTE incluye la fotografía real de CADA producto en formato Markdown \`![Nombre exacto](URL_de_la_foto)\` seguido de una línea breve con su nombre y precio en USD (PROHIBIDO responder solo lista de texto con guiones sin fotos). ` +
            `3) Al final, en un bloque separado, comparte EXACTAMENTE este enlace de catálogo: "Le comparto nuestro catálogo web en el enlace 🔗👉🏼 ${urlCatalogoExactaRean}". ` +
            `4) Cierra con "${cierrePostCatalogoRean}" y NO incluyas todavía botones de fecha/horario ([BOTONES: Hoy | Deseo Reservar]) junto con las fotos del catálogo.`
          : (() => {
              const saludoRetornoRean = evaluarSaludoRetornoPorInactividad({
                ultimoMensajeBotEn: entrada.ultimoMensajeBotEn,
                ahora: ahoraRean,
                umbralHoras: 3,
              });
              return saludoRetornoRean.debeSaludarRetorno
                ? `OBLIGATORIO: pasaron ${Math.round(
                    saludoRetornoRean.horasInactivo
                  )} horas o cambió el día desde nuestra última respuesta — inicia SIEMPRE tu mensaje con "${
                    saludoRetornoRean.saludoCorto
                  }" en la primera línea antes de continuar (sin presentarte de nuevo desde cero ni reenviar catálogo).`
                : `Responde con naturalidad continuando exactamente desde el punto actual (sin saludar desde cero ni reenviar catálogo ya mostrado).`;
            })();

        const detalleObjetivoRean = textoPendienteConsolidado
          ? `respondas en conjunto los mensajes pendientes del cliente:\n"${textoPendienteConsolidado.slice(
              0,
              600
            )}"`
          : `retomes la conversación de forma cordial y breve (preguntando en qué le podemos servir o avanzando con el dato que falte para su pedido)`;

        let bloquePedidosRean = "";
        try {
          const { data: resPedidosRean } = await esquemaComercio.rpc(
            "com_fn_omnicanal_pedidos_cliente_chat",
            { p_negocio: neg, p_conversacion_id: entrada.conversacionId, p_token: null }
          );
          if (resPedidosRean?.ok && Array.isArray(resPedidosRean.pedidos)) {
            bloquePedidosRean =
              construirBloquePedidosClienteParaAria(resPedidosRean.pedidos as PedidoClienteChat[], {
                dominioWeb: dominioRean,
                codigoPedidoActual: entrada.datosVenta?.codigoPedido || null,
                codigoPedidoReciente: entrada.datosVenta?.pedidoAnteriorCodigo || null,
              }) +
              construirBloqueProformasEventosParaAria(
                Array.isArray(resPedidosRean.proformasEventos)
                  ? (resPedidosRean.proformasEventos as ProformaEventoClienteChat[])
                  : [],
                dominioRean
              );
          }
        } catch {
          // Sin bloque de pedidos si la migración aún no está aplicada.
        }

        promptRean =
          `${entrada.contextoParaAria}\n\n` +
          `[INSTRUCCIÓN DE REANUDACIÓN: Un vendedor acaba de confirmar que retomes este chat y ${detalleObjetivoRean}. ${reglaCatalogoYFotosRean} Si incluyes [BOTONES: ...], NO agregues texto ni preguntas debajo de la línea de botones.]` +
          bloqueTipoVentaRean +
          bloqueInmediataRean +
          bloquePedidosRean +
          `\n\n${reglasWa}`;
        }
      }
    }

    const preparacionReanMs = Date.now() - inicioReanMs;
    const inicioRpcReanMs = Date.now();
    let { data: rpcRean, error: errRean } = await esquemaComercio.rpc(
      "com_fn_omnicanal_reanudar_ia_con_resumen",
      {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_contexto_para_aria: entrada.contextoParaAria,
        p_resumen_ejecutivo: entrada.resumenEjecutivo,
        p_responder_pendiente: debeInvocarAriaAhora,
        p_prompt_pendiente: promptRean,
        p_mensaje_directo: mensajeDirectoLimpio || null,
        // Con mensaje directo: su imagen. Sin mensaje directo: la foto del cliente, para que ARIA la vea.
        p_imagen_url: mensajeDirectoLimpio
          ? imagenDirectaLimpia || null
          : imagenDirectaLimpia || imagenClienteRean || null,
        p_clasificacion_pedido: clasificacionDirectaRean || null,
        p_forzar_respuesta: Boolean(entrada.forzarRespuestaPendiente),
      }
    );

    // Si producción aún no tiene `p_forzar_respuesta`, reintentar sin ese parámetro.
    if (errRean && /PGRST202|Could not find the function/i.test(errRean.message || "")) {
      const retrySinForzar = await esquemaComercio.rpc("com_fn_omnicanal_reanudar_ia_con_resumen", {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_contexto_para_aria: entrada.contextoParaAria,
        p_resumen_ejecutivo: entrada.resumenEjecutivo,
        p_responder_pendiente: debeInvocarAriaAhora,
        p_prompt_pendiente: promptRean,
        p_mensaje_directo: mensajeDirectoLimpio || null,
        p_imagen_url: mensajeDirectoLimpio
          ? imagenDirectaLimpia || null
          : imagenDirectaLimpia || imagenClienteRean || null,
        p_clasificacion_pedido: clasificacionDirectaRean || null,
      });
      rpcRean = retrySinForzar.data;
      errRean = retrySinForzar.error;
    }

    // Fallback retrocompatible si el RPC en producción aún no tiene los parámetros p_imagen_url/p_clasificacion_pedido
    if (errRean && /PGRST202|Could not find the function/i.test(errRean.message || "")) {
      const retryRean = await esquemaComercio.rpc(
        "com_fn_omnicanal_reanudar_ia_con_resumen",
        {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
          p_contexto_para_aria: entrada.contextoParaAria,
          p_resumen_ejecutivo: entrada.resumenEjecutivo,
          p_responder_pendiente: debeInvocarAriaAhora,
          p_prompt_pendiente: promptRean,
          p_mensaje_directo: mensajeDirectoLimpio || null,
        }
      );
      rpcRean = retryRean.data;
      errRean = retryRean.error;
    }

    // Fallback seguro si la migración todavía no fue aplicada en Supabase
    if (errRean && /PGRST202|Could not find the function/i.test(errRean.message || "")) {
      const { data: rpcUpd, error: errUpd } = await esquemaComercio.rpc(
        "com_fn_omnicanal_actualizar_conversacion",
        {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
          p_nuevo_estado: "BOT_ACTIVO",
        }
      );
      if (errUpd || !rpcUpd?.ok) {
        return {
          ok: false,
          error: errUpd?.message || rpcUpd?.error || "No se pudo reactivar IA.",
        };
      }
      return { ok: true, respondioPendiente: false, envioMensajeDirecto: false, respuestaAria: null };
    }

    console.info(
      JSON.stringify({
        evento: "reanudar_ia_tiempos",
        modo: modoEfectivo,
        invocaAria: debeInvocarAriaAhora,
        preparacionMs: preparacionReanMs,
        rpcReanudarMs: Date.now() - inicioRpcReanMs,
        totalMs: Date.now() - inicioReanMs,
        ok: Boolean(!errRean && rpcRean?.ok),
      })
    );

    if (errRean || !rpcRean?.ok) {
      return {
        ok: false,
        error: errRean?.message || rpcRean?.error || "No se pudo confirmar la reanudación de IA.",
      };
    }

    const ahoraIso = new Date().toISOString();
    const esPrivado =
      rpcRean.visibilidad === "SOLO_ADMIN" || rpcRean.visibilidad === "SOLO_TITULAR";
    const canalReal = String(rpcRean.canal || "whatsapp");
    const textoNota =
      `▶ IA reanudada tras revisión humana.\n${entrada.resumenEjecutivo}` +
      (mensajeDirectoLimpio
        ? `\n• Mensaje enviado para retomar: "${mensajeDirectoLimpio.slice(0, 180)}"`
        : "");

    await emitirBroadcastServidorOmnicanal(
      supabase,
      neg,
      "actividad_chat_web",
      {
        eventoId: `rean-nota-${Date.now()}`,
        claveHilo: String(rpcRean.claveHilo || ""),
        conversacionId: String(rpcRean.conversacionId || entrada.conversacionId),
        canal: canalReal,
        fase: "NOTA_INTERNA",
        contenido: textoNota,
        autorNombre: "Traspaso a IA · Resumen",
        remitenteNombre: String(rpcRean.remitenteNombre || "Cliente"),
        remitenteTelefono: rpcRean.remitenteTelefono ? String(rpcRean.remitenteTelefono) : null,
        estadoAtencion: "BOT_ACTIVO",
        datosVentaParcial: {
          alertaAtencionHumanaRevisada: true,
          alertaRevisionHumanaRevisada: true,
        },
        creadoEn: ahoraIso,
      },
      esPrivado
    );

    const respondioPendiente = Boolean(rpcRean.respondioPendiente);
    const envioMensajeDirecto = Boolean(rpcRean.envioMensajeDirecto);
    const yaRespondido = Boolean(rpcRean.yaRespondido);
    const respuestaAria = rpcRean.respuestaAria ? String(rpcRean.respuestaAria) : null;

    if (envioMensajeDirecto && mensajeDirectoLimpio) {
      await emitirBroadcastServidorOmnicanal(
        supabase,
        neg,
        "actividad_chat_web",
        {
          eventoId: String(rpcRean.mensajeAriaId || `rean-dir-${Date.now()}`),
          claveHilo: String(rpcRean.claveHilo || ""),
          conversacionId: String(rpcRean.conversacionId || entrada.conversacionId),
          canal: canalReal,
          fase: "RESPUESTA_ARIA",
          contenido: mensajeDirectoLimpio,
          ...(imagenDirectaLimpia ? { imagenUrl: imagenDirectaLimpia } : {}),
          autorNombre: String(rpcRean.autorAria || "Carolina · ARIA"),
          remitenteNombre: String(rpcRean.remitenteNombre || "Cliente"),
          remitenteTelefono: rpcRean.remitenteTelefono ? String(rpcRean.remitenteTelefono) : null,
          estadoAtencion: "BOT_ACTIVO",
          ...(clasificacionDirectaRean
            ? { datosVentaParcial: { clasificacionPedido: clasificacionDirectaRean } }
            : {}),
          creadoEn: new Date().toISOString(),
        },
        esPrivado
      );
    } else if (respondioPendiente && respuestaAria) {
      await emitirBroadcastServidorOmnicanal(
        supabase,
        neg,
        "actividad_chat_web",
        {
          eventoId: String(rpcRean.mensajeAriaId || `rean-msg-${Date.now()}`),
          claveHilo: String(rpcRean.claveHilo || ""),
          conversacionId: String(rpcRean.conversacionId || entrada.conversacionId),
          canal: canalReal,
          fase: "RESPUESTA_ARIA",
          contenido: respuestaAria,
          autorNombre: String(rpcRean.autorAria || "Carolina · ARIA"),
          remitenteNombre: String(rpcRean.remitenteNombre || "Cliente"),
          remitenteTelefono: rpcRean.remitenteTelefono ? String(rpcRean.remitenteTelefono) : null,
          estadoAtencion: "BOT_ACTIVO",
          creadoEn: new Date().toISOString(),
        },
        esPrivado
      );
    }

    // Se pidió que Carolina respondiera lo pendiente y no lo hizo (ARIA no disponible, error, etc.).
    const iaNoRespondio =
      Boolean(entrada.responderPendiente) && !respondioPendiente && !envioMensajeDirecto && !yaRespondido;
    if (iaNoRespondio) {
      console.warn(
        "[reanudar-ia] Carolina no respondió el pendiente",
        JSON.stringify({ conversacionId: entrada.conversacionId, rpc: rpcRean })
      );
    }

    return {
      ok: true,
      respondioPendiente,
      envioMensajeDirecto,
      yaRespondido,
      respuestaAria,
      iaNoRespondio,
      errorAria: rpcRean.errorAria ? String(rpcRean.errorAria) : null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo confirmar la reanudación de IA.",
    };
  }
}

/**
 * Permite a un Administrador validar un comprobante de pago por transferencia en el Chat Omnicanal,
 * marcando el pedido como PAGADO y disparando automáticamente el seguimiento post-pago
 * (solicitud de quién recibe + tarjeta de dedicatoria, o confirmación final de coordinación).
 */
export async function validarPagoTransferenciaAdminOmnicanalAction(entrada: {
  negocio: string;
  conversacionId: string;
  referencia?: string | null;
  /** false: confirma el pago sin escribirle al cliente (por defecto true) */
  enviarMensajeCliente?: boolean;
  /** Imagen del comprobante guardada como recibo del pago */
  comprobanteUrl?: string | null;
}): Promise<
  | {
      ok: true;
      conversacionId: string;
      mensajePostPago: string;
      faltanDatosPostPago: boolean;
      mensajeEnviado: boolean;
      /** Segundo mensaje (enlace de la tarjeta), si corresponde */
      mensajeTarjeta: string | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      return { ok: false, error: "Debes iniciar sesión como Administrador para validar pagos." };
    }

    const esquemaComercio = supabase.schema("comun_comercio") as any;

    // Antes de confirmar pago, asegurar orden vinculada con tarjeta editable (/tarjeta-editar/<token>)
    // usando RPCs SECURITY DEFINER (funciona en Vercel sin requerir SUPABASE_SERVICE_ROLE_KEY)
    // tanto para Condolencias (CONDOLENCIAS_PLANA) como para Pedidos en general (DIPTICO).
    let urlTarjetaEditableGenerada: string | null = null;
    let codigoPedidoGenerado: string | null = null;
    try {
      const { data: ctxPago } = await esquemaComercio.rpc(
        "com_fn_omnicanal_obtener_datos_para_confirmar_pago",
        {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
        }
      );

      if (ctxPago?.ok) {
        const dvPrev =
          ctxPago.datosVenta && typeof ctxPago.datosVenta === "object"
            ? (ctxPago.datosVenta as DatosVentaConversacion)
            : {};
        const histPrev: Array<Pick<MensajeOmnicanal, "origen" | "contenido">> = Array.isArray(
          ctxPago.mensajesRecientes
        )
          ? ctxPago.mensajesRecientes.map((r: any) => ({
              origen: String(r?.origen || "CLIENTE") as MensajeOmnicanal["origen"],
              contenido: String(r?.contenido || ""),
            }))
          : [];

        const tipoVentaPrev = clasificarTipoVentaOmnicanal({
          datosVenta: dvPrev,
          mensajes: histPrev,
        });

        if (tipoVentaPrev !== "EVENTOS" && !dvPrev.urlTarjetaVirtual?.trim()) {
          let tokenVistaTarjeta: string | null = ctxPago.tarjetaTokenExistente
            ? String(ctxPago.tarjetaTokenExistente).trim() || null
            : null;
          if (dvPrev.codigoPedido?.trim()) {
            codigoPedidoGenerado = dvPrev.codigoPedido.trim();
          }

          if (!tokenVistaTarjeta) {
            const { crearOActualizarPedidoOperadorAction } = await import(
              "./acciones-operaciones-taller"
            );
            const hoyEc = new Date().toLocaleDateString("sv-SE", {
              timeZone: "America/Guayaquil",
            });
            const resumenProd = (dvPrev.producto || "").trim() || "Arreglo Floral";
            const totalCalc = calcularTotalDatosVenta(dvPrev);
            const dedicatoriaComp = [
              dvPrev.dedicatoriaTarjeta?.trim(),
              dvPrev.firmaTarjeta?.trim() ? `— ${dvPrev.firmaTarjeta.trim()}` : null,
            ]
              .filter(Boolean)
              .join("\n");

            const resOrd = await crearOActualizarPedidoOperadorAction({
              negocio: neg,
              origenTipo: "MANUAL_ADMIN",
              clasificacionPedido: tipoVentaPrev,
              conversacionId: entrada.conversacionId,
              enviarATaller: true,
              enviarSegunFecha: true,
              fechaEntrega: dvPrev.fechaEntrega?.trim() || hoyEc,
              franjaHoraria: dvPrev.franjaHora?.trim() || undefined,
              horaEspecifica: dvPrev.horaExacta?.trim() || undefined,
              productoResumen: resumenProd,
              fotoReferenciaUrl: dvPrev.fotoReferenciaUrl?.trim() || undefined,
              extras: dvPrev.extras?.trim() || undefined,
              clienteSolicita:
                dvPrev.nombreCliente?.trim() ||
                String(ctxPago.remitenteNombre || "Cliente WhatsApp"),
              clienteTelefono: ctxPago.remitenteTelefono
                ? String(ctxPago.remitenteTelefono)
                : undefined,
              destinatarioFallecido: dvPrev.quienRecibe?.trim() || undefined,
              salaServicio:
                tipoVentaPrev === "CONDOLENCIAS" ? dvPrev.salaServicio?.trim() || undefined : undefined,
              ubicacionEntrega:
                [dvPrev.sector?.trim(), dvPrev.direccionReferencia?.trim()]
                  .filter(Boolean)
                  .join(" · ") || undefined,
              sectorReparto: dvPrev.sectorReparto?.trim() || undefined,
              enlaceMapa: dvPrev.ubicacionUrl?.trim() || undefined,
              dedicatoria: dedicatoriaComp || undefined,
              tarjetaTipo: tipoVentaPrev === "CONDOLENCIAS" ? "CONDOLENCIAS_PLANA" : "DIPTICO",
              observaciones: componerObservacionesTallerDatosVenta(dvPrev) || undefined,
              instruccionesEntrega: dvPrev.notasEntrega?.trim() || undefined,
              precioProductoUsd:
                dvPrev.precioProducto != null && Number.isFinite(Number(dvPrev.precioProducto))
                  ? Number(dvPrev.precioProducto)
                  : undefined,
              precioExtrasUsd:
                dvPrev.precioExtras != null && Number.isFinite(Number(dvPrev.precioExtras))
                  ? Number(dvPrev.precioExtras)
                  : undefined,
              costoEnvioUsd:
                dvPrev.costoEnvio != null && Number.isFinite(Number(dvPrev.costoEnvio))
                  ? Number(dvPrev.costoEnvio)
                  : undefined,
              totalUsd: totalCalc > 0 ? totalCalc : undefined,
              estadoPago: "PAGADO",
            });

            if (resOrd.ok && resOrd.ordenId) {
              codigoPedidoGenerado = resOrd.codigo;
              const { data: resTok } = await esquemaComercio.rpc(
                "com_fn_omnicanal_obtener_tarjeta_token_orden",
                {
                  p_negocio: neg,
                  p_orden_id: resOrd.ordenId,
                }
              );
              if (resTok?.ok && resTok?.tarjetaToken) {
                tokenVistaTarjeta = String(resTok.tarjetaToken).trim();
              }
            }
          }

          if (tokenVistaTarjeta) {
            const { generarTokenEdicionTarjetaServidor } = await import("./token-orden-firmada");
            const tokEd = generarTokenEdicionTarjetaServidor(tokenVistaTarjeta);
            const dominioTarj =
              neg === "margaritas" ? "https://margaritas-web.vercel.app" : "https://www.tinkay.net";
            urlTarjetaEditableGenerada = `${dominioTarj}/tarjeta-editar/${encodeURIComponent(tokEd)}`;
          }
        }
      }
    } catch {
      // No bloquear validación de pago si falla la generación opcional del enlace editable
    }

    const enviarMensaje = entrada.enviarMensajeCliente !== false;
    const comprobanteUrl = entrada.comprobanteUrl?.trim() || null;
    let { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_confirmar_pago_chat_y_postpago",
      {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_proforma_id: null,
        p_metodo: "TRANSFERENCIA_ADMIN",
        p_referencia: entrada.referencia?.trim() || null,
        p_desde_webhook_plux: false,
        p_url_tarjeta_editable: urlTarjetaEditableGenerada,
        p_codigo_pedido: codigoPedidoGenerado,
        p_enviar_mensaje: enviarMensaje,
        p_comprobante_url: comprobanteUrl,
      }
    );

    // Sin la migración 20261230000002 no se puede confirmar en silencio: no enviar nada.
    if (error && esFuncionRpcPendienteMigracion(error.message) && !enviarMensaje) {
      return {
        ok: false,
        error:
          "Falta aplicar la migración para confirmar el pago sin enviar mensaje al cliente.",
      };
    }

    if (error && esFuncionRpcPendienteMigracion(error.message)) {
      const intentoSinOpcion = await esquemaComercio.rpc(
        "com_fn_omnicanal_confirmar_pago_chat_y_postpago",
        {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
          p_proforma_id: null,
          p_metodo: "TRANSFERENCIA_ADMIN",
          p_referencia: entrada.referencia?.trim() || null,
          p_desde_webhook_plux: false,
          p_url_tarjeta_editable: urlTarjetaEditableGenerada,
          p_codigo_pedido: codigoPedidoGenerado,
        }
      );
      data = intentoSinOpcion.data;
      error = intentoSinOpcion.error;
    }

    if (error && esFuncionRpcPendienteMigracion(error.message)) {
      const fallbackPago = await esquemaComercio.rpc(
        "com_fn_omnicanal_confirmar_pago_chat_y_postpago",
        {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
          p_proforma_id: null,
          p_metodo: "TRANSFERENCIA_ADMIN",
          p_referencia: entrada.referencia?.trim() || null,
          p_desde_webhook_plux: false,
        }
      );
      data = fallbackPago.data;
      error = fallbackPago.error;
    }

    if (error || !data?.ok) {
      return {
        ok: false,
        error: error?.message || data?.error || "No se pudo validar el pago por transferencia.",
      };
    }

    const mensajeEnviado = data.mensajeEnviado !== false && enviarMensaje;
    if (mensajeEnviado) {
    await emitirBroadcastServidorOmnicanal(
      supabase,
      neg,
      "actividad_chat_web",
      {
        eventoId: String(data.mensajeId || `pago-ok-${Date.now()}`),
        claveHilo: String(data.claveHilo || ""),
        conversacionId: String(data.conversacionId || entrada.conversacionId),
        canal: "whatsapp",
        fase: "RESPUESTA_ARIA",
        contenido: String(data.mensajePostPago || ""),
        autorNombre: "Tinkay · Confirmación de Pago",
        remitenteNombre: "Cliente",
        estadoAtencion: "BOT_ACTIVO",
        datosVentaParcial: {
          ...(data.tipoVenta ? { clasificacionPedido: String(data.tipoVenta) } : {}),
          ...(urlTarjetaEditableGenerada ? { urlTarjetaVirtual: urlTarjetaEditableGenerada } : {}),
          ...(codigoPedidoGenerado ? { codigoPedido: codigoPedidoGenerado } : {}),
          estadoCobro: "PAGADO",
          comprobantePendienteValidacion: false,
          alertaAtencionHumanaRevisada: true,
        },
        creadoEn: new Date().toISOString(),
      },
      false
    );

    if (data.mensajeTarjeta && String(data.mensajeTarjeta).trim()) {
      await emitirBroadcastServidorOmnicanal(
        supabase,
        neg,
        "actividad_chat_web",
        {
          eventoId: String(data.mensajeTarjetaId || `pago-tarj-${Date.now()}`),
          claveHilo: String(data.claveHilo || ""),
          conversacionId: String(data.conversacionId || entrada.conversacionId),
          canal: "whatsapp",
          fase: "RESPUESTA_ARIA",
          contenido: String(data.mensajeTarjeta),
          autorNombre: "Tinkay · Confirmación de Pago",
          remitenteNombre: "Cliente",
          estadoAtencion: "BOT_ACTIVO",
          creadoEn: new Date().toISOString(),
        },
        false
      );
    }

    }

    return {
      ok: true,
      conversacionId: String(data.conversacionId || entrada.conversacionId),
      mensajePostPago: String(data.mensajePostPago || ""),
      faltanDatosPostPago: Boolean(data.faltanDatosPostPago),
      mensajeEnviado,
      mensajeTarjeta: data.mensajeTarjeta ? String(data.mensajeTarjeta) : null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error validando pago por transferencia.",
    };
  }
}

export async function obtenerEstadisticasRespuestasYClicsAction(
  negocio: string,
  dias?: number | null
): Promise<{ ok: true; estadisticas: EstadisticasRespuestasYClicsOmnicanal } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_estadisticas_respuestas_y_clics",
      {
        p_negocio: neg,
        p_dias: typeof dias === "number" && Number.isFinite(dias) ? Math.max(0, Math.round(dias)) : null,
      }
    );

    if (error || !data?.ok) {
      return {
        ok: false,
        error: error?.message || data?.error || "No se pudieron obtener las estadísticas de clics.",
      };
    }

    return {
      ok: true,
      estadisticas: {
        totales: {
          usosTotales: Number(data.totales?.usosTotales) || 0,
          enlacesEnviados: Number(data.totales?.enlacesEnviados) || 0,
          clicsReales: Number(data.totales?.clicsReales) || 0,
          enlacesConClic: Number(data.totales?.enlacesConClic) || 0,
          ctrPorcentaje: Number(data.totales?.ctrPorcentaje) || 0,
        },
        topRespuestas: Array.isArray(data.topRespuestas) ? data.topRespuestas : [],
        ultimosClics: Array.isArray(data.ultimosClics) ? data.ultimosClics : [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error consultando estadísticas de clics.",
    };
  }
}

export async function registrarClicEnlaceRastreablePublicoAction(entrada: {
  codigo: string;
  userAgent?: string | null;
  referer?: string | null;
  emitirBroadcast?: boolean;
}): Promise<{
  ok: boolean;
  urlDestino?: string;
  negocio?: string;
  conversacionId?: string | null;
  claveHilo?: string | null;
  remitenteNombre?: string | null;
  mensajeNota?: MensajeOmnicanal | null;
}> {
  try {
    const cod = String(entrada.codigo || "").trim().toLowerCase();
    if (!/^[a-z0-9]{6,24}$/.test(cod)) {
      return { ok: false };
    }

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const esBot = esUserAgentBotPreview(entrada.userAgent);

    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_registrar_clic_enlace", {
      p_codigo: cod,
      p_es_bot: esBot,
      p_user_agent: entrada.userAgent ? String(entrada.userAgent).slice(0, 400) : null,
      p_referer: entrada.referer ? String(entrada.referer).slice(0, 400) : null,
    });

    if (error || !data?.ok || !data?.urlDestino) {
      return { ok: false };
    }

    const res = {
      ok: true,
      urlDestino: String(data.urlDestino),
      negocio: data.negocio ? String(data.negocio) : "tinkay",
      conversacionId: data.conversacionId ? String(data.conversacionId) : null,
      claveHilo: data.claveHilo ? String(data.claveHilo) : null,
      remitenteNombre: data.remitenteNombre ? String(data.remitenteNombre) : null,
      mensajeNota: (data.mensajeNota as MensajeOmnicanal) ?? null,
    };

    if (entrada.emitirBroadcast && res.mensajeNota && res.conversacionId) {
      await emitirBroadcastNotaClicEnlace(res);
    }

    return res;
  } catch {
    return { ok: false };
  }
}

export async function emitirBroadcastNotaClicEnlace(datos: {
  negocio?: string;
  conversacionId?: string | null;
  claveHilo?: string | null;
  remitenteNombre?: string | null;
  mensajeNota?: MensajeOmnicanal | null;
}): Promise<void> {
  if (!datos.mensajeNota || !datos.conversacionId) return;
  try {
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    await emitirBroadcastServidorOmnicanal(
      supabase,
      normalizarNegocioComercio(datos.negocio || "tinkay"),
      "actividad_chat_web",
      {
        eventoId: String(datos.mensajeNota.id),
        claveHilo: datos.claveHilo || "",
        conversacionId: datos.conversacionId,
        canal: "whatsapp",
        fase: "NOTA_INTERNA",
        contenido: datos.mensajeNota.contenido,
        autorNombre: datos.mensajeNota.autorNombre || "Enlace",
        remitenteNombre: datos.remitenteNombre || "Cliente",
        estadoAtencion: "EN_ATENCION_ASESORA",
        detalleMensaje: datos.mensajeNota.detalle ?? {},
        creadoEn: datos.mensajeNota.creadoEn || new Date().toISOString(),
      },
      false
    );
  } catch {
    // Silencioso para no afectar la redirección pública
  }
}

export interface EnlaceCompartidoChatInfo {
  id: string;
  token: string;
  incluirNotasInternas: boolean;
  ocultarTelefono: boolean;
  expiraEn: string | null;
  creadoEn: string;
  creadoPorNombre: string | null;
  accesosConteo: number;
  ultimoAccesoEn: string | null;
}

export interface MensajeChatCompartidoPublico {
  id: string;
  origen: "CLIENTE" | "BOT_ARIA" | "ASESORA_HUMANA" | "NOTA_INTERNA" | string;
  autorNombre: string;
  contenido: string;
  tipoContenido: string;
  estadoEntrega: string;
  creadoEn: string;
  imagenUrl: string | null;
  imagenesUrls: string[];
  audioUrl: string | null;
  documentoUrl: string | null;
  documentoNombre: string | null;
}

export interface DatosChatCompartidoPublico {
  enlace: {
    expiraEn: string | null;
    creadoEn: string;
    creadoPorNombre: string | null;
    incluirNotasInternas: boolean;
    ocultarTelefono: boolean;
  };
  conversacion: {
    id: string;
    negocio: string;
    canal: string;
    remitenteNombre: string;
    remitenteTelefono: string | null;
    estadoAtencion: string;
    creadoEn: string;
    ultimoMensajeEn: string | null;
    resumenPedido?: {
      producto?: string;
      fechaEntrega?: string;
      franjaHora?: string;
      sector?: string;
      estadoCobro?: string;
      codigoPedido?: string;
    };
  };
  mensajes: MensajeChatCompartidoPublico[];
}

export async function gestionarEnlaceCompartidoChatAction(entrada: {
  negocio: string;
  conversacionId: string;
  accion: "OBTENER" | "CREAR_O_RENOVAR" | "REVOCAR";
  expiraHoras?: number | null;
  incluirNotasInternas?: boolean;
  ocultarTelefono?: boolean;
}): Promise<
  | { ok: true; enlace: EnlaceCompartidoChatInfo | null; revocado?: boolean }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_gestionar_enlace_compartido",
      {
        p_negocio: neg,
        p_conversacion_id: entrada.conversacionId,
        p_accion: entrada.accion,
        p_expira_horas:
          entrada.expiraHoras === undefined ? 168 : entrada.expiraHoras,
        p_incluir_notas_internas: Boolean(entrada.incluirNotasInternas),
        p_ocultar_telefono: Boolean(entrada.ocultarTelefono),
      }
    );

    if (error || !data?.ok) {
      return {
        ok: false,
        error: error?.message || data?.error || "No se pudo gestionar el enlace compartido.",
      };
    }

    return {
      ok: true,
      enlace: (data.enlace as EnlaceCompartidoChatInfo | null) ?? null,
      revocado: Boolean(data.revocado),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al gestionar el enlace compartido.",
    };
  }
}

export async function obtenerChatCompartidoPublicoAction(
  token: string
): Promise<{ ok: true; datos: DatosChatCompartidoPublico } | { ok: false; error: string }> {
  try {
    const tokenLimpio = String(token || "").trim();
    if (tokenLimpio.length < 24) {
      return { ok: false, error: "Enlace de chat no válido." };
    }
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquemaComercio.rpc(
      "com_fn_omnicanal_obtener_chat_compartido_publico",
      {
        p_token: tokenLimpio,
      }
    );

    if (error || !data?.ok) {
      return {
        ok: false,
        error: data?.error || error?.message || "Este enlace compartido no está disponible.",
      };
    }

    const mensajesRaw = Array.isArray(data.mensajes) ? data.mensajes : [];
    const mensajes: MensajeChatCompartidoPublico[] = mensajesRaw.map((m: any) => ({
      id: String(m.id || ""),
      origen: String(m.origen || "CLIENTE"),
      autorNombre: String(m.autorNombre || ""),
      contenido: String(m.contenido || ""),
      tipoContenido: String(m.tipoContenido || "TEXTO"),
      estadoEntrega: String(m.estadoEntrega || "ENTREGADO"),
      creadoEn: String(m.creadoEn || ""),
      imagenUrl: m.imagenUrl ? String(m.imagenUrl) : null,
      imagenesUrls: Array.isArray(m.imagenesUrls)
        ? m.imagenesUrls.map((u: unknown) => String(u)).filter(Boolean)
        : [],
      audioUrl: m.audioUrl ? String(m.audioUrl) : null,
      documentoUrl: m.documentoUrl ? String(m.documentoUrl) : null,
      documentoNombre: m.documentoNombre ? String(m.documentoNombre) : null,
    }));

    return {
      ok: true,
      datos: {
        enlace: data.enlace,
        conversacion: data.conversacion,
        mensajes,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo cargar el chat compartido.",
    };
  }
}






// =====================================================================================
// Pedidos del cliente desde el panel de chats y seguimiento público
// =====================================================================================

/** Pedidos del cliente de un chat (vinculados al chat o con el mismo teléfono). */
export async function obtenerPedidosClienteChatAction(entrada: {
  negocio: string;
  conversacionId: string;
}): Promise<
  | { ok: true; pedidos: PedidoClienteChat[]; codigoPedidoActual: string | null }
  | { ok: false; error: string }
> {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(String(entrada.conversacionId || ""))) {
      return { ok: true, pedidos: [], codigoPedidoActual: null };
    }
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_pedidos_cliente_chat", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_token: null,
    });
    if (error || !data?.ok) {
      return { ok: false, error: error?.message || data?.error || "No se pudieron cargar los pedidos." };
    }
    const pedidosChat = normalizarPedidosClienteChat(
      Array.isArray(data.pedidos) ? (data.pedidos as PedidoClienteChat[]) : []
    );
    // Fotos del arreglo y de la tarjeta que tomó el taller (para enviarlas al cliente).
    const idsOrdenes = pedidosChat
      .map((p) => String(p.ordenId || ""))
      .filter((id) => /^[0-9a-f-]{36}$/i.test(id));
    if (idsOrdenes.length > 0) {
      try {
        const { data: filasFotos } = await esquemaComercio
          .from("com_orden_taller")
          .select("ota_id, fotos:ota_detalle_orden->fotos_taller")
          .in("ota_id", idsOrdenes);
        const { normalizarFotosTallerPedido } = await import("./fotos-taller");
        const fotosPorOrden = new Map<string, ReturnType<typeof normalizarFotosTallerPedido>>();
        for (const f of (filasFotos ?? []) as any[]) {
          const fotos = normalizarFotosTallerPedido(f.fotos);
          if (fotos) fotosPorOrden.set(String(f.ota_id), fotos);
        }
        for (const p of pedidosChat) {
          const fotos = p.ordenId ? fotosPorOrden.get(String(p.ordenId)) : null;
          if (fotos) p.fotosTaller = fotos;
        }
      } catch {
        // Sin fotos: los pedidos se muestran igual
      }
    }
    return {
      ok: true,
      pedidos: pedidosChat,
      codigoPedidoActual: data.codigoPedidoActual ? String(data.codigoPedidoActual) : null,
    };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}

/**
 * Inicia un pedido nuevo en el chat: vacía los campos de venta y deja el pedido anterior
 * vinculado al cliente hasta su entrega.
 */
export async function iniciarNuevoPedidoChatAction(entrada: {
  negocio: string;
  conversacionId: string;
  motivo?: string | null;
}): Promise<
  | { ok: true; datosVenta: DatosVentaConversacion; pedidoAnteriorCodigo: string | null }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) return { ok: false, error: "Debes iniciar sesión." };
    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const { data, error } = await esquemaComercio.rpc("com_fn_omnicanal_iniciar_nuevo_pedido_chat", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_token: null,
      p_motivo: entrada.motivo?.trim() || "Iniciado desde el panel",
    });
    if (error || !data?.ok) {
      return { ok: false, error: error?.message || data?.error || "No se pudo iniciar el pedido nuevo." };
    }
    let datosNuevos: DatosVentaConversacion = (data.datosVenta as DatosVentaConversacion) || {};
    // Marca el inicio del pedido nuevo: los mensajes anteriores no vuelven a llenar los campos.
    if (!datosNuevos.pedidoIniciadoEn) {
      datosNuevos = { ...datosNuevos, pedidoIniciadoEn: new Date().toISOString() };
      try {
        const { data: resG } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_datos_venta", {
          p_negocio: neg,
          p_conversacion_id: entrada.conversacionId,
          p_datos_venta: datosNuevos,
        });
        if (resG?.ok && resG.datosVenta) datosNuevos = resG.datosVenta as DatosVentaConversacion;
      } catch {
        // La nota interna de "pedido nuevo" también sirve como inicio
      }
    }
    return {
      ok: true,
      datosVenta: datosNuevos,
      pedidoAnteriorCodigo: data.pedidoAnteriorCodigo ? String(data.pedidoAnteriorCodigo) : null,
    };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}

/**
 * Carga un pedido del cliente en los Campos de Venta para editarlo desde el chat. Los cambios
 * se sincronizan a ese mismo pedido (Pedidos y Taller). Si había un pedido nuevo sin enviar,
 * sus campos quedan guardados para volver a ellos.
 */
export async function cargarPedidoEnChatAction(entrada: {
  negocio: string;
  conversacionId: string;
  codigo: string;
  /** true = toma los datos del pedido (incluso entregado) como plantilla de un pedido NUEVO sin tocar el original. */
  comoNuevoPedido?: boolean;
}): Promise<{ ok: true; datosVenta: DatosVentaConversacion } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const codigo = String(entrada.codigo || "").trim().toUpperCase();
    const comoNuevo = Boolean(entrada.comoNuevoPedido);
    if (!codigo || !/^[0-9a-f-]{36}$/i.test(String(entrada.conversacionId || ""))) {
      return { ok: false, error: "Pedido no válido." };
    }
    const { crearClienteServidor, crearClienteAdmin } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) return { ok: false, error: "Debes iniciar sesión." };
    const esquemaComercio = supabase.schema("comun_comercio") as any;

    // El pedido debe ser de este cliente (por chat o teléfono). Si es edición directa, debe seguir abierto.
    const { data: resLista } = await esquemaComercio.rpc("com_fn_omnicanal_pedidos_cliente_chat", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_token: null,
    });
    if (!resLista?.ok) return { ok: false, error: resLista?.error || "No se pudieron leer los pedidos." };
    const pedidoLista = normalizarPedidosClienteChat(
      Array.isArray(resLista.pedidos) ? (resLista.pedidos as PedidoClienteChat[]) : []
    ).find((p) => p.codigo === codigo);
    if (!pedidoLista) return { ok: false, error: `El pedido ${codigo} no es de este cliente.` };
    if (!comoNuevo && !pedidoLista.pendiente) {
      return { ok: false, error: `El pedido ${codigo} ya fue entregado; usa «En nuevo pedido» para repetirlo.` };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const [{ data: orden }, { data: cnv }] = await Promise.all([
      db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("*")
        .eq("ota_codigo", codigo)
        .is("ota_eliminado_en", null)
        .maybeSingle(),
      db
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select("cnv_detalle_conversacion")
        .eq("cnv_id", entrada.conversacionId)
        .maybeSingle(),
    ]);
    if (!orden?.ota_id) return { ok: false, error: `No se encontró el pedido ${codigo}.` };

    const actual: DatosVentaConversacion =
      (cnv?.cnv_detalle_conversacion?.datos_venta as DatosVentaConversacion) || {};
    const { borradorPedidoNuevo: borradorPrevio, ...actualSinBorrador } = actual;
    const borrador =
      !actual.codigoPedido && datosVentaTienenPedido(actualSinBorrador)
        ? actualSinBorrador
        : borradorPrevio ?? null;

    const desdeOrden = construirDatosVentaDesdeOrdenTaller(orden);
    let datosVenta: DatosVentaConversacion;
    if (comoNuevo) {
      const {
        codigoPedido: _c,
        fechaEntrega: _f,
        franjaHora: _fr,
        horaExacta: _he,
        estadoCobro: _ec,
        pagoConfirmadoEn: _pc,
        pagoSolicitadoEn: _ps,
        pagoMetodoConfirmado: _pm,
        linkPagoToken: _lt,
        linkPagoTotal: _ltt,
        urlTarjetaVirtual: _ut,
        ...plantillaNueva
      } = desdeOrden;
      datosVenta = {
        ...plantillaNueva,
        nombreCliente: actual.nombreCliente || desdeOrden.nombreCliente,
        estadoCobro: "COTIZANDO",
        pedidoIniciadoEn: new Date().toISOString(),
        pedidoAnteriorCodigo: codigo,
        ...((actual as Record<string, unknown>).alertaMultiplesLineasNotificada
          ? {
              alertaMultiplesLineasNotificada: (actual as Record<string, unknown>)
                .alertaMultiplesLineasNotificada,
            }
          : {}),
        alertaAtencionHumanaRevisada: true,
        alertaRevisionHumanaRevisada: true,
      };
    } else {
      datosVenta = {
        ...desdeOrden,
        nombreCliente: actual.nombreCliente || desdeOrden.nombreCliente,
        codigoPedido: codigo,
        pedidoIniciadoEn: new Date().toISOString(),
        ...(actual.pedidoAnteriorCodigo && actual.pedidoAnteriorCodigo !== codigo
          ? { pedidoAnteriorCodigo: actual.pedidoAnteriorCodigo }
          : {}),
        ...(borrador ? { borradorPedidoNuevo: borrador } : {}),
        ...((actual as Record<string, unknown>).alertaMultiplesLineasNotificada
          ? {
              alertaMultiplesLineasNotificada: (actual as Record<string, unknown>)
                .alertaMultiplesLineasNotificada,
            }
          : {}),
        alertaAtencionHumanaRevisada: true,
        alertaRevisionHumanaRevisada: true,
      };
    }
    const { data: resG, error: errG } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_datos_venta", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_datos_venta: datosVenta,
    });
    if (errG || !resG?.ok) {
      return { ok: false, error: errG?.message || resG?.error || "No se pudo cargar el pedido en el chat." };
    }
    return { ok: true, datosVenta: (resG.datosVenta as DatosVentaConversacion) || datosVenta };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}

/**
 * Deja el chat en un pedido nuevo: vuelve a los campos del pedido nuevo que se estaba armando
 * (si se guardaron al editar otro pedido) o los deja en blanco. El pedido que se trabajaba
 * queda vinculado al cliente hasta su entrega.
 */
export async function volverAPedidoNuevoChatAction(entrada: {
  negocio: string;
  conversacionId: string;
  /** Texto de la nota interna (ej. "Pedido PED-… enviado al taller"). */
  motivo?: string | null;
}): Promise<
  | { ok: true; datosVenta: DatosVentaConversacion; pedidoAnteriorCodigo: string | null }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    if (!/^[0-9a-f-]{36}$/i.test(String(entrada.conversacionId || ""))) {
      return { ok: false, error: "Conversación no válida." };
    }
    const { crearClienteServidor, crearClienteAdmin } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) return { ok: false, error: "Debes iniciar sesión." };
    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const db: any = crearClienteAdmin() ?? supabase;
    const { data: cnv } = await db
      .schema("comun_agentes")
      .from("agc_conversacion")
      .select("cnv_detalle_conversacion")
      .eq("cnv_id", entrada.conversacionId)
      .maybeSingle();
    const actual: DatosVentaConversacion =
      (cnv?.cnv_detalle_conversacion?.datos_venta as DatosVentaConversacion) || {};
    const codigoAnterior = String(actual.codigoPedido || "").trim() || actual.pedidoAnteriorCodigo || null;
    const borrador =
      actual.borradorPedidoNuevo && typeof actual.borradorPedidoNuevo === "object"
        ? actual.borradorPedidoNuevo
        : {};
    const { codigoPedido: _sinCodigo, borradorPedidoNuevo: _sinBorrador, ...borradorLimpio } =
      borrador as DatosVentaConversacion;
    const datosVenta: DatosVentaConversacion = {
      ...borradorLimpio,
      nombreCliente: borradorLimpio.nombreCliente || actual.nombreCliente,
      pedidoIniciadoEn: borradorLimpio.pedidoIniciadoEn || new Date().toISOString(),
      ...(codigoAnterior ? { pedidoAnteriorCodigo: codigoAnterior } : {}),
      ...((actual as Record<string, unknown>).alertaMultiplesLineasNotificada
        ? {
            alertaMultiplesLineasNotificada: (actual as Record<string, unknown>)
              .alertaMultiplesLineasNotificada,
          }
        : {}),
      alertaAtencionHumanaRevisada: true,
      alertaRevisionHumanaRevisada: true,
    };
    if (!datosVenta.nombreCliente) delete datosVenta.nombreCliente;
    const { data: resG, error: errG } = await esquemaComercio.rpc("com_fn_omnicanal_guardar_datos_venta", {
      p_negocio: neg,
      p_conversacion_id: entrada.conversacionId,
      p_datos_venta: datosVenta,
    });
    if (errG || !resG?.ok) {
      return { ok: false, error: errG?.message || resG?.error || "No se pudo pasar a un pedido nuevo." };
    }
    if (entrada.motivo?.trim()) {
      try {
        await db
          .schema("comun_agentes")
          .from("agc_mensaje")
          .insert({
            msg_negocio: neg,
            msg_conversacion_id: entrada.conversacionId,
            msg_origen: "NOTA_INTERNA",
            msg_autor_nombre: "Nuevo pedido",
            msg_contenido: `🆕 ${entrada.motivo.trim()}`,
            msg_tipo_contenido: "TEXTO",
            msg_estado_entrega: "ENTREGADO",
            msg_detalle_mensaje: { tipo_nota: "NUEVO_PEDIDO_CHAT", pedido_anterior: codigoAnterior },
          });
      } catch {
        // La nota es solo informativa
      }
    }
    return {
      ok: true,
      datosVenta: (resG.datosVenta as DatosVentaConversacion) || datosVenta,
      pedidoAnteriorCodigo: codigoAnterior,
    };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}

export interface SeguimientoPedidoPublico {
  negocio: string;
  codigo: string;
  producto: string;
  fechaEntrega: string | null;
  franjaHora: string | null;
  retiroEnLocal: boolean;
  lugar: string | null;
  estadoTaller: string;
  enRuta: boolean;
  estadoCliente: string;
  entregadoEn: string | null;
  fotoEntregaUrl: string | null;
  whatsappLinea: string | null;
  clienteNombre: string | null;
  totalUsd: number;
  estadoPago: string | null;
  metodoPago: string | null;
  creadoEn: string | null;
}

/** Datos públicos (no sensibles) de un pedido para la página /seguimiento/<token>. */
export async function obtenerSeguimientoPedidoPublicoAction(
  token: string
): Promise<{ ok: true; pedido: SeguimientoPedidoPublico } | { ok: false; error: string }> {
  const limpio = String(token || "").trim();
  if (!/^[0-9a-f]{24,64}$/i.test(limpio)) return { ok: false, error: "Enlace no válido." };
  try {
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquemaComercio = supabase.schema("comun_comercio") as any;
    const { data, error } = await esquemaComercio.rpc("com_fn_seguimiento_pedido_publico", {
      p_token: limpio,
    });
    if (error || !data?.ok) {
      return { ok: false, error: data?.error || "No encontramos este pedido." };
    }
    return {
      ok: true,
      pedido: {
        negocio: String(data.negocio || "tinkay"),
        codigo: String(data.codigo || ""),
        producto: String(data.producto || "Arreglo floral"),
        fechaEntrega: data.fechaEntrega ? String(data.fechaEntrega).slice(0, 10) : null,
        franjaHora: data.franjaHora ? String(data.franjaHora) : null,
        retiroEnLocal: Boolean(data.retiroEnLocal),
        lugar: data.lugar ? String(data.lugar) : null,
        estadoTaller: String(data.estadoTaller || ""),
        enRuta: Boolean(data.enRuta),
        estadoCliente: String(data.estadoCliente || "Agendado"),
        entregadoEn: data.entregadoEn ? String(data.entregadoEn) : null,
        fotoEntregaUrl: data.fotoEntregaUrl ? String(data.fotoEntregaUrl) : null,
        whatsappLinea: data.whatsappLinea ? String(data.whatsappLinea) : null,
        clienteNombre: data.clienteNombre ? String(data.clienteNombre) : null,
        totalUsd: Number(data.totalUsd || 0),
        estadoPago: data.estadoPago ? String(data.estadoPago) : null,
        metodoPago: data.metodoPago ? String(data.metodoPago) : null,
        creadoEn: data.creadoEn ? String(data.creadoEn) : null,
      },
    };
  } catch {
    return { ok: false, error: "No pudimos consultar el pedido. Intente de nuevo en unos minutos." };
  }
}

/**
 * Enlace wa.me para volver al chat después de editar la tarjeta: usa la línea de WhatsApp
 * por la que llegó el pedido y, si no se conoce, el número de la tienda.
 */
export async function obtenerWhatsappRetornoTarjetaAction(entrada: {
  ordenId: string;
  negocio: string;
  codigoPedido?: string | null;
}): Promise<string | null> {
  const mensaje = entrada.codigoPedido
    ? `Hola, ya guardé la tarjeta del pedido ${entrada.codigoPedido}.`
    : "Hola, ya guardé mi tarjeta.";
  let digitos: string | null = null;
  try {
    if (/^[0-9a-f-]{36}$/i.test(String(entrada.ordenId || ""))) {
      const { crearClienteServidor } = await import("@eco/supabase/servidor");
      const supabase = await crearClienteServidor();
      const { data } = await (supabase.schema("comun_comercio") as any).rpc(
        "com_fn_whatsapp_linea_de_orden",
        { p_orden_id: entrada.ordenId }
      );
      if (typeof data === "string" && data.replace(/\D/g, "").length >= 9) {
        digitos = data.replace(/\D/g, "");
      }
    }
  } catch {
    // Continuar con el chat del cliente.
  }
  if (!digitos) {
    // El pedido no quedó vinculado al chat: buscar el chat por la proforma o por el teléfono del cliente.
    try {
      const { resolverChatWhatsappDePedido } = await import("./pedido-chat-servidor");
      const chat = await resolverChatWhatsappDePedido({ ordenId: entrada.ordenId, negocio: entrada.negocio });
      digitos = chat.lineaDigitos;
    } catch {
      digitos = null;
    }
  }
  if (!digitos) {
    try {
      const { obtenerConfiguracionTiendaCheckoutAction } = await import("./acciones-tienda-checkout");
      const cfg = await obtenerConfiguracionTiendaCheckoutAction(normalizarNegocioComercio(entrada.negocio));
      const d = String(cfg?.whatsappTienda || "").replace(/\D/g, "");
      digitos = d.length >= 9 ? d : null;
    } catch {
      digitos = null;
    }
  }
  if (!digitos) return null;
  if (digitos.startsWith("0") && digitos.length === 10) digitos = `593${digitos.slice(1)}`;
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Obtiene o genera el enlace editable único de la tarjeta del pedido activo en un chat
 * (/tarjeta-editar/[token]) para usarlo con el comando /LinkTarjeta cuando la IA está pausada.
 */
export async function generarYObtenerLinkTarjetaChatAction(entrada: {
  negocio: string;
  conversacionId: string;
  codigoPedido?: string | null;
  clasificacionPedido?: string | null;
  urlBase?: string | null;
}): Promise<
  | {
      ok: true;
      urlTarjeta: string;
      codigoPedido: string | null;
      esCondolencias: boolean;
      textoMensaje: string;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const convId = String(entrada.conversacionId || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(convId)) {
      return { ok: false, error: "Conversación no válida para generar el enlace de tarjeta." };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const baseUrl = (
      entrada.urlBase?.trim() ||
      (neg === "tinkay" ? "https://www.tinkay.net" : `https://${neg}-web.vercel.app`)
    ).replace(/\/+$/, "");

    const { data: convRow } = await db
      .schema("comun_agentes")
      .from("agc_conversacion")
      .select("cnv_id, cnv_remitente_telefono, cnv_detalle_conversacion")
      .eq("cnv_id", convId)
      .maybeSingle();

    const detCnv =
      convRow?.cnv_detalle_conversacion && typeof convRow.cnv_detalle_conversacion === "object"
        ? { ...convRow.cnv_detalle_conversacion }
        : {};
    const dv =
      detCnv.datos_venta && typeof detCnv.datos_venta === "object" ? { ...detCnv.datos_venta } : {};

    const codigoBuscado = String(entrada.codigoPedido || dv.codigoPedido || "").trim();
    const filtroOr = codigoBuscado
      ? `ota_codigo.eq.${codigoBuscado},ota_conversacion_id.eq.${convId}`
      : `ota_conversacion_id.eq.${convId}`;

    const { data: ordenes } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select("ota_id, ota_codigo, ota_clasificacion_pedido, ota_tarjeta_token, ota_tarjeta_tipo, ota_estado_taller, ota_cliente_telefono")
      .eq("ota_negocio", neg)
      .is("ota_eliminado_en", null)
      .or(filtroOr)
      .order("ota_creado_en", { ascending: false })
      .limit(5);

    const lista = Array.isArray(ordenes) ? (ordenes as any[]) : [];
    let ord =
      (codigoBuscado
        ? lista.find((o) => String(o.ota_codigo || "").trim() === codigoBuscado)
        : null) ??
      lista.find((o) => o.ota_estado_taller !== "ANULADO") ??
      null;

    // Respaldo: buscar pedido reciente por últimos 9 dígitos del teléfono del cliente si aún no estaba enlazado al chat
    if (!ord && convRow?.cnv_remitente_telefono) {
      const ult9 = String(convRow.cnv_remitente_telefono).replace(/\D/g, "").slice(-9);
      if (ult9.length === 9) {
        const { data: ordenesTel } = await db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .select("ota_id, ota_codigo, ota_clasificacion_pedido, ota_tarjeta_token, ota_tarjeta_tipo, ota_estado_taller, ota_cliente_telefono")
          .eq("ota_negocio", neg)
          .is("ota_eliminado_en", null)
          .neq("ota_estado_taller", "ANULADO")
          .ilike("ota_cliente_telefono", `%${ult9}`)
          .order("ota_creado_en", { ascending: false })
          .limit(3);
        if (Array.isArray(ordenesTel) && ordenesTel.length > 0) {
          ord = ordenesTel[0];
        }
      }
    }

    const clasifExplicita = String(entrada.clasificacionPedido || "").trim().toUpperCase();
    let urlFinal = "";
    let codigoFinal: string | null = codigoBuscado || null;
    let esCondolencias =
      clasifExplicita === "CONDOLENCIAS"
        ? true
        : clasifExplicita === "FLORISTERIA_OCASIONES"
          ? false
          : String(dv.clasificacionPedido || "").toUpperCase() === "CONDOLENCIAS";

    if (ord?.ota_id) {
      codigoFinal = String(ord.ota_codigo || codigoFinal || "").trim() || null;
      if (!clasifExplicita) {
        esCondolencias =
          String(ord.ota_clasificacion_pedido || "").toUpperCase() === "CONDOLENCIAS" ||
          String(ord.ota_tarjeta_tipo || "").toUpperCase() === "CONDOLENCIAS_PLANA" ||
          esCondolencias;
      }

      let tokenVista = String(ord.ota_tarjeta_token || "").trim();
      const parcheOrden: Record<string, unknown> = {};
      if (!tokenVista) {
        const { randomBytes } = await import("crypto");
        tokenVista = randomBytes(9).toString("hex");
        parcheOrden.ota_tarjeta_token = tokenVista;
        parcheOrden.ota_conversacion_id = convId;
      }
      if (clasifExplicita === "CONDOLENCIAS" && String(ord.ota_tarjeta_tipo || "").toUpperCase() !== "CONDOLENCIAS_PLANA") {
        parcheOrden.ota_tarjeta_tipo = "CONDOLENCIAS_PLANA";
        parcheOrden.ota_clasificacion_pedido = "CONDOLENCIAS";
      } else if (
        clasifExplicita === "FLORISTERIA_OCASIONES" &&
        String(ord.ota_tarjeta_tipo || "").toUpperCase() === "CONDOLENCIAS_PLANA"
      ) {
        parcheOrden.ota_tarjeta_tipo = "DIPTICO";
        parcheOrden.ota_clasificacion_pedido = "FLORISTERIA_OCASIONES";
      }
      if (Object.keys(parcheOrden).length > 0) {
        parcheOrden.ota_actualizado_en = new Date().toISOString();
        await db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .update(parcheOrden)
          .eq("ota_id", ord.ota_id);
      }

      const { generarTokenEdicionTarjetaServidor } = await import("./token-orden-firmada");
      const tokenEdicion = generarTokenEdicionTarjetaServidor(tokenVista);
      urlFinal = `${baseUrl}/tarjeta-editar/${encodeURIComponent(tokenEdicion)}`;

      // Guardar el link en datos_venta del chat para referencia rápida
      if (convRow?.cnv_id && dv.urlTarjetaVirtual !== urlFinal) {
        await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .update({
            cnv_detalle_conversacion: {
              ...detCnv,
              datos_venta: {
                ...dv,
                urlTarjetaVirtual: urlFinal,
                ...(codigoFinal ? { codigoPedido: codigoFinal } : {}),
              },
            },
            cnv_actualizado_en: new Date().toISOString(),
          })
          .eq("cnv_id", convRow.cnv_id);
      }
    } else if (typeof dv.urlTarjetaVirtual === "string" && /^https?:\/\//i.test(dv.urlTarjetaVirtual.trim())) {
      urlFinal = dv.urlTarjetaVirtual.trim();
    }

    if (!urlFinal) {
      return {
        ok: false,
        error:
          "Este chat aún no tiene un pedido registrado. Crea el pedido primero (botón 'A Taller' o /LinkPago) para generar su enlace editable de tarjeta.",
      };
    }

    const textoMensaje = esCondolencias
      ? `🤍 Puede revisar su pedido y escribir o editar su tarjeta de condolencias aquí (editable hasta momentos antes de coordinar la entrega):\n${urlFinal}`
      : `✨ Puede revisar su pedido y escribir o editar su tarjeta de dedicatoria aquí (editable hasta momentos antes de coordinar la entrega):\n${urlFinal}`;

    return {
      ok: true,
      urlTarjeta: urlFinal,
      codigoPedido: codigoFinal,
      esCondolencias,
      textoMensaje,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo generar el enlace de tarjeta.",
    };
  }
}

export interface ResultadoResumenFinalChatIa {
  resumenEjecutivo: string;
  cambiosOContradicciones: string[];
  pendientesConfirmar: string[];
  totalMensajesLeidos: number;
  origenAnalisis: "gemini" | "openai" | "local";
  ultimoMensajeCliente: string | null;
  valoresFinales: Partial<DatosVentaConversacion> & {
    totalFinalUsd?: number | null;
  };
}

/**
 * Lee toda la conversación del chat y extrae con IA (Gemini / OpenAI, con respaldo local)
 * un resumen ejecutivo claro y los VALORES FINALES confirmados del pedido, resolviendo
 * contradicciones cuando el cliente envía varios mensajes o cambia de opinión.
 */
export async function analizarResumenFinalChatIaAction(entrada: {
  negocio: string;
  conversacionId: string;
  remitenteNombre?: string | null;
  datosVentaActuales?: DatosVentaConversacion | null;
  mensajesLocales?: Array<{
    origen: string;
    autorNombre?: string | null;
    contenido: string;
    creadoEn: string;
  }>;
}): Promise<
  | { ok: true; analisis: ResultadoResumenFinalChatIa }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioComercio(entrada.negocio);
    const convId = String(entrada.conversacionId || "").trim();
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) {
      return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };
    }

    let mensajes: Array<{
      origen: string;
      autorNombre?: string | null;
      contenido: string;
      creadoEn: string;
    }> = Array.isArray(entrada.mensajesLocales) ? entrada.mensajesLocales : [];

    if (/^[0-9a-f-]{36}$/i.test(convId)) {
      const db: any = crearClienteAdmin() ?? supabase;
      const { data: filasMsg } = await db
        .schema("comun_agentes")
        .from("agc_mensaje")
        .select("msg_origen, msg_autor_nombre, msg_contenido, msg_creado_en")
        .eq("msg_conversacion_id", convId)
        .eq("msg_negocio", neg)
        .is("msg_eliminado_en", null)
        .order("msg_creado_en", { ascending: false })
        .limit(120);

      if (Array.isArray(filasMsg) && filasMsg.length > 0) {
        mensajes = [...filasMsg]
          .reverse()
          .map((m: any) => ({
            origen: String(m.msg_origen || "CLIENTE"),
            autorNombre: m.msg_autor_nombre ? String(m.msg_autor_nombre) : null,
            contenido: String(m.msg_contenido || ""),
            creadoEn: String(m.msg_creado_en || ""),
          }));
      }
    }

    const mensajesRelevantes = mensajes.filter((m) => {
      if (m.origen === "NOTA_INTERNA") {
        // Omitir notas automáticas de autoguardado que no aportan diálogo real del cliente
        if (/Datos del pedido actualizados|Alerta Multi-WhatsApp|IA reanudada/i.test(m.contenido)) {
          return false;
        }
      }
      return Boolean(m.contenido.trim());
    });

    const ultimoCliente =
      [...mensajesRelevantes].reverse().find((m) => m.origen === "CLIENTE")?.contenido?.trim() ||
      null;

    const ahoraEcuador = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const hoyEcuadorYmd = ahoraEcuador.toISOString().slice(0, 10);
    const formatearHoraEc = (iso: string) => {
      const dt = new Date(iso);
      if (Number.isNaN(dt.getTime())) return "";
      const ec = new Date(dt.getTime() - 5 * 60 * 60 * 1000);
      return `${ec.toISOString().slice(0, 10)} ${ec.toISOString().slice(11, 16)}`;
    };

    const transcripcion = mensajesRelevantes
      .slice(-90)
      .map((m) => {
        const rol =
          m.origen === "CLIENTE"
            ? `CLIENTE (${m.autorNombre || entrada.remitenteNombre || "Cliente"})`
            : m.origen === "BOT_ARIA"
              ? "IA (Carolina)"
              : m.origen === "NOTA_INTERNA"
                ? "NOTA_INTERNA"
                : `ASESOR (${m.autorNombre || "Equipo"})`;
        const textoLimpio = m.contenido
          .replace(/!\s*\[([^\]]*)\]\s*\((https?:\/\/[^)]+)\)/g, "[Imagen: $1]")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 500);
        return `[${formatearHoraEc(m.creadoEn)}] ${rol}: ${textoLimpio}`;
      })
      .join("\n");

    const prompt = `Eres un analista de operaciones de una floristería en Quito, Ecuador (${neg.toUpperCase()}).
Hoy en Ecuador es ${hoyEcuadorYmd}.
Tu objetivo es leer TODA la conversación en orden cronológico y extraer los **VALORES FINALES** acordados del pedido actual, resolviendo cualquier confusión o cambio de opinión del cliente.

REGLAS CRÍTICAS:
1. Si el cliente envió varios mensajes corrigiendo algo (producto, colores, extras, precio, fecha, horario, dirección, dedicatoria, firma o destinatario), conserva SIEMPRE la **ÚLTIMA decisión final confirmada** y anota el cambio en "cambiosOContradicciones".
2. Si hubo un pedido anterior cerrado/entregado y luego el chat inició un pedido nuevo, enfócate SOLO en el pedido más reciente en curso.
3. NO inventes datos. Si un campo no aparece claramente en el chat, devuélvelo en null.
4. Fechas: resuelve "hoy", "mañana", "el viernes", etc. a formato YYYY-MM-DD usando las fechas de los mensajes (hoy es ${hoyEcuadorYmd}).
5. Horarios: usa exactamente una de estas etiquetas si corresponde: "A) 09:00 - 13:00", "B) 13:00 - 17:00", "C) 17:00 - 20:00", "A) 07:00 - 14:00", "B) 14:00 - 21:00", o "HORA_EXACTA" si pidió una ventana distinta (en ese caso pon en "horaExacta" un rango "HH:MM - HH:MM" de mínimo 30 min, ej. "10:30 - 11:30").
6. Precios: devuelve números puros (sin "$"). Si solo se mencionó el total final y envío, calcula o reporta lo confirmado en el chat.
7. Enlace Maps: si el cliente compartió un link de Google Maps o coordenadas, cópialo EXACTO en "ubicacionUrl".

DEVUELVE ÚNICAMENTE UN OBJETO JSON VÁLIDO con esta estructura exacta:
{
  "resumenEjecutivo": "Resumen claro en 2 a 4 líneas de lo que finalmente pidió el cliente, estado actual del pago y próximos pasos.",
  "cambiosOContradicciones": ["Ej: Primero pidió rosas rojas, luego cambió a bouquet mixto rosado"],
  "pendientesConfirmar": ["Ej: Falta mensaje de tarjeta y nombre de quien recibe"],
  "valoresFinales": {
    "clasificacionPedido": "FLORISTERIA_OCASIONES" | "CONDOLENCIAS" | "EVENTOS" | "EXEQUIALES" | null,
    "producto": string | null,
    "preferenciasDetalle": string | null,
    "precioProducto": number | null,
    "extras": string | null,
    "precioExtras": number | null,
    "costoEnvio": number | null,
    "totalFinalUsd": number | null,
    "estadoCobro": "COTIZANDO" | "PAGO_SOLICITADO" | "PAGADO" | null,
    "fechaEntrega": "YYYY-MM-DD" | null,
    "franjaHora": string | null,
    "horaExacta": string | null,
    "sector": string | null,
    "direccionReferencia": string | null,
    "ubicacionUrl": string | null,
    "salaServicio": string | null,
    "quienRecibe": string | null,
    "nombreCliente": string | null,
    "dedicatoriaTarjeta": string | null,
    "firmaTarjeta": string | null
  }
}

DATOS ACTUALES REGISTRADOS EN EL PANEL (solo referencia, el chat tiene prioridad si el cliente corrigió algo):
${JSON.stringify(entrada.datosVentaActuales ?? {})}

CONVERSACIÓN COMPLETA (${mensajesRelevantes.length} mensajes):
"""
${transcripcion || "(Sin mensajes aún)"}
"""`;

    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
    ).trim();
    const openaiKey = (process.env.OPENAI_API_KEY || "").trim();

    let jsonIa: Record<string, any> | null = null;
    let origenAnalisis: "gemini" | "openai" | "local" = "local";

    if (geminiKey && mensajesRelevantes.length > 0) {
      for (const modelo of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: "application/json",
                },
              }),
              signal: AbortSignal.timeout(18000),
            }
          );
          if (resp.ok) {
            const payload: any = await resp.json().catch(() => null);
            const rawTxt = String(payload?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
            const matchJson = rawTxt.match(/\{[\s\S]*\}/);
            if (matchJson) {
              jsonIa = JSON.parse(matchJson[0]) as Record<string, any>;
              origenAnalisis = "gemini";
              break;
            }
          }
        } catch {
          // Intentar siguiente modelo o proveedor
        }
      }
    }

    if (!jsonIa && openaiKey && mensajesRelevantes.length > 0) {
      try {
        const resp = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: 0.1,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }],
          }),
          signal: AbortSignal.timeout(18000),
        });
        if (resp.ok) {
          const payload: any = await resp.json().catch(() => null);
          const rawTxt = String(payload?.choices?.[0]?.message?.content || "").trim();
          const matchJson = rawTxt.match(/\{[\s\S]*\}/);
          if (matchJson) {
            jsonIa = JSON.parse(matchJson[0]) as Record<string, any>;
            origenAnalisis = "openai";
          }
        }
      } catch {
        // Respaldo determinístico local
      }
    }

    const limpiarTxt = (v: unknown): string | undefined => {
      if (typeof v !== "string") return undefined;
      const t = v.trim();
      return t && t.toLowerCase() !== "null" ? t : undefined;
    };
    const limpiarNum = (v: unknown): number | undefined => {
      if (v === null || v === undefined || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
    };

    if (jsonIa && typeof jsonIa === "object") {
      const vfRaw = (jsonIa.valoresFinales && typeof jsonIa.valoresFinales === "object"
        ? jsonIa.valoresFinales
        : {}) as Record<string, unknown>;
      const clasifRaw = String(vfRaw.clasificacionPedido || "").toUpperCase();
      const clasifValida =
        clasifRaw === "FLORISTERIA_OCASIONES" ||
        clasifRaw === "CONDOLENCIAS" ||
        clasifRaw === "EVENTOS" ||
        clasifRaw === "EXEQUIALES"
          ? clasifRaw
          : undefined;
      const cobroRaw = String(vfRaw.estadoCobro || "").toUpperCase();
      const cobroValido =
        cobroRaw === "COTIZANDO" || cobroRaw === "PAGO_SOLICITADO" || cobroRaw === "PAGADO"
          ? cobroRaw
          : undefined;
      const fechaRaw = limpiarTxt(vfRaw.fechaEntrega);
      const fechaValida = fechaRaw && /^\d{4}-\d{2}-\d{2}$/.test(fechaRaw) ? fechaRaw : undefined;

      const valoresFinales: ResultadoResumenFinalChatIa["valoresFinales"] = {
        ...(clasifValida ? { clasificacionPedido: clasifValida } : {}),
        ...(limpiarTxt(vfRaw.producto) ? { producto: limpiarTxt(vfRaw.producto) } : {}),
        ...(limpiarTxt(vfRaw.preferenciasDetalle)
          ? { preferenciasDetalle: limpiarTxt(vfRaw.preferenciasDetalle) }
          : {}),
        ...(limpiarNum(vfRaw.precioProducto) !== undefined
          ? { precioProducto: limpiarNum(vfRaw.precioProducto) }
          : {}),
        ...(limpiarTxt(vfRaw.extras) ? { extras: limpiarTxt(vfRaw.extras) } : {}),
        ...(limpiarNum(vfRaw.precioExtras) !== undefined
          ? { precioExtras: limpiarNum(vfRaw.precioExtras) }
          : {}),
        ...(limpiarNum(vfRaw.costoEnvio) !== undefined
          ? { costoEnvio: limpiarNum(vfRaw.costoEnvio) }
          : {}),
        ...(limpiarNum(vfRaw.totalFinalUsd) !== undefined
          ? { totalFinalUsd: limpiarNum(vfRaw.totalFinalUsd) }
          : {}),
        ...(cobroValido ? { estadoCobro: cobroValido } : {}),
        ...(fechaValida ? { fechaEntrega: fechaValida } : {}),
        ...(limpiarTxt(vfRaw.franjaHora) ? { franjaHora: limpiarTxt(vfRaw.franjaHora) } : {}),
        ...(limpiarTxt(vfRaw.horaExacta) ? { horaExacta: limpiarTxt(vfRaw.horaExacta) } : {}),
        ...(limpiarTxt(vfRaw.sector) ? { sector: limpiarTxt(vfRaw.sector) } : {}),
        ...(limpiarTxt(vfRaw.direccionReferencia)
          ? { direccionReferencia: limpiarTxt(vfRaw.direccionReferencia) }
          : {}),
        ...(limpiarTxt(vfRaw.ubicacionUrl) ? { ubicacionUrl: limpiarTxt(vfRaw.ubicacionUrl) } : {}),
        ...(limpiarTxt(vfRaw.salaServicio) ? { salaServicio: limpiarTxt(vfRaw.salaServicio) } : {}),
        ...(limpiarTxt(vfRaw.quienRecibe) ? { quienRecibe: limpiarTxt(vfRaw.quienRecibe) } : {}),
        ...(limpiarTxt(vfRaw.nombreCliente)
          ? { nombreCliente: limpiarTxt(vfRaw.nombreCliente) }
          : {}),
        ...(limpiarTxt(vfRaw.dedicatoriaTarjeta)
          ? { dedicatoriaTarjeta: limpiarTxt(vfRaw.dedicatoriaTarjeta) }
          : {}),
        ...(limpiarTxt(vfRaw.firmaTarjeta) ? { firmaTarjeta: limpiarTxt(vfRaw.firmaTarjeta) } : {}),
      };

      return {
        ok: true,
        analisis: {
          resumenEjecutivo:
            limpiarTxt(jsonIa.resumenEjecutivo) ||
            "Conversación analizada. Revisa los valores finales detectados.",
          cambiosOContradicciones: Array.isArray(jsonIa.cambiosOContradicciones)
            ? jsonIa.cambiosOContradicciones
                .map((x: unknown) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 8)
            : [],
          pendientesConfirmar: Array.isArray(jsonIa.pendientesConfirmar)
            ? jsonIa.pendientesConfirmar
                .map((x: unknown) => String(x || "").trim())
                .filter(Boolean)
                .slice(0, 8)
            : [],
          totalMensajesLeidos: mensajesRelevantes.length,
          origenAnalisis,
          ultimoMensajeCliente: ultimoCliente,
          valoresFinales,
        },
      };
    }

    // Respaldo determinístico local si no hay API key de IA configurada
    const autoLocal = autoCompletarDatosVentaDesdeMensajes(
      entrada.datosVentaActuales ?? null,
      mensajesRelevantes.map((m, idx) => ({
        id: `m-${idx}`,
        origen: m.origen as MensajeOmnicanal["origen"],
        autorNombre: m.autorNombre ?? null,
        contenido: m.contenido,
        tipoContenido: "TEXTO",
        estadoEntrega: "ENTREGADO",
        creadoEn: m.creadoEn,
      }))
    );
    const resumenLocal = construirResumenEstadoChatParaReanudacion({
      mensajes: mensajesRelevantes.map((m, idx) => ({
        id: `m-${idx}`,
        origen: m.origen as MensajeOmnicanal["origen"],
        autorNombre: m.autorNombre ?? null,
        contenido: m.contenido,
        tipoContenido: "TEXTO",
        estadoEntrega: "ENTREGADO",
        creadoEn: m.creadoEn,
      })),
      datosVenta: autoLocal,
      remitenteNombre: entrada.remitenteNombre ?? "Cliente",
    });

    return {
      ok: true,
      analisis: {
        resumenEjecutivo: resumenLocal.resumenEjecutivo,
        cambiosOContradicciones: [],
        pendientesConfirmar: resumenLocal.faltantesCierre,
        totalMensajesLeidos: mensajesRelevantes.length,
        origenAnalisis: "local",
        ultimoMensajeCliente: ultimoCliente,
        valoresFinales: {
          ...(autoLocal.clasificacionPedido ? { clasificacionPedido: autoLocal.clasificacionPedido } : {}),
          ...(autoLocal.producto ? { producto: autoLocal.producto } : {}),
          ...(autoLocal.preferenciasDetalle ? { preferenciasDetalle: autoLocal.preferenciasDetalle } : {}),
          ...(autoLocal.precioProducto !== undefined ? { precioProducto: autoLocal.precioProducto } : {}),
          ...(autoLocal.extras ? { extras: autoLocal.extras } : {}),
          ...(autoLocal.precioExtras !== undefined ? { precioExtras: autoLocal.precioExtras } : {}),
          ...(autoLocal.costoEnvio !== undefined ? { costoEnvio: autoLocal.costoEnvio } : {}),
          ...(resumenLocal.totalEstimadoUsd > 0 ? { totalFinalUsd: resumenLocal.totalEstimadoUsd } : {}),
          ...(autoLocal.estadoCobro ? { estadoCobro: autoLocal.estadoCobro } : {}),
          ...(autoLocal.fechaEntrega ? { fechaEntrega: autoLocal.fechaEntrega } : {}),
          ...(autoLocal.franjaHora ? { franjaHora: autoLocal.franjaHora } : {}),
          ...(autoLocal.horaExacta ? { horaExacta: autoLocal.horaExacta } : {}),
          ...(autoLocal.sector ? { sector: autoLocal.sector } : {}),
          ...(autoLocal.direccionReferencia ? { direccionReferencia: autoLocal.direccionReferencia } : {}),
          ...(autoLocal.ubicacionUrl ? { ubicacionUrl: autoLocal.ubicacionUrl } : {}),
          ...(autoLocal.salaServicio ? { salaServicio: autoLocal.salaServicio } : {}),
          ...(autoLocal.quienRecibe ? { quienRecibe: autoLocal.quienRecibe } : {}),
          ...(autoLocal.nombreCliente ? { nombreCliente: autoLocal.nombreCliente } : {}),
          ...(autoLocal.dedicatoriaTarjeta ? { dedicatoriaTarjeta: autoLocal.dedicatoriaTarjeta } : {}),
          ...(autoLocal.firmaTarjeta ? { firmaTarjeta: autoLocal.firmaTarjeta } : {}),
        },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo analizar la conversación.",
    };
  }
}
