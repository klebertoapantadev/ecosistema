"use client";
import { SelectConBuscador } from "@eco/datagrid";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Hammer,
  Image as ImageIcon,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Save,
  Send,
  ShoppingBag,
  Upload,
  User,
  X,
} from "lucide-react";
import { ModalGaleriaMedios } from "./ModalGaleriaMedios";
import { ModalZoomImagen } from "./ModalZoomImagen";
import { subirImagenClienteOAccion } from "../utils/clienteStorage";
import {
  cotizarEnvioDesdeEntradaAction,
  obtenerConfiguracionLogisticaAction,
} from "../acciones-logistica";
import {
  UBICACIONES_FRECUENTES_FUNERARIAS_QUITO,
  clasificarSectorReparto,
  crearConfiguracionLogisticaPorDefecto,
  extraerCoordenadasDeTexto,
  normalizarSectoresReparto,
  resolverHorariosRepartoParaFecha,
  type ConfiguracionLogisticaNegocio,
  type SectorRepartoLogistica,
  type UbicacionFrecuenteLogistica,
} from "../logistica";
import {
  actualizarConversacionOmnicanalAction,
  cargarPedidoEnChatAction,
  enviarMensajeAsesorOmnicanalAction,
  generarYObtenerLinkTarjetaChatAction,
  guardarDatosVentaOmnicanalAction,
  volverAPedidoNuevoChatAction,
} from "../acciones-omnicanal";
import { PedidosClienteChat, urlPanelPedido } from "./PedidosClienteChat";
import { TarjetaCoordinadorExequialesChat } from "./TarjetaCoordinadorExequialesChat";
import {
  buscarPedidosSimilaresAction,
  crearOActualizarPedidoOperadorAction,
} from "../acciones-operaciones-taller";
import {
  CLASIFICACIONES_OPERATIVAS_PEDIDO,
  ETAPAS_KANBAN_TALLER,
  OPCIONES_SALA_EXEQUIALES,
  RANGOS_HORARIO_ENTREGA_TIENDA,
  construirFichaTextoPedidoWhatsApp,
  construirValoresHorarioGuardar,
  normalizarRangoHorarioExequial,
  esNombreFallecidoPendiente,
  inferirClasificacionPedido,
  normalizarEtapaKanbanTaller,
  validarRangoPersonalizadoHorario,
  type ClasificacionOperativaPedido,
  type ModoSelectorHorarioEntrega,
  type PedidoSimilarEncontrado,
} from "../operaciones-taller";
import { SelectorHorarioEntregaPedido } from "./SelectorHorarioEntregaPedido";
import { obtenerPreciosTemporadaTiendaAction } from "../acciones-precios-temporada";
import {
  etiquetaColorTemporada,
  reglaVigenteEnFecha,
  type ReglaPrecioTemporada,
} from "../utils/preciosTemporada";
import {
  aplicarTarifaMinimaAdicionalEnvio,
  autoCompletarDatosVentaDesdeMensajes,
  calcularProgresoDatosVenta,
  calcularTotalDatosVenta,
  construirAvisoClienteCambioDatos,
  construirPreguntaDatoFaltanteChat,
  detectarPagoYaSolicitadoEnChat,
  evaluarAlertaDistanciaEntregaKm,
  UMBRAL_ALERTA_DISTANCIA_HUMANA_KM,
  type ConversacionOmnicanal,
  type DatosVentaConversacion,
  type EstadoCobroChatVenta,
  type MensajeOmnicanal,
  type PedidoClienteChat,
  construirEnlaceMapaSimple,
  componerObservacionesTallerDatosVenta,
} from "../omnicanal";

/**
 * La fecha, el rango y la hora guardados en el servidor (por el webhook, la lista de fechas o
 * una persona) mandan sobre lo que se deduce de los mensajes, salvo que alguien los esté editando.
 */
function preferirEntregaGuardada(
  sugerido: DatosVentaConversacion,
  servidor: DatosVentaConversacion | null | undefined,
  editadosManual: Set<keyof DatosVentaConversacion>
): DatosVentaConversacion {
  const srv = servidor ?? {};
  const resultado: DatosVentaConversacion = { ...sugerido };
  for (const clave of ["fechaEntrega", "franjaHora", "horaExacta"] as const) {
    const valor = srv[clave];
    if (typeof valor === "string" && valor.trim() && !editadosManual.has(clave)) {
      resultado[clave] = valor;
    }
  }
  return resultado;
}

// Configuración de logística compartida entre chats: el panel se vuelve a montar en cada chat
// y no hace falta pedirla al servidor cada vez (se renueva cada 10 minutos).
const cacheConfigLogisticaPanel = new Map<
  string,
  { en: number; promesa: ReturnType<typeof obtenerConfiguracionLogisticaAction> }
>();
function obtenerConfigLogisticaCompartida(negocio: string) {
  const previa = cacheConfigLogisticaPanel.get(negocio);
  if (previa && Date.now() - previa.en < 10 * 60 * 1000) return previa.promesa;
  const promesa = obtenerConfiguracionLogisticaAction(negocio).catch((e) => {
    cacheConfigLogisticaPanel.delete(negocio);
    throw e;
  });
  cacheConfigLogisticaPanel.set(negocio, { en: Date.now(), promesa });
  return promesa;
}

export interface PropsPanelCamposVentaChat {
  negocio: string;
  conversacion: ConversacionOmnicanal;
  mensajes: MensajeOmnicanal[];
  esClienteCredito?: boolean;
  clienteId?: string | null;
  onGuardado?: (datos: DatosVentaConversacion, remitenteNombre?: string) => void;
  onNotificar?: (mensaje: string) => void;
  onAbrirLinkPago?: (montoActual: number, datosActuales: DatosVentaConversacion) => void;
  onEnviarLinkTarjeta?: (
    clasificacionPedido: ClasificacionOperativaPedido,
    codigoPedido?: string | null
  ) => Promise<void> | void;
  onInvocarRespuestaRapida?: (
    atajo: string,
    datosActuales: DatosVentaConversacion,
    totalCalculado: number
  ) => void;
  onAbrirEditorRespuestasRapidas?: (atajoInicial?: string) => void;
  /**
   * Texto listo de una respuesta rápida (ya interpolado) para mostrarlo en el popup antes de enviarlo.
   * `requiereCompositor` = la plantilla lleva botón o imagen y debe cargarse en el compositor.
   */
  /** Avisa a la consola cuando el panel cambió el estado de atención (ej. reinició la IA). */
  onEstadoAtencionCambiado?: (estado: ConversacionOmnicanal["estadoAtencion"]) => void;
  /** Abrir el modal de foto de entrega desde la lista de pedidos del chat. */
  onFotoEntregaPedido?: (pedido: PedidoClienteChat) => void;
  /** Clave externa para refrescar la lista de pedidos del cliente tras subir foto de entrega. */
  recargaPedidosExternoClave?: number;
  resolverTextoRespuestaRapida?: (
    atajo: string,
    datosActuales: DatosVentaConversacion,
    totalCalculado: number
  ) => { texto: string; requiereCompositor: boolean } | null;
}

function PuntoEstadoDato({
  completo,
  titulo,
}: {
  completo: boolean;
  titulo?: string;
}) {
  return (
    <span
      title={titulo ?? (completo ? "Dato completo" : "Dato pendiente requerido")}
      aria-label={completo ? "Completo" : "Pendiente"}
      style={{
        display: "inline-block",
        width: "7px",
        height: "7px",
        borderRadius: "999px",
        background: completo ? "#16A34A" : "#EA580C",
        boxShadow: completo
          ? "0 0 0 2px rgba(22, 163, 74, 0.16)"
          : "0 0 0 2px rgba(234, 88, 12, 0.18)",
        flexShrink: 0,
      }}
    />
  );
}

function fechaIsoOffsetDias(dias: number): string {
  const f = new Date();
  f.setDate(f.getDate() + dias);
  return f.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" });
}

