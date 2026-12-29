"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { DataGrid, SelectConBuscador, type ColumnaDataGrid } from "@eco/datagrid";
import { BarraVistasPanel, useVistaPanelQuery } from "@eco/primitivas";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  BellRing,
  Calendar,
  Camera,
  CheckCircle2,
  Columns3,
  Eye,
  EyeOff,
  Hammer,
  Loader2,
  MapPinCheck,
  MessageSquare,
  Printer,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Tv,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import {
  actualizarEstadoOrdenTallerAction,
  obtenerConsolaTallerYDespachoAction,
  reordenarPrioridadTallerAction,
  type DatosConsolaTallerYDespacho,
} from "../acciones-operaciones-taller";
import {
  ETAPAS_KANBAN_TALLER,
  compararPedidosPorHorarioEntrega,
  esEntregaConfirmadaOrden,
  esEstadoVisibleEnTaller,
  esPedidoDeElaboracionEnFecha,
  formatearFechaEntregaHumana,
  formatearFechaHoraCabeceraPedido,
  formatearHorarioEntregaOrden,
  inferirClasificacionPedido,
  normalizarEtapaKanbanTaller,
  obtenerFechaHoyEcuadorYmd,
  sumarDiasYmd,
  type ClasificacionOperativaPedido,
  type EstadoOrdenTaller,
  type OrdenTrabajoTaller,
} from "../operaciones-taller";
import {
  BarraFiltroClasificacionPedido,
  InsigniaClasificacionPedido,
} from "./InsigniaClasificacionPedido";
import { CalendarioPedidosTaller } from "./CalendarioPedidosTaller";
import type { PedidoTiendaRegistrado } from "../acciones-logistica";
import { ControlRemotoTvTaller } from "./ControlRemotoTvTaller";
import { KanbanTallerFloral } from "./KanbanTallerFloral";
import { ModalDetallePedidoCompleto } from "./ModalDetallePedidoCompleto";
import { ModalImprimirTarjetaTaller } from "./ModalImprimirTarjetaTaller";
import { ModalFotosTallerPedido } from "./ModalFotosTallerPedido";

function ordenTallerAPedidoResumen(
  o: OrdenTrabajoTaller,
  negocio: string
): PedidoTiendaRegistrado {
  const clasif = o.clasificacionPedido;
  const esExeq = clasif === "EXEQUIALES";
  const items =
    o.items && o.items.length > 0
      ? o.items.map((it) => ({
          descripcion: it.descripcion,
          varianteNombre: "",
          cantidad: it.cantidad || 1,
          precioUnitario: Number(it.precioUnitario ?? 0),
          totalLinea: Number(it.precioUnitario ?? 0) * (it.cantidad || 1),
          imagen: it.fotoReferenciaUrl || it.imagenUrl || undefined,
        }))
      : [
          {
            descripcion: o.productoResumen || "Arreglo floral",
            varianteNombre: "",
            cantidad: 1,
            precioUnitario: 0,
            totalLinea: 0,
            imagen: o.fotoReferenciaUrl || undefined,
          },
        ];

  return {
    id: o.proformaId || o.id,
    secuencial: 0,
    codigoOrden: o.codigo,
    tipoOrigen: o.origenTipo,
    clasificacionPedido: clasif,
    exequiales: esExeq
      ? {
          salaServicio: o.salaServicio ?? null,
          quienSolicita: o.clienteSolicita || null,
          nombreFallecido: o.destinatarioFallecido || null,
          horaServicio: o.horaEspecifica ?? null,
        }
      : undefined,
    evidenciaEntrega: o.evidenciaFotoUrl
      ? {
          confirmada: true,
          entregaId: o.entregaId ?? null,
          fotoUrl: o.evidenciaFotoUrl,
          mapaUrl: o.evidenciaMapaUrl ?? null,
          capturadoEn: o.entregadoEn ?? null,
          entregadorNombre: o.entregadoPorNombre ?? null,
          direccionGps: o.evidenciaDireccionGps ?? null,
          salaServicio: o.salaServicio ?? null,
        }
      : null,
    negocio,
    estado: o.estadoTaller,
    estadoPago: o.estadoPago ?? null,
    metodoPago: o.metodoPago || "",
    compradorNombre: o.clienteSolicita || "",
    compradorIdentificacion: "",
    compradorCorreo: "",
    compradorTelefono: o.clienteTelefono || "",
    subtotal: Number(o.totalUsd ?? 0),
    iva: 0,
    costoEnvio: 0,
    recargoHorarioExacto: 0,
    total: Number(o.totalUsd ?? 0),
    creadoEn: o.enviadoTallerEn || o.fechaPedido || new Date().toISOString(),
    logistica: {
      modalidadEntrega: o.retiroEnLocal ? "RETIRO_LOCAL" : "DOMICILIO",
      retiroEnLocal: Boolean(o.retiroEnLocal),
      destinatarioNombre: o.destinatarioFallecido || o.clienteSolicita || "",
      destinatarioTelefono: "",
      direccion: o.ubicacionEntrega || "",
      referencia: o.observaciones || "",
      fechaEntrega: o.fechaEntrega,
      franjaHoraria: o.franjaHoraria || "",
      horaExacta: o.horaEspecifica || undefined,
      enlaceMapa: o.enlaceMapa || undefined,
      sectorReparto: o.sectorReparto || undefined,
      formulaCalculoInterno: "",
    },
    items,
    conversacionId: o.conversacionId ?? null,
    fotoReferenciaUrl: o.fotoReferenciaUrl ?? null,
    mostrarValorEnTaller: Boolean(o.mostrarValorEnTaller),
    prioridadOrden: o.prioridadOrden ?? null,
    ordenTallerId: o.id,
    entregaId: o.entregaId ?? null,
    salaServicio: o.salaServicio ?? null,
    tarjeta: o.tarjetaToken
      ? {
          token: o.tarjetaToken,
          tokenEdicion: o.tarjetaTokenEdicion,
          confidencial: Boolean(o.tarjetaConfidencial),
          diseno: o.tarjetaDiseno,
          tipo: o.tarjetaTipo || "DIPTICO",
          mensaje: o.dedicatoria || "",
          para: o.destinatarioFallecido || "",
          de: o.clienteSolicita || "",
          musicaUrl: o.tarjetaMusicaUrl ?? null,
          musicaTitulo: o.tarjetaMusicaTitulo ?? null,
          lyrics: o.tarjetaLyrics ?? [],
          metadata: o.tarjetaMetadata,
        }
      : undefined,
  };
}

export type VistaTallerFloral = "produccion" | "kanban" | "calendario";
const VISTAS_TALLER_FLORAL: readonly VistaTallerFloral[] = ["produccion", "kanban", "calendario"];

export interface PropsConsolaTallerFloral {
  negocio: string;
  datosIniciales?: DatosConsolaTallerYDespacho | null;
  modoSoloTaller?: boolean;
  vistaInicial?: string;
  /**
   * Diseño compacto (Tinkay, 2026-12): una sola fila de pestañas y acciones
   * secundarias en lugar de las barras de horizonte, botones y vistas apiladas.
   * Por defecto false: las demás apps conservan el diseño anterior.
   */
  disenoCompacto?: boolean;
}

const estiloBotonSecundarioCompacto: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "38px",
  padding: "0 12px",
  borderRadius: "9px",
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  background: "var(--cf-ffffff, #FFFFFF)",
  color: "var(--ct-1f1c19, #1F1C19)",
  fontFamily: "inherit",
  fontSize: "0.82rem",
  fontWeight: 500,
  textDecoration: "none",
  cursor: "pointer",
  boxSizing: "border-box",
};

type FiltroHorizonteTaller = "activos_hoy_y_futuros" | "hoy" | "futuros" | "todos";

