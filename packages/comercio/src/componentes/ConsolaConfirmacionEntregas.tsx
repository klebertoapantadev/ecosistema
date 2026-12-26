"use client";
import { SelectConBuscador } from "@eco/datagrid";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataGrid, type ColumnaDataGrid } from "@eco/datagrid";
import { ModalConfirmarEliminacion } from "@eco/primitivas";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  AlertTriangle,
  CalendarDays,
  Camera,
  CheckCircle2,
  CloudOff,
  Download,
  Edit3,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Plus,
  RefreshCw,
  Save,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  Wifi,
  X,
} from "lucide-react";
import {
  actualizarEntregaEvidenciaAction,
  actualizarFacturaInformeAction,
  actualizarUbicacionRutaDeliveryAction,
  eliminarEntregaExequialAction,
  emitirInformeQuincenalAction,
  guardarCoordinadoresConvenioAction,
  obtenerTableroEntregasAction,
  registrarOSincronizarEntregaAction,
  subirArchivoEvidenciaServidorAction,
  type DatosTableroEntregas,
} from "../acciones-operaciones-taller";
import {
  COORDINADORES_IESS_DEFECTO,
  COORDENADAS_FIJAS_EXEQUIALES,
  DATOS_PROVEEDOR_TINKAY_DEFECTO,
  OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES,
  OPCIONES_SALA_EXEQUIALES,
  RESPONSABLE_ENTREGA_POR_ASIGNAR,
  UBICACION_FIJA_EXEQUIALES,
  agruparEntregasPorDiaMesEcuador,
  agruparPendientesExequialesPorSala,
  construirIsoFechaEcuador,
  eliminarDeColaOfflineEntrega,
  entregaTieneDatosPendientes,
  esFechaDentroDeMesActualEcuador,
  esNombreFallecidoPendiente,
  esResponsableEntregaPendiente,
  esSalaOficinaSinRestriccion,
  evaluarAlertasInformesExequiales,
  evaluarControlDiarioSetCondolencias,
  filtrarEntregasExequialesPorRangoEcuador,
  guardarEntregaEnColaOffline,
  listarColaOfflineEntregas,
  normalizarImagenesEvidenciaEntrega,
  obtenerFechaHoraLocalEcuadorInput,
  obtenerFechaYmdEcuador,
  obtenerMesesConEntregasEcuador,
  obtenerRangoMesActualEcuador,
  obtenerResumenCalendarioMesEcuador,
  formatearVentanaExequialDesdeLimite,
  ordenarEntregasPorFechaHoraAsc,
  resolverEstadoOperativoEntregaExequial,
  resolverSalaExequialEfectiva,
  validarRequisitosConfirmacionExequial,
  type AlertaFaltanteInformeExequial,
  type DatosProveedorInformeIess,
  type ImagenEvidenciaEntrega,
  type InformeQuincenalEntregas,
  type ItemColaOfflineEntrega,
  type RegistroEntregaEvidencia,
  type ResultadoControlDiarioSala,
  type TipoOrigenEntrega,
} from "../operaciones-taller";
import { generarPdfInformeQuincenalIess } from "../pdf-informe-iess";
import {
  compartirImagenesEvidenciaWhatsapp,
  dataUrlABlob,
  descargarImagenDesdeOrigen,
  estamparDataUrlConTarjetaGps,
  generarTarjetaMapaGpsDataUrl,
  leerYComprimirFotoBase,
  obtenerDireccionLegibleGps,
  subirArchivoOperativoStorage,
  type DireccionGpsResuelta,
  type ItemImagenCompartirWhatsapp,
} from "../utils/evidenciaImagenGps";

export interface PropsConsolaConfirmacionEntregas {
  negocio: string;
  datosIniciales?: DatosTableroEntregas | null;
  modoRolDelivery?: "DELIVERY" | "DELIVERY_EXTERNO" | null;
  modoSoloAdmin?: boolean;
  vistaInicial?: string;
}

type PestanaEntregas =
  | "captura"
  | "ordenes_ot"
  | "crear_orden"
  | "informe_quincenal"
  | "historico";

function fechaHoyIsoCorto(): string {
  return obtenerFechaYmdEcuador();
}

function fechaInicioQuincenaIso(): string {
  const hoyYmd = obtenerFechaYmdEcuador();
  const dia = Number(hoyYmd.slice(8, 10)) || 1;
  return `${hoyYmd.slice(0, 7)}-${dia <= 15 ? "01" : "16"}`;
}

