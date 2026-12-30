"use client";
import { SelectConBuscador } from "@eco/datagrid";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ModalConfirmarEliminacion, useVistaPanelQuery, validarTextoConfirmacionEliminacion } from "@eco/primitivas";
import { DataGrid, type ColumnaDataGrid } from "@eco/datagrid";
import {
  abreviarNombreLineaWhatsapp,
  coincideBusquedaOmnicanal,
  estaEsperandoRespuestaClienteChat,
  resolverEstadoIaListaChat,
  extraerBotonUrlMensaje,
  filtrarRespuestasRapidasOmnicanal,
  obtenerFrasesRetomarConversacionIa,
  construirPreguntaDatoFaltanteChat,
  extraerContactosCompartidos,
  type ModoAccionReanudacionIa,
  type TipoVentaOmnicanal,
} from "../omnicanal";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  DoorClosed,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Forward,
  FunnelX,
  Hourglass,
  ImagePlus,
  Inbox,
  Link2,
  Loader2,
  Lock,
  MailWarning,
  Menu,
  MessageCircle,
  MessageSquare,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Reply,
  RotateCcw,
  Search,
  Send,
  Settings2,
  Share2,
  Shield,
  ShoppingBag,
  Smartphone,
  SmilePlus,
  Sparkles,
  Star,
  StickyNote,
  Store,
  FlaskConical,
  Tag,
  Trash2,
  UserCheck,
  Users,
  X,
  Zap,
  ZoomIn,
} from "lucide-react";
import {
  listarEntregaInmediataAction,
  obtenerInventarioRosasAction,
} from "../acciones-operaciones-taller";
import { sincronizarFotosGoogleContactsAction } from "../acciones-google-contacts";
import {
  formatearFechaCorteInventario,
  formatearResumenInventarioTexto,
  type ArregloEntregaInmediata,
  type CorteInventarioRosas,
} from "../operaciones-taller";
import {
  abrirSeguimientoContactoOmnicanalAction,
  actualizarConversacionOmnicanalAction,
  alternarEtiquetaOmnicanalAction,
  analizarResumenFinalChatIaAction,
  confirmarReanudacionIaOmnicanalAction,
  eliminarConversacionOmnicanalAction,
  eliminarRespuestaRapidaOmnicanalAction,
  obtenerPedidosChatParaEliminarAction,
  enviarMensajeAsesorOmnicanalAction,
  generarYObtenerLinkTarjetaChatAction,
  guardarCategoriasRespuestasOmnicanalAction,
  guardarDatosVentaOmnicanalAction,
  guardarRespuestaRapidaOmnicanalAction,
  marcarChatPrivacidadOmnicanalAction,
  obtenerContactosOmnicanalAction,
  obtenerMensajesConversacionAction,
  obtenerPedidosWebOmnicanalAction,
  obtenerTableroOmnicanalAction,
  prepararReanudacionIaOmnicanalAction,
  reaccionarMensajeOmnicanalAction,
  sincronizarHistorialAriaOmnicanalAction,
  transcribirYResponderNotaVozOmnicanalAction,
  type DatosTableroOmnicanal,
  type PedidoWebConTipoCliente,
  type ResultadoResumenFinalChatIa,
} from "../acciones-omnicanal";
import { obtenerEnlaceFacturacionAction } from "../acciones-facturacion-cliente";
import { obtenerConfiguracionTiendaCheckoutAction } from "../acciones-tienda-checkout";
import {
  construirMensajeComoPagarConBotonesChat,
  construirMensajeConfianzaChat,
  construirMensajeDatosPagoChat,
  construirMensajeTarjetaCondolenciasChat,
  construirMensajeTarjetaDedicatoriaChat,
  construirMensajeTarjetaVirtualChat,
  crearConfiguracionTiendaCheckoutPorDefecto,
  detectarSolicitudPagoTarjetaEnMensaje,
  parsearComandoChatPago,
  type ConfiguracionTiendaCheckout,
} from "../configuracion-tienda-checkout";
import {
  agruparConversacionesPorClienteOmnicanal,
  autoCompletarDatosVentaDesdeMensajes,
  calcularFechaRecordatorioRapido,
  calcularMetricasOmnicanal,
  calcularProgresoDatosVenta,
  calcularTotalDatosVenta,
  clasificarTipoVentaOmnicanal,
  construirResumenEstadoChatParaReanudacion,
  construirSaludoClienteConfirmado,
  emparejarComprasConConversacion,
  evaluarRequiereAtencionHumanaConversacion,
  extraerBotonesInteractivosMensaje,
  extraerSegmentosMultimediaMensaje,
  extraerTodasLasImagenesMensaje,
  formatearEtiquetaEnlaceVisible,
  generarCodigoRefWhatsapp,
  construirUrlCatalogoFiltradaPorConsulta,
  interpolarRespuestaRapida,
  ATAJO_RESPUESTA_DATOS_PAGO,
  buscarRespuestaRapidaDatosPago,
  construirMensajeDatosPagoDesdeRespuestaRapida,
  detectarDatosPagoNoOficiales,
  limpiarVistaPreviaMensajeOmnicanal,
  MOTIVOS_CIERRE_OMNICANAL,
  nombreCanalRealtimeOmnicanal,
  nombreCanalRealtimeOmnicanalPrivado,
  normalizarTelefonoOmnicanal,
  OPCIONES_RECORDATORIO_RAPIDO_OMNICANAL,
  RESPUESTAS_RAPIDAS_POR_DEFECTO,
  obtenerUsoSistemaRespuestaRapida,
  resolverConversacionPorContextoReenvio,
  resolverRespuestaRapidaPorAtajo,
  type CanalOmnicanal,
  type CategoriaRespuestaRapidaConfig,
  type ClaveRecordatorioRapido,
  type CodigoMotivoCierreOmnicanal,
  type ContactoUnificadoOmnicanal,
  type ContextoReenvioChatEquipo,
  type ConversacionOmnicanal,
  type ConversacionWhatsappResumen,
  type DatosVentaConversacion,
  type EstadoAtencionOmnicanal,
  type EtiquetaOmnicanal,
  type EventoBroadcastChatWeb,
  type EventoBroadcastIntervencionAsesor,
  type MensajeOmnicanal,
  type ReaccionMensajeOmnicanal,
  type RespuestaRapidaOmnicanal,
  type ResumenReanudacionIaChat,
} from "../omnicanal";
import { ChatEquipoInterno } from "./ChatEquipoInterno";
import {
  AvatarConCanalOmnicanal,
  CANALES_OMNICANAL_DISPONIBLES,
  IconoVectorCanal,
  nombreLegibleCanal,
} from "./IconoCanalOmnicanal";
import { ModalAdministrarEtiquetas } from "./ModalAdministrarEtiquetas";
import { ModalFichaClienteOmnicanal } from "./ModalFichaClienteOmnicanal";
import { ModalLinkPagoChat } from "./ModalLinkPagoChat";
import { ModalCompartirChat } from "./ModalCompartirChat";
import { TableroVentasComisiones } from "./TableroVentasComisiones";
import { calcularParticipacionChatOmnicanal } from "../comisiones";
import {
  ModalSelectorCatalogoChat,
  type SeleccionProductoCatalogoChat,
} from "./ModalSelectorCatalogoChat";
import { PanelCamposVentaChat } from "./PanelCamposVentaChat";
import {
  ModalFotoEntregaPedido,
  type DatosObjetivoFotoEntrega,
} from "./ModalFotoEntregaPedido";
import { PanelEstadisticasUsoChats } from "./PanelEstadisticasUsoChats";
import { SimuladorChatAriaPanel } from "./SimuladorChatAriaPanel";
import { ModalConfirmarPagoComprobante } from "./ModalConfirmarPagoComprobante";
import { ModalAvisoCliente, enviarAvisoClienteOmnicanal } from "./ModalAvisoCliente";
import { confirmarPagoConComprobanteAction } from "../acciones-confirmar-pago";
import { usarImagenComoTarjetaChatAction } from "../acciones-tarjeta-imagen";
import { comprimirFotoComprobante } from "../sin-conexion";
import {
  construirUrlProxyMediaOmnicanal,
  descargarImagenChatOmnicanal,
  ModalReenviarMensajeChat,
  ModalVisorImagenChat,
  type DatosImagenAmpliadaChat,
  type DatosReenvioMensajeModal,
} from "./VisorMultimediaChatModal";

export interface PropsConsolaVentasOmnicanal {
  negocio: string;
  datosIniciales?: DatosTableroOmnicanal;
  errorInicial?: string | null;
  vistaInicial?: string;
  /**
   * Diseño compacto (Tinkay, 2026-12): pestañas subrayadas (Chats, Compras web,
   * Clientes, Respuestas rápidas + "Más…"), acciones como iconos y filtros
   * avanzados de la bandeja plegados tras el botón "Filtros". Default false.
   */
  disenoCompacto?: boolean;
  /**
   * Cada vista (Chats, Compras, Clientes, Respuestas…) se abre desde el menú lateral del panel
   * (`?vista=`): no se muestra la barra de pestañas y cada vista usa todo el alto disponible.
   */
  vistasEnMenuLateral?: boolean;
  /**
   * Directorio de clientes bajo demanda (Tinkay, 2026-12): el tablero llega sin la
   * lista completa de contactos; se pide solo al abrir Clientes o Estadísticas y no
   * se guarda en localStorage. Requiere que la página pase datosIniciales obtenidos
   * con `obtenerTableroOmnicanalAction(negocio, { incluirContactos: false })`.
   */
  contactosBajoDemanda?: boolean;
  /**
   * Recargas ligeras (Tinkay, 2026-12): el tablero llega sin la lista completa de
   * pedidos web (cada conversación trae sus `comprasVinculadas` y el tablero un
   * `resumenPedidosWeb`); la lista se pide solo al abrir Compras, Estadísticas o la
   * ficha de un cliente. Además, los mensajes entrantes en tiempo real refrescan el
   * chat abierto al instante, pero el tablero completo como máximo cada 20 s.
   * Requiere datosIniciales pedidos con `{ incluirPedidos: false }`.
   */
  recargasLigeras?: boolean;
  /**
   * URL de una ruta GET que devuelve el tablero (`{ ok, datos } | { ok, error }`).
   * Si se pasa, las recargas del tablero usan fetch en vez de una Server Action:
   * Next.js ejecuta las Server Actions de una en una, así que una recarga lenta del
   * tablero hacía esperar a abrir un chat, enviar un mensaje o asignar.
   */
  urlTablero?: string;
  /**
   * Ruta GET para leer los mensajes de un chat (ej. /api/omnicanal/mensajes). Las Server Actions
   * de Next.js se ejecutan de una en una: con una ruta GET, abrir un chat no espera a otras acciones.
   */
  urlMensajes?: string;
  /**
   * Usuario con sesión. Si se pasa, el tablero guardado en este navegador solo se
   * muestra al abrir la página cuando pertenece a este mismo usuario (los chats
   * privados de una persona no se ven, ni por un instante, con otra sesión).
   */
  usuarioActualId?: string;
}

type PestanaPrincipal =
  | "inbox"
  | "chat_equipo"
  | "simulador_ia"
  | "compras"
  | "ventas_comisiones"
  | "usuarios"
  | "respuestas_rapidas"
  | "estadisticas_uso";

const VISTAS_CONSOLA_OMNICANAL: readonly PestanaPrincipal[] = [
  "inbox",
  "chat_equipo",
  "simulador_ia",
  "compras",
  "ventas_comisiones",
  "usuarios",
  "respuestas_rapidas",
  "estadisticas_uso",
];

function normalizarVistaConsolaOmnicanal(cruda?: string | null): PestanaPrincipal | undefined {
  const val = String(cruda || "").trim().toLowerCase();
  if (!val) return undefined;
  if (val === "ia_config" || val === "plantillas" || val === "respuestas" || val === "respuestas_rapidas") {
    return "respuestas_rapidas";
  }
  if (val === "estadisticas" || val === "estadisticas_uso" || val === "uso") {
    return "estadisticas_uso";
  }
  if (val === "simulador" || val === "simular" || val === "simulador_ia" || val === "simulador_asesor") {
    return "simulador_ia";
  }
  if (val === "equipo" || val === "chat_equipo") {
    return "chat_equipo";
  }
  if (val === "clientes" || val === "usuarios") {
    return "usuarios";
  }
  if (val === "ventas" || val === "comisiones" || val === "ventas_comisiones") {
    return "ventas_comisiones";
  }
  if (val === "compras" || val === "compras_web") {
    return "compras";
  }
  if (val === "bandeja" || val === "inbox") {
    return "inbox";
  }
  return undefined;
}
type FiltroBandejaIzquierda =
  | "todos"
  | "no_asignado"
  | "mios"
  | "escalados"
  | "ia_activa"
  | "recordatorios"
  | "privados"
  | "cerrados";

function formatearTiempoCorto(iso?: string | null): string {
  if (!iso) return "";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - fecha.getTime()) / 60000));
  if (diffMin < 1) return "Ahora";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return `${diffHoras}h`;
  const diffDias = Math.floor(diffHoras / 24);
  if (diffDias < 7) return `${diffDias}d`;
  return fecha.toLocaleDateString("es-EC", { day: "2-digit", month: "short" });
}

function formatearNombreVisibleChat(
  nombre?: string | null,
  telefono?: string | null
): string {
  const n = String(nombre || "").trim();
  if (/^whatsapp\s*\+?\d+/i.test(n)) {
    return n.replace(/^whatsapp\s+/i, "").trim();
  }
  if (n) return n;
  return String(telefono || "Cliente").trim();
}

function resolverLineaWhatsappConversacion(
  conv: ConversacionOmnicanal,
  lineas?: DatosTableroOmnicanal["lineasWhatsapp"]
): {
  nombre: string;
  numero: string;
  ultimos4: string;
  color: string;
} | null {
  if (conv.canal !== "whatsapp") return null;
  const lista = Array.isArray(lineas) ? lineas : [];
  const encontrada =
    (conv.lineaWhatsappId
      ? lista.find((l) => l.id === conv.lineaWhatsappId)
      : null) ??
    lista.find((l) => l.esPrincipal) ??
    (lista.length === 1 ? lista[0] : null);

  const nombre = String(conv.lineaWhatsappNombre || encontrada?.nombre || "").trim();
  const numero = String(conv.lineaWhatsappNumero || encontrada?.numeroE164 || "").trim();
  if (!nombre && !numero) return null;

  const digitos = numero.replace(/\D+/g, "");
  const ultimos4 = digitos.length >= 4 ? digitos.slice(-4) : digitos;
  const color = String(conv.lineaWhatsappColor || encontrada?.colorBadge || "#16A34A").trim();

  return {
    nombre: nombre || "WhatsApp",
    numero,
    ultimos4,
    color,
  };
}

function renderTextoConEnlaces(texto: string, esFondoOscuro: boolean): React.ReactNode {
  const partes = texto.split(/(https?:\/\/[^\s]+)/g);
  return partes.map((parte, idx) => {
    if (/^https?:\/\//i.test(parte)) {
      const info = formatearEtiquetaEnlaceVisible(parte, 48);
      return (
        <React.Fragment key={idx}>
          <a
            href={info.href}
            target="_blank"
            rel="noreferrer"
            title={info.href}
            style={{
              color: esFondoOscuro ? "#E6E2DA" : "var(--ct-221e1b, #221E1B)",
              textDecoration: "underline",
              textUnderlineOffset: "2px",
              wordBreak: "break-word",
              fontWeight: 600,
            }}
          >
            {info.etiqueta}
          </a>
          {info.sufijo}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{parte}</React.Fragment>;
  });
}

function TarjetaImagenBurbujaOmnicanal({
  url,
  alt,
  esFondoOscuro,
  onAmpliar,
  onReenviar,
}: {
  url: string;
  alt?: string;
  esFondoOscuro: boolean;
  onAmpliar: () => void;
  onReenviar: () => void;
}) {
  const [usarProxy, setUsarProxy] = useState(false);
  const [falloCarga, setFalloCarga] = useState(false);

  useEffect(() => {
    setUsarProxy(false);
    setFalloCarga(false);
  }, [url]);

  const srcEfectivo = usarProxy ? construirUrlProxyMediaOmnicanal(url, false) : url;

  return (
    <div
      style={{
        display: "inline-flex",
        flexDirection: "column",
        gap: "6px",
        maxWidth: "min(245px, 100%)",
      }}
    >
      {falloCarga ? (
        <div
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            border: esFondoOscuro
              ? "1px dashed var(--cb-ffffff-a350, rgba(255,255,255,0.35))"
              : "1px dashed var(--cb-d5cfc4, #D5CFC4)",
            background: esFondoOscuro ? "rgba(255,255,255,0.1)" : "var(--cf-f8f7f4, #F8F7F4)",
            color: esFondoOscuro ? "#E6E2DA" : "var(--ct-6e6861, #6E6861)",
            fontSize: "0.75rem",
            lineHeight: 1.4,
          }}
        >
          {alt || "Imagen adjunta en chat"} (enlace temporal expirado)
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={onAmpliar}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onAmpliar();
          }}
          title={alt ? `Ampliar imagen: ${alt}` : "Toca para ampliar imagen"}
          aria-label="Ampliar imagen"
          style={
            /^sticker$/i.test((alt || "").trim())
              ? {
                  cursor: "zoom-in",
                  borderRadius: "10px",
                  overflow: "hidden",
                  background: "transparent",
                  display: "inline-flex",
                  padding: "2px",
                }
              : {
                  cursor: "zoom-in",
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: esFondoOscuro
                    ? "1px solid var(--cb-ffffff-a240, rgba(255,255,255,0.24))"
                    : "1px solid var(--cb-e6e2da, #E6E2DA)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                }
          }
        >
          <img
            src={srcEfectivo}
            alt={alt || "Fotografía en chat"}
            loading="lazy"
            onError={() => {
              if (!usarProxy) {
                setUsarProxy(true);
              } else {
                setFalloCarga(true);
              }
            }}
            style={
              /^sticker$/i.test((alt || "").trim())
                ? {
                    display: "block",
                    width: "auto",
                    maxWidth: "148px",
                    maxHeight: "148px",
                    objectFit: "contain",
                  }
                : {
                    display: "block",
                    width: "100%",
                    maxHeight: "265px",
                    objectFit: "cover",
                  }
            }
          />
        </div>
      )}

      {alt && !falloCarga && (
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 600,
            color: esFondoOscuro ? "#E6E2DA" : "var(--ct-6e6861, #6E6861)",
          }}
        >
          {/^sticker$/i.test(alt.trim()) ? "🏷️ Sticker" : alt}
        </span>
      )}

      {/* Acciones directas sobrias: Ampliar, Descargar, Reenviar (omitidas en stickers para mantenerlos livianos) */}
      {!falloCarga && !/^sticker$/i.test((alt || "").trim()) && (
        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn-responsive-accion"
            onClick={onAmpliar}
            title="Ampliar fotografía en pantalla completa"
            aria-label="Ampliar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "4px",
              minHeight: "30px",
              minWidth: "32px",
              padding: "4px 9px",
              borderRadius: "7px",
              border: esFondoOscuro ? "1px solid var(--cb-ffffff-a250, rgba(255,255,255,0.25))" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: esFondoOscuro ? "rgba(255,255,255,0.12)" : "var(--cf-ffffff, #FFFFFF)",
              color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
              fontSize: "0.71rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <ZoomIn size={13} />
            <span className="btn-texto-responsive">Ampliar</span>
          </button>

          <button
            type="button"
            className="btn-responsive-accion"
            onClick={() => void descargarImagenChatOmnicanal(url, alt || "imagen-chat")}
            title="Descargar fotografía"
            aria-label="Descargar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "4px",
              minHeight: "30px",
              minWidth: "32px",
              padding: "4px 9px",
              borderRadius: "7px",
              border: esFondoOscuro ? "1px solid var(--cb-ffffff-a250, rgba(255,255,255,0.25))" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: esFondoOscuro ? "rgba(255,255,255,0.12)" : "var(--cf-ffffff, #FFFFFF)",
              color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
              fontSize: "0.71rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Download size={13} />
            <span className="btn-texto-responsive">Descargar</span>
          </button>

          <button
            type="button"
            className="btn-responsive-accion"
            onClick={onReenviar}
            title="Reenviar fotografía por WhatsApp o al Chat Grupal del Equipo"
            aria-label="Reenviar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "4px",
              minHeight: "30px",
              minWidth: "32px",
              padding: "4px 9px",
              borderRadius: "7px",
              border: esFondoOscuro ? "1px solid var(--cb-ffffff-a250, rgba(255,255,255,0.25))" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: esFondoOscuro ? "rgba(255,255,255,0.12)" : "var(--cf-ffffff, #FFFFFF)",
              color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
              fontSize: "0.71rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Forward size={13} />
            <span className="btn-texto-responsive">Reenviar</span>
          </button>
        </div>
      )}
    </div>
  );
}

function TarjetaAudioBurbujaOmnicanal({
  url,
  mimeType,
  yaTranscrito,
  procesando,
  esFondoOscuro,
  onTranscribir,
  onResponderAria,
}: {
  url: string | null;
  mimeType?: string;
  yaTranscrito?: boolean;
  procesando?: boolean;
  esFondoOscuro: boolean;
  onTranscribir?: () => void;
  onResponderAria?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [usarProxy, setUsarProxy] = useState(false);
  const [falloAudio, setFalloAudio] = useState(false);
  const [velocidad, setVelocidad] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    setUsarProxy(false);
    setFalloAudio(false);
    setVelocidad(1);
  }, [url]);

  const srcEfectivo = url
    ? usarProxy
      ? construirUrlProxyMediaOmnicanal(url, false)
      : url
    : null;

  const alternarVelocidad = () => {
    const siguiente: 1 | 1.5 | 2 = velocidad === 1 ? 1.5 : velocidad === 1.5 ? 2 : 1;
    setVelocidad(siguiente);
    if (audioRef.current) {
      audioRef.current.playbackRate = siguiente;
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        padding: "9px 11px",
        borderRadius: "10px",
        background: esFondoOscuro ? "rgba(255,255,255,0.12)" : "var(--cf-f8f7f4, #F8F7F4)",
        border: esFondoOscuro ? "1px solid var(--cb-ffffff-a240, rgba(255,255,255,0.24))" : "1px solid var(--cb-e6e2da, #E6E2DA)",
        minWidth: "min(255px, 100%)",
        maxWidth: "330px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "0.75rem",
            fontWeight: 700,
            color: esFondoOscuro ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
          }}
        >
          <Mic size={14} color={esFondoOscuro ? "#E6E2DA" : "#57524C"} />
          <span>Nota de voz</span>
        </span>

        {srcEfectivo && !falloAudio && (
          <button
            type="button"
            onClick={alternarVelocidad}
            title="Cambiar velocidad de reproducción (1x / 1.5x / 2x)"
            aria-label={`Velocidad ${velocidad}x`}
            style={{
              padding: "2px 8px",
              borderRadius: "999px",
              border: esFondoOscuro ? "1px solid var(--cb-ffffff-a300, rgba(255,255,255,0.3))" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: esFondoOscuro ? "rgba(255,255,255,0.16)" : "var(--cf-ffffff, #FFFFFF)",
              color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
              fontSize: "0.69rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {velocidad}x
          </button>
        )}
      </div>

      {srcEfectivo && !falloAudio ? (
        <audio
          ref={audioRef}
          controls
          preload="metadata"
          src={srcEfectivo}
          onPlay={() => {
            if (audioRef.current) {
              audioRef.current.playbackRate = velocidad;
            }
          }}
          onError={() => {
            if (!usarProxy) {
              setUsarProxy(true);
            } else {
              setFalloAudio(true);
            }
          }}
          style={{
            width: "100%",
            height: "36px",
            borderRadius: "8px",
          }}
        >
          {mimeType && <source src={srcEfectivo} type={mimeType} />}
        </audio>
      ) : (
        <div
          style={{
            fontSize: "0.74rem",
            color: esFondoOscuro ? "#E6E2DA" : "var(--ct-6e6861, #6E6861)",
            lineHeight: 1.38,
          }}
        >
          {url
            ? "El enlace temporal del audio expiró en WhatsApp."
            : "Nota de voz recibida antes de activar la captura de audio. Las nuevas notas incluirán reproductor y transcripción automática."}
        </div>
      )}

      {url && !falloAudio && (onTranscribir || onResponderAria) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {onTranscribir && (
            <button
              type="button"
              disabled={procesando}
              onClick={onTranscribir}
              title="Escuchar nota de voz con IA y guardar transcripción como Nota Interna"
              aria-label="Transcribir nota de voz"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                minHeight: "30px",
                padding: "4px 9px",
                borderRadius: "7px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-3a3530, #3A3530)",
                fontSize: "0.71rem",
                fontWeight: 600,
                cursor: procesando ? "wait" : "pointer",
              }}
            >
              {procesando ? <Loader2 size={12} /> : <StickyNote size={12} />}
              <span>{yaTranscrito ? "Ver nota" : "Transcribir"}</span>
            </button>
          )}

          {onResponderAria && (
            <button
              type="button"
              disabled={procesando}
              onClick={onResponderAria}
              title="Transcribir nota de voz como Nota Interna y responder al cliente usando ARIA"
              aria-label="Responder con ARIA"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                minHeight: "30px",
                padding: "4px 9px",
                borderRadius: "7px",
                border: "1px solid #2F4737",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.71rem",
                fontWeight: 600,
                cursor: procesando ? "wait" : "pointer",
              }}
            >
              {procesando ? <Loader2 size={12} /> : <Bot size={12} />}
              <span>Responder IA</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TarjetaDocumentoBurbujaOmnicanal({
  url,
  nombre,
  esFondoOscuro,
}: {
  url: string;
  nombre: string;
  esFondoOscuro: boolean;
}) {
  const urlDescarga = construirUrlProxyMediaOmnicanal(url, true);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px",
        padding: "9px 11px",
        borderRadius: "10px",
        background: esFondoOscuro ? "rgba(255,255,255,0.12)" : "var(--cf-f8f7f4, #F8F7F4)",
        border: esFondoOscuro ? "1px solid var(--cb-ffffff-a240, rgba(255,255,255,0.24))" : "1px solid var(--cb-e6e2da, #E6E2DA)",
        maxWidth: "320px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
        <div
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "8px",
            background: esFondoOscuro ? "rgba(255,255,255,0.18)" : "var(--cf-f4f2ee, #F4F2EE)",
            color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
            border: esFondoOscuro ? "none" : "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <FileText size={16} />
        </div>
        <span
          title={nombre}
          style={{
            fontSize: "0.77rem",
            fontWeight: 600,
            color: esFondoOscuro ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {nombre}
        </span>
      </div>

      <div style={{ display: "inline-flex", gap: "5px", flexShrink: 0 }}>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          title="Abrir documento en nueva pestaña"
          aria-label="Abrir documento"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "30px",
            height: "30px",
            borderRadius: "7px",
            border: esFondoOscuro ? "1px solid var(--cb-ffffff-a280, rgba(255,255,255,0.28))" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
            background: esFondoOscuro ? "rgba(255,255,255,0.14)" : "var(--cf-ffffff, #FFFFFF)",
            color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
            textDecoration: "none",
          }}
        >
          <ExternalLink size={14} />
        </a>
        <a
          href={urlDescarga}
          download={nombre}
          title="Descargar documento"
          aria-label="Descargar documento"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "30px",
            height: "30px",
            borderRadius: "7px",
            border: esFondoOscuro ? "1px solid var(--cb-ffffff-a280, rgba(255,255,255,0.28))" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
            background: esFondoOscuro ? "rgba(255,255,255,0.14)" : "var(--cf-ffffff, #FFFFFF)",
            color: esFondoOscuro ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
            textDecoration: "none",
          }}
        >
          <Download size={14} />
        </a>
      </div>
    </div>
  );
}

function renderContenidoMensajeOmnicanal(
  mensaje: MensajeOmnicanal,
  esFondoOscuro: boolean,
  acciones?: {
    onAmpliarImagen?: (url: string, alt?: string) => void;
    onReenviarImagen?: (url: string, alt?: string) => void;
    onTranscribirAudio?: (url: string, mime?: string) => void;
    onResponderAudioConAria?: (url: string, mime?: string) => void;
    procesandoAudio?: boolean;
    /** Contacto compartido por el cliente → «Quién recibe» del pedido */
    onUsarContactoComoReceptor?: (valor: string) => void;
    receptorActual?: string | null;
  }
): React.ReactNode {
  // Contacto de WhatsApp compartido (casi siempre es la persona que recibe el pedido)
  const textoContactos = (mensaje.contenido || "").trim();
  const contactosCompartidos = extraerContactosCompartidos(textoContactos);
  const esContactoNoLeido = /^mensaje\s*\(\s*contacts\s*\)$/i.test(textoContactos);
  if (contactosCompartidos.length > 0 || esContactoNoLeido) {
    const estiloBotonContacto: React.CSSProperties = {
      display: "inline-flex",
      alignItems: "center",
      gap: "4px",
      padding: "4px 9px",
      borderRadius: "7px",
      border: "1px solid var(--cb-ceddd3, #CEDDD3)",
      background: "var(--cf-ffffff, #FFFFFF)",
      color: "var(--ct-2f4737, #2F4737)",
      fontSize: "0.72rem",
      fontWeight: 700,
      textDecoration: "none",
      cursor: "pointer",
    };
    if (esContactoNoLeido) {
      return (
        <div
          style={{
            padding: "8px 10px",
            borderRadius: "8px",
            border: "1px solid var(--cb-fde68a, #FDE68A)",
            background: "var(--cf-fffbeb, #FFFBEB)",
            color: "var(--ct-92400e, #92400E)",
            fontSize: "0.77rem",
            lineHeight: 1.4,
          }}
        >
          <strong>👤 Contacto compartido</strong>
          <div style={{ fontSize: "0.73rem" }}>
            Llegó antes de que el sistema leyera los contactos: el nombre y el número solo se ven
            en el celular. Suele ser la persona que recibe el pedido.
          </div>
        </div>
      );
    }
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {contactosCompartidos.map((c, idx) => {
          const valorReceptor = [c.nombre, c.telefono].filter(Boolean).join(" ").trim();
          const digitos = String(c.telefono || "").replace(/[^\d+]/g, "");
          const digitosWa = digitos.replace(/^\+/, "").replace(/^0(?=9\d{8}$)/, "593");
          const yaEsReceptor =
            Boolean(acciones?.receptorActual) &&
            String(acciones?.receptorActual || "").trim() === valorReceptor;
          return (
            <div
              key={`${c.nombre}-${idx}`}
              style={{
                padding: "9px 11px",
                borderRadius: "10px",
                border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                background: "var(--cf-f2f6f3, #F2F6F3)",
                color: "var(--ct-221e1b, #221E1B)",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                  👤 Contacto compartido
                </span>
                <strong style={{ fontSize: "0.9rem" }}>{c.nombre || "Sin nombre"}</strong>
                {c.telefono && <span style={{ fontSize: "0.82rem" }}>{c.telefono}</span>}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {acciones?.onUsarContactoComoReceptor && valorReceptor && (
                  <button
                    type="button"
                    disabled={yaEsReceptor}
                    onClick={() => acciones.onUsarContactoComoReceptor?.(valorReceptor)}
                    title="Guardar este contacto en «Quién recibe» del pedido"
                    style={{
                      ...estiloBotonContacto,
                      background: yaEsReceptor ? "#DCFCE7" : "#1B2E22",
                      color: yaEsReceptor ? "#166534" : "#FFFFFF",
                      border: yaEsReceptor ? "1px solid #86EFAC" : "1px solid #1B2E22",
                      cursor: yaEsReceptor ? "default" : "pointer",
                    }}
                  >
                    {yaEsReceptor ? "✓ Es quien recibe" : "Usar como quién recibe"}
                  </button>
                )}
                {digitos && (
                  <a href={`tel:${digitos}`} style={estiloBotonContacto}>
                    📞 Llamar
                  </a>
                )}
                {digitosWa.length >= 10 && (
                  <a
                    href={`https://wa.me/${digitosWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={estiloBotonContacto}
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (/^mensaje\s*\(\s*unsupported\s*\)$/i.test((mensaje.contenido || "").trim())) {
    return (
      <div
        style={{
          padding: "8px 10px",
          borderRadius: "8px",
          border: "1px solid var(--cb-fde68a, #FDE68A)",
          background: "var(--cf-fffbeb, #FFFBEB)",
          color: "var(--ct-92400e, #92400E)",
          display: "flex",
          flexDirection: "column",
          gap: "3px",
          fontSize: "0.77rem",
          lineHeight: 1.4,
        }}
      >
        <strong style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <AlertTriangle size={13} style={{ flexShrink: 0 }} />
          <span>Aviso no compatible con la API de WhatsApp</span>
        </strong>
        <span style={{ fontSize: "0.73rem", color: "var(--ct-78350f, #78350F)" }}>
          Meta no entrega a la web el contenido de alertas automáticas de otras empresas (ej. Facebook, bancos o códigos OTP), encuestas ni mensajes editados. Puedes verlo completo en tu celular.
        </span>
      </div>
    );
  }

  const segmentos = extraerSegmentosMultimediaMensaje(
    mensaje.contenido || "",
    mensaje.detalle
  );
  const tieneSegmentoAudio = segmentos.some((s) => s.tipo === "audio");
  const esMensajeVozSinUrl =
    !tieneSegmentoAudio &&
    (mensaje.tipoContenido === "AUDIO" ||
      /🎤\s*Nota de voz recibida/i.test(mensaje.contenido || ""));
  const yaTranscrito = Boolean(
    mensaje.detalle &&
      typeof mensaje.detalle === "object" &&
      ((mensaje.detalle as Record<string, unknown>).transcripcion ||
        (mensaje.detalle as Record<string, unknown>).nota_transcripcion_id)
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {esMensajeVozSinUrl && (
        <TarjetaAudioBurbujaOmnicanal
          url={null}
          esFondoOscuro={esFondoOscuro}
        />
      )}

      {segmentos.map((seg, idx) => {
        if (seg.tipo === "audio") {
          return (
            <TarjetaAudioBurbujaOmnicanal
              key={`aud-${idx}`}
              url={seg.url}
              mimeType={seg.mime ?? undefined}
              yaTranscrito={yaTranscrito}
              procesando={acciones?.procesandoAudio}
              esFondoOscuro={esFondoOscuro}
              onTranscribir={
                acciones?.onTranscribirAudio
                  ? () => acciones.onTranscribirAudio!(seg.url, seg.mime ?? undefined)
                  : undefined
              }
              onResponderAria={
                acciones?.onResponderAudioConAria
                  ? () => acciones.onResponderAudioConAria!(seg.url, seg.mime ?? undefined)
                  : undefined
              }
            />
          );
        }
        if (seg.tipo === "documento") {
          return (
            <TarjetaDocumentoBurbujaOmnicanal
              key={`doc-${idx}`}
              url={seg.url}
              nombre={seg.nombre}
              esFondoOscuro={esFondoOscuro}
            />
          );
        }
        if (seg.tipo === "imagen") {
          return (
            <TarjetaImagenBurbujaOmnicanal
              key={`img-${idx}`}
              url={seg.url}
              alt={seg.alt}
              esFondoOscuro={esFondoOscuro}
              onAmpliar={() => acciones?.onAmpliarImagen?.(seg.url, seg.alt)}
              onReenviar={() => acciones?.onReenviarImagen?.(seg.url, seg.alt)}
            />
          );
        }
        if (esMensajeVozSinUrl && /^🎤\s*Nota de voz recibida por WhatsApp$/i.test(seg.texto.trim())) {
          return null;
        }
        const textoNormalizado = /^mensaje\s*\(\s*sticker\s*\)$/i.test(seg.texto.trim())
          ? "🏷️ Sticker (recibido antes de activar vista de stickers)"
          : seg.texto.replace(
              /🎙️\s*Transcripción de nota de voz\s*:/gi,
              "🎙️ Audio:"
            );
        const { textoLimpio: textoSinBtns, botones } = extraerBotonesInteractivosMensaje(textoNormalizado);
        const { textoLimpio, botonUrl: botonUrlInline } = extraerBotonUrlMensaje(textoSinBtns);
        return (
          <div key={`txt-${idx}`} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {textoLimpio && (
              <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {renderTextoConEnlaces(textoLimpio, esFondoOscuro)}
              </div>
            )}
            {botonUrlInline && !(mensaje.detalle as Record<string, any> | undefined)?.boton_url && (
              <a
                href={botonUrlInline.url}
                target="_blank"
                rel="noopener noreferrer"
                title={botonUrlInline.url}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  marginTop: "2px",
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: esFondoOscuro
                    ? "1px solid rgba(255,255,255,0.35)"
                    : "1px solid #C6DEC9",
                  background: esFondoOscuro ? "rgba(255,255,255,0.14)" : "#F4FAF6",
                  color: esFondoOscuro ? "#FFFFFF" : "#15803D",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                <ExternalLink size={13} />
                <span>{botonUrlInline.texto}</span>
              </a>
            )}
            {botones.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "2px" }}>
                {botones.map((btnTxt, bIdx) => (
                  <span
                    key={`btn-${bIdx}`}
                    title="Botón interactivo enviado al cliente"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "3px 9px",
                      borderRadius: "999px",
                      border: esFondoOscuro
                        ? "1px solid rgba(255,255,255,0.35)"
                        : "1px solid #B7D4C2",
                      background: esFondoOscuro
                        ? "rgba(255,255,255,0.14)"
                        : "#F2F6F3",
                      color: esFondoOscuro ? "#FFFFFF" : "#2F4737",
                      fontSize: "0.71rem",
                      fontWeight: 700,
                    }}
                  >
                    {btnTxt}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {(() => {
        const bUrl = (mensaje.detalle as Record<string, any> | undefined)?.boton_url as
          | { texto?: string; url_destino?: string; url_rastreable?: string }
          | undefined;
        const href = bUrl?.url_destino || bUrl?.url_rastreable;
        if (!href) return null;
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            title={bUrl?.url_rastreable ? `${href} (${bUrl.url_rastreable})` : href}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              marginTop: "2px",
              paddingTop: "8px",
              paddingBottom: "2px",
              borderTop: esFondoOscuro
                ? "1px solid rgba(255,255,255,0.22)"
                : "1px solid var(--cb-dcd8d0, #DCD8D0)",
              color: esFondoOscuro ? "#FFFFFF" : "#16A34A",
              fontSize: "0.8rem",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            <ExternalLink size={14} />
            <span>{bUrl?.texto || "Ver enlace"}</span>
          </a>
        );
      })()}
    </div>
  );
}

function badgeEstadoAtencion(estado: EstadoAtencionOmnicanal): {
  etiqueta: string;
  fondo: string;
  texto: string;
  borde: string;
} {
  switch (estado) {
    case "ESCALADO_HUMANO":
      return {
        etiqueta: "Requiere humano",
        fondo: "var(--cf-faf2f2, #FAF2F2)",
        texto: "var(--ct-8a2e2e, #8A2E2E)",
        borde: "var(--cb-e5caca, #E5CACA)",
      };
    case "EN_ATENCION_ASESORA":
      return {
        etiqueta: "Atención humana",
        fondo: "var(--cf-f4f2ee, #F4F2EE)",
        texto: "var(--ct-3a3530, #3A3530)",
        borde: "var(--cb-e6e2da, #E6E2DA)",
      };
    case "EN_ESPERA_CLIENTE":
      return {
        etiqueta: "Espera cliente",
        fondo: "var(--cf-f4f2ee, #F4F2EE)",
        texto: "var(--ct-6e6861, #6E6861)",
        borde: "var(--cb-e6e2da, #E6E2DA)",
      };
    case "CERRADO":
      return {
        etiqueta: "Cerrado",
        fondo: "var(--cf-f4f2ee, #F4F2EE)",
        texto: "var(--ct-847d74, #847D74)",
        borde: "var(--cb-e6e2da, #E6E2DA)",
      };
    default:
      return {
        etiqueta: "IA activa",
        fondo: "var(--cf-f2f5f3, #F2F5F3)",
        texto: "var(--ct-2f4737, #2F4737)",
        borde: "var(--cb-dce4df, #DCE4DF)",
      };
  }
}

export function ConsolaVentasOmnicanal({
  negocio,
  datosIniciales,
  errorInicial,
  vistaInicial,
  disenoCompacto = false,
  vistasEnMenuLateral = false,
  contactosBajoDemanda = false,
  recargasLigeras = false,
  urlTablero,
  urlMensajes,
  usuarioActualId,
}: PropsConsolaVentasOmnicanal) {
  const negNorm = negocio.trim().toLowerCase();
  const cacheKey = `eco_omnicanal_tablero_${negNorm}`;

  const vistaInicialResuelta = normalizarVistaConsolaOmnicanal(vistaInicial);
  const [pestana, setPestana] = useVistaPanelQuery<PestanaPrincipal>(
    VISTAS_CONSOLA_OMNICANAL,
    "inbox",
    vistaInicialResuelta
  );
  const [tablero, setTablero] = useState<DatosTableroOmnicanal>(
    datosIniciales ?? {
      usuarioActualId: null,
      usuarioActualNombre: "Tú",
      conversaciones: [],
      etiquetas: [],
      respuestasRapidas: [],
      equipo: [],
      usuariosYClientes: [],
      pedidosWeb: [],
    }
  );
  const [cargando, setCargando] = useState<boolean>(!datosIniciales);
  const [importandoHistorialAria, setImportandoHistorialAria] = useState<boolean>(false);
  const [mensajeInfo, setMensajeInfo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(errorInicial ?? null);

  // Estado de la Bandeja estilo ManyChat (WhatsApp YCloud, Web, Facebook, Instagram, Telegram, TikTok)
  const [filtroIzquierdo, setFiltroIzquierdo] = useState<FiltroBandejaIzquierda>("todos");
  const [canalFiltro, setCanalFiltro] = useState<"todos" | CanalOmnicanal>("todos");
  const [etiquetaFiltroId, setEtiquetaFiltroId] = useState<string | null>(null);
  const [filtroPagoRapido, setFiltroPagoRapido] = useState<null | "pagado_hoy" | "reservas">(null);
  const [vendedorFiltroId, setVendedorFiltroId] = useState<string | null>(null);
  const [soloNoLeidos, setSoloNoLeidos] = useState<boolean>(false);
  // Selección múltiple de chats para acciones masivas (claveGrupo → ids de conversaciones del grupo).
  const [modoSeleccionMasiva, setModoSeleccionMasiva] = useState<boolean>(false);
  const [seleccionMasiva, setSeleccionMasiva] = useState<Record<string, string[]>>({});
  const [menuMasivo, setMenuMasivo] = useState<null | "cerrar" | "etiquetar">(null);
  const [procesandoMasivo, setProcesandoMasivo] = useState<boolean>(false);
  const [soloAtencionHumana, setSoloAtencionHumana] = useState<boolean>(false);
  const [estadoAperturaFiltro, setEstadoAperturaFiltro] = useState<"abiertos" | "cerrados" | "todos">(
    "abiertos"
  );
  const [diasAtrasCerrados, setDiasAtrasCerrados] = useState<number>(3);
  const [forzandoActualizacionChats, setForzandoActualizacionChats] = useState<boolean>(false);
  const [busquedaInbox, setBusquedaInbox] = useState<string>("");
  const [modalEtiquetasAbierto, setModalEtiquetasAbierto] = useState<boolean>(false);

  const [conversacionActivaId, setConversacionActivaId] = useState<string | null>(
    datosIniciales?.conversaciones[0]?.id ?? null
  );
  // Evita que recargarTablero vuelva a abrir el primer chat después de cerrar o salir a la lista
  const salioIntencionalmenteChatRef = useRef<boolean>(false);
  useEffect(() => {
    if (conversacionActivaId) {
      salioIntencionalmenteChatRef.current = false;
    }
  }, [conversacionActivaId]);
  const [mensajesActivos, setMensajesActivos] = useState<MensajeOmnicanal[]>([]);
  const [mensajesConversacionId, setMensajesConversacionId] = useState<string | null>(null);
  // Ventana de mensajes dibujados (los últimos N; el resto al pedirlo o al saltar a uno anterior)
  const MENSAJES_VENTANA_INICIAL = 60;
  const [limiteMensajesVisibles, setLimiteMensajesVisibles] = useState<number>(MENSAJES_VENTANA_INICIAL);
  const [cargandoMensajes, setCargandoMensajes] = useState<boolean>(false);

  // Compositor de respuesta humana / nota interna / menú Opciones unificado
  const [textoRespuesta, setTextoRespuesta] = useState<string>("");
  const [modoNotaInterna, setModoNotaInterna] = useState<boolean>(false);
  const [enviandoMensaje, setEnviandoMensaje] = useState<boolean>(false);
  const [mostrarMenuRespuestas, setMostrarMenuRespuestas] = useState<boolean>(false);
  const [mostrarMenuAdjuntar, setMostrarMenuAdjuntar] = useState<boolean>(false);
  const [vistaMenuOpciones, setVistaMenuOpciones] = useState<"principal" | "asignar" | "privacidad">("principal");
  const [modalCatalogoChatAbierto, setModalCatalogoChatAbierto] = useState<boolean>(false);
  const [modalLinkPagoAbierto, setModalLinkPagoAbierto] = useState<boolean>(false);
  const [modalCompartirChatAbierto, setModalCompartirChatAbierto] = useState<boolean>(false);
  const [jsonCopiadoReciente, setJsonCopiadoReciente] = useState<boolean>(false);
  const [montoLinkPagoOverride, setMontoLinkPagoOverride] = useState<number | null>(null);
  const [configCheckoutTienda, setConfigCheckoutTienda] =
    useState<ConfiguracionTiendaCheckout | null>(null);
  const [cargandoDatosPago, setCargandoDatosPago] = useState<boolean>(false);
  const [qrDeunaSugeridoUrl, setQrDeunaSugeridoUrl] = useState<string | null>(null);
  const [solicitudTarjetaDescartadaMsgId, setSolicitudTarjetaDescartadaMsgId] = useState<
    string | null
  >(null);
  const [respuestaSeleccionadaId, setRespuestaSeleccionadaId] = useState<string | null>(null);
  const [imagenAdjuntaAsesorUrl, setImagenAdjuntaAsesorUrl] = useState<string | null>(null);
  const [documentoAdjuntoAsesor, setDocumentoAdjuntoAsesor] = useState<{
    url: string;
    nombre: string;
  } | null>(null);
  const [subiendoImagenAsesor, setSubiendoImagenAsesor] = useState<boolean>(false);
  const [procesandoAudioMsgId, setProcesandoAudioMsgId] = useState<string | null>(null);
  const inputFotoAsesorRef = useRef<HTMLInputElement>(null);
  const inputCamaraAsesorRef = useRef<HTMLInputElement>(null);
  const inputDocumentoAsesorRef = useRef<HTMLInputElement>(null);
  const textareaCompositorRef = useRef<HTMLTextAreaElement>(null);

  // Pull-to-refresh táctil en móvil (deslizar hacia abajo en lista o conversación)
  const [pullOffsetPx, setPullOffsetPx] = useState<number>(0);
  const [refrescandoPull, setRefrescandoPull] = useState<boolean>(false);
  const touchPullInicioYRef = useRef<number | null>(null);
  const scrollListaRef = useRef<HTMLDivElement>(null);

  // Visor lightbox de imagen ampliada y modal de reenvío (a WhatsApp o Chat Grupal del Equipo)
  const [visorImagenDatos, setVisorImagenDatos] = useState<DatosImagenAmpliadaChat | null>(null);
  const [guardandoFotoPedidoVisor, setGuardandoFotoPedidoVisor] = useState<boolean>(false);
  // Imagen del chat usada como recibo para confirmar el pago
  const [fotoConfirmarPago, setFotoConfirmarPago] = useState<string | null>(null);
  const [guardandoTarjetaVisor, setGuardandoTarjetaVisor] = useState<boolean>(false);
  // «Validar pago» de la alerta: aviso estándar al cliente (skill avisos-al-cliente)
  const [avisoPagoValidado, setAvisoPagoValidado] = useState<{
    conversacionId: string;
    texto: string;
    estadoAtencion: string | null;
    enviando: boolean;
  } | null>(null);
  const [reenvioModalDatos, setReenvioModalDatos] = useState<{
    destino: "equipo" | "whatsapp";
    payload: DatosReenvioMensajeModal;
  } | null>(null);

  // Popovers flotantes estilo ManyChat en cabecera (Etiquetas, Recuérdamelo en, Motivo de cierre, Privacidad Personal)
  const [menuCabeceraAbierto, setMenuCabeceraAbierto] = useState<
    "etiquetas" | "recordatorio" | "cierre" | "privacidad" | null
  >(null);
  const usuarioActualIdRef = useRef<string | null>(tablero.usuarioActualId ?? null);
  usuarioActualIdRef.current = tablero.usuarioActualId ?? null;
  const [mostrarSelectorFechaCustom, setMostrarSelectorFechaCustom] = useState<boolean>(false);
  const [recordatorioFecha, setRecordatorioFecha] = useState<string>("");
  const [recordatorioNota, setRecordatorioNota] = useState<string>("");
  const [notaCierreInput, setNotaCierreInput] = useState<string>("");
  const [ahoraMsTick, setAhoraMsTick] = useState<number>(() => Date.now());

  // Retorno desde Chat Grupal del Equipo hacia una conversación/mensaje compartido
  const [mensajeResaltadoId, setMensajeResaltadoId] = useState<string | null>(null);
  // Alerta de mensajes no leídos en el Chat del Equipo (destellos + badge en el botón Chat equipo)
  const [noLeidosChatEquipo, setNoLeidosChatEquipo] = useState<number>(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      __ecoChatEquipoNoLeidos?: Record<string, number>;
    };
    const inicial = Number(w.__ecoChatEquipoNoLeidos?.[negNorm] ?? 0);
    if (inicial > 0) setNoLeidosChatEquipo(inicial);

    const alNoLeidos = (ev: Event) => {
      const det = (ev as CustomEvent<{ negocio?: string; cantidad?: number }>).detail;
      if (det?.negocio && det.negocio !== negNorm) return;
      setNoLeidosChatEquipo(Math.max(0, Number(det?.cantidad ?? 0)));
    };
    const alLeido = (ev: Event) => {
      const det = (ev as CustomEvent<{ negocio?: string }>).detail;
      if (det?.negocio && det.negocio !== negNorm) return;
      setNoLeidosChatEquipo(0);
    };

    window.addEventListener("eco:chat-equipo-no-leidos", alNoLeidos);
    window.addEventListener("eco:chat-equipo-leido", alLeido);
    return () => {
      window.removeEventListener("eco:chat-equipo-no-leidos", alNoLeidos);
      window.removeEventListener("eco:chat-equipo-leido", alLeido);
    };
  }, [negNorm]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const activa = pestana === "chat_equipo";
    window.dispatchEvent(
      new CustomEvent("eco:pestana-chat-equipo-activa", {
        detail: { negocio: negNorm, activa },
      })
    );
    if (activa) {
      setNoLeidosChatEquipo(0);
    }
    return () => {
      if (activa) {
        window.dispatchEvent(
          new CustomEvent("eco:pestana-chat-equipo-activa", {
            detail: { negocio: negNorm, activa: false },
          })
        );
      }
    };
  }, [negNorm, pestana]);
  // Buscar texto dentro del chat abierto
  const [buscadorChatAbierto, setBuscadorChatAbierto] = useState<boolean>(false);
  const [textoBuscadorChat, setTextoBuscadorChat] = useState<string>("");
  const [indiceBuscadorChat, setIndiceBuscadorChat] = useState<number>(0);
  // Navegación y franjas de color por fecha (Hoy / Ayer / Anteayer y ciclo de 3 tonos)
  const [diaActivoScroll, setDiaActivoScroll] = useState<string | null>(null);
  const [diaPendienteSalto, setDiaPendienteSalto] = useState<string | null>(null);
  const [diaResaltado, setDiaResaltado] = useState<string | null>(null);
  const [citaResaltadaTexto, setCitaResaltadaTexto] = useState<string | null>(null);
  const [origenSaltoMensajeId, setOrigenSaltoMensajeId] = useState<string | null>(null);
  const [selectorReaccionMsgId, setSelectorReaccionMsgId] = useState<string | null>(null);
  const [enviandoReaccionMsgId, setEnviandoReaccionMsgId] = useState<string | null>(null);
  const [mensajeResponderCita, setMensajeResponderCita] = useState<MensajeOmnicanal | null>(null);
  const deepLinkProcesadoRef = useRef<boolean>(false);

  const EMOJIS_REACCION_CHAT = ["👍", "❤️", "🙏", "😊", "💐", "✅"] as const;

  useEffect(() => {
    setOrigenSaltoMensajeId(null);
    setSelectorReaccionMsgId(null);
    setMensajeResponderCita(null);
    setFiltroCategoriaChat("TODAS");
  }, [conversacionActivaId]);

  useEffect(() => {
    if (!mostrarMenuRespuestas && !textoRespuesta.trim().startsWith("/")) {
      setFiltroCategoriaChat("TODAS");
    }
  }, [mostrarMenuRespuestas, textoRespuesta]);

  // Eliminación completa de conversación (exclusivo Administrador)
  const [conversacionAEliminar, setConversacionAEliminar] =
    useState<ConversacionOmnicanal | null>(null);
  const [textoConfirmarEliminarConv, setTextoConfirmarEliminarConv] = useState<string>("");
  const [eliminandoConversacion, setEliminandoConversacion] = useState<boolean>(false);
  const [respuestaPendienteEliminar, setRespuestaPendienteEliminar] = useState<{
    id: string;
    atajo: string;
    titulo: string;
  } | null>(null);
  const [eliminandoRespuesta, setEliminandoRespuesta] = useState<boolean>(false);
  const [busquedaRespuestasRapidas, setBusquedaRespuestasRapidas] = useState<string>("");
  const [filtroCategoriaRespuestas, setFiltroCategoriaRespuestas] = useState<string>("TODAS");
  const [filtroCategoriaChat, setFiltroCategoriaChat] = useState<string>("TODAS");
  const [mostrarGestorCategoriasResp, setMostrarGestorCategoriasResp] = useState<boolean>(false);
  const [nuevaCategoriaResp, setNuevaCategoriaResp] = useState<string>("");
  const [nuevaCategoriaMostrarEnChat, setNuevaCategoriaMostrarEnChat] = useState<boolean>(true);
  const [categoriaEditandoNombre, setCategoriaEditandoNombre] = useState<{
    original: string;
    nuevo: string;
  } | null>(null);
  const [guardandoCategoriasResp, setGuardandoCategoriasResp] = useState<boolean>(false);
  const [botonUrlAdjunto, setBotonUrlAdjunto] = useState<{
    texto: string;
    url: string;
    titulo?: string;
  } | null>(null);

  // Datos del pedido al eliminar un chat: por defecto se eliminan (solo los no pagados).
  const [eliminarPedidosConChat, setEliminarPedidosConChat] = useState<boolean>(true);
  const [pedidosChatAEliminar, setPedidosChatAEliminar] = useState<{
    cargando: boolean;
    lista: Array<{
      tipo: "ORDEN" | "ENLACE";
      id: string;
      codigo: string;
      estado: string;
      totalUsd: number | null;
      fechaEntrega: string | null;
      eliminable: boolean;
      motivoConserva: string | null;
    }>;
    error: string | null;
  }>({ cargando: false, lista: [], error: null });

  useEffect(() => {
    setTextoConfirmarEliminarConv("");
    setEliminarPedidosConChat(true);
    if (!conversacionAEliminar || !/^[0-9a-f-]{36}$/i.test(conversacionAEliminar.id)) {
      setPedidosChatAEliminar({ cargando: false, lista: [], error: null });
      return;
    }
    let cancelado = false;
    setPedidosChatAEliminar({ cargando: true, lista: [], error: null });
    void obtenerPedidosChatParaEliminarAction({
      negocio: negocio,
      conversacionId: conversacionAEliminar.id,
    }).then((res) => {
      if (cancelado) return;
      setPedidosChatAEliminar(
        res.ok
          ? { cargando: false, lista: res.pedidos, error: null }
          : { cargando: false, lista: [], error: res.error }
      );
    });
    return () => {
      cancelado = true;
    };
  }, [conversacionAEliminar]);
  const [actualizandoPrivacidad, setActualizandoPrivacidad] = useState<boolean>(false);
  const [sincronizandoFotosGoogle, setSincronizandoFotosGoogle] = useState<boolean>(false);
  const [lineaWhatsappFiltroId, setLineaWhatsappFiltroId] = useState<string>("");
  const esAdminAplicacion = Boolean(tablero.esAdminAplicacion);
  const lineasWhatsappPropiasIds = useMemo(() => {
    const ids = new Set<string>();
    if (!tablero.usuarioActualId) return ids;
    for (const lw of tablero.lineasWhatsapp ?? []) {
      if (lw.titularUsuarioId && lw.titularUsuarioId === tablero.usuarioActualId) {
        ids.add(lw.id);
      }
    }
    return ids;
  }, [tablero.lineasWhatsapp, tablero.usuarioActualId]);
  const esTitularDeAlgunaLinea = lineasWhatsappPropiasIds.size > 0;
  const puedeGestionarPrivacidadConversacion = useCallback(
    (conv: ConversacionOmnicanal | null | undefined): boolean => {
      if (!conv || conv.id.startsWith("rt-")) return false;
      // La opción de marcar una conversación como privada (Personal) solo aplica al canal WhatsApp
      if (conv.canal !== "whatsapp") return false;
      if (esAdminAplicacion) return true;
      if (
        conv.visibilidad === "SOLO_TITULAR" &&
        Boolean(tablero.usuarioActualId) &&
        conv.titularPrivadoId === tablero.usuarioActualId
      ) {
        return true;
      }
      if (
        conv.lineaWhatsappId &&
        lineasWhatsappPropiasIds.has(conv.lineaWhatsappId) &&
        conv.visibilidad !== "SOLO_ADMIN"
      ) {
        return true;
      }
      return false;
    },
    [esAdminAplicacion, lineasWhatsappPropiasIds, tablero.usuarioActualId]
  );
  const puedeVerFiltroPersonales = useMemo(
    () =>
      esAdminAplicacion ||
      esTitularDeAlgunaLinea ||
      tablero.conversaciones.some(
        (c) =>
          c.visibilidad === "SOLO_TITULAR" &&
          Boolean(tablero.usuarioActualId) &&
          c.titularPrivadoId === tablero.usuarioActualId
      ),
    [esAdminAplicacion, esTitularDeAlgunaLinea, tablero.conversaciones, tablero.usuarioActualId]
  );
  const [modalFichaClienteContexto, setModalFichaClienteContexto] = useState<{
    conversacion?: ConversacionOmnicanal | null;
    contactoDirectorio?: ContactoUnificadoOmnicanal | null;
  } | null>(null);

  const [formRespuesta, setFormRespuesta] = useState<{
    id?: string | null;
    atajo: string;
    titulo: string;
    categoria: string;
    contenido: string;
    botonTexto?: string;
    botonUrl?: string;
    imagenUrl?: string;
    /** Preguntas del cliente que contesta (una por línea). undefined = no se tocan al guardar. */
    preguntasCliente?: string;
  }>({
    atajo: "",
    titulo: "",
    categoria: "Ventas",
    contenido: "",
    botonTexto: "",
    botonUrl: "",
    imagenUrl: "",
  });
  const [guardandoRespuesta, setGuardandoRespuesta] = useState<boolean>(false);

  // Filtros en pestañas Compras Web y Usuarios Web
  const [filtroTipoComprador, setFiltroTipoComprador] = useState<
    "todos" | "registrados" | "invitados" | "eventos"
  >("todos");
  const [filtroTipoUsuarioDir, setFiltroTipoUsuarioDir] = useState<
    "todos" | "registrados" | "invitados"
  >("todos");

  // Adaptación responsive y paneles laterales plegables (móvil / tablet / desktop)
  const [modoLayoutInbox, setModoLayoutInbox] = useState<"desktop" | "tablet" | "movil">("desktop");
  const [vistaMovilInbox, setVistaMovilInbox] = useState<"lista" | "chat" | "ficha">("lista");
  const historialMovilChatActivoRef = useRef<boolean>(false);
  const vistaMovilInboxRef = useRef<"lista" | "chat" | "ficha">("lista");
  vistaMovilInboxRef.current = vistaMovilInbox;

  // Auto-expandir el input de respuesta cuando el texto (escrito o cargado desde '/') ocupa 2 o más líneas
  useEffect(() => {
    const el = textareaCompositorRef.current;
    if (!el) return;
    const minH = modoLayoutInbox === "movil" ? 42 : 44;
    const maxH = modoLayoutInbox === "movil" ? 180 : 220;
    if (!textoRespuesta) {
      el.style.height = `${minH}px`;
      el.style.overflowY = "hidden";
      return;
    }
    el.style.height = "auto";
    const nextH = Math.min(maxH, Math.max(minH, el.scrollHeight));
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > maxH ? "auto" : "hidden";
  }, [textoRespuesta, modoLayoutInbox, vistaMovilInbox, conversacionActivaId]);

  // Sincroniza el botón "Atrás" físico/sistema del celular para que regrese a la lista de chats
  // en lugar de salir hacia el menú principal del panel.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (modoLayoutInbox === "movil" && vistaMovilInbox !== "lista") {
      if (!historialMovilChatActivoRef.current) {
        window.history.pushState({ omnicanalVistaMovil: vistaMovilInbox }, "");
        historialMovilChatActivoRef.current = true;
      }
    }
  }, [modoLayoutInbox, vistaMovilInbox]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      if (modoLayoutInbox !== "movil") return;
      const vistaActual = vistaMovilInboxRef.current;
      if (vistaActual === "ficha") {
        setVistaMovilInbox("chat");
        window.history.pushState({ omnicanalVistaMovil: "chat" }, "");
        historialMovilChatActivoRef.current = true;
        return;
      }
      if (vistaActual === "chat") {
        historialMovilChatActivoRef.current = false;
        setMenuCabeceraAbierto(null);
        setVistaMovilInbox("lista");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [modoLayoutInbox]);

  const volverAListaMovil = useCallback(() => {
    setMenuCabeceraAbierto(null);
    if (
      typeof window !== "undefined" &&
      modoLayoutInbox === "movil" &&
      historialMovilChatActivoRef.current
    ) {
      historialMovilChatActivoRef.current = false;
      setVistaMovilInbox("lista");
      window.history.back();
      return;
    }
    setVistaMovilInbox("lista");
  }, [modoLayoutInbox]);
  const [mostrarFiltrosInbox, setMostrarFiltrosInbox] = useState<boolean>(false);
  const [modalNotaMensaje, setModalNotaMensaje] = useState<{
    mensaje: MensajeOmnicanal;
    esSistema: boolean;
    tituloCorto: string;
    autor: string;
    copiado: boolean;
  } | null>(null);
  const [mostrarFichaTablet, setMostrarFichaTablet] = useState<boolean>(false);
  const [fichaDerechaDesktop, setFichaDerechaDesktop] = useState<boolean>(true);

  useEffect(() => {
    const actualizarModo = () => {
      const ancho = window.innerWidth;
      if (ancho <= 880) {
        setModoLayoutInbox("movil");
      } else if (ancho <= 1220) {
        setModoLayoutInbox("tablet");
      } else {
        setModoLayoutInbox("desktop");
      }
    };
    actualizarModo();
    window.addEventListener("resize", actualizarModo);
    return () => window.removeEventListener("resize", actualizarModo);
  }, []);

  const scrollMensajesRef = useRef<HTMLDivElement>(null);
  const ultimaConvScrollRef = useRef<string | null>(null);
  const ultimoMsgIdScrollRef = useRef<string | null>(null);
  const usuarioCercaDelFondoRef = useRef<boolean>(true);
  const canalLiveRef = useRef<any>(null);
  const liveConectadoRef = useRef<boolean>(false);
  const confirmandoReanudarRef = useRef<boolean>(false);
  const [realtimeConectado, setRealtimeConectado] = useState<boolean>(false);
  const [modalReanudarIa, setModalReanudarIa] = useState<{
    conversacionId: string;
    remitenteNombre: string;
    cargando: boolean;
    confirmando: boolean;
    error: string | null;
    resumen: ResumenReanudacionIaChat | null;
    modoAccion: ModoAccionReanudacionIa;
    mensajeRetomar: string;
    tipoVenta: TipoVentaOmnicanal;
    /** Que Carolina responda los mensajes del cliente que quedaron sin atender durante la pausa. */
    forzarPendientes: boolean;
  } | null>(null);
  // Reanudaciones de IA que corren en segundo plano (el modal se cierra al confirmar).
  const [reanudacionesEnCurso, setReanudacionesEnCurso] = useState<
    Record<string, { inicioMs: number; modo: ModoAccionReanudacionIa }>
  >({});
  const [relojReanudacionMs, setRelojReanudacionMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (Object.keys(reanudacionesEnCurso).length === 0) return;
    const intervalo = setInterval(() => setRelojReanudacionMs(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [reanudacionesEnCurso]);
  const [modalResumenAgente, setModalResumenAgente] = useState<{
    conversacionId: string;
    remitenteNombre: string;
    cargando: boolean;
    aplicando: boolean;
    error: string | null;
    analisis: ResultadoResumenFinalChatIa | null;
    camposSeleccionados: Record<string, boolean>;
    copiado: boolean;
  } | null>(null);
  const [modalEditarRespuestasAbierto, setModalEditarRespuestasAbierto] = useState<boolean>(false);
  const [objetivoFotoEntrega, setObjetivoFotoEntrega] =
    useState<DatosObjetivoFotoEntrega | null>(null);
  const [recargaPedidosChatClave, setRecargaPedidosChatClave] = useState<number>(0);
  const [preguntarReanudarIaConvId, setPreguntarReanudarIaConvId] = useState<string | null>(null);
  const [validandoPagoAdmin, setValidandoPagoAdmin] = useState<boolean>(false);
  const [ahoraRelojMs, setAhoraRelojMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const idInt = window.setInterval(() => setAhoraRelojMs(Date.now()), 30_000);
    return () => window.clearInterval(idInt);
  }, []);
  const [disponiblesHoy, setDisponiblesHoy] = useState<ArregloEntregaInmediata[]>([]);
  const [ultimoInvRosas, setUltimoInvRosas] = useState<CorteInventarioRosas | null>(null);

  useEffect(() => {
    let cancelado = false;
    Promise.all([
      listarEntregaInmediataAction(negNorm, false).catch(() => null),
      obtenerInventarioRosasAction(negNorm).catch(() => null),
    ]).then(([resInm, resInv]) => {
      if (cancelado) return;
      if (resInm && resInm.ok) setDisponiblesHoy(resInm.items);
      if (resInv && resInv.ok) setUltimoInvRosas(resInv.ultimoCorte);
    });
    return () => {
      cancelado = true;
    };
  }, [negNorm]);
  const huellasBroadcastVistasRef = useRef<Map<string, number>>(new Map());
  const conversacionActivaIdRef = useRef<string | null>(conversacionActivaId);
  const mensajesBufferLiveRef = useRef<Record<string, MensajeOmnicanal[]>>({});

  useEffect(() => {
    conversacionActivaIdRef.current = conversacionActivaId;
  }, [conversacionActivaId]);

  const emitirBroadcastAsesor = useCallback((payload: EventoBroadcastIntervencionAsesor) => {
    try {
      const canal = canalLiveRef.current;
      if (!canal) return;
      void canal.send({
        type: "broadcast",
        event: "intervencion_asesor",
        payload,
      });
    } catch {
      // Silencioso
    }
  }, []);

  const cargarTableroUnaVez = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCargando(true);
      const opcionesTablero =
        contactosBajoDemanda || recargasLigeras
          ? {
              ...(contactosBajoDemanda ? { incluirContactos: false } : {}),
              ...(recargasLigeras ? { incluirPedidos: false } : {}),
            }
          : undefined;
      let res: Awaited<ReturnType<typeof obtenerTableroOmnicanalAction>>;
      if (urlTablero) {
        try {
          const resp = await fetch(urlTablero, { cache: "no-store", credentials: "same-origin" });
          if (!resp.ok) {
            res = {
              ok: false,
              error: `Conexión temporalmente inestable con el servidor (HTTP ${resp.status}). Reintenta en unos segundos.`,
            };
          } else {
            res = (await resp.json()) as Awaited<ReturnType<typeof obtenerTableroOmnicanalAction>>;
            if (!res || typeof res !== "object" || !("ok" in res)) {
              res = { ok: false, error: "Respuesta inválida al cargar las conversaciones." };
            }
          }
        } catch {
          res = { ok: false, error: "No se pudo cargar las conversaciones. Revisa tu conexión." };
        }
      } else {
        res = await obtenerTableroOmnicanalAction(negNorm, opcionesTablero);
      }
      if (!res.ok) {
        if (!silencioso) setErrorMsg(res.error);
        setCargando(false);
        return;
      }
      setErrorMsg(null);
      setTablero((prev) => {
        const clavesServidor = new Set(res.datos.conversaciones.map((c) => c.claveHilo));
        const pendientesTiempoReal = prev.conversaciones.filter(
          (c) => c.id.startsWith("rt-") && !clavesServidor.has(c.claveHilo)
        );
        const fusionadas = [...pendientesTiempoReal, ...res.datos.conversaciones];
        return {
          ...res.datos,
          conversaciones: fusionadas,
          // Bajo demanda: conservar el directorio si ya se pidió (el tablero llega sin él)
          usuariosYClientes:
            contactosBajoDemanda && res.datos.usuariosYClientes.length === 0
              ? prev.usuariosYClientes
              : res.datos.usuariosYClientes,
          // Recargas ligeras: conservar la lista de pedidos si ya se pidió
          pedidosWeb:
            recargasLigeras && res.datos.pedidosWeb.length === 0
              ? prev.pedidosWeb
              : res.datos.pedidosWeb,
        };
      });
      setConversacionActivaId((prev) => {
        if (prev && prev.startsWith("rt-")) {
          const hilo = prev.slice(3);
          const encontrada = res.datos.conversaciones.find((c) => c.claveHilo === hilo);
          if (encontrada) return encontrada.id;
          return prev;
        }
        if (prev === null && salioIntencionalmenteChatRef.current) {
          return null;
        }
        return prev ?? res.datos.conversaciones[0]?.id ?? null;
      });
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res.datos));
      } catch {
        // Ignorar límite de almacenamiento del navegador
      }
      setCargando(false);
    },
    [negNorm, cacheKey, contactosBajoDemanda, recargasLigeras, urlTablero]
  );

  // Una sola recarga del tablero a la vez: si llegan más pedidos mientras una está en
  // curso, se juntan en UNA recarga extra al terminar (antes cada mensaje entrante,
  // asignación o sondeo lanzaba otra petición completa en paralelo).
  const recargaEnCursoRef = useRef<Promise<void> | null>(null);
  const recargaPendienteRef = useRef(false);
  const ultimaRecargaTableroRef = useRef(0);
  const recargarTablero = useCallback(
    async (silencioso = false) => {
      if (recargaEnCursoRef.current) {
        recargaPendienteRef.current = true;
        await recargaEnCursoRef.current;
        return;
      }
      const ejecutar = async () => {
        let modoSilencioso = silencioso;
        do {
          recargaPendienteRef.current = false;
          await cargarTableroUnaVez(modoSilencioso);
          modoSilencioso = true;
        } while (recargaPendienteRef.current);
      };
      const enCurso = ejecutar();
      recargaEnCursoRef.current = enCurso;
      try {
        await enCurso;
      } finally {
        recargaEnCursoRef.current = null;
        ultimaRecargaTableroRef.current = Date.now();
      }
    },
    [cargarTableroUnaVez]
  );

  // Pedidos web bajo demanda (recargasLigeras): se piden al abrir Compras,
  // Estadísticas o la ficha de un cliente, y se refrescan cada vez que se vuelve a abrir.
  const necesitaListaPedidos =
    recargasLigeras &&
    (pestana === "compras" || pestana === "estadisticas_uso" || modalFichaClienteContexto !== null);
  useEffect(() => {
    if (!necesitaListaPedidos) return;
    let vigente = true;
    obtenerPedidosWebOmnicanalAction(negNorm)
      .then((res) => {
        if (!vigente) return;
        if (res.ok) setTablero((prev) => ({ ...prev, pedidosWeb: res.pedidos }));
        else setErrorMsg(res.error);
      })
      .catch(() => {
        // Silencioso: se reintenta al volver a abrir la vista
      });
    return () => {
      vigente = false;
    };
  }, [necesitaListaPedidos, negNorm]);

  // Directorio de clientes bajo demanda: solo al abrir las vistas que lo usan.
  // La llamada puede quedar abortada si la página se refresca sola (p. ej. al llegar
  // una notificación): por eso tiene tiempo límite y hasta 3 reintentos.
  const contactosPedidosRef = useRef(false);
  const reintentosContactosRef = useRef(0);
  const [reintentoContactos, setReintentoContactos] = useState(0);
  useEffect(() => {
    if (!contactosBajoDemanda || contactosPedidosRef.current) return;
    if (pestana !== "usuarios" && pestana !== "estadisticas_uso") return;
    contactosPedidosRef.current = true;
    setMensajeInfo("Cargando el directorio de clientes…");
    let vigente = true;
    const reintentar = () => {
      contactosPedidosRef.current = false;
      if (reintentosContactosRef.current >= 3) {
        setMensajeInfo(null);
        setErrorMsg("No se pudo cargar el directorio de clientes. Usa Actualizar para intentar de nuevo.");
        return;
      }
      reintentosContactosRef.current += 1;
      window.setTimeout(() => setReintentoContactos((n) => n + 1), 1500);
    };
    const limite = window.setTimeout(() => {
      if (!vigente) return;
      vigente = false;
      reintentar();
    }, 25_000);
    obtenerContactosOmnicanalAction(negNorm)
      .then((res) => {
        if (!vigente) return;
        vigente = false;
        window.clearTimeout(limite);
        if (res.ok) {
          reintentosContactosRef.current = 0;
          setTablero((prev) => ({ ...prev, usuariosYClientes: res.contactos }));
          setMensajeInfo(null);
        } else {
          contactosPedidosRef.current = false;
          setMensajeInfo(null);
          setErrorMsg(res.error);
        }
      })
      .catch(() => {
        if (!vigente) return;
        vigente = false;
        window.clearTimeout(limite);
        reintentar();
      });
  }, [contactosBajoDemanda, pestana, negNorm, reintentoContactos]);

  // Hidratación híbrida desde localStorage + Supabase
  useEffect(() => {
    if (!datosIniciales) {
      let mostradoDesdeCache = false;
      try {
        const cache = localStorage.getItem(cacheKey);
        if (cache) {
          const parsed = JSON.parse(cache) as DatosTableroOmnicanal;
          if (
            parsed &&
            Array.isArray(parsed.conversaciones) &&
            (!usuarioActualId || parsed.usuarioActualId === usuarioActualId)
          ) {
            setTablero(contactosBajoDemanda ? { ...parsed, usuariosYClientes: [] } : parsed);
            setConversacionActivaId((prev) => prev ?? parsed.conversaciones[0]?.id ?? null);
            mostradoDesdeCache = true;
          }
        }
      } catch {
        // Ignorar caché corrupto
      }
      // Con el tablero guardado en pantalla, la actualización corre en segundo plano
      if (mostradoDesdeCache && usuarioActualId) setCargando(false);
      void recargarTablero(!(mostradoDesdeCache && usuarioActualId));
    } else {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(datosIniciales));
      } catch {
        // Ignorar cuota
      }
    }
  }, [datosIniciales, cacheKey, recargarTablero, usuarioActualId]);

  const ultimaLecturaPropiaRef = useRef<{ id: string; en: number }>({ id: "", en: 0 });

  // Mensajes de los últimos chats abiertos: al volver a uno se muestran al instante y se
  // actualizan en segundo plano.
  const cacheMensajesRef = useRef<Map<string, MensajeOmnicanal[]>>(new Map());
  const guardarMensajesEnCache = useCallback((convId: string, mensajes: MensajeOmnicanal[]) => {
    if (!convId || convId.startsWith("rt-")) return;
    const cache = cacheMensajesRef.current;
    cache.delete(convId);
    cache.set(convId, mensajes);
    while (cache.size > 30) {
      const masAntiguo = cache.keys().next().value;
      if (masAntiguo === undefined) break;
      cache.delete(masAntiguo);
    }
  }, []);
  // Un solo pedido por chat a la vez (el clic reutiliza el que empezó al presionar).
  const pedidosMensajesEnCursoRef = useRef<
    Map<string, Promise<Awaited<ReturnType<typeof obtenerMensajesConversacionAction>>>>
  >(new Map());
  const pedirMensajesServidor = useCallback(
    (convId: string) => {
      const enCurso = pedidosMensajesEnCursoRef.current.get(convId);
      if (enCurso) return enCurso;
      const promesa = (async () => {
        if (urlMensajes && /^[0-9a-f-]{36}$/i.test(convId)) {
          try {
            const resp = await fetch(
              `${urlMensajes}?conversacion=${encodeURIComponent(convId)}`,
              { cache: "no-store", credentials: "same-origin" }
            );
            if (resp.ok) {
              const json = (await resp.json()) as Awaited<
                ReturnType<typeof obtenerMensajesConversacionAction>
              >;
              if (json && typeof json.ok === "boolean") return json;
            }
          } catch {
            // Se intenta por la acción del servidor
          }
        }
        return obtenerMensajesConversacionAction(negNorm, convId);
      })().finally(() => {
        pedidosMensajesEnCursoRef.current.delete(convId);
      });
      pedidosMensajesEnCursoRef.current.set(convId, promesa);
      return promesa;
    },
    [negNorm, urlMensajes]
  );
  // Al presionar un chat de la lista se empiezan a pedir sus mensajes (antes de soltar el clic).
  const precargarMensajesChat = useCallback(
    (convId: string) => {
      if (!urlMensajes || convId === conversacionActivaIdRef.current) return;
      if (!/^[0-9a-f-]{36}$/i.test(convId)) return;
      void pedirMensajesServidor(convId);
    },
    [pedirMensajesServidor, urlMensajes]
  );

  const cargarMensajesConversacion = useCallback(
    async (convId: string, silencioso = false) => {
      if (convId.startsWith("rt-")) {
        const hilo = convId.slice(3);
        if (conversacionActivaIdRef.current !== convId) return;
        setMensajesActivos(mensajesBufferLiveRef.current[hilo] ?? []);
        setMensajesConversacionId(convId);
        return;
      }
      if (!silencioso) setCargandoMensajes(true);
      const res = await pedirMensajesServidor(convId);
      if (res.ok) guardarMensajesEnCache(convId, res.mensajes);
      // Leer mensajes marca la conversación como leída (UPDATE en agc_conversacion) y eso
      // vuelve por Realtime: se recuerda para no tomarlo como un cambio nuevo.
      ultimaLecturaPropiaRef.current = { id: convId, en: Date.now() };
      if (conversacionActivaIdRef.current !== convId) {
        if (!silencioso) setCargandoMensajes(false);
        return;
      }
      if (res.ok) {
        if (res.mensajes.length > 0 || !silencioso) {
          setMensajesActivos(res.mensajes);
          setMensajesConversacionId(convId);
        }
        setTablero((prev) => ({
          ...prev,
          conversaciones: prev.conversaciones.map((c) =>
            c.id === convId ? { ...c, noLeidosAsesora: 0 } : c
          ),
        }));
      }
      if (!silencioso) setCargandoMensajes(false);
    },
    [pedirMensajesServidor, guardarMensajesEnCache]
  );

  const iniciarPullMovil = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (modoLayoutInbox !== "movil" || refrescandoPull) return;
      if (e.currentTarget.scrollTop <= 2 && e.touches[0]) {
        touchPullInicioYRef.current = e.touches[0].clientY;
      } else {
        touchPullInicioYRef.current = null;
      }
    },
    [modoLayoutInbox, refrescandoPull]
  );

  const moverPullMovil = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (
        modoLayoutInbox !== "movil" ||
        refrescandoPull ||
        touchPullInicioYRef.current === null
      ) {
        return;
      }
      if (e.currentTarget.scrollTop > 2) {
        touchPullInicioYRef.current = null;
        if (pullOffsetPx !== 0) setPullOffsetPx(0);
        return;
      }
      const deltaY = (e.touches[0]?.clientY ?? touchPullInicioYRef.current) - touchPullInicioYRef.current;
      if (deltaY > 10) {
        setPullOffsetPx(Math.min(72, Math.round((deltaY - 10) * 0.45)));
      } else if (pullOffsetPx !== 0) {
        setPullOffsetPx(0);
      }
    },
    [modoLayoutInbox, refrescandoPull, pullOffsetPx]
  );

  const finalizarPullMovil = useCallback(async () => {
    touchPullInicioYRef.current = null;
    if (modoLayoutInbox !== "movil" || refrescandoPull) return;
    if (pullOffsetPx >= 46) {
      setRefrescandoPull(true);
      setPullOffsetPx(48);
      try {
        const promesas: Array<Promise<unknown>> = [recargarTablero(true)];
        if (conversacionActivaId && !conversacionActivaId.startsWith("rt-")) {
          promesas.push(cargarMensajesConversacion(conversacionActivaId, true));
        }
        await Promise.all(promesas);
      } finally {
        setRefrescandoPull(false);
        setPullOffsetPx(0);
      }
    } else if (pullOffsetPx !== 0) {
      setPullOffsetPx(0);
    }
  }, [
    modoLayoutInbox,
    refrescandoPull,
    pullOffsetPx,
    recargarTablero,
    conversacionActivaId,
    cargarMensajesConversacion,
  ]);

  useEffect(() => {
    setMenuCabeceraAbierto(null);
    setMostrarSelectorFechaCustom(false);
    setMostrarMenuAdjuntar(false);
    setVistaMenuOpciones("principal");
    setMostrarMenuRespuestas(false);
    setNotaCierreInput("");
    if (!conversacionActivaId) {
      setMensajesConversacionId(null);
      setMensajesActivos([]);
      return;
    }
    const enCache = cacheMensajesRef.current.get(conversacionActivaId);
    if (enCache) {
      // Chat abierto hace poco: se muestra al instante y se actualiza en segundo plano.
      setMensajesActivos(enCache);
      setMensajesConversacionId(conversacionActivaId);
      setCargandoMensajes(false);
      void cargarMensajesConversacion(conversacionActivaId, true);
      return;
    }
    setMensajesConversacionId(null);
    setMensajesActivos([]);
    void cargarMensajesConversacion(conversacionActivaId, false);
  }, [conversacionActivaId, cargarMensajesConversacion]);

  // Lo que llega en vivo (mensajes nuevos, reacciones) también queda en la caché del chat.
  useEffect(() => {
    if (mensajesConversacionId && mensajesConversacionId === conversacionActivaIdRef.current) {
      guardarMensajesEnCache(mensajesConversacionId, mensajesActivos);
    }
  }, [mensajesActivos, mensajesConversacionId, guardarMensajesEnCache]);

  useEffect(() => {
    const t = setInterval(() => {
      setAhoraMsTick(Date.now());
    }, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!menuCabeceraAbierto) return;
    const alEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setMenuCabeceraAbierto(null);
        setMostrarSelectorFechaCustom(false);
      }
    };
    window.addEventListener("keydown", alEsc);
    return () => window.removeEventListener("keydown", alEsc);
  }, [menuCabeceraAbierto]);

  // Navegación directa desde notificaciones Push estilo WhatsApp (?pestana=chat_equipo o ?chat=...&msg=...&tel=...)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const aplicarRutaDesdeSearch = (
      searchStr: string,
      desdeEventoPush: boolean,
      recargarSiNoEsta = true
    ): boolean => {
      const params = new URLSearchParams(searchStr);
      const vistaParam = normalizarVistaConsolaOmnicanal(
        params.get("vista") || params.get("pestana")
      );
      const chatParam = params.get("chat");
      const telParam = params.get("tel");
      const cliParam = params.get("cliente");
      const msgParam = params.get("msg");
      const citaParam = params.get("cita");

      if (vistaParam && vistaParam !== "inbox" && !chatParam && !telParam && !cliParam) {
        setPestana(vistaParam);
        return true;
      }

      if (!chatParam && !telParam && !cliParam) return false;

      const encontrada = resolverConversacionPorContextoReenvio(tablero.conversaciones, {
        conversacionId: chatParam,
        clienteTelefono: telParam,
        clienteNombre: cliParam || "",
      });

      if (encontrada) {
        setPestana("inbox");
        // El chat abierto desde la notificación queda en «Abiertos» (si estaba cerrado, se ve en «Todos»)
        setEstadoAperturaFiltro(encontrada.estadoAtencion === "CERRADO" ? "todos" : "abiertos");
        setFiltroIzquierdo("todos");
        setCanalFiltro("todos");
        setSoloNoLeidos(false);
        salioIntencionalmenteChatRef.current = false;
        setConversacionActivaId(encontrada.id);
        setVistaMovilInbox("chat");
        if (msgParam) setMensajeResaltadoId(msgParam);
        if (citaParam) setCitaResaltadaTexto(citaParam);
        return true;
      }

      if (desdeEventoPush && chatParam) {
        // El chat aún no está en la lista (nuevo o fuera de la página cargada): abrirlo igual por su id
        setPestana("inbox");
        setEstadoAperturaFiltro("abiertos");
        setFiltroIzquierdo("todos");
        setCanalFiltro("todos");
        setSoloNoLeidos(false);
        salioIntencionalmenteChatRef.current = false;
        setConversacionActivaId(chatParam);
        setVistaMovilInbox("chat");
        if (msgParam) setMensajeResaltadoId(msgParam);
        if (recargarSiNoEsta) void recargarTablero(true);
        return true;
      }

      return false;
    };

    if (!deepLinkProcesadoRef.current) {
      const paramsIniciales = new URLSearchParams(window.location.search);
      if (paramsIniciales.get("pestana") === "chat_equipo") {
        deepLinkProcesadoRef.current = true;
        setPestana("chat_equipo");
      } else if (tablero.conversaciones.length > 0) {
        if (aplicarRutaDesdeSearch(window.location.search, false)) {
          deepLinkProcesadoRef.current = true;
        } else if (paramsIniciales.get("chat")) {
          // Entró tocando una notificación de un chat que no está en la lista guardada:
          // abrirlo directo por su id (la carga del tablero en curso lo trae).
          deepLinkProcesadoRef.current = aplicarRutaDesdeSearch(window.location.search, true, false);
        }
      }
    }

    const alAbrirRutaPush = (ev: Event) => {
      const detalle = (ev as CustomEvent<{ url?: string }>).detail;
      const urlRaw = detalle?.url || window.location.href;
      try {
        const parsed = new URL(urlRaw, window.location.origin);
        if (parsed.pathname.startsWith("/panel/conversaciones")) {
          aplicarRutaDesdeSearch(parsed.search, true);
        }
      } catch {
        aplicarRutaDesdeSearch(window.location.search, true);
      }
    };

    window.addEventListener("eco:abrir-ruta-push", alAbrirRutaPush);
    return () => window.removeEventListener("eco:abrir-ruta-push", alAbrirRutaPush);
  }, [tablero.conversaciones, recargarTablero]);

  // Chat abierto y visible en pantalla: la campana quita sus avisos de mensajes (y marca sus alertas)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = conversacionActivaId;
    if (!id || id.startsWith("rt-") || pestana !== "inbox") return;
    if (modoLayoutInbox === "movil" && vistaMovilInbox !== "chat") return;
    const avisar = () => {
      if (document.visibilityState !== "visible") return;
      window.dispatchEvent(new CustomEvent("eco:chat-abierto", { detail: { conversacionId: id } }));
    };
    const t = window.setTimeout(avisar, 1500);
    document.addEventListener("visibilitychange", avisar);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", avisar);
    };
  }, [conversacionActivaId, pestana, modoLayoutInbox, vistaMovilInbox]);

  // Auto-scroll al último mensaje o al mensaje compartido resaltado al volver del Chat Grupal
  useEffect(() => {
    const contenedor = scrollMensajesRef.current;
    if (!contenedor) return;

    if ((mensajeResaltadoId || citaResaltadaTexto) && mensajesActivos.length > 0) {
      let idObjetivo = mensajeResaltadoId;
      if (!idObjetivo && citaResaltadaTexto) {
        const frag = citaResaltadaTexto.trim().toLowerCase();
        const coincidencia = mensajesActivos.find((m) =>
          (m.contenido || "").toLowerCase().includes(frag)
        );
        if (coincidencia) {
          idObjetivo = coincidencia.id;
          setMensajeResaltadoId(coincidencia.id);
        }
      }
      if (idObjetivo) {
        const nodo = contenedor.querySelector(`[data-msg-id="${idObjetivo}"]`) as HTMLElement | null;
        if (nodo) {
          nodo.scrollIntoView({ behavior: "smooth", block: "center" });
          const timerLimpiar = setTimeout(() => {
            setMensajeResaltadoId(null);
            setCitaResaltadaTexto(null);
          }, 6500);
          return () => clearTimeout(timerLimpiar);
        }
      }
    }

    const cambioConv = ultimaConvScrollRef.current !== conversacionActivaId;
    const ultimoMsg = mensajesActivos[mensajesActivos.length - 1] ?? null;
    const ultimoMsgId = ultimoMsg?.id ?? null;
    const llegoMensajeNuevo = ultimoMsgId !== null && ultimoMsgId !== ultimoMsgIdScrollRef.current;

    ultimaConvScrollRef.current = conversacionActivaId;
    ultimoMsgIdScrollRef.current = ultimoMsgId;

    // Solo hacer auto-scroll al final si:
    // 1. El usuario abrió otra conversación, O
    // 2. Llegó un mensaje realmente nuevo Y (el usuario ya estaba al final o lo envió la asesora).
    // Si el usuario está deslizado hacia arriba leyendo el historial, respetar su posición.
    if (
      cambioConv ||
      (llegoMensajeNuevo &&
        (usuarioCercaDelFondoRef.current || ultimoMsg?.origen === "ASESORA_HUMANA"))
    ) {
      contenedor.scrollTop = contenedor.scrollHeight;
      usuarioCercaDelFondoRef.current = true;
    }
  }, [mensajesActivos, conversacionActivaId, mensajeResaltadoId, citaResaltadaTexto, limiteMensajesVisibles]);

  // Canal WebSocket Instantáneo (<50ms Broadcast) + Postgres Changes + respaldo periódico suave
  useEffect(() => {
    const supabase = crearClienteNavegador();
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    let tableroTimer: ReturnType<typeof setTimeout> | null = null;
    const programarSincronizacionSuave = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!recargasLigeras) void recargarTablero(true);
        if (recargasLigeras && typeof document !== "undefined" && document.visibilityState !== "visible") return;
        const idActual = conversacionActivaIdRef.current;
        if (idActual && !idActual.startsWith("rt-")) {
          void cargarMensajesConversacion(idActual, true);
        }
      }, 900);
      if (recargasLigeras && !tableroTimer) {
        // El chat abierto se refresca enseguida; el tablero completo como máximo cada 20 s
        const espera = Math.max(900, ultimaRecargaTableroRef.current + 20_000 - Date.now());
        tableroTimer = setTimeout(() => {
          tableroTimer = null;
          // Con la pestaña oculta no se recarga: al volver, el respaldo por visibilidad lo hace
          if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
          void recargarTablero(true);
        }, espera);
      }
    };

    const canalLive = supabase
      .channel(nombreCanalRealtimeOmnicanal(negNorm), {
        config: { broadcast: { self: false } },
      })
      .on(
        "broadcast",
        { event: "actividad_chat_web" },
        ({ payload }: { payload: EventoBroadcastChatWeb }) => {
          if (!payload || !payload.claveHilo || !payload.contenido) return;

          // Deduplicación entre WebSocket directo del visitante (<50ms) y httpSend del servidor
          const huella = `${payload.claveHilo}::${payload.fase}::${payload.contenido.trim().slice(0, 100)}`;
          const ahoraMs = Date.now();
          const ultimoMs = huellasBroadcastVistasRef.current.get(huella) ?? 0;
          if (ahoraMs - ultimoMs < 12000) {
            if (payload.conversacionId) {
              setTablero((prev) => ({
                ...prev,
                conversaciones: prev.conversaciones.map((c) =>
                  c.claveHilo === payload.claveHilo && c.id.startsWith("rt-")
                    ? { ...c, id: String(payload.conversacionId) }
                    : c
                ),
              }));
              setConversacionActivaId((prev) =>
                prev === `rt-${payload.claveHilo}` ? String(payload.conversacionId) : prev
              );
            }
            return;
          }
          huellasBroadcastVistasRef.current.set(huella, ahoraMs);

          // Mensaje revocado / eliminado por el cliente en WhatsApp: actualizar la burbuja original en vivo (Opción A)
          if (
            payload.fase === "MENSAJE_ELIMINADO_CLIENTE" &&
            !payload.sinOriginal &&
            payload.mensajeEliminadoId
          ) {
            const idRev = String(payload.mensajeEliminadoId);
            const eliminadoEnIso = payload.eliminadoEn || new Date().toISOString();
            const marcarRevocado = (lista: MensajeOmnicanal[]): MensajeOmnicanal[] =>
              lista.map((m) =>
                m.id === idRev
                  ? {
                      ...m,
                      detalle: {
                        ...(m.detalle ?? {}),
                        eliminado_por_cliente: true,
                        sin_original: false,
                        eliminado_en: eliminadoEnIso,
                      },
                    }
                  : m
              );

            if (mensajesBufferLiveRef.current[payload.claveHilo]) {
              mensajesBufferLiveRef.current[payload.claveHilo] = marcarRevocado(
                mensajesBufferLiveRef.current[payload.claveHilo]!
              );
            }
            setMensajesActivos((prevMsgs) => marcarRevocado(prevMsgs));
            setTablero((prev) => ({
              ...prev,
              conversaciones: prev.conversaciones.map((c) =>
                c.claveHilo === payload.claveHilo ||
                (payload.conversacionId && c.id === payload.conversacionId)
                  ? {
                      ...c,
                      ultimoMensajeTexto: payload.contenido || "🚫 Mensaje eliminado por el cliente",
                    }
                  : c
              ),
            }));
            programarSincronizacionSuave();
            return;
          }

          const canalPayload: CanalOmnicanal =
            payload.canal ||
            (payload.claveHilo?.startsWith("wa:") ? "whatsapp" : "web");

          const origenMsg: MensajeOmnicanal["origen"] =
            payload.fase === "RESPUESTA_ARIA"
              ? "BOT_ARIA"
              : payload.fase === "NOTA_INTERNA"
                ? "NOTA_INTERNA"
                : payload.fase === "INTERVENCION_HUMANA"
                  ? "ASESORA_HUMANA"
                  : payload.fase === "EVENTO_ORDEN"
                    ? "SISTEMA"
                    : "CLIENTE";

          const tieneMediaPayload = Boolean(
            payload.imagenUrl ||
              (payload.imagenesUrls && payload.imagenesUrls.length > 0) ||
              payload.audioUrl ||
              payload.documentoUrl
          );

          const nuevoMsg: MensajeOmnicanal = {
            id: payload.eventoId || `rtm-${ahoraMs}`,
            ...(payload.conversacionId ? { conversacionId: payload.conversacionId } : {}),
            origen: origenMsg,
            autorNombre:
              payload.autorNombre ||
              (origenMsg === "BOT_ARIA"
                ? "Carolina · ARIA"
                : origenMsg === "NOTA_INTERNA"
                  ? "ARIA · Transcripción de Voz"
                  : origenMsg === "ASESORA_HUMANA"
                    ? "Asesor Ventas"
                    : origenMsg === "SISTEMA"
                      ? "E-Commerce Web"
                      : payload.remitenteNombre ||
                        (canalPayload === "whatsapp" ? "Cliente WhatsApp" : "Visitante Web")),
            contenido: payload.contenido,
            tipoContenido:
              payload.fase === "EVENTO_ORDEN"
                ? "ORDEN_WEB"
                : payload.audioUrl
                  ? "AUDIO"
                  : payload.documentoUrl
                    ? "DOCUMENTO"
                    : payload.imagenUrl || (payload.imagenesUrls && payload.imagenesUrls.length > 0)
                      ? "IMAGEN"
                      : "TEXTO",
            estadoEntrega: "ENVIADO",
            detalle:
              tieneMediaPayload ||
              Boolean(payload.respuestaA) ||
              Boolean((payload as Record<string, any>).detalleMensaje) ||
              payload.fase === "MENSAJE_ELIMINADO_CLIENTE"
                ? {
                    ...((payload as Record<string, any>).detalleMensaje &&
                    typeof (payload as Record<string, any>).detalleMensaje === "object"
                      ? ((payload as Record<string, any>).detalleMensaje as Record<string, unknown>)
                      : {}),
                    imagen_url: payload.imagenUrl ?? undefined,
                    imagenes_urls: payload.imagenesUrls ?? undefined,
                    audio_url: payload.audioUrl ?? undefined,
                    audio_mime: payload.audioMime ?? undefined,
                    documento_url: payload.documentoUrl ?? undefined,
                    documento_nombre: payload.documentoNombre ?? undefined,
                    respuesta_a: payload.respuestaA ?? undefined,
                    ...(payload.fase === "MENSAJE_ELIMINADO_CLIENTE"
                      ? {
                          eliminado_por_cliente: true,
                          sin_original: Boolean(payload.sinOriginal),
                          eliminado_en: payload.eliminadoEn ?? new Date().toISOString(),
                        }
                      : {}),
                  }
                : undefined,
            creadoEn: payload.creadoEn || new Date().toISOString(),
          };

          const bufActual = mensajesBufferLiveRef.current[payload.claveHilo] ?? [];
          mensajesBufferLiveRef.current[payload.claveHilo] = [...bufActual, nuevoMsg];

          const idObjetivo = payload.conversacionId || `rt-${payload.claveHilo}`;
          let idSeleccionadoFinal = conversacionActivaIdRef.current;

          setTablero((prev) => {
            const existente = prev.conversaciones.find((c) => c.claveHilo === payload.claveHilo);
            const idEfectivo =
              payload.conversacionId ||
              (existente && !existente.id.startsWith("rt-") ? existente.id : idObjetivo);
            const estaAbierta =
              idSeleccionadoFinal === idEfectivo ||
              idSeleccionadoFinal === `rt-${payload.claveHilo}` ||
              idSeleccionadoFinal === null;

            if (existente) {
              const actualizada: ConversacionOmnicanal = {
                ...existente,
                id: idEfectivo,
                remitenteNombre:
                  payload.remitenteNombre && existente.remitenteNombre.startsWith("Visitante Web")
                    ? payload.remitenteNombre
                    : existente.remitenteNombre,
                remitenteCorreo: payload.remitenteCorreo || existente.remitenteCorreo,
                remitenteTelefono: payload.remitenteTelefono || existente.remitenteTelefono,
                estadoAtencion: payload.estadoAtencion || existente.estadoAtencion,
                ultimoMensajeTexto:
                  origenMsg === "NOTA_INTERNA"
                    ? existente.ultimoMensajeTexto
                    : payload.contenido.slice(0, 280),
                ultimoMensajeOrigen:
                  origenMsg === "NOTA_INTERNA" ? existente.ultimoMensajeOrigen : origenMsg,
                ...(origenMsg === "ASESORA_HUMANA"
                  ? {
                      ultimoHumanoNombre: payload.autorNombre || existente.ultimoHumanoNombre || null,
                      ultimoHumanoEn: nuevoMsg.creadoEn,
                    }
                  : {}),
                ultimoMensajeEn: nuevoMsg.creadoEn,
                noLeidosAsesora:
                  origenMsg === "CLIENTE" && !estaAbierta
                    ? (existente.noLeidosAsesora || 0) + 1
                    : existente.noLeidosAsesora,
                mensajesClienteConteo:
                  origenMsg === "CLIENTE"
                    ? (existente.mensajesClienteConteo || 0) + 1
                    : existente.mensajesClienteConteo,
                mensajesIaConteo:
                  origenMsg === "BOT_ARIA"
                    ? (existente.mensajesIaConteo || 0) + 1
                    : existente.mensajesIaConteo,
                ...(payload.datosVentaParcial
                  ? {
                      datosVenta: {
                        ...(existente.datosVenta ?? {}),
                        ...payload.datosVentaParcial,
                      },
                    }
                  : {}),
              };
              return {
                ...prev,
                conversaciones: [
                  actualizada,
                  ...prev.conversaciones.filter((c) => c.claveHilo !== payload.claveHilo),
                ],
              };
            }

            const nuevaConv: ConversacionOmnicanal = {
              id: idEfectivo,
              negocio: negNorm,
              canal: canalPayload,
              claveHilo: payload.claveHilo,
              remitenteId: payload.remitenteTelefono || payload.claveHilo,
              remitenteNombre:
                payload.remitenteNombre ||
                (canalPayload === "whatsapp"
                  ? `WhatsApp ${payload.remitenteTelefono || ""}`.trim()
                  : `Visitante Web #${payload.claveHilo.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase()}`),
              remitenteCorreo: payload.remitenteCorreo ?? null,
              remitenteTelefono: payload.remitenteTelefono ?? null,
              estadoAtencion: payload.estadoAtencion || "BOT_ACTIVO",
              ultimoMensajeTexto: payload.contenido.slice(0, 280),
              ultimoMensajeOrigen: origenMsg,
              ultimoMensajeEn: nuevoMsg.creadoEn,
              noLeidosAsesora: idSeleccionadoFinal === null ? 0 : 1,
              mensajesClienteConteo: origenMsg === "CLIENTE" ? 1 : 0,
              mensajesIaConteo: origenMsg === "BOT_ARIA" ? 1 : 0,
              mensajesHumanoConteo: 0,
              ...(payload.datosVentaParcial ? { datosVenta: { ...payload.datosVentaParcial } } : {}),
              creadoEn: nuevoMsg.creadoEn,
              etiquetasIds: [],
            };
            return {
              ...prev,
              conversaciones: [nuevaConv, ...prev.conversaciones],
            };
          });

          if (!conversacionActivaIdRef.current) {
            conversacionActivaIdRef.current = idObjetivo;
            setFiltroIzquierdo("todos");
            setEstadoAperturaFiltro("abiertos");
            setSoloNoLeidos(false);
            setConversacionActivaId(idObjetivo);
            setMensajesActivos([nuevoMsg]);
          } else {
            setTablero((prev) => {
              const activaObj = prev.conversaciones.find(
                (c) => c.id === conversacionActivaIdRef.current
              );
              if (
                activaObj?.claveHilo === payload.claveHilo ||
                conversacionActivaIdRef.current === `rt-${payload.claveHilo}` ||
                (payload.conversacionId &&
                  conversacionActivaIdRef.current === payload.conversacionId)
              ) {
                setMensajesActivos((msgs) => {
                  const yaEsta = msgs.some(
                    (m) =>
                      m.id === nuevoMsg.id ||
                      (m.origen === nuevoMsg.origen &&
                        m.contenido.trim() === nuevoMsg.contenido.trim() &&
                        Math.abs(new Date(m.creadoEn).getTime() - ahoraMs) < 12000)
                  );
                  return yaEsta ? msgs : [...msgs, nuevoMsg];
                });
              }
              return prev;
            });
          }

          programarSincronizacionSuave();
        }
      )
      .on(
        "broadcast",
        { event: "intervencion_asesor" },
        ({ payload }: { payload: EventoBroadcastIntervencionAsesor }) => {
          if (!payload) return;
          if (payload.eliminada && payload.conversacionId) {
            // Si el chat pasó a SOLO_TITULAR y pertenece a este mismo usuario (otra pestaña), mantenerlo y sincronizar
            if (
              payload.visibilidad === "SOLO_TITULAR" &&
              payload.titularPrivadoId &&
              usuarioActualIdRef.current &&
              payload.titularPrivadoId === usuarioActualIdRef.current
            ) {
              programarSincronizacionSuave();
              return;
            }
            if (payload.visibilidad === "SOLO_ADMIN" && esAdminAplicacion) {
              programarSincronizacionSuave();
              return;
            }
            if (payload.claveHilo) {
              delete mensajesBufferLiveRef.current[payload.claveHilo];
            }
            setTablero((prev) => ({
              ...prev,
              conversaciones: prev.conversaciones.filter(
                (c) => c.id !== payload.conversacionId
              ),
            }));
            if (conversacionActivaIdRef.current === payload.conversacionId) {
              setConversacionActivaId(null);
              setMensajesActivos([]);
            }
            return;
          }
          programarSincronizacionSuave();
          if (
            payload.mensaje &&
            (conversacionActivaIdRef.current === payload.conversacionId ||
              conversacionActivaIdRef.current === `rt-${payload.claveHilo}`)
          ) {
            const msgRecibido = payload.mensaje;
            setMensajesActivos((prev) =>
              prev.some((m) => m.id === msgRecibido.id) ? prev : [...prev, msgRecibido]
            );
          }
        }
      )
      .subscribe((status: string) => {
        const ok = status === "SUBSCRIBED";
        liveConectadoRef.current = ok;
        setRealtimeConectado(ok);
      });

    canalLiveRef.current = canalLive;

    // Canal Realtime privado (solo Admin/Titular) para hilos SOLO_ADMIN / SOLO_TITULAR sin fuga al canal de Ventas
    const canalPrivado =
      esAdminAplicacion || esTitularDeAlgunaLinea
        ? supabase
            .channel(nombreCanalRealtimeOmnicanalPrivado(negNorm), {
              config: { broadcast: { self: false } },
            })
            .on("broadcast", { event: "actividad_chat_web" }, () => {
              programarSincronizacionSuave();
            })
            .subscribe()
        : null;

    const canalPg = supabase
      .channel(`omnicanal-pg-${negNorm}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "comun_agentes",
          table: "agc_conversacion",
          filter: `cnv_negocio=eq.${negNorm}`,
        },
        (payload: { eventType?: string; new?: { cnv_id?: string } | null }) => {
          // Ignorar el eco de nuestra propia lectura (poner no leídos en 0); si no,
          // leer → UPDATE → Realtime → leer otra vez forma un ciclo sin fin.
          const idCambio = payload?.new?.cnv_id;
          const lectura = ultimaLecturaPropiaRef.current;
          if (
            payload?.eventType === "UPDATE" &&
            idCambio &&
            idCambio === lectura.id &&
            Date.now() - lectura.en < 5000
          ) {
            return;
          }
          programarSincronizacionSuave();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "comun_agentes",
          table: "agc_mensaje",
          // Recargas ligeras: solo mensajes de este negocio (antes llegaban los de todas las marcas)
          ...(recargasLigeras ? { filter: `msg_negocio=eq.${negNorm}` } : {}),
        },
        () => {
          programarSincronizacionSuave();
        }
      )
      .subscribe();

    let ultimoRespaldoMs = Date.now();
    const ejecutarRespaldoInbox = () => {
      if (pestana !== "inbox") return;
      ultimoRespaldoMs = Date.now();
      void recargarTablero(true);
      const idActual = conversacionActivaIdRef.current;
      if (idActual && !idActual.startsWith("rt-")) {
        void cargarMensajesConversacion(idActual, true);
      }
    };

    // Realtime (Broadcast + Postgres Changes) entrega actualizaciones en vivo;
    // el temporizador actúa solo como respaldo (cada 2 min si Realtime está activo,
    // 30 s si está desconectado) y nunca consulta con la pestaña oculta.
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const intervaloObjetivoMs = liveConectadoRef.current ? 120000 : 30000;
      if (Date.now() - ultimoRespaldoMs >= intervaloObjetivoMs) {
        ejecutarRespaldoInbox();
      }
    }, 30000);

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible" && Date.now() - ultimoRespaldoMs >= 15000) {
        ejecutarRespaldoInbox();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", alCambiarVisibilidad);
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (tableroTimer) clearTimeout(tableroTimer);
      clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      }
      liveConectadoRef.current = false;
      canalLiveRef.current = null;
      void supabase.removeChannel(canalLive);
      if (canalPrivado) void supabase.removeChannel(canalPrivado);
      void supabase.removeChannel(canalPg);
    };
  }, [
    negNorm,
    pestana,
    esAdminAplicacion,
    esTitularDeAlgunaLinea,
    recargarTablero,
    cargarMensajesConversacion,
    recargasLigeras,
  ]);

  const metricas = useMemo(() => {
    const base = calcularMetricasOmnicanal(
      tablero.conversaciones,
      tablero.pedidosWeb,
      tablero.usuariosYClientes
    );
    // Recargas ligeras: mientras la lista de pedidos no se haya pedido, las cifras
    // de compras salen del resumen que calcula el servidor.
    const resumen = tablero.resumenPedidosWeb;
    if (!recargasLigeras || tablero.pedidosWeb.length > 0 || !resumen) return base;
    return {
      ...base,
      totalComprasWeb: resumen.total,
      comprasUsuariosRegistrados: resumen.deUsuariosRegistrados,
      comprasInvitadosNoRegistrados: resumen.total - resumen.deUsuariosRegistrados,
      montoTotalVentasUsd: resumen.montoTotalVentasUsd,
    };
  }, [
    tablero.conversaciones,
    tablero.pedidosWeb,
    tablero.usuariosYClientes,
    tablero.resumenPedidosWeb,
    recargasLigeras,
  ]);

  const etiquetasClasificacion = useMemo(
    () =>
      tablero.etiquetas.filter(
        (e) => e.slug !== "origen-whatsapp" && e.slug !== "origen-web"
      ),
    [tablero.etiquetas]
  );

  const mapaEtiquetas = useMemo(() => {
    const m = new Map<string, EtiquetaOmnicanal>();
    for (const e of etiquetasClasificacion) m.set(e.id, e);
    return m;
  }, [etiquetasClasificacion]);

  const hoyEcuadorIso = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Guayaquil",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(ahoraRelojMs));
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, [ahoraRelojMs]);

  const idsEtiquetaPagado = useMemo(
    () =>
      new Set(
        etiquetasClasificacion
          .filter((e) => e.slug === "pagado" || e.nombre.toLowerCase() === "pagado")
          .map((e) => e.id)
      ),
    [etiquetasClasificacion]
  );

  const idsEtiquetaSeguimiento = useMemo(
    () =>
      new Set(
        etiquetasClasificacion
          .filter((e) => e.slug === "seguimiento" || e.nombre.toLowerCase() === "seguimiento")
          .map((e) => e.id)
      ),
    [etiquetasClasificacion]
  );

  const idsEtiquetaEntregado = useMemo(
    () =>
      new Set(
        etiquetasClasificacion
          .filter((e) => e.slug === "entregado" || e.nombre.toLowerCase() === "entregado")
          .map((e) => e.id)
      ),
    [etiquetasClasificacion]
  );

  const esConvEntregada = useCallback(
    (c: ConversacionOmnicanal) =>
      (c.etiquetasIds ?? []).some((id) => idsEtiquetaEntregado.has(id)),
    [idsEtiquetaEntregado]
  );

  const esConvPagada = useCallback(
    (c: ConversacionOmnicanal) => {
      if (esConvEntregada(c)) return false;
      const dv = c.datosVenta;
      if (
        String(dv?.estadoCobro || "").toUpperCase() === "PAGADO" ||
        Boolean(String(dv?.pagoConfirmadoEn || "").trim())
      ) {
        return true;
      }
      return (c.etiquetasIds ?? []).some((id) => idsEtiquetaPagado.has(id));
    },
    [esConvEntregada, idsEtiquetaPagado]
  );

  const esConvSeguimiento = useCallback(
    (c: ConversacionOmnicanal) => {
      if (esConvEntregada(c) || esConvPagada(c)) return false;
      const dv = c.datosVenta;
      if (
        String(dv?.ubicacionUrl || "").trim() ||
        String(dv?.direccionReferencia || "").trim() ||
        String(dv?.sector || "").trim()
      ) {
        return true;
      }
      return (c.etiquetasIds ?? []).some((id) => idsEtiquetaSeguimiento.has(id));
    },
    [esConvEntregada, esConvPagada, idsEtiquetaSeguimiento]
  );

  const esCerradoDentroDeRango = useCallback(
    (c: ConversacionOmnicanal) => {
      if (diasAtrasCerrados <= 0) return true;
      const refIso = c.ultimoMensajeEn || c.creadoEn;
      if (!refIso) return false;
      const ts = new Date(refIso).getTime();
      if (!Number.isFinite(ts)) return false;
      return ahoraRelojMs - ts <= diasAtrasCerrados * 24 * 60 * 60 * 1000;
    },
    [diasAtrasCerrados, ahoraRelojMs]
  );

  const conversacionesFiltradas = useMemo(() => {
    const q = busquedaInbox.trim().toLowerCase();
    return tablero.conversaciones.filter((c) => {
      if (filtroIzquierdo === "cerrados") {
        if (c.estadoAtencion !== "CERRADO") return false;
      } else if (estadoAperturaFiltro === "abiertos" && c.estadoAtencion === "CERRADO") {
        return false;
      } else if (estadoAperturaFiltro === "cerrados" && c.estadoAtencion !== "CERRADO") {
        return false;
      }

      if (c.estadoAtencion === "CERRADO" && !esCerradoDentroDeRango(c)) {
        return false;
      }

      if (filtroIzquierdo === "no_asignado" && c.asesoraAsignadaId) return false;
      if (
        filtroIzquierdo === "mios" &&
        (!tablero.usuarioActualId || c.asesoraAsignadaId !== tablero.usuarioActualId)
      ) {
        return false;
      }
      if (filtroIzquierdo === "escalados" && !evaluarRequiereAtencionHumanaConversacion(c, ahoraRelojMs).requiere) {
        return false;
      }
      if (filtroIzquierdo === "ia_activa" && c.estadoAtencion !== "BOT_ACTIVO") return false;
      if (filtroIzquierdo === "recordatorios" && !c.recordatorioEn) return false;
      if (
        filtroIzquierdo === "privados" &&
        c.visibilidad !== "SOLO_ADMIN" &&
        c.visibilidad !== "SOLO_TITULAR"
      ) {
        return false;
      }

      if (filtroPagoRapido === "pagado_hoy") {
        const fechaEnt = String(c.datosVenta?.fechaEntrega || "").trim().slice(0, 10);
        if (!esConvPagada(c) || fechaEnt !== hoyEcuadorIso) return false;
      }
      if (filtroPagoRapido === "reservas") {
        const fechaEnt = String(c.datosVenta?.fechaEntrega || "").trim().slice(0, 10);
        if (!esConvPagada(c) || fechaEnt === hoyEcuadorIso) return false;
      }
      if (etiquetaFiltroId) {
        if (idsEtiquetaSeguimiento.has(etiquetaFiltroId)) {
          if (!esConvSeguimiento(c)) return false;
        } else if (!(c.etiquetasIds ?? []).includes(etiquetaFiltroId)) {
          return false;
        }
      }
      if (vendedorFiltroId && c.asesoraAsignadaId !== vendedorFiltroId) return false;
      if (lineaWhatsappFiltroId && c.lineaWhatsappId !== lineaWhatsappFiltroId) return false;
      if (soloNoLeidos && (c.noLeidosAsesora || 0) === 0) return false;
      if (soloAtencionHumana && !evaluarRequiereAtencionHumanaConversacion(c, ahoraRelojMs).requiere) return false;
      if (canalFiltro !== "todos" && (c.canal || "web") !== canalFiltro) return false;

      if (q) {
        const coincide = coincideBusquedaOmnicanal(
          q,
          [
            c.remitenteNombre,
            c.remitenteCorreo,
            c.remitenteTelefono,
            c.remitenteId,
            c.ultimoMensajeTexto,
            c.asesoraNombre,
            c.lineaWhatsappNombre,
            c.lineaWhatsappNumero,
          ],
          [c.remitenteTelefono, c.remitenteId, c.lineaWhatsappNumero]
        );
        if (!coincide) return false;
      }

      return true;
    });
  }, [
    tablero.conversaciones,
    tablero.usuarioActualId,
    filtroIzquierdo,
    estadoAperturaFiltro,
    etiquetaFiltroId,
    filtroPagoRapido,
    hoyEcuadorIso,
    esConvPagada,
    esConvSeguimiento,
    idsEtiquetaSeguimiento,
    vendedorFiltroId,
    lineaWhatsappFiltroId,
    soloNoLeidos,
    soloAtencionHumana,
    canalFiltro,
    busquedaInbox,
    esCerradoDentroDeRango,
  ]);

  const cantidadFiltrosAvanzadosInbox =
    (filtroIzquierdo !== "todos" || estadoAperturaFiltro !== "abiertos" ? 1 : 0) +
    (diasAtrasCerrados !== 3 ? 1 : 0) +
    (lineaWhatsappFiltroId ? 1 : 0) +
    (soloNoLeidos ? 1 : 0) +
    (soloAtencionHumana ? 1 : 0) +
    (etiquetaFiltroId ? 1 : 0) +
    (filtroPagoRapido ? 1 : 0) +
    (vendedorFiltroId ? 1 : 0);

  const cantidadFiltrosInboxActivos =
    cantidadFiltrosAvanzadosInbox +
    (canalFiltro !== "todos" ? 1 : 0) +
    (busquedaInbox.trim() ? 1 : 0);

  const hayFiltrosInboxActivos = cantidadFiltrosInboxActivos > 0;

  const limpiarFiltrosInbox = useCallback(() => {
    setFiltroIzquierdo("todos");
    setEstadoAperturaFiltro("abiertos");
    setDiasAtrasCerrados(3);
    setCanalFiltro("todos");
    setEtiquetaFiltroId(null);
    setFiltroPagoRapido(null);
    setVendedorFiltroId(null);
    setLineaWhatsappFiltroId("");
    setSoloNoLeidos(false);
    setSoloAtencionHumana(false);
    setBusquedaInbox("");
  }, []);

  const conversacionActiva = useMemo(
    () => tablero.conversaciones.find((c) => c.id === conversacionActivaId) ?? null,
    [tablero.conversaciones, conversacionActivaId]
  );

  const resolverMensajeObjetivoCita = useCallback(
    (
      citaWa: {
        wamid?: string | null;
        mensaje_id?: string | null;
        texto?: string | null;
      },
      mensajeActualId: string
    ): MensajeOmnicanal | null => {
      if (citaWa.mensaje_id) {
        const porId = mensajesActivos.find((x) => x.id === citaWa.mensaje_id);
        if (porId) return porId;
      }
      const wamidBuscado = String(citaWa.wamid || "").trim();
      if (wamidBuscado) {
        const porWamid = mensajesActivos.find((x) => {
          if (x.id === mensajeActualId) return false;
          if (String(x.idExterno || "").trim() === wamidBuscado) return true;
          const detX = (x.detalle ?? {}) as Record<string, any>;
          if (String(detX.wamid || "").trim() === wamidBuscado) return true;
          if (Array.isArray(detX.mensajes_enviados)) {
            return detX.mensajes_enviados.some(
              (ev: any) =>
                String(ev?.wamid || "").trim() === wamidBuscado ||
                String(ev?.ycloudId || "").trim() === wamidBuscado
            );
          }
          return false;
        });
        if (porWamid) return porWamid;
      }
      const textoNorm = String(citaWa.texto || "")
        .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      if (textoNorm.length >= 3) {
        const idxAct = mensajesActivos.findIndex((x) => x.id === mensajeActualId);
        const limite = idxAct > 0 ? idxAct - 1 : mensajesActivos.length - 1;
        const frag = textoNorm.slice(0, 48);
        for (let i = limite; i >= 0; i--) {
          const cand = mensajesActivos[i];
          if (!cand || cand.id === mensajeActualId || cand.origen === "NOTA_INTERNA") continue;
          const contNorm = String(cand.contenido || "")
            .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
          if (!contNorm) continue;
          if (contNorm.includes(frag) || (contNorm.length >= 4 && textoNorm.includes(contNorm.slice(0, 48)))) {
            return cand;
          }
        }
      }
      return null;
    },
    [mensajesActivos]
  );

  const handleIrAMensajeReferenciado = useCallback(
    (origenMsgId: string, destinoMsgId: string) => {
      setOrigenSaltoMensajeId(origenMsgId);
      setMensajeResaltadoId(destinoMsgId);
      const contenedor = scrollMensajesRef.current;
      if (contenedor) {
        const nodo = contenedor.querySelector(
          `[data-msg-id="${destinoMsgId}"]`
        ) as HTMLElement | null;
        if (nodo) {
          nodo.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }
    },
    []
  );

  const handleVolverDesdeSalto = useCallback(() => {
    if (!origenSaltoMensajeId) return;
    const destino = origenSaltoMensajeId;
    setOrigenSaltoMensajeId(null);
    setMensajeResaltadoId(destino);
    const contenedor = scrollMensajesRef.current;
    if (contenedor) {
      const nodo = contenedor.querySelector(`[data-msg-id="${destino}"]`) as HTMLElement | null;
      if (nodo) {
        nodo.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [origenSaltoMensajeId]);

  const handleReaccionarMensaje = useCallback(
    async (mensaje: MensajeOmnicanal, emoji: string) => {
      if (!conversacionActiva || enviandoReaccionMsgId) return;
      setEnviandoReaccionMsgId(mensaje.id);
      setSelectorReaccionMsgId(null);
      setErrorMsg(null);
      try {
        const res = await reaccionarMensajeOmnicanalAction({
          negocio: negNorm,
          conversacionId: conversacionActiva.id,
          mensajeId: mensaje.id,
          emoji,
        });
        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }
        setMensajesActivos((prev) =>
          prev.map((item) =>
            item.id === mensaje.id
              ? {
                  ...item,
                  detalle: {
                    ...(item.detalle ?? {}),
                    reacciones: res.reacciones,
                  },
                }
              : item
          )
        );
      } finally {
        setEnviandoReaccionMsgId(null);
      }
    },
    [conversacionActiva, enviandoReaccionMsgId, negNorm]
  );

  // Lista de chats: se dibujan los primeros y el resto al bajar (más rápido al escribir y al
  // cambiar de chat). El chat abierto siempre se dibuja aunque esté más abajo.
  const CHATS_VENTANA_INICIAL = 70;
  const [limiteChatsVisibles, setLimiteChatsVisibles] = useState<number>(CHATS_VENTANA_INICIAL);
  const centinelaListaChatsRef = useRef<HTMLDivElement | null>(null);

  const gruposClientesFiltrados = useMemo(
    () => agruparConversacionesPorClienteOmnicanal(conversacionesFiltradas),
    [conversacionesFiltradas]
  );

  const gruposClientesEnVentana = useMemo(() => {
    if (gruposClientesFiltrados.length <= limiteChatsVisibles) return gruposClientesFiltrados;
    const visibles = gruposClientesFiltrados.slice(0, limiteChatsVisibles);
    const idxActivo = conversacionActivaId
      ? gruposClientesFiltrados.findIndex((g) => g.conversaciones.some((c) => c.id === conversacionActivaId))
      : -1;
    if (idxActivo >= limiteChatsVisibles) visibles.push(gruposClientesFiltrados[idxActivo]!);
    return visibles;
  }, [gruposClientesFiltrados, limiteChatsVisibles, conversacionActivaId]);
  const chatsOcultosVentana = Math.max(0, gruposClientesFiltrados.length - limiteChatsVisibles);

  // Al llegar al final de la lista se dibujan más chats.
  useEffect(() => {
    const nodo = centinelaListaChatsRef.current;
    if (!nodo || chatsOcultosVentana === 0 || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) setLimiteChatsVisibles((n) => n + 70);
      },
      { rootMargin: "400px 0px" }
    );
    obs.observe(nodo);
    return () => obs.disconnect();
  }, [chatsOcultosVentana]);

  const todosGruposClientes = useMemo(
    () => agruparConversacionesPorClienteOmnicanal(tablero.conversaciones),
    [tablero.conversaciones]
  );

  const grupoClienteActivo = useMemo(() => {
    if (!conversacionActiva) return null;
    return (
      todosGruposClientes.find((g) =>
        g.conversaciones.some((c) => c.id === conversacionActiva.id)
      ) ?? null
    );
  }, [todosGruposClientes, conversacionActiva]);

  const comprasDeConversacionActiva = useMemo(() => {
    if (!conversacionActiva) return [];
    // Recargas ligeras: sin la lista completa, usar las compras que el servidor ya vinculó
    if (recargasLigeras && tablero.pedidosWeb.length === 0) {
      return conversacionActiva.comprasVinculadas ?? [];
    }
    return emparejarComprasConConversacion(conversacionActiva, tablero.pedidosWeb);
  }, [conversacionActiva, tablero.pedidosWeb, recargasLigeras]);

  const comprasVinculadasOtras = useMemo(() => {
    const actual = String(conversacionActiva?.datosVenta?.codigoPedido || "").trim().toUpperCase();
    if (!actual) return comprasDeConversacionActiva;
    return comprasDeConversacionActiva.filter(
      (o) => String(o.codigoOrden || "").trim().toUpperCase() !== actual
    );
  }, [comprasDeConversacionActiva, conversacionActiva?.datosVenta?.codigoPedido]);

  const contactoVinculadoActivo = useMemo(() => {
    if (!conversacionActiva) return null;
    // Bajo demanda, el servidor ya resolvió el contacto de cada conversación.
    if (conversacionActiva.contactoVinculado !== undefined) {
      return conversacionActiva.contactoVinculado;
    }
    const correo = (conversacionActiva.remitenteCorreo || "").trim().toLowerCase();
    return (
      tablero.usuariosYClientes.find(
        (u) =>
          (conversacionActiva.usuarioId && u.usuarioId === conversacionActiva.usuarioId) ||
          (conversacionActiva.clienteId && u.clienteId === conversacionActiva.clienteId) ||
          (correo && (u.correo || "").trim().toLowerCase() === correo)
      ) ?? null
    );
  }, [conversacionActiva, tablero.usuariosYClientes]);

  const participacionChatActiva = useMemo(
    () => calcularParticipacionChatOmnicanal(mensajesActivos, tablero.equipo),
    [mensajesActivos, tablero.equipo]
  );

  const respuestasRapidasCombinadas = useMemo(() => {
    const mapa = new Map<string, RespuestaRapidaOmnicanal>();
    for (const r of RESPUESTAS_RAPIDAS_POR_DEFECTO) {
      mapa.set(r.atajo.trim().toLowerCase().replace(/^\/+/, ""), r);
    }
    for (const r of tablero.respuestasRapidas) {
      mapa.set(r.atajo.trim().toLowerCase().replace(/^\/+/, ""), r);
    }
    return Array.from(mapa.values());
  }, [tablero.respuestasRapidas]);

  const catalogoHerramientasChat = useMemo(
    () => [
      {
        clave: "LINK_PAGO" as const,
        atajo: "/LinkPago",
        categoria: "Cobro",
        titulo: "Generar Link de Pago (Tarjeta / DeUna)",
        descripcion:
          "Toma el valor de los campos del chat (editable), genera el enlace seguro y lo envía al cliente.",
        aliases: ["/linkpago", "/link", "/pago", "/tarjeta", "/plux", "/cobro"],
      },
      {
        clave: "COMO_PAGAR" as const,
        atajo: "/ComoPagar",
        categoria: "Cobro",
        titulo: "Opciones de Pago (Botones Transferencia / Tarjeta)",
        descripcion:
          "Envía la respuesta rápida con 2 botones: Vía Transferencia y Tarjeta Crédito.",
        aliases: ["/comopagar", "/formaspago", "/formapago", "/como"],
      },
      {
        clave: "DATOS_PAGO" as const,
        atajo: "/DatosPago",
        categoria: "Cobro",
        titulo: "Datos de Pago (DeUna + Bancos + Tarjeta)",
        descripcion:
          "Incluye link DeUna, datos bancarios configurados y opción para que el cliente solicite pago con tarjeta.",
        aliases: ["/datospago", "/datos", "/deuna", "/banco", "/cuentas", "/transferencia"],
      },
      {
        clave: "FACTURA" as const,
        atajo: "/Factura",
        categoria: "Cobro",
        titulo: "Pedir datos de facturación (enlace)",
        descripcion:
          "Envía al cliente el enlace del formulario para que llene nombre o razón social, cédula o RUC, teléfono, correo y dirección.",
        aliases: ["/factura", "/facturacion", "/facturación", "/datosfactura"],
      },
      {
        clave: "CONFIANZA" as const,
        atajo: "/Confianza",
        categoria: "Testimonios",
        titulo: "Testimonios de Nuestros Clientes",
        descripcion:
          "Envía el enlace directo a los testimonios verificados y entregas reales de clientes.",
        aliases: ["/confianza", "/testimonios", "/clientes", "/resenas", "/reseñas"],
      },
      {
        clave: "LINK_TARJETA" as const,
        atajo: "/LinkTarjeta",
        categoria: "Tarjeta y Entrega",
        titulo: "Generar Link Editable de Tarjeta (Pedido del chat)",
        descripcion:
          "Genera y pega el enlace /tarjeta-editar del pedido activo para que el cliente llene o edite su tarjeta.",
        aliases: ["/linktarjeta", "/tarjetaeditar", "/editartarjeta", "/llenartarjeta", "/tarjeta"],
      },
      {
        clave: "TARJETA_DEDICATORIA" as const,
        atajo: "/TarjetaDedicatoria",
        categoria: "Tarjeta y Entrega",
        titulo: "Ejemplo Animado · Tarjeta Dedicatoria",
        descripcion:
          "Explica que va impresa (datos tras el pago) y envía el link animado de muestra.",
        aliases: ["/tarjetadedicatoria", "/tarjetatedicatoria", "/dedicatoria", "/tarjeta"],
      },
      {
        clave: "TARJETA_VIRTUAL" as const,
        atajo: "/TarjetaVirtual",
        categoria: "Tarjeta y Entrega",
        titulo: "Ejemplo Animado · Tarjeta Virtual (Audio + Letra)",
        descripcion:
          "Muestra la tarjeta virtual interactiva con portada «Para:», música de fondo y letra sincronizada.",
        aliases: ["/tarjetavirtual", "/virtual", "/musica", "/audio", "/lyric", "/tarjeta"],
      },
      {
        clave: "TARJETA_CONDOLENCIAS" as const,
        atajo: "/TarjetaCondolencias",
        categoria: "Tarjeta y Entrega",
        titulo: "Ejemplo Animado · Tarjeta Condolencias",
        descripcion:
          "Muestra nuestra tarjeta preimpresa «Nuestras sentidas condolencias» (datos tras el pago).",
        aliases: ["/tarjetacondolencias", "/condolencias"],
      },
    ],
    []
  );

  const categoriasRespuestasGestionadas = useMemo(() => {
    const conteoResp = new Map<string, { nombre: string; n: number }>();
    for (const r of respuestasRapidasCombinadas) {
      const nombre = (r.categoria || "General").trim() || "General";
      const k = nombre.toLowerCase();
      const prev = conteoResp.get(k);
      conteoResp.set(k, { nombre: prev?.nombre || nombre, n: (prev?.n ?? 0) + 1 });
    }
    const conteoHerr = new Map<string, { nombre: string; n: number }>();
    for (const h of catalogoHerramientasChat) {
      const k = h.categoria.toLowerCase();
      const prev = conteoHerr.get(k);
      conteoHerr.set(k, { nombre: prev?.nombre || h.categoria, n: (prev?.n ?? 0) + 1 });
    }

    const guardadas = Array.isArray(tablero.categoriasRespuestas)
      ? tablero.categoriasRespuestas
      : [];
    const resultado: Array<
      CategoriaRespuestaRapidaConfig & {
        conteoRespuestas: number;
        conteoHerramientas: number;
        total: number;
      }
    > = [];
    const vistas = new Set<string>();

    for (const cfg of guardadas) {
      const k = cfg.nombre.trim().toLowerCase();
      if (!k || vistas.has(k)) continue;
      vistas.add(k);
      const nr = conteoResp.get(k)?.n ?? 0;
      const nh = conteoHerr.get(k)?.n ?? 0;
      resultado.push({
        nombre: cfg.nombre.trim(),
        mostrarEnChat: cfg.mostrarEnChat,
        orden: cfg.orden,
        conteoRespuestas: nr,
        conteoHerramientas: nh,
        total: nr + nh,
      });
    }

    const extras = new Map<string, string>();
    for (const [k, v] of conteoHerr.entries()) {
      if (!vistas.has(k)) extras.set(k, v.nombre);
    }
    for (const [k, v] of conteoResp.entries()) {
      if (!vistas.has(k) && !extras.has(k)) extras.set(k, v.nombre);
    }
    const ordenBase = resultado.length;
    Array.from(extras.entries())
      .sort((a, b) => a[1].localeCompare(b[1], "es"))
      .forEach(([k, nombre], idx) => {
        const nr = conteoResp.get(k)?.n ?? 0;
        const nh = conteoHerr.get(k)?.n ?? 0;
        resultado.push({
          nombre,
          mostrarEnChat: true,
          orden: ordenBase + idx + 1,
          conteoRespuestas: nr,
          conteoHerramientas: nh,
          total: nr + nh,
        });
      });

    return resultado;
  }, [tablero.categoriasRespuestas, respuestasRapidasCombinadas, catalogoHerramientasChat]);

  const categoriasFiltroChat = useMemo(
    () => categoriasRespuestasGestionadas.filter((c) => c.mostrarEnChat && c.total > 0),
    [categoriasRespuestasGestionadas]
  );

  const guardarConfigCategoriasRespuestas = useCallback(
    async (
      nuevas: CategoriaRespuestaRapidaConfig[],
      opciones?: {
        renombrar?: { de: string; a: string } | null;
        eliminarReasignar?: { eliminar: string; destino?: string } | null;
        mensajeExito?: string;
      }
    ) => {
      setGuardandoCategoriasResp(true);
      setErrorMsg(null);
      try {
        const res = await guardarCategoriasRespuestasOmnicanalAction({
          negocio: negNorm,
          categorias: nuevas,
          renombrar: opciones?.renombrar ?? null,
          eliminarReasignar: opciones?.eliminarReasignar ?? null,
        });
        if (!res.ok) {
          setErrorMsg(res.error);
          return false;
        }
        setTablero((prev) => {
          let respAct = prev.respuestasRapidas;
          if (opciones?.renombrar?.de && opciones.renombrar.a) {
            const deLow = opciones.renombrar.de.toLowerCase();
            respAct = respAct.map((r) =>
              (r.categoria || "General").trim().toLowerCase() === deLow
                ? { ...r, categoria: opciones.renombrar!.a }
                : r
            );
          }
          if (opciones?.eliminarReasignar?.eliminar) {
            const elLow = opciones.eliminarReasignar.eliminar.toLowerCase();
            const dest = opciones.eliminarReasignar.destino || "General";
            respAct = respAct.map((r) =>
              (r.categoria || "General").trim().toLowerCase() === elLow
                ? { ...r, categoria: dest }
                : r
            );
          }
          return {
            ...prev,
            categoriasRespuestas: res.categorias,
            respuestasRapidas: respAct,
          };
        });
        if (opciones?.mensajeExito) setMensajeInfo(opciones.mensajeExito);
        return true;
      } finally {
        setGuardandoCategoriasResp(false);
      }
    },
    [negNorm]
  );

  const respuestasSugeridasPorAtajo = useMemo(() => {
    const t = textoRespuesta.trim().toLowerCase();
    if (!mostrarMenuRespuestas && !t.startsWith("/")) return [];
    const filtro = t.startsWith("/") ? t : "";
    const filtradas = filtrarRespuestasRapidasOmnicanal(respuestasRapidasCombinadas, filtro);
    if (filtroCategoriaChat === "TODAS") return filtradas;
    const catObj = filtroCategoriaChat.trim().toLowerCase();
    return filtradas.filter(
      (r) => ((r.categoria || "General").trim() || "General").toLowerCase() === catObj
    );
  }, [textoRespuesta, mostrarMenuRespuestas, respuestasRapidasCombinadas, filtroCategoriaChat]);

  const categoriasRespuestasDisponibles = useMemo(() => {
    return categoriasRespuestasGestionadas
      .filter((c) => c.conteoRespuestas > 0)
      .map((c) => [c.nombre, c.conteoRespuestas] as [string, number]);
  }, [categoriasRespuestasGestionadas]);

  const respuestasRapidasVisibles = useMemo(
    () =>
      filtrarRespuestasRapidasOmnicanal(
        respuestasRapidasCombinadas,
        busquedaRespuestasRapidas,
        filtroCategoriaRespuestas
      ),
    [respuestasRapidasCombinadas, busquedaRespuestasRapidas, filtroCategoriaRespuestas]
  );

  const herramientasCobroPorAtajo = useMemo(() => {
    const t = textoRespuesta.trim().toLowerCase();
    if (!mostrarMenuRespuestas && !t.startsWith("/")) return [];
    const comandoSolo = t.startsWith("/") ? t.split(/\s+/)[0] || "" : "";
    const porCat =
      filtroCategoriaChat === "TODAS"
        ? catalogoHerramientasChat
        : catalogoHerramientasChat.filter(
            (h) => h.categoria.toLowerCase() === filtroCategoriaChat.trim().toLowerCase()
          );
    if (!comandoSolo || comandoSolo === "/") return porCat;
    return porCat.filter(
      (h) =>
        h.atajo.toLowerCase().includes(comandoSolo) ||
        h.titulo.toLowerCase().includes(comandoSolo.slice(1)) ||
        h.aliases.some((a) => a.includes(comandoSolo) || comandoSolo.startsWith(a))
    );
  }, [textoRespuesta, mostrarMenuRespuestas, catalogoHerramientasChat, filtroCategoriaChat]);

  const solicitudTarjetaDetectada = useMemo(() => {
    if (!conversacionActiva || mensajesActivos.length === 0) return null;
    // Buscar el último mensaje del cliente posterior a cualquier link de pago ya enviado
    let ultimoIdxLinkEnviado = -1;
    for (let i = mensajesActivos.length - 1; i >= 0; i -= 1) {
      const m = mensajesActivos[i];
      if (
        m &&
        m.origen !== "CLIENTE" &&
        m.origen !== "NOTA_INTERNA" &&
        /\/pagar\/[a-z0-9_-]{8,}/i.test(m.contenido || "")
      ) {
        ultimoIdxLinkEnviado = i;
        break;
      }
    }
    for (let i = mensajesActivos.length - 1; i > ultimoIdxLinkEnviado; i -= 1) {
      const m = mensajesActivos[i];
      if (!m || m.origen !== "CLIENTE") continue;
      if (m.id === solicitudTarjetaDescartadaMsgId) return null;
      if (detectarSolicitudPagoTarjetaEnMensaje(m.contenido || "")) {
        return m;
      }
      // Revisar hasta los 2 mensajes más recientes del cliente
      break;
    }
    return null;
  }, [conversacionActiva, mensajesActivos, solicitudTarjetaDescartadaMsgId]);

  const alertaAtencionHumanaActiva = useMemo(() => {
    if (!conversacionActiva) return null;
    const estado = evaluarRequiereAtencionHumanaConversacion(conversacionActiva, ahoraRelojMs);
    if (!estado.requiere) return null;
    return estado;
  }, [conversacionActiva, ahoraRelojMs]);

  // Contacto compartido por el cliente → «Quién recibe» del pedido
  const handleUsarContactoComoReceptor = async (valor: string) => {
    if (!conversacionActiva || !valor.trim()) return;
    const prevDatos = conversacionActiva.datosVenta ?? {};
    const nuevosDatos: DatosVentaConversacion = { ...prevDatos, quienRecibe: valor.trim() };
    setErrorMsg(null);
    const res = await guardarDatosVentaOmnicanalAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      datosVenta: nuevosDatos,
      datosAnteriores: prevDatos,
      origenCambio: "contacto compartido",
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id ? { ...c, datosVenta: res.datosVenta } : c
      ),
    }));
    setMensajeInfo(`👤 «Quién recibe»: ${valor.trim()}`);
  };

  const handleValidarPagoTransferenciaAdmin = async () => {
    if (!conversacionActiva || validandoPagoAdmin || !esAdminAplicacion) return;
    setValidandoPagoAdmin(true);
    setErrorMsg(null);
    // Se confirma sin escribirle al cliente (chat + pedido quedan PAGADO) y luego se pregunta
    // con la ventana estándar «¿Le avisamos al cliente?».
    const res = await confirmarPagoConComprobanteAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      enviarMensajeCliente: false,
    });
    setValidandoPagoAdmin(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setMensajeInfo(
      `✅ Pago validado${res.codigoPedido ? ` · ${res.codigoPedido}` : ""}.${res.aviso ? ` ${res.aviso}` : ""}`
    );
    if (res.textoAvisoCliente && res.conversacionId) {
      setAvisoPagoValidado({
        conversacionId: res.conversacionId,
        texto: res.textoAvisoCliente,
        estadoAtencion: res.estadoAtencion,
        enviando: false,
      });
    }
    void recargarTablero(true);
    void cargarMensajesConversacion(conversacionActiva.id, true);
  };

  const marcarAlertaAtencionHumanaRevisada = async () => {
    if (!conversacionActiva) return;
    const convId = conversacionActiva.id;
    const esAlertaMultiWhatsapp =
      conversacionActiva.datosVenta?.alertaAtencionHumanaTipo === "MULTIPLES_LINEAS_WHATSAPP";
    const hilosObjetivo = esAlertaMultiWhatsapp && grupoClienteActivo?.conversaciones?.length
      ? grupoClienteActivo.conversaciones.filter(
          (h) =>
            h.id === convId ||
            h.datosVenta?.alertaAtencionHumanaTipo === "MULTIPLES_LINEAS_WHATSAPP"
        )
      : [conversacionActiva];

    const actualizadosPorId = new Map<string, DatosVentaConversacion>();
    for (const h of hilosObjetivo) {
      actualizadosPorId.set(h.id, {
        ...(h.datosVenta ?? {}),
        alertaRevisionHumanaRevisada: true,
        alertaAtencionHumanaRevisada: true,
      });
    }

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) => {
        const nd = actualizadosPorId.get(c.id);
        return nd ? { ...c, datosVenta: nd } : c;
      }),
    }));

    for (const [hiloId, nuevosDatos] of actualizadosPorId.entries()) {
      if (!hiloId.startsWith("rt-")) {
        await guardarDatosVentaOmnicanalAction({
          negocio: negNorm,
          conversacionId: hiloId,
          datosVenta: nuevosDatos,
        }).catch(() => {});
      }
    }
  };

  const abrirModalLinkPago = (montoOverride?: number | null) => {
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    if (textoRespuesta.trim().startsWith("/")) {
      setTextoRespuesta("");
    }
    setMontoLinkPagoOverride(
      montoOverride != null && Number.isFinite(montoOverride) && montoOverride > 0
        ? montoOverride
        : null
    );
    setModalLinkPagoAbierto(true);
  };

  const aplicarComandoDatosPago = async () => {
    if (!conversacionActiva || cargandoDatosPago) return;
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    setModoNotaInterna(false);
    setCargandoDatosPago(true);
    setErrorMsg(null);
    try {
      // Los datos de pago salen siempre de la respuesta rápida oficial /datospago (la misma que
      // usan Carolina y la automatización). Solo si aún no existe se arman desde la configuración.
      const rrPago = buscarRespuestaRapidaDatosPago(tablero.respuestasRapidas);
      if (rrPago) {
        const datosRr = autoCompletarDatosVentaDesdeMensajes(
          conversacionActiva.datosVenta,
          mensajesActivos,
          conversacionActiva
        );
        const totalRr = calcularTotalDatosVenta(datosRr);
        setTextoRespuesta(
          construirMensajeDatosPagoDesdeRespuestaRapida(rrPago.contenido, {
            montoTotal: totalRr > 0 ? totalRr : null,
            concepto: datosRr.producto?.trim() || null,
            nombre: conversacionActiva.remitenteNombre,
          })
        );
        setBotonUrlAdjunto(null);
        setDocumentoAdjuntoAsesor(null);
        setImagenAdjuntaAsesorUrl(rrPago.imagenUrl || null);
        setQrDeunaSugeridoUrl(null);
        setRespuestaSeleccionadaId(rrPago.id.startsWith("rrp-") ? null : rrPago.id);
        setTimeout(() => textareaCompositorRef.current?.focus(), 60);
        return;
      }
      let cfg = configCheckoutTienda;
      try {
        const fresca = await obtenerConfiguracionTiendaCheckoutAction(negNorm);
        if (fresca) {
          cfg = fresca;
          setConfigCheckoutTienda(fresca);
        }
      } catch {
        // Usar respaldo en caché o defecto si la red falla temporalmente
      }
      const cfgEfectiva = cfg ?? crearConfiguracionTiendaCheckoutPorDefecto(negNorm);
      const datosAuto = autoCompletarDatosVentaDesdeMensajes(
        conversacionActiva.datosVenta,
        mensajesActivos,
        conversacionActiva
      );
      const totalChat = calcularTotalDatosVenta(datosAuto);
      const mensajeFormateado = construirMensajeDatosPagoChat(cfgEfectiva, {
        montoTotal: totalChat > 0 ? totalChat : null,
        concepto: datosAuto.producto?.trim() || null,
      });

      setTextoRespuesta(mensajeFormateado);
      setRespuestaSeleccionadaId(null);

      // Si hay imagen QR DeUna configurada, adjuntarla automáticamente al envío de datos de pago
      const qrRaw = cfgEfectiva.transferencia.qrDeunaUrl?.trim() || "";
      if (qrRaw) {
        const origenPublicoQr =
          typeof window !== "undefined" &&
          window.location?.origin &&
          !/localhost|127\.0\.0\.1/i.test(window.location.origin)
            ? window.location.origin
            : negNorm === "tinkay"
              ? "https://www.tinkay.net"
              : `https://${negNorm}-web.vercel.app`;
        const qrAbsoluta = /^https?:\/\//i.test(qrRaw)
          ? qrRaw
          : `${origenPublicoQr}${qrRaw.startsWith("/") ? qrRaw : `/${qrRaw}`}`;
        setDocumentoAdjuntoAsesor(null);
        setImagenAdjuntaAsesorUrl(qrAbsoluta);
        setQrDeunaSugeridoUrl(null);
      } else {
        setQrDeunaSugeridoUrl(null);
      }

      setTimeout(() => textareaCompositorRef.current?.focus(), 60);
    } finally {
      setCargandoDatosPago(false);
    }
  };

  /** /Factura: enlace del formulario de datos de facturación de este chat (y de su pedido actual). */
  const aplicarComandoFactura = async () => {
    if (!conversacionActiva) return;
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    setModoNotaInterna(false);
    setErrorMsg(null);
    const clasif = String(conversacionActiva.datosVenta?.clasificacionPedido || "").toUpperCase();
    const res = await obtenerEnlaceFacturacionAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      condolencias: clasif === "CONDOLENCIAS" || clasif === "EXEQUIALES",
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setTextoRespuesta(res.mensaje);
    setRespuestaSeleccionadaId(null);
    setMensajeInfo("🧾 Enlace de datos de facturación cargado — revisa y presiona Enviar.");
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const aplicarComandoConfianza = () => {
    if (!conversacionActiva) return;
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    setModoNotaInterna(false);
    setErrorMsg(null);
    const origenActual =
      typeof window !== "undefined" &&
      window.location?.origin &&
      !/localhost|127\.0\.0\.1/i.test(window.location.origin)
        ? window.location.origin
        : null;
    if (negNorm === "tinkay") {
      const baseLimpia = (origenActual || "https://www.tinkay.net").replace(/\/+$/, "");
      setTextoRespuesta(
        "😊 Para su tranquilidad, somos una tienda física con años en el mercado.\n\nLe comparto algunos testimonios de nuestros clientes 👇"
      );
      setBotonUrlAdjunto({
        texto: "Nuestros Clientes",
        url: `${baseLimpia}/#testimonios`,
        titulo: "Nuestros Clientes (Testimonios)",
      });
    } else {
      const mensajeConfianza = construirMensajeConfianzaChat(negNorm, {
        urlBase: origenActual,
      });
      setTextoRespuesta(mensajeConfianza);
      setBotonUrlAdjunto(null);
    }
    setRespuestaSeleccionadaId(null);
    setQrDeunaSugeridoUrl(null);
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const aplicarComandoTarjetaEjemplo = (tipo: "dedicatoria" | "virtual" | "condolencias") => {
    if (!conversacionActiva) return;
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    setModoNotaInterna(false);
    setErrorMsg(null);
    const origenActual =
      typeof window !== "undefined" &&
      window.location?.origin &&
      !/localhost|127\.0\.0\.1/i.test(window.location.origin)
        ? window.location.origin
        : null;
    const msg =
      tipo === "condolencias"
        ? construirMensajeTarjetaCondolenciasChat(negNorm, { urlBase: origenActual })
        : tipo === "virtual"
          ? construirMensajeTarjetaVirtualChat(negNorm, { urlBase: origenActual })
          : construirMensajeTarjetaDedicatoriaChat(negNorm, { urlBase: origenActual });
    setTextoRespuesta(msg);
    setRespuestaSeleccionadaId(null);
    setQrDeunaSugeridoUrl(null);
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const aplicarComandoComoPagar = () => {
    if (!conversacionActiva) return;
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    setModoNotaInterna(false);
    setErrorMsg(null);
    const datosAuto = autoCompletarDatosVentaDesdeMensajes(
      conversacionActiva.datosVenta,
      mensajesActivos,
      conversacionActiva
    );
    const totalChat = calcularTotalDatosVenta(datosAuto);
    const msgBotones = construirMensajeComoPagarConBotonesChat({
      producto: datosAuto.producto?.trim() || null,
      montoTotal: totalChat > 0 ? totalChat : null,
    });
    setTextoRespuesta(msgBotones);
    setRespuestaSeleccionadaId(null);
    setQrDeunaSugeridoUrl(null);
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const aplicarComandoLinkTarjeta = async (opciones?: {
    clasificacionPedido?: string | null;
    codigoPedido?: string | null;
  }) => {
    if (!conversacionActiva) return;
    setMostrarMenuRespuestas(false);
    setMostrarMenuAdjuntar(false);
    setModoNotaInterna(false);
    setErrorMsg(null);
    const origenActual =
      typeof window !== "undefined" &&
      window.location?.origin &&
      !/localhost|127\.0\.0\.1/i.test(window.location.origin)
        ? window.location.origin
        : null;
    const codigoResuelto =
      opciones?.codigoPedido ??
      conversacionActiva.datosVenta?.codigoPedido ??
      comprasDeConversacionActiva[0]?.codigoOrden ??
      null;
    const clasifResuelta =
      opciones?.clasificacionPedido ?? conversacionActiva.datosVenta?.clasificacionPedido ?? null;
    const res = await generarYObtenerLinkTarjetaChatAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      codigoPedido: codigoResuelto,
      clasificacionPedido: clasifResuelta,
      urlBase: origenActual,
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setTextoRespuesta(res.textoMensaje);
    setBotonUrlAdjunto(null);
    setRespuestaSeleccionadaId(null);
    setQrDeunaSugeridoUrl(null);
    setMostrarFichaTablet(false);
    if (modoLayoutInbox === "movil") {
      setVistaMovilInbox("chat");
    }
    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? {
              ...c,
              datosVenta: {
                ...(c.datosVenta ?? {}),
                urlTarjetaVirtual: res.urlTarjeta,
                ...(res.codigoPedido ? { codigoPedido: res.codigoPedido } : {}),
              },
            }
          : c
      ),
    }));
    setMensajeInfo(
      res.esCondolencias
        ? "🔗 Link de tarjeta de condolencias cargado — revisa y presiona Enviar."
        : "🔗 Link de tarjeta de dedicatoria cargado — revisa y presiona Enviar."
    );
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const handleSeleccionarHerramientaCobro = (
    clave:
      | "LINK_PAGO"
      | "COMO_PAGAR"
      | "DATOS_PAGO"
      | "CONFIANZA"
      | "LINK_TARJETA"
      | "TARJETA_DEDICATORIA"
      | "TARJETA_VIRTUAL"
      | "TARJETA_CONDOLENCIAS"
      | "FACTURA"
  ) => {
    if (clave === "FACTURA") {
      void aplicarComandoFactura();
      return;
    }
    if (clave === "LINK_PAGO") {
      const parsed = parsearComandoChatPago(textoRespuesta.trim());
      abrirModalLinkPago(parsed?.tipo === "LINK_PAGO" ? parsed.montoExplicito : null);
      return;
    }
    if (clave === "COMO_PAGAR") {
      aplicarComandoComoPagar();
      return;
    }
    if (clave === "CONFIANZA") {
      aplicarComandoConfianza();
      return;
    }
    if (clave === "LINK_TARJETA") {
      void aplicarComandoLinkTarjeta();
      return;
    }
    if (clave === "TARJETA_DEDICATORIA") {
      aplicarComandoTarjetaEjemplo("dedicatoria");
      return;
    }
    if (clave === "TARJETA_VIRTUAL") {
      aplicarComandoTarjetaEjemplo("virtual");
      return;
    }
    if (clave === "TARJETA_CONDOLENCIAS") {
      aplicarComandoTarjetaEjemplo("condolencias");
      return;
    }
    void aplicarComandoDatosPago();
  };

  /** Catálogo web con el código del chat (WhatsApp ↔ web): el cliente elige y vuelve con "Comprar". */
  const resolverLinkCatalogoChat = (datosActuales?: DatosVentaConversacion | null): string | null => {
    if (!conversacionActiva) return null;
    const clasif = String(datosActuales?.clasificacionPedido || "").toUpperCase();
    const tipo =
      clasif === "CONDOLENCIAS" || clasif === "EXEQUIALES"
        ? "CONDOLENCIAS"
        : clasif === "EVENTOS"
          ? "EVENTOS"
          : null;
    return construirUrlCatalogoFiltradaPorConsulta({
      dominioWeb:
        negNorm === "tinkay"
          ? "https://www.tinkay.net"
          : typeof window !== "undefined"
            ? window.location.origin
            : "https://www.tinkay.net",
      textoCliente: "",
      tipoVenta: tipo,
      wref: conversacionActiva.canal === "whatsapp" ? generarCodigoRefWhatsapp(conversacionActiva.id) : null,
    });
  };

  const resolverLinkDatosPedidoChat = (datosActuales?: DatosVentaConversacion | null): string | null => {
    const cod = (datosActuales?.codigoPedido || "").trim();
    const pedidoMatch =
      (cod
        ? (tablero.pedidosWeb.length > 0 ? tablero.pedidosWeb : comprasDeConversacionActiva).find(
            (p) => (p.codigoOrden || "").trim().toLowerCase() === cod.toLowerCase()
          )
        : null) ?? comprasDeConversacionActiva[0];
    const tokEd =
      pedidoMatch?.tarjeta?.tokenEdicion || pedidoMatch?.tarjeta?.metadata?.token_edicion || "";
    if (!tokEd) return null;
    const base =
      negNorm === "tinkay"
        ? "https://www.tinkay.net"
        : typeof window !== "undefined"
          ? window.location.origin
          : `https://${negNorm}-web.vercel.app`;
    return `${base}/tarjeta-editar/${encodeURIComponent(tokEd)}`;
  };

  const handleSeleccionarRespuestaRapida = (r: RespuestaRapidaOmnicanal) => {
    const datosAuto = conversacionActiva
      ? autoCompletarDatosVentaDesdeMensajes(
          conversacionActiva.datosVenta,
          mensajesActivos,
          conversacionActiva
        )
      : null;
    const totalActual = datosAuto ? calcularTotalDatosVenta(datosAuto) : 0;
    const saludoCliente = construirSaludoClienteConfirmado(
      conversacionActiva?.fichaCliente?.nombrePersonalizado ||
        conversacionActiva?.remitenteNombre,
      conversacionActiva?.fichaCliente?.nombreConfirmado,
      conversacionActiva?.fichaCliente?.nombreSaludo
    );
    const interpolado = interpolarRespuestaRapida(r.contenido, {
      nombre: conversacionActiva?.remitenteNombre,
      asesor: tablero.usuarioActualNombre,
      negocio: negNorm.toUpperCase(),
      orden: datosAuto?.codigoPedido || comprasDeConversacionActiva[0]?.codigoOrden,
      total: totalActual > 0 ? totalActual : null,
      producto: datosAuto?.producto ?? null,
      sector: datosAuto?.sector ?? null,
      direccion: datosAuto?.direccionReferencia ?? null,
      ubicacionUrl: datosAuto?.ubicacionUrl ?? null,
      linkDatos: resolverLinkDatosPedidoChat(datosAuto),
      linkCatalogo: resolverLinkCatalogoChat(datosAuto),
    }).replace(/\{\{\s*saludo_cliente\s*\}\}/gi, saludoCliente);
    const { textoLimpio, botonUrl: btnInline } = extraerBotonUrlMensaje(interpolado);
    if (r.botonUrl) {
      setTextoRespuesta(textoLimpio);
      setBotonUrlAdjunto({
        texto: (r.botonTexto || "Ver ejemplos").slice(0, 20),
        url: r.botonUrl,
        titulo: r.titulo,
      });
    } else if (btnInline) {
      setTextoRespuesta(textoLimpio);
      setBotonUrlAdjunto({
        texto: btnInline.texto,
        url: btnInline.url,
        titulo: r.titulo,
      });
    } else {
      setTextoRespuesta(interpolado);
      setBotonUrlAdjunto(null);
    }
    if (r.imagenUrl) {
      setImagenAdjuntaAsesorUrl(r.imagenUrl);
    }
    setRespuestaSeleccionadaId(r.id.startsWith("rrp-") ? null : r.id);
    setMostrarMenuRespuestas(false);
  };

  const handleInvocarRespuestaRapidaDesdeCampos = (
    atajo: string,
    datosActuales: DatosVentaConversacion,
    totalCalculado: number
  ) => {
    const plantilla = resolverRespuestaRapidaPorAtajo(atajo, tablero.respuestasRapidas);
    if (!plantilla) return;
    const interpolado = interpolarRespuestaRapida(plantilla.contenido, {
      nombre: conversacionActiva?.remitenteNombre,
      asesor: tablero.usuarioActualNombre,
      negocio: negNorm.toUpperCase(),
      orden: datosActuales.codigoPedido || comprasDeConversacionActiva[0]?.codigoOrden,
      total: totalCalculado > 0 ? totalCalculado : null,
      producto: datosActuales.producto ?? null,
      sector: datosActuales.sector ?? null,
      direccion: datosActuales.direccionReferencia ?? null,
      ubicacionUrl: datosActuales.ubicacionUrl ?? null,
      linkDatos: resolverLinkDatosPedidoChat(datosActuales),
      linkCatalogo: resolverLinkCatalogoChat(datosActuales),
    });
    const { textoLimpio, botonUrl: btnInline } = extraerBotonUrlMensaje(interpolado);
    setModoNotaInterna(false);
    if (plantilla.botonUrl) {
      setTextoRespuesta(textoLimpio);
      setBotonUrlAdjunto({
        texto: (plantilla.botonTexto || "Ver ejemplos").slice(0, 20),
        url: plantilla.botonUrl,
        titulo: plantilla.titulo,
      });
    } else if (btnInline) {
      setTextoRespuesta(textoLimpio);
      setBotonUrlAdjunto({
        texto: btnInline.texto,
        url: btnInline.url,
        titulo: plantilla.titulo,
      });
    } else {
      setTextoRespuesta(interpolado);
      setBotonUrlAdjunto(null);
    }
    if (plantilla.imagenUrl) {
      setImagenAdjuntaAsesorUrl(plantilla.imagenUrl);
    }
    setRespuestaSeleccionadaId(plantilla.id.startsWith("rrp-") ? null : plantilla.id);
    setMostrarMenuRespuestas(false);
    setMostrarFichaTablet(false);
    if (modoLayoutInbox === "movil") {
      setVistaMovilInbox("chat");
    }
    setMensajeInfo(`⚡ Plantilla ${plantilla.atajo} cargada — revisa y presiona Enviar.`);
    setTimeout(() => textareaCompositorRef.current?.focus(), 80);
  };

  const handleAbrirEditorRespuestasRapidas = (atajoInicial?: string) => {
    if (atajoInicial) {
      const encontrada = resolverRespuestaRapidaPorAtajo(atajoInicial, tablero.respuestasRapidas);
      if (encontrada) {
        setFormRespuesta({
          id: encontrada.id.startsWith("rrp-") ? undefined : encontrada.id,
          atajo: encontrada.atajo,
          titulo: encontrada.titulo,
          categoria: encontrada.categoria,
          contenido: encontrada.contenido,
          botonTexto: encontrada.botonTexto ?? "",
          botonUrl: encontrada.botonUrl ?? "",
          imagenUrl: encontrada.imagenUrl ?? "",
          preguntasCliente: (encontrada.preguntasCliente ?? []).join("\n"),
        });
      }
    }
    setModalEditarRespuestasAbierto(true);
  };

  const chatsWhatsappResumen = useMemo<ConversacionWhatsappResumen[]>(
    () =>
      tablero.conversaciones
        .filter((c) => c.canal === "whatsapp" && c.estadoAtencion !== "CERRADO")
        .map((c) => ({
          id: c.id,
          nombre: c.remitenteNombre,
          telefono: c.remitenteTelefono ?? null,
          ultimoMensajeEn: c.ultimoMensajeEn,
        })),
    [tablero.conversaciones]
  );

  const subirImagenAsesorOmnicanal = async (archivo: File) => {
    if (!archivo.type.startsWith("image/")) {
      setErrorMsg("Selecciona una imagen válida (JPG, PNG o WEBP).");
      return;
    }
    setSubiendoImagenAsesor(true);
    setErrorMsg(null);
    try {
      const supabase = crearClienteNavegador();
      const ext = archivo.name.split(".").pop()?.toLowerCase() || "jpg";
      const ruta = `omnicanal-media/${negNorm}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: errUp } = await supabase.storage
        .from("comun-publico")
        .upload(ruta, archivo, { contentType: archivo.type, upsert: false });
      if (errUp) {
        setErrorMsg(`No se pudo subir la imagen: ${errUp.message}`);
        return;
      }
      const { data: pub } = supabase.storage.from("comun-publico").getPublicUrl(ruta);
      if (pub?.publicUrl) {
        setDocumentoAdjuntoAsesor(null);
        setImagenAdjuntaAsesorUrl(pub.publicUrl);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error subiendo imagen.");
    } finally {
      setSubiendoImagenAsesor(false);
    }
  };

  const subirDocumentoAsesorOmnicanal = async (archivo: File) => {
    if (archivo.size > 15 * 1024 * 1024) {
      setErrorMsg("El documento supera el límite de 15 MB.");
      return;
    }
    setSubiendoImagenAsesor(true);
    setErrorMsg(null);
    try {
      const supabase = crearClienteNavegador();
      const ext =
        archivo.name
          .split(".")
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, "") || "pdf";
      const ruta = `omnicanal-media/${negNorm}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: errUp } = await supabase.storage.from("comun-publico").upload(ruta, archivo, {
        contentType: archivo.type || "application/octet-stream",
        upsert: false,
      });
      if (errUp) {
        setErrorMsg(`No se pudo subir el documento: ${errUp.message}`);
        return;
      }
      const { data: pub } = supabase.storage.from("comun-publico").getPublicUrl(ruta);
      if (pub?.publicUrl) {
        setImagenAdjuntaAsesorUrl(null);
        setDocumentoAdjuntoAsesor({
          url: pub.publicUrl,
          nombre: archivo.name || `documento.${ext}`,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error subiendo documento.");
    } finally {
      setSubiendoImagenAsesor(false);
    }
  };

  const handlePegarImagenCompositor = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it && it.type.startsWith("image/")) {
        const file = it.getAsFile();
        if (file) {
          e.preventDefault();
          void subirImagenAsesorOmnicanal(file);
          break;
        }
      }
    }
  };

  const handleEnviarMensaje = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (
      !conversacionActiva ||
      (!textoRespuesta.trim() && !imagenAdjuntaAsesorUrl && !documentoAdjuntoAsesor && !botonUrlAdjunto) ||
      enviandoMensaje
    ) {
      return;
    }

    const textoLimpio = textoRespuesta.trim();

    // Interceptar comandos rápidos integrados (`/LinkPago`, `/DatosPago`, `/Confianza`) al presionar Enter
    if (!modoNotaInterna && !imagenAdjuntaAsesorUrl && !documentoAdjuntoAsesor) {
      if (/^\/(?:factura|facturaci[oó]n|datosfactura)$/i.test(textoLimpio)) {
        void aplicarComandoFactura();
        return;
      }
      const cmdPago = parsearComandoChatPago(textoLimpio);
      if (cmdPago?.tipo === "LINK_PAGO") {
        abrirModalLinkPago(cmdPago.montoExplicito);
        return;
      }
      if (cmdPago?.tipo === "COMO_PAGAR") {
        aplicarComandoComoPagar();
        return;
      }
      if (cmdPago?.tipo === "DATOS_PAGO") {
        void aplicarComandoDatosPago();
        return;
      }
      if (cmdPago?.tipo === "CONFIANZA") {
        aplicarComandoConfianza();
        return;
      }
      if (cmdPago?.tipo === "TARJETA_DEDICATORIA") {
        aplicarComandoTarjetaEjemplo("dedicatoria");
        return;
      }
      if (cmdPago?.tipo === "TARJETA_VIRTUAL") {
        aplicarComandoTarjetaEjemplo("virtual");
        return;
      }
      if (cmdPago?.tipo === "TARJETA_CONDOLENCIAS") {
        aplicarComandoTarjetaEjemplo("condolencias");
        return;
      }
    }

    const cuerpoFinal = documentoAdjuntoAsesor
      ? `${textoLimpio ? `${textoLimpio}\n\n` : ""}📄 [${documentoAdjuntoAsesor.nombre}](${documentoAdjuntoAsesor.url})`
      : imagenAdjuntaAsesorUrl
        ? `${textoLimpio ? `${textoLimpio}\n\n` : ""}![Fotografía adjunta](${imagenAdjuntaAsesorUrl})`
        : textoLimpio;

    // Datos de pago: siempre con la respuesta rápida /datospago, nunca escritos a mano.
    if (!modoNotaInterna) {
      const rrPagoEnvio = buscarRespuestaRapidaDatosPago(tablero.respuestasRapidas);
      const numerosNoOficiales = detectarDatosPagoNoOficiales(textoLimpio, {
        contenidoOficial: rrPagoEnvio?.contenido ?? null,
        textosCliente: mensajesActivos
          .filter((m) => m.origen === "CLIENTE")
          .map((m) => m.contenido),
      });
      if (numerosNoOficiales.length > 0) {
        if (rrPagoEnvio) {
          const usarRespuestaPago = window.confirm(
            `Este mensaje tiene datos bancarios que no son los de la respuesta rápida ${ATAJO_RESPUESTA_DATOS_PAGO} (${numerosNoOficiales.join(", ")}).\n\n` +
              "Los datos de pago se envían siempre con esa respuesta rápida.\n\n" +
              `Aceptar: poner la respuesta rápida ${ATAJO_RESPUESTA_DATOS_PAGO} en el mensaje.\nCancelar: volver a editar.`
          );
          if (usarRespuestaPago) void aplicarComandoDatosPago();
        } else {
          setErrorMsg(
            `Este mensaje tiene datos bancarios escritos a mano (${numerosNoOficiales.join(", ")}). Los datos de pago se envían con la respuesta rápida ${ATAJO_RESPUESTA_DATOS_PAGO}: créela en Respuestas con las cuentas oficiales.`
          );
        }
        return;
      }
    }

    setEnviandoMensaje(true);
    const res = await enviarMensajeAsesorOmnicanalAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      contenido: cuerpoFinal,
      esNotaInterna: modoNotaInterna,
      respuestaRapidaId: respuestaSeleccionadaId,
      imagenUrl: imagenAdjuntaAsesorUrl,
      documentoUrl: documentoAdjuntoAsesor?.url ?? null,
      documentoNombre: documentoAdjuntoAsesor?.nombre ?? null,
      botonUrlTexto: botonUrlAdjunto?.texto ?? null,
      botonUrlDestino: botonUrlAdjunto?.url ?? null,
      botonUrlTitulo: botonUrlAdjunto?.titulo ?? null,
      responderAMensajeId: !modoNotaInterna ? mensajeResponderCita?.id ?? null : null,
    });
    setEnviandoMensaje(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    const avisoEnvio = res.avisoCanal || res.avisoWhatsApp;
    if (avisoEnvio) {
      setErrorMsg(`Aviso de envío (${nombreLegibleCanal(conversacionActiva.canal)}): ${avisoEnvio}`);
    }

    setTextoRespuesta("");
    setImagenAdjuntaAsesorUrl(null);
    setDocumentoAdjuntoAsesor(null);
    setMensajeResponderCita(null);
    const respuestaUsadaId = respuestaSeleccionadaId;
    setBotonUrlAdjunto(null);
    setQrDeunaSugeridoUrl(null);
    setRespuestaSeleccionadaId(null);
    if (respuestaUsadaId && !modoNotaInterna) {
      setTablero((prev) => ({
        ...prev,
        respuestasRapidas: prev.respuestasRapidas.map((r) =>
          r.id === respuestaUsadaId ? { ...r, usoConteo: (r.usoConteo ?? 0) + 1 } : r
        ),
      }));
    }
    setMensajesActivos((prev) => [...prev, res.mensaje]);
    if (conversacionActiva.claveHilo) {
      const buf = mensajesBufferLiveRef.current[conversacionActiva.claveHilo] ?? [];
      mensajesBufferLiveRef.current[conversacionActiva.claveHilo] = [...buf, res.mensaje];
    }

    // Emitir respuesta del asesor en tiempo real (<50ms) directo al widget web del visitante
    emitirBroadcastAsesor({
      eventoId: res.mensaje.id,
      claveHilo: conversacionActiva.claveHilo,
      conversacionId: conversacionActiva.id,
      estadoAtencion: res.estadoAtencion,
      asesoraAsignadaId: res.asesoraAsignadaId ?? conversacionActiva.asesoraAsignadaId,
      asesoraNombre: conversacionActiva.asesoraNombre ?? tablero.usuarioActualNombre,
      esNotaInterna: modoNotaInterna,
      mensaje: res.mensaje,
    });

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? {
              ...c,
              estadoAtencion: res.estadoAtencion,
              asesoraAsignadaId: res.asesoraAsignadaId ?? c.asesoraAsignadaId,
              asesoraNombre: c.asesoraNombre ?? tablero.usuarioActualNombre,
              ultimoMensajeTexto: modoNotaInterna ? c.ultimoMensajeTexto : res.mensaje.contenido,
              ultimoMensajeOrigen: modoNotaInterna ? c.ultimoMensajeOrigen : "ASESORA_HUMANA",
              ultimoHumanoNombre: modoNotaInterna
                ? c.ultimoHumanoNombre
                : res.mensaje.autorNombre || tablero.usuarioActualNombre,
              ultimoHumanoEn: modoNotaInterna ? c.ultimoHumanoEn : res.mensaje.creadoEn,
              ultimoMensajeEn: res.mensaje.creadoEn,
              mensajesHumanoConteo: res.mensajesHumanoConteo,
            }
          : c
      ),
    }));

    // Siempre que un humano responda manualmente, preguntar si desea reanudar el modo automático (IA)
    if (!modoNotaInterna && !conversacionActiva.iaBloqueadaPermanente) {
      setPreguntarReanudarIaConvId(conversacionActiva.id);
    }
  };

  const handleInsertarProductoCatalogoEnCompositor = (sel: SeleccionProductoCatalogoChat) => {
    setModoNotaInterna(false);
    setDocumentoAdjuntoAsesor(null);
    setImagenAdjuntaAsesorUrl(sel.imagenPrincipalUrl);
    setTextoRespuesta((prev) =>
      prev.trim() ? `${prev.trim()}\n\n${sel.textoMensaje}` : sel.textoMensaje
    );
    setModalCatalogoChatAbierto(false);
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const handleEnviarProductoCatalogoDirecto = async (sel: SeleccionProductoCatalogoChat) => {
    if (!conversacionActiva || enviandoMensaje) return;
    setEnviandoMensaje(true);
    const res = await enviarMensajeAsesorOmnicanalAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      contenido: sel.cuerpoConMarkdown,
      esNotaInterna: false,
      imagenUrl: sel.imagenPrincipalUrl,
    });
    setEnviandoMensaje(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const avisoEnvio = res.avisoCanal || res.avisoWhatsApp;
    if (avisoEnvio) {
      setErrorMsg(`Aviso de envío (${nombreLegibleCanal(conversacionActiva.canal)}): ${avisoEnvio}`);
    }

    setModalCatalogoChatAbierto(false);
    setMensajesActivos((prev) => [...prev, res.mensaje]);
    if (conversacionActiva.claveHilo) {
      const buf = mensajesBufferLiveRef.current[conversacionActiva.claveHilo] ?? [];
      mensajesBufferLiveRef.current[conversacionActiva.claveHilo] = [...buf, res.mensaje];
    }

    emitirBroadcastAsesor({
      eventoId: res.mensaje.id,
      claveHilo: conversacionActiva.claveHilo,
      conversacionId: conversacionActiva.id,
      estadoAtencion: res.estadoAtencion,
      asesoraAsignadaId: res.asesoraAsignadaId ?? conversacionActiva.asesoraAsignadaId,
      asesoraNombre: conversacionActiva.asesoraNombre ?? tablero.usuarioActualNombre,
      esNotaInterna: false,
      mensaje: res.mensaje,
    });

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? {
              ...c,
              estadoAtencion: res.estadoAtencion,
              asesoraAsignadaId: res.asesoraAsignadaId ?? c.asesoraAsignadaId,
              asesoraNombre: c.asesoraNombre ?? tablero.usuarioActualNombre,
              ultimoMensajeTexto: res.mensaje.contenido,
              ultimoMensajeOrigen: "ASESORA_HUMANA",
              ultimoHumanoNombre: res.mensaje.autorNombre || tablero.usuarioActualNombre,
              ultimoHumanoEn: res.mensaje.creadoEn,
              ultimoMensajeEn: res.mensaje.creadoEn,
              mensajesHumanoConteo: res.mensajesHumanoConteo,
            }
          : c
      ),
    }));
    setMensajeInfo(`🌸 Producto "${sel.nombreProducto}" enviado al cliente.`);
  };

  const handleInsertarLinkPagoEnCompositor = (
    textoMensaje: string,
    datosActualizados?: DatosVentaConversacion
  ) => {
    setModoNotaInterna(false);
    setQrDeunaSugeridoUrl(null);
    setTextoRespuesta(textoMensaje);
    if (conversacionActiva && datosActualizados) {
      setTablero((prev) => ({
        ...prev,
        conversaciones: prev.conversaciones.map((c) =>
          c.id === conversacionActiva.id ? { ...c, datosVenta: datosActualizados } : c
        ),
      }));
    }
    setTimeout(() => textareaCompositorRef.current?.focus(), 60);
  };

  const handleEnviarLinkPagoDesdeModal = async (
    textoMensaje: string,
    datosActualizados?: DatosVentaConversacion,
    imagenUrl?: string | null
  ) => {
    if (!conversacionActiva || enviandoMensaje) return;
    setEnviandoMensaje(true);
    setErrorMsg(null);
    const res = await enviarMensajeAsesorOmnicanalAction({
      negocio: negNorm,
      conversacionId: conversacionActiva.id,
      contenido: textoMensaje,
      esNotaInterna: false,
      ...(imagenUrl ? { imagenUrl } : {}),
    });
    setEnviandoMensaje(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const avisoEnvio = res.avisoCanal || res.avisoWhatsApp;
    if (avisoEnvio) {
      setErrorMsg(`Aviso de envío (${nombreLegibleCanal(conversacionActiva.canal)}): ${avisoEnvio}`);
    }

    setQrDeunaSugeridoUrl(null);
    setMensajesActivos((prev) => [...prev, res.mensaje]);
    if (conversacionActiva.claveHilo) {
      const buf = mensajesBufferLiveRef.current[conversacionActiva.claveHilo] ?? [];
      mensajesBufferLiveRef.current[conversacionActiva.claveHilo] = [...buf, res.mensaje];
    }

    emitirBroadcastAsesor({
      eventoId: res.mensaje.id,
      claveHilo: conversacionActiva.claveHilo,
      conversacionId: conversacionActiva.id,
      estadoAtencion: res.estadoAtencion,
      asesoraAsignadaId: res.asesoraAsignadaId ?? conversacionActiva.asesoraAsignadaId,
      asesoraNombre: conversacionActiva.asesoraNombre ?? tablero.usuarioActualNombre,
      esNotaInterna: false,
      mensaje: res.mensaje,
    });

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? {
              ...c,
              estadoAtencion: res.estadoAtencion,
              asesoraAsignadaId: res.asesoraAsignadaId ?? c.asesoraAsignadaId,
              asesoraNombre: c.asesoraNombre ?? tablero.usuarioActualNombre,
              ultimoMensajeTexto: res.mensaje.contenido,
              ultimoMensajeOrigen: "ASESORA_HUMANA",
              ultimoHumanoNombre: res.mensaje.autorNombre || tablero.usuarioActualNombre,
              ultimoHumanoEn: res.mensaje.creadoEn,
              ultimoMensajeEn: res.mensaje.creadoEn,
              mensajesHumanoConteo: res.mensajesHumanoConteo,
              datosVenta: datosActualizados ?? c.datosVenta,
            }
          : c
      ),
    }));
    setMensajeInfo("💳 Link de pago generado y enviado al cliente.");
  };

  const handleProcesarNotaVozPanel = async (
    mensajeAudio: MensajeOmnicanal,
    audioUrl: string,
    mimeType?: string,
    responderConAria = false
  ) => {
    if (!conversacionActiva || procesandoAudioMsgId) return;
    setProcesandoAudioMsgId(mensajeAudio.id);
    setErrorMsg(null);
    try {
      const baseTienda =
        typeof window !== "undefined" && window.location?.origin
          ? window.location.origin
          : undefined;
      const res = await transcribirYResponderNotaVozOmnicanalAction({
        negocio: negNorm,
        conversacionId: conversacionActiva.id,
        mensajeAudioId: mensajeAudio.id,
        audioUrl,
        mimeType: mimeType ?? null,
        remitenteNombre: conversacionActiva.remitenteNombre,
        remitenteTelefono: conversacionActiva.remitenteTelefono ?? null,
        claveHilo: conversacionActiva.claveHilo,
        responderConAria,
        origenTiendaUrl: baseTienda,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setMensajesActivos((prev) => {
        const idsExistentes = new Set(prev.map((m) => m.id));
        const actualizados = prev.map((m) =>
          m.id === mensajeAudio.id
            ? {
                ...m,
                detalle: {
                  ...(m.detalle ?? {}),
                  transcripcion: res.transcripcion,
                  nota_transcripcion_id: res.notaInterna.id,
                },
              }
            : m
        );
        if (!idsExistentes.has(res.notaInterna.id)) {
          actualizados.push(res.notaInterna);
        }
        if (res.mensajeAria && !idsExistentes.has(res.mensajeAria.id)) {
          actualizados.push(res.mensajeAria);
        }
        return actualizados;
      });

      if (res.mensajeAria) {
        setMensajeInfo("🎙️ Nota de voz transcrita en Nota Interna y respondida con ARIA.");
        void recargarTablero(true);
      } else {
        setMensajeInfo("🎙️ Nota de voz transcrita y guardada como Nota Interna.");
      }
    } finally {
      setProcesandoAudioMsgId(null);
    }
  };

  const handleSincronizarFotosGoogle = async () => {
    setSincronizandoFotosGoogle(true);
    setErrorMsg(null);
    const res = await sincronizarFotosGoogleContactsAction({ negocio: negNorm });
    setSincronizandoFotosGoogle(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    await recargarTablero(true);
    setMensajeInfo(
      `📷 Fotos Google sincronizadas (${res.cuentasProcesadas} cuenta${res.cuentasProcesadas === 1 ? "" : "s"}): ${res.fotosDetectadas} foto(s) encontradas · ${res.chatsActualizados} chat(s) en vivo actualizados.`
    );
  };

  const handleCambiarPrivacidadChat = async (
    accion: "MARCAR_PERSONAL" | "PASAR_A_VENTAS" | "ACTIVAR_IA_CLIENTE",
    politicaPersonal: "SOLO_TITULAR" | "OCULTO_ADMIN" | "IGNORAR_TOTAL" = "SOLO_TITULAR",
    convObjetivo?: ConversacionOmnicanal
  ) => {
    const objetivo = convObjetivo ?? conversacionActiva;
    if (!objetivo || objetivo.id.startsWith("rt-") || objetivo.canal !== "whatsapp") return;
    setActualizandoPrivacidad(true);
    setMenuCabeceraAbierto(null);
    setErrorMsg(null);
    const res = await marcarChatPrivacidadOmnicanalAction({
      negocio: negNorm,
      conversacionId: objetivo.id,
      claveHilo: objetivo.claveHilo,
      accion,
      politicaPersonal,
    });
    setActualizandoPrivacidad(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    if (accion === "MARCAR_PERSONAL") {
      if (res.ocultoConsola) {
        setTablero((prev) => ({
          ...prev,
          conversaciones: prev.conversaciones.filter((c) => c.id !== objetivo.id),
        }));
        if (conversacionActiva?.id === objetivo.id) {
          setConversacionActivaId(null);
          setMensajesActivos([]);
        }
        setMensajeInfo(
          "📵 Contacto en Ignorar Total: oculto para todos en la web; futuros mensajes solo quedarán en tu celular."
        );
      } else {
        setTablero((prev) => ({
          ...prev,
          conversaciones: prev.conversaciones.map((c) =>
            c.id === objetivo.id
              ? {
                  ...c,
                  visibilidad: res.visibilidad,
                  titularPrivadoId: res.titularPrivadoId ?? prev.usuarioActualId ?? c.titularPrivadoId,
                  iaBloqueadaPermanente: true,
                  estadoAtencion: "EN_ATENCION_ASESORA",
                  asesoraAsignadaId: null,
                  asesoraNombre: null,
                  contactoClasificacion: "PERSONAL",
                }
              : c
          ),
        }));
        setMensajeInfo(
          res.visibilidad === "SOLO_TITULAR"
            ? "🔒 Chat convertido a Personal (Solo yo): dejó de ser visible para todos los demás usuarios y se bloqueó ARIA."
            : "🛡️ Chat marcado como Personal (Solo Administradores): oculto para Ventas y con IA bloqueada."
        );
      }
      return;
    }

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === objetivo.id
          ? {
              ...c,
              visibilidad: "EQUIPO_VENTAS",
              titularPrivadoId: null,
              iaBloqueadaPermanente: false,
              contactoClasificacion: "CLIENTE",
              estadoAtencion: res.estadoAtencion || c.estadoAtencion,
            }
          : c
      ),
    }));
    setMensajeInfo(
      accion === "ACTIVAR_IA_CLIENTE"
        ? "⚡ Contacto clasificado como Cliente con IA Automática activada."
        : "💼 Chat liberado como Cliente para el equipo de Ventas."
    );
  };

  const handleCambiarEstado = async (nuevoEstado: EstadoAtencionOmnicanal) => {
    if (!conversacionActiva) return;
    const convId = conversacionActiva.id;
    const estadoPrevio = conversacionActiva.estadoAtencion;
    const cierrePrevio = conversacionActiva.cierre;

    setMenuCabeceraAbierto(null);

    // Al reanudar IA tras una pausa humana o escalamiento, re-leer el chat completo,
    // generar resumen ejecutivo y pedir confirmación al vendedor antes de reactivar.
    if (
      nuevoEstado === "BOT_ACTIVO" &&
      (estadoPrevio === "EN_ATENCION_ASESORA" || estadoPrevio === "ESCALADO_HUMANO") &&
      !convId.startsWith("rt-")
    ) {
      const tipoVentaInicialModal = clasificarTipoVentaOmnicanal({
        datosVenta: conversacionActiva.datosVenta ?? null,
        mensajes: mensajesActivos,
      });
      const frasesInicialesModal = obtenerFrasesRetomarConversacionIa(tipoVentaInicialModal);
      setModalReanudarIa({
        conversacionId: convId,
        remitenteNombre: conversacionActiva.remitenteNombre || "Cliente",
        cargando: true,
        confirmando: false,
        error: null,
        resumen: null,
        modoAccion: "SILENCIOSO",
        mensajeRetomar: frasesInicialesModal[0]!.mensaje,
        tipoVenta: tipoVentaInicialModal,
        forzarPendientes: false,
      });
      const resPrep = await prepararReanudacionIaOmnicanalAction({
        negocio: negNorm,
        conversacionId: convId,
        remitenteNombre: conversacionActiva.remitenteNombre,
        canal: conversacionActiva.canal,
        datosVenta: conversacionActiva.datosVenta ?? null,
      });
      if (!resPrep.ok) {
        setModalReanudarIa((prev) =>
          prev && prev.conversacionId === convId
            ? { ...prev, cargando: false, error: resPrep.error }
            : prev
        );
        return;
      }
      setModalReanudarIa((prev) => {
        if (!prev || prev.conversacionId !== convId) return prev;
        const hayPendientes =
          resPrep.resumen.hayMensajePendienteCliente ||
          (resPrep.resumen.mensajesClienteSinRespuestaIa?.length ?? 0) > 0;
        // Sin nada pendiente del cliente: proponer pedir el primer dato que falta (ej. el arreglo).
        const preguntaFaltante = hayPendientes
          ? null
          : construirPreguntaDatoFaltanteChat(resPrep.resumen.faltantesCierre[0], prev.tipoVenta);
        return prev
          ? {
              ...prev,
              cargando: false,
              resumen: resPrep.resumen,
              modoAccion: hayPendientes
                ? "RESPONDER_IA"
                : preguntaFaltante
                  ? "MENSAJE_RETOMAR"
                  : "SILENCIOSO",
              mensajeRetomar: preguntaFaltante?.mensaje ?? prev.mensajeRetomar,
              // Por defecto: que Carolina atienda lo que el cliente escribió y nadie respondió.
              forzarPendientes: (resPrep.resumen.mensajesClienteSinRespuestaIa?.length ?? 0) > 0,
            }
          : prev;
      });
      return;
    }

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === convId
          ? {
              ...c,
              estadoAtencion: nuevoEstado,
              cierre: nuevoEstado === "CERRADO" ? c.cierre : null,
            }
          : c
      ),
    }));

    if (nuevoEstado === "EN_ATENCION_ASESORA" && estadoPrevio === "CERRADO") {
      setMensajeInfo("↺ Conversación reabierta.");
    } else if (nuevoEstado === "EN_ATENCION_ASESORA") {
      setMensajeInfo("⏸ IA pausada · Atención humana activa.");
    } else if (nuevoEstado === "BOT_ACTIVO") {
      setMensajeInfo("▶ IA ARIA reactivada en este chat.");
    }

    if (!convId.startsWith("rt-")) {
      const res = await actualizarConversacionOmnicanalAction({
        negocio: negNorm,
        conversacionId: convId,
        nuevoEstado,
      });
      if (!res.ok) {
        setTablero((prev) => ({
          ...prev,
          conversaciones: prev.conversaciones.map((c) =>
            c.id === convId ? { ...c, estadoAtencion: estadoPrevio, cierre: cierrePrevio } : c
          ),
        }));
        setErrorMsg(res.error);
        return;
      }
    }

    emitirBroadcastAsesor({
      eventoId: `est-${Date.now()}`,
      claveHilo: conversacionActiva.claveHilo,
      conversacionId: convId,
      estadoAtencion: nuevoEstado,
      asesoraAsignadaId: conversacionActiva.asesoraAsignadaId ?? tablero.usuarioActualId,
      asesoraNombre: conversacionActiva.asesoraNombre ?? tablero.usuarioActualNombre,
    });

    if (!convId.startsWith("rt-")) {
      void recargarTablero(true);
      void cargarMensajesConversacion(convId, true);
    }
  };

  const handleConfirmarReanudarIa = async () => {
    if (
      confirmandoReanudarRef.current ||
      !modalReanudarIa ||
      modalReanudarIa.confirmando ||
      !modalReanudarIa.resumen ||
      !conversacionActiva
    ) {
      return;
    }
    const convId = modalReanudarIa.conversacionId;
    const resumenActual = modalReanudarIa.resumen;
    const modoSeleccionado = modalReanudarIa.modoAccion;
    const fraseRetomar = modalReanudarIa.mensajeRetomar.trim();
    if (modoSeleccionado === "MENSAJE_RETOMAR" && !fraseRetomar) {
      setModalReanudarIa((prev) =>
        prev ? { ...prev, error: "Escribe o elige una frase para reiniciar la conversación." } : prev
      );
      return;
    }
    confirmandoReanudarRef.current = true;
    // Capturar datos del chat antes de cerrar el modal: el asesor puede cambiar de chat
    // mientras ARIA trabaja en segundo plano.
    const claveHiloRean = conversacionActiva.claveHilo;
    const asesoraIdRean = conversacionActiva.asesoraAsignadaId ?? tablero.usuarioActualId;
    const asesoraNombreRean = conversacionActiva.asesoraNombre ?? tablero.usuarioActualNombre;
    const canalRean = conversacionActiva.canal;
    const datosVentaRean = conversacionActiva.datosVenta ?? null;
    const ultimoBotMsg = [...mensajesActivos]
      .reverse()
      .find((m) => m.origen === "BOT_ARIA" || m.origen === "ASESORA_HUMANA");
    // Cerrar la pantalla de inmediato y mostrar el progreso dentro del chat.
    setModalReanudarIa(null);
    setRelojReanudacionMs(Date.now());
    setReanudacionesEnCurso((prev) => ({
      ...prev,
      [convId]: { inicioMs: Date.now(), modo: modoSeleccionado },
    }));
    try {
      const res = await confirmarReanudacionIaOmnicanalAction({
        negocio: negNorm,
        conversacionId: convId,
        contextoParaAria: resumenActual.contextoParaAria,
        resumenEjecutivo: resumenActual.resumenEjecutivo,
        modoAccion: modoSeleccionado,
        responderPendiente: modoSeleccionado === "RESPONDER_IA",
        forzarRespuestaPendiente:
          modoSeleccionado === "RESPONDER_IA" &&
          modalReanudarIa.forzarPendientes &&
          (resumenActual.mensajesClienteSinRespuestaIa?.length ?? 0) > 0,
        mensajeRetomar: modoSeleccionado === "MENSAJE_RETOMAR" ? fraseRetomar : null,
        ultimoMensajeCliente: resumenActual.ultimoMensajeCliente,
        ultimoMensajeBotEn: ultimoBotMsg?.creadoEn ?? null,
        canal: canalRean,
        datosVenta: datosVentaRean,
      });
      if (!res.ok) {
        setErrorMsg(`No se pudo reactivar la IA: ${res.error}`);
        return;
      }
      setTablero((prev) => ({
        ...prev,
        conversaciones: prev.conversaciones.map((c) =>
          c.id === convId ? { ...c, estadoAtencion: "BOT_ACTIVO", cierre: null } : c
        ),
      }));
      emitirBroadcastAsesor({
        eventoId: `est-ia-${Date.now()}`,
        claveHilo: claveHiloRean,
        conversacionId: convId,
        estadoAtencion: "BOT_ACTIVO",
        asesoraAsignadaId: asesoraIdRean,
        asesoraNombre: asesoraNombreRean,
      });
      if (res.iaNoRespondio) {
        setErrorMsg(
          `IA reactivada, pero Carolina no respondió el mensaje pendiente${
            res.errorAria ? ` (${res.errorAria})` : ""
          }. Responde manualmente o vuelve a intentarlo en un momento.`
        );
      }
      setMensajeInfo(
        res.envioMensajeDirecto
          ? "▶ Frase enviada para retomar el chat y IA ARIA activa."
          : res.respondioPendiente
            ? "▶ IA ARIA reanudada con resumen y respondió lo pendiente."
            : res.yaRespondido
              ? "▶ IA ARIA reanudada (el mensaje pendiente ya había sido respondido)."
              : "▶ IA ARIA reanudada con contexto actualizado del chat."
      );
      void recargarTablero(true);
      void cargarMensajesConversacion(convId, true);
    } catch (e) {
      setErrorMsg(`No se pudo reactivar la IA: ${String((e as Error)?.message ?? e)}`);
    } finally {
      confirmandoReanudarRef.current = false;
      setReanudacionesEnCurso((prev) => {
        const { [convId]: _fin, ...resto } = prev;
        return resto;
      });
    }
  };

  const CAMPOS_RESUMEN_FINAL_CHAT: Array<{
    clave: keyof DatosVentaConversacion;
    etiqueta: string;
    esMoneda?: boolean;
  }> = [
    { clave: "clasificacionPedido", etiqueta: "Tipo de pedido" },
    { clave: "producto", etiqueta: "Producto / Arreglo" },
    { clave: "preferenciasDetalle", etiqueta: "Colores / Detalles" },
    { clave: "precioProducto", etiqueta: "Precio producto", esMoneda: true },
    { clave: "extras", etiqueta: "Extras / Complementos" },
    { clave: "precioExtras", etiqueta: "Precio extras", esMoneda: true },
    { clave: "costoEnvio", etiqueta: "Costo envío", esMoneda: true },
    { clave: "estadoCobro", etiqueta: "Estado pago" },
    { clave: "fechaEntrega", etiqueta: "Fecha entrega" },
    { clave: "franjaHora", etiqueta: "Horario / Rango" },
    { clave: "horaExacta", etiqueta: "Rango personalizado" },
    { clave: "sector", etiqueta: "Sector" },
    { clave: "direccionReferencia", etiqueta: "Dirección / Referencia" },
    { clave: "ubicacionUrl", etiqueta: "Enlace Maps" },
    { clave: "salaServicio", etiqueta: "Sala / Funeraria" },
    { clave: "quienRecibe", etiqueta: "Quién recibe" },
    { clave: "nombreCliente", etiqueta: "Comprador" },
    { clave: "dedicatoriaTarjeta", etiqueta: "Dedicatoria" },
    { clave: "firmaTarjeta", etiqueta: "Firma tarjeta" },
  ];

  const formatearValorCampoResumen = (
    clave: keyof DatosVentaConversacion,
    valor: unknown,
    esMoneda?: boolean
  ): string => {
    if (valor === null || valor === undefined || valor === "") return "";
    if (esMoneda && typeof valor === "number" && Number.isFinite(valor)) {
      return `$${valor.toFixed(2)}`;
    }
    if (clave === "clasificacionPedido") {
      if (valor === "CONDOLENCIAS") return "Condolencias";
      if (valor === "EVENTOS") return "Eventos";
      if (valor === "EXEQUIALES") return "Exequiales";
      return "Pedido / Ocasiones";
    }
    if (clave === "estadoCobro") {
      if (valor === "PAGADO") return "Pagado";
      if (valor === "PAGO_SOLICITADO") return "Pago solicitado";
      return "Cotizando";
    }
    return String(valor);
  };

  const handleAbrirResumenAgente = async () => {
    if (!conversacionActiva) return;
    const convId = conversacionActiva.id;
    const datosActuales = conversacionActiva.datosVenta ?? {};
    setModalResumenAgente({
      conversacionId: convId,
      remitenteNombre: conversacionActiva.remitenteNombre || "Cliente",
      cargando: true,
      aplicando: false,
      error: null,
      analisis: null,
      camposSeleccionados: {},
      copiado: false,
    });
    const res = await analizarResumenFinalChatIaAction({
      negocio: negNorm,
      conversacionId: convId,
      remitenteNombre: conversacionActiva.remitenteNombre,
      datosVentaActuales: datosActuales,
      mensajesLocales: convId.startsWith("rt-")
        ? mensajesActivos.map((m) => ({
            origen: m.origen,
            autorNombre: m.autorNombre ?? null,
            contenido: m.contenido,
            creadoEn: m.creadoEn,
          }))
        : undefined,
    });
    if (!res.ok) {
      setModalResumenAgente((prev) =>
        prev && prev.conversacionId === convId
          ? { ...prev, cargando: false, error: res.error }
          : prev
      );
      return;
    }
    const seleccionInicial: Record<string, boolean> = {};
    for (const def of CAMPOS_RESUMEN_FINAL_CHAT) {
      const valNuevo = res.analisis.valoresFinales[def.clave];
      if (valNuevo === undefined || valNuevo === null || valNuevo === "") continue;
      const valActual = datosActuales[def.clave];
      const strNuevo = String(valNuevo).trim().toLowerCase();
      const strActual =
        valActual === undefined || valActual === null ? "" : String(valActual).trim().toLowerCase();
      seleccionInicial[def.clave] = strNuevo !== strActual;
    }
    setModalResumenAgente((prev) =>
      prev && prev.conversacionId === convId
        ? {
            ...prev,
            cargando: false,
            analisis: res.analisis,
            camposSeleccionados: seleccionInicial,
          }
        : prev
    );
  };

  const handleAplicarResumenAlPedido = async () => {
    if (!modalResumenAgente?.analisis || !conversacionActiva) return;
    if (conversacionActiva.id !== modalResumenAgente.conversacionId) return;
    const seleccion = modalResumenAgente.camposSeleccionados;
    const valores = modalResumenAgente.analisis.valoresFinales;
    const clavesAplicar = CAMPOS_RESUMEN_FINAL_CHAT.filter(
      (c) =>
        seleccion[c.clave] &&
        valores[c.clave] !== undefined &&
        valores[c.clave] !== null &&
        valores[c.clave] !== ""
    );
    if (clavesAplicar.length === 0) return;

    const prevDatos = conversacionActiva.datosVenta ?? {};
    const nuevosDatos: DatosVentaConversacion = { ...prevDatos };
    for (const def of clavesAplicar) {
      (nuevosDatos as Record<string, unknown>)[def.clave] = valores[def.clave];
    }

    setModalResumenAgente((prev) => (prev ? { ...prev, aplicando: true, error: null } : prev));
    try {
      if (conversacionActiva.id.startsWith("rt-")) {
        setTablero((prev) => ({
          ...prev,
          conversaciones: prev.conversaciones.map((c) =>
            c.id === conversacionActiva.id ? { ...c, datosVenta: nuevosDatos } : c
          ),
        }));
        setMensajeInfo(`Valores finales aplicados al pedido (${clavesAplicar.length} campos).`);
        setModalResumenAgente(null);
        return;
      }

      const res = await guardarDatosVentaOmnicanalAction({
        negocio: negNorm,
        conversacionId: conversacionActiva.id,
        datosVenta: nuevosDatos,
        datosAnteriores: prevDatos,
        origenCambio: "resumen IA del chat",
      });
      if (!res.ok) {
        setModalResumenAgente((prev) =>
          prev ? { ...prev, aplicando: false, error: res.error } : prev
        );
        return;
      }
      setTablero((prev) => ({
        ...prev,
        conversaciones: prev.conversaciones.map((c) =>
          c.id === conversacionActiva.id ? { ...c, datosVenta: res.datosVenta } : c
        ),
      }));
      setMensajeInfo(
        `Valores finales aplicados al pedido (${clavesAplicar.length} ${
          clavesAplicar.length === 1 ? "campo" : "campos"
        }).`
      );
      setModalResumenAgente(null);
    } catch (err) {
      setModalResumenAgente((prev) =>
        prev
          ? {
              ...prev,
              aplicando: false,
              error: err instanceof Error ? err.message : "No se pudieron aplicar los datos.",
            }
          : prev
      );
    }
  };

  const handleCopiarResumenAgente = async () => {
    if (!modalResumenAgente?.analisis) return;
    const { analisis, remitenteNombre } = modalResumenAgente;
    const lineas: string[] = [
      `RESUMEN DEL CHAT — ${remitenteNombre}`,
      analisis.resumenEjecutivo,
    ];
    const filasValores: string[] = [];
    for (const def of CAMPOS_RESUMEN_FINAL_CHAT) {
      const val = analisis.valoresFinales[def.clave];
      const txt = formatearValorCampoResumen(def.clave, val, def.esMoneda);
      if (txt) filasValores.push(`• ${def.etiqueta}: ${txt}`);
    }
    if (
      typeof analisis.valoresFinales.totalFinalUsd === "number" &&
      analisis.valoresFinales.totalFinalUsd > 0
    ) {
      filasValores.push(`• Total final: $${analisis.valoresFinales.totalFinalUsd.toFixed(2)}`);
    }
    if (filasValores.length > 0) {
      lineas.push("", "VALORES FINALES:", ...filasValores);
    }
    if (analisis.cambiosOContradicciones.length > 0) {
      lineas.push(
        "",
        "CAMBIOS ACLARADOS:",
        ...analisis.cambiosOContradicciones.map((c) => `• ${c}`)
      );
    }
    if (analisis.pendientesConfirmar.length > 0) {
      lineas.push("", `PENDIENTE: ${analisis.pendientesConfirmar.join(", ")}`);
    }
    try {
      await navigator.clipboard.writeText(lineas.join("\n"));
      setModalResumenAgente((prev) => (prev ? { ...prev, copiado: true } : prev));
      setTimeout(() => {
        setModalResumenAgente((prev) => (prev ? { ...prev, copiado: false } : prev));
      }, 2200);
    } catch {
      setErrorMsg("No se pudo copiar el resumen al portapapeles.");
    }
  };

  const handleAsignarVendedor = async (valor: string) => {
    if (!conversacionActiva) return;
    const convId = conversacionActiva.id;
    const previoId = conversacionActiva.asesoraAsignadaId ?? null;
    const previoNombre = conversacionActiva.asesoraNombre ?? null;
    const miembroNuevo = valor
      ? tablero.equipo.find((m) => m.usuarioId === valor)
      : null;

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === convId
          ? {
              ...c,
              asesoraAsignadaId: valor || null,
              asesoraNombre: miembroNuevo ? miembroNuevo.nombre : null,
            }
          : c
      ),
    }));

    const res = await actualizarConversacionOmnicanalAction({
      negocio: negNorm,
      conversacionId: convId,
      asesoraId: valor ? valor : null,
      desasignar: !valor,
    });
    if (!res.ok) {
      setTablero((prev) => ({
        ...prev,
        conversaciones: prev.conversaciones.map((c) =>
          c.id === convId
            ? { ...c, asesoraAsignadaId: previoId, asesoraNombre: previoNombre }
            : c
        ),
      }));
      setErrorMsg(res.error);
      return;
    }
    void recargarTablero(true);
  };

  const handleProgramarRecordatorioEnIso = async (
    isoObjetivo: string,
    notaTexto: string
  ) => {
    if (!conversacionActiva) return;
    if (!conversacionActiva.id.startsWith("rt-")) {
      const res = await actualizarConversacionOmnicanalAction({
        negocio: negNorm,
        conversacionId: conversacionActiva.id,
        recordatorioEn: isoObjetivo,
        recordatorioNota: notaTexto.trim() || "Seguimiento comercial",
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
    }

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? {
              ...c,
              recordatorioEn: isoObjetivo,
              recordatorioNota: notaTexto.trim() || "Seguimiento comercial",
            }
          : c
      ),
    }));
    setMenuCabeceraAbierto(null);
    setMostrarSelectorFechaCustom(false);
    setRecordatorioFecha("");
    setRecordatorioNota("");
    setMensajeInfo(
      `⏰ Recordatorio programado para ${new Date(isoObjetivo).toLocaleString("es-EC", {
        dateStyle: "short",
        timeStyle: "short",
      })}.`
    );
    void recargarTablero(true);
  };

  const handleGuardarRecordatorio = async () => {
    if (!conversacionActiva || !recordatorioFecha) return;
    await handleProgramarRecordatorioEnIso(
      new Date(recordatorioFecha).toISOString(),
      recordatorioNota
    );
  };

  const handleProgramarRecordatorioRapido = async (clave: ClaveRecordatorioRapido) => {
    const iso = calcularFechaRecordatorioRapido(clave);
    await handleProgramarRecordatorioEnIso(iso, recordatorioNota || "Seguimiento comercial");
  };

  const handleLimpiarRecordatorio = async () => {
    if (!conversacionActiva) return;
    if (!conversacionActiva.id.startsWith("rt-")) {
      const res = await actualizarConversacionOmnicanalAction({
        negocio: negNorm,
        conversacionId: conversacionActiva.id,
        limpiarRecordatorio: true,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
    }
    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? { ...c, recordatorioEn: null, recordatorioNota: null }
          : c
      ),
    }));
    setMenuCabeceraAbierto(null);
    setMensajeInfo("⏰ Recordatorio eliminado.");
    void recargarTablero(true);
  };

  const handleCerrarConversacionConMotivo = async (
    motivoCodigo: CodigoMotivoCierreOmnicanal
  ) => {
    if (!conversacionActiva) return;
    const defMotivo = MOTIVOS_CIERRE_OMNICANAL.find((m) => m.codigo === motivoCodigo);
    const notaLimpia = notaCierreInput.trim() || null;

    if (!conversacionActiva.id.startsWith("rt-")) {
      const res = await actualizarConversacionOmnicanalAction({
        negocio: negNorm,
        conversacionId: conversacionActiva.id,
        nuevoEstado: "CERRADO",
        motivoCierre: motivoCodigo,
        notaCierre: notaLimpia,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
    }

    const etiquetaCierre = defMotivo
      ? `${defMotivo.icono} ${defMotivo.etiqueta}`
      : "Cerrado";

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === conversacionActiva.id
          ? {
              ...c,
              estadoAtencion: "CERRADO",
              noLeidosAsesora: 0,
              recordatorioEn: null,
              recordatorioNota: null,
              cierre: {
                motivoCodigo,
                motivoEtiqueta: etiquetaCierre,
                nota: notaLimpia,
                cerradoEn: new Date().toISOString(),
                cerradoPor: tablero.usuarioActualNombre,
              },
            }
          : c
      ),
    }));

    emitirBroadcastAsesor({
      eventoId: `cierre-${Date.now()}`,
      claveHilo: conversacionActiva.claveHilo,
      conversacionId: conversacionActiva.id,
      estadoAtencion: "CERRADO",
      asesoraAsignadaId: conversacionActiva.asesoraAsignadaId ?? tablero.usuarioActualId,
      asesoraNombre: conversacionActiva.asesoraNombre ?? tablero.usuarioActualNombre,
    });

    setMenuCabeceraAbierto(null);
    setNotaCierreInput("");
    salioIntencionalmenteChatRef.current = true;
    setConversacionActivaId(null);
    setVistaMovilInbox("lista");
    setMensajeInfo(`✅ Conversación cerrada (${etiquetaCierre}).`);

    if (!conversacionActiva.id.startsWith("rt-")) {
      void recargarTablero(true);
    }
  };

  const handleAbrirConversacionDesdeEquipo = useCallback(
    (reenvio: ContextoReenvioChatEquipo) => {
      const encontrada = resolverConversacionPorContextoReenvio(
        tablero.conversaciones,
        reenvio
      );
      setPestana("inbox");
      setEstadoAperturaFiltro("todos");
      setFiltroIzquierdo("todos");
      setCanalFiltro("todos");
      setSoloNoLeidos(false);
      setEtiquetaFiltroId(null);
    setFiltroPagoRapido(null);
      setVendedorFiltroId(null);

      if (encontrada) {
        setConversacionActivaId(encontrada.id);
        setVistaMovilInbox("chat");
        setMensajeResaltadoId(reenvio.mensajeId ?? null);
        setCitaResaltadaTexto(reenvio.textoOriginal ?? null);
      } else if (reenvio.clienteTelefono || reenvio.clienteNombre) {
        setBusquedaInbox(reenvio.clienteTelefono || reenvio.clienteNombre);
        setMensajeInfo(
          `Buscando conversación de ${reenvio.clienteNombre}${reenvio.clienteTelefono ? ` (${reenvio.clienteTelefono})` : ""}…`
        );
      }
    },
    [tablero.conversaciones]
  );

  const handleAlternarEtiqueta = async (etiquetaId: string) => {
    if (!conversacionActiva) return;
    const convId = conversacionActiva.id;
    const clienteId = conversacionActiva.clienteId;

    // Actualización optimista inmediata para respuesta táctil instantánea en móvil
    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) => {
        if (c.id !== convId) return c;
        const tiene = c.etiquetasIds.includes(etiquetaId);
        return {
          ...c,
          etiquetasIds: tiene
            ? c.etiquetasIds.filter((id) => id !== etiquetaId)
            : [...c.etiquetasIds, etiquetaId],
        };
      }),
    }));

    const res = await alternarEtiquetaOmnicanalAction({
      negocio: negNorm,
      etiquetaId,
      conversacionId: convId,
      clienteId,
    });
    if (!res.ok) {
      // Revertir si falló
      setTablero((prev) => ({
        ...prev,
        conversaciones: prev.conversaciones.map((c) => {
          if (c.id !== convId) return c;
          const tiene = c.etiquetasIds.includes(etiquetaId);
          return {
            ...c,
            etiquetasIds: tiene
              ? c.etiquetasIds.filter((id) => id !== etiquetaId)
              : [...c.etiquetasIds, etiquetaId],
          };
        }),
      }));
      setErrorMsg(res.error);
    }
  };

  const handleMarcarComoNoLeido = async () => {
    if (!conversacionActiva) return;
    const convId = conversacionActiva.id;
    const nombreCliente = conversacionActiva.remitenteNombre;

    setMenuCabeceraAbierto(null);
    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.map((c) =>
        c.id === convId ? { ...c, noLeidosAsesora: Math.max(1, c.noLeidosAsesora || 0) } : c
      ),
    }));
    setMensajeInfo(`📌 Chat con ${nombreCliente} marcado como no leído.`);
    if (modoLayoutInbox === "movil") {
      setVistaMovilInbox("lista");
    }

    if (!convId.startsWith("rt-")) {
      const res = await actualizarConversacionOmnicanalAction({
        negocio: negNorm,
        conversacionId: convId,
        marcarNoLeido: true,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
      }
    }
  };

  // ---- Ventana de mensajes: en chats largos se dibujan los últimos y el resto al pedirlo ----
  useEffect(() => {
    setLimiteMensajesVisibles(MENSAJES_VENTANA_INICIAL);
    setDiaActivoScroll(null);
    setDiaPendienteSalto(null);
    setDiaResaltado(null);
  }, [conversacionActivaId]);
  // Si hay que ir a un mensaje anterior (cita, búsqueda, chat grupal), se amplía la ventana.
  useEffect(() => {
    const objetivo = mensajeResaltadoId || origenSaltoMensajeId;
    if (!objetivo) return;
    const idx = mensajesActivos.findIndex((m) => m.id === objetivo);
    const inicioVentana = Math.max(0, mensajesActivos.length - limiteMensajesVisibles);
    if (idx >= 0 && idx < inicioVentana) {
      setLimiteMensajesVisibles(mensajesActivos.length - idx + 10);
    }
  }, [mensajeResaltadoId, origenSaltoMensajeId, mensajesActivos, limiteMensajesVisibles]);
  const mensajesEnVentana = useMemo(
    () =>
      mensajesActivos.length > limiteMensajesVisibles
        ? mensajesActivos.slice(mensajesActivos.length - limiteMensajesVisibles)
        : mensajesActivos,
    [mensajesActivos, limiteMensajesVisibles]
  );
  const mensajesOcultosVentana = mensajesActivos.length - mensajesEnVentana.length;
  const mostrarMensajesAnteriores = () => {
    const contenedor = scrollMensajesRef.current;
    const distanciaAlFinal = contenedor ? contenedor.scrollHeight - contenedor.scrollTop : 0;
    setLimiteMensajesVisibles((n) => n + 100);
    // Mantener a la vista el mismo mensaje después de agregar los anteriores arriba
    requestAnimationFrame(() => {
      const c = scrollMensajesRef.current;
      if (c) c.scrollTop = c.scrollHeight - distanciaAlFinal;
    });
  };

  // ---- Agrupación por día (Ecuador) con 3 tonos sobrios (Hoy / Ayer / Anteayer y ciclo) ----
  const PALETA_DIAS_CHAT = useMemo(
    () => [
      {
        fondo: "#F3F8F5",
        borde: "#CDE3D6",
        acento: "#2E6F56",
        pillBg: "#E6F2EC",
        pillTexto: "#1F513F",
        pillBorde: "#B7DAC7",
      },
      {
        fondo: "#FBF7EE",
        borde: "#EADAC0",
        acento: "#B47B2B",
        pillBg: "#FEF3C7",
        pillTexto: "#92400E",
        pillBorde: "#F6D58E",
      },
      {
        fondo: "#F2F5FA",
        borde: "#CFDCEE",
        acento: "#4B6B9B",
        pillBg: "#E4ECFA",
        pillTexto: "#2B4670",
        pillBorde: "#BDD0EE",
      },
    ],
    []
  );

  const obtenerYmdEcuadorDeIso = useCallback((iso?: string | null): string => {
    if (!iso) return "sin-fecha";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "sin-fecha";
    try {
      return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(d);
    } catch {
      return d.toISOString().slice(0, 10);
    }
  }, []);

  const diasEnChat = useMemo(() => {
    const ahora = new Date();
    const ymdOffset = (diasAtras: number) => {
      const d = new Date(ahora.getTime() - diasAtras * 24 * 60 * 60 * 1000);
      try {
        return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guayaquil" }).format(d);
      } catch {
        return d.toISOString().slice(0, 10);
      }
    };
    const hoyYmd = ymdOffset(0);
    const ayerYmd = ymdOffset(1);
    const anteayerYmd = ymdOffset(2);
    const anioActual = hoyYmd.slice(0, 4);

    const formatearEtiquetas = (ymd: string) => {
      if (ymd === "sin-fecha") return { corta: "Sin fecha", completa: "Sin fecha" };
      const d = new Date(`${ymd}T12:00:00-05:00`);
      const diaSem = d
        .toLocaleDateString("es-EC", { weekday: "short", timeZone: "America/Guayaquil" })
        .replace(/\.$/, "");
      const diaMes = d.toLocaleDateString("es-EC", {
        day: "numeric",
        month: "short",
        timeZone: "America/Guayaquil",
      });
      const conAnio = ymd.slice(0, 4) !== anioActual ? ` ${ymd.slice(0, 4)}` : "";
      const diaSemCap = diaSem.charAt(0).toUpperCase() + diaSem.slice(1);
      if (ymd === hoyYmd) return { corta: "Hoy", completa: `Hoy · ${diaSem} ${diaMes}` };
      if (ymd === ayerYmd) return { corta: "Ayer", completa: `Ayer · ${diaSem} ${diaMes}` };
      if (ymd === anteayerYmd) return { corta: "Anteayer", completa: `Anteayer · ${diaSem} ${diaMes}` };
      return { corta: `${diaMes}${conAnio}`, completa: `${diaSemCap} ${diaMes}${conAnio}` };
    };

    const mapa = new Map<
      string,
      {
        ymd: string;
        corta: string;
        completa: string;
        totalMensajes: number;
        primerMensajeId: string;
        primerIndiceGlobal: number;
      }
    >();

    mensajesActivos.forEach((m, idx) => {
      const ymd = obtenerYmdEcuadorDeIso(m.creadoEn);
      const ex = mapa.get(ymd);
      if (ex) {
        ex.totalMensajes += 1;
      } else {
        const etq = formatearEtiquetas(ymd);
        mapa.set(ymd, {
          ymd,
          corta: etq.corta,
          completa: etq.completa,
          totalMensajes: 1,
          primerMensajeId: m.id,
          primerIndiceGlobal: idx,
        });
      }
    });

    const ordenados = Array.from(mapa.values());
    // Asignar colores de atrás hacia adelante (más reciente -> más antiguo) para que
    // Hoy=0, Ayer=1, Anteayer=2 y nunca haya dos días seguidos con el mismo color.
    const paletaPorYmd = new Map<string, number>();
    let previoIdx = -1;
    for (let i = ordenados.length - 1; i >= 0; i -= 1) {
      const ymd = ordenados[i]!.ymd;
      let idxColor: number;
      if (ymd === hoyYmd) idxColor = 0;
      else if (ymd === ayerYmd) idxColor = 1;
      else if (ymd === anteayerYmd) idxColor = 2;
      else {
        idxColor = previoIdx >= 0 ? (previoIdx + 1) % 3 : (ordenados.length - 1 - i) % 3;
      }
      if (idxColor === previoIdx) {
        idxColor = (idxColor + 1) % 3;
      }
      paletaPorYmd.set(ymd, idxColor);
      previoIdx = idxColor;
    }

    return ordenados.map((d) => ({
      ...d,
      paleta: PALETA_DIAS_CHAT[paletaPorYmd.get(d.ymd) ?? 0]!,
    }));
  }, [mensajesActivos, obtenerYmdEcuadorDeIso, PALETA_DIAS_CHAT]);

  const gruposPorDiaEnVentana = useMemo(() => {
    const mapaInfo = new Map(diasEnChat.map((d) => [d.ymd, d]));
    const grupos: Array<{
      ymd: string;
      corta: string;
      completa: string;
      totalMensajesDia: number;
      paleta: (typeof PALETA_DIAS_CHAT)[number];
      mensajes: MensajeOmnicanal[];
    }> = [];

    for (const m of mensajesEnVentana) {
      const ymd = obtenerYmdEcuadorDeIso(m.creadoEn);
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.ymd === ymd) {
        ultimo.mensajes.push(m);
      } else {
        const info = mapaInfo.get(ymd);
        grupos.push({
          ymd,
          corta: info?.corta ?? ymd,
          completa: info?.completa ?? ymd,
          totalMensajesDia: info?.totalMensajes ?? 1,
          paleta: info?.paleta ?? PALETA_DIAS_CHAT[0]!,
          mensajes: [m],
        });
      }
    }
    return grupos;
  }, [mensajesEnVentana, diasEnChat, obtenerYmdEcuadorDeIso, PALETA_DIAS_CHAT]);

  const irAlPrimerMensajeDelDia = useCallback(
    (ymd: string) => {
      const info = diasEnChat.find((d) => d.ymd === ymd);
      if (!info) return;
      const inicioVentana = Math.max(0, mensajesActivos.length - limiteMensajesVisibles);
      if (info.primerIndiceGlobal < inicioVentana) {
        setLimiteMensajesVisibles(mensajesActivos.length - info.primerIndiceGlobal + 12);
      }
      setDiaActivoScroll(ymd);
      setDiaPendienteSalto(ymd);
      setDiaResaltado(ymd);
    },
    [diasEnChat, mensajesActivos.length, limiteMensajesVisibles]
  );

  useEffect(() => {
    if (!diaPendienteSalto) return;
    const ymdObjetivo = diaPendienteSalto;
    let cancelado = false;
    const intentarScroll = (intentos: number) => {
      if (cancelado) return;
      const contenedor = scrollMensajesRef.current;
      const nodo = contenedor?.querySelector(`[data-dia-chat="${ymdObjetivo}"]`) as HTMLElement | null;
      if (nodo && contenedor) {
        usuarioCercaDelFondoRef.current = false;
        const offsetTop = Math.max(0, nodo.offsetTop - 8);
        contenedor.scrollTo({ top: offsetTop, behavior: "smooth" });
        setDiaPendienteSalto(null);
        return;
      }
      if (intentos > 0) {
        requestAnimationFrame(() => intentarScroll(intentos - 1));
      } else {
        setDiaPendienteSalto(null);
      }
    };
    requestAnimationFrame(() => intentarScroll(6));
    return () => {
      cancelado = true;
    };
  }, [diaPendienteSalto, gruposPorDiaEnVentana]);

  useEffect(() => {
    if (!diaResaltado) return;
    const t = window.setTimeout(() => setDiaResaltado(null), 1800);
    return () => window.clearTimeout(t);
  }, [diaResaltado]);

  const navegarDiaRelativo = useCallback(
    (delta: -1 | 1) => {
      if (diasEnChat.length === 0) return;
      const ymdRef = diaActivoScroll || diasEnChat[diasEnChat.length - 1]!.ymd;
      const idxActual = diasEnChat.findIndex((d) => d.ymd === ymdRef);
      const base = idxActual >= 0 ? idxActual : diasEnChat.length - 1;
      const siguiente = Math.min(diasEnChat.length - 1, Math.max(0, base + delta));
      const dest = diasEnChat[siguiente];
      if (dest) irAlPrimerMensajeDelDia(dest.ymd);
    },
    [diasEnChat, diaActivoScroll, irAlPrimerMensajeDelDia]
  );

  // ---- Buscar texto en el chat abierto ----
  const normalizarBusquedaChat = (t: string) =>
    t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const coincidenciasBuscadorChat = useMemo(() => {
    const q = normalizarBusquedaChat(textoBuscadorChat.trim());
    if (!buscadorChatAbierto || q.length < 2) return [] as string[];
    return mensajesActivos
      .filter((m) => m.origen !== "SISTEMA" && normalizarBusquedaChat(m.contenido || "").includes(q))
      .map((m) => m.id);
  }, [buscadorChatAbierto, textoBuscadorChat, mensajesActivos]);

  // Al escribir, saltar a la coincidencia más reciente
  useEffect(() => {
    setIndiceBuscadorChat(Math.max(0, coincidenciasBuscadorChat.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textoBuscadorChat]);

  useEffect(() => {
    if (!buscadorChatAbierto) return;
    const id = coincidenciasBuscadorChat[indiceBuscadorChat];
    if (id) setMensajeResaltadoId(id);
  }, [buscadorChatAbierto, coincidenciasBuscadorChat, indiceBuscadorChat]);

  // Al cambiar de chat se cierra el buscador
  useEffect(() => {
    setBuscadorChatAbierto(false);
    setTextoBuscadorChat("");
    setIndiceBuscadorChat(0);
  }, [conversacionActivaId]);

  const moverBuscadorChat = (paso: -1 | 1) => {
    const total = coincidenciasBuscadorChat.length;
    if (total === 0) return;
    setIndiceBuscadorChat((i) => (i + paso + total) % total);
  };

  const ejecutarAccionMasiva = async (
    accion: "ABRIR" | "CERRAR" | "REINICIAR_IA" | "NO_LEIDO" | "ETIQUETAR",
    valor?: string
  ) => {
    const ids = Array.from(new Set(Object.values(seleccionMasiva).flat())).filter(
      (id) => !id.startsWith("rt-")
    );
    if (ids.length === 0 || procesandoMasivo) return;
    if (
      accion === "REINICIAR_IA" &&
      typeof window !== "undefined" &&
      !window.confirm(
        `¿Reiniciar la IA en ${Object.keys(seleccionMasiva).length} chat(s)? Carolina responderá los próximos mensajes de esos clientes (no envía nada ahora).`
      )
    ) {
      return;
    }
    if (
      accion === "CERRAR" &&
      typeof window !== "undefined" &&
      !window.confirm(`¿Cerrar ${Object.keys(seleccionMasiva).length} chat(s)?`)
    ) {
      return;
    }
    setMenuMasivo(null);
    setProcesandoMasivo(true);
    const convsPorId = new Map(tablero.conversaciones.map((c) => [c.id, c] as const));
    let hechos = 0;
    const errores: string[] = [];
    for (const id of ids) {
      const c = convsPorId.get(id);
      if (!c) continue;
      let res: { ok: boolean; error?: string } = { ok: true };
      if (accion === "ETIQUETAR") {
        if (!valor || c.etiquetasIds.includes(valor)) {
          hechos++;
          continue;
        }
        res = await alternarEtiquetaOmnicanalAction({
          negocio: negNorm,
          etiquetaId: valor,
          conversacionId: id,
          clienteId: c.clienteId ?? null,
        });
      } else if (accion === "NO_LEIDO") {
        res = await actualizarConversacionOmnicanalAction({
          negocio: negNorm,
          conversacionId: id,
          marcarNoLeido: true,
        });
      } else if (accion === "ABRIR") {
        if (c.estadoAtencion !== "CERRADO") {
          hechos++;
          continue;
        }
        res = await actualizarConversacionOmnicanalAction({
          negocio: negNorm,
          conversacionId: id,
          nuevoEstado: "EN_ATENCION_ASESORA",
        });
      } else if (accion === "CERRAR") {
        if (c.estadoAtencion === "CERRADO") {
          hechos++;
          continue;
        }
        res = await actualizarConversacionOmnicanalAction({
          negocio: negNorm,
          conversacionId: id,
          nuevoEstado: "CERRADO",
          motivoCierre: valor ?? null,
          notaCierre: "Cierre masivo",
        });
      } else {
        if (c.iaBloqueadaPermanente) {
          errores.push(`${c.remitenteNombre}: IA bloqueada para este contacto`);
          continue;
        }
        if (c.estadoAtencion === "BOT_ACTIVO") {
          hechos++;
          continue;
        }
        res = await actualizarConversacionOmnicanalAction({
          negocio: negNorm,
          conversacionId: id,
          nuevoEstado: "BOT_ACTIVO",
        });
      }
      if (res.ok) hechos++;
      else errores.push(`${c.remitenteNombre}: ${res.error || "error"}`);
    }
    setProcesandoMasivo(false);
    setSeleccionMasiva({});
    setModoSeleccionMasiva(false);
    const nombreAccion =
      accion === "ABRIR"
        ? "Abiertos"
        : accion === "CERRAR"
          ? "Cerrados"
          : accion === "REINICIAR_IA"
            ? "IA reiniciada en"
            : accion === "NO_LEIDO"
              ? "Marcados como no leídos"
              : "Etiquetados";
    setMensajeInfo(`✅ ${nombreAccion}: ${hechos} chat(s).`);
    if (errores.length > 0) {
      setErrorMsg(
        `No se pudo en ${errores.length}: ${errores.slice(0, 3).join(" · ")}${errores.length > 3 ? "…" : ""}`
      );
    }
    void recargarTablero(true);
  };

  const handleCompartirChatAlEquipo = () => {
    if (!conversacionActiva) return;
    const ultimoMsg = mensajesActivos[mensajesActivos.length - 1] ?? null;
    const imgReciente =
      (ultimoMsg ? extraerTodasLasImagenesMensaje(ultimoMsg)[0]?.url : null) ?? null;
    const resumenTexto = ultimoMsg
      ? ultimoMsg.contenido.replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "").trim()
      : conversacionActiva.ultimoMensajeTexto || "";

    setReenvioModalDatos({
      destino: "equipo",
      payload: {
        imagenUrl: imgReciente,
        tituloImagen: conversacionActiva.remitenteNombre,
        textoOriginal:
          resumenTexto || `Seguimiento de chat con ${conversacionActiva.remitenteNombre}`,
        contextoCliente: {
          conversacionId: conversacionActiva.id,
          mensajeId: ultimoMsg?.id ?? null,
          canal: conversacionActiva.canal,
          clienteNombre: conversacionActiva.remitenteNombre,
          clienteTelefono: conversacionActiva.remitenteTelefono ?? null,
          autorOriginal: ultimoMsg?.autorNombre || conversacionActiva.remitenteNombre,
          textoOriginal: resumenTexto,
          imagenUrl: imgReciente,
        },
      },
    });
  };

  const handleConfirmarEliminarConversacion = async () => {
    if (!conversacionAEliminar || eliminandoConversacion) return;
    const objetivo = conversacionAEliminar;
    setEliminandoConversacion(true);
    setErrorMsg(null);

    const res = await eliminarConversacionOmnicanalAction({
      negocio: negNorm,
      conversacionId: objetivo.id,
      claveHilo: objetivo.claveHilo,
      eliminarPedidos: eliminarPedidosConChat,
    });
    setEliminandoConversacion(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      setConversacionAEliminar(null);
      return;
    }

    if (objetivo.claveHilo) {
      delete mensajesBufferLiveRef.current[objetivo.claveHilo];
    }

    const hermanoMismoCliente =
      grupoClienteActivo?.conversaciones.find((c) => c.id !== objetivo.id) ?? null;
    const siguienteEnLista =
      hermanoMismoCliente ??
      conversacionesFiltradas.find((c) => c.id !== objetivo.id) ??
      null;

    setTablero((prev) => ({
      ...prev,
      conversaciones: prev.conversaciones.filter((c) => c.id !== objetivo.id),
    }));

    if (conversacionActivaId === objetivo.id) {
      setConversacionActivaId(siguienteEnLista ? siguienteEnLista.id : null);
      setMensajesActivos([]);
      if (modoLayoutInbox === "movil" && !hermanoMismoCliente) {
        setVistaMovilInbox("lista");
      }
    }

    emitirBroadcastAsesor({
      eventoId: `del-cli-${Date.now()}`,
      claveHilo: objetivo.claveHilo,
      conversacionId: objetivo.id,
      estadoAtencion: "CERRADO",
      eliminada: true,
    });

    const etiquetaCanalElim =
      objetivo.canal === "whatsapp" && objetivo.lineaWhatsappNombre
        ? `WhatsApp · ${objetivo.lineaWhatsappNombre}`
        : nombreLegibleCanal(objetivo.canal);
    setMenuCabeceraAbierto(null);
    setConversacionAEliminar(null);
    const elim = res.pedidosEliminados ?? [];
    const cons = res.pedidosConservados ?? [];
    setMensajeInfo(
      `🗑️ Chat (${etiquetaCanalElim}) de ${objetivo.remitenteNombre} eliminado.` +
        (elim.length ? ` Pedidos sin pagar eliminados: ${elim.join(", ")}.` : "") +
        (cons.length ? ` Se conservan: ${cons.join(", ")}.` : "")
    );
  };

  const handleCopiarChatJson = useCallback(async () => {
    if (!conversacionActiva || typeof window === "undefined") return;
    const convExport = conversacionActiva;
    const fechaIso = new Date().toISOString();

    let mensajesExport: MensajeOmnicanal[] = mensajesActivos.filter(
      (m) => !m.conversacionId || m.conversacionId === convExport.id
    );
    if (!convExport.id.startsWith("rt-")) {
      try {
        const resFresca = await obtenerMensajesConversacionAction(negNorm, convExport.id);
        if (resFresca.ok) {
          mensajesExport = resFresca.mensajes;
        }
      } catch {
        // Mantener mensajesActivos ya filtrados por convExport.id como respaldo
      }
    }

    const datosPedidoCompletos = autoCompletarDatosVentaDesdeMensajes(
      convExport.datosVenta,
      mensajesExport,
      convExport
    );
    const progresoPedido = calcularProgresoDatosVenta(datosPedidoCompletos);
    const tipoPedidoClasificado = clasificarTipoVentaOmnicanal({
      datosVenta: datosPedidoCompletos,
      mensajes: mensajesExport,
    });
    const totalPedidoUsd = calcularTotalDatosVenta(datosPedidoCompletos);
    const participacionExport = calcularParticipacionChatOmnicanal(
      mensajesExport,
      tablero.equipo
    );

    const payload = {
      version: "1.1",
      exportadoEn: fechaIso,
      negocio: negNorm,
      conversacion: {
        id: convExport.id,
        canal: convExport.canal,
        lineaWhatsappNombre: convExport.lineaWhatsappNombre ?? null,
        lineaWhatsappNumero: convExport.lineaWhatsappNumero ?? null,
        remitenteNombre: convExport.remitenteNombre,
        remitenteTelefono: convExport.remitenteTelefono ?? null,
        remitenteCorreo: convExport.remitenteCorreo ?? null,
        estadoAtencion: convExport.estadoAtencion,
        asesoraNombre: convExport.asesoraNombre ?? null,
        creadoEn: convExport.creadoEn,
        ultimoMensajeEn: convExport.ultimoMensajeEn,
        etiquetasIds: convExport.etiquetasIds ?? [],
        fichaCliente: convExport.fichaCliente ?? null,
        datosVenta: datosPedidoCompletos,
        cierre: convExport.cierre ?? null,
      },
      datosPedido: {
        tipoPedido: tipoPedidoClasificado,
        progreso: progresoPedido,
        pedido: {
          codigoPedido: datosPedidoCompletos.codigoPedido ?? null,
          nombreCliente: datosPedidoCompletos.nombreCliente ?? null,
          producto: datosPedidoCompletos.producto ?? null,
          preferenciasDetalle: datosPedidoCompletos.preferenciasDetalle ?? null,
          precioProducto: datosPedidoCompletos.precioProducto ?? null,
          costoEnvio: datosPedidoCompletos.costoEnvio ?? null,
          extras: datosPedidoCompletos.extras ?? null,
          precioExtras: datosPedidoCompletos.precioExtras ?? null,
          totalManual: datosPedidoCompletos.totalManual ?? null,
          totalUsd: totalPedidoUsd,
          estadoCobro: datosPedidoCompletos.estadoCobro ?? "COTIZANDO",
          pagoSolicitadoEn: datosPedidoCompletos.pagoSolicitadoEn ?? null,
          pagoConfirmadoEn: datosPedidoCompletos.pagoConfirmadoEn ?? null,
          pagoMetodoConfirmado: datosPedidoCompletos.pagoMetodoConfirmado ?? null,
        },
        entrega: {
          fechaEntrega: datosPedidoCompletos.fechaEntrega ?? null,
          franjaHora: datosPedidoCompletos.franjaHora ?? null,
          horaExacta: datosPedidoCompletos.horaExacta ?? null,
          sector: datosPedidoCompletos.sector ?? null,
          sectorReparto: datosPedidoCompletos.sectorReparto ?? null,
          direccionReferencia: datosPedidoCompletos.direccionReferencia ?? null,
          ubicacionUrl: datosPedidoCompletos.ubicacionUrl ?? null,
          distanciaVialKm: datosPedidoCompletos.distanciaVialKm ?? null,
          salaServicio: datosPedidoCompletos.salaServicio ?? null,
          quienRecibe: datosPedidoCompletos.quienRecibe ?? null,
        },
        tarjeta: {
          dedicatoriaTarjeta: datosPedidoCompletos.dedicatoriaTarjeta ?? null,
          firmaTarjeta: datosPedidoCompletos.firmaTarjeta ?? null,
          urlTarjetaVirtual: datosPedidoCompletos.urlTarjetaVirtual ?? null,
        },
        alertas: {
          alertaAtencionHumana: Boolean(datosPedidoCompletos.alertaAtencionHumana),
          alertaAtencionHumanaTipo: datosPedidoCompletos.alertaAtencionHumanaTipo ?? null,
          alertaAtencionHumanaMotivo: datosPedidoCompletos.alertaAtencionHumanaMotivo ?? null,
          alertaRevisionHumanaKm: Boolean(datosPedidoCompletos.alertaRevisionHumanaKm),
          alertaRevisionHumanaMotivo: datosPedidoCompletos.alertaRevisionHumanaMotivo ?? null,
        },
        pedidosWebVinculados: comprasDeConversacionActiva.map((p) => ({
          id: p.id,
          codigoOrden: p.codigoOrden,
          estado: p.estado,
          metodoPago: p.metodoPago,
          clasificacionPedido: p.clasificacionPedido ?? null,
          subtotal: p.subtotal,
          costoEnvio: p.costoEnvio,
          total: p.total,
          creadoEn: p.creadoEn,
          destinatario: p.logistica?.destinatarioNombre || null,
          direccion: p.logistica?.direccion || null,
          exequiales: p.exequiales ?? null,
        })),
      },
      participacion: participacionExport,
      totalMensajes: mensajesExport.length,
      mensajes: mensajesExport.map((m) => ({
        id: m.id,
        origen: m.origen,
        autorNombre: m.autorNombre ?? null,
        tipoContenido: m.tipoContenido,
        contenido: m.contenido,
        creadoEn: m.creadoEn,
        estadoEntrega: m.estadoEntrega,
        detalle: m.detalle ?? null,
      })),
    };

    const jsonTexto = JSON.stringify(payload, null, 2);
    let copiado = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(jsonTexto);
        copiado = true;
      }
    } catch {
      copiado = false;
    }

    if (!copiado) {
      try {
        const ta = document.createElement("textarea");
        ta.value = jsonTexto;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        copiado = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        copiado = false;
      }
    }

    if (copiado) {
      setJsonCopiadoReciente(true);
      window.setTimeout(() => setJsonCopiadoReciente(false), 2000);
      setMensajeInfo(
        `📋 Chat y datos del pedido copiados en JSON (${mensajesExport.length} mensajes).`
      );
    } else {
      setErrorMsg("No se pudo copiar el JSON al portapapeles en este navegador.");
    }
  }, [
    comprasDeConversacionActiva,
    conversacionActiva,
    mensajesActivos,
    negNorm,
    tablero.equipo,
  ]);

  const handleIniciarSeguimiento = async (entrada: {
    nombre: string;
    correo?: string | null;
    telefono?: string | null;
    usuarioId?: string | null;
    clienteId?: string | null;
    contextoOrden?: string | null;
  }) => {
    const res = await abrirSeguimientoContactoOmnicanalAction({
      negocio: negNorm,
      ...entrada,
    });
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    await recargarTablero(true);
    setEstadoAperturaFiltro("todos");
    setFiltroIzquierdo("todos");
    setConversacionActivaId(res.conversacionId);
    setMostrarFichaTablet(false);
    setVistaMovilInbox("chat");
    setPestana("inbox");
  };

  const handleGuardarRespuestaRapida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formRespuesta.atajo.trim() || !formRespuesta.contenido.trim()) return;
    setGuardandoRespuesta(true);
    const idReal =
      formRespuesta.id && !formRespuesta.id.startsWith("rrp-") ? formRespuesta.id : undefined;
    const res = await guardarRespuestaRapidaOmnicanalAction({
      negocio: negNorm,
      id: idReal,
      atajo: formRespuesta.atajo,
      titulo: formRespuesta.titulo || formRespuesta.atajo,
      categoria: formRespuesta.categoria || "Ventas",
      contenido: formRespuesta.contenido,
      botonTexto: formRespuesta.botonTexto?.trim() || null,
      botonUrl: formRespuesta.botonUrl?.trim() || null,
      imagenUrl: formRespuesta.imagenUrl?.trim() || null,
      ...(formRespuesta.preguntasCliente !== undefined
        ? { preguntasCliente: String(formRespuesta.preguntasCliente).split("\n") }
        : {}),
    });
    setGuardandoRespuesta(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (res.aviso) setErrorMsg(res.aviso);
    setFormRespuesta({
      atajo: "",
      titulo: "",
      categoria: "Ventas",
      contenido: "",
      botonTexto: "",
      botonUrl: "",
      imagenUrl: "",
    });
    setMensajeInfo(`✅ Respuesta rápida ${formRespuesta.atajo} guardada.`);
    void recargarTablero(true);
  };

  // =========================================================================
  // COLUMNAS DATAGRID ESTÁNDAR (2 CAPAS) — COMPRAS WEB (REGISTRADOS E INVITADOS)
  // =========================================================================
  const pedidosFiltradosTab = useMemo(() => {
    return tablero.pedidosWeb.filter((p) => {
      if (filtroTipoComprador === "registrados") return p.esUsuarioRegistrado;
      if (filtroTipoComprador === "invitados") return !p.esUsuarioRegistrado;
      if (filtroTipoComprador === "eventos") return p.tipoOrigen === "PROFORMA_EVENTO";
      return true;
    });
  }, [tablero.pedidosWeb, filtroTipoComprador]);

  const columnasComprasWeb = useMemo<ColumnaDataGrid<PedidoWebConTipoCliente>[]>(
    () => [
      {
        id: "codigo",
        encabezado: "Orden / Proforma",
        valor: (p) => `${p.codigoOrden} ${p.tipoOrigen || ""}`,
        render: (p) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <strong style={{ fontSize: "0.84rem", color: "var(--ct-1f1c19, #1F1C19)" }}>{p.codigoOrden}</strong>
            <span style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>
              {p.tipoOrigen === "PROFORMA_EVENTO" ? "✨ Proforma Evento" : "🛍️ Compra Tienda"}
            </span>
          </div>
        ),
      },
      {
        id: "tipo_cliente",
        encabezado: "Tipo de Comprador",
        valor: (p) => (p.esUsuarioRegistrado ? "Usuario Registrado" : "Invitado No Registrado"),
        render: (p) => (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "3px 9px",
              borderRadius: "999px",
              fontSize: "0.73rem",
              fontWeight: 700,
              background: p.esUsuarioRegistrado ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-faf6ee, #FAF6EE)",
              color: p.esUsuarioRegistrado ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-745622, #745622)",
              border: `1px solid ${p.esUsuarioRegistrado ? "var(--cb-ceddd3, #CEDDD3)" : "var(--cb-e5d7bc, #E5D7BC)"}`,
            }}
          >
            {p.esUsuarioRegistrado ? "✅ Registrado Web" : "🛒 Invitado (Sin Cuenta)"}
          </span>
        ),
      },
      {
        id: "comprador",
        encabezado: "Cliente y Contacto",
        valor: (p) => `${p.compradorNombre} ${p.compradorCorreo} ${p.compradorTelefono}`,
        render: (p) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <strong style={{ fontSize: "0.83rem", color: "var(--ct-2e2a26, #2E2A26)" }}>{p.compradorNombre}</strong>
            <span style={{ fontSize: "0.73rem", color: "var(--ct-847d74, #847D74)" }}>
              {p.compradorTelefono || "Sin tel."} · {p.compradorCorreo || "Sin correo"}
            </span>
          </div>
        ),
      },
      {
        id: "total",
        encabezado: "Total USD",
        valor: (p) => Number(p.total) || 0,
        render: (p) => (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <strong style={{ fontSize: "0.86rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
              ${Number(p.total || 0).toFixed(2)}
            </strong>
            <span style={{ fontSize: "0.7rem", color: "var(--ct-847d74, #847D74)" }}>
              {(p.metodoPago || "ONLINE").toUpperCase()}
            </span>
          </div>
        ),
      },
      {
        id: "estado",
        encabezado: "Estado",
        valor: (p) => p.estado,
        render: (p) => (
          <span
            style={{
              padding: "3px 8px",
              borderRadius: "999px",
              fontSize: "0.72rem",
              fontWeight: 700,
              background:
                p.estado === "APROBADA" || p.estado === "ENTREGADO" ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-faf6ee, #FAF6EE)",
              color: p.estado === "APROBADA" || p.estado === "ENTREGADO" ? "var(--ct-2f4737, #2F4737)" : "var(--ct-745622, #745622)",
            }}
          >
            {p.estado}
          </span>
        ),
      },
      {
        id: "fecha",
        encabezado: "Fecha",
        valor: (p) => new Date(p.creadoEn).getTime(),
        render: (p) => (
          <span style={{ fontSize: "0.76rem", color: "var(--ct-4b5563, #4B5563)" }}>
            {new Date(p.creadoEn).toLocaleString("es-EC", {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </span>
        ),
      },
      {
        id: "accion_crm",
        encabezado: "Seguimiento",
        valor: (p) => p.codigoOrden,
        render: (p) => (
          <button
            type="button"
            className="btn-responsive-accion"
            title={`Abrir seguimiento en bandeja para ${p.compradorNombre}`}
            aria-label={`Seguimiento de ${p.compradorNombre}`}
            onClick={() =>
              void handleIniciarSeguimiento({
                nombre: p.compradorNombre,
                correo: p.compradorCorreo,
                telefono: p.compradorTelefono,
                contextoOrden: `🛍️ Seguimiento de ${p.codigoOrden} ($${Number(p.total).toFixed(
                  2
                )} USD · ${p.estado})`,
              })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-1f1c19, #1F1C19)",
              fontSize: "0.76rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <MessageSquare size={14} />
            <span className="btn-texto-responsive">Seguimiento</span>
          </button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [negNorm]
  );

  // =========================================================================
  // COLUMNAS DATAGRID ESTÁNDAR — DIRECTORIO 360° USUARIOS WEB + INVITADOS
  // =========================================================================
  const usuariosYClientesUnicos = useMemo(() => {
    const vistos = new Set<string>();
    const lista: ContactoUnificadoOmnicanal[] = [];
    for (const u of tablero.usuariosYClientes) {
      if (!u.claveUnica || vistos.has(u.claveUnica)) continue;
      vistos.add(u.claveUnica);
      lista.push(u);
    }
    return lista;
  }, [tablero.usuariosYClientes]);

  const totalRegistradosWebUnicos = useMemo(
    () => usuariosYClientesUnicos.filter((u) => u.tipoCuenta === "USUARIO_REGISTRADO").length,
    [usuariosYClientesUnicos]
  );

  const contactosFiltradosTab = useMemo(() => {
    return usuariosYClientesUnicos.filter((u) => {
      if (filtroTipoUsuarioDir === "registrados") return u.tipoCuenta === "USUARIO_REGISTRADO";
      if (filtroTipoUsuarioDir === "invitados") return u.tipoCuenta !== "USUARIO_REGISTRADO";
      return true;
    });
  }, [usuariosYClientesUnicos, filtroTipoUsuarioDir]);

  const columnasUsuariosWeb = useMemo<ColumnaDataGrid<ContactoUnificadoOmnicanal>[]>(
    () => [
      {
        id: "nombre",
        encabezado: "Cliente / Usuario Web",
        valor: (u) => `${u.nombre} ${u.correo || ""} ${u.telefono || ""} ${u.notasCliente || ""}`,
        render: (u) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setModalFichaClienteContexto({ contactoDirectorio: u })}
                title="Ver y editar ficha del cliente"
                aria-label={`Editar ficha de ${u.nombre}`}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  textAlign: "left",
                }}
              >
                <span>{u.nombre}</span>
                <Pencil size={11} style={{ color: "var(--ct-847d74, #847D74)", flexShrink: 0 }} />
              </button>
              {u.calificacionEstrellas != null && u.calificacionEstrellas > 0 && (
                <span
                  title={`Calificación: ${u.calificacionEstrellas}/5 estrellas`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "2px",
                    padding: "1px 6px",
                    borderRadius: "999px",
                    background: "var(--cf-fffbeb, #FFFBEB)",
                    border: "1px solid var(--cb-e8dec6, #E8DEC6)",
                    color: "var(--ct-b45309, #B45309)",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                  }}
                >
                  <Star size={10} fill="#D97706" color="#D97706" />
                  <span>{u.calificacionEstrellas}</span>
                </span>
              )}
            </div>
            <span style={{ fontSize: "0.73rem", color: "var(--ct-847d74, #847D74)" }}>
              {u.correo || "Sin correo"} {u.telefono ? `· ${u.telefono}` : ""}
            </span>
            {u.notasCliente && (
              <span
                style={{
                  fontSize: "0.71rem",
                  color: "var(--ct-745622, #745622)",
                  fontWeight: 600,
                }}
              >
                📝 {u.notasCliente}
              </span>
            )}
          </div>
        ),
      },
      {
        id: "origen_cuenta",
        encabezado: "Registro en Web",
        valor: (u) =>
          u.tipoCuenta === "USUARIO_REGISTRADO" ? "Registrado en Web" : "Invitado No Registrado",
        render: (u) => (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "3px 9px",
              borderRadius: "999px",
              fontSize: "0.73rem",
              fontWeight: 700,
              background: u.tipoCuenta === "USUARIO_REGISTRADO" ? "var(--cf-efece6, #EFECE6)" : "var(--cf-f4f2ee, #F4F2EE)",
              color: u.tipoCuenta === "USUARIO_REGISTRADO" ? "var(--ct-3a3530, #3A3530)" : "var(--ct-57524c, #57524C)",
            }}
          >
            {u.tipoCuenta === "USUARIO_REGISTRADO" ? "✅ Usuario Registrado" : "🛒 Invitado"}
          </span>
        ),
      },
      {
        id: "lopdp_wa",
        encabezado: "WhatsApp LOPDP",
        valor: (u) => (u.autorizaWhatsapp ? "Autorizado" : "Pendiente"),
        render: (u) => (
          <span
            style={{
              fontSize: "0.74rem",
              fontWeight: 600,
              color: u.autorizaWhatsapp ? "var(--ct-2f4737, #2F4737)" : "var(--ct-847d74, #847D74)",
            }}
          >
            {u.autorizaWhatsapp ? "✔ Autorizado" : "— Sin opt-in"}
          </span>
        ),
      },
      {
        id: "compras",
        encabezado: "Compras Realizadas",
        valor: (u) => u.totalCompras,
        render: (u) => (
          <strong style={{ fontSize: "0.83rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
            {u.totalCompras} {u.totalCompras === 1 ? "compra" : "compras"}
          </strong>
        ),
      },
      {
        id: "monto",
        encabezado: "Monto Acumulado",
        valor: (u) => Number(u.montoAcumulado) || 0,
        render: (u) => (
          <strong style={{ fontSize: "0.84rem", color: "var(--ct-2f4737, #2F4737)" }}>
            ${Number(u.montoAcumulado || 0).toFixed(2)}
          </strong>
        ),
      },
      {
        id: "etiquetas",
        encabezado: "Etiquetas",
        valor: (u) =>
          (u.etiquetasIds ?? [])
            .map((id) => mapaEtiquetas.get(id)?.nombre)
            .filter(Boolean)
            .join(", "),
        render: (u) => (
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
            {(u.etiquetasIds ?? []).length === 0 && (
              <span style={{ fontSize: "0.72rem", color: "var(--ct-9b948b, #9B948B)" }}>Sin etiquetas</span>
            )}
            {(u.etiquetasIds ?? []).map((id) => {
              const etq = mapaEtiquetas.get(id);
              if (!etq) return null;
              return (
                <span
                  key={id}
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 600,
                    padding: "2px 7px",
                    borderRadius: "999px",
                    background: `${etq.color}18`,
                    color: etq.color,
                    border: `1px solid ${etq.color}40`,
                  }}
                >
                  {etq.icono} {etq.nombre}
                </span>
              );
            })}
          </div>
        ),
      },
      {
        id: "accion",
        encabezado: "Acción",
        valor: (u) => u.nombre,
        render: (u) => (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-responsive-accion"
              title={`Editar ficha y notas de ${u.nombre}`}
              aria-label={`Editar ficha de ${u.nombre}`}
              onClick={() => setModalFichaClienteContexto({ contactoDirectorio: u })}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 9px",
                borderRadius: "8px",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                background: "var(--cf-faf8f5, #FAF8F5)",
                color: "var(--ct-3a3530, #3A3530)",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Pencil size={13} />
              <span className="btn-texto-responsive">Ficha</span>
            </button>

            <button
              type="button"
              className="btn-responsive-accion"
              title={`Abrir hilo de conversación con ${u.nombre}`}
              aria-label={`Abrir chat con ${u.nombre}`}
              onClick={() =>
                void handleIniciarSeguimiento({
                  nombre: u.nombre,
                  correo: u.correo,
                  telefono: u.telefono,
                  usuarioId: u.usuarioId,
                  clienteId: u.clienteId,
                })
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 10px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.76rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <MessageCircle size={14} />
              <span className="btn-texto-responsive">Abrir Chat</span>
            </button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapaEtiquetas, negNorm]
  );

  const handleImportarHistorialAria = async () => {
    setImportandoHistorialAria(true);
    setErrorMsg(null);
    setMensajeInfo(null);
    const res = await sincronizarHistorialAriaOmnicanalAction(negNorm, 100);
    setImportandoHistorialAria(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    await recargarTablero(false);
    setCanalFiltro("todos");
    setMensajeInfo(
      res.interaccionesImportadas > 0
        ? `✅ Se importaron ${res.interaccionesImportadas} mensaje(s) previos desde ARIA (${res.totalConversacionesWhatsApp} chat(s) de WhatsApp en total).`
        : `Sincronización completada (${res.totalConversacionesWhatsApp} chat(s) de WhatsApp al día).`
    );
  };

  const ocultarCabeceraModulosEnMovil = modoLayoutInbox === "movil";
  const cantidadFiltrosDrawerMovil =
    cantidadFiltrosAvanzadosInbox + (canalFiltro !== "todos" ? 1 : 0);

  const abrirMenuLateralMovil = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("eco:abrir-menu-lateral"));
    }
  };

  const selectorCanalesOmnicanal = (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "3px",
        background: "var(--cf-efece6, #EFECE6)",
        padding: "3px",
        borderRadius: "9px",
        overflowX: "auto",
        maxWidth: "100%",
        width: modoLayoutInbox === "movil" ? "100%" : undefined,
      }}
    >
      <button
        type="button"
        onClick={() => setCanalFiltro("todos")}
        title="Mostrar todos los canales conectados"
        aria-label="Todos los canales"
        style={{
          padding: "4px 9px",
          borderRadius: "7px",
          border: "none",
          background: canalFiltro === "todos" ? "var(--cf-ffffff, #FFFFFF)" : "transparent",
          color: canalFiltro === "todos" ? "var(--ct-1f1c19, #1F1C19)" : "var(--ct-57524c, #57524C)",
          fontSize: "0.72rem",
          fontWeight: canalFiltro === "todos" ? 800 : 600,
          boxShadow: canalFiltro === "todos" ? "0 1px 2px rgba(15,23,42,0.1)" : "none",
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      >
        Todos
      </button>
      {CANALES_OMNICANAL_DISPONIBLES.map((c) => {
        const activo = canalFiltro === c.id;
        const conteoCanal = tablero.conversaciones.filter(
          (conv) => conv.estadoAtencion !== "CERRADO" && (conv.canal || "web") === c.id
        ).length;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => setCanalFiltro((prev) => (prev === c.id ? "todos" : c.id))}
            title={`Filtrar por ${c.nombre}${conteoCanal > 0 ? ` (${conteoCanal} abiertos)` : ""}`}
            aria-label={`Canal ${c.nombre}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "4px 7px",
              borderRadius: "7px",
              border: "none",
              background: activo ? "var(--cf-ffffff, #FFFFFF)" : "transparent",
              color: activo ? "var(--ct-1f1c19, #1F1C19)" : "var(--ct-57524c, #57524C)",
              fontSize: "0.71rem",
              fontWeight: activo ? 800 : 600,
              boxShadow: activo ? "0 1px 2px rgba(15,23,42,0.12)" : "none",
              cursor: "pointer",
              whiteSpace: "nowrap",
              opacity:
                conteoCanal === 0 && !activo && c.id !== "whatsapp" && c.id !== "web" ? 0.65 : 1,
            }}
          >
            <IconoVectorCanal canal={c.id} size={15} />
            {modoLayoutInbox !== "movil" && <span>{c.corto}</span>}
            {conteoCanal > 0 && (
              <span
                style={{
                  fontSize: "0.66rem",
                  fontWeight: 800,
                  color: activo ? c.color : "var(--ct-847d74, #847D74)",
                }}
              >
                {conteoCanal}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  // Sincronizar fotos de Google (admin) y Actualizar: en la barra de pestañas o, con las vistas
  // en el menú lateral, junto al buscador de Chats y en la cabecera de cada vista.
  const botonesActualizarConsola = (
    <>
            {esAdminAplicacion && (
              <button
                type="button"
                disabled={sincronizandoFotosGoogle}
                onClick={() => void handleSincronizarFotosGoogle()}
                title="Traer fotos y nombres de tus contactos de Google a los chats"
                aria-label="Sincronizar fotos de Google"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "38px",
                  height: "38px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-3a3530, #3A3530)",
                  cursor: sincronizandoFotosGoogle ? "wait" : "pointer",
                }}
              >
                {sincronizandoFotosGoogle ? <Loader2 size={15} /> : <Camera size={15} />}
              </button>
            )}
            {modoLayoutInbox !== "movil" && (
              <button
                type="button"
                disabled={cargando || forzandoActualizacionChats}
                onClick={async () => {
                  if (forzandoActualizacionChats) return;
                  setForzandoActualizacionChats(true);
                  try {
                    const promesas: Array<Promise<unknown>> = [recargarTablero(false)];
                    if (conversacionActivaId && !conversacionActivaId.startsWith("rt-")) {
                      promesas.push(cargarMensajesConversacion(conversacionActivaId, true));
                    }
                    await Promise.all(promesas);
                  } finally {
                    setForzandoActualizacionChats(false);
                  }
                }}
                title="Forzar actualización de chats y mensajes"
                aria-label="Actualizar chats"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "5px",
                  height: "36px",
                  padding: "0 10px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  cursor: cargando || forzandoActualizacionChats ? "wait" : "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
              >
                {cargando || forzandoActualizacionChats ? (
                  <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
                ) : (
                  <RefreshCw size={14} />
                )}
                <span>Actualizar</span>
              </button>
            )}
    </>
  );

  const NOMBRES_VISTA_CONSOLA: Record<PestanaPrincipal, string> = {
    inbox: "Chats",
    chat_equipo: "Chat del equipo",
    simulador_ia: "Simulador",
    compras: "Compras",
    ventas_comisiones: "Ventas y comisiones",
    usuarios: "Clientes",
    respuestas_rapidas: "Respuestas",
    estadisticas_uso: "Estadísticas de chats",
  };
  const conteoVistaConsola: number | null =
    pestana === "compras"
      ? metricas.totalComprasWeb
      : pestana === "usuarios"
        ? tablero.usuariosYClientes.length || tablero.totalContactos || 0
        : pestana === "respuestas_rapidas"
          ? respuestasRapidasCombinadas.length
          : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: modoLayoutInbox === "movil" ? "0px" : "9px" }}>
      {/* En celular, si se abrió una pestaña auxiliar vía enlace directo, ofrecer retorno rápido al menú o chats */}
      {modoLayoutInbox === "movil" && pestana !== "inbox" && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 10px",
            background: "var(--cf-faf8f5, #FAF8F5)",
            borderBottom: "1px solid var(--cb-ece8e1, #ECE8E1)",
          }}
        >
          <button
            type="button"
            onClick={abrirMenuLateralMovil}
            title="Abrir menú lateral"
            aria-label="Abrir menú lateral"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "36px",
              height: "36px",
              padding: 0,
              borderRadius: "9px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-1f1c19, #1F1C19)",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Menu size={18} />
          </button>
          <button
            type="button"
            onClick={() => setPestana("inbox")}
            title="Volver a la bandeja de chats"
            aria-label="Volver a Chats"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 11px",
              borderRadius: "9px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-1f1c19, #1F1C19)",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <ArrowLeft size={14} />
            <span>Chats</span>
          </button>
        </div>
      )}

      {/* DISEÑO COMPACTO (Tinkay): pestañas principales subrayadas, el resto en "Más",
          y acciones como iconos. Las cifras ARIA/Humanas/Ventas viven en Estadísticas. */}
      {vistasEnMenuLateral && pestana !== "inbox" && (
        <div
          className="ocultar-en-movil"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            minWidth: 0,
          }}
        >
          <h1
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              margin: 0,
              fontSize: "1.15rem",
              fontWeight: 600,
              color: "var(--ct-1f1c19, #1F1C19)",
              letterSpacing: "-0.01em",
            }}
          >
            {NOMBRES_VISTA_CONSOLA[pestana]}
            {conteoVistaConsola !== null && (
              <span
                style={{
                  fontSize: "0.74rem",
                  fontWeight: 600,
                  padding: "1px 8px",
                  borderRadius: "999px",
                  background: "var(--cf-efebe4, #EFEBE4)",
                  color: "var(--ct-3a3530, #3A3530)",
                }}
              >
                {conteoVistaConsola}
              </span>
            )}
          </h1>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
            {botonesActualizarConsola}
          </div>
        </div>
      )}

      {disenoCompacto && !vistasEnMenuLateral && !ocultarCabeceraModulosEnMovil && (
        <div
          className="ocultar-en-movil"
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
            borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
            minWidth: 0,
          }}
        >
          <div
            role="tablist"
            aria-label="Vistas de chats y ventas"
            style={{ display: "flex", alignItems: "flex-end", gap: "2px", flexWrap: "wrap", minWidth: 0 }}
          >
            {(
              [
                { id: "inbox", etiqueta: "Chats", n: metricas.conversacionesAbiertas },
                { id: "compras", etiqueta: "Compras", n: metricas.totalComprasWeb },
                {
                  id: "usuarios",
                  etiqueta: "Clientes",
                  n: tablero.usuariosYClientes.length || tablero.totalContactos || 0,
                },
                { id: "respuestas_rapidas", etiqueta: "Respuestas", n: respuestasRapidasCombinadas.length },
              ] as Array<{ id: PestanaPrincipal; etiqueta: string; n: number }>
            ).map((t) => {
              const activa = pestana === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  onClick={() => setPestana(t.id)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "7px",
                    minHeight: "42px",
                    padding: "0 12px",
                    border: "none",
                    borderBottom: activa ? "2px solid #1F1C19" : "2px solid transparent",
                    marginBottom: "-1px",
                    background: "transparent",
                    color: activa ? "#1F1C19" : "var(--ct-57524c, #57524C)",
                    fontFamily: "inherit",
                    fontSize: "0.875rem",
                    fontWeight: activa ? 600 : 500,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t.etiqueta}
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 600,
                      padding: "1px 7px",
                      borderRadius: "999px",
                      background: "var(--cf-efebe4, #EFEBE4)",
                      color: "var(--ct-3a3530, #3A3530)",
                    }}
                  >
                    {t.n}
                  </span>
                </button>
              );
            })}
            {(() => {
              const OTRAS: Array<{ id: PestanaPrincipal; etiqueta: string }> = [
                { id: "chat_equipo", etiqueta: "Chat del equipo" },
                { id: "simulador_ia", etiqueta: "Simulador" },
                { id: "ventas_comisiones", etiqueta: "Ventas y comisiones" },
                { id: "estadisticas_uso", etiqueta: "Estadísticas" },
              ];
              const otraActiva = OTRAS.find((o) => o.id === pestana);
              return (
                <select
                  aria-label="Más vistas"
                  value={otraActiva ? otraActiva.id : ""}
                  onChange={(e) => {
                    if (e.target.value) setPestana(e.target.value as PestanaPrincipal);
                  }}
                  style={{
                    // El ancho del <select> nativo lo fija su opción más larga; se acota
                    // para que la fila de pestañas y los iconos quepan en una línea.
                    width: otraActiva ? "auto" : "84px",
                    minHeight: "42px",
                    padding: "0 10px",
                    marginBottom: "-1px",
                    border: "none",
                    borderBottom: otraActiva ? "2px solid #1F1C19" : "2px solid transparent",
                    background: "transparent",
                    color: otraActiva ? "#1F1C19" : "var(--ct-57524c, #57524C)",
                    fontFamily: "inherit",
                    fontSize: "0.875rem",
                    fontWeight: otraActiva ? 600 : 500,
                    cursor: "pointer",
                  }}
                >
                  <option value="">Más…</option>
                  {OTRAS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.etiqueta}
                    </option>
                  ))}
                </select>
              );
            })()}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", paddingBottom: "6px", flexShrink: 0 }}>
            {botonesActualizarConsola}
          </div>
        </div>
      )}

      {/* Barra Superior Compacta de Módulos y Estado en Vivo (solo escritorio/tablet; en celular la vista queda exclusiva para chats) */}
      {!disenoCompacto && !ocultarCabeceraModulosEnMovil && (
      <div
        className="ocultar-en-movil"
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-221d1a-a100, rgba(34, 29, 26, 0.1))",
          borderRadius: "14px",
          padding: "8px 12px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
          boxShadow: "0 2px 10px rgba(34, 29, 26, 0.04)",
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
            overflowX: "visible",
            minWidth: 0,
          }}
        >
          {(
            [
              {
                id: "inbox" as const,
                etiqueta: "Bandeja de Chats",
                cortoMovil: "Chats",
                icono: Inbox,
                contador: metricas.conversacionesAbiertas,
              },
              {
                id: "chat_equipo" as const,
                etiqueta: "Chat Equipo",
                cortoMovil: "Equipo",
                icono: MessageCircle,
                contador: noLeidosChatEquipo > 0 ? noLeidosChatEquipo : undefined,
              },
              {
                id: "simulador_ia" as const,
                etiqueta: "Simulador",
                cortoMovil: "Simulador",
                icono: FlaskConical,
              },
              {
                id: "compras" as const,
                etiqueta: "Compras Web",
                cortoMovil: "Compras",
                icono: ShoppingBag,
                contador: metricas.totalComprasWeb,
              },
              {
                id: "ventas_comisiones" as const,
                etiqueta: "Ventas y Comisiones",
                cortoMovil: "Ventas",
                icono: DollarSign,
              },
              {
                id: "usuarios" as const,
                etiqueta: "Usuarios y Clientes",
                cortoMovil: "Clientes",
                icono: Users,
                contador: tablero.usuariosYClientes.length,
              },
              {
                id: "respuestas_rapidas" as const,
                etiqueta: "Respuestas Rápidas",
                cortoMovil: "Atajos '/'",
                icono: Zap,
                contador: respuestasRapidasCombinadas.length,
              },
              {
                id: "estadisticas_uso" as const,
                etiqueta: "Estadísticas de Uso",
                cortoMovil: "Estadísticas",
                icono: BarChart3,
              },
            ] as const
          ).map((tab) => {
            const Icono = tab.icono;
            const activa = pestana === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPestana(tab.id)}
                title={`Cambiar a vista ${tab.etiqueta}`}
                aria-label={tab.etiqueta}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "8px 14px",
                  minHeight: "36px",
                  borderRadius: "10px",
                  border: activa ? "1px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                  background: activa ? "#1F1C19" : "var(--cf-f8f7f4, #F8F7F4)",
                  color: activa ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                  fontSize: "0.83rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
              >
                <Icono size={14} />
                <span>{tab.etiqueta}</span>
                {"contador" in tab && typeof tab.contador === "number" && (
                  <span
                    style={{
                      padding: "1px 6px",
                      borderRadius: "999px",
                      fontSize: "0.7rem",
                      background: activa ? "rgba(255,255,255,0.2)" : "var(--cf-e6e2da, #E6E2DA)",
                      color: activa ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    }}
                  >
                    {tab.contador}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <div
            className="ocultar-en-movil"
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
              fontSize: "0.74rem",
              padding: "5px 10px",
              borderRadius: "9px",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              color: "var(--ct-57524c, #57524C)",
            }}
          >
            <span>
              ARIA: <strong style={{ color: "var(--ct-221e1b, #221E1B)" }}>{metricas.totalRespuestasAria}</strong>
            </span>
            <span style={{ color: "#D5CFC4" }}>|</span>
            <span>
              Humanas: <strong style={{ color: "var(--ct-221e1b, #221E1B)" }}>{metricas.totalIntervencionesHumanas}</strong>
            </span>
            <span style={{ color: "#D5CFC4" }}>|</span>
            <span>
              Ventas Web: <strong style={{ color: "var(--ct-221e1b, #221E1B)" }}>${metricas.montoTotalVentasUsd.toFixed(2)}</strong>
            </span>
          </div>

          {esAdminAplicacion && (
            <button
              type="button"
              className="btn-responsive-accion"
              disabled={sincronizandoFotosGoogle}
              onClick={() => void handleSincronizarFotosGoogle()}
              title="Traer fotos de perfil y nombres de tus contactos desde Google Contacts hacia los chats en vivo"
              aria-label="Fotos Google"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 11px",
                borderRadius: "9px",
                border: "1px solid var(--cb-bfdbfe, #BFDBFE)",
                background: "var(--cf-eef4ff, #EFF6FF)",
                color: "var(--ct-1e40af, #1E40AF)",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: sincronizandoFotosGoogle ? "wait" : "pointer",
              }}
            >
              {sincronizandoFotosGoogle ? <Loader2 size={14} /> : <Camera size={14} />}
              <span className="btn-texto-responsive">
                {sincronizandoFotosGoogle ? "Cargando…" : "Fotos Google"}
              </span>
            </button>
          )}

          <button
            type="button"
            className="btn-responsive-accion"
            onClick={() => void recargarTablero(false)}
            title="Sincronizar conversaciones, usuarios y compras en tiempo real"
            aria-label="Actualizar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "9px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-1f1c19, #1F1C19)",
              fontSize: "0.8rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {cargando ? <Loader2 size={14} /> : <RefreshCw size={14} />}
            <span className="btn-texto-responsive">Actualizar</span>
          </button>
        </div>
      </div>
      )}

      {tablero.usandoRespaldoHibrido && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "10px",
            background: "var(--cf-faf6ee, #FAF6EE)",
            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
            color: "var(--ct-745622, #745622)",
            fontSize: "0.8rem",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
          <span>
            <strong>Sincronización SQL pendiente:</strong> La transmisión instantánea en vivo está
            activa, pero para guardar permanentemente el historial de visitantes anónimos vuelve a
            ejecutar la versión actualizada de{" "}
            <code>20261115000007_omnicanal_chats_etiquetas_respuestas_y_ventas.sql</code> en el SQL
            Editor de Supabase
            {tablero.avisoMigracionSql ? ` (${tablero.avisoMigracionSql})` : ""}.
          </span>
        </div>
      )}

      {(mensajeInfo || errorMsg) && (
        <div
          role={errorMsg ? "alert" : "status"}
          aria-live="polite"
          style={{
            position: "fixed",
            left: "50%",
            transform: "translateX(-50%)",
            bottom:
              modoLayoutInbox === "movil"
                ? "calc(76px + env(safe-area-inset-bottom, 0px))"
                : "20px",
            width: "min(560px, calc(100vw - 24px))",
            zIndex: 9980,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            pointerEvents: "none",
          }}
        >
          {mensajeInfo && (
            <div
              style={{
                pointerEvents: "auto",
                padding: "10px 14px",
                borderRadius: "12px",
                background: "var(--cf-f2f6f3, #F2F6F3)",
                border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                color: "var(--ct-2b4a36, #2B4A36)",
                fontSize: "0.82rem",
                fontWeight: 600,
                boxShadow: "0 10px 28px rgba(15, 23, 42, 0.18)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <span>{mensajeInfo}</span>
                {/chat\s+(?:grupal\s+)?del\s+equipo/i.test(mensajeInfo) && pestana !== "chat_equipo" && (
                  <button
                    type="button"
                    onClick={() => {
                      setPestana("chat_equipo");
                      setMensajeInfo(null);
                    }}
                    title="Abrir el Chat Grupal del Equipo"
                    aria-label="Abrir Chat Equipo"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      border: "1px solid #2E6F56",
                      background: "#2E6F56",
                      color: "#FFFFFF",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <Users size={12} />
                    <span>Abrir Chat Equipo</span>
                    <ArrowUpRight size={12} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMensajeInfo(null)}
                title="Cerrar aviso"
                aria-label="Cerrar aviso"
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--ct-2b4a36, #2B4A36)",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              style={{
                pointerEvents: "auto",
                padding: "10px 14px",
                borderRadius: "12px",
                background: "var(--cf-faf2f2, #FAF2F2)",
                border: "1px solid var(--cb-e5caca, #E5CACA)",
                color: "var(--ct-8a2e2e, #8A2E2E)",
                fontSize: "0.82rem",
                fontWeight: 600,
                boxShadow: "0 10px 28px rgba(15, 23, 42, 0.18)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                title="Cerrar alerta"
                aria-label="Cerrar alerta"
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA CHAT GRUPAL DEL EQUIPO (MENCIONES @KLEBER, FOTOS Y REENVÍO)
      ===================================================================== */}
      {pestana === "chat_equipo" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setPestana("inbox")}
              title="Volver a la bandeja de Chats"
              aria-label="Volver a Chats"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                borderRadius: "999px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-221e1b, #221E1B)",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={13} />
              <span>Volver a Chats</span>
            </button>
          </div>
          <ChatEquipoInterno
            negocio={negNorm}
            embebido
            onAbrirConversacionCliente={handleAbrirConversacionDesdeEquipo}
          />
        </div>
      )}

      {/* =====================================================================
          PESTAÑA SIMULADOR (1. SIMULADOR IA SOLO TEXTO · 2. SIMULADOR ASESOR '+' Y '/')
      ===================================================================== */}
      {pestana === "simulador_ia" && (
        <SimuladorChatAriaPanel
          negocio={negNorm}
          modoInicial={
            String(vistaInicial || "").trim().toLowerCase() === "simulador_asesor" ? "asesor" : "ia"
          }
          respuestasRapidas={respuestasRapidasCombinadas}
          categoriasRespuestas={categoriasRespuestasGestionadas}
          equipo={tablero.equipo}
          usuarioActualNombre={tablero.usuarioActualNombre}
          esAdmin={esAdminAplicacion}
          onRespuestasRapidasCambiadas={(actualizadas) =>
            setTablero((prev) => ({
              ...prev,
              respuestasRapidas: actualizadas,
            }))
          }
        />
      )}

      {/* =====================================================================
          PESTAÑA 1: BANDEJA UNIFICADA ESTILO MANYCHAT (FILTROS ARRIBA + 3 COLUMNAS AMPLIAS)
      ===================================================================== */}
      {pestana === "inbox" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            // Sin título ni pestañas (vistas en el menú lateral) solo se descuenta el margen del panel.
            height:
              modoLayoutInbox === "movil"
                ? "100dvh"
                : vistasEnMenuLateral
                  ? "calc(100vh - 48px)"
                  : "calc(100vh - 132px)",
            minHeight: modoLayoutInbox === "movil" ? "100dvh" : "580px",
            background: "var(--cf-ffffff, #FFFFFF)",
            border:
              modoLayoutInbox === "movil"
                ? "none"
                : "1px solid var(--cb-221d1a-a110, rgba(34, 29, 26, 0.11))",
            borderRadius: modoLayoutInbox === "movil" ? "0px" : "16px",
            overflow: "hidden",
            boxShadow:
              modoLayoutInbox === "movil" ? "none" : "0 8px 26px rgba(34, 29, 26, 0.06)",
          }}
        >
          {/* BARRA SUPERIOR UNIFICADA DE CANALES, BÚSQUEDA, VISTAS, ETIQUETAS Y EQUIPO */}
          {(modoLayoutInbox !== "movil" || vistaMovilInbox === "lista") && (
            <div
              style={{
                background: "var(--cf-faf8f5, #FAF8F5)",
                borderBottom: "1px solid var(--cb-ece8e1, #ECE8E1)",
                padding: modoLayoutInbox === "movil" ? "8px 10px" : "8px 12px",
                display: "flex",
                flexDirection: "column",
                gap: "7px",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: modoLayoutInbox === "movil" ? "6px" : "7px",
                  flexWrap: "wrap",
                }}
              >
                {/* Fila principal de búsqueda: en celular une [☰] + [Buscador] + [Filtros] + [Limpiar] en una sola línea */}
                <div
                  style={
                    modoLayoutInbox === "movil"
                      ? {
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          flex: "1 1 100%",
                          minWidth: 0,
                          flexWrap: "nowrap",
                        }
                      : { display: "contents" }
                  }
                >
                  {modoLayoutInbox === "movil" && (
                    <button
                      type="button"
                      onClick={abrirMenuLateralMovil}
                      title="Abrir menú lateral"
                      aria-label="Abrir menú lateral"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "36px",
                        height: "36px",
                        padding: 0,
                        borderRadius: "9px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-1f1c19, #1F1C19)",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <Menu size={18} />
                    </button>
                  )}

                  {/* Buscador rápido */}
                  <div
                    style={{
                      position: "relative",
                      flex: modoLayoutInbox === "movil" ? "1 1 auto" : "0 1 215px",
                      minWidth: modoLayoutInbox === "movil" ? 0 : "140px",
                    }}
                  >
                    <Search
                      size={14}
                      style={{
                        position: "absolute",
                        left: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--ct-847d74, #847D74)",
                        pointerEvents: "none",
                      }}
                    />
                    <input
                      type="search"
                      value={busquedaInbox}
                      onChange={(e) => setBusquedaInbox(e.target.value)}
                      placeholder="Buscar chat o teléfono…"
                      style={{
                        width: "100%",
                        height: modoLayoutInbox === "movil" ? "36px" : undefined,
                        boxSizing: "border-box",
                        padding: modoLayoutInbox === "movil" ? "0 10px 0 30px" : "6px 9px 6px 29px",
                        borderRadius: modoLayoutInbox === "movil" ? "9px" : "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        fontSize: modoLayoutInbox === "movil" ? "16px" : "0.78rem",
                      }}
                    />
                  </div>

                  {(modoLayoutInbox === "movil" || disenoCompacto) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setMostrarFiltrosInbox((v) => !v)}
                        title="Mostrar filtros de canales, estado, etiquetas y asesores"
                        aria-label="Filtros"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                          minWidth: "36px",
                          height: "36px",
                          padding: cantidadFiltrosDrawerMovil > 0 ? "0 8px" : 0,
                          borderRadius: "9px",
                          border:
                            mostrarFiltrosInbox || cantidadFiltrosDrawerMovil > 0
                              ? "1px solid var(--cb-1f1c19, #1F1C19)"
                              : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: mostrarFiltrosInbox ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                          color: mostrarFiltrosInbox
                            ? "#FFFFFF"
                            : cantidadFiltrosDrawerMovil > 0
                              ? "var(--ct-1f1c19, #1F1C19)"
                              : "var(--ct-57524c, #57524C)",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        <Filter size={15} />
                        {cantidadFiltrosDrawerMovil > 0 && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              minWidth: "16px",
                              height: "16px",
                              padding: "0 4px",
                              borderRadius: "999px",
                              background: mostrarFiltrosInbox
                                ? "rgba(255,255,255,0.22)"
                                : "#1F1C19",
                              color: "#FFFFFF",
                              fontSize: "0.66rem",
                              fontWeight: 800,
                              lineHeight: 1,
                            }}
                          >
                            {cantidadFiltrosDrawerMovil}
                          </span>
                        )}
                      </button>

                      {hayFiltrosInboxActivos && (
                        <button
                          type="button"
                          onClick={limpiarFiltrosInbox}
                          title={`Limpiar filtros activos (${cantidadFiltrosInboxActivos})`}
                          aria-label="Limpiar filtros"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "36px",
                            height: "36px",
                            padding: 0,
                            borderRadius: "9px",
                            border: "1px solid #FECACA",
                            background: "#FEF2F2",
                            color: "#B91C1C",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <FunnelX size={15} />
                        </button>
                      )}
                    </>
                  )}
                  {vistasEnMenuLateral && modoLayoutInbox !== "movil" && botonesActualizarConsola}
                </div>

                {/* En escritorio/tablet los canales permanecen visibles junto al buscador */}
                {modoLayoutInbox !== "movil" && selectorCanalesOmnicanal}

                {/* Filtro rápido por estado y etiquetas (solo píldoras no vacías):
                    Alertas · Pagado Hoy · Abiertas · Reservas · Cerrado · <Resto de etiquetas> */}
                {(() => {
                  const convsAbiertasLista = tablero.conversaciones.filter(
                    (c) => c.estadoAtencion !== "CERRADO"
                  );
                  const cantAlertadas = convsAbiertasLista.filter(
                    (c) => evaluarRequiereAtencionHumanaConversacion(c, ahoraRelojMs).requiere
                  ).length;
                  const cantPagadoHoy = convsAbiertasLista.filter((c) => {
                    const fechaEnt = String(c.datosVenta?.fechaEntrega || "").trim().slice(0, 10);
                    return esConvPagada(c) && fechaEnt === hoyEcuadorIso;
                  }).length;
                  const cantReservas = convsAbiertasLista.filter((c) => {
                    const fechaEnt = String(c.datosVenta?.fechaEntrega || "").trim().slice(0, 10);
                    return esConvPagada(c) && fechaEnt !== hoyEcuadorIso;
                  }).length;
                  const cantAbiertas = metricas.conversacionesAbiertas;
                  const cantCerradas = tablero.conversaciones.filter(
                    (c) => c.estadoAtencion === "CERRADO" && esCerradoDentroDeRango(c)
                  ).length;

                  const otrasEtiquetasConConteo = etiquetasClasificacion
                    .filter((etq) => !idsEtiquetaPagado.has(etq.id))
                    .map((etq) => {
                      const conteo = idsEtiquetaSeguimiento.has(etq.id)
                        ? convsAbiertasLista.filter((c) => esConvSeguimiento(c)).length
                        : convsAbiertasLista.filter((c) =>
                            (c.etiquetasIds ?? []).includes(etq.id)
                          ).length;
                      return { etq, conteo };
                    })
                    .filter(({ etq, conteo }) => conteo > 0 || etiquetaFiltroId === etq.id);

                  const esAlertadasActiva = soloAtencionHumana;
                  const esPagadoHoyActiva =
                    !soloAtencionHumana && filtroPagoRapido === "pagado_hoy";
                  const esReservasActiva =
                    !soloAtencionHumana && filtroPagoRapido === "reservas";
                  const esCerradasActiva =
                    !soloAtencionHumana &&
                    !filtroPagoRapido &&
                    (estadoAperturaFiltro === "cerrados" || filtroIzquierdo === "cerrados");
                  const esAbiertasActiva =
                    !soloAtencionHumana &&
                    !filtroPagoRapido &&
                    !etiquetaFiltroId &&
                    !esCerradasActiva &&
                    estadoAperturaFiltro === "abiertos";

                  const mostrarAlertadas = cantAlertadas > 0 || esAlertadasActiva;
                  const mostrarPagadoHoy = cantPagadoHoy > 0 || esPagadoHoyActiva;
                  const mostrarAbiertas = cantAbiertas > 0 || esAbiertasActiva;
                  const mostrarReservas = cantReservas > 0 || esReservasActiva;
                  const mostrarCerradas = cantCerradas > 0 || esCerradasActiva;
                  if (
                    !mostrarAlertadas &&
                    !mostrarPagadoHoy &&
                    !mostrarAbiertas &&
                    !mostrarReservas &&
                    !mostrarCerradas &&
                    otrasEtiquetasConConteo.length === 0 &&
                    !hayFiltrosInboxActivos
                  ) {
                    return null;
                  }

                  return (
                    <div
                      role="tablist"
                      aria-label="Filtro rápido por estado y etiquetas"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        flexWrap: "nowrap",
                        overflowX: "auto",
                        WebkitOverflowScrolling: "touch",
                        scrollbarWidth: "none",
                        width: "100%",
                        paddingBottom: "2px",
                      }}
                    >
                      {mostrarAlertadas && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={esAlertadasActiva}
                        onClick={() => {
                          setFiltroPagoRapido(null);
                          setEtiquetaFiltroId(null);
                          if (esAlertadasActiva) {
                            setSoloAtencionHumana(false);
                            setEstadoAperturaFiltro("abiertos");
                          } else {
                            setSoloAtencionHumana(true);
                            setEstadoAperturaFiltro("abiertos");
                            if (filtroIzquierdo === "cerrados") setFiltroIzquierdo("todos");
                          }
                        }}
                        title="Ver conversaciones alertadas que requieren atención humana"
                        aria-label={`Alertas (${cantAlertadas})`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: esAlertadasActiva
                            ? "1.5px solid #EA580C"
                            : "1px solid #FDBA74",
                          background: esAlertadasActiva ? "#EA580C" : "#FFF7ED",
                          color: esAlertadasActiva ? "#FFFFFF" : "#C2410C",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <AlertTriangle size={12} />
                        <span>Alertas</span>
                        <span
                          style={{
                            padding: "1px 6px",
                            borderRadius: "999px",
                            background: esAlertadasActiva
                              ? "rgba(255,255,255,0.22)"
                              : "#FED7AA",
                            color: esAlertadasActiva ? "#FFFFFF" : "#9A3412",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          {cantAlertadas}
                        </span>
                      </button>
                      )}

                      {mostrarPagadoHoy && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={esPagadoHoyActiva}
                        onClick={() => {
                          setSoloAtencionHumana(false);
                          setEtiquetaFiltroId(null);
                          setEstadoAperturaFiltro("abiertos");
                          if (filtroIzquierdo === "cerrados") setFiltroIzquierdo("todos");
                          setFiltroPagoRapido((prev) =>
                            prev === "pagado_hoy" ? null : "pagado_hoy"
                          );
                        }}
                        title="Pedidos con pago confirmado para entrega hoy"
                        aria-label={`Pagado Hoy (${cantPagadoHoy})`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: esPagadoHoyActiva
                            ? "1.5px solid #15803D"
                            : "1px solid #86EFAC",
                          background: esPagadoHoyActiva ? "#16A34A" : "#DCFCE7",
                          color: esPagadoHoyActiva ? "#FFFFFF" : "#166534",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <span>💸 Pagado Hoy</span>
                        <span
                          style={{
                            padding: "1px 6px",
                            borderRadius: "999px",
                            background: esPagadoHoyActiva
                              ? "rgba(255,255,255,0.22)"
                              : "#BBF7D0",
                            color: esPagadoHoyActiva ? "#FFFFFF" : "#14532D",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          {cantPagadoHoy}
                        </span>
                      </button>
                      )}

                      {mostrarAbiertas && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={esAbiertasActiva}
                        onClick={() => {
                          setSoloAtencionHumana(false);
                          setFiltroPagoRapido(null);
                          setEtiquetaFiltroId(null);
                          setEstadoAperturaFiltro("abiertos");
                          if (filtroIzquierdo === "cerrados") setFiltroIzquierdo("todos");
                        }}
                        title="Ver conversaciones abiertas"
                        aria-label={`Abiertas (${cantAbiertas})`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: esAbiertasActiva
                            ? "1.5px solid #2F4737"
                            : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: esAbiertasActiva
                            ? "#2F4737"
                            : "var(--cf-ffffff, #FFFFFF)",
                          color: esAbiertasActiva ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <span>Abiertas</span>
                        <span
                          style={{
                            padding: "1px 6px",
                            borderRadius: "999px",
                            background: esAbiertasActiva
                              ? "rgba(255,255,255,0.22)"
                              : "var(--cf-f2efe9, #F2EFE9)",
                            color: esAbiertasActiva ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          {cantAbiertas}
                        </span>
                      </button>
                      )}

                      {mostrarReservas && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={esReservasActiva}
                        onClick={() => {
                          setSoloAtencionHumana(false);
                          setEtiquetaFiltroId(null);
                          setEstadoAperturaFiltro("abiertos");
                          if (filtroIzquierdo === "cerrados") setFiltroIzquierdo("todos");
                          setFiltroPagoRapido((prev) =>
                            prev === "reservas" ? null : "reservas"
                          );
                        }}
                        title="Pedidos con pago confirmado para otras fechas (reservas)"
                        aria-label={`Reservas (${cantReservas})`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: esReservasActiva
                            ? "1.5px solid #0284C7"
                            : "1px solid #7DD3FC",
                          background: esReservasActiva ? "#0284C7" : "#E0F2FE",
                          color: esReservasActiva ? "#FFFFFF" : "#0C4A6E",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <span>📅 Reservas</span>
                        <span
                          style={{
                            padding: "1px 6px",
                            borderRadius: "999px",
                            background: esReservasActiva
                              ? "rgba(255,255,255,0.22)"
                              : "#BAE6FD",
                            color: esReservasActiva ? "#FFFFFF" : "#0C4A6E",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          {cantReservas}
                        </span>
                      </button>
                      )}

                      {mostrarCerradas && (
                      <button
                        type="button"
                        role="tab"
                        aria-selected={esCerradasActiva}
                        onClick={() => {
                          setSoloAtencionHumana(false);
                          setFiltroPagoRapido(null);
                          setEtiquetaFiltroId(null);
                          setEstadoAperturaFiltro("cerrados");
                          setFiltroIzquierdo("cerrados");
                        }}
                        title="Ver conversaciones cerradas"
                        aria-label={`Cerrado (${cantCerradas})`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: esCerradasActiva
                            ? "1.5px solid #1F1C19"
                            : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: esCerradasActiva
                            ? "#1F1C19"
                            : "var(--cf-ffffff, #FFFFFF)",
                          color: esCerradasActiva ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <DoorClosed size={12} />
                        <span>Cerrado</span>
                        <span
                          style={{
                            padding: "1px 6px",
                            borderRadius: "999px",
                            background: esCerradasActiva
                              ? "rgba(255,255,255,0.22)"
                              : "var(--cf-f2efe9, #F2EFE9)",
                            color: esCerradasActiva ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          {cantCerradas}
                        </span>
                      </button>
                      )}

                      {otrasEtiquetasConConteo.map(({ etq, conteo }) => {
                        const activa =
                          !soloAtencionHumana &&
                          !filtroPagoRapido &&
                          etiquetaFiltroId === etq.id;
                        const esSeg = idsEtiquetaSeguimiento.has(etq.id);
                        const bgInactivo = esSeg ? "#FEF9C3" : `${etq.color}18`;
                        const borderInactivo = esSeg ? "#FDE047" : `${etq.color}48`;
                        const colorInactivo = esSeg ? "#854D0E" : etq.color;
                        const bgActivo = esSeg ? "#CA8A04" : etq.color;
                        return (
                          <button
                            key={etq.id}
                            type="button"
                            role="tab"
                            aria-selected={activa}
                            onClick={() => {
                              setSoloAtencionHumana(false);
                              setFiltroPagoRapido(null);
                              setEstadoAperturaFiltro("abiertos");
                              if (filtroIzquierdo === "cerrados") setFiltroIzquierdo("todos");
                              setEtiquetaFiltroId((prev) =>
                                prev === etq.id ? null : etq.id
                              );
                            }}
                            title={`Filtrar por etiqueta ${etq.nombre}`}
                            aria-label={`${etq.nombre} (${conteo})`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "5px 11px",
                              borderRadius: "999px",
                              border: activa
                                ? `1.5px solid ${bgActivo}`
                                : `1px solid ${borderInactivo}`,
                              background: activa ? bgActivo : bgInactivo,
                              color: activa ? "#FFFFFF" : colorInactivo,
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                            }}
                          >
                            <span>
                              {etq.icono ? `${etq.icono} ` : ""}
                              {etq.nombre}
                            </span>
                            <span
                              style={{
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: activa
                                  ? "rgba(255,255,255,0.22)"
                                  : esSeg
                                    ? "#FEF08A"
                                    : `${etq.color}28`,
                                color: activa ? "#FFFFFF" : colorInactivo,
                                fontSize: "0.68rem",
                                fontWeight: 800,
                              }}
                            >
                              {conteo}
                            </span>
                          </button>
                        );
                      })}

                      <style>{`@keyframes destelloBtnChatEquipo{0%,100%{background:#059669;color:#FFFFFF;border-color:#047857;box-shadow:0 0 0 0 rgba(16,185,129,0.75)}50%{background:#D97706;color:#FFFFFF;border-color:#B45309;box-shadow:0 0 0 7px rgba(245,158,11,0)}}.btn-chat-equipo-destello{animation:destelloBtnChatEquipo 1.15s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.btn-chat-equipo-destello{animation:none}}`}</style>
                      <button
                        type="button"
                        className={noLeidosChatEquipo > 0 ? "btn-chat-equipo-destello" : undefined}
                        onClick={() => {
                          setNoLeidosChatEquipo(0);
                          setPestana("chat_equipo");
                        }}
                        title={
                          noLeidosChatEquipo > 0
                            ? `Tienes ${noLeidosChatEquipo} mensaje(s) nuevo(s) en el Chat Grupal del Equipo`
                            : "Abrir Chat Grupal del Equipo (menciones @kleber, @taller y mensajes compartidos)"
                        }
                        aria-label={
                          noLeidosChatEquipo > 0
                            ? `Chat equipo (${noLeidosChatEquipo} sin leer)`
                            : "Chat equipo"
                        }
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 10px",
                          borderRadius: "999px",
                          border:
                            noLeidosChatEquipo > 0
                              ? "1.5px solid #047857"
                              : "1px solid #C6DFD2",
                          background: noLeidosChatEquipo > 0 ? "#059669" : "#ECFDF3",
                          color: noLeidosChatEquipo > 0 ? "#FFFFFF" : "#1B5E42",
                          fontSize: "0.73rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                          marginLeft: "auto",
                        }}
                      >
                        <Users size={12} />
                        <span>Chat equipo</span>
                        {noLeidosChatEquipo > 0 && (
                          <span
                            style={{
                              minWidth: "18px",
                              height: "18px",
                              padding: "0 5px",
                              borderRadius: "999px",
                              background: "#EF4444",
                              color: "#FFFFFF",
                              fontSize: "0.68rem",
                              fontWeight: 900,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              border: "1.5px solid #FFFFFF",
                            }}
                          >
                            {noLeidosChatEquipo > 99 ? "99+" : noLeidosChatEquipo}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setModoSeleccionMasiva((v) => !v);
                          setSeleccionMasiva({});
                          setMenuMasivo(null);
                        }}
                        title="Seleccionar varios chats para abrir, cerrar, reiniciar IA, marcar no leído o etiquetar"
                        aria-pressed={modoSeleccionMasiva}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 10px",
                          borderRadius: "999px",
                          border: modoSeleccionMasiva ? "1px solid #221E1B" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                          background: modoSeleccionMasiva ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                          color: modoSeleccionMasiva ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                          fontSize: "0.73rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        <Check size={12} />
                        <span>{modoSeleccionMasiva ? "Cancelar" : "Seleccionar"}</span>
                      </button>

                      {hayFiltrosInboxActivos && (
                        <button
                          type="button"
                          onClick={limpiarFiltrosInbox}
                          title={`Limpiar todos los filtros activos (${cantidadFiltrosInboxActivos})`}
                          aria-label="Limpiar filtros"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "5px 10px",
                            borderRadius: "999px",
                            border: "1px solid #FECACA",
                            background: "#FEF2F2",
                            color: "#B91C1C",
                            fontSize: "0.73rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                            
                          }}
                        >
                          <FunnelX size={12} />
                          <span>Limpiar ({cantidadFiltrosInboxActivos})</span>
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Controles de Bandeja, Canales (móvil), No Leído, Etiquetas y Equipo */}
                {((modoLayoutInbox !== "movil" && !disenoCompacto) || mostrarFiltrosInbox) && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      flexWrap: "wrap",
                      flex: modoLayoutInbox === "movil" ? "1 1 100%" : "1 1 auto",
                    }}
                  >
                    {/* En celular, los filtros por canales viven dentro del panel de filtros */}
                    {modoLayoutInbox === "movil" && (
                      <div style={{ width: "100%" }}>{selectorCanalesOmnicanal}</div>
                    )}
                    {/* Vista / Cola de atención */}
                    <SelectConBuscador
                      value={
                        filtroIzquierdo === "todos" && estadoAperturaFiltro === "todos"
                          ? "todos_historial"
                          : filtroIzquierdo
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "todos_historial") {
                          setFiltroIzquierdo("todos");
                          setEstadoAperturaFiltro("todos");
                        } else if (val === "cerrados") {
                          setFiltroIzquierdo("cerrados");
                          setEstadoAperturaFiltro("cerrados");
                        } else {
                          setFiltroIzquierdo(val as FiltroBandejaIzquierda);
                          setEstadoAperturaFiltro("abiertos");
                        }
                      }}
                      aria-label="Vista de bandeja"
                      style={{
                        padding: "5px 8px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-221e1b, #221E1B)",
                      }}
                    >
                      <option value="todos">Abiertos ({metricas.conversacionesAbiertas})</option>
                      <option value="no_asignado">Sin asignar ({metricas.sinAsignar})</option>
                      <option value="mios">Asignado a mí</option>
                      <option value="escalados">
                        Requiere humano ({metricas.escaladasHumano})
                      </option>
                      <option value="ia_activa">IA ARIA ({metricas.atendidasPorIa})</option>
                      <option value="recordatorios">
                        Recordatorios ({metricas.conRecordatorio})
                      </option>
                      {puedeVerFiltroPersonales && (
                        <option value="privados">
                          🔒 Privados (
                          {
                            tablero.conversaciones.filter(
                              (c) =>
                                c.visibilidad === "SOLO_ADMIN" || c.visibilidad === "SOLO_TITULAR"
                            ).length
                          }
                          )
                        </option>
                      )}
                      <option value="cerrados">
                        Cerrados (
                        {
                          tablero.conversaciones.filter(
                            (c) => c.estadoAtencion === "CERRADO" && esCerradoDentroDeRango(c)
                          ).length
                        }
                        )
                      </option>
                      <option value="todos_historial">
                        Todos ({metricas.totalConversaciones})
                      </option>
                    </SelectConBuscador>

                    {/* Días atrás para chats cerrados (por defecto 3 días) */}
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        color: "var(--ct-57524c, #57524C)",
                      }}
                    >
                      <span>Cerrados:</span>
                      <select
                        value={diasAtrasCerrados}
                        onChange={(e) => setDiasAtrasCerrados(Number(e.target.value))}
                        aria-label="Días atrás para mostrar chats cerrados"
                        title="Rango de días atrás para mostrar chats cerrados según su último mensaje"
                        style={{
                          padding: "5px 8px",
                          borderRadius: "8px",
                          border:
                            diasAtrasCerrados !== 3
                              ? "1px solid #1F1C19"
                              : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          fontSize: "0.74rem",
                          fontWeight: 600,
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-221e1b, #221E1B)",
                          fontFamily: "inherit",
                          cursor: "pointer",
                        }}
                      >
                        <option value={1}>Último 1 día</option>
                        <option value={3}>Últimos 3 días</option>
                        <option value={7}>Últimos 7 días</option>
                        <option value={15}>Últimos 15 días</option>
                        <option value={30}>Últimos 30 días</option>
                        <option value={90}>Últimos 90 días</option>
                        <option value={0}>Todos</option>
                      </select>
                    </label>

                    {/* Selector de Línea WhatsApp cuando hay múltiples celulares conectados */}
                    {(tablero.lineasWhatsapp?.length ?? 0) > 1 && (
                      <select
                        value={lineaWhatsappFiltroId}
                        onChange={(e) => setLineaWhatsappFiltroId(e.target.value)}
                        aria-label="Filtrar por teléfono WhatsApp"
                        title="Filtrar conversaciones por celular WhatsApp conectado"
                        style={{
                          padding: "5px 8px",
                          borderRadius: "8px",
                          border: lineaWhatsappFiltroId ? "1px solid #1D4ED8" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          fontSize: "0.74rem",
                          fontWeight: 600,
                          background: lineaWhatsappFiltroId ? "var(--cf-eef4ff, #EEF4FF)" : "var(--cf-ffffff, #FFFFFF)",
                          color: lineaWhatsappFiltroId ? "var(--ct-1d4ed8, #1D4ED8)" : "var(--ct-221e1b, #221E1B)",
                        }}
                      >
                        <option value="">📱 Todas las líneas</option>
                        {(tablero.lineasWhatsapp ?? []).map((lw) => {
                          const dig = String(lw.numeroE164 || "").replace(/\D+/g, "");
                          const ult4 = dig.length >= 4 ? ` · ···${dig.slice(-4)}` : "";
                          return (
                            <option key={lw.id} value={lw.id}>
                              {lw.nombre}{ult4} ({lw.iaDesconocidosActiva ? "Auto" : "Manual"})
                            </option>
                          );
                        })}
                      </select>
                    )}

                    {/* Toggle No Leído */}
                    <button
                      type="button"
                      onClick={() => setSoloNoLeidos((v) => !v)}
                      title="Filtrar únicamente conversaciones con mensajes no leídos"
                      aria-label="No leído"
                      style={{
                        padding: "5px 9px",
                        borderRadius: "8px",
                        border: soloNoLeidos ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: soloNoLeidos ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                        color: soloNoLeidos ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      No leído
                    </button>

                    {/* Toggle rápido Chats Personales (Privados) */}
                    {puedeVerFiltroPersonales && (() => {
                      const cantPrivados = tablero.conversaciones.filter(
                        (c) =>
                          c.estadoAtencion !== "CERRADO" &&
                          (c.visibilidad === "SOLO_ADMIN" || c.visibilidad === "SOLO_TITULAR")
                      ).length;
                      const activoPrivados = filtroIzquierdo === "privados";
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setFiltroIzquierdo((prev) => (prev === "privados" ? "todos" : "privados"))
                          }
                          title="Ver únicamente tus chats personales (ocultos para los demás usuarios)"
                          aria-label="Chats Personales"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "5px 9px",
                            borderRadius: "8px",
                            border: activoPrivados
                              ? "1px solid #6B21A8"
                              : "1px solid var(--cb-ddd6fe, #DDD6FE)",
                            background: activoPrivados
                              ? "#6B21A8"
                              : "var(--cf-faf5ff, #FAF5FF)",
                            color: activoPrivados
                              ? "#FFFFFF"
                              : "var(--ct-6b21a8, #6B21A8)",
                            fontSize: "0.74rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <Lock size={12} />
                          <span>Personales{cantPrivados > 0 ? ` (${cantPrivados})` : ""}</span>
                        </button>
                      );
                    })()}

                    {/* Botón rápido Atención Humana (pregunta repetida, horario específico, >10 km, escalados) */}
                    {(() => {
                      const cantHumano = tablero.conversaciones.filter(
                        (c) =>
                          c.estadoAtencion !== "CERRADO" &&
                          evaluarRequiereAtencionHumanaConversacion(c).requiere
                      ).length;
                      return (
                        <button
                          type="button"
                          onClick={() => setSoloAtencionHumana((prev) => !prev)}
                          title="Filtrar chats que requieren atención humana (pregunta repetida, hora específica, entrega >10 km)"
                          aria-label="Atención humana"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "5px 9px",
                            borderRadius: "8px",
                            border: soloAtencionHumana
                              ? "1px solid #EA580C"
                              : cantHumano > 0
                                ? "1px solid #FDBA74"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: soloAtencionHumana
                              ? "#EA580C"
                              : cantHumano > 0
                                ? "#FFF7ED"
                                : "var(--cf-ffffff, #FFFFFF)",
                            color: soloAtencionHumana
                              ? "#FFFFFF"
                              : cantHumano > 0
                                ? "#C2410C"
                                : "var(--ct-57524c, #57524C)",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <AlertTriangle size={12} />
                          <span>Atención humana{cantHumano > 0 ? ` (${cantHumano})` : ""}</span>
                        </button>
                      );
                    })()}

                    {/* Filtro por Etiqueta de Clasificación */}
                    <SelectConBuscador
                      value={etiquetaFiltroId || ""}
                      onChange={(e) => setEtiquetaFiltroId(e.target.value || null)}
                      aria-label="Filtrar por etiqueta"
                      style={{
                        padding: "5px 8px",
                        borderRadius: "8px",
                        border: etiquetaFiltroId ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.75rem",
                        fontWeight: etiquetaFiltroId ? 700 : 500,
                        background: etiquetaFiltroId ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-221e1b, #221E1B)",
                        maxWidth: "175px",
                      }}
                    >
                      <option value="">Etiquetas (Todas)</option>
                      {etiquetasClasificacion.map((etq) => (
                        <option key={etq.id} value={etq.id}>
                          {etq.nombre}
                        </option>
                      ))}
                    </SelectConBuscador>

                    {/* Filtro por Asesor / Operador */}
                    <SelectConBuscador
                      value={vendedorFiltroId || ""}
                      onChange={(e) => setVendedorFiltroId(e.target.value || null)}
                      aria-label="Filtrar por asesor"
                      style={{
                        padding: "5px 8px",
                        borderRadius: "8px",
                        border: vendedorFiltroId ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.75rem",
                        fontWeight: vendedorFiltroId ? 700 : 500,
                        background: vendedorFiltroId ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-221e1b, #221E1B)",
                        maxWidth: "165px",
                      }}
                    >
                      <option value="">Equipo ({tablero.equipo.length})</option>
                      {tablero.equipo.map((m) => (
                        <option key={m.usuarioId} value={m.usuarioId}>
                          {m.usuarioId === tablero.usuarioActualId
                            ? `Tú (${m.nombre.split(" ")[0]})`
                            : m.nombre}{" "}
                          ({m.chatsActivos})
                        </option>
                      ))}
                    </SelectConBuscador>

                    {/* Botón rápido para limpiar todos los filtros activos (móvil, tablet y escritorio) */}
                    <button
                      type="button"
                      disabled={!hayFiltrosInboxActivos}
                      onClick={limpiarFiltrosInbox}
                      title={
                        hayFiltrosInboxActivos
                          ? `Limpiar filtros activos (${cantidadFiltrosInboxActivos})`
                          : "No hay filtros activos por limpiar"
                      }
                      aria-label="Limpiar filtros"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "5px",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        border: hayFiltrosInboxActivos
                          ? "1px solid #FECACA"
                          : "1px solid var(--cb-e6e2da, #E6E2DA)",
                        background: hayFiltrosInboxActivos
                          ? "#FEF2F2"
                          : "var(--cf-faf8f5, #FAF8F5)",
                        color: hayFiltrosInboxActivos
                          ? "#B91C1C"
                          : "var(--ct-9a938a, #9A938A)",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        cursor: hayFiltrosInboxActivos ? "pointer" : "default",
                        opacity: hayFiltrosInboxActivos ? 1 : 0.65,
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      <FunnelX size={13} />
                      <span>
                        Limpiar filtros
                        {hayFiltrosInboxActivos ? ` (${cantidadFiltrosInboxActivos})` : ""}
                      </span>
                    </button>

                    {/* Botón Administrar Etiquetas — Exclusivo para Administrador y Operador */}
                    {Boolean(tablero.esAdminEtiquetas) && (
                      <button
                        type="button"
                        className="btn-responsive-accion"
                        onClick={() => setModalEtiquetasAbierto(true)}
                        title="Administrar etiquetas de clasificación de chats y clientes (Crear, editar, eliminar)"
                        aria-label="Etiquetas"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "5px 10px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-1f1c19, #1F1C19)",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          marginLeft: modoLayoutInbox === "desktop" ? "auto" : undefined,
                        }}
                      >
                        <Settings2 size={13} />
                        <span className="btn-texto-responsive">Etiquetas</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ÁREA PRINCIPAL DE 3 COLUMNAS (LISTA DE CHATS | TIMELINE EN VIVO | CAMPOS DE VENTA & FICHA) */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: "grid",
              gridTemplateColumns:
                modoLayoutInbox === "desktop"
                  ? [
                      "286px",
                      "minmax(350px, 1fr)",
                      fichaDerechaDesktop ? "324px" : null,
                    ]
                      .filter(Boolean)
                      .join(" ")
                  : modoLayoutInbox === "tablet"
                    ? "262px minmax(0, 1fr)"
                    : "minmax(0, 1fr)",
            }}
          >
            {/* COLUMNA 1: LISTA DE CONVERSACIONES CON ÍCONO DE CANAL (SIN TEXTO DE CANAL) */}
            <div
              style={{
                borderRight: modoLayoutInbox !== "movil" ? "1px solid var(--cb-ece8e1, #ECE8E1)" : "none",
                display:
                  modoLayoutInbox !== "movil" || vistaMovilInbox === "lista" ? "flex" : "none",
                flexDirection: "column",
                background: "var(--cf-ffffff, #FFFFFF)",
                minWidth: 0,
                minHeight: 0,
              }}
            >
              {modoLayoutInbox === "movil" &&
                vistaMovilInbox === "lista" &&
                (pullOffsetPx > 0 || refrescandoPull) && (
                  <div
                    style={{
                      height: `${Math.max(refrescandoPull ? 44 : 0, pullOffsetPx)}px`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "7px",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                      borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      overflow: "hidden",
                      transition: refrescandoPull ? "height 160ms ease" : "none",
                      flexShrink: 0,
                    }}
                  >
                    <RefreshCw size={14} />
                    <span>
                      {refrescandoPull
                        ? "Actualizando conversaciones…"
                        : pullOffsetPx >= 46
                          ? "Suelta para actualizar"
                          : "Desliza hacia abajo para actualizar"}
                    </span>
                  </div>
                )}

              <div
                ref={scrollListaRef}
                onTouchStart={iniciarPullMovil}
                onTouchMove={moverPullMovil}
                onTouchEnd={() => void finalizarPullMovil()}
                style={{
                  flex: 1,
                  overflowY: "auto",
                  overscrollBehaviorY: "contain",
                }}
              >
                <style>{`@keyframes brilloFranjaAlertaChat{0%,100%{opacity:1;box-shadow:-2px 0 6px rgba(234,88,12,.35);background-position:0 0}50%{opacity:.55;box-shadow:-4px 0 16px rgba(249,115,22,.9);background-position:0 100%}}.franja-alerta-chat{animation:brilloFranjaAlertaChat 1.2s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.franja-alerta-chat{animation:none}}`}</style>
                {modoSeleccionMasiva && (() => {
                  const cantSel = Object.keys(seleccionMasiva).length;
                  const todosSel =
                    gruposClientesFiltrados.length > 0 &&
                    gruposClientesFiltrados.every((g) => Boolean(seleccionMasiva[g.claveGrupo]));
                  const estiloBtn: React.CSSProperties = {
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "4px 8px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-221e1b, #221E1B)",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    cursor: cantSel > 0 && !procesandoMasivo ? "pointer" : "not-allowed",
                    opacity: cantSel > 0 && !procesandoMasivo ? 1 : 0.5,
                    whiteSpace: "nowrap",
                  };
                  const deshabilitado = cantSel === 0 || procesandoMasivo;
                  return (
                    <div
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 5,
                        background: "var(--cf-f8f7f4, #F8F7F4)",
                        borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        padding: "8px 10px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <label
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={todosSel}
                            onChange={() => {
                              if (todosSel) {
                                setSeleccionMasiva({});
                              } else {
                                const nuevo: Record<string, string[]> = {};
                                for (const g of gruposClientesFiltrados) {
                                  nuevo[g.claveGrupo] = g.conversaciones.map((c) => c.id);
                                }
                                setSeleccionMasiva(nuevo);
                              }
                            }}
                          />
                          {cantSel > 0 ? `${cantSel} seleccionado${cantSel === 1 ? "" : "s"}` : "Seleccionar todos"}
                        </label>
                        {procesandoMasivo && <Loader2 size={13} className="animate-spin" />}
                        <button
                          type="button"
                          onClick={() => {
                            setModoSeleccionMasiva(false);
                            setSeleccionMasiva({});
                            setMenuMasivo(null);
                          }}
                          title="Salir de la selección"
                          aria-label="Salir de la selección"
                          style={{
                            marginLeft: "auto",
                            border: "none",
                            background: "transparent",
                            cursor: "pointer",
                            color: "var(--ct-57524c, #57524C)",
                            display: "inline-flex",
                          }}
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                        <button type="button" disabled={deshabilitado} style={estiloBtn} onClick={() => void ejecutarAccionMasiva("ABRIR")} title="Reabrir los chats cerrados seleccionados">
                          Abrir
                        </button>
                        <button type="button" disabled={deshabilitado} style={estiloBtn} onClick={() => setMenuMasivo((m) => (m === "cerrar" ? null : "cerrar"))} title="Cerrar con un motivo">
                          <DoorClosed size={12} /> Cerrar ▾
                        </button>
                        <button type="button" disabled={deshabilitado} style={estiloBtn} onClick={() => void ejecutarAccionMasiva("REINICIAR_IA")} title="Volver a activar a Carolina (IA) en los chats seleccionados">
                          <Play size={12} /> Reiniciar IA
                        </button>
                        <button type="button" disabled={deshabilitado} style={estiloBtn} onClick={() => void ejecutarAccionMasiva("NO_LEIDO")} title="Marcar como no leído">
                          <MailWarning size={12} /> No leído
                        </button>
                        <button type="button" disabled={deshabilitado} style={estiloBtn} onClick={() => setMenuMasivo((m) => (m === "etiquetar" ? null : "etiquetar"))} title="Agregar una etiqueta">
                          <Tag size={12} /> Etiquetar ▾
                        </button>
                      </div>
                      {menuMasivo === "cerrar" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                          {MOTIVOS_CIERRE_OMNICANAL.map((mot) => (
                            <button
                              key={mot.codigo}
                              type="button"
                              disabled={deshabilitado}
                              onClick={() => void ejecutarAccionMasiva("CERRAR", mot.codigo)}
                              style={{
                                textAlign: "left",
                                padding: "5px 8px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                background: mot.fondo,
                                color: mot.color,
                                fontSize: "0.71rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {mot.icono} {mot.etiqueta}
                            </button>
                          ))}
                        </div>
                      )}
                      {menuMasivo === "etiquetar" && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                          {tablero.etiquetas.length === 0 && (
                            <span style={{ fontSize: "0.7rem", color: "var(--ct-847d74, #847D74)" }}>
                              No hay etiquetas creadas.
                            </span>
                          )}
                          {tablero.etiquetas.map((etq) => (
                            <button
                              key={etq.id}
                              type="button"
                              disabled={deshabilitado}
                              onClick={() => void ejecutarAccionMasiva("ETIQUETAR", etq.id)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "3px 8px",
                                borderRadius: "999px",
                                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                fontSize: "0.7rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              <span style={{ width: "7px", height: "7px", borderRadius: "999px", background: etq.color }} />
                              {etq.nombre}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {conversacionesFiltradas.length === 0 ? (
                  <div
                    style={{
                      padding: "32px 18px",
                      textAlign: "center",
                      color: "var(--ct-847d74, #847D74)",
                      fontSize: "0.82rem",
                      lineHeight: 1.5,
                    }}
                  >
                    <MessageSquare
                      size={28}
                      style={{ margin: "0 auto 8px", opacity: 0.45, display: "block" }}
                    />
                    <strong>Sin conversaciones en este filtro</strong>
                    <p style={{ margin: "6px 0 0", fontSize: "0.76rem" }}>
                      Prueba cambiando el canal o el filtro superior para ver más chats.
                    </p>
                    {hayFiltrosInboxActivos && (
                      <button
                        type="button"
                        onClick={limpiarFiltrosInbox}
                        title="Restablecer todos los filtros de la bandeja"
                        aria-label="Limpiar filtros"
                        style={{
                          marginTop: "12px",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 12px",
                          borderRadius: "8px",
                          border: "1px solid #FECACA",
                          background: "#FEF2F2",
                          color: "#B91C1C",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <FunnelX size={13} />
                        <span>Limpiar filtros</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                  {gruposClientesEnVentana.map((grupo) => {
                    const conv = grupo.conversacionPrincipal;
                    const seleccionada = grupo.conversaciones.some(
                      (c) => c.id === conversacionActivaId
                    );
                    const convActivaEnGrupo =
                      grupo.conversaciones.find((c) => c.id === conversacionActivaId) ?? conv;
                    const tieneNoLeidos = grupo.noLeidosTotal > 0;
                    const etiquetasGrupo = grupo.etiquetasIds
                      .map((etqId) => mapaEtiquetas.get(etqId))
                      .filter((etq): etq is EtiquetaOmnicanal => Boolean(etq));
                    const esEntregadoGrupo = etiquetasGrupo.some(
                      (e) => e.slug === "entregado" || e.nombre.toLowerCase() === "entregado"
                    );
                    const esPagadoGrupo =
                      !esEntregadoGrupo &&
                      (grupo.conversaciones.some((c) => {
                        const dv = c.datosVenta;
                        return (
                          String(dv?.estadoCobro || "").toUpperCase() === "PAGADO" ||
                          Boolean(String(dv?.pagoConfirmadoEn || "").trim())
                        );
                      }) ||
                        etiquetasGrupo.some(
                          (e) => e.slug === "pagado" || e.nombre.toLowerCase() === "pagado"
                        ));
                    const tieneDireccionGrupo = grupo.conversaciones.some((c) => {
                      const dv = c.datosVenta;
                      return Boolean(
                        String(dv?.ubicacionUrl || "").trim() ||
                          String(dv?.direccionReferencia || "").trim() ||
                          String(dv?.sector || "").trim()
                      );
                    });
                    const esSeguimientoGrupo =
                      !esEntregadoGrupo &&
                      !esPagadoGrupo &&
                      (tieneDireccionGrupo ||
                        etiquetasGrupo.some(
                          (e) => e.slug === "seguimiento" || e.nombre.toLowerCase() === "seguimiento"
                        ));
                    const etiquetasVisiblesBase = esEntregadoGrupo
                      ? etiquetasGrupo.filter(
                          (e) =>
                            e.slug !== "pagado" &&
                            e.nombre.toLowerCase() !== "pagado"
                        )
                      : [...etiquetasGrupo];
                    if (
                      esPagadoGrupo &&
                      !etiquetasVisiblesBase.some(
                        (e) => e.slug === "pagado" || e.nombre.toLowerCase() === "pagado"
                      )
                    ) {
                      const etqPag = etiquetasClasificacion.find(
                        (e) => e.slug === "pagado" || e.nombre.toLowerCase() === "pagado"
                      );
                      etiquetasVisiblesBase.unshift(
                        etqPag ?? {
                          id: "__auto-pagado__",
                          slug: "pagado",
                          nombre: "Pagado",
                          color: "#16A34A",
                          icono: "💸",
                          orden: 2,
                        }
                      );
                    }
                    if (
                      esSeguimientoGrupo &&
                      !etiquetasVisiblesBase.some(
                        (e) => e.slug === "seguimiento" || e.nombre.toLowerCase() === "seguimiento"
                      )
                    ) {
                      const etqSeg = etiquetasClasificacion.find(
                        (e) => e.slug === "seguimiento" || e.nombre.toLowerCase() === "seguimiento"
                      );
                      etiquetasVisiblesBase.unshift(
                        etqSeg ?? {
                          id: "__auto-seguimiento__",
                          slug: "seguimiento",
                          nombre: "Seguimiento",
                          color: "#CA8A04",
                          icono: "📢",
                          orden: 1,
                        }
                      );
                    }
                    const etiquetasVisibles = etiquetasVisiblesBase.slice(0, 3);
                    const esMulticanal = grupo.conversaciones.length > 1;
                    const alertaHumanaGrupo =
                      grupo.conversaciones
                        .map((c) => evaluarRequiereAtencionHumanaConversacion(c))
                        .find((a) => a.requiere) ?? null;
                    const marcadoMasivo = Boolean(seleccionMasiva[grupo.claveGrupo]);
                    const alternarSeleccionGrupo = () => {
                      setSeleccionMasiva((prev) => {
                        const nuevo = { ...prev };
                        if (nuevo[grupo.claveGrupo]) delete nuevo[grupo.claveGrupo];
                        else nuevo[grupo.claveGrupo] = grupo.conversaciones.map((c) => c.id);
                        return nuevo;
                      });
                    };

                    return (
                      <div
                        key={grupo.claveGrupo}
                        onPointerDown={() => {
                          if (!modoSeleccionMasiva) precargarMensajesChat(convActivaEnGrupo.id);
                        }}
                        onClick={() => {
                          if (modoSeleccionMasiva) {
                            alternarSeleccionGrupo();
                            return;
                          }
                          setConversacionActivaId(convActivaEnGrupo.id);
                          setMostrarFichaTablet(false);
                          setVistaMovilInbox("chat");
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            if (modoSeleccionMasiva) {
                              e.preventDefault();
                              alternarSeleccionGrupo();
                              return;
                            }
                            setConversacionActivaId(convActivaEnGrupo.id);
                            setMostrarFichaTablet(false);
                            setVistaMovilInbox("chat");
                          }
                        }}
                        aria-current={seleccionada ? "true" : undefined}
                        style={{
                          padding: alertaHumanaGrupo
                            ? modoLayoutInbox === "movil"
                              ? "10px 22px 10px 12px"
                              : "10px 18px 10px 12px"
                            : "10px 12px",
                          borderTop: seleccionada
                            ? "1px solid #7DD3FC"
                            : "none",
                          borderBottom: seleccionada
                            ? "1px solid #7DD3FC"
                            : esPagadoGrupo
                              ? "1px solid #BBF7D0"
                              : esSeguimientoGrupo
                                ? "1px solid #FEF08A"
                                : "1px solid var(--cb-f4f2ee, #F4F2EE)",
                          background: seleccionada
                            ? "#E0F2FE"
                            : esPagadoGrupo
                              ? "#ECFDF5"
                              : esSeguimientoGrupo
                                ? "#FEFCE8"
                                : alertaHumanaGrupo
                                  ? "#FFFBF5"
                                  : tieneNoLeidos
                                    ? "var(--cf-f8f7f4, #F8F7F4)"
                                    : "var(--cf-ffffff, #FFFFFF)",
                          borderLeft: seleccionada
                            ? "4px solid #0284C7"
                            : esPagadoGrupo
                              ? "4px solid #16A34A"
                              : esSeguimientoGrupo
                                ? "4px solid #EAB308"
                                : tieneNoLeidos
                                  ? "4px solid var(--cb-a39d94, #A39D94)"
                                  : "4px solid transparent",
                          boxShadow: seleccionada
                            ? "inset 0 0 0 1px rgba(2, 132, 199, 0.16)"
                            : "none",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "10px",
                          position: "relative",
                          transition: "background 0.15s ease, border-color 0.15s ease",
                        }}
                      >
                        {alertaHumanaGrupo && (
                          <span
                            className="franja-alerta-chat"
                            title={`Requiere Atención Humana: ${alertaHumanaGrupo.motivo}`}
                            aria-label={`Requiere atención humana: ${alertaHumanaGrupo.motivo}`}
                            style={{
                              position: "absolute",
                              top: 0,
                              right: 0,
                              bottom: 0,
                              width: modoLayoutInbox === "movil" ? "14px" : "10px",
                              background: "linear-gradient(180deg, #F97316 0%, #EA580C 50%, #F97316 100%)",
                              backgroundSize: "100% 200%",
                            }}
                          />
                        )}
                        {modoSeleccionMasiva && (
                          <input
                            type="checkbox"
                            checked={marcadoMasivo}
                            onChange={alternarSeleccionGrupo}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Seleccionar chat de ${grupo.nombreMostrado}`}
                            style={{ marginTop: "12px", width: "16px", height: "16px", flexShrink: 0, cursor: "pointer" }}
                          />
                        )}
                        <div
                          style={{
                            borderRadius: "999px",
                            flexShrink: 0,
                            boxShadow: seleccionada ? "0 0 0 2.5px #0284C7" : "none",
                            transition: "box-shadow 0.15s ease",
                          }}
                        >
                          <AvatarConCanalOmnicanal
                            nombre={grupo.nombreMostrado}
                            canal={convActivaEnGrupo.canal}
                            fotoUrl={convActivaEnGrupo.remitenteFotoUrl || conv.remitenteFotoUrl}
                            size={38}
                          />
                        </div>

                        <div
                          style={{
                            flex: 1,
                            minWidth: 0,
                            display: "flex",
                            flexDirection: "column",
                            gap: "3px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                minWidth: 0,
                              }}
                            >
                                {seleccionada && (
                                  <span
                                    title="Conversación abierta actualmente"
                                    style={{
                                      width: "7px",
                                      height: "7px",
                                      borderRadius: "999px",
                                      background: "#0284C7",
                                      boxShadow: "0 0 0 2px rgba(2, 132, 199, 0.25)",
                                      flexShrink: 0,
                                    }}
                                  />
                                )}
                                <strong
                                  title={`${grupo.nombreMostrado}${grupo.telefonoEstandar ? ` (${grupo.telefonoEstandar})` : ""}`}
                                  style={{
                                    fontSize: "0.83rem",
                                    fontWeight: seleccionada || tieneNoLeidos ? 800 : 600,
                                    color: seleccionada
                                      ? "#0C4A6E"
                                      : "var(--ct-221e1b, #221E1B)",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {formatearNombreVisibleChat(
                                    grupo.nombreMostrado,
                                    grupo.telefonoEstandar || conv.remitenteTelefono
                                  )}
                                </strong>
                                {(conv.visibilidad === "SOLO_ADMIN" ||
                                  conv.visibilidad === "SOLO_TITULAR") && (
                                  <span
                                    title="Conversación privada (oculta a Ventas)"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      padding: "1px 5px",
                                      borderRadius: "999px",
                                      background: "var(--cf-f3e8ff, #F3E8FF)",
                                      color: "var(--ct-6b21a8, #6B21A8)",
                                      fontSize: "0.63rem",
                                      fontWeight: 700,
                                      flexShrink: 0,
                                    }}
                                  >
                                    <Lock size={9} />
                                  </span>
                                )}
                              {grupo.calificacionEstrellas != null &&
                                grupo.calificacionEstrellas > 0 && (
                                  <span
                                    title={`Calificación: ${grupo.calificacionEstrellas}/5`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "2px",
                                      fontSize: "0.66rem",
                                      fontWeight: 700,
                                      color: "var(--ct-b45309, #B45309)",
                                      flexShrink: 0,
                                    }}
                                  >
                                    <Star size={10} fill="#D97706" color="#D97706" />
                                    <span>{grupo.calificacionEstrellas}</span>
                                  </span>
                                )}
                              {(conv.tieneCredito || conv.fichaCliente?.tieneCredito) && (
                                <span
                                  title="Cliente con Crédito habilitado (Cuentas por Cobrar)"
                                  style={{
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: "#FEFCE8",
                                    border: "1px solid #FDE047",
                                    color: "#854D0E",
                                    fontSize: "0.61rem",
                                    fontWeight: 800,
                                    flexShrink: 0,
                                  }}
                                >
                                  ★ {conv.etiquetaCredito || conv.fichaCliente?.etiquetaCredito || "VIP"}
                                </span>
                              )}
                              {grupo.notasCliente && (
                                <span
                                  title={`Nota del cliente: ${grupo.notasCliente}`}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    color: "var(--ct-745622, #745622)",
                                    flexShrink: 0,
                                  }}
                                >
                                  <StickyNote size={11} />
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                flexShrink: 0,
                              }}
                            >
                              {estaEsperandoRespuestaClienteChat(conv) && (
                                <span
                                  title="Esperando respuesta del cliente"
                                  aria-label="Esperando respuesta del cliente"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    width: "19px",
                                    height: "19px",
                                    borderRadius: "999px",
                                    background: "#FEF3C7",
                                    border: "1px solid #FDE68A",
                                    color: "#B45309",
                                    flexShrink: 0,
                                  }}
                                >
                                  <Hourglass size={11} />
                                </span>
                              )}
                              {tieneNoLeidos && (
                                <span
                                  style={{
                                    minWidth: "18px",
                                    height: "18px",
                                    padding: "0 5px",
                                    borderRadius: "999px",
                                    background: "#221E1B",
                                    color: "#FFFFFF",
                                    fontSize: "0.67rem",
                                    fontWeight: 700,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  {grupo.noLeidosTotal}
                                </span>
                              )}
                              <span style={{ fontSize: "0.69rem", color: "var(--ct-847d74, #847D74)" }}>
                                {formatearTiempoCorto(conv.ultimoMensajeEn)}
                              </span>
                              {seleccionada && (
                                <span
                                  aria-hidden="true"
                                  title="Chat abierto"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    width: "20px",
                                    height: "20px",
                                    borderRadius: "999px",
                                    background: "#0284C7",
                                    color: "#FFFFFF",
                                    flexShrink: 0,
                                  }}
                                >
                                  <ChevronRight size={13} />
                                </span>
                              )}
                            </div>
                          </div>

                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: tieneNoLeidos ? "var(--ct-221e1b, #221E1B)" : "var(--ct-6e6861, #6E6861)",
                              fontWeight: tieneNoLeidos ? 600 : 400,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {conv.ultimoMensajeOrigen === "BOT_ARIA" && "ARIA · "}
                            {limpiarVistaPreviaMensajeOmnicanal(conv.ultimoMensajeTexto)}
                          </div>

                          {esMulticanal && (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                                flexWrap: "wrap",
                                marginTop: "2px",
                              }}
                            >
                              {grupo.canalesActivos.map((canalItem) => {
                                const hilosCanal = grupo.conversaciones.filter(
                                  (c) => (c.canal || "web") === canalItem
                                );
                                const hiloDestino = hilosCanal[0];
                                if (!hiloDestino) return null;
                                const activoEsteCanal =
                                  seleccionada &&
                                  (convActivaEnGrupo.canal || "web") === canalItem;
                                const noLeidosCanal = hilosCanal.reduce(
                                  (acc, h) => acc + Number(h.noLeidosAsesora || 0),
                                  0
                                );
                                return (
                                  <button
                                    key={canalItem}
                                    type="button"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      setConversacionActivaId(hiloDestino.id);
                                      setMostrarFichaTablet(false);
                                      setVistaMovilInbox("chat");
                                    }}
                                    title={`Abrir canal ${nombreLegibleCanal(canalItem)} de ${grupo.nombreMostrado}`}
                                    aria-label={`Canal ${nombreLegibleCanal(canalItem)}`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      border: activoEsteCanal
                                        ? "1px solid var(--cb-221e1b, #221E1B)"
                                        : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                      background: activoEsteCanal ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                                      color: activoEsteCanal ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                                      fontSize: "0.64rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                  >
                                    <IconoVectorCanal canal={canalItem} size={11} />
                                    <span>
                                      {canalItem === "whatsapp"
                                        ? "WhatsApp"
                                        : canalItem === "web"
                                          ? "Web"
                                          : nombreLegibleCanal(canalItem)}
                                      {hilosCanal.length > 1 ? ` (${hilosCanal.length})` : ""}
                                    </span>
                                    {noLeidosCanal > 0 && !activoEsteCanal && (
                                      <span
                                        style={{
                                          minWidth: "13px",
                                          height: "13px",
                                          padding: "0 3px",
                                          borderRadius: "999px",
                                          background: "#221E1B",
                                          color: "#FFFFFF",
                                          fontSize: "0.58rem",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                        }}
                                      >
                                        {noLeidosCanal}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {(() => {
                            const lineaWaItem = resolverLineaWhatsappConversacion(
                              convActivaEnGrupo,
                              tablero.lineasWhatsapp
                            );
                            const esComentarioPost =
                              convActivaEnGrupo.id.startsWith("cmm-") ||
                              convActivaEnGrupo.claveHilo.startsWith("cmm:");
                            const estadoIaItem = resolverEstadoIaListaChat(conv);
                            const ultimoHumanoItem = String(conv.ultimoHumanoNombre || "")
                              .trim()
                              .split(/\s+/)[0];
                            const mostrarFilaChips =
                              estadoIaItem !== "CERRADA" ||
                              Boolean(ultimoHumanoItem) ||
                              esComentarioPost ||
                              Boolean(lineaWaItem) ||
                              Boolean(alertaHumanaGrupo) ||
                              conv.estadoAtencion === "ESCALADO_HUMANO" ||
                              conv.estadoAtencion === "EN_ATENCION_ASESORA" ||
                              (conv.estadoAtencion === "CERRADO" && Boolean(conv.cierre?.motivoEtiqueta)) ||
                              Boolean(conv.recordatorioEn) ||
                              etiquetasVisibles.length > 0;
                            if (!mostrarFilaChips) return null;
                            return (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  flexWrap: "wrap",
                                  marginTop: "1px",
                                }}
                              >
                                {esComentarioPost && (
                                  <span
                                    title="Comentario público en publicación de Facebook / Instagram"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      fontSize: "0.63rem",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: "var(--cf-eef4ff, #EEF4FF)",
                                      color: "var(--ct-1d4ed8, #1D4ED8)",
                                      border: "1px solid #BFDBFE",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <span>💬 Comentario Post</span>
                                  </span>
                                )}
                                {lineaWaItem && (
                                  <span
                                    title={`Línea WhatsApp: ${lineaWaItem.nombre}${
                                      lineaWaItem.numero ? ` (${lineaWaItem.numero})` : ""
                                    }`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      fontSize: "0.63rem",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: `${lineaWaItem.color}16`,
                                      color: lineaWaItem.color,
                                      border: `1px solid ${lineaWaItem.color}40`,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <Smartphone size={9} style={{ flexShrink: 0 }} />
                                    <span>{abreviarNombreLineaWhatsapp(lineaWaItem.nombre)}</span>
                                  </span>
                                )}
                                {estadoIaItem !== "CERRADA" && (
                                  <span
                                    title={
                                      estadoIaItem === "ACTIVA"
                                        ? "IA en ejecución: Carolina responde este chat"
                                        : estadoIaItem === "ESCALADA"
                                          ? `IA pausada: escalado a humano${conv.motivoEscalamiento ? ` (${conv.motivoEscalamiento})` : ""}`
                                          : estadoIaItem === "BLOQUEADA"
                                            ? "IA bloqueada para este contacto"
                                            : "IA pausada: lo atiende una persona"
                                    }
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      fontSize: "0.63rem",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      whiteSpace: "nowrap",
                                      ...(estadoIaItem === "ACTIVA"
                                        ? { background: "#DCFCE7", color: "#166534", border: "1px solid #86EFAC" }
                                        : estadoIaItem === "ESCALADA"
                                          ? { background: "var(--cf-faf2f2, #FAF2F2)", color: "var(--ct-8a2e2e, #8A2E2E)", border: "1px solid var(--cb-e5caca, #E5CACA)" }
                                          : { background: "#FEF3C7", color: "#92400E", border: "1px solid #FCD34D" }),
                                    }}
                                  >
                                    {estadoIaItem === "ACTIVA" ? <Play size={9} /> : <Pause size={9} />}
                                    {estadoIaItem === "ACTIVA"
                                      ? "IA"
                                      : estadoIaItem === "ESCALADA"
                                        ? "IA · Escalado"
                                        : estadoIaItem === "BLOQUEADA"
                                          ? "IA off"
                                          : "IA pausada"}
                                  </span>
                                )}
                                {ultimoHumanoItem && (
                                  <span
                                    title={`Último humano que respondió: ${conv.ultimoHumanoNombre}${
                                      conv.ultimoHumanoEn
                                        ? ` · ${new Date(conv.ultimoHumanoEn).toLocaleString("es-EC", {
                                            dateStyle: "short",
                                            timeStyle: "short",
                                          })}`
                                        : ""
                                    }`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      fontSize: "0.63rem",
                                      fontWeight: 600,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: "var(--cf-f4f2ee, #F4F2EE)",
                                      color: "var(--ct-57524c, #57524C)",
                                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <UserCheck size={9} />
                                    {ultimoHumanoItem}
                                  </span>
                                )}
                              {conv.recordatorioEn && (() => {
                                const vencido =
                                  new Date(conv.recordatorioEn).getTime() <= ahoraMsTick;
                                return (
                                  <span
                                    title={`Recordatorio: ${new Date(
                                      conv.recordatorioEn
                                    ).toLocaleString("es-EC", {
                                      dateStyle: "short",
                                      timeStyle: "short",
                                    })}${conv.recordatorioNota ? ` · ${conv.recordatorioNota}` : ""}`}
                                    style={{
                                      fontSize: "0.64rem",
                                      fontWeight: 600,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: vencido ? "var(--cf-faf6ec, #FAF6EC)" : "var(--cf-f4f2ee, #F4F2EE)",
                                      color: vencido ? "var(--ct-745622, #745622)" : "var(--ct-6e6861, #6E6861)",
                                      border: vencido ? "1px solid var(--cb-e8dec6, #E8DEC6)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                    }}
                                  >
                                    {vencido
                                      ? "Seguimiento"
                                      : new Date(conv.recordatorioEn).toLocaleTimeString(
                                          "es-EC",
                                          { hour: "2-digit", minute: "2-digit" }
                                        )}
                                  </span>
                                );
                              })()}

                              {conv.estadoAtencion === "CERRADO" && conv.cierre?.motivoEtiqueta && (
                                <span
                                  style={{
                                    fontSize: "0.64rem",
                                    fontWeight: 600,
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: "var(--cf-f4f2ee, #F4F2EE)",
                                    color: "var(--ct-6e6861, #6E6861)",
                                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  }}
                                >
                                  {conv.cierre.motivoEtiqueta}
                                </span>
                              )}

                              {alertaHumanaGrupo && (
                                <span
                                  title={`Requiere Atención Humana: ${alertaHumanaGrupo.motivo}`}
                                  style={{
                                    fontSize: "0.64rem",
                                    fontWeight: 700,
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: "#FFEDD5",
                                    color: "#C2410C",
                                    border: "1px solid #FB923C",
                                  }}
                                >
                                  {alertaHumanaGrupo.etiquetaCorta}
                                </span>
                              )}

                              {etiquetasVisibles.map((etq) => {
                                const esEtqPag = etq.slug === "pagado" || etq.nombre.toLowerCase() === "pagado";
                                const esEtqSeg = etq.slug === "seguimiento" || etq.nombre.toLowerCase() === "seguimiento";
                                const bgChip = esEtqPag ? "#DCFCE7" : esEtqSeg ? "#FEF9C3" : `${etq.color}18`;
                                const borderChip = esEtqPag ? "#86EFAC" : esEtqSeg ? "#FDE047" : `${etq.color}40`;
                                const colorChip = esEtqPag ? "#166534" : esEtqSeg ? "#854D0E" : etq.color;
                                return (
                                  <span
                                    key={etq.id}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      fontSize: "0.64rem",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: bgChip,
                                      color: colorChip,
                                      border: `1px solid ${borderChip}`,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <span>
                                      {etq.icono ? `${etq.icono} ` : ""}
                                      {etq.nombre}
                                    </span>
                                  </span>
                                );
                              })}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                  {chatsOcultosVentana > 0 && (
                    <div ref={centinelaListaChatsRef} style={{ padding: "10px", textAlign: "center" }}>
                      <button
                        type="button"
                        onClick={() => setLimiteChatsVisibles((n) => n + 70)}
                        style={{
                          padding: "6px 14px",
                          borderRadius: "999px",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-57524c, #57524C)",
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Ver más chats ({chatsOcultosVentana})
                      </button>
                    </div>
                  )}
                  </>
                )}
              </div>
            </div>

          {/* COLUMNA 3: VISOR DE CONVERSACIÓN EN VIVO Y COMPOSITOR DE RESPUESTA HUMANA */}
          <div
            style={{
              borderRight:
                modoLayoutInbox === "desktop" && fichaDerechaDesktop
                  ? "1px solid var(--cb-ece8e1, #ECE8E1)"
                  : "none",
              display:
                modoLayoutInbox === "desktop" ||
                (modoLayoutInbox === "tablet" && !mostrarFichaTablet) ||
                (modoLayoutInbox === "movil" && vistaMovilInbox === "chat")
                  ? "flex"
                  : "none",
              flexDirection: "column",
              background: "var(--cf-f6f4ef, #F6F4EF)",
              minWidth: 0,
              minHeight: 0,
            }}
          >
            {!conversacionActiva ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "clamp(20px, 5vw, 36px)",
                  textAlign: "center",
                  color: "var(--ct-57524c, #57524C)",
                }}
              >
                {modoLayoutInbox === "movil" && (
                  <button
                    type="button"
                    onClick={volverAListaMovil}
                    title="Volver a la lista de hilos"
                    aria-label="Volver a hilos"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "6px 12px",
                      marginBottom: "16px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-1f1c19, #1F1C19)",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <ArrowLeft size={14} />
                    <span>Hilos</span>
                  </button>
                )}
                <Sparkles size={40} style={{ color: "var(--ct-221e1b, #221E1B)", marginBottom: "12px" }} />
                <h3 style={{ margin: "0 0 6px", fontSize: "0.9rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                  Monitoreo Omnicanal de Ventas e IA ARIA
                </h3>
                <p style={{ margin: 0, maxWidth: "400px", fontSize: "0.84rem", lineHeight: 1.55 }}>
                  Selecciona una conversación o abre el seguimiento de un cliente
                  desde las pestañas <strong>Compras Web</strong> o{" "}
                  <strong>Usuarios y Clientes</strong>.
                </p>
              </div>
            ) : (
              <>
                {/* Cabecera Optimizada Mobile-First + ManyChat: Fila Táctil en Móvil + Bottom Sheet / Popovers */}
                <div
                  style={{
                    background: "var(--cf-ffffff, #FFFFFF)",
                    padding: modoLayoutInbox === "movil" ? "8px 10px" : "9px 14px",
                    borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    display: "flex",
                    flexDirection: "column",
                    gap: modoLayoutInbox === "movil" ? "7px" : "6px",
                    position: "relative",
                    zIndex: 25,
                  }}
                >
                  {/* Backdrop transparente click-outside en Desktop/Tablet para cerrar popovers con un clic */}
                  {modoLayoutInbox !== "movil" && menuCabeceraAbierto !== null && (
                    <div
                      aria-hidden="true"
                      onClick={() => {
                        setMenuCabeceraAbierto(null);
                        setMostrarSelectorFechaCustom(false);
                      }}
                      style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 35,
                        background: "transparent",
                      }}
                    />
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: modoLayoutInbox === "movil" ? "nowrap" : "wrap",
                      gap: "6px",
                    }}
                  >
                    {/* Izquierda: Flecha atrás (móvil) + Avatar + Nombre + Estado + Selector de asesor */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      {modoLayoutInbox === "movil" && (
                        <button
                          type="button"
                          onClick={volverAListaMovil}
                          title="Volver a la lista de conversaciones"
                          aria-label="Volver a lista"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "36px",
                            height: "36px",
                            borderRadius: "10px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "var(--cf-f8f7f4, #F8F7F4)",
                            color: "var(--ct-1f1c19, #1F1C19)",
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          <ArrowLeft size={16} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setModalFichaClienteContexto({
                            conversacion: conversacionActiva,
                            contactoDirectorio: contactoVinculadoActivo,
                          })
                        }
                        title="Clic para abrir y editar ficha del cliente (nombre, WhatsApp, estrellas y notas)"
                        aria-label={`Ver información de ${conversacionActiva.remitenteNombre}`}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 0,
                          cursor: "pointer",
                          flexShrink: 0,
                          display: "inline-flex",
                          borderRadius: "999px",
                        }}
                      >
                        <AvatarConCanalOmnicanal
                          nombre={conversacionActiva.remitenteNombre}
                          canal={conversacionActiva.canal}
                          fotoUrl={conversacionActiva.remitenteFotoUrl}
                          size={34}
                        />
                      </button>

                      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", gap: "2px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "nowrap", minWidth: 0 }}>
                          <button
                            type="button"
                            onClick={() =>
                              setModalFichaClienteContexto({
                                conversacion: conversacionActiva,
                                contactoDirectorio: contactoVinculadoActivo,
                              })
                            }
                            title="Clic para abrir y editar ficha del cliente (nombre, WhatsApp, estrellas y notas)"
                            aria-label={`Editar ficha de ${conversacionActiva.remitenteNombre}`}
                            style={{
                              border: "none",
                              background: "transparent",
                              padding: "1px 4px",
                              marginLeft: "-4px",
                              borderRadius: "6px",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              minWidth: 0,
                              maxWidth: modoLayoutInbox === "movil" ? "180px" : "290px",
                            }}
                          >
                            <strong
                              style={{
                                fontSize: "0.88rem",
                                color: "var(--ct-1f1c19, #1F1C19)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {formatearNombreVisibleChat(
                                grupoClienteActivo?.nombreMostrado ||
                                  conversacionActiva.remitenteNombre,
                                conversacionActiva.remitenteTelefono
                              )}
                            </strong>
                            <Pencil
                              size={12}
                              style={{ color: "var(--ct-847d74, #847D74)", flexShrink: 0 }}
                            />
                          </button>

                          {estaEsperandoRespuestaClienteChat(
                            conversacionActiva,
                            mensajesActivos
                          ) && (
                            <span
                              title="Esperando respuesta del cliente"
                              aria-label="Esperando respuesta del cliente"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "2px 7px",
                                borderRadius: "999px",
                                border: "1px solid #FDE68A",
                                background: "#FEF3C7",
                                color: "#B45309",
                                fontSize: "0.67rem",
                                fontWeight: 700,
                                flexShrink: 0,
                                whiteSpace: "nowrap",
                              }}
                            >
                              <Hourglass size={11} />
                              <span className="btn-texto-responsive">Esperando cliente</span>
                            </span>
                          )}

                          {conversacionActiva.fichaCliente?.calificacionEstrellas != null &&
                            conversacionActiva.fichaCliente.calificacionEstrellas > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setModalFichaClienteContexto({
                                    conversacion: conversacionActiva,
                                    contactoDirectorio: contactoVinculadoActivo,
                                  })
                                }
                                title={`Calificación: ${conversacionActiva.fichaCliente.calificacionEstrellas}/5 estrellas (clic para editar)`}
                                aria-label={`${conversacionActiva.fichaCliente.calificacionEstrellas} estrellas`}
                                style={{
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  border: "1px solid var(--cb-e8dec6, #E8DEC6)",
                                  background: "var(--cf-fffbeb, #FFFBEB)",
                                  color: "var(--ct-b45309, #B45309)",
                                  fontSize: "0.66rem",
                                  fontWeight: 700,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "2px",
                                  cursor: "pointer",
                                  flexShrink: 0,
                                }}
                              >
                                <Star size={10} fill="#D97706" color="#D97706" />
                                <span>{conversacionActiva.fichaCliente.calificacionEstrellas}</span>
                              </button>
                            )}

                          {(conversacionActiva.tieneCredito ||
                            conversacionActiva.fichaCliente?.tieneCredito) && (
                            <span
                              title="Cliente con crédito habilitado (despacho directo sin cobro anticipado)"
                              style={{
                                padding: "1px 7px",
                                borderRadius: "999px",
                                border: "1px solid #FDE047",
                                background: "#FEFCE8",
                                color: "#854D0E",
                                fontSize: "0.66rem",
                                fontWeight: 800,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                flexShrink: 0,
                              }}
                            >
                              ★ {conversacionActiva.etiquetaCredito ||
                                conversacionActiva.fichaCliente?.etiquetaCredito ||
                                "VIP"}{" "}
                              · Crédito
                            </span>
                          )}

                          {(() => {
                            const clasif = String(
                              conversacionActiva.fichaCliente?.clasificacionContacto ||
                                conversacionActiva.contactoClasificacion ||
                                ""
                            )
                              .trim()
                              .toUpperCase();
                            if (
                              clasif !== "PROVEEDOR" &&
                              clasif !== "PERSONAL" &&
                              clasif !== "DELIVERY_AUTO" &&
                              clasif !== "DELIVERY_MOTO"
                            ) {
                              return null;
                            }
                            const prio = conversacionActiva.fichaCliente?.prioridadDelivery;
                            const cfg =
                              clasif === "PROVEEDOR"
                                ? {
                                    bg: "#FEF3C7",
                                    color: "#92400E",
                                    border: "#FDE68A",
                                    label: "Proveedor",
                                  }
                                : clasif === "PERSONAL"
                                  ? {
                                      bg: "#F3E8FF",
                                      color: "#6B21A8",
                                      border: "#DDD6FE",
                                      label: "Personal",
                                    }
                                  : clasif === "DELIVERY_AUTO"
                                    ? {
                                        bg: "#E0F2FE",
                                        color: "#0369A1",
                                        border: "#BAE6FD",
                                        label: `🚗 Auto${prio ? ` · P${prio}` : ""}`,
                                      }
                                    : {
                                        bg: "#CCFBF1",
                                        color: "#0F766E",
                                        border: "#99F6E4",
                                        label: `🏍️ Moto${prio ? ` · P${prio}` : ""}`,
                                      };
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  setModalFichaClienteContexto({
                                    conversacion: conversacionActiva,
                                    contactoDirectorio: contactoVinculadoActivo,
                                  })
                                }
                                title={`Contacto clasificado como ${cfg.label} (clic para cambiar)`}
                                style={{
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  fontSize: "0.65rem",
                                  fontWeight: 700,
                                  background: cfg.bg,
                                  color: cfg.color,
                                  border: `1px solid ${cfg.border}`,
                                  whiteSpace: "nowrap",
                                  cursor: "pointer",
                                  flexShrink: 0,
                                }}
                              >
                                {cfg.label}
                              </button>
                            );
                          })()}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          {(conversacionActiva.id.startsWith("cmm-") ||
                            conversacionActiva.claveHilo.startsWith("cmm:")) && (
                            <span
                              title="Comentario público en publicación de Facebook / Instagram"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "1px 7px",
                                borderRadius: "999px",
                                background: "var(--cf-eef4ff, #EEF4FF)",
                                color: "var(--ct-1d4ed8, #1D4ED8)",
                                border: "1px solid #BFDBFE",
                                fontSize: "0.67rem",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              💬 Comentario en Post
                            </span>
                          )}

                          {conversacionActiva.remitenteTelefono &&
                            !formatearNombreVisibleChat(
                              grupoClienteActivo?.nombreMostrado ||
                                conversacionActiva.remitenteNombre,
                              conversacionActiva.remitenteTelefono
                            ).includes(
                              conversacionActiva.remitenteTelefono.replace(/\D+/g, "").slice(-7)
                            ) && (
                              <span
                                title={`Número del cliente: ${conversacionActiva.remitenteTelefono}`}
                                style={{
                                  fontSize: "0.68rem",
                                  fontWeight: 600,
                                  color: "var(--ct-6e6861, #6E6861)",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {conversacionActiva.remitenteTelefono}
                              </span>
                            )}

                          <button
                            type="button"
                            onClick={() => {
                              setMenuCabeceraAbierto(null);
                              setMostrarMenuRespuestas(false);
                              setVistaMenuOpciones("asignar");
                              setMostrarMenuAdjuntar(true);
                            }}
                            title="Cambiar asignación de este chat (también disponible en Opciones)"
                            aria-label="Asignar conversación"
                            style={{
                              padding: "1px 7px",
                              borderRadius: "999px",
                              border: conversacionActiva.asesoraAsignadaId
                                ? "1px solid var(--cb-d5cfc4, #D5CFC4)"
                                : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background: conversacionActiva.asesoraAsignadaId
                                ? "var(--cf-f4f2ee, #F4F2EE)"
                                : "var(--cf-f8f7f4, #F8F7F4)",
                              color: conversacionActiva.asesoraAsignadaId ? "var(--ct-221e1b, #221E1B)" : "var(--ct-847d74, #847D74)",
                              fontSize: "0.68rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <UserCheck size={11} />
                            <span>
                              {conversacionActiva.asesoraAsignadaId
                                ? conversacionActiva.asesoraAsignadaId === tablero.usuarioActualId
                                  ? "Asignado a mí"
                                  : conversacionActiva.asesoraNombre?.split(" ")[0] || "Asignado"
                                : "Sin asignar"}
                            </span>
                          </button>

                          {conversacionActiva.fichaCliente?.notasCliente && (
                            <button
                              type="button"
                              onClick={() =>
                                setModalFichaClienteContexto({
                                  conversacion: conversacionActiva,
                                  contactoDirectorio: contactoVinculadoActivo,
                                })
                              }
                              title={`Nota interna del cliente: ${conversacionActiva.fichaCliente.notasCliente} (clic para editar)`}
                              aria-label="Ver notas del cliente"
                              style={{
                                fontSize: "0.66rem",
                                fontWeight: 600,
                                padding: "1px 7px",
                                borderRadius: "999px",
                                background: "var(--cf-faf6ec, #FAF6EC)",
                                color: "var(--ct-745622, #745622)",
                                border: "1px solid var(--cb-e8dec6, #E8DEC6)",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                maxWidth: modoLayoutInbox === "movil" ? "170px" : "260px",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <StickyNote size={10} style={{ flexShrink: 0 }} />
                              <span
                                style={{
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {conversacionActiva.fichaCliente.notasCliente}
                              </span>
                            </button>
                          )}

                          {conversacionActiva.recordatorioEn && (() => {
                            const vencido =
                              new Date(conversacionActiva.recordatorioEn).getTime() <= ahoraMsTick;
                            return (
                              <span
                                style={{
                                  fontSize: "0.65rem",
                                  fontWeight: 600,
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: vencido ? "var(--cf-faf6ec, #FAF6EC)" : "var(--cf-f4f2ee, #F4F2EE)",
                                  color: vencido ? "var(--ct-745622, #745622)" : "var(--ct-6e6861, #6E6861)",
                                  border: vencido ? "1px solid var(--cb-e8dec6, #E8DEC6)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {vencido
                                  ? "Seguimiento"
                                  : new Date(
                                      conversacionActiva.recordatorioEn
                                    ).toLocaleString("es-EC", {
                                      dateStyle: "short",
                                      timeStyle: "short",
                                    })}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* En móvil: botón directo a Campos de Venta / Datos arriba a la derecha */}
                    {modoLayoutInbox === "movil" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuCabeceraAbierto(null);
                          setVistaMovilInbox("ficha");
                        }}
                        title="Abrir Campos de Venta (Pedido, Entrega, Tarjeta) y Ficha del Cliente"
                        aria-label="Datos de Venta"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          height: "36px",
                          padding: "0 11px",
                          borderRadius: "10px",
                          border: "1px solid var(--cb-1f1c19, #1F1C19)",
                          background: "#1F1C19",
                          color: "#FFFFFF",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        <ClipboardList size={14} />
                        <span>Datos</span>
                      </button>
                    )}

                    {/* En Desktop / Tablet: Barra de Acciones en la misma fila derecha */}
                    {modoLayoutInbox !== "movil" && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          flexWrap: "wrap",
                          position: "relative",
                          zIndex: 40,
                        }}
                      >
                        {/* 1. GESTIONAR ETIQUETAS (Desktop/Tablet Popover) */}
                        <div style={{ position: "relative" }}>
                          <button
                            type="button"
                            onClick={() =>
                              setMenuCabeceraAbierto((prev) =>
                                prev === "etiquetas" ? null : "etiquetas"
                              )
                            }
                            title="Gestionar etiquetas de esta conversación"
                            aria-label="Etiquetas"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "34px",
                              height: "34px",
                              borderRadius: "8px",
                              border:
                                menuCabeceraAbierto === "etiquetas"
                                  ? "1px solid var(--cb-1f1c19, #1F1C19)"
                                  : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background:
                                menuCabeceraAbierto === "etiquetas" ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                              color: "var(--ct-57524c, #57524C)",
                              cursor: "pointer",
                            }}
                          >
                            <Tag size={15} />
                          </button>

                          {menuCabeceraAbierto === "etiquetas" && (
                            <div
                              style={{
                                position: "absolute",
                                top: "calc(100% + 6px)",
                                right: 0,
                                width: "232px",
                                maxWidth: "calc(100vw - 24px)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                borderRadius: "12px",
                                boxShadow: "0 12px 28px rgba(15, 23, 42, 0.14)",
                                padding: "8px 0",
                                zIndex: 45,
                              }}
                            >
                              <div
                                style={{
                                  padding: "4px 12px 6px",
                                  fontSize: "0.73rem",
                                  fontWeight: 700,
                                  color: "var(--ct-847d74, #847D74)",
                                  borderBottom: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                }}
                              >
                                Gestionar etiquetas
                              </div>
                              <div style={{ maxHeight: "240px", overflowY: "auto", padding: "4px 0" }}>
                                {etiquetasClasificacion.map((etq) => {
                                  const puesta = (conversacionActiva.etiquetasIds ?? []).includes(
                                    etq.id
                                  );
                                  return (
                                    <button
                                      key={etq.id}
                                      type="button"
                                      onClick={() => void handleAlternarEtiqueta(etq.id)}
                                      style={{
                                        width: "100%",
                                        padding: "7px 12px",
                                        border: "none",
                                        background: puesta ? "var(--cf-f8f7f4, #F8F7F4)" : "var(--cf-ffffff, #FFFFFF)",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "9px",
                                        cursor: "pointer",
                                        textAlign: "left",
                                        fontSize: "0.8rem",
                                        color: "var(--ct-1f1c19, #1F1C19)",
                                        fontWeight: puesta ? 700 : 500,
                                      }}
                                    >
                                      <span
                                        style={{
                                          width: "16px",
                                          height: "16px",
                                          borderRadius: "4px",
                                          border: puesta
                                            ? "1.5px solid var(--cb-221e1b, #221E1B)"
                                            : "1.5px solid var(--cb-d5cfc4, #D5CFC4)",
                                          background: puesta ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                                          color: "#FFFFFF",
                                          display: "inline-flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                          flexShrink: 0,
                                        }}
                                      >
                                        {puesta && <Check size={11} />}
                                      </span>
                                      <span
                                        style={{
                                          width: "8px",
                                          height: "8px",
                                          borderRadius: "999px",
                                          background: etq.color,
                                          flexShrink: 0,
                                        }}
                                      />
                                      <span style={{ flex: 1 }}>
                                        {etq.icono} {etq.nombre}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              {Boolean(tablero.esAdminEtiquetas) && (
                                <div
                                  style={{
                                    borderTop: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                    padding: "6px 10px 2px",
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMenuCabeceraAbierto(null);
                                      setModalEtiquetasAbierto(true);
                                    }}
                                    style={{
                                      width: "100%",
                                      padding: "6px 8px",
                                      borderRadius: "7px",
                                      border: "none",
                                      background: "var(--cf-f8f7f4, #F8F7F4)",
                                      color: "var(--ct-1f1c19, #1F1C19)",
                                      fontSize: "0.75rem",
                                      fontWeight: 700,
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "6px",
                                      cursor: "pointer",
                                    }}
                                  >
                                    <Settings2 size={13} />
                                    <span>+ Nueva / Administrar</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 2. RECUÉRDAMELO EN (Desktop/Tablet Popover) */}
                        <div style={{ position: "relative" }}>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuCabeceraAbierto((prev) =>
                                prev === "recordatorio" ? null : "recordatorio"
                              );
                              setMostrarSelectorFechaCustom(false);
                            }}
                            title="Recuérdamelo en… (programar seguimiento del cliente)"
                            aria-label="Recuérdamelo en"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "34px",
                              height: "34px",
                              borderRadius: "8px",
                              border: conversacionActiva.recordatorioEn
                                ? "1px solid #8F6A2E"
                                : menuCabeceraAbierto === "recordatorio"
                                  ? "1px solid var(--cb-1f1c19, #1F1C19)"
                                  : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background: conversacionActiva.recordatorioEn
                                ? "var(--cf-faf6ee, #FAF6EE)"
                                : menuCabeceraAbierto === "recordatorio"
                                  ? "var(--cf-f4f2ee, #F4F2EE)"
                                  : "var(--cf-ffffff, #FFFFFF)",
                              color: conversacionActiva.recordatorioEn ? "var(--ct-745622, #745622)" : "var(--ct-57524c, #57524C)",
                              cursor: "pointer",
                            }}
                          >
                            <Clock size={15} />
                          </button>

                          {menuCabeceraAbierto === "recordatorio" && (
                            <div
                              style={{
                                position: "absolute",
                                top: "calc(100% + 6px)",
                                right: 0,
                                width: "240px",
                                maxWidth: "calc(100vw - 24px)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                borderRadius: "12px",
                                boxShadow: "0 12px 28px rgba(15, 23, 42, 0.14)",
                                padding: "8px 0",
                                zIndex: 45,
                              }}
                            >
                              <div
                                style={{
                                  padding: "4px 12px 6px",
                                  fontSize: "0.73rem",
                                  fontWeight: 700,
                                  color: "var(--ct-847d74, #847D74)",
                                  borderBottom: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                }}
                              >
                                Recuérdamelo en
                              </div>

                              {OPCIONES_RECORDATORIO_RAPIDO_OMNICANAL.map((op) => (
                                <button
                                  key={op.clave}
                                  type="button"
                                  onClick={() => void handleProgramarRecordatorioRapido(op.clave)}
                                  style={{
                                    width: "100%",
                                    padding: "7px 12px",
                                    border: "none",
                                    background: "var(--cf-ffffff, #FFFFFF)",
                                    textAlign: "left",
                                    fontSize: "0.8rem",
                                    color: "var(--ct-1f1c19, #1F1C19)",
                                    fontWeight: 500,
                                    cursor: "pointer",
                                  }}
                                >
                                  {op.etiqueta}
                                </button>
                              ))}

                              <div
                                style={{
                                  borderTop: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                  marginTop: "4px",
                                  paddingTop: "4px",
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() => setMostrarSelectorFechaCustom((v) => !v)}
                                  style={{
                                    width: "100%",
                                    padding: "7px 12px",
                                    border: "none",
                                    background: mostrarSelectorFechaCustom ? "var(--cf-f8f7f4, #F8F7F4)" : "var(--cf-ffffff, #FFFFFF)",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "7px",
                                    fontSize: "0.79rem",
                                    fontWeight: 700,
                                    color: "var(--ct-1f1c19, #1F1C19)",
                                    cursor: "pointer",
                                  }}
                                >
                                  <Calendar size={13} />
                                  <span>Elegir fecha y hora</span>
                                </button>

                                {mostrarSelectorFechaCustom && (
                                  <div
                                    style={{
                                      padding: "8px 12px",
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: "6px",
                                      background: "var(--cf-f8f7f4, #F8F7F4)",
                                    }}
                                  >
                                    <input
                                      type="datetime-local"
                                      value={recordatorioFecha}
                                      onChange={(e) => setRecordatorioFecha(e.target.value)}
                                      style={{
                                        width: "100%",
                                        padding: "5px 7px",
                                        borderRadius: "6px",
                                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                        fontSize: "0.75rem",
                                      }}
                                    />
                                    <input
                                      type="text"
                                      value={recordatorioNota}
                                      onChange={(e) => setRecordatorioNota(e.target.value)}
                                      placeholder="Nota opcional (ej. confirmar pago)…"
                                      style={{
                                        width: "100%",
                                        padding: "5px 7px",
                                        borderRadius: "6px",
                                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                        fontSize: "0.75rem",
                                      }}
                                    />
                                    <button
                                      type="button"
                                      disabled={!recordatorioFecha}
                                      onClick={() => void handleGuardarRecordatorio()}
                                      style={{
                                        padding: "6px 10px",
                                        borderRadius: "6px",
                                        border: "none",
                                        background: "#1F1C19",
                                        color: "#FFFFFF",
                                        fontSize: "0.75rem",
                                        fontWeight: 700,
                                        cursor: recordatorioFecha ? "pointer" : "not-allowed",
                                        opacity: recordatorioFecha ? 1 : 0.5,
                                      }}
                                    >
                                      Programar
                                    </button>
                                  </div>
                                )}

                                {conversacionActiva.recordatorioEn && (
                                  <button
                                    type="button"
                                    onClick={() => void handleLimpiarRecordatorio()}
                                    style={{
                                      width: "100%",
                                      padding: "7px 12px",
                                      border: "none",
                                      background: "var(--cf-ffffff, #FFFFFF)",
                                      textAlign: "left",
                                      fontSize: "0.76rem",
                                      fontWeight: 700,
                                      color: "var(--ct-8a2e2e, #8A2E2E)",
                                      cursor: "pointer",
                                    }}
                                  >
                                    ✕ Quitar recordatorio actual
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 3. MARCAR COMO CERRADO / REABRIR (Desktop/Tablet Popover) */}
                        <div style={{ position: "relative" }}>
                          {conversacionActiva.estadoAtencion !== "CERRADO" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setMenuCabeceraAbierto((prev) =>
                                  prev === "cierre" ? null : "cierre"
                                )
                              }
                              title="Marcar como Cerrado (seleccionar motivo de cierre)"
                              aria-label="Marcar como Cerrado"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "34px",
                                height: "34px",
                                borderRadius: "8px",
                                border:
                                  menuCabeceraAbierto === "cierre"
                                    ? "1px solid var(--cb-1f1c19, #1F1C19)"
                                    : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                background:
                                  menuCabeceraAbierto === "cierre" ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-57524c, #57524C)",
                                cursor: "pointer",
                              }}
                            >
                              <DoorClosed size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-responsive-accion"
                              onClick={() => void handleCambiarEstado("EN_ATENCION_ASESORA")}
                              title="Marcar como Conversación Abierta (reabrir chat)"
                              aria-label="Conversación Abierta"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "6px 9px",
                                borderRadius: "8px",
                                border: "1px solid #2F4737",
                                background: "var(--cf-f2f6f3, #F2F6F3)",
                                color: "var(--ct-2f4737, #2F4737)",
                                fontSize: "0.73rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              <RotateCcw size={13} />
                              <span className="btn-texto-responsive">Abrir chat</span>
                            </button>
                          )}

                          {menuCabeceraAbierto === "cierre" && (
                            <div
                              style={{
                                position: "absolute",
                                top: "calc(100% + 6px)",
                                right: 0,
                                width: "272px",
                                maxWidth: "calc(100vw - 24px)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                borderRadius: "12px",
                                boxShadow: "0 12px 28px rgba(15, 23, 42, 0.16)",
                                padding: "8px 0",
                                zIndex: 45,
                              }}
                            >
                              <div
                                style={{
                                  padding: "4px 12px 6px",
                                  fontSize: "0.73rem",
                                  fontWeight: 700,
                                  color: "var(--ct-1f1c19, #1F1C19)",
                                  borderBottom: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                }}
                              >
                                Cerrar chat · Selecciona el motivo
                              </div>

                              <div style={{ padding: "6px 12px 4px" }}>
                                <input
                                  type="text"
                                  value={notaCierreInput}
                                  onChange={(e) => setNotaCierreInput(e.target.value)}
                                  placeholder="Nota breve opcional (ej. TNK-ORD-0045)…"
                                  style={{
                                    width: "100%",
                                    padding: "5px 8px",
                                    borderRadius: "6px",
                                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                    fontSize: "0.75rem",
                                  }}
                                />
                              </div>

                              <div style={{ maxHeight: "260px", overflowY: "auto", paddingTop: "2px" }}>
                                {MOTIVOS_CIERRE_OMNICANAL.map((mot) => (
                                  <button
                                    key={mot.codigo}
                                    type="button"
                                    onClick={() => void handleCerrarConversacionConMotivo(mot.codigo)}
                                    style={{
                                      width: "100%",
                                      padding: "7px 12px",
                                      border: "none",
                                      background: "var(--cf-ffffff, #FFFFFF)",
                                      display: "flex",
                                      flexDirection: "column",
                                      gap: "1px",
                                      textAlign: "left",
                                      cursor: "pointer",
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontSize: "0.79rem",
                                        fontWeight: 700,
                                        color: mot.color,
                                      }}
                                    >
                                      {mot.icono} {mot.etiqueta}
                                    </span>
                                    <span style={{ fontSize: "0.69rem", color: "var(--ct-847d74, #847D74)" }}>
                                      {mot.descripcion}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 4. MARCAR COMO NO LEÍDO */}
                        <button
                          type="button"
                          onClick={() => void handleMarcarComoNoLeido()}
                          title="Marcar como No Leído"
                          aria-label="Marcar como No Leído"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "34px",
                            height: "34px",
                            borderRadius: "8px",
                            border:
                              (conversacionActiva.noLeidosAsesora || 0) > 0
                                ? "1px solid var(--cb-221e1b, #221E1B)"
                                : "1px solid var(--cb-e6e2da, #E6E2DA)",
                            background:
                              (conversacionActiva.noLeidosAsesora || 0) > 0
                                ? "#221E1B"
                                : "var(--cf-ffffff, #FFFFFF)",
                            color:
                              (conversacionActiva.noLeidosAsesora || 0) > 0
                                ? "#FFFFFF"
                                : "var(--ct-57524c, #57524C)",
                            cursor: "pointer",
                          }}
                        >
                          <MailWarning size={15} />
                        </button>

                        {/* 5. PAUSAR IA / ACTIVAR IA */}
                        {conversacionActiva.estadoAtencion !== "EN_ATENCION_ASESORA" ? (
                          <button
                            type="button"
                            className="btn-responsive-accion"
                            onClick={() => void handleCambiarEstado("EN_ATENCION_ASESORA")}
                            title="Pausar respuestas automáticas de Carolina (ARIA) y atender manualmente"
                            aria-label="Pausar IA"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "6px 9px",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: "var(--cf-ffffff, #FFFFFF)",
                              color: "var(--ct-221e1b, #221E1B)",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                              <Bot size={14} />
                              <Pause size={10} />
                            </span>
                            <span className="btn-texto-responsive">Pausar IA</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-responsive-accion"
                            onClick={() => void handleCambiarEstado("BOT_ACTIVO")}
                            title="Reactivar respuestas automáticas de Carolina (ARIA)"
                            aria-label="Activar IA"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "6px 9px",
                              borderRadius: "8px",
                              border: "1px solid #2F4737",
                              background: "#2F4737",
                              color: "#FFFFFF",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                              <Bot size={14} />
                              <Play size={10} fill="currentColor" />
                            </span>
                            <span className="btn-texto-responsive">Activar IA</span>
                          </button>
                        )}

                        {/* 5B. PRIVACIDAD PERSONAL y ELIMINAR CHAT fueron movidos dentro del menú "Opciones" del compositor */}

                        {/* 6. MOSTRAR / PLEGAR PANEL DERECHO */}
                        {modoLayoutInbox === "desktop" ? (
                          <button
                            type="button"
                            onClick={() => setFichaDerechaDesktop((v) => !v)}
                            title={
                              fichaDerechaDesktop
                                ? "Plegar panel derecho de Campos de Venta"
                                : "Mostrar Campos de Venta y Ficha 360°"
                            }
                            aria-label={fichaDerechaDesktop ? "Ocultar Datos" : "Campos de Venta"}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: "34px",
                              height: "34px",
                              borderRadius: "8px",
                              border: fichaDerechaDesktop
                                ? "1px solid var(--cb-221e1b, #221E1B)"
                                : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background: fichaDerechaDesktop ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                              color: fichaDerechaDesktop ? "var(--ct-221e1b, #221E1B)" : "var(--ct-57524c, #57524C)",
                              cursor: "pointer",
                            }}
                          >
                            {fichaDerechaDesktop ? (
                              <PanelRightClose size={15} />
                            ) : (
                              <PanelRightOpen size={15} />
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setMostrarFichaTablet(true)}
                            title="Abrir Campos de Venta (Pedido, Entrega, Tarjeta) y Ficha del Cliente"
                            aria-label="Campos de Venta"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "6px 9px",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-221e1b, #221E1B)",
                              background: "#221E1B",
                              color: "#FFFFFF",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <ClipboardList size={13} />
                            <span>Datos</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* FILA 2 EXCLUSIVA EN MÓVIL: Rejilla táctil sobria de acciones rápidas de estado (38px alto) */}
                  {modoLayoutInbox === "movil" && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                        gap: "6px",
                        width: "100%",
                      }}
                    >
                      {/* 1. Etiquetas */}
                      <button
                        type="button"
                        onClick={() =>
                          setMenuCabeceraAbierto((prev) =>
                            prev === "etiquetas" ? null : "etiquetas"
                          )
                        }
                        title="Gestionar etiquetas"
                        aria-label="Etiquetas"
                        style={{
                          height: "38px",
                          borderRadius: "9px",
                          border:
                            menuCabeceraAbierto === "etiquetas"
                              ? "1.5px solid var(--cb-221e1b, #221E1B)"
                              : (conversacionActiva.etiquetasIds ?? []).length > 0
                                ? "1px solid var(--cb-847d74, #847D74)"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background:
                            menuCabeceraAbierto === "etiquetas"
                              ? "#221E1B"
                              : (conversacionActiva.etiquetasIds ?? []).length > 0
                                ? "var(--cf-f4f2ee, #F4F2EE)"
                                : "var(--cf-f8f7f4, #F8F7F4)",
                          color:
                            menuCabeceraAbierto === "etiquetas"
                              ? "#FFFFFF"
                              : "var(--ct-3a3530, #3A3530)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "3px",
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Tag size={16} />
                        {(conversacionActiva.etiquetasIds ?? []).length > 0 && (
                          <span>{(conversacionActiva.etiquetasIds ?? []).length}</span>
                        )}
                      </button>

                      {/* 2. Recordatorio */}
                      <button
                        type="button"
                        onClick={() => {
                          setMenuCabeceraAbierto((prev) =>
                            prev === "recordatorio" ? null : "recordatorio"
                          );
                          setMostrarSelectorFechaCustom(false);
                        }}
                        title="Recuérdamelo en…"
                        aria-label="Recordatorio"
                        style={{
                          height: "38px",
                          borderRadius: "9px",
                          border:
                            menuCabeceraAbierto === "recordatorio"
                              ? "1.5px solid var(--cb-221e1b, #221E1B)"
                              : conversacionActiva.recordatorioEn
                                ? "1px solid var(--cb-847d74, #847D74)"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background:
                            menuCabeceraAbierto === "recordatorio"
                              ? "#221E1B"
                              : conversacionActiva.recordatorioEn
                                ? "var(--cf-f4f2ee, #F4F2EE)"
                                : "var(--cf-f8f7f4, #F8F7F4)",
                          color:
                            menuCabeceraAbierto === "recordatorio"
                              ? "#FFFFFF"
                              : "var(--ct-3a3530, #3A3530)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <Clock size={16} />
                      </button>

                      {/* 3. Cerrar conversación (con motivo) o Reabrir */}
                      {conversacionActiva.estadoAtencion !== "CERRADO" ? (
                        <button
                          type="button"
                          onClick={() =>
                            setMenuCabeceraAbierto((prev) =>
                              prev === "cierre" ? null : "cierre"
                            )
                          }
                          title="Cerrar chat y elegir motivo"
                          aria-label="Cerrar chat"
                          style={{
                            height: "38px",
                            borderRadius: "9px",
                            border:
                              menuCabeceraAbierto === "cierre"
                                ? "1.5px solid var(--cb-221e1b, #221E1B)"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background:
                              menuCabeceraAbierto === "cierre" ? "#221E1B" : "var(--cf-f8f7f4, #F8F7F4)",
                            color: menuCabeceraAbierto === "cierre" ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                          }}
                        >
                          <DoorClosed size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCambiarEstado("EN_ATENCION_ASESORA")}
                          title="Reabrir conversación"
                          aria-label="Reabrir chat"
                          style={{
                            height: "38px",
                            borderRadius: "9px",
                            border: "1px solid #2F4737",
                            background: "#2F4737",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                          }}
                        >
                          <RotateCcw size={16} />
                        </button>
                      )}

                      {/* 4. Marcar como No Leído */}
                      <button
                        type="button"
                        onClick={() => void handleMarcarComoNoLeido()}
                        title="Marcar como No Leído"
                        aria-label="Marcar como No Leído"
                        style={{
                          height: "38px",
                          borderRadius: "9px",
                          border:
                            (conversacionActiva.noLeidosAsesora || 0) > 0
                              ? "1px solid var(--cb-221e1b, #221E1B)"
                              : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background:
                            (conversacionActiva.noLeidosAsesora || 0) > 0
                              ? "#221E1B"
                              : "var(--cf-f8f7f4, #F8F7F4)",
                          color:
                            (conversacionActiva.noLeidosAsesora || 0) > 0
                              ? "#FFFFFF"
                              : "var(--ct-3a3530, #3A3530)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <MailWarning size={16} />
                      </button>

                      {/* 5. Pausar IA / Activar IA */}
                      {conversacionActiva.estadoAtencion !== "EN_ATENCION_ASESORA" ? (
                        <button
                          type="button"
                          onClick={() => void handleCambiarEstado("EN_ATENCION_ASESORA")}
                          title="Pausar IA ARIA y tomar control humano"
                          aria-label="Pausar IA"
                          style={{
                            height: "38px",
                            borderRadius: "9px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "var(--cf-f8f7f4, #F8F7F4)",
                            color: "var(--ct-3a3530, #3A3530)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "2px",
                            cursor: "pointer",
                          }}
                        >
                          <Bot size={15} />
                          <Pause size={11} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCambiarEstado("BOT_ACTIVO")}
                          title="Reactivar IA ARIA"
                          aria-label="Activar IA"
                          style={{
                            height: "38px",
                            borderRadius: "9px",
                            border: "1px solid #2F4737",
                            background: "#2F4737",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "2px",
                            cursor: "pointer",
                          }}
                        >
                          <Bot size={15} />
                          <Play size={11} fill="currentColor" />
                        </button>
                      )}

                      {/* 6 y 7 (Personal y Eliminar chat) están dentro del menú "+" Opciones */}
                    </div>
                  )}

                  {/* BOTTOM SHEET MÓVIL DE PANTALLA COMPLETA (Etiquetas / Recordatorio / Motivo de Cierre / Privacidad) — CERO RECORTE LATERAL */}
                  {modoLayoutInbox === "movil" && menuCabeceraAbierto !== null && (
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label={
                        menuCabeceraAbierto === "etiquetas"
                          ? "Gestionar etiquetas"
                          : menuCabeceraAbierto === "recordatorio"
                            ? "Recuérdamelo en"
                            : menuCabeceraAbierto === "privacidad"
                              ? "Privacidad del chat"
                              : "Seleccionar motivo de cierre"
                      }
                      onClick={() => {
                        setMenuCabeceraAbierto(null);
                        setMostrarSelectorFechaCustom(false);
                      }}
                      style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 9975,
                        background: "rgba(15, 23, 42, 0.54)",
                        backdropFilter: "blur(2px)",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          width: "100%",
                          maxHeight: "82dvh",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          borderRadius: "18px 18px 0 0",
                          boxShadow: "0 -12px 36px rgba(15, 23, 42, 0.24)",
                          display: "flex",
                          flexDirection: "column",
                          paddingBottom: "calc(14px + env(safe-area-inset-bottom, 0px))",
                          overflow: "hidden",
                        }}
                      >
                        {/* Tirador visual superior + Título + Cerrar */}
                        <div
                          style={{
                            padding: "10px 16px 10px",
                            borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "8px",
                          }}
                        >
                          <div
                            style={{
                              width: "40px",
                              height: "4px",
                              borderRadius: "999px",
                              background: "var(--cf-d5cfc4, #D5CFC4)",
                              margin: "0 auto",
                            }}
                          />
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <strong style={{ fontSize: "0.94rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                              {menuCabeceraAbierto === "etiquetas" && "🏷️ Gestionar etiquetas"}
                              {menuCabeceraAbierto === "recordatorio" && "⏰ Recuérdamelo en…"}
                              {menuCabeceraAbierto === "privacidad" && "🔒 Privacidad Personal del chat"}
                              {menuCabeceraAbierto === "cierre" &&
                                "✅ Cerrar chat · Selecciona el motivo"}
                            </strong>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuCabeceraAbierto(null);
                                setMostrarSelectorFechaCustom(false);
                              }}
                              title="Cerrar menú"
                              aria-label="Cerrar menú"
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "9px",
                                border: "none",
                                background: "var(--cf-f4f2ee, #F4F2EE)",
                                color: "var(--ct-57524c, #57524C)",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                              }}
                            >
                              <X size={17} />
                            </button>
                          </div>
                        </div>

                        {/* Contenido desplazable táctil del Bottom Sheet */}
                        <div style={{ overflowY: "auto", padding: "8px 14px", display: "flex", flexDirection: "column", gap: "4px" }}>
                          {menuCabeceraAbierto === "etiquetas" && (
                            <>
                              {etiquetasClasificacion.map((etq) => {
                                const puesta = (conversacionActiva.etiquetasIds ?? []).includes(
                                  etq.id
                                );
                                return (
                                  <button
                                    key={etq.id}
                                    type="button"
                                    onClick={() => void handleAlternarEtiqueta(etq.id)}
                                    style={{
                                      width: "100%",
                                      minHeight: "46px",
                                      padding: "10px 12px",
                                      borderRadius: "10px",
                                      border: puesta ? "1px solid var(--cb-ddd8ce, #DDD8CE)" : "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                      background: puesta ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "10px",
                                      cursor: "pointer",
                                      textAlign: "left",
                                      fontSize: "0.88rem",
                                      color: "var(--ct-1f1c19, #1F1C19)",
                                      fontWeight: puesta ? 700 : 500,
                                    }}
                                  >
                                    <span
                                      style={{
                                        width: "20px",
                                        height: "20px",
                                        borderRadius: "6px",
                                        border: puesta
                                          ? "1.5px solid var(--cb-221e1b, #221E1B)"
                                          : "1.5px solid var(--cb-d5cfc4, #D5CFC4)",
                                        background: puesta ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                                        color: "#FFFFFF",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                      }}
                                    >
                                      {puesta && <Check size={13} />}
                                    </span>
                                    <span
                                      style={{
                                        width: "10px",
                                        height: "10px",
                                        borderRadius: "999px",
                                        background: etq.color,
                                        flexShrink: 0,
                                      }}
                                    />
                                    <span style={{ flex: 1 }}>
                                      {etq.icono} {etq.nombre}
                                    </span>
                                  </button>
                                );
                              })}

                              {Boolean(tablero.esAdminEtiquetas) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuCabeceraAbierto(null);
                                    setModalEtiquetasAbierto(true);
                                  }}
                                  style={{
                                    marginTop: "6px",
                                    width: "100%",
                                    minHeight: "44px",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                    background: "var(--cf-f8f7f4, #F8F7F4)",
                                    color: "var(--ct-1f1c19, #1F1C19)",
                                    fontSize: "0.84rem",
                                    fontWeight: 700,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: "7px",
                                    cursor: "pointer",
                                  }}
                                >
                                  <Settings2 size={15} />
                                  <span>+ Nueva / Administrar etiquetas</span>
                                </button>
                              )}
                            </>
                          )}

                          {menuCabeceraAbierto === "recordatorio" && (
                            <>
                              {OPCIONES_RECORDATORIO_RAPIDO_OMNICANAL.map((op) => (
                                <button
                                  key={op.clave}
                                  type="button"
                                  onClick={() => void handleProgramarRecordatorioRapido(op.clave)}
                                  style={{
                                    width: "100%",
                                    minHeight: "46px",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                                    background: "var(--cf-ffffff, #FFFFFF)",
                                    textAlign: "left",
                                    fontSize: "0.88rem",
                                    color: "var(--ct-1f1c19, #1F1C19)",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  🕒 {op.etiqueta}
                                </button>
                              ))}

                              <button
                                type="button"
                                onClick={() => setMostrarSelectorFechaCustom((v) => !v)}
                                style={{
                                  width: "100%",
                                  minHeight: "46px",
                                  padding: "10px 12px",
                                  borderRadius: "10px",
                                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  background: mostrarSelectorFechaCustom ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-f8f7f4, #F8F7F4)",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                  fontSize: "0.86rem",
                                  fontWeight: 700,
                                  color: "var(--ct-1f1c19, #1F1C19)",
                                  cursor: "pointer",
                                }}
                              >
                                <Calendar size={16} />
                                <span>Elegir fecha y hora exacta</span>
                              </button>

                              {mostrarSelectorFechaCustom && (
                                <div
                                  style={{
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    background: "var(--cf-f8f7f4, #F8F7F4)",
                                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "8px",
                                  }}
                                >
                                  <input
                                    type="datetime-local"
                                    value={recordatorioFecha}
                                    onChange={(e) => setRecordatorioFecha(e.target.value)}
                                    style={{
                                      width: "100%",
                                      minHeight: "42px",
                                      padding: "8px 10px",
                                      borderRadius: "8px",
                                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                      fontSize: "16px",
                                      background: "var(--cf-ffffff, #FFFFFF)",
                                    }}
                                  />
                                  <input
                                    type="text"
                                    value={recordatorioNota}
                                    onChange={(e) => setRecordatorioNota(e.target.value)}
                                    placeholder="Nota opcional (ej. confirmar pago)…"
                                    style={{
                                      width: "100%",
                                      minHeight: "42px",
                                      padding: "8px 10px",
                                      borderRadius: "8px",
                                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                      fontSize: "16px",
                                      background: "var(--cf-ffffff, #FFFFFF)",
                                    }}
                                  />
                                  <button
                                    type="button"
                                    disabled={!recordatorioFecha}
                                    onClick={() => void handleGuardarRecordatorio()}
                                    style={{
                                      minHeight: "44px",
                                      padding: "10px 14px",
                                      borderRadius: "9px",
                                      border: "none",
                                      background: "#1F1C19",
                                      color: "#FFFFFF",
                                      fontSize: "0.86rem",
                                      fontWeight: 700,
                                      cursor: recordatorioFecha ? "pointer" : "not-allowed",
                                      opacity: recordatorioFecha ? 1 : 0.5,
                                    }}
                                  >
                                    Programar seguimiento
                                  </button>
                                </div>
                              )}

                              {conversacionActiva.recordatorioEn && (
                                <button
                                  type="button"
                                  onClick={() => void handleLimpiarRecordatorio()}
                                  style={{
                                    marginTop: "4px",
                                    width: "100%",
                                    minHeight: "44px",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid var(--cb-e5caca, #E5CACA)",
                                    background: "var(--cf-faf2f2, #FAF2F2)",
                                    textAlign: "center",
                                    fontSize: "0.84rem",
                                    fontWeight: 700,
                                    color: "var(--ct-8a2e2e, #8A2E2E)",
                                    cursor: "pointer",
                                  }}
                                >
                                  ✕ Quitar recordatorio actual
                                </button>
                              )}
                            </>
                          )}

                          {menuCabeceraAbierto === "cierre" && (
                            <>
                              <input
                                type="text"
                                value={notaCierreInput}
                                onChange={(e) => setNotaCierreInput(e.target.value)}
                                placeholder="Nota opcional (ej. TNK-ORD-0045)…"
                                style={{
                                  width: "100%",
                                  minHeight: "42px",
                                  padding: "8px 11px",
                                  marginBottom: "4px",
                                  borderRadius: "9px",
                                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  fontSize: "16px",
                                  background: "var(--cf-f8f7f4, #F8F7F4)",
                                }}
                              />

                              {MOTIVOS_CIERRE_OMNICANAL.map((mot) => (
                                <button
                                  key={mot.codigo}
                                  type="button"
                                  onClick={() => void handleCerrarConversacionConMotivo(mot.codigo)}
                                  style={{
                                    width: "100%",
                                    minHeight: "52px",
                                    padding: "10px 12px",
                                    borderRadius: "10px",
                                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                    background: "var(--cf-ffffff, #FFFFFF)",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "2px",
                                    textAlign: "left",
                                    cursor: "pointer",
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "0.88rem",
                                      fontWeight: 700,
                                      color: mot.color,
                                    }}
                                  >
                                    {mot.icono} {mot.etiqueta}
                                  </span>
                                  <span style={{ fontSize: "0.75rem", color: "var(--ct-847d74, #847D74)" }}>
                                    {mot.descripcion}
                                  </span>
                                </button>
                              ))}
                            </>
                          )}

                          {menuCabeceraAbierto === "privacidad" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingBottom: "4px" }}>
                              <button
                                type="button"
                                disabled={actualizandoPrivacidad}
                                onClick={() =>
                                  void handleCambiarPrivacidadChat(
                                    "MARCAR_PERSONAL",
                                    "SOLO_TITULAR"
                                  )
                                }
                                style={{
                                  width: "100%",
                                  minHeight: "56px",
                                  padding: "11px 13px",
                                  borderRadius: "11px",
                                  border:
                                    conversacionActiva.visibilidad === "SOLO_TITULAR"
                                      ? "1.5px solid #6B21A8"
                                      : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  background:
                                    conversacionActiva.visibilidad === "SOLO_TITULAR"
                                      ? "var(--cf-faf5ff, #FAF5FF)"
                                      : "var(--cf-ffffff, #FFFFFF)",
                                  textAlign: "left",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "3px",
                                  cursor: "pointer",
                                }}
                              >
                                <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#6B21A8" }}>
                                  👤 Personal (Solo yo)
                                  {conversacionActiva.visibilidad === "SOLO_TITULAR" ? " · Activo" : ""}
                                </span>
                                <span style={{ fontSize: "0.75rem", color: "var(--ct-6e6861, #6E6861)" }}>
                                  Deja de ser visible para todos los demás usuarios y bloquea ARIA. Solo tú lo ves aquí.
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={actualizandoPrivacidad}
                                onClick={() =>
                                  void handleCambiarPrivacidadChat(
                                    "MARCAR_PERSONAL",
                                    "IGNORAR_TOTAL"
                                  )
                                }
                                style={{
                                  width: "100%",
                                  minHeight: "56px",
                                  padding: "11px 13px",
                                  borderRadius: "11px",
                                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  background: "var(--cf-ffffff, #FFFFFF)",
                                  textAlign: "left",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "3px",
                                  cursor: "pointer",
                                }}
                              >
                                <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#991B1B" }}>
                                  📵 Solo en mi celular
                                </span>
                                <span style={{ fontSize: "0.75rem", color: "var(--ct-6e6861, #6E6861)" }}>
                                  Oculto de la web para todos (incluyéndote). Futuros mensajes quedan solo en tu celular.
                                </span>
                              </button>

                              {esAdminAplicacion && (
                                <button
                                  type="button"
                                  disabled={actualizandoPrivacidad}
                                  onClick={() =>
                                    void handleCambiarPrivacidadChat(
                                      "MARCAR_PERSONAL",
                                      "OCULTO_ADMIN"
                                    )
                                  }
                                  style={{
                                    width: "100%",
                                    minHeight: "56px",
                                    padding: "11px 13px",
                                    borderRadius: "11px",
                                    border:
                                      conversacionActiva.visibilidad === "SOLO_ADMIN"
                                        ? "1.5px solid #1D4ED8"
                                        : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                    background:
                                      conversacionActiva.visibilidad === "SOLO_ADMIN"
                                        ? "var(--cf-eef4ff, #EEF4FF)"
                                        : "var(--cf-ffffff, #FFFFFF)",
                                    textAlign: "left",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "3px",
                                    cursor: "pointer",
                                  }}
                                >
                                  <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#1E40AF" }}>
                                    🛡️ Solo Administradores
                                    {conversacionActiva.visibilidad === "SOLO_ADMIN" ? " · Activo" : ""}
                                  </span>
                                  <span style={{ fontSize: "0.75rem", color: "var(--ct-6e6861, #6E6861)" }}>
                                    Oculto para Ventas/Asesoras y sin IA; visible solo para Admins.
                                  </span>
                                </button>
                              )}

                              {(conversacionActiva.visibilidad === "SOLO_TITULAR" ||
                                conversacionActiva.visibilidad === "SOLO_ADMIN" ||
                                conversacionActiva.iaBloqueadaPermanente) && (
                                <button
                                  type="button"
                                  disabled={actualizandoPrivacidad}
                                  onClick={() => void handleCambiarPrivacidadChat("PASAR_A_VENTAS")}
                                  style={{
                                    width: "100%",
                                    minHeight: "52px",
                                    padding: "11px 13px",
                                    borderRadius: "11px",
                                    border: "1px solid #15803D",
                                    background: "var(--cf-f0fdf4, #F0FDF4)",
                                    textAlign: "left",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "3px",
                                    cursor: "pointer",
                                  }}
                                >
                                  <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#166534" }}>
                                    💼 Devolver a Ventas
                                  </span>
                                  <span style={{ fontSize: "0.75rem", color: "#166534" }}>
                                    Vuelve a mostrar este chat al equipo comercial.
                                  </span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Píldoras compactas y sobrias de etiquetas asignadas actualmente al chat */}
                  {(conversacionActiva.etiquetasIds ?? []).some((id) => mapaEtiquetas.has(id)) && (
                    <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                      {(conversacionActiva.etiquetasIds ?? [])
                        .map((id) => mapaEtiquetas.get(id))
                        .filter((etq): etq is EtiquetaOmnicanal => Boolean(etq))
                        .map((etq) => {
                          const esEtqPag = etq.slug === "pagado" || etq.nombre.toLowerCase() === "pagado";
                          const esEtqSeg = etq.slug === "seguimiento" || etq.nombre.toLowerCase() === "seguimiento";
                          const bgChip = esEtqPag ? "#DCFCE7" : esEtqSeg ? "#FEF9C3" : `${etq.color}18`;
                          const borderChip = esEtqPag ? "#86EFAC" : esEtqSeg ? "#FDE047" : `${etq.color}40`;
                          const colorChip = esEtqPag ? "#166534" : esEtqSeg ? "#854D0E" : etq.color;
                          return (
                            <button
                              key={etq.id}
                              type="button"
                              onClick={() => void handleAlternarEtiqueta(etq.id)}
                              title={`Toca para quitar etiqueta ${etq.nombre}`}
                              aria-label={`Quitar etiqueta ${etq.nombre}`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                fontSize: "0.69rem",
                                fontWeight: 700,
                                border: `1px solid ${borderChip}`,
                                background: bgChip,
                                color: colorChip,
                                cursor: "pointer",
                              }}
                            >
                              <span>
                                {etq.icono ? `${etq.icono} ` : ""}
                                {etq.nombre} ×
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Pull-to-refresh táctil superior en el chat móvil */}
                {modoLayoutInbox === "movil" &&
                  vistaMovilInbox === "chat" &&
                  (pullOffsetPx > 0 || refrescandoPull) && (
                    <div
                      style={{
                        height: `${Math.max(refrescandoPull ? 42 : 0, pullOffsetPx)}px`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "7px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        color: "var(--ct-57524c, #57524C)",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        overflow: "hidden",
                        transition: refrescandoPull ? "height 160ms ease" : "none",
                        flexShrink: 0,
                      }}
                    >
                      <RefreshCw size={13} />
                      <span>
                        {refrescandoPull
                          ? "Actualizando chat…"
                          : pullOffsetPx >= 46
                            ? "Suelta para actualizar"
                            : "Desliza hacia abajo para actualizar"}
                      </span>
                    </div>
                  )}

                {/* Selector de Canales del mismo Cliente (sin mezclar historiales entre canales) */}
                {grupoClienteActivo && grupoClienteActivo.conversaciones.length > 1 && (
                  <div
                    role="tablist"
                    aria-label="Canales del cliente"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: modoLayoutInbox === "movil" ? "6px 10px" : "6px 14px",
                      background: "var(--cf-faf8f5, #FAF8F5)",
                      borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      overflowX: "auto",
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.69rem",
                        fontWeight: 700,
                        color: "var(--ct-847d74, #847D74)",
                        whiteSpace: "nowrap",
                        marginRight: "2px",
                      }}
                    >
                      Canales ({grupoClienteActivo.conversaciones.length}):
                    </span>
                    {(() => {
                      const obtenerNombrePillCanal = (h: ConversacionOmnicanal): string => {
                        const chH = h.canal || "web";
                        if (chH === "whatsapp") {
                          const nombreLinea = String(h.lineaWhatsappNombre || "").trim();
                          if (nombreLinea) return nombreLinea;
                          const nombreAsesora = String(h.asesoraNombre || "").trim();
                          if (nombreAsesora) return nombreAsesora.split(/\s+/)[0] || nombreAsesora;
                          return "WhatsApp";
                        }
                        if (chH === "web") return "Web";
                        return nombreLegibleCanal(chH);
                      };
                      const conteoPorEtiqueta: Record<string, number> = {};
                      const totalesPorEtiqueta: Record<string, number> = {};
                      for (const h of grupoClienteActivo.conversaciones) {
                        const et = obtenerNombrePillCanal(h);
                        totalesPorEtiqueta[et] = (totalesPorEtiqueta[et] || 0) + 1;
                      }
                      return grupoClienteActivo.conversaciones.map((hilo) => {
                        const ch = hilo.canal || "web";
                        const etiquetaBase = obtenerNombrePillCanal(hilo);
                        conteoPorEtiqueta[etiquetaBase] =
                          (conteoPorEtiqueta[etiquetaBase] || 0) + 1;
                        const idxEtiqueta = conteoPorEtiqueta[etiquetaBase]!;
                        const hayDuplicadoEtiqueta = (totalesPorEtiqueta[etiquetaBase] || 0) > 1;
                        const etiquetaVisible = hayDuplicadoEtiqueta
                          ? `${etiquetaBase} #${idxEtiqueta}`
                          : etiquetaBase;
                        const ult4Linea = hilo.lineaWhatsappNumero
                          ? hilo.lineaWhatsappNumero.replace(/\D/g, "").slice(-4)
                          : "";
                        const esActivo = hilo.id === conversacionActiva.id;
                        const noLeidosHilo = Number(hilo.noLeidosAsesora || 0);

                        return (
                          <button
                            key={hilo.id}
                            type="button"
                            role="tab"
                            aria-selected={esActivo}
                            onClick={() => setConversacionActivaId(hilo.id)}
                            title={`Ver chat de ${etiquetaVisible}${
                              ult4Linea ? ` (·${ult4Linea})` : ""
                            } (${formatearTiempoCorto(hilo.ultimoMensajeEn)})`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "4px 10px",
                              borderRadius: "999px",
                              border: esActivo ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background: esActivo ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                              color: esActivo ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                            }}
                          >
                            <IconoVectorCanal canal={ch} size={13} />
                            <span>{etiquetaVisible}</span>
                            {noLeidosHilo > 0 && !esActivo && (
                              <span
                                style={{
                                  minWidth: "16px",
                                  height: "16px",
                                  padding: "0 4px",
                                  borderRadius: "999px",
                                  background: "#221E1B",
                                  color: "#FFFFFF",
                                  fontSize: "0.62rem",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                {noLeidosHilo}
                              </span>
                            )}
                          </button>
                        );
                      });
                    })()}
                  </div>
                )}

                {/* Indicador en vivo de participación colaborativa + barra deslizable de acciones (solo íconos) */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: modoLayoutInbox === "movil" ? "5px 10px" : "5px 14px",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    overflowX: "auto",
                    flexWrap: "nowrap",
                    WebkitOverflowScrolling: "touch",
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      flexWrap: "nowrap",
                      flexShrink: 0,
                    }}
                  >
                    {participacionChatActiva.totalMensajesAtencion > 0 ? (
                      <>
                        <span
                          style={{
                            fontSize: "0.67rem",
                            fontWeight: 700,
                            color: "var(--ct-847d74, #847D74)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          Participación:
                        </span>
                        {participacionChatActiva.participantes.map((p) => {
                          const esLider =
                            !p.esIa && participacionChatActiva.liderHumano?.clave === p.clave;
                          return (
                            <span
                              key={p.clave}
                              title={`${p.nombre}: ${p.porcentajeReal}% (${p.mensajesConteo} mensajes)`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "1px 7px",
                                borderRadius: "999px",
                                fontSize: "0.66rem",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                                flexShrink: 0,
                                background: p.esIa
                                  ? "var(--cf-f2f6f3, #F2F6F3)"
                                  : esLider
                                    ? "var(--cf-faf6ec, #FAF6EC)"
                                    : "var(--cf-f8f7f4, #F8F7F4)",
                                color: p.esIa
                                  ? "var(--ct-2f4737, #2F4737)"
                                  : esLider
                                    ? "var(--ct-745622, #745622)"
                                    : "var(--ct-57524c, #57524C)",
                                border: esLider
                                  ? "1px solid var(--cb-e8dec6, #E8DEC6)"
                                  : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              }}
                            >
                              {p.esIa && <Bot size={10} />}
                              {esLider && <Award size={10} />}
                              <span>
                                {p.esIa ? "IA" : p.nombre.split(" ")[0]} {p.porcentajeReal}%
                              </span>
                            </span>
                          );
                        })}
                      </>
                    ) : (
                      <span
                        style={{
                          fontSize: "0.67rem",
                          fontWeight: 600,
                          color: "var(--ct-847d74, #847D74)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Sin atención previa
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      flexWrap: "nowrap",
                      flexShrink: 0,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setBuscadorChatAbierto((v) => !v);
                        setTextoBuscadorChat("");
                      }}
                      title="Buscar texto en este chat"
                      aria-label="Buscar en el chat"
                      aria-pressed={buscadorChatAbierto}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "30px",
                        height: "28px",
                        padding: 0,
                        borderRadius: "8px",
                        border: buscadorChatAbierto
                          ? "1px solid #221E1B"
                          : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: buscadorChatAbierto ? "#221E1B" : "var(--cf-ffffff, #FFFFFF)",
                        color: buscadorChatAbierto ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <Search size={14} />
                    </button>

                    <button
                      type="button"
                      className="btn-responsive-accion"
                      onClick={() => void handleAbrirResumenAgente()}
                      title="Leer el chat completo con IA y obtener los valores finales del pedido"
                      aria-label="Resumen del chat"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "5px",
                        height: "28px",
                        padding: "0 9px",
                        borderRadius: "8px",
                        border: "1px solid #DDD6FE",
                        background: "#F5F3FF",
                        color: "#5B21B6",
                        fontSize: "0.73rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <Sparkles size={13} />
                      <span className="btn-texto-responsive">Resumen</span>
                    </button>

                      <button
                        type="button"
                        onClick={() => setModalCompartirChatAbierto(true)}
                        title="Compartir chat (link directo del equipo o link externo de solo lectura)"
                        aria-label="Compartir chat"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "30px",
                          height: "28px",
                          padding: 0,
                          borderRadius: "8px",
                          border: "1px solid #BAE6FD",
                          background: "#F0F9FF",
                          color: "#0369A1",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        <Share2 size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopiarChatJson()}
                        title="Copiar conversación completa en formato JSON al portapapeles"
                        aria-label="Copiar chat JSON"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "30px",
                          height: "28px",
                          padding: 0,
                          borderRadius: "8px",
                          border: jsonCopiadoReciente
                            ? "1px solid #15803D"
                            : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: jsonCopiadoReciente
                            ? "#F0FDF4"
                            : "var(--cf-ffffff, #FFFFFF)",
                          color: jsonCopiadoReciente
                            ? "#15803D"
                            : "var(--ct-57524c, #57524C)",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {jsonCopiadoReciente ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                {buscadorChatAbierto && (
                  <div
                    role="search"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "6px 12px",
                      borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                    }}
                  >
                    <Search size={14} color="#847D74" style={{ flexShrink: 0 }} />
                    <input
                      autoFocus
                      type="search"
                      value={textoBuscadorChat}
                      onChange={(e) => setTextoBuscadorChat(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          moverBuscadorChat(e.shiftKey ? 1 : -1);
                        } else if (e.key === "Escape") {
                          setBuscadorChatAbierto(false);
                          setTextoBuscadorChat("");
                        }
                      }}
                      placeholder="Buscar en este chat…"
                      aria-label="Texto a buscar en este chat"
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: "6px 8px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.85rem",
                        background: "#FFFFFF",
                        color: "var(--ct-221e1b, #221E1B)",
                      }}
                    />
                    <span
                      aria-live="polite"
                      style={{ fontSize: "0.75rem", color: "var(--ct-57524c, #57524C)", whiteSpace: "nowrap", minWidth: "64px", textAlign: "center" }}
                    >
                      {textoBuscadorChat.trim().length < 2
                        ? ""
                        : coincidenciasBuscadorChat.length === 0
                          ? "Sin resultados"
                          : `${indiceBuscadorChat + 1} de ${coincidenciasBuscadorChat.length}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => moverBuscadorChat(-1)}
                      disabled={coincidenciasBuscadorChat.length === 0}
                      title="Coincidencia anterior (Enter)"
                      aria-label="Coincidencia anterior"
                      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", borderRadius: "7px", border: "1px solid var(--cb-d5cfc4, #D5CFC4)", background: "#FFFFFF", cursor: "pointer", padding: 0 }}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moverBuscadorChat(1)}
                      disabled={coincidenciasBuscadorChat.length === 0}
                      title="Coincidencia siguiente (Shift + Enter)"
                      aria-label="Coincidencia siguiente"
                      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", borderRadius: "7px", border: "1px solid var(--cb-d5cfc4, #D5CFC4)", background: "#FFFFFF", cursor: "pointer", padding: 0 }}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBuscadorChatAbierto(false);
                        setTextoBuscadorChat("");
                      }}
                      title="Cerrar búsqueda (Esc)"
                      aria-label="Cerrar búsqueda"
                      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", borderRadius: "7px", border: "none", background: "transparent", cursor: "pointer", padding: 0, color: "#57524C" }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Barra horizontal de navegación por fechas (visible en chats de varios días) */}
                {!cargandoMensajes && diasEnChat.length > 1 && (() => {
                  const ymdActivoActual =
                    diaActivoScroll || diasEnChat[diasEnChat.length - 1]!.ymd;
                  const idxActivoActual = diasEnChat.findIndex((d) => d.ymd === ymdActivoActual);
                  const puedeIrAnterior = idxActivoActual > 0;
                  const puedeIrSiguiente =
                    idxActivoActual >= 0 && idxActivoActual < diasEnChat.length - 1;
                  return (
                    <div
                      aria-label="Navegar por días del chat"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "5px 10px",
                        background: "#FAF9F6",
                        borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      }}
                    >
                      <button
                        type="button"
                        disabled={!puedeIrAnterior}
                        onClick={() => navegarDiaRelativo(-1)}
                        title="Ir al primer mensaje del día anterior"
                        aria-label="Día anterior"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "26px",
                          height: "24px",
                          padding: 0,
                          borderRadius: "7px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: puedeIrAnterior ? "#221E1B" : "#C5BEB5",
                          cursor: puedeIrAnterior ? "pointer" : "not-allowed",
                          flexShrink: 0,
                        }}
                      >
                        <ArrowUp size={13} />
                      </button>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                          overflowX: "auto",
                          scrollbarWidth: "none",
                          flex: 1,
                          minWidth: 0,
                        }}
                      >
                        {diasEnChat.map((dia) => {
                          const activo = dia.ymd === ymdActivoActual;
                          return (
                            <button
                              key={dia.ymd}
                              type="button"
                              onClick={() => irAlPrimerMensajeDelDia(dia.ymd)}
                              title={`Ir al primer mensaje de ${dia.completa} (${dia.totalMensajes} mensajes)`}
                              aria-label={`Ir a ${dia.completa}`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                padding: "3px 9px",
                                borderRadius: "999px",
                                border: activo
                                  ? `1.5px solid ${dia.paleta.acento}`
                                  : `1px solid ${dia.paleta.pillBorde}`,
                                background: activo ? dia.paleta.pillBg : "#FFFFFF",
                                color: activo ? dia.paleta.pillTexto : "#57524C",
                                fontSize: "0.7rem",
                                fontWeight: activo ? 800 : 600,
                                whiteSpace: "nowrap",
                                cursor: "pointer",
                                flexShrink: 0,
                              }}
                            >
                              <span
                                style={{
                                  width: "7px",
                                  height: "7px",
                                  borderRadius: "999px",
                                  background: dia.paleta.acento,
                                  flexShrink: 0,
                                }}
                              />
                              <span>{dia.corta}</span>
                              <span style={{ opacity: 0.72, fontSize: "0.66rem" }}>
                                {dia.totalMensajes}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={!puedeIrSiguiente}
                        onClick={() => navegarDiaRelativo(1)}
                        title="Ir al primer mensaje del día siguiente"
                        aria-label="Día siguiente"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "26px",
                          height: "24px",
                          padding: 0,
                          borderRadius: "7px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: puedeIrSiguiente ? "#221E1B" : "#C5BEB5",
                          cursor: puedeIrSiguiente ? "pointer" : "not-allowed",
                          flexShrink: 0,
                        }}
                      >
                        <ArrowDown size={13} />
                      </button>
                    </div>
                  );
                })()}

                {/* Línea de Tiempo de Mensajes — Paleta Limpia y Sobria por Día */}
                <div
                  ref={scrollMensajesRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const distanciaAlFondo = el.scrollHeight - el.scrollTop - el.clientHeight;
                    usuarioCercaDelFondoRef.current = distanciaAlFondo < 140;
                    if (diasEnChat.length > 1) {
                      const bloques = el.querySelectorAll<HTMLElement>("[data-dia-chat]");
                      let visibleYmd: string | null = null;
                      const refTop = el.scrollTop + 42;
                      for (let i = 0; i < bloques.length; i += 1) {
                        const b = bloques[i]!;
                        if (b.offsetTop <= refTop) {
                          visibleYmd = b.getAttribute("data-dia-chat");
                        } else {
                          break;
                        }
                      }
                      if (!visibleYmd && bloques.length > 0) {
                        visibleYmd = bloques[0]!.getAttribute("data-dia-chat");
                      }
                      if (visibleYmd && visibleYmd !== diaActivoScroll) {
                        setDiaActivoScroll(visibleYmd);
                      }
                    }
                  }}
                  onTouchStart={iniciarPullMovil}
                  onTouchMove={moverPullMovil}
                  onTouchEnd={() => void finalizarPullMovil()}
                  style={{
                    flex: 1,
                    padding: modoLayoutInbox === "movil" ? "10px 8px" : "12px 14px",
                    overflowY: "auto",
                    overscrollBehaviorY: "contain",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  {cargandoMensajes ? (
                    <div style={{ textAlign: "center", padding: "24px", color: "var(--ct-847d74, #847D74)" }}>
                      Cargando historial de la conversación…
                    </div>
                  ) : mensajesActivos.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "24px", color: "var(--ct-847d74, #847D74)", fontSize: "0.82rem" }}>
                      Aún no hay mensajes registrados en este hilo.
                    </div>
                  ) : (
                    <>
                    {mensajesOcultosVentana > 0 && (
                      <button
                        type="button"
                        onClick={mostrarMensajesAnteriores}
                        style={{
                          alignSelf: "center",
                          padding: "6px 14px",
                          borderRadius: "999px",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-57524c, #57524C)",
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Ver {Math.min(100, mensajesOcultosVentana)} mensajes anteriores
                        {mensajesOcultosVentana > 100 ? ` (quedan ${mensajesOcultosVentana})` : ""}
                      </button>
                    )}
                    {gruposPorDiaEnVentana.map((grupoDia) => {
                      const esDiaResaltado = diaResaltado === grupoDia.ymd;
                      return (
                        <div
                          key={grupoDia.ymd}
                          data-dia-chat={grupoDia.ymd}
                          style={{
                            position: "relative",
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                            padding: modoLayoutInbox === "movil" ? "8px 8px 12px" : "10px 12px 14px",
                            borderRadius: "12px",
                            background: grupoDia.paleta.fondo,
                            border: esDiaResaltado
                              ? `1.5px solid ${grupoDia.paleta.acento}`
                              : `1px solid ${grupoDia.paleta.borde}`,
                            borderLeft: `4px solid ${grupoDia.paleta.acento}`,
                            boxShadow: esDiaResaltado
                              ? `0 0 0 3px ${grupoDia.paleta.pillBg}`
                              : "none",
                            transition: "box-shadow 0.25s ease, border-color 0.25s ease",
                          }}
                        >
                          <div
                            style={{
                              position: "sticky",
                              top: "4px",
                              zIndex: 5,
                              display: "flex",
                              justifyContent: "center",
                              pointerEvents: "none",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => irAlPrimerMensajeDelDia(grupoDia.ymd)}
                              title={`Ir al inicio de ${grupoDia.completa}`}
                              aria-label={`Inicio de ${grupoDia.completa}`}
                              style={{
                                pointerEvents: "auto",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "3px 11px",
                                borderRadius: "999px",
                                border: `1px solid ${grupoDia.paleta.pillBorde}`,
                                background: grupoDia.paleta.pillBg,
                                color: grupoDia.paleta.pillTexto,
                                fontSize: "0.71rem",
                                fontWeight: 800,
                                boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
                                cursor: "pointer",
                              }}
                            >
                              <Calendar size={11} />
                              <span>{grupoDia.completa}</span>
                              <span style={{ opacity: 0.72, fontWeight: 600 }}>
                                · {grupoDia.totalMensajesDia}{" "}
                                {grupoDia.totalMensajesDia === 1 ? "msg" : "msgs"}
                              </span>
                            </button>
                          </div>

                          {grupoDia.mensajes.map((m) => {
                      const esResaltado = Boolean(mensajeResaltadoId && m.id === mensajeResaltadoId);

                      if (m.origen === "SISTEMA" || m.origen === "NOTA_INTERNA") {
                        const detNota = (m.detalle ?? {}) as Record<string, unknown>;
                        const tipoNota = String(detNota.tipo_nota || "").trim().toUpperCase();
                        const autorRaw = String(m.autorNombre || "").trim();
                        const txtRaw = String(m.contenido || "").trim();
                        const esSistema =
                          m.origen === "SISTEMA" ||
                          Boolean(tipoNota) ||
                          /^(Traspaso a IA|Alerta Multi-WhatsApp|Nuevo pedido|Pedido entregado|Confirmación de Pago|Enlace|Log Pedido|Sistema|ARIA)/i.test(
                            autorRaw
                          ) ||
                          /^(?:▶\s*IA reanudada|📝\s*Datos del pedido actualizados|Datos del pedido actualizados|🆕\s*Se inició un pedido nuevo|📦\s*Pedido |⚠️\s*Este contacto escribió)/i.test(
                            txtRaw
                          );

                        const tituloCortoSistema = (() => {
                          if (tipoNota === "CLIC_ENLACE" || autorRaw === "Enlace") return "Enlace abierto";
                          if (tipoNota === "LOG_DATO_PEDIDO" || autorRaw === "Log Pedido") return "Dato detectado";
                          if (tipoNota === "REANUDACION_IA_RESUMEN" || /Traspaso a IA/i.test(autorRaw)) return "Traspaso a IA";
                          if (tipoNota === "ALERTA_MULTIPLES_LINEAS_WHATSAPP" || /Multi-WhatsApp/i.test(autorRaw)) return "Multi-WhatsApp";
                          if (tipoNota === "NUEVO_PEDIDO_CHAT" || /Nuevo pedido/i.test(autorRaw)) return "Nuevo pedido";
                          if (tipoNota === "PEDIDO_ENTREGADO" || /Pedido entregado/i.test(autorRaw)) return "Pedido entregado";
                          if (/Confirmación de Pago/i.test(autorRaw)) return "Pago validado";
                          if (/Datos del pedido actualizados/i.test(txtRaw)) return "Datos actualizados";
                          if (m.origen === "SISTEMA") {
                            if (/cerró la conversación/i.test(txtRaw)) return "Chat cerrado";
                            if (/reabrió el hilo/i.test(txtRaw)) return "Chat reabierto";
                            if (/pausó|tomó el control|atención humana/i.test(txtRaw)) return "Control humano";
                            if (/reanud|activó/i.test(txtRaw)) return "IA activada";
                            return "Sistema";
                          }
                          return autorRaw ? autorRaw.slice(0, 26) : "Sistema";
                        })();

                        const autorMostrar = esSistema
                          ? autorRaw || "Sistema"
                          : autorRaw || "Equipo";
                        const horaCorta = new Date(m.creadoEn).toLocaleTimeString("es-EC", {
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                        const vistaPreviaHover = txtRaw.replace(/\s+/g, " ").slice(0, 140);

                        // La captura de datos del pedido (fecha, dirección, tarjeta…) se ve completa
                        // en el chat; no se colapsa en una etiqueta.
                        const esCapturaDatos =
                          esSistema &&
                          (tituloCortoSistema === "Dato detectado" || tituloCortoSistema === "Datos actualizados");
                        if (esCapturaDatos) {
                          return (
                            <div
                              key={m.id}
                              data-msg-id={m.id}
                              style={{ alignSelf: "center", width: "100%", maxWidth: "min(520px, 94%)" }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setModalNotaMensaje({
                                    mensaje: m,
                                    esSistema,
                                    tituloCorto: tituloCortoSistema,
                                    autor: autorMostrar,
                                    copiado: false,
                                  })
                                }
                                title="Ver opciones (copiar, enviar al equipo)"
                                aria-label={`${tituloCortoSistema}: ${vistaPreviaHover}`}
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "4px",
                                  width: "100%",
                                  textAlign: "left",
                                  padding: "8px 12px",
                                  borderRadius: "12px",
                                  border: esResaltado ? "1.5px solid #B45309" : "1px solid #BBF7D0",
                                  background: "#F0FDF4",
                                  color: "#14532D",
                                  cursor: "pointer",
                                  boxShadow: esResaltado
                                    ? "0 0 0 3px rgba(245, 158, 11, 0.25)"
                                    : "0 1px 2px rgba(0,0,0,0.04)",
                                }}
                              >
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    fontSize: "0.68rem",
                                    fontWeight: 800,
                                    color: "#166534",
                                    textTransform: "uppercase",
                                    letterSpacing: "0.03em",
                                  }}
                                >
                                  <ClipboardList size={12} style={{ flexShrink: 0 }} />
                                  {tituloCortoSistema}
                                  <span style={{ fontWeight: 500, textTransform: "none", letterSpacing: 0, opacity: 0.8 }}>
                                    · {horaCorta}
                                  </span>
                                </span>
                                <span
                                  style={{
                                    fontSize: "0.84rem",
                                    fontWeight: 600,
                                    lineHeight: 1.45,
                                    whiteSpace: "pre-wrap",
                                    wordBreak: "break-word",
                                  }}
                                >
                                  {txtRaw}
                                </span>
                              </button>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={m.id}
                            data-msg-id={m.id}
                            style={{
                              alignSelf: "center",
                              display: "inline-flex",
                              maxWidth: "94%",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setModalNotaMensaje({
                                  mensaje: m,
                                  esSistema,
                                  tituloCorto: esSistema ? tituloCortoSistema : "Nota interna",
                                  autor: autorMostrar,
                                  copiado: false,
                                })
                              }
                              title={`${esSistema ? "Nota del sistema" : `Nota de ${autorMostrar}`}: ${vistaPreviaHover}`}
                              aria-label={
                                esSistema
                                  ? `Ver nota del sistema: ${tituloCortoSistema}`
                                  : `Ver nota interna de ${autorMostrar}`
                              }
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                border: esResaltado
                                  ? "1.5px solid #B45309"
                                  : esSistema
                                    ? "1px solid #CBD5E1"
                                    : "1px solid #F2C97D",
                                background: esSistema
                                  ? "rgba(241, 245, 249, 0.92)"
                                  : "#FFFBEB",
                                color: esSistema ? "#475569" : "#92400E",
                                fontSize: "0.7rem",
                                fontWeight: 700,
                                cursor: "pointer",
                                boxShadow: esResaltado
                                  ? "0 0 0 3px rgba(245, 158, 11, 0.25)"
                                  : "0 1px 2px rgba(0,0,0,0.04)",
                                maxWidth: "100%",
                              }}
                            >
                              {esSistema ? (
                                <Settings2 size={11} style={{ flexShrink: 0, color: "#64748B" }} />
                              ) : (
                                <StickyNote size={11} style={{ flexShrink: 0, color: "#B45309" }} />
                              )}
                              <span
                                style={{
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {esSistema
                                  ? `Sistema · ${tituloCortoSistema}`
                                  : `Nota · ${autorMostrar}`}
                              </span>
                              <span
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 500,
                                  opacity: 0.78,
                                  flexShrink: 0,
                                }}
                              >
                                · {horaCorta}
                              </span>
                            </button>
                          </div>
                        );
                      }

                      const esCliente = m.origen === "CLIENTE";
                      const esAria = m.origen === "BOT_ARIA";
                      const esNota = false;

                      return (
                        <div
                          key={m.id}
                          data-msg-id={m.id}
                          style={{
                            alignSelf: esCliente ? "flex-start" : "flex-end",
                            maxWidth: modoLayoutInbox === "movil" ? "88%" : "80%",
                            display: "flex",
                            flexDirection: "column",
                            gap: "3px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "0.68rem",
                              fontWeight: 600,
                              color: esNota
                                ? "var(--ct-745622, #745622)"
                                : esAria
                                  ? "var(--ct-2f4737, #2F4737)"
                                  : "var(--ct-847d74, #847D74)",
                              textAlign: esCliente ? "left" : "right",
                            }}
                          >
                            {esResaltado && (
                              <span
                                style={{
                                  display: "inline-block",
                                  marginRight: "6px",
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "var(--cf-faf6ec, #FAF6EC)",
                                  color: "var(--ct-745622, #745622)",
                                  border: "1px solid var(--cb-d6c7a9, #D6C7A9)",
                                  fontSize: "0.63rem",
                                  fontWeight: 700,
                                }}
                              >
                                Mensaje compartido
                              </span>
                            )}
                            {esCliente && (m.autorNombre || conversacionActiva.remitenteNombre)}
                            {esAria && `ARIA · ${m.autorNombre || "Automático"}`}
                            {esNota && `Nota interna · ${m.autorNombre || "Equipo"}`}
                            {m.origen === "ASESORA_HUMANA" &&
                              `${m.autorNombre || "Asesor"}`}
                            {" · "}
                            {new Date(m.creadoEn).toLocaleTimeString("es-EC", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>

                          {(() => {
                            const detMsg = (m.detalle ?? {}) as Record<string, any>;
                            const esRevokeCrudo = /^mensaje\s*\(\s*revoke\s*\)$/i.test(
                              String(m.contenido || "").trim()
                            );
                            const esEliminadoPorCliente =
                              Boolean(detMsg.eliminado_por_cliente) || esRevokeCrudo;
                            const esEliminadoSinOriginal =
                              Boolean(detMsg.sin_original) ||
                              esRevokeCrudo ||
                              String(m.contenido || "").trim() ===
                                "🚫 El cliente eliminó un mensaje";
                            const horaEliminacionTxt =
                              esEliminadoPorCliente && typeof detMsg.eliminado_en === "string"
                                ? new Date(detMsg.eliminado_en).toLocaleTimeString("es-EC", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : null;

                            return (
                              <div
                                style={{
                                  padding: "10px 13px",
                                  borderRadius: esCliente
                                    ? "14px 14px 14px 4px"
                                    : "14px 14px 4px 14px",
                                  background: esEliminadoPorCliente
                                    ? "var(--cf-f7f6f2, #F7F6F2)"
                                    : esCliente
                                      ? "var(--cf-ffffff, #FFFFFF)"
                                      : esAria
                                        ? "var(--cf-f2f5f3, #F2F5F3)"
                                        : esNota
                                          ? "var(--cf-faf6ec, #FAF6EC)"
                                          : "var(--cf-eceae4, #ECEAE4)",
                                  color: esNota
                                    ? "var(--ct-292524, #292524)"
                                    : "var(--ct-221e1b, #221E1B)",
                                  border: esResaltado
                                    ? "1.5px solid var(--cb-221e1b, #221E1B)"
                                    : esEliminadoPorCliente
                                      ? "1px dashed #C7C2B8"
                                      : esCliente
                                        ? "1px solid var(--cb-e6e2da, #E6E2DA)"
                                        : esAria
                                          ? "1px solid var(--cb-dce4df, #DCE4DF)"
                                          : esNota
                                            ? "1px solid var(--cb-e8dec6, #E8DEC6)"
                                            : "1px solid var(--cb-dcd8d0, #DCD8D0)",
                                  fontSize: "0.83rem",
                                  lineHeight: 1.48,
                                  boxShadow: esResaltado
                                    ? "0 0 0 3px rgba(24, 24, 27, 0.10)"
                                    : "0 1px 2px rgba(24, 24, 27, 0.03)",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "8px",
                                  transition: "box-shadow 0.25s ease, border-color 0.25s ease",
                                }}
                              >
                                {esEliminadoPorCliente && (
                                  <div
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      flexWrap: "wrap",
                                      gap: "6px",
                                      fontSize: "0.75rem",
                                      fontStyle: "italic",
                                      fontWeight: 600,
                                      color: "#78716C",
                                    }}
                                  >
                                    <span>
                                      {esEliminadoSinOriginal
                                        ? "🚫 El cliente eliminó un mensaje"
                                        : "🚫 Mensaje eliminado por el cliente"}
                                    </span>
                                    {horaEliminacionTxt && (
                                      <span
                                        style={{
                                          fontSize: "0.68rem",
                                          fontWeight: 500,
                                          color: "#A8A29E",
                                        }}
                                      >
                                        ({horaEliminacionTxt})
                                      </span>
                                    )}
                                  </div>
                                )}
                                {!esEliminadoSinOriginal && (
                                  <div
                                    style={
                                      esEliminadoPorCliente
                                        ? {
                                            padding: "6px 9px",
                                            borderRadius: "8px",
                                            background: "rgba(120, 113, 108, 0.06)",
                                            borderLeft: "2px solid #D6D3CD",
                                            color: "#78716C",
                                            textDecoration: "line-through",
                                            opacity: 0.72,
                                            fontSize: "0.78rem",
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "6px",
                                          }
                                        : {
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: "8px",
                                          }
                                    }
                                  >
                                    {esEliminadoPorCliente && (
                                      <div
                                        style={{
                                          fontSize: "0.67rem",
                                          fontWeight: 700,
                                          textDecoration: "none",
                                          color: "#8C857D",
                                          letterSpacing: "0.02em",
                                        }}
                                      >
                                        Texto original (solo visible para el equipo):
                                      </div>
                                    )}
                                    {(() => {
                                      const citaWa = (m.detalle as Record<string, any> | undefined)
                                        ?.respuesta_a as
                                        | {
                                            wamid?: string | null;
                                            mensaje_id?: string | null;
                                            texto?: string | null;
                                            imagen_url?: string | null;
                                            autor?: string | null;
                                          }
                                        | undefined;
                                      if (!citaWa || (!citaWa.texto && !citaWa.imagen_url))
                                        return null;
                                      const imgCita = citaWa.imagen_url
                                        ? construirUrlProxyMediaOmnicanal(citaWa.imagen_url)
                                        : null;
                                      const msgObjetivoCita = resolverMensajeObjetivoCita(
                                        citaWa,
                                        m.id
                                      );
                                      return (
                                        <div
                                          role={msgObjetivoCita ? "button" : undefined}
                                          tabIndex={msgObjetivoCita ? 0 : undefined}
                                          onClick={
                                            msgObjetivoCita
                                              ? () =>
                                                  handleIrAMensajeReferenciado(
                                                    m.id,
                                                    msgObjetivoCita.id
                                                  )
                                              : undefined
                                          }
                                          onKeyDown={
                                            msgObjetivoCita
                                              ? (ev) => {
                                                  if (ev.key === "Enter" || ev.key === " ") {
                                                    ev.preventDefault();
                                                    handleIrAMensajeReferenciado(
                                                      m.id,
                                                      msgObjetivoCita.id
                                                    );
                                                  }
                                                }
                                              : undefined
                                          }
                                          title={
                                            msgObjetivoCita
                                              ? "Ir al mensaje original referenciado"
                                              : undefined
                                          }
                                          aria-label={
                                            msgObjetivoCita
                                              ? "Ir al mensaje referenciado"
                                              : undefined
                                          }
                                          style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                            padding: "6px 9px",
                                            borderRadius: "8px",
                                            borderLeft: "3px solid #2E6F56",
                                            background: esCliente
                                              ? "var(--cf-f5f3ee, #F5F3EE)"
                                              : "rgba(46, 111, 86, 0.08)",
                                            fontSize: "0.74rem",
                                            lineHeight: 1.35,
                                            cursor: msgObjetivoCita ? "pointer" : "default",
                                          }}
                                        >
                                          {imgCita && (
                                            <img
                                              src={imgCita}
                                              alt="Imagen citada"
                                              onClick={(ev) => {
                                                ev.stopPropagation();
                                                setVisorImagenDatos({
                                                  url: imgCita,
                                                  titulo:
                                                    citaWa.texto || "Imagen citada por el cliente",
                                                  autorNombre: citaWa.autor || "Catálogo",
                                                  creadoEn: m.creadoEn,
                                                });
                                              }}
                                              style={{
                                                width: "40px",
                                                height: "40px",
                                                borderRadius: "6px",
                                                objectFit: "cover",
                                                flexShrink: 0,
                                                cursor: "pointer",
                                                border: "1px solid var(--cb-dcd8d0, #DCD8D0)",
                                              }}
                                            />
                                          )}
                                          <div style={{ minWidth: 0, flex: 1 }}>
                                            <div
                                              style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "6px",
                                                fontWeight: 700,
                                                color: "#2E6F56",
                                                fontSize: "0.7rem",
                                                marginBottom: "2px",
                                              }}
                                            >
                                              <span>↩ {citaWa.autor || "Mensaje citado"}</span>
                                              {msgObjetivoCita && (
                                                <span
                                                  style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "2px",
                                                    fontSize: "0.64rem",
                                                    fontWeight: 700,
                                                    color: "#2E6F56",
                                                    opacity: 0.85,
                                                    flexShrink: 0,
                                                  }}
                                                >
                                                  <span>Ir</span>
                                                  <ArrowUpRight size={10} />
                                                </span>
                                              )}
                                            </div>
                                            {citaWa.texto && (
                                              <div
                                                style={{
                                                  color: "var(--ct-57524c, #57524C)",
                                                  overflow: "hidden",
                                                  textOverflow: "ellipsis",
                                                  display: "-webkit-box",
                                                  WebkitLineClamp: 2,
                                                  WebkitBoxOrient: "vertical",
                                                }}
                                              >
                                                {citaWa.texto}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })()}
                                    {renderContenidoMensajeOmnicanal(m, false, {
                                      onAmpliarImagen: (url, alt) =>
                                        setVisorImagenDatos({
                                          url,
                                          titulo:
                                            alt ||
                                            `Conversación con ${conversacionActiva.remitenteNombre}`,
                                          autorNombre:
                                            m.autorNombre || conversacionActiva.remitenteNombre,
                                          creadoEn: m.creadoEn,
                                          contextoReenvio: {
                                            conversacionId: conversacionActiva.id,
                                            mensajeId: m.id,
                                            canal: conversacionActiva.canal,
                                            clienteNombre: conversacionActiva.remitenteNombre,
                                            clienteTelefono:
                                              conversacionActiva.remitenteTelefono ?? null,
                                            autorOriginal:
                                              m.autorNombre || conversacionActiva.remitenteNombre,
                                            textoOriginal: m.contenido
                                              .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                                              .trim(),
                                            imagenUrl: url,
                                          },
                                        }),
                                      onReenviarImagen: (url, alt) =>
                                        setReenvioModalDatos({
                                          destino: "whatsapp",
                                          payload: {
                                            imagenUrl: url,
                                            tituloImagen: alt || "Arreglo Tinkay",
                                            textoOriginal: m.contenido
                                              .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                                              .trim(),
                                            contextoCliente: {
                                              conversacionId: conversacionActiva.id,
                                              mensajeId: m.id,
                                              canal: conversacionActiva.canal,
                                              clienteNombre: conversacionActiva.remitenteNombre,
                                              clienteTelefono:
                                                conversacionActiva.remitenteTelefono ?? null,
                                              autorOriginal:
                                                m.autorNombre ||
                                                conversacionActiva.remitenteNombre,
                                              textoOriginal: m.contenido
                                                .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                                                .trim(),
                                              imagenUrl: url,
                                            },
                                          },
                                        }),
                                      onTranscribirAudio: (url, mime) =>
                                        void handleProcesarNotaVozPanel(m, url, mime, false),
                                      onResponderAudioConAria: (url, mime) =>
                                        void handleProcesarNotaVozPanel(m, url, mime, true),
                                      procesandoAudio: procesandoAudioMsgId === m.id,
                                      receptorActual:
                                        conversacionActiva.datosVenta?.quienRecibe ?? null,
                                      onUsarContactoComoReceptor: (valor) =>
                                        void handleUsarContactoComoReceptor(valor),
                                    })}
                                  </div>
                                )}

                            {/* Acciones para Nota Interna con Respuesta Propuesta de Audio */}
                            {esNota &&
                              m.detalle &&
                              (m.detalle as Record<string, unknown>).tipo_nota ===
                                "PROPUESTA_RESPUESTA_AUDIO" &&
                              typeof (m.detalle as Record<string, unknown>).respuesta_propuesta ===
                                "string" && (
                                <div
                                  style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: "8px",
                                    marginTop: "4px",
                                    paddingTop: "8px",
                                    borderTop: "1px solid var(--cb-e8dec6, #E8DEC6)",
                                  }}
                                >
                                  <button
                                    type="button"
                                    disabled={enviandoMensaje}
                                    onClick={async () => {
                                      const textoProp = String(
                                        (m.detalle as Record<string, unknown>).respuesta_propuesta ||
                                          ""
                                      ).trim();
                                      if (!textoProp || !conversacionActiva) return;
                                      setEnviandoMensaje(true);
                                      try {
                                        const resEnv = await enviarMensajeAsesorOmnicanalAction({
                                          negocio: negNorm,
                                          conversacionId: conversacionActiva.id,
                                          contenido: textoProp,
                                          esNotaInterna: false,
                                        });
                                        if (resEnv.ok) {
                                          await cargarMensajesConversacion(
                                            conversacionActiva.id,
                                            true
                                          );
                                          await recargarTablero(true);
                                        }
                                      } finally {
                                        setEnviandoMensaje(false);
                                      }
                                    }}
                                    style={{
                                      padding: "6px 12px",
                                      borderRadius: "8px",
                                      border: "1px solid #2F4737",
                                      background: "#2F4737",
                                      color: "#FFFFFF",
                                      fontSize: "0.75rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                    title="Enviar esta respuesta propuesta al cliente por WhatsApp"
                                  >
                                    Enviar propuesta
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const textoProp = String(
                                        (m.detalle as Record<string, unknown>).respuesta_propuesta ||
                                          ""
                                      ).trim();
                                      if (textoProp) {
                                        setModoNotaInterna(false);
                                        setTextoRespuesta(textoProp);
                                      }
                                    }}
                                    style={{
                                      padding: "6px 12px",
                                      borderRadius: "8px",
                                      border: "1px solid var(--cb-d2ccc2, #D2CCC2)",
                                      background: "var(--cf-ffffff, #FFFFFF)",
                                      color: "var(--ct-221e1b, #221E1B)",
                                      fontSize: "0.75rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                    title="Cargar respuesta propuesta en el cuadro de texto para editarla"
                                  >
                                    Editar
                                  </button>
                                </div>
                              )}

                            {/* Reacciones y acciones discretas sobre el mensaje */}
                            {(() => {
                              const reaccionesRaw = Array.isArray(
                                (m.detalle as Record<string, unknown> | undefined)?.reacciones
                              )
                                ? ((m.detalle as Record<string, unknown>)
                                    .reacciones as ReaccionMensajeOmnicanal[])
                                : [];
                              const reaccionesAgrupadas = new Map<
                                string,
                                { emoji: string; autores: string[]; mia: boolean }
                              >();
                              const uidYo = tablero.usuarioActualId || usuarioActualId || "";
                              for (const r of reaccionesRaw) {
                                const em = String(r?.emoji || "").trim();
                                if (!em) continue;
                                const entry = reaccionesAgrupadas.get(em) ?? {
                                  emoji: em,
                                  autores: [],
                                  mia: false,
                                };
                                entry.autores.push(String(r.autor || "Equipo"));
                                if (
                                  (r.origen === "STAFF" || !r.origen) &&
                                  uidYo &&
                                  String(r.autorId || "") === uidYo
                                ) {
                                  entry.mia = true;
                                }
                                reaccionesAgrupadas.set(em, entry);
                              }
                              const miEmojiActual =
                                reaccionesRaw.find(
                                  (r) =>
                                    (r.origen === "STAFF" || !r.origen) &&
                                    uidYo &&
                                    String(r.autorId || "") === uidYo
                                )?.emoji ?? null;
                              const puedeReaccionar =
                                !esNota &&
                                !esEliminadoPorCliente &&
                                /^[0-9a-f-]{36}$/i.test(m.id) &&
                                /^[0-9a-f-]{36}$/i.test(conversacionActiva.id);
                              const selectorAbierto = selectorReaccionMsgId === m.id;
                              const cargandoReac = enviandoReaccionMsgId === m.id;

                              return (
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent:
                                      reaccionesAgrupadas.size > 0 ? "space-between" : "flex-end",
                                    gap: "6px",
                                    flexWrap: "wrap",
                                    position: "relative",
                                    marginTop: "2px",
                                  }}
                                >
                                  {reaccionesAgrupadas.size > 0 && (
                                    <div
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        flexWrap: "wrap",
                                      }}
                                    >
                                      {Array.from(reaccionesAgrupadas.values()).map((grp) => (
                                        <button
                                          key={grp.emoji}
                                          type="button"
                                          disabled={!puedeReaccionar || cargandoReac}
                                          onClick={() => void handleReaccionarMensaje(m, grp.emoji)}
                                          title={`${grp.autores.join(", ")}${
                                            grp.mia ? " (clic para quitar)" : " (clic para reaccionar)"
                                          }`}
                                          aria-label={`Reacción ${grp.emoji}`}
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "3px",
                                            padding: "1px 7px",
                                            borderRadius: "999px",
                                            border: grp.mia
                                              ? "1px solid #2E6F56"
                                              : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                            background: grp.mia
                                              ? "#ECFDF3"
                                              : "var(--cf-ffffff, #FFFFFF)",
                                            color: "var(--ct-1f1c19, #1F1C19)",
                                            fontSize: "0.78rem",
                                            fontWeight: 700,
                                            cursor: puedeReaccionar ? "pointer" : "default",
                                            boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                                          }}
                                        >
                                          <span>{grp.emoji}</span>
                                          {grp.autores.length > 1 && (
                                            <span style={{ fontSize: "0.68rem" }}>
                                              {grp.autores.length}
                                            </span>
                                          )}
                                        </button>
                                      ))}
                                    </div>
                                  )}

                                  <div
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "5px",
                                      position: "relative",
                                    }}
                                  >
                                    {selectorAbierto && (
                                      <div
                                        role="menu"
                                        aria-label="Elegir reacción"
                                        style={{
                                          position: "absolute",
                                          bottom: "calc(100% + 6px)",
                                          ...(esCliente ? { left: 0 } : { right: 0 }),
                                          zIndex: 30,
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "3px",
                                          padding: "4px 6px",
                                          borderRadius: "999px",
                                          background: "var(--cf-ffffff, #FFFFFF)",
                                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                          boxShadow: "0 8px 22px rgba(24, 24, 27, 0.16)",
                                        }}
                                      >
                                        {EMOJIS_REACCION_CHAT.map((em) => {
                                          const activo = miEmojiActual === em;
                                          return (
                                            <button
                                              key={em}
                                              type="button"
                                              onClick={() => void handleReaccionarMensaje(m, em)}
                                              title={
                                                activo
                                                  ? `Quitar reacción ${em}`
                                                  : `Reaccionar con ${em}`
                                              }
                                              aria-label={`Reaccionar ${em}`}
                                              style={{
                                                width: "30px",
                                                height: "30px",
                                                borderRadius: "999px",
                                                border: activo
                                                  ? "1.5px solid #2E6F56"
                                                  : "1px solid transparent",
                                                background: activo ? "#ECFDF3" : "transparent",
                                                fontSize: "1rem",
                                                display: "inline-flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                cursor: "pointer",
                                                padding: 0,
                                              }}
                                            >
                                              {em}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}

                                    {!esNota && (
                                      <button
                                        type="button"
                                        className="btn-responsive-accion"
                                        onClick={() => {
                                          setModoNotaInterna(false);
                                          setMensajeResponderCita(m);
                                          setTimeout(() => textareaCompositorRef.current?.focus(), 40);
                                        }}
                                        title={
                                          conversacionActiva.canal === "whatsapp"
                                            ? "Responder citando este mensaje (mantiene la trazabilidad en el WhatsApp del cliente)"
                                            : "Responder citando este mensaje"
                                        }
                                        aria-label="Responder mensaje"
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "4px",
                                          padding: "2px 7px",
                                          borderRadius: "6px",
                                          border:
                                            mensajeResponderCita?.id === m.id
                                              ? "1px solid #2E6F56"
                                              : "1px solid var(--cb-18181b-a100, rgba(24, 24, 27, 0.10))",
                                          background:
                                            mensajeResponderCita?.id === m.id
                                              ? "#ECFDF3"
                                              : "var(--cf-ffffff-a720, rgba(255, 255, 255, 0.72))",
                                          color:
                                            mensajeResponderCita?.id === m.id
                                              ? "#14532D"
                                              : "var(--ct-6e6861, #6E6861)",
                                          fontSize: "0.67rem",
                                          fontWeight: 600,
                                          cursor: "pointer",
                                        }}
                                      >
                                        <Reply size={11} />
                                        <span className="btn-texto-responsive">Responder</span>
                                      </button>
                                    )}

                                    {puedeReaccionar && (
                                      <button
                                        type="button"
                                        className="btn-responsive-accion"
                                        disabled={cargandoReac}
                                        onClick={() =>
                                          setSelectorReaccionMsgId((prev) =>
                                            prev === m.id ? null : m.id
                                          )
                                        }
                                        title={
                                          conversacionActiva.canal === "whatsapp"
                                            ? "Reaccionar con emoji (se envía reacción al WhatsApp del cliente)"
                                            : "Reaccionar con emoji a este mensaje"
                                        }
                                        aria-label="Reaccionar"
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "4px",
                                          padding: "2px 7px",
                                          borderRadius: "6px",
                                          border: selectorAbierto
                                            ? "1px solid #2E6F56"
                                            : "1px solid var(--cb-18181b-a100, rgba(24, 24, 27, 0.10))",
                                          background: selectorAbierto
                                            ? "#ECFDF3"
                                            : "var(--cf-ffffff-a720, rgba(255, 255, 255, 0.72))",
                                          color: selectorAbierto
                                            ? "#14532D"
                                            : "var(--ct-6e6861, #6E6861)",
                                          fontSize: "0.67rem",
                                          fontWeight: 600,
                                          cursor: cargandoReac ? "wait" : "pointer",
                                        }}
                                      >
                                        {cargandoReac ? (
                                          <Loader2 size={11} />
                                        ) : (
                                          <SmilePlus size={11} />
                                        )}
                                        <span className="btn-texto-responsive">Reaccionar</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      className="btn-responsive-accion"
                                      onClick={() => {
                                        const imgPrincipal =
                                          extraerTodasLasImagenesMensaje(m)[0]?.url ?? null;
                                        setReenvioModalDatos({
                                          destino: "equipo",
                                          payload: {
                                            imagenUrl: imgPrincipal,
                                            tituloImagen: conversacionActiva.remitenteNombre,
                                            textoOriginal: m.contenido
                                              .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                                              .trim(),
                                            contextoCliente: {
                                              conversacionId: conversacionActiva.id,
                                              mensajeId: m.id,
                                              canal: conversacionActiva.canal,
                                              clienteNombre: conversacionActiva.remitenteNombre,
                                              clienteTelefono:
                                                conversacionActiva.remitenteTelefono ?? null,
                                              autorOriginal:
                                                m.autorNombre || conversacionActiva.remitenteNombre,
                                              textoOriginal: m.contenido
                                                .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                                                .trim(),
                                              imagenUrl: imgPrincipal,
                                            },
                                          },
                                        });
                                      }}
                                      title="Compartir este mensaje o foto en el Chat Grupal del Equipo (@kleber, @taller)"
                                      aria-label="Compartir con equipo"
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        padding: "2px 7px",
                                        borderRadius: "6px",
                                        border: "1px solid var(--cb-18181b-a100, rgba(24, 24, 27, 0.10))",
                                        background: "var(--cf-ffffff-a720, rgba(255, 255, 255, 0.72))",
                                        color: "var(--ct-6e6861, #6E6861)",
                                        fontSize: "0.67rem",
                                        fontWeight: 600,
                                        cursor: "pointer",
                                      }}
                                    >
                                      <Share2 size={11} />
                                      <span className="btn-texto-responsive">Equipo</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                        </div>
                      );
                    })}
                    </>
                  )}
                  {estaEsperandoRespuestaClienteChat(conversacionActiva, mensajesActivos) && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "center",
                        padding: "6px 0 2px",
                      }}
                    >
                      <span
                        title="El último mensaje fue nuestro — esperando respuesta del cliente"
                        aria-label="Esperando respuesta del cliente"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          border: "1px solid #FDE68A",
                          background: "#FFFBEB",
                          color: "#92400E",
                          fontSize: "0.71rem",
                          fontWeight: 700,
                        }}
                      >
                        <Hourglass size={12} />
                        <span>Esperando respuesta del cliente</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Compositor Compacto y Sobrio (Sin botón "Enviar y cerrar" y con "Opciones" anclado sobre el botón en Web) */}
                <form
                  onSubmit={handleEnviarMensaje}
                  style={{
                    background: "var(--cf-ffffff, #FFFFFF)",
                    borderTop: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    padding:
                      modoLayoutInbox === "movil"
                        ? "8px 10px calc(8px + env(safe-area-inset-bottom, 0px))"
                        : "10px 14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    position: "relative",
                  }}
                >
                  {origenSaltoMensajeId && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: "calc(100% + 10px)",
                        right: "14px",
                        zIndex: 22,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={handleVolverDesdeSalto}
                        title="Regresar al mensaje desde el que saltaste"
                        aria-label="Volver al mensaje"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "6px 11px",
                          borderRadius: "999px",
                          border: "1px solid #2E6F56",
                          background: "#1F4D3B",
                          color: "#FFFFFF",
                          fontSize: "0.73rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          boxShadow: "0 6px 16px rgba(15, 23, 42, 0.22)",
                        }}
                      >
                        <ArrowDown size={13} />
                        <span>Volver</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrigenSaltoMensajeId(null)}
                        title="Ocultar botón de regreso"
                        aria-label="Ocultar regreso"
                        style={{
                          width: "24px",
                          height: "24px",
                          borderRadius: "999px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-57524c, #57524C)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                          boxShadow: "0 4px 10px rgba(15, 23, 42, 0.14)",
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  {mostrarMenuRespuestas && (
                    <div
                      aria-hidden="true"
                      onClick={() => setMostrarMenuRespuestas(false)}
                      style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 18,
                        background: "transparent",
                      }}
                    />
                  )}

                  {(mostrarMenuRespuestas || textoRespuesta.trim().startsWith("/")) &&
                    (herramientasCobroPorAtajo.length > 0 ||
                      respuestasSugeridasPorAtajo.length > 0 ||
                      filtroCategoriaChat !== "TODAS") && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: "100%",
                        left: modoLayoutInbox === "movil" ? "8px" : "12px",
                        right: modoLayoutInbox === "movil" ? "8px" : "12px",
                        marginBottom: "6px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        borderRadius: "12px",
                        boxShadow: "0 12px 28px rgba(24, 24, 27, 0.12)",
                        maxHeight: "300px",
                        overflowY: "auto",
                        zIndex: 25,
                      }}
                    >
                      <div
                        role="tablist"
                        aria-label="Filtrar respuestas rápidas por categoría"
                        style={{
                          position: "sticky",
                          top: 0,
                          zIndex: 2,
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 10px",
                          background: "var(--cf-f8f7f4, #F8F7F4)",
                          borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          overflowX: "auto",
                          flexWrap: "nowrap",
                          WebkitOverflowScrolling: "touch",
                          scrollbarWidth: "none",
                        }}
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={filtroCategoriaChat === "TODAS"}
                          onClick={() => setFiltroCategoriaChat("TODAS")}
                          title="Mostrar todas las respuestas rápidas"
                          style={{
                            flexShrink: 0,
                            whiteSpace: "nowrap",
                            padding: "4px 10px",
                            borderRadius: "999px",
                            border:
                              filtroCategoriaChat === "TODAS"
                                ? "1px solid #2F4737"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background:
                              filtroCategoriaChat === "TODAS"
                                ? "#2F4737"
                                : "var(--cf-ffffff, #FFFFFF)",
                            color:
                              filtroCategoriaChat === "TODAS"
                                ? "#FFFFFF"
                                : "var(--ct-221e1b, #221E1B)",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ⚡ Todas
                        </button>
                        {categoriasFiltroChat.map((catCfg) => {
                          const activa =
                            filtroCategoriaChat.toLowerCase() === catCfg.nombre.toLowerCase();
                          return (
                            <button
                              key={catCfg.nombre}
                              type="button"
                              role="tab"
                              aria-selected={activa}
                              onClick={() =>
                                setFiltroCategoriaChat(activa ? "TODAS" : catCfg.nombre)
                              }
                              title={`Filtrar respuestas de ${catCfg.nombre}`}
                              style={{
                                flexShrink: 0,
                                whiteSpace: "nowrap",
                                padding: "4px 10px",
                                borderRadius: "999px",
                                border: activa
                                  ? "1px solid #2F4737"
                                  : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: activa
                                  ? "#2F4737"
                                  : "var(--cf-ffffff, #FFFFFF)",
                                color: activa ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                                fontSize: "0.72rem",
                                fontWeight: activa ? 700 : 600,
                                cursor: "pointer",
                              }}
                            >
                              {catCfg.nombre}
                            </button>
                          );
                        })}
                      </div>

                      {herramientasCobroPorAtajo.length === 0 &&
                        respuestasSugeridasPorAtajo.length === 0 && (
                          <div
                            style={{
                              padding: "16px 12px",
                              textAlign: "center",
                              fontSize: "0.78rem",
                              color: "var(--ct-847d74, #847D74)",
                            }}
                          >
                            No hay respuestas rápidas en &ldquo;{filtroCategoriaChat}&rdquo;.
                          </div>
                        )}

                      {herramientasCobroPorAtajo.map((h) => (
                        <button
                          key={h.clave}
                          type="button"
                          onClick={() => handleSeleccionarHerramientaCobro(h.clave)}
                          style={{
                            width: "100%",
                            minHeight: "48px",
                            flexShrink: 0,
                            padding: "9px 12px",
                            border: "none",
                            borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            background:
                              h.clave === "LINK_PAGO"
                                ? "var(--cf-f4faf6, #F4FAF6)"
                                : h.clave === "CONFIANZA"
                                  ? "var(--cf-fffbeb, #FFFBEB)"
                                  : "var(--cf-f8f7f4, #F8F7F4)",
                            textAlign: "left",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            gap: "2px",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                            <strong
                              style={{
                                fontSize: "0.8rem",
                                color: "var(--ct-1f1c19, #1F1C19)",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              {h.clave === "LINK_PAGO" ? (
                                <Link2 size={13} color="#2F4737" />
                              ) : h.clave === "CONFIANZA" ? (
                                <Star size={13} color="#92400E" />
                              ) : (
                                <Building2 size={13} color="#2F4737" />
                              )}
                              <code style={{ color: h.clave === "CONFIANZA" ? "var(--ct-92400e, #92400E)" : "var(--ct-2f4737, #2F4737)", fontWeight: 800 }}>{h.atajo}</code> ·{" "}
                              {h.titulo}
                            </strong>
                            <span
                              style={{
                                fontSize: "0.66rem",
                                fontWeight: 700,
                                color: h.clave === "CONFIANZA" ? "var(--ct-92400e, #92400E)" : "var(--ct-2f4737, #2F4737)",
                                background: h.clave === "CONFIANZA" ? "var(--cf-fef3c7, #FEF3C7)" : "var(--cf-eaf3ed, #EAF3ED)",
                                border: h.clave === "CONFIANZA" ? "1px solid var(--cb-fde68a, #FDE68A)" : "1px solid var(--cb-c6dec9, #C6DEC9)",
                                borderRadius: "999px",
                                padding: "1px 7px",
                                flexShrink: 0,
                              }}
                            >
                              {h.categoria}
                            </span>
                          </div>
                          <span
                            style={{
                              fontSize: "0.73rem",
                              color: "var(--ct-57524c, #57524C)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {h.descripcion}
                          </span>
                        </button>
                      ))}

                      {respuestasSugeridasPorAtajo.map((r) => (
                        <div
                          key={r.id}
                          style={{
                            display: "flex",
                            alignItems: "stretch",
                            flexShrink: 0,
                            borderBottom: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                            background: "var(--cf-ffffff, #FFFFFF)",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => handleSeleccionarRespuestaRapida(r)}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              minHeight: "46px",
                              padding: "9px 12px",
                              border: "none",
                              background: "transparent",
                              textAlign: "left",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              gap: "2px",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", alignItems: "center" }}>
                              <strong style={{ fontSize: "0.79rem", color: "var(--ct-221e1b, #221E1B)" }}>
                                <code style={{ color: "var(--ct-2f4737, #2F4737)" }}>{r.atajo}</code> · {r.titulo}
                              </strong>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", flexShrink: 0 }}>
                                {r.imagenUrl && (
                                  <span
                                    title="Adjunta fotografía automáticamente"
                                    style={{
                                      fontSize: "0.64rem",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: "#EFF6FF",
                                      border: "1px solid #BFDBFE",
                                      color: "#1D4ED8",
                                    }}
                                  >
                                    📷 Foto
                                  </span>
                                )}
                                {r.botonUrl && (
                                  <span
                                    style={{
                                      fontSize: "0.64rem",
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: "999px",
                                      background: "#EAF3ED",
                                      border: "1px solid #C6DEC9",
                                      color: "#15803D",
                                    }}
                                  >
                                    ↗ {r.botonTexto || "Ver ejemplos"}
                                  </span>
                                )}
                                <span
                                  title="Usos registrados en chats reales"
                                  style={{
                                    fontSize: "0.64rem",
                                    fontWeight: 700,
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: (r.usoConteo ?? 0) > 0 ? "#ECFDF3" : "#F4F2EE",
                                    border: `1px solid ${(r.usoConteo ?? 0) > 0 ? "#86EFAC" : "#E6E2DA"}`,
                                    color: (r.usoConteo ?? 0) > 0 ? "#166534" : "#847D74",
                                  }}
                                >
                                  ⚡ {r.usoConteo ?? 0}
                                </span>
                                <span style={{ fontSize: "0.68rem", color: "var(--ct-847d74, #847D74)" }}>
                                  {r.categoria}
                                </span>
                              </div>
                            </div>
                            <span
                              style={{
                                fontSize: "0.74rem",
                                color: "var(--ct-6e6861, #6E6861)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {r.contenido}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setMostrarMenuRespuestas(false);
                              handleAbrirEditorRespuestasRapidas(r.atajo);
                            }}
                            title={`Editar ${r.atajo}`}
                            aria-label={`Editar ${r.atajo}`}
                            style={{
                              padding: "0 10px",
                              border: "none",
                              borderLeft: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                              background: "transparent",
                              color: "var(--ct-57524c, #57524C)",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {qrDeunaSugeridoUrl && !imagenAdjuntaAsesorUrl && !documentoAdjuntoAsesor && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        padding: "6px 10px",
                        borderRadius: "9px",
                        background: "var(--cf-f5f3ff, #F5F3FF)",
                        border: "1px solid var(--cb-ddd6fe, #DDD6FE)",
                        color: "var(--ct-4c1d95, #4C1D95)",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                      }}
                    >
                      <span>¿Adjuntar también la imagen del QR DeUna?</span>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setImagenAdjuntaAsesorUrl(qrDeunaSugeridoUrl);
                            setQrDeunaSugeridoUrl(null);
                          }}
                          title="Adjuntar código QR DeUna al mensaje"
                          aria-label="Adjuntar QR"
                          style={{
                            padding: "4px 9px",
                            borderRadius: "7px",
                            border: "none",
                            background: "#5B21B6",
                            color: "#FFFFFF",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Adjuntar QR
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrDeunaSugeridoUrl(null)}
                          title="Ocultar sugerencia QR"
                          aria-label="Cerrar sugerencia QR"
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "var(--ct-4c1d95, #4C1D95)",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  {modoNotaInterna && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        background: "var(--cf-faf6ec, #FAF6EC)",
                        border: "1px solid var(--cb-e8dec6, #E8DEC6)",
                        color: "var(--ct-745622, #745622)",
                        fontSize: "0.73rem",
                        fontWeight: 600,
                      }}
                    >
                      <span>Modo nota interna activo (solo equipo)</span>
                      <button
                        type="button"
                        onClick={() => setModoNotaInterna(false)}
                        title="Volver a responder al cliente"
                        aria-label="Cambiar a cliente"
                        style={{
                          border: "1px solid var(--cb-d6c7a9, #D6C7A9)",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          color: "var(--ct-745622, #745622)",
                          borderRadius: "6px",
                          padding: "2px 8px",
                          fontSize: "0.7rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        ✕ Cliente
                      </button>
                    </div>
                  )}

                  {botonUrlAdjunto && !modoNotaInterna && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        padding: "6px 10px",
                        borderRadius: "8px",
                        background: "#F4FAF6",
                        border: "1px solid #C6DEC9",
                        color: "#166534",
                        fontSize: "0.74rem",
                      }}
                    >
                      <div style={{ minWidth: 0, display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        <ExternalLink size={13} />
                        <strong>Botón URL: {botonUrlAdjunto.texto}</strong>
                        <span style={{ fontSize: "0.69rem", color: "#4D7C5F", wordBreak: "break-all" }}>
                          ({botonUrlAdjunto.url})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBotonUrlAdjunto(null)}
                        title="Quitar botón URL"
                        aria-label="Quitar botón URL"
                        style={{
                          border: "1px solid #BBF7D0",
                          background: "#FFFFFF",
                          color: "#166534",
                          borderRadius: "6px",
                          padding: "2px 8px",
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        ✕ Quitar
                      </button>
                    </div>
                  )}

                  {mensajeResponderCita && !modoNotaInterna && (() => {
                    const imgCitaPreview = extraerTodasLasImagenesMensaje(mensajeResponderCita)[0]?.url ?? null;
                    const textoCitaPreview = mensajeResponderCita.contenido
                      .replace(/!\s*\[[^\]]*\]\s*\([^)]+\)/g, "")
                      .replace(/\s+/g, " ")
                      .trim();
                    const autorCitaPreview =
                      mensajeResponderCita.autorNombre ||
                      (mensajeResponderCita.origen === "CLIENTE"
                        ? conversacionActiva.remitenteNombre
                        : "Equipo");
                    const detCita = (mensajeResponderCita.detalle ?? {}) as Record<string, any>;
                    const tieneWamidCita = Boolean(
                      String(mensajeResponderCita.idExterno || "").trim() ||
                        String(detCita.wamid || "").trim() ||
                        (Array.isArray(detCita.mensajes_enviados) &&
                          detCita.mensajes_enviados[0]?.wamid)
                    );
                    return (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "9px",
                          padding: "7px 10px",
                          borderRadius: "10px",
                          background: "var(--cf-f5f8f6, #F5F8F6)",
                          border: "1px solid #C6DFD2",
                          borderLeft: "3.5px solid #2E6F56",
                        }}
                      >
                        {imgCitaPreview && (
                          <img
                            src={construirUrlProxyMediaOmnicanal(imgCitaPreview)}
                            alt="Mensaje citado"
                            style={{
                              width: "36px",
                              height: "36px",
                              objectFit: "cover",
                              borderRadius: "6px",
                              flexShrink: 0,
                              border: "1px solid var(--cb-dcd8d0, #DCD8D0)",
                            }}
                          />
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              flexWrap: "wrap",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              color: "#1B5E42",
                            }}
                          >
                            <Reply size={12} />
                            <span>Respondiendo a {autorCitaPreview}</span>
                            {conversacionActiva.canal === "whatsapp" && tieneWamidCita && (
                              <span
                                style={{
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "#DCFCE7",
                                  color: "#166534",
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                }}
                              >
                                Cita nativa WhatsApp
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "var(--ct-57524c, #57524C)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              marginTop: "2px",
                            }}
                          >
                            {textoCitaPreview || (imgCitaPreview ? "📷 Fotografía" : "Mensaje")}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMensajeResponderCita(null)}
                          title="Cancelar respuesta citada"
                          aria-label="Cancelar respuesta"
                          style={{
                            width: "28px",
                            height: "28px",
                            border: "none",
                            background: "transparent",
                            color: "var(--ct-6e6861, #6E6861)",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    );
                  })()}

                  {imagenAdjuntaAsesorUrl && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "6px 10px",
                        borderRadius: "9px",
                        background: "var(--cf-f8f7f4, #F8F7F4)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      }}
                    >
                      <img
                        src={imagenAdjuntaAsesorUrl}
                        alt="Fotografía adjunta"
                        style={{
                          width: "44px",
                          height: "44px",
                          objectFit: "cover",
                          borderRadius: "7px",
                        }}
                      />
                      <span style={{ fontSize: "0.75rem", color: "var(--ct-3a3530, #3A3530)", flex: 1 }}>
                        Imagen lista para enviar
                      </span>
                      <button
                        type="button"
                        onClick={() => setImagenAdjuntaAsesorUrl(null)}
                        title="Quitar imagen adjunta"
                        aria-label="Quitar imagen"
                        style={{
                          width: "32px",
                          height: "32px",
                          border: "none",
                          background: "transparent",
                          color: "var(--ct-6e6861, #6E6861)",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  {documentoAdjuntoAsesor && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "6px 10px",
                        borderRadius: "9px",
                        background: "var(--cf-f8f7f4, #F8F7F4)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      }}
                    >
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "8px",
                          background: "var(--cf-f4f2ee, #F4F2EE)",
                          color: "var(--ct-3a3530, #3A3530)",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <FileText size={18} />
                      </div>
                      <span
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: "var(--ct-221e1b, #221E1B)",
                          flex: 1,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {documentoAdjuntoAsesor.nombre}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDocumentoAdjuntoAsesor(null)}
                        title="Quitar documento adjunto"
                        aria-label="Quitar documento"
                        style={{
                          width: "32px",
                          height: "32px",
                          border: "none",
                          background: "transparent",
                          color: "var(--ct-6e6861, #6E6861)",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  {(() => {
                    const contenidoPanelOpciones =
                      vistaMenuOpciones === "privacidad" ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              paddingBottom: "8px",
                              borderBottom: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setVistaMenuOpciones("principal")}
                              title="Volver a Opciones"
                              aria-label="Volver"
                              style={{
                                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                background: "var(--cf-f8f7f4, #F8F7F4)",
                                color: "var(--ct-3a3530, #3A3530)",
                                borderRadius: "8px",
                                padding: "5px 10px",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                cursor: "pointer",
                              }}
                            >
                              <ArrowLeft size={14} />
                              <span>Volver</span>
                            </button>
                            <strong style={{ fontSize: "0.82rem", color: "#6B21A8" }}>
                              🔒 Privacidad del chat
                            </strong>
                          </div>

                          <button
                            type="button"
                            disabled={actualizandoPrivacidad}
                            onClick={() => {
                              setMostrarMenuAdjuntar(false);
                              setVistaMenuOpciones("principal");
                              void handleCambiarPrivacidadChat("MARCAR_PERSONAL", "SOLO_TITULAR");
                            }}
                            style={{
                              width: "100%",
                              padding: "8px 10px",
                              borderRadius: "9px",
                              border:
                                conversacionActiva.visibilidad === "SOLO_TITULAR"
                                  ? "1.5px solid #6B21A8"
                                  : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background:
                                conversacionActiva.visibilidad === "SOLO_TITULAR"
                                  ? "var(--cf-faf5ff, #FAF5FF)"
                                  : "var(--cf-ffffff, #FFFFFF)",
                              textAlign: "left",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              gap: "2px",
                            }}
                          >
                            <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#6B21A8" }}>
                              👤 Personal (Solo yo)
                              {conversacionActiva.visibilidad === "SOLO_TITULAR" ? " · Activo" : ""}
                            </span>
                            <span style={{ fontSize: "0.69rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.35 }}>
                              Deja de ser visible para todos los demás usuarios y bloquea ARIA.
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={actualizandoPrivacidad}
                            onClick={() => {
                              setMostrarMenuAdjuntar(false);
                              setVistaMenuOpciones("principal");
                              void handleCambiarPrivacidadChat("MARCAR_PERSONAL", "IGNORAR_TOTAL");
                            }}
                            style={{
                              width: "100%",
                              padding: "8px 10px",
                              borderRadius: "9px",
                              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background: "var(--cf-ffffff, #FFFFFF)",
                              textAlign: "left",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              gap: "2px",
                            }}
                          >
                            <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#991B1B" }}>
                              📵 Solo en mi celular
                            </span>
                            <span style={{ fontSize: "0.69rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.35 }}>
                              Lo saca de la web para todos. Futuros mensajes quedan solo en tu teléfono.
                            </span>
                          </button>

                          {esAdminAplicacion && (
                            <button
                              type="button"
                              disabled={actualizandoPrivacidad}
                              onClick={() => {
                                setMostrarMenuAdjuntar(false);
                                setVistaMenuOpciones("principal");
                                void handleCambiarPrivacidadChat("MARCAR_PERSONAL", "OCULTO_ADMIN");
                              }}
                              style={{
                                width: "100%",
                                padding: "8px 10px",
                                borderRadius: "9px",
                                border:
                                  conversacionActiva.visibilidad === "SOLO_ADMIN"
                                    ? "1.5px solid #1D4ED8"
                                    : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                background:
                                  conversacionActiva.visibilidad === "SOLO_ADMIN"
                                    ? "var(--cf-eef4ff, #EEF4FF)"
                                    : "var(--cf-ffffff, #FFFFFF)",
                                textAlign: "left",
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                gap: "2px",
                              }}
                            >
                              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#1E40AF" }}>
                                🛡️ Solo Administradores
                                {conversacionActiva.visibilidad === "SOLO_ADMIN" ? " · Activo" : ""}
                              </span>
                              <span style={{ fontSize: "0.69rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.35 }}>
                                Oculto para Ventas/Asesoras y sin IA; visible solo para Admins.
                              </span>
                            </button>
                          )}

                          {(conversacionActiva.visibilidad === "SOLO_TITULAR" ||
                            conversacionActiva.visibilidad === "SOLO_ADMIN" ||
                            Boolean(conversacionActiva.iaBloqueadaPermanente)) && (
                            <button
                              type="button"
                              disabled={actualizandoPrivacidad}
                              onClick={() => {
                                setMostrarMenuAdjuntar(false);
                                setVistaMenuOpciones("principal");
                                void handleCambiarPrivacidadChat("PASAR_A_VENTAS");
                              }}
                              style={{
                                width: "100%",
                                padding: "8px 10px",
                                borderRadius: "9px",
                                border: "1px solid #15803D",
                                background: "#F0FDF4",
                                textAlign: "left",
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                gap: "2px",
                              }}
                            >
                              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#166534" }}>
                                💼 Devolver a Ventas
                              </span>
                              <span style={{ fontSize: "0.69rem", color: "#166534", lineHeight: 1.35 }}>
                                Vuelve a mostrar este chat al equipo comercial.
                              </span>
                            </button>
                          )}
                        </div>
                      ) : vistaMenuOpciones === "asignar" ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              paddingBottom: "8px",
                              borderBottom: "1px solid var(--cb-f4f2ee, #F4F2EE)",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setVistaMenuOpciones("principal")}
                              title="Volver a Opciones"
                              aria-label="Volver"
                              style={{
                                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                background: "var(--cf-f8f7f4, #F8F7F4)",
                                color: "var(--ct-3a3530, #3A3530)",
                                borderRadius: "8px",
                                padding: "5px 10px",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                cursor: "pointer",
                              }}
                            >
                              <ArrowLeft size={14} />
                              <span>Volver</span>
                            </button>
                            <strong style={{ fontSize: "0.82rem", color: "var(--ct-221e1b, #221E1B)" }}>
                              Asignar al equipo
                            </strong>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              void handleAsignarVendedor("");
                              setMostrarMenuAdjuntar(false);
                              setVistaMenuOpciones("principal");
                            }}
                            style={{
                              width: "100%",
                              minHeight: "42px",
                              padding: "8px 12px",
                              borderRadius: "10px",
                              border: !conversacionActiva.asesoraAsignadaId
                                ? "1px solid var(--cb-221e1b, #221E1B)"
                                : "1px solid var(--cb-e6e2da, #E6E2DA)",
                              background: !conversacionActiva.asesoraAsignadaId
                                ? "var(--cf-f4f2ee, #F4F2EE)"
                                : "var(--cf-ffffff, #FFFFFF)",
                              color: "var(--ct-221e1b, #221E1B)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              fontSize: "0.81rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              textAlign: "left",
                            }}
                          >
                            <span>— Sin asignar (Cola general)</span>
                            {!conversacionActiva.asesoraAsignadaId && (
                              <Check size={15} color="#221E1B" />
                            )}
                          </button>

                          {tablero.equipo.map((m) => {
                            const activo = conversacionActiva.asesoraAsignadaId === m.usuarioId;
                            return (
                              <button
                                key={m.usuarioId}
                                type="button"
                                onClick={() => {
                                  void handleAsignarVendedor(m.usuarioId);
                                  setMostrarMenuAdjuntar(false);
                                  setVistaMenuOpciones("principal");
                                }}
                                style={{
                                  width: "100%",
                                  minHeight: "44px",
                                  padding: "8px 12px",
                                  borderRadius: "10px",
                                  border: activo ? "1px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  background: activo ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                                  color: "var(--ct-221e1b, #221E1B)",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "8px",
                                  cursor: "pointer",
                                  textAlign: "left",
                                }}
                              >
                                <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                                  <span style={{ fontSize: "0.81rem", fontWeight: 700 }}>
                                    {m.usuarioId === tablero.usuarioActualId
                                      ? `Yo (${m.nombre})`
                                      : m.nombre}
                                  </span>
                                  <span style={{ fontSize: "0.69rem", color: "var(--ct-847d74, #847D74)" }}>
                                    {m.rol} · {m.chatsActivos} chats activos
                                  </span>
                                </div>
                                {activo && <Check size={15} color="#221E1B" />}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                            gap: "12px 10px",
                          }}
                        >
                          {[
                            {
                              clave: "nota",
                              etiqueta: modoNotaInterna ? "Modo cliente" : "Nota",
                              titulo: modoNotaInterna
                                ? "Volver a escribir al cliente"
                                : "Escribir Nota Interna para el equipo",
                              esPeligro: false,
                              icono: <StickyNote size={20} />,
                              visible: true,
                              onAccion: () => {
                                setModoNotaInterna((prev) => !prev);
                                setMostrarMenuAdjuntar(false);
                                setTimeout(() => textareaCompositorRef.current?.focus(), 50);
                              },
                            },
                            {
                              clave: "documento",
                              etiqueta: "Documento",
                              titulo: "Adjuntar documento PDF, Word o Excel",
                              esPeligro: false,
                              icono: <FileText size={20} />,
                              visible: true,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                inputDocumentoAsesorRef.current?.click();
                              },
                            },
                            {
                              clave: "imagen",
                              etiqueta: "Imagen",
                              titulo: "Seleccionar imagen de la galería",
                              esPeligro: false,
                              icono: <ImagePlus size={20} />,
                              visible: true,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                inputFotoAsesorRef.current?.click();
                              },
                            },
                            {
                              clave: "foto",
                              etiqueta: "Foto",
                              titulo: "Tomar foto directa con la cámara",
                              esPeligro: false,
                              icono: <Camera size={20} />,
                              visible: true,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                inputCamaraAsesorRef.current?.click();
                              },
                            },
                            {
                              clave: "foto_entrega",
                              etiqueta: "Foto entrega",
                              titulo: "Subir o tomar foto de entrega y confirmar al cliente",
                              esPeligro: false,
                              icono: <CheckCircle2 size={20} color="#166534" />,
                              visible: !conversacionActiva.id.startsWith("rt-"),
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                const codAct =
                                  conversacionActiva.datosVenta?.codigoPedido ||
                                  comprasDeConversacionActiva[0]?.codigoOrden ||
                                  null;
                                setObjetivoFotoEntrega({
                                  ordenTallerId: null,
                                  codigoOrden: codAct,
                                  conversacionId: conversacionActiva.id,
                                  nombreCliente:
                                    conversacionActiva.fichaCliente?.nombrePersonalizado ||
                                    conversacionActiva.datosVenta?.nombreCliente ||
                                    conversacionActiva.remitenteNombre,
                                  fotoUrlActual: null,
                                });
                              },
                            },
                            {
                              clave: "rapida",
                              etiqueta: "Respuesta '/'",
                              titulo: "Abrir respuestas rápidas (/atajos)",
                              esPeligro: false,
                              icono: <Zap size={20} />,
                              visible: true,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                setMostrarMenuRespuestas(true);
                                setTimeout(() => textareaCompositorRef.current?.focus(), 50);
                              },
                            },
                            {
                              clave: "link_pago",
                              etiqueta: "Link Pago",
                              titulo: "Generar y enviar link de pago (/LinkPago) con valor editable",
                              esPeligro: false,
                              icono: <Link2 size={20} color="#2F4737" />,
                              visible: true,
                              onAccion: () => {
                                abrirModalLinkPago();
                              },
                            },
                            {
                              clave: "datos_pago",
                              etiqueta: "Datos Pago",
                              titulo:
                                "Insertar /DatosPago (link DeUna, datos bancarios y opción de tarjeta)",
                              esPeligro: false,
                              icono: <Building2 size={20} color="#2F4737" />,
                              visible: true,
                              onAccion: () => {
                                void aplicarComandoDatosPago();
                              },
                            },
                            {
                              clave: "factura",
                              etiqueta: "Factura",
                              titulo: "Enviar el enlace para que el cliente llene sus datos de facturación",
                              esPeligro: false,
                              icono: <FileText size={20} color="#2F4737" />,
                              visible: true,
                              onAccion: () => {
                                void aplicarComandoFactura();
                              },
                            },
                            {
                              clave: "personal",
                              etiqueta:
                                conversacionActiva.visibilidad === "SOLO_TITULAR"
                                  ? "Solo yo"
                                  : conversacionActiva.visibilidad === "SOLO_ADMIN"
                                    ? "Solo Admin"
                                    : "Personal",
                              titulo: "Convertir este chat en Personal o ajustar su privacidad",
                              esPeligro: false,
                              icono: <Lock size={20} color="#6B21A8" />,
                              visible: puedeGestionarPrivacidadConversacion(conversacionActiva),
                              onAccion: () => {
                                setVistaMenuOpciones("privacidad");
                              },
                            },
                            {
                              clave: "catalogo",
                              etiqueta: "Catálogo",
                              titulo:
                                "Enviar producto del catálogo (foto principal + link web + álbum)",
                              esPeligro: false,
                              icono: <Store size={20} />,
                              visible: true,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                setModalCatalogoChatAbierto(true);
                              },
                            },
                            {
                              clave: "asignar",
                              etiqueta: "Asignar",
                              titulo: "Asignar esta conversación a un miembro del equipo",
                              esPeligro: false,
                              icono: <UserCheck size={20} />,
                              visible: true,
                              onAccion: () => {
                                setVistaMenuOpciones("asignar");
                              },
                            },
                            {
                              clave: "compartir",
                              etiqueta: "Compartir",
                              titulo: "Compartir conversación en el Chat Grupal del Equipo",
                              esPeligro: false,
                              icono: <Share2 size={20} />,
                              visible: true,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                handleCompartirChatAlEquipo();
                              },
                            },
                            {
                              clave: "eliminar",
                              etiqueta: "Eliminar",
                              titulo:
                                "Eliminar conversación completa (Exclusivo Administrador)",
                              esPeligro: true,
                              icono: <Trash2 size={20} />,
                              visible: esAdminAplicacion,
                              onAccion: () => {
                                setMostrarMenuAdjuntar(false);
                                setConversacionAEliminar(conversacionActiva);
                              },
                            },
                          ]
                            .filter((item) => item.visible)
                            .map((item) => (
                              <button
                                key={item.clave}
                                type="button"
                                onClick={item.onAccion}
                                title={item.titulo}
                                aria-label={item.etiqueta}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  color: item.esPeligro ? "var(--ct-8a2e2e, #8A2E2E)" : "var(--ct-3a3530, #3A3530)",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  gap: "6px",
                                  padding: "4px 2px",
                                  cursor: "pointer",
                                }}
                              >
                                <span
                                  style={{
                                    width: "50px",
                                    height: "46px",
                                    borderRadius: "14px",
                                    background: item.esPeligro ? "var(--cf-faf2f2, #FAF2F2)" : "var(--cf-f4f2ee, #F4F2EE)",
                                    border: item.esPeligro
                                      ? "1px solid var(--cb-e5caca, #E5CACA)"
                                      : "1px solid var(--cb-e6e2da, #E6E2DA)",
                                    color: item.esPeligro ? "var(--ct-8a2e2e, #8A2E2E)" : "var(--ct-3a3530, #3A3530)",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  {item.icono}
                                </span>
                                <span
                                  style={{
                                    fontSize: "0.74rem",
                                    fontWeight: 600,
                                    color: item.esPeligro ? "var(--ct-8a2e2e, #8A2E2E)" : "var(--ct-57524c, #57524C)",
                                    lineHeight: 1.2,
                                    textAlign: "center",
                                  }}
                                >
                                  {item.etiqueta}
                                </span>
                              </button>
                            ))}
                        </div>
                      );

                    return (
                      <>
                        {/* En móvil: Bottom Sheet sobrio de pantalla inferior; en Web: Backdrop transparente click-outside */}
                        {mostrarMenuAdjuntar &&
                          (modoLayoutInbox === "movil" ? (
                            <div
                              role="dialog"
                              aria-label="Opciones de la conversación"
                              onClick={() => {
                                setMostrarMenuAdjuntar(false);
                                setVistaMenuOpciones("principal");
                              }}
                              style={{
                                position: "fixed",
                                inset: 0,
                                zIndex: 9940,
                                background: "rgba(24, 24, 27, 0.42)",
                                backdropFilter: "blur(2px)",
                                display: "flex",
                                alignItems: "flex-end",
                                justifyContent: "center",
                              }}
                            >
                              <div
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  width: "100%",
                                  maxHeight: "82dvh",
                                  overflowY: "auto",
                                  background: "var(--cf-ffffff, #FFFFFF)",
                                  color: "var(--ct-221e1b, #221E1B)",
                                  borderTop: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  borderRadius: "20px 20px 0 0",
                                  padding:
                                    "12px 18px calc(20px + env(safe-area-inset-bottom, 0px))",
                                  boxShadow: "0 -14px 36px rgba(24, 24, 27, 0.18)",
                                }}
                              >
                                <div
                                  style={{
                                    width: "40px",
                                    height: "4px",
                                    borderRadius: "999px",
                                    background: "var(--cf-d5cfc4, #D5CFC4)",
                                    margin: "0 auto 14px",
                                  }}
                                />
                                {contenidoPanelOpciones}
                              </div>
                            </div>
                          ) : (
                            <div
                              aria-hidden="true"
                              onClick={() => {
                                setMostrarMenuAdjuntar(false);
                                setVistaMenuOpciones("principal");
                              }}
                              style={{
                                position: "fixed",
                                inset: 0,
                                zIndex: 35,
                                background: "transparent",
                              }}
                            />
                          ))}

                        <div style={{ display: "flex", gap: "6px", alignItems: "flex-end" }}>
                          {/* Inputs ocultos para Imagen (galería), Foto (cámara) y Documento */}
                          <input
                            ref={inputFotoAsesorRef}
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const archivo = e.target.files?.[0];
                              if (archivo) void subirImagenAsesorOmnicanal(archivo);
                              e.target.value = "";
                            }}
                            style={{ display: "none" }}
                          />
                          <input
                            ref={inputCamaraAsesorRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => {
                              const archivo = e.target.files?.[0];
                              if (archivo) void subirImagenAsesorOmnicanal(archivo);
                              e.target.value = "";
                            }}
                            style={{ display: "none" }}
                          />
                          <input
                            ref={inputDocumentoAsesorRef}
                            type="file"
                            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,application/pdf"
                            onChange={(e) => {
                              const archivo = e.target.files?.[0];
                              if (archivo) void subirDocumentoAsesorOmnicanal(archivo);
                              e.target.value = "";
                            }}
                            style={{ display: "none" }}
                          />

                          {/* Contenedor relativo para anclar el Popover de "Opciones" exactamente encima del botón en Web */}
                          <div
                            style={{
                              position: "relative",
                              flexShrink: 0,
                              zIndex: mostrarMenuAdjuntar && modoLayoutInbox !== "movil" ? 45 : undefined,
                            }}
                          >
                            {mostrarMenuAdjuntar && modoLayoutInbox !== "movil" && (
                              <div
                                role="dialog"
                                aria-label="Opciones de la conversación"
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  position: "absolute",
                                  bottom: "calc(100% + 8px)",
                                  left: 0,
                                  width: "316px",
                                  maxHeight: "72vh",
                                  overflowY: "auto",
                                  background: "var(--cf-ffffff, #FFFFFF)",
                                  color: "var(--ct-221e1b, #221E1B)",
                                  borderRadius: "16px",
                                  padding: "14px",
                                  boxShadow: "0 16px 38px rgba(24, 24, 27, 0.14)",
                                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                                  zIndex: 50,
                                }}
                              >
                                {contenidoPanelOpciones}
                              </div>
                            )}

                            <button
                              type="button"
                              className="btn-responsive-accion"
                              disabled={subiendoImagenAsesor}
                              onClick={() => {
                                setMostrarMenuRespuestas(false);
                                setVistaMenuOpciones("principal");
                                setMostrarMenuAdjuntar((prev) => !prev);
                              }}
                              title="Opciones (Nota, Documento, Imagen, Foto, Respuesta '/', Catálogo, Asignar, Compartir)"
                              aria-label="Opciones"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "5px",
                                minWidth: modoLayoutInbox === "movil" ? "42px" : undefined,
                                minHeight: modoLayoutInbox === "movil" ? "42px" : undefined,
                                padding: modoLayoutInbox === "movil" ? "0 10px" : "9px 11px",
                                borderRadius: "10px",
                                border: mostrarMenuAdjuntar
                                  ? "1px solid var(--cb-221e1b, #221E1B)"
                                  : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: mostrarMenuAdjuntar ? "#221E1B" : "var(--cf-f8f7f4, #F8F7F4)",
                                color: mostrarMenuAdjuntar ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                cursor: subiendoImagenAsesor ? "wait" : "pointer",
                                flexShrink: 0,
                              }}
                            >
                              {subiendoImagenAsesor ? (
                                <Loader2 size={16} />
                              ) : (
                                <Plus
                                  size={18}
                                  style={{
                                    transform: mostrarMenuAdjuntar ? "rotate(45deg)" : "none",
                                    transition: "transform 160ms ease",
                                  }}
                                />
                              )}
                              <span className="btn-texto-responsive">Opciones</span>
                            </button>
                          </div>

                          <textarea
                            ref={textareaCompositorRef}
                            value={textoRespuesta}
                            onChange={(e) => setTextoRespuesta(e.target.value)}
                            onPaste={handlePegarImagenCompositor}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                void handleEnviarMensaje();
                              }
                            }}
                            rows={modoLayoutInbox === "movil" ? 1 : 2}
                            placeholder={
                              modoNotaInterna
                                ? "Nota interna…"
                                : modoLayoutInbox === "movil"
                                  ? "Mensaje, '/' Ayudas"
                                  : "Mensaje, '/' Ayudas"
                            }
                            style={{
                              flex: 1,
                              minWidth: 0,
                              minHeight: modoLayoutInbox === "movil" ? "42px" : "44px",
                              maxHeight: modoLayoutInbox === "movil" ? "180px" : "220px",
                              padding: modoLayoutInbox === "movil" ? "9px 11px" : "8px 11px",
                              lineHeight: 1.38,
                              borderRadius: "10px",
                              border: modoNotaInterna ? "1px solid var(--cb-d6c7a9, #D6C7A9)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: modoNotaInterna ? "var(--cf-faf6ec, #FAF6EC)" : "var(--cf-ffffff, #FFFFFF)",
                              color: "var(--ct-221e1b, #221E1B)",
                              fontSize: modoLayoutInbox === "movil" ? "16px" : "0.83rem",
                              fontFamily: "inherit",
                              resize: "none",
                              boxSizing: "border-box",
                              transition: "height 120ms ease",
                            }}
                          />

                          <button
                            type="submit"
                            className="btn-responsive-accion"
                            disabled={
                              enviandoMensaje ||
                              (!textoRespuesta.trim() &&
                                !imagenAdjuntaAsesorUrl &&
                                !documentoAdjuntoAsesor)
                            }
                            title={modoNotaInterna ? "Guardar nota interna" : "Enviar respuesta al cliente"}
                            aria-label="Enviar"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: "6px",
                              minWidth: modoLayoutInbox === "movil" ? "44px" : undefined,
                              minHeight: modoLayoutInbox === "movil" ? "42px" : undefined,
                              padding: modoLayoutInbox === "movil" ? "0 12px" : "10px 14px",
                              borderRadius: "10px",
                              border: "none",
                              background: modoNotaInterna ? "#44403C" : "#221E1B",
                              color: "#FFFFFF",
                              fontSize: "0.82rem",
                              fontWeight: 600,
                              cursor: enviandoMensaje ? "wait" : "pointer",
                              opacity:
                                !textoRespuesta.trim() &&
                                !imagenAdjuntaAsesorUrl &&
                                !documentoAdjuntoAsesor
                                  ? 0.48
                                  : 1,
                              flexShrink: 0,
                            }}
                          >
                            {enviandoMensaje ? <Loader2 size={16} /> : <Send size={16} />}
                            <span className="btn-texto-responsive">
                              {modoNotaInterna ? "Guardar" : "Enviar"}
                            </span>
                          </button>
                        </div>

                        {/* Progreso de la reanudación de IA en segundo plano */}
                        {conversacionActiva && reanudacionesEnCurso[conversacionActiva.id] && (() => {
                          const enCurso = reanudacionesEnCurso[conversacionActiva.id];
                          if (!enCurso) return null;
                          const seg = Math.max(
                            0,
                            Math.floor((relojReanudacionMs - enCurso.inicioMs) / 1000)
                          );
                          const paso =
                            enCurso.modo === "SILENCIOSO"
                              ? "Reactivando IA…"
                              : enCurso.modo === "MENSAJE_RETOMAR"
                                ? "Enviando la frase y reactivando IA…"
                                : seg < 4
                                  ? "Leyendo el historial y preparando el contexto…"
                                  : seg < 15
                                    ? "Carolina está redactando la respuesta…"
                                    : "Carolina sigue trabajando (catálogo, horarios o envío)…";
                          return (
                            <div
                              role="status"
                              aria-live="polite"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "8px 10px",
                                borderRadius: "9px",
                                background: "#F2F6F3",
                                border: "1px solid #CEDDD3",
                                color: "#2B4A36",
                                fontSize: "0.76rem",
                                fontWeight: 600,
                              }}
                            >
                              <style>{`@keyframes giroReanudarIa{to{transform:rotate(360deg)}}`}</style>
                              <Loader2
                                size={15}
                                style={{ flexShrink: 0, animation: "giroReanudarIa 0.9s linear infinite" }}
                              />
                              <span style={{ flex: 1 }}>{paso}</span>
                              <span style={{ fontVariantNumeric: "tabular-nums", opacity: 0.75 }}>
                                {seg} s
                              </span>
                            </div>
                          );
                        })()}

                        {/* Alertas y avisos reubicados DEBAJO del input de mensajes */}
                        {alertaAtencionHumanaActiva && (
                          <div
                            role="alert"
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              padding: "8px 10px",
                              borderRadius: "9px",
                              background: "#FFF7ED",
                              border: "1px solid #FB923C",
                              borderLeft: "4px solid #EA580C",
                              color: "#9A3412",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              flexWrap: "wrap",
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", flex: 1 }}>
                              <AlertTriangle size={15} style={{ flexShrink: 0, color: "#EA580C" }} />
                              <span>
                                <strong>
                                  {alertaAtencionHumanaActiva.tipo === "MULTIPLES_LINEAS_WHATSAPP"
                                    ? `Aviso Multi-WhatsApp (${alertaAtencionHumanaActiva.etiquetaCorta}) · IA activa:`
                                    : `Requiere Atención Humana (${alertaAtencionHumanaActiva.etiquetaCorta}):`}
                                </strong>{" "}
                                {alertaAtencionHumanaActiva.motivo}
                              </span>
                            </span>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                              {alertaAtencionHumanaActiva.tipo === "PAGO_SIN_RESPUESTA_5MIN" &&
                                conversacionActiva && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const dAuto = autoCompletarDatosVentaDesdeMensajes(
                                        conversacionActiva.datosVenta,
                                        mensajesActivos,
                                        conversacionActiva
                                      );
                                      handleInvocarRespuestaRapidaDesdeCampos(
                                        "/RecordarPago",
                                        dAuto,
                                        calcularTotalDatosVenta(dAuto)
                                      );
                                    }}
                                    title="Enviar recordatorio manual de confirmación de pago (/RecordarPago)"
                                    aria-label="Recordar Pago"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      padding: "5px 9px",
                                      borderRadius: "7px",
                                      border: "none",
                                      background: "#2E6F56",
                                      color: "#FFFFFF",
                                      fontSize: "0.72rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                  >
                                    <Send size={12} />
                                    <span>Recordar Pago</span>
                                  </button>
                                )}
                              {alertaAtencionHumanaActiva.tipo === "VALIDAR_COMPROBANTE_PAGO" &&
                                (esAdminAplicacion ? (
                                  <button
                                    type="button"
                                    disabled={validandoPagoAdmin}
                                    onClick={() => void handleValidarPagoTransferenciaAdmin()}
                                    title="Validar pago por transferencia y solicitar datos de tarjeta/receptor automáticamente"
                                    aria-label="Validar Pago"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      padding: "5px 10px",
                                      borderRadius: "7px",
                                      border: "none",
                                      background: "#15803D",
                                      color: "#FFFFFF",
                                      fontSize: "0.72rem",
                                      fontWeight: 700,
                                      cursor: validandoPagoAdmin ? "wait" : "pointer",
                                    }}
                                  >
                                    {validandoPagoAdmin ? <Loader2 size={12} /> : <Check size={12} />}
                                    <span>{validandoPagoAdmin ? "Validando…" : "Validar Pago"}</span>
                                  </button>
                                ) : (
                                  <span
                                    style={{
                                      padding: "4px 8px",
                                      borderRadius: "7px",
                                      background: "#FEF3C7",
                                      color: "#92400E",
                                      fontSize: "0.69rem",
                                      fontWeight: 700,
                                    }}
                                  >
                                    Solo Admin valida
                                  </span>
                                ))}
                              {conversacionActiva?.estadoAtencion !== "EN_ATENCION_ASESORA" &&
                                alertaAtencionHumanaActiva.tipo !== "MULTIPLES_LINEAS_WHATSAPP" && (
                                <button
                                  type="button"
                                  onClick={() => void handleCambiarEstado("EN_ATENCION_ASESORA")}
                                  title="Pausar IA y tomar este chat manualmente"
                                  aria-label="Tomar Chat"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: "5px 9px",
                                    borderRadius: "7px",
                                    border: "none",
                                    background: "#EA580C",
                                    color: "#FFFFFF",
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  <span>Tomar Chat</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void marcarAlertaAtencionHumanaRevisada()}
                                title="Marcar alerta de atención humana como revisada"
                                aria-label="Revisado"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "5px 9px",
                                  borderRadius: "7px",
                                  border: "1px solid #FB923C",
                                  background: "#FFFFFF",
                                  color: "#9A3412",
                                  fontSize: "0.72rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                <span>Revisado</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {preguntarReanudarIaConvId &&
                          conversacionActiva &&
                          preguntarReanudarIaConvId === conversacionActiva.id &&
                          !conversacionActiva.iaBloqueadaPermanente && (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "8px",
                                padding: "7px 10px",
                                borderRadius: "9px",
                                background: "#ECFDF5",
                                border: "1px solid #A7F3D0",
                                color: "#065F46",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                flexWrap: "wrap",
                              }}
                            >
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                <Bot size={15} style={{ flexShrink: 0, color: "#059669" }} />
                                <span>Respuesta manual enviada. ¿Deseas reanudar el modo automático (IA)?</span>
                              </span>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreguntarReanudarIaConvId(null);
                                    void handleCambiarEstado("BOT_ACTIVO");
                                  }}
                                  title="Re-leer chat, revisar resumen y reactivar IA"
                                  aria-label="Reanudar IA"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: "5px 10px",
                                    borderRadius: "7px",
                                    border: "none",
                                    background: "#059669",
                                    color: "#FFFFFF",
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  <Play size={11} />
                                  <span>Reanudar IA</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreguntarReanudarIaConvId(null)}
                                  title="Continuar atendiendo manualmente"
                                  aria-label="Seguir Manual"
                                  style={{
                                    padding: "5px 9px",
                                    borderRadius: "7px",
                                    border: "1px solid #A7F3D0",
                                    background: "#FFFFFF",
                                    color: "#065F46",
                                    fontSize: "0.72rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  Seguir Manual
                                </button>
                              </div>
                            </div>
                          )}

                        {solicitudTarjetaDetectada && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              padding: "7px 10px",
                              borderRadius: "9px",
                              background: "var(--cf-f0fdf4, #F0FDF4)",
                              border: "1px solid var(--cb-bbf7d0, #BBF7D0)",
                              color: "var(--ct-166534, #166534)",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              flexWrap: "wrap",
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <CreditCard size={15} />
                              <span>El cliente solicitó pago con tarjeta</span>
                            </span>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <button
                                type="button"
                                onClick={() => abrirModalLinkPago()}
                                title="Generar y enviar link de pago con tarjeta (/LinkPago)"
                                aria-label="Generar Link"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                  padding: "5px 10px",
                                  borderRadius: "7px",
                                  border: "none",
                                  background: "#2F4737",
                                  color: "#FFFFFF",
                                  fontSize: "0.73rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                <Link2 size={13} />
                                <span>Generar Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSolicitudTarjetaDescartadaMsgId(solicitudTarjetaDetectada.id)
                                }
                                title="Descartar sugerencia"
                                aria-label="Descartar"
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  color: "var(--ct-166534, #166534)",
                                  cursor: "pointer",
                                  padding: "2px 4px",
                                  display: "inline-flex",
                                  alignItems: "center",
                                }}
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </form>
              </>
            )}
          </div>

            {/* COLUMNA 3: CAMPOS DE VENTA (PEDIDO / ENTREGA / TARJETA) Y FICHA 360° */}
            <div
              style={{
                background: "var(--cf-faf8f5, #FAF8F5)",
                padding: "12px",
                display:
                  (modoLayoutInbox === "desktop" && fichaDerechaDesktop) ||
                  (modoLayoutInbox === "tablet" && mostrarFichaTablet) ||
                  (modoLayoutInbox === "movil" && vistaMovilInbox === "ficha")
                    ? "flex"
                    : "none",
                flexDirection: "column",
                gap: "11px",
                minHeight: 0,
                overflowY: "auto",
                minWidth: 0,
              }}
            >
              {modoLayoutInbox !== "desktop" && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingBottom: "8px",
                    borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  }}
                >
                  <strong style={{ fontSize: "0.86rem", color: "var(--ct-221e1b, #221E1B)" }}>
                    Campos de Venta y Datos 360°
                  </strong>
                  <button
                    type="button"
                    onClick={() => {
                      if (modoLayoutInbox === "movil") {
                        setVistaMovilInbox("chat");
                      } else {
                        setMostrarFichaTablet(false);
                      }
                    }}
                    title="Volver al visor de conversación"
                    aria-label="Volver al chat"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "5px 10px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <ArrowLeft size={13} />
                    <span>Chat</span>
                  </button>
                </div>
              )}

              {!conversacionActiva ? (
                <div style={{ fontSize: "0.8rem", color: "var(--ct-847d74, #847D74)" }}>
                  <strong style={{ color: "var(--ct-221e1b, #221E1B)" }}>Resumen Rápido del Portal</strong>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }}>
                    <div
                      style={{
                        padding: "10px",
                        borderRadius: "10px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      }}
                    >
                      <div style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>Usuarios Registrados Web</div>
                      <strong style={{ fontSize: "0.92rem", color: "var(--ct-221e1b, #221E1B)" }}>
                        {metricas.totalUsuariosRegistradosWeb}
                      </strong>
                    </div>
                    <div
                      style={{
                        padding: "10px",
                        borderRadius: "10px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      }}
                    >
                      <div style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>
                        Compras Web (Reg. / Invitados)
                      </div>
                      <strong style={{ fontSize: "0.9rem", color: "var(--ct-221e1b, #221E1B)" }}>
                        {metricas.comprasUsuariosRegistrados} reg. ·{" "}
                        {metricas.comprasInvitadosNoRegistrados} inv.
                      </strong>
                    </div>
                    <div
                      style={{
                        padding: "10px",
                        borderRadius: "10px",
                        background: "var(--cf-f2f5f3, #F2F5F3)",
                        border: "1px solid var(--cb-dce4df, #DCE4DF)",
                      }}
                    >
                      <div style={{ fontSize: "0.72rem", color: "var(--ct-2f4737, #2F4737)" }}>
                        Resolución Autónoma IA ARIA
                      </div>
                      <strong style={{ fontSize: "0.92rem", color: "var(--ct-2f4737, #2F4737)" }}>
                        {metricas.porcentajeResolucionIa}%
                      </strong>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* SECCIÓN PRINCIPAL: CAMPOS DE VENTA DEPURADOS (PEDIDO / ENTREGA / TARJETA + ENVÍO A TALLER) */}
                  <PanelCamposVentaChat
                    key={conversacionActiva.id}
                    negocio={negNorm}
                    conversacion={conversacionActiva}
                    esClienteCredito={Boolean(
                      conversacionActiva.tieneCredito ||
                        conversacionActiva.fichaCliente?.tieneCredito
                    )}
                    clienteId={
                      conversacionActiva.clienteId ?? contactoVinculadoActivo?.clienteId ?? null
                    }
                    mensajes={
                      mensajesConversacionId === conversacionActiva.id
                        ? mensajesActivos
                        : mensajesActivos.filter((m) => m.conversacionId === conversacionActiva.id)
                    }
                    onGuardado={(datosActualizados, nuevoNombreCliente) => {
                      setTablero((prev) => ({
                        ...prev,
                        conversaciones: prev.conversaciones.map((c) =>
                          c.id === conversacionActiva.id
                            ? {
                                ...c,
                                remitenteNombre:
                                  nuevoNombreCliente && nuevoNombreCliente.trim()
                                    ? nuevoNombreCliente.trim()
                                    : c.remitenteNombre,
                                datosVenta: datosActualizados,
                              }
                            : c
                        ),
                      }));
                    }}
                    onNotificar={(aviso) => {
                      setMensajeInfo(aviso);
                    }}
                    onAbrirLinkPago={(montoActual) => {
                      abrirModalLinkPago(montoActual > 0 ? montoActual : null);
                    }}
                    onEnviarLinkTarjeta={(clasif, cod) =>
                      aplicarComandoLinkTarjeta({
                        clasificacionPedido: clasif,
                        codigoPedido: cod,
                      })
                    }
                    onInvocarRespuestaRapida={(atajo, datosActuales, totalCalc) => {
                      handleInvocarRespuestaRapidaDesdeCampos(atajo, datosActuales, totalCalc);
                    }}
                    onEstadoAtencionCambiado={(estado) => {
                      const idConv = conversacionActiva.id;
                      setTablero((prev) => ({
                        ...prev,
                        conversaciones: prev.conversaciones.map((c) =>
                          c.id === idConv ? { ...c, estadoAtencion: estado } : c
                        ),
                      }));
                      void cargarMensajesConversacion(idConv, true);
                    }}
                    recargaPedidosExternoClave={recargaPedidosChatClave}
                    onFotoEntregaPedido={(ped) => {
                      setObjetivoFotoEntrega({
                        ordenTallerId: ped.ordenId ?? null,
                        codigoOrden: ped.codigo,
                        conversacionId: conversacionActiva.id,
                        nombreCliente:
                          conversacionActiva.fichaCliente?.nombrePersonalizado ||
                          conversacionActiva.datosVenta?.nombreCliente ||
                          conversacionActiva.remitenteNombre,
                        fotoUrlActual: null,
                      });
                    }}
                    resolverTextoRespuestaRapida={(atajo, datosActuales, totalCalc) => {
                      const plantilla = resolverRespuestaRapidaPorAtajo(atajo, tablero.respuestasRapidas);
                      if (!plantilla) return null;
                      const interpolado = interpolarRespuestaRapida(plantilla.contenido, {
                        nombre: conversacionActiva?.remitenteNombre,
                        asesor: tablero.usuarioActualNombre,
                        negocio: negNorm.toUpperCase(),
                        orden:
                          datosActuales.codigoPedido || comprasDeConversacionActiva[0]?.codigoOrden,
                        total: totalCalc > 0 ? totalCalc : null,
                        producto: datosActuales.producto ?? null,
                        sector: datosActuales.sector ?? null,
                        direccion: datosActuales.direccionReferencia ?? null,
                        ubicacionUrl: datosActuales.ubicacionUrl ?? null,
                        linkDatos: resolverLinkDatosPedidoChat(datosActuales),
                        linkCatalogo: resolverLinkCatalogoChat(datosActuales),
                      });
                      const conBoton = Boolean(extraerBotonUrlMensaje(interpolado).botonUrl);
                      return {
                        texto: interpolado,
                        requiereCompositor:
                          Boolean(plantilla.botonUrl) || Boolean(plantilla.imagenUrl) || conBoton,
                      };
                    }}
                    onAbrirEditorRespuestasRapidas={(atajoIni) => {
                      handleAbrirEditorRespuestasRapidas(atajoIni);
                    }}
                  />

                  {/* Perfil compacto y sobrio del contacto (clic para abrir Ficha 360°) */}
                  <div
                    onClick={() =>
                      setModalFichaClienteContexto({
                        conversacion: conversacionActiva,
                        contactoDirectorio: contactoVinculadoActivo,
                      })
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        setModalFichaClienteContexto({
                          conversacion: conversacionActiva,
                          contactoDirectorio: contactoVinculadoActivo,
                        });
                      }
                    }}
                    title="Clic para ver y editar ficha completa del cliente"
                    style={{
                      padding: "10px 11px",
                      borderRadius: "11px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                      <span
                        style={{
                          fontSize: "0.66rem",
                          fontWeight: 600,
                          padding: "2px 7px",
                          borderRadius: "999px",
                          background: "var(--cf-f4f2ee, #F4F2EE)",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          color: "var(--ct-57524c, #57524C)",
                        }}
                      >
                        {contactoVinculadoActivo?.tipoCuenta === "USUARIO_REGISTRADO" ||
                        conversacionActiva.usuarioId
                          ? "Registrado Web"
                          : comprasDeConversacionActiva.length > 0
                            ? "Comprador invitado"
                            : "Contacto directo"}
                      </span>
                      <span
                        style={{
                          fontSize: "0.68rem",
                          color: "var(--ct-57524c, #57524C)",
                          fontWeight: 600,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <Pencil size={11} />
                        <span>Editar ficha</span>
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "0.84rem", color: "var(--ct-221e1b, #221E1B)" }}>
                        {conversacionActiva.remitenteNombre}
                      </strong>
                      {conversacionActiva.fichaCliente?.calificacionEstrellas != null &&
                        conversacionActiva.fichaCliente.calificacionEstrellas > 0 && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "2px",
                              fontSize: "0.68rem",
                              fontWeight: 700,
                              color: "var(--ct-b45309, #B45309)",
                            }}
                          >
                            <Star size={11} fill="#D97706" color="#D97706" />
                            <span>{conversacionActiva.fichaCliente.calificacionEstrellas}/5</span>
                          </span>
                        )}
                    </div>

                    {conversacionActiva.remitenteTelefono && (
                      <span style={{ fontSize: "0.74rem", color: "var(--ct-6e6861, #6E6861)" }}>
                        WhatsApp: {conversacionActiva.remitenteTelefono}
                      </span>
                    )}
                    {(() => {
                      const lineaFicha = resolverLineaWhatsappConversacion(
                        conversacionActiva,
                        tablero.lineasWhatsapp
                      );
                      if (!lineaFicha) return null;
                      return (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            color: lineaFicha.color,
                          }}
                        >
                          <Smartphone size={11} />
                          <span>
                            Línea: {lineaFicha.nombre}
                            {lineaFicha.numero ? ` (${lineaFicha.numero})` : ""}
                          </span>
                        </span>
                      );
                    })()}
                    {conversacionActiva.remitenteCorreo && (
                      <span style={{ fontSize: "0.74rem", color: "var(--ct-6e6861, #6E6861)", wordBreak: "break-all" }}>
                        {conversacionActiva.remitenteCorreo}
                      </span>
                    )}
                    {conversacionActiva.fichaCliente?.notasCliente && (
                      <div
                        style={{
                          marginTop: "2px",
                          padding: "5px 8px",
                          borderRadius: "7px",
                          background: "var(--cf-faf6ec, #FAF6EC)",
                          border: "1px solid var(--cb-e8dec6, #E8DEC6)",
                          color: "var(--ct-745622, #745622)",
                          fontSize: "0.72rem",
                          lineHeight: 1.38,
                        }}
                      >
                        📝 {conversacionActiva.fichaCliente.notasCliente}
                      </div>
                    )}
                    {conversacionActiva.puenteOmnicanal?.ultimoProductoVistoWeb?.productoNombre && (
                      <div
                        style={{
                          marginTop: "2px",
                          padding: "5px 8px",
                          borderRadius: "7px",
                          background: "var(--cf-f2f6f3, #F2F6F3)",
                          border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                          color: "var(--ct-2b4a36, #2B4A36)",
                          fontSize: "0.71rem",
                          lineHeight: 1.35,
                        }}
                      >
                        🛍️ Vio en Web:{" "}
                        <strong>
                          {conversacionActiva.puenteOmnicanal.ultimoProductoVistoWeb.productoNombre}
                        </strong>
                      </div>
                    )}
                    <span style={{ fontSize: "0.67rem", color: "var(--ct-847d74, #847D74)" }}>
                      Mensajes IA: {conversacionActiva.mensajesIaConteo} · Humanos:{" "}
                      {conversacionActiva.mensajesHumanoConteo}
                    </span>
                  </div>

                  {/* Historial de Compras y Proformas Web de este contacto (sin el pedido en edición:
                      ese se abre con «Ver pedido» de los Campos de Venta) */}
                  {comprasVinculadasOtras.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                        Compras Web Vinculadas ({comprasVinculadasOtras.length})
                      </span>
                      {comprasVinculadasOtras.map((ord) => (
                        <div
                          key={ord.id}
                          style={{
                            padding: "8px 10px",
                            borderRadius: "9px",
                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            background: "var(--cf-ffffff, #FFFFFF)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "2px",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <a
                              href={`/panel/pedidos?pedido=${encodeURIComponent(ord.codigoOrden)}&abrir=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Abrir este pedido en Pedidos tienda"
                              style={{
                                fontSize: "0.76rem",
                                fontWeight: 700,
                                color: "var(--ct-1f1c19, #1F1C19)",
                                textDecoration: "underline",
                                textUnderlineOffset: "2px",
                              }}
                            >
                              {ord.codigoOrden} ↗
                            </a>
                            <strong style={{ fontSize: "0.76rem", color: "var(--ct-2f4737, #2F4737)" }}>
                              ${Number(ord.total).toFixed(2)}
                            </strong>
                          </div>
                          <span style={{ fontSize: "0.69rem", color: "var(--ct-847d74, #847D74)" }}>
                            {ord.estado} ·{" "}
                            {new Date(ord.creadoEn).toLocaleDateString("es-EC", {
                              day: "2-digit",
                              month: "short",
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* APOYO DE TALLER PARA VENDEDORAS: DISPONIBLES 1-2H E INVENTARIO DE ROSAS */}
                  {disponiblesHoy.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                        paddingTop: "8px",
                        borderTop: "1px solid var(--cb-ece8e1, #ECE8E1)",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          color: "var(--ct-745622, #745622)",
                          textTransform: "uppercase",
                        }}
                      >
                        ⚡ Entrega Inmediata 1–2h ({disponiblesHoy.length})
                      </span>
                      {disponiblesHoy.slice(0, 4).map((disp) => (
                        <div
                          key={disp.productoId}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "7px 8px",
                            borderRadius: "9px",
                            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                            background: "var(--cf-faf6ee, #FAF6EE)",
                          }}
                        >
                          {disp.imagenUrl && (
                            <img
                              src={disp.imagenUrl}
                              alt={disp.nombre}
                              style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "6px",
                                objectFit: "cover",
                              }}
                            />
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong
                              style={{
                                display: "block",
                                fontSize: "0.74rem",
                                color: "var(--ct-1f1c19, #1F1C19)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {disp.nombre}
                            </strong>
                            <span style={{ fontSize: "0.71rem", color: "var(--ct-2f4737, #2F4737)", fontWeight: 700 }}>
                              ${Number(disp.precio).toFixed(2)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const orig =
                                typeof window !== "undefined" ? window.location.origin : "";
                              const bloqueFoto =
                                disp.imagenUrl && /^https?:\/\//i.test(disp.imagenUrl)
                                  ? `\n![${disp.nombre}](${disp.imagenUrl})\n`
                                  : " ";
                              setTextoRespuesta(
                                `¡Tenemos disponible para entrega inmediata (1 a 2 horas) *${disp.nombre}* por $${Number(disp.precio).toFixed(2)} USD! 🌸${bloqueFoto}Puedes pedirlo directo aquí: ${orig}/producto/${disp.slug}`
                              );
                            }}
                            title="Insertar oferta de entrega inmediata en el mensaje"
                            aria-label="Ofrecer arreglo"
                            style={{
                              padding: "4px 8px",
                              borderRadius: "7px",
                              border: "none",
                              background: "#8F6A2E",
                              color: "#FFFFFF",
                              fontSize: "0.7rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Ofrecer
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {ultimoInvRosas && (
                    <div
                      style={{
                        padding: "8px 10px",
                        borderRadius: "9px",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        fontSize: "0.72rem",
                        color: "var(--ct-57524c, #57524C)",
                      }}
                    >
                      <strong style={{ display: "block", color: "var(--ct-1f1c19, #1F1C19)", marginBottom: "2px" }}>
                        🌹 Rosas ({formatearFechaCorteInventario(ultimoInvRosas.fechaCorte)})
                      </strong>
                      <span>{formatearResumenInventarioTexto(ultimoInvRosas.resumenColores)}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2.5: VENTAS CERRADAS Y COMISIONES (HOY PARA ASESORES / FULL ADMIN)
      ===================================================================== */}
      {pestana === "ventas_comisiones" && (
        <TableroVentasComisiones
          negocio={negNorm}
          equipo={tablero.equipo}
          esMovil={modoLayoutInbox === "movil"}
        />
      )}

      {/* =====================================================================
          PESTAÑA 2: COMPRAS REALIZADAS EN LA WEB (REGISTRADOS Y NO REGISTRADOS)
      ===================================================================== */}
      {pestana === "compras" && (
        <div
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "16px",
            padding: "clamp(14px, 3vw, 20px)",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Compras y Proformas Web — Usuarios Registrados e Invitados
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: "0.8rem", color: "var(--ct-847d74, #847D74)" }}>
                Monitorea todas las ventas generadas en el e-commerce distinguiendo clientes con
                cuenta registrada vs compradores invitados sin registro, e inicia seguimiento en 1
                clic.
              </p>
            </div>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {(
                [
                  { id: "todos", texto: `Todas (${metricas.totalComprasWeb})` },
                  {
                    id: "registrados",
                    texto: `✅ Registrados (${metricas.comprasUsuariosRegistrados})`,
                  },
                  {
                    id: "invitados",
                    texto: `🛒 No Registrados (${metricas.comprasInvitadosNoRegistrados})`,
                  },
                  { id: "eventos", texto: "✨ Eventos / Proformas" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltroTipoComprador(f.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border:
                      filtroTipoComprador === f.id ? "1px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: filtroTipoComprador === f.id ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                    color: filtroTipoComprador === f.id ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {f.texto}
                </button>
              ))}
            </div>
          </div>

          <DataGrid
            columnas={columnasComprasWeb}
            filas={pedidosFiltradosTab}
            idFila={(r) => r.id}
            nombreExportacion={`compras-web-${negNorm}`}
            contenidoExpandible={(p) => (
              <div
                style={{
                  padding: "10px 14px",
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  borderRadius: "10px",
                  fontSize: "0.8rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <strong>Detalle de Productos ({p.items?.length || 0}):</strong>
                {(p.items ?? []).map((it, idx) => (
                  <div key={idx}>
                    • {it.cantidad} × {it.descripcion} — ${Number(it.totalLinea).toFixed(2)}
                    {it.dedicatoria?.mensaje ? ` (💌 "${it.dedicatoria.mensaje}")` : ""}
                  </div>
                ))}
                {p.logistica?.direccion && (
                  <div>
                    📍 <strong>Entrega:</strong> {p.logistica.direccion} (
                    {p.logistica.destinatarioNombre})
                  </div>
                )}
              </div>
            )}
          />
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 3: USUARIOS REGISTRADOS EN LA WEB Y CONTACTOS INVITADOS 360°
      ===================================================================== */}
      {pestana === "usuarios" && (
        <div
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "16px",
            padding: "clamp(14px, 3vw, 20px)",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: "0.9rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Directorio Unificado de Usuarios Web y Compradores Invitados
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: "0.8rem", color: "var(--ct-847d74, #847D74)" }}>
                Sustituye la base de suscriptores de ManyChat sin cobro por contacto almacenado,
                cruzando membresías web, autorización LOPDP y compras acumuladas.{" "}
                <a
                  href="/panel/contactos?tab=directorio"
                  style={{
                    color: "#2F4737",
                    fontWeight: 700,
                    textDecoration: "underline",
                  }}
                >
                  Ver Contactos WhatsApp / Personales →
                </a>
              </p>
            </div>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {(
                [
                  { id: "todos", texto: `Todos (${usuariosYClientesUnicos.length})` },
                  {
                    id: "registrados",
                    texto: `✅ Registrados Web (${totalRegistradosWebUnicos})`,
                  },
                  {
                    id: "invitados",
                    texto: `🛒 Invitados (${
                      usuariosYClientesUnicos.length - totalRegistradosWebUnicos
                    })`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltroTipoUsuarioDir(f.id)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border:
                      filtroTipoUsuarioDir === f.id ? "1px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: filtroTipoUsuarioDir === f.id ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                    color: filtroTipoUsuarioDir === f.id ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {f.texto}
                </button>
              ))}
            </div>
          </div>

          <DataGrid
            columnas={columnasUsuariosWeb}
            filas={contactosFiltradosTab}
            idFila={(u) => u.claveUnica}
            nombreExportacion={`clientes-omnicanal-${negNorm}`}
            tamanoPaginaInicial={50}
            campoIndiceAlfabetico={(u) => u.nombre || ""}
            placeholderBusqueda="Buscar por nombre, correo o teléfono (ej. +593 96 320 0897)…"
          />
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 4: RESPUESTAS RÁPIDAS ('/' SNIPPETS)
      ===================================================================== */}
      {pestana === "respuestas_rapidas" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* Gestor de Respuestas Rápidas (/atajo) */}
          <div
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "16px",
              padding: "clamp(14px, 3vw, 20px)",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                ⚡ Respuestas Rápidas (Snippets &apos;/&apos; · {respuestasRapidasCombinadas.length})
              </h3>
              <p style={{ margin: "3px 0 0", fontSize: "0.79rem", color: "var(--ct-847d74, #847D74)" }}>
                Invócalos escribiendo <code>/</code> en el chat. Haz clic en <strong>Editar</strong> en cualquier tarjeta para modificar su texto. Variables:{" "}
                <code>{"{{nombre}}"}</code>, <code>{"{{total}}"}</code>, <code>{"{{sector}}"}</code>, <code>{"{{direccion}}"}</code>, <code>{"{{ubicacion_url}}"}</code>, <code>{"{{link_datos}}"}</code> y <code>[BOTONES: Opción 1 | Opción 2]</code>.
              </p>
            </div>

            <form
              onSubmit={handleGuardarRespuestaRapida}
              style={{
                display: "grid",
                gridTemplateColumns:
                  modoLayoutInbox === "desktop" ? "160px 1fr 140px auto" : "minmax(0, 1fr)",
                gap: "8px",
                alignItems: "start",
                background: formRespuesta.atajo
                  ? "var(--cf-f4faf6, #F4FAF6)"
                  : "var(--cf-f8f7f4, #F8F7F4)",
                padding: "12px",
                borderRadius: "12px",
                border: formRespuesta.atajo
                  ? "1px solid var(--cb-bbf7d0, #BBF7D0)"
                  : "1px solid var(--cb-e6e2da, #E6E2DA)",
              }}
            >
              <input
                type="text"
                value={formRespuesta.atajo}
                readOnly={Boolean(obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo))}
                onChange={(e) => setFormRespuesta((p) => ({ ...p, atajo: e.target.value }))}
                placeholder="/atajo"
                title={
                  obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo)
                    ? `Atajo del sistema (${obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo)}) — puedes editar el texto, no el atajo`
                    : "Atajo de la respuesta rápida (ej. /saludo)"
                }
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.8rem",
                  background: obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo)
                    ? "#F3F4F6"
                    : "#FFFFFF",
                }}
              />
              <input
                type="text"
                value={formRespuesta.titulo}
                onChange={(e) => setFormRespuesta((p) => ({ ...p, titulo: e.target.value }))}
                placeholder="Título descriptivo (ej. Horarios de entrega)"
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.8rem",
                }}
              />
              <select
                value={formRespuesta.categoria}
                onChange={(e) => setFormRespuesta((p) => ({ ...p, categoria: e.target.value }))}
                aria-label="Categoría de respuesta rápida"
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.8rem",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                }}
              >
                {categoriasRespuestasGestionadas.map((c) => (
                  <option key={c.nombre} value={c.nombre}>
                    {c.nombre}
                  </option>
                ))}
                {formRespuesta.categoria.trim() &&
                  !categoriasRespuestasGestionadas.some(
                    (c) => c.nombre.toLowerCase() === formRespuesta.categoria.trim().toLowerCase()
                  ) && (
                    <option value={formRespuesta.categoria.trim()}>
                      {formRespuesta.categoria.trim()}
                    </option>
                  )}
              </select>
              <div style={{ display: "inline-flex", gap: "6px" }}>
                <button
                  type="submit"
                  disabled={guardandoRespuesta}
                  title="Guardar mensaje predeterminado"
                  aria-label="Guardar plantilla"
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#1F1C19",
                    color: "#FFFFFF",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {formRespuesta.id ? "Actualizar" : "Guardar"}
                </button>
                {(formRespuesta.atajo || formRespuesta.contenido) && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormRespuesta({
                        atajo: "",
                        titulo: "",
                        categoria: "Ventas",
                        contenido: "",
                        botonTexto: "",
                        botonUrl: "",
                        imagenUrl: "",
                      })
                    }
                    title="Limpiar formulario"
                    aria-label="Cancelar"
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "#FFFFFF",
                      color: "#57524C",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                )}
              </div>
              <textarea
                value={formRespuesta.contenido}
                onChange={(e) => setFormRespuesta((p) => ({ ...p, contenido: e.target.value }))}
                rows={3}
                placeholder="Hola {{nombre}}, te saluda {{asesor}}…"
                style={{
                  gridColumn: "1 / -1",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.8rem",
                  fontFamily: "inherit",
                }}
              />
              <input
                type="text"
                maxLength={20}
                value={formRespuesta.botonTexto ?? ""}
                onChange={(e) => setFormRespuesta((p) => ({ ...p, botonTexto: e.target.value }))}
                placeholder="Texto botón WhatsApp (opcional, ej. Ver ejemplos)"
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.8rem",
                  background: "#FFFFFF",
                }}
              />
              <div
                style={{
                  gridColumn: modoLayoutInbox === "desktop" ? "2 / -1" : "1 / -1",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <input
                  type="url"
                  value={formRespuesta.botonUrl ?? ""}
                  onChange={(e) => setFormRespuesta((p) => ({ ...p, botonUrl: e.target.value }))}
                  placeholder="URL del botón (opcional, ej. https://photos.app.goo.gl/...)"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.8rem",
                    background: "#FFFFFF",
                  }}
                />
                {/^https?:\/\//i.test(String(formRespuesta.botonUrl || "").trim()) && (
                  <a
                    href={String(formRespuesta.botonUrl).trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir y probar enlace en nueva pestaña"
                    aria-label="Probar link"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "8px 11px",
                      borderRadius: "8px",
                      border: "1px solid #C6DEC9",
                      background: "#EAF3ED",
                      color: "#166534",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                      flexShrink: 0,
                    }}
                  >
                    <ExternalLink size={13} />
                    <span>Probar link</span>
                  </a>
                )}
              </div>
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <input
                  type="url"
                  value={formRespuesta.imagenUrl ?? ""}
                  onChange={(e) => setFormRespuesta((p) => ({ ...p, imagenUrl: e.target.value }))}
                  placeholder="URL de imagen adjunta (opcional, ej. https://www.tinkay.net/img/entregas/auto-reparto-arreglos.jpg)"
                  aria-label="URL de imagen adjunta"
                  style={{
                    flex: 1,
                    minWidth: "220px",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.8rem",
                    background: "#FFFFFF",
                  }}
                />
                {formRespuesta.imagenUrl?.trim() && (
                  <img
                    src={formRespuesta.imagenUrl.trim()}
                    alt="Vista previa adjunto"
                    style={{
                      width: "44px",
                      height: "36px",
                      objectFit: "cover",
                      borderRadius: "6px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    }}
                  />
                )}
              </div>
              <label
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                }}
              >
                <span>
                  ❓ Preguntas del cliente que responde (opcional, una por línea)
                </span>
                <textarea
                  value={formRespuesta.preguntasCliente ?? ""}
                  onChange={(e) => setFormRespuesta((p) => ({ ...p, preguntasCliente: e.target.value }))}
                  placeholder={"¿Puedo pagar con tarjeta?\n¿Aceptan transferencia?"}
                  aria-label="Preguntas del cliente que responde"
                  rows={3}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.8rem",
                    fontFamily: "inherit",
                    fontWeight: 400,
                    background: "#FFFFFF",
                    resize: "vertical",
                  }}
                />
                <span style={{ fontWeight: 400, fontSize: "0.7rem", color: "var(--ct-847d74, #847D74)" }}>
                  Carolina responde con este texto cuando el cliente hace una de estas preguntas. Úselo con la
                  categoría «Preguntas frecuentes».
                </span>
              </label>
            </form>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <div
                style={{
                  position: "relative",
                  flex: "1 1 240px",
                  minWidth: "200px",
                  maxWidth: "360px",
                }}
              >
                <Search
                  size={14}
                  style={{
                    position: "absolute",
                    left: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--ct-847d74, #847D74)",
                    pointerEvents: "none",
                  }}
                />
                <input
                  type="search"
                  value={busquedaRespuestasRapidas}
                  onChange={(e) => setBusquedaRespuestasRapidas(e.target.value)}
                  placeholder="Buscar atajo o álbum (ej. box corazón, iess 35)…"
                  aria-label="Buscar respuestas rápidas"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "7px 10px 7px 30px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.8rem",
                    background: "var(--cf-ffffff, #FFFFFF)",
                  }}
                />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => setFiltroCategoriaRespuestas("TODAS")}
                  title="Mostrar todas las categorías"
                  aria-label="Mostrar todas las categorías"
                  style={{
                    padding: "5px 10px",
                    borderRadius: "999px",
                    border:
                      filtroCategoriaRespuestas === "TODAS"
                        ? "1px solid #2F4737"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background:
                      filtroCategoriaRespuestas === "TODAS"
                        ? "#2F4737"
                        : "var(--cf-f8f7f4, #F8F7F4)",
                    color:
                      filtroCategoriaRespuestas === "TODAS"
                        ? "#FFFFFF"
                        : "var(--ct-221e1b, #221E1B)",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Todas ({respuestasRapidasCombinadas.length})
                </button>
                {categoriasRespuestasDisponibles.map(([cat, count]) => {
                  const activa = filtroCategoriaRespuestas === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFiltroCategoriaRespuestas(activa ? "TODAS" : cat)}
                      title={`Filtrar por categoría ${cat}`}
                      aria-label={`Filtrar por ${cat}`}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "999px",
                        border: activa
                          ? "1px solid #2F4737"
                          : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: activa ? "#2F4737" : "var(--cf-f8f7f4, #F8F7F4)",
                        color: activa ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setMostrarGestorCategoriasResp((v) => !v)}
                  title="Administrar categorías que se muestran como filtros deslizables al responder en el chat"
                  aria-label="Administrar categorías"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "5px 10px",
                    borderRadius: "999px",
                    border: mostrarGestorCategoriasResp
                      ? "1px solid #2F4737"
                      : "1px solid #8F6A2E",
                    background: mostrarGestorCategoriasResp ? "#2F4737" : "#FAF6EE",
                    color: mostrarGestorCategoriasResp ? "#FFFFFF" : "#745622",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Settings2 size={12} />
                  <span>Categorías</span>
                </button>
              </div>
            </div>

            {mostrarGestorCategoriasResp && (
              <div
                style={{
                  padding: "13px 14px",
                  borderRadius: "12px",
                  background: "var(--cf-faf8f5, #FAF8F5)",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <strong style={{ fontSize: "0.84rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                      Categorías de filtros al responder (&apos;/&apos;)
                    </strong>
                    <div style={{ fontSize: "0.73rem", color: "var(--ct-57524c, #57524C)" }}>
                      Activa, ordena, renombra o crea las categorías que aparecen en la barra deslizable del chat.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMostrarGestorCategoriasResp(false)}
                    title="Cerrar administrador de categorías"
                    aria-label="Cerrar categorías"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "28px",
                      height: "28px",
                      borderRadius: "7px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      cursor: "pointer",
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    type="text"
                    value={nuevaCategoriaResp}
                    onChange={(e) => setNuevaCategoriaResp(e.target.value)}
                    placeholder="Nueva categoría (ej. Condolencias, Promos…)"
                    aria-label="Nombre de nueva categoría"
                    style={{
                      flex: "1 1 200px",
                      minWidth: "180px",
                      padding: "7px 10px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      fontSize: "0.8rem",
                    }}
                  />
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "0.76rem",
                      color: "var(--ct-221e1b, #221E1B)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={nuevaCategoriaMostrarEnChat}
                      onChange={(e) => setNuevaCategoriaMostrarEnChat(e.target.checked)}
                    />
                    <span>Visible en chat</span>
                  </label>
                  <button
                    type="button"
                    disabled={guardandoCategoriasResp || !nuevaCategoriaResp.trim()}
                    onClick={async () => {
                      const nombreLimpio = nuevaCategoriaResp.replace(/\s+/g, " ").trim();
                      if (!nombreLimpio) return;
                      if (
                        categoriasRespuestasGestionadas.some(
                          (c) => c.nombre.toLowerCase() === nombreLimpio.toLowerCase()
                        )
                      ) {
                        setErrorMsg(`La categoría "${nombreLimpio}" ya existe.`);
                        return;
                      }
                      const lista: CategoriaRespuestaRapidaConfig[] = [
                        ...categoriasRespuestasGestionadas.map((c, i) => ({
                          nombre: c.nombre,
                          mostrarEnChat: c.mostrarEnChat,
                          orden: i + 1,
                        })),
                        {
                          nombre: nombreLimpio,
                          mostrarEnChat: nuevaCategoriaMostrarEnChat,
                          orden: categoriasRespuestasGestionadas.length + 1,
                        },
                      ];
                      const ok = await guardarConfigCategoriasRespuestas(lista, {
                        mensajeExito: `Categoría "${nombreLimpio}" agregada.`,
                      });
                      if (ok) {
                        setNuevaCategoriaResp("");
                        setFormRespuesta((p) => ({ ...p, categoria: nombreLimpio }));
                      }
                    }}
                    title="Crear nueva categoría"
                    aria-label="Agregar categoría"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "7px 12px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#2F4737",
                      color: "#FFFFFF",
                      fontSize: "0.77rem",
                      fontWeight: 700,
                      cursor:
                        guardandoCategoriasResp || !nuevaCategoriaResp.trim()
                          ? "not-allowed"
                          : "pointer",
                      opacity: nuevaCategoriaResp.trim() ? 1 : 0.55,
                    }}
                  >
                    {guardandoCategoriasResp ? <Loader2 size={13} /> : <Plus size={13} />}
                    <span>Agregar</span>
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  {categoriasRespuestasGestionadas.map((cat, idx) => {
                    const editandoEsta =
                      categoriaEditandoNombre?.original.toLowerCase() === cat.nombre.toLowerCase();
                    const esGeneral = cat.nombre.toLowerCase() === "general";
                    const moverCat = async (dir: "arriba" | "abajo") => {
                      const dest = dir === "arriba" ? idx - 1 : idx + 1;
                      if (dest < 0 || dest >= categoriasRespuestasGestionadas.length) return;
                      const copia = categoriasRespuestasGestionadas.map((c) => ({
                        nombre: c.nombre,
                        mostrarEnChat: c.mostrarEnChat,
                        orden: c.orden,
                      }));
                      const [mov] = copia.splice(idx, 1);
                      copia.splice(dest, 0, mov!);
                      await guardarConfigCategoriasRespuestas(
                        copia.map((c, i) => ({ ...c, orden: i + 1 }))
                      );
                    };
                    const alternarVisible = async () => {
                      const copia = categoriasRespuestasGestionadas.map((c, i) => ({
                        nombre: c.nombre,
                        mostrarEnChat: i === idx ? !c.mostrarEnChat : c.mostrarEnChat,
                        orden: i + 1,
                      }));
                      await guardarConfigCategoriasRespuestas(copia);
                    };
                    const guardarRenombre = async () => {
                      if (!categoriaEditandoNombre) return;
                      const nuevoNom = categoriaEditandoNombre.nuevo.replace(/\s+/g, " ").trim();
                      if (!nuevoNom) return;
                      const copia = categoriasRespuestasGestionadas.map((c, i) => ({
                        nombre: i === idx ? nuevoNom : c.nombre,
                        mostrarEnChat: c.mostrarEnChat,
                        orden: i + 1,
                      }));
                      const ok = await guardarConfigCategoriasRespuestas(copia, {
                        renombrar: { de: cat.nombre, a: nuevoNom },
                        mensajeExito: `Categoría renombrada a "${nuevoNom}".`,
                      });
                      if (ok) setCategoriaEditandoNombre(null);
                    };
                    const eliminarCat = async () => {
                      const copia = categoriasRespuestasGestionadas
                        .filter((_, i) => i !== idx)
                        .map((c, i) => ({
                          nombre: c.nombre,
                          mostrarEnChat: c.mostrarEnChat,
                          orden: i + 1,
                        }));
                      await guardarConfigCategoriasRespuestas(copia, {
                        eliminarReasignar:
                          cat.conteoRespuestas > 0
                            ? { eliminar: cat.nombre, destino: "General" }
                            : null,
                        mensajeExito:
                          cat.conteoRespuestas > 0
                            ? `Categoría "${cat.nombre}" eliminada (${cat.conteoRespuestas} respuestas movidas a General).`
                            : `Categoría "${cat.nombre}" eliminada.`,
                      });
                    };

                    return (
                      <div
                        key={cat.nombre}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          flexWrap: "wrap",
                          padding: "7px 10px",
                          borderRadius: "9px",
                          background: "var(--cf-ffffff, #FFFFFF)",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                        }}
                      >
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flex: "1 1 180px", minWidth: 0 }}>
                          <div style={{ display: "inline-flex", gap: "3px" }}>
                            <button
                              type="button"
                              disabled={guardandoCategoriasResp || idx === 0}
                              onClick={() => void moverCat("arriba")}
                              title="Mover categoría a la izquierda en los filtros"
                              aria-label="Subir categoría"
                              style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "6px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: idx === 0 ? "#9CA3AF" : "#1F1C19",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: idx === 0 ? "not-allowed" : "pointer",
                                opacity: idx === 0 ? 0.45 : 1,
                              }}
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={
                                guardandoCategoriasResp ||
                                idx === categoriasRespuestasGestionadas.length - 1
                              }
                              onClick={() => void moverCat("abajo")}
                              title="Mover categoría a la derecha en los filtros"
                              aria-label="Bajar categoría"
                              style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "6px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color:
                                  idx === categoriasRespuestasGestionadas.length - 1
                                    ? "#9CA3AF"
                                    : "#1F1C19",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor:
                                  idx === categoriasRespuestasGestionadas.length - 1
                                    ? "not-allowed"
                                    : "pointer",
                                opacity:
                                  idx === categoriasRespuestasGestionadas.length - 1 ? 0.45 : 1,
                              }}
                            >
                              <ArrowDown size={12} />
                            </button>
                          </div>

                          {editandoEsta ? (
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", flex: 1 }}>
                              <input
                                type="text"
                                value={categoriaEditandoNombre.nuevo}
                                onChange={(e) =>
                                  setCategoriaEditandoNombre({
                                    ...categoriaEditandoNombre,
                                    nuevo: e.target.value,
                                  })
                                }
                                style={{
                                  flex: 1,
                                  minWidth: "110px",
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  border: "1px solid #2F4737",
                                  fontSize: "0.78rem",
                                }}
                              />
                              <button
                                type="button"
                                disabled={guardandoCategoriasResp}
                                onClick={() => void guardarRenombre()}
                                title="Guardar nuevo nombre"
                                aria-label="Guardar nombre"
                                style={{
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "#2F4737",
                                  color: "#FFFFFF",
                                  fontSize: "0.72rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                <Check size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCategoriaEditandoNombre(null)}
                                title="Cancelar"
                                aria-label="Cancelar"
                                style={{
                                  padding: "4px 7px",
                                  borderRadius: "6px",
                                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  background: "#FFFFFF",
                                  color: "#57524C",
                                  cursor: "pointer",
                                }}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <strong style={{ fontSize: "0.8rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                                {cat.nombre}
                              </strong>
                              <span
                                style={{
                                  padding: "1px 7px",
                                  borderRadius: "999px",
                                  background: "var(--cf-f4f2ee, #F4F2EE)",
                                  color: "var(--ct-57524c, #57524C)",
                                  fontSize: "0.69rem",
                                  fontWeight: 700,
                                }}
                              >
                                {cat.total}
                              </span>
                            </>
                          )}
                        </div>

                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            disabled={guardandoCategoriasResp}
                            onClick={() => void alternarVisible()}
                            title={
                              cat.mostrarEnChat
                                ? "Visible en el menú '/' del chat — clic para ocultar"
                                : "Oculta en el menú '/' del chat — clic para mostrar"
                            }
                            aria-label="Alternar filtro en chat"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "4px 9px",
                              borderRadius: "999px",
                              border: cat.mostrarEnChat
                                ? "1px solid #16A34A"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: cat.mostrarEnChat ? "#ECFDF3" : "var(--cf-f8f7f4, #F8F7F4)",
                              color: cat.mostrarEnChat ? "#14532D" : "var(--ct-847d74, #847D74)",
                              fontSize: "0.71rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {cat.mostrarEnChat ? <Eye size={11} /> : <EyeOff size={11} />}
                            <span>{cat.mostrarEnChat ? "En chat" : "Oculta"}</span>
                          </button>

                          {!esGeneral && cat.conteoHerramientas === 0 && !editandoEsta && (
                            <button
                              type="button"
                              disabled={guardandoCategoriasResp}
                              onClick={() =>
                                setCategoriaEditandoNombre({
                                  original: cat.nombre,
                                  nuevo: cat.nombre,
                                })
                              }
                              title="Renombrar esta categoría en todas sus respuestas"
                              aria-label="Renombrar categoría"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "4px 8px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-221e1b, #221E1B)",
                                fontSize: "0.71rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              <Pencil size={11} />
                              <span>Renombrar</span>
                            </button>
                          )}

                          {!esGeneral && cat.conteoHerramientas === 0 && (
                            <button
                              type="button"
                              disabled={guardandoCategoriasResp}
                              onClick={() => void eliminarCat()}
                              title={
                                cat.conteoRespuestas > 0
                                  ? `Eliminar categoría y mover sus ${cat.conteoRespuestas} respuestas a General`
                                  : "Eliminar categoría"
                              }
                              aria-label="Eliminar categoría"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "26px",
                                height: "26px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-e5caca, #E5CACA)",
                                background: "var(--cf-faf2f2, #FAF2F2)",
                                color: "var(--ct-8a2e2e, #8A2E2E)",
                                cursor: "pointer",
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(270px, 100%), 1fr))",
                gap: "10px",
              }}
            >
              {respuestasRapidasVisibles.length === 0 ? (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    padding: "20px",
                    textAlign: "center",
                    borderRadius: "10px",
                    border: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                    color: "var(--ct-847d74, #847D74)",
                    fontSize: "0.82rem",
                  }}
                >
                  No hay respuestas rápidas que coincidan con el filtro actual.
                </div>
              ) : (
                respuestasRapidasVisibles.map((r) => {
                const esPorDefecto = r.id.startsWith("rrp-");
                const usoSistema = obtenerUsoSistemaRespuestaRapida(r.atajo);
                const esSistema = Boolean(usoSistema);
                const urlEnlaceProbar =
                  (r.botonUrl && /^https?:\/\//i.test(r.botonUrl.trim())
                    ? r.botonUrl.trim()
                    : null) ??
                  (r.contenido.match(/https?:\/\/[^\s<>"')\].,;]+/i)?.[0] ?? null);
                const editandoEsta =
                  formRespuesta.atajo.trim().toLowerCase() === r.atajo.trim().toLowerCase();
                return (
                  <div
                    key={r.id}
                    style={{
                      padding: "12px",
                      borderRadius: "10px",
                      border: editandoEsta
                        ? "1.5px solid #2F4737"
                        : esSistema
                          ? "1px solid #FDE68A"
                          : "1px solid var(--cb-e6e2da, #E6E2DA)",
                      background: editandoEsta ? "#F4FAF6" : "#FFFFFF",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          gap: "6px",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: "0.82rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                            <code style={{ color: "#2F4737" }}>{r.atajo}</code> · {r.titulo}
                          </strong>
                          <div style={{ marginTop: "4px", display: "flex", gap: "5px", flexWrap: "wrap" }}>
                            {esSistema ? (
                              <span
                                title={`Usada por el sistema (${usoSistema}). Puedes editar su texto libremente, pero no se puede eliminar.`}
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  padding: "1px 7px",
                                  borderRadius: "999px",
                                  background: "#FEF3C7",
                                  border: "1px solid #FDE68A",
                                  color: "#92400E",
                                }}
                              >
                                🔒 Sistema ({usoSistema})
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "#DCFCE7",
                                  color: "#166534",
                                }}
                              >
                                Libre · Eliminable
                              </span>
                            )}
                            {esSistema && !esPorDefecto && (
                              <span
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "#DCFCE7",
                                  color: "#166534",
                                }}
                              >
                                Texto personalizado
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: "0.64rem",
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: "#FAF9F6",
                                border: "1px solid #E6E2DA",
                                color: "#6E6861",
                              }}
                            >
                              {r.categoria}
                            </span>
                            <span
                              style={{
                                fontSize: "0.64rem",
                                fontWeight: 700,
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: "#F3F4F6",
                                color: "#374151",
                              }}
                              title="Veces enviada desde el chat"
                            >
                              ⚡ {r.usoConteo ?? 0} usos
                            </span>
                            {r.botonUrl && (
                              <>
                                <a
                                  href={r.botonUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    fontSize: "0.64rem",
                                    fontWeight: 700,
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: "#EAF3ED",
                                    border: "1px solid #C6DEC9",
                                    color: "#15803D",
                                    textDecoration: "none",
                                  }}
                                  title={`Abrir y probar: ${r.botonUrl}`}
                                >
                                  ↗ {r.botonTexto || "Ver ejemplos"}
                                </a>
                                <span
                                  style={{
                                    fontSize: "0.64rem",
                                    fontWeight: 700,
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: "#EFF6FF",
                                    border: "1px solid #BFDBFE",
                                    color: "#1D4ED8",
                                  }}
                                  title="Clics reales registrados en el botón"
                                >
                                  👆 {r.clicsConteo ?? 0} clics
                                </span>
                              </>
                            )}
                            {r.imagenUrl && (
                              <span
                                title={r.imagenUrl}
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "#EFF6FF",
                                  border: "1px solid #BFDBFE",
                                  color: "#1D4ED8",
                                }}
                              >
                                📷 Con imagen
                              </span>
                            )}
                            {(r.preguntasCliente ?? []).length > 0 && (
                              <span
                                title={`Carolina la usa para responder:\n${(r.preguntasCliente ?? []).join("\n")}`}
                                style={{
                                  fontSize: "0.64rem",
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: "999px",
                                  background: "#FEF3C7",
                                  border: "1px solid #FDE68A",
                                  color: "#92400E",
                                }}
                              >
                                ❓ Responde {(r.preguntasCliente ?? []).length} pregunta
                                {(r.preguntasCliente ?? []).length === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setFormRespuesta({
                                id: esPorDefecto ? undefined : r.id,
                                atajo: r.atajo,
                                titulo: r.titulo,
                                categoria: r.categoria,
                                contenido: r.contenido,
                                botonTexto: r.botonTexto ?? "",
                                botonUrl: r.botonUrl ?? "",
                                imagenUrl: r.imagenUrl ?? "",
                                preguntasCliente: (r.preguntasCliente ?? []).join("\n"),
                              });
                            }}
                            title={`Editar ${r.atajo}`}
                            aria-label={`Editar ${r.atajo}`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                              padding: "4px 8px",
                              borderRadius: "6px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: "#FFFFFF",
                              color: "#221E1B",
                              fontSize: "0.7rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            <Pencil size={12} />
                            <span>Editar</span>
                          </button>
                          {!esSistema && !esPorDefecto && (
                            <button
                              type="button"
                              onClick={() =>
                                setRespuestaPendienteEliminar({
                                  id: r.id,
                                  atajo: r.atajo,
                                  titulo: r.titulo,
                                })
                              }
                              title={`Eliminar ${r.atajo}`}
                              aria-label={`Eliminar ${r.atajo}`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                padding: "4px 6px",
                                borderRadius: "6px",
                                border: "1px solid #E5CACA",
                                background: "#FAF2F2",
                                color: "var(--ct-8a2e2e, #8A2E2E)",
                                cursor: "pointer",
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p
                        style={{
                          margin: "6px 0 0",
                          fontSize: "0.76rem",
                          color: "var(--ct-57524c, #57524C)",
                          lineHeight: 1.45,
                          whiteSpace: "pre-line",
                        }}
                      >
                        {r.contenido}
                      </p>
                      {urlEnlaceProbar && (
                        <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                          <a
                            href={urlEnlaceProbar}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Abrir y probar enlace: ${urlEnlaceProbar}`}
                            aria-label={`Probar link de ${r.titulo}`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "5px 10px",
                              borderRadius: "7px",
                              border: "1px solid #C6DEC9",
                              background: "#EAF3ED",
                              color: "#166534",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              textDecoration: "none",
                            }}
                          >
                            <ExternalLink size={12} />
                            <span>Probar link</span>
                          </a>
                        </div>
                      )}
                      {r.imagenUrl && (
                        <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
                          <img
                            src={r.imagenUrl}
                            alt={r.titulo}
                            style={{
                              width: "64px",
                              height: "44px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            }}
                          />
                          <span style={{ fontSize: "0.7rem", color: "#57524C" }}>
                            Imagen adjunta lista para envío
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 5: ESTADÍSTICAS DE USO (IA VS HUMANO, MENSAJES, CHATS ABIERTOS/CERRADOS)
      ===================================================================== */}
      {pestana === "estadisticas_uso" && (
        <PanelEstadisticasUsoChats
          negocio={negNorm}
          conversaciones={tablero.conversaciones}
          pedidosWeb={tablero.pedidosWeb}
          usuariosYClientes={tablero.usuariosYClientes}
          equipo={tablero.equipo}
          totalRespuestasRapidas={respuestasRapidasCombinadas.length}
          metricasGlobales={metricas}
          onIrAVista={(v) => setPestana(v)}
          onAbrirConversacion={(convId) => {
            setEstadoAperturaFiltro("todos");
            setFiltroIzquierdo("todos");
            setConversacionActivaId(convId);
            setVistaMovilInbox("chat");
            setPestana("inbox");
          }}
        />
      )}

      {/* Visor de imagen a pantalla completa (Ampliar, Descargar, Foto del Pedido, Reenviar WA o Al Equipo) */}
      <ModalVisorImagenChat
        abierto={Boolean(visorImagenDatos)}
        datos={visorImagenDatos}
        onCerrar={() => setVisorImagenDatos(null)}
        esFotoPedidoActual={Boolean(
          conversacionActiva &&
            visorImagenDatos &&
            conversacionActiva.datosVenta?.fotoReferenciaUrl?.trim() ===
              visorImagenDatos.url.trim()
        )}
        guardandoFotoPedido={guardandoFotoPedidoVisor}
        onConfigurarFotoPedido={
          conversacionActiva && visorImagenDatos
            ? async () => {
                const urlFoto = visorImagenDatos.url.trim();
                if (!urlFoto) return;
                setGuardandoFotoPedidoVisor(true);
                setErrorMsg(null);
                try {
                  const prevDatos = conversacionActiva.datosVenta ?? {};
                  const nuevosDatos: DatosVentaConversacion = {
                    ...prevDatos,
                    fotoReferenciaUrl: urlFoto,
                  };
                  const res = await guardarDatosVentaOmnicanalAction({
                    negocio: negNorm,
                    conversacionId: conversacionActiva.id,
                    datosVenta: nuevosDatos,
                    datosAnteriores: prevDatos,
                    origenCambio: "foto de referencia",
                  });
                  if (!res.ok) {
                    setErrorMsg(res.error);
                    return;
                  }
                  setTablero((prev) => ({
                    ...prev,
                    conversaciones: prev.conversaciones.map((c) =>
                      c.id === conversacionActiva.id ? { ...c, datosVenta: res.datosVenta } : c
                    ),
                  }));
                  setMensajeInfo(
                    "Foto configurada como referencia del pedido (visible en Pedidos y Taller)."
                  );
                } finally {
                  setGuardandoFotoPedidoVisor(false);
                }
              }
            : undefined
        }
        guardandoTarjeta={guardandoTarjetaVisor}
        onUsarComoTarjeta={
          conversacionActiva && visorImagenDatos
            ? async () => {
                const urlFoto = visorImagenDatos.url.trim();
                if (!urlFoto) return;
                const conv = conversacionActiva;
                setGuardandoTarjetaVisor(true);
                setErrorMsg(null);
                try {
                  // Leer la imagen en el navegador (los enlaces de WhatsApp caducan)
                  const urlLectura = /\.supabase\.co\//i.test(urlFoto)
                    ? urlFoto
                    : construirUrlProxyMediaOmnicanal(urlFoto, false);
                  const resImg = await fetch(urlLectura);
                  if (!resImg.ok) throw new Error("No se pudo leer la imagen.");
                  const blob = await resImg.blob();
                  const bitmap = await createImageBitmap(blob);
                  const proporcion = bitmap.width / Math.max(1, bitmap.height);
                  bitmap.close();
                  const archivo = new File([blob], "tarjeta-cliente.jpg", {
                    type: blob.type || "image/jpeg",
                  });
                  const imagenDataUrl =
                    blob.size > 1.5 * 1024 * 1024
                      ? await comprimirFotoComprobante(archivo)
                      : await new Promise<string>((resolver, rechazar) => {
                          const lector = new FileReader();
                          lector.onload = () => resolver(String(lector.result || ""));
                          lector.onerror = () => rechazar(new Error("No se pudo leer la imagen."));
                          lector.readAsDataURL(blob);
                        });
                  const res = await usarImagenComoTarjetaChatAction({
                    negocio: negNorm,
                    conversacionId: conv.id,
                    imagenDataUrl,
                    proporcion,
                  });
                  if (!res.ok) {
                    setErrorMsg(res.error);
                    return;
                  }
                  // Completar «Mensaje» y «Firma» del chat solo si están vacíos
                  const prevDatos = conv.datosVenta ?? {};
                  const nuevosDatos: DatosVentaConversacion = {
                    ...prevDatos,
                    tarjetaImagenUrl: res.imagenUrl,
                    dedicatoriaTarjeta:
                      prevDatos.dedicatoriaTarjeta?.trim() ||
                      res.mensajeLeido ||
                      "🖼️ Tarjeta en imagen enviada por el cliente",
                    firmaTarjeta: prevDatos.firmaTarjeta?.trim() || res.firmaLeida || prevDatos.firmaTarjeta,
                  };
                  const resDatos = await guardarDatosVentaOmnicanalAction({
                    negocio: negNorm,
                    conversacionId: conv.id,
                    datosVenta: nuevosDatos,
                    datosAnteriores: prevDatos,
                    origenCambio: "tarjeta en imagen",
                  });
                  if (resDatos.ok) {
                    setTablero((prev) => ({
                      ...prev,
                      conversaciones: prev.conversaciones.map((c) =>
                        c.id === conv.id ? { ...c, datosVenta: resDatos.datosVenta } : c
                      ),
                    }));
                  }
                  setVisorImagenDatos(null);
                  setMensajeInfo(
                    `💌 Imagen usada como tarjeta${res.codigoPedido ? ` de ${res.codigoPedido}` : ""}: quedó centrada en la tarjeta editable${res.mensajeLeido ? " y Aria copió el texto" : ""}.`
                  );
                } catch (err: any) {
                  setErrorMsg(err?.message || "No se pudo usar la imagen como tarjeta.");
                } finally {
                  setGuardandoTarjetaVisor(false);
                }
              }
            : undefined
        }
        onConfirmarPago={
          conversacionActiva && visorImagenDatos && esAdminAplicacion
            ? () => {
                const url = visorImagenDatos.url.trim();
                setVisorImagenDatos(null);
                if (url) setFotoConfirmarPago(url);
              }
            : undefined
        }
        onAbrirReenvio={(destinoInicial) => {
          if (!visorImagenDatos) return;
          const actual = visorImagenDatos;
          setVisorImagenDatos(null);
          setReenvioModalDatos({
            destino: destinoInicial,
            payload: {
              imagenUrl: actual.url,
              tituloImagen: actual.titulo,
              textoOriginal: actual.contextoReenvio?.textoOriginal ?? "",
              contextoCliente: actual.contextoReenvio,
            },
          });
        }}
      />

      {/* «Validar pago»: aviso estándar al cliente */}
      <ModalAvisoCliente
        abierto={Boolean(avisoPagoValidado)}
        descripcion={
          <>
            El pago quedó validado. ¿Le enviamos al cliente la confirmación? Revisa el mensaje
            antes de enviarlo.
          </>
        }
        texto={avisoPagoValidado?.texto ?? ""}
        onCambiarTexto={(texto) =>
          setAvisoPagoValidado((prev) => (prev ? { ...prev, texto } : prev))
        }
        enviando={Boolean(avisoPagoValidado?.enviando)}
        iaPausada={avisoPagoValidado?.estadoAtencion !== "BOT_ACTIVO"}
        onNoAvisar={() => setAvisoPagoValidado(null)}
        onEnviar={async (opciones) => {
          if (!avisoPagoValidado) return;
          const actual = avisoPagoValidado;
          setAvisoPagoValidado({ ...actual, enviando: true });
          const res = await enviarAvisoClienteOmnicanal({
            negocio: negNorm,
            conversacionId: actual.conversacionId,
            texto: actual.texto,
            estadoAtencionActual: actual.estadoAtencion,
            reiniciarIa: opciones?.reiniciarIa,
          });
          if (!res.ok) {
            setAvisoPagoValidado({ ...actual, enviando: false });
            setErrorMsg(res.error);
            return;
          }
          setAvisoPagoValidado(null);
          setMensajeInfo(res.mensaje);
          void recargarTablero(true);
          void cargarMensajesConversacion(actual.conversacionId, true);
        }}
      />

      {/* Confirmar pago usando una imagen del chat como recibo */}
      <ModalConfirmarPagoComprobante
        abierto={Boolean(fotoConfirmarPago && conversacionActiva)}
        negocio={negNorm}
        descripcion={
          conversacionActiva
            ? [
                conversacionActiva.datosVenta?.codigoPedido || conversacionActiva.remitenteNombre,
                conversacionActiva.datosVenta?.producto,
              ]
                .filter(Boolean)
                .join(" · ")
            : null
        }
        fotoUrl={fotoConfirmarPago}
        fotoUrlDescarga={
          fotoConfirmarPago && !/\.supabase\.co\//i.test(fotoConfirmarPago)
            ? construirUrlProxyMediaOmnicanal(fotoConfirmarPago, false)
            : fotoConfirmarPago
        }
        conversacionId={conversacionActiva?.id ?? null}
        puedeAvisarCliente={String(conversacionActiva?.canal || "").toLowerCase() === "whatsapp"}
        onCerrar={() => setFotoConfirmarPago(null)}
        onConfirmado={(resumen) => {
          setFotoConfirmarPago(null);
          setMensajeInfo(resumen);
          void recargarTablero(true);
          if (conversacionActiva) void cargarMensajesConversacion(conversacionActiva.id, true);
        }}
      />

      {/* Modal de reenvío rápido (a Chat Grupal del Equipo con @mención o a otro WhatsApp) */}
      <ModalReenviarMensajeChat
        abierto={Boolean(reenvioModalDatos)}
        negocio={negNorm}
        destinoInicial={reenvioModalDatos?.destino ?? "equipo"}
        datos={reenvioModalDatos?.payload ?? null}
        conversacionesWhatsapp={chatsWhatsappResumen}
        onCerrar={() => setReenvioModalDatos(null)}
        onExito={(confirmacion) => {
          setMensajeInfo(confirmacion);
          void recargarTablero(true);
        }}
      />

      {/* Modal selector de producto del Catálogo para enviar foto principal + link web + álbum */}
      <ModalSelectorCatalogoChat
        abierto={modalCatalogoChatAbierto}
        negocio={negNorm}
        wref={
          conversacionActiva &&
          conversacionActiva.canal === "whatsapp" &&
          /^[0-9a-f-]{36}$/i.test(conversacionActiva.id)
            ? generarCodigoRefWhatsapp(conversacionActiva.id)
            : null
        }
        esMovil={modoLayoutInbox === "movil"}
        enviandoDirecto={enviandoMensaje}
        onCerrar={() => setModalCatalogoChatAbierto(false)}
        onInsertarEnCompositor={handleInsertarProductoCatalogoEnCompositor}
        onEnviarDirecto={(sel) => void handleEnviarProductoCatalogoDirecto(sel)}
      />

      {/* Modal de Ficha Unificada del Cliente (Nombre editable, WhatsApp, Estrellas 1-5 y Notas) */}
      <ModalFichaClienteOmnicanal
        abierto={Boolean(modalFichaClienteContexto)}
        negocio={negNorm}
        esMovil={modoLayoutInbox === "movil"}
        conversacion={modalFichaClienteContexto?.conversacion ?? null}
        contactoDirectorio={modalFichaClienteContexto?.contactoDirectorio ?? null}
        puedeConfigurarCredito={esAdminAplicacion}
        todasConversaciones={tablero.conversaciones}
        pedidosWeb={tablero.pedidosWeb}
        onCerrar={() => setModalFichaClienteContexto(null)}
        onSeleccionarConversacion={(convDestinoId) => {
          setPestana("inbox");
          setEstadoAperturaFiltro("todos");
          setCanalFiltro("todos");
          setConversacionActivaId(convDestinoId);
          setVistaMovilInbox("chat");
        }}
        onGuardado={(resultado, opciones) => {
          const idsSet = new Set(resultado.conversacionesActualizadasIds);
          const telRes = normalizarTelefonoOmnicanal(resultado.remitenteTelefono);
          const mailRes = String(resultado.remitenteCorreo || "").trim().toLowerCase();

          setTablero((prev) => ({
            ...prev,
            conversaciones: prev.conversaciones.map((c) => {
              const telC = normalizarTelefonoOmnicanal(c.remitenteTelefono);
              const mailC = String(c.remitenteCorreo || "").trim().toLowerCase();
              const coincide =
                idsSet.has(c.id) ||
                (telRes && telRes.length >= 8 && telC === telRes) ||
                (mailRes && mailC && mailC === mailRes);
              if (!coincide) return c;
              const esPrincipal = modalFichaClienteContexto?.conversacion?.id === c.id;
              return {
                ...c,
                remitenteNombre: resultado.remitenteNombre,
                remitenteTelefono: esPrincipal
                  ? resultado.remitenteTelefono
                  : c.remitenteTelefono || resultado.remitenteTelefono,
                remitenteCorreo: esPrincipal
                  ? resultado.remitenteCorreo
                  : c.remitenteCorreo || resultado.remitenteCorreo,
                contactoClasificacion:
                  resultado.clasificacionContacto ?? c.contactoClasificacion ?? null,
                ...(resultado.clienteId && !c.clienteId ? { clienteId: resultado.clienteId } : {}),
                ...(resultado.tieneCredito !== undefined
                  ? {
                      tieneCredito: resultado.tieneCredito,
                      etiquetaCredito: resultado.etiquetaCredito ?? null,
                    }
                  : {}),
                fichaCliente: resultado.fichaCliente,
              };
            }),
            usuariosYClientes: prev.usuariosYClientes.map((u) => {
              const telU = normalizarTelefonoOmnicanal(u.telefono);
              const mailU = String(u.correo || "").trim().toLowerCase();
              const esMismoContacto =
                modalFichaClienteContexto?.contactoDirectorio?.claveUnica === u.claveUnica ||
                (telRes && telRes.length >= 8 && telU === telRes) ||
                (mailRes && mailU && mailU === mailRes);
              if (!esMismoContacto) return u;
              return {
                ...u,
                ...(resultado.clienteId && !u.clienteId ? { clienteId: resultado.clienteId } : {}),
                ...(resultado.tieneCredito !== undefined
                  ? {
                      tieneCredito: resultado.tieneCredito,
                      etiquetaCredito: resultado.etiquetaCredito ?? null,
                    }
                  : {}),
                nombre: resultado.remitenteNombre,
                telefono: resultado.remitenteTelefono || u.telefono,
                correo: resultado.remitenteCorreo || u.correo,
                calificacionEstrellas: resultado.fichaCliente.calificacionEstrellas ?? null,
                notasCliente: resultado.fichaCliente.notasCliente ?? null,
                clasificacionContacto:
                  resultado.clasificacionContacto ?? u.clasificacionContacto ?? null,
                prioridadDelivery:
                  resultado.prioridadDelivery ?? u.prioridadDelivery ?? null,
              };
            }),
          }));
          if (!opciones?.esAutoguardado) {
            setMensajeInfo("Ficha del cliente guardada y sincronizada en todos sus canales.");
          }
        }}
      />

      {/* Modal generador de Link de Pago desde Chat (/LinkPago) */}
      <ModalLinkPagoChat
        abierto={modalLinkPagoAbierto}
        negocio={negNorm}
        conversacion={conversacionActiva}
        mensajes={mensajesActivos}
        montoInicialOverride={montoLinkPagoOverride}
        esMovil={modoLayoutInbox === "movil"}
        enviandoChat={enviandoMensaje}
        onCerrar={() => {
          setModalLinkPagoAbierto(false);
          setMontoLinkPagoOverride(null);
        }}
        onEnviarLinkAlChat={handleEnviarLinkPagoDesdeModal}
        onInsertarEnCompositor={handleInsertarLinkPagoEnCompositor}
      />

      {/* Modal Compartir Chat (Link directo del equipo + Link externo con token seguro) */}
      <ModalCompartirChat
        abierto={modalCompartirChatAbierto}
        negocio={negNorm}
        conversacion={conversacionActiva}
        esMovil={modoLayoutInbox === "movil"}
        onCerrar={() => setModalCompartirChatAbierto(false)}
        onCompartirAlEquipo={handleCompartirChatAlEquipo}
        onNotificar={(msg) => {
          setMensajeInfo(msg);
          window.setTimeout(() => setMensajeInfo((prev) => (prev === msg ? null : prev)), 3200);
        }}
      />

      {/* Modal de administración de etiquetas (restringido a Admin y Operador de la tienda) */}
      {Boolean(tablero.esAdminEtiquetas) && (
        <ModalAdministrarEtiquetas
          abierto={modalEtiquetasAbierto}
          negocio={negNorm}
          etiquetas={etiquetasClasificacion}
          onCerrar={() => setModalEtiquetasAbierto(false)}
          onActualizado={() => {
            void recargarTablero(true);
          }}
        />
      )}

      {/* Modal de confirmación para eliminar una conversación completa (exclusivo Administrador) */}
      {esAdminAplicacion && conversacionAEliminar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar eliminación de conversación"
          onClick={() => {
            if (!eliminandoConversacion) setConversacionAEliminar(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9994,
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "var(--cf-ffffff, #FFFFFF)",
              borderRadius: "16px",
              border: "1px solid var(--cb-e5caca, #E5CACA)",
              boxShadow: "0 20px 50px rgba(15, 23, 42, 0.25)",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  background: "var(--cf-faf2f2, #FAF2F2)",
                  border: "1px solid var(--cb-e5caca, #E5CACA)",
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Trash2 size={20} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
                <strong style={{ fontSize: "0.96rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                  ¿Eliminar solo este chat (
                  {conversacionAEliminar.canal === "whatsapp" &&
                  conversacionAEliminar.lineaWhatsappNombre
                    ? `WhatsApp · ${conversacionAEliminar.lineaWhatsappNombre}`
                    : nombreLegibleCanal(conversacionAEliminar.canal)}
                  )?
                </strong>
                <span style={{ fontSize: "0.82rem", color: "var(--ct-57524c, #57524C)", lineHeight: 1.48 }}>
                  Se eliminará únicamente el hilo de{" "}
                  <strong style={{ color: "var(--ct-1f1c19, #1F1C19)" }}>
                    {conversacionAEliminar.canal === "whatsapp" &&
                    conversacionAEliminar.lineaWhatsappNombre
                      ? `WhatsApp (${conversacionAEliminar.lineaWhatsappNombre})`
                      : nombreLegibleCanal(conversacionAEliminar.canal)}
                  </strong>{" "}
                  con{" "}
                  <strong style={{ color: "var(--ct-1f1c19, #1F1C19)" }}>
                    {conversacionAEliminar.remitenteNombre}
                  </strong>
                  {conversacionAEliminar.remitenteTelefono
                    ? ` (${conversacionAEliminar.remitenteTelefono})`
                    : ""}
                  . Los demás canales o chats de este contacto se conservarán intactos.
                </span>
              </div>
            </div>

            <div
              style={{
                padding: "8px 11px",
                borderRadius: "9px",
                background: "var(--cf-faf6ee, #FAF6EE)",
                border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                color: "var(--ct-745622, #745622)",
                fontSize: "0.75rem",
                lineHeight: 1.4,
              }}
            >
              ⚠️ Acción exclusiva de Administrador. Si la persona vuelve a escribir en el futuro,
              se abrirá una conversación nueva limpia.
            </div>

            {(() => {
              const lista = pedidosChatAEliminar.lista;
              const eliminables = lista.filter((p) => p.eliminable);
              const conservados = lista.filter((p) => !p.eliminable);
              const filaPedido = (p: (typeof lista)[number]) => (
                <li key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                  <span>
                    <strong>{p.codigo}</strong>
                    {p.fechaEntrega ? ` · ${p.fechaEntrega.split("-").reverse().join("/")}` : ""}
                    {p.totalUsd ? ` · $${p.totalUsd.toFixed(2)}` : ""}
                  </span>
                  <span style={{ whiteSpace: "nowrap" }}>{p.estado}</span>
                </li>
              );
              return (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-faf9f6, #FAF9F6)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "9px",
                      cursor: eliminandoConversacion ? "not-allowed" : "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={eliminarPedidosConChat}
                      disabled={eliminandoConversacion}
                      onChange={(e) => setEliminarPedidosConChat(e.target.checked)}
                      style={{ marginTop: "2px", width: "16px", height: "16px", accentColor: "#8A2E2E" }}
                    />
                    <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <strong style={{ fontSize: "0.84rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                        Eliminar también los datos del pedido
                      </strong>
                      <span style={{ fontSize: "0.76rem", color: "var(--ct-57524c, #57524C)", lineHeight: 1.4 }}>
                        Datos del panel (producto, entrega, tarjeta) y enlaces de pago o pedidos{" "}
                        <strong>sin pagar</strong> de este chat. Los pedidos pagados nunca se eliminan desde el
                        chat.
                      </span>
                    </span>
                  </label>

                  {pedidosChatAEliminar.cargando ? (
                    <span style={{ fontSize: "0.76rem", color: "var(--ct-57524c, #57524C)" }}>
                      Revisando pedidos de este chat…
                    </span>
                  ) : pedidosChatAEliminar.error ? (
                    <span style={{ fontSize: "0.76rem", color: "#B91C1C" }}>
                      No se pudieron revisar los pedidos: {pedidosChatAEliminar.error}
                    </span>
                  ) : lista.length === 0 ? (
                    <span style={{ fontSize: "0.76rem", color: "var(--ct-57524c, #57524C)" }}>
                      Este chat no tiene pedidos ni enlaces de pago vinculados.
                    </span>
                  ) : (
                    <>
                      {eliminables.length > 0 && (
                        <div style={{ fontSize: "0.76rem", color: eliminarPedidosConChat ? "#8A2E2E" : "var(--ct-57524c, #57524C)" }}>
                          <div style={{ fontWeight: 700, marginBottom: "3px" }}>
                            {eliminarPedidosConChat ? "🗑️ Se eliminarán (sin pagar):" : "Sin pagar (se conservarán):"}
                          </div>
                          <ul style={{ margin: 0, paddingLeft: "16px", display: "flex", flexDirection: "column", gap: "2px" }}>
                            {eliminables.map(filaPedido)}
                          </ul>
                        </div>
                      )}
                      {conservados.length > 0 && (
                        <div style={{ fontSize: "0.76rem", color: "#2F4737" }}>
                          <div style={{ fontWeight: 700, marginBottom: "3px" }}>🔒 Se conservan (pagados o en taller):</div>
                          <ul style={{ margin: 0, paddingLeft: "16px", display: "flex", flexDirection: "column", gap: "2px" }}>
                            {conservados.map(filaPedido)}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            <div>
              <label
                htmlFor="confirm-eliminar-conversacion-omni"
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  marginBottom: "6px",
                }}
              >
                Escribe <strong>Eliminar</strong> o <strong>{conversacionAEliminar.id}</strong> para confirmar
              </label>
              <input
                id="confirm-eliminar-conversacion-omni"
                type="text"
                value={textoConfirmarEliminarConv}
                onChange={(e) => setTextoConfirmarEliminarConv(e.target.value)}
                placeholder="Escribe Eliminar"
                disabled={eliminandoConversacion}
                autoFocus
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "8px 11px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.84rem",
                  outline: "none",
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                disabled={eliminandoConversacion}
                onClick={() => setConversacionAEliminar(null)}
                title="Cancelar y conservar conversación"
                aria-label="Cancelar"
                style={{
                  minHeight: "40px",
                  padding: "8px 14px",
                  borderRadius: "10px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-57524c, #57524C)",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: eliminandoConversacion ? "not-allowed" : "pointer",
                }}
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={
                  eliminandoConversacion ||
                  !validarTextoConfirmacionEliminacion(
                    textoConfirmarEliminarConv,
                    conversacionAEliminar.id
                  )
                }
                onClick={() => void handleConfirmarEliminarConversacion()}
                title="Eliminar conversación permanentemente"
                aria-label="Eliminar conversación"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  minHeight: "40px",
                  padding: "8px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#8A2E2E",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor:
                    eliminandoConversacion
                      ? "wait"
                      : !validarTextoConfirmacionEliminacion(
                            textoConfirmarEliminarConv,
                            conversacionAEliminar.id
                          )
                        ? "not-allowed"
                        : "pointer",
                  opacity:
                    !eliminandoConversacion &&
                    !validarTextoConfirmacionEliminacion(
                      textoConfirmarEliminarConv,
                      conversacionAEliminar.id
                    )
                      ? 0.55
                      : 1,
                }}
              >
                {eliminandoConversacion ? <Loader2 size={15} /> : <Trash2 size={15} />}
                <span>{eliminandoConversacion ? "Eliminando…" : "Eliminar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {modalEditarRespuestasAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Editar respuestas rápidas"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1300,
            background: "rgba(24, 24, 27, 0.56)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "740px",
              borderRadius: "16px",
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              boxShadow: "0 20px 44px rgba(0,0,0,0.22)",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--ct-221e1b, #221E1B)" }}>
                  Editar Respuestas Rápidas
                </div>
                <div style={{ fontSize: "0.74rem", color: "var(--ct-716c66, #716C66)" }}>
                  Personaliza los mensajes de /SolicitarPago, /FechaEntrega, /HorarioEntrega, /ConfirmarDireccion, /QuienRecibe y más.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalEditarRespuestasAbierto(false)}
                title="Cerrar editor"
                aria-label="Cerrar"
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--ct-716c66, #716C66)",
                  cursor: "pointer",
                  padding: "4px",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: modoLayoutInbox === "movil" ? "1fr" : "240px 1fr",
                gap: "14px",
              }}
            >
              {/* Lista de atajos disponibles */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "5px",
                  maxHeight: "380px",
                  overflowY: "auto",
                  paddingRight: "4px",
                }}
              >
                <input
                  type="search"
                  value={busquedaRespuestasRapidas}
                  onChange={(e) => setBusquedaRespuestasRapidas(e.target.value)}
                  placeholder="Filtrar atajo o álbum…"
                  aria-label="Filtrar respuestas rápidas en modal"
                  style={{
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.76rem",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    flexShrink: 0,
                  }}
                />
                <select
                  value={filtroCategoriaRespuestas}
                  onChange={(e) => setFiltroCategoriaRespuestas(e.target.value)}
                  aria-label="Filtrar categoría de respuestas rápidas"
                  style={{
                    padding: "5px 8px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.74rem",
                    background: "var(--cf-f8f7f4, #F8F7F4)",
                    color: "var(--ct-221e1b, #221E1B)",
                    flexShrink: 0,
                  }}
                >
                  <option value="TODAS">Todas ({respuestasRapidasCombinadas.length})</option>
                  {categoriasRespuestasDisponibles.map(([cat, count]) => (
                    <option key={cat} value={cat}>
                      {cat} ({count})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setFormRespuesta({
                      atajo: "/",
                      titulo: "",
                      categoria: "Ventas",
                      contenido: "",
                      botonTexto: "",
                      botonUrl: "",
                      imagenUrl: "",
                    })
                  }
                  style={{
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "1px dashed #2E6F56",
                    background: "#F0FDF4",
                    color: "#166534",
                    fontSize: "0.76rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    textAlign: "left",
                    flexShrink: 0,
                  }}
                >
                  + Nueva plantilla
                </button>
                {respuestasRapidasVisibles.map((r) => {
                  const sel =
                    formRespuesta.atajo.trim().toLowerCase() === r.atajo.trim().toLowerCase();
                  const usoSis = obtenerUsoSistemaRespuestaRapida(r.atajo);
                  const esPorDef = r.id.startsWith("rrp-");
                  return (
                    <div
                      key={r.atajo}
                      style={{
                        display: "flex",
                        alignItems: "stretch",
                        flexShrink: 0,
                        borderRadius: "8px",
                        border: sel ? "1.5px solid #221E1B" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                        background: sel ? "#F5F3EE" : "var(--cf-ffffff, #FFFFFF)",
                        overflow: "hidden",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setFormRespuesta({
                            id: esPorDef ? undefined : r.id,
                            atajo: r.atajo,
                            titulo: r.titulo,
                            categoria: r.categoria,
                            contenido: r.contenido,
                            botonTexto: r.botonTexto ?? "",
                            botonUrl: r.botonUrl ?? "",
                            imagenUrl: r.imagenUrl ?? "",
                            preguntasCliente: (r.preguntasCliente ?? []).join("\n"),
                          })
                        }
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: "8px 10px",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          textAlign: "left",
                          display: "flex",
                          flexDirection: "column",
                          gap: "2px",
                        }}
                      >
                        <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#1F513F", display: "inline-flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                          <span>{r.atajo}</span>
                          {usoSis && (
                            <span
                              title={`Usada por el sistema (${usoSis}) — editable, no eliminable`}
                              style={{
                                fontSize: "0.6rem",
                                padding: "0 5px",
                                borderRadius: "999px",
                                background: "#FEF3C7",
                                color: "#92400E",
                              }}
                            >
                              🔒 Sistema
                            </span>
                          )}
                        </span>
                        <span style={{ fontSize: "0.7rem", color: "var(--ct-57524c, #57524C)" }}>
                          {r.titulo}
                        </span>
                      </button>
                      {!usoSis && !esPorDef && (
                        <button
                          type="button"
                          onClick={() =>
                            setRespuestaPendienteEliminar({
                              id: r.id,
                              atajo: r.atajo,
                              titulo: r.titulo,
                            })
                          }
                          title={`Eliminar ${r.atajo}`}
                          aria-label={`Eliminar ${r.atajo}`}
                          style={{
                            padding: "0 8px",
                            border: "none",
                            borderLeft: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            background: "#FAF2F2",
                            color: "#8A2E2E",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Formulario de edición */}
              <form
                onSubmit={(e) => void handleGuardarRespuestaRapida(e)}
                style={{ display: "flex", flexDirection: "column", gap: "10px" }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                    <span>Atajo (ej. /FechaEntrega)</span>
                    <input
                      type="text"
                      required
                      readOnly={Boolean(obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo))}
                      value={formRespuesta.atajo}
                      onChange={(e) =>
                        setFormRespuesta((prev) => ({ ...prev, atajo: e.target.value }))
                      }
                      placeholder="/FechaEntrega"
                      style={{
                        padding: "7px 9px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.8rem",
                        background: obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo)
                          ? "#F3F4F6"
                          : "#FFFFFF",
                      }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                    <span>Categoría</span>
                    <input
                      type="text"
                      value={formRespuesta.categoria}
                      onChange={(e) =>
                        setFormRespuesta((prev) => ({ ...prev, categoria: e.target.value }))
                      }
                      placeholder="Pagos / Logística / Tarjeta"
                      style={{
                        padding: "7px 9px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.8rem",
                      }}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                  <span>Título descriptivo</span>
                  <input
                    type="text"
                    required
                    value={formRespuesta.titulo}
                    onChange={(e) =>
                      setFormRespuesta((prev) => ({ ...prev, titulo: e.target.value }))
                    }
                    placeholder="Ej: Solicitar confirmación de pago"
                    style={{
                      padding: "7px 9px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      fontSize: "0.8rem",
                    }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                  <span>Mensaje de la plantilla</span>
                  <textarea
                    rows={5}
                    required
                    value={formRespuesta.contenido}
                    onChange={(e) =>
                      setFormRespuesta((prev) => ({ ...prev, contenido: e.target.value }))
                    }
                    placeholder="Usa {{total}}, {{sector}}, {{producto}}, {{nombre}} y [BOTONES: Opción 1 | Opción 2]"
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      fontSize: "0.81rem",
                      fontFamily: "inherit",
                      resize: "vertical",
                    }}
                  />
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "8px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                    <span>Botón URL (máx. 20)</span>
                    <input
                      type="text"
                      maxLength={20}
                      value={formRespuesta.botonTexto ?? ""}
                      onChange={(e) =>
                        setFormRespuesta((prev) => ({ ...prev, botonTexto: e.target.value }))
                      }
                      placeholder="Ver ejemplos"
                      style={{
                        padding: "7px 9px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.8rem",
                      }}
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                    <span>URL destino del botón (opcional)</span>
                    <input
                      type="url"
                      value={formRespuesta.botonUrl ?? ""}
                      onChange={(e) =>
                        setFormRespuesta((prev) => ({ ...prev, botonUrl: e.target.value }))
                      }
                      placeholder="https://photos.app.goo.gl/..."
                      style={{
                        padding: "7px 9px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.8rem",
                      }}
                    />
                  </label>
                </div>

                <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                  <span>URL de imagen adjunta (opcional)</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input
                      type="url"
                      value={formRespuesta.imagenUrl ?? ""}
                      onChange={(e) =>
                        setFormRespuesta((prev) => ({ ...prev, imagenUrl: e.target.value }))
                      }
                      placeholder="https://www.tinkay.net/img/entregas/auto-reparto-arreglos.jpg"
                      style={{
                        flex: 1,
                        padding: "7px 9px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.8rem",
                      }}
                    />
                    {formRespuesta.imagenUrl?.trim() && (
                      <img
                        src={formRespuesta.imagenUrl.trim()}
                        alt="Vista previa adjunto"
                        style={{
                          width: "44px",
                          height: "36px",
                          objectFit: "cover",
                          borderRadius: "6px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        }}
                      />
                    )}
                  </div>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.72rem", fontWeight: 700 }}>
                  <span>❓ Preguntas del cliente que responde (opcional, una por línea)</span>
                  <textarea
                    value={formRespuesta.preguntasCliente ?? ""}
                    onChange={(e) =>
                      setFormRespuesta((prev) => ({ ...prev, preguntasCliente: e.target.value }))
                    }
                    placeholder={"¿Puedo pagar con tarjeta?\n¿Aceptan transferencia?"}
                    rows={3}
                    style={{
                      padding: "7px 9px",
                      borderRadius: "8px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      fontSize: "0.8rem",
                      fontFamily: "inherit",
                      fontWeight: 400,
                      resize: "vertical",
                    }}
                  />
                  <span style={{ fontWeight: 400, fontSize: "0.68rem", color: "var(--ct-716c66, #716C66)" }}>
                    Carolina responde con este texto cuando el cliente hace una de estas preguntas.
                  </span>
                </label>

                <div style={{ fontSize: "0.7rem", color: "var(--ct-716c66, #716C66)" }}>
                  Variables disponibles: <code>{"{{total}}"}</code>, <code>{"{{producto}}"}</code>,{" "}
                  <code>{"{{sector}}"}</code>, <code>{"{{direccion}}"}</code>,{" "}
                  <code>{"{{ubicacion_url}}"}</code>, <code>{"{{link_datos}}"}</code>,{" "}
                  <code>{"{{nombre}}"}</code> y <code>[BOTONES: Opción 1 | Opción 2]</code>.
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setModalEditarRespuestasAbierto(false)}
                    style={{
                      minHeight: "36px",
                      padding: "7px 14px",
                      borderRadius: "9px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoRespuesta || !formRespuesta.atajo.trim() || !formRespuesta.contenido.trim()}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      minHeight: "36px",
                      padding: "7px 16px",
                      borderRadius: "9px",
                      border: "none",
                      background: "#2E6F56",
                      color: "#FFFFFF",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: guardandoRespuesta ? "wait" : "pointer",
                    }}
                  >
                    {guardandoRespuesta ? <Loader2 size={14} /> : <Check size={14} />}
                    <span>{guardandoRespuesta ? "Guardando…" : "Guardar"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {modalResumenAgente && (() => {
        const analisis = modalResumenAgente.analisis;
        const datosActualesModal =
          conversacionActiva && conversacionActiva.id === modalResumenAgente.conversacionId
            ? conversacionActiva.datosVenta ?? {}
            : {};
        const filasDetectadas = analisis
          ? CAMPOS_RESUMEN_FINAL_CHAT.map((def) => {
              const valorFinal = analisis.valoresFinales[def.clave];
              const textoFinal = formatearValorCampoResumen(def.clave, valorFinal, def.esMoneda);
              if (!textoFinal) return null;
              const valorActual = datosActualesModal[def.clave];
              const textoActual = formatearValorCampoResumen(def.clave, valorActual, def.esMoneda);
              const esIgual =
                textoActual !== "" &&
                String(valorFinal).trim().toLowerCase() === String(valorActual).trim().toLowerCase();
              const estado: "nuevo" | "cambio" | "igual" = !textoActual
                ? "nuevo"
                : esIgual
                  ? "igual"
                  : "cambio";
              return { def, textoFinal, textoActual, estado };
            }).filter(
              (
                item
              ): item is {
                def: (typeof CAMPOS_RESUMEN_FINAL_CHAT)[number];
                textoFinal: string;
                textoActual: string;
                estado: "nuevo" | "cambio" | "igual";
              } => item !== null
            )
          : [];
        const cantidadSeleccionados = filasDetectadas.filter(
          (f) => modalResumenAgente.camposSeleccionados[f.def.clave]
        ).length;
        const etiquetaMotor =
          analisis?.origenAnalisis === "gemini"
            ? "IA · Gemini"
            : analisis?.origenAnalisis === "openai"
              ? "IA · OpenAI"
              : "Análisis local";

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resumen y valores finales del chat"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1300,
              background: "rgba(24, 24, 27, 0.56)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "620px",
                borderRadius: "16px",
                background: "var(--cf-ffffff, #FFFFFF)",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                boxShadow: "0 20px 44px rgba(0,0,0,0.22)",
                padding: "18px 20px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                maxHeight: "90vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
                  <span
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "10px",
                      background: "#F5F3FF",
                      color: "#5B21B6",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Sparkles size={18} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: "0.95rem",
                        color: "var(--ct-221e1b, #221E1B)",
                      }}
                    >
                      Resumen y Valores Finales
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        flexWrap: "wrap",
                        fontSize: "0.74rem",
                        color: "var(--ct-716c66, #716C66)",
                      }}
                    >
                      <span>{modalResumenAgente.remitenteNombre}</span>
                      {analisis && (
                        <>
                          <span>·</span>
                          <span
                            style={{
                              padding: "1px 7px",
                              borderRadius: "999px",
                              background:
                                analisis.origenAnalisis === "local" ? "#F3F4F6" : "#F5F3FF",
                              color:
                                analisis.origenAnalisis === "local" ? "#4B5563" : "#5B21B6",
                              fontWeight: 700,
                              fontSize: "0.68rem",
                            }}
                          >
                            {etiquetaMotor}
                          </span>
                          <span>· {analisis.totalMensajesLeidos} mensajes</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalResumenAgente(null)}
                  title="Cerrar resumen"
                  aria-label="Cerrar"
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "var(--ct-716c66, #716C66)",
                    cursor: "pointer",
                    padding: "4px",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              {modalResumenAgente.cargando ? (
                <div
                  style={{
                    padding: "28px 12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    color: "var(--ct-57524c, #57524C)",
                    fontSize: "0.84rem",
                  }}
                >
                  <Loader2 size={18} />
                  <span>Leyendo el chat y consolidando valores finales…</span>
                </div>
              ) : (
                <>
                  {modalResumenAgente.error && (
                    <div
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        background: "#FEF2F2",
                        border: "1px solid #FECACA",
                        color: "#991B1B",
                        fontSize: "0.81rem",
                      }}
                    >
                      {modalResumenAgente.error}
                    </div>
                  )}

                  {analisis && (
                    <>
                      <div
                        style={{
                          padding: "11px 13px",
                          borderRadius: "10px",
                          background: "var(--cf-f7f5f0, #F7F5F0)",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          fontSize: "0.82rem",
                          lineHeight: 1.5,
                          color: "var(--ct-221e1b, #221E1B)",
                          whiteSpace: "pre-line",
                        }}
                      >
                        {analisis.resumenEjecutivo}
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {analisis.valoresFinales.producto && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#E8F3EE",
                              color: "#1F513F",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                            }}
                          >
                            🌸 {analisis.valoresFinales.producto}
                          </span>
                        )}
                        {typeof analisis.valoresFinales.totalFinalUsd === "number" &&
                          analisis.valoresFinales.totalFinalUsd > 0 && (
                            <span
                              style={{
                                padding: "4px 9px",
                                borderRadius: "999px",
                                background: "#EEF2FF",
                                color: "#3730A3",
                                fontSize: "0.73rem",
                                fontWeight: 700,
                              }}
                            >
                              💵 Total final: ${analisis.valoresFinales.totalFinalUsd.toFixed(2)}
                            </span>
                          )}
                        {analisis.valoresFinales.fechaEntrega && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#F5F3EE",
                              color: "#3A3530",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                            }}
                          >
                            📅 {analisis.valoresFinales.fechaEntrega}
                          </span>
                        )}
                        {(analisis.valoresFinales.horaExacta ||
                          analisis.valoresFinales.franjaHora) && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#F5F3EE",
                              color: "#3A3530",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                            }}
                          >
                            ⏰{" "}
                            {analisis.valoresFinales.horaExacta ||
                              analisis.valoresFinales.franjaHora}
                          </span>
                        )}
                      </div>

                      {analisis.cambiosOContradicciones.length > 0 && (
                        <div
                          style={{
                            padding: "10px 12px",
                            borderRadius: "10px",
                            background: "#FFFBEB",
                            border: "1px solid #FDE68A",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              color: "#92400E",
                            }}
                          >
                            🔄 Cambios aclarados en el chat (se toma la decisión final):
                          </div>
                          <ul
                            style={{
                              margin: 0,
                              paddingLeft: "18px",
                              fontSize: "0.78rem",
                              color: "#78350F",
                              lineHeight: 1.45,
                            }}
                          >
                            {analisis.cambiosOContradicciones.map((c, idx) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {analisis.pendientesConfirmar.length > 0 && (
                        <div style={{ fontSize: "0.77rem", color: "#92400E" }}>
                          <strong>Pendiente por confirmar:</strong>{" "}
                          {analisis.pendientesConfirmar.join(", ")}.
                        </div>
                      )}

                      <div
                        style={{
                          borderRadius: "12px",
                          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            padding: "8px 12px",
                            background: "var(--cf-f7f5f0, #F7F5F0)",
                            borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "0.76rem",
                              fontWeight: 700,
                              color: "var(--ct-221e1b, #221E1B)",
                            }}
                          >
                            Valores finales detectados ({filasDetectadas.length})
                          </span>
                          {filasDetectadas.length > 0 && (
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  const todos: Record<string, boolean> = {};
                                  for (const f of filasDetectadas) todos[f.def.clave] = true;
                                  setModalResumenAgente((prev) =>
                                    prev ? { ...prev, camposSeleccionados: todos } : prev
                                  );
                                }}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  color: "#2E6F56",
                                  fontSize: "0.72rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  padding: "2px 4px",
                                }}
                              >
                                Todos
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setModalResumenAgente((prev) =>
                                    prev ? { ...prev, camposSeleccionados: {} } : prev
                                  )
                                }
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  color: "var(--ct-716c66, #716C66)",
                                  fontSize: "0.72rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  padding: "2px 4px",
                                }}
                              >
                                Ninguno
                              </button>
                            </div>
                          )}
                        </div>

                        {filasDetectadas.length === 0 ? (
                          <div
                            style={{
                              padding: "12px",
                              fontSize: "0.79rem",
                              color: "var(--ct-716c66, #716C66)",
                            }}
                          >
                            No se detectaron campos de pedido confirmados todavía en este chat.
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column" }}>
                            {filasDetectadas.map(({ def, textoFinal, textoActual, estado }) => {
                              const marcado = Boolean(
                                modalResumenAgente.camposSeleccionados[def.clave]
                              );
                              return (
                                <label
                                  key={def.clave}
                                  style={{
                                    display: "flex",
                                    alignItems: "flex-start",
                                    gap: "10px",
                                    padding: "8px 12px",
                                    borderBottom: "1px solid #F1EEE8",
                                    background: marcado ? "#FAFDFB" : "transparent",
                                    cursor: "pointer",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={marcado}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      setModalResumenAgente((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              camposSeleccionados: {
                                                ...prev.camposSeleccionados,
                                                [def.clave]: checked,
                                              },
                                            }
                                          : prev
                                      );
                                    }}
                                    style={{ marginTop: "3px", accentColor: "#2E6F56" }}
                                  />
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "6px",
                                        flexWrap: "wrap",
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: "0.73rem",
                                          fontWeight: 700,
                                          color: "var(--ct-57524c, #57524C)",
                                        }}
                                      >
                                        {def.etiqueta}
                                      </span>
                                      <span
                                        style={{
                                          padding: "1px 6px",
                                          borderRadius: "999px",
                                          fontSize: "0.66rem",
                                          fontWeight: 700,
                                          background:
                                            estado === "nuevo"
                                              ? "#DCFCE7"
                                              : estado === "cambio"
                                                ? "#FEF3C7"
                                                : "#F3F4F6",
                                          color:
                                            estado === "nuevo"
                                              ? "#166534"
                                              : estado === "cambio"
                                                ? "#92400E"
                                                : "#6B7280",
                                        }}
                                      >
                                        {estado === "nuevo"
                                          ? "Nuevo"
                                          : estado === "cambio"
                                            ? "Cambio"
                                            : "Igual"}
                                      </span>
                                    </div>
                                    <div
                                      style={{
                                        fontSize: "0.81rem",
                                        fontWeight: 600,
                                        color: "var(--ct-221e1b, #221E1B)",
                                        marginTop: "2px",
                                        wordBreak: "break-word",
                                      }}
                                    >
                                      {textoFinal}
                                    </div>
                                    {estado === "cambio" && textoActual && (
                                      <div
                                        style={{
                                          fontSize: "0.72rem",
                                          color: "var(--ct-716c66, #716C66)",
                                          textDecoration: "line-through",
                                          marginTop: "1px",
                                          wordBreak: "break-word",
                                        }}
                                      >
                                        Antes: {textoActual}
                                      </div>
                                    )}
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {analisis.ultimoMensajeCliente && (
                        <div
                          style={{
                            padding: "8px 11px",
                            borderRadius: "10px",
                            background: "#F8F7F4",
                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            fontSize: "0.76rem",
                            color: "var(--ct-57524c, #57524C)",
                          }}
                        >
                          <strong>Último mensaje del cliente:</strong> “
                          {analisis.ultimoMensajeCliente}”
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                  paddingTop: "4px",
                }}
              >
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={modalResumenAgente.cargando || modalResumenAgente.aplicando}
                    onClick={() => void handleAbrirResumenAgente()}
                    title="Volver a analizar el chat completo"
                    aria-label="Re-analizar"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      minHeight: "36px",
                      padding: "7px 11px",
                      borderRadius: "10px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.79rem",
                      fontWeight: 700,
                      cursor: modalResumenAgente.cargando ? "wait" : "pointer",
                      opacity: modalResumenAgente.cargando ? 0.6 : 1,
                    }}
                  >
                    <RefreshCw size={13} />
                    <span>Re-analizar</span>
                  </button>

                  {analisis && (
                    <button
                      type="button"
                      onClick={() => void handleCopiarResumenAgente()}
                      title="Copiar resumen y valores finales"
                      aria-label="Copiar resumen"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        minHeight: "36px",
                        padding: "7px 11px",
                        borderRadius: "10px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: modalResumenAgente.copiado
                          ? "#F0FDF4"
                          : "var(--cf-ffffff, #FFFFFF)",
                        color: modalResumenAgente.copiado
                          ? "#15803D"
                          : "var(--ct-57524c, #57524C)",
                        fontSize: "0.79rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {modalResumenAgente.copiado ? <Check size={14} /> : <Copy size={14} />}
                      <span>{modalResumenAgente.copiado ? "Copiado" : "Copiar"}</span>
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {analisis && filasDetectadas.length > 0 && (
                    <button
                      type="button"
                      disabled={cantidadSeleccionados === 0 || modalResumenAgente.aplicando}
                      onClick={() => void handleAplicarResumenAlPedido()}
                      title="Aplicar los campos marcados al panel del pedido"
                      aria-label="Aplicar valores al pedido"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        minHeight: "36px",
                        padding: "7px 14px",
                        borderRadius: "10px",
                        border: "none",
                        background:
                          cantidadSeleccionados === 0 ? "#D5CFC4" : "#2E6F56",
                        color: "#FFFFFF",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor:
                          cantidadSeleccionados === 0 || modalResumenAgente.aplicando
                            ? "not-allowed"
                            : "pointer",
                      }}
                    >
                      {modalResumenAgente.aplicando ? (
                        <Loader2 size={14} />
                      ) : (
                        <CheckCircle2 size={14} />
                      )}
                      <span>
                        {modalResumenAgente.aplicando
                          ? "Aplicando…"
                          : `Aplicar (${cantidadSeleccionados})`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setModalResumenAgente(null)}
                    title="Cerrar resumen"
                    aria-label="Cerrar"
                    style={{
                      minHeight: "36px",
                      padding: "7px 14px",
                      borderRadius: "10px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {modalReanudarIa && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reanudar IA con resumen del chat"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1300,
            background: "rgba(24, 24, 27, 0.56)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "520px",
              borderRadius: "16px",
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              boxShadow: "0 20px 44px rgba(0,0,0,0.22)",
              display: "flex",
              flexDirection: "column",
              maxHeight: "88vh",
              overflow: "hidden",
            }}
          >
            {/* Cabecera + botones de acción fijos en la parte superior */}
            <div
              style={{
                padding: "16px 18px 12px",
                borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
                background: "var(--cf-ffffff, #FFFFFF)",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
                  <span
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "10px",
                      background: "#E8F3EE",
                      color: "#2E6F56",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Bot size={18} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--ct-221e1b, #221E1B)" }}>
                      Reanudar IA · Resumen del Chat
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--ct-716c66, #716C66)" }}>
                      {modalReanudarIa.remitenteNombre}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={modalReanudarIa.confirmando}
                  onClick={() => setModalReanudarIa(null)}
                  title="Cerrar ventana"
                  aria-label="Cerrar"
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "var(--ct-716c66, #716C66)",
                    cursor: "pointer",
                    padding: "4px",
                    flexShrink: 0,
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontSize: "0.72rem", color: "var(--ct-716c66, #716C66)", flex: "1 1 160px" }}>
                  {modalReanudarIa.resumen
                    ? `Se leyeron ${modalReanudarIa.resumen.totalMensajesLeidos} mensajes. ARIA usará este resumen para continuar sin repetir pasos.`
                    : "Revisa y confirma cómo retomar la atención con ARIA."}
                </div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginLeft: "auto" }}>
                  <button
                    type="button"
                    disabled={modalReanudarIa.confirmando}
                    onClick={() => setModalReanudarIa(null)}
                    title="Cancelar y mantener atención humana"
                    aria-label="Cancelar"
                    style={{
                      minHeight: "36px",
                      padding: "7px 13px",
                      borderRadius: "10px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.81rem",
                      fontWeight: 700,
                      cursor: modalReanudarIa.confirmando ? "not-allowed" : "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={modalReanudarIa.cargando || modalReanudarIa.confirmando || !modalReanudarIa.resumen}
                    onClick={() => void handleConfirmarReanudarIa()}
                    title="Confirmar resumen y reactivar IA ARIA"
                    aria-label={
                      modalReanudarIa.modoAccion === "MENSAJE_RETOMAR"
                        ? "Enviar y Activar"
                        : modalReanudarIa.modoAccion === "RESPONDER_IA"
                          ? "Activar y Responder"
                          : "Activar IA"
                    }
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      minHeight: "36px",
                      padding: "7px 15px",
                      borderRadius: "10px",
                      border: "none",
                      background: "#2E6F56",
                      color: "#FFFFFF",
                      fontSize: "0.81rem",
                      fontWeight: 700,
                      cursor:
                        modalReanudarIa.cargando || modalReanudarIa.confirmando
                          ? "wait"
                          : "pointer",
                      opacity: modalReanudarIa.cargando || !modalReanudarIa.resumen ? 0.55 : 1,
                    }}
                  >
                    {modalReanudarIa.confirmando ? <Loader2 size={15} /> : <Play size={14} />}
                    <span>
                      {modalReanudarIa.confirmando
                        ? "Activando…"
                        : modalReanudarIa.modoAccion === "MENSAJE_RETOMAR"
                          ? "Enviar y Activar"
                          : modalReanudarIa.modoAccion === "RESPONDER_IA"
                            ? "Activar y Responder"
                            : "Activar IA"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Cuerpo desplazable: opciones de reactivación arriba y resumen en la parte inferior */}
            <div
              style={{
                padding: "14px 18px 18px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                overflowY: "auto",
                flex: 1,
                minHeight: 0,
              }}
            >
              {modalReanudarIa.cargando ? (
                <div
                  style={{
                    padding: "24px 12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    color: "var(--ct-57524c, #57524C)",
                    fontSize: "0.84rem",
                  }}
                >
                  <Loader2 size={18} />
                  <span>Re-leyendo historial completo del chat…</span>
                </div>
              ) : modalReanudarIa.error ? (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "#FEF2F2",
                    border: "1px solid #FECACA",
                    color: "#991B1B",
                    fontSize: "0.81rem",
                  }}
                >
                  {modalReanudarIa.error}
                </div>
              ) : modalReanudarIa.resumen ? (
                <>
                  {(modalReanudarIa.resumen.mensajesClienteSinRespuestaIa?.length ?? 0) > 0 && (
                    <div
                      role="alert"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        background: "#FFFBEB",
                        border: "1.5px solid #F59E0B",
                        fontSize: "0.78rem",
                        color: "#78350F",
                      }}
                    >
                      <strong>
                        ⚠️ El cliente escribió durante la pausa y estos mensajes pueden haber quedado sin respuesta:
                      </strong>
                      <ul style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "3px" }}>
                        {modalReanudarIa.resumen.mensajesClienteSinRespuestaIa.map((txt, i) => (
                          <li key={i}>“{txt}”</li>
                        ))}
                      </ul>
                      <label style={{ display: "flex", alignItems: "center", gap: "7px", cursor: "pointer", fontWeight: 700 }}>
                        <input
                          type="checkbox"
                          checked={modalReanudarIa.forzarPendientes}
                          onChange={(e) => {
                            const marcar = e.target.checked;
                            setModalReanudarIa((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    forzarPendientes: marcar,
                                    modoAccion: marcar ? "RESPONDER_IA" : prev.modoAccion,
                                    error: null,
                                  }
                                : prev
                            );
                          }}
                        />
                        Que Carolina los responda al reanudar
                      </label>
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "7px",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "var(--cf-faf8f4, #FAF8F4)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    }}
                  >
                    <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "var(--ct-221e1b, #221E1B)" }}>
                      ¿Cómo deseas retomar esta conversación?
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                          padding: "7px 9px",
                          borderRadius: "9px",
                          border:
                            modalReanudarIa.modoAccion === "SILENCIOSO"
                              ? "1.5px solid #2E6F56"
                              : "1px solid var(--cb-e6e2da, #E6E2DA)",
                          background:
                            modalReanudarIa.modoAccion === "SILENCIOSO" ? "#F0FDF4" : "#FFFFFF",
                          cursor: "pointer",
                          fontSize: "0.78rem",
                        }}
                      >
                        <input
                          type="radio"
                          name="modo-reanudar-ia"
                          checked={modalReanudarIa.modoAccion === "SILENCIOSO"}
                          onChange={() =>
                            setModalReanudarIa((prev) =>
                              prev ? { ...prev, modoAccion: "SILENCIOSO", error: null } : prev
                            )
                          }
                          style={{ marginTop: "2px" }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, color: "#1F1C19" }}>
                            Solo activar IA (en espera)
                          </div>
                          <div style={{ fontSize: "0.72rem", color: "#57524C" }}>
                            No envía mensaje ahora; ARIA responderá apenas el cliente escriba.
                          </div>
                        </div>
                      </label>

                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                          padding: "7px 9px",
                          borderRadius: "9px",
                          border:
                            modalReanudarIa.modoAccion === "RESPONDER_IA"
                              ? "1.5px solid #2E6F56"
                              : "1px solid var(--cb-e6e2da, #E6E2DA)",
                          background:
                            modalReanudarIa.modoAccion === "RESPONDER_IA" ? "#F0FDF4" : "#FFFFFF",
                          cursor: "pointer",
                          fontSize: "0.78rem",
                        }}
                      >
                        <input
                          type="radio"
                          name="modo-reanudar-ia"
                          checked={modalReanudarIa.modoAccion === "RESPONDER_IA"}
                          onChange={() =>
                            setModalReanudarIa((prev) =>
                              prev ? { ...prev, modoAccion: "RESPONDER_IA", error: null } : prev
                            )
                          }
                          style={{ marginTop: "2px" }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, color: "#1F1C19" }}>
                            Que ARIA retome y responda ahora
                          </div>
                          <div style={{ fontSize: "0.72rem", color: "#57524C" }}>
                            {modalReanudarIa.resumen.hayMensajePendienteCliente
                              ? "Responde de inmediato el último mensaje pendiente del cliente."
                              : "ARIA escribe de inmediato para resolver lo que quedó pendiente de nuestro lado."}
                          </div>
                        </div>
                      </label>

                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                          padding: "7px 9px",
                          borderRadius: "9px",
                          border:
                            modalReanudarIa.modoAccion === "MENSAJE_RETOMAR"
                              ? "1.5px solid #2E6F56"
                              : "1px solid var(--cb-e6e2da, #E6E2DA)",
                          background:
                            modalReanudarIa.modoAccion === "MENSAJE_RETOMAR" ? "#F0FDF4" : "#FFFFFF",
                          cursor: "pointer",
                          fontSize: "0.78rem",
                        }}
                      >
                        <input
                          type="radio"
                          name="modo-reanudar-ia"
                          checked={modalReanudarIa.modoAccion === "MENSAJE_RETOMAR"}
                          onChange={() =>
                            setModalReanudarIa((prev) =>
                              prev ? { ...prev, modoAccion: "MENSAJE_RETOMAR", error: null } : prev
                            )
                          }
                          style={{ marginTop: "2px" }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "#1F1C19" }}>
                            Enviar frase para reiniciar conversación
                          </div>
                          <div style={{ fontSize: "0.72rem", color: "#57524C" }}>
                            {(modalReanudarIa.resumen?.faltantesCierre?.length ?? 0) > 0
                              ? `Pide el dato que falta (${modalReanudarIa.resumen!.faltantesCierre.join(", ")}) y deja a ARIA activa.`
                              : "Envía una pregunta cordial de seguimiento y deja a ARIA activa."}
                          </div>
                        </div>
                      </label>
                    </div>

                    {modalReanudarIa.modoAccion === "MENSAJE_RETOMAR" && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "7px",
                          marginTop: "2px",
                          paddingTop: "6px",
                          borderTop: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                        }}
                      >
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                          {obtenerFrasesRetomarConversacionIa(
                            modalReanudarIa.tipoVenta,
                            modalReanudarIa.resumen?.faltantesCierre
                          ).map((f) => {
                            const activa = modalReanudarIa.mensajeRetomar.trim() === f.mensaje;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() =>
                                  setModalReanudarIa((prev) =>
                                    prev ? { ...prev, mensajeRetomar: f.mensaje, error: null } : prev
                                  )
                                }
                                style={{
                                  padding: "4px 9px",
                                  borderRadius: "999px",
                                  border: activa
                                    ? "1.5px solid #2E6F56"
                                    : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  background: activa ? "#E8F3EE" : "#FFFFFF",
                                  color: activa ? "#1F513F" : "#3A3530",
                                  fontSize: "0.72rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {f.etiqueta}
                              </button>
                            );
                          })}
                        </div>
                        <textarea
                          rows={2}
                          value={modalReanudarIa.mensajeRetomar}
                          onChange={(e) =>
                            setModalReanudarIa((prev) =>
                              prev ? { ...prev, mensajeRetomar: e.target.value, error: null } : prev
                            )
                          }
                          placeholder="Escribe la frase para retomar la conversación..."
                          style={{
                            width: "100%",
                            padding: "8px 10px",
                            borderRadius: "8px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: "#FFFFFF",
                            fontSize: "0.8rem",
                            lineHeight: 1.4,
                            color: "#1F1C19",
                            boxSizing: "border-box",
                            resize: "vertical",
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {modalReanudarIa.resumen.hayMensajePendienteCliente && (
                    <div
                      style={{
                        padding: "9px 11px",
                        borderRadius: "10px",
                        background: "#FFFBEB",
                        border: "1px solid #FDE68A",
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                      }}
                    >
                      <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#92400E" }}>
                        ⏳ Mensaje del cliente sin responder:
                      </div>
                      <div
                        style={{
                          fontSize: "0.79rem",
                          color: "#451A03",
                          fontStyle: "italic",
                        }}
                      >
                        “{modalReanudarIa.resumen.ultimoMensajeCliente}”
                      </div>
                    </div>
                  )}

                  {/* Resumen del chat en la parte inferior */}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      padding: "11px 13px",
                      borderRadius: "10px",
                      background: "var(--cf-f7f5f0, #F7F5F0)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        color: "var(--ct-716c66, #716C66)",
                      }}
                    >
                      Resumen del chat
                    </div>
                    <div
                      style={{
                        fontSize: "0.82rem",
                        lineHeight: 1.5,
                        color: "var(--ct-221e1b, #221E1B)",
                        whiteSpace: "pre-line",
                      }}
                    >
                      {modalReanudarIa.resumen.resumenEjecutivo}
                    </div>

                    {(modalReanudarIa.resumen.productoDetectado ||
                      modalReanudarIa.resumen.totalEstimadoUsd > 0 ||
                      modalReanudarIa.resumen.fechaEntrega ||
                      modalReanudarIa.resumen.franjaHora ||
                      modalReanudarIa.resumen.ubicacion) && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {modalReanudarIa.resumen.productoDetectado && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#E8F3EE",
                              color: "#1F513F",
                              fontSize: "0.73rem",
                              fontWeight: 600,
                            }}
                          >
                            🌸 {modalReanudarIa.resumen.productoDetectado}
                          </span>
                        )}
                        {modalReanudarIa.resumen.totalEstimadoUsd > 0 && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#EEF2FF",
                              color: "#3730A3",
                              fontSize: "0.73rem",
                              fontWeight: 700,
                            }}
                          >
                            💵 ${modalReanudarIa.resumen.totalEstimadoUsd.toFixed(2)}
                          </span>
                        )}
                        {modalReanudarIa.resumen.fechaEntrega && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#FFFFFF",
                              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                              color: "#3A3530",
                              fontSize: "0.73rem",
                            }}
                          >
                            📅 {modalReanudarIa.resumen.fechaEntrega}
                          </span>
                        )}
                        {modalReanudarIa.resumen.franjaHora && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#FFFFFF",
                              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                              color: "#3A3530",
                              fontSize: "0.73rem",
                            }}
                          >
                            ⏰ {modalReanudarIa.resumen.franjaHora}
                          </span>
                        )}
                        {modalReanudarIa.resumen.ubicacion && (
                          <span
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              background: "#FFFFFF",
                              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                              color: "#3A3530",
                              fontSize: "0.73rem",
                            }}
                          >
                            📍 {modalReanudarIa.resumen.ubicacion}
                          </span>
                        )}
                      </div>
                    )}

                    {modalReanudarIa.resumen.faltantesCierre.length > 0 && (
                      <div style={{ fontSize: "0.76rem", color: "#92400E" }}>
                        <strong>Pendiente para cierre:</strong>{" "}
                        {modalReanudarIa.resumen.faltantesCierre.join(", ")}.
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {modalNotaMensaje && (() => {
        const { mensaje: msgNota, esSistema, tituloCorto, autor, copiado } = modalNotaMensaje;
        const detNota = (msgNota.detalle ?? {}) as Record<string, unknown>;
        const urlDest = typeof detNota.url_destino === "string" ? detNota.url_destino : null;
        const fechaLarga = new Date(msgNota.creadoEn).toLocaleString("es-EC", {
          timeZone: "America/Guayaquil",
          dateStyle: "medium",
          timeStyle: "short",
        });

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={esSistema ? "Detalle de nota del sistema" : `Nota interna de ${autor}`}
            onClick={() => setModalNotaMensaje(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1320,
              background: "rgba(24, 24, 27, 0.52)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: "480px",
                maxHeight: "86vh",
                overflowY: "auto",
                borderRadius: "16px",
                background: "var(--cf-ffffff, #FFFFFF)",
                border: esSistema ? "1px solid #CBD5E1" : "1px solid #F2C97D",
                boxShadow: "0 20px 44px rgba(0,0,0,0.22)",
                padding: "16px 18px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
                  <span
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "10px",
                      background: esSistema ? "#F1F5F9" : "#FFFBEB",
                      color: esSistema ? "#475569" : "#B45309",
                      border: esSistema ? "1px solid #CBD5E1" : "1px solid #F2C97D",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {esSistema ? <Settings2 size={17} /> : <StickyNote size={17} />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: "0.9rem",
                        color: "var(--ct-221e1b, #221E1B)",
                      }}
                    >
                      {esSistema ? `Nota del sistema · ${tituloCorto}` : `Nota de ${autor}`}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "var(--ct-716c66, #716C66)" }}>
                      {esSistema && autor !== tituloCorto ? `${autor} · ` : ""}
                      {fechaLarga}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalNotaMensaje(null)}
                  title="Cerrar"
                  aria-label="Cerrar"
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "var(--ct-716c66, #716C66)",
                    cursor: "pointer",
                    padding: "4px",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                style={{
                  padding: "12px 13px",
                  borderRadius: "11px",
                  background: esSistema ? "#F8FAFC" : "#FFFDF5",
                  border: esSistema ? "1px solid #E2E8F0" : "1px solid #F5E0B3",
                  fontSize: "0.82rem",
                  lineHeight: 1.55,
                  color: "var(--ct-221e1b, #221E1B)",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {msgNota.contenido}
              </div>

              {urlDest && /^https?:\/\//i.test(urlDest) && (
                <a
                  href={urlDest}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: "#1D4ED8",
                    wordBreak: "break-all",
                  }}
                >
                  <ExternalLink size={12} />
                  <span>{urlDest}</span>
                </a>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(msgNota.contenido);
                      setModalNotaMensaje((prev) => (prev ? { ...prev, copiado: true } : prev));
                      setTimeout(() => {
                        setModalNotaMensaje((prev) => (prev ? { ...prev, copiado: false } : prev));
                      }, 1800);
                    } catch {
                      // Ignorar error de portapapeles
                    }
                  }}
                  title="Copiar texto de la nota"
                  aria-label="Copiar"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    minHeight: "34px",
                    padding: "6px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: copiado ? "#F0FDF4" : "var(--cf-ffffff, #FFFFFF)",
                    color: copiado ? "#15803D" : "var(--ct-57524c, #57524C)",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {copiado ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiado ? "Copiado" : "Copiar"}</span>
                </button>

                {conversacionActiva && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalNotaMensaje(null);
                      setReenvioModalDatos({
                        destino: "equipo",
                        payload: {
                          textoOriginal: msgNota.contenido,
                          contextoCliente: {
                            conversacionId: conversacionActiva.id,
                            mensajeId: msgNota.id,
                            clienteNombre: conversacionActiva.remitenteNombre,
                            clienteTelefono: conversacionActiva.remitenteTelefono ?? null,
                            canal: conversacionActiva.canal,
                            autorOriginal: autor,
                            textoOriginal: msgNota.contenido,
                          },
                        },
                      });
                    }}
                    title="Compartir esta nota en el Chat Grupal del Equipo"
                    aria-label="Compartir a Equipo"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      minHeight: "34px",
                      padding: "6px 11px",
                      borderRadius: "9px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Share2 size={13} />
                    <span>Equipo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setModalNotaMensaje(null)}
                  title="Cerrar"
                  aria-label="Cerrar"
                  style={{
                    minHeight: "34px",
                    padding: "6px 13px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "#221E1B",
                    color: "#FFFFFF",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <ModalFotoEntregaPedido
        negocio={negNorm}
        objetivo={objetivoFotoEntrega}
        onCerrar={() => setObjetivoFotoEntrega(null)}
        onExito={async ({ codigoOrden, whatsappEnviado, aviso, chatCerrado, datosVentaLimpios }) => {
          const cod = codigoOrden ? ` (${codigoOrden})` : "";
          const convCerradaId = objetivoFotoEntrega?.conversacionId || conversacionActiva?.id || null;
          if (convCerradaId && chatCerrado) {
            const ahoraCierre = new Date().toISOString();
            setTablero((prev) => ({
              ...prev,
              conversaciones: prev.conversaciones.map((c) =>
                c.id === convCerradaId
                  ? {
                      ...c,
                      estadoAtencion: "CERRADO",
                      noLeidosAsesora: 0,
                      recordatorioEn: null,
                      recordatorioNota: null,
                      ...(datosVentaLimpios
                        ? { datosVenta: datosVentaLimpios as DatosVentaConversacion }
                        : {}),
                      cierre: {
                        motivoCodigo: "VENTA_COMPLETADA",
                        motivoEtiqueta: "✅ Venta completada",
                        nota: codigoOrden
                          ? `Entrega confirmada con foto (${codigoOrden})`
                          : "Entrega confirmada con foto",
                        cerradoEn: ahoraCierre,
                        cerradoPor: tablero.usuarioActualNombre,
                      },
                    }
                  : c
              ),
            }));
            salioIntencionalmenteChatRef.current = true;
            setConversacionActivaId(null);
            setVistaMovilInbox("lista");
          }
          setMensajeInfo(
            `✅ Foto de entrega ${whatsappEnviado ? "enviada" : "guardada"}${chatCerrado ? " y chat cerrado" : ""}${cod}.` +
              (aviso ? ` Aviso: ${aviso}` : "")
          );
          setRecargaPedidosChatClave((n) => n + 1);
          void recargarTablero(true);
        }}
      />

      <ModalConfirmarEliminacion
        abierto={Boolean(respuestaPendienteEliminar)}
        titulo="Eliminar respuesta rápida"
        descripcion="Se eliminará permanentemente esta plantilla de mensaje predeterminado."
        codigoRegistro={respuestaPendienteEliminar?.id}
        etiquetaRegistro={
          respuestaPendienteEliminar
            ? `${respuestaPendienteEliminar.atajo} · ${respuestaPendienteEliminar.titulo}`
            : undefined
        }
        ejecutando={eliminandoRespuesta}
        onCancelar={() => setRespuestaPendienteEliminar(null)}
        onConfirmar={async () => {
          if (!respuestaPendienteEliminar) return;
          setEliminandoRespuesta(true);
          try {
            await eliminarRespuestaRapidaOmnicanalAction(negNorm, respuestaPendienteEliminar.id);
            setRespuestaPendienteEliminar(null);
            await recargarTablero(true);
          } finally {
            setEliminandoRespuesta(false);
          }
        }}
      />
    </div>
  );
}
