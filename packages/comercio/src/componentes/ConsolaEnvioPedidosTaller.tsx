"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataGrid, SelectConBuscador, type ColumnaDataGrid } from "@eco/datagrid";
import { useVistaPanelQuery } from "@eco/primitivas";
import { validarTextoConfirmacionEliminacion } from "@eco/primitivas";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  MessageSquare,
  PhoneCall,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import {
  asignarRepartidorEntregaAction,
  crearOActualizarPedidoOperadorAction,
  eliminarPedidoOperativoAction,
  enviarPedidosATallerAction,
  obtenerConsolaTallerYDespachoAction,
  restaurarPedidoEliminadoAction,
  type DatosConsolaTallerYDespacho,
  buscarPedidosSimilaresAction,
} from "../acciones-operaciones-taller";
import { obtenerClientesCreditoActivosAction } from "../acciones-cuentas-por-cobrar";
import { obtenerConfiguracionLogisticaAction } from "../acciones-logistica";
import {
  clasificarSectorReparto,
  extraerCoordenadasDeTexto,
  normalizarSectoresReparto,
  type SectorRepartoLogistica,
} from "../logistica";
import type { ClienteCreditoCxC } from "../cuentas-por-cobrar";
import {
  CLASIFICACIONES_OPERATIVAS_PEDIDO,
  OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES,
  OPCIONES_SALA_EXEQUIALES,
  PALETA_COLORES_PEDIDO_TALLER,
  RANGOS_HORARIO_ENTREGA_TIENDA,
  SOLICITANTES_EXEQUIALES_FRECUENTES,
  compararPedidosPorHorarioEntrega,
  construirValoresHorarioGuardar,
  esEntregaConfirmadaOrden,
  esNombreFallecidoPendiente,
  formatearFechaEntregaHumana,
  formatearHorarioEntregaOrden,
  inferirClasificacionPedido,
  obtenerFechaHoyEcuadorYmd,
  parsearRangoPersonalizadoHorario,
  resolverEstadoInicialHorario,
  sumarDiasYmd,
  type ClasificacionOperativaPedido,
  type ItemOrdenTaller,
  type ModoSelectorHorarioEntrega,
  type OrdenTrabajoTaller,
} from "../operaciones-taller";
import { ControlRemotoTvTaller } from "./ControlRemotoTvTaller";
import {
  BarraFiltroClasificacionPedido,
  IconoClasificacionPedido,
  InsigniaClasificacionPedido,
  ModalVisorEvidenciaEntrega,
  type DatosVisorEvidenciaModal,
} from "./InsigniaClasificacionPedido";
import { ModalImprimirTarjetaTaller } from "./ModalImprimirTarjetaTaller";
import { CalendarioPedidosTaller } from "./CalendarioPedidosTaller";

export interface PropsConsolaEnvioPedidosTaller {
  negocio: string;
  datosIniciales?: DatosConsolaTallerYDespacho | null;
  vistaInicial?: string;
  /** Diseño compacto (Tinkay, 2026-12): una fila de pestañas subrayadas. Default false. */
  disenoCompacto?: boolean;
}

type PestanaDespacho = "bandeja_envio" | "exequiales_llamada" | "cargar_manual" | "calendario";
const VISTAS_DESPACHO: readonly PestanaDespacho[] = [
  "bandeja_envio",
  "exequiales_llamada",
  "cargar_manual",
  "calendario",
];
type FiltroBandeja =
  | "por_enviar"
  | "hoy"
  | "futuros"
  | "ya_en_taller"
  | "entregados"
  | "todos"
  | "eliminados";