export function ConsolaConfirmacionEntregas({
  negocio,
  datosIniciales = null,
  modoRolDelivery = null,
  modoSoloAdmin = false,
  vistaInicial,
}: PropsConsolaConfirmacionEntregas) {
  const negNorm = negocio.trim().toLowerCase();
  const cacheKey = `eco_tablero_entregas_${negNorm}`;

  const [tablero, setTablero] = useState<DatosTableroEntregas>(
    datosIniciales ?? {
      usuarioActualId: null,
      usuarioActualNombre: "Colaborador",
      esAdminOperador: modoRolDelivery == null,
      esSubcontratado: modoRolDelivery === "DELIVERY_EXTERNO",
      convenios: [
        {
          id: "conv-exequiales-defecto",
          codigo: "EXEQUIALES_IESS",
          nombre: "Exequiales del IESS",
          prefijoInforme: "INF-IESS",
          siguienteNumero: 1,
          datosProveedor: DATOS_PROVEEDOR_TINKAY_DEFECTO,
        },
      ],
      entregas: [],
      informes: [],
      pedidosPendientesTienda: [],
    }
  );
  const esSubcontratado =
    modoRolDelivery === "DELIVERY_EXTERNO" || Boolean(tablero.esSubcontratado);

  const [pestana, setPestana] = useState<PestanaEntregas>(() => {
    if (!modoSoloAdmin) return "captura";
    if (vistaInicial === "informes") return "informe_quincenal";
    if (vistaInicial === "crear_orden") return "crear_orden";
    return "ordenes_ot";
  });
  const [enLinea, setEnLinea] = useState<boolean>(true);
  const [colaOffline, setColaOffline] = useState<ItemColaOfflineEntrega[]>([]);
  const [sincronizandoOffline, setSincronizandoOffline] = useState<boolean>(false);
  const [eventoInstalacionPwa, setEventoInstalacionPwa] = useState<any>(null);
  const [appInstalada, setAppInstalada] = useState<boolean>(false);
  const [esDispositivoIos, setEsDispositivoIos] = useState<boolean>(false);
  const [mostrarGuiaPwa, setMostrarGuiaPwa] = useState<boolean>(false);

  const [cargando, setCargando] = useState<boolean>(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compartiendoWhatsapp, setCompartiendoWhatsapp] = useState<boolean>(false);
  const [ultimaFotoConfirmada, setUltimaFotoConfirmada] = useState<{
    imagenes: ItemImagenCompartirWhatsapp[];
    textoResumen: string;
    codigoOt: string;
  } | null>(null);

  // =========================================================================
  // ESTADO DE CAPTURA EN CAMPO (ONLINE + OFFLINE)
  // =========================================================================
  const [tipoOrigenCaptura, setTipoOrigenCaptura] = useState<TipoOrigenEntrega>(
    "ORDEN_TRABAJO_CONVENIO"
  );
  const [modoCapturaExequial, setModoCapturaExequial] = useState<"SALA" | "SOLO_FOTO">("SALA");
  const [otSeleccionadaId, setOtSeleccionadaId] = useState<string>("");
  const [pedidoSeleccionadoId, setPedidoSeleccionadoId] = useState<string>("");
  const [costoDeliveryRealTiendaInput, setCostoDeliveryRealTiendaInput] = useState<string>("");

  const [salaServicio, setSalaServicio] = useState<string>("");
  const [opcionServicio, setOpcionServicio] = useState<
    "Set condolencias (3 arreglos)" | "Cubre cofre (1 arreglo)" | "OTROS"
  >("Set condolencias (3 arreglos)");
  const [descripcionServicioLibre, setDescripcionServicioLibre] = useState<string>("");
  const [fallecidoDestinatario, setFallecidoDestinatario] = useState<string>("");
  const [ubicacionNombre, setUbicacionNombre] = useState<string>("");
  const [coordinadorNombre, setCoordinadorNombre] = useState<string>("");
  const [recursosUtilizados, setRecursosUtilizados] = useState<string>(
    "Flores, follaje, bases y oasis"
  );
  const [observacionesCaptura, setObservacionesCaptura] = useState<string>("");
  const rangoMesActual = useMemo(() => obtenerRangoMesActualEcuador(), []);
  const [modoFechaEntrega, setModoFechaEntrega] = useState<"HOY" | "PREVIO_MES">("HOY");
  const [fechaEntregaPrevia, setFechaEntregaPrevia] = useState<string>(() =>
    obtenerFechaYmdEcuador()
  );
  const [horaEntregaPrevia, setHoraEntregaPrevia] = useState<string>("12:00");
  const [estamparSelloEnFoto, setEstamparSelloEnFoto] = useState<boolean>(true);
  const [responsableEntrega, setResponsableEntrega] = useState<string>("");
  const [confirmacionDuplicadoSala, setConfirmacionDuplicadoSala] =
    useState<ResultadoControlDiarioSala | null>(null);
  const [soloPendientesCompletar, setSoloPendientesCompletar] = useState<boolean>(false);

  const descripcionServicio = useMemo(() => {
    if (tipoOrigenCaptura === "PEDIDO_TIENDA") {
      return descripcionServicioLibre.trim() || "Entrega de pedido floral";
    }
    if (opcionServicio === "OTROS") {
      return descripcionServicioLibre.trim() || "Arreglo exequial personalizado";
    }
    return opcionServicio;
  }, [tipoOrigenCaptura, opcionServicio, descripcionServicioLibre]);

  const [latitud, setLatitud] = useState<number | null>(null);
  const [longitud, setLongitud] = useState<number | null>(null);
  const [precisionMetros, setPrecisionMetros] = useState<number | null>(null);
  const [direccionGpsResuelta, setDireccionGpsResuelta] =
    useState<DireccionGpsResuelta | null>(null);
  const [obteniendoGps, setObteniendoGps] = useState<boolean>(false);
  const [estadoGpsTexto, setEstadoGpsTexto] = useState<string>("Listo para capturar GPS");
  const [enRutaActiva, setEnRutaActiva] = useState<boolean>(false);
  const [ultimoPulsoRutaTexto, setUltimoPulsoRutaTexto] = useState<string>("");
  const watchIdRutaRef = useRef<number | null>(null);
  const ultimoEnvioRutaTsRef = useRef<number>(0);

  const [fotoBaseSinSelloDataUrl, setFotoBaseSinSelloDataUrl] = useState<string>("");
  const [fotoCapturadaDataUrl, setFotoCapturadaDataUrl] = useState<string>("");
  const [mapaGeneradoDataUrl, setMapaGeneradoDataUrl] = useState<string>("");
  const [horaCapturaIso, setHoraCapturaIso] = useState<string>("");
  const [procesandoFoto, setProcesandoFoto] = useState<boolean>(false);
  const [guardandoEntrega, setGuardandoEntrega] = useState<boolean>(false);

  // =========================================================================
  // ESTADO DE PROGRAMACIÓN RÁPIDA DE ORDEN DE TRABAJO (TALLER / ADMIN)
  // =========================================================================
  const [otNuevaFecha, setOtNuevaFecha] = useState<string>(() => obtenerFechaYmdEcuador());
  const [otNuevaHoraMax, setOtNuevaHoraMax] = useState<string>(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  const [otNuevaSala, setOtNuevaSala] = useState<string>("");
  const [otNuevaFallecido, setOtNuevaFallecido] = useState<string>("");
  const [, setOtNuevaUbicacion] = useState<string>("");
  const [otNuevaOpcionServicio, setOtNuevaOpcionServicio] = useState<
    "Set condolencias (3 arreglos)" | "Cubre cofre (1 arreglo)" | "OTROS"
  >("Set condolencias (3 arreglos)");
  const [otNuevaDescripcionLibre, setOtNuevaDescripcionLibre] = useState<string>("");
  const [otNuevaCoordinador, setOtNuevaCoordinador] = useState<string>(
    COORDINADORES_IESS_DEFECTO[0]
  );
  const [creandoOt, setCreandoOt] = useState<boolean>(false);

  // Lista editable de coordinadores Exequiales IESS
  const [coordinadoresIess, setCoordinadoresIess] = useState<string[]>(() =>
    datosIniciales?.coordinadoresIess && datosIniciales.coordinadoresIess.length > 0
      ? datosIniciales.coordinadoresIess
      : [...COORDINADORES_IESS_DEFECTO]
  );
  const [mostrarModalCoordinadores, setMostrarModalCoordinadores] = useState<boolean>(false);
  const [nuevoCoordinadorInput, setNuevoCoordinadorInput] = useState<string>("");
  const [guardandoCoordinadores, setGuardandoCoordinadores] = useState<boolean>(false);

  // Eliminación lógica de órdenes Exequiales + vistas de Consultas (Lista vs Calendario)
  const [vistaConsultaAdmin, setVistaConsultaAdmin] = useState<"LISTA" | "CALENDARIO">(() =>
    modoSoloAdmin && vistaInicial === "calendario" ? "CALENDARIO" : "LISTA"
  );
  const adminSyncUrlListoRef = useRef<boolean>(false);

  useEffect(() => {
    if (!modoSoloAdmin || typeof window === "undefined") return;
    const aplicarDesdeUrl = () => {
      const v = new URLSearchParams(window.location.search).get("vista");
      if (v === "lista") {
        setPestana("ordenes_ot");
        setVistaConsultaAdmin("LISTA");
      } else if (v === "calendario") {
        setPestana("ordenes_ot");
        setVistaConsultaAdmin("CALENDARIO");
      } else if (v === "informes") {
        setPestana("informe_quincenal");
      } else if (v === "crear_orden") {
        setPestana("crear_orden");
      }
      adminSyncUrlListoRef.current = true;
    };
    aplicarDesdeUrl();
    window.addEventListener("popstate", aplicarDesdeUrl);
    window.addEventListener("eco:cambiar-vista-panel", aplicarDesdeUrl);
    return () => {
      window.removeEventListener("popstate", aplicarDesdeUrl);
      window.removeEventListener("eco:cambiar-vista-panel", aplicarDesdeUrl);
    };
  }, [modoSoloAdmin]);

  useEffect(() => {
    if (!modoSoloAdmin || !adminSyncUrlListoRef.current || typeof window === "undefined") return;
    const vistaActual =
      pestana === "informe_quincenal"
        ? "informes"
        : pestana === "crear_orden"
          ? "crear_orden"
          : vistaConsultaAdmin === "CALENDARIO"
            ? "calendario"
            : "lista";
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("vista") !== vistaActual) {
        url.searchParams.set("vista", vistaActual);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        window.dispatchEvent(new CustomEvent("eco:cambiar-vista-panel"));
      }
    } catch {
      // Ignorar
    }
  }, [modoSoloAdmin, pestana, vistaConsultaAdmin]);
  const [modoDetalleCalendario, setModoDetalleCalendario] = useState<"DIA" | "MES">("DIA");
  const [calendarioMesYm, setCalendarioMesYm] = useState<string>(() =>
    obtenerFechaYmdEcuador().slice(0, 7)
  );
  const [diaSeleccionadoCalendario, setDiaSeleccionadoCalendario] = useState<string>(() =>
    obtenerFechaYmdEcuador()
  );
  const [calRangoDesde, setCalRangoDesde] = useState<string>("");
  const [calRangoHasta, setCalRangoHasta] = useState<string>("");
  const navegarCalendarioAMes = (ym: string, diaFoco?: string) => {
    setCalendarioMesYm(ym);
    setDiaSeleccionadoCalendario(diaFoco || `${ym}-01`);
    setCalRangoDesde("");
    setCalRangoHasta("");
    setModoDetalleCalendario("DIA");
  };
  const seleccionarTodoElMesEnRango = (ym: string) => {
    const [anioNum, mesNum] = ym.split("-").map(Number);
    const ultDia = new Date(anioNum || 2026, mesNum || 12, 0).getDate();
    setCalRangoDesde(`${ym}-01`);
    setCalRangoHasta(`${ym}-${String(ultDia).padStart(2, "0")}`);
  };
  const [alertaDescargaRango, setAlertaDescargaRango] = useState<{
    entregas: RegistroEntregaEvidencia[];
    fechaDesde: string;
    fechaHasta: string;
    numRef?: string;
    alertas: AlertaFaltanteInformeExequial[];
  } | null>(null);
  const [ordenPendienteEliminar, setOrdenPendienteEliminar] = useState<{
    id: string;
    codigoOt: string;
  } | null>(null);
  const [eliminandoOrden, setEliminandoOrden] = useState<boolean>(false);
  const [coordinadorPendienteEliminar, setCoordinadorPendienteEliminar] = useState<string | null>(
    null
  );

  // Edición de entrega antes del informe + control de botón Atrás (móvil/navegador)
  const [entregaEditando, setEntregaEditando] = useState<RegistroEntregaEvidencia | null>(null);
  const modalEdicionEnHistorialRef = useRef<boolean>(false);
  const cerrarModalEdicionEntrega = useCallback(() => {
    setEntregaEditando(null);
    if (typeof window !== "undefined" && modalEdicionEnHistorialRef.current) {
      modalEdicionEnHistorialRef.current = false;
      window.history.back();
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const alNavegarAtras = () => {
      if (modalEdicionEnHistorialRef.current) {
        modalEdicionEnHistorialRef.current = false;
        setOrdenPendienteEliminar(null);
        setEntregaEditando(null);
      }
    };
    window.addEventListener("popstate", alNavegarAtras);
    return () => {
      window.removeEventListener("popstate", alNavegarAtras);
    };
  }, []);
  const [guardandoEdicion, setGuardandoEdicion] = useState<boolean>(false);
  const [confirmandoOrdenModal, setConfirmandoOrdenModal] = useState<boolean>(false);
  const [subiendoFotoEdicion, setSubiendoFotoEdicion] = useState<boolean>(false);
  const [estamparAlAgregarEnModal, setEstamparAlAgregarEnModal] = useState<boolean>(false);
  const [filtroEstadoExequial, setFiltroEstadoExequial] = useState<
    "TODAS" | "PENDIENTE" | "ENTREGADO" | "CONFIRMADO"
  >("TODAS");
  const [filtroFechaModo, setFiltroFechaModo] = useState<
    "HOY" | "AYER" | "SEMANA" | "MES" | "RANGO"
  >("MES");
  const [filtroFechaDesde, setFiltroFechaDesde] = useState<string>("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState<string>("");
  const [mostrarModalFechaPrevia, setMostrarModalFechaPrevia] = useState<boolean>(false);
  const [guardandoFechaPreviaModal, setGuardandoFechaPreviaModal] = useState<boolean>(false);
  const [previaFotoOrigDataUrl, setPreviaFotoOrigDataUrl] = useState<string>("");
  const [previaEstamparSello, setPreviaEstamparSello] = useState<boolean>(false);
  const [filtroHistoricoEntregas, setFiltroHistoricoEntregas] = useState<
    "TODAS" | "EXEQUIALES" | "TIENDA"
  >("TODAS");

  // =========================================================================
  // ESTADO DEL GENERADOR DE INFORME QUINCENAL IESS
  // =========================================================================
  const convenioPrincipal = tablero.convenios[0];
  const [fechaInicioInf, setFechaInicioInf] = useState<string>(fechaInicioQuincenaIso());
  const [fechaFinInf, setFechaFinInf] = useState<string>(fechaHoyIsoCorto());
  const [fechaEmisionInf, setFechaEmisionInf] = useState<string>(fechaHoyIsoCorto());
  const [numeroInforme, setNumeroInforme] = useState<string>("");
  const [facturaGlobalInf, setFacturaGlobalInf] = useState<string>("");
  const [fechaFacturaGlobalInf, setFechaFacturaGlobalInf] = useState<string>("");
  const [docsAdjuntosGlobalInf, setDocsAdjuntosGlobalInf] = useState<string>("");
  const [informeEditandoFactura, setInformeEditandoFactura] =
    useState<InformeQuincenalEntregas | null>(null);
  const [facturaModalNumero, setFacturaModalNumero] = useState<string>("");
  const [facturaModalFecha, setFacturaModalFecha] = useState<string>("");
  const [facturaModalPagada, setFacturaModalPagada] = useState<boolean>(false);
  const [facturaModalFechaPago, setFacturaModalFechaPago] = useState<string>("");
  const [guardandoFacturaInforme, setGuardandoFacturaInforme] = useState<boolean>(false);
  const [incluirPortada, setIncluirPortada] = useState<boolean>(true);
  const [datosProveedorForm, setDatosProveedorForm] = useState<DatosProveedorInformeIess>(
    convenioPrincipal?.datosProveedor ?? DATOS_PROVEEDOR_TINKAY_DEFECTO
  );
  const [idsExcluidosInforme, setIdsExcluidosInforme] = useState<Set<string>>(new Set());
  const [incluirYaLiquidadas, setIncluirYaLiquidadas] = useState<boolean>(true);
  const [generandoPdf, setGenerandoPdf] = useState<boolean>(false);
  const [descargandoPdfIndividualId, setDescargandoPdfIndividualId] = useState<string | null>(null);

  // Inicializar sugerencia de numeración del informe
  useEffect(() => {
    if (convenioPrincipal && !numeroInforme) {
      const anio = new Date().getFullYear();
      const corr = String(convenioPrincipal.siguienteNumero || 1).padStart(3, "0");
      setNumeroInforme(`${convenioPrincipal.prefijoInforme || "INF-IESS"}-${anio}-${corr}`);
      if (convenioPrincipal.datosProveedor) {
        setDatosProveedorForm({
          ...DATOS_PROVEEDOR_TINKAY_DEFECTO,
          ...convenioPrincipal.datosProveedor,
        });
      }
    }
  }, [convenioPrincipal, numeroInforme]);

  const refrescarColaOffline = useCallback(async () => {
    const items = await listarColaOfflineEntregas(negNorm);
    setColaOffline(items);
  }, [negNorm]);

  const recargarTablero = useCallback(
    async (silencioso = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await refrescarColaOffline();
        return;
      }
      if (!silencioso) setCargando(true);
      const res = await obtenerTableroEntregasAction(negNorm);
      if (!silencioso) setCargando(false);
      if (!res.ok) {
        if (!silencioso) setErrorMsg(res.error);
        return;
      }
      setTablero(res.datos);
      if (Array.isArray(res.datos.coordinadoresIess) && res.datos.coordinadoresIess.length > 0) {
        setCoordinadoresIess(res.datos.coordinadoresIess);
      }
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res.datos));
      } catch {
        // Ignorar cuota
      }
      await refrescarColaOffline();
    },
    [negNorm, cacheKey, refrescarColaOffline]
  );

  // Registro de Service Worker Offline + detección de red + prompt de instalación PWA
  useEffect(() => {
    if (typeof window === "undefined") return;

    setEnLinea(navigator.onLine !== false);
    const onOnline = () => setEnLinea(true);
    const onOffline = () => setEnLinea(false);

    const esStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setAppInstalada(esStandalone);

    const ua = window.navigator.userAgent || "";
    setEsDispositivoIos(/iphone|ipad|ipod/i.test(ua));

    const globalPrompt = (window as unknown as { __ecoDeferredInstallPrompt?: any })
      .__ecoDeferredInstallPrompt;
    if (globalPrompt) {
      setEventoInstalacionPwa(globalPrompt);
    }

    const onBeforeInstall = (ev: Event) => {
      ev.preventDefault();
      (window as unknown as { __ecoDeferredInstallPrompt?: any }).__ecoDeferredInstallPrompt = ev;
      setEventoInstalacionPwa(ev);
    };

    const onAppInstalled = () => {
      setAppInstalada(true);
      setEventoInstalacionPwa(null);
      setMostrarGuiaPwa(false);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw-operaciones.js", { scope: "/" }).catch(() => {});
    }

    if (!datosIniciales) {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as DatosTableroEntregas;
          if (parsed && Array.isArray(parsed.entregas)) {
            setTablero(parsed);
          }
        }
      } catch {
        // Ignorar
      }
      void recargarTablero(false);
    } else {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(datosIniciales));
      } catch {
        // Ignorar
      }
      void refrescarColaOffline();
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [datosIniciales, cacheKey, recargarTablero, refrescarColaOffline]);

  const handleInstalarPwa = useCallback(async () => {
    const promptObj =
      eventoInstalacionPwa ||
      (typeof window !== "undefined"
        ? (window as unknown as { __ecoDeferredInstallPrompt?: any }).__ecoDeferredInstallPrompt
        : null);

    if (promptObj && typeof promptObj.prompt === "function") {
      try {
        await promptObj.prompt();
        const choice = await promptObj.userChoice?.catch(() => null);
        if (choice?.outcome === "accepted") {
          setAppInstalada(true);
          setEventoInstalacionPwa(null);
          (window as unknown as { __ecoDeferredInstallPrompt?: any }).__ecoDeferredInstallPrompt =
            null;
        }
        return;
      } catch {
        // Si ya fue consumido, mostrar guía rápida
      }
    }
    setMostrarGuiaPwa(true);
  }, [eventoInstalacionPwa]);

  const subirDataUrlEvidencia = useCallback(
    async (dataUrl: string): Promise<string | null> => {
      if (!dataUrl || !dataUrl.trim()) return null;
      const supabase = crearClienteNavegador();
      const upCli = await subirArchivoOperativoStorage(
        supabase,
        "evidencias-entregas",
        negNorm,
        dataUrlABlob(dataUrl),
        "jpg",
        "image/jpeg"
      );
      if (upCli.ok) {
        return upCli.publicUrl;
      }
      const upSrv = await subirArchivoEvidenciaServidorAction({
        negocio: negNorm,
        carpeta: "evidencias-entregas",
        dataUrl,
        extension: "jpg",
      });
      if (!upSrv.ok) {
        throw new Error(upSrv.error || upCli.error);
      }
      return upSrv.publicUrl;
    },
    [negNorm]
  );

  // Sincronizador automático de la cola IndexedDB cuando vuelve el internet
  const sincronizarPendientesOffline = useCallback(async () => {
    if (sincronizandoOffline) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorMsg("El teléfono sigue sin conexión a internet. Tus entregas están seguras en memoria.");
      return;
    }

    const pendientes = await listarColaOfflineEntregas(negNorm);
    if (pendientes.length === 0) return;

    setSincronizandoOffline(true);
    setErrorMsg(null);
    let sincronizadas = 0;

    for (const item of pendientes) {
      try {
        const fotoUrlFinal = item.fotoDataUrl
          ? await subirDataUrlEvidencia(item.fotoDataUrl).catch(() => null)
          : null;

        let fotoOriginalUrlFinal: string | null = null;
        if (item.fotoOriginalDataUrl) {
          fotoOriginalUrlFinal =
            item.fotoOriginalDataUrl === item.fotoDataUrl
              ? fotoUrlFinal
              : await subirDataUrlEvidencia(item.fotoOriginalDataUrl).catch(() => null);
        }

        const mapaUrlFinal = item.mapaDataUrl
          ? await subirDataUrlEvidencia(item.mapaDataUrl).catch(() => null)
          : null;

        const imgsEvidencia = normalizarImagenesEvidenciaEntrega({
          fotoUrl: fotoUrlFinal,
          fotoOriginalUrl: fotoOriginalUrlFinal,
        });

        const resSync = await registrarOSincronizarEntregaAction({
          negocio: negNorm,
          uuidCliente: item.uuidCliente,
          entregaId: item.entregaIdProgramada ?? null,
          tipoOrigen: item.tipoOrigen,
          convenioId: item.convenioId,
          proformaId: item.proformaId,
          entregadorNombre: item.entregadorNombre,
          salaServicio: item.salaServicio ?? undefined,
          horaSolicitada: item.horaSolicitada ?? undefined,
          fallecidoDestinatario: item.fallecidoDestinatario,
          fechaServicio: item.fechaServicio,
          capturadoEn: item.capturadoEn,
          descripcionServicio: item.descripcionServicio,
          ubicacionNombre: item.ubicacionNombre,
          coordinadorNombre: item.coordinadorNombre,
          recursosUtilizados: item.recursosUtilizados,
          latitud: item.latitud,
          longitud: item.longitud,
          precisionMetros: item.precisionMetros,
          direccionGps: item.direccionGps,
          fotoUrl: fotoUrlFinal,
          fotoOriginalUrl: fotoOriginalUrlFinal,
          imagenesEvidencia: imgsEvidencia.length > 0 ? imgsEvidencia : undefined,
          mapaUrl: mapaUrlFinal,
          observaciones: item.observaciones,
        });

        if (resSync.ok) {
          await eliminarDeColaOfflineEntrega(item.uuidCliente);
          sincronizadas++;
        }
      } catch {
        // Mantener en IndexedDB para el siguiente intento
      }
    }

    setSincronizandoOffline(false);
    await refrescarColaOffline();
    if (sincronizadas > 0) {
      setMensajeExito(`✅ ${sincronizadas} entrega(s) offline sincronizada(s) con el servidor.`);
      await recargarTablero(true);
    }
  }, [negNorm, sincronizandoOffline, refrescarColaOffline, recargarTablero, subirDataUrlEvidencia]);

  useEffect(() => {
    if (enLinea && colaOffline.length > 0) {
      void sincronizarPendientesOffline();
    }
  }, [enLinea, colaOffline.length, sincronizarPendientesOffline]);

  // Captura de coordenadas GPS del dispositivo + geocodificación inversa legible
  const capturarUbicacionGps = useCallback((): Promise<{
    lat: number;
    lng: number;
    acc: number;
    dir: DireccionGpsResuelta | null;
  } | null> => {
    return new Promise((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setEstadoGpsTexto("GPS no soportado en este navegador");
        resolve(null);
        return;
      }
      setObteniendoGps(true);
      setEstadoGpsTexto("Obteniendo señal satelital GPS...");
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const acc = pos.coords.accuracy;
          setLatitud(lat);
          setLongitud(lng);
          setPrecisionMetros(acc);
          setObteniendoGps(false);

          let dir: DireccionGpsResuelta | null = null;
          try {
            dir = await obtenerDireccionLegibleGps(lat, lng);
            setDireccionGpsResuelta(dir);
          } catch {
            // Ignorar si no hay red
          }

          setEstadoGpsTexto(
            dir?.direccionCompleta
              ? `GPS listo (±${Math.round(acc)}m): ${dir.direccionCompleta.slice(0, 58)}`
              : `GPS listo: ${lat.toFixed(5)}, ${lng.toFixed(5)} (±${Math.round(acc)}m)`
          );
          try {
            const mapaData = await generarTarjetaMapaGpsDataUrl(
              lat,
              lng,
              acc,
              ubicacionNombre || dir?.direccionCompleta
            );
            setMapaGeneradoDataUrl(mapaData);
          } catch {
            // Ignorar
          }
          resolve({ lat, lng, acc, dir });
        },
        (err) => {
          setObteniendoGps(false);
          setEstadoGpsTexto(`Activa la ubicación GPS (${err.message})`);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });
  }, [ubicacionNombre]);

  // Seleccionar una OT programada de Exequiales (excluye cualquier orden que ya tenga foto)
  const otsProgramadas = useMemo(
    () =>
      tablero.entregas.filter(
        (e) =>
          e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" &&
          resolverEstadoOperativoEntregaExequial(e) === "PENDIENTE"
      ),
    [tablero.entregas]
  );

  const { porSala: pendientesExequialesPorSala, totalPendientes: totalPendientesExequialesPorSala } =
    useMemo(() => agruparPendientesExequialesPorSala(tablero.entregas), [tablero.entregas]);

  const pedidoTiendaSeleccionadoObj = useMemo(
    () =>
      tablero.pedidosPendientesTienda.find((p) => p.proformaId === pedidoSeleccionadoId) ?? null,
    [tablero.pedidosPendientesTienda, pedidoSeleccionadoId]
  );

  // Preseleccionar automáticamente el pedido cuando se ingresa desde una notificación Push (?pedido=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const aplicarPedidoUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const cod = (params.get("pedido") || params.get("codigo") || "").trim().toUpperCase();
        if (!cod) return;

        const matchTienda = tablero.pedidosPendientesTienda.find(
          (p) =>
            p.codigoOrden.toUpperCase() === cod ||
            p.codigoOrden.toUpperCase().includes(cod) ||
            p.proformaId.toUpperCase() === cod
        );
        if (matchTienda) {
          setPestana("captura");
          setTipoOrigenCaptura("PEDIDO_TIENDA");
          setPedidoSeleccionadoId(matchTienda.proformaId);
          return;
        }

        const matchOt = tablero.entregas.find(
          (e) =>
            e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" &&
            resolverEstadoOperativoEntregaExequial(e) === "PENDIENTE" &&
            (e.codigoOt.toUpperCase() === cod || e.id.toUpperCase() === cod)
        );
        if (matchOt) {
          setPestana("captura");
          setTipoOrigenCaptura("ORDEN_TRABAJO_CONVENIO");
          setOtSeleccionadaId(matchOt.id);
          return;
        }

        const matchEntregada = tablero.entregas.find(
          (e) =>
            e.codigoOt.toUpperCase().includes(cod) ||
            (e.proformaId && e.proformaId.toUpperCase() === cod)
        );
        if (matchEntregada) {
          setPestana("historico");
        }
      } catch {
        // Ignorar
      }
    };
    aplicarPedidoUrl();
    window.addEventListener("eco:abrir-ruta-push", aplicarPedidoUrl);
    return () => window.removeEventListener("eco:abrir-ruta-push", aplicarPedidoUrl);
  }, [tablero.pedidosPendientesTienda, tablero.entregas]);

  const otSeleccionadaObj = useMemo(
    () => otsProgramadas.find((x) => x.id === otSeleccionadaId) ?? null,
    [otsProgramadas, otSeleccionadaId]
  );

  const emitirPulsoRuta = useCallback(
    async (params: { enRuta: boolean; lat?: number | null; lng?: number | null; acc?: number | null }) => {
      const ordenTallerId =
        tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO"
          ? otSeleccionadaObj?.ordenTallerId ?? null
          : pedidoTiendaSeleccionadoObj?.ordenTallerId ?? null;
      const entregaId =
        tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" ? otSeleccionadaId || null : null;
      const proformaId =
        tipoOrigenCaptura === "PEDIDO_TIENDA" ? pedidoSeleccionadoId || null : null;

      try {
        const supabase = crearClienteNavegador();
        const ch = supabase.channel(`eco-taller-${negNorm}`);
        await ch.subscribe();
        await ch.send({
          type: "broadcast",
          event: "ubicacion_delivery_ruta",
          payload: {
            ordenTallerId,
            entregaId,
            proformaId,
            enRuta: params.enRuta,
            lat: params.lat ?? null,
            lng: params.lng ?? null,
            repartidorNombre: tablero.usuarioActualNombre,
            emitidoEn: new Date().toISOString(),
          },
        });
        void supabase.removeChannel(ch);
      } catch {
        // Ignorar sin red
      }

      if (typeof navigator === "undefined" || navigator.onLine !== false) {
        await actualizarUbicacionRutaDeliveryAction({
          negocio: negNorm,
          ordenTallerId,
          entregaId,
          proformaId,
          enRuta: params.enRuta,
          latitud: params.lat ?? null,
          longitud: params.lng ?? null,
          precision: params.acc ?? null,
        }).catch(() => {});
      }
    },
    [
      negNorm,
      otSeleccionadaId,
      otSeleccionadaObj,
      pedidoSeleccionadoId,
      pedidoTiendaSeleccionadoObj,
      tablero.usuarioActualNombre,
      tipoOrigenCaptura,
    ]
  );

  const detenerSeguimientoRuta = useCallback(
    async (notificarServidor = true) => {
      if (watchIdRutaRef.current !== null && typeof navigator !== "undefined") {
        navigator.geolocation?.clearWatch(watchIdRutaRef.current);
        watchIdRutaRef.current = null;
      }
      setEnRutaActiva(false);
      setUltimoPulsoRutaTexto("");
      if (notificarServidor) {
        await emitirPulsoRuta({ enRuta: false, lat: latitud, lng: longitud, acc: precisionMetros });
      }
    },
    [emitirPulsoRuta, latitud, longitud, precisionMetros]
  );

  const iniciarSeguimientoRuta = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg("El teléfono no permite compartir ubicación GPS en este navegador.");
      return;
    }
    if (watchIdRutaRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRutaRef.current);
    }
    setEnRutaActiva(true);
    ultimoEnvioRutaTsRef.current = 0;
    setUltimoPulsoRutaTexto("Activando GPS en vivo...");

    watchIdRutaRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = pos.coords.accuracy;
        setLatitud(lat);
        setLongitud(lng);
        setPrecisionMetros(acc);
        const ahora = Date.now();
        if (ahora - ultimoEnvioRutaTsRef.current >= 14000) {
          ultimoEnvioRutaTsRef.current = ahora;
          setUltimoPulsoRutaTexto(
            `En ruta · ${new Date().toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" })} (±${Math.round(acc)}m)`
          );
          void emitirPulsoRuta({ enRuta: true, lat, lng, acc });
        }
      },
      (err) => {
        setUltimoPulsoRutaTexto(`Señal GPS débil (${err.message})`);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  }, [emitirPulsoRuta]);

  useEffect(() => {
    return () => {
      if (watchIdRutaRef.current !== null && typeof navigator !== "undefined") {
        navigator.geolocation?.clearWatch(watchIdRutaRef.current);
      }
    };
  }, []);

  const handleSeleccionarOtProgramada = (otId: string) => {
    setOtSeleccionadaId(otId);
    if (!otId) {
      setSalaServicio("");
      setFallecidoDestinatario("");
      setCoordinadorNombre("");
      return;
    }
    const ot = otsProgramadas.find((x) => x.id === otId);
    if (ot) {
      setSalaServicio(ot.salaServicio || "");
      setFallecidoDestinatario(
        ot.fallecidoDestinatario.startsWith("Por confirmar") ? "" : ot.fallecidoDestinatario
      );
      setUbicacionNombre(ot.ubicacionNombre || "");
      if (
        ot.descripcionServicio === "Set condolencias (3 arreglos)" ||
        ot.descripcionServicio === "Cubre cofre (1 arreglo)"
      ) {
        setOpcionServicio(ot.descripcionServicio);
        setDescripcionServicioLibre("");
      } else if (ot.descripcionServicio.toLowerCase().includes("cubre cofre")) {
        setOpcionServicio("Cubre cofre (1 arreglo)");
        setDescripcionServicioLibre("");
      } else if (ot.descripcionServicio.toLowerCase().includes("condolencia")) {
        setOpcionServicio("Set condolencias (3 arreglos)");
        setDescripcionServicioLibre("");
      } else {
        setOpcionServicio("OTROS");
        setDescripcionServicioLibre(ot.descripcionServicio);
      }
      setCoordinadorNombre(ot.coordinadorNombre || "");
      setRecursosUtilizados(ot.recursosUtilizados || "Flores, follaje, bases y oasis");
    }
  };

  const handleSeleccionarPedidoTienda = (prfId: string) => {
    setPedidoSeleccionadoId(prfId);
    const ped = tablero.pedidosPendientesTienda.find((p) => p.proformaId === prfId);
    if (ped) {
      setFallecidoDestinatario(`${ped.destinatarioNombre} (${ped.codigoOrden})`);
      setUbicacionNombre(ped.direccionEntrega);
      setDescripcionServicioLibre(ped.resumenItems);
    }
  };

  const fechaActivaControlYmd = useMemo(
    () => (modoFechaEntrega === "PREVIO_MES" ? fechaEntregaPrevia : obtenerFechaYmdEcuador()),
    [modoFechaEntrega, fechaEntregaPrevia]
  );

  const entregasParaControlDiario = useMemo(() => {
    const offlineMapeadas = colaOffline.map((item) => ({
      id: `offline-${item.uuidCliente}`,
      codigoOt: "OFFLINE",
      tipoOrigen: item.tipoOrigen,
      estado: "ENTREGADA_PENDIENTE_INFORME" as const,
      salaServicio: item.salaServicio ?? null,
      descripcionServicio: item.descripcionServicio,
      fallecidoDestinatario: item.fallecidoDestinatario,
      fechaServicio: item.fechaServicio,
      entregadorNombre: item.entregadorNombre,
      fotoUrl: item.fotoDataUrl,
      esOffline: true,
    }));
    return [...tablero.entregas, ...offlineMapeadas];
  }, [tablero.entregas, colaOffline]);

  const controlDiarioSala = useMemo(
    () =>
      evaluarControlDiarioSetCondolencias({
        entregasExistentes: entregasParaControlDiario,
        salaServicio,
        descripcionServicio,
        fechaServicioYmd: fechaActivaControlYmd,
        entregaIdActual: otSeleccionadaId || null,
      }),
    [entregasParaControlDiario, salaServicio, descripcionServicio, fechaActivaControlYmd, otSeleccionadaId]
  );

  const handleTomarOSubirFotoEntrega = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;

    setProcesandoFoto(true);
    setErrorMsg(null);

    const esFechaPrevia =
      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoFechaEntrega === "PREVIO_MES";

    let coords: {
      lat: number;
      lng: number;
      acc: number;
      dir: DireccionGpsResuelta | null;
    } | null = null;

    if (!esFechaPrevia) {
      coords =
        latitud != null && longitud != null
          ? {
              lat: latitud,
              lng: longitud,
              acc: precisionMetros ?? 15,
              dir: direccionGpsResuelta,
            }
          : null;

      if (!coords) {
        coords = await capturarUbicacionGps();
      } else if (!coords.dir) {
        try {
          const dir = await obtenerDireccionLegibleGps(coords.lat, coords.lng);
          setDireccionGpsResuelta(dir);
          coords = { ...coords, dir };
        } catch {
          // Ignorar
        }
      }
    }

    const instanteIso = esFechaPrevia
      ? construirIsoFechaEcuador(fechaEntregaPrevia, horaEntregaPrevia)
      : new Date().toISOString();
    setHoraCapturaIso(instanteIso);

    try {
      const baseDataUrl = await leerYComprimirFotoBase(archivo, 1360, 0.86);
      setFotoBaseSinSelloDataUrl(baseDataUrl);

      if (!estamparSelloEnFoto) {
        setFotoCapturadaDataUrl(baseDataUrl);
      } else {
        const estampada = await estamparDataUrlConTarjetaGps(baseDataUrl, {
          latitud: esFechaPrevia ? null : coords?.lat ?? latitud,
          longitud: esFechaPrevia ? null : coords?.lng ?? longitud,
          precisionMetros: esFechaPrevia ? null : coords?.acc ?? precisionMetros,
          fechaHoraIso: instanteIso,
          tituloCiudad: esFechaPrevia ? "Quito, Ecuador" : coords?.dir?.tituloCiudad,
          direccionGps: esFechaPrevia
            ? ubicacionNombre.trim() || "Registro de entrega previa"
            : coords?.dir?.direccionCompleta,
          salaTexto: tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" ? salaServicio || undefined : undefined,
          servicioTexto: descripcionServicio,
          ubicacionTexto: ubicacionNombre || undefined,
          entregadorNombre: responsableEntrega.trim() || undefined,
        });
        setFotoCapturadaDataUrl(estampada);
      }

      if (!esFechaPrevia && coords && !mapaGeneradoDataUrl) {
        const mapa = await generarTarjetaMapaGpsDataUrl(
          coords.lat,
          coords.lng,
          coords.acc,
          ubicacionNombre || coords.dir?.direccionCompleta
        );
        setMapaGeneradoDataUrl(mapa);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo procesar la fotografía");
    } finally {
      setProcesandoFoto(false);
    }
  };

  // Re-estampa o muestra la imagen limpia automáticamente cuando cambia Sala, Servicio, Fecha o toggle de sello
  useEffect(() => {
    if (!fotoBaseSinSelloDataUrl) return;
    if (!estamparSelloEnFoto) {
      setFotoCapturadaDataUrl(fotoBaseSinSelloDataUrl);
      return;
    }
    const esFechaPrevia =
      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoFechaEntrega === "PREVIO_MES";
    const fechaSelloIso = esFechaPrevia
      ? construirIsoFechaEcuador(fechaEntregaPrevia, horaEntregaPrevia)
      : horaCapturaIso || new Date().toISOString();
    let cancelado = false;
    const timer = setTimeout(() => {
      void estamparDataUrlConTarjetaGps(fotoBaseSinSelloDataUrl, {
        latitud: esFechaPrevia ? null : latitud,
        longitud: esFechaPrevia ? null : longitud,
        precisionMetros: esFechaPrevia ? null : precisionMetros,
        fechaHoraIso: fechaSelloIso,
        tituloCiudad: esFechaPrevia ? "Quito, Ecuador" : direccionGpsResuelta?.tituloCiudad,
        direccionGps: esFechaPrevia
          ? ubicacionNombre.trim() || "Registro de entrega previa"
          : direccionGpsResuelta?.direccionCompleta,
        salaTexto:
          tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" ? salaServicio || undefined : undefined,
        servicioTexto: descripcionServicio,
        ubicacionTexto: ubicacionNombre || undefined,
        entregadorNombre: responsableEntrega.trim() || undefined,
      }).then((nuevaEstampada) => {
        if (!cancelado) setFotoCapturadaDataUrl(nuevaEstampada);
      });
    }, 180);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [
    fotoBaseSinSelloDataUrl,
    estamparSelloEnFoto,
    latitud,
    longitud,
    precisionMetros,
    direccionGpsResuelta,
    salaServicio,
    descripcionServicio,
    ubicacionNombre,
    horaCapturaIso,
    tipoOrigenCaptura,
    modoFechaEntrega,
    fechaEntregaPrevia,
    horaEntregaPrevia,
    responsableEntrega,
  ]);

  const construirResumenWhatsapp = useCallback(
    (datos: {
      codigoOt?: string;
      sala?: string | null;
      servicio?: string;
      fallecido?: string;
      ubicacion?: string;
      lat?: number | null;
      lng?: number | null;
    }) => {
      const lineas = [
        `🌸 *Confirmación de Entrega — Tinkay*`,
        datos.codigoOt ? `📋 *Orden:* ${datos.codigoOt}` : null,
        datos.sala ? `🏛️ *Sala:* ${datos.sala}` : null,
        datos.servicio ? `💐 *Servicio:* ${datos.servicio}` : null,
        datos.fallecido && !datos.fallecido.startsWith("Por confirmar")
          ? `🕊️ *Destinatario:* ${datos.fallecido}`
          : null,
        datos.ubicacion ? `📍 *Ubicación:* ${datos.ubicacion}` : null,
        datos.lat != null && datos.lng != null
          ? `🗺️ *GPS:* https://maps.google.com/?q=${datos.lat},${datos.lng}`
          : null,
      ].filter(Boolean);
      return lineas.join("\n");
    },
    []
  );

  const handleCompartirWhatsapp = useCallback(
    async (opciones: {
      imagenes: ItemImagenCompartirWhatsapp[];
      textoResumen: string;
    }) => {
      setCompartiendoWhatsapp(true);
      setErrorMsg(null);
      try {
        const res = await compartirImagenesEvidenciaWhatsapp({
          imagenes: opciones.imagenes,
          textoResumen: opciones.textoResumen,
        });
        if (res.ok && res.modo === "whatsapp_enlace") {
          setMensajeExito(
            "📥 Las fotografías (original y georreferenciada) se descargaron en tu equipo y se abrió WhatsApp listo para adjuntarlas."
          );
        }
      } finally {
        setCompartiendoWhatsapp(false);
      }
    },
    []
  );

  const handleDescargarFotoLocal = useCallback((dataUrl: string, sufijo: string) => {
    void descargarImagenDesdeOrigen(dataUrl, `evidencia-${sufijo}.jpg`);
  }, []);

  const limpiarFormularioCaptura = () => {
    setOtSeleccionadaId("");
    setPedidoSeleccionadoId("");
    setCostoDeliveryRealTiendaInput("");
    setSalaServicio("");
    setFallecidoDestinatario("");
    setResponsableEntrega("");
    setUbicacionNombre("");
    setCoordinadorNombre("");
    setObservacionesCaptura("");
    setFotoBaseSinSelloDataUrl("");
    setFotoCapturadaDataUrl("");
    setMapaGeneradoDataUrl("");
    setHoraCapturaIso("");
    setConfirmacionDuplicadoSala(null);
  };

  const ejecutarRegistroEntregaCampo = async (confirmadoDuplicado = false) => {
    let costoDeliveryRealTiendaUsd: number | null = null;
    if (tipoOrigenCaptura === "PEDIDO_TIENDA") {
      const txt = costoDeliveryRealTiendaInput.trim();
      const parsed = txt === "" ? NaN : Number(txt.replace(",", "."));
      if (!Number.isFinite(parsed) || parsed < 0) {
        setErrorMsg(
          "Ingresa el valor real pagado al delivery (puede ser 0). Es obligatorio para las comisiones."
        );
        return;
      }
      costoDeliveryRealTiendaUsd = Math.round(parsed * 100) / 100;
    }

    setGuardandoEntrega(true);
    setErrorMsg(null);
    setMensajeExito(null);

    const esFechaPrevia =
      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoFechaEntrega === "PREVIO_MES";

    const uuidCli =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-0000-4000-8000-${Math.random().toString(16).slice(2, 14)}`;
    const instante = esFechaPrevia
      ? construirIsoFechaEcuador(fechaEntregaPrevia, horaEntregaPrevia)
      : horaCapturaIso || new Date().toISOString();

    const salaEfectiva =
      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO"
        ? resolverSalaExequialEfectiva(salaServicio)
        : null;

    const destinatarioFinal =
      fallecidoDestinatario.trim() ||
      (tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO"
        ? `Por confirmar (${salaEfectiva})`
        : "Entrega directa tienda");

    const entregadorFinal =
      responsableEntrega.trim() ||
      (tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO"
        ? RESPONSABLE_ENTREGA_POR_ASIGNAR
        : tablero.usuarioActualNombre);

    const ubicacionFinal =
      ubicacionNombre.trim() ||
      (esFechaPrevia ? "Exequiales" : direccionGpsResuelta?.direccionCompleta || "");

    const latFinal = esFechaPrevia ? null : latitud;
    const lngFinal = esFechaPrevia ? null : longitud;
    const accFinal = esFechaPrevia ? null : precisionMetros;
    const dirFinal = esFechaPrevia ? undefined : direccionGpsResuelta?.direccionCompleta;
    const mapaFinal = esFechaPrevia ? null : mapaGeneradoDataUrl || null;

    const notasArray: string[] = [];
    if (observacionesCaptura.trim()) notasArray.push(observacionesCaptura.trim());
    if (confirmadoDuplicado && salaEfectiva) {
      notasArray.push(
        `[Confirmado Set condolencias adicional en ${salaEfectiva} para ${fechaActivaControlYmd}]`
      );
    }
    if (esFechaPrevia) {
      notasArray.push(`[Registro retroactivo del mes: ${fechaEntregaPrevia}]`);
    }
    const observacionesFinal = notasArray.join(" · ") || undefined;

    const imagenesLocalWhatsapp: ItemImagenCompartirWhatsapp[] = [
      ...(fotoBaseSinSelloDataUrl
        ? [
            {
              origen: fotoBaseSinSelloDataUrl,
              nombreArchivo: `${(salaEfectiva || "entrega").replace(/[^a-zA-Z0-9-_]/g, "_")}-original.jpg`,
              etiqueta: "Foto Original",
            },
          ]
        : []),
      ...(fotoCapturadaDataUrl && fotoCapturadaDataUrl !== fotoBaseSinSelloDataUrl
        ? [
            {
              origen: fotoCapturadaDataUrl,
              nombreArchivo: `${(salaEfectiva || "entrega").replace(/[^a-zA-Z0-9-_]/g, "_")}-gps.jpg`,
              etiqueta: "Con Georreferencia",
            },
          ]
        : []),
    ];

    const paqueteOffline: ItemColaOfflineEntrega = {
      uuidCliente: uuidCli,
      negocio: negNorm,
      entregaIdProgramada: otSeleccionadaId || null,
      tipoOrigen: tipoOrigenCaptura,
      convenioId: convenioPrincipal?.id ?? null,
      proformaId: tipoOrigenCaptura === "PEDIDO_TIENDA" ? pedidoSeleccionadoId || null : null,
      entregadorNombre: entregadorFinal,
      salaServicio: salaEfectiva,
      horaSolicitada: otSeleccionadaObj?.horaSolicitada ?? null,
      fallecidoDestinatario: destinatarioFinal,
      fechaServicio: instante,
      capturadoEn: instante,
      descripcionServicio: descripcionServicio.trim() || "Set condolencias (3 arreglos)",
      ubicacionNombre: ubicacionFinal,
      coordinadorNombre: coordinadorNombre.trim() || undefined,
      recursosUtilizados: recursosUtilizados.trim() || undefined,
      latitud: latFinal,
      longitud: lngFinal,
      precisionMetros: accFinal,
      direccionGps: dirFinal,
      fotoDataUrl: fotoCapturadaDataUrl,
      fotoOriginalDataUrl: fotoBaseSinSelloDataUrl || null,
      mapaDataUrl: mapaFinal,
      observaciones: observacionesFinal,
      intentosSync: 0,
    };

    const resumenPrevio = construirResumenWhatsapp({
      codigoOt: otSeleccionadaObj?.codigoOt,
      sala: paqueteOffline.salaServicio,
      servicio: paqueteOffline.descripcionServicio,
      fallecido: fallecidoDestinatario.trim(),
      ubicacion: ubicacionFinal,
      lat: latFinal,
      lng: lngFinal,
    });

    // Si estamos sin internet, guardar directamente en IndexedDB ambas fotos
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        await guardarEntregaEnColaOffline(paqueteOffline);
        await refrescarColaOffline();
        void detenerSeguimientoRuta(false);
        setUltimaFotoConfirmada({
          imagenes: imagenesLocalWhatsapp,
          textoResumen: resumenPrevio,
          codigoOt: otSeleccionadaObj?.codigoOt || salaEfectiva || "offline",
        });
        limpiarFormularioCaptura();
        setMensajeExito(
          "📲 Guardada en el teléfono sin internet (pendiente de actualizar al recuperar señal). Ya puedes compartir por WhatsApp."
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Error guardando en memoria offline");
      } finally {
        setGuardandoEntrega(false);
      }
      return;
    }

    // Intento online directo subiendo Foto Con GPS + Foto Original (si falla red cae automático a Offline)
    try {
      const fotoUrlSubida = await subirDataUrlEvidencia(fotoCapturadaDataUrl);
      const fotoOriginalUrlSubida = fotoBaseSinSelloDataUrl
        ? fotoBaseSinSelloDataUrl === fotoCapturadaDataUrl
          ? fotoUrlSubida
          : await subirDataUrlEvidencia(fotoBaseSinSelloDataUrl)
        : null;
      const mapaUrlSubida = mapaFinal
        ? await subirDataUrlEvidencia(mapaFinal).catch(() => null)
        : null;

      const imgsSubidas = normalizarImagenesEvidenciaEntrega({
        fotoUrl: fotoUrlSubida,
        fotoOriginalUrl: fotoOriginalUrlSubida,
      });

      const res = await registrarOSincronizarEntregaAction({
        negocio: negNorm,
        uuidCliente: uuidCli,
        entregaId: otSeleccionadaId || null,
        tipoOrigen: tipoOrigenCaptura,
        convenioId: convenioPrincipal?.id ?? null,
        proformaId: tipoOrigenCaptura === "PEDIDO_TIENDA" ? pedidoSeleccionadoId || null : null,
        entregadorNombre: entregadorFinal,
        salaServicio: paqueteOffline.salaServicio ?? undefined,
        horaSolicitada: otSeleccionadaObj?.horaSolicitada ?? undefined,
        fallecidoDestinatario: paqueteOffline.fallecidoDestinatario,
        fechaServicio: instante,
        capturadoEn: instante,
        descripcionServicio: paqueteOffline.descripcionServicio,
        ubicacionNombre: paqueteOffline.ubicacionNombre,
        coordinadorNombre: paqueteOffline.coordinadorNombre,
        recursosUtilizados: paqueteOffline.recursosUtilizados,
        latitud: latFinal,
        longitud: lngFinal,
        precisionMetros: accFinal,
        direccionGps: paqueteOffline.direccionGps,
        fotoUrl: fotoUrlSubida,
        fotoOriginalUrl: fotoOriginalUrlSubida,
        imagenesEvidencia: imgsSubidas,
        mapaUrl: mapaUrlSubida,
        observaciones: paqueteOffline.observaciones,
        costoDeliveryRealUsd: costoDeliveryRealTiendaUsd,
      });

      if (!res.ok) {
        throw new Error(res.error);
      }

      void detenerSeguimientoRuta(false);
      const imagenesFinalWhatsapp: ItemImagenCompartirWhatsapp[] = [
        ...(fotoBaseSinSelloDataUrl || fotoOriginalUrlSubida
          ? [
              {
                origen: fotoBaseSinSelloDataUrl || fotoOriginalUrlSubida!,
                urlPublica: fotoOriginalUrlSubida,
                nombreArchivo: `${res.codigoOt}-original.jpg`,
                etiqueta: "Foto Original",
              },
            ]
          : []),
        ...(fotoCapturadaDataUrl &&
        (fotoCapturadaDataUrl !== fotoBaseSinSelloDataUrl || !fotoOriginalUrlSubida)
          ? [
              {
                origen: fotoCapturadaDataUrl,
                urlPublica: fotoUrlSubida,
                nombreArchivo: `${res.codigoOt}-georreferencia.jpg`,
                etiqueta: "Con Georreferencia",
              },
            ]
          : []),
      ];

      setUltimaFotoConfirmada({
        imagenes: imagenesFinalWhatsapp,
        textoResumen: construirResumenWhatsapp({
          codigoOt: res.codigoOt,
          sala: paqueteOffline.salaServicio,
          servicio: paqueteOffline.descripcionServicio,
          fallecido: fallecidoDestinatario.trim(),
          ubicacion: ubicacionFinal,
          lat: latFinal,
          lng: lngFinal,
        }),
        codigoOt: res.codigoOt,
      });
      limpiarFormularioCaptura();
      setMensajeExito(
        esFechaPrevia
          ? `✅ Orden ${res.codigoOt} registrada en estado Entregado (${fechaEntregaPrevia}). Ya puedes compartir las fotos por WhatsApp.`
          : `✅ Orden ${res.codigoOt} actualizada en estado Entregado con ambas fotos (Original y GPS). Ya puedes compartir por WhatsApp.`
      );
      await recargarTablero(true);
    } catch (errRed) {
      try {
        await guardarEntregaEnColaOffline(paqueteOffline);
        await refrescarColaOffline();
        void detenerSeguimientoRuta(false);
        setUltimaFotoConfirmada({
          imagenes: imagenesLocalWhatsapp,
          textoResumen: resumenPrevio,
          codigoOt: otSeleccionadaObj?.codigoOt || salaEfectiva || "offline",
        });
        limpiarFormularioCaptura();
        setMensajeExito(
          `📲 Sin conexión estable (${errRed instanceof Error ? errRed.message : "corte"}): la orden quedó pendiente de actualizar en el teléfono con sus 2 fotos y se subirá automáticamente.`
        );
      } catch {
        setErrorMsg(
          errRed instanceof Error ? errRed.message : "No se pudo guardar la confirmación"
        );
      }
    } finally {
      setGuardandoEntrega(false);
    }
  };

  const handleRegistrarEntregaCampo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fotoCapturadaDataUrl) {
      setErrorMsg("Toma o adjunta la fotografía de confirmación de la entrega.");
      return;
    }
    if (tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SOLO_FOTO") {
      return;
    }

    if (tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO") {
      if (!salaServicio.trim()) {
        setErrorMsg("Selecciona una Sala (Sala 1 a 4 o Capilla / Oficina).");
        return;
      }
      if (
        modoFechaEntrega === "PREVIO_MES" &&
        !esFechaDentroDeMesActualEcuador(fechaEntregaPrevia)
      ) {
        setErrorMsg(
          `Solo puedes registrar entregas previas dentro del mes en curso (${rangoMesActual.inicioMes} a ${rangoMesActual.hoy}).`
        );
        return;
      }
      if (controlDiarioSala.requiereConfirmacion) {
        setErrorMsg(null);
        setConfirmacionDuplicadoSala(controlDiarioSala);
        return;
      }
    } else if (!pedidoSeleccionadoId && !fallecidoDestinatario.trim()) {
      setErrorMsg("Selecciona el pedido de la tienda o ingresa el destinatario.");
      return;
    }

    await ejecutarRegistroEntregaCampo(false);
  };

  // Programar nueva Orden de Trabajo Exequiales desde taller (único requerido: hora máxima)
  const handleProgramarOt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otNuevaHoraMax.trim()) {
      setErrorMsg("Indica la hora máxima de entrega.");
      return;
    }
    setCreandoOt(true);
    setErrorMsg(null);

    const uuidCli =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-0000-4000-8000-111111111111`;

    const descProgramada =
      otNuevaOpcionServicio === "OTROS"
        ? otNuevaDescripcionLibre.trim() || "Arreglo exequial personalizado"
        : otNuevaOpcionServicio;

    const salaFinalOt = otNuevaSala.trim();
    const fechaOtEf = /^\d{4}-\d{2}-\d{2}$/.test(otNuevaFecha.trim())
      ? otNuevaFecha.trim()
      : obtenerFechaYmdEcuador();

    const res = await registrarOSincronizarEntregaAction({
      negocio: negNorm,
      uuidCliente: uuidCli,
      tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
      convenioId: convenioPrincipal?.id ?? null,
      soloProgramarOt: true,
      entregadorNombre: RESPONSABLE_ENTREGA_POR_ASIGNAR,
      salaServicio: salaFinalOt || undefined,
      horaSolicitada: otNuevaHoraMax.trim(),
      fechaServicio: construirIsoFechaEcuador(fechaOtEf, otNuevaHoraMax.trim()),
      fallecidoDestinatario:
        otNuevaFallecido.trim() ||
        `Por confirmar (${salaFinalOt || "Capilla / Oficina"})`,
      ubicacionNombre: UBICACION_FIJA_EXEQUIALES,
      descripcionServicio: descProgramada,
      coordinadorNombre: otNuevaCoordinador.trim() || undefined,
    });

    setCreandoOt(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setOtNuevaFallecido("");
    setOtNuevaUbicacion("");
    setOtNuevaDescripcionLibre("");
    setMensajeExito(
      `Orden ${res.codigoOt} (${fechaOtEf} · ${salaFinalOt || "Capilla / Oficina"} · Máx ${otNuevaHoraMax.trim()}) creada.`
    );
    await recargarTablero(true);
    if (modoSoloAdmin) {
      setDiaSeleccionadoCalendario(fechaOtEf);
      setCalendarioMesYm(fechaOtEf.slice(0, 7));
      setPestana("ordenes_ot");
    }
  };

  const handleConfirmarEliminarOrden = async () => {
    if (!ordenPendienteEliminar) return;
    setEliminandoOrden(true);
    setErrorMsg(null);
    const res = await eliminarEntregaExequialAction({
      negocio: negNorm,
      entregaId: ordenPendienteEliminar.id,
    });
    setEliminandoOrden(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const codElim = res.codigoOt || ordenPendienteEliminar.codigoOt;
    if (entregaEditando?.id === ordenPendienteEliminar.id) {
      cerrarModalEdicionEntrega();
    }
    setOrdenPendienteEliminar(null);
    setMensajeExito(`🗑️ Orden ${codElim} eliminada correctamente.`);
    await recargarTablero(true);
  };

  const handleGuardarListaCoordinadores = async (nuevaLista: string[]) => {
    const limpios = Array.from(new Set(nuevaLista.map((x) => x.trim()).filter(Boolean)));
    if (limpios.length === 0) return;
    setGuardandoCoordinadores(true);
    setCoordinadoresIess(limpios);
    try {
      localStorage.setItem(`eco_coordinadores_iess_${negNorm}`, JSON.stringify(limpios));
    } catch {
      // Ignorar
    }
    const res = await guardarCoordinadoresConvenioAction({
      negocio: negNorm,
      coordinadores: limpios,
    });
    setGuardandoCoordinadores(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (!limpios.includes(otNuevaCoordinador)) {
      setOtNuevaCoordinador(limpios[0] || "");
    }
  };

  const aplicarListaImagenesEnEdicion = (
    prev: RegistroEntregaEvidencia | null,
    nuevaLista: ImagenEvidenciaEntrega[]
  ): RegistroEntregaEvidencia | null => {
    if (!prev) return null;
    const orig = nuevaLista.find((x) => x.tipo === "ORIGINAL")?.url ?? null;
    const gps =
      nuevaLista.find((x) => x.tipo === "GPS")?.url ??
      nuevaLista.find((x) => x.tipo === "ADICIONAL")?.url ??
      orig ??
      null;
    return {
      ...prev,
      fotoOriginalUrl: orig,
      fotoUrl: gps,
      imagenesEvidencia: nuevaLista,
    };
  };

  const handleAgregarFotoEnModal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo || !entregaEditando) return;
    setSubiendoFotoEdicion(true);
    setErrorMsg(null);
    try {
      const baseDataUrl = await leerYComprimirFotoBase(archivo, 1360, 0.86);
      const listaActual = normalizarImagenesEvidenciaEntrega(entregaEditando);
      const nuevas: ImagenEvidenciaEntrega[] = [...listaActual];
      const origUrl = await subirDataUrlEvidencia(baseDataUrl);
      const sinOrig = !listaActual.some((x) => x.tipo === "ORIGINAL");
      const sinGps = !listaActual.some((x) => x.tipo === "GPS");

      if (estamparAlAgregarEnModal || sinGps) {
        const esExeq = entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO";
        const estampada = await estamparDataUrlConTarjetaGps(baseDataUrl, {
          latitud: esExeq
            ? entregaEditando.latitud ?? COORDENADAS_FIJAS_EXEQUIALES.latitud
            : entregaEditando.latitud,
          longitud: esExeq
            ? entregaEditando.longitud ?? COORDENADAS_FIJAS_EXEQUIALES.longitud
            : entregaEditando.longitud,
          precisionMetros: esExeq
            ? entregaEditando.precisionMetros ?? COORDENADAS_FIJAS_EXEQUIALES.precisionMetros
            : entregaEditando.precisionMetros,
          fechaHoraIso: entregaEditando.capturadoEn || entregaEditando.fechaServicio,
          tituloCiudad: esExeq ? COORDENADAS_FIJAS_EXEQUIALES.tituloCiudad : undefined,
          direccionGps: esExeq
            ? UBICACION_FIJA_EXEQUIALES
            : entregaEditando.direccionGps || undefined,
          salaTexto: resolverSalaExequialEfectiva(entregaEditando.salaServicio),
          servicioTexto: entregaEditando.descripcionServicio,
          ubicacionTexto: esExeq
            ? UBICACION_FIJA_EXEQUIALES
            : entregaEditando.ubicacionNombre || undefined,
          entregadorNombre:
            entregaEditando.entregadorNombre &&
            !esResponsableEntregaPendiente(entregaEditando.entregadorNombre)
              ? entregaEditando.entregadorNombre
              : undefined,
        });
        const gpsUrl = await subirDataUrlEvidencia(estampada);
        if (origUrl && sinOrig) {
          nuevas.push({
            id: `orig-${Date.now()}`,
            url: origUrl,
            tipo: "ORIGINAL",
            etiqueta: "Foto original",
          });
        }
        if (gpsUrl) {
          nuevas.push({
            id: `gps-${Date.now() + 1}`,
            url: gpsUrl,
            tipo: sinGps ? "GPS" : "ADICIONAL",
            etiqueta: sinGps ? "Con georreferencia" : `Adicional ${nuevas.length + 1}`,
          });
        }
      } else if (origUrl) {
        nuevas.push({
          id: `add-${Date.now()}`,
          url: origUrl,
          tipo: sinOrig ? "ORIGINAL" : "ADICIONAL",
          etiqueta: sinOrig ? "Foto original" : `Adicional ${nuevas.length + 1}`,
        });
      }

      setEntregaEditando((prev) => aplicarListaImagenesEnEdicion(prev, nuevas));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo subir la fotografía"
      );
    } finally {
      setSubiendoFotoEdicion(false);
    }
  };

  const handleReemplazarImagenEnModal = async (
    imgObjetivo: ImagenEvidenciaEntrega,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo || !entregaEditando) return;
    setSubiendoFotoEdicion(true);
    setErrorMsg(null);
    try {
      const baseDataUrl = await leerYComprimirFotoBase(archivo, 1360, 0.86);
      const dataUrlSubir =
        imgObjetivo.tipo === "GPS"
          ? await estamparDataUrlConTarjetaGps(baseDataUrl, {
              latitud:
                entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                  ? entregaEditando.latitud ?? COORDENADAS_FIJAS_EXEQUIALES.latitud
                  : entregaEditando.latitud,
              longitud:
                entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                  ? entregaEditando.longitud ?? COORDENADAS_FIJAS_EXEQUIALES.longitud
                  : entregaEditando.longitud,
              precisionMetros:
                entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                  ? entregaEditando.precisionMetros ??
                    COORDENADAS_FIJAS_EXEQUIALES.precisionMetros
                  : entregaEditando.precisionMetros,
              fechaHoraIso: entregaEditando.capturadoEn || entregaEditando.fechaServicio,
              tituloCiudad:
                entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                  ? COORDENADAS_FIJAS_EXEQUIALES.tituloCiudad
                  : undefined,
              direccionGps:
                entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                  ? UBICACION_FIJA_EXEQUIALES
                  : entregaEditando.direccionGps || undefined,
              salaTexto: resolverSalaExequialEfectiva(entregaEditando.salaServicio),
              servicioTexto: entregaEditando.descripcionServicio,
              ubicacionTexto:
                entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                  ? UBICACION_FIJA_EXEQUIALES
                  : entregaEditando.ubicacionNombre || undefined,
              entregadorNombre:
                entregaEditando.entregadorNombre &&
                !esResponsableEntregaPendiente(entregaEditando.entregadorNombre)
                  ? entregaEditando.entregadorNombre
                  : undefined,
            })
          : baseDataUrl;

      const nuevaUrl = await subirDataUrlEvidencia(dataUrlSubir);
      if (!nuevaUrl) throw new Error("No se pudo obtener la URL de la nueva foto.");

      const listaActual = normalizarImagenesEvidenciaEntrega(entregaEditando);
      const reemplazada = listaActual.map((item) =>
        item.url === imgObjetivo.url && item.tipo === imgObjetivo.tipo
          ? { ...item, url: nuevaUrl }
          : item
      );
      setEntregaEditando((prev) => aplicarListaImagenesEnEdicion(prev, reemplazada));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo reemplazar la imagen"
      );
    } finally {
      setSubiendoFotoEdicion(false);
    }
  };

  const handleQuitarImagenEnModal = (imgObjetivo: ImagenEvidenciaEntrega) => {
    if (!entregaEditando) return;
    const listaActual = normalizarImagenesEvidenciaEntrega(entregaEditando);
    const filtrada = listaActual.filter(
      (item) => !(item.url === imgObjetivo.url && item.tipo === imgObjetivo.tipo)
    );
    setEntregaEditando((prev) => aplicarListaImagenesEnEdicion(prev, filtrada));
  };

  const abrirModalEdicionEntrega = useCallback((registro: RegistroEntregaEvidencia) => {
    const imgsNorm = normalizarImagenesEvidenciaEntrega(registro);
    if (typeof window !== "undefined" && !modalEdicionEnHistorialRef.current) {
      try {
        window.history.pushState(
          { ...(window.history.state || {}), __exequialEditModal: registro.id },
          ""
        );
        modalEdicionEnHistorialRef.current = true;
      } catch {
        modalEdicionEnHistorialRef.current = false;
      }
    }
    setEntregaEditando({
      ...registro,
      imagenesEvidencia: imgsNorm,
      fallecidoDestinatario: esNombreFallecidoPendiente(registro.fallecidoDestinatario)
        ? ""
        : registro.fallecidoDestinatario,
      entregadorNombre: esResponsableEntregaPendiente(registro.entregadorNombre)
        ? ""
        : registro.entregadorNombre,
    });
  }, []);

  const guardarEdicionEntrega = async (opciones: { confirmarOrden?: boolean } = {}) => {
    if (!entregaEditando) return;
    const confirmar = Boolean(opciones.confirmarOrden);
    const yaConfirmada = Boolean(entregaEditando.confirmadoOperador);

    if (confirmar) {
      const valid = validarRequisitosConfirmacionExequial(entregaEditando);
      if (!valid.listaParaConfirmar) {
        setErrorMsg(
          `Para confirmar y enviar el informe por correo completa: ${valid.faltantes.join(", ")}.`
        );
        return;
      }
      setConfirmandoOrdenModal(true);
    } else {
      setGuardandoEdicion(true);
    }
    setErrorMsg(null);

    const imgsNormalizadas = normalizarImagenesEvidenciaEntrega(entregaEditando);
    const origUrl = imgsNormalizadas.find((x) => x.tipo === "ORIGINAL")?.url ?? null;
    const gpsUrl =
      imgsNormalizadas.find((x) => x.tipo === "GPS")?.url ??
      imgsNormalizadas[0]?.url ??
      null;

    const res = await actualizarEntregaEvidenciaAction({
      negocio: negNorm,
      entregaId: entregaEditando.id,
      cambios: {
        salaServicio: entregaEditando.salaServicio ?? "",
        horaSolicitada: entregaEditando.horaSolicitada ?? undefined,
        fallecidoDestinatario: entregaEditando.fallecidoDestinatario,
        fechaServicio: entregaEditando.fechaServicio,
        descripcionServicio: entregaEditando.descripcionServicio,
        ubicacionNombre: entregaEditando.ubicacionNombre,
        coordinadorNombre: entregaEditando.coordinadorNombre ?? "",
        recursosUtilizados: entregaEditando.recursosUtilizados ?? "",
        entregadorNombre: entregaEditando.entregadorNombre,
        facturaReferencia: entregaEditando.facturaReferencia ?? "",
        documentosAdjuntos: entregaEditando.documentosAdjuntos ?? "",
        observaciones: entregaEditando.observaciones ?? "",
        fotoUrl: gpsUrl,
        fotoOriginalUrl: origUrl,
        imagenesEvidencia: imgsNormalizadas,
        ...(confirmar
          ? {
              confirmadoOperador: true,
              confirmadoPorNombre: tablero.usuarioActualNombre,
            }
          : {}),
      },
      enviarCorreoInforme: confirmar || yaConfirmada,
      esReenvioActualizacion: yaConfirmada && !confirmar,
    });

    setGuardandoEdicion(false);
    setConfirmandoOrdenModal(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    const cod = entregaEditando.codigoOt;
    cerrarModalEdicionEntrega();

    if (confirmar || yaConfirmada) {
      if (res.correoEnviado) {
        setMensajeExito(
          yaConfirmada && !confirmar
            ? `✅ Orden ${cod} actualizada y correo reenviado a ${res.correoDestino || "Tinkay"}.`
            : `✅ Orden ${cod} confirmada e informe enviado por correo a ${res.correoDestino || "Tinkay"}.`
        );
      } else {
        setErrorMsg(
          `La orden ${cod} se guardó correctamente, pero falló el envío del correo (${res.correoError || "verifica la configuración SMTP en Configuración → Correo"}).`
        );
      }
    } else {
      setMensajeExito(
        imgsNormalizadas.length > 0 && entregaEditando.estado === "PROGRAMADA"
          ? `✅ Orden ${cod} actualizada y pasada automáticamente a estado Entregado.`
          : `✅ Cambios de ${cod} guardados correctamente.`
      );
    }

    await recargarTablero(true);
  };

  const handleGuardarEdicionEntrega = async (e: React.FormEvent) => {
    e.preventDefault();
    await guardarEdicionEntrega({ confirmarOrden: false });
  };

  // =========================================================================
  // FILTRADO Y EMISIÓN DEL INFORME QUINCENAL IESS
  // =========================================================================
  const entregasExequiales = useMemo(
    () => tablero.entregas.filter((e) => e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"),
    [tablero.entregas]
  );

  const totalPendientesCompletar = useMemo(
    () =>
      entregasExequiales.filter((e) => e.estado !== "ANULADA" && entregaTieneDatosPendientes(e))
        .length,
    [entregasExequiales]
  );

  const entregasEnRangoInforme = useMemo(() => {
    return entregasExequiales.filter((e) => {
      if (e.estado === "PROGRAMADA" || e.estado === "ANULADA") return false;
      if (!incluirYaLiquidadas && e.estado === "INCLUIDA_EN_INFORME") return false;
      const ymd = obtenerFechaYmdEcuador(e.fechaServicio);
      if (fechaInicioInf && ymd < fechaInicioInf) return false;
      if (fechaFinInf && ymd > fechaFinInf) return false;
      return true;
    });
  }, [entregasExequiales, fechaInicioInf, fechaFinInf, incluirYaLiquidadas]);

  const entregasSeleccionadasInforme = useMemo(
    () => entregasEnRangoInforme.filter((e) => !idsExcluidosInforme.has(e.id)),
    [entregasEnRangoInforme, idsExcluidosInforme]
  );

  const descargarBytesPdf = (bytes: Uint8Array, nombreArchivo: string) => {
    const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleEmitirYDescargarInforme = async () => {
    if (!fechaInicioInf || !fechaFinInf) {
      setErrorMsg("Selecciona un rango de fechas (Desde y Hasta) para emitir el informe.");
      return;
    }
    if (entregasSeleccionadasInforme.length === 0) {
      setErrorMsg("No hay entregas seleccionadas en este rango de fechas.");
      return;
    }

    setGenerandoPdf(true);
    setErrorMsg(null);
    setMensajeExito(null);

    try {
      const entregasOrdenadas = ordenarEntregasPorFechaHoraAsc(entregasSeleccionadasInforme);
      const numFinal = numeroInforme.trim() || `INF-IESS-${new Date().getFullYear()}-001`;
      const pdfBytes = await generarPdfInformeQuincenalIess({
        numeroInforme: numFinal,
        fechaInforme: fechaEmisionInf,
        fechaInicio: fechaInicioInf,
        fechaFin: fechaFinInf,
        datosProveedor: datosProveedorForm,
        entregas: entregasOrdenadas,
        facturaGlobal: facturaGlobalInf,
        fechaFacturaGlobal: fechaFacturaGlobalInf || undefined,
        documentosAdjuntosGlobal: docsAdjuntosGlobalInf,
        incluirPortadaResumen: incluirPortada,
      });

      let pdfPublicUrl: string | null = null;
      const supabase = crearClienteNavegador();
      const upPdf = await subirArchivoOperativoStorage(
        supabase,
        "informes-entregas",
        negNorm,
        pdfBytes,
        "pdf",
        "application/pdf"
      );
      if (upPdf.ok) {
        pdfPublicUrl = upPdf.publicUrl;
      }

      const resInf = await emitirInformeQuincenalAction({
        negocio: negNorm,
        convenioId: convenioPrincipal?.id ?? null,
        numeroInforme: numFinal,
        fechaInforme: fechaEmisionInf,
        fechaInicio: fechaInicioInf,
        fechaFin: fechaFinInf,
        entregasIds: entregasOrdenadas.map((x) => x.id),
        datosProveedor: datosProveedorForm,
        facturaReferencia: facturaGlobalInf,
        fechaFactura: fechaFacturaGlobalInf || undefined,
        documentosAdjuntos: docsAdjuntosGlobalInf,
        pdfUrl: pdfPublicUrl,
      });

      descargarBytesPdf(pdfBytes, `${numFinal}.pdf`);

      if (!resInf.ok) {
        setErrorMsg(
          `El PDF se descargó en tu equipo, pero hubo un aviso al guardar en BDD: ${resInf.error}`
        );
      } else {
        setMensajeExito(
          `Informe ${resInf.numeroInforme} emitido, almacenado en histórico y descargado (${entregasSeleccionadasInforme.length} entregas).`
        );
        setNumeroInforme("");
        await recargarTablero(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al construir el PDF quincenal");
    } finally {
      setGenerandoPdf(false);
    }
  };

  const handleDescargarPdfIndividual = useCallback(
    async (entrega: RegistroEntregaEvidencia) => {
      setDescargandoPdfIndividualId(entrega.id);
      setErrorMsg(null);
      try {
        const ymd = obtenerFechaYmdEcuador(entrega.fechaServicio) || fechaHoyIsoCorto();
        const bytes = await generarPdfInformeQuincenalIess({
          numeroInforme: entrega.numeroInforme || entrega.codigoOt,
          fechaInforme: ymd,
          fechaInicio: ymd,
          fechaFin: ymd,
          datosProveedor: datosProveedorForm,
          entregas: [entrega],
          facturaGlobal: entrega.facturaReferencia ?? null,
          documentosAdjuntosGlobal: entrega.documentosAdjuntos ?? null,
          incluirPortadaResumen: false,
        });
        descargarBytesPdf(bytes, `Informe-${entrega.codigoOt}-${ymd}.pdf`);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "No se pudo generar el PDF individual."
        );
      } finally {
        setDescargandoPdfIndividualId(null);
      }
    },
    [datosProveedorForm]
  );

  const ejecutarDescargaPdfLote = async (
    entregasLote: RegistroEntregaEvidencia[],
    fechaDesde: string,
    fechaHasta: string,
    numRef?: string
  ) => {
    if (entregasLote.length === 0) {
      setErrorMsg("No hay entregas seleccionadas en este rango de fechas.");
      return;
    }
    const entregasOrdenadas = ordenarEntregasPorFechaHoraAsc(entregasLote);
    setGenerandoPdf(true);
    setErrorMsg(null);
    setMensajeExito(null);
    try {
      const numFinal =
        numRef?.trim() ||
        numeroInforme.trim() ||
        `INFORME-${fechaDesde || "INICIO"}-${fechaHasta || "FIN"}`;
      const bytes = await generarPdfInformeQuincenalIess({
        numeroInforme: numFinal,
        fechaInforme: fechaEmisionInf || obtenerFechaYmdEcuador(),
        fechaInicio: fechaDesde,
        fechaFin: fechaHasta,
        datosProveedor: datosProveedorForm,
        entregas: entregasOrdenadas,
        facturaGlobal: facturaGlobalInf,
        fechaFacturaGlobal: fechaFacturaGlobalInf || undefined,
        documentosAdjuntosGlobal: docsAdjuntosGlobalInf,
        incluirPortadaResumen: incluirPortada,
      });
      descargarBytesPdf(bytes, `Informe-Exequiales-${fechaDesde}-a-${fechaHasta}.pdf`);
      setMensajeExito(
        `📥 PDF único descargado con ${entregasOrdenadas.length} entrega(s) del ${fechaDesde} al ${fechaHasta} (ordenado por fecha y hora).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error al descargar el informe PDF único."
      );
    } finally {
      setGenerandoPdf(false);
    }
  };

  const solicitarDescargaPdfRango = async (
    entregasLote: RegistroEntregaEvidencia[],
    fechaDesde: string,
    fechaHasta: string,
    numRef?: string
  ) => {
    if (!fechaDesde || !fechaHasta) {
      setErrorMsg("Selecciona fecha Desde y Hasta para descargar el PDF único consolidado.");
      return;
    }
    if (entregasLote.length === 0) {
      setErrorMsg("No hay órdenes exequiales en este rango de fechas.");
      return;
    }
    const entregasOrdenadas = ordenarEntregasPorFechaHoraAsc(entregasLote);
    const evalAlertas = evaluarAlertasInformesExequiales(entregasOrdenadas);
    if (evalAlertas.totalConAlertas > 0) {
      setAlertaDescargaRango({
        entregas: entregasOrdenadas,
        fechaDesde,
        fechaHasta,
        numRef,
        alertas: evalAlertas.alertas,
      });
      return;
    }
    await ejecutarDescargaPdfLote(entregasOrdenadas, fechaDesde, fechaHasta, numRef);
  };

  const handleDescargarPdfRango = async () => {
    await solicitarDescargaPdfRango(
      entregasSeleccionadasInforme,
      fechaInicioInf,
      fechaFinInf,
      numeroInforme.trim() || `INFORME-${fechaInicioInf || "INICIO"}-${fechaFinInf || "FIN"}`
    );
  };

  const handleRegenerarInformeHistorico = async (inf: InformeQuincenalEntregas) => {
    const ents = inf.detalleInforme?.entregas ?? [];
    if (ents.length === 0) {
      if (inf.pdfUrl) window.open(inf.pdfUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const prov = inf.detalleInforme?.datosProveedor ?? DATOS_PROVEEDOR_TINKAY_DEFECTO;
    const bytes = await generarPdfInformeQuincenalIess({
      numeroInforme: inf.numeroInforme,
      fechaInforme: inf.fechaInforme,
      fechaInicio: inf.fechaInicio,
      fechaFin: inf.fechaFin,
      datosProveedor: prov,
      entregas: ents,
      facturaGlobal: inf.facturaReferencia,
      fechaFacturaGlobal: inf.fechaFactura ?? inf.detalleInforme?.fechaFactura ?? null,
      documentosAdjuntosGlobal: inf.documentosAdjuntos,
      incluirPortadaResumen: true,
    });
    descargarBytesPdf(bytes, `${inf.numeroInforme}.pdf`);
  };

  const handleGuardarFacturaInforme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!informeEditandoFactura) return;
    setGuardandoFacturaInforme(true);
    setErrorMsg(null);
    const res = await actualizarFacturaInformeAction({
      negocio: negNorm,
      informeId: informeEditandoFactura.id,
      facturaReferencia: facturaModalNumero,
      fechaFactura: facturaModalFecha || null,
      pagado: facturaModalPagada,
      fechaPago: facturaModalPagada ? facturaModalFechaPago || obtenerFechaYmdEcuador() : null,
    });
    setGuardandoFacturaInforme(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const numInf = informeEditandoFactura.numeroInforme;
    setInformeEditandoFactura(null);
    setMensajeExito(
      `✅ Factura del informe ${numInf} actualizada (${facturaModalNumero.trim() || "Sin número"}${facturaModalFecha ? ` · ${facturaModalFecha}` : ""}${facturaModalPagada ? " · Pagada" : ""}).`
    );
    await recargarTablero(true);
  };

  // =========================================================================
  // COLUMNAS DATAGRID DE ÓRDENES DE TRABAJO E HISTÓRICO
  // =========================================================================
  const columnasOrdenesOt = useMemo<ColumnaDataGrid<RegistroEntregaEvidencia>[]>(
    () => [
      {
        id: "ot",
        encabezado: "OT / Fecha",
        valor: (r) => `${r.codigoOt} ${r.fechaServicio}`,
        render: (r) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <strong style={{ fontSize: "0.84rem", color: "var(--ct-1f1c19, #1F1C19)" }}>{r.codigoOt}</strong>
            <span style={{ fontSize: "0.73rem", color: "var(--ct-847d74, #847D74)" }}>
              {new Date(r.fechaServicio).toLocaleString("es-EC", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        ),
      },
      {
        id: "fallecido",
        encabezado: "Fallecido / Destinatario",
        valor: (r) => `${r.fallecidoDestinatario} ${r.descripcionServicio}`,
        render: (r) => {
          const pendiente = entregaTieneDatosPendientes(r);
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              <strong style={{ fontSize: "0.85rem", color: "var(--ct-221e1b, #221E1B)" }}>
                {r.fallecidoDestinatario}
              </strong>
              <span style={{ fontSize: "0.74rem", color: "var(--ct-847d74, #847D74)" }}>
                {r.descripcionServicio}
              </span>
              {pendiente && r.estado !== "ANULADA" && (
                <span
                  style={{
                    alignSelf: "flex-start",
                    padding: "2px 7px",
                    borderRadius: "999px",
                    background: "#FEF3C7",
                    border: "1px solid #F59E0B",
                    color: "#92400E",
                    fontSize: "0.69rem",
                    fontWeight: 700,
                  }}
                >
                  ⚠️ Datos pendientes
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "ubicacion",
        encabezado: "Sala / Coordinador",
        valor: (r) => `${resolverSalaExequialEfectiva(r.salaServicio)} ${r.coordinadorNombre || ""}`,
        render: (r) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span
              style={{
                alignSelf: "flex-start",
                padding: "2px 8px",
                borderRadius: "999px",
                background: "var(--cf-f2f6f3, #F2F6F3)",
                border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                color: "var(--ct-2b4a36, #2B4A36)",
                fontSize: "0.73rem",
                fontWeight: 700,
              }}
            >
              🏛️ {resolverSalaExequialEfectiva(r.salaServicio)}
            </span>
            <span style={{ fontSize: "0.74rem", color: "var(--ct-57524c, #57524C)" }}>
              Coord: {r.coordinadorNombre || "Sin asignar"}
            </span>
          </div>
        ),
      },
      {
        id: "evidencia",
        encabezado: "Imágenes + GPS",
        valor: (r) =>
          `${esResponsableEntregaPendiente(r.entregadorNombre) ? "" : r.entregadorNombre} ${r.latitud || ""}`,
        render: (r) => {
          const imgsRow = normalizarImagenesEvidenciaEntrega(r);
          const principalUrl = r.fotoUrl || imgsRow[0]?.url || null;
          const respVis = esResponsableEntregaPendiente(r.entregadorNombre)
            ? `${imgsRow.length} foto(s)`
            : `${r.entregadorNombre}${imgsRow.length > 1 ? ` · 📷 ${imgsRow.length}` : ""}`;
          return (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              {principalUrl && (
                <a
                  href={principalUrl}
                  target="_blank"
                  rel="noreferrer"
                  title="Abrir fotografía principal"
                >
                  <img
                    src={principalUrl}
                    alt="Evidencia"
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius: "8px",
                      objectFit: "cover",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    }}
                  />
                </a>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--ct-1f1c19, #1F1C19)" }}>
                  {respVis}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                  {r.latitud != null && r.longitud != null ? (
                    <a
                      href={`https://www.google.com/maps?q=${r.latitud},${r.longitud}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: "0.72rem", color: "var(--ct-221e1b, #221E1B)", textDecoration: "none" }}
                    >
                      📍 Mapa GPS
                    </a>
                  ) : (
                    <span style={{ fontSize: "0.71rem", color: "var(--ct-847d74, #847D74)" }}>Sin GPS</span>
                  )}
                  {imgsRow.length > 0 && (
                    <button
                      type="button"
                      disabled={compartiendoWhatsapp}
                      onClick={() =>
                        void handleCompartirWhatsapp({
                          imagenes: imgsRow.map((img, idx) => ({
                            origen: img.url,
                            urlPublica: img.url,
                            nombreArchivo: `${r.codigoOt}-${img.tipo.toLowerCase()}-${idx + 1}.jpg`,
                            etiqueta: img.etiqueta,
                          })),
                          textoResumen: construirResumenWhatsapp({
                            codigoOt: r.codigoOt,
                            sala: r.salaServicio,
                            servicio: r.descripcionServicio,
                            fallecido: r.fallecidoDestinatario,
                            ubicacion: (r.ubicacionNombre || r.direccionGps) ?? undefined,
                            lat: r.latitud,
                            lng: r.longitud,
                          }),
                        })
                      }
                      title="Enviar fotografía original y georreferenciada por WhatsApp"
                      aria-label="WhatsApp"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "2px 7px",
                        borderRadius: "6px",
                        border: "1px solid var(--cb-ceddd3, #CEDDD3)",
                        background: "var(--cf-f2f6f3, #F2F6F3)",
                        color: "var(--ct-2f4737, #2F4737)",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        cursor: compartiendoWhatsapp ? "wait" : "pointer",
                      }}
                    >
                      <MessageCircle size={11} />
                      <span>WhatsApp</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "estado",
        encabezado: "Estado / Informe",
        valor: (r) => `${resolverEstadoOperativoEntregaExequial(r)} ${r.numeroInforme || ""}`,
        render: (r) => {
          const estadoOp = resolverEstadoOperativoEntregaExequial(r);
          const pendienteDatos = estadoOp !== "ANULADA" && entregaTieneDatosPendientes(r);
          const pillCfg =
            estadoOp === "PENDIENTE"
              ? { texto: "⏳ Pendiente", bg: "#FAF6EE", color: "#8F6A2E", border: "#E5D7BC" }
              : estadoOp === "ENTREGADO"
                ? { texto: "📦 Entregado", bg: "#EFF6FF", color: "#1D4ED8", border: "#BFDBFE" }
                : estadoOp === "CONFIRMADO"
                  ? { texto: "✅ Confirmado", bg: "#EEF5F0", color: "#2B4A36", border: "#CEDDD3" }
                  : {
                      texto: `📄 ${r.numeroInforme || "En Informe"}`,
                      bg: "#EFECE6",
                      color: "#3A3530",
                      border: "#D5CFC4",
                    };
          return (
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: "999px",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  background: pillCfg.bg,
                  color: pillCfg.color,
                  border: `1px solid ${pillCfg.border}`,
                }}
              >
                {pillCfg.texto}
              </span>
              {r.pagado || r.estadoFacturacion === "PAGADO" ? (
                <span
                  style={{
                    padding: "3px 8px",
                    borderRadius: "999px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    background: "#ECFDF5",
                    color: "#065F46",
                    border: "1px solid #A7F3D0",
                  }}
                >
                  ✅ Pagada
                </span>
              ) : r.facturado || r.estadoFacturacion === "FACTURADO" || Boolean(r.facturaReferencia?.trim()) ? (
                <span
                  style={{
                    padding: "3px 8px",
                    borderRadius: "999px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    background: "#FAF6EE",
                    color: "#745622",
                    border: "1px solid #E5D3B3",
                  }}
                >
                  🧾 Facturada
                </span>
              ) : null}
              {tablero.esAdminOperador && (
                <>
                  <button
                    type="button"
                    onClick={() => abrirModalEdicionEntrega(r)}
                    title={
                      pendienteDatos
                        ? "Completar datos pendientes y confirmar entrega"
                        : "Ver imágenes, editar datos o reenviar informe"
                    }
                    aria-label={pendienteDatos ? "Completar" : "Ver / Editar"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 9px",
                      borderRadius: "7px",
                      border: pendienteDatos
                        ? "1px solid #D97706"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: pendienteDatos ? "#FEF3C7" : "var(--cf-ffffff, #FFFFFF)",
                      color: pendienteDatos ? "#92400E" : "var(--ct-1f1c19, #1F1C19)",
                      fontSize: "0.73rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Edit3 size={12} />
                    <span>{pendienteDatos ? "Completar" : "Ver / Editar"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={descargandoPdfIndividualId === r.id}
                    onClick={() => void handleDescargarPdfIndividual(r)}
                    title={`Descargar informe PDF individual (${r.codigoOt})`}
                    aria-label="Descargar PDF"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 8px",
                      borderRadius: "7px",
                      border: "1px solid #D5CFC4",
                      background: "#F8F7F4",
                      color: "#1F1C19",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: descargandoPdfIndividualId === r.id ? "wait" : "pointer",
                    }}
                  >
                    <Download size={12} />
                    <span>PDF</span>
                  </button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [
      tablero.esAdminOperador,
      compartiendoWhatsapp,
      descargandoPdfIndividualId,
      construirResumenWhatsapp,
      handleCompartirWhatsapp,
      handleDescargarPdfIndividual,
      abrirModalEdicionEntrega,
    ]
  );

  const columnasInformesHistoricos = useMemo<ColumnaDataGrid<InformeQuincenalEntregas>[]>(
    () => [
      {
        id: "numero",
        encabezado: "N.º de Informe",
        valor: (i) => i.numeroInforme,
        render: (i) => <strong style={{ color: "var(--ct-1f1c19, #1F1C19)" }}>{i.numeroInforme}</strong>,
      },
      {
        id: "rango",
        encabezado: "Periodo Quincenal",
        valor: (i) => `${i.fechaInicio} ${i.fechaFin}`,
        render: (i) => (
          <span style={{ fontSize: "0.82rem" }}>
            {i.fechaInicio} → {i.fechaFin}
          </span>
        ),
      },
      {
        id: "fecha_emision",
        encabezado: "Fecha Informe",
        valor: (i) => i.fechaInforme,
      },
      {
        id: "total",
        encabezado: "Entregas",
        valor: (i) => i.totalEntregas,
        render: (i) => <strong>{i.totalEntregas} serv.</strong>,
      },
      {
        id: "factura",
        encabezado: "Factura / Estado",
        valor: (i) =>
          `${i.facturaReferencia || ""} ${i.fechaFactura || ""} ${i.pagado ? "Pagada" : "Pendiente"}`,
        render: (i) => {
          const estaPagado = Boolean(i.pagado || i.estadoFacturacion === "PAGADO");
          const estaFacturado = Boolean(
            estaPagado || i.facturado || i.estadoFacturacion === "FACTURADO" || i.facturaReferencia?.trim()
          );
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "0.76rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: "999px",
                    fontSize: "0.69rem",
                    fontWeight: 800,
                    background: estaPagado ? "#ECFDF5" : estaFacturado ? "#FAF6EE" : "#F3F4F6",
                    color: estaPagado ? "#065F46" : estaFacturado ? "#745622" : "#6B7280",
                    border: estaPagado
                      ? "1px solid #A7F3D0"
                      : estaFacturado
                        ? "1px solid #E5D3B3"
                        : "1px solid #D1D5DB",
                  }}
                >
                  {estaPagado ? "✅ Pagada" : estaFacturado ? "🧾 Facturada" : "⏳ Por facturar"}
                </span>
              </div>
              <strong style={{ color: i.facturaReferencia ? "#2F4737" : "#847D74" }}>
                {i.facturaReferencia || "Sin factura"}
              </strong>
              {(i.fechaFactura || i.fechaPago) && (
                <span style={{ color: "#57524C", fontSize: "0.7rem" }}>
                  {i.fechaFactura ? `Fact: ${i.fechaFactura}` : ""}
                  {i.fechaFactura && i.fechaPago ? " · " : ""}
                  {i.fechaPago ? `Pago: ${i.fechaPago}` : ""}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "acciones",
        encabezado: "Acciones",
        valor: (i) => i.pdfUrl || "generar",
        render: (i) => (
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                setInformeEditandoFactura(i);
                setFacturaModalNumero(i.facturaReferencia || "");
                setFacturaModalFecha(
                  i.fechaFactura || i.detalleInforme?.fechaFactura || obtenerFechaYmdEcuador()
                );
                setFacturaModalPagada(Boolean(i.pagado || i.estadoFacturacion === "PAGADO"));
                setFacturaModalFechaPago(
                  i.fechaPago || i.detalleInforme?.fechaPago || obtenerFechaYmdEcuador()
                );
              }}
              title="Actualizar número y fecha de factura del periodo"
              aria-label="Factura"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 10px",
                borderRadius: "8px",
                border: "1px solid #C8B48A",
                background: "#FAF6EE",
                color: "#745622",
                fontSize: "0.75rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Edit3 size={12} />
              <span>Factura</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRegenerarInformeHistorico(i)}
              title="Abrir o descargar el informe PDF oficial"
              aria-label="Descargar PDF"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                borderRadius: "8px",
                border: "none",
                background: "#1F1C19",
                color: "#FFFFFF",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Download size={13} />
              <span>Descargar PDF</span>
            </button>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* BARRA SUPERIOR DE RED, COLA OFFLINE E INSTALACIÓN MÓVIL */}
      {modoSoloAdmin ? (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "14px",
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => {
                setPestana("ordenes_ot");
                setVistaConsultaAdmin("LISTA");
              }}
              title="Ver órdenes en listado"
              aria-label="Lista"
              style={{
                padding: "7px 13px",
                borderRadius: "9px",
                border:
                  pestana === "ordenes_ot" && vistaConsultaAdmin === "LISTA"
                    ? "1.5px solid #1F1C19"
                    : "1px solid #D5CFC4",
                background:
                  pestana === "ordenes_ot" && vistaConsultaAdmin === "LISTA"
                    ? "#1F1C19"
                    : "#FFFFFF",
                color:
                  pestana === "ordenes_ot" && vistaConsultaAdmin === "LISTA"
                    ? "#FFFFFF"
                    : "#57524C",
                fontSize: "0.79rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              📋 Lista
            </button>
            <button
              type="button"
              onClick={() => {
                const resumenActual = obtenerResumenCalendarioMesEcuador(
                  entregasExequiales,
                  calendarioMesYm
                );
                const tieneOrdenesEnDiaSel = entregasExequiales.some(
                  (e) =>
                    e.estado !== "ANULADA" &&
                    obtenerFechaYmdEcuador(e.fechaServicio) === diaSeleccionadoCalendario
                );
                if (!tieneOrdenesEnDiaSel && resumenActual.ultimoDiaConOrden) {
                  setDiaSeleccionadoCalendario(resumenActual.ultimoDiaConOrden);
                }
                setModoDetalleCalendario("DIA");
                setPestana("ordenes_ot");
                setVistaConsultaAdmin("CALENDARIO");
              }}
              title="Consultar órdenes en calendario mensual"
              aria-label="Calendario mes"
              style={{
                padding: "7px 13px",
                borderRadius: "9px",
                border:
                  pestana === "ordenes_ot" && vistaConsultaAdmin === "CALENDARIO"
                    ? "1.5px solid #2F4737"
                    : "1px solid #D5CFC4",
                background:
                  pestana === "ordenes_ot" && vistaConsultaAdmin === "CALENDARIO"
                    ? "#2F4737"
                    : "#FFFFFF",
                color:
                  pestana === "ordenes_ot" && vistaConsultaAdmin === "CALENDARIO"
                    ? "#FFFFFF"
                    : "#57524C",
                fontSize: "0.79rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              🗓️ Calendario mes
            </button>
            <button
              type="button"
              onClick={() => setPestana("informe_quincenal")}
              title="Emitir y administrar informes consolidados IESS"
              aria-label="Informes"
              style={{
                padding: "7px 13px",
                borderRadius: "9px",
                border: pestana === "informe_quincenal" ? "1.5px solid #1F1C19" : "1px solid #D5CFC4",
                background: pestana === "informe_quincenal" ? "#1F1C19" : "#FFFFFF",
                color: pestana === "informe_quincenal" ? "#FFFFFF" : "#57524C",
                fontSize: "0.79rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              📄 Informes ({tablero.informes.length})
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            {colaOffline.length > 0 && (
              <button
                type="button"
                onClick={() => void sincronizarPendientesOffline()}
                disabled={sincronizandoOffline}
                title="Subir entregas almacenadas localmente en el teléfono"
                aria-label="Sincronizar"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 12px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#8F6A2E",
                  color: "#FFFFFF",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: sincronizandoOffline ? "wait" : "pointer",
                }}
              >
                {sincronizandoOffline ? <Loader2 size={14} /> : <Upload size={14} />}
                <span>Sincronizar ({colaOffline.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOtNuevaFecha(
                  vistaConsultaAdmin === "CALENDARIO"
                    ? diaSeleccionadoCalendario
                    : obtenerFechaYmdEcuador()
                );
                setPestana("crear_orden");
              }}
              title="Crear nueva orden (hoy o fecha anterior)"
              aria-label="Crear Orden"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 13px",
                borderRadius: "9px",
                border: "none",
                background: pestana === "crear_orden" ? "#1F1C19" : "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Plus size={14} />
              <span>Crear Orden</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "14px",
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            {(
              [
                { id: "captura" as PestanaEntregas, label: "📸 Capturar Entrega", badge: otsProgramadas.length },
                {
                  id: "ordenes_ot" as PestanaEntregas,
                  label: "📋 Órdenes Exequiales",
                  badge: entregasExequiales.length,
                },
                ...(tablero.esAdminOperador
                  ? [
                      {
                        id: "informe_quincenal" as PestanaEntregas,
                        label: "📄 Emitir Informe IESS",
                        badge: entregasEnRangoInforme.length,
                      },
                      {
                        id: "historico" as PestanaEntregas,
                        label: "🗂️ Histórico",
                        badge: tablero.informes.length,
                      },
                    ]
                  : []),
              ]
            ).map((tab: { id: PestanaEntregas; label: string; badge: number | string }) => {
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
                  <span>{tab.label}</span>
                  <span
                    style={{
                      padding: "1px 7px",
                      borderRadius: "999px",
                      fontSize: "0.7rem",
                      background: activa ? "rgba(255,255,255,0.2)" : "var(--cf-e6e2da, #E6E2DA)",
                      color: activa ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    }}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 11px",
                borderRadius: "999px",
                background: enLinea ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-faf6ee, #FAF6EE)",
                border: `1px solid ${enLinea ? "var(--cb-ceddd3, #CEDDD3)" : "var(--cb-e5d7bc, #E5D7BC)"}`,
                color: enLinea ? "var(--ct-2f4737, #2F4737)" : "var(--ct-745622, #745622)",
                fontSize: "0.76rem",
                fontWeight: 700,
              }}
            >
              {enLinea ? <Wifi size={13} /> : <CloudOff size={13} />}
              <span>{enLinea ? "En línea" : "Modo Offline Activo"}</span>
            </span>

            {colaOffline.length > 0 && (
              <button
                type="button"
                onClick={() => void sincronizarPendientesOffline()}
                disabled={sincronizandoOffline}
                title="Subir entregas almacenadas localmente en el teléfono"
                aria-label="Sincronizar entregas pendientes"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 12px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#8F6A2E",
                  color: "#FFFFFF",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: sincronizandoOffline ? "wait" : "pointer",
                }}
              >
                {sincronizandoOffline ? <Loader2 size={14} /> : <Upload size={14} />}
                <span>Sincronizar ({colaOffline.length})</span>
              </button>
            )}

            {!appInstalada && (
              <button
                type="button"
                onClick={() => void handleInstalarPwa()}
                title="Instalar aplicación en la pantalla de inicio del celular"
                aria-label="Instalar App"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 12px",
                  borderRadius: "9px",
                  border: "1px solid #2F4737",
                  background: "var(--cf-f2f6f3, #F2F6F3)",
                  color: "var(--ct-2b4a36, #2B4A36)",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Smartphone size={14} />
                <span>Instalar App</span>
              </button>
            )}

            <button
              type="button"
              className="btn-responsive-accion"
              onClick={() => void recargarTablero(false)}
              title="Actualizar órdenes y entregas"
              aria-label="Actualizar"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 11px",
                borderRadius: "9px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.79rem",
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

      {tablero.migracionPendiente && (
        <div
          style={{
            padding: "11px 14px",
            borderRadius: "10px",
            background: "var(--cf-faf6ee, #FAF6EE)",
            border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
            color: "var(--ct-745622, #745622)",
            fontSize: "0.81rem",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <AlertTriangle size={16} />
          <span>
            Ejecuta las migraciones{" "}
            <code>20261115000010</code> y <code>20261115000011</code> en Supabase para habilitar el
            almacenamiento centralizado (las capturas en teléfono ya funcionan offline).
          </span>
        </div>
      )}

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
            padding: "12px 14px",
            borderRadius: "12px",
            background: "var(--cf-f2f6f3, #F2F6F3)",
            border: "1px solid var(--cb-ceddd3, #CEDDD3)",
            color: "var(--ct-2b4a36, #2B4A36)",
            fontSize: "0.84rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={16} />
            <span>{mensajeExito}</span>
          </div>
          {ultimaFotoConfirmada && ultimaFotoConfirmada.imagenes.length > 0 && (
            <button
              type="button"
              disabled={compartiendoWhatsapp}
              onClick={() =>
                void handleCompartirWhatsapp({
                  imagenes: ultimaFotoConfirmada.imagenes,
                  textoResumen: ultimaFotoConfirmada.textoResumen,
                })
              }
              title="Enviar fotografía original y georreferenciada por WhatsApp"
              aria-label="WhatsApp"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 13px",
                borderRadius: "9px",
                border: "none",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: compartiendoWhatsapp ? "wait" : "pointer",
              }}
            >
              {compartiendoWhatsapp ? <Loader2 size={14} /> : <MessageCircle size={14} />}
              <span>
                WhatsApp ({ultimaFotoConfirmada.imagenes.length})
              </span>
            </button>
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 1: CAPTURA MÓVIL DE ENTREGA (ESTILO GPS MAP CAMERA + WHATSAPP)
      ===================================================================== */}
      {pestana === "captura" && (
        <form
          onSubmit={(e) => void handleRegistrarEntregaCampo(e)}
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
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {esSubcontratado && (
              <div
                style={{
                  flex: "1 1 100%",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  background: "var(--cf-faf6ee, #FAF6EE)",
                  border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                  color: "var(--ct-745622, #745622)",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                }}
              >
                🛵 Modo Delivery Subcontratado: ves únicamente las entregas asignadas a tu cuenta.
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setTipoOrigenCaptura("ORDEN_TRABAJO_CONVENIO");
                setModoCapturaExequial("SALA");
                limpiarFormularioCaptura();
                setOpcionServicio("Set condolencias (3 arreglos)");
                setDescripcionServicioLibre("");
              }}
              style={{
                flex: "1 1 220px",
                padding: "12px 14px",
                borderRadius: "12px",
                border:
                  tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SALA"
                    ? "2px solid var(--cb-1f1c19, #1F1C19)"
                    : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background:
                  tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SALA"
                    ? "var(--cf-f8f7f4, #F8F7F4)"
                    : "var(--cf-ffffff, #FFFFFF)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <strong style={{ display: "block", fontSize: "0.9rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                🕊️ Entregas Exequiales ({totalPendientesExequialesPorSala} pend.)
              </strong>
              <span style={{ fontSize: "0.76rem", color: "var(--ct-847d74, #847D74)" }}>
                Elige sala/orden para tomar Foto Original + GPS y enviar por WhatsApp
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTipoOrigenCaptura("ORDEN_TRABAJO_CONVENIO");
                setModoCapturaExequial("SOLO_FOTO");
                setModoFechaEntrega("HOY");
                setEstamparSelloEnFoto(true);
                limpiarFormularioCaptura();
              }}
              style={{
                flex: "1 1 200px",
                padding: "12px 14px",
                borderRadius: "12px",
                border:
                  tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SOLO_FOTO"
                    ? "2px solid #8F6A2E"
                    : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background:
                  tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SOLO_FOTO"
                    ? "#FAF6EE"
                    : "var(--cf-ffffff, #FFFFFF)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <strong style={{ display: "block", fontSize: "0.9rem", color: "#745622" }}>
                📷 Solo Fotografía
              </strong>
              <span style={{ fontSize: "0.76rem", color: "#8F6A2E" }}>
                Captura Original + GPS y envía por WhatsApp sin crear orden
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTipoOrigenCaptura("PEDIDO_TIENDA");
                setModoCapturaExequial("SALA");
                limpiarFormularioCaptura();
                setDescripcionServicioLibre("Entrega de pedido floral");
              }}
              style={{
                flex: "1 1 220px",
                padding: "12px 14px",
                borderRadius: "12px",
                border:
                  tipoOrigenCaptura === "PEDIDO_TIENDA"
                    ? "2px solid #2F4737"
                    : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: tipoOrigenCaptura === "PEDIDO_TIENDA" ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-ffffff, #FFFFFF)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <strong style={{ display: "block", fontSize: "0.9rem", color: "var(--ct-2b4a36, #2B4A36)" }}>
                🛍️ Resto de Pedidos ({tablero.pedidosPendientesTienda.length})
              </strong>
              <span style={{ fontSize: "0.76rem", color: "var(--ct-2f4737, #2F4737)" }}>
                Confirmar entrega fotográfica de pedidos Web / WhatsApp / Tienda
              </span>
            </button>
          </div>

          {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SOLO_FOTO" && (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                background: "#FAF6EE",
                border: "1px solid #E5D7BC",
                color: "#745622",
                fontSize: "0.82rem",
                lineHeight: 1.45,
              }}
            >
              <strong>Modo Solo Fotografía:</strong> toma o adjunta la foto para generar al instante
              la <strong>Original</strong> y la <strong>Georreferenciada (GPS)</strong> y enviarlas por
              WhatsApp sin crear ni modificar ninguna orden en el sistema.
            </div>
          )}

          {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SALA" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <label
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 800,
                    color: "var(--ct-1f1c19, #1F1C19)",
                  }}
                >
                  Salas y Órdenes Pendientes ({totalPendientesExequialesPorSala})
                </label>
                {otSeleccionadaObj ? (
                  <span
                    style={{
                      fontSize: "0.76rem",
                      fontWeight: 700,
                      padding: "3px 10px",
                      borderRadius: "999px",
                      background: "#EEF5F0",
                      border: "1px solid #CEDDD3",
                      color: "#2F4737",
                    }}
                  >
                    Actualizando {otSeleccionadaObj.codigoOt} · {resolverSalaExequialEfectiva(otSeleccionadaObj.salaServicio)}
                  </span>
                ) : salaServicio ? (
                  <span
                    style={{
                      fontSize: "0.76rem",
                      fontWeight: 700,
                      padding: "3px 10px",
                      borderRadius: "999px",
                      background: "#FAF6EE",
                      border: "1px solid #E5D7BC",
                      color: "#745622",
                    }}
                  >
                    Creará orden en {salaServicio}
                  </span>
                ) : null}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))",
                  gap: "10px",
                }}
              >
                {OPCIONES_SALA_EXEQUIALES.map((opSala) => {
                  const pendientesSala = pendientesExequialesPorSala[opSala] ?? [];
                  const salaActiva = salaServicio === opSala;
                  const esOfi = esSalaOficinaSinRestriccion(opSala);
                  const evalSala = evaluarControlDiarioSetCondolencias({
                    entregasExistentes: entregasParaControlDiario,
                    salaServicio: opSala,
                    descripcionServicio,
                    fechaServicioYmd: fechaActivaControlYmd,
                    entregaIdActual: otSeleccionadaId || null,
                  });
                  const entregadasDia = evalSala.existentesMismoDia.length;

                  return (
                    <div
                      key={opSala}
                      style={{
                        padding: "11px 12px",
                        borderRadius: "12px",
                        border: salaActiva
                          ? "2px solid #2F4737"
                          : pendientesSala.length > 0
                            ? "1.5px solid #CEDDD3"
                            : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: salaActiva ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-ffffff, #FFFFFF)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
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
                        <strong style={{ fontSize: "0.86rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                          🏛️ {opSala}
                        </strong>
                        {esOfi ? (
                          <span
                            style={{
                              fontSize: "0.68rem",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: "999px",
                              background: "#EEF5F0",
                              color: "#2F4737",
                            }}
                          >
                            {pendientesSala.length} pend · N perm.
                          </span>
                        ) : entregadasDia > 0 ? (
                          <span
                            style={{
                              fontSize: "0.68rem",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: "999px",
                              background: "#FEF3C7",
                              color: "#92400E",
                            }}
                          >
                            {entregadasDia} entregada hoy
                          </span>
                        ) : null}
                      </div>

                      {pendientesSala.length > 0 && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                          {pendientesSala.map((ot) => {
                            const otSel = otSeleccionadaId === ot.id;
                            const listo = ot.estadoTaller === "LISTO_ENTREGA";
                            const enPrep = ot.estadoTaller === "EN_PREPARACION";
                            return (
                              <button
                                key={ot.id}
                                type="button"
                                onClick={() => {
                                  handleSeleccionarOtProgramada(otSel ? "" : ot.id);
                                  if (!otSel) setSalaServicio(opSala);
                                }}
                                title={`Seleccionar orden ${ot.codigoOt} en ${opSala}`}
                                aria-label={`Orden ${ot.codigoOt}`}
                                style={{
                                  padding: "7px 9px",
                                  borderRadius: "9px",
                                  border: otSel ? "2px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                  background: otSel ? "#2F4737" : "var(--cf-f8f7f4, #F8F7F4)",
                                  color: otSel ? "#FFFFFF" : "var(--ct-1f1c19, #1F1C19)",
                                  textAlign: "left",
                                  cursor: "pointer",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "2px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "6px",
                                    fontSize: "0.77rem",
                                    fontWeight: 800,
                                  }}
                                >
                                  <span>
                                    {ot.codigoOt}
                                    {ot.horaSolicitada
                                      ? ` · ⏰ ${formatearVentanaExequialDesdeLimite(ot.horaSolicitada) || ot.horaSolicitada}`
                                      : ""}
                                  </span>
                                  <span style={{ fontSize: "0.68rem", fontWeight: 700 }}>
                                    {listo ? "🟢 Listo" : enPrep ? "🔨 Prep." : "📨 Taller"}
                                  </span>
                                </div>
                                <span
                                  style={{
                                    fontSize: "0.72rem",
                                    opacity: otSel ? 0.92 : 0.8,
                                  }}
                                >
                                  {ot.descripcionServicio}
                                  {!esNombreFallecidoPendiente(ot.fallecidoDestinatario)
                                    ? ` · ${ot.fallecidoDestinatario}`
                                    : ""}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          handleSeleccionarOtProgramada("");
                          setSalaServicio(opSala);
                        }}
                        title={`Crear nueva entrega directa en ${opSala}`}
                        aria-label={pendientesSala.length > 0 ? `Nueva en ${opSala}` : `Seleccionar ${opSala}`}
                        style={{
                          padding: "7px 10px",
                          borderRadius: "8px",
                          border:
                            salaActiva && !otSeleccionadaId
                              ? "1.5px solid #2F4737"
                              : "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                          background:
                            salaActiva && !otSeleccionadaId ? "#2F4737" : "var(--cf-f8f7f4, #F8F7F4)",
                          color:
                            salaActiva && !otSeleccionadaId ? "#FFFFFF" : "var(--ct-2b4a36, #2B4A36)",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          textAlign: "center",
                        }}
                      >
                        {pendientesSala.length > 0
                          ? salaActiva && !otSeleccionadaId
                            ? "✓ Nueva seleccionada"
                            : "+ Nueva aquí"
                          : salaActiva && !otSeleccionadaId
                            ? "✓ Seleccionada"
                            : "Tomar Foto aquí"}
                      </button>
                    </div>
                  );
                })}
              </div>

              {controlDiarioSala.requiereConfirmacion && (
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: "10px",
                    background: "#FEF3C7",
                    border: "1px solid #F59E0B",
                    color: "#92400E",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                  }}
                >
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  <span>
                    Ya existe {controlDiarioSala.existentesMismoDia.length} Set condolencias en{" "}
                    <strong>{salaServicio}</strong> para el <strong>{fechaActivaControlYmd}</strong>.
                    Puedes reportarlo, pero te pediremos confirmación antes de guardar.
                  </span>
                </div>
              )}
            </div>
          )}

          {tipoOrigenCaptura === "PEDIDO_TIENDA" && (
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "var(--ct-1f1c19, #1F1C19)",
                  marginBottom: "6px",
                }}
              >
                Seleccionar Pedido Pendiente de Entrega ({tablero.pedidosPendientesTienda.length})
              </label>
              <SelectConBuscador
                value={pedidoSeleccionadoId}
                onChange={(e) => handleSeleccionarPedidoTienda(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.86rem",
                }}
              >
                <option value="">-- Selecciona un pedido o llena manualmente abajo --</option>
                {tablero.pedidosPendientesTienda.map((p) => (
                  <option key={p.proformaId} value={p.proformaId}>
                    {p.estadoTaller === "LISTO_ENTREGA"
                      ? "🟢 [Listo] "
                      : p.estadoTaller === "EN_PREPARACION"
                        ? "🔨 [Preparación] "
                        : ""}
                    {p.codigoOrden} · {p.fechaEntrega || ""} {p.franjaHoraria ? `(${p.franjaHoraria})` : ""} ·{" "}
                    {p.destinatarioNombre} — {p.resumenItems}
                  </option>
                ))}
              </SelectConBuscador>

              {pedidoTiendaSeleccionadoObj?.enlaceMapa && (
                <div style={{ marginTop: "8px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <a
                    href={pedidoTiendaSeleccionadoObj.enlaceMapa}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir ubicación de destino en Google Maps / Waze"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      background: "var(--cf-f4f2ee, #F4F2EE)",
                      border: "1px solid var(--cb-ddd8ce, #DDD8CE)",
                      color: "var(--ct-221e1b, #221E1B)",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      textDecoration: "none",
                    }}
                  >
                    <Navigation size={13} />
                    <span>Abrir Mapa Destino</span>
                  </a>
                </div>
              )}

              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border:
                    costoDeliveryRealTiendaInput.trim() !== "" &&
                    Number.isFinite(Number(costoDeliveryRealTiendaInput.replace(",", "."))) &&
                    Number(costoDeliveryRealTiendaInput.replace(",", ".")) >= 0
                      ? "1px solid #86EFAC"
                      : "1.5px solid #F59E0B",
                  background:
                    costoDeliveryRealTiendaInput.trim() !== "" &&
                    Number.isFinite(Number(costoDeliveryRealTiendaInput.replace(",", "."))) &&
                    Number(costoDeliveryRealTiendaInput.replace(",", ".")) >= 0
                      ? "#F0FDF4"
                      : "#FFFBEB",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <label
                    htmlFor="costo-delivery-real-consola"
                    style={{ fontSize: "0.78rem", fontWeight: 800, color: "#1F1C19" }}
                  >
                    Valor real pagado al delivery (USD) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setCostoDeliveryRealTiendaInput("0")}
                    style={{
                      padding: "2px 8px",
                      borderRadius: "999px",
                      border: "1px solid #D5CFC4",
                      background: "#FFFFFF",
                      color: "#3A3530",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Usar $0
                  </button>
                </div>
                <input
                  id="costo-delivery-real-consola"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  placeholder="Ej: 4.50 o 0 si no tuvo costo"
                  value={costoDeliveryRealTiendaInput}
                  onChange={(e) => setCostoDeliveryRealTiendaInput(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "#FFFFFF",
                    color: "#1F1C19",
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    fontFamily: "inherit",
                    boxSizing: "border-box",
                  }}
                />
                <span style={{ fontSize: "0.7rem", color: "#57524C" }}>
                  Obligatorio (puede ser $0). Para comisiones se resta este valor + $3.00 fijos.
                </span>
              </div>
            </div>
          )}

          {/* BARRA DE COMPARTIR UBICACIÓN GPS EN VIVO MIENTRAS ESTÁ EN RUTA */}
          {(otSeleccionadaId || pedidoSeleccionadoId || enRutaActiva) && (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "12px",
                background: enRutaActiva ? "var(--cf-f2f6f3, #F2F6F3)" : "var(--cf-f8f7f4, #F8F7F4)",
                border: enRutaActiva ? "1.5px solid #2F4737" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <strong
                  style={{
                    fontSize: "0.84rem",
                    color: enRutaActiva ? "var(--ct-2b4a36, #2B4A36)" : "var(--ct-1f1c19, #1F1C19)",
                  }}
                >
                  {enRutaActiva
                    ? "🛵 Compartiendo ubicación en vivo con la tienda"
                    : "🛵 ¿Ya saliste a entregar este pedido?"}
                </strong>
                <span style={{ fontSize: "0.75rem", color: "var(--ct-57524c, #57524C)" }}>
                  {enRutaActiva
                    ? `${ultimoPulsoRutaTexto || "GPS activo"} · Se apagará solo al confirmar la entrega.`
                    : "Activa Iniciar Ruta para que Ventas y Operaciones vean tu avance en vivo."}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  enRutaActiva ? void detenerSeguimientoRuta(true) : iniciarSeguimientoRuta()
                }
                title={
                  enRutaActiva
                    ? "Detener envío de ubicación GPS en ruta"
                    : "Compartir ubicación GPS en vivo mientras vas en camino"
                }
                aria-label={enRutaActiva ? "Detener Ruta" : "Iniciar Ruta"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "9px",
                  border: "none",
                  background: enRutaActiva ? "#8A2E2E" : "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                <Navigation size={14} />
                <span>{enRutaActiva ? "Detener Ruta" : "Iniciar Ruta"}</span>
              </button>
            </div>
          )}

          {/* 0. FECHA DE ENTREGA EXEQUIAL (HOY O RETROACTIVA DEL MES ACTUAL) */}
          {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SALA" && (
            <div
              style={{
                padding: "13px 15px",
                borderRadius: "13px",
                background:
                  modoFechaEntrega === "PREVIO_MES" ? "#FAF6EE" : "var(--cf-f8f7f4, #F8F7F4)",
                border:
                  modoFechaEntrega === "PREVIO_MES"
                    ? "1px solid #E5D7BC"
                    : "1px solid var(--cb-e6e2da, #E6E2DA)",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                  <CalendarDays size={16} color="#2F4737" />
                  <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "#1F1C19" }}>
                    Fecha de entrega
                  </span>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setModoFechaEntrega("HOY");
                      setEstamparSelloEnFoto(true);
                      setEstadoGpsTexto("Listo para capturar GPS");
                    }}
                    title="Registrar entrega realizada hoy"
                    aria-label="Hoy"
                    style={{
                      padding: "6px 12px",
                      borderRadius: "9px",
                      border:
                        modoFechaEntrega === "HOY" ? "1.5px solid #2F4737" : "1px solid #D5CFC4",
                      background: modoFechaEntrega === "HOY" ? "#2F4737" : "#FFFFFF",
                      color: modoFechaEntrega === "HOY" ? "#FFFFFF" : "#3A3530",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModoFechaEntrega("PREVIO_MES");
                      setEstamparSelloEnFoto(false);
                      setEstadoGpsTexto("Registro de fecha previa (sin GPS en vivo)");
                    }}
                    title="Registrar una entrega realizada días atrás dentro del mes actual"
                    aria-label="Fecha previa"
                    style={{
                      padding: "6px 12px",
                      borderRadius: "9px",
                      border:
                        modoFechaEntrega === "PREVIO_MES"
                          ? "1.5px solid #8F6A2E"
                          : "1px solid #D5CFC4",
                      background: modoFechaEntrega === "PREVIO_MES" ? "#8F6A2E" : "#FFFFFF",
                      color: modoFechaEntrega === "PREVIO_MES" ? "#FFFFFF" : "#3A3530",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Fecha previa (mes)
                  </button>
                </div>
              </div>

              {modoFechaEntrega === "PREVIO_MES" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
                    gap: "10px",
                    alignItems: "end",
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        color: "#57524C",
                        marginBottom: "4px",
                      }}
                    >
                      Día del mes ({rangoMesActual.inicioMes} a {rangoMesActual.hoy}) *
                    </label>
                    <input
                      type="date"
                      value={fechaEntregaPrevia}
                      min={rangoMesActual.inicioMes}
                      max={rangoMesActual.hoy}
                      onChange={(ev) => setFechaEntregaPrevia(ev.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid #C8B48A",
                        background: "#FFFFFF",
                        fontSize: "0.84rem",
                        fontWeight: 600,
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        color: "#57524C",
                        marginBottom: "4px",
                      }}
                    >
                      Hora aproximada
                    </label>
                    <input
                      type="time"
                      value={horaEntregaPrevia}
                      onChange={(ev) => setHoraEntregaPrevia(ev.target.value || "12:00")}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid #C8B48A",
                        background: "#FFFFFF",
                        fontSize: "0.84rem",
                      }}
                    />
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "#745622", lineHeight: 1.4 }}>
                    Se guardará con esta fecha y aparecerá automáticamente en el informe del periodo.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. DESCRIPCIÓN DEL SERVICIO (OCULTO EN MODO SOLO FOTOGRAFÍA) */}
          {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SOLO_FOTO" ? null : tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <label
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                }}
              >
                Descripción del Servicio
              </label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {(
                  [
                    ...OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((label) => ({
                      valor: label,
                      etiqueta: label,
                    })),
                    { valor: "OTROS" as const, etiqueta: "Otros (editable)" },
                  ] as const
                ).map((item) => {
                  const activa = opcionServicio === item.valor;
                  return (
                    <button
                      key={item.valor}
                      type="button"
                      onClick={() => setOpcionServicio(item.valor)}
                      title={`Seleccionar ${item.etiqueta}`}
                      aria-label={item.etiqueta}
                      style={{
                        flex: "1 1 180px",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: activa ? "2px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: activa ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                        color: activa ? "#FFFFFF" : "var(--ct-221e1b, #221E1B)",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      {item.etiqueta}
                    </button>
                  );
                })}
              </div>

              {opcionServicio === "OTROS" && (
                <input
                  type="text"
                  value={descripcionServicioLibre}
                  onChange={(e) => setDescripcionServicioLibre(e.target.value)}
                  placeholder="Escribe el detalle del arreglo (ej. 2 pedestales + corona)"
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--cb-847d74, #847D74)",
                    fontSize: "0.85rem",
                    background: "var(--cf-f8f7f4, #F8F7F4)",
                  }}
                />
              )}
            </div>
          ) : (
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                  marginBottom: "4px",
                }}
              >
                Descripción del Pedido
              </label>
              <input
                type="text"
                value={descripcionServicioLibre}
                onChange={(e) => setDescripcionServicioLibre(e.target.value)}
                placeholder="Detalle del pedido floral entregado"
                style={{
                  width: "100%",
                  padding: "9px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.85rem",
                }}
              />
            </div>
          )}

          {/* 3. CÁMARA + GEORREFERENCIA ESTAMPADA EN LA IMAGEN + COMPARTIR WHATSAPP */}
          <div
            style={{
              padding: "16px",
              borderRadius: "14px",
              background: "var(--cf-f8f7f4, #F8F7F4)",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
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
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoFechaEntrega === "PREVIO_MES" ? (
                  <>
                    <CalendarDays size={18} style={{ color: "#8F6A2E", flexShrink: 0 }} />
                    <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--ct-221e1b, #221E1B)" }}>
                      Entrega previa: {fechaEntregaPrevia} · {horaEntregaPrevia}
                    </span>
                  </>
                ) : (
                  <>
                    <MapPin
                      size={18}
                      style={{ color: latitud != null ? "var(--ct-2f4737, #2F4737)" : "var(--ct-8f6a2e, #8F6A2E)", flexShrink: 0 }}
                    />
                    <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--ct-221e1b, #221E1B)" }}>
                      {estadoGpsTexto}
                    </span>
                  </>
                )}
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {!(tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoFechaEntrega === "PREVIO_MES") && (
                  <>
                    <button
                      type="button"
                      onClick={() => void capturarUbicacionGps()}
                      disabled={obteniendoGps}
                      title="Actualizar coordenadas GPS actuales del teléfono"
                      aria-label="Capturar GPS"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 13px",
                        borderRadius: "9px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-1f1c19, #1F1C19)",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor: obteniendoGps ? "wait" : "pointer",
                      }}
                    >
                      {obteniendoGps ? <Loader2 size={14} /> : <Navigation size={14} />}
                      <span>Capturar GPS</span>
                    </button>

                    <label
                      title="Abrir cámara para confirmar entrega"
                      aria-label="Tomar Foto"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "7px",
                        padding: "9px 15px",
                        borderRadius: "9px",
                        background: "#1F1C19",
                        color: "#FFFFFF",
                        fontSize: "0.83rem",
                        fontWeight: 700,
                        cursor: procesandoFoto ? "wait" : "pointer",
                      }}
                    >
                      {procesandoFoto ? <Loader2 size={15} /> : <Camera size={15} />}
                      <span>Tomar Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => void handleTomarOSubirFotoEntrega(e)}
                        disabled={procesandoFoto}
                        style={{ display: "none" }}
                      />
                    </label>
                  </>
                )}

                <label
                  title="Adjuntar foto de confirmación desde galería o archivos"
                  aria-label="Adjuntar Imagen"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 14px",
                    borderRadius: "9px",
                    border:
                      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" &&
                      modoFechaEntrega === "PREVIO_MES"
                        ? "none"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background:
                      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" &&
                      modoFechaEntrega === "PREVIO_MES"
                        ? "#1F1C19"
                        : "var(--cf-ffffff, #FFFFFF)",
                    color:
                      tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" &&
                      modoFechaEntrega === "PREVIO_MES"
                        ? "#FFFFFF"
                        : "var(--ct-57524c, #57524C)",
                    fontSize: "0.81rem",
                    fontWeight: 700,
                    cursor: procesandoFoto ? "wait" : "pointer",
                  }}
                >
                  {procesandoFoto ? <Loader2 size={14} /> : <Upload size={14} />}
                  <span>
                    {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" &&
                    modoFechaEntrega === "PREVIO_MES"
                      ? "Adjuntar Imagen"
                      : "Galería"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleTomarOSubirFotoEntrega(e)}
                    disabled={procesandoFoto}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
            </div>

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                fontSize: "0.76rem",
                color: "var(--ct-57524c, #57524C)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={estamparSelloEnFoto}
                onChange={(e) => setEstamparSelloEnFoto(e.target.checked)}
              />
              <span>
                Estampar fecha y sala sobre la imagen (desmarcar si la foto ya trae sello)
              </span>
            </label>

            {fotoCapturadaDataUrl && (() => {
              const imagenesPreview: ItemImagenCompartirWhatsapp[] = [
                ...(fotoBaseSinSelloDataUrl
                  ? [
                      {
                        origen: fotoBaseSinSelloDataUrl,
                        nombreArchivo: `${(salaServicio || "tinkay").replace(/[^a-zA-Z0-9-_]/g, "_")}-original.jpg`,
                        etiqueta: "Foto Original",
                      },
                    ]
                  : []),
                ...(fotoCapturadaDataUrl !== fotoBaseSinSelloDataUrl
                  ? [
                      {
                        origen: fotoCapturadaDataUrl,
                        nombreArchivo: `${(salaServicio || "tinkay").replace(/[^a-zA-Z0-9-_]/g, "_")}-georreferencia.jpg`,
                        etiqueta: "Con Georreferencia",
                      },
                    ]
                  : []),
              ];
              return (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      fotoBaseSinSelloDataUrl && fotoCapturadaDataUrl !== fotoBaseSinSelloDataUrl
                        ? "repeat(auto-fit, minmax(220px, 1fr))"
                        : "1fr",
                    gap: "10px",
                  }}
                >
                  {fotoBaseSinSelloDataUrl && fotoCapturadaDataUrl !== fotoBaseSinSelloDataUrl && (
                    <div
                      style={{
                        background: "#1F1C19",
                        borderRadius: "12px",
                        padding: "6px",
                        border: "1px solid #4A453F",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#E6E2DA" }}>
                        Foto Original
                      </span>
                      <img
                        src={fotoBaseSinSelloDataUrl}
                        alt="Fotografía original sin sello"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "340px",
                          width: "auto",
                          height: "auto",
                          objectFit: "contain",
                          borderRadius: "8px",
                        }}
                      />
                    </div>
                  )}

                  <div
                    style={{
                      background: "#1F1C19",
                      borderRadius: "12px",
                      padding: "6px",
                      border: "2px solid #2F4737",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#CEDDD3" }}>
                      {fotoCapturadaDataUrl !== fotoBaseSinSelloDataUrl
                        ? "Con Georreferencia (GPS)"
                        : "Fotografía Capturada"}
                    </span>
                    <img
                      src={fotoCapturadaDataUrl}
                      alt="Fotografía con mapa GPS y georreferencia incrustada"
                      style={{
                        maxWidth: "100%",
                        maxHeight: "340px",
                        width: "auto",
                        height: "auto",
                        objectFit: "contain",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={compartiendoWhatsapp}
                    onClick={() =>
                      void handleCompartirWhatsapp({
                        imagenes: imagenesPreview,
                        textoResumen: construirResumenWhatsapp({
                          codigoOt: otSeleccionadaObj?.codigoOt,
                          sala:
                            tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" &&
                            modoCapturaExequial === "SALA"
                              ? salaServicio || undefined
                              : undefined,
                          servicio:
                            modoCapturaExequial === "SOLO_FOTO"
                              ? "Registro fotográfico con georreferencia"
                              : descripcionServicio,
                          fallecido: fallecidoDestinatario.trim(),
                          ubicacion:
                            ubicacionNombre.trim() || direccionGpsResuelta?.direccionCompleta,
                          lat: latitud,
                          lng: longitud,
                        }),
                      })
                    }
                    title="Compartir imagen original y georreferenciada por WhatsApp"
                    aria-label="WhatsApp"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "7px",
                      padding: "9px 15px",
                      borderRadius: "9px",
                      border: "none",
                      background: "#2F4737",
                      color: "#FFFFFF",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: compartiendoWhatsapp ? "wait" : "pointer",
                    }}
                  >
                    {compartiendoWhatsapp ? <Loader2 size={15} /> : <MessageCircle size={15} />}
                    <span>WhatsApp ({imagenesPreview.length})</span>
                  </button>

                  {imagenesPreview.map((imgItem, idxImg) => (
                    <button
                      key={`${imgItem.etiqueta}-${idxImg}`}
                      type="button"
                      onClick={() =>
                        handleDescargarFotoLocal(
                          imgItem.origen,
                          (imgItem.nombreArchivo || "evidencia").replace(/\.jpg$/i, "")
                        )
                      }
                      title={`Descargar ${imgItem.etiqueta}`}
                      aria-label={`Descargar ${imgItem.etiqueta}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 12px",
                        borderRadius: "9px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-1f1c19, #1F1C19)",
                        fontSize: "0.79rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Download size={14} />
                      <span>{imgItem.etiqueta}</span>
                    </button>
                  ))}

                  {modoCapturaExequial === "SOLO_FOTO" && (
                    <button
                      type="button"
                      onClick={() => limpiarFormularioCaptura()}
                      title="Limpiar captura y tomar una nueva fotografía"
                      aria-label="Nueva Foto"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 13px",
                        borderRadius: "9px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-f8f7f4, #F8F7F4)",
                        color: "var(--ct-57524c, #57524C)",
                        fontSize: "0.79rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Camera size={14} />
                      <span>Nueva Foto</span>
                    </button>
                  )}
                </div>
              </div>
              );
            })()}
          </div>

          {/* 4. DATOS COMPLEMENTARIOS Y BOTÓN GUARDAR (OCULTOS EN MODO SOLO FOTOGRAFÍA) */}
          {!(tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && modoCapturaExequial === "SOLO_FOTO") && (
          <>
          <details
            open={tipoOrigenCaptura === "PEDIDO_TIENDA"}
            style={{
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "12px",
              padding: "12px 14px",
              background: "#FAF8F4",
            }}
          >
            <summary
              style={{
                cursor: "pointer",
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "#2F4737",
              }}
            >
              Datos opcionales: fallecido, responsable y coordinador (admin completa luego)
            </summary>

            <div
              style={{
                marginTop: "12px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "12px",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "var(--ct-57524c, #57524C)",
                    marginBottom: "4px",
                  }}
                >
                  {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO"
                    ? "Nombre del Fallecido (opcional)"
                    : "Destinatario / Orden"}
                </label>
                <input
                  type="text"
                  value={fallecidoDestinatario}
                  onChange={(e) => setFallecidoDestinatario(e.target.value)}
                  placeholder={
                    tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO"
                      ? "Dejar vacío si completa admin luego"
                      : "Nombre de quien recibe"
                  }
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "#FFFFFF",
                    fontSize: "0.85rem",
                  }}
                />
              </div>

              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "6px",
                    marginBottom: "4px",
                  }}
                >
                  <label
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "var(--ct-57524c, #57524C)",
                    }}
                  >
                    Responsable (opcional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setResponsableEntrega(tablero.usuarioActualNombre || "")}
                    title="Asignar mi nombre como responsable de entrega"
                    aria-label="Usar mi nombre"
                    style={{
                      border: "1px solid #CEDDD3",
                      background: "#EEF5F0",
                      color: "#2F4737",
                      borderRadius: "999px",
                      padding: "2px 8px",
                      fontSize: "0.69rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <UserCheck size={11} />
                    <span>Usar mi nombre</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={responsableEntrega}
                  onChange={(e) => setResponsableEntrega(e.target.value)}
                  placeholder="Vacío = sin responsable (completa admin)"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "#FFFFFF",
                    fontSize: "0.85rem",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "var(--ct-57524c, #57524C)",
                    marginBottom: "4px",
                  }}
                >
                  Ubicación / Funeraria (opcional)
                </label>
                <input
                  type="text"
                  value={ubicacionNombre}
                  onChange={(e) => setUbicacionNombre(e.target.value)}
                  placeholder="Opcional (ej. Exequiales IESS)"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "#FFFFFF",
                    fontSize: "0.85rem",
                  }}
                />
              </div>

              {tipoOrigenCaptura === "ORDEN_TRABAJO_CONVENIO" && (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "var(--ct-57524c, #57524C)",
                      marginBottom: "4px",
                    }}
                  >
                    Coordinador IESS (opcional)
                  </label>
                  <input
                    type="text"
                    value={coordinadorNombre}
                    onChange={(e) => setCoordinadorNombre(e.target.value)}
                    placeholder="Ej. Cristian Montaluiza"
                    style={{
                      width: "100%",
                      padding: "9px 11px",
                      borderRadius: "9px",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: "#FFFFFF",
                      fontSize: "0.85rem",
                    }}
                  />
                </div>
              )}

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    color: "var(--ct-57524c, #57524C)",
                    marginBottom: "4px",
                  }}
                >
                  Observaciones (opcional)
                </label>
                <input
                  type="text"
                  value={observacionesCaptura}
                  onChange={(e) => setObservacionesCaptura(e.target.value)}
                  placeholder="Nota breve si hace falta"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "#FFFFFF",
                    fontSize: "0.85rem",
                  }}
                />
              </div>
            </div>
          </details>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              paddingTop: "8px",
              borderTop: "1px solid var(--cb-f4f2ee, #F4F2EE)",
            }}
          >
            <span style={{ fontSize: "0.79rem", color: "var(--ct-847d74, #847D74)" }}>
              Responsable:{" "}
              <strong>
                {responsableEntrega.trim() || "Sin asignar (completa admin luego)"}
              </strong>
            </span>

            <button
              type="submit"
              disabled={guardandoEntrega}
              title="Registrar entrega (en línea o en memoria offline)"
              aria-label="Reportar Entrega"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "11px 22px",
                borderRadius: "10px",
                border: "none",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.88rem",
                fontWeight: 700,
                cursor: guardandoEntrega ? "wait" : "pointer",
              }}
            >
              {guardandoEntrega ? <Loader2 size={16} /> : <CheckCircle2 size={16} />}
              <span>
                {guardandoEntrega
                  ? "Guardando..."
                  : otSeleccionadaId
                    ? "Actualizar Orden"
                    : "Reportar Entrega"}
              </span>
            </button>
          </div>
          </>
          )}
        </form>
      )}

      {/* =====================================================================
          PESTAÑA 2: ÓRDENES DE TRABAJO DIRECTAS (EXEQUIALES DEL IESS)
      ===================================================================== */}
      {pestana === "ordenes_ot" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {tablero.esAdminOperador && !modoSoloAdmin && (
          <form
            onSubmit={(e) => void handleProgramarOt(e)}
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
              Programar Nueva Orden de Trabajo — Exequiales del IESS
            </h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <label style={{ fontSize: "0.72rem", fontWeight: 800, color: "#92400E" }}>
                  Hora máxima de entrega *
                </label>
                <input
                  type="time"
                  required
                  value={otNuevaHoraMax}
                  onChange={(e) => setOtNuevaHoraMax(e.target.value)}
                  aria-label="Hora máxima de entrega"
                  style={{
                    padding: "8px 11px",
                    borderRadius: "9px",
                    border: "1.5px solid #2F4737",
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    background: "var(--cf-f8f7f4, #F8F7F4)",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ct-57524c, #57524C)" }}>
                  Sala (opcional)
                </label>
                <SelectConBuscador
                  value={otNuevaSala}
                  onChange={(e) => setOtNuevaSala(e.target.value)}
                  aria-label="Sala de servicio"
                  style={{
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                    fontWeight: 600,
                    background: "var(--cf-f8f7f4, #F8F7F4)",
                  }}
                >
                  <option value="">Sin sala (Capilla / Oficina)</option>
                  {OPCIONES_SALA_EXEQUIALES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </SelectConBuscador>
              </div>

              <SelectConBuscador
                value={otNuevaOpcionServicio}
                onChange={(e) =>
                  setOtNuevaOpcionServicio(
                    e.target.value as
                      | "Set condolencias (3 arreglos)"
                      | "Cubre cofre (1 arreglo)"
                      | "OTROS"
                  )
                }
                aria-label="Descripción del servicio"
                style={{
                  padding: "9px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.84rem",
                }}
              >
                {OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
                <option value="OTROS">Otros (editable)</option>
              </SelectConBuscador>

              {otNuevaOpcionServicio === "OTROS" && (
                <input
                  type="text"
                  value={otNuevaDescripcionLibre}
                  onChange={(e) => setOtNuevaDescripcionLibre(e.target.value)}
                  placeholder="Detalle libre del servicio"
                  style={{
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                  }}
                />
              )}

              <input
                type="text"
                value={otNuevaFallecido}
                onChange={(e) => setOtNuevaFallecido(e.target.value)}
                placeholder="Persona Fallecida (opcional)"
                style={{
                  padding: "9px 11px",
                  borderRadius: "9px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.84rem",
                }}
              />

              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="text"
                  value={otNuevaCoordinador}
                  onChange={(e) => setOtNuevaCoordinador(e.target.value)}
                  placeholder="Coordinador IESS (opcional)"
                  style={{
                    flex: 1,
                    padding: "9px 11px",
                    borderRadius: "9px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                  }}
                />
                <button
                  type="submit"
                  disabled={creandoOt}
                  title="Crear Orden de Trabajo para ejecución y entrega"
                  aria-label="Crear OT"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "9px 15px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#1F1C19",
                    color: "#FFFFFF",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: creandoOt ? "wait" : "pointer",
                  }}
                >
                  {creandoOt ? <Loader2 size={14} /> : <Plus size={14} />}
                  <span>Crear OT</span>
                </button>
              </div>
            </div>
          </form>
          )}

          <div
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            {(() => {
              const hoyYmd = obtenerFechaYmdEcuador();
              const ayerYmd = obtenerFechaYmdEcuador(new Date(Date.now() - 86400000).toISOString());
              const inicioSemanaYmd = obtenerFechaYmdEcuador(
                new Date(Date.now() - 6 * 86400000).toISOString()
              );
              const inicioMesYmd = rangoMesActual.inicioMes;

              const cumplenFecha = (e: RegistroEntregaEvidencia) => {
                if (e.estado === "ANULADA") return false;
                const ymd = obtenerFechaYmdEcuador(e.fechaServicio);
                if (filtroFechaModo === "HOY") return ymd === hoyYmd;
                if (filtroFechaModo === "AYER") return ymd === ayerYmd;
                if (filtroFechaModo === "SEMANA") return ymd >= inicioSemanaYmd && ymd <= hoyYmd;
                if (filtroFechaModo === "MES") return ymd >= inicioMesYmd && ymd <= hoyYmd;
                if (filtroFechaModo === "RANGO") {
                  const desdeNorm =
                    filtroFechaDesde && filtroFechaHasta && filtroFechaDesde > filtroFechaHasta
                      ? filtroFechaHasta
                      : filtroFechaDesde;
                  const hastaNorm =
                    filtroFechaDesde && filtroFechaHasta && filtroFechaDesde > filtroFechaHasta
                      ? filtroFechaDesde
                      : filtroFechaHasta;
                  if (desdeNorm && ymd < desdeNorm) return false;
                  if (hastaNorm && ymd > hastaNorm) return false;
                }
                return true;
              };

              const basePorFecha = entregasExequiales.filter(cumplenFecha);
              const cntPend = basePorFecha.filter(
                (e) => resolverEstadoOperativoEntregaExequial(e) === "PENDIENTE"
              ).length;
              const cntEntr = basePorFecha.filter(
                (e) => resolverEstadoOperativoEntregaExequial(e) === "ENTREGADO"
              ).length;
              const cntConf = basePorFecha.filter((e) => {
                const st = resolverEstadoOperativoEntregaExequial(e);
                return st === "CONFIRMADO" || st === "EN_INFORME";
              }).length;

              return (
                <>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  {(!modoSoloAdmin || vistaConsultaAdmin === "LISTA") ? (() => {
                    const filasListaActuales = basePorFecha.filter((e) => {
                      if (soloPendientesCompletar) {
                        return entregaTieneDatosPendientes(e);
                      }
                      const st = resolverEstadoOperativoEntregaExequial(e);
                      if (filtroEstadoExequial === "PENDIENTE") return st === "PENDIENTE";
                      if (filtroEstadoExequial === "ENTREGADO") return st === "ENTREGADO";
                      if (filtroEstadoExequial === "CONFIRMADO") {
                        return st === "CONFIRMADO" || st === "EN_INFORME";
                      }
                      return true;
                    });
                    const tieneRangoListaActivo =
                      filtroFechaModo === "RANGO" && Boolean(filtroFechaDesde && filtroFechaHasta);
                    const listaDesde =
                      tieneRangoListaActivo && filtroFechaDesde <= filtroFechaHasta
                        ? filtroFechaDesde
                        : filtroFechaHasta;
                    const listaHasta =
                      tieneRangoListaActivo && filtroFechaDesde <= filtroFechaHasta
                        ? filtroFechaHasta
                        : filtroFechaDesde;
                    return (
                    <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                      {(
                        [
                          { id: "HOY", label: "Hoy" },
                          { id: "AYER", label: "Ayer" },
                          { id: "SEMANA", label: "Semana (7 días)" },
                          { id: "MES", label: "Este mes" },
                          { id: "RANGO", label: "Rango definido" },
                        ] as const
                      ).map((ff) => {
                        const actF = filtroFechaModo === ff.id;
                        return (
                          <button
                            key={ff.id}
                            type="button"
                            onClick={() => setFiltroFechaModo(ff.id)}
                            title={`Filtrar órdenes por ${ff.label.toLowerCase()}`}
                            aria-label={ff.label}
                            style={{
                              padding: "5px 11px",
                              borderRadius: "999px",
                              border: actF
                                ? "1.5px solid #2F4737"
                                : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: actF ? "#2F4737" : "var(--cf-f8f7f4, #F8F7F4)",
                              color: actF ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {ff.label}
                          </button>
                        );
                      })}

                      {filtroFechaModo === "RANGO" && (
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <input
                            type="date"
                            value={filtroFechaDesde}
                            onChange={(ev) => setFiltroFechaDesde(ev.target.value)}
                            aria-label="Fecha desde"
                            style={{
                              padding: "5px 8px",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              fontSize: "0.76rem",
                            }}
                          />
                          <span style={{ fontSize: "0.75rem", color: "#847D74" }}>a</span>
                          <input
                            type="date"
                            value={filtroFechaHasta}
                            onChange={(ev) => setFiltroFechaHasta(ev.target.value)}
                            aria-label="Fecha hasta"
                            style={{
                              padding: "5px 8px",
                              borderRadius: "8px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              fontSize: "0.76rem",
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {tablero.esAdminOperador && (
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        {tieneRangoListaActivo && (
                          <button
                            type="button"
                            disabled={generandoPdf || filasListaActuales.length === 0}
                            onClick={() =>
                              void solicitarDescargaPdfRango(
                                filasListaActuales,
                                listaDesde,
                                listaHasta,
                                numeroInforme.trim() || undefined
                              )
                            }
                            title="Descargar único PDF consolidado del rango seleccionado (ordenado por fecha y hora)"
                            aria-label="Descargar PDF"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "7px 12px",
                              borderRadius: "9px",
                              border: "1px solid #2F4737",
                              background: "#EEF5F0",
                              color: "#2F4737",
                              fontSize: "0.77rem",
                              fontWeight: 700,
                              cursor: generandoPdf ? "wait" : "pointer",
                              opacity: filasListaActuales.length === 0 ? 0.55 : 1,
                            }}
                          >
                            <Download size={14} />
                            <span>Descargar PDF ({filasListaActuales.length})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPreviaFotoOrigDataUrl("");
                            setMostrarModalFechaPrevia(true);
                          }}
                          title="Registrar entrega con foto realizada días atrás"
                          aria-label="Fecha Previa"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "7px 12px",
                            borderRadius: "9px",
                            border: "1px solid #C8B48A",
                            background: "#FAF6EE",
                            color: "#745622",
                            fontSize: "0.77rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <CalendarDays size={14} />
                          <span>Fecha Previa</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {(
                      [
                        { id: "TODAS", label: `Todas (${basePorFecha.length})` },
                        { id: "PENDIENTE", label: `Pendientes (${cntPend})` },
                        { id: "ENTREGADO", label: `Entregadas (${cntEntr})` },
                        { id: "CONFIRMADO", label: `Confirmadas (${cntConf})` },
                      ] as const
                    ).map((f) => {
                      const act = filtroEstadoExequial === f.id && !soloPendientesCompletar;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setFiltroEstadoExequial(f.id);
                            setSoloPendientesCompletar(false);
                          }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "999px",
                            border: act
                              ? "1.5px solid #1F1C19"
                              : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            background: act ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                            color: act ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                            fontSize: "0.76rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                    {totalPendientesCompletar > 0 && (
                      <button
                        type="button"
                        onClick={() => setSoloPendientesCompletar((prev) => !prev)}
                        title="Filtrar entregas con datos pendientes de completar"
                        aria-label="Por completar"
                        style={{
                          padding: "6px 12px",
                          borderRadius: "999px",
                          border: soloPendientesCompletar ? "1px solid #92400E" : "1px solid #F59E0B",
                          background: soloPendientesCompletar ? "#92400E" : "#FEF3C7",
                          color: soloPendientesCompletar ? "#FFFFFF" : "#92400E",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Por completar ({totalPendientesCompletar})
                      </button>
                    )}
                  </div>

                  <DataGrid
                    columnas={columnasOrdenesOt}
                    filas={filasListaActuales}
                    idFila={(r) => r.id}
                    nombreExportacion={`ordenes-exequiales-${negNorm}`}
                    alHacerDobleClickFila={
                      tablero.esAdminOperador ? abrirModalEdicionEntrega : undefined
                    }
                  />
                    </>
                    );
                  })() : (() => {
                    const [calAnioStr, calMesStr] = calendarioMesYm.split("-");
                    const calAnio = Number(calAnioStr) || 2026;
                    const calMes = Number(calMesStr) || 12;
                    const mapaDias = agruparEntregasPorDiaMesEcuador(
                      entregasExequiales,
                      calAnio,
                      calMes
                    );
                    const mesesConOrdenes = obtenerMesesConEntregasEcuador(entregasExequiales);
                    const resumenMesActual = obtenerResumenCalendarioMesEcuador(
                      entregasExequiales,
                      calendarioMesYm
                    );
                    const ordenesDelMesVisibles = entregasExequiales
                      .filter(
                        (e) =>
                          e.estado !== "ANULADA" &&
                          obtenerFechaYmdEcuador(e.fechaServicio).startsWith(`${calendarioMesYm}-`)
                      )
                      .sort((a, b) => a.fechaServicio.localeCompare(b.fechaServicio));
                    const diasEnMes = new Date(calAnio, calMes, 0).getDate();
                    const primerDiaSemana = (new Date(calAnio, calMes - 1, 1).getDay() + 6) % 7; // Lun=0
                    const nombreMes = new Date(calAnio, calMes - 1, 15).toLocaleDateString("es-EC", {
                      month: "long",
                      year: "numeric",
                    });
                    const moverMes = (delta: number) => {
                      const d = new Date(calAnio, calMes - 1 + delta, 1);
                      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                      const resumenMes = mesesConOrdenes.find((m) => m.ym === ym);
                      navegarCalendarioAMes(ym, resumenMes?.primerDiaConOrden);
                    };
                    const tieneRangoCalActivo = Boolean(calRangoDesde && calRangoHasta);
                    const rangoInicioNorm =
                      tieneRangoCalActivo && calRangoDesde <= calRangoHasta
                        ? calRangoDesde
                        : calRangoHasta;
                    const rangoFinNorm =
                      tieneRangoCalActivo && calRangoDesde <= calRangoHasta
                        ? calRangoHasta
                        : calRangoDesde;
                    const entregasEnRangoCal = tieneRangoCalActivo
                      ? filtrarEntregasExequialesPorRangoEcuador(
                          entregasExequiales,
                          rangoInicioNorm,
                          rangoFinNorm
                        )
                      : [];
                    const alertasRangoCal = evaluarAlertasInformesExequiales(entregasEnRangoCal);
                    const celdas: Array<number | null> = [
                      ...Array.from({ length: primerDiaSemana }, () => null),
                      ...Array.from({ length: diasEnMes }, (_, idx) => idx + 1),
                    ];
                    const entregasDiaSel = mapaDias[diaSeleccionadoCalendario] ?? [];
                    const filasDetalleCalendario =
                      modoDetalleCalendario === "MES" ? ordenesDelMesVisibles : entregasDiaSel;

                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        {mesesConOrdenes.length > 0 && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              flexWrap: "wrap",
                              padding: "8px 10px",
                              borderRadius: "10px",
                              background: "#F8F7F4",
                              border: "1px solid #E6E2DA",
                            }}
                          >
                            <span style={{ fontSize: "0.74rem", fontWeight: 800, color: "#57524C" }}>
                              Meses con entregas cargadas:
                            </span>
                            {mesesConOrdenes.map((mesItem) => {
                              const activoMes = mesItem.ym === calendarioMesYm;
                              return (
                                <button
                                  key={mesItem.ym}
                                  type="button"
                                  onClick={() =>
                                    navegarCalendarioAMes(
                                      mesItem.ym,
                                      mesItem.primerDiaConOrden
                                    )
                                  }
                                  title={`Ver ${mesItem.etiqueta} (${mesItem.total} órdenes)`}
                                  aria-label={mesItem.etiqueta}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    padding: "5px 10px",
                                    borderRadius: "999px",
                                    border: activoMes ? "1.5px solid #2F4737" : "1px solid #D5CFC4",
                                    background: activoMes ? "#2F4737" : "#FFFFFF",
                                    color: activoMes ? "#FFFFFF" : "#1F1C19",
                                    fontSize: "0.74rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  <span>
                                    {mesItem.etiqueta} ({mesItem.total})
                                  </span>
                                  {mesItem.conFaltantes > 0 && (
                                    <span
                                      style={{
                                        padding: "1px 6px",
                                        borderRadius: "999px",
                                        background: "#FEF3C7",
                                        color: "#92400E",
                                        fontSize: "0.66rem",
                                        fontWeight: 800,
                                      }}
                                    >
                                      ⚠ {mesItem.conFaltantes}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => moverMes(-1)}
                            title="Mes anterior"
                            aria-label="Anterior"
                            style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D5CFC4", background: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
                          >
                            ‹ Anterior
                          </button>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                            <strong style={{ fontSize: "0.95rem", textTransform: "capitalize", color: "#1F1C19" }}>
                              {nombreMes}
                            </strong>
                            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: resumenMesActual.totalMes > 0 ? "#2F4737" : "#92400E" }}>
                              {resumenMesActual.totalMes > 0
                                ? `${resumenMesActual.totalMes} ${resumenMesActual.totalMes === 1 ? "entrega" : "entregas"} en ${resumenMesActual.diasConOrdenes} ${resumenMesActual.diasConOrdenes === 1 ? "día" : "días"}`
                                : "0 entregas en este mes"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => moverMes(1)}
                            title="Mes siguiente"
                            aria-label="Siguiente"
                            style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #D5CFC4", background: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
                          >
                            Siguiente ›
                          </button>
                        </div>

                        {resumenMesActual.totalMes === 0 && mesesConOrdenes.length > 0 && (
                          <div
                            style={{
                              padding: "10px 12px",
                              borderRadius: "10px",
                              background: "#FFFBEB",
                              border: "1px solid #F59E0B",
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            <div style={{ fontSize: "0.77rem", color: "#78350F", lineHeight: 1.45 }}>
                              <strong>No hay entregas registradas en {nombreMes}.</strong>{" "}
                              Los informes históricos cargados actualmente corresponden a{" "}
                              {mesesConOrdenes.map((m) => `${m.etiqueta} (${m.total})`).join(" · ")}.
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              {resumenMesActual.mesAnteriorConOrdenes && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    navegarCalendarioAMes(
                                      resumenMesActual.mesAnteriorConOrdenes!.ym,
                                      resumenMesActual.mesAnteriorConOrdenes!.primerDiaConOrden
                                    )
                                  }
                                  title={`Ir a ${resumenMesActual.mesAnteriorConOrdenes.etiqueta}`}
                                  aria-label={`Ir a ${resumenMesActual.mesAnteriorConOrdenes.etiqueta}`}
                                  style={{
                                    padding: "6px 11px",
                                    borderRadius: "8px",
                                    border: "none",
                                    background: "#2F4737",
                                    color: "#FFFFFF",
                                    fontSize: "0.74rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  ← Ir a {resumenMesActual.mesAnteriorConOrdenes.etiqueta} ({resumenMesActual.mesAnteriorConOrdenes.total})
                                </button>
                              )}
                              {mesesConOrdenes
                                .filter((m) => m.ym !== resumenMesActual.mesAnteriorConOrdenes?.ym)
                                .map((m) => (
                                  <button
                                    key={`empty-jump-${m.ym}`}
                                    type="button"
                                    onClick={() =>
                                      navegarCalendarioAMes(m.ym, m.primerDiaConOrden)
                                    }
                                    title={`Ver ${m.etiqueta}`}
                                    aria-label={`Ver ${m.etiqueta}`}
                                    style={{
                                      padding: "6px 10px",
                                      borderRadius: "8px",
                                      border: "1px solid #D5CFC4",
                                      background: "#FFFFFF",
                                      color: "#1F1C19",
                                      fontSize: "0.73rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                  >
                                    {m.etiqueta} ({m.total})
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "5px" }}>
                          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((dSem) => (
                            <div key={dSem} style={{ textAlign: "center", fontSize: "0.71rem", fontWeight: 800, color: "#847D74", padding: "3px 0" }}>
                              {dSem}
                            </div>
                          ))}
                          {celdas.map((numDia, idx) => {
                            if (!numDia) {
                              return <div key={`empty-${idx}`} style={{ minHeight: "54px" }} />;
                            }
                            const ymd = `${calAnio}-${String(calMes).padStart(2, "0")}-${String(numDia).padStart(2, "0")}`;
                            const listaDia = mapaDias[ymd] ?? [];
                            const selDia = diaSeleccionadoCalendario === ymd;
                            const dentroRango =
                              tieneRangoCalActivo && ymd >= rangoInicioNorm && ymd <= rangoFinNorm;
                            const esHoy = ymd === hoyYmd;
                            const tieneFaltantesDia = listaDia.some((itemDia) =>
                              entregaTieneDatosPendientes(itemDia)
                            );
                            const todasPagadasDia =
                              listaDia.length > 0 &&
                              listaDia.every(
                                (itemDia) =>
                                  itemDia.pagado || itemDia.estadoFacturacion === "PAGADO"
                              );
                            return (
                              <button
                                key={ymd}
                                type="button"
                                onClick={() => {
                                  setDiaSeleccionadoCalendario(ymd);
                                  setModoDetalleCalendario("DIA");
                                }}
                                style={{
                                  minHeight: "62px",
                                  padding: "5px",
                                  borderRadius: "9px",
                                  border: selDia
                                    ? "2px solid #2F4737"
                                    : esHoy
                                      ? "1.5px solid #8F6A2E"
                                      : dentroRango && listaDia.length > 0
                                        ? "1.5px solid #9CB8A6"
                                        : "1px solid #E6E2DA",
                                  background: selDia
                                    ? "#E3EFE7"
                                    : listaDia.length > 0
                                      ? dentroRango
                                        ? "#F2F7F4"
                                        : "#FAF6EE"
                                      : dentroRango
                                        ? "#FCFCFA"
                                        : "#FFFFFF",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "flex-start",
                                  justifyContent: "space-between",
                                  gap: "3px",
                                  cursor: "pointer",
                                }}
                              >
                                <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "#1F1C19" }}>
                                  {numDia}
                                </span>
                                {listaDia.length > 0 && (
                                  <div style={{ display: "flex", alignItems: "center", gap: "3px", flexWrap: "wrap" }}>
                                    <span style={{ padding: "1px 6px", borderRadius: "999px", background: "#2F4737", color: "#FFFFFF", fontSize: "0.66rem", fontWeight: 800 }}>
                                      #{listaDia.length}
                                    </span>
                                    {tieneFaltantesDia && (
                                      <span
                                        title="Órdenes con datos o foto faltante"
                                        style={{ padding: "1px 4px", borderRadius: "999px", background: "#FEF3C7", color: "#92400E", fontSize: "0.63rem", fontWeight: 800 }}
                                      >
                                        ⚠
                                      </span>
                                    )}
                                    {todasPagadasDia && (
                                      <span
                                        title="Órdenes del día pagadas"
                                        style={{ padding: "1px 4px", borderRadius: "999px", background: "#ECFDF5", color: "#065F46", fontSize: "0.62rem", fontWeight: 800 }}
                                      >
                                        $
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "10px",
                            flexWrap: "wrap",
                            padding: "10px 12px",
                            borderRadius: "10px",
                            background: "#FAF6EE",
                            border: "1px solid #E5D3B3",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "#745622" }}>
                              Rango PDF:
                            </span>
                            <input
                              type="date"
                              value={calRangoDesde}
                              onChange={(ev) => setCalRangoDesde(ev.target.value)}
                              aria-label="Fecha desde calendario"
                              style={{
                                padding: "5px 8px",
                                borderRadius: "7px",
                                border: "1px solid #D5CFC4",
                                background: "#FFFFFF",
                                fontSize: "0.75rem",
                              }}
                            />
                            <span style={{ fontSize: "0.74rem", color: "#57524C" }}>a</span>
                            <input
                              type="date"
                              value={calRangoHasta}
                              onChange={(ev) => setCalRangoHasta(ev.target.value)}
                              aria-label="Fecha hasta calendario"
                              style={{
                                padding: "5px 8px",
                                borderRadius: "7px",
                                border: "1px solid #D5CFC4",
                                background: "#FFFFFF",
                                fontSize: "0.75rem",
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => seleccionarTodoElMesEnRango(calendarioMesYm)}
                              title="Seleccionar todo el mes visible"
                              aria-label="Todo el mes"
                              style={{
                                padding: "5px 9px",
                                borderRadius: "7px",
                                border: "1px solid #D5CFC4",
                                background: "#FFFFFF",
                                color: "#57524C",
                                fontSize: "0.73rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Todo el mes
                            </button>
                            {(calRangoDesde || calRangoHasta) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCalRangoDesde("");
                                  setCalRangoHasta("");
                                }}
                                title="Limpiar rango seleccionado"
                                aria-label="Limpiar"
                                style={{
                                  padding: "5px 9px",
                                  borderRadius: "7px",
                                  border: "1px solid #E5CACA",
                                  background: "#FFFFFF",
                                  color: "#8A2E2E",
                                  fontSize: "0.73rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Limpiar
                              </button>
                            )}
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            {alertasRangoCal.totalConAlertas > 0 && (
                              <span
                                style={{
                                  padding: "4px 9px",
                                  borderRadius: "999px",
                                  background: "#FEF3C7",
                                  border: "1px solid #F59E0B",
                                  color: "#92400E",
                                  fontSize: "0.72rem",
                                  fontWeight: 800,
                                }}
                              >
                                ⚠ {alertasRangoCal.totalConAlertas} con faltantes
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={!tieneRangoCalActivo || generandoPdf || entregasEnRangoCal.length === 0}
                              onClick={() =>
                                void solicitarDescargaPdfRango(
                                  entregasEnRangoCal,
                                  rangoInicioNorm,
                                  rangoFinNorm
                                )
                              }
                              title={
                                tieneRangoCalActivo
                                  ? "Descargar único PDF consolidado del rango seleccionado (ordenado por fecha y hora)"
                                  : "Selecciona fecha Desde y Hasta para habilitar el PDF único consolidado"
                              }
                              aria-label="Descargar PDF"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                                padding: "7px 12px",
                                borderRadius: "8px",
                                border: "none",
                                background: "#2F4737",
                                color: "#FFFFFF",
                                fontSize: "0.76rem",
                                fontWeight: 700,
                                cursor: generandoPdf
                                  ? "wait"
                                  : !tieneRangoCalActivo || entregasEnRangoCal.length === 0
                                    ? "not-allowed"
                                    : "pointer",
                                opacity: !tieneRangoCalActivo || entregasEnRangoCal.length === 0 ? 0.5 : 1,
                              }}
                            >
                              <Download size={14} />
                              <span>
                                {tieneRangoCalActivo
                                  ? `Descargar PDF (${entregasEnRangoCal.length})`
                                  : "Descargar PDF"}
                              </span>
                            </button>
                          </div>
                        </div>

                        <div style={{ padding: "12px", borderRadius: "12px", background: "#F8F7F4", border: "1px solid #E6E2DA", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <strong style={{ fontSize: "0.86rem", color: "#1F1C19" }}>
                                {modoDetalleCalendario === "MES"
                                  ? `Entregas de ${nombreMes} (${ordenesDelMesVisibles.length})`
                                  : `Órdenes del ${diaSeleccionadoCalendario} (${entregasDiaSel.length})`}
                              </strong>
                              <div style={{ display: "inline-flex", gap: "4px" }}>
                                <button
                                  type="button"
                                  onClick={() => setModoDetalleCalendario("DIA")}
                                  title="Ver órdenes del día seleccionado"
                                  aria-label="Ver día"
                                  style={{
                                    padding: "3px 8px",
                                    borderRadius: "7px",
                                    border: modoDetalleCalendario === "DIA" ? "1.5px solid #2F4737" : "1px solid #D5CFC4",
                                    background: modoDetalleCalendario === "DIA" ? "#2F4737" : "#FFFFFF",
                                    color: modoDetalleCalendario === "DIA" ? "#FFFFFF" : "#57524C",
                                    fontSize: "0.71rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  Día ({entregasDiaSel.length})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setModoDetalleCalendario("MES")}
                                  title="Listar todas las entregas del mes visible"
                                  aria-label="Ver mes"
                                  style={{
                                    padding: "3px 8px",
                                    borderRadius: "7px",
                                    border: modoDetalleCalendario === "MES" ? "1.5px solid #2F4737" : "1px solid #D5CFC4",
                                    background: modoDetalleCalendario === "MES" ? "#2F4737" : "#FFFFFF",
                                    color: modoDetalleCalendario === "MES" ? "#FFFFFF" : "#57524C",
                                    fontSize: "0.71rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  Mes ({ordenesDelMesVisibles.length})
                                </button>
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                              <button
                                type="button"
                                onClick={() => setCalRangoDesde(diaSeleccionadoCalendario)}
                                title="Fijar este día como inicio del rango"
                                aria-label="Desde aquí"
                                style={{ padding: "5px 9px", borderRadius: "8px", border: "1px solid #D5CFC4", background: "#FFFFFF", color: "#57524C", fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}
                              >
                                Desde aquí
                              </button>
                              <button
                                type="button"
                                onClick={() => setCalRangoHasta(diaSeleccionadoCalendario)}
                                title="Fijar este día como fin del rango"
                                aria-label="Hasta aquí"
                                style={{ padding: "5px 9px", borderRadius: "8px", border: "1px solid #D5CFC4", background: "#FFFFFF", color: "#57524C", fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}
                              >
                                Hasta aquí
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOtNuevaFecha(diaSeleccionadoCalendario);
                                  setPestana("crear_orden");
                                }}
                                title="Crear orden en este día"
                                aria-label="Crear aquí"
                                style={{ padding: "5px 10px", borderRadius: "8px", border: "1px solid #2F4737", background: "#FFFFFF", color: "#2F4737", fontSize: "0.74rem", fontWeight: 700, cursor: "pointer" }}
                              >
                                + Crear aquí
                              </button>
                            </div>
                          </div>

                          {filasDetalleCalendario.length === 0 ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                              <span style={{ fontSize: "0.78rem", color: "#847D74" }}>
                                {resumenMesActual.totalMes === 0
                                  ? `No hay órdenes registradas en ${nombreMes}. Los informes cargados están en:`
                                  : "No hay órdenes registradas este día. Puedes seleccionar otro día marcado en el calendario o ver todo el mes."}
                              </span>
                              {resumenMesActual.totalMes === 0 && mesesConOrdenes.length > 0 && (
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                  {mesesConOrdenes.map((m) => (
                                    <button
                                      key={`detail-jump-${m.ym}`}
                                      type="button"
                                      onClick={() =>
                                        navegarCalendarioAMes(m.ym, m.primerDiaConOrden)
                                      }
                                      title={`Ir a ${m.etiqueta}`}
                                      aria-label={`Ir a ${m.etiqueta}`}
                                      style={{
                                        padding: "5px 10px",
                                        borderRadius: "8px",
                                        border: "1px solid #2F4737",
                                        background: "#FFFFFF",
                                        color: "#2F4737",
                                        fontSize: "0.73rem",
                                        fontWeight: 700,
                                        cursor: "pointer",
                                      }}
                                    >
                                      Ver {m.etiqueta} ({m.total})
                                    </button>
                                  ))}
                                </div>
                              )}
                              {resumenMesActual.totalMes > 0 && modoDetalleCalendario === "DIA" && (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => setModoDetalleCalendario("MES")}
                                    title="Ver todas las órdenes de este mes"
                                    aria-label="Ver mes completo"
                                    style={{
                                      padding: "5px 10px",
                                      borderRadius: "8px",
                                      border: "1px solid #2F4737",
                                      background: "#FFFFFF",
                                      color: "#2F4737",
                                      fontSize: "0.73rem",
                                      fontWeight: 700,
                                      cursor: "pointer",
                                    }}
                                  >
                                    Ver {ordenesDelMesVisibles.length} del mes
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            filasDetalleCalendario.map((itemDia) => {
                              const faltanDatos = entregaTieneDatosPendientes(itemDia);
                              const estaPagadaItem = Boolean(
                                itemDia.pagado || itemDia.estadoFacturacion === "PAGADO"
                              );
                              const fechaItemYmd = obtenerFechaYmdEcuador(itemDia.fechaServicio);
                              return (
                              <div
                                key={itemDia.id}
                                style={{
                                  padding: "9px 11px",
                                  borderRadius: "9px",
                                  background: "#FFFFFF",
                                  border: faltanDatos ? "1px solid #F59E0B" : "1px solid #D5CFC4",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "8px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                    {modoDetalleCalendario === "MES" && fechaItemYmd && (
                                      <span style={{ padding: "1px 6px", borderRadius: "6px", background: "#EEF5F0", color: "#2F4737", fontSize: "0.68rem", fontWeight: 800 }}>
                                        {fechaItemYmd}
                                      </span>
                                    )}
                                    <strong style={{ fontSize: "0.82rem", color: "#1F1C19" }}>
                                      {itemDia.codigoOt} · {resolverSalaExequialEfectiva(itemDia.salaServicio)}
                                    </strong>
                                    {faltanDatos && (
                                      <span style={{ padding: "1px 7px", borderRadius: "999px", background: "#FEF3C7", color: "#92400E", fontSize: "0.68rem", fontWeight: 700 }}>
                                        ⚠ Faltan datos
                                      </span>
                                    )}
                                    {estaPagadaItem && (
                                      <span style={{ padding: "1px 7px", borderRadius: "999px", background: "#ECFDF5", color: "#065F46", fontSize: "0.68rem", fontWeight: 700 }}>
                                        ✅ Pagada
                                      </span>
                                    )}
                                  </div>
                                  <span style={{ fontSize: "0.74rem", color: "#57524C" }}>
                                    {itemDia.descripcionServicio} · {itemDia.fallecidoDestinatario}
                                    {itemDia.coordinadorNombre ? ` · Coord: ${itemDia.coordinadorNombre}` : ""}
                                  </span>
                                </div>
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <button
                                    type="button"
                                    onClick={() => abrirModalEdicionEntrega(itemDia)}
                                    style={{ padding: "5px 9px", borderRadius: "7px", border: "1px solid #D5CFC4", background: "#FFFFFF", fontSize: "0.74rem", fontWeight: 700, cursor: "pointer" }}
                                  >
                                    Ver / Editar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={descargandoPdfIndividualId === itemDia.id}
                                    onClick={() => void handleDescargarPdfIndividual(itemDia)}
                                    title={`Descargar informe PDF individual (${itemDia.codigoOt})`}
                                    aria-label="Descargar PDF"
                                    style={{ padding: "5px 8px", borderRadius: "7px", border: "1px solid #D5CFC4", background: "#F8F7F4", color: "#1F1C19", fontSize: "0.73rem", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                  >
                                    <Download size={12} />
                                    <span>PDF</span>
                                  </button>
                                </div>
                              </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA CREAR ORDEN EXEQUIAL (HOY O FECHAS ANTERIORES)
      ===================================================================== */}
      {pestana === "crear_orden" && tablero.esAdminOperador && (
        <form
          onSubmit={(e) => void handleProgramarOt(e)}
          style={{
            maxWidth: "560px",
            width: "100%",
            margin: "0 auto",
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#1F1C19" }}>
            Crear Orden Exequiales
          </h3>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px", color: "#57524C" }}>
                Fecha (Hoy o anterior)
              </label>
              <input
                type="date"
                value={otNuevaFecha}
                onChange={(e) => setOtNuevaFecha(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 10px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  fontSize: "0.86rem",
                  background: "#FFFFFF",
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 800, marginBottom: "4px", color: "#92400E" }}>
                Hora máxima *
              </label>
              <input
                type="time"
                required
                value={otNuevaHoraMax}
                onChange={(e) => setOtNuevaHoraMax(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 10px",
                  borderRadius: "9px",
                  border: "1.5px solid #2F4737",
                  fontSize: "0.86rem",
                  fontWeight: 700,
                  background: "#F8F7F4",
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px", color: "#57524C" }}>
              Sala
            </label>
            <SelectConBuscador
              value={otNuevaSala}
              onChange={(e) => setOtNuevaSala(e.target.value)}
              style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D5CFC4", fontSize: "0.86rem" }}
            >
              <option value="">Capilla / Oficina (o sin sala)</option>
              {OPCIONES_SALA_EXEQUIALES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectConBuscador>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px", color: "#57524C" }}>
              Servicio
            </label>
            <SelectConBuscador
              value={otNuevaOpcionServicio}
              onChange={(e) =>
                setOtNuevaOpcionServicio(
                  e.target.value as
                    | "Set condolencias (3 arreglos)"
                    | "Cubre cofre (1 arreglo)"
                    | "OTROS"
                )
              }
              style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D5CFC4", fontSize: "0.86rem" }}
            >
              {OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((op) => (
                <option key={op} value={op}>
                  {op}
                </option>
              ))}
              <option value="OTROS">Otros</option>
            </SelectConBuscador>
          </div>

          {otNuevaOpcionServicio === "OTROS" && (
            <input
              type="text"
              value={otNuevaDescripcionLibre}
              onChange={(e) => setOtNuevaDescripcionLibre(e.target.value)}
              placeholder="Detalle del servicio"
              style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D5CFC4", fontSize: "0.86rem" }}
            />
          )}

          <div>
            <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px", color: "#57524C" }}>
              Persona Fallecida (opcional)
            </label>
            <input
              type="text"
              value={otNuevaFallecido}
              onChange={(e) => setOtNuevaFallecido(e.target.value)}
              placeholder="Nombre completo del fallecido"
              style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D5CFC4", fontSize: "0.86rem" }}
            />
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
              <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "#57524C" }}>
                Coordinador de IESS
              </label>
              <button
                type="button"
                onClick={() => setMostrarModalCoordinadores(true)}
                title="Agregar o eliminar coordinadores de IESS"
                aria-label="Editar lista"
                style={{
                  border: "1px solid #CEDDD3",
                  background: "#EEF5F0",
                  color: "#2F4737",
                  borderRadius: "999px",
                  padding: "2px 9px",
                  fontSize: "0.71rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Editar lista
              </button>
            </div>
            <SelectConBuscador
              value={otNuevaCoordinador}
              onChange={(e) => setOtNuevaCoordinador(e.target.value)}
              style={{ width: "100%", padding: "9px 11px", borderRadius: "9px", border: "1px solid #D5CFC4", fontSize: "0.86rem" }}
            >
              <option value="">-- Sin especificar --</option>
              {coordinadoresIess.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectConBuscador>
          </div>

          <button
            type="submit"
            disabled={creandoOt}
            title="Guardar orden exequial"
            aria-label="Guardar"
            style={{
              width: "100%",
              padding: "12px 18px",
              borderRadius: "11px",
              border: "none",
              background: "#2F4737",
              color: "#FFFFFF",
              fontSize: "0.92rem",
              fontWeight: 800,
              cursor: creandoOt ? "wait" : "pointer",
            }}
          >
            {creandoOt ? "Guardando..." : "Guardar"}
          </button>
        </form>
      )}

      {/* =====================================================================
          PESTAÑA 3: GENERADOR Y EDICIÓN DE INFORME QUINCENAL OFICIAL (IESS)
      ===================================================================== */}
      {pestana === "informe_quincenal" && tablero.esAdminOperador && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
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
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Configuración y Numeración del Informe Quincenal (Formato Oficial Proveedores)
              </h3>
              <p style={{ margin: "3px 0 0", fontSize: "0.81rem", color: "var(--ct-847d74, #847D74)" }}>
                Filtra las entregas por fecha inicio – fin, edita cualquier dato en pantalla antes
                de emitir y genera el PDF oficial con fotografías y GPS.
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                gap: "12px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>
                  Fecha Inicio Corte
                </label>
                <input
                  type="date"
                  value={fechaInicioInf}
                  onChange={(e) => setFechaInicioInf(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>
                  Fecha Fin Corte
                </label>
                <input
                  type="date"
                  value={fechaFinInf}
                  onChange={(e) => setFechaFinInf(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>
                  Fecha del Informe
                </label>
                <input
                  type="date"
                  value={fechaEmisionInf}
                  onChange={(e) => setFechaEmisionInf(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>
                  Numeración del Informe
                </label>
                <input
                  type="text"
                  value={numeroInforme}
                  onChange={(e) => setNumeroInforme(e.target.value)}
                  placeholder="INF-IESS-2026-001"
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.84rem",
                    fontWeight: 700,
                  }}
                />
              </div>
            </div>

            {/* Datos editables de la Sección 1 del Proveedor */}
            <details
              style={{
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                borderRadius: "12px",
                padding: "12px 14px",
                background: "var(--cf-f8f7f4, #F8F7F4)",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  color: "var(--ct-1f1c19, #1F1C19)",
                }}
              >
                1. Información General del Proveedor ({datosProveedorForm.razonSocial} · RUC{" "}
                {datosProveedorForm.ruc}) — Clic para editar
              </summary>
              <div
                style={{
                  marginTop: "12px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "10px",
                }}
              >
                {(
                  [
                    ["nombreProveedor", "Nombre del Proveedor"],
                    ["razonSocial", "Razón Social"],
                    ["ruc", "RUC"],
                    ["direccion", "Dirección"],
                    ["telefono", "Teléfono"],
                    ["correoElectronico", "Correo Electrónico"],
                    ["personaContacto", "Persona de Contacto"],
                  ] as const
                ).map(([campo, etq]) => (
                  <div key={campo}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        color: "var(--ct-57524c, #57524C)",
                        marginBottom: "3px",
                      }}
                    >
                      {etq}
                    </label>
                    <input
                      type="text"
                      value={datosProveedorForm[campo] || ""}
                      onChange={(e) =>
                        setDatosProveedorForm((prev) => ({ ...prev, [campo]: e.target.value }))
                      }
                      style={{
                        width: "100%",
                        padding: "7px 9px",
                        borderRadius: "7px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.81rem",
                        background: "var(--cf-ffffff, #FFFFFF)",
                      }}
                    />
                  </div>
                ))}
              </div>
            </details>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "10px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Número de Factura del Periodo (opcional)
                </label>
                <input
                  type="text"
                  value={facturaGlobalInf}
                  onChange={(e) => setFacturaGlobalInf(e.target.value)}
                  placeholder="Ej. 001-001-0001234"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.83rem",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Fecha de Factura (opcional)
                </label>
                <input
                  type="date"
                  value={fechaFacturaGlobalInf}
                  onChange={(e) => setFechaFacturaGlobalInf(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.83rem",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Documentos Adjuntos (opcional)
                </label>
                <input
                  type="text"
                  value={docsAdjuntosGlobalInf}
                  onChange={(e) => setDocsAdjuntosGlobalInf(e.target.value)}
                  placeholder="Opcional"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    fontSize: "0.83rem",
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "0.82rem" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <input
                    type="checkbox"
                    checked={incluirPortada}
                    onChange={(e) => setIncluirPortada(e.target.checked)}
                  />
                  <span>Incluir hoja resumen quincenal inicial</span>
                </label>

                <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <input
                    type="checkbox"
                    checked={incluirYaLiquidadas}
                    onChange={(e) => setIncluirYaLiquidadas(e.target.checked)}
                  />
                  <span>Mostrar también entregas ya incluidas en informes previos</span>
                </label>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => void handleDescargarPdfRango()}
                  disabled={
                    !fechaInicioInf ||
                    !fechaFinInf ||
                    generandoPdf ||
                    entregasSeleccionadasInforme.length === 0
                  }
                  title="Descargar único PDF consolidado del rango seleccionado (ordenado por fecha y hora)"
                  aria-label="Descargar PDF"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "7px",
                    padding: "11px 16px",
                    borderRadius: "10px",
                    border: "1px solid #2F4737",
                    background: "#EEF5F0",
                    color: "#2F4737",
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    cursor: generandoPdf
                      ? "wait"
                      : !fechaInicioInf || !fechaFinInf || entregasSeleccionadasInforme.length === 0
                        ? "not-allowed"
                        : "pointer",
                    opacity: !fechaInicioInf || !fechaFinInf || entregasSeleccionadasInforme.length === 0 ? 0.5 : 1,
                  }}
                >
                  <Download size={15} />
                  <span>Descargar PDF ({entregasSeleccionadasInforme.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleEmitirYDescargarInforme()}
                  disabled={
                    !fechaInicioInf ||
                    !fechaFinInf ||
                    generandoPdf ||
                    entregasSeleccionadasInforme.length === 0
                  }
                  title="Emitir informe numerado, guardar histórico y descargar PDF único ordenado"
                  aria-label="Generar informe"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "11px 20px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#1F1C19",
                    color: "#FFFFFF",
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    cursor: generandoPdf
                      ? "wait"
                      : !fechaInicioInf || !fechaFinInf || entregasSeleccionadasInforme.length === 0
                        ? "not-allowed"
                        : "pointer",
                    opacity: !fechaInicioInf || !fechaFinInf || entregasSeleccionadasInforme.length === 0 ? 0.5 : 1,
                  }}
                >
                  {generandoPdf ? <Loader2 size={16} /> : <FileText size={16} />}
                  <span>
                    {generandoPdf
                      ? "Generando PDF..."
                      : `Generar Informe (${entregasSeleccionadasInforme.length})`}
                  </span>
                </button>
              </div>
            </div>

            {/* Vista previa seleccionable y editable en pantalla */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {entregasEnRangoInforme.map((item) => {
                const incluida = !idsExcluidosInforme.has(item.id);
                const pendiente = entregaTieneDatosPendientes(item);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px 14px",
                      borderRadius: "10px",
                      border: `1px solid ${pendiente ? "#F59E0B" : incluida ? "var(--cb-d5cfc4, #D5CFC4)" : "var(--cb-e6e2da, #E6E2DA)"}`,
                      background: incluida ? "var(--cf-ffffff, #FFFFFF)" : "var(--cf-f8f7f4, #F8F7F4)",
                      opacity: incluida ? 1 : 0.6,
                      flexWrap: "wrap",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        cursor: "pointer",
                        flex: 1,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={incluida}
                        onChange={() =>
                          setIdsExcluidosInforme((prev) => {
                            const next = new Set(prev);
                            if (next.has(item.id)) next.delete(item.id);
                            else next.add(item.id);
                            return next;
                          })
                        }
                      />
                      {item.fotoUrl && (
                        <img
                          src={item.fotoUrl}
                          alt={item.fallecidoDestinatario}
                          style={{
                            width: "44px",
                            height: "44px",
                            borderRadius: "8px",
                            objectFit: "cover",
                          }}
                        />
                      )}
                      <div>
                        <strong style={{ fontSize: "0.86rem", color: "var(--ct-1f1c19, #1F1C19)", display: "block" }}>
                          {item.fallecidoDestinatario}
                          {pendiente && (
                            <span
                              style={{
                                marginLeft: "7px",
                                padding: "1px 7px",
                                borderRadius: "999px",
                                background: "#FEF3C7",
                                border: "1px solid #F59E0B",
                                color: "#92400E",
                                fontSize: "0.69rem",
                                fontWeight: 700,
                              }}
                            >
                              ⚠️ Datos pendientes
                            </span>
                          )}
                        </strong>
                        <span style={{ fontSize: "0.76rem", color: "var(--ct-847d74, #847D74)" }}>
                          {obtenerFechaYmdEcuador(item.fechaServicio)} ·{" "}
                          {resolverSalaExequialEfectiva(item.salaServicio)} · {item.descripcionServicio}
                          {!esResponsableEntregaPendiente(item.entregadorNombre)
                            ? ` · Resp: ${item.entregadorNombre}`
                            : ""}
                        </span>
                      </div>
                    </label>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={descargandoPdfIndividualId === item.id}
                        onClick={() => void handleDescargarPdfIndividual(item)}
                        title={`Descargar informe PDF individual (${item.codigoOt})`}
                        aria-label="Descargar PDF"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "6px 10px",
                          borderRadius: "8px",
                          border: "1px solid #D5CFC4",
                          background: "#F8F7F4",
                          color: "#1F1C19",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: descargandoPdfIndividualId === item.id ? "wait" : "pointer",
                        }}
                      >
                        <Download size={12} />
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => abrirModalEdicionEntrega(item)}
                        title={pendiente ? "Completar datos pendientes antes de emitir PDF" : "Editar información antes de generar el PDF"}
                        aria-label={pendiente ? "Completar" : "Editar fila"}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "6px 11px",
                          borderRadius: "8px",
                          border: pendiente ? "1px solid #D97706" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          background: pendiente ? "#FEF3C7" : "var(--cf-ffffff, #FFFFFF)",
                          color: pendiente ? "#92400E" : "var(--ct-1f1c19, #1F1C19)",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Edit3 size={13} />
                        <span>{pendiente ? "Completar" : "Editar"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {modoSoloAdmin && (
            <div
              style={{
                background: "var(--cf-ffffff, #FFFFFF)",
                border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                borderRadius: "16px",
                padding: "18px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Histórico de Informes Emitidos ({tablero.informes.length})
              </h3>
              <DataGrid
                columnas={columnasInformesHistoricos}
                filas={tablero.informes}
                idFila={(i) => i.id}
                nombreExportacion={`informes-quincenales-${negNorm}`}
              />
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 4: HISTÓRICO PERMANENTE DE TODAS LAS ENTREGAS E INFORMES EMITIDOS
      ===================================================================== */}
      {pestana === "historico" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "16px",
              padding: "18px",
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
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Historial Permanente de Entregas Confirmadas (Exequiales y Tienda)
              </h3>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(
                  [
                    { id: "TODAS", label: "Todas" },
                    { id: "EXEQUIALES", label: "Exequiales" },
                    { id: "TIENDA", label: "Resto de Pedidos" },
                  ] as const
                ).map((op) => {
                  const act = filtroHistoricoEntregas === op.id && !soloPendientesCompletar;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        setFiltroHistoricoEntregas(op.id);
                        setSoloPendientesCompletar(false);
                      }}
                      style={{
                        padding: "5px 11px",
                        borderRadius: "999px",
                        border: act ? "1px solid var(--cb-1f1c19, #1F1C19)" : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: act ? "#1F1C19" : "var(--cf-ffffff, #FFFFFF)",
                        color: act ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {op.label}
                    </button>
                  );
                })}
                {totalPendientesCompletar > 0 && (
                  <button
                    type="button"
                    onClick={() => setSoloPendientesCompletar((prev) => !prev)}
                    title="Filtrar entregas con datos pendientes de completar"
                    aria-label="Por completar"
                    style={{
                      padding: "5px 11px",
                      borderRadius: "999px",
                      border: soloPendientesCompletar ? "1px solid #92400E" : "1px solid #F59E0B",
                      background: soloPendientesCompletar ? "#92400E" : "#FEF3C7",
                      color: soloPendientesCompletar ? "#FFFFFF" : "#92400E",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Por completar ({totalPendientesCompletar})
                  </button>
                )}
              </div>
            </div>

            <DataGrid
              columnas={columnasOrdenesOt}
              filas={tablero.entregas.filter((e) => {
                if (e.estado === "ANULADA") return false;
                if (resolverEstadoOperativoEntregaExequial(e) === "PENDIENTE") return false;
                if (soloPendientesCompletar) {
                  return e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" && entregaTieneDatosPendientes(e);
                }
                if (filtroHistoricoEntregas === "EXEQUIALES") {
                  return e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO";
                }
                if (filtroHistoricoEntregas === "TIENDA") {
                  return e.tipoOrigen === "PEDIDO_TIENDA";
                }
                return true;
              })}
              idFila={(r) => r.id}
              nombreExportacion={`historial-entregas-permanente-${negNorm}`}
              alHacerDobleClickFila={tablero.esAdminOperador ? abrirModalEdicionEntrega : undefined}
            />
          </div>

          <div
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "0.98rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
              Histórico de Informes Quincenales Emitidos ({tablero.informes.length})
            </h3>
            <DataGrid
              columnas={columnasInformesHistoricos}
              filas={tablero.informes}
              idFila={(i) => i.id}
              nombreExportacion={`informes-quincenales-${negNorm}`}
            />
          </div>
        </div>
      )}

      {/* MODAL DE EDICIÓN PREVIA AL INFORME */}
      {entregaEditando && (
        <div
          onClick={() => cerrarModalEdicionEntrega()}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 9999,
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleGuardarEdicionEntrega(e)}
            style={{
              background: "var(--cf-ffffff, #FFFFFF)",
              borderRadius: "16px",
              padding: "22px",
              maxWidth: "560px",
              width: "100%",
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
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                Ver / Editar Entrega ({entregaEditando.codigoOt})
              </h3>
              {(() => {
                const stModal = resolverEstadoOperativoEntregaExequial(entregaEditando);
                const etqSt =
                  stModal === "EN_INFORME"
                    ? "En Informe"
                    : stModal === "CONFIRMADO"
                      ? "Confirmado"
                      : stModal === "ENTREGADO"
                        ? "Entregado"
                        : "Pendiente";
                return (
                  <span
                    style={{
                      padding: "3px 9px",
                      borderRadius: "999px",
                      fontSize: "0.73rem",
                      fontWeight: 800,
                      background:
                        stModal === "CONFIRMADO" || stModal === "EN_INFORME"
                          ? "#EEF5F0"
                          : stModal === "ENTREGADO"
                            ? "#F0F9FF"
                            : "#FAF6EE",
                      color:
                        stModal === "CONFIRMADO" || stModal === "EN_INFORME"
                          ? "#2F4737"
                          : stModal === "ENTREGADO"
                            ? "#0369A1"
                            : "#8F6A2E",
                    }}
                  >
                    {etqSt}
                  </span>
                );
              })()}
            </div>

            {entregaEditando.confirmadoOperador && entregaEditando.ultimoInformeCorreoEn && (
              <div
                style={{
                  padding: "8px 11px",
                  borderRadius: "9px",
                  background: "#EEF5F0",
                  border: "1px solid #CEDDD3",
                  color: "#2F4737",
                  fontSize: "0.75rem",
                  lineHeight: 1.4,
                }}
              >
                <Mail size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "5px" }} />
                Informe enviado a <strong>{entregaEditando.ultimoInformeCorreoPara || "Tinkay"}</strong> el{" "}
                {new Date(entregaEditando.ultimoInformeCorreoEn).toLocaleString("es-EC")} (
                {entregaEditando.totalEnviosCorreoInforme || 1} envío(s)). Al guardar cambios se
                reenviará automáticamente el correo actualizado.
              </div>
            )}

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  color: "var(--ct-57524c, #57524C)",
                  marginBottom: "3px",
                }}
              >
                Sala del Servicio
              </label>
              <SelectConBuscador
                value={entregaEditando.salaServicio ?? ""}
                onChange={(e) =>
                  setEntregaEditando((prev) =>
                    prev ? { ...prev, salaServicio: e.target.value } : null
                  )
                }
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  fontSize: "0.84rem",
                }}
              >
                <option value="">-- Sin sala asignada --</option>
                {OPCIONES_SALA_EXEQUIALES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectConBuscador>
            </div>

            {(() => {
              const descActual = String(entregaEditando.descripcionServicio ?? "");
              const esPreset = (OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES as readonly string[]).includes(
                descActual
              );
              const valSelectDesc = esPreset ? descActual : "OTROS";
              const coordActual = String(entregaEditando.coordinadorNombre ?? "");
              const listaCoordsModal =
                coordActual && !coordinadoresIess.includes(coordActual)
                  ? [...coordinadoresIess, coordActual]
                  : coordinadoresIess;

              return (
                <>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "var(--ct-57524c, #57524C)",
                        marginBottom: "4px",
                      }}
                    >
                      Descripción del Servicio
                    </label>
                    <SelectConBuscador
                      value={valSelectDesc}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEntregaEditando((prev) =>
                          prev
                            ? {
                                ...prev,
                                descripcionServicio: val === "OTROS" ? "" : val,
                              }
                            : null
                        );
                      }}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.84rem",
                      }}
                    >
                      {OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                      <option value="OTROS">Otros</option>
                    </SelectConBuscador>

                    {valSelectDesc === "OTROS" && (
                      <input
                        type="text"
                        value={descActual}
                        onChange={(e) =>
                          setEntregaEditando((prev) =>
                            prev ? { ...prev, descripcionServicio: e.target.value } : null
                          )
                        }
                        placeholder="Escribe el detalle del servicio..."
                        style={{
                          width: "100%",
                          marginTop: "6px",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                          fontSize: "0.84rem",
                        }}
                      />
                    )}
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "var(--ct-57524c, #57524C)",
                        marginBottom: "3px",
                      }}
                    >
                      Nombre del Fallecido / Destinatario
                    </label>
                    <input
                      type="text"
                      value={String(entregaEditando.fallecidoDestinatario ?? "")}
                      placeholder="Ingresar nombre completo del fallecido"
                      onChange={(e) =>
                        setEntregaEditando((prev) =>
                          prev ? { ...prev, fallecidoDestinatario: e.target.value } : null
                        )
                      }
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.84rem",
                      }}
                    />
                  </div>

                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "3px",
                      }}
                    >
                      <label
                        style={{
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          color: "var(--ct-57524c, #57524C)",
                        }}
                      >
                        Coordinador del Servicio
                      </label>
                      <button
                        type="button"
                        onClick={() => setMostrarModalCoordinadores(true)}
                        title="Editar lista de coordinadores de IESS"
                        aria-label="Editar lista"
                        style={{
                          border: "1px solid #CEDDD3",
                          background: "#EEF5F0",
                          color: "#2F4737",
                          borderRadius: "999px",
                          padding: "2px 8px",
                          fontSize: "0.69rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Editar lista
                      </button>
                    </div>
                    <SelectConBuscador
                      value={coordActual}
                      onChange={(e) =>
                        setEntregaEditando((prev) =>
                          prev ? { ...prev, coordinadorNombre: e.target.value } : null
                        )
                      }
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.84rem",
                      }}
                    >
                      <option value="">-- Selecciona coordinador --</option>
                      {listaCoordsModal.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </SelectConBuscador>
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "var(--ct-57524c, #57524C)",
                        marginBottom: "3px",
                      }}
                    >
                      Responsable de Entrega (Opcional)
                    </label>
                    <input
                      type="text"
                      value={String(entregaEditando.entregadorNombre ?? "")}
                      placeholder="Ingresar nombre de quien entregó"
                      onChange={(e) =>
                        setEntregaEditando((prev) =>
                          prev ? { ...prev, entregadorNombre: e.target.value } : null
                        )
                      }
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.84rem",
                      }}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: "var(--ct-57524c, #57524C)",
                        marginBottom: "3px",
                      }}
                    >
                      Observaciones
                    </label>
                    <input
                      type="text"
                      value={String(entregaEditando.observaciones ?? "")}
                      placeholder="Nota breve de entrega o edición"
                      onChange={(e) =>
                        setEntregaEditando((prev) =>
                          prev ? { ...prev, observaciones: e.target.value } : null
                        )
                      }
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        fontSize: "0.84rem",
                      }}
                    />
                  </div>

                  <div
                    style={{
                      padding: "9px 11px",
                      borderRadius: "9px",
                      background: "#F8F7F4",
                      border: "1px solid #E6E2DA",
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                      fontSize: "0.77rem",
                      color: "#57524C",
                    }}
                  >
                    <div>
                      <strong style={{ color: "#1F1C19" }}>Ubicación:</strong>{" "}
                      {entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                        ? UBICACION_FIJA_EXEQUIALES
                        : entregaEditando.ubicacionNombre || UBICACION_FIJA_EXEQUIALES}
                    </div>
                    {(() => {
                      const fechaHoraLocalEc = obtenerFechaHoraLocalEcuadorInput(
                        entregaEditando.fechaServicio
                      );
                      const fechaEntregaYmd = fechaHoraLocalEc.slice(0, 10);
                      const horaEntregaHm = fechaHoraLocalEc.slice(11, 16) || "09:00";
                      return (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: "10px",
                            marginTop: "2px",
                          }}
                        >
                          <label
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              color: "#1F1C19",
                              fontWeight: 700,
                            }}
                          >
                            <span>Fecha de Entrega:</span>
                            <input
                              type="date"
                              value={fechaEntregaYmd}
                              aria-label="Fecha de entrega"
                              onChange={(ev) => {
                                const nuevaFecha = ev.target.value;
                                if (!/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha)) return;
                                const nuevaIso = construirIsoFechaEcuador(
                                  nuevaFecha,
                                  horaEntregaHm
                                );
                                setEntregaEditando((prev) =>
                                  prev ? { ...prev, fechaServicio: nuevaIso } : null
                                );
                              }}
                              style={{
                                padding: "4px 8px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "#1F1C19",
                                fontSize: "0.82rem",
                                fontWeight: 700,
                              }}
                            />
                          </label>
                          <label
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              color: "#1F1C19",
                              fontWeight: 700,
                            }}
                          >
                            <span>Hora de Entrega:</span>
                            <input
                              type="time"
                              value={horaEntregaHm}
                              aria-label="Hora de entrega"
                              onChange={(ev) => {
                                const nuevaHora = ev.target.value;
                                if (!/^\d{2}:\d{2}$/.test(nuevaHora)) return;
                                const nuevaIso = construirIsoFechaEcuador(
                                  fechaEntregaYmd,
                                  nuevaHora
                                );
                                setEntregaEditando((prev) =>
                                  prev ? { ...prev, fechaServicio: nuevaIso } : null
                                );
                              }}
                              style={{
                                padding: "4px 8px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "#1F1C19",
                                fontSize: "0.82rem",
                                fontWeight: 700,
                              }}
                            />
                          </label>
                          <span style={{ fontSize: "0.72rem", color: "#78716C" }}>
                            (GMT -05:00)
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </>
              );
            })()}

            {(() => {
              const imgsModal = normalizarImagenesEvidenciaEntrega(entregaEditando);
              const valConf = validarRequisitosConfirmacionExequial(entregaEditando);
              return (
                <>
                  <div
                    style={{
                      padding: "12px",
                      borderRadius: "10px",
                      background: "var(--cf-f8f7f4, #F8F7F4)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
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
                      <label
                        style={{
                          fontSize: "0.76rem",
                          fontWeight: 800,
                          color: "var(--ct-57524c, #57524C)",
                        }}
                      >
                        Imágenes Cargadas ({imgsModal.length})
                      </label>
                      {imgsModal.length > 0 && (
                        <button
                          type="button"
                          disabled={compartiendoWhatsapp}
                          onClick={() =>
                            void handleCompartirWhatsapp({
                              imagenes: imgsModal.map((img, idx) => ({
                                origen: img.url,
                                urlPublica: img.url,
                                nombreArchivo: `${entregaEditando.codigoOt}-${img.tipo.toLowerCase()}-${idx + 1}.jpg`,
                                etiqueta: img.etiqueta,
                              })),
                              textoResumen: construirResumenWhatsapp({
                                codigoOt: entregaEditando.codigoOt,
                                sala: entregaEditando.salaServicio,
                                servicio: entregaEditando.descripcionServicio,
                                fallecido: entregaEditando.fallecidoDestinatario,
                                ubicacion:
                                  entregaEditando.ubicacionNombre ||
                                  entregaEditando.direccionGps ||
                                  undefined,
                                lat: entregaEditando.latitud,
                                lng: entregaEditando.longitud,
                              }),
                            })
                          }
                          title="Reenviar imágenes original y georreferenciada por WhatsApp"
                          aria-label="WhatsApp"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "5px 10px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#2F4737",
                            color: "#FFFFFF",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            cursor: compartiendoWhatsapp ? "wait" : "pointer",
                          }}
                        >
                          <MessageCircle size={13} />
                          <span>WhatsApp ({imgsModal.length})</span>
                        </button>
                      )}
                    </div>

                    {imgsModal.length === 0 ? (
                      <span style={{ fontSize: "0.76rem", color: "#8A2E2E" }}>
                        No hay fotografías adjuntas aún. Agrega al menos una imagen.
                      </span>
                    ) : (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                          gap: "10px",
                        }}
                      >
                        {imgsModal.map((img, idx) => (
                          <div
                            key={`${img.id}-${idx}`}
                            style={{
                              background: "#FFFFFF",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              borderRadius: "10px",
                              padding: "8px",
                              display: "flex",
                              flexDirection: "column",
                              gap: "6px",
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
                              <strong style={{ fontSize: "0.72rem", color: "#2F4737" }}>
                                {img.etiqueta || img.tipo}
                              </strong>
                              <span style={{ fontSize: "0.66rem", color: "#847D74" }}>
                                {img.tipo}
                              </span>
                            </div>

                            <a href={img.url} target="_blank" rel="noreferrer">
                              <img
                                src={img.url}
                                alt={img.etiqueta}
                                style={{
                                  width: "100%",
                                  height: "135px",
                                  objectFit: "cover",
                                  borderRadius: "7px",
                                  border: "1px solid #E6E2DA",
                                }}
                              />
                            </a>

                            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                              <button
                                type="button"
                                onClick={() =>
                                  void descargarImagenDesdeOrigen(
                                    img.url,
                                    `${entregaEditando.codigoOt}-${img.tipo.toLowerCase()}-${idx + 1}.jpg`
                                  )
                                }
                                title="Descargar imagen"
                                aria-label="Descargar"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  border: "1px solid #D5CFC4",
                                  background: "#FFFFFF",
                                  color: "#1F1C19",
                                  fontSize: "0.7rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                <Download size={11} />
                                <span>Descargar</span>
                              </button>

                              <label
                                title="Reemplazar esta fotografía"
                                aria-label="Reemplazar"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "4px 8px",
                                  borderRadius: "6px",
                                  border: "1px solid #CEDDD3",
                                  background: "#F2F6F3",
                                  color: "#2B4A36",
                                  fontSize: "0.7rem",
                                  fontWeight: 700,
                                  cursor: subiendoFotoEdicion ? "wait" : "pointer",
                                }}
                              >
                                <RefreshCw size={11} />
                                <span>Reemplazar</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={subiendoFotoEdicion}
                                  onChange={(ev) => void handleReemplazarImagenEnModal(img, ev)}
                                  style={{ display: "none" }}
                                />
                              </label>

                              <button
                                type="button"
                                onClick={() => handleQuitarImagenEnModal(img)}
                                title="Quitar imagen de esta orden"
                                aria-label="Quitar"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  padding: "4px 7px",
                                  borderRadius: "6px",
                                  border: "1px solid #E5CACA",
                                  background: "#FAF2F2",
                                  color: "#8A2E2E",
                                  fontSize: "0.7rem",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                <Trash2 size={11} />
                                <span>Quitar</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        flexWrap: "wrap",
                        paddingTop: "4px",
                      }}
                    >
                      <label
                        title="Agregar nueva fotografía (original y opcionalmente con GPS)"
                        aria-label="Agregar Foto"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 12px",
                          borderRadius: "8px",
                          border: "1px solid #2F4737",
                          background: "var(--cf-f2f6f3, #F2F6F3)",
                          color: "var(--ct-2b4a36, #2B4A36)",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          cursor: subiendoFotoEdicion ? "wait" : "pointer",
                        }}
                      >
                        {subiendoFotoEdicion ? <Loader2 size={14} /> : <Plus size={14} />}
                        <span>{subiendoFotoEdicion ? "Subiendo..." : "Agregar Foto"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={subiendoFotoEdicion}
                          onChange={(ev) => void handleAgregarFotoEnModal(ev)}
                          style={{ display: "none" }}
                        />
                      </label>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "0.73rem",
                          color: "#57524C",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={estamparAlAgregarEnModal}
                          onChange={(e) => setEstamparAlAgregarEnModal(e.target.checked)}
                        />
                        <span>Estampar sello GPS al agregar</span>
                      </label>
                    </div>
                  </div>

                  {entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" &&
                    !entregaEditando.confirmadoOperador &&
                    !valConf.listaParaConfirmar && (
                      <div
                        style={{
                          padding: "8px 11px",
                          borderRadius: "9px",
                          background: "#FEF3C7",
                          border: "1px solid #F59E0B",
                          color: "#92400E",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                        }}
                      >
                        Para confirmar y enviar informe falta: {valConf.faltantes.join(" · ")}
                      </div>
                    )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                      paddingTop: "8px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOrdenPendienteEliminar({
                          id: entregaEditando.id,
                          codigoOt: entregaEditando.codigoOt,
                        })
                      }
                      title="Eliminar esta orden exequial"
                      aria-label="Eliminar"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "9px 12px",
                        borderRadius: "9px",
                        border: "1px solid #E5CACA",
                        background: "#FAF2F2",
                        color: "#8A2E2E",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Eliminar</span>
                    </button>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={descargandoPdfIndividualId === entregaEditando.id}
                      onClick={() => void handleDescargarPdfIndividual(entregaEditando)}
                      title={`Descargar informe PDF individual (${entregaEditando.codigoOt})`}
                      aria-label="Descargar PDF"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "9px 12px",
                        borderRadius: "9px",
                        border: "1px solid #D5CFC4",
                        background: "#F8F7F4",
                        color: "#1F1C19",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor:
                          descargandoPdfIndividualId === entregaEditando.id ? "wait" : "pointer",
                      }}
                    >
                      <Download size={14} />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => cerrarModalEdicionEntrega()}
                      title="Cancelar edición"
                      aria-label="Cancelar"
                      style={{
                        padding: "9px 14px",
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
                      disabled={guardandoEdicion || confirmandoOrdenModal}
                      title={
                        entregaEditando.confirmadoOperador
                          ? "Guardar cambios y reenviar informe PDF por correo"
                          : "Guardar cambios en la orden"
                      }
                      aria-label={
                        entregaEditando.confirmadoOperador ? "Guardar y Reenviar" : "Guardar"
                      }
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 15px",
                        borderRadius: "9px",
                        border: entregaEditando.confirmadoOperador ? "none" : "1px solid #2F4737",
                        background: entregaEditando.confirmadoOperador ? "#1F1C19" : "#FFFFFF",
                        color: entregaEditando.confirmadoOperador ? "#FFFFFF" : "#2F4737",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        cursor: guardandoEdicion || confirmandoOrdenModal ? "wait" : "pointer",
                      }}
                    >
                      {guardandoEdicion ? <Loader2 size={14} /> : <Save size={14} />}
                      <span>
                        {entregaEditando.confirmadoOperador
                          ? "Guardar y Reenviar"
                          : "Guardar"}
                      </span>
                    </button>

                    {entregaEditando.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" &&
                      !entregaEditando.confirmadoOperador && (
                        <button
                          type="button"
                          disabled={
                            guardandoEdicion ||
                            confirmandoOrdenModal ||
                            !valConf.listaParaConfirmar
                          }
                          onClick={() => void guardarEdicionEntrega({ confirmarOrden: true })}
                          title="Confirmar orden completa, generar informe PDF y enviar por correo a Tinkay"
                          aria-label="Confirmar Orden"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "9px 16px",
                            borderRadius: "9px",
                            border: "none",
                            background: valConf.listaParaConfirmar ? "#2F4737" : "#D5CFC4",
                            color: "#FFFFFF",
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            cursor: confirmandoOrdenModal
                              ? "wait"
                              : valConf.listaParaConfirmar
                                ? "pointer"
                                : "not-allowed",
                          }}
                        >
                          {confirmandoOrdenModal ? <Loader2 size={14} /> : <Mail size={14} />}
                          <span>Confirmar Orden</span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </form>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN POR ENTREGA ADICIONAL EN SALA */}
      {confirmacionDuplicadoSala && (
        <div
          onClick={() => setConfirmacionDuplicadoSala(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 9999,
          }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#FFFFFF",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.28)",
              borderTop: "4px solid #D97706",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <AlertTriangle size={20} color="#D97706" />
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#1F1C19" }}>
                Confirmar Set adicional en {salaServicio}
              </h3>
            </div>

            <p style={{ margin: 0, fontSize: "0.84rem", color: "#3A3530", lineHeight: 1.5 }}>
              A diario solo se entrega <strong>1 Set condolencias</strong> por sala (solo{" "}
              <strong>Capilla / Oficina</strong> no tiene restricción). Ya existe registro para{" "}
              <strong>{salaServicio}</strong> el <strong>{fechaActivaControlYmd}</strong>:
            </p>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                maxHeight: "190px",
                overflowY: "auto",
              }}
            >
              {confirmacionDuplicadoSala.existentesMismoDia.map((prev) => (
                <div
                  key={prev.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "8px 10px",
                    borderRadius: "10px",
                    background: "#FAF8F4",
                    border: "1px solid #E6E2DA",
                  }}
                >
                  {prev.fotoUrl && (
                    <img
                      src={prev.fotoUrl}
                      alt={prev.codigoOt}
                      style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "7px",
                        objectFit: "cover",
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1F1C19" }}>
                      {prev.codigoOt} · {prev.fallecidoDestinatario}
                    </div>
                    <div style={{ fontSize: "0.73rem", color: "#6E6861" }}>
                      {obtenerFechaHoraLocalEcuadorInput(prev.fechaServicio).replace("T", " ")} ·
                      Resp: {prev.entregadorNombre}
                      {prev.esOffline ? " (Offline)" : ""}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "8px",
                paddingTop: "6px",
              }}
            >
              <button
                type="button"
                onClick={() => setConfirmacionDuplicadoSala(null)}
                title="Cancelar registro duplicado"
                aria-label="Cancelar"
                style={{
                  padding: "9px 14px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#1F1C19",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={guardandoEntrega}
                onClick={() => {
                  setConfirmacionDuplicadoSala(null);
                  void ejecutarRegistroEntregaCampo(true);
                }}
                title="Confirmar y guardar Set condolencias adicional en esta sala"
                aria-label="Confirmar Entrega"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#92400E",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: guardandoEntrega ? "wait" : "pointer",
                }}
              >
                <CheckCircle2 size={14} />
                <span>Confirmar Entrega</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE INSTALACIÓN RÁPIDA DE APLICACIÓN MÓVIL (PWA) */}
      {mostrarGuiaPwa && (
        <div
          onClick={() => setMostrarGuiaPwa(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.62)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 9999,
          }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "400px",
              background: "var(--cf-ffffff, #FFFFFF)",
              borderRadius: "18px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.28)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <strong style={{ fontSize: "1rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                📲 Instalar Aplicación en tu Celular
              </strong>
              <button
                type="button"
                onClick={() => setMostrarGuiaPwa(false)}
                title="Cerrar ventana"
                aria-label="Cerrar"
                style={{
                  border: "none",
                  background: "var(--cf-f4f2ee, #F4F2EE)",
                  borderRadius: "8px",
                  width: "30px",
                  height: "30px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <X size={16} />
              </button>
            </div>

            {esDispositivoIos ? (
              <div
                style={{
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  borderRadius: "12px",
                  padding: "13px",
                  fontSize: "0.85rem",
                  color: "var(--ct-221e1b, #221E1B)",
                  lineHeight: 1.5,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div>
                  <strong>1.</strong> Toca el botón{" "}
                  <strong style={{ color: "var(--ct-221e1b, #221E1B)" }}>Compartir (↑)</strong> en la barra de Safari.
                </div>
                <div>
                  <strong>2.</strong> Selecciona{" "}
                  <strong>&ldquo;Agregar a Inicio&rdquo;</strong> y pulsa{" "}
                  <strong>Agregar</strong>.
                </div>
              </div>
            ) : (
              <div
                style={{
                  background: "var(--cf-f8f7f4, #F8F7F4)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  borderRadius: "12px",
                  padding: "13px",
                  fontSize: "0.85rem",
                  color: "var(--ct-221e1b, #221E1B)",
                  lineHeight: 1.5,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div>
                  <strong>1.</strong> Toca el menú <strong>⋮</strong> arriba a la derecha en Chrome.
                </div>
                <div>
                  <strong>2.</strong> Pulsa{" "}
                  <strong style={{ color: "var(--ct-2f4737, #2F4737)" }}>
                    &ldquo;Instalar aplicación&rdquo;
                  </strong>{" "}
                  o <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMostrarGuiaPwa(false)}
              title="Cerrar instrucciones"
              aria-label="Entendido"
              style={{
                padding: "10px 14px",
                borderRadius: "10px",
                border: "none",
                background: "#2F4737",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "0.86rem",
                cursor: "pointer",
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}

      {/* MODAL PARA REGISTRAR ENTREGA RETROACTIVA DEL MES ACTUAL */}
      {mostrarModalFechaPrevia && (
        <div
          onClick={() => setMostrarModalFechaPrevia(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 9999,
          }}
        >
          <form
            onClick={(ev) => ev.stopPropagation()}
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!esFechaDentroDeMesActualEcuador(fechaEntregaPrevia)) {
                setErrorMsg(
                  `Solo puedes registrar entregas dentro del mes en curso (${rangoMesActual.inicioMes} a ${rangoMesActual.hoy}).`
                );
                return;
              }
              if (!previaFotoOrigDataUrl) {
                setErrorMsg("Adjunta la fotografía de respaldo de la entrega.");
                return;
              }
              setGuardandoFechaPreviaModal(true);
              setErrorMsg(null);
              try {
                const salaEf = resolverSalaExequialEfectiva(salaServicio);
                const instante = construirIsoFechaEcuador(fechaEntregaPrevia, horaEntregaPrevia);
                const origUrl = await subirDataUrlEvidencia(previaFotoOrigDataUrl);
                const gpsUrl = previaEstamparSello
                  ? await subirDataUrlEvidencia(
                      await estamparDataUrlConTarjetaGps(previaFotoOrigDataUrl, {
                        latitud: null,
                        longitud: null,
                        precisionMetros: null,
                        fechaHoraIso: instante,
                        tituloCiudad: "Quito, Ecuador",
                        direccionGps: ubicacionNombre.trim() || "Exequiales",
                        salaTexto: salaEf,
                        servicioTexto: descripcionServicio,
                      })
                    )
                  : origUrl;
                const imgs = normalizarImagenesEvidenciaEntrega({
                  fotoUrl: gpsUrl || origUrl,
                  fotoOriginalUrl: origUrl,
                });
                const res = await registrarOSincronizarEntregaAction({
                  negocio: negNorm,
                  uuidCliente:
                    typeof crypto !== "undefined" && "randomUUID" in crypto
                      ? crypto.randomUUID()
                      : `${Date.now()}-0000-4000-8000-222222222222`,
                  tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
                  convenioId: convenioPrincipal?.id ?? null,
                  entregadorNombre: responsableEntrega.trim() || RESPONSABLE_ENTREGA_POR_ASIGNAR,
                  salaServicio: salaEf,
                  fallecidoDestinatario: fallecidoDestinatario.trim() || `Por confirmar (${salaEf})`,
                  fechaServicio: instante,
                  capturadoEn: instante,
                  descripcionServicio,
                  ubicacionNombre: ubicacionNombre.trim() || "Exequiales",
                  fotoUrl: gpsUrl || origUrl,
                  fotoOriginalUrl: origUrl,
                  imagenesEvidencia: imgs,
                  observaciones: `[Registro retroactivo del mes: ${fechaEntregaPrevia}]`,
                });
                if (!res.ok) throw new Error(res.error);
                setMostrarModalFechaPrevia(false);
                setPreviaFotoOrigDataUrl("");
                setMensajeExito(`✅ Entrega previa ${res.codigoOt} (${fechaEntregaPrevia}) registrada.`);
                await recargarTablero(true);
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : "No se pudo registrar la entrega previa.");
              } finally {
                setGuardandoFechaPreviaModal(false);
              }
            }}
            style={{
              background: "#FFFFFF",
              borderRadius: "16px",
              padding: "20px",
              maxWidth: "480px",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.98rem", color: "#1F1C19" }}>
                Registrar Entrega Previa del Mes
              </strong>
              <button
                type="button"
                onClick={() => setMostrarModalFechaPrevia(false)}
                aria-label="Cerrar"
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Fecha ({rangoMesActual.inicioMes} a {rangoMesActual.hoy})
                </label>
                <input
                  type="date"
                  required
                  value={fechaEntregaPrevia}
                  min={rangoMesActual.inicioMes}
                  max={rangoMesActual.hoy}
                  onChange={(ev) => setFechaEntregaPrevia(ev.target.value)}
                  style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Hora aproximada
                </label>
                <input
                  type="time"
                  value={horaEntregaPrevia}
                  onChange={(ev) => setHoraEntregaPrevia(ev.target.value || "12:00")}
                  style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Sala
                </label>
                <SelectConBuscador
                  value={salaServicio}
                  onChange={(ev) => setSalaServicio(ev.target.value)}
                  style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.83rem" }}
                >
                  <option value="">Capilla / Oficina</option>
                  {OPCIONES_SALA_EXEQUIALES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </SelectConBuscador>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.74rem", fontWeight: 700, marginBottom: "3px" }}>
                  Servicio
                </label>
                <SelectConBuscador
                  value={opcionServicio}
                  onChange={(ev) => setOpcionServicio(ev.target.value as "Set condolencias (3 arreglos)" | "Cubre cofre (1 arreglo)" | "OTROS")}
                  style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.83rem" }}
                >
                  {OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((op) => (
                    <option key={op} value={op}>{op}</option>
                  ))}
                  <option value="OTROS">Otros</option>
                </SelectConBuscador>
              </div>
            </div>

            <input
              type="text"
              value={fallecidoDestinatario}
              onChange={(ev) => setFallecidoDestinatario(ev.target.value)}
              placeholder="Persona Fallecida (opcional)"
              style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
            />

            <input
              type="text"
              value={responsableEntrega}
              onChange={(ev) => setResponsableEntrega(ev.target.value)}
              placeholder="Responsable (opcional)"
              style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
            />

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 12px",
                borderRadius: "9px",
                border: "1px solid #2F4737",
                background: "#EEF5F0",
                color: "#2F4737",
                fontSize: "0.81rem",
                fontWeight: 700,
                cursor: "pointer",
                alignSelf: "flex-start",
              }}
            >
              <Upload size={14} />
              <span>{previaFotoOrigDataUrl ? "Cambiar Imagen" : "Adjuntar Imagen"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={async (ev) => {
                  const file = ev.target.files?.[0];
                  ev.target.value = "";
                  if (!file) return;
                  const orig = await leerYComprimirFotoBase(file, 1360, 0.86);
                  setPreviaFotoOrigDataUrl(orig);
                }}
                style={{ display: "none" }}
              />
            </label>

            {previaFotoOrigDataUrl && (
              <img
                src={previaFotoOrigDataUrl}
                alt="Vista previa fecha anterior"
                style={{ width: "100%", maxHeight: "170px", objectFit: "cover", borderRadius: "8px" }}
              />
            )}

            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.76rem", color: "#57524C" }}>
              <input
                type="checkbox"
                checked={previaEstamparSello}
                onChange={(ev) => setPreviaEstamparSello(ev.target.checked)}
              />
              <span>Estampar fecha y sala (desmarcar si ya tiene sello)</span>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setMostrarModalFechaPrevia(false)}
                style={{ padding: "8px 13px", borderRadius: "8px", border: "1px solid #D5CFC4", background: "#FFFFFF", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoFechaPreviaModal}
                style={{ padding: "8px 15px", borderRadius: "8px", border: "none", background: "#2F4737", color: "#FFFFFF", fontSize: "0.82rem", fontWeight: 700, cursor: guardandoFechaPreviaModal ? "wait" : "pointer" }}
              >
                {guardandoFechaPreviaModal ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CONFIRMAR ELIMINACIÓN DE ORDEN EXEQUIAL CON CONFIRMACIÓN ESCRITA */}
      <ModalConfirmarEliminacion
        abierto={Boolean(ordenPendienteEliminar)}
        titulo={`Eliminar orden ${ordenPendienteEliminar?.codigoOt || ""}`}
        descripcion={`Esta acción anulará y quitará la orden ${ordenPendienteEliminar?.codigoOt || ""} (y su ficha de taller vinculada) del listado activo y del calendario.`}
        codigoRegistro={ordenPendienteEliminar?.codigoOt || null}
        cargando={eliminandoOrden}
        onCancelar={() => setOrdenPendienteEliminar(null)}
        onConfirmar={handleConfirmarEliminarOrden}
      />

      {/* MODAL CONFIRMAR ELIMINACIÓN DE COORDINADOR IESS CON CONFIRMACIÓN ESCRITA */}
      <ModalConfirmarEliminacion
        abierto={Boolean(coordinadorPendienteEliminar)}
        titulo={`Quitar coordinador "${coordinadorPendienteEliminar || ""}"`}
        descripcion={`Se eliminará a "${coordinadorPendienteEliminar || ""}" de la lista de coordinadores Exequiales IESS disponibles al crear o editar órdenes.`}
        codigoRegistro={coordinadorPendienteEliminar}
        cargando={guardandoCoordinadores}
        etiquetaBoton="Quitar"
        onCancelar={() => setCoordinadorPendienteEliminar(null)}
        onConfirmar={async () => {
          if (!coordinadorPendienteEliminar) return;
          const objetivo = coordinadorPendienteEliminar;
          setCoordinadorPendienteEliminar(null);
          await handleGuardarListaCoordinadores(coordinadoresIess.filter((x) => x !== objetivo));
        }}
      />

      {/* MODAL EDITAR LISTA DE COORDINADORES IESS */}
      {mostrarModalCoordinadores && (
        <div
          onClick={() => setMostrarModalCoordinadores(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 10000,
          }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{
              background: "#FFFFFF",
              borderRadius: "16px",
              padding: "20px",
              maxWidth: "430px",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.96rem", color: "#1F1C19" }}>
                Lista de Coordinadores IESS
              </strong>
              <button
                type="button"
                onClick={() => setMostrarModalCoordinadores(false)}
                aria-label="Cerrar"
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                value={nuevoCoordinadorInput}
                onChange={(ev) => setNuevoCoordinadorInput(ev.target.value)}
                placeholder="Nombre de coordinador..."
                style={{ flex: 1, padding: "8px 10px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
              />
              <button
                type="button"
                disabled={guardandoCoordinadores || !nuevoCoordinadorInput.trim()}
                onClick={() => {
                  const val = nuevoCoordinadorInput.trim();
                  if (!val) return;
                  setNuevoCoordinadorInput("");
                  void handleGuardarListaCoordinadores([...coordinadoresIess, val]);
                }}
                style={{ padding: "8px 13px", borderRadius: "8px", border: "none", background: "#2F4737", color: "#FFFFFF", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer" }}
              >
                Agregar
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "220px", overflowY: "auto" }}>
              {coordinadoresIess.map((coord) => (
                <div
                  key={coord}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 10px", borderRadius: "8px", background: "#F8F7F4", border: "1px solid #E6E2DA" }}
                >
                  <span style={{ fontSize: "0.83rem", fontWeight: 600, color: "#1F1C19" }}>{coord}</span>
                  {coordinadoresIess.length > 1 && (
                    <button
                      type="button"
                      disabled={guardandoCoordinadores}
                      onClick={() => setCoordinadorPendienteEliminar(coord)}
                      aria-label={`Quitar ${coord}`}
                      style={{ border: "none", background: "transparent", color: "#8A2E2E", cursor: "pointer", padding: "2px 4px" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ACTUALIZAR FACTURA Y FECHA DE INFORME CONSOLIDADO */}
      {informeEditandoFactura && (
        <div
          onClick={() => setInformeEditandoFactura(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 10000,
          }}
        >
          <form
            onClick={(ev) => ev.stopPropagation()}
            onSubmit={(ev) => void handleGuardarFacturaInforme(ev)}
            style={{
              background: "#FFFFFF",
              borderRadius: "16px",
              padding: "20px",
              maxWidth: "420px",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <strong style={{ fontSize: "0.96rem", color: "#1F1C19" }}>
              Factura del Periodo ({informeEditandoFactura.numeroInforme})
            </strong>
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px" }}>
                Número de Factura
              </label>
              <input
                type="text"
                value={facturaModalNumero}
                onChange={(ev) => setFacturaModalNumero(ev.target.value)}
                placeholder="Ej. 001-001-0001234"
                style={{ width: "100%", padding: "9px 10px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px" }}>
                Fecha de Factura
              </label>
              <input
                type="date"
                value={facturaModalFecha}
                onChange={(ev) => setFacturaModalFecha(ev.target.value)}
                style={{ width: "100%", padding: "9px 10px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
              />
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "9px 10px",
                borderRadius: "8px",
                background: facturaModalPagada ? "#ECFDF5" : "#F8F7F4",
                border: facturaModalPagada ? "1px solid #A7F3D0" : "1px solid #E6E2DA",
                fontSize: "0.82rem",
                fontWeight: 700,
                color: facturaModalPagada ? "#065F46" : "#1F1C19",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={facturaModalPagada}
                onChange={(ev) => setFacturaModalPagada(ev.target.checked)}
              />
              <span>Factura pagada (liquidada)</span>
            </label>
            {facturaModalPagada && (
              <div>
                <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, marginBottom: "4px" }}>
                  Fecha de Pago
                </label>
                <input
                  type="date"
                  value={facturaModalFechaPago}
                  onChange={(ev) => setFacturaModalFechaPago(ev.target.value)}
                  style={{ width: "100%", padding: "9px 10px", borderRadius: "8px", border: "1px solid #D5CFC4", fontSize: "0.84rem" }}
                />
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setInformeEditandoFactura(null)}
                style={{ padding: "8px 13px", borderRadius: "8px", border: "1px solid #D5CFC4", background: "#FFFFFF", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoFacturaInforme}
                style={{ padding: "8px 15px", borderRadius: "8px", border: "none", background: "#2F4737", color: "#FFFFFF", fontSize: "0.82rem", fontWeight: 700, cursor: guardandoFacturaInforme ? "wait" : "pointer" }}
              >
                {guardandoFacturaInforme ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ALERTAS DE DATOS FALTANTES AL DESCARGAR INFORMES EN RANGO */}
      {alertaDescargaRango && (
        <div
          onClick={() => setAlertaDescargaRango(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 10001,
          }}
        >
          <div
            onClick={(ev) => ev.stopPropagation()}
            style={{
              background: "#FFFFFF",
              borderRadius: "16px",
              padding: "20px",
              maxWidth: "560px",
              width: "100%",
              maxHeight: "86vh",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#92400E" }}>
              <AlertTriangle size={20} />
              <strong style={{ fontSize: "0.96rem" }}>
                Faltan datos en {alertaDescargaRango.alertas.length} orden(es) del rango
              </strong>
            </div>
            <p style={{ margin: 0, fontSize: "0.81rem", color: "#57524C" }}>
              Se encontraron {alertaDescargaRango.entregas.length} órdenes entre{" "}
              <strong>{alertaDescargaRango.fechaDesde}</strong> y{" "}
              <strong>{alertaDescargaRango.fechaHasta}</strong>. Puedes editar las órdenes con
              faltantes o descargar el único PDF consolidado (ordenado por fecha y hora) de todas
              formas:
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "320px", overflowY: "auto" }}>
              {alertaDescargaRango.alertas.map((al) => {
                const ordenObj = alertaDescargaRango.entregas.find((e) => e.id === al.id);
                return (
                  <div
                    key={al.id}
                    style={{
                      padding: "9px 11px",
                      borderRadius: "9px",
                      background: "#FFFBEB",
                      border: "1px solid #FCD34D",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "0.76rem" }}>
                      <strong style={{ color: "#1F1C19" }}>
                        {al.codigoOt} · {al.fechaYmd} · {al.sala}
                      </strong>
                      <span style={{ color: "#57524C" }}>{al.fallecido}</span>
                      <span style={{ color: "#92400E", fontWeight: 700 }}>
                        Falta: {al.faltantes.join(", ")}
                      </span>
                    </div>
                    {ordenObj && (
                      <button
                        type="button"
                        onClick={() => {
                          setAlertaDescargaRango(null);
                          abrirModalEdicionEntrega(ordenObj);
                        }}
                        title={`Editar orden ${al.codigoOt}`}
                        aria-label="Editar"
                        style={{
                          padding: "5px 10px",
                          borderRadius: "7px",
                          border: "1px solid #D97706",
                          background: "#FFFFFF",
                          color: "#92400E",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Editar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setAlertaDescargaRango(null)}
                style={{
                  padding: "8px 13px",
                  borderRadius: "8px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={generandoPdf}
                onClick={() => {
                  const lote = alertaDescargaRango;
                  setAlertaDescargaRango(null);
                  void ejecutarDescargaPdfLote(
                    lote.entregas,
                    lote.fechaDesde,
                    lote.fechaHasta,
                    lote.numRef
                  );
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 15px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: generandoPdf ? "wait" : "pointer",
                }}
              >
                <Download size={14} />
                <span>Descargar igual ({alertaDescargaRango.entregas.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