export function PanelCamposVentaChat({
  negocio,
  conversacion,
  mensajes,
  esClienteCredito = false,
  clienteId = null,
  onGuardado,
  onNotificar,
  onAbrirLinkPago,
  onEnviarLinkTarjeta,
  onInvocarRespuestaRapida,
  onAbrirEditorRespuestasRapidas,
  resolverTextoRespuestaRapida,
  onEstadoAtencionCambiado,
  onFotoEntregaPedido,
  recargaPedidosExternoClave = 0,
}: PropsPanelCamposVentaChat) {
  const [seccion, setSeccion] = useState<"pedido" | "entrega" | "tarjeta">("pedido");
  const mensajesPropios = useMemo(
    () => mensajes.filter((m) => !m.conversacionId || m.conversacionId === conversacion.id),
    [mensajes, conversacion.id]
  );
  const [form, setForm] = useState<DatosVentaConversacion>(() =>
    autoCompletarDatosVentaDesdeMensajes(conversacion.datosVenta, mensajesPropios, conversacion)
  );
  const [guardando, setGuardando] = useState<boolean>(false);
  // Temporadas de precio por color (aviso al elegir la fecha de entrega)
  const [reglasTemporada, setReglasTemporada] = useState<ReglaPrecioTemporada[]>([]);
  useEffect(() => {
    let vivo = true;
    obtenerPreciosTemporadaTiendaAction(negocio, { cacheSegundos: 300 })
      .then((r) => {
        if (vivo) setReglasTemporada(r);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [negocio]);
  const [cotizandoGps, setCotizandoGps] = useState<boolean>(false);
  const [enviandoTaller, setEnviandoTaller] = useState<boolean>(false);
  const enviandoTallerRef = useRef<boolean>(false);
  // Pedidos de la misma fecha con la misma hora, ubicación o tarjeta (posible duplicado)
  const [avisoSimilares, setAvisoSimilares] = useState<PedidoSimilarEncontrado[] | null>(null);
  const [cambiandoPedido, setCambiandoPedido] = useState<boolean>(false);
  // Fuerza recargar la lista de pedidos del cliente (tras enviar a taller o cambiar de pedido)
  const [recargaPedidos, setRecargaPedidos] = useState<number>(0);
  const [guardadoReciente, setGuardadoReciente] = useState<boolean>(false);
  const [fichaCopiada, setFichaCopiada] = useState<boolean>(false);
  const [pedidosClienteLista, setPedidosClienteLista] = useState<PedidoClienteChat[]>([]);
  const [cargandoLinkTarjeta, setCargandoLinkTarjeta] = useState<boolean>(false);
  const [copiandoLinkTarjeta, setCopiandoLinkTarjeta] = useState<boolean>(false);
  const [linkTarjetaCopiado, setLinkTarjetaCopiado] = useState<boolean>(false);

  const resolverLinkTarjetaDirecto = async (): Promise<string | null> => {
    setErrorLocal(null);
    const origenActual =
      typeof window !== "undefined" &&
      window.location?.origin &&
      !/localhost|127\.0\.0\.1/i.test(window.location.origin)
        ? window.location.origin
        : typeof window !== "undefined"
          ? window.location.origin
          : null;
    const res = await generarYObtenerLinkTarjetaChatAction({
      negocio,
      conversacionId: conversacion.id,
      codigoPedido: form.codigoPedido || conversacion.comprasVinculadas?.[0]?.codigoOrden || null,
      clasificacionPedido:
        form.clasificacionPedido === "CONDOLENCIAS" ? "CONDOLENCIAS" : "FLORISTERIA_OCASIONES",
      urlBase: origenActual,
    });
    if (!res.ok) {
      setErrorLocal(res.error);
      return null;
    }
    const actualizado: DatosVentaConversacion = {
      ...form,
      urlTarjetaVirtual: res.urlTarjeta,
      ...(res.codigoPedido ? { codigoPedido: res.codigoPedido } : {}),
    };
    setForm(actualizado);
    onGuardado?.(actualizado);
    return res.urlTarjeta;
  };

  const handleCopiarLinkTarjetaPanel = async () => {
    setCopiandoLinkTarjeta(true);
    try {
      const url = await resolverLinkTarjetaDirecto();
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // Fallback manual si clipboard está restringido
      }
      setLinkTarjetaCopiado(true);
      onNotificar?.("🔗 Enlace editable de la tarjeta copiado al portapapeles.");
      setTimeout(() => setLinkTarjetaCopiado(false), 2600);
    } finally {
      setCopiandoLinkTarjeta(false);
    }
  };

  const handleAbrirLinkTarjetaPanel = async () => {
    setCopiandoLinkTarjeta(true);
    try {
      const url = await resolverLinkTarjetaDirecto();
      if (!url || typeof window === "undefined") return;
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setCopiandoLinkTarjeta(false);
    }
  };
  const [modalGaleriaFotoRefAbierto, setModalGaleriaFotoRefAbierto] = useState<boolean>(false);
  const [imagenAmpliadaUrl, setImagenAmpliadaUrl] = useState<string | null>(null);
  const [subiendoFotoRef, setSubiendoFotoRef] = useState<boolean>(false);
  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  // Aviso sugerido al cliente cuando una persona cambia precio, envío, extras, fecha u horario.
  const [avisoCliente, setAvisoCliente] = useState<{
    texto: string;
    enviando: boolean;
    /** "PREGUNTA": el vendedor pide un dato al cliente (ej. el arreglo); por defecto es un aviso de cambio. */
    tipo?: "AVISO" | "PREGUNTA";
  } | null>(null);
  const [opcionesAvisoAbiertas, setOpcionesAvisoAbiertas] = useState<boolean>(false);

  useEffect(() => {
    if (!avisoCliente) setOpcionesAvisoAbiertas(false);
  }, [avisoCliente]);

  const abrirPreguntaDatoCliente = (dato: string) => {
    const pregunta = construirPreguntaDatoFaltanteChat(
      dato,
      form.clasificacionPedido === "CONDOLENCIAS" ? "CONDOLENCIAS" : "FLORISTERIA_OCASIONES"
    );
    if (!pregunta) return;
    setAvisoCliente({ texto: pregunta.mensaje, enviando: false, tipo: "PREGUNTA" });
  };

  const handleCopiarFichaPedido = async () => {
    const pedidoVinc =
      (form.codigoPedido
        ? conversacion.comprasVinculadas?.find(
            (p) => String(p.codigoOrden || "").trim() === String(form.codigoPedido || "").trim()
          )
        : null) ?? conversacion.comprasVinculadas?.[0];
    const dedicatoriaEfectiva =
      String(form.dedicatoriaTarjeta || "").trim() ||
      String(pedidoVinc?.tarjeta?.mensaje || "").trim();
    const firmaEfectiva =
      String(form.firmaTarjeta || "").trim() ||
      String(pedidoVinc?.tarjeta?.de || "").trim();

    const textoFicha = construirFichaTextoPedidoWhatsApp({
      codigoPedido: form.codigoPedido || pedidoVinc?.codigoOrden || null,
      fechaEntrega: form.fechaEntrega || pedidoVinc?.logistica?.fechaEntrega || null,
      franjaHoraria: form.franjaHora || pedidoVinc?.logistica?.franjaHoraria || null,
      horaEspecifica: form.horaExacta || pedidoVinc?.logistica?.horaExacta || null,
      producto: form.producto || pedidoVinc?.items?.map((i) => i.descripcion).join(" + ") || null,
      colores: form.preferenciasDetalle || pedidoVinc?.colores || null,
      extras: form.extras || pedidoVinc?.extras || null,
      dedicatoria: dedicatoriaEfectiva || null,
      firma: firmaEfectiva || null,
      sectorReparto: form.sectorReparto || pedidoVinc?.logistica?.sectorReparto || null,
      sector: form.sector || pedidoVinc?.logistica?.zonaDetectada || null,
      direccion: form.direccionReferencia || pedidoVinc?.logistica?.direccion || null,
      enlaceMapa: form.ubicacionUrl || pedidoVinc?.logistica?.enlaceMapa || null,
      retiroEnLocal: Boolean(pedidoVinc?.logistica?.retiroEnLocal),
      quienRecibe: form.quienRecibe || pedidoVinc?.logistica?.destinatarioNombre || null,
      telefonoRecibe: pedidoVinc?.logistica?.destinatarioTelefono || null,
      salaServicio: form.salaServicio || pedidoVinc?.salaServicio || null,
      compradorNombre:
        form.nombreCliente || conversacion.remitenteNombre || pedidoVinc?.compradorNombre || null,
      compradorTelefono: conversacion.remitenteTelefono || pedidoVinc?.compradorTelefono || null,
      conversacionId: conversacion.id,
      negocio,
    });

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoFicha);
      } else if (typeof document !== "undefined") {
        const ta = document.createElement("textarea");
        ta.value = textoFicha;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setFichaCopiada(true);
      onNotificar?.("Ficha del pedido copiada al portapapeles.");
      setTimeout(() => setFichaCopiada(false), 2200);
    } catch {
      onNotificar?.("No se pudo copiar la ficha automáticamente.");
    }
  };
  const [catalogoUbicaciones, setCatalogoUbicaciones] = useState<UbicacionFrecuenteLogistica[]>(
    () =>
      negocio === "tinkay" || negocio === "margaritas"
        ? UBICACIONES_FRECUENTES_FUNERARIAS_QUITO
        : []
  );

  const [sectoresReparto, setSectoresReparto] = useState<SectorRepartoLogistica[]>(() =>
    negocio === "tinkay" || negocio === "margaritas" ? normalizarSectoresReparto(undefined) : []
  );
  const [configLogistica, setConfigLogistica] = useState<ConfiguracionLogisticaNegocio | null>(null);

  useEffect(() => {
    let cancelado = false;
    obtenerConfigLogisticaCompartida(negocio)
      .then((cfg) => {
        if (!cancelado && cfg) {
          setConfigLogistica(cfg);
        }
        if (!cancelado && Array.isArray(cfg?.ubicacionesFrecuentes)) {
          setCatalogoUbicaciones(cfg.ubicacionesFrecuentes.filter((u) => u.activo !== false));
        }
        if (!cancelado && Array.isArray(cfg?.sectoresReparto)) {
          setSectoresReparto(cfg.sectoresReparto);
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [negocio]);

  // Campos que una persona editó en este chat: los datos inferidos de los mensajes no los pisan.
  const camposEditadosManualRef = useRef<Set<keyof DatosVentaConversacion>>(new Set());

  // Sincronizar cuando cambia de conversación
  useEffect(() => {
    camposEditadosManualRef.current = new Set();
    setForm(
      preferirEntregaGuardada(
        autoCompletarDatosVentaDesdeMensajes(conversacion.datosVenta, mensajesPropios, conversacion),
        conversacion.datosVenta,
        camposEditadosManualRef.current
      )
    );
    setErrorLocal(null);
    setGuardadoReciente(false);
    setAvisoCliente(null);
  }, [conversacion.id]);

  // Huella de datosVenta persistidos en servidor (cuando webhook/MCP actualiza ubicación, sector, envío o alerta >10 km)
  const firmaDatosServidor = JSON.stringify({
    pedidoIniciadoEn: conversacion.datosVenta?.pedidoIniciadoEn ?? null,
    codigoPedidoSrv: conversacion.datosVenta?.codigoPedido ?? null,
    clasificacionPedido: conversacion.datosVenta?.clasificacionPedido ?? null,
    salaServicio: conversacion.datosVenta?.salaServicio ?? null,
    ubicacionUrl: conversacion.datosVenta?.ubicacionUrl ?? null,
    sector: conversacion.datosVenta?.sector ?? null,
    sectorReparto: conversacion.datosVenta?.sectorReparto ?? null,
    direccionReferencia: conversacion.datosVenta?.direccionReferencia ?? null,
    costoEnvio: conversacion.datosVenta?.costoEnvio ?? null,
    distanciaVialKm: conversacion.datosVenta?.distanciaVialKm ?? null,
    alertaRevisionHumanaKm: conversacion.datosVenta?.alertaRevisionHumanaKm ?? null,
    alertaRevisionHumanaMotivo: conversacion.datosVenta?.alertaRevisionHumanaMotivo ?? null,
    alertaRevisionHumanaRevisada: conversacion.datosVenta?.alertaRevisionHumanaRevisada ?? null,
    fechaEntrega: conversacion.datosVenta?.fechaEntrega ?? null,
    franjaHora: conversacion.datosVenta?.franjaHora ?? null,
    horaExacta: conversacion.datosVenta?.horaExacta ?? null,
    producto: conversacion.datosVenta?.producto ?? null,
    precioProducto: conversacion.datosVenta?.precioProducto ?? null,
    preferenciasDetalle: conversacion.datosVenta?.preferenciasDetalle ?? null,
    extras: conversacion.datosVenta?.extras ?? null,
    precioExtras: conversacion.datosVenta?.precioExtras ?? null,
    fotoReferenciaUrl: conversacion.datosVenta?.fotoReferenciaUrl ?? null,
    codigoPedido: conversacion.datosVenta?.codigoPedido ?? null,
    estadoCobro: conversacion.datosVenta?.estadoCobro ?? null,
    quienRecibe: conversacion.datosVenta?.quienRecibe ?? null,
    dedicatoriaTarjeta: conversacion.datosVenta?.dedicatoriaTarjeta ?? null,
    firmaTarjeta: conversacion.datosVenta?.firmaTarjeta ?? null,
    urlTarjetaVirtual: conversacion.datosVenta?.urlTarjetaVirtual ?? null,
  });

  // Actualizar en vivo los últimos valores de ubicación/entrega cuando el servidor o el cliente envían nuevos datos
  useEffect(() => {
    setForm((prev) => {
      const srv = conversacion.datosVenta ?? {};
      // El chat pasó a otro pedido en el servidor (pedido nuevo, pedido entregado o un pedido
      // cargado para editar): los campos anteriores no se mezclan con los del pedido nuevo.
      const cicloSrv = String(srv.pedidoIniciadoEn ?? "");
      const cicloForm = String(prev.pedidoIniciadoEn ?? "");
      const entregadoYLiberado =
        Boolean(prev.codigoPedido) &&
        !srv.codigoPedido &&
        srv.ultimoPedidoEntregadoCodigo === prev.codigoPedido;
      if ((cicloSrv && cicloSrv > cicloForm) || entregadoYLiberado) {
        camposEditadosManualRef.current = new Set();
        return autoCompletarDatosVentaDesdeMensajes(srv, mensajesPropios, conversacion);
      }
      const combinado: DatosVentaConversacion = {
        ...prev,
        ...(!prev.clasificacionPedido && srv.clasificacionPedido
          ? { clasificacionPedido: srv.clasificacionPedido }
          : {}),
        ...(!prev.salaServicio && srv.salaServicio ? { salaServicio: srv.salaServicio } : {}),
        ...(srv.estadoCobro ? { estadoCobro: srv.estadoCobro } : {}),
        ...(srv.ubicacionUrl ? { ubicacionUrl: srv.ubicacionUrl } : {}),
        ...(srv.sector ? { sector: srv.sector } : {}),
        ...(typeof srv.sectorReparto === "string"
          ? { sectorReparto: srv.sectorReparto, sectorRepartoManual: srv.sectorRepartoManual === true }
          : {}),
        ...(srv.direccionReferencia ? { direccionReferencia: srv.direccionReferencia } : {}),
        ...(srv.costoEnvio !== undefined && srv.costoEnvio !== null
          ? { costoEnvio: srv.costoEnvio }
          : {}),
        ...(srv.distanciaVialKm !== undefined ? { distanciaVialKm: srv.distanciaVialKm } : {}),
        ...(srv.alertaRevisionHumanaKm !== undefined
          ? { alertaRevisionHumanaKm: srv.alertaRevisionHumanaKm }
          : {}),
        ...(srv.alertaRevisionHumanaMotivo !== undefined
          ? { alertaRevisionHumanaMotivo: srv.alertaRevisionHumanaMotivo }
          : {}),
        ...(srv.alertaRevisionHumanaRevisada !== undefined
          ? { alertaRevisionHumanaRevisada: srv.alertaRevisionHumanaRevisada }
          : {}),
        ...(!prev.producto && srv.producto ? { producto: srv.producto } : {}),
        ...(!prev.precioProducto && srv.precioProducto ? { precioProducto: srv.precioProducto } : {}),
        ...(!prev.preferenciasDetalle && srv.preferenciasDetalle
          ? { preferenciasDetalle: srv.preferenciasDetalle }
          : {}),
        ...(!prev.extras && srv.extras ? { extras: srv.extras } : {}),
        ...(!prev.precioExtras && srv.precioExtras ? { precioExtras: srv.precioExtras } : {}),
        ...(srv.quienRecibe && !camposEditadosManualRef.current.has("quienRecibe")
          ? { quienRecibe: srv.quienRecibe }
          : {}),
        ...(srv.dedicatoriaTarjeta && !camposEditadosManualRef.current.has("dedicatoriaTarjeta")
          ? { dedicatoriaTarjeta: srv.dedicatoriaTarjeta }
          : {}),
        ...(srv.firmaTarjeta && !camposEditadosManualRef.current.has("firmaTarjeta")
          ? { firmaTarjeta: srv.firmaTarjeta }
          : {}),
        ...(srv.urlTarjetaVirtual ? { urlTarjetaVirtual: srv.urlTarjetaVirtual } : {}),
        ...(srv.fotoReferenciaUrl ? { fotoReferenciaUrl: srv.fotoReferenciaUrl } : {}),
        ...(!prev.codigoPedido && srv.codigoPedido ? { codigoPedido: srv.codigoPedido } : {}),
      };
      const sugerido = autoCompletarDatosVentaDesdeMensajes(
        combinado,
        mensajesPropios,
        conversacion
      );
      Object.assign(
        sugerido,
        preferirEntregaGuardada(sugerido, srv, camposEditadosManualRef.current)
      );
      for (const clave of camposEditadosManualRef.current) {
        (sugerido as Record<string, unknown>)[clave as string] = prev[clave];
      }
      if (
        sugerido.clasificacionPedido !== prev.clasificacionPedido ||
        sugerido.salaServicio !== prev.salaServicio ||
        sugerido.estadoCobro !== prev.estadoCobro ||
        sugerido.ubicacionUrl !== prev.ubicacionUrl ||
        sugerido.sector !== prev.sector ||
        sugerido.direccionReferencia !== prev.direccionReferencia ||
        sugerido.costoEnvio !== prev.costoEnvio ||
        sugerido.distanciaVialKm !== prev.distanciaVialKm ||
        sugerido.alertaRevisionHumanaKm !== prev.alertaRevisionHumanaKm ||
        sugerido.alertaRevisionHumanaRevisada !== prev.alertaRevisionHumanaRevisada ||
        sugerido.codigoPedido !== prev.codigoPedido ||
        sugerido.franjaHora !== prev.franjaHora ||
        sugerido.horaExacta !== prev.horaExacta ||
        sugerido.fechaEntrega !== prev.fechaEntrega ||
        sugerido.producto !== prev.producto ||
        sugerido.precioProducto !== prev.precioProducto ||
        sugerido.preferenciasDetalle !== prev.preferenciasDetalle ||
        sugerido.extras !== prev.extras ||
        sugerido.precioExtras !== prev.precioExtras ||
        sugerido.fotoReferenciaUrl !== prev.fotoReferenciaUrl
      ) {
        return sugerido;
      }
      return prev;
    });
  }, [mensajesPropios.length, firmaDatosServidor]);

  const totalCalculado = calcularTotalDatosVenta(form);
  const progreso = calcularProgresoDatosVenta(form);

  // Autoguardado: solo cuando una persona edita un campo (no cuando llegan datos del servidor o de la IA).
  const edicionPendienteRef = useRef<boolean>(false);
  const formRef = useRef<DatosVentaConversacion>(form);
  formRef.current = form;
  // Línea base del log de cambios por chat (no se pisa con los datos de otro chat al cambiar de conversación).
  const datosServidorRef = useRef<{ id: string; datos: DatosVentaConversacion }>({
    id: conversacion.id,
    datos: conversacion.datosVenta ?? {},
  });
  if (datosServidorRef.current.id === conversacion.id) {
    datosServidorRef.current.datos = conversacion.datosVenta ?? {};
  }

  const actualizarCampo = <K extends keyof DatosVentaConversacion>(
    clave: K,
    valor: DatosVentaConversacion[K]
  ) => {
    setGuardadoReciente(false);
    edicionPendienteRef.current = true;
    camposEditadosManualRef.current.add(clave);
    setForm((prev) => ({ ...prev, [clave]: valor }));
  };

  const persistirDatos = async (
    datosGuardar: DatosVentaConversacion = form,
    origenCambio?: string
  ) => {
    if (conversacion.id.startsWith("rt-")) return;
    edicionPendienteRef.current = false;
    const anteriorParaAviso = datosServidorRef.current.datos;
    setGuardando(true);
    setErrorLocal(null);
    const res = await guardarDatosVentaOmnicanalAction({
      negocio,
      conversacionId: conversacion.id,
      datosVenta: datosGuardar,
      // Línea base para el log de cambios (lo que estaba guardado antes de esta edición).
      datosAnteriores: datosServidorRef.current.datos,
      origenCambio: origenCambio ?? null,
    });
    setGuardando(false);

    if (!res.ok) {
      setErrorLocal(res.error);
      return;
    }

    if (datosServidorRef.current.id === conversacion.id) {
      datosServidorRef.current.datos = res.datosVenta;
      const textoAviso = construirAvisoClienteCambioDatos(anteriorParaAviso, res.datosVenta);
      if (textoAviso) setAvisoCliente({ texto: textoAviso, enviando: false });
    }
    setGuardadoReciente(true);
    onGuardado?.(res.datosVenta, res.remitenteNombre);
  };

  // Enviar el aviso al cliente sin dejar a Carolina en pausa si estaba activa.
  const handleEnviarAvisoCliente = async (opciones?: { reiniciarIa?: boolean }) => {
    if (!avisoCliente?.texto.trim() || conversacion.id.startsWith("rt-")) return;
    const estabaIaActiva = conversacion.estadoAtencion === "BOT_ACTIVO";
    const dejarIaActiva = estabaIaActiva || Boolean(opciones?.reiniciarIa);
    setAvisoCliente((prev) => (prev ? { ...prev, enviando: true } : prev));
    const res = await enviarMensajeAsesorOmnicanalAction({
      negocio,
      conversacionId: conversacion.id,
      contenido: avisoCliente.texto.trim(),
    });
    if (!res.ok) {
      setAvisoCliente((prev) => (prev ? { ...prev, enviando: false } : prev));
      setErrorLocal(res.error);
      return;
    }
    let estadoFinal = res.estadoAtencion;
    if (dejarIaActiva && res.estadoAtencion !== "BOT_ACTIVO") {
      const resIa = await actualizarConversacionOmnicanalAction({
        negocio,
        conversacionId: conversacion.id,
        nuevoEstado: "BOT_ACTIVO",
      }).catch(() => null);
      if (resIa?.ok) estadoFinal = "BOT_ACTIVO";
    }
    if (estadoFinal) onEstadoAtencionCambiado?.(estadoFinal);
    const eraPregunta = avisoCliente.tipo === "PREGUNTA";
    setAvisoCliente(null);
    onNotificar?.(
      opciones?.reiniciarIa && !estabaIaActiva
        ? "▶ Mensaje enviado y Carolina (IA) reanudada."
        : eraPregunta
          ? "📣 Pregunta enviada al cliente."
          : "📣 Aviso enviado al cliente."
    );
  };

  // Autoguardar 1,5 s después de la última edición manual.
  useEffect(() => {
    if (!edicionPendienteRef.current) return;
    const temporizador = window.setTimeout(() => {
      if (edicionPendienteRef.current) {
        void persistirDatos(formRef.current, "autoguardado");
      }
    }, 1500);
    return () => window.clearTimeout(temporizador);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  // Al cambiar de chat o cerrar el panel con una edición pendiente, guardarla de inmediato.
  useEffect(() => {
    datosServidorRef.current = { id: conversacion.id, datos: conversacion.datosVenta ?? {} };
    return () => {
      if (edicionPendienteRef.current) {
        void persistirDatos(formRef.current, "autoguardado");
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversacion.id]);

  // Asignar el sector de reparto cuando la entrega ya tiene ubicación y aún no tiene sector
  const sugeridoAutoNombre = clasificarSectorReparto(
    sectoresReparto,
    extraerCoordenadasDeTexto(form.ubicacionUrl),
    [form.sector, form.direccionReferencia, form.salaServicio].filter(Boolean).join(" ")
  )?.nombre;
  useEffect(() => {
    if (!sugeridoAutoNombre || form.sectorReparto || form.sectorRepartoManual) return;
    if (conversacion.id.startsWith("rt-")) return;
    const actualizado: DatosVentaConversacion = {
      ...form,
      sectorReparto: sugeridoAutoNombre,
      sectorRepartoManual: false,
    };
    setForm(actualizado);
    void persistirDatos(actualizado, "sector_reparto_auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sugeridoAutoNombre, form.sectorReparto, form.sectorRepartoManual, conversacion.id]);

  const cambiarSectorRepartoManual = (nombre: string) => {
    const actualizado: DatosVentaConversacion = {
      ...form,
      sectorReparto: nombre,
      sectorRepartoManual: true,
    };
    setForm(actualizado);
    void persistirDatos(actualizado, "sector_reparto_manual");
  };

  const aplicarFotoReferenciaPedido = (nuevaUrl: string | null) => {
    const limpia = nuevaUrl?.trim() || undefined;
    camposEditadosManualRef.current.add("fotoReferenciaUrl");
    const actualizado: DatosVentaConversacion = {
      ...formRef.current,
      fotoReferenciaUrl: limpia,
    };
    setForm(actualizado);
    setErrorLocal(null);
    void persistirDatos(actualizado, "foto de referencia");
    onNotificar?.(
      limpia
        ? "Foto de referencia actualizada y sincronizada al pedido."
        : "Foto de referencia quitada del pedido."
    );
  };

  const handleSubirFotoRefArchivo = async (archivo: File) => {
    setSubiendoFotoRef(true);
    setErrorLocal(null);
    try {
      const res = await subirImagenClienteOAccion(archivo, negocio, "galeria");
      if (!res.ok || !res.urlPublica) {
        setErrorLocal(res.error || "No se pudo subir la imagen de referencia.");
        return;
      }
      aplicarFotoReferenciaPedido(res.urlPublica);
    } finally {
      setSubiendoFotoRef(false);
    }
  };

  const handleCotizarGps = async () => {
    const entradaGps = (form.ubicacionUrl || form.direccionReferencia || "").trim();
    if (!entradaGps) {
      setErrorLocal("Pega primero el enlace de Google Maps / Waze o coordenadas en Ubicación.");
      return;
    }
    setCotizandoGps(true);
    setErrorLocal(null);
    try {
      const res = await cotizarEnvioDesdeEntradaAction({
        negocio,
        enlaceOTexto: entradaGps,
      });
      if (!res.ok) {
        setErrorLocal(res.error || "No se pudo calcular el envío desde ese enlace.");
        return;
      }
      const c = res.cotizacion;
      const tarifaFijaDet = res.ubicacionFrecuenteDetectada?.tarifaEnvioUsd;
      const tieneTarifaFijaDet =
        typeof tarifaFijaDet === "number" &&
        Number.isFinite(tarifaFijaDet) &&
        tarifaFijaDet >= 0;
      const costoMinAplicado = tieneTarifaFijaDet
        ? Math.round(tarifaFijaDet * 100) / 100
        : aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
      const dirNueva =
        c.detalleDireccion?.resumenDireccion || res.direccionDetectada || form.direccionReferencia || "";
      const supera10Km = evaluarAlertaDistanciaEntregaKm({
        distanciaVialKm: c.distanciaVialKm,
        distanciaLinealKm: c.distanciaLinealKm,
        dentroCobertura: c.dentroCobertura,
      });
      const motivoAlertaKm = supera10Km
        ? c.dentroCobertura
          ? `Entrega a ${c.distanciaVialKm.toFixed(1)} km (> ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km) — ${dirNueva || c.etiquetaResumen}`
          : `Ubicación fuera de cobertura automática (${c.distanciaVialKm.toFixed(1)} km) — ${dirNueva || c.etiquetaResumen}`
        : null;
      const actualizado: DatosVentaConversacion = {
        ...form,
        costoEnvio: costoMinAplicado,
        sector: c.zonaDetectada?.nombre || c.detalleDireccion?.parroquia || c.etiquetaResumen.replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "").trim() || "",
        sectorReparto: c.sectorReparto?.nombre ?? "",
        sectorRepartoManual: false,
        // Link simple con el pin exacto; el link que pegó el cliente queda como original
        ...(() => {
          const urlFrecuente = res.ubicacionFrecuenteDetectada?.urlMaps;
          const simple = urlFrecuente || construirEnlaceMapaSimple(c.destino);
          if (!simple) return {};
          const pegado = (form.ubicacionUrl || "").trim();
          return {
            ubicacionUrl: simple,
            ...(pegado && pegado !== simple && /^https?:\/\//i.test(pegado)
              ? { ubicacionUrlOriginal: pegado }
              : {}),
          };
        })(),
        direccionReferencia: dirNueva,
        distanciaVialKm: c.distanciaVialKm,
        alertaRevisionHumanaKm: supera10Km,
        alertaRevisionHumanaMotivo: motivoAlertaKm,
        alertaRevisionHumanaRevisada: false,
      };
      setForm(actualizado);
      await persistirDatos(actualizado);
      if (supera10Km) {
        onNotificar?.(
          `⚠️ Alerta logística: esta entrega (${c.distanciaVialKm.toFixed(1)} km) supera los ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km y requiere revisión humana.`
        );
      }
    } finally {
      setCotizandoGps(false);
    }
  };

  const handleSeleccionarUbicacionFrecuente = async (ubicacionId: string) => {
    if (!ubicacionId) return;
    const ubi = catalogoUbicaciones.find((u) => u.id === ubicacionId);
    if (!ubi) return;
    setCotizandoGps(true);
    setErrorLocal(null);
    try {
      const dirCompleta = [ubi.nombre, ubi.direccion].filter(Boolean).join(", ");
      const res = await cotizarEnvioDesdeEntradaAction({
        negocio,
        lat: ubi.latitud,
        lng: ubi.longitud,
        clienteRegistrado: true,
      });
      if (!res.ok) {
        const parcialSinCot: DatosVentaConversacion = {
          ...form,
          sector: ubi.sector || form.sector || "",
          direccionReferencia: dirCompleta,
          ubicacionUrl: ubi.urlMaps || form.ubicacionUrl || "",
        };
        setForm(parcialSinCot);
        await persistirDatos(parcialSinCot);
        return;
      }
      const c = res.cotizacion;
      const tieneTarifaFijaCatalogo =
        typeof ubi.tarifaEnvioUsd === "number" &&
        Number.isFinite(ubi.tarifaEnvioUsd) &&
        ubi.tarifaEnvioUsd >= 0;
      const costoMinAplicado = tieneTarifaFijaCatalogo
        ? Math.round(ubi.tarifaEnvioUsd! * 100) / 100
        : aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
      const supera10Km = evaluarAlertaDistanciaEntregaKm({
        distanciaVialKm: c.distanciaVialKm,
        distanciaLinealKm: c.distanciaLinealKm,
        dentroCobertura: c.dentroCobertura,
      });
      const motivoAlertaKm = supera10Km
        ? c.dentroCobertura
          ? `Entrega a ${c.distanciaVialKm.toFixed(1)} km (> ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km) — ${dirCompleta}`
          : `Ubicación fuera de cobertura automática (${c.distanciaVialKm.toFixed(1)} km) — ${dirCompleta}`
        : null;
      const actualizado: DatosVentaConversacion = {
        ...form,
        costoEnvio: costoMinAplicado,
        sector: ubi.sector || c.zonaDetectada?.nombre || form.sector || "",
        sectorReparto: c.sectorReparto?.nombre ?? "",
        sectorRepartoManual: false,
        direccionReferencia: dirCompleta,
        ubicacionUrl: ubi.urlMaps || c.urlGoogleMapsDestino || "",
        distanciaVialKm: c.distanciaVialKm,
        alertaRevisionHumanaKm: supera10Km,
        alertaRevisionHumanaMotivo: motivoAlertaKm,
        alertaRevisionHumanaRevisada: false,
      };
      setForm(actualizado);
      await persistirDatos(actualizado);
      onNotificar?.(
        `📍 ${ubi.nombre} aplicada (${costoMinAplicado === 0 ? "Envío gratis" : `Envío $${costoMinAplicado.toFixed(2)}`}).`
      );
    } finally {
      setCotizandoGps(false);
    }
  };

  const handleEnviarATaller = async (opciones?: {
    /** La persona vio el aviso de pedidos parecidos y confirmó que es otro pedido. */
    confirmadoSimilares?: boolean;
    /** Es el mismo pedido que uno ya registrado: actualizar ese en vez de crear otro. */
    actualizarOrdenId?: string | null;
  }) => {
    if (enviandoTaller || enviandoTallerRef.current) return;
    const resumenProd = [
      form.producto?.trim(),
      form.preferenciasDetalle?.trim() ? `(${form.preferenciasDetalle.trim()})` : null,
      form.extras?.trim() ? `+ Extras: ${form.extras.trim()}` : null,
    ]
      .filter(Boolean)
      .join(" ");

    if (!resumenProd) {
      setSeccion("pedido");
      setErrorLocal("Indica el Producto antes de enviar la orden a Taller.");
      return;
    }

    const clasifResuelta: ClasificacionOperativaPedido = inferirClasificacionPedido({
      clasificacionExplicita: form.clasificacionPedido,
      salaServicio: form.salaServicio,
      productoResumen: resumenProd,
      ubicacionEntrega: [form.sector, form.direccionReferencia].filter(Boolean).join(" "),
    });
    const esExeq = clasifResuelta === "EXEQUIALES";

    if (esExeq && esNombreFallecidoPendiente(form.quienRecibe)) {
      setSeccion("tarjeta");
      setErrorLocal(
        "En pedidos de Exequiales, indica el nombre de la Persona Fallecida antes de enviar a Taller."
      );
      return;
    }

    if (form.franjaHora === "HORA_EXACTA") {
      const cfgH = configLogistica ?? crearConfiguracionLogisticaPorDefecto(negocio);
      const resF = resolverHorariosRepartoParaFecha(
        cfgH,
        form.fechaEntrega || fechaIsoOffsetDias(0),
        undefined,
        { omitirFiltroHoraActual: true }
      );
      if (resF.esFechaEspecial && !resF.permitirHoraExacta) {
        setSeccion("entrega");
        setErrorLocal(
          `En ${resF.nombreFechaEspecial || "esta fecha especial"} solo se permiten los rangos habilitados.`
        );
        return;
      }
      const valRango = validarRangoPersonalizadoHorario(
        normalizarRangoHorarioExequial(form.horaExacta, esExeq)
      );
      if (!valRango.ok) {
        setSeccion("entrega");
        setErrorLocal(valRango.error);
        return;
      }
    }

    const modoChat: ModoSelectorHorarioEntrega =
      form.franjaHora && String(form.franjaHora).trim()
        ? (String(form.franjaHora).trim() as ModoSelectorHorarioEntrega)
        : esExeq
          ? "LO_ANTES_POSIBLE"
          : "A) 09:00 - 13:00";

    const horarioChat = construirValoresHorarioGuardar(modoChat, form.horaExacta || "", {
      esExequiales: esExeq,
    });
    const fechaFinal = form.fechaEntrega || fechaIsoOffsetDias(0);
    setEnviandoTaller(true);
    enviandoTallerRef.current = true;
    setErrorLocal(null);

    try {
      const dedicatoriaCompleta = [
        form.dedicatoriaTarjeta?.trim(),
        form.firmaTarjeta?.trim() ? `— ${form.firmaTarjeta.trim()}` : null,
      ]
        .filter(Boolean)
        .join("\n");

      const esOrdenCredito =
        !esExeq &&
        (form.estadoCobro === "CREDITO_PENDIENTE" ||
          (esClienteCredito && form.estadoCobro !== "PAGADO"));

      const convIdValido = /^[0-9a-f-]{36}$/i.test(conversacion.id) ? conversacion.id : undefined;
      const ubicacionEnvio = esExeq
        ? "Exequiales"
        : [form.sector?.trim(), form.direccionReferencia?.trim()].filter(Boolean).join(" · ") ||
          undefined;
      const codigoChat = form.codigoPedido?.trim() || undefined;

      // Pedido nuevo: avisar si ya hay otro de la misma fecha con la misma hora, ubicación o tarjeta.
      if (!codigoChat && !opciones?.confirmadoSimilares && !opciones?.actualizarOrdenId) {
        const resSim = await buscarPedidosSimilaresAction({
          negocio,
          conversacionId: convIdValido ?? null,
          fechaEntrega: fechaFinal,
          franjaHoraria: horarioChat.franjaHoraria ?? null,
          horaEspecifica: horarioChat.horaEspecifica ?? null,
          ubicacion: ubicacionEnvio ?? null,
          enlaceMapa: esExeq ? null : form.ubicacionUrl?.trim() || null,
          dedicatoria: esExeq ? null : dedicatoriaCompleta || null,
          telefono: esExeq ? null : conversacion.remitenteTelefono || null,
          producto: resumenProd,
        });
        if (resSim.ok && !resSim.pedidoAbiertoDelChat && resSim.similares.length > 0) {
          setAvisoSimilares(resSim.similares.slice(0, 3));
          return;
        }
      }
      setAvisoSimilares(null);

      const res = await crearOActualizarPedidoOperadorAction({
        negocio,
        origenTipo: esExeq ? "EXEQUIALES_LLAMADA" : "MANUAL_ADMIN",
        clasificacionPedido: clasifResuelta,
        conversacionId: convIdValido,
        ...(opciones?.actualizarOrdenId ? { ordenId: opciones.actualizarOrdenId } : {}),
        codigoPedidoChat: codigoChat,
        similaresConfirmados: Boolean(opciones?.confirmadoSimilares),
        enviarATaller: true,
        fechaEntrega: fechaFinal,
        franjaHoraria: horarioChat.franjaHoraria ?? undefined,
        horaEspecifica: horarioChat.horaEspecifica ?? undefined,
        productoResumen: resumenProd,
        fotoReferenciaUrl: form.fotoReferenciaUrl?.trim() || undefined,
        extras: form.extras?.trim() || undefined,
        clienteId: clienteId ?? conversacion.clienteId ?? null,
        clienteSolicita: form.nombreCliente?.trim() || conversacion.remitenteNombre,
        clienteTelefono: esExeq ? undefined : conversacion.remitenteTelefono || undefined,
        destinatarioFallecido: form.quienRecibe?.trim() || undefined,
        salaServicio:
          esExeq || clasifResuelta === "CONDOLENCIAS"
            ? form.salaServicio?.trim() || undefined
            : undefined,
        ubicacionEntrega: ubicacionEnvio,
        sectorReparto: esExeq ? undefined : form.sectorReparto?.trim() || undefined,
        enlaceMapa: esExeq ? undefined : form.ubicacionUrl?.trim() || undefined,
        dedicatoria: esExeq ? undefined : dedicatoriaCompleta || undefined,
        tarjetaTipo: clasifResuelta === "CONDOLENCIAS" ? "CONDOLENCIAS_PLANA" : undefined,
        observaciones: componerObservacionesTallerDatosVenta(form) || undefined,
        instruccionesEntrega: esExeq ? undefined : form.notasEntrega?.trim() || undefined,
        precioProductoUsd:
          form.precioProducto != null && Number.isFinite(Number(form.precioProducto))
            ? Number(form.precioProducto)
            : undefined,
        precioExtrasUsd:
          form.precioExtras != null && Number.isFinite(Number(form.precioExtras))
            ? Number(form.precioExtras)
            : undefined,
        costoEnvioUsd:
          form.costoEnvio != null && Number.isFinite(Number(form.costoEnvio))
            ? Number(form.costoEnvio)
            : undefined,
        totalUsd: totalCalculado > 0 ? totalCalculado : undefined,
        estadoPago: esExeq
          ? "CONVENIO_IESS"
          : form.estadoCobro === "PAGADO"
            ? "PAGADO"
            : esOrdenCredito
              ? "CREDITO_PENDIENTE"
              : "PENDIENTE",
        metodoPago: esExeq ? "convenio" : esOrdenCredito ? "CREDITO" : undefined,
      });

      if (!res.ok) {
        setErrorLocal(res.error);
        return;
      }

      const textoVinculo =
        res.creado === false ? ` Se actualizó el pedido existente (no se creó otro).` : "";
      const pagadoOCredito =
        esExeq || form.estadoCobro === "PAGADO" || form.estadoCobro === "CREDITO_PENDIENTE" || esOrdenCredito;

      if (pagadoOCredito && convIdValido) {
        // Enviado y pagado: los campos quedan listos para un pedido nuevo; el pedido sigue
        // vinculado al cliente (lista de pedidos) hasta que se entregue.
        const resNuevo = await volverAPedidoNuevoChatAction({
          negocio,
          conversacionId: convIdValido,
          motivo: `Pedido ${res.codigo} enviado al taller. Los campos quedaron listos para un pedido nuevo; ${res.codigo} sigue vinculado al cliente hasta su entrega.`,
        });
        if (resNuevo.ok) {
          camposEditadosManualRef.current = new Set();
          edicionPendienteRef.current = false;
          datosServidorRef.current = { id: conversacion.id, datos: resNuevo.datosVenta };
          setForm(resNuevo.datosVenta);
          onGuardado?.(resNuevo.datosVenta);
          setRecargaPedidos((n) => n + 1);
          onNotificar?.(
            `Pedido ${res.codigo} enviado al Taller.${textoVinculo} Los campos quedaron listos para un pedido nuevo.`
          );
          return;
        }
      }

      // Sin pago confirmado: el chat sigue trabajando este pedido hasta que se confirme el pago.
      const conCodigo: DatosVentaConversacion = {
        ...form,
        ...(esOrdenCredito && form.estadoCobro !== "PAGADO"
          ? { estadoCobro: "CREDITO_PENDIENTE" }
          : {}),
        fechaEntrega: fechaFinal,
        codigoPedido: res.codigo,
      };
      setForm(conCodigo);
      await persistirDatos(conCodigo);
      setRecargaPedidos((n) => n + 1);
      onNotificar?.(`Pedido ${res.codigo} enviado en vivo al Taller Floral.${textoVinculo}`);
    } finally {
      enviandoTallerRef.current = false;
      setEnviandoTaller(false);
    }
  };

  // Editar un pedido del cliente: sus datos pasan a los campos y los cambios se guardan en ese
  // pedido (Pedidos y Taller). Un pedido nuevo sin enviar queda guardado para volver a él.
  const handleEditarPedidoExistente = async (codigo: string) => {
    if (cambiandoPedido || conversacion.id.startsWith("rt-")) return;
    setCambiandoPedido(true);
    setErrorLocal(null);
    try {
      if (edicionPendienteRef.current) await persistirDatos(formRef.current, "antes de editar otro pedido");
      const res = await cargarPedidoEnChatAction({ negocio, conversacionId: conversacion.id, codigo });
      if (!res.ok) {
        setErrorLocal(res.error);
        return;
      }
      camposEditadosManualRef.current = new Set();
      edicionPendienteRef.current = false;
      datosServidorRef.current = { id: conversacion.id, datos: res.datosVenta };
      setForm(res.datosVenta);
      setAvisoSimilares(null);
      setSeccion("pedido");
      onGuardado?.(res.datosVenta);
      setRecargaPedidos((n) => n + 1);
      onNotificar?.(`Editando ${codigo}: los cambios se guardan en el pedido y se ven en Pedidos y Taller.`);
    } finally {
      setCambiandoPedido(false);
    }
  };

  // Repetir / editar un pedido entregado como base para un pedido NUEVO (sin tocar el original).
  const handleClonarPedidoEnNuevo = async (codigo: string) => {
    if (cambiandoPedido || conversacion.id.startsWith("rt-")) return;
    setCambiandoPedido(true);
    setErrorLocal(null);
    try {
      if (edicionPendienteRef.current) await persistirDatos(formRef.current, "antes de clonar pedido");
      const res = await cargarPedidoEnChatAction({
        negocio,
        conversacionId: conversacion.id,
        codigo,
        comoNuevoPedido: true,
      });
      if (!res.ok) {
        setErrorLocal(res.error);
        return;
      }
      camposEditadosManualRef.current = new Set();
      edicionPendienteRef.current = false;
      datosServidorRef.current = { id: conversacion.id, datos: res.datosVenta };
      setForm(res.datosVenta);
      setAvisoSimilares(null);
      setSeccion("pedido");
      onGuardado?.(res.datosVenta);
      setRecargaPedidos((n) => n + 1);
      onNotificar?.(`Datos de ${codigo} cargados en un pedido nuevo (elige nueva fecha/horario).`);
    } finally {
      setCambiandoPedido(false);
    }
  };

  const handleVolverAPedidoNuevo = async () => {
    if (cambiandoPedido || conversacion.id.startsWith("rt-")) return;
    setCambiandoPedido(true);
    setErrorLocal(null);
    try {
      if (edicionPendienteRef.current) await persistirDatos(formRef.current, "antes de volver al pedido nuevo");
      const res = await volverAPedidoNuevoChatAction({ negocio, conversacionId: conversacion.id });
      if (!res.ok) {
        setErrorLocal(res.error);
        return;
      }
      camposEditadosManualRef.current = new Set();
      edicionPendienteRef.current = false;
      datosServidorRef.current = { id: conversacion.id, datos: res.datosVenta };
      setForm(res.datosVenta);
      setAvisoSimilares(null);
      onGuardado?.(res.datosVenta);
      setRecargaPedidos((n) => n + 1);
    } finally {
      setCambiandoPedido(false);
    }
  };

  const estiloLabel: React.CSSProperties = {
    fontSize: "0.69rem",
    fontWeight: 700,
    color: "var(--ct-57524c, #57524C)",
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  };

  const estiloInput: React.CSSProperties = {
    width: "100%",
    padding: "6px 8px",
    borderRadius: "7px",
    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
    fontSize: "0.79rem",
    background: "var(--cf-ffffff, #FFFFFF)",
    color: "var(--ct-1f1c19, #1F1C19)",
    fontFamily: "inherit",
  };

  const estiloBtnPedirDato: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "2px 7px",
    borderRadius: "999px",
    border: "1px solid #FDBA74",
    background: "#FFF7ED",
    color: "#C2410C",
    fontSize: "0.65rem",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const estadoPagoChat = detectarPagoYaSolicitadoEnChat(form, mensajes);
  const tieneProducto = Boolean(form.producto?.trim());
  const tienePrecioProd = typeof form.precioProducto === "number" && form.precioProducto > 0;
  const tieneEnvioCotizado = form.costoEnvio !== undefined && form.costoEnvio !== null;
  const tieneFecha = Boolean(form.fechaEntrega?.trim());
  const tieneHorario = Boolean(form.franjaHora?.trim());
  const tieneSector = Boolean(form.sector?.trim());
  const sectorRepartoSugerido = clasificarSectorReparto(
    sectoresReparto,
    extraerCoordenadasDeTexto(form.ubicacionUrl),
    [form.sector, form.direccionReferencia, form.salaServicio].filter(Boolean).join(" ")
  );
  const sectorRepartoActual = sectoresReparto.find((sct) => sct.nombre === form.sectorReparto) ?? null;
  const tieneDireccion = Boolean(form.direccionReferencia?.trim());
  const tieneUbicacionGps = Boolean(form.ubicacionUrl?.trim());
  const tieneUbicacionMin = tieneSector || tieneDireccion || tieneUbicacionGps;
  const tieneQuienRecibe = Boolean(form.quienRecibe?.trim());
  const tieneSala = Boolean(form.salaServicio?.trim());
  const tieneDedicatoria = Boolean(form.dedicatoriaTarjeta?.trim());
  const tieneFirma = Boolean(form.firmaTarjeta?.trim());
  const esExequialesForm = form.clasificacionPedido === "EXEQUIALES";
  const esCondolenciasForm = form.clasificacionPedido === "CONDOLENCIAS";
  // Funerarias y cementerios solo tienen sentido en condolencias; en arreglos florales
  // se muestran los demás lugares frecuentes (iglesias, hospitales…), si hay.
  const ubicacionesFrecuentesVisibles = esCondolenciasForm
    ? catalogoUbicaciones
    : catalogoUbicaciones.filter((u) => u.tipo !== "FUNERARIA" && u.tipo !== "CEMENTERIO");
  const esEventosForm = form.clasificacionPedido === "EVENTOS";

  const pedidoCompleto = tieneProducto && tienePrecioProd && estadoPagoChat !== "PENDIENTE";
  const entregaCompleta = tieneFecha && tieneHorario && tieneUbicacionMin && tieneSector;
  const tarjetaCompleta = esExequialesForm || esEventosForm
    ? tieneQuienRecibe
    : esCondolenciasForm
      ? tieneSala && tieneQuienRecibe && tieneDedicatoria
      : tieneQuienRecibe && tieneDedicatoria && tieneFirma;

  // Regla de envío a Taller:
  // 1) Si el pedido actual ya fue enviado a taller, deshabilitar el botón y mostrar su estado real (1..6).
  // 2) Solo habilitar si ya tenemos los datos mínimos de Pedido y Entrega.
  const codigoActualNorm = String(form.codigoPedido || "").trim().toUpperCase();
  const pedidoTallerActual = useMemo(() => {
    if (!codigoActualNorm) return null;
    return (
      pedidosClienteLista.find(
        (p) => String(p.codigo || "").trim().toUpperCase() === codigoActualNorm
      ) ?? null
    );
  }, [codigoActualNorm, pedidosClienteLista]);

  const compraVinculadaActual = useMemo(() => {
    if (!codigoActualNorm) return null;
    return (
      conversacion.comprasVinculadas?.find(
        (p) => String(p.codigoOrden || "").trim().toUpperCase() === codigoActualNorm
      ) ?? null
    );
  }, [codigoActualNorm, conversacion.comprasVinculadas]);

  const estadoEnviadoATaller = useMemo(() => {
    if (!codigoActualNorm) return null;
    const estT = String(pedidoTallerActual?.estadoTaller || "").trim().toUpperCase();
    const estComp = String(compraVinculadaActual?.estado || "").trim().toUpperCase();
    const enTallerEstados = new Set([
      "ENVIADO_TALLER",
      "EN_PREPARACION",
      "LISTO_ENTREGA",
      "LISTO_TALLER",
      "EN_RUTA",
      "ENTREGADO",
      "ENTREGADO_CONFIRMADO",
      "CONFIRMADO",
      "CERRADO",
    ]);
    if (!enTallerEstados.has(estT) && !enTallerEstados.has(estComp)) {
      return null;
    }
    const etapa = normalizarEtapaKanbanTaller(
      pedidoTallerActual?.enRuta && estT === "LISTO_ENTREGA" ? "EN_RUTA" : estT || null,
      estComp || pedidoTallerActual?.estadoPago || null
    );
    return (
      ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === etapa) ?? ETAPAS_KANBAN_TALLER[0]!
    );
  }, [codigoActualNorm, pedidoTallerActual, compraVinculadaActual]);

  const faltantesParaTaller = useMemo(() => {
    const faltan: string[] = [];
    if (!tieneProducto) faltan.push("Producto");
    if (!esExequialesForm && !tienePrecioProd) faltan.push("Precio");
    if (!tieneFecha) faltan.push("Fecha");
    if (!tieneHorario) faltan.push("Horario");
    if (!esExequialesForm && !tieneUbicacionMin) faltan.push("Ubicación");
    return faltan;
  }, [tieneProducto, esExequialesForm, tienePrecioProd, tieneFecha, tieneHorario, tieneUbicacionMin]);

  const listoParaEnviarATaller = faltantesParaTaller.length === 0;

  const invocarAtajo = (atajo: string) => {
    onInvocarRespuestaRapida?.(atajo, form, totalCalculado);
  };

  // "??" dentro de un campo vacío: prepara el mensaje y lo muestra en el popup antes de enviarlo.
  const pedirDatoPorAtajo = (atajo: string) => {
    const r = resolverTextoRespuestaRapida?.(atajo, form, totalCalculado);
    if (r && r.texto.trim() && !r.requiereCompositor) {
      setAvisoCliente({ texto: r.texto.trim(), enviando: false, tipo: "PREGUNTA" });
      return;
    }
    invocarAtajo(atajo);
  };
  const puedePedirDatos = !conversacion.id.startsWith("rt-");
  const conBotonPedir = (
    campo: React.ReactElement,
    mostrar: boolean,
    onPedir: () => void,
    titulo: string,
    esTextarea = false
  ) => (
    <div style={{ position: "relative" }}>
      {mostrar && puedePedirDatos
        ? React.cloneElement(campo as React.ReactElement<{ style?: React.CSSProperties }>, {
            style: {
              ...((campo.props as { style?: React.CSSProperties }).style ?? {}),
              paddingRight: "38px",
            },
          })
        : campo}
      {mostrar && puedePedirDatos && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPedir();
          }}
          title={titulo}
          aria-label={titulo}
          style={{
            position: "absolute",
            right: "6px",
            top: esTextarea ? "6px" : "50%",
            transform: esTextarea ? undefined : "translateY(-50%)",
            minWidth: "28px",
            height: "24px",
            padding: "0 6px",
            borderRadius: "7px",
            border: "1px solid #93C5FD",
            background: "#EFF6FF",
            color: "#1D4ED8",
            fontSize: "0.78rem",
            fontWeight: 800,
            cursor: "pointer",
            lineHeight: 1,
          }}
        >
          ??
        </button>
      )}
    </div>
  );

  return (
    <div
      style={{
        background: "var(--cf-ffffff, #FFFFFF)",
        border: "1px solid var(--cb-e6e2da, #E6E2DA)",
        borderRadius: "12px",
        padding: "11px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      {/* Coordinador de Exequiales (convenio IESS): sus mensajes crean los pedidos directo a Taller */}
      {conversacion.canal === "whatsapp" && (
        <TarjetaCoordinadorExequialesChat
          negocio={negocio}
          conversacionId={conversacion.id}
          remitenteNombre={conversacion.remitenteNombre || ""}
          mostrarOpcionMarcar={form.clasificacionPedido === "CONDOLENCIAS" || form.clasificacionPedido === "EXEQUIALES"}
          onNotificar={onNotificar}
        />
      )}

      {/* Pedidos pendientes arriba + iniciar un pedido nuevo */}
      <PedidosClienteChat
        negocio={negocio}
        conversacionId={conversacion.id}
        modo="pendientes"
        codigoPedidoActual={form.codigoPedido || null}
        codigoPedidoReciente={form.pedidoAnteriorCodigo || null}
        pedidoActualPagado={form.estadoCobro === "PAGADO" || form.estadoCobro === "CREDITO_PENDIENTE"}
        recargarClave={recargaPedidos + recargaPedidosExternoClave}
        cambiandoPedido={cambiandoPedido}
        onEditarPedido={(codigo) => void handleEditarPedidoExistente(codigo)}
        onFotoEntregaPedido={onFotoEntregaPedido}
        onNuevoPedido={(datosNuevos) => {
          camposEditadosManualRef.current = new Set();
          edicionPendienteRef.current = false;
          datosServidorRef.current = { id: conversacion.id, datos: datosNuevos };
          setForm(datosNuevos);
          setAvisoSimilares(null);
          onGuardado?.(datosNuevos);
        }}
        onPedidosCargados={setPedidosClienteLista}
        onNotificar={onNotificar}
      />

      {/* Cabecera + Total en vivo */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "6px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          <strong style={{ fontSize: "0.79rem", color: "var(--ct-221e1b, #221E1B)" }}>
            Campos de Venta
          </strong>
          {form.codigoPedido ? (
            <span
              title="Los cambios de estos campos se guardan en este pedido y se ven en Pedidos y Taller"
              style={{
                padding: "1px 8px",
                borderRadius: "999px",
                background: "#E3F1E6",
                color: "#2D4734",
                fontSize: "0.68rem",
                fontWeight: 700,
              }}
            >
              Editando {form.codigoPedido}
            </span>
          ) : null}
          {form.codigoPedido ? (
            <a
              href={urlPanelPedido(form.codigoPedido)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Abrir el pedido ${form.codigoPedido} en Pedidos tienda`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                padding: "1px 8px",
                borderRadius: "999px",
                border: "1px solid #2D4734",
                background: "#FFFFFF",
                color: "#2D4734",
                fontSize: "0.68rem",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Ver pedido <ExternalLink size={10} aria-hidden="true" />
            </a>
          ) : (
            <span
              title="Pedido nuevo: recibe su número al enviarlo a Taller o al confirmar el pago"
              style={{
                padding: "1px 8px",
                borderRadius: "999px",
                background: "#F2EFEA",
                color: "#57524C",
                fontSize: "0.68rem",
                fontWeight: 700,
              }}
            >
              Pedido nuevo
            </span>
          )}
          {form.codigoPedido && form.borradorPedidoNuevo ? (
            <button
              type="button"
              onClick={() => void handleVolverAPedidoNuevo()}
              disabled={cambiandoPedido}
              title="Volver a los campos del pedido nuevo que estaba armando"
              style={{
                padding: "1px 8px",
                borderRadius: "999px",
                border: "1px solid #B45309",
                background: "#FFF7ED",
                color: "#9A3412",
                fontSize: "0.68rem",
                fontWeight: 700,
                cursor: cambiandoPedido ? "wait" : "pointer",
              }}
            >
              Volver al pedido nuevo
            </button>
          ) : null}
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
          <span
            style={{
              padding: "2px 8px",
              borderRadius: "999px",
              background: "var(--cf-f4f2ee, #F4F2EE)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              color: totalCalculado > 0 ? "var(--ct-221e1b, #221E1B)" : "var(--ct-847d74, #847D74)",
              fontSize: "0.74rem",
              fontWeight: 700,
            }}
          >
            Total: ${totalCalculado.toFixed(2)}
          </span>
          <button
            type="button"
            onClick={() => void handleCopiarFichaPedido()}
            title="Copiar ficha completa del pedido para WhatsApp o Taller"
            aria-label="Copiar ficha del pedido"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "3px 8px",
              borderRadius: "999px",
              border: `1px solid ${fichaCopiada ? "#86EFAC" : "var(--cb-d5cfc4, #D5CFC4)"}`,
              background: fichaCopiada ? "#DCFCE7" : "var(--cf-ffffff, #FFFFFF)",
              color: fichaCopiada ? "#166534" : "var(--ct-221e1b, #221E1B)",
              fontSize: "0.71rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {fichaCopiada ? <Check size={12} /> : <Copy size={12} />}
            <span>{fichaCopiada ? "Copiada" : "Ficha"}</span>
          </button>
          {onAbrirEditorRespuestasRapidas && (
            <button
              type="button"
              onClick={() => onAbrirEditorRespuestasRapidas()}
              title="Editar respuestas rápidas (/SolicitarPago, /FechaEntrega, /HorarioEntrega, /QuienRecibe)"
              aria-label="Editar respuestas rápidas"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "26px",
                height: "26px",
                padding: 0,
                borderRadius: "999px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-57524c, #57524C)",
                cursor: "pointer",
              }}
            >
              <Pencil size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Barra de progreso de datos recolectados (4 datos clave para cierre + progreso total) */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          padding: "8px 9px",
          borderRadius: "9px",
          background: progreso.listoParaCobro
            ? "var(--cf-f0fdf4, #F0FDF4)"
            : "var(--cf-faf8f5, #FAF8F5)",
          border: `1px solid ${
            progreso.listoParaCobro
              ? "var(--cb-bbf7d0, #BBF7D0)"
              : "var(--cb-e6e2da, #E6E2DA)"
          }`,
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
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              color: progreso.listoParaCobro
                ? "var(--ct-166534, #166534)"
                : "var(--ct-3a3530, #3A3530)",
            }}
          >
            {progreso.listoParaCobro
              ? `Listo para cobro · ${progreso.cierreCompletados}/${progreso.cierreTotal}`
              : `Datos recolectados · ${progreso.cierreCompletados}/${progreso.cierreTotal}`}
          </span>
          <span
            style={{
              fontSize: "0.68rem",
              fontWeight: 700,
              color: progreso.listoParaCobro
                ? "var(--ct-15803d, #15803D)"
                : progreso.porcentajeCierre >= 50
                  ? "#B45309"
                  : "var(--ct-847d74, #847D74)",
            }}
          >
            {progreso.porcentajeCierre}% · {progreso.totalCompletados}/{progreso.totalCampos} campos
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Progreso de datos recolectados para cierre"
          aria-valuenow={progreso.porcentajeCierre}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{
            width: "100%",
            height: "7px",
            borderRadius: "999px",
            background: "var(--cb-e6e2da, #E6E2DA)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progreso.porcentajeCierre}%`,
              height: "100%",
              borderRadius: "999px",
              background: progreso.listoParaCobro
                ? "#16A34A"
                : progreso.porcentajeCierre >= 50
                  ? "#D97706"
                  : "#2F4737",
              transition: "width 200ms ease",
            }}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
          {progreso.itemsCierre.map((item) => (
            <button
              key={item.clave}
              type="button"
              onClick={() => setSeccion(item.seccion)}
              title={
                item.completo
                  ? `${item.etiqueta} completado`
                  : `Falta completar ${item.etiqueta} (clic para ir)`
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "2px 7px",
                borderRadius: "999px",
                border: `1px solid ${item.completo ? "#BBF7D0" : "#FED7AA"}`,
                background: item.completo ? "#F0FDF4" : "#FFF7ED",
                color: item.completo ? "#166534" : "#9A3412",
                fontSize: "0.64rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <PuntoEstadoDato completo={item.completo} />
              <span>{item.etiqueta}</span>
            </button>
          ))}
        </div>

        {/* Indicador de estado de solicitud de pago + botón rápido /SolicitarPago */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "6px",
            paddingTop: "4px",
            borderTop: "1px dashed var(--cb-e6e2da, #E6E2DA)",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "0.68rem",
              fontWeight: 700,
              color:
                estadoPagoChat === "PAGADO"
                  ? "#166534"
                  : estadoPagoChat === "SOLICITADO"
                    ? "#166534"
                    : "#9A3412",
            }}
          >
            <PuntoEstadoDato
              completo={estadoPagoChat !== "PENDIENTE"}
              titulo={
                estadoPagoChat === "PAGADO"
                  ? "Pago confirmado"
                  : estadoPagoChat === "SOLICITADO"
                    ? "Pago ya solicitado en este chat"
                    : "Aún no se ha solicitado el pago"
              }
            />
            <span>
              {estadoPagoChat === "PAGADO"
                ? "Pago confirmado"
                : estadoPagoChat === "SOLICITADO"
                  ? "Pago ya solicitado"
                  : "Pago sin solicitar"}
            </span>
          </span>
          {estadoPagoChat === "PENDIENTE" && onInvocarRespuestaRapida && (
            <button
              type="button"
              onClick={() => invocarAtajo("/SolicitarPago")}
              title="Insertar respuesta rápida /SolicitarPago con el monto actual"
              aria-label="Pedir Pago"
              style={estiloBtnPedirDato}
            >
              <Send size={10} />
              <span>Pedir Pago</span>
            </button>
          )}
          {estadoPagoChat === "SOLICITADO" && onInvocarRespuestaRapida && (
            <button
              type="button"
              onClick={() => invocarAtajo("/RecordarPago")}
              title="Volver a pedir confirmación del pago con /RecordarPago"
              aria-label="Recordar Pago"
              style={{
                ...estiloBtnPedirDato,
                border: "1px solid #BBF7D0",
                background: "#F0FDF4",
                color: "#166534",
              }}
            >
              <Send size={10} />
              <span>Recordar Pago</span>
            </button>
          )}
        </div>
      </div>

      {/* Datos de facturación que el cliente llenó en su enlace (o la solicitud pendiente) */}
      {form.datosFacturacion?.identificacion ? (
        <div
          style={{
            border: "1px solid #E5D7BC",
            background: "#FAF6EE",
            borderRadius: "8px",
            padding: "7px 9px",
            fontSize: "0.72rem",
            color: "var(--ct-221e1b, #221E1B)",
            lineHeight: 1.45,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", alignItems: "center" }}>
            <strong>🧾 Datos de facturación</strong>
            <button
              type="button"
              onClick={() => {
                const d = form.datosFacturacion;
                if (!d) return;
                void navigator.clipboard
                  ?.writeText(
                    [d.razonSocial, d.identificacion, d.telefono, d.correo, d.direccion].filter(Boolean).join("\n")
                  )
                  .catch(() => undefined);
              }}
              title="Copiar los datos de facturación"
              style={{
                border: "1px solid #D5CFC4",
                background: "#FFFFFF",
                borderRadius: "6px",
                padding: "1px 6px",
                fontSize: "0.66rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              <Copy size={10} /> Copiar
            </button>
          </div>
          <div>
            {form.datosFacturacion.razonSocial} ·{" "}
            {form.datosFacturacion.tipoIdentificacion === "ruc"
              ? "RUC"
              : form.datosFacturacion.tipoIdentificacion === "pasaporte"
                ? "Pasaporte"
                : "Cédula"}{" "}
            {form.datosFacturacion.identificacion}
          </div>
          <div style={{ color: "var(--ct-57524c, #57524C)" }}>
            {form.datosFacturacion.correo} · {form.datosFacturacion.telefono}
          </div>
          <div style={{ color: "var(--ct-57524c, #57524C)" }}>{form.datosFacturacion.direccion}</div>
          {form.facturaEmitida ? (
            <div style={{ marginTop: "3px", color: "#166534", fontWeight: 700 }}>
              ✅ Factura{form.facturaEmitida.numero ? ` N° ${form.facturaEmitida.numero}` : ""} emitida
            </div>
          ) : null}
        </div>
      ) : form.facturaSolicitada ? (
        <div
          style={{
            border: "1px dashed #E5D7BC",
            background: "#FFFDF8",
            borderRadius: "8px",
            padding: "6px 9px",
            fontSize: "0.72rem",
            color: "#745622",
          }}
        >
          🧾 El cliente pidió factura: se le envió el enlace y aún no llena sus datos.
        </div>
      ) : null}

      {/* Pestañas compactas de las 3 secciones depuradas con punto verde/naranja */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: "4px",
          background: "var(--cf-f4f2ee, #F4F2EE)",
          padding: "3px",
          borderRadius: "8px",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
        }}
      >
        {(
          [
            { id: "pedido" as const, texto: "Pedido", icono: ShoppingBag, ok: pedidoCompleto },
            { id: "entrega" as const, texto: "Entrega", icono: MapPin, ok: entregaCompleta },
            {
              id: "tarjeta" as const,
              texto: esEventosForm ? "Contacto" : esCondolenciasForm ? "Velación" : "Tarjeta",
              icono: User,
              ok: tarjetaCompleta,
            },
          ] as const
        ).map((tab) => {
          const act = seccion === tab.id;
          const IconoTab = tab.icono;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSeccion(tab.id)}
              style={{
                minHeight: "34px",
                padding: "5px 4px",
                borderRadius: "6px",
                border: "none",
                background: act ? "#221E1B" : "transparent",
                color: act ? "#FFFFFF" : "#6E6861",
                fontSize: "0.73rem",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "4px",
                cursor: "pointer",
              }}
            >
              <IconoTab size={12} />
              <span>{tab.texto}</span>
              <PuntoEstadoDato completo={tab.ok} />
            </button>
          );
        })}
      </div>

      {/* SECCIÓN 1: PRODUCTO, EXTRAS Y VALORES */}
      {seccion === "pedido" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <label style={estiloLabel}>
            <span>Tipo de Pedido</span>
            <SelectConBuscador
              value={form.clasificacionPedido || "FLORISTERIA_OCASIONES"}
              onChange={(e) => actualizarCampo("clasificacionPedido", e.target.value)}
              style={estiloInput}
            >
              {CLASIFICACIONES_OPERATIVAS_PEDIDO.map((op) => (
                <option key={op.clave} value={op.clave}>
                  {op.etiqueta}
                </option>
              ))}
            </SelectConBuscador>
          </label>

          <label style={estiloLabel}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <PuntoEstadoDato completo={tieneProducto} />
              <span>Producto / Arreglo</span>
            </span>
            {conBotonPedir(
              <input
                type="text"
                value={form.producto ?? ""}
                onChange={(e) => actualizarCampo("producto", e.target.value)}
                placeholder="Ej: Bouquet Coreano Mediano / Abanico XL"
                style={estiloInput}
              />,
              !tieneProducto,
              () => abrirPreguntaDatoCliente("Producto"),
              "Preguntarle al cliente qué arreglo desea"
            )}
          </label>

          <label style={estiloLabel}>
            <span>Colores y tallos</span>
            <textarea
              rows={2}
              value={form.preferenciasDetalle ?? ""}
              onChange={(e) => actualizarCampo("preferenciasDetalle", e.target.value)}
              placeholder="Ej: Rosas rojas + papel negro, 6 girasoles…"
              style={{ ...estiloInput, resize: "vertical" }}
            />
          </label>

          <label style={estiloLabel}>
            <span>Notas del pedido (para el taller)</span>
            <textarea
              rows={2}
              value={form.notasPedido ?? ""}
              onChange={(e) => actualizarCampo("notasPedido", e.target.value)}
              placeholder="Ej: Sin lirios (alergia), poner el nombre en la cinta, entregar en caja…"
              style={{ ...estiloInput, resize: "vertical" }}
            />
          </label>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "7px",
              padding: "8px",
              borderRadius: "10px",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              background: "var(--cf-faf9f6, #FAF9F6)",
            }}
          >
            <input
              ref={inputFotoRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                e.target.value = "";
                if (archivo) void handleSubirFotoRefArchivo(archivo);
              }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {form.fotoReferenciaUrl && /^https?:\/\//i.test(form.fotoReferenciaUrl) ? (
                <button
                  type="button"
                  onClick={() => setImagenAmpliadaUrl(form.fotoReferenciaUrl || null)}
                  title="Ampliar foto de referencia"
                  aria-label="Ampliar foto de referencia"
                  style={{
                    flexShrink: 0,
                    display: "block",
                    padding: 0,
                    border: "none",
                    background: "transparent",
                    cursor: "zoom-in",
                  }}
                >
                  <img
                    src={form.fotoReferenciaUrl}
                    alt="Foto de referencia del pedido"
                    style={{
                      width: "50px",
                      height: "50px",
                      objectFit: "cover",
                      borderRadius: "7px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      display: "block",
                    }}
                  />
                </button>
              ) : (
                <div
                  style={{
                    width: "46px",
                    height: "46px",
                    borderRadius: "7px",
                    border: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-847d74, #847D74)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <ImageIcon size={18} />
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: "1px", minWidth: 0, flex: 1 }}>
                <strong style={{ fontSize: "0.76rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                  📷 Foto de referencia
                </strong>
                <span style={{ fontSize: "0.69rem", color: "var(--ct-6e6861, #6E6861)", lineHeight: 1.3 }}>
                  {form.fotoReferenciaUrl
                    ? "Visible en el pedido y enviada al Taller"
                    : "Sube una foto o elige de nuestra galería"}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={subiendoFotoRef}
                onClick={() => inputFotoRef.current?.click()}
                title="Subir imagen de referencia desde tu equipo o celular"
                aria-label="Subir foto"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 9px",
                  borderRadius: "7px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.71rem",
                  fontWeight: 700,
                  cursor: subiendoFotoRef ? "wait" : "pointer",
                }}
              >
                {subiendoFotoRef ? (
                  <Loader2 size={12} style={{ animation: "spin 1s linear infinite" }} />
                ) : (
                  <Upload size={12} />
                )}
                <span>{subiendoFotoRef ? "Subiendo…" : "Subir"}</span>
              </button>
              <button
                type="button"
                disabled={subiendoFotoRef}
                onClick={() => setModalGaleriaFotoRefAbierto(true)}
                title="Seleccionar imagen desde la galería del negocio"
                aria-label="Elegir de galería"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 9px",
                  borderRadius: "7px",
                  border: "1px solid var(--cb-c6dec9, #C6DEC9)",
                  background: "var(--cf-eaf3ed, #EAF3ED)",
                  color: "var(--ct-1f352c, #1F352C)",
                  fontSize: "0.71rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <ImageIcon size={12} />
                <span>Galería</span>
              </button>
              {form.fotoReferenciaUrl && (
                <button
                  type="button"
                  disabled={subiendoFotoRef}
                  onClick={() => aplicarFotoReferenciaPedido(null)}
                  title="Quitar foto de referencia"
                  aria-label="Quitar foto"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "3px",
                    padding: "4px 7px",
                    borderRadius: "7px",
                    border: "1px solid #FECACA",
                    background: "#FEF2F2",
                    color: "#991B1B",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    marginLeft: "auto",
                  }}
                >
                  <X size={11} />
                  <span>Quitar</span>
                </button>
              )}
            </div>
          </div>

          <ModalZoomImagen
            url={imagenAmpliadaUrl}
            titulo={
              form.producto
                ? `Foto de referencia · ${form.producto}`
                : "Foto de referencia del pedido"
            }
            onCerrar={() => setImagenAmpliadaUrl(null)}
          />

          {modalGaleriaFotoRefAbierto &&
            typeof document !== "undefined" &&
            createPortal(
              <ModalGaleriaMedios
                abierto={modalGaleriaFotoRefAbierto}
                onCerrar={() => setModalGaleriaFotoRefAbierto(false)}
                negocio={negocio}
                titulo="Elegir foto de referencia del pedido"
                onSeleccionarImagen={(url) => {
                  setModalGaleriaFotoRefAbierto(false);
                  aplicarFotoReferenciaPedido(url);
                }}
              />,
              document.body
            )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
            <label style={estiloLabel}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <PuntoEstadoDato completo={tienePrecioProd} />
                <span>$ Producto</span>
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.precioProducto ?? ""}
                onChange={(e) =>
                  actualizarCampo(
                    "precioProducto",
                    e.target.value === "" ? null : Number(e.target.value)
                  )
                }
                placeholder="0.00"
                style={estiloInput}
              />
            </label>

            <label style={estiloLabel}>
              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <PuntoEstadoDato completo={tieneEnvioCotizado} />
                  <span>$ Envío</span>
                </span>
                {form.costoEnvio === 0 && (
                  <span
                    style={{
                      padding: "1px 6px",
                      borderRadius: "999px",
                      background: "#E8F3EE",
                      color: "#1F513F",
                      fontSize: "0.63rem",
                      fontWeight: 700,
                    }}
                  >
                    Gratis ($0)
                  </span>
                )}
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.costoEnvio === 0 ? "0" : (form.costoEnvio ?? "")}
                onChange={(e) =>
                  actualizarCampo(
                    "costoEnvio",
                    e.target.value === "" ? null : Number(e.target.value)
                  )
                }
                placeholder="Sin cotizar"
                style={{
                  ...estiloInput,
                  ...(form.costoEnvio === 0
                    ? {
                        borderColor: "#A7D5BE",
                        background: "#F4FBF7",
                        color: "#1F513F",
                        fontWeight: 700,
                      }
                    : {}),
                }}
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "6px" }}>
            <label style={estiloLabel}>
              <span>Extras</span>
              <input
                type="text"
                value={form.extras ?? ""}
                onChange={(e) => actualizarCampo("extras", e.target.value)}
                placeholder="Ferrero, globo, cinta…"
                style={estiloInput}
              />
            </label>

            <label style={estiloLabel}>
              <span>$ Extras</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.precioExtras ?? ""}
                onChange={(e) =>
                  actualizarCampo(
                    "precioExtras",
                    e.target.value === "" ? null : Number(e.target.value)
                  )
                }
                placeholder="0.00"
                style={estiloInput}
              />
            </label>
          </div>

          {onAbrirLinkPago && (
            <button
              type="button"
              onClick={() => onAbrirLinkPago(totalCalculado, form)}
              title="Generar y enviar Link de Pago con este total (/LinkPago)"
              aria-label="Link Pago"
              style={{
                width: "100%",
                minHeight: "34px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "6px 10px",
                borderRadius: "9px",
                border: "1px solid #86EFAC",
                background: "#EAF3ED",
                color: "#1F352C",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Link2 size={13} />
              <span>Link Pago · ${totalCalculado.toFixed(2)}</span>
            </button>
          )}

          {esClienteCredito && (
            <div
              style={{
                padding: "6px 9px",
                borderRadius: "8px",
                background: "#FEFCE8",
                border: "1px solid #FDE047",
                color: "#854D0E",
                fontSize: "0.71rem",
                fontWeight: 700,
              }}
            >
              ★ Cliente con crédito: puedes despachar directo a Taller con pago pendiente (CxC) sin solicitar cobro ahora.
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
            <label style={estiloLabel}>
              <span>Estado cobro</span>
              <SelectConBuscador
                value={form.estadoCobro || "COTIZANDO"}
                onChange={(e) =>
                  actualizarCampo("estadoCobro", e.target.value as EstadoCobroChatVenta)
                }
                style={estiloInput}
              >
                <option value="COTIZANDO">Cotizando</option>
                <option value="PAGO_SOLICITADO">Pago solicitado</option>
                {(esClienteCredito || form.estadoCobro === "CREDITO_PENDIENTE") && (
                  <option value="CREDITO_PENDIENTE">Crédito (Pago pendiente)</option>
                )}
                <option value="PAGADO">Pagado</option>
              </SelectConBuscador>
            </label>

            <label style={estiloLabel}>
              <span>Código pedido</span>
              <input
                type="text"
                value={form.codigoPedido ?? ""}
                onChange={(e) => actualizarCampo("codigoPedido", e.target.value)}
                placeholder="TNK-ORD-..."
                style={estiloInput}
              />
            </label>
          </div>
        </div>
      )}

      {/* SECCIÓN 2: CUÁNDO, HORA, SECTOR Y UBICACIÓN GPS */}
      {seccion === "entrega" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.69rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                <PuntoEstadoDato completo={tieneFecha} />
                <span>Fecha de entrega</span>
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                {!tieneFecha && onInvocarRespuestaRapida && (
                  <button
                    type="button"
                    onClick={() => invocarAtajo("/FechaEntrega")}
                    title="Consultar al cliente con /FechaEntrega (Hoy / Reservar)"
                    aria-label="Pedir Fecha"
                    style={estiloBtnPedirDato}
                  >
                    <Send size={10} />
                    <span>Pedir Fecha</span>
                  </button>
                )}
                {[
                  { label: "Hoy", valor: fechaIsoOffsetDias(0) },
                  { label: "Mañana", valor: fechaIsoOffsetDias(1) },
                ].map((opF) => {
                  const sel = form.fechaEntrega === opF.valor;
                  return (
                    <button
                      key={opF.label}
                      type="button"
                      onClick={() => actualizarCampo("fechaEntrega", opF.valor)}
                      style={{
                        padding: "2px 8px",
                        borderRadius: "6px",
                        border: sel
                          ? "1.5px solid #2F4737"
                          : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: sel ? "#2F4737" : "var(--cf-f8f7f4, #F8F7F4)",
                        color: sel ? "#FFFFFF" : "var(--ct-3a3530, #3A3530)",
                        fontSize: "0.66rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {opF.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              type="date"
              value={form.fechaEntrega ?? ""}
              onChange={(e) => actualizarCampo("fechaEntrega", e.target.value)}
              style={estiloInput}
            />
            {(() => {
              const vigentes = reglasTemporada.filter((r) => reglaVigenteEnFecha(r, form.fechaEntrega || ""));
              if (!vigentes.length) return null;
              return (
                <span
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 600,
                    color: "#9F1239",
                    background: "#FFF1F2",
                    border: "1px solid #FECDD3",
                    borderRadius: "7px",
                    padding: "4px 7px",
                    lineHeight: 1.35,
                  }}
                >
                  🌹 Precio de temporada para esta fecha:{" "}
                  {vigentes
                    .map(
                      (r) =>
                        `${r.nombre} (${r.colores
                          .map((c) => etiquetaColorTemporada(c).split(" /")[0]?.toLowerCase())
                          .join(", ")} ${r.porcentaje > 0 ? "+" : ""}${r.porcentaje}%)`
                    )
                    .join(" · ")}
                </span>
              );
            })()}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "4px" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.69rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                <PuntoEstadoDato completo={tieneHorario} />
                <span>Rango de entrega</span>
              </span>
              {!tieneHorario && onInvocarRespuestaRapida && (
                <button
                  type="button"
                  onClick={() => invocarAtajo("/HorarioEntrega")}
                  title="Consultar horario de entrega con /HorarioEntrega"
                  aria-label="Pedir Horario"
                  style={estiloBtnPedirDato}
                >
                  <Send size={10} />
                  <span>Pedir Horario</span>
                </button>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {form.clasificacionPedido === "EXEQUIALES" && (
                <button
                  type="button"
                  onClick={() => actualizarCampo("franjaHora", "LO_ANTES_POSIBLE")}
                  aria-pressed={form.franjaHora === "LO_ANTES_POSIBLE"}
                  style={{
                    padding: "7px 8px",
                    borderRadius: "8px",
                    border:
                      form.franjaHora === "LO_ANTES_POSIBLE"
                        ? "1.5px solid #2F4737"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background:
                      form.franjaHora === "LO_ANTES_POSIBLE"
                        ? "#2F4737"
                        : "var(--cf-ffffff, #FFFFFF)",
                    color:
                      form.franjaHora === "LO_ANTES_POSIBLE"
                        ? "#FFFFFF"
                        : "var(--ct-3a3530, #3A3530)",
                    fontSize: "0.71rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  ⚡ Lo antes posible
                </button>
              )}

              <SelectorHorarioEntregaPedido
                negocio={negocio}
                fechaEntrega={form.fechaEntrega || fechaIsoOffsetDias(0)}
                configLogistica={configLogistica}
                esExequiales={form.clasificacionPedido === "EXEQUIALES"}
                modoHorario={(form.franjaHora || "A) 09:00 - 13:00") as ModoSelectorHorarioEntrega}
                rangoPersonalizado={form.horaExacta ?? ""}
                onCambiarModo={(m) => actualizarCampo("franjaHora", String(m))}
                onCambiarRango={(r) => actualizarCampo("horaExacta", r)}
                modoBotones
              />
            </div>
          </div>

          {form.clasificacionPedido === "EXEQUIALES" ? (
            <label style={{ ...estiloLabel, color: "var(--ct-3a3530, #3A3530)" }}>
              <span>Sala Exequiales</span>
              <SelectConBuscador
                value={form.salaServicio ?? ""}
                onChange={(e) => actualizarCampo("salaServicio", e.target.value)}
                style={estiloInput}
              >
                <option value="">Por confirmar</option>
                {OPCIONES_SALA_EXEQUIALES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectConBuscador>
            </label>
          ) : (
            <>
              {ubicacionesFrecuentesVisibles.length > 0 && (
                <label style={estiloLabel}>
                  <span>
                    {esCondolenciasForm
                      ? "Funeraria / Ubicación frecuente (Quito)"
                      : "Lugar frecuente (Quito)"}
                  </span>
                  <SelectConBuscador
                    value={
                      ubicacionesFrecuentesVisibles.find(
                        (u) =>
                          (u.urlMaps && form.ubicacionUrl && u.urlMaps === form.ubicacionUrl) ||
                          (form.direccionReferencia &&
                            form.direccionReferencia.toLowerCase().includes(u.nombre.toLowerCase()))
                      )?.id ?? ""
                    }
                    onChange={(e) => void handleSeleccionarUbicacionFrecuente(e.target.value)}
                    style={estiloInput}
                  >
                    <option value="">
                      {esCondolenciasForm
                        ? "Seleccionar funeraria frecuente…"
                        : "Seleccionar lugar frecuente…"}
                    </option>
                    {ubicacionesFrecuentesVisibles.map((u) => {
                      const etiquetaTarifa =
                        typeof u.tarifaEnvioUsd === "number" && Number.isFinite(u.tarifaEnvioUsd)
                          ? u.tarifaEnvioUsd === 0
                            ? " · Gratis"
                            : ` · $${u.tarifaEnvioUsd.toFixed(2)}`
                          : "";
                      return (
                        <option key={u.id} value={u.id}>
                          {u.nombre} ({u.sector}){etiquetaTarifa}
                        </option>
                      );
                    })}
                  </SelectConBuscador>
                </label>
              )}

              <label style={estiloLabel}>
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <PuntoEstadoDato completo={tieneSector} />
                    <span>Sector</span>
                  </span>
                  {tieneUbicacionMin && onInvocarRespuestaRapida && (
                    <button
                      type="button"
                      onClick={() => invocarAtajo("/ConfirmarDireccion")}
                      title="Presentar los datos de entrega (sector, calles y enlace) y pedir confirmación bajo demanda"
                      aria-label="Confirmar Dir."
                      style={estiloBtnPedirDato}
                    >
                      <Send size={10} />
                      <span>Confirmar Dir.</span>
                    </button>
                  )}
                </span>
                <input
                  type="text"
                  value={form.sector ?? ""}
                  onChange={(e) => actualizarCampo("sector", e.target.value)}
                  placeholder="Ej: Centro-Norte, Cumbayá, Sur…"
                  style={estiloInput}
                />
              </label>

              {sectoresReparto.length > 0 && (
                <label style={estiloLabel}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <span
                        aria-hidden
                        style={{
                          width: "9px",
                          height: "9px",
                          borderRadius: "50%",
                          background: sectorRepartoActual?.color ?? "var(--ct-cbd5e1, #CBD5E1)",
                          flexShrink: 0,
                        }}
                      />
                      <span>Sector de reparto</span>
                    </span>
                    <span style={{ fontSize: "10px", fontWeight: 600, color: "var(--ct-64748b, #64748B)" }}>
                      {form.sectorReparto
                        ? form.sectorRepartoManual
                          ? "Elegido a mano"
                          : "Asignado por la ubicación"
                        : sectorRepartoSugerido
                          ? `Sugerido: ${sectorRepartoSugerido.nombre}`
                          : "Sin ubicación clasificable"}
                    </span>
                  </span>
                  <select
                    value={form.sectorReparto ?? ""}
                    onChange={(e) => cambiarSectorRepartoManual(e.target.value)}
                    style={estiloInput}
                  >
                    <option value="">Sin sector</option>
                    {sectoresReparto
                      .filter((sct) => sct.activo || sct.nombre === form.sectorReparto)
                      .map((sct) => (
                        <option key={sct.id} value={sct.nombre}>
                          {sct.nombre}
                        </option>
                      ))}
                    {form.sectorReparto &&
                      !sectoresReparto.some((sct) => sct.nombre === form.sectorReparto) && (
                        <option value={form.sectorReparto}>{form.sectorReparto}</option>
                      )}
                  </select>
                </label>
              )}

              <label style={estiloLabel}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <PuntoEstadoDato completo={tieneDireccion} />
                  <span>
                    {esCondolenciasForm
                      ? "Lugar de Servicios Exequiales / Dirección"
                      : esEventosForm
                        ? "Lugar del Evento / Dirección"
                        : "Dirección / Referencia"}
                  </span>
                </span>
                {conBotonPedir(
                <textarea
                  rows={2}
                  value={form.direccionReferencia ?? ""}
                  onChange={(e) => actualizarCampo("direccionReferencia", e.target.value)}
                  placeholder={
                    esCondolenciasForm
                      ? "Funeraria, camposanto o dirección de los servicios exequiales…"
                      : esEventosForm
                        ? "Salón, iglesia, hotel o dirección del evento…"
                        : "Calle, edificio/casa o referencia…"
                  }
                  style={{ ...estiloInput, resize: "vertical" }}
                />,
                  !tieneDireccion,
                  () => abrirPreguntaDatoCliente("Ubicación"),
                  "Pedir la dirección o lugar de entrega",
                  true
                )}
              </label>

              <label style={estiloLabel}>
                <span>Notas de la entrega (para el repartidor)</span>
                <textarea
                  rows={2}
                  value={form.notasEntrega ?? ""}
                  onChange={(e) => actualizarCampo("notasEntrega", e.target.value)}
                  placeholder="Ej: Llamar antes de llegar, dejar en portería, es sorpresa (no decir quién envía)…"
                  style={{ ...estiloInput, resize: "vertical" }}
                />
              </label>

              {esCondolenciasForm && (
                <label style={estiloLabel}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <PuntoEstadoDato completo={tieneSala} />
                    <span>Número de Sala (Servicios Exequiales)</span>
                  </span>
                  <input
                    type="text"
                    value={form.salaServicio ?? ""}
                    onChange={(e) => actualizarCampo("salaServicio", e.target.value)}
                    placeholder="Ej: Sala 2 / Capilla / Por confirmar"
                    style={estiloInput}
                  />
                </label>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "4px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.69rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                    <PuntoEstadoDato completo={tieneUbicacionGps} />
                    <span>Enlace Ubicación GPS</span>
                  </span>
                  {!tieneUbicacionGps && onInvocarRespuestaRapida && (
                    <button
                      type="button"
                      onClick={() => invocarAtajo("/UbicacionEntrega")}
                      title="Pedir ubicación GPS con /UbicacionEntrega"
                      aria-label="Pedir GPS"
                      style={estiloBtnPedirDato}
                    >
                      <Send size={10} />
                      <span>Pedir GPS</span>
                    </button>
                  )}
                  {form.ubicacionUrl && /^https?:\/\//i.test(form.ubicacionUrl) && (
                    <a
                      href={form.ubicacionUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: "0.68rem",
                        color: "var(--ct-3a3530, #3A3530)",
                        textDecoration: "underline",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                      }}
                    >
                      Abrir mapa <ExternalLink size={10} />
                    </a>
                  )}
                </div>
                <div style={{ display: "flex", gap: "5px" }}>
                  <input
                    type="text"
                    value={form.ubicacionUrl ?? ""}
                    onChange={(e) => actualizarCampo("ubicacionUrl", e.target.value)}
                    placeholder="https://maps.app.goo.gl/..."
                    style={{ ...estiloInput, flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={cotizandoGps}
                    onClick={() => void handleCotizarGps()}
                    title="Calcular automáticamente Sector y Costo de Envío desde el link GPS"
                    aria-label="Cotizar GPS"
                    style={{
                      padding: "6px 9px",
                      borderRadius: "7px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                      color: "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      cursor: cotizandoGps ? "wait" : "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {cotizandoGps ? "…" : "Cotizar"}
                  </button>
                </div>
                {form.alertaRevisionHumanaKm && (
                  <div
                    style={{
                      marginTop: "4px",
                      padding: "6px 8px",
                      borderRadius: "7px",
                      background: "#FEF3C7",
                      border: "1px solid #F59E0B",
                      color: "#92400E",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "5px",
                    }}
                  >
                    <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: "1px" }} />
                    <span>
                      {form.alertaRevisionHumanaMotivo ||
                        `Entrega supera los ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km (${
                          form.distanciaVialKm != null ? `${form.distanciaVialKm.toFixed(1)} km` : ">10 km"
                        }) — requiere revisión humana.`}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* SECCIÓN 3: CLIENTE, QUIÉN RECIBE / PERSONA FALLECIDA Y DEDICATORIA */}
      {seccion === "tarjeta" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "6px",
              padding: "6px 8px",
              borderRadius: "8px",
              background: tarjetaCompleta ? "#F0FDF4" : "#FFF7ED",
              border: `1px solid ${tarjetaCompleta ? "#BBF7D0" : "#FED7AA"}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {esCondolenciasForm && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.66rem", fontWeight: 700, color: tieneSala ? "#166534" : "#9A3412" }}>
                  <PuntoEstadoDato completo={tieneSala} />
                  <span>Sala</span>
                </span>
              )}
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.66rem", fontWeight: 700, color: tieneQuienRecibe ? "#166534" : "#9A3412" }}>
                <PuntoEstadoDato completo={tieneQuienRecibe} />
                <span>
                  {esCondolenciasForm || esExequialesForm
                    ? "Fallecido"
                    : esEventosForm
                      ? "Contacto evento"
                      : "Receptor"}
                </span>
              </span>
              {!esExequialesForm && !esEventosForm && (
                <>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.66rem", fontWeight: 700, color: tieneDedicatoria ? "#166534" : "#9A3412" }}>
                    <PuntoEstadoDato completo={tieneDedicatoria} />
                    <span>{esCondolenciasForm ? "Pesar" : "Mensaje"}</span>
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.66rem", fontWeight: 700, color: tieneFirma ? "#166534" : "#9A3412" }}>
                    <PuntoEstadoDato completo={tieneFirma} />
                    <span>Firma</span>
                  </span>
                </>
              )}
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
              {!tarjetaCompleta && onInvocarRespuestaRapida && (
                <button
                  type="button"
                  onClick={() => invocarAtajo(!tieneQuienRecibe ? "/QuienRecibe" : "/DatosTarjeta")}
                  title="Solicitar datos pendientes de entrega y tarjeta"
                  aria-label={!tieneQuienRecibe ? "Pedir Receptor" : "Pedir Tarjeta"}
                  style={estiloBtnPedirDato}
                >
                  <Send size={10} />
                  <span>{!tieneQuienRecibe ? "Pedir Receptor" : "Pedir Tarjeta"}</span>
                </button>
              )}
              {!esExequialesForm && !esEventosForm && puedePedirDatos && (
                <>
                  {onEnviarLinkTarjeta && (
                    <button
                      type="button"
                      disabled={cargandoLinkTarjeta}
                      onClick={async () => {
                        setCargandoLinkTarjeta(true);
                        try {
                          await onEnviarLinkTarjeta(
                            esCondolenciasForm ? "CONDOLENCIAS" : "FLORISTERIA_OCASIONES",
                            form.codigoPedido || conversacion.comprasVinculadas?.[0]?.codigoOrden || null
                          );
                        } finally {
                          setCargandoLinkTarjeta(false);
                        }
                      }}
                      title={
                        esCondolenciasForm
                          ? "Cargar en el chat el enlace para llenar la tarjeta de condolencias"
                          : "Cargar en el chat el enlace para llenar la tarjeta de dedicatoria"
                      }
                      aria-label={esCondolenciasForm ? "Link Condolencias" : "Link Tarjeta"}
                      style={{
                        ...estiloBtnPedirDato,
                        border: "1px solid #B7D3C5",
                        background: "#ECFDF3",
                        color: "#1B5E42",
                        cursor: cargandoLinkTarjeta ? "wait" : "pointer",
                      }}
                    >
                      {cargandoLinkTarjeta ? (
                        <Loader2 size={10} style={{ animation: "spin 1s linear infinite" }} />
                      ) : (
                        <Link2 size={10} />
                      )}
                      <span>{esCondolenciasForm ? "Link Condolencias" : "Link Tarjeta"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={copiandoLinkTarjeta}
                    onClick={() => void handleCopiarLinkTarjetaPanel()}
                    title="Generar y copiar el enlace editable de la tarjeta al portapapeles"
                    aria-label="Copiar link tarjeta"
                    style={{
                      ...estiloBtnPedirDato,
                      border: "1px solid #D5CFC4",
                      background: linkTarjetaCopiado ? "#DCFCE7" : "#FFFFFF",
                      color: linkTarjetaCopiado ? "#166534" : "#221E1B",
                      cursor: copiandoLinkTarjeta ? "wait" : "pointer",
                    }}
                  >
                    {copiandoLinkTarjeta ? (
                      <Loader2 size={10} style={{ animation: "spin 1s linear infinite" }} />
                    ) : linkTarjetaCopiado ? (
                      <Check size={10} />
                    ) : (
                      <Copy size={10} />
                    )}
                    <span>{linkTarjetaCopiado ? "Copiado" : "Copiar link"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={copiandoLinkTarjeta}
                    onClick={() => void handleAbrirLinkTarjetaPanel()}
                    title="Abrir el editor web de la tarjeta en una nueva pestaña"
                    aria-label="Editar tarjeta web"
                    style={{
                      ...estiloBtnPedirDato,
                      border: "1px solid #D5CFC4",
                      background: "#FFFFFF",
                      color: "#221E1B",
                      cursor: copiandoLinkTarjeta ? "wait" : "pointer",
                    }}
                  >
                    <ExternalLink size={10} />
                    <span>Editar web</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <label style={estiloLabel}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <PuntoEstadoDato completo={Boolean(form.nombreCliente?.trim())} />
              <span>
                {form.clasificacionPedido === "EXEQUIALES"
                  ? "Solicita / Coordinador"
                  : "Nombre del Cliente (compra)"}
              </span>
            </span>
            <input
              type="text"
              value={form.nombreCliente ?? ""}
              onChange={(e) => actualizarCampo("nombreCliente", e.target.value)}
              placeholder={
                form.clasificacionPedido === "EXEQUIALES"
                  ? "Ej: Cristina / Cristian Montaluisa"
                  : "Nombre de quien realiza el pedido"
              }
              style={estiloInput}
            />
          </label>

          {esCondolenciasForm && (
            <label style={estiloLabel}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <PuntoEstadoDato completo={tieneSala} />
                <span>Número de Sala (Velación)</span>
              </span>
              {conBotonPedir(
                <input
                  type="text"
                  value={form.salaServicio ?? ""}
                  onChange={(e) => actualizarCampo("salaServicio", e.target.value)}
                  placeholder="Ej: Sala 2 / Capilla / Por confirmar"
                  style={estiloInput}
                />,
                !tieneSala,
                () => abrirPreguntaDatoCliente("Sala"),
                "Preguntarle al cliente la sala de velación"
              )}
            </label>
          )}

          <label
            style={
              form.clasificacionPedido === "EXEQUIALES"
                ? { ...estiloLabel, color: "#3A3530" }
                : estiloLabel
            }
          >
            <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <PuntoEstadoDato completo={tieneQuienRecibe} />
                <span>
                  {form.clasificacionPedido === "EXEQUIALES"
                    ? "Persona Fallecida (Destinatario) *"
                    : esCondolenciasForm
                      ? "Nombre de la Persona Fallecida"
                      : esEventosForm
                        ? "Contacto para Coordinar Decoración (Nombre y Celular)"
                        : "Quién Recibe el Presente (Nombre y Celular)"}
                </span>
              </span>
            </span>
            {conBotonPedir(
            <input
              type="text"
              value={form.quienRecibe ?? ""}
              onChange={(e) => actualizarCampo("quienRecibe", e.target.value)}
              placeholder={
                form.clasificacionPedido === "EXEQUIALES" || esCondolenciasForm
                  ? "Nombre completo de la persona fallecida"
                  : esEventosForm
                    ? "Ej: Ana López · 099... (coordinadora del evento)"
                    : "Ej: María Pérez · 099..."
              }
              style={
                form.clasificacionPedido === "EXEQUIALES"
                  ? { ...estiloInput, border: "1.5px solid #4A453F" }
                  : estiloInput
              }
            />,
              !tieneQuienRecibe && Boolean(onInvocarRespuestaRapida),
              () => pedirDatoPorAtajo("/QuienRecibe"),
              esEventosForm
                ? "Pedir el contacto para coordinar"
                : esCondolenciasForm
                  ? "Pedir el nombre de la persona fallecida"
                  : "Pedir quién recibe"
            )}
          </label>

          {!esExequialesForm && !esEventosForm && (
            <>
              <label style={estiloLabel}>
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "4px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <PuntoEstadoDato completo={tieneDedicatoria} />
                    <span>
                      {esCondolenciasForm
                        ? "Mensaje de Pesar (Tarjeta de Condolencias)"
                        : "Mensaje de Dedicatoria (Tarjeta)"}
                    </span>
                  </span>
                </span>
                {conBotonPedir(
                <textarea
                  rows={3}
                  value={form.dedicatoriaTarjeta ?? ""}
                  onChange={(e) => actualizarCampo("dedicatoriaTarjeta", e.target.value)}
                  placeholder={
                    esCondolenciasForm
                      ? "Mensaje de pesar exacto para la tarjeta de condolencias…"
                      : "Texto exacto para imprimir en la tarjeta…"
                  }
                  style={{ ...estiloInput, resize: "vertical" }}
                />,
                  !tieneDedicatoria && Boolean(onInvocarRespuestaRapida),
                  () => pedirDatoPorAtajo("/DatosTarjeta"),
                  esCondolenciasForm ? "Pedir el mensaje de pesar" : "Pedir el mensaje de la tarjeta",
                  true
                )}
              </label>

              <label style={estiloLabel}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <PuntoEstadoDato completo={tieneFirma} />
                  <span>{esCondolenciasForm ? "Firma / Familia" : "Quién Firma la Tarjeta"}</span>
                </span>
                {conBotonPedir(
                  <input
                    type="text"
                    value={form.firmaTarjeta ?? ""}
                    onChange={(e) => actualizarCampo("firmaTarjeta", e.target.value)}
                    placeholder={
                      esCondolenciasForm
                        ? "Ej: Familia Pérez / Amigos de la oficina"
                        : "Ej: Con amor, Carlos / Anónimo"
                    }
                    style={estiloInput}
                  />,
                  !tieneFirma && Boolean(onInvocarRespuestaRapida),
                  () => pedirDatoPorAtajo("/DatosTarjeta"),
                  "Pedir quién firma la tarjeta"
                )}
              </label>
            </>
          )}
        </div>
      )}

      {errorLocal && (
        <div
          style={{
            padding: "6px 8px",
            borderRadius: "7px",
            background: "var(--cf-faf2f2, #FAF2F2)",
            border: "1px solid var(--cb-e5caca, #E5CACA)",
            color: "var(--ct-8a2e2e, #8A2E2E)",
            fontSize: "0.72rem",
          }}
        >
          {errorLocal}
        </div>
      )}

      {avisoCliente &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-aviso-cliente"
            onKeyDown={(e) => {
              if (e.key === "Escape" && !avisoCliente.enviando) setAvisoCliente(null);
            }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10000,
              background: "rgba(15, 23, 42, 0.55)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <style>{`@keyframes entradaAvisoCliente{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}@keyframes latidoAvisoCliente{0%,100%{box-shadow:0 0 0 0 rgba(29,78,216,.45)}50%{box-shadow:0 0 0 10px rgba(29,78,216,0)}}`}</style>
            <div
              style={{
                width: "min(520px, 100%)",
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#FFFFFF",
                borderRadius: "16px",
                border: "3px solid #1D4ED8",
                boxShadow: "0 24px 60px rgba(15, 23, 42, 0.35)",
                padding: "20px 20px 16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                animation: "entradaAvisoCliente 220ms ease-out, latidoAvisoCliente 1.6s ease-in-out 220ms 3",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span
                  aria-hidden="true"
                  style={{
                    fontSize: "1.9rem",
                    width: "52px",
                    height: "52px",
                    borderRadius: "999px",
                    background: "#DBEAFE",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  📣
                </span>
                <div>
                  <strong
                    id="titulo-aviso-cliente"
                    style={{ display: "block", fontSize: "1.08rem", color: "#1E3A8A", lineHeight: 1.3 }}
                  >
                    {avisoCliente.tipo === "PREGUNTA" ? "¿Le preguntamos al cliente?" : "¿Le avisamos al cliente?"}
                  </strong>
                  <span style={{ fontSize: "0.84rem", color: "#475569" }}>
                    {avisoCliente.tipo === "PREGUNTA" ? (
                      <>
                        Este mensaje le pide a <strong>{conversacion.remitenteNombre || "el cliente"}</strong> el dato
                        que falta. Puedes editarlo antes de enviarlo; Carolina sigue activa si lo estaba.
                      </>
                    ) : (
                      <>
                        Cambiaste datos del pedido de <strong>{conversacion.remitenteNombre || "este cliente"}</strong> que
                        el cliente debe conocer. Revisa el mensaje antes de enviarlo.
                      </>
                    )}
                  </span>
                </div>
              </div>
              <textarea
                value={avisoCliente.texto}
                autoFocus
                onChange={(e) =>
                  setAvisoCliente((prev) => (prev ? { ...prev, texto: e.target.value } : prev))
                }
                rows={5}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  fontSize: "0.95rem",
                  lineHeight: 1.45,
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1.5px solid #93C5FD",
                  background: "#F8FAFF",
                  resize: "vertical",
                }}
              />
              {(() => {
                const esPregunta = avisoCliente.tipo === "PREGUNTA";
                const iaPausada = conversacion.estadoAtencion !== "BOT_ACTIVO";
                const deshabilitado = avisoCliente.enviando || !avisoCliente.texto.trim();
                const estiloSecundario: React.CSSProperties = {
                  padding: "10px 16px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  color: "#334155",
                  fontSize: "0.9rem",
                  fontWeight: 600,
                  cursor: "pointer",
                };
                const estiloPrincipal = (fondo: string): React.CSSProperties => ({
                  padding: "10px 18px",
                  borderRadius: "10px",
                  border: "none",
                  background: fondo,
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "0.92rem",
                  cursor: avisoCliente.enviando ? "wait" : deshabilitado ? "not-allowed" : "pointer",
                  opacity: deshabilitado && !avisoCliente.enviando ? 0.6 : 1,
                });
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                        justifyContent: "flex-end",
                        alignItems: "center",
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setOpcionesAvisoAbiertas((prev) => !prev)}
                        disabled={avisoCliente.enviando}
                        aria-expanded={opcionesAvisoAbiertas}
                        title="Mostrar opciones para enviar mensaje al cliente"
                        aria-label="Más opciones de envío"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "10px 14px",
                          borderRadius: "10px",
                          border: opcionesAvisoAbiertas
                            ? "1px solid #1E3A8A"
                            : "1px solid #CBD5E1",
                          background: opcionesAvisoAbiertas ? "#EFF6FF" : "#F8FAFC",
                          color: opcionesAvisoAbiertas ? "#1E3A8A" : "#334155",
                          fontSize: "0.88rem",
                          fontWeight: 700,
                          cursor: avisoCliente.enviando ? "wait" : "pointer",
                        }}
                      >
                        <Plus
                          size={15}
                          style={{
                            transform: opcionesAvisoAbiertas ? "rotate(45deg)" : "none",
                            transition: "transform 150ms ease",
                          }}
                        />
                        <span>Opciones</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAvisoCliente(null)}
                        disabled={avisoCliente.enviando}
                        title={esPregunta ? "Cerrar sin enviar" : "Cerrar sin avisar al cliente"}
                        aria-label={esPregunta ? "Cancelar" : "No avisar"}
                        style={{
                          ...estiloSecundario,
                          background: "#1F1C19",
                          color: "#FFFFFF",
                          border: "none",
                          fontWeight: 700,
                        }}
                      >
                        {esPregunta ? "Cancelar" : "No avisar"}
                      </button>
                    </div>

                    {opcionesAvisoAbiertas && (
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          justifyContent: "flex-end",
                          flexWrap: "wrap",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          background: "#F8FAFC",
                          border: "1px solid #E2E8F0",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => void handleEnviarAvisoCliente()}
                          disabled={deshabilitado}
                          title={
                            iaPausada
                              ? "Envía el mensaje; la IA sigue pausada"
                              : "Envía el mensaje; Carolina (IA) sigue activa"
                          }
                          aria-label="Enviar al cliente"
                          style={estiloPrincipal("#1D4ED8")}
                        >
                          {avisoCliente.enviando
                            ? "Enviando…"
                            : esPregunta
                              ? "📤 Enviar pregunta"
                              : "📤 Enviar al cliente"}
                        </button>
                        {iaPausada && (
                          <button
                            type="button"
                            onClick={() => void handleEnviarAvisoCliente({ reiniciarIa: true })}
                            disabled={deshabilitado}
                            title="Envía el mensaje y vuelve a activar a Carolina (IA) en este chat"
                            aria-label="Enviar y reiniciar IA"
                            style={estiloPrincipal("#15803D")}
                          >
                            ▶ Enviar y reiniciar IA
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

      {/* Aviso: ya hay pedidos parecidos (misma fecha + hora, ubicación o tarjeta) */}
      {avisoSimilares && avisoSimilares.length > 0 ? (
        <div
          role="alert"
          style={{
            border: "1px solid #F59E0B",
            background: "#FFFBEB",
            borderRadius: "9px",
            padding: "8px 10px",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            fontSize: "0.74rem",
            color: "#78350F",
          }}
        >
          <strong style={{ fontSize: "0.76rem" }}>⚠️ Ya hay un pedido parecido</strong>
          <ul style={{ margin: 0, paddingLeft: "16px", display: "flex", flexDirection: "column", gap: "2px" }}>
            {avisoSimilares.map((sim) => (
              <li key={sim.codigo}>{sim.resumen}</li>
            ))}
          </ul>
          <span>Puede pasar, pero es raro. ¿Es otro pedido distinto?</span>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={enviandoTaller}
              onClick={() => void handleEnviarATaller({ confirmadoSimilares: true })}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px solid #B45309",
                background: "#FFFFFF",
                color: "#9A3412",
                fontWeight: 700,
                fontSize: "0.72rem",
                cursor: "pointer",
              }}
            >
              Sí, es otro pedido
            </button>
            {(() => {
              const mismoCliente = avisoSimilares.find(
                (sim) => sim.ordenId && sim.coincidencias.includes("cliente")
              );
              return mismoCliente ? (
                <button
                  type="button"
                  disabled={enviandoTaller}
                  onClick={() =>
                    void handleEnviarATaller({
                      confirmadoSimilares: true,
                      actualizarOrdenId: mismoCliente.ordenId,
                    })
                  }
                  title="No crear otro: guardar estos datos en el pedido existente y enviarlo a Taller"
                  style={{
                    padding: "5px 10px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#2F4737",
                    color: "#FFFFFF",
                    fontWeight: 700,
                    fontSize: "0.72rem",
                    cursor: "pointer",
                  }}
                >
                  Es el mismo: actualizar {mismoCliente.codigo}
                </button>
              ) : null;
            })()}
            <button
              type="button"
              onClick={() => setAvisoSimilares(null)}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d6d0c6, #D6D0C6)",
                background: "transparent",
                color: "var(--ct-57524c, #57524C)",
                fontWeight: 600,
                fontSize: "0.72rem",
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}

      {/* Estado de autoguardado + Enviar directo a Taller */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "2px" }}>
        <div
          aria-live="polite"
          style={{
            flex: 1,
            minHeight: "40px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            padding: "8px 10px",
            borderRadius: "9px",
            border: guardando
              ? "1px solid #7DD3FC"
              : "1px solid var(--cb-e6e2da, #E6E2DA)",
            background: guardando
              ? "#F0F9FF"
              : "var(--cf-f8f7f4, #F8F7F4)",
            color: guardando
              ? "#0369A1"
              : "var(--ct-57524c, #57524C)",
            fontSize: "0.74rem",
            fontWeight: 600,
          }}
        >
          {guardando ? (
            <>
              <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              <span>Actualizando…</span>
            </>
          ) : guardadoReciente ? (
            <>
              <Check size={14} color="#16A34A" />
              <span>Guardado</span>
            </>
          ) : (
            <span>Autoguardado activo</span>
          )}
        </div>

        {estadoEnviadoATaller ? (
          <button
            type="button"
            disabled
            title={`Pedido ${form.codigoPedido} ya enviado al Taller (${estadoEnviadoATaller.etiqueta}). Los cambios se guardan automáticamente.`}
            aria-label={`Estado del pedido: ${estadoEnviadoATaller.etiqueta}`}
            style={{
              flex: 1.2,
              minHeight: "40px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "8px 10px",
              borderRadius: "9px",
              border: `1.5px solid ${estadoEnviadoATaller.colorBorde}`,
              background: estadoEnviadoATaller.colorFondo,
              color: estadoEnviadoATaller.colorTexto,
              fontSize: "0.76rem",
              fontWeight: 800,
              cursor: "default",
            }}
          >
            <Check size={14} />
            <span>{estadoEnviadoATaller.etiqueta}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={enviandoTaller || !listoParaEnviarATaller}
            onClick={() => void handleEnviarATaller()}
            title={
              !listoParaEnviarATaller
                ? `Completa Pedido y Entrega antes de enviar a Taller (falta: ${faltantesParaTaller.join(", ")})`
                : "Generar Orden de Trabajo con estos campos y enviarla directo a Taller"
            }
            aria-label="Enviar a Taller"
            style={{
              flex: 1.2,
              minHeight: "40px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "5px",
              padding: "8px 10px",
              borderRadius: "9px",
              border: !listoParaEnviarATaller ? "1px solid var(--cb-d5cfc4, #D5CFC4)" : "none",
              background: !listoParaEnviarATaller ? "var(--cf-efebe4, #EFEBE4)" : "#2F4737",
              color: !listoParaEnviarATaller ? "var(--ct-847d74, #847D74)" : "#FFFFFF",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: enviandoTaller
                ? "wait"
                : !listoParaEnviarATaller
                  ? "not-allowed"
                  : "pointer",
              opacity: !listoParaEnviarATaller ? 0.8 : 1,
            }}
          >
            {enviandoTaller ? <Loader2 size={14} /> : <Hammer size={14} />}
            <span>A Taller</span>
          </button>
        )}
      </div>

      {/* Historial de pedidos entregados abajo (ver detalle o usar como base en un nuevo pedido) */}
      <PedidosClienteChat
        negocio={negocio}
        conversacionId={conversacion.id}
        modo="historial"
        codigoPedidoActual={form.codigoPedido || null}
        codigoPedidoReciente={form.pedidoAnteriorCodigo || null}
        recargarClave={recargaPedidos + recargaPedidosExternoClave}
        cambiandoPedido={cambiandoPedido}
        onClonarEnNuevoPedido={(codigo) => void handleClonarPedidoEnNuevo(codigo)}
        onNotificar={onNotificar}
      />
    </div>
  );
}