function reproducirCampanaTaller(urgente = false) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notas = urgente ? [587.33, 783.99, 1046.5] : [523.25, 659.25];
    notas.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const inicio = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, inicio);
      gain.gain.exponentialRampToValueAtTime(0.22, inicio + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + 0.38);
    });
  } catch {
    // Ignorar si el navegador bloquea autoplay antes de interacción
  }
}

export function ConsolaTallerFloral({
  negocio,
  datosIniciales = null,
  modoSoloTaller = false,
  vistaInicial,
  disenoCompacto = false,
}: PropsConsolaTallerFloral) {
  const negNorm = negocio.trim().toLowerCase();
  const cacheKey = `eco_consola_taller_floral_${negNorm}`;
  const hoyYmd = useMemo(() => obtenerFechaHoyEcuadorYmd(), []);
  const [vistaActiva, setVistaActiva] = useVistaPanelQuery<VistaTallerFloral>(
    VISTAS_TALLER_FLORAL,
    "kanban",
    vistaInicial
  );

  const [datos, setDatos] = useState<DatosConsolaTallerYDespacho>(
    datosIniciales ?? {
      usuarioActualNombre: "Taller",
      ordenes: [],
      productosCatalogo: [],
    }
  );
  const esSoloTaller = modoSoloTaller || datos.rolOperativo === "TALLER";
  const [filtro, setFiltro] = useState<FiltroHorizonteTaller>("activos_hoy_y_futuros");
  const [filtroClasificacion, setFiltroClasificacion] = useState<
    ClasificacionOperativaPedido | "TODOS"
  >("TODOS");
  // Por requerimiento explícito: los históricos están OCULTOS por defecto en la cola DataGrid
  const [mostrarHistoricos, setMostrarHistoricos] = useState<boolean>(false);
  const [cargando, setCargando] = useState<boolean>(false);
  const [idProcesando, setIdProcesando] = useState<string | null>(null);
  const [reordenandoHoy, setReordenandoHoy] = useState<boolean>(false);
  const [pedidoEnfocado, setPedidoEnfocado] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ordenParaImprimir, setOrdenParaImprimir] = useState<OrdenTrabajoTaller | null>(null);
  // Fotos del arreglo y la tarjeta (al tocar «Listo en Taller» o el botón «Fotos»).
  const [fotosOrden, setFotosOrden] = useState<{ orden: OrdenTrabajoTaller; marcarListo: boolean } | null>(null);
  const [ordenDetalleId, setOrdenDetalleId] = useState<string | null>(null);
  const [mostrarControlTv, setMostrarControlTv] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const aplicarDesdeUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const cod = (params.get("pedido") || params.get("codigo") || "").trim();
        if (cod) {
          setPedidoEnfocado(cod);
          setMostrarHistoricos(true);
          setFiltro("todos");
        }
      } catch {
        // Ignorar
      }
    };
    aplicarDesdeUrl();
    window.addEventListener("eco:abrir-ruta-push", aplicarDesdeUrl);
    return () => window.removeEventListener("eco:abrir-ruta-push", aplicarDesdeUrl);
  }, []);
  const [alertaNuevoPedido, setAlertaNuevoPedido] = useState<{
    titulo: string;
    detalle: string;
    esExequiales?: boolean;
  } | null>(null);
  const [permisoNotifNav, setPermisoNotifNav] = useState<string>("default");

  const idsConocidosRef = useRef<Set<string>>(new Set());
  const inicializadoIdsRef = useRef<boolean>(false);

  const dispararAlertaVisualYSonora = useCallback(
    (titulo: string, detalle: string, esExequiales = false) => {
      setAlertaNuevoPedido({ titulo, detalle, esExequiales });
      reproducirCampanaTaller(esExequiales);
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(titulo, {
            body: detalle,
            icon: "/icons/icon-192.png",
          });
        } catch {
          // Ignorar
        }
      }
    },
    []
  );

  const recargarTaller = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCargando(true);
      setErrorMsg(null);
      const res = await obtenerConsolaTallerYDespachoAction(negNorm);
      if (!silencioso) setCargando(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      const enTallerNuevas = res.datos.ordenes.filter((o) =>
        ["ENVIADO_TALLER", "EN_PREPARACION", "LISTO_ENTREGA"].includes(o.estadoTaller)
      );

      if (!inicializadoIdsRef.current) {
        enTallerNuevas.forEach((o) => idsConocidosRef.current.add(o.id));
        inicializadoIdsRef.current = true;
      } else {
        const recienLlegadas = enTallerNuevas.filter((o) => !idsConocidosRef.current.has(o.id));
        enTallerNuevas.forEach((o) => idsConocidosRef.current.add(o.id));
        if (recienLlegadas.length > 0) {
          const primera = recienLlegadas[0]!;
          const esExeq = primera.origenTipo === "EXEQUIALES_LLAMADA";
          dispararAlertaVisualYSonora(
            esExeq
              ? `🕊️ Nuevo Pedido Exequiales (${primera.codigo})`
              : `🌸 ${recienLlegadas.length} nuevo(s) pedido(s) en Taller`,
            `${primera.productoResumen} · Entrega: ${primera.fechaEntrega}${
              primera.salaServicio ? ` · ${primera.salaServicio}` : ""
            }`,
            esExeq
          );
        }
      }

      setDatos(res.datos);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res.datos));
      } catch {
        // Ignorar cuota
      }
    },
    [negNorm, cacheKey, dispararAlertaVisualYSonora]
  );

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermisoNotifNav(Notification.permission);
    }

    if (!datosIniciales) {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as DatosConsolaTallerYDespacho;
          if (parsed && Array.isArray(parsed.ordenes)) {
            setDatos(parsed);
          }
        }
      } catch {
        // Ignorar
      }
      void recargarTaller(false);
    } else {
      datosIniciales.ordenes
        .filter((o) =>
          ["ENVIADO_TALLER", "EN_PREPARACION", "LISTO_ENTREGA"].includes(o.estadoTaller)
        )
        .forEach((o) => idsConocidosRef.current.add(o.id));
      inicializadoIdsRef.current = true;
      try {
        localStorage.setItem(cacheKey, JSON.stringify(datosIniciales));
      } catch {
        // Ignorar
      }
    }

    // Suscripción en vivo (Broadcast + Postgres Changes) + respaldo adaptativo (2 min conectado / 30 s desconectado)
    let realtimeActivo = false;
    let ultimoRespaldoMs = Date.now();
    const supabase = crearClienteNavegador();
    const canal = supabase
      .channel(`eco-taller-${negNorm}`)
      .on("broadcast", { event: "nuevo_pedido_taller" }, (payload) => {
        const p = (payload?.payload ?? {}) as {
          codigo?: string;
          resumen?: string;
          esExequiales?: boolean;
        };
        dispararAlertaVisualYSonora(
          p.esExequiales
            ? `🕊️ URGENTE Exequiales en Taller (${p.codigo || "OT"})`
            : `🌸 Nuevo Pedido Recibido (${p.codigo || "Pedido"})`,
          p.resumen || "Se envió un nuevo pedido para elaboración.",
          Boolean(p.esExequiales)
        );
        ultimoRespaldoMs = Date.now();
        void recargarTaller(true);
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "comun_comercio",
          table: "com_orden_taller",
        },
        () => {
          ultimoRespaldoMs = Date.now();
          void recargarTaller(true);
        }
      )
      .subscribe((status: string) => {
        realtimeActivo = status === "SUBSCRIBED";
      });

    const intervalo = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const intervaloObjetivoMs = realtimeActivo ? 120000 : 30000;
      if (Date.now() - ultimoRespaldoMs >= intervaloObjetivoMs) {
        ultimoRespaldoMs = Date.now();
        void recargarTaller(true);
      }
    }, 30000);

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible" && Date.now() - ultimoRespaldoMs >= 15000) {
        ultimoRespaldoMs = Date.now();
        void recargarTaller(true);
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", alCambiarVisibilidad);
    }

    return () => {
      clearInterval(intervalo);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      }
      void supabase.removeChannel(canal);
    };
  }, [datosIniciales, cacheKey, negNorm, recargarTaller, dispararAlertaVisualYSonora]);

  const solicitarNotificacionesNavegador = async () => {
    reproducirCampanaTaller(false);
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const perm = await Notification.requestPermission();
        setPermisoNotifNav(perm);
      } catch {
        // Ignorar
      }
    }
  };

  const ordenEsVisibleEnTaller = useCallback(
    (o: OrdenTrabajoTaller, estadosCfg = datos.estadosConfig): boolean => {
      if (o.estadoTaller === "ANULADO") return false;
      const estadoPagoNorm = String(o.estadoPago || "").trim().toUpperCase();
      if (estadoPagoNorm && !esEstadoVisibleEnTaller(estadoPagoNorm, estadosCfg)) {
        return false;
      }
      if (o.estadoTaller !== "PENDIENTE_ENVIO") return true;
      // Si el estado del pedido está explícitamente habilitado para Taller (ej. Nuevo - Confirmado), mostrarlo en Taller
      if (
        estadoPagoNorm &&
        estadoPagoNorm !== "VALIDADO" &&
        estadoPagoNorm !== "CONVENIO_IESS" &&
        esEstadoVisibleEnTaller(estadoPagoNorm, estadosCfg)
      ) {
        return true;
      }
      return false;
    },
    [datos.estadosConfig]
  );

  // Taller recibe los pedidos cuyo estado tiene "Visible en Taller" habilitado
  // y opcionalmente los históricos (ENTREGADO / fechas pasadas completadas) cuando activa el botón.
  const todasOrdenesTaller = useMemo(
    () => datos.ordenes.filter((o) => ordenEsVisibleEnTaller(o, datos.estadosConfig)),
    [datos.ordenes, datos.estadosConfig, ordenEsVisibleEnTaller]
  );

  const esOrdenHistorica = useCallback(
    (o: OrdenTrabajoTaller) => {
      if (
        o.estadoTaller === "ENTREGADO" ||
        o.estadoTaller === "CONFIRMADO" ||
        o.estadoTaller === "CERRADO"
      ) {
        return true;
      }
      const f = (o.fechaEntrega || "").slice(0, 10);
      return Boolean(f && f < hoyYmd && o.estadoTaller === "LISTO_ENTREGA");
    },
    [hoyYmd]
  );

  // Pedidos para el tablero Kanban: incluye todas las etapas cronológicas 1..6 (incluso Confirmado y Cerrado)
  const ordenesKanbanBase = useMemo(() => {
    const etapasOperativas = new Set([
      "EN_PREPARACION",
      "LISTO_TALLER",
      "EN_RUTA",
      "ENTREGADO",
      "ENTREGADO_CONFIRMADO",
      "CERRADO",
    ]);
    return datos.ordenes.filter((o) => {
      if (o.estadoTaller === "ANULADO") return false;
      const ep = String(o.estadoPago || "").trim().toUpperCase();
      if (etapasOperativas.has(ep)) return true;
      return ordenEsVisibleEnTaller(o, datos.estadosConfig);
    });
  }, [datos.ordenes, datos.estadosConfig, ordenEsVisibleEnTaller]);

  const ordenesKanbanVentanaConteo = useMemo(() => {
    const desde = sumarDiasYmd(hoyYmd, -2);
    const hasta = sumarDiasYmd(hoyYmd, 1);
    return ordenesKanbanBase.filter((o) => {
      const f = (o.fechaEntrega || "").slice(0, 10);
      return !f || (f >= desde && f <= hasta);
    }).length;
  }, [ordenesKanbanBase, hoyYmd]);

  const ordenDetalleActiva = useMemo(
    () => (ordenDetalleId ? datos.ordenes.find((o) => o.id === ordenDetalleId) ?? null : null),
    [ordenDetalleId, datos.ordenes]
  );

  const ordenesVisiblesBase = useMemo(() => {
    if (mostrarHistoricos) return todasOrdenesTaller;
    return todasOrdenesTaller.filter((o) => !esOrdenHistorica(o));
  }, [todasOrdenesTaller, mostrarHistoricos, esOrdenHistorica]);

  const conteos = useMemo(() => {
    const activas = todasOrdenesTaller.filter((o) => !esOrdenHistorica(o));
    const hoy = activas.filter((o) => esPedidoDeElaboracionEnFecha(o, hoyYmd, hoyYmd));
    const futuros = activas.filter((o) => (o.fechaEntrega || "").slice(0, 10) > hoyYmd);
    const historicas = todasOrdenesTaller.filter((o) => esOrdenHistorica(o));
    return {
      activas: activas.length,
      hoy: hoy.length,
      futuros: futuros.length,
      historicas: historicas.length,
    };
  }, [todasOrdenesTaller, esOrdenHistorica, hoyYmd]);

  const resolverClasifTaller = useCallback(
    (o: OrdenTrabajoTaller): ClasificacionOperativaPedido => {
      return inferirClasificacionPedido({
        clasificacionExplicita: o.clasificacionPedido,
        origenTipo: o.origenTipo,
        retiroEnLocal: o.retiroEnLocal,
        salaServicio: o.salaServicio,
        productoResumen: o.productoResumen,
        ubicacionEntrega: o.ubicacionEntrega,
        metodoPago: o.metodoPago,
        tarjetaTipo: o.tarjetaTipo,
        items: o.items,
      });
    },
    []
  );

  const conteosClasificacion = useMemo(() => {
    const m: Partial<Record<ClasificacionOperativaPedido, number>> = {};
    for (const o of ordenesVisiblesBase) {
      const c = resolverClasifTaller(o);
      m[c] = (m[c] ?? 0) + 1;
    }
    return m;
  }, [ordenesVisiblesBase, resolverClasifTaller]);

  const ordenesFiltradas = useMemo(() => {
    return ordenesVisiblesBase
      .filter((o) => {
        if (filtroClasificacion !== "TODOS" && resolverClasifTaller(o) !== filtroClasificacion) {
          return false;
        }
        const f = (o.fechaEntrega || "").slice(0, 10);
        if (filtro === "hoy") return esPedidoDeElaboracionEnFecha(o, hoyYmd, hoyYmd);
        if (filtro === "futuros") return f > hoyYmd;
        return true;
      })
      .sort((a, b) =>
        compararPedidosPorHorarioEntrega(a, b, {
          respetarPrioridadManual: true,
          hoyYmd,
          enviarHechosAlFinal: true,
        })
      );
  }, [ordenesVisiblesBase, filtro, filtroClasificacion, resolverClasifTaller, hoyYmd]);

  const ordenesHoyPendientes = useMemo(
    () =>
      ordenesFiltradas.filter(
        (o) =>
          esPedidoDeElaboracionEnFecha(o, hoyYmd, hoyYmd) &&
          o.estadoTaller !== "LISTO_ENTREGA" &&
          o.estadoTaller !== "ENTREGADO"
      ),
    [ordenesFiltradas, hoyYmd]
  );

  const handleMoverOrdenHoy = useCallback(
    async (ordenId: string, direccion: "subir" | "bajar") => {
      if (esSoloTaller || reordenandoHoy) return;
      const listaIds = ordenesHoyPendientes.map((o) => o.id);
      const idx = listaIds.indexOf(ordenId);
      if (idx < 0) return;
      const destinoIdx = direccion === "subir" ? idx - 1 : idx + 1;
      if (destinoIdx < 0 || destinoIdx >= listaIds.length) return;

      const nuevosIds = [...listaIds];
      const [movido] = nuevosIds.splice(idx, 1);
      nuevosIds.splice(destinoIdx, 0, movido!);

      const mapaPrioridad = new Map<string, number>();
      nuevosIds.forEach((id, i) => mapaPrioridad.set(id, i + 1));

      setReordenandoHoy(true);
      setErrorMsg(null);
      setDatos((prev) => ({
        ...prev,
        ordenes: prev.ordenes.map((o) =>
          mapaPrioridad.has(o.id) ? { ...o, prioridadOrden: mapaPrioridad.get(o.id)! } : o
        ),
      }));

      const res = await reordenarPrioridadTallerAction({
        negocio: negNorm,
        ordenIds: nuevosIds,
      });
      setReordenandoHoy(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        void recargarTaller(true);
      }
    },
    [esSoloTaller, reordenandoHoy, ordenesHoyPendientes, negNorm, recargarTaller]
  );

  const handleCambiarEstado = useCallback(
    async (orden: OrdenTrabajoTaller, nuevoEstado: EstadoOrdenTaller) => {
      setIdProcesando(orden.id);
      setErrorMsg(null);
      const res = await actualizarEstadoOrdenTallerAction({
        negocio: negNorm,
        ordenId: orden.id,
        nuevoEstado,
      });
      setIdProcesando(null);

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      const etapaDef = ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === nuevoEstado);
      setDatos((prev) => {
        const next: DatosConsolaTallerYDespacho = {
          ...prev,
          ordenes: prev.ordenes.map((o) =>
            o.id === orden.id
              ? {
                  ...o,
                  estadoTaller: nuevoEstado,
                  ...(etapaDef ? { estadoPago: etapaDef.estadoPedido } : {}),
                }
              : o
          ),
        };
        try {
          localStorage.setItem(cacheKey, JSON.stringify(next));
        } catch {
          // Ignorar
        }
        return next;
      });
    },
    [negNorm, cacheKey]
  );

  const columnasTaller = useMemo<ColumnaDataGrid<OrdenTrabajoTaller>[]>(
    () => [
      ...(!esSoloTaller
        ? [
            {
              id: "orden_ejecucion",
              encabezado: "Orden",
              ordenable: false,
              valor: (o: OrdenTrabajoTaller) => o.prioridadOrden ?? 9999,
              render: (o: OrdenTrabajoTaller) => {
                const idxHoy = ordenesHoyPendientes.findIndex((x) => x.id === o.id);
                if (idxHoy < 0) {
                  return (
                    <span style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>
                      {o.estadoTaller === "LISTO_ENTREGA" ? "✓" : "—"}
                    </span>
                  );
                }
                return (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                    <span
                      style={{
                        minWidth: "22px",
                        textAlign: "center",
                        fontSize: "0.74rem",
                        fontWeight: 800,
                        color: "var(--ct-2f4737, #2F4737)",
                      }}
                    >
                      #{idxHoy + 1}
                    </span>
                    <button
                      type="button"
                      disabled={reordenandoHoy || idxHoy === 0}
                      onClick={() => void handleMoverOrdenHoy(o.id, "subir")}
                      title="Subir prioridad de ejecución en el taller"
                      aria-label="Subir orden"
                      style={{
                        width: "24px",
                        height: "24px",
                        borderRadius: "6px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: idxHoy === 0 ? "var(--ct-9ca3af, #9CA3AF)" : "var(--ct-1f1c19, #1F1C19)",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: reordenandoHoy || idxHoy === 0 ? "not-allowed" : "pointer",
                        opacity: idxHoy === 0 ? 0.45 : 1,
                      }}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={reordenandoHoy || idxHoy === ordenesHoyPendientes.length - 1}
                      onClick={() => void handleMoverOrdenHoy(o.id, "bajar")}
                      title="Bajar prioridad de ejecución en el taller"
                      aria-label="Bajar orden"
                      style={{
                        width: "24px",
                        height: "24px",
                        borderRadius: "6px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color:
                          idxHoy === ordenesHoyPendientes.length - 1
                            ? "var(--ct-9ca3af, #9CA3AF)"
                            : "var(--ct-1f1c19, #1F1C19)",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor:
                          reordenandoHoy || idxHoy === ordenesHoyPendientes.length - 1
                            ? "not-allowed"
                            : "pointer",
                        opacity: idxHoy === ordenesHoyPendientes.length - 1 ? 0.45 : 1,
                      }}
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>
                );
              },
            } as ColumnaDataGrid<OrdenTrabajoTaller>,
          ]
        : []),
      {
        id: "entrega",
        encabezado: "Fecha Entrega / Horario",
        valor: (o) => `${o.fechaEntrega} ${o.franjaHoraria || o.horaEspecifica || ""}`,
        render: (o) => {
          const cab = formatearFechaHoraCabeceraPedido({
            fechaEntrega: o.fechaEntrega,
            franjaHoraria: o.franjaHoraria,
            horaEspecifica: o.horaEspecifica,
            esExequiales: resolverClasifTaller(o) === "EXEQUIALES",
            hoyYmd,
          });
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              <span
                style={{
                  alignSelf: "flex-start",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 8px",
                  borderRadius: "999px",
                  fontSize: "0.73rem",
                  fontWeight: 800,
                  background: cab.esHoy ? "#ECFDF3" : cab.esPasado ? "#FEF2F2" : "#FEF3C7",
                  border: cab.esHoy
                    ? "1px solid #16A34A"
                    : cab.esPasado
                      ? "1px solid #DC2626"
                      : "1px solid #D97706",
                  color: cab.esHoy ? "#14532D" : cab.esPasado ? "#991B1B" : "#92400E",
                }}
              >
                {cab.esHoy ? <Calendar size={11} /> : <AlertTriangle size={11} />}
                <span>{cab.texto}</span>
              </span>
              {o.estadoTaller === "LISTO_ENTREGA" && (
                <span
                  style={{
                    alignSelf: "flex-start",
                    padding: "1px 7px",
                    borderRadius: "999px",
                    background: "#DCFCE7",
                    color: "#166534",
                    fontSize: "0.69rem",
                    fontWeight: 800,
                  }}
                >
                  ✓ Hecho · Listo
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "producto",
        encabezado: "Arreglo y Clasificación",
        valor: (o) =>
          `${o.codigo} ${resolverClasifTaller(o)} ${o.productoResumen} ${o.dedicatoria || ""}`,
        render: (o) => {
          const clasif = resolverClasifTaller(o);
          const conf = esEntregaConfirmadaOrden(o);
          const fotoRefOrden = o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl);
          const fotoRefUrl =
            fotoRefOrden?.fotoReferenciaUrl ||
            fotoRefOrden?.imagenUrl ||
            o.fotoReferenciaUrl ||
            null;
          return (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", maxWidth: "360px" }}>
              {fotoRefUrl && (
                <a
                  href={fotoRefUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={
                    fotoRefOrden?.mismosColoresFoto
                      ? "Foto exacta elegida por el cliente (Mismos colores de la foto)"
                      : "Ver foto de referencia del arreglo"
                  }
                  onClick={(e) => e.stopPropagation()}
                  style={{ flexShrink: 0, display: "block" }}
                >
                  <img
                    src={fotoRefUrl}
                    alt={`Referencia ${o.codigo}`}
                    style={{
                      width: "44px",
                      height: "44px",
                      objectFit: "cover",
                      borderRadius: "8px",
                      border: fotoRefOrden?.mismosColoresFoto
                        ? "2px solid #2F4737"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      display: "block",
                    }}
                  />
                </a>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.83rem", color: "var(--ct-1f1c19, #1F1C19)" }}>{o.codigo}</strong>
                  <InsigniaClasificacionPedido
                    clasificacion={clasif}
                    opaco={conf}
                    compacto
                    sufijoTexto={clasif === "EXEQUIALES" && o.salaServicio ? o.salaServicio : null}
                  />
                  {o.conversacionId && (
                    <a
                      href={`/panel/conversaciones?chat=${encodeURIComponent(o.conversacionId)}`}
                      onClick={(e) => e.stopPropagation()}
                      title="Abrir historial del chat vinculado"
                      aria-label="Ver chat"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "3px",
                        padding: "1px 7px",
                        borderRadius: "999px",
                        border: "1px solid #1E7E45",
                        background: "#ECFDF3",
                        color: "#14532D",
                        fontSize: "0.68rem",
                        fontWeight: 700,
                        textDecoration: "none",
                      }}
                    >
                      <MessageSquare size={10} />
                      <span>Ver chat</span>
                    </a>
                  )}
                  {(!esSoloTaller || o.mostrarValorEnTaller) && Number(o.totalUsd) > 0 && (
                    <span
                      style={{
                        padding: "1px 7px",
                        borderRadius: "999px",
                        background: "var(--cf-f2f6f3, #F2F6F3)",
                        border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                        color: "var(--ct-2f4737, #2F4737)",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                      }}
                    >
                      ${Number(o.totalUsd).toFixed(2)}
                    </span>
                  )}
                </div>
                <strong style={{ fontSize: "0.85rem", color: "var(--ct-221e1b, #221E1B)" }}>
                  {o.productoResumen}
                </strong>
                {clasif !== "EXEQUIALES" && o.dedicatoria && (
                  <span style={{ fontSize: "0.73rem", color: "var(--ct-745622, #745622)" }}>
                    Dedicatoria: {o.dedicatoria}
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: "destinatario",
        encabezado: "Solicita / Destinatario / Sala",
        valor: (o) => `${o.clienteSolicita} ${o.destinatarioFallecido} ${o.salaServicio || ""}`,
        render: (o) => {
          const esExeq = resolverClasifTaller(o) === "EXEQUIALES";
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <strong style={{ fontSize: "0.8rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                {esExeq
                  ? `Solicita: ${o.clienteSolicita}`
                  : o.destinatarioFallecido || o.clienteSolicita}
              </strong>
              <span style={{ fontSize: "0.74rem", color: "var(--ct-57524c, #57524C)" }}>
                {esExeq
                  ? `${o.salaServicio || "Sala por confirmar"} · Fallecido: ${o.destinatarioFallecido || "Pendiente"}`
                  : o.retiroEnLocal
                    ? "Retiro en Tienda"
                    : o.ubicacionEntrega || "—"}
              </span>
            </div>
          );
        },
      },
      {
        id: "estado_taller",
        encabezado: "Actualizar Estado Taller",
        valor: (o) => o.estadoTaller,
        render: (o) => {
          const proc = idProcesando === o.id;
          const esExeq = resolverClasifTaller(o) === "EXEQUIALES";
          const etapaActual = normalizarEtapaKanbanTaller(o.estadoTaller, o.estadoPago);
          const etapaDef =
            ETAPAS_KANBAN_TALLER.find((e) => e.estadoTaller === etapaActual) ??
            ETAPAS_KANBAN_TALLER[0]!;
          const impresiones = o.tarjetaMetadata?.impresiones || 0;

          return (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                onClick={() => setOrdenDetalleId(o.id)}
                title={`Abrir detalle completo de ${o.codigo}`}
                aria-label="Abrir Pedido"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "6px 9px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-1f1c19, #1F1C19)",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Eye size={13} />
                <span>Abrir</span>
              </button>

              {!esExeq && (
                <button
                  type="button"
                  onClick={() => setOrdenParaImprimir(o)}
                  title="Imprimir Tarjeta Dedicatoria en Canon G3110"
                  aria-label="Imprimir Tarjeta"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: impresiones > 0 ? "1px solid #8F6A2E" : "1px solid var(--cb-221e1b, #221E1B)",
                    background: impresiones > 0 ? "var(--cf-faf6ee, #FAF6EE)" : "var(--cf-f4f2ee, #F4F2EE)",
                    color: impresiones > 0 ? "var(--ct-745622, #745622)" : "var(--ct-3a3530, #3A3530)",
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  <Printer size={13} />
                  <span>{impresiones > 0 ? `Tarjeta (x${impresiones})` : "Tarjeta"}</span>
                </button>
              )}

              {!esExeq && (
                <button
                  type="button"
                  onClick={() => setFotosOrden({ orden: o, marcarListo: false })}
                  title={
                    o.fotosTaller
                      ? "Ver o cambiar las fotos del arreglo y la tarjeta"
                      : "Tomar foto del arreglo terminado y de su tarjeta"
                  }
                  aria-label="Fotos del arreglo y la tarjeta"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: o.fotosTaller ? "1px solid #1E7E45" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: o.fotosTaller ? "#ECFDF3" : "var(--cf-ffffff, #FFFFFF)",
                    color: o.fotosTaller ? "#14532D" : "var(--ct-3a3530, #3A3530)",
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  <Camera size={13} />
                  <span>{o.fotosTaller ? "Fotos ✓" : "Fotos"}</span>
                </button>
              )}

              <SelectConBuscador
                value={etapaActual}
                disabled={proc}
                ordenarAlfabeticamente={false}
                umbralBuscador={99}
                onChange={(e) => void handleCambiarEstado(o, e.target.value as EstadoOrdenTaller)}
                aria-label={`Estado de ${o.codigo}`}
                style={{
                  padding: "6px 9px",
                  borderRadius: "8px",
                  border: `1.5px solid ${etapaDef.colorBorde}`,
                  background: etapaDef.colorFondo,
                  color: etapaDef.colorTexto,
                  fontSize: "0.75rem",
                  fontWeight: 800,
                  cursor: proc ? "wait" : "pointer",
                }}
              >
                {ETAPAS_KANBAN_TALLER.map((op) => (
                  <option key={op.estadoTaller} value={op.estadoTaller}>
                    {op.etiqueta}
                  </option>
                ))}
              </SelectConBuscador>

              {etapaActual === "EN_PREPARACION" && (
                <button
                  type="button"
                  disabled={proc}
                  onClick={() => {
                    // Antes de marcarlo listo se ofrece tomar las fotos (el cliente suele pedirlas).
                    if (!esExeq && !o.fotosTaller?.arregloUrl) {
                      setFotosOrden({ orden: o, marcarListo: true });
                      return;
                    }
                    void handleCambiarEstado(o, "LISTO_ENTREGA");
                  }}
                  title="Marcar arreglo terminado como 2. Listo en Taller (no sale a ruta todavía)"
                  aria-label="Listo en Taller"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "6px 11px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#2F4737",
                    color: "#FFFFFF",
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    cursor: proc ? "wait" : "pointer",
                  }}
                >
                  <CheckCircle2 size={13} />
                  <span>Listo en Taller</span>
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [
      hoyYmd,
      idProcesando,
      handleCambiarEstado,
      resolverClasifTaller,
      esSoloTaller,
      ordenesHoyPendientes,
      reordenandoHoy,
      handleMoverOrdenHoy,
    ]
  );

  // Diseño compacto: la columna de acciones va junto al arreglo para que
  // "En preparación" / "Listo" se vean sin desplazar la tabla en pantallas medianas.
  const columnasVisiblesTaller = useMemo<ColumnaDataGrid<OrdenTrabajoTaller>[]>(() => {
    if (!disenoCompacto) return columnasTaller;
    const accion = columnasTaller.find((c) => c.id === "estado_taller");
    if (!accion) return columnasTaller;
    const resto = columnasTaller.filter((c) => c.id !== "estado_taller");
    const idxProducto = resto.findIndex((c) => c.id === "producto");
    const posicion = idxProducto >= 0 ? idxProducto + 1 : resto.length;
    return [
      ...resto.slice(0, posicion),
      { ...accion, encabezado: "Estado y acción" },
      ...resto.slice(posicion),
    ];
  }, [columnasTaller, disenoCompacto]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* BANNER SONORO / VISUAL DE NUEVO PEDIDO EN VIVO */}
      {alertaNuevoPedido && (
        <div
          style={{
            padding: "14px 16px",
            borderRadius: "14px",
            background: alertaNuevoPedido.esExequiales ? "#3A3530" : "#2B4A36",
            color: "#FFFFFF",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            boxShadow: "0 10px 25px rgba(15, 23, 42, 0.22)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <BellRing size={22} />
            <div>
              <strong style={{ display: "block", fontSize: "0.94rem" }}>
                {alertaNuevoPedido.titulo}
              </strong>
              <span style={{ fontSize: "0.82rem", opacity: 0.94 }}>
                {alertaNuevoPedido.detalle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAlertaNuevoPedido(null)}
            title="Cerrar aviso"
            aria-label="Cerrar aviso"
            style={{
              border: "none",
              background: "rgba(255,255,255,0.2)",
              color: "#FFFFFF",
              borderRadius: "8px",
              padding: "6px 10px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "0.76rem",
              fontWeight: 700,
            }}
          >
            <X size={14} />
            <span>Cerrar</span>
          </button>
        </div>
      )}

      {/* DISEÑO COMPACTO (Tinkay): una sola fila con pestañas + acciones secundarias.
          Las vistas Cola/Calendario y los horizontes Hoy/Activos/Próximos/Todos son
          una misma fila de pestañas; Enviar pedidos y Entregas GPS ya están en el menú. */}
      {disenoCompacto && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
            borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
          }}
        >
          <div
            role="tablist"
            aria-label="Vistas del taller"
            style={{ display: "flex", gap: "2px", flexWrap: "wrap", minWidth: 0 }}
          >
            {(
              [
                { id: "hoy", etiqueta: "Hoy", n: conteos.hoy },
                { id: "activos_hoy_y_futuros", etiqueta: "Activos", n: conteos.activas },
                { id: "futuros", etiqueta: "Próximos", n: conteos.futuros },
                { id: "todos", etiqueta: "Todos", n: todasOrdenesTaller.length },
                { id: "kanban", etiqueta: "Kanban", n: ordenesKanbanVentanaConteo },
                { id: "calendario", etiqueta: "Calendario", n: null },
              ] as Array<{
                id: FiltroHorizonteTaller | "kanban" | "calendario";
                etiqueta: string;
                n: number | null;
              }>
            ).map((t) => {
              const activa =
                t.id === "calendario"
                  ? vistaActiva === "calendario"
                  : t.id === "kanban"
                    ? vistaActiva === "kanban"
                    : vistaActiva === "produccion" && filtro === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  onClick={() => {
                    if (t.id === "calendario") {
                      setVistaActiva("calendario");
                      return;
                    }
                    if (t.id === "kanban") {
                      setVistaActiva("kanban");
                      return;
                    }
                    setVistaActiva("produccion");
                    setMostrarHistoricos(t.id === "todos");
                    setFiltro(t.id);
                  }}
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
                  }}
                >
                  {t.etiqueta}
                  {t.n !== null && (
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
                  )}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", paddingBottom: "6px", flexWrap: "wrap" }}>
            {esSoloTaller && (
              <>
                <Link
                  href="/panel/inventario-rosas"
                  className="btn-responsive-accion"
                  title="Registrar conteo de rosas"
                  aria-label="Inventario de rosas"
                  style={estiloBotonSecundarioCompacto}
                >
                  <Camera size={15} />
                  <span className="btn-texto-responsive">Inventario</span>
                </Link>
                <Link
                  href="/panel/entrega-inmediata"
                  className="btn-responsive-accion"
                  title="Publicar arreglo para entrega inmediata"
                  aria-label="Entrega inmediata"
                  style={estiloBotonSecundarioCompacto}
                >
                  <Zap size={15} />
                  <span className="btn-texto-responsive">Entrega inmediata</span>
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => void solicitarNotificacionesNavegador()}
              className="btn-responsive-accion"
              title={
                permisoNotifNav === "granted"
                  ? "Alertas de pedidos nuevos activadas"
                  : "Activar sonido y alertas cuando llegue un pedido nuevo"
              }
              aria-label={permisoNotifNav === "granted" ? "Alertas activadas" : "Activar alertas"}
              style={{
                ...estiloBotonSecundarioCompacto,
                color: permisoNotifNav === "granted" ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-7a5a1e, #7A5A1E)",
              }}
            >
              {permisoNotifNav === "granted" ? <Volume2 size={15} /> : <Bell size={15} />}
              <span className="btn-texto-responsive">
                {permisoNotifNav === "granted" ? "Alertas activas" : "Activar alertas"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMostrarControlTv(true)}
              title="Control de la pantalla del taller: prioridades y showroom"
              aria-label="Control de la pantalla TV"
              style={{ ...estiloBotonSecundarioCompacto, width: "38px", padding: 0, justifyContent: "center" }}
            >
              <SlidersHorizontal size={15} />
            </button>
            <Link
              href="/panel/taller/tv"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-responsive-accion"
              title="Abrir la pantalla del taller en otra pestaña"
              aria-label="Pantalla TV"
              style={estiloBotonSecundarioCompacto}
            >
              <Tv size={15} />
              <span className="btn-texto-responsive">Pantalla TV</span>
            </Link>
            <button
              type="button"
              onClick={() => void recargarTaller(false)}
              disabled={cargando}
              title="Actualizar pedidos"
              aria-label="Actualizar"
              style={{ ...estiloBotonSecundarioCompacto, width: "38px", padding: 0, justifyContent: "center" }}
            >
              {cargando ? <Loader2 size={15} /> : <RefreshCw size={15} />}
            </button>
          </div>
        </div>
      )}

      {!disenoCompacto && (<>
      {/* BARRA SUPERIOR DE FILTROS DE HORIZONTE, HISTÓRICOS Y ALERTAS */}
      <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          borderRadius: "14px",
          padding: "12px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", alignItems: "center" }}>
          {(
            [
              {
                id: "activos_hoy_y_futuros",
                label: `📋 Activos (${conteos.activas})`,
              },
              {
                id: "hoy",
                label: `🔥 Elaboración Hoy (${conteos.hoy})`,
              },
              {
                id: "futuros",
                label: `📅 Futuros (${conteos.futuros})`,
              },
              ...(mostrarHistoricos
                ? [{ id: "todos" as const, label: `🗂️ Todos (${todasOrdenesTaller.length})` }]
                : []),
            ] as Array<{ id: FiltroHorizonteTaller; label: string }>
          ).map((b) => {
            const activo = filtro === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setFiltro(b.id)}
                style={{
                  padding: "8px 13px",
                  borderRadius: "10px",
                  border: activo ? "1px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                  background: activo ? "#1F1C19" : "var(--cf-f8f7f4, #F8F7F4)",
                  color: activo ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {b.label}
              </button>
            );
          })}

          {/* Toggle explícito de Históricos (ocultos por defecto) */}
          <button
            type="button"
            onClick={() => {
              setMostrarHistoricos((prev) => {
                const nuevo = !prev;
                if (nuevo) setFiltro("todos");
                else if (filtro === "todos") setFiltro("activos_hoy_y_futuros");
                return nuevo;
              });
            }}
            title="Mostrar u ocultar pedidos históricos ya entregados"
            aria-label="Ver Históricos"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "10px",
              border: mostrarHistoricos ? "1.5px solid var(--cb-221e1b, #221E1B)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: mostrarHistoricos ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
              color: mostrarHistoricos ? "var(--ct-221e1b, #221E1B)" : "var(--ct-57524c, #57524C)",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {mostrarHistoricos ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>
              {mostrarHistoricos
                ? "Ocultar Históricos"
                : `Ver Históricos (${conteos.historicas})`}
            </span>
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => void solicitarNotificacionesNavegador()}
            title="Activar sonido y notificaciones emergentes cuando llegue un pedido nuevo"
            aria-label="Activar Alertas"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 11px",
              borderRadius: "9px",
              border: permisoNotifNav === "granted" ? "1px solid var(--cb-c9d6cc, #C9D6CC)" : "1px solid var(--cb-dfd3bc, #DFD3BC)",
              background: permisoNotifNav === "granted" ? "var(--cf-f3f6f3, #F3F6F3)" : "var(--cf-faf5eb, #FAF5EB)",
              color: permisoNotifNav === "granted" ? "var(--ct-2e4635, #2E4635)" : "var(--ct-7a5b26, #7A5B26)",
              fontSize: "0.76rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {permisoNotifNav === "granted" ? <Volume2 size={14} /> : <Bell size={14} />}
            <span>{permisoNotifNav === "granted" ? "Alertas Activas" : "Activar Sonido"}</span>
          </button>

          {esSoloTaller ? (
            <>
              <Link
                href="/panel/inventario-rosas"
                title="Registrar conteo fotográfico de paquetes de rosas"
                aria-label="Inventario Rosas"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-ddd5c9, #DDD5C9)",
                  background: "var(--cf-faf7f2, #FAF7F2)",
                  color: "var(--ct-221d1a, #221D1A)",
                  textDecoration: "none",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                }}
              >
                <Camera size={13} />
                <span>Inventario Rosas</span>
              </Link>

              <Link
                href="/panel/entrega-inmediata"
                title="Publicar arreglo listo para entrega inmediata (1 a 2h)"
                aria-label="Entrega Inmediata"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-c9d6cc, #C9D6CC)",
                  background: "var(--cf-f3f6f3, #F3F6F3)",
                  color: "var(--ct-2e4635, #2E4635)",
                  textDecoration: "none",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                }}
              >
                <Zap size={13} />
                <span>Entrega Inmediata</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/panel/envio-pedidos"
                title="Abrir pantalla de carga y envío de pedidos"
                aria-label="Enviar Pedidos"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-ddd5c9, #DDD5C9)",
                  background: "var(--cf-faf7f2, #FAF7F2)",
                  color: "var(--ct-221d1a, #221D1A)",
                  textDecoration: "none",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                }}
              >
                <Send size={13} />
                <span>Enviar Pedidos</span>
              </Link>

              <Link
                href="/panel/entregas"
                title="Ir a Confirmación de Entregas GPS"
                aria-label="Confirmar Entregas"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-c9d6cc, #C9D6CC)",
                  background: "var(--cf-f3f6f3, #F3F6F3)",
                  color: "var(--ct-2e4635, #2E4635)",
                  textDecoration: "none",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                }}
              >
                <MapPinCheck size={14} />
                <span>Entregas GPS</span>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMostrarControlTv(true)}
            title="Control Remoto Smart TV, Prioridad #1/#2/#3 y Showroom Eventos"
            aria-label="Control TV"
            className="btn-responsive-accion"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 11px",
              borderRadius: "9px",
              border: "1px solid var(--cb-d9c49b, #D9C49B)",
              background: "var(--cf-faf5eb, #FAF5EB)",
              color: "var(--ct-6e5222, #6E5222)",
              fontSize: "0.78rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <SlidersHorizontal size={14} />
            <span className="btn-texto-responsive">Control TV</span>
          </button>

          <Link
            href="/panel/taller/tv"
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir Pantalla Smart TV en modo pantalla completa"
            aria-label="Abrir TV"
            className="btn-responsive-accion"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 11px",
              borderRadius: "9px",
              border: "1px solid var(--cb-221d1a, #221D1A)",
              background: "#221D1A",
              color: "#F6F1E8",
              fontSize: "0.78rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <Tv size={14} />
            <span className="btn-texto-responsive">Abrir TV</span>
          </Link>

          <button
            type="button"
            onClick={() => void recargarTaller(false)}
            disabled={cargando}
            title="Actualizar pedidos del Taller"
            aria-label="Actualizar"
            className="btn-responsive-accion"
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
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {cargando ? <Loader2 size={14} /> : <RefreshCw size={14} />}
            <span className="btn-texto-responsive">Actualizar</span>
          </button>
        </div>
      </div>
      </>)}

      {errorMsg && (
        <div
          style={{
            padding: "11px 14px",
            borderRadius: "10px",
            background: "var(--cf-faf2f2, #FAF2F2)",
            border: "1px solid var(--cb-e5caca, #E5CACA)",
            color: "var(--ct-8a2e2e, #8A2E2E)",
            fontSize: "0.83rem",
          }}
        >
          {errorMsg}
        </div>
      )}

      {!disenoCompacto && (
      <BarraVistasPanel<VistaTallerFloral>
          ariaLabel="Vistas del taller floral"
          activa={vistaActiva}
          onChange={setVistaActiva}
          opciones={[
            {
              id: "produccion",
              etiqueta: "Cola de Producción",
              badge: ordenesFiltradas.length,
              icono: <Hammer size={15} />,
              descripcion:
                "Pedidos activos para armar hoy y próximos días, con actualización directa de estado.",
            },
            {
              id: "kanban",
              etiqueta: "Kanban Taller",
              badge: ordenesKanbanVentanaConteo,
              icono: <Columns3 size={15} />,
              descripcion:
                "Tablero por etapas (1. En Taller a 6. Cerrado) para hoy, mañana y últimos 2 días, con resumen tenue de anteriores y futuros.",
            },
            {
              id: "calendario",
              etiqueta: "Calendario Taller",
              badge: todasOrdenesTaller.filter((o) => o.estadoTaller !== "ENTREGADO").length,
              icono: <Calendar size={15} />,
              descripcion:
                "Vista organizada por día, semana y mes para revisar entregas programadas con anticipación.",
            },
          ]}
        />
      )}

      {/* VISTA KANBAN TALLER (VENTANA HOY, MAÑANA Y 2 DÍAS ATRÁS + RESUMEN TENUE ANTERIORES/FUTUROS) */}
      {vistaActiva === "kanban" && (
        <div
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "16px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <BarraFiltroClasificacionPedido
            seleccionada={filtroClasificacion}
            onSeleccionar={setFiltroClasificacion}
            conteos={conteosClasificacion}
            totalGeneral={ordenesKanbanBase.length}
            compacta
          />
          <KanbanTallerFloral
            ordenes={
              filtroClasificacion === "TODOS"
                ? ordenesKanbanBase
                : ordenesKanbanBase.filter((o) => resolverClasifTaller(o) === filtroClasificacion)
            }
            hoyYmd={hoyYmd}
            esSoloTaller={esSoloTaller}
            idProcesando={idProcesando}
            onCambiarEstado={(o, est) => {
              // Al pasar a «Listo en Taller» se ofrece tomar las fotos del arreglo y la tarjeta.
              if (
                est === "LISTO_ENTREGA" &&
                resolverClasifTaller(o) !== "EXEQUIALES" &&
                !o.fotosTaller?.arregloUrl
              ) {
                setFotosOrden({ orden: o, marcarListo: true });
                return;
              }
              void handleCambiarEstado(o, est);
            }}
            onAbrirDetalle={(o) => setOrdenDetalleId(o.id)}
            onImprimirTarjeta={(o) => setOrdenParaImprimir(o)}
          />
        </div>
      )}

      {/* CALENDARIO DE PEDIDOS EN TALLER (DÍA / SEMANA / MES + CONFIRMADAS EN TONO OPACO) */}
      {vistaActiva === "calendario" && (
        <CalendarioPedidosTaller
          ordenes={todasOrdenesTaller}
          modo="taller"
          vistaInicial="hoy"
          onCambiarEstadoTaller={(o, est) => void handleCambiarEstado(o, est)}
          idProcesando={idProcesando}
        />
      )}

      {/* LISTADO COMPLETO DATAGRID CON AGRUPACIÓN, BÚSQUEDA Y EXPORTACIÓN */}
      {vistaActiva === "produccion" && (
      <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          borderRadius: "16px",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          {!disenoCompacto && (
            <strong style={{ fontSize: "0.95rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
              Cola de Producción del Taller ({ordenesFiltradas.length} pedido
              {ordenesFiltradas.length === 1 ? "" : "s"})
            </strong>
          )}
        </div>

        <BarraFiltroClasificacionPedido
          seleccionada={filtroClasificacion}
          onSeleccionar={setFiltroClasificacion}
          conteos={conteosClasificacion}
          totalGeneral={ordenesVisiblesBase.length}
          compacta
        />

        <DataGrid
          columnas={columnasVisiblesTaller}
          filas={ordenesFiltradas}
          idFila={(o) => o.id}
          nombreExportacion={`cola-taller-${negNorm}`}
          busquedaInicial={pedidoEnfocado}
          estiloFila={(o) => {
            if (o.estadoTaller === "LISTO_ENTREGA") {
              return {
                background: "#ECFDF3",
                boxShadow: "inset 4px 0 0 #16A34A",
                opacity: 0.88,
              };
            }
            if (o.estadoTaller === "ENTREGADO") {
              return {
                background: "#F4F4F5",
                opacity: 0.72,
              };
            }
            return undefined;
          }}
          filasExpandidasIniciales={
            pedidoEnfocado
              ? ordenesFiltradas
                  .filter(
                    (o) =>
                      o.codigo.toUpperCase().includes(pedidoEnfocado.toUpperCase()) ||
                      o.id === pedidoEnfocado
                  )
                  .map((o) => o.id)
              : undefined
          }
          contenidoExpandible={(o) => (
            <div
              style={{
                padding: "12px",
                background: "var(--cf-f8f7f4, #F8F7F4)",
                borderRadius: "10px",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                gap: "12px",
                fontSize: "0.81rem",
              }}
            >
              <div>
                <strong>Detalle completo de elaboración:</strong>
                <ul style={{ margin: "6px 0 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "8px" }}>
                  {o.items.map((it, idx) => {
                    const imgRef = it.fotoReferenciaUrl || it.imagenUrl || null;
                    return (
                      <li
                        key={idx}
                        style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}
                      >
                        {imgRef && (
                          <a
                            href={imgRef}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir foto exacta de referencia del cliente en tamaño completo"
                            style={{ flexShrink: 0, display: "block" }}
                          >
                            <img
                              src={imgRef}
                              alt={`Referencia ${it.descripcion}`}
                              style={{
                                width: "64px",
                                height: "64px",
                                objectFit: "cover",
                                borderRadius: "9px",
                                border: it.mismosColoresFoto
                                  ? "2px solid #2F4737"
                                  : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                display: "block",
                              }}
                            />
                          </a>
                        )}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <strong>
                            {it.cantidad}× {it.descripcion}
                          </strong>
                          {it.mismosColoresFoto && imgRef && (
                            <div
                              style={{
                                marginTop: "2px",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                color: "var(--ct-166534, #166534)",
                              }}
                            >
                              📸 Respetar exactamente colores y presentación de la foto adjunta
                            </div>
                          )}
                          {it.dedicatoria ? (
                            <div style={{ marginTop: "2px", fontSize: "0.75rem", color: "var(--ct-745622, #745622)" }}>
                              💌 {it.dedicatoria}
                            </div>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {resolverClasifTaller(o) !== "EXEQUIALES" && o.dedicatoria && (
                  <div
                    style={{
                      marginTop: "8px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: "var(--cf-faf6ee, #FAF6EE)",
                      border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                      color: "var(--ct-745622, #745622)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div>
                      💌 <strong>Tarjeta:</strong> {o.dedicatoria}
                    </div>
                    <button
                      type="button"
                      onClick={() => setOrdenParaImprimir(o)}
                      style={{
                        border: "none",
                        background: "#221E1B",
                        color: "#FFFFFF",
                        padding: "5px 10px",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontWeight: 700,
                        fontSize: "0.74rem",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <Printer size={12} />
                      <span>Imprimir</span>
                    </button>
                  </div>
                )}
              </div>

              <div>
                <div>
                  <strong>Fecha y Hora de Entrega:</strong> {o.fechaEntrega} ·{" "}
                  {formatearHorarioEntregaOrden({
                    franjaHoraria: o.franjaHoraria,
                    horaEspecifica: o.horaEspecifica,
                    esExequiales: resolverClasifTaller(o) === "EXEQUIALES",
                  })}
                </div>
                <div>
                  <strong>Solicita:</strong> {o.clienteSolicita}
                </div>
                <div>
                  <strong>
                    {resolverClasifTaller(o) === "EXEQUIALES"
                      ? "Persona Fallecida:"
                      : "Destinatario:"}
                  </strong>{" "}
                  {o.destinatarioFallecido || "—"}
                </div>
                {o.salaServicio && (
                  <div>
                    <strong>Sala Exequiales:</strong> {o.salaServicio}
                  </div>
                )}
                {o.colores && (
                  <div style={{ marginTop: "4px" }}>
                    <strong>Colores:</strong> {o.colores}
                  </div>
                )}
                {o.extras && (
                  <div style={{ marginTop: "4px" }}>
                    <strong>Extras:</strong> {o.extras}
                  </div>
                )}
                {o.observaciones && (
                  <div style={{ marginTop: "4px" }}>
                    <strong>Notas Taller:</strong> {o.observaciones}
                  </div>
                )}
              </div>
            </div>
          )}
        />
      </div>
      )}

      <ControlRemotoTvTaller
        negocio={negocio}
        ordenesPendientes={datos.ordenes}
        abierto={mostrarControlTv}
        onCerrar={() => setMostrarControlTv(false)}
        onPrioridadActualizada={() => void recargarTaller(true)}
      />

      {ordenDetalleActiva && (
        <ModalDetallePedidoCompleto
          negocio={negocio}
          pedido={ordenTallerAPedidoResumen(ordenDetalleActiva, negocio)}
          modoInicial="ver"
          esSoloTaller={esSoloTaller}
          sectoresReparto={[]}
          onCerrar={() => setOrdenDetalleId(null)}
          onGuardado={async () => {
            await recargarTaller(true);
          }}
          onAbrirTarjeta={() => {
            setOrdenParaImprimir(ordenDetalleActiva);
          }}
        />
      )}

      <ModalFotosTallerPedido
        negocio={negNorm}
        orden={
          fotosOrden
            ? {
                id: fotosOrden.orden.id,
                codigo: fotosOrden.orden.codigo,
                fotosTaller: fotosOrden.orden.fotosTaller ?? null,
                conTarjeta: fotosOrden.orden.tarjetaTipo !== "SOLO_DIGITAL",
              }
            : null
        }
        alMarcarListo={
          fotosOrden?.marcarListo
            ? async () => {
                await handleCambiarEstado(fotosOrden.orden, "LISTO_ENTREGA");
              }
            : null
        }
        onCerrar={() => setFotosOrden(null)}
        onGuardado={(ordenId, fotos) => {
          setDatos((prev) => ({
            ...prev,
            ordenes: prev.ordenes.map((ord) => (ord.id === ordenId ? { ...ord, fotosTaller: fotos } : ord)),
          }));
        }}
      />

      {ordenParaImprimir && (
        <ModalImprimirTarjetaTaller
          abierto={Boolean(ordenParaImprimir)}
          onCerrar={() => setOrdenParaImprimir(null)}
          orden={ordenParaImprimir}
          negocio={negocio}
          onActualizarOrden={(actualizada) => {
            setDatos((prev) => ({
              ...prev,
              ordenes: prev.ordenes.map((ord) =>
                ord.id === actualizada.id ? { ...ord, ...actualizada } : ord
              ),
            }));
          }}
        />
      )}
    </div>
  );
}