export function ConsolaEnvioPedidosTaller({
  negocio,
  datosIniciales = null,
  vistaInicial,
  disenoCompacto = false,
}: PropsConsolaEnvioPedidosTaller) {
  const negNorm = negocio.trim().toLowerCase();
  const cacheKey = `eco_consola_despacho_taller_${negNorm}`;
  const hoyYmd = useMemo(() => obtenerFechaHoyEcuadorYmd(), []);

  const [datos, setDatos] = useState<DatosConsolaTallerYDespacho>(
    datosIniciales ?? {
      usuarioActualNombre: "Operador",
      ordenes: [],
      productosCatalogo: [],
    }
  );
  const [pestana, setPestana] = useVistaPanelQuery<PestanaDespacho>(
    VISTAS_DESPACHO,
    "bandeja_envio",
    vistaInicial
  );
  const [filtroBandeja, setFiltroBandeja] = useState<FiltroBandeja>("todos");
  const [filtroClasificacion, setFiltroClasificacion] = useState<
    ClasificacionOperativaPedido | "TODOS"
  >("TODOS");
  const [filtroSectorReparto, setFiltroSectorReparto] = useState<string>("TODOS");
  const [sectoresReparto, setSectoresReparto] = useState<SectorRepartoLogistica[]>(() =>
    negNorm === "tinkay" || negNorm === "margaritas" ? normalizarSectoresReparto(undefined) : []
  );
  const [visorEvidencia, setVisorEvidencia] = useState<DatosVisorEvidenciaModal | null>(null);
  const [busquedaPedidoUrl, setBusquedaPedidoUrl] = useState<string>("");
  const [enviandoLote, setEnviandoLote] = useState<boolean>(false);
  const [idProcesando, setIdProcesando] = useState<string | null>(null);
  const [seleccionadosIds, setSeleccionadosIds] = useState<Set<string>>(new Set());
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ordenParaImprimir, setOrdenParaImprimir] = useState<OrdenTrabajoTaller | null>(null);

  // =========================================================================
  // FORMULARIO RÁPIDO: LLAMADA EXEQUIALES (POR DEFECTO HOY + SET CONDOLENCIAS)
  // =========================================================================
  const [exeqOpcionProd, setExeqOpcionProd] = useState<
    "Set condolencias (3 arreglos)" | "Cubre cofre (1 arreglo)" | "OTROS"
  >("Set condolencias (3 arreglos)");
  const [exeqProdLibre, setExeqProdLibre] = useState<string>("");
  const [exeqFechaEntrega, setExeqFechaEntrega] = useState<string>(hoyYmd);
  const [exeqHora, setExeqHora] = useState<string>(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  const [exeqSolicita, setExeqSolicita] = useState<string>("");
  const [exeqSala, setExeqSala] = useState<string>("");
  const [exeqFallecido, setExeqFallecido] = useState<string>("");
  const [exeqNotas, setExeqNotas] = useState<string>("");
  const [guardandoExeq, setGuardandoExeq] = useState<boolean>(false);

  // =========================================================================
  // FORMULARIO: CARGAR PEDIDO MANUAL (ADMIN / OPERADOR / VENTAS)
  // =========================================================================
  const [manClasificacion, setManClasificacion] =
    useState<ClasificacionOperativaPedido>("FLORISTERIA_OCASIONES");
  const [manFechaEntrega, setManFechaEntrega] = useState<string>(hoyYmd);
  const [manModoHorario, setManModoHorario] =
    useState<ModoSelectorHorarioEntrega>("A) 09:00 - 13:00");
  const [manHoraPuntual, setManHoraPuntual] = useState<string>("10:30");
  const [manSalaServicio, setManSalaServicio] = useState<string>("");
  const [manSkuSeleccionado, setManSkuSeleccionado] = useState<string>("");
  const [manCantidadSel, setManCantidadSel] = useState<number>(1);
  const [manItems, setManItems] = useState<ItemOrdenTaller[]>([]);
  const [manDetalleLibre, setManDetalleLibre] = useState<string>("");
  const [manCliente, setManCliente] = useState<string>("");
  const [manTelefono, setManTelefono] = useState<string>("");
  const [manDestinatario, setManDestinatario] = useState<string>("");
  const [manDireccion, setManDireccion] = useState<string>("");
  const [manEnlaceMapa, setManEnlaceMapa] = useState<string>("");
  const [manRetiroLocal, setManRetiroLocal] = useState<boolean>(false);
  const [manDedicatoria, setManDedicatoria] = useState<string>("");
  const [manTarjetaTipo, setManTarjetaTipo] = useState<
    "DIPTICO" | "SOLO_DIGITAL" | "CONDOLENCIAS_PLANA"
  >("DIPTICO");
  const [manTarjetaMusicaUrl, setManTarjetaMusicaUrl] = useState<string>("");
  const [manTarjetaConfidencial, setManTarjetaConfidencial] = useState<boolean>(false);
  const [manColores, setManColores] = useState<string>("");
  const [manExtras, setManExtras] = useState<string>("");
  const [manObservaciones, setManObservaciones] = useState<string>("");
  const [manTotalUsd, setManTotalUsd] = useState<string>("");
  const [clientesCredito, setClientesCredito] = useState<ClienteCreditoCxC[]>([]);
  const [manClienteCreditoId, setManClienteCreditoId] = useState<string>("");
  const [manACredito, setManACredito] = useState<boolean>(false);
  const [guardandoManual, setGuardandoManual] = useState<boolean>(false);
  // Aviso de pedido parecido ya mostrado para estos datos: al guardar de nuevo, se crea igual.
  const firmaSimilaresAvisadaRef = useRef<string>("");

  // Modal de edición rápida de un pedido antes o después de enviarlo
  const [ordenEditando, setOrdenEditando] = useState<OrdenTrabajoTaller | null>(null);
  const [editModoHorario, setEditModoHorario] =
    useState<ModoSelectorHorarioEntrega>("A) 09:00 - 13:00");
  const [editHoraExacta, setEditHoraExacta] = useState<string>("10:30");
  const [errorModalOrden, setErrorModalOrden] = useState<string | null>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState<boolean>(false);

  // Eliminación lógica (Staff) y definitiva (Solo Administrador)
  const [ordenAEliminar, setOrdenAEliminar] = useState<OrdenTrabajoTaller | null>(null);
  const [motivoEliminacion, setMotivoEliminacion] = useState<string>("");
  const [textoConfirmacionEliminacion, setTextoConfirmacionEliminacion] = useState<string>("");
  const [procesandoEliminacion, setProcesandoEliminacion] = useState<boolean>(false);
  const [mostrarControlTv, setMostrarControlTv] = useState<boolean>(false);

  const esAdminEstricto = useMemo(() => {
    if (typeof datos.esAdminEstricto === "boolean") return datos.esAdminEstricto;
    return datos.rolOperativo === "SUPERADMIN" || datos.rolOperativo === "ADMINISTRADOR";
  }, [datos.esAdminEstricto, datos.rolOperativo]);

  const puedeEliminarLogico = useMemo(() => {
    if (typeof datos.puedeEliminarLogico === "boolean") return datos.puedeEliminarLogico;
    return (
      esAdminEstricto ||
      datos.rolOperativo === "OPERADOR" ||
      datos.rolOperativo === "VENTAS"
    );
  }, [datos.puedeEliminarLogico, datos.rolOperativo, esAdminEstricto]);

  const ordenesEliminadas = useMemo(
    () => (esAdminEstricto && Array.isArray(datos.ordenesEliminadas) ? datos.ordenesEliminadas : []),
    [esAdminEstricto, datos.ordenesEliminadas]
  );

  const emitirBroadcastTaller = useCallback(
    async (evento: { codigo: string; resumen: string; esExequiales?: boolean }) => {
      try {
        const supabase = crearClienteNavegador();
        const ch = supabase.channel(`eco-taller-${negNorm}`);
        await ch.subscribe();
        await ch.send({
          type: "broadcast",
          event: "nuevo_pedido_taller",
          payload: {
            ...evento,
            emitidoEn: new Date().toISOString(),
          },
        });
        void supabase.removeChannel(ch);
      } catch {
        // Ignorar si no hay canal activo
      }
    },
    [negNorm]
  );

  const recargarDatos = useCallback(
    async (_silencioso = false) => {
      void _silencioso;
      setErrorMsg(null);
      const res = await obtenerConsolaTallerYDespachoAction(negNorm);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setDatos(res.datos);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res.datos));
      } catch {
        // Ignorar cuota
      }
    },
    [negNorm, cacheKey]
  );

  useEffect(() => {
    let activo = true;
    obtenerClientesCreditoActivosAction(negNorm)
      .then((res) => {
        if (activo && res.ok) {
          setClientesCredito(res.clientes);
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [negNorm]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const leerPedidoUrl = () => {
      try {
        const sp = new URLSearchParams(window.location.search);
        const cod = (sp.get("pedido") || sp.get("codigo") || "").trim();
        if (cod) {
          setBusquedaPedidoUrl(cod);
          setFiltroBandeja("todos");
          setPestana("bandeja_envio");
        }
      } catch {
        // Ignorar
      }
    };
    leerPedidoUrl();
    window.addEventListener("eco:abrir-ruta-push", leerPedidoUrl);
    return () => window.removeEventListener("eco:abrir-ruta-push", leerPedidoUrl);
  }, []);

  useEffect(() => {
    if (!datosIniciales) {
      try {
        const guardado = localStorage.getItem(cacheKey);
        if (guardado) {
          const parsed = JSON.parse(guardado) as DatosConsolaTallerYDespacho;
          if (parsed && Array.isArray(parsed.ordenes)) {
            setDatos(parsed);
          }
        }
      } catch {
        // Ignorar
      }
      void recargarDatos(false);
    } else {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(datosIniciales));
      } catch {
        // Ignorar
      }
    }

    // Escuchar ubicación GPS en vivo de repartidores en ruta + cambios de estado
    const supabase = crearClienteNavegador();
    const canal = supabase
      .channel(`eco-taller-${negNorm}`)
      .on("broadcast", { event: "ubicacion_delivery_ruta" }, (payload) => {
        const p = (payload?.payload ?? {}) as {
          ordenTallerId?: string;
          entregaId?: string;
          proformaId?: string;
          enRuta?: boolean;
          lat?: number;
          lng?: number;
          repartidorNombre?: string;
          emitidoEn?: string;
        };
        setDatos((prev) => ({
          ...prev,
          ordenes: prev.ordenes.map((o) => {
            const coincide =
              (p.ordenTallerId && o.id === p.ordenTallerId) ||
              (p.entregaId && o.entregaId === p.entregaId) ||
              (p.proformaId && (o.proformaId === p.proformaId || o.id === p.proformaId));
            if (!coincide) return o;
            return {
              ...o,
              enRuta: Boolean(p.enRuta),
              repartidorNombre: p.repartidorNombre || o.repartidorNombre,
              rutaLatitud: p.lat ?? o.rutaLatitud,
              rutaLongitud: p.lng ?? o.rutaLongitud,
              rutaActualizadaEn: p.emitidoEn || new Date().toISOString(),
            };
          }),
        }));
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [datosIniciales, cacheKey, negNorm, recargarDatos]);

  useEffect(() => {
    let cancelado = false;
    obtenerConfiguracionLogisticaAction(negNorm)
      .then((cfg) => {
        if (!cancelado && Array.isArray(cfg?.sectoresReparto)) {
          setSectoresReparto(cfg.sectoresReparto);
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [negNorm]);

  const resolverSectorRepartoOrden = useCallback(
    (o: OrdenTrabajoTaller): { nombre: string; color: string } | null => {
      if (o.retiroEnLocal) return null;
      const explicito = String(o.sectorReparto ?? "").trim();
      if (explicito) {
        const match = sectoresReparto.find(
          (s) => s.nombre.toLowerCase() === explicito.toLowerCase()
        );
        return { nombre: explicito, color: match?.color ?? "#2563EB" };
      }
      if (sectoresReparto.length === 0) return null;
      const detectado = clasificarSectorReparto(
        sectoresReparto,
        extraerCoordenadasDeTexto(o.enlaceMapa),
        [o.ubicacionEntrega, o.salaServicio].filter(Boolean).join(" ")
      );
      return detectado ? { nombre: detectado.nombre, color: detectado.color } : null;
    },
    [sectoresReparto]
  );

  // Métricas rápidas
  const ordenesActivas = useMemo(
    () => datos.ordenes.filter((o) => o.estadoTaller !== "ANULADO"),
    [datos.ordenes]
  );
  const pendientesEnvio = useMemo(
    () => ordenesActivas.filter((o) => o.estadoTaller === "PENDIENTE_ENVIO"),
    [ordenesActivas]
  );
  const pendientesEnvioHoy = useMemo(
    () => pendientesEnvio.filter((o) => (o.fechaEntrega || "").slice(0, 10) <= hoyYmd),
    [pendientesEnvio, hoyYmd]
  );
  const enTallerActivas = useMemo(
    () =>
      ordenesActivas.filter((o) =>
        ["ENVIADO_TALLER", "EN_PREPARACION", "LISTO_ENTREGA"].includes(o.estadoTaller)
      ),
    [ordenesActivas]
  );
  const entregadasHistoricas = useMemo(
    () => ordenesActivas.filter((o) => esEntregaConfirmadaOrden(o)),
    [ordenesActivas]
  );

  const resolverClasif = useCallback((o: OrdenTrabajoTaller): ClasificacionOperativaPedido => {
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
  }, []);

  const abrirModalEditarOrden = useCallback(
    (o: OrdenTrabajoTaller) => {
      const clasif = resolverClasif(o);
      const esExeq = clasif === "EXEQUIALES";
      const horarioIni = resolverEstadoInicialHorario({
        franjaHoraria: o.franjaHoraria,
        horaEspecifica: o.horaEspecifica,
        esExequiales: esExeq,
      });
      setErrorModalOrden(null);
      setEditModoHorario(horarioIni.modo);
      // El campo de hora es uno solo: en Exequiales es la hora límite (fin de la franja)
      const rangoIni = horarioIni.horaExacta ? parsearRangoPersonalizadoHorario(horarioIni.horaExacta) : null;
      setEditHoraExacta(rangoIni ? (esExeq ? rangoIni.fin : rangoIni.inicio) : "10:30");
      setOrdenEditando({
        ...o,
        clasificacionPedido: clasif,
        destinatarioFallecido:
          esExeq && esNombreFallecidoPendiente(o.destinatarioFallecido)
            ? ""
            : o.destinatarioFallecido,
      });
    },
    [resolverClasif]
  );

  const conteosClasificacion = useMemo(() => {
    const m: Partial<Record<ClasificacionOperativaPedido, number>> = {};
    for (const o of ordenesActivas) {
      const c = resolverClasif(o);
      m[c] = (m[c] ?? 0) + 1;
    }
    return m;
  }, [ordenesActivas, resolverClasif]);

  const conteosSectores = useMemo(() => {
    const mapa = new Map<string, { nombre: string; color: string; total: number }>();
    let sinSector = 0;
    for (const o of ordenesActivas) {
      if (filtroClasificacion !== "TODOS" && resolverClasif(o) !== filtroClasificacion) continue;
      if (o.retiroEnLocal) continue;
      const sec = resolverSectorRepartoOrden(o);
      if (!sec) {
        sinSector += 1;
        continue;
      }
      const prev = mapa.get(sec.nombre);
      if (prev) prev.total += 1;
      else mapa.set(sec.nombre, { nombre: sec.nombre, color: sec.color, total: 1 });
    }
    const lista = Array.from(mapa.values()).sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
    return { lista, sinSector };
  }, [ordenesActivas, filtroClasificacion, resolverClasif, resolverSectorRepartoOrden]);

  const filasFiltradas = useMemo(() => {
    if (filtroBandeja === "eliminados") {
      if (!esAdminEstricto) return [];
      return ordenesEliminadas.filter((o) => {
        if (filtroClasificacion !== "TODOS" && resolverClasif(o) !== filtroClasificacion) {
          return false;
        }
        return true;
      });
    }
    return ordenesActivas
      .filter((o) => {
        if (filtroClasificacion !== "TODOS" && resolverClasif(o) !== filtroClasificacion) {
          return false;
        }
        if (filtroSectorReparto !== "TODOS") {
          const sec = resolverSectorRepartoOrden(o);
          if (filtroSectorReparto === "SIN_SECTOR") {
            if (o.retiroEnLocal || sec) return false;
          } else if (sec?.nombre !== filtroSectorReparto) {
            return false;
          }
        }
        const f = (o.fechaEntrega || "").slice(0, 10);
        const entregada = esEntregaConfirmadaOrden(o);
        if (filtroBandeja === "por_enviar") return o.estadoTaller === "PENDIENTE_ENVIO";
        if (filtroBandeja === "hoy") return f === hoyYmd && !entregada;
        if (filtroBandeja === "futuros") return f > hoyYmd && !entregada;
        if (filtroBandeja === "ya_en_taller") {
          return ["ENVIADO_TALLER", "EN_PREPARACION", "LISTO_ENTREGA"].includes(o.estadoTaller);
        }
        if (filtroBandeja === "entregados") return entregada;
        return true;
      })
      .sort((a, b) =>
        compararPedidosPorHorarioEntrega(a, b, {
          respetarPrioridadManual: true,
          hoyYmd,
          enviarHechosAlFinal: true,
        })
      );
  }, [
    ordenesActivas,
    ordenesEliminadas,
    esAdminEstricto,
    filtroBandeja,
    filtroClasificacion,
    filtroSectorReparto,
    resolverClasif,
    resolverSectorRepartoOrden,
    hoyYmd,
  ]);

  const handleConfirmarEliminacion = useCallback(
    async (definitivo: boolean) => {
      if (!ordenAEliminar) return;
      if (!validarTextoConfirmacionEliminacion(textoConfirmacionEliminacion, ordenAEliminar.codigo)) {
        setErrorMsg(`Escribe "Eliminar" o "${ordenAEliminar.codigo}" para confirmar.`);
        return;
      }
      if (definitivo && !esAdminEstricto) {
        setErrorMsg("Solo el administrador puede eliminar pedidos de forma definitiva.");
        return;
      }
      setProcesandoEliminacion(true);
      setErrorMsg(null);
      setMensajeExito(null);

      const res = await eliminarPedidoOperativoAction({
        negocio: negNorm,
        ordenTallerId: ordenAEliminar.id,
        proformaId: ordenAEliminar.proformaId ?? null,
        entregaId: ordenAEliminar.entregaId ?? null,
        motivo: motivoEliminacion,
        definitivo,
      });

      setProcesandoEliminacion(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setMensajeExito(
        res.modo === "DEFINITIVO"
          ? `🗑️ Pedido ${ordenAEliminar.codigo} eliminado definitivamente de la base de datos.`
          : `🗑️ Pedido ${ordenAEliminar.codigo} enviado a Papelera (solo visible para Administrador).`
      );
      setOrdenAEliminar(null);
      setMotivoEliminacion("");
      setTextoConfirmacionEliminacion("");
      await recargarDatos(true);
    },
    [ordenAEliminar, textoConfirmacionEliminacion, esAdminEstricto, negNorm, motivoEliminacion, recargarDatos]
  );

  const handleRestaurarOrden = useCallback(
    async (o: OrdenTrabajoTaller) => {
      if (!esAdminEstricto) return;
      setIdProcesando(o.id);
      setErrorMsg(null);
      setMensajeExito(null);
      const res = await restaurarPedidoEliminadoAction({
        negocio: negNorm,
        ordenTallerId: o.id,
        proformaId: o.proformaId ?? null,
        entregaId: o.entregaId ?? null,
      });
      setIdProcesando(null);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setMensajeExito(`♻️ Pedido ${o.codigo} restaurado correctamente a la bandeja activa.`);
      await recargarDatos(true);
    },
    [esAdminEstricto, negNorm, recargarDatos]
  );

  const handleEnviarIdsATaller = useCallback(
    async (ids: string[], resumenNotif?: string) => {
      if (ids.length === 0) return;
      if (ids.length === 1) setIdProcesando(ids[0]!);
      else setEnviandoLote(true);
      setErrorMsg(null);
      setMensajeExito(null);

      const res = await enviarPedidosATallerAction({
        negocio: negNorm,
        ordenesIds: ids,
      });

      setIdProcesando(null);
      setEnviandoLote(false);

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setSeleccionadosIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });

      void emitirBroadcastTaller({
        codigo: res.codigos.join(", "),
        resumen: resumenNotif || `${res.enviados} pedido(s) validados para elaboración`,
      });

      setMensajeExito(
        `✅ ${res.enviados} pedido(s) enviado(s) a Taller (${res.codigos.join(", ")}). El Taller recibió la notificación.`
      );
      await recargarDatos(true);
    },
    [negNorm, emitirBroadcastTaller, recargarDatos]
  );

  const handleGuardarLlamadaExequiales = async (e: React.FormEvent) => {
    e.preventDefault();
    const resumenProd =
      exeqOpcionProd === "OTROS"
        ? exeqProdLibre.trim() || "Arreglo exequial especial"
        : exeqOpcionProd;

    if (!exeqHora.trim()) {
      setErrorMsg("Indica la hora máxima de entrega.");
      return;
    }

    const horarioExeq = construirValoresHorarioGuardar("HORA_EXACTA", exeqHora);
    const solicitaFinal = exeqSolicita.trim() || "Exequiales IESS";
    const salaFinal = exeqSala.trim();
    const etiquetaSala = salaFinal || "Capilla / Oficina";

    setGuardandoExeq(true);
    setErrorMsg(null);
    setMensajeExito(null);

    const res = await crearOActualizarPedidoOperadorAction({
      negocio: negNorm,
      origenTipo: "EXEQUIALES_LLAMADA",
      clasificacionPedido: "EXEQUIALES",
      enviarATaller: true,
      fechaEntrega: exeqFechaEntrega || hoyYmd,
      fechaElaboracion: hoyYmd,
      franjaHoraria: horarioExeq.franjaHoraria ?? undefined,
      horaEspecifica: exeqHora.trim(),
      productoResumen: resumenProd,
      items: [{ descripcion: resumenProd, cantidad: 1 }],
      clienteSolicita: solicitaFinal,
      destinatarioFallecido: exeqFallecido.trim(),
      salaServicio: salaFinal || undefined,
      ubicacionEntrega: "Exequiales",
      observaciones: exeqNotas.trim() || undefined,
    });

    setGuardandoExeq(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    void emitirBroadcastTaller({
      codigo: res.codigo,
      resumen: `${resumenProd} · ${etiquetaSala} · Máx ${exeqHora.trim()}`,
      esExequiales: true,
    });

    setExeqFallecido("");
    setExeqNotas("");
    setMensajeExito(
      `🕯️ Orden Exequiales ${res.codigo} enviada directo a Taller (${resumenProd} · ${etiquetaSala} · Máx ${exeqHora.trim()}). Ya quedó lista en Entregas Exequiales.`
    );
    await recargarDatos(true);
    setFiltroBandeja("todos");
    setPestana("bandeja_envio");
  };

  const handleAgregarItemCatalogo = () => {
    if (!manSkuSeleccionado) return;
    const encontrado = datos.productosCatalogo.find(
      (p) => `${p.productoId}::${p.sku}` === manSkuSeleccionado
    );
    if (!encontrado) return;
    const cant = Math.max(1, Number(manCantidadSel) || 1);
    const desc =
      encontrado.varianteNombre && encontrado.varianteNombre !== "Estándar"
        ? `${encontrado.productoNombre} (${encontrado.varianteNombre})`
        : encontrado.productoNombre;

    setManItems((prev) => {
      const next = [
        ...prev,
        {
          productoId: encontrado.productoId,
          sku: encontrado.sku,
          descripcion: desc,
          cantidad: cant,
          precioUnitario: encontrado.pvp,
        },
      ];
      const suma = next.reduce((acc, it) => acc + (it.precioUnitario ?? 0) * it.cantidad, 0);
      if (suma > 0) setManTotalUsd(suma.toFixed(2));
      return next;
    });
    setManSkuSeleccionado("");
    setManCantidadSel(1);
  };

  const guardarPedidoManual = async (enviarAhora: boolean) => {
    const listaAcumulada: ItemOrdenTaller[] = [...manItems];

    // Si el usuario seleccionó un producto en el desplegable sin pulsar "+ Agregar", incluirlo automáticamente
    if (manSkuSeleccionado) {
      const encontrado = datos.productosCatalogo.find(
        (p) => `${p.productoId}::${p.sku}` === manSkuSeleccionado
      );
      if (encontrado) {
        const cant = Math.max(1, Number(manCantidadSel) || 1);
        const descBase =
          encontrado.varianteNombre && encontrado.varianteNombre !== "Estándar"
            ? `${encontrado.productoNombre} (${encontrado.varianteNombre})`
            : encontrado.productoNombre;
        const notaDetalle = manDetalleLibre.trim();
        listaAcumulada.push({
          productoId: encontrado.productoId,
          sku: encontrado.sku,
          descripcion: notaDetalle ? `${descBase} — ${notaDetalle}` : descBase,
          cantidad: cant,
          precioUnitario: encontrado.pvp,
        });
      }
    } else if (manDetalleLibre.trim()) {
      if (listaAcumulada.length === 0) {
        listaAcumulada.push({ descripcion: manDetalleLibre.trim(), cantidad: 1 });
      } else {
        const ultimoIdx = listaAcumulada.length - 1;
        const ultimo = listaAcumulada[ultimoIdx];
        if (ultimo) {
          listaAcumulada[ultimoIdx] = {
            ...ultimo,
            descripcion: `${ultimo.descripcion} — ${manDetalleLibre.trim()}`,
          };
        }
      }
    }

    const listaFinal = listaAcumulada;

    if (listaFinal.length === 0) {
      setErrorMsg("Agrega al menos un producto del catálogo o escribe el detalle del arreglo.");
      return;
    }
    if (!manFechaEntrega) {
      setErrorMsg("Selecciona la Fecha de Entrega del pedido.");
      return;
    }
    if (manClasificacion === "EXEQUIALES" && esNombreFallecidoPendiente(manDestinatario)) {
      setErrorMsg(
        "En pedidos de Exequiales, el nombre de la Persona Fallecida (Destinatario) es requerido."
      );
      return;
    }
    if (!manCliente.trim() && !manDestinatario.trim()) {
      setErrorMsg("Ingresa el nombre del comprador o destinatario.");
      return;
    }
    if (manModoHorario === "HORA_EXACTA" && !manHoraPuntual.trim()) {
      setErrorMsg("Selecciona la hora exacta de entrega.");
      return;
    }

    const esManExeq = manClasificacion === "EXEQUIALES";
    const horarioManual = construirValoresHorarioGuardar(manModoHorario, manHoraPuntual, {
      esExequiales: esManExeq,
    });

    setGuardandoManual(true);
    setErrorMsg(null);
    setMensajeExito(null);

    const sumaItems = listaFinal.reduce(
      (acc, it) => acc + (it.precioUnitario ?? 0) * it.cantidad,
      0
    );
    const totalCalculado = Number(manTotalUsd) || sumaItems || 0;
    const resumen = listaFinal.map((i) => `${i.cantidad}x ${i.descripcion}`).join(" + ");

    const esOrdenManCredito = !esManExeq && manACredito && Boolean(manClienteCreditoId);

    // Posible duplicado: misma fecha y además misma hora, ubicación o tarjeta que otro pedido.
    const ubicacionManual = esManExeq
      ? "Exequiales"
      : manRetiroLocal
        ? "Retiro en Tienda"
        : manDireccion.trim();
    const firmaSimilares = [
      manFechaEntrega,
      horarioManual.franjaHoraria ?? "",
      horarioManual.horaEspecifica ?? "",
      ubicacionManual,
      manEnlaceMapa.trim(),
      manDedicatoria.trim(),
      resumen,
    ].join("|");
    if (firmaSimilaresAvisadaRef.current !== firmaSimilares) {
      const resSim = await buscarPedidosSimilaresAction({
        negocio: negNorm,
        fechaEntrega: manFechaEntrega,
        franjaHoraria: horarioManual.franjaHoraria ?? null,
        horaEspecifica: horarioManual.horaEspecifica ?? null,
        ubicacion: manRetiroLocal ? null : ubicacionManual,
        enlaceMapa: esManExeq ? null : manEnlaceMapa.trim() || null,
        dedicatoria: esManExeq ? null : manDedicatoria.trim() || null,
        telefono: esManExeq ? null : manTelefono.trim() || null,
        producto: resumen,
      });
      if (resSim.ok && resSim.similares.length > 0) {
        firmaSimilaresAvisadaRef.current = firmaSimilares;
        setGuardandoManual(false);
        setErrorMsg(
          `⚠️ Ya hay un pedido parecido: ${resSim.similares
            .slice(0, 3)
            .map((x) => x.resumen)
            .join("; ")}. Si es otro pedido distinto, presione Guardar de nuevo.`
        );
        return;
      }
    }

    const res = await crearOActualizarPedidoOperadorAction({
      negocio: negNorm,
      origenTipo: esManExeq ? "EXEQUIALES_LLAMADA" : "MANUAL_ADMIN",
      clasificacionPedido: manClasificacion,
      similaresConfirmados: firmaSimilaresAvisadaRef.current === firmaSimilares,
      enviarATaller: enviarAhora,
      fechaEntrega: manFechaEntrega,
      fechaElaboracion: enviarAhora ? hoyYmd : undefined,
      franjaHoraria: horarioManual.franjaHoraria ?? undefined,
      horaEspecifica: horarioManual.horaEspecifica ?? undefined,
      productoResumen: resumen,
      items: listaFinal,
      clienteId: esOrdenManCredito ? manClienteCreditoId : null,
      clienteSolicita: manCliente.trim() || manDestinatario.trim(),
      clienteTelefono: esManExeq ? undefined : manTelefono.trim() || undefined,
      destinatarioFallecido: manDestinatario.trim() || manCliente.trim(),
      salaServicio:
        esManExeq && manSalaServicio.trim() ? manSalaServicio.trim() : undefined,
      ubicacionEntrega: esManExeq
        ? "Exequiales"
        : manRetiroLocal
          ? "Retiro en Tienda"
          : manDireccion.trim(),
      enlaceMapa: esManExeq ? undefined : manEnlaceMapa.trim() || undefined,
      retiroEnLocal: esManExeq ? false : manRetiroLocal,
      dedicatoria: esManExeq ? undefined : manDedicatoria.trim() || undefined,
      tarjetaTipo:
        esManExeq || manClasificacion === "CONDOLENCIAS"
          ? "CONDOLENCIAS_PLANA"
          : manTarjetaTipo,
      tarjetaMusicaUrl:
        !esManExeq && manClasificacion !== "CONDOLENCIAS" && manTarjetaTipo === "SOLO_DIGITAL"
          ? manTarjetaMusicaUrl.trim() || undefined
          : undefined,
      tarjetaConfidencial: manTarjetaConfidencial,
      colores: manColores.trim() || undefined,
      extras: manExtras.trim() || undefined,
      observaciones: manObservaciones.trim() || undefined,
      totalUsd: totalCalculado,
      ...(esOrdenManCredito
        ? { estadoPago: "CREDITO_PENDIENTE", metodoPago: "CREDITO" }
        : {}),
    });

    setGuardandoManual(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    if (enviarAhora) {
      void emitirBroadcastTaller({
        codigo: res.codigo,
        resumen: `${resumen} · Entrega ${manFechaEntrega} (${formatearHorarioEntregaOrden({
          franjaHoraria: horarioManual.franjaHoraria,
          horaEspecifica: horarioManual.horaEspecifica,
          esExequiales: esManExeq,
        })})`,
        esExequiales: esManExeq,
      });
    }

    setManItems([]);
    setManSkuSeleccionado("");
    setManCantidadSel(1);
    setManColores("");
    setManExtras("");
    setManDetalleLibre("");
    setManHoraPuntual("10:30");
    setManSalaServicio("");
    setManCliente("");
    setManTelefono("");
    setManDestinatario("");
    setManDireccion("");
    setManEnlaceMapa("");
    setManDedicatoria("");
    setManObservaciones("");
    setManTotalUsd("");
    setManClienteCreditoId("");
    setManACredito(false);
    setMensajeExito(
      enviarAhora
        ? `Pedido ${res.codigo} cargado y enviado a Taller (Entrega: ${manFechaEntrega}).`
        : `Pedido ${res.codigo} guardado para entrega el ${manFechaEntrega}. Queda listo en bandeja para enviarlo a Taller en el día correspondiente.`
    );
    await recargarDatos(true);
    setFiltroBandeja(enviarAhora ? "todos" : "por_enviar");
    setPestana("bandeja_envio");
  };

  const handleGuardarEdicionModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ordenEditando) return;

    const clasifEdicion = resolverClasif(ordenEditando);
    const esExeq = clasifEdicion === "EXEQUIALES";
    if (esExeq && esNombreFallecidoPendiente(ordenEditando.destinatarioFallecido)) {
      setErrorModalOrden(
        "En pedidos de Exequiales, el nombre de la Persona Fallecida (Destinatario) es requerido."
      );
      return;
    }
    if (editModoHorario === "HORA_EXACTA" && !editHoraExacta.trim()) {
      setErrorModalOrden("Selecciona la hora exacta de entrega.");
      return;
    }

    const horarioFinal = construirValoresHorarioGuardar(editModoHorario, editHoraExacta, {
      esExequiales: esExeq,
    });

    setGuardandoEdicion(true);
    setErrorModalOrden(null);
    setErrorMsg(null);

    const res = await crearOActualizarPedidoOperadorAction({
      negocio: negNorm,
      ordenId: ordenEditando.id,
      origenTipo: ordenEditando.origenTipo,
      clasificacionPedido: clasifEdicion,
      enviarATaller: ordenEditando.estadoTaller !== "PENDIENTE_ENVIO",
      fechaEntrega: ordenEditando.fechaEntrega,
      franjaHoraria: horarioFinal.franjaHoraria ?? "",
      horaEspecifica: horarioFinal.horaEspecifica ?? "",
      productoResumen: ordenEditando.productoResumen,
      items: ordenEditando.items,
      clienteSolicita: ordenEditando.clienteSolicita,
      clienteTelefono: esExeq ? "" : ordenEditando.clienteTelefono,
      destinatarioFallecido: ordenEditando.destinatarioFallecido.trim(),
      salaServicio: esExeq ? ordenEditando.salaServicio ?? "" : "",
      ubicacionEntrega: esExeq
        ? "Exequiales"
        : ordenEditando.retiroEnLocal
          ? "Retiro en Tienda"
          : ordenEditando.ubicacionEntrega,
      sectorReparto:
        esExeq || ordenEditando.retiroEnLocal ? "" : ordenEditando.sectorReparto ?? "",
      enlaceMapa: esExeq ? "" : ordenEditando.enlaceMapa ?? "",
      retiroEnLocal: esExeq ? false : ordenEditando.retiroEnLocal,
      dedicatoria: esExeq ? "" : ordenEditando.dedicatoria ?? "",
      tarjetaTipo: clasifEdicion === "CONDOLENCIAS" ? "CONDOLENCIAS_PLANA" : undefined,
      colores: ordenEditando.colores ?? "",
      extras: ordenEditando.extras ?? "",
      observaciones: ordenEditando.observaciones ?? "",
    });

    setGuardandoEdicion(false);
    if (!res.ok) {
      setErrorModalOrden(res.error);
      return;
    }

    setOrdenEditando(null);
    setMensajeExito(`Datos del pedido ${res.codigo} actualizados.`);
    await recargarDatos(true);
  };

  const toggleSeleccion = useCallback((id: string) => {
    setSeleccionadosIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleAsignarRepartidor = useCallback(
    async (orden: OrdenTrabajoTaller, repartidorId: string) => {
      const rep = (datos.repartidoresNegocio ?? []).find((r) => r.usuarioId === repartidorId);
      setIdProcesando(orden.id);
      const res = await asignarRepartidorEntregaAction({
        negocio: negNorm,
        ordenTallerId: orden.id,
        entregaId: orden.entregaId ?? null,
        repartidorId: repartidorId || null,
        repartidorNombre: rep?.nombre ?? null,
        repartidorTipo: rep?.modalidad ?? null,
      });
      setIdProcesando(null);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setDatos((prev) => ({
        ...prev,
        ordenes: prev.ordenes.map((o) =>
          o.id === orden.id
            ? {
                ...o,
                repartidorId: res.repartidorId,
                repartidorNombre: res.repartidorNombre,
                repartidorTipo: res.repartidorTipo,
              }
            : o
        ),
      }));
      setMensajeExito(
        res.repartidorNombre
          ? `🛵 Pedido ${orden.codigo} asignado a ${res.repartidorNombre} (${res.repartidorTipo === "EXTERNO" ? "Subcontratado" : "Interno"}).`
          : `Asignación de repartidor retirada en ${orden.codigo}.`
      );
    },
    [datos.repartidoresNegocio, negNorm]
  );

  const columnasBandeja = useMemo<ColumnaDataGrid<OrdenTrabajoTaller>[]>(
    () => [
      {
        id: "sel",
        encabezado: "✓",
        valor: (o) => (seleccionadosIds.has(o.id) ? "1" : "0"),
        render: (o) =>
          o.estadoTaller === "PENDIENTE_ENVIO" ? (
            <input
              type="checkbox"
              checked={seleccionadosIds.has(o.id)}
              onChange={() => toggleSeleccion(o.id)}
              aria-label={`Seleccionar ${o.codigo}`}
              style={{ width: "16px", height: "16px", cursor: "pointer" }}
            />
          ) : (
            <span style={{ color: "var(--ct-2f4737, #2F4737)", fontWeight: 800 }}>✓</span>
          ),
      },
      {
        id: "fecha_entrega",
        encabezado: "Fecha Entrega y Horario",
        valor: (o) => `${o.fechaEntrega} ${o.franjaHoraria || o.horaEspecifica || ""}`,
        render: (o) => {
          const infoFecha = formatearFechaEntregaHumana(o.fechaEntrega, hoyYmd);
          const esHoy = infoFecha.horizonte === "HOY";
          const esManana = infoFecha.horizonte === "MANANA";
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              <span
                style={{
                  alignSelf: "flex-start",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  fontSize: "0.73rem",
                  fontWeight: 800,
                  background: esHoy ? "var(--cf-f2f6f3, #F2F6F3)" : esManana ? "var(--cf-efece6, #EFECE6)" : "var(--cf-f4f2ee, #F4F2EE)",
                  color: esHoy ? "var(--ct-2f4737, #2F4737)" : esManana ? "var(--ct-221e1b, #221E1B)" : "var(--ct-57524c, #57524C)",
                }}
              >
                📅 {infoFecha.etiquetaPrincipal}
              </span>
              <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
                ⏰{" "}
                {formatearHorarioEntregaOrden({
                  franjaHoraria: o.franjaHoraria,
                  horaEspecifica: o.horaEspecifica,
                  esExequiales: resolverClasif(o) === "EXEQUIALES",
                })}
              </span>
            </div>
          );
        },
      },
      {
        id: "pedido",
        encabezado: "Pedido / Clasificación / Producto",
        valor: (o) => `${o.codigo} ${resolverClasif(o)} ${o.productoResumen} ${o.origenTipo}`,
        render: (o) => {
          const clasif = resolverClasif(o);
          const confirmada = esEntregaConfirmadaOrden(o);
          const fotoRefOrden = o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl);
          const fotoRefUrl =
            fotoRefOrden?.fotoReferenciaUrl ||
            fotoRefOrden?.imagenUrl ||
            o.fotoReferenciaUrl ||
            null;
          return (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", maxWidth: "350px" }}>
              {fotoRefUrl && (
                <a
                  href={fotoRefUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Ver foto de referencia para Taller"
                  onClick={(e) => e.stopPropagation()}
                  style={{ flexShrink: 0, display: "block" }}
                >
                  <img
                    src={fotoRefUrl}
                    alt={`Referencia ${o.codigo}`}
                    style={{
                      width: "40px",
                      height: "40px",
                      objectFit: "cover",
                      borderRadius: "7px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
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
                    opaco={confirmada}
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
                </div>
                <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ct-221e1b, #221E1B)" }}>
                  {o.productoResumen}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "cliente_destino",
        encabezado: "Solicita / Destinatario / Dirección",
        valor: (o) => {
          const sec = resolverSectorRepartoOrden(o);
          return `${o.clienteSolicita} ${o.destinatarioFallecido} ${o.salaServicio || ""} ${sec?.nombre || ""} ${o.ubicacionEntrega || ""}`;
        },
        render: (o) => {
          const esExeq = resolverClasif(o) === "EXEQUIALES";
          const sec = resolverSectorRepartoOrden(o);
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px", maxWidth: "270px" }}>
              <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                {esExeq
                  ? `Solicita: ${o.clienteSolicita}`
                  : o.destinatarioFallecido || o.clienteSolicita}
              </span>
              {sec && !o.retiroEnLocal && (
                <span
                  style={{
                    alignSelf: "flex-start",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "1px 8px",
                    borderRadius: "999px",
                    background: `${sec.color}18`,
                    border: `1px solid ${sec.color}`,
                    color: "var(--ct-1f1c19, #1F1C19)",
                    fontSize: "0.69rem",
                    fontWeight: 800,
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: "7px",
                      height: "7px",
                      borderRadius: "999px",
                      background: sec.color,
                      flexShrink: 0,
                    }}
                  />
                  <span>{sec.nombre}</span>
                </span>
              )}
              {esExeq ? (
                <>
                  <span style={{ fontSize: "0.74rem", color: "var(--ct-3a3530, #3A3530)", fontWeight: 700 }}>
                    Fallecido: {o.destinatarioFallecido || "Pendiente registrar"}
                  </span>
                  <span style={{ fontSize: "0.72rem", color: "var(--ct-57524c, #57524C)" }}>
                    Sala: {o.salaServicio || "Por confirmar"}
                  </span>
                </>
              ) : (
                <span style={{ fontSize: "0.73rem", color: "var(--ct-847d74, #847D74)" }}>
                  {o.retiroEnLocal ? "Retiro en Tienda" : o.ubicacionEntrega || "Sin dirección"}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "pago_taller",
        encabezado: "Estado Taller / Delivery",
        valor: (o) => `${o.estadoPago || ""} ${o.estadoTaller} ${o.repartidorNombre || ""}`,
        render: (o) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "0.73rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
              Pago: {o.estadoPago || "APROBADA"}
              {o.totalUsd ? ` ($${o.totalUsd.toFixed(2)})` : ""}
            </span>
            <span
              style={{
                alignSelf: "flex-start",
                padding: "2px 8px",
                borderRadius: "999px",
                fontSize: "0.7rem",
                fontWeight: 700,
                background:
                  o.estadoTaller === "PENDIENTE_ENVIO"
                    ? "var(--cf-faf6ee, #FAF6EE)"
                    : o.estadoTaller === "LISTO_ENTREGA"
                      ? "var(--cf-f2f6f3, #F2F6F3)"
                      : o.estadoTaller === "EN_PREPARACION"
                        ? "var(--cf-f5efe3, #F5EFE3)"
                        : "var(--cf-efece6, #EFECE6)",
                color:
                  o.estadoTaller === "PENDIENTE_ENVIO"
                    ? "var(--ct-745622, #745622)"
                    : o.estadoTaller === "LISTO_ENTREGA"
                      ? "var(--ct-2f4737, #2F4737)"
                      : o.estadoTaller === "EN_PREPARACION"
                        ? "var(--ct-745622, #745622)"
                        : "var(--ct-3a3530, #3A3530)",
              }}
            >
              {o.estadoTaller === "PENDIENTE_ENVIO"
                ? "⏳ Pendiente Enviar"
                : o.estadoTaller === "ENVIADO_TALLER"
                  ? "📨 Enviado a Taller"
                  : o.estadoTaller === "EN_PREPARACION"
                    ? "🔨 En preparación"
                    : o.estadoTaller === "LISTO_ENTREGA"
                      ? "🟢 Listo para entrega"
                      : "✅ Entregado"}
            </span>

            {o.eliminadoEn ? (
              <div
                style={{
                  marginTop: "2px",
                  padding: "4px 7px",
                  borderRadius: "7px",
                  background: "var(--cf-faf2f2, #FAF2F2)",
                  border: "1px solid var(--cb-e5caca, #E5CACA)",
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                  fontSize: "0.7rem",
                }}
              >
                <div>
                  <strong>🗑️ Eliminado por:</strong> {o.eliminadoPorNombre || "Staff"}
                </div>
                <div style={{ color: "var(--ct-8a2e2e, #8A2E2E)" }}>
                  {new Date(o.eliminadoEn).toLocaleString("es-EC")}
                </div>
                {o.eliminadoMotivo ? (
                  <div style={{ fontStyle: "italic" }}>Motivo: {o.eliminadoMotivo}</div>
                ) : null}
              </div>
            ) : (
              !o.retiroEnLocal &&
              o.estadoTaller !== "ENTREGADO" &&
              (datos.repartidoresNegocio?.length ?? 0) > 0 && (
                <SelectConBuscador
                  value={o.repartidorId || ""}
                  onChange={(e) => void handleAsignarRepartidor(o, e.target.value)}
                  aria-label={`Asignar repartidor a ${o.codigo}`}
                  title="Asignar repartidor interno o subcontratado"
                  style={{
                    padding: "4px 7px",
                    borderRadius: "7px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    background: o.repartidorId ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-1f1c19, #1F1C19)",
                    maxWidth: "185px",
                  }}
                >
                  <option value="">🛵 Sin asignar</option>
                  {(datos.repartidoresNegocio ?? []).map((rep) => (
                    <option key={rep.usuarioId} value={rep.usuarioId}>
                      {rep.nombre} ({rep.modalidad === "EXTERNO" ? "Externo" : "Interno"})
                    </option>
                  ))}
                </SelectConBuscador>
              )
            )}

            {o.enRuta && o.rutaLatitud != null && o.rutaLongitud != null && (
              <a
                href={`https://www.google.com/maps?q=${o.rutaLatitud},${o.rutaLongitud}`}
                target="_blank"
                rel="noreferrer"
                title="Ver ubicación GPS en vivo del repartidor en ruta"
                style={{
                  alignSelf: "flex-start",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.69rem",
                  fontWeight: 800,
                  textDecoration: "none",
                }}
              >
                📍 En Ruta · GPS Vivo
              </a>
            )}
          </div>
        ),
      },
      {
        id: "acciones",
        encabezado: "Acciones",
        valor: (o) => o.estadoTaller,
        render: (o) => {
          const proc = idProcesando === o.id;
          if (o.eliminadoEn) {
            if (!esAdminEstricto) return null;
            return (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={proc}
                  onClick={() => void handleRestaurarOrden(o)}
                  title="Restaurar este pedido a la bandeja activa"
                  aria-label="Restaurar Pedido"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid #2F4737",
                    background: "var(--cf-f2f6f3, #F2F6F3)",
                    color: "var(--ct-2b4a36, #2B4A36)",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: proc ? "wait" : "pointer",
                  }}
                >
                  {proc ? <Loader2 size={12} /> : <RotateCcw size={12} />}
                  <span>Restaurar</span>
                </button>
                <button
                  type="button"
                  disabled={proc}
                  onClick={() => {
                    setMotivoEliminacion("");
                    setOrdenAEliminar(o);
                  }}
                  title="Eliminar definitivamente este pedido de la base de datos"
                  aria-label="Eliminar Definitivo"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#8A2E2E",
                    color: "#FFFFFF",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: proc ? "wait" : "pointer",
                  }}
                >
                  <Trash2 size={12} />
                  <span>Eliminar Definitivo</span>
                </button>
              </div>
            );
          }

          return (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {o.estadoTaller === "PENDIENTE_ENVIO" && (
                <button
                  type="button"
                  disabled={proc}
                  onClick={() => void handleEnviarIdsATaller([o.id], o.productoResumen)}
                  title="Validar datos y enviar este pedido al Taller"
                  aria-label="Enviar a Taller"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "6px 11px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#1F1C19",
                    color: "#FFFFFF",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    cursor: proc ? "wait" : "pointer",
                  }}
                >
                  {proc ? <Loader2 size={13} /> : <Send size={13} />}
                  <span>Enviar a Taller</span>
                </button>
              )}

              {resolverClasif(o) !== "EXEQUIALES" && (
                <button
                  type="button"
                  onClick={() => setOrdenParaImprimir(o)}
                  title="Imprimir o previsualizar tarjeta dedicatoria en Canon G3110"
                  aria-label="Imprimir Tarjeta"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border:
                      (o.tarjetaMetadata?.impresiones || 0) > 0
                        ? "1px solid #8F6A2E"
                        : "1px solid var(--cb-221e1b, #221E1B)",
                    background:
                      (o.tarjetaMetadata?.impresiones || 0) > 0 ? "var(--cf-faf6ee, #FAF6EE)" : "var(--cf-f4f2ee, #F4F2EE)",
                    color:
                      (o.tarjetaMetadata?.impresiones || 0) > 0 ? "var(--ct-745622, #745622)" : "var(--ct-3a3530, #3A3530)",
                    fontSize: "0.74rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Printer size={12} />
                  <span>
                    {(o.tarjetaMetadata?.impresiones || 0) > 0
                      ? `Tarjeta (x${o.tarjetaMetadata?.impresiones})`
                      : "Tarjeta"}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => abrirModalEditarOrden(o)}
                title="Modificar tipo de pedido, fecha, hora, sala o destinatario"
                aria-label="Editar Pedido"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "6px 9px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-57524c, #57524C)",
                  fontSize: "0.74rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <Edit3 size={12} />
                <span>Editar</span>
              </button>

              {puedeEliminarLogico && (
                <button
                  type="button"
                  onClick={() => {
                    setMotivoEliminacion("");
                    setOrdenAEliminar(o);
                  }}
                  title={
                    esAdminEstricto
                      ? "Enviar a Papelera o eliminar definitivamente"
                      : "Eliminar pedido (se enviará a Papelera)"
                  }
                  aria-label="Eliminar Pedido"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-e5caca, #E5CACA)",
                    background: "var(--cf-faf2f2, #FAF2F2)",
                    color: "var(--ct-8a2e2e, #8A2E2E)",
                    fontSize: "0.74rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={12} />
                  <span>Eliminar</span>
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
      seleccionadosIds,
      datos.repartidoresNegocio,
      resolverClasif,
      abrirModalEditarOrden,
      toggleSeleccion,
      handleEnviarIdsATaller,
      handleAsignarRepartidor,
      esAdminEstricto,
      puedeEliminarLogico,
      handleRestaurarOrden,
    ]
  );

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "0.78rem",
    fontWeight: 700,
    color: "var(--ct-57524c, #57524C)",
    marginBottom: "4px",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "9px 11px",
    borderRadius: "9px",
    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
    fontSize: "0.85rem",
    background: "var(--cf-ffffff, #FFFFFF)",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <style>{`
        @media (max-width: 640px) {
          .eco-ocultar-subtitulo-movil {
            display: none !important;
          }
        }
      `}</style>

      {/* DISEÑO COMPACTO (Tinkay): una sola fila de pestañas subrayadas + acción secundaria. */}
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
            aria-label="Vistas de envío al taller"
            style={{ display: "flex", gap: "2px", flexWrap: "wrap", minWidth: 0 }}
          >
            {(
              [
                { id: "bandeja_envio", etiqueta: "Por enviar", n: pendientesEnvio.length },
                { id: "exequiales_llamada", etiqueta: "Llamada exequiales", n: null },
                { id: "cargar_manual", etiqueta: "Pedido manual", n: null },
                {
                  id: "calendario",
                  etiqueta: "Calendario",
                  n: ordenesActivas.filter((o) => o.estadoTaller !== "ENTREGADO").length,
                },
              ] as Array<{ id: PestanaDespacho; etiqueta: string; n: number | null }>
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
          <div style={{ paddingBottom: "6px", flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setMostrarControlTv(true)}
              className="btn-responsive-accion"
              title="Ordenar prioridad #1/#2/#3 y controlar la pantalla del taller"
              aria-label="Prioridad y pantalla TV"
              style={{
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
                cursor: "pointer",
              }}
            >
              <Tv size={15} />
              <span className="btn-texto-responsive">Prioridad y TV</span>
            </button>
          </div>
        </div>
      )}

      {!disenoCompacto && (<>
      {/* Barra Principal de Navegación Operativa */}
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
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setMostrarControlTv(true)}
            title="Priorizar orden de elaboración #1/#2/#3 y controlar la Smart TV del Taller"
            aria-label="Prioridad y TV"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 13px",
              borderRadius: "10px",
              border: "1px solid var(--cb-d9c49b, #D9C49B)",
              background: "var(--cf-faf5eb, #FAF5EB)",
              color: "var(--ct-6e5222, #6E5222)",
              fontSize: "0.81rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Tv size={14} />
            <span>Prioridad y TV</span>
          </button>
          {(
            [
              {
                id: "bandeja_envio",
                icono: null,
                label: "📤 Validar y Enviar Ventas",
                badge: pendientesEnvio.length,
              },
              {
                id: "exequiales_llamada",
                icono: null,
                label: "🕯️ Exequiales",
                badge: null,
              },
              {
                id: "cargar_manual",
                icono: <Plus size={14} />,
                label: "Pedido Manual",
                badge: null,
              },
              {
                id: "calendario",
                icono: null,
                label: "📅 Calendario Entregas",
                badge: ordenesActivas.filter((o) => o.estadoTaller !== "ENTREGADO").length,
              },
            ] as Array<{
              id: PestanaDespacho;
              icono: React.ReactNode;
              label: string;
              badge: number | null;
            }>
          ).map((tab) => {
            const activa = pestana === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPestana(tab.id)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 13px",
                  borderRadius: "10px",
                  border: activa ? "1px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-e6e2da, #E6E2DA)",
                  background: activa ? "#1F1C19" : "var(--cf-f8f7f4, #F8F7F4)",
                  color: activa ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                  fontSize: "0.81rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {tab.icono}
                <span>{tab.label}</span>
                {tab.badge !== null && (
                  <span
                    style={{
                      padding: "1px 7px",
                      borderRadius: "999px",
                      fontSize: "0.7rem",
                      background: activa ? "rgba(255,255,255,0.22)" : "var(--cf-e6e2da, #E6E2DA)",
                      color: activa ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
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

      {mensajeExito && (
        <div
          style={{
            padding: "11px 14px",
            borderRadius: "10px",
            background: "var(--cf-f2f6f3, #F2F6F3)",
            border: "1px solid var(--cb-ceddd3, #CEDDD3)",
            color: "var(--ct-2b4a36, #2B4A36)",
            fontSize: "0.83rem",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <CheckCircle2 size={16} />
          <span>{mensajeExito}</span>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 1: BANDEJA DE VALIDACIÓN Y ENVÍO DIARIO A TALLER + CALENDARIO RESUMEN
      ===================================================================== */}
      {pestana === "bandeja_envio" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <CalendarioPedidosTaller
            ordenes={ordenesActivas}
            modo="despacho"
            vistaInicial="hoy"
            onEnviarATaller={(o) => void handleEnviarIdsATaller([o.id], o.productoResumen)}
            onEditarOrden={(o) => abrirModalEditarOrden(o)}
            onEliminarOrden={
              puedeEliminarLogico
                ? (o) => {
                    setMotivoEliminacion("");
                    setOrdenAEliminar(o);
                  }
                : undefined
            }
            idProcesando={idProcesando}
          />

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
              totalGeneral={ordenesActivas.length}
              compacta
            />

            {(conteosSectores.lista.length > 0 || conteosSectores.sinSector > 0) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                  Sector:
                </span>
                <button
                  type="button"
                  onClick={() => setFiltroSectorReparto("TODOS")}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border:
                      filtroSectorReparto === "TODOS"
                        ? "1.5px solid #221E1B"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background:
                      filtroSectorReparto === "TODOS"
                        ? "#221E1B"
                        : "var(--cf-ffffff, #FFFFFF)",
                    color:
                      filtroSectorReparto === "TODOS"
                        ? "#FFFFFF"
                        : "var(--ct-57524c, #57524C)",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Todos
                </button>
                {conteosSectores.lista.map((sec) => {
                  const activo = filtroSectorReparto === sec.nombre;
                  return (
                    <button
                      key={sec.nombre}
                      type="button"
                      onClick={() => setFiltroSectorReparto(activo ? "TODOS" : sec.nombre)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        border: activo
                          ? `1.5px solid ${sec.color}`
                          : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: activo ? `${sec.color}20` : "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-1f1c19, #1F1C19)",
                        fontSize: "0.72rem",
                        fontWeight: activo ? 800 : 600,
                        cursor: "pointer",
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "999px",
                          background: sec.color,
                        }}
                      />
                      <span>
                        {sec.nombre} ({sec.total})
                      </span>
                    </button>
                  );
                })}
                {conteosSectores.sinSector > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFiltroSectorReparto(
                        filtroSectorReparto === "SIN_SECTOR" ? "TODOS" : "SIN_SECTOR"
                      )
                    }
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      border:
                        filtroSectorReparto === "SIN_SECTOR"
                          ? "1.5px solid #64748B"
                          : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background:
                        filtroSectorReparto === "SIN_SECTOR"
                          ? "var(--cf-f4f2ee, #F4F2EE)"
                          : "var(--cf-ffffff, #FFFFFF)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Sin sector ({conteosSectores.sinSector})
                  </button>
                )}
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(
                  [
                    { id: "por_enviar", label: `Por Enviar (${pendientesEnvio.length})` },
                    {
                      id: "hoy",
                      label: `Entrega Hoy (${ordenesActivas.filter((o) => o.fechaEntrega === hoyYmd && !esEntregaConfirmadaOrden(o)).length})`,
                    },
                    {
                      id: "futuros",
                      label: `Mañana / Futuros (${ordenesActivas.filter((o) => o.fechaEntrega > hoyYmd && !esEntregaConfirmadaOrden(o)).length})`,
                    },
                    { id: "ya_en_taller", label: `En Taller (${enTallerActivas.length})` },
                    {
                      id: "entregados",
                      label: `Historial Entregados (${entregadasHistoricas.length})`,
                    },
                    { id: "todos", label: `Todos (${ordenesActivas.length})` },
                    ...(esAdminEstricto
                      ? [
                          {
                            id: "eliminados" as FiltroBandeja,
                            label: `🗑️ Papelera (${ordenesEliminadas.length})`,
                          },
                        ]
                      : []),
                  ] as Array<{ id: FiltroBandeja; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltroBandeja(f.id)}
                    style={{
                      padding: "6px 11px",
                      borderRadius: "999px",
                      border:
                        filtroBandeja === f.id ? "1px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: filtroBandeja === f.id ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-ffffff, #FFFFFF)",
                      color: filtroBandeja === f.id ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-57524c, #57524C)",
                      fontSize: "0.76rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {seleccionadosIds.size > 0 && (
                  <button
                    type="button"
                    disabled={enviandoLote}
                    onClick={() => void handleEnviarIdsATaller(Array.from(seleccionadosIds))}
                    title="Enviar los pedidos seleccionados al Taller"
                    aria-label="Enviar Selección"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "9px",
                      border: "none",
                      background: "#2F4737",
                      color: "#FFFFFF",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: enviandoLote ? "wait" : "pointer",
                    }}
                  >
                    {enviandoLote ? <Loader2 size={14} /> : <Send size={14} />}
                    <span>Enviar Selección ({seleccionadosIds.size})</span>
                  </button>
                )}

                {pendientesEnvioHoy.length > 0 && (
                  <button
                    type="button"
                    disabled={enviandoLote}
                    onClick={() =>
                      void handleEnviarIdsATaller(
                        pendientesEnvioHoy.map((x) => x.id),
                        `${pendientesEnvioHoy.length} pedido(s) de entrega Hoy`
                      )
                    }
                    title="Despachar a Taller todos los pedidos pendientes cuya entrega es hoy"
                    aria-label="Enviar Pedidos Hoy"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 14px",
                      borderRadius: "9px",
                      border: "none",
                      background: "#1F1C19",
                      color: "#FFFFFF",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: enviandoLote ? "wait" : "pointer",
                    }}
                  >
                    {enviandoLote ? <Loader2 size={14} /> : <Send size={14} />}
                    <span>Enviar Hoy ({pendientesEnvioHoy.length})</span>
                  </button>
                )}
              </div>
            </div>

            <DataGrid
              columnas={columnasBandeja}
              filas={filasFiltradas}
              idFila={(o) => o.id}
              nombreExportacion={`despacho-pedidos-taller-${negNorm}`}
              busquedaInicial={busquedaPedidoUrl}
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
                    fontSize: "0.8rem",
                  }}
                >
                  <div>
                    <strong>Detalle de Productos:</strong>
                    {(() => {
                      const fotoDet =
                        o.fotoReferenciaUrl ||
                        o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl)?.fotoReferenciaUrl ||
                        o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl)?.imagenUrl ||
                        null;
                      if (!fotoDet) return null;
                      return (
                        <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "8px" }}>
                          <a href={fotoDet} target="_blank" rel="noopener noreferrer" title="Abrir foto de referencia">
                            <img
                              src={fotoDet}
                              alt={`Referencia ${o.codigo}`}
                              style={{
                                width: "58px",
                                height: "58px",
                                objectFit: "cover",
                                borderRadius: "8px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                display: "block",
                              }}
                            />
                          </a>
                          <a
                            href={fotoDet}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: "0.74rem", fontWeight: 700, color: "#2563EB", textDecoration: "none" }}
                          >
                            Ver foto referencia ↗
                          </a>
                        </div>
                      );
                    })()}
                    <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>
                      {o.items.map((it, idx) => (
                        <li key={idx}>
                          {it.cantidad}× {it.descripcion}
                        </li>
                      ))}
                    </ul>
                    {o.conversacionId && (
                      <div style={{ marginTop: "7px" }}>
                        <a
                          href={`/panel/conversaciones?chat=${encodeURIComponent(o.conversacionId)}`}
                          title="Abrir historial del chat vinculado"
                          aria-label="Ver chat"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "4px 9px",
                            borderRadius: "7px",
                            border: "1px solid #1E7E45",
                            background: "#ECFDF3",
                            color: "#14532D",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            textDecoration: "none",
                          }}
                        >
                          <MessageSquare size={12} />
                          <span>Ver chat</span>
                        </a>
                      </div>
                    )}
                    {resolverClasif(o) !== "EXEQUIALES" && o.dedicatoria && (
                      <div style={{ marginTop: "6px", color: "var(--ct-745622, #745622)" }}>
                        💌 <strong>Dedicatoria:</strong> {o.dedicatoria}
                      </div>
                    )}
                  </div>
                  <div>
                    <div>
                      <strong>{resolverClasif(o) === "EXEQUIALES" ? "Solicita:" : "Comprador:"}</strong>{" "}
                      {o.clienteSolicita}{" "}
                      {resolverClasif(o) !== "EXEQUIALES" && o.clienteTelefono
                        ? `(${o.clienteTelefono})`
                        : ""}
                    </div>
                    <div>
                      <strong>
                        {resolverClasif(o) === "EXEQUIALES"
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
                    <div>
                      <strong>Hora de Entrega:</strong>{" "}
                      {formatearHorarioEntregaOrden({
                        franjaHoraria: o.franjaHoraria,
                        horaEspecifica: o.horaEspecifica,
                        esExequiales: resolverClasif(o) === "EXEQUIALES",
                      })}
                    </div>
                    {resolverClasif(o) !== "EXEQUIALES" && (
                      <div>
                        <strong>Dirección:</strong>{" "}
                        {o.retiroEnLocal ? "Retiro en Tienda" : o.ubicacionEntrega || "—"}
                        {(() => {
                          const sec = resolverSectorRepartoOrden(o);
                          return sec && !o.retiroEnLocal ? ` · Sector: ${sec.nombre}` : "";
                        })()}
                      </div>
                    )}
                    {o.observaciones && (
                      <div style={{ marginTop: "4px" }}>
                        <strong>Notas:</strong> {o.observaciones}
                      </div>
                    )}
                    {o.evidenciaFotoUrl && (
                      <div style={{ marginTop: "8px" }}>
                        <button
                          type="button"
                          onClick={() =>
                            setVisorEvidencia({
                              codigo: o.codigo,
                              clasificacion: resolverClasif(o),
                              productoResumen: o.productoResumen,
                              quienSolicita: o.clienteSolicita,
                              destinatarioFallecido: o.destinatarioFallecido,
                              salaServicio: o.salaServicio,
                              fechaEntrega: o.fechaEntrega,
                              horaEntrega: o.horaEspecifica || o.franjaHoraria,
                              direccionEntrega: o.ubicacionEntrega,
                              entregadoEn: o.entregadoEn,
                              entregadorNombre: o.entregadoPorNombre,
                              fotoUrl: o.evidenciaFotoUrl,
                              mapaUrl: o.evidenciaMapaUrl,
                              latitud: o.evidenciaLatitud,
                              longitud: o.evidenciaLongitud,
                              numeroInforme: o.numeroInforme,
                            })
                          }
                          title="Ampliar fotografía georreferenciada de confirmación"
                          aria-label="Ver Foto"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "5px 10px",
                            borderRadius: "7px",
                            border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                            background: "var(--cf-f2f6f3, #F2F6F3)",
                            color: "var(--ct-2b4a36, #2B4A36)",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <Camera size={13} />
                          <span>Ver Foto Confirmación</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2: ORDEN RÁPIDA EXEQUIALES VÍA LLAMADA (5 SEGUNDOS)
      ===================================================================== */}
      {pestana === "exequiales_llamada" && (
        <form
          onSubmit={(e) => void handleGuardarLlamadaExequiales(e)}
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "2px solid var(--cb-ddd8ce, #DDD8CE)",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                background: "var(--cf-f8f7f4, #F8F7F4)",
                color: "var(--ct-3a3530, #3A3530)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <PhoneCall size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Exequiales → Envío Directo a Taller
              </h3>
              <span
                className="ocultar-en-movil eco-ocultar-subtitulo-movil"
                style={{ fontSize: "0.78rem", color: "var(--ct-847d74, #847D74)" }}
              >
                Notifica en vivo al Taller y deja precargada la orden para Confirmación de Entregas.
              </span>
            </div>
          </div>

          {/* Producto Exequiales (por defecto Set condolencias) */}
          <div>
            <label style={labelStyle}>Arreglo Solicitado (el equipo de Taller ya conoce la receta)</label>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {(
                [
                  ...OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((op) => ({
                    valor: op,
                    label: op,
                  })),
                  { valor: "OTROS" as const, label: "Otros (editable)" },
                ] as const
              ).map((op) => {
                const activo = exeqOpcionProd === op.valor;
                return (
                  <button
                    key={op.valor}
                    type="button"
                    onClick={() => setExeqOpcionProd(op.valor)}
                    style={{
                      flex: "1 1 190px",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: activo ? "2px solid var(--cb-3a3530, #3A3530)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: activo ? "#3A3530" : "var(--cf-ffffff, #FFFFFF)",
                      color: activo ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.83rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>
            {exeqOpcionProd === "OTROS" && (
              <input
                type="text"
                value={exeqProdLibre}
                onChange={(e) => setExeqProdLibre(e.target.value)}
                placeholder="Describe el arreglo requerido..."
                style={{ ...inputStyle, marginTop: "8px" }}
              />
            )}
          </div>

          {/* Para cuándo (por defecto Hoy) y Hora */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "12px",
            }}
          >
            <div>
              <label style={labelStyle}>Para cuándo (Fecha de Entrega — por defecto Hoy) *</label>
              <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                <button
                  type="button"
                  onClick={() => setExeqFechaEntrega(hoyYmd)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: exeqFechaEntrega === hoyYmd ? "#1F1C19" : "var(--cf-f8f7f4, #F8F7F4)",
                    color: exeqFechaEntrega === hoyYmd ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => setExeqFechaEntrega(sumarDiasYmd(hoyYmd, 1))}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background:
                      exeqFechaEntrega === sumarDiasYmd(hoyYmd, 1) ? "#1F1C19" : "var(--cf-f8f7f4, #F8F7F4)",
                    color:
                      exeqFechaEntrega === sumarDiasYmd(hoyYmd, 1) ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Mañana
                </button>
              </div>
              <input
                type="date"
                value={exeqFechaEntrega}
                onChange={(e) => setExeqFechaEntrega(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={{ ...labelStyle, color: "#1F1C19", fontWeight: 800 }}>
                Hora máxima de entrega * (único campo requerido)
              </label>
              <div style={{ display: "flex", gap: "6px", marginBottom: "6px", flexWrap: "wrap" }}>
                {[1, 2, 3].map((horas) => (
                  <button
                    key={horas}
                    type="button"
                    onClick={() => {
                      const d = new Date(Date.now() + horas * 3600 * 1000);
                      setExeqHora(
                        `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
                      );
                    }}
                    title={`Fijar hora máxima en +${horas} hora(s)`}
                    aria-label={`Más ${horas}h`}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                      color: "var(--ct-57524c, #57524C)",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    +{horas}h
                  </button>
                ))}
              </div>
              <input
                type="time"
                required
                value={exeqHora}
                onChange={(e) => setExeqHora(e.target.value)}
                style={{
                  ...inputStyle,
                  border: "2px solid #2F4737",
                  fontWeight: 800,
                  fontSize: "0.96rem",
                }}
              />
            </div>
          </div>

          {/* Quién solicita (Cristian Montaluisa / Cristina / opcional) */}
          <div>
            <label style={labelStyle}>Quién solicita (Coordinador IESS — opcional)</label>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
              {SOLICITANTES_EXEQUIALES_FRECUENTES.map((nom) => {
                const activo = exeqSolicita === nom;
                return (
                  <button
                    key={nom}
                    type="button"
                    onClick={() => setExeqSolicita(activo ? "" : nom)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: "999px",
                      border: activo ? "2px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: activo ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-ffffff, #FFFFFF)",
                      color: activo ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-57524c, #57524C)",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    👤 {nom}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={exeqSolicita}
              onChange={(e) => setExeqSolicita(e.target.value)}
              placeholder="Opcional — Ej. Cristian Montaluisa, Cristina..."
              style={inputStyle}
            />
          </div>

          {/* Sala (Sala 1 a 4 + Capilla / Oficina + Sin sala -> Capilla / Oficina) */}
          <div>
            <label style={labelStyle}>
              Sala Asignada (opcional — si queda sin sala entra en Capilla / Oficina)
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))",
                gap: "8px",
              }}
            >
              {[...OPCIONES_SALA_EXEQUIALES, ""].map((s) => {
                const etiqueta = s || "Sin sala (Oficina)";
                const activa = exeqSala === s;
                return (
                  <button
                    key={etiqueta}
                    type="button"
                    onClick={() => setExeqSala(s)}
                    style={{
                      padding: "10px",
                      borderRadius: "10px",
                      border: activa ? "2px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: activa ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                      color: activa ? "#FFFFFF" : "var(--ct-1f1c19, #1F1C19)",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {etiqueta}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Persona Fallecida (Opcional) y Notas para Taller */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "12px",
            }}
          >
            <div>
              <label style={labelStyle}>Persona Fallecida (opcional)</label>
              <input
                type="text"
                value={exeqFallecido}
                onChange={(e) => setExeqFallecido(e.target.value)}
                placeholder="Opcional al crear — se completa antes de confirmar informe"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Notas para Taller / Cinta (opcional)</label>
              <input
                type="text"
                value={exeqNotas}
                onChange={(e) => setExeqNotas(e.target.value)}
                placeholder="Ej. Cinta institucional, tonos blancos..."
                style={inputStyle}
              />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              disabled={guardandoExeq}
              title="Generar orden Exequiales y notificar de inmediato al Taller"
              aria-label="Enviar Exequiales"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "11px 22px",
                borderRadius: "10px",
                border: "none",
                background: "#3A3530",
                color: "#FFFFFF",
                fontSize: "0.9rem",
                fontWeight: 800,
                cursor: guardandoExeq ? "wait" : "pointer",
              }}
            >
              {guardandoExeq ? <Loader2 size={16} /> : <Send size={16} />}
              <span>Enviar a Taller</span>
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          PESTAÑA 3: CARGAR PEDIDO MANUAL CONOCIDO DE ANTEMANO (HOY / MAÑANA / MIÉRCOLES)
      ===================================================================== */}
      {pestana === "cargar_manual" && (
        <div
          style={{
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "var(--ct-1f1c19, #1F1C19)" }}>
              Pedido Manual (WhatsApp / Teléfono / Tienda)
            </h3>
            <span
              className="ocultar-en-movil eco-ocultar-subtitulo-movil"
              style={{ fontSize: "0.79rem", color: "var(--ct-847d74, #847D74)" }}
            >
              Programa la fecha real de entrega (hoy, mañana o cualquier día futuro) y elige si
              dejarlo pendiente de validación o enviarlo de una vez al Taller.
            </span>
          </div>

          {/* 0. CLASIFICACIÓN OPERATIVA DEL PEDIDO */}
          <div>
            <label style={labelStyle}>Tipo de Pedido *</label>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {CLASIFICACIONES_OPERATIVAS_PEDIDO.map((cat) => {
                const activa = manClasificacion === cat.clave;
                return (
                  <button
                    key={cat.clave}
                    type="button"
                    onClick={() => {
                      setManClasificacion(cat.clave);
                      if (cat.clave === "EXEQUIALES") {
                        setManRetiroLocal(false);
                      } else if (manModoHorario === "LO_ANTES_POSIBLE") {
                        setManModoHorario("A) 09:00 - 13:00");
                      }
                    }}
                    title={cat.descripcion}
                    aria-label={cat.etiqueta}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "8px 13px",
                      borderRadius: "9px",
                      border: activa ? `2px solid ${cat.acentoHex}` : `1px solid ${cat.bordeHex}`,
                      background: activa ? cat.acentoHex : cat.fondoHex,
                      color: activa ? "#FFFFFF" : cat.textoHex,
                      fontSize: "0.81rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <IconoClasificacionPedido
                      clasificacion={cat.clave}
                      size={14}
                      color={activa ? "#FFFFFF" : cat.acentoHex}
                    />
                    <span>{cat.etiqueta}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {manClasificacion === "EXEQUIALES" && (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "10px",
                background: "var(--cf-f4f2ee, #F4F2EE)",
                border: "1px solid var(--cb-ddd8ce, #DDD8CE)",
              }}
            >
              <label style={{ ...labelStyle, color: "var(--ct-3a3530, #3A3530)" }}>Sala Exequiales</label>
              <SelectConBuscador
                value={manSalaServicio}
                onChange={(e) => setManSalaServicio(e.target.value)}
                style={inputStyle}
              >
                <option value="">-- Seleccionar Sala o dejar por confirmar --</option>
                {OPCIONES_SALA_EXEQUIALES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectConBuscador>
            </div>
          )}

          {/* 1. FECHA DE ENTREGA Y HORA DE ENTREGA (RANGO A / B / C O HORA EXACTA) */}
          <div
            style={{
              padding: "14px",
              borderRadius: "12px",
              background: "var(--cf-f2f6f3, #F2F6F3)",
              border: "1px solid var(--cb-ceddd3, #CEDDD3)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "14px",
            }}
          >
            <div>
              <label style={{ ...labelStyle, color: "var(--ct-2b4a36, #2B4A36)" }}>
                📅 Fecha de Entrega * (Dato principal)
              </label>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "6px" }}>
                {[
                  { label: "Hoy", ymd: hoyYmd },
                  { label: "Mañana", ymd: sumarDiasYmd(hoyYmd, 1) },
                  { label: "Pasado mañana", ymd: sumarDiasYmd(hoyYmd, 2) },
                ].map((b) => (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => setManFechaEntrega(b.ymd)}
                    style={{
                      padding: "5px 11px",
                      borderRadius: "999px",
                      border: "1px solid #2F4737",
                      background: manFechaEntrega === b.ymd ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                      color: manFechaEntrega === b.ymd ? "#FFFFFF" : "var(--ct-2b4a36, #2B4A36)",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={manFechaEntrega}
                onChange={(e) => setManFechaEntrega(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={{ ...labelStyle, color: "var(--ct-2b4a36, #2B4A36)" }}>
                ⏳ Hora de Entrega * (Rango u Hora exacta)
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {manClasificacion === "EXEQUIALES" && (
                  <button
                    type="button"
                    onClick={() => setManModoHorario("LO_ANTES_POSIBLE")}
                    style={{
                      padding: "8px 12px",
                      borderRadius: "9px",
                      border:
                        manModoHorario === "LO_ANTES_POSIBLE"
                          ? "2px solid var(--cb-3a3530, #3A3530)"
                          : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: manModoHorario === "LO_ANTES_POSIBLE" ? "#3A3530" : "var(--cf-ffffff, #FFFFFF)",
                      color: manModoHorario === "LO_ANTES_POSIBLE" ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    ⚡ Lo antes posible
                  </button>
                )}
                {RANGOS_HORARIO_ENTREGA_TIENDA.map((r) => {
                  const activo = manModoHorario === r.valor;
                  return (
                    <button
                      key={r.codigo}
                      type="button"
                      onClick={() => setManModoHorario(r.valor)}
                      style={{
                        padding: "8px 12px",
                        borderRadius: "9px",
                        border: activo ? "2px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: activo ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                        color: activo ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      {r.etiqueta}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setManModoHorario("HORA_EXACTA")}
                  style={{
                    padding: "8px 12px",
                    borderRadius: "9px",
                    border:
                      manModoHorario === "HORA_EXACTA"
                        ? "2px solid #2F4737"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: manModoHorario === "HORA_EXACTA" ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                    color: manModoHorario === "HORA_EXACTA" ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  ⏰ Hora exacta
                </button>
                {manModoHorario === "HORA_EXACTA" && (
                  <input
                    type="time"
                    required
                    value={manHoraPuntual}
                    onChange={(e) => setManHoraPuntual(e.target.value)}
                    style={{ ...inputStyle, border: "1.5px solid #2F4737", fontWeight: 700 }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* 2. DETALLE DEL PRODUCTO */}
          <div
            style={{
              padding: "14px",
              borderRadius: "12px",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <label style={labelStyle}>💐 Detalle del Producto / Arreglo *</label>

            {datos.productosCatalogo.length > 0 && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <SelectConBuscador
                  value={manSkuSeleccionado}
                  onChange={(e) => {
                    const val = e.target.value;
                    setManSkuSeleccionado(val);
                    if (val && manItems.length === 0) {
                      const prodSel = datos.productosCatalogo.find(
                        (p) => `${p.productoId}::${p.sku}` === val
                      );
                      if (prodSel && prodSel.pvp > 0) {
                        const cant = Math.max(1, Number(manCantidadSel) || 1);
                        setManTotalUsd((prodSel.pvp * cant).toFixed(2));
                      }
                    }
                  }}
                  aria-label="Seleccionar producto del catálogo"
                  placeholderBusqueda="Buscar arreglo, variante o precio…"
                  style={{ ...inputStyle, flex: "1 1 260px" }}
                >
                  <option value="">-- Seleccionar producto del catálogo Tinkay --</option>
                  {datos.productosCatalogo.map((p) => {
                    const nomProd = (p.productoNombre || "").trim();
                    const nomVar = (p.varianteNombre || "").trim();
                    const etiquetaProducto =
                      !nomVar || nomVar === "Estándar" || nomVar === nomProd
                        ? nomProd
                        : nomVar.toLowerCase().startsWith(nomProd.toLowerCase())
                          ? nomVar
                          : `${nomProd} (${nomVar})`;
                    return (
                      <option key={`${p.productoId}::${p.sku}`} value={`${p.productoId}::${p.sku}`}>
                        {etiquetaProducto} — ${p.pvp.toFixed(2)}
                      </option>
                    );
                  })}
                </SelectConBuscador>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={manCantidadSel}
                  onChange={(e) => setManCantidadSel(Number(e.target.value) || 1)}
                  style={{ ...inputStyle, width: "80px" }}
                />
                <button
                  type="button"
                  onClick={handleAgregarItemCatalogo}
                  title="Añadir producto al pedido"
                  aria-label="Agregar Producto"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "9px 14px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#1F1C19",
                    color: "#FFFFFF",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Plus size={14} />
                  <span>Agregar</span>
                </button>
              </div>
            )}

            {manItems.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {manItems.map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "7px 10px",
                      borderRadius: "8px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      fontSize: "0.82rem",
                    }}
                  >
                    <strong>
                      {it.cantidad}× {it.descripcion}
                    </strong>
                    <button
                      type="button"
                      onClick={() =>
                        setManItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      title="Quitar ítem"
                      aria-label="Quitar ítem"
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "var(--ct-8a2e2e, #8A2E2E)",
                        cursor: "pointer",
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              type="text"
              value={manDetalleLibre}
              onChange={(e) => setManDetalleLibre(e.target.value)}
              placeholder="O escribe aquí el detalle libre del arreglo (ej. Bouquet 24 rosas rojas + Ferrero)"
              style={inputStyle}
            />
          </div>

          {/* 3. CLIENTE, DESTINATARIO / FALLECIDO Y NOTAS */}
          {manClasificacion !== "EXEQUIALES" && clientesCredito.length > 0 && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#FEFCE8",
                border: "1px solid #FDE047",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <label style={{ ...labelStyle, color: "#854D0E", marginBottom: 0 }}>
                ★ Cliente con Crédito / VIP (opcional — despacho sin pago previo)
              </label>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 250px" }}>
                  <SelectConBuscador
                    value={manClienteCreditoId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManClienteCreditoId(val);
                      if (val) {
                        const cliSel = clientesCredito.find((c) => c.id === val);
                        if (cliSel) {
                          setManCliente(cliSel.nombre);
                          if (cliSel.telefono) setManTelefono(cliSel.telefono);
                          setManACredito(true);
                        }
                      } else {
                        setManACredito(false);
                      }
                    }}
                    placeholderBusqueda="Buscar cliente VIP o convenio..."
                    aria-label="Seleccionar cliente con crédito"
                    style={inputStyle}
                  >
                    <option value="">-- Venta normal / cliente sin crédito --</option>
                    {clientesCredito.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                        {c.etiquetaCredito ? ` (${c.etiquetaCredito})` : ""}
                        {c.telefono ? ` · ${c.telefono}` : ""}
                      </option>
                    ))}
                  </SelectConBuscador>
                </div>
                {manClienteCreditoId && (
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#854D0E",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={manACredito}
                      onChange={(e) => setManACredito(e.target.checked)}
                    />
                    <span>Cargar a Cuenta por Cobrar (Crédito pendiente)</span>
                  </label>
                )}
              </div>
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "12px",
            }}
          >
            <div>
              <label style={labelStyle}>
                {manClasificacion === "EXEQUIALES"
                  ? "Solicita / Coordinador *"
                  : "Comprador / Quién pide *"}
              </label>
              <input
                type="text"
                value={manCliente}
                onChange={(e) => setManCliente(e.target.value)}
                placeholder={
                  manClasificacion === "EXEQUIALES"
                    ? "Ej. Cristina, Cristian Montaluisa..."
                    : "Nombre del cliente"
                }
                style={inputStyle}
              />
            </div>

            {manClasificacion !== "EXEQUIALES" && (
              <div>
                <label style={labelStyle}>WhatsApp / Teléfono</label>
                <input
                  type="text"
                  value={manTelefono}
                  onChange={(e) => setManTelefono(e.target.value)}
                  placeholder="099..."
                  style={inputStyle}
                />
              </div>
            )}

            <div>
              <label
                style={
                  manClasificacion === "EXEQUIALES"
                    ? { ...labelStyle, color: "#3A3530" }
                    : labelStyle
                }
              >
                {manClasificacion === "EXEQUIALES"
                  ? "Persona Fallecida (Destinatario) *"
                  : manClasificacion === "CONDOLENCIAS"
                    ? "Destinatario / Persona Fallecida"
                    : "Destinatario (quien recibe)"}
              </label>
              <input
                type="text"
                value={manDestinatario}
                onChange={(e) => setManDestinatario(e.target.value)}
                placeholder={
                  manClasificacion === "EXEQUIALES"
                    ? "Nombre completo de la persona fallecida (requerido)"
                    : "Nombre del destinatario"
                }
                style={
                  manClasificacion === "EXEQUIALES"
                    ? { ...inputStyle, border: "1.5px solid #4A453F" }
                    : inputStyle
                }
              />
            </div>

            {manClasificacion !== "EXEQUIALES" && (
              <div>
                <label style={labelStyle}>Valor Total USD (opcional)</label>
                <input
                  type="number"
                  step="0.01"
                  value={manTotalUsd}
                  onChange={(e) => setManTotalUsd(e.target.value)}
                  placeholder="0.00"
                  style={inputStyle}
                />
              </div>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "12px",
            }}
          >
            {manClasificacion !== "EXEQUIALES" && (
              <>
                <div>
                  <label style={labelStyle}>Dirección de Entrega</label>
                  <input
                    type="text"
                    value={manDireccion}
                    onChange={(e) => setManDireccion(e.target.value)}
                    placeholder="Sector, calles y edificio"
                    disabled={manRetiroLocal}
                    style={inputStyle}
                  />
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "0.76rem",
                      marginTop: "6px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={manRetiroLocal}
                      onChange={(e) => setManRetiroLocal(e.target.checked)}
                    />
                    <span>🏪 Retiro en Tienda</span>
                  </label>
                </div>

                <div>
                  <label style={labelStyle}>
                    {manClasificacion === "CONDOLENCIAS" || manTarjetaTipo === "CONDOLENCIAS_PLANA"
                      ? "Tarjeta de Condolencias — 16,8×11,3 cm Horizontal (opcional)"
                      : manTarjetaTipo === "SOLO_DIGITAL"
                        ? "Tarjeta Dedicatoria Digital — Con 'Para:', música y QR (opcional)"
                        : "Tarjeta Dedicatoria Impresa — 11,3×16,8 cm Interior (opcional)"}
                  </label>
                  {manClasificacion !== "CONDOLENCIAS" && (
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "6px" }}>
                      {(
                        [
                          { id: "DIPTICO", label: "💌 Impresa" },
                          { id: "SOLO_DIGITAL", label: "🎵 Digital" },
                          { id: "CONDOLENCIAS_PLANA", label: "🕊️ Condolencias" },
                        ] as const
                      ).map((op) => {
                        const sel = manTarjetaTipo === op.id;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setManTarjetaTipo(op.id)}
                            style={{
                              padding: "4px 9px",
                              borderRadius: "999px",
                              border: sel
                                ? "1.5px solid #2F4737"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: sel ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
                              color: sel ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                              fontSize: "0.71rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {op.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <input
                    type="text"
                    value={manDedicatoria}
                    onChange={(e) => setManDedicatoria(e.target.value)}
                    placeholder="Mensaje para la tarjeta (se crea automáticamente)"
                    style={inputStyle}
                  />
                  {manClasificacion !== "CONDOLENCIAS" && manTarjetaTipo === "SOLO_DIGITAL" && (
                    <input
                      type="url"
                      value={manTarjetaMusicaUrl}
                      onChange={(e) => setManTarjetaMusicaUrl(e.target.value)}
                      placeholder="🎵 Link de canción YouTube / MP3 para tarjeta digital (opcional)"
                      style={{ ...inputStyle, marginTop: "6px" }}
                    />
                  )}
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontSize: "0.75rem",
                      marginTop: "6px",
                      color: "var(--ct-57524c, #57524C)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={manTarjetaConfidencial}
                      onChange={(e) => setManTarjetaConfidencial(e.target.checked)}
                    />
                    <span>🔒 Confidencial / Discreción (imprimir solo el QR en la tarjeta)</span>
                  </label>
                </div>
              </>
            )}

            <div>
              <label style={labelStyle}>Colores a utilizar (para Taller y TV)</label>
              <input
                type="text"
                value={manColores}
                onChange={(e) => setManColores(e.target.value)}
                placeholder="Ej. Rojo, Blanco, Dorado..."
                style={inputStyle}
              />
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginTop: "6px" }}>
                {PALETA_COLORES_PEDIDO_TALLER.map((c) => {
                  const yaEsta = manColores.toLowerCase().includes(c.etiqueta.toLowerCase());
                  return (
                    <button
                      key={c.etiqueta}
                      type="button"
                      onClick={() => {
                        const actual = manColores
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (yaEsta) {
                          setManColores(
                            actual
                              .filter((s) => s.toLowerCase() !== c.etiqueta.toLowerCase())
                              .join(", ")
                          );
                        } else {
                          setManColores([...actual, c.etiqueta].join(", "));
                        }
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "3px 8px",
                        borderRadius: "999px",
                        border: yaEsta ? `1.5px solid var(--cb-1f1c19, #1F1C19)` : `1px solid ${c.bordeHex}`,
                        background: yaEsta ? "var(--cf-f4f2ee, #F4F2EE)" : "var(--cf-ffffff, #FFFFFF)",
                        fontSize: "0.72rem",
                        fontWeight: yaEsta ? 700 : 500,
                        color: "var(--ct-221e1b, #221E1B)",
                        cursor: "pointer",
                      }}
                    >
                      <span
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          background: c.hex,
                          border: "1px solid var(--cb-847d74, #847D74)",
                          display: "inline-block",
                        }}
                      />
                      {c.etiqueta}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label style={labelStyle}>Extras (chocolates, globos, peluche, vino)</label>
              <input
                type="text"
                value={manExtras}
                onChange={(e) => setManExtras(e.target.value)}
                placeholder="Ej. Ferrero x8, Globo metalizado, Peluche"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Indicaciones para Taller</label>
              <input
                type="text"
                value={manObservaciones}
                onChange={(e) => setManObservaciones(e.target.value)}
                placeholder="Papel negro, cinta dorada, entregar en recepción, etc."
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "10px",
              flexWrap: "wrap",
              paddingTop: "8px",
              borderTop: "1px solid var(--cb-f4f2ee, #F4F2EE)",
            }}
          >
            <button
              type="button"
              disabled={guardandoManual}
              onClick={() => void guardarPedidoManual(false)}
              title="Guardar pedido programado en bandeja para enviarlo el día que corresponda"
              aria-label="Guardar Pedido"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "1px solid var(--cb-1f1c19, #1F1C19)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.84rem",
                fontWeight: 700,
                cursor: guardandoManual ? "wait" : "pointer",
              }}
            >
              <Save size={15} />
              <span>Guardar Pedido</span>
            </button>

            <button
              type="button"
              disabled={guardandoManual}
              onClick={() => void guardarPedidoManual(true)}
              title="Guardar y enviar de inmediato al Taller con notificación"
              aria-label="Enviar a Taller"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "10px 18px",
                borderRadius: "10px",
                border: "none",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.85rem",
                fontWeight: 800,
                cursor: guardandoManual ? "wait" : "pointer",
              }}
            >
              {guardandoManual ? <Loader2 size={15} /> : <Send size={15} />}
              <span>Enviar a Taller</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 4: CALENDARIO COMPLETO (HOY / SEMANA / MES)
      ===================================================================== */}
      {pestana === "calendario" && (
        <CalendarioPedidosTaller
          ordenes={ordenesActivas}
          modo="despacho"
          vistaInicial="mes"
          onEnviarATaller={(o) => void handleEnviarIdsATaller([o.id], o.productoResumen)}
          onEditarOrden={(o) => abrirModalEditarOrden(o)}
          onEliminarOrden={
            puedeEliminarLogico
              ? (o) => {
                  setMotivoEliminacion("");
                  setOrdenAEliminar(o);
                }
              : undefined
          }
          idProcesando={idProcesando}
        />
      )}

      {/* MODAL DE EDICIÓN RÁPIDA DE PEDIDO */}
      {ordenEditando && (
        <div
          onClick={() => setOrdenEditando(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.58)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 9999,
          }}
        >
          <form
            onClick={(ev) => ev.stopPropagation()}
            onSubmit={(e) => void handleGuardarEdicionModal(e)}
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              borderRadius: "16px",
              padding: "20px",
              maxWidth: "520px",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.98rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                Editar Pedido ({ordenEditando.codigo})
              </strong>
              <button
                type="button"
                onClick={() => setOrdenEditando(null)}
                title="Cerrar"
                aria-label="Cerrar"
                style={{
                  border: "none",
                  background: "var(--cf-f4f2ee, #F4F2EE)",
                  borderRadius: "8px",
                  width: "30px",
                  height: "30px",
                  cursor: "pointer",
                }}
              >
                <X size={15} />
              </button>
            </div>

            {errorModalOrden && (
              <div
                style={{
                  background: "var(--cf-faf2f2, #FAF2F2)",
                  border: "1px solid var(--cb-e5caca, #E5CACA)",
                  borderRadius: "8px",
                  padding: "8px 11px",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--ct-8a2e2e, #8A2E2E)",
                }}
              >
                {errorModalOrden}
              </div>
            )}

            <div>
              <label style={labelStyle}>Tipo de Pedido *</label>
              <SelectConBuscador
                value={resolverClasif(ordenEditando)}
                onChange={(e) => {
                  const nuevaClasif = e.target.value as ClasificacionOperativaPedido;
                  setErrorModalOrden(null);
                  if (nuevaClasif !== "EXEQUIALES" && editModoHorario === "LO_ANTES_POSIBLE") {
                    setEditModoHorario("A) 09:00 - 13:00");
                  }
                  setOrdenEditando((prev) =>
                    prev
                      ? {
                          ...prev,
                          clasificacionPedido: nuevaClasif,
                          retiroEnLocal:
                            nuevaClasif === "EXEQUIALES" ? false : prev.retiroEnLocal,
                          destinatarioFallecido:
                            nuevaClasif === "EXEQUIALES" &&
                            esNombreFallecidoPendiente(prev.destinatarioFallecido)
                              ? ""
                              : prev.destinatarioFallecido,
                        }
                      : null
                  );
                }}
                style={inputStyle}
              >
                {CLASIFICACIONES_OPERATIVAS_PEDIDO.map((op) => (
                  <option key={op.clave} value={op.clave}>
                    {op.etiqueta}
                  </option>
                ))}
              </SelectConBuscador>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Fecha de Entrega *</label>
                <input
                  type="date"
                  required
                  value={(ordenEditando.fechaEntrega || hoyYmd).slice(0, 10)}
                  onChange={(e) =>
                    setOrdenEditando((prev) =>
                      prev ? { ...prev, fechaEntrega: e.target.value } : null
                    )
                  }
                  style={inputStyle}
                />
              </div>

              {resolverClasif(ordenEditando) === "EXEQUIALES" ? (
                <div>
                  <label style={{ ...labelStyle, color: "var(--ct-3a3530, #3A3530)" }}>Sala Exequiales</label>
                  <SelectConBuscador
                    value={ordenEditando.salaServicio ?? ""}
                    onChange={(e) =>
                      setOrdenEditando((prev) =>
                        prev ? { ...prev, salaServicio: e.target.value } : null
                      )
                    }
                    style={inputStyle}
                  >
                    <option value="">Por confirmar</option>
                    {OPCIONES_SALA_EXEQUIALES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </SelectConBuscador>
                </div>
              ) : (
                <div>
                  <label style={labelStyle}>Hora de Entrega *</label>
                  <SelectConBuscador
                    value={editModoHorario}
                    onChange={(e) =>
                      setEditModoHorario(e.target.value as ModoSelectorHorarioEntrega)
                    }
                    style={inputStyle}
                  >
                    {RANGOS_HORARIO_ENTREGA_TIENDA.map((r) => (
                      <option key={r.codigo} value={r.valor}>
                        {r.etiqueta}
                      </option>
                    ))}
                    <option value="HORA_EXACTA">⏰ Hora exacta</option>
                  </SelectConBuscador>
                </div>
              )}
            </div>

            {resolverClasif(ordenEditando) === "EXEQUIALES" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: editModoHorario === "HORA_EXACTA" ? "1fr 1fr" : "1fr",
                  gap: "10px",
                }}
              >
                <div>
                  <label style={labelStyle}>Hora de Entrega *</label>
                  <SelectConBuscador
                    value={editModoHorario}
                    onChange={(e) =>
                      setEditModoHorario(e.target.value as ModoSelectorHorarioEntrega)
                    }
                    style={inputStyle}
                  >
                    <option value="LO_ANTES_POSIBLE">⚡ Lo antes posible</option>
                    {RANGOS_HORARIO_ENTREGA_TIENDA.map((r) => (
                      <option key={r.codigo} value={r.valor}>
                        {r.etiqueta}
                      </option>
                    ))}
                    <option value="HORA_EXACTA">⏰ Hora exacta</option>
                  </SelectConBuscador>
                </div>
                {editModoHorario === "HORA_EXACTA" && (
                  <div>
                    <label style={{ ...labelStyle, color: "var(--ct-2f4737, #2F4737)" }}>
                      Hora límite * (se entrega 30 min antes)
                    </label>
                    <input
                      type="time"
                      required
                      value={editHoraExacta}
                      onChange={(e) => setEditHoraExacta(e.target.value)}
                      style={{ ...inputStyle, border: "1.5px solid #2F4737", fontWeight: 700 }}
                    />
                  </div>
                )}
              </div>
            ) : (
              editModoHorario === "HORA_EXACTA" && (
                <div>
                  <label style={{ ...labelStyle, color: "var(--ct-2f4737, #2F4737)" }}>
                    Indicar Hora Exacta de Entrega *
                  </label>
                  <input
                    type="time"
                    required
                    value={editHoraExacta}
                    onChange={(e) => setEditHoraExacta(e.target.value)}
                    style={{ ...inputStyle, border: "1.5px solid #2F4737", fontWeight: 700 }}
                  />
                </div>
              )
            )}

            <div>
              <label style={labelStyle}>Detalle del Producto</label>
              <input
                type="text"
                value={ordenEditando.productoResumen}
                onChange={(e) =>
                  setOrdenEditando((prev) =>
                    prev ? { ...prev, productoResumen: e.target.value } : null
                  )
                }
                style={inputStyle}
              />
            </div>

            {resolverClasif(ordenEditando) === "EXEQUIALES" ? (
              <div>
                <label style={labelStyle}>Solicita / Coordinador</label>
                <input
                  type="text"
                  value={ordenEditando.clienteSolicita}
                  onChange={(e) =>
                    setOrdenEditando((prev) =>
                      prev ? { ...prev, clienteSolicita: e.target.value } : null
                    )
                  }
                  style={inputStyle}
                />
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Comprador / De parte de</label>
                  <input
                    type="text"
                    value={ordenEditando.clienteSolicita}
                    onChange={(e) =>
                      setOrdenEditando((prev) =>
                        prev ? { ...prev, clienteSolicita: e.target.value } : null
                      )
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={ordenEditando.clienteTelefono ?? ""}
                    onChange={(e) =>
                      setOrdenEditando((prev) =>
                        prev ? { ...prev, clienteTelefono: e.target.value } : null
                      )
                    }
                    placeholder="099..."
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                style={
                  resolverClasif(ordenEditando) === "EXEQUIALES"
                    ? { ...labelStyle, color: "#3A3530" }
                    : labelStyle
                }
              >
                {resolverClasif(ordenEditando) === "EXEQUIALES"
                  ? "Persona Fallecida (Destinatario) *"
                  : resolverClasif(ordenEditando) === "CONDOLENCIAS"
                    ? "Destinatario / Persona Fallecida"
                    : "Destinatario (quien recibe)"}
              </label>
              <input
                type="text"
                required={resolverClasif(ordenEditando) === "EXEQUIALES"}
                value={ordenEditando.destinatarioFallecido}
                onChange={(e) => {
                  setErrorModalOrden(null);
                  setOrdenEditando((prev) =>
                    prev ? { ...prev, destinatarioFallecido: e.target.value } : null
                  );
                }}
                placeholder={
                  resolverClasif(ordenEditando) === "EXEQUIALES"
                    ? "Nombre completo de la persona fallecida (requerido)"
                    : "Nombre de quien recibe"
                }
                style={
                  resolverClasif(ordenEditando) === "EXEQUIALES"
                    ? { ...inputStyle, border: "1.5px solid #4A453F" }
                    : inputStyle
                }
              />
            </div>

            {resolverClasif(ordenEditando) !== "EXEQUIALES" && (
              <>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>
                      Dirección de Entrega
                    </label>
                    <label style={{ fontSize: "0.74rem", color: "var(--ct-57524c, #57524C)", display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={Boolean(ordenEditando.retiroEnLocal)}
                        onChange={(e) =>
                          setOrdenEditando((prev) =>
                            prev ? { ...prev, retiroEnLocal: e.target.checked } : null
                          )
                        }
                      />
                      <span>Retiro en Tienda</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={Boolean(ordenEditando.retiroEnLocal)}
                    value={ordenEditando.ubicacionEntrega ?? ""}
                    onChange={(e) =>
                      setOrdenEditando((prev) =>
                        prev ? { ...prev, ubicacionEntrega: e.target.value } : null
                      )
                    }
                    placeholder="Dirección exacta, edificio o funeraria"
                    style={inputStyle}
                  />
                </div>

                {!ordenEditando.retiroEnLocal && sectoresReparto.length > 0 && (
                  <div>
                    <label style={labelStyle}>Sector de reparto (organización de rutas)</label>
                    <select
                      value={ordenEditando.sectorReparto ?? ""}
                      onChange={(e) =>
                        setOrdenEditando((prev) =>
                          prev ? { ...prev, sectorReparto: e.target.value || null } : null
                        )
                      }
                      style={inputStyle}
                    >
                      <option value="">Sin sector (clasificar automáticamente)</option>
                      {sectoresReparto
                        .filter((s) => s.activo || s.nombre === ordenEditando.sectorReparto)
                        .map((s) => (
                          <option key={s.id} value={s.nombre}>
                            {s.nombre}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>
                      {resolverClasif(ordenEditando) === "CONDOLENCIAS"
                        ? "Tarjeta de Condolencias"
                        : "Tarjeta Dedicatoria"}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const ord = ordenEditando;
                        setOrdenEditando(null);
                        setOrdenParaImprimir(ord);
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "var(--ct-221e1b, #221E1B)",
                        fontSize: "0.73rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Imprimir / PDF / Música →
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={ordenEditando.dedicatoria ?? ""}
                    onChange={(e) =>
                      setOrdenEditando((prev) =>
                        prev ? { ...prev, dedicatoria: e.target.value } : null
                      )
                    }
                    placeholder="Mensaje para la tarjeta impresa y digital"
                    style={inputStyle}
                  />
                </div>
              </>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Colores para Taller</label>
                <input
                  type="text"
                  value={ordenEditando.colores ?? ""}
                  onChange={(e) =>
                    setOrdenEditando((prev) =>
                      prev ? { ...prev, colores: e.target.value } : null
                    )
                  }
                  placeholder="Ej. Rojo, Blanco, Dorado"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Extras</label>
                <input
                  type="text"
                  value={ordenEditando.extras ?? ""}
                  onChange={(e) =>
                    setOrdenEditando((prev) =>
                      prev ? { ...prev, extras: e.target.value } : null
                    )
                  }
                  placeholder="Ej. Ferrero, Globo, Vino"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Notas / Observaciones</label>
              <input
                type="text"
                value={ordenEditando.observaciones ?? ""}
                onChange={(e) =>
                  setOrdenEditando((prev) =>
                    prev ? { ...prev, observaciones: e.target.value } : null
                  )
                }
                style={inputStyle}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setOrdenEditando(null)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoEdicion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 16px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {guardandoEdicion ? <Loader2 size={14} /> : <Save size={14} />}
                <span>Guardar</span>
              </button>
            </div>
          </form>
        </div>
      )}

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

      {ordenAEliminar && (() => {
        const confirmacionValida = validarTextoConfirmacionEliminacion(
          textoConfirmacionEliminacion,
          ordenAEliminar.codigo
        );
        return (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.58)",
            zIndex: 70,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "var(--cf-ffffff, #FFFFFF)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.28)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--ct-8a2e2e, #8A2E2E)" }}>
                {ordenAEliminar.eliminadoEn
                  ? `Eliminar definitivamente ${ordenAEliminar.codigo}`
                  : `Eliminar pedido ${ordenAEliminar.codigo}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setOrdenAEliminar(null);
                  setTextoConfirmacionEliminacion("");
                }}
                aria-label="Cerrar"
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: "var(--ct-847d74, #847D74)",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                padding: "10px 12px",
                borderRadius: "9px",
                background: "var(--cf-f8f7f4, #F8F7F4)",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                fontSize: "0.82rem",
                color: "var(--ct-57524c, #57524C)",
              }}
            >
              <strong>{ordenAEliminar.productoResumen}</strong>
              <div style={{ fontSize: "0.75rem", color: "var(--ct-847d74, #847D74)", marginTop: "3px" }}>
                Solicita: {ordenAEliminar.clienteSolicita} · Entrega: {ordenAEliminar.fechaEntrega}
              </div>
            </div>

            {ordenAEliminar.eliminadoEn ? (
              <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--ct-8a2e2e, #8A2E2E)", lineHeight: 1.45 }}>
                Esta acción eliminará el registro de forma <strong>permanente e irreversible</strong>{" "}
                de la base de datos (taller, proforma y evidencia asociada).
              </p>
            ) : (
              <>
                <p style={{ margin: 0, fontSize: "0.81rem", color: "var(--ct-57524c, #57524C)", lineHeight: 1.45 }}>
                  {esAdminEstricto
                    ? "Como Administrador puedes enviarlo a Papelera (borrado lógico reversible) o eliminarlo definitivamente."
                    : "El pedido dejará de mostrarse en las bandejas operativas y quedará archivado en la Papelera (solo visible para el Administrador)."}
                </p>
                <div>
                  <label style={labelStyle}>Motivo (opcional)</label>
                  <input
                    type="text"
                    value={motivoEliminacion}
                    onChange={(e) => setMotivoEliminacion(e.target.value)}
                    placeholder="Ej. Pedido duplicado, cancelado por cliente..."
                    style={inputStyle}
                  />
                </div>
              </>
            )}

            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#FAF2F2",
                border: "1px solid #E5CACA",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "#8A2E2E" }}>
                Para confirmar, escribe <strong>Eliminar</strong> o{" "}
                <strong>{ordenAEliminar.codigo}</strong>:
              </label>
              <input
                type="text"
                value={textoConfirmacionEliminacion}
                onChange={(e) => setTextoConfirmacionEliminacion(e.target.value)}
                placeholder={`Eliminar o ${ordenAEliminar.codigo}`}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: confirmacionValida ? "1.5px solid #8A2E2E" : "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={procesandoEliminacion}
                onClick={() => {
                  setOrdenAEliminar(null);
                  setTextoConfirmacionEliminacion("");
                }}
                style={{
                  padding: "8px 13px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-57524c, #57524C)",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>

              {!ordenAEliminar.eliminadoEn && (
                <button
                  type="button"
                  disabled={procesandoEliminacion || !confirmacionValida}
                  onClick={() => void handleConfirmarEliminacion(false)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-debaba, #DEBABA)",
                    background: esAdminEstricto ? "var(--cf-faf2f2, #FAF2F2)" : "#8A2E2E",
                    color: esAdminEstricto ? "var(--ct-8a2e2e, #8A2E2E)" : "#FFFFFF",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    cursor: procesandoEliminacion ? "wait" : confirmacionValida ? "pointer" : "not-allowed",
                    opacity: confirmacionValida ? 1 : 0.5,
                  }}
                >
                  {procesandoEliminacion ? <Loader2 size={13} /> : <Trash2 size={13} />}
                  <span>{esAdminEstricto ? "Enviar a Papelera" : "Confirmar"}</span>
                </button>
              )}

              {esAdminEstricto && (
                <button
                  type="button"
                  disabled={procesandoEliminacion || !confirmacionValida}
                  onClick={() => void handleConfirmarEliminacion(true)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#8A2E2E",
                    color: "#FFFFFF",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    cursor: procesandoEliminacion ? "wait" : confirmacionValida ? "pointer" : "not-allowed",
                    opacity: confirmacionValida ? 1 : 0.5,
                  }}
                >
                  {procesandoEliminacion ? <Loader2 size={13} /> : <Trash2 size={13} />}
                  <span>Eliminar Definitivo</span>
                </button>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      <ControlRemotoTvTaller
        negocio={negocio}
        ordenesPendientes={ordenesActivas}
        abierto={mostrarControlTv}
        onCerrar={() => setMostrarControlTv(false)}
        onPrioridadActualizada={() => void recargarDatos(true)}
      />

      <ModalVisorEvidenciaEntrega
        datos={visorEvidencia}
        onCerrar={() => setVisorEvidencia(null)}
      />
    </div>
  );
}
