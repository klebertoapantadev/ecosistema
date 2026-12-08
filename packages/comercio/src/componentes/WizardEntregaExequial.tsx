"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SelectConBuscador } from "@eco/datagrid";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  CloudOff,
  Download,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
  Upload,
} from "lucide-react";
import {
  obtenerTableroEntregasAction,
  registrarOSincronizarEntregaAction,
  subirArchivoEvidenciaServidorAction,
  type DatosTableroEntregas,
} from "../acciones-operaciones-taller";
import {
  COORDENADAS_FIJAS_EXEQUIALES,
  DATOS_PROVEEDOR_TINKAY_DEFECTO,
  OPCIONES_SALA_EXEQUIALES,
  RESPONSABLE_ENTREGA_POR_ASIGNAR,
  UBICACION_FIJA_EXEQUIALES,
  agruparPendientesExequialesPorSala,
  eliminarDeColaOfflineEntrega,
  esNombreFallecidoPendiente,
  esSalaOficinaSinRestriccion,
  evaluarControlDiarioSetCondolencias,
  guardarEntregaEnColaOffline,
  listarColaOfflineEntregas,
  normalizarImagenesEvidenciaEntrega,
  obtenerFechaYmdEcuador,
  resolverEstadoOperativoEntregaExequial,
  resolverSalaExequialEfectiva,
  type ItemColaOfflineEntrega,
  type ResultadoControlDiarioSala,
} from "../operaciones-taller";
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

export interface PropsWizardEntregaExequial {
  negocio: string;
  datosIniciales?: DatosTableroEntregas | null;
  modoRolDelivery?: "DELIVERY" | "DELIVERY_EXTERNO" | null;
}

type PasoWizard = "INICIO" | "SOLO_FOTO" | "SALAS" | "CAPTURA_SALA" | "LISTO" | "TIENDA";

type OpcionServicioExequial =
  | "Set condolencias (3 arreglos)"
  | "Cubre cofre (1 arreglo)"
  | "OTROS";

interface ResultadoListo {
  codigoOt: string;
  sala: string | null;
  offline: boolean;
  soloFoto: boolean;
  imagenes: ItemImagenCompartirWhatsapp[];
  textoResumen: string;
}

const ETIQUETAS_SALA_WIZARD: Record<string, string> = {
  "Sala 1": "Sala #1",
  "Sala 2": "Sala #2",
  "Sala 3": "Sala #3",
  "Sala 4": "Sala #4",
  "Capilla / Oficina": "Capilla / Oficina",
};

export function WizardEntregaExequial({
  negocio,
  datosIniciales = null,
  modoRolDelivery = null,
}: PropsWizardEntregaExequial) {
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
  const convenioPrincipal = tablero.convenios[0];

  const [paso, setPaso] = useState<PasoWizard>("INICIO");
  const [salaSeleccionada, setSalaSeleccionada] = useState<string>("");
  const [otSeleccionadaId, setOtSeleccionadaId] = useState<string>("");
  const [opcionServicio, setOpcionServicio] = useState<OpcionServicioExequial>(
    "Set condolencias (3 arreglos)"
  );
  const [descripcionLibre, setDescripcionLibre] = useState<string>("");
  const [pedidoTiendaId, setPedidoTiendaId] = useState<string>("");

  const [enLinea, setEnLinea] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [colaOffline, setColaOffline] = useState<ItemColaOfflineEntrega[]>([]);
  const [sincronizandoOffline, setSincronizandoOffline] = useState<boolean>(false);
  const [procesandoFoto, setProcesandoFoto] = useState<boolean>(false);
  const [compartiendoWhatsapp, setCompartiendoWhatsapp] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avisoWhatsapp, setAvisoWhatsapp] = useState<string | null>(null);

  // Estado GPS silencioso en segundo plano
  const [latitud, setLatitud] = useState<number | null>(null);
  const [longitud, setLongitud] = useState<number | null>(null);
  const [precisionMetros, setPrecisionMetros] = useState<number | null>(null);
  const [direccionGps, setDireccionGps] = useState<DireccionGpsResuelta | null>(null);
  const [mapaDataUrl, setMapaDataUrl] = useState<string>("");
  const gpsSolitadoRef = useRef<boolean>(false);

  // Solo Fotografía preview
  const [soloFotoOriginal, setSoloFotoOriginal] = useState<string>("");
  const [soloFotoGps, setSoloFotoGps] = useState<string>("");

  // Confirmación cuando sala 1..4 ya tiene Set condolencias hoy
  const [confirmacionDuplicado, setConfirmacionDuplicado] = useState<{
    control: ResultadoControlDiarioSala;
    origDataUrl: string;
    gpsDataUrl: string;
    mapaUrlLocal: string | null;
    coords: { lat: number | null; lng: number | null; acc: number | null; dir?: string };
  } | null>(null);

  const [resultadoListo, setResultadoListo] = useState<ResultadoListo | null>(null);

  const refrescarColaOffline = useCallback(async () => {
    const items = await listarColaOfflineEntregas(negNorm);
    setColaOffline(items);
  }, [negNorm]);

  const recargarTablero = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await refrescarColaOffline();
      return;
    }
    const res = await obtenerTableroEntregasAction(negNorm);
    if (res.ok) {
      setTablero(res.datos);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res.datos));
      } catch {
        // Ignorar cuota de almacenamiento
      }
    }
    await refrescarColaOffline();
  }, [negNorm, cacheKey, refrescarColaOffline]);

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
      if (upCli.ok) return upCli.publicUrl;

      const upSrv = await subirArchivoEvidenciaServidorAction({
        negocio: negNorm,
        carpeta: "evidencias-entregas",
        dataUrl,
        extension: "jpg",
      });
      if (!upSrv.ok) throw new Error(upSrv.error || upCli.error);
      return upSrv.publicUrl;
    },
    [negNorm]
  );

  const sincronizarPendientesOffline = useCallback(async () => {
    if (sincronizandoOffline) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const pendientes = await listarColaOfflineEntregas(negNorm);
    if (pendientes.length === 0) return;

    setSincronizandoOffline(true);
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
        // Mantener en cola para el siguiente intento
      }
    }

    setSincronizandoOffline(false);
    await refrescarColaOffline();
    if (sincronizadas > 0) {
      await recargarTablero();
    }
  }, [negNorm, sincronizandoOffline, subirDataUrlEvidencia, refrescarColaOffline, recargarTablero]);

  // Inicialización PWA / offline + caché local
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw-operaciones.js").catch(() => {});
    }

    if (!datosIniciales) {
      try {
        const cacheado = localStorage.getItem(cacheKey);
        if (cacheado) setTablero(JSON.parse(cacheado) as DatosTableroEntregas);
      } catch {
        // Ignorar
      }
    }

    void refrescarColaOffline();
    if (navigator.onLine) {
      void sincronizarPendientesOffline();
      void recargarTablero();
    }

    const onOnline = () => {
      setEnLinea(true);
      void sincronizarPendientesOffline();
    };
    const onOffline = () => setEnLinea(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [datosIniciales, cacheKey, refrescarColaOffline, sincronizarPendientesOffline, recargarTablero]);

  const capturarGpsRapido = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return null;
    return await new Promise<{
      lat: number;
      lng: number;
      acc: number;
      dir: DireccionGpsResuelta | null;
      mapa: string;
    } | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const acc = pos.coords.accuracy || 15;
          setLatitud(lat);
          setLongitud(lng);
          setPrecisionMetros(acc);
          let dir: DireccionGpsResuelta | null = null;
          let mapa = "";
          try {
            dir = await obtenerDireccionLegibleGps(lat, lng);
            setDireccionGps(dir);
          } catch {
            // Ignorar si no hay red
          }
          try {
            mapa = await generarTarjetaMapaGpsDataUrl(lat, lng, acc, dir?.direccionCompleta);
            setMapaDataUrl(mapa);
          } catch {
            // Ignorar
          }
          resolve({ lat, lng, acc, dir, mapa });
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    });
  }, []);

  // Pre-calentar GPS silenciosamente al entrar en pantalla de captura
  useEffect(() => {
    if ((paso === "SOLO_FOTO" || paso === "CAPTURA_SALA" || paso === "TIENDA") && !gpsSolitadoRef.current) {
      gpsSolitadoRef.current = true;
      void capturarGpsRapido();
    }
  }, [paso, capturarGpsRapido]);

  const { porSala: pendientesPorSala, totalPendientes } = useMemo(
    () => agruparPendientesExequialesPorSala(tablero.entregas),
    [tablero.entregas]
  );

  // Abrir directo si viene ?pedido=... desde notificación Push
  useEffect(() => {
    if (typeof window === "undefined") return;
    const aplicarPedidoUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const cod = (params.get("pedido") || params.get("codigo") || "").trim().toUpperCase();
        if (!cod) return;

        const matchOt = tablero.entregas.find(
          (e) =>
            e.tipoOrigen === "ORDEN_TRABAJO_CONVENIO" &&
            resolverEstadoOperativoEntregaExequial(e) === "PENDIENTE" &&
            (e.codigoOt.toUpperCase() === cod || e.id.toUpperCase() === cod)
        );
        if (matchOt) {
          const salaEf = resolverSalaExequialEfectiva(matchOt.salaServicio);
          setSalaSeleccionada(salaEf);
          setOtSeleccionadaId(matchOt.id);
          aplicarServicioDesdeOt(matchOt.descripcionServicio);
          setPaso("CAPTURA_SALA");
          return;
        }

        const matchTienda = tablero.pedidosPendientesTienda.find(
          (p) =>
            p.codigoOrden.toUpperCase() === cod ||
            p.codigoOrden.toUpperCase().includes(cod) ||
            p.proformaId.toUpperCase() === cod
        );
        if (matchTienda) {
          setPedidoTiendaId(matchTienda.proformaId);
          setPaso("TIENDA");
        }
      } catch {
        // Ignorar
      }
    };
    aplicarPedidoUrl();
    window.addEventListener("eco:abrir-ruta-push", aplicarPedidoUrl);
    return () => window.removeEventListener("eco:abrir-ruta-push", aplicarPedidoUrl);
  }, [tablero.entregas, tablero.pedidosPendientesTienda]);

  const aplicarServicioDesdeOt = (desc?: string | null) => {
    const val = (desc || "").trim();
    if (!val || val.toLowerCase().includes("condolencia")) {
      setOpcionServicio("Set condolencias (3 arreglos)");
      setDescripcionLibre("");
    } else if (val.toLowerCase().includes("cubre cofre")) {
      setOpcionServicio("Cubre cofre (1 arreglo)");
      setDescripcionLibre("");
    } else {
      setOpcionServicio("OTROS");
      setDescripcionLibre(val);
    }
  };

  const descripcionFinal = useMemo(() => {
    if (opcionServicio === "OTROS") {
      return descripcionLibre.trim() || "Arreglo exequial personalizado";
    }
    return opcionServicio;
  }, [opcionServicio, descripcionLibre]);

  const pendientesSalaActual = useMemo(
    () => (salaSeleccionada ? pendientesPorSala[salaSeleccionada] ?? [] : []),
    [pendientesPorSala, salaSeleccionada]
  );

  const otSeleccionadaObj = useMemo(
    () => pendientesSalaActual.find((x) => x.id === otSeleccionadaId) ?? null,
    [pendientesSalaActual, otSeleccionadaId]
  );

  const entregasControlDiario = useMemo(() => {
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

  const seleccionarSalaWizard = (opSala: string) => {
    setErrorMsg(null);
    setAvisoWhatsapp(null);
    setConfirmacionDuplicado(null);
    setSalaSeleccionada(opSala);
    const pend = pendientesPorSala[opSala] ?? [];
    if (pend.length > 0) {
      setOtSeleccionadaId(pend[0]!.id);
      aplicarServicioDesdeOt(pend[0]!.descripcionServicio);
    } else {
      setOtSeleccionadaId("");
      setOpcionServicio("Set condolencias (3 arreglos)");
      setDescripcionLibre("");
    }
    setPaso("CAPTURA_SALA");
  };

  const construirTextoWhatsapp = (datos: {
    codigoOt?: string;
    sala?: string | null;
    servicio: string;
    fallecido?: string;
    lat?: number | null;
    lng?: number | null;
    direccion?: string;
  }) => {
    return [
      "🌸 *Confirmación de Entrega — Tinkay*",
      datos.codigoOt ? `📋 *Orden:* ${datos.codigoOt}` : null,
      datos.sala ? `🏛️ *Sala:* ${datos.sala}` : null,
      `💐 *Servicio:* ${datos.servicio}`,
      datos.fallecido && !esNombreFallecidoPendiente(datos.fallecido)
        ? `🕊️ *Destinatario:* ${datos.fallecido}`
        : null,
      datos.direccion ? `📍 *Ubicación:* ${datos.direccion}` : null,
      datos.lat != null && datos.lng != null
        ? `🗺️ *GPS:* https://maps.google.com/?q=${datos.lat},${datos.lng}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const enviarPorWhatsapp = async (
    imagenes: ItemImagenCompartirWhatsapp[],
    textoResumen: string
  ) => {
    setCompartiendoWhatsapp(true);
    setAvisoWhatsapp(null);
    try {
      const res = await compartirImagenesEvidenciaWhatsapp({ imagenes, textoResumen });
      if (res.ok && res.modo === "whatsapp_enlace") {
        setAvisoWhatsapp(
          "Las fotos (original y GPS) se descargaron y se abrió WhatsApp para adjuntarlas."
        );
      }
    } finally {
      setCompartiendoWhatsapp(false);
    }
  };

  // =========================================================================
  // MODO 1: SOLO FOTOGRAFÍA (CAPTURA ORIGINAL + GPS Y ENVÍA WHATSAPP)
  // =========================================================================
  const handleCapturaSoloFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;

    setProcesandoFoto(true);
    setErrorMsg(null);
    setAvisoWhatsapp(null);
    try {
      const coords =
        latitud != null && longitud != null
          ? { lat: latitud, lng: longitud, acc: precisionMetros ?? 15, dir: direccionGps }
          : await capturarGpsRapido();

      const origData = await leerYComprimirFotoBase(archivo, 1360, 0.86);
      const instante = new Date().toISOString();
      const gpsData = await estamparDataUrlConTarjetaGps(origData, {
        latitud: coords?.lat ?? latitud,
        longitud: coords?.lng ?? longitud,
        precisionMetros: coords?.acc ?? precisionMetros,
        fechaHoraIso: instante,
        tituloCiudad: coords?.dir?.tituloCiudad,
        direccionGps: coords?.dir?.direccionCompleta,
        servicioTexto: "Registro fotográfico",
      });

      setSoloFotoOriginal(origData);
      setSoloFotoGps(gpsData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo procesar la fotografía.");
    } finally {
      setProcesandoFoto(false);
    }
  };

  // =========================================================================
  // MODO 2: GUARDADO AUTOMÁTICO AL TOMAR FOTO EN SALA O PEDIDO TIENDA
  // =========================================================================
  const ejecutarGuardadoSala = async (params: {
    origDataUrl: string;
    gpsDataUrl: string;
    mapaUrlLocal: string | null;
    coords: { lat: number | null; lng: number | null; acc: number | null; dir?: string };
    confirmadoDuplicado: boolean;
  }) => {
    setProcesandoFoto(true);
    setConfirmacionDuplicado(null);
    setErrorMsg(null);

    const salaEf = resolverSalaExequialEfectiva(salaSeleccionada);
    const prefArchivo = salaEf.replace(/[^a-zA-Z0-9-_]/g, "_");
    const instante = new Date().toISOString();
    const uuidCli =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-0000-4000-8000-${Math.random().toString(16).slice(2, 14)}`;

    const fallecidoFinal =
      otSeleccionadaObj?.fallecidoDestinatario || `Por confirmar (${salaEf})`;
    const usuarioResp =
      tablero.usuarioActualNombre && tablero.usuarioActualNombre.trim() !== "Colaborador"
        ? tablero.usuarioActualNombre.trim()
        : RESPONSABLE_ENTREGA_POR_ASIGNAR;
    const notaDuplicado = params.confirmadoDuplicado
      ? `[Confirmado adicional en ${salaEf} (${obtenerFechaYmdEcuador()})]`
      : undefined;

    const paqueteOffline: ItemColaOfflineEntrega = {
      uuidCliente: uuidCli,
      negocio: negNorm,
      entregaIdProgramada: otSeleccionadaId || null,
      tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
      convenioId: convenioPrincipal?.id ?? null,
      proformaId: null,
      entregadorNombre: usuarioResp,
      salaServicio: salaEf,
      horaSolicitada: otSeleccionadaObj?.horaSolicitada ?? null,
      fallecidoDestinatario: fallecidoFinal,
      fechaServicio: otSeleccionadaObj?.fechaServicio || instante,
      capturadoEn: instante,
      descripcionServicio: descripcionFinal,
      ubicacionNombre: UBICACION_FIJA_EXEQUIALES,
      coordinadorNombre: otSeleccionadaObj?.coordinadorNombre || undefined,
      recursosUtilizados: "Flores, follaje, bases y oasis",
      latitud: params.coords.lat ?? COORDENADAS_FIJAS_EXEQUIALES.latitud,
      longitud: params.coords.lng ?? COORDENADAS_FIJAS_EXEQUIALES.longitud,
      precisionMetros: params.coords.acc ?? COORDENADAS_FIJAS_EXEQUIALES.precisionMetros,
      direccionGps: UBICACION_FIJA_EXEQUIALES,
      fotoDataUrl: params.gpsDataUrl,
      fotoOriginalDataUrl: params.origDataUrl,
      mapaDataUrl: params.mapaUrlLocal,
      observaciones: notaDuplicado,
      intentosSync: 0,
    };

    const imagenesLocales: ItemImagenCompartirWhatsapp[] = [
      {
        origen: params.origDataUrl,
        nombreArchivo: `${prefArchivo}-original.jpg`,
        etiqueta: "Foto Original",
      },
      {
        origen: params.gpsDataUrl,
        nombreArchivo: `${prefArchivo}-gps.jpg`,
        etiqueta: "Con Georreferencia",
      },
    ];

    const textoRes = construirTextoWhatsapp({
      codigoOt: otSeleccionadaObj?.codigoOt,
      sala: salaEf,
      servicio: descripcionFinal,
      fallecido: fallecidoFinal,
      lat: params.coords.lat,
      lng: params.coords.lng,
      direccion: params.coords.dir,
    });

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await guardarEntregaEnColaOffline(paqueteOffline);
      await refrescarColaOffline();
      setResultadoListo({
        codigoOt: otSeleccionadaObj?.codigoOt || salaEf,
        sala: salaEf,
        offline: true,
        soloFoto: false,
        imagenes: imagenesLocales,
        textoResumen: textoRes,
      });
      setPaso("LISTO");
      setProcesandoFoto(false);
      return;
    }

    try {
      const gpsUrl = await subirDataUrlEvidencia(params.gpsDataUrl);
      const origUrl = await subirDataUrlEvidencia(params.origDataUrl);
      const mapaUrl = params.mapaUrlLocal
        ? await subirDataUrlEvidencia(params.mapaUrlLocal).catch(() => null)
        : null;

      const imgsSubidas = normalizarImagenesEvidenciaEntrega({
        fotoUrl: gpsUrl,
        fotoOriginalUrl: origUrl,
      });

      const res = await registrarOSincronizarEntregaAction({
        negocio: negNorm,
        uuidCliente: uuidCli,
        entregaId: otSeleccionadaId || null,
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
        convenioId: convenioPrincipal?.id ?? null,
        entregadorNombre: usuarioResp,
        salaServicio: salaEf,
        horaSolicitada: otSeleccionadaObj?.horaSolicitada ?? undefined,
        fallecidoDestinatario: fallecidoFinal,
        fechaServicio: instante,
        capturadoEn: instante,
        descripcionServicio: descripcionFinal,
        ubicacionNombre: UBICACION_FIJA_EXEQUIALES,
        coordinadorNombre: otSeleccionadaObj?.coordinadorNombre || undefined,
        latitud: params.coords.lat ?? COORDENADAS_FIJAS_EXEQUIALES.latitud,
        longitud: params.coords.lng ?? COORDENADAS_FIJAS_EXEQUIALES.longitud,
        precisionMetros: params.coords.acc ?? COORDENADAS_FIJAS_EXEQUIALES.precisionMetros,
        direccionGps: UBICACION_FIJA_EXEQUIALES,
        fotoUrl: gpsUrl,
        fotoOriginalUrl: origUrl,
        imagenesEvidencia: imgsSubidas,
        mapaUrl,
        observaciones: notaDuplicado,
      });

      if (!res.ok) throw new Error(res.error);

      setResultadoListo({
        codigoOt: res.codigoOt,
        sala: salaEf,
        offline: false,
        soloFoto: false,
        imagenes: [
          ...(origUrl
            ? [
                {
                  origen: params.origDataUrl,
                  urlPublica: origUrl,
                  nombreArchivo: `${res.codigoOt}-original.jpg`,
                  etiqueta: "Foto Original",
                },
              ]
            : []),
          ...(gpsUrl
            ? [
                {
                  origen: params.gpsDataUrl,
                  urlPublica: gpsUrl,
                  nombreArchivo: `${res.codigoOt}-georreferencia.jpg`,
                  etiqueta: "Con Georreferencia",
                },
              ]
            : []),
        ],
        textoResumen: construirTextoWhatsapp({
          codigoOt: res.codigoOt,
          sala: salaEf,
          servicio: descripcionFinal,
          fallecido: fallecidoFinal,
          lat: params.coords.lat,
          lng: params.coords.lng,
          direccion: params.coords.dir,
        }),
      });
      setPaso("LISTO");
      void recargarTablero();
    } catch {
      await guardarEntregaEnColaOffline(paqueteOffline);
      await refrescarColaOffline();
      setResultadoListo({
        codigoOt: otSeleccionadaObj?.codigoOt || salaEf,
        sala: salaEf,
        offline: true,
        soloFoto: false,
        imagenes: imagenesLocales,
        textoResumen: textoRes,
      });
      setPaso("LISTO");
    } finally {
      setProcesandoFoto(false);
    }
  };

  const handleCapturaFotoSala = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;

    setProcesandoFoto(true);
    setErrorMsg(null);
    setAvisoWhatsapp(null);

    try {
      const gpsRes =
        latitud != null && longitud != null
          ? {
              lat: latitud,
              lng: longitud,
              acc: precisionMetros ?? 15,
              dir: direccionGps,
              mapa: mapaDataUrl,
            }
          : await capturarGpsRapido();

      const origData = await leerYComprimirFotoBase(archivo, 1360, 0.86);
      const instante = new Date().toISOString();
      const salaEf = resolverSalaExequialEfectiva(salaSeleccionada);

      const gpsData = await estamparDataUrlConTarjetaGps(origData, {
        latitud: gpsRes?.lat ?? latitud ?? COORDENADAS_FIJAS_EXEQUIALES.latitud,
        longitud: gpsRes?.lng ?? longitud ?? COORDENADAS_FIJAS_EXEQUIALES.longitud,
        precisionMetros: gpsRes?.acc ?? precisionMetros ?? COORDENADAS_FIJAS_EXEQUIALES.precisionMetros,
        fechaHoraIso: instante,
        tituloCiudad: COORDENADAS_FIJAS_EXEQUIALES.tituloCiudad,
        direccionGps: UBICACION_FIJA_EXEQUIALES,
        salaTexto: salaEf,
        servicioTexto: descripcionFinal,
        entregadorNombre:
          tablero.usuarioActualNombre && tablero.usuarioActualNombre !== "Colaborador"
            ? tablero.usuarioActualNombre
            : undefined,
      });

      const control = evaluarControlDiarioSetCondolencias({
        entregasExistentes: entregasControlDiario,
        salaServicio: salaEf,
        descripcionServicio: descripcionFinal,
        fechaServicioYmd: obtenerFechaYmdEcuador(),
        entregaIdActual: otSeleccionadaId || null,
      });

      if (control.requiereConfirmacion) {
        setConfirmacionDuplicado({
          control,
          origDataUrl: origData,
          gpsDataUrl: gpsData,
          mapaUrlLocal: gpsRes?.mapa || mapaDataUrl || null,
          coords: {
            lat: gpsRes?.lat ?? latitud,
            lng: gpsRes?.lng ?? longitud,
            acc: gpsRes?.acc ?? precisionMetros,
            dir: gpsRes?.dir?.direccionCompleta,
          },
        });
        setProcesandoFoto(false);
        return;
      }

      await ejecutarGuardadoSala({
        origDataUrl: origData,
        gpsDataUrl: gpsData,
        mapaUrlLocal: gpsRes?.mapa || mapaDataUrl || null,
        coords: {
          lat: gpsRes?.lat ?? latitud,
          lng: gpsRes?.lng ?? longitud,
          acc: gpsRes?.acc ?? precisionMetros,
          dir: gpsRes?.dir?.direccionCompleta,
        },
        confirmadoDuplicado: false,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo guardar la entrega.");
      setProcesandoFoto(false);
    }
  };

  // =========================================================================
  // MODO 3 (SECUNDARIO): ENTREGA DE PEDIDO DE TIENDA DESDE EL MISMO WIZARD
  // =========================================================================
  const pedidoTiendaObj = useMemo(
    () => tablero.pedidosPendientesTienda.find((p) => p.proformaId === pedidoTiendaId) ?? null,
    [tablero.pedidosPendientesTienda, pedidoTiendaId]
  );

  const handleCapturaFotoTienda = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo || !pedidoTiendaObj) return;

    setProcesandoFoto(true);
    setErrorMsg(null);
    try {
      const gpsRes =
        latitud != null && longitud != null
          ? {
              lat: latitud,
              lng: longitud,
              acc: precisionMetros ?? 15,
              dir: direccionGps,
              mapa: mapaDataUrl,
            }
          : await capturarGpsRapido();

      const origData = await leerYComprimirFotoBase(archivo, 1360, 0.86);
      const instante = new Date().toISOString();
      const gpsData = await estamparDataUrlConTarjetaGps(origData, {
        latitud: gpsRes?.lat ?? latitud,
        longitud: gpsRes?.lng ?? longitud,
        precisionMetros: gpsRes?.acc ?? precisionMetros,
        fechaHoraIso: instante,
        tituloCiudad: gpsRes?.dir?.tituloCiudad,
        direccionGps: gpsRes?.dir?.direccionCompleta,
        servicioTexto: pedidoTiendaObj.resumenItems,
        ubicacionTexto: pedidoTiendaObj.direccionEntrega,
      });

      const uuidCli =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-0000-4000-8000-${Math.random().toString(16).slice(2, 14)}`;

      const imgsLocales: ItemImagenCompartirWhatsapp[] = [
        {
          origen: origData,
          nombreArchivo: `${pedidoTiendaObj.codigoOrden}-original.jpg`,
          etiqueta: "Foto Original",
        },
        {
          origen: gpsData,
          nombreArchivo: `${pedidoTiendaObj.codigoOrden}-gps.jpg`,
          etiqueta: "Con Georreferencia",
        },
      ];

      const paqueteOffline: ItemColaOfflineEntrega = {
        uuidCliente: uuidCli,
        negocio: negNorm,
        entregaIdProgramada: null,
        tipoOrigen: "PEDIDO_TIENDA",
        convenioId: null,
        proformaId: pedidoTiendaObj.proformaId,
        entregadorNombre: tablero.usuarioActualNombre || "Delivery",
        salaServicio: null,
        fallecidoDestinatario: `${pedidoTiendaObj.destinatarioNombre} (${pedidoTiendaObj.codigoOrden})`,
        fechaServicio: instante,
        capturadoEn: instante,
        descripcionServicio: pedidoTiendaObj.resumenItems || "Pedido floral",
        ubicacionNombre: pedidoTiendaObj.direccionEntrega,
        latitud: gpsRes?.lat ?? latitud,
        longitud: gpsRes?.lng ?? longitud,
        precisionMetros: gpsRes?.acc ?? precisionMetros,
        direccionGps: gpsRes?.dir?.direccionCompleta,
        fotoDataUrl: gpsData,
        fotoOriginalDataUrl: origData,
        mapaDataUrl: gpsRes?.mapa || null,
        intentosSync: 0,
      };

      const textoRes = construirTextoWhatsapp({
        codigoOt: pedidoTiendaObj.codigoOrden,
        servicio: pedidoTiendaObj.resumenItems,
        fallecido: pedidoTiendaObj.destinatarioNombre,
        lat: gpsRes?.lat ?? latitud,
        lng: gpsRes?.lng ?? longitud,
        direccion: gpsRes?.dir?.direccionCompleta || pedidoTiendaObj.direccionEntrega,
      });

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await guardarEntregaEnColaOffline(paqueteOffline);
        await refrescarColaOffline();
        setResultadoListo({
          codigoOt: pedidoTiendaObj.codigoOrden,
          sala: null,
          offline: true,
          soloFoto: false,
          imagenes: imgsLocales,
          textoResumen: textoRes,
        });
        setPaso("LISTO");
        setProcesandoFoto(false);
        return;
      }

      const gpsUrl = await subirDataUrlEvidencia(gpsData);
      const origUrl = await subirDataUrlEvidencia(origData);
      const mapaUrl = gpsRes?.mapa
        ? await subirDataUrlEvidencia(gpsRes.mapa).catch(() => null)
        : null;

      const res = await registrarOSincronizarEntregaAction({
        negocio: negNorm,
        uuidCliente: uuidCli,
        tipoOrigen: "PEDIDO_TIENDA",
        proformaId: pedidoTiendaObj.proformaId,
        entregadorNombre: tablero.usuarioActualNombre || "Delivery",
        fallecidoDestinatario: `${pedidoTiendaObj.destinatarioNombre} (${pedidoTiendaObj.codigoOrden})`,
        fechaServicio: instante,
        capturadoEn: instante,
        descripcionServicio: pedidoTiendaObj.resumenItems || "Pedido floral",
        ubicacionNombre: pedidoTiendaObj.direccionEntrega,
        latitud: gpsRes?.lat ?? latitud,
        longitud: gpsRes?.lng ?? longitud,
        precisionMetros: gpsRes?.acc ?? precisionMetros,
        direccionGps: gpsRes?.dir?.direccionCompleta,
        fotoUrl: gpsUrl,
        fotoOriginalUrl: origUrl,
        imagenesEvidencia: normalizarImagenesEvidenciaEntrega({
          fotoUrl: gpsUrl,
          fotoOriginalUrl: origUrl,
        }),
        mapaUrl,
      });

      if (!res.ok) throw new Error(res.error);

      setResultadoListo({
        codigoOt: pedidoTiendaObj.codigoOrden,
        sala: null,
        offline: false,
        soloFoto: false,
        imagenes: imgsLocales,
        textoResumen: textoRes,
      });
      setPaso("LISTO");
      void recargarTablero();
    } catch {
      setErrorMsg("No se pudo registrar la foto. Reintenta.");
    } finally {
      setProcesandoFoto(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: "520px",
        width: "100%",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        paddingBottom: "24px",
      }}
    >
      {/* Indicador mínimo SOLO si está offline o hay entregas esperando subir */}
      {(!enLinea || colaOffline.length > 0) && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
            padding: "9px 12px",
            borderRadius: "12px",
            background: "#FAF6EE",
            border: "1px solid #E5D7BC",
            color: "#745622",
            fontSize: "0.79rem",
            fontWeight: 700,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <CloudOff size={15} />
            {enLinea
              ? `${colaOffline.length} pendiente(s) de subir`
              : `Sin señal (${colaOffline.length} en memoria)`}
          </span>
          {enLinea && colaOffline.length > 0 && (
            <button
              type="button"
              disabled={sincronizandoOffline}
              onClick={() => void sincronizarPendientesOffline()}
              title="Subir entregas almacenadas"
              aria-label="Subir ahora"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "5px 10px",
                borderRadius: "8px",
                border: "none",
                background: "#8F6A2E",
                color: "#FFFFFF",
                fontSize: "0.75rem",
                fontWeight: 700,
                cursor: sincronizandoOffline ? "wait" : "pointer",
              }}
            >
              {sincronizandoOffline ? <Loader2 size={13} /> : <Upload size={13} />}
              <span>Subir</span>
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: "11px 14px",
            borderRadius: "12px",
            background: "#FAF2F2",
            border: "1px solid #E5CACA",
            color: "#8A2E2E",
            fontSize: "0.84rem",
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {avisoWhatsapp && (
        <div
          style={{
            padding: "10px 13px",
            borderRadius: "12px",
            background: "#EEF5F0",
            border: "1px solid #CEDDD3",
            color: "#2F4737",
            fontSize: "0.81rem",
            fontWeight: 600,
          }}
        >
          {avisoWhatsapp}
        </div>
      )}

      {/* =====================================================================
          PASO 1: INICIO (SOLO 2 OPCIONES CLARAS: SALAS | SOLO FOTO)
      ===================================================================== */}
      {paso === "INICIO" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setPaso("SALAS");
            }}
            title="Reportar entrega eligiendo sala"
            aria-label="Salas"
            style={{
              width: "100%",
              padding: "22px 20px",
              borderRadius: "16px",
              border: "2px solid #2F4737",
              background: "#FFFFFF",
              color: "#1F1C19",
              textAlign: "left",
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              boxShadow: "0 4px 14px rgba(47, 71, 55, 0.08)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "1.12rem", fontWeight: 800, color: "#1F1C19" }}>
                🏛️ Salas
              </span>
              <span style={{ fontSize: "0.82rem", color: "#57524C" }}>
                Elegir sala, confirmar orden o reportar con foto
              </span>
            </div>
            {totalPendientes > 0 && (
              <span
                style={{
                  padding: "5px 11px",
                  borderRadius: "999px",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  flexShrink: 0,
                }}
              >
                {totalPendientes} {totalPendientes === 1 ? "orden" : "órdenes"}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setAvisoWhatsapp(null);
              setSoloFotoOriginal("");
              setSoloFotoGps("");
              setPaso("SOLO_FOTO");
            }}
            title="Tomar foto con georreferencia y enviar por WhatsApp"
            aria-label="Solo Foto"
            style={{
              width: "100%",
              padding: "22px 20px",
              borderRadius: "16px",
              border: "1.5px solid #D5CFC4",
              background: "#FAF6EE",
              color: "#1F1C19",
              textAlign: "left",
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "1.12rem", fontWeight: 800, color: "#745622" }}>
                📷 Solo Foto
              </span>
              <span style={{ fontSize: "0.82rem", color: "#8F6A2E" }}>
                Foto original + GPS lista para WhatsApp, sin orden
              </span>
            </div>
          </button>

          {tablero.pedidosPendientesTienda.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setPedidoTiendaId(tablero.pedidosPendientesTienda[0]?.proformaId || "");
                setPaso("TIENDA");
              }}
              title="Confirmar entrega de pedidos de tienda"
              aria-label="Pedidos Tienda"
              style={{
                marginTop: "4px",
                width: "100%",
                padding: "13px 16px",
                borderRadius: "12px",
                border: "1px solid #E6E2DA",
                background: "#FFFFFF",
                color: "#57524C",
                fontSize: "0.84rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                <ShoppingBag size={16} />
                Pedidos Tienda
              </span>
              <span>{tablero.pedidosPendientesTienda.length}</span>
            </button>
          )}
        </div>
      )}

      {/* =====================================================================
          PASO 2A: SOLO FOTO (TOMAR FOTO -> ENVIAR WHATSAPP)
      ===================================================================== */}
      {paso === "SOLO_FOTO" && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setPaso("INICIO")}
              title="Volver al inicio"
              aria-label="Volver"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 11px",
                borderRadius: "9px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={15} />
              <span>Volver</span>
            </button>
            <strong style={{ fontSize: "1rem", color: "#1F1C19" }}>Solo Foto</strong>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <label
              title="Abrir cámara del teléfono"
              aria-label="Tomar Foto"
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                padding: "16px 14px",
                borderRadius: "13px",
                background: "#1F1C19",
                color: "#FFFFFF",
                fontSize: "0.98rem",
                fontWeight: 800,
                cursor: procesandoFoto ? "wait" : "pointer",
              }}
            >
              {procesandoFoto ? <Loader2 size={19} /> : <Camera size={19} />}
              <span>{procesandoFoto ? "Procesando..." : "Tomar Foto"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={procesandoFoto}
                onChange={(ev) => void handleCapturaSoloFoto(ev)}
                style={{ display: "none" }}
              />
            </label>

            <label
              title="Elegir fotografía desde la galería"
              aria-label="Galería"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "16px 14px",
                borderRadius: "13px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.86rem",
                fontWeight: 700,
                cursor: procesandoFoto ? "wait" : "pointer",
              }}
            >
              <Upload size={16} />
              <span>Galería</span>
              <input
                type="file"
                accept="image/*"
                disabled={procesandoFoto}
                onChange={(ev) => void handleCapturaSoloFoto(ev)}
                style={{ display: "none" }}
              />
            </label>
          </div>

          {soloFotoGps && (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                {soloFotoOriginal && (
                  <div
                    style={{
                      background: "#1F1C19",
                      borderRadius: "10px",
                      padding: "4px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <span style={{ fontSize: "0.68rem", color: "#E6E2DA", fontWeight: 700 }}>
                      Original
                    </span>
                    <img
                      src={soloFotoOriginal}
                      alt="Foto original"
                      style={{ width: "100%", height: "160px", objectFit: "cover", borderRadius: "7px" }}
                    />
                  </div>
                )}
                <div
                  style={{
                    background: "#1F1C19",
                    borderRadius: "10px",
                    padding: "4px",
                    border: "2px solid #2F4737",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <span style={{ fontSize: "0.68rem", color: "#CEDDD3", fontWeight: 700 }}>
                    Con GPS
                  </span>
                  <img
                    src={soloFotoGps}
                    alt="Foto con GPS"
                    style={{ width: "100%", height: "160px", objectFit: "cover", borderRadius: "7px" }}
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={compartiendoWhatsapp}
                onClick={() =>
                  void enviarPorWhatsapp(
                    [
                      ...(soloFotoOriginal
                        ? [
                            {
                              origen: soloFotoOriginal,
                              nombreArchivo: "tinkay-original.jpg",
                              etiqueta: "Foto Original",
                            },
                          ]
                        : []),
                      {
                        origen: soloFotoGps,
                        nombreArchivo: "tinkay-gps.jpg",
                        etiqueta: "Con Georreferencia",
                      },
                    ],
                    construirTextoWhatsapp({
                      servicio: "Registro fotográfico",
                      lat: latitud,
                      lng: longitud,
                      direccion: direccionGps?.direccionCompleta,
                    })
                  )
                }
                title="Enviar foto original y georreferenciada por WhatsApp"
                aria-label="Enviar WhatsApp"
                style={{
                  width: "100%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "16px 18px",
                  borderRadius: "13px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.98rem",
                  fontWeight: 800,
                  cursor: compartiendoWhatsapp ? "wait" : "pointer",
                }}
              >
                {compartiendoWhatsapp ? <Loader2 size={18} /> : <MessageCircle size={18} />}
                <span>Enviar WhatsApp</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          PASO 2B: ELEGIR SALA (CUADRÍCULA 2x2 + CAPILLA/OFICINA ABAJO CON INDICADOR DE ORDEN)
      ===================================================================== */}
      {paso === "SALAS" && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setPaso("INICIO")}
              title="Volver al inicio"
              aria-label="Volver"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 11px",
                borderRadius: "9px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={15} />
              <span>Volver</span>
            </button>
            <strong style={{ fontSize: "1rem", color: "#1F1C19" }}>Elegir Sala</strong>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "10px",
            }}
          >
            {OPCIONES_SALA_EXEQUIALES.map((opSala) => {
              const esCapilla = esSalaOficinaSinRestriccion(opSala);
              const pendSala = pendientesPorSala[opSala] ?? [];
              const tieneOrden = pendSala.length > 0;
              const evalHoy = evaluarControlDiarioSetCondolencias({
                entregasExistentes: entregasControlDiario,
                salaServicio: opSala,
                descripcionServicio: "Set condolencias (3 arreglos)",
                fechaServicioYmd: obtenerFechaYmdEcuador(),
              });
              const cantHoy = evalHoy.existentesMismoDia.length;

              return (
                <button
                  key={opSala}
                  type="button"
                  onClick={() => seleccionarSalaWizard(opSala)}
                  title={`Reportar entrega en ${opSala}`}
                  aria-label={opSala}
                  style={{
                    gridColumn: esCapilla ? "1 / -1" : undefined,
                    padding: "18px 14px",
                    borderRadius: "14px",
                    border: tieneOrden ? "2px solid #2F4737" : "1.5px solid #D5CFC4",
                    background: tieneOrden ? "#EEF5F0" : "#FFFFFF",
                    color: "#1F1C19",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    minHeight: esCapilla ? "78px" : "92px",
                  }}
                >
                  <strong style={{ fontSize: "1.02rem", color: "#1F1C19" }}>
                    {ETIQUETAS_SALA_WIZARD[opSala] || opSala}
                  </strong>

                  {tieneOrden ? (
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: "999px",
                        background: "#2F4737",
                        color: "#FFFFFF",
                        fontSize: "0.73rem",
                        fontWeight: 800,
                      }}
                    >
                      {pendSala.length === 1
                        ? `Orden ${pendSala[0]!.codigoOt}`
                        : `${pendSala.length} Órdenes`}
                    </span>
                  ) : !esCapilla && cantHoy > 0 ? (
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background: "#FEF3C7",
                        color: "#92400E",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                      }}
                    >
                      {cantHoy} entregada hoy
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          PASO 3: CAPTURA EN SALA (ALERTA ORDEN / SIN ORDEN + SERVICIO + TOMAR FOTO)
      ===================================================================== */}
      {paso === "CAPTURA_SALA" && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setPaso("SALAS")}
              title="Cambiar de sala"
              aria-label="Salas"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 11px",
                borderRadius: "9px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={15} />
              <span>Salas</span>
            </button>
            <strong style={{ fontSize: "1rem", color: "#2F4737" }}>
              {ETIQUETAS_SALA_WIZARD[salaSeleccionada] || salaSeleccionada}
            </strong>
          </div>

          {/* Alerta si hay órdenes pendientes en esta sala */}
          {pendientesSalaActual.length > 0 && (
            <div
              style={{
                padding: "12px 13px",
                borderRadius: "12px",
                background: "#FEF3C7",
                border: "1px solid #F59E0B",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#92400E", fontSize: "0.8rem", fontWeight: 800 }}>
                <AlertTriangle size={15} />
                <span>
                  {pendientesSalaActual.length === 1
                    ? "Orden generada pendiente en esta sala"
                    : `${pendientesSalaActual.length} órdenes pendientes en esta sala`}
                </span>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {pendientesSalaActual.map((ot) => {
                  const activa = otSeleccionadaId === ot.id;
                  return (
                    <button
                      key={ot.id}
                      type="button"
                      onClick={() => {
                        setOtSeleccionadaId(ot.id);
                        aplicarServicioDesdeOt(ot.descripcionServicio);
                      }}
                      title={`Reportar sobre ${ot.codigoOt}`}
                      aria-label={ot.codigoOt}
                      style={{
                        padding: "7px 11px",
                        borderRadius: "9px",
                        border: activa ? "2px solid #2F4737" : "1px solid #D97706",
                        background: activa ? "#2F4737" : "#FFFFFF",
                        color: activa ? "#FFFFFF" : "#1F1C19",
                        fontSize: "0.79rem",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {ot.codigoOt}
                      {ot.horaSolicitada ? ` · ⏰ ${ot.horaSolicitada}` : ""}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setOtSeleccionadaId("")}
                  title="Reportar nueva entrega sin usar orden generada"
                  aria-label="Sin orden"
                  style={{
                    padding: "7px 11px",
                    borderRadius: "9px",
                    border: otSeleccionadaId === "" ? "2px solid #1F1C19" : "1px solid #D5CFC4",
                    background: otSeleccionadaId === "" ? "#1F1C19" : "#FFFFFF",
                    color: otSeleccionadaId === "" ? "#FFFFFF" : "#57524C",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Sin orden
                </button>
              </div>
            </div>
          )}

          {/* Selección rápida de servicio según boceto */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setOpcionServicio("Set condolencias (3 arreglos)")}
              title="Seleccionar Set condolencias (3 arreglos)"
              aria-label="Set condolencias"
              style={{
                width: "100%",
                padding: "13px 14px",
                borderRadius: "12px",
                border:
                  opcionServicio === "Set condolencias (3 arreglos)"
                    ? "2px solid #1F1C19"
                    : "1px solid #D5CFC4",
                background:
                  opcionServicio === "Set condolencias (3 arreglos)" ? "#1F1C19" : "#FFFFFF",
                color:
                  opcionServicio === "Set condolencias (3 arreglos)" ? "#FFFFFF" : "#1F1C19",
                fontSize: "0.9rem",
                fontWeight: 800,
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              Set condolencias (3 arreglos)
            </button>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setOpcionServicio("Cubre cofre (1 arreglo)")}
                title="Seleccionar Cubre cofre"
                aria-label="Cubre cofre"
                style={{
                  padding: "12px 10px",
                  borderRadius: "12px",
                  border:
                    opcionServicio === "Cubre cofre (1 arreglo)"
                      ? "2px solid #1F1C19"
                      : "1px solid #D5CFC4",
                  background:
                    opcionServicio === "Cubre cofre (1 arreglo)" ? "#1F1C19" : "#FFFFFF",
                  color:
                    opcionServicio === "Cubre cofre (1 arreglo)" ? "#FFFFFF" : "#1F1C19",
                  fontSize: "0.86rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cubre cofre
              </button>

              <button
                type="button"
                onClick={() => setOpcionServicio("OTROS")}
                title="Escribir otro tipo de arreglo"
                aria-label="Otros"
                style={{
                  padding: "12px 10px",
                  borderRadius: "12px",
                  border: opcionServicio === "OTROS" ? "2px solid #1F1C19" : "1px solid #D5CFC4",
                  background: opcionServicio === "OTROS" ? "#1F1C19" : "#FFFFFF",
                  color: opcionServicio === "OTROS" ? "#FFFFFF" : "#1F1C19",
                  fontSize: "0.86rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Otros
              </button>
            </div>

            {opcionServicio === "OTROS" && (
              <input
                type="text"
                value={descripcionLibre}
                onChange={(ev) => setDescripcionLibre(ev.target.value)}
                placeholder="Detalle del arreglo (ej. Corona + pedestal)"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid #847D74",
                  fontSize: "0.9rem",
                  background: "#F8F7F4",
                }}
              />
            )}
          </div>

          {/* Botón grande Tomar Foto (guarda automáticamente) */}
          <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
            <label
              title="Tomar foto y reportar entrega automáticamente"
              aria-label="Tomar Foto"
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "9px",
                padding: "18px 16px",
                borderRadius: "14px",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "1.02rem",
                fontWeight: 800,
                cursor: procesandoFoto ? "wait" : "pointer",
              }}
            >
              {procesandoFoto ? <Loader2 size={20} /> : <Camera size={20} />}
              <span>{procesandoFoto ? "Guardando..." : "Tomar Foto"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={procesandoFoto}
                onChange={(ev) => void handleCapturaFotoSala(ev)}
                style={{ display: "none" }}
              />
            </label>

            <label
              title="Adjuntar fotografía desde galería"
              aria-label="Galería"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "18px 14px",
                borderRadius: "14px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.86rem",
                fontWeight: 700,
                cursor: procesandoFoto ? "wait" : "pointer",
              }}
            >
              <Upload size={16} />
              <span>Galería</span>
              <input
                type="file"
                accept="image/*"
                disabled={procesandoFoto}
                onChange={(ev) => void handleCapturaFotoSala(ev)}
                style={{ display: "none" }}
              />
            </label>
          </div>

          {/* Indicador compacto de orden activa debajo (como Orden #10 en el boceto) */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.8rem",
              color: "#57524C",
              paddingTop: "4px",
              borderTop: "1px solid #F4F2EE",
            }}
          >
            <strong>
              {otSeleccionadaObj
                ? `Orden ${otSeleccionadaObj.codigoOt}`
                : `Nueva entrega · ${ETIQUETAS_SALA_WIZARD[salaSeleccionada] || salaSeleccionada}`}
            </strong>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "0.74rem" }}>
              <MapPin size={13} color={latitud != null ? "#2F4737" : "#8F6A2E"} />
              {latitud != null ? "GPS listo" : "GPS al tomar foto"}
            </span>
          </div>
        </div>
      )}

      {/* =====================================================================
          PASO 4: LISTO (ENTREGA REPORTADA + ENVIAR POR WHATSAPP)
      ===================================================================== */}
      {paso === "LISTO" && resultadoListo && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1.5px solid #CEDDD3",
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#2F4737" }}>
            <CheckCircle2 size={24} style={{ flexShrink: 0 }} />
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <strong style={{ fontSize: "1.02rem", color: "#1F1C19" }}>
                {resultadoListo.offline
                  ? `Guardada sin señal (${resultadoListo.codigoOt})`
                  : `Orden ${resultadoListo.codigoOt} Entregada`}
              </strong>
              <span style={{ fontSize: "0.8rem", color: "#57524C" }}>
                {resultadoListo.sala ? `${resultadoListo.sala} · ` : ""}
                {resultadoListo.offline
                  ? "Se subirá sola al volver el internet."
                  : "Original y GPS guardadas en estado Entregado."}
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            {resultadoListo.imagenes.map((img, i) => (
              <div
                key={`${img.etiqueta}-${i}`}
                style={{
                  background: "#1F1C19",
                  borderRadius: "10px",
                  padding: "4px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span style={{ fontSize: "0.68rem", color: "#E6E2DA", fontWeight: 700 }}>
                  {img.etiqueta}
                </span>
                <img
                  src={img.origen}
                  alt={img.etiqueta}
                  style={{ width: "100%", height: "145px", objectFit: "cover", borderRadius: "7px" }}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={compartiendoWhatsapp}
            onClick={() =>
              void enviarPorWhatsapp(resultadoListo.imagenes, resultadoListo.textoResumen)
            }
            title="Enviar fotografía original y georreferenciada por WhatsApp"
            aria-label="Enviar WhatsApp"
            style={{
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "16px 18px",
              borderRadius: "13px",
              border: "none",
              background: "#2F4737",
              color: "#FFFFFF",
              fontSize: "0.98rem",
              fontWeight: 800,
              cursor: compartiendoWhatsapp ? "wait" : "pointer",
            }}
          >
            {compartiendoWhatsapp ? <Loader2 size={18} /> : <MessageCircle size={18} />}
            <span>Enviar WhatsApp</span>
          </button>

          <div style={{ display: "flex", gap: "8px" }}>
            {resultadoListo.imagenes[1] && (
              <button
                type="button"
                onClick={() =>
                  void descargarImagenDesdeOrigen(
                    resultadoListo.imagenes[1]!.origen,
                    resultadoListo.imagenes[1]!.nombreArchivo || "entrega-gps.jpg"
                  )
                }
                title="Descargar foto con georreferencia"
                aria-label="Descargar GPS"
                style={{
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "11px 12px",
                  borderRadius: "10px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#1F1C19",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Download size={14} />
                <span>Descargar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPaso("SALAS")}
              title="Reportar otra sala"
              aria-label="Otra Sala"
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "11px 12px",
                borderRadius: "10px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <RefreshCw size={14} />
              <span>Otra Sala</span>
            </button>

            <button
              type="button"
              onClick={() => setPaso("INICIO")}
              title="Volver al inicio"
              aria-label="Inicio"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
                padding: "11px 14px",
                borderRadius: "10px",
                border: "1px solid #D5CFC4",
                background: "#FFFFFF",
                color: "#57524C",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Home size={14} />
              <span>Inicio</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          FLUJO SECUNDARIO DISCRETO: PEDIDOS TIENDA
      ===================================================================== */}
      {paso === "TIENDA" && (
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setPaso("INICIO")}
              title="Volver al inicio"
              aria-label="Volver"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 11px",
                borderRadius: "9px",
                border: "1px solid #D5CFC4",
                background: "#F8F7F4",
                color: "#1F1C19",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <ArrowLeft size={15} />
              <span>Volver</span>
            </button>
            <strong style={{ fontSize: "1rem", color: "#2F4737" }}>Pedidos Tienda</strong>
          </div>

          <SelectConBuscador
            value={pedidoTiendaId}
            onChange={(ev) => setPedidoTiendaId(ev.target.value)}
            aria-label="Seleccionar pedido"
            style={{
              width: "100%",
              padding: "11px 12px",
              borderRadius: "10px",
              border: "1px solid #D5CFC4",
              fontSize: "0.88rem",
            }}
          >
            <option value="">-- Selecciona un pedido --</option>
            {tablero.pedidosPendientesTienda.map((p) => (
              <option key={p.proformaId} value={p.proformaId}>
                {p.codigoOrden} · {p.destinatarioNombre} — {p.resumenItems}
              </option>
            ))}
          </SelectConBuscador>

          {pedidoTiendaObj && (
            <label
              title="Tomar foto de confirmación de entrega"
              aria-label="Tomar Foto"
              style={{
                width: "100%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                padding: "16px",
                borderRadius: "13px",
                background: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.98rem",
                fontWeight: 800,
                cursor: procesandoFoto ? "wait" : "pointer",
              }}
            >
              {procesandoFoto ? <Loader2 size={19} /> : <Camera size={19} />}
              <span>{procesandoFoto ? "Guardando..." : "Tomar Foto"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={procesandoFoto}
                onChange={(ev) => void handleCapturaFotoTienda(ev)}
                style={{ display: "none" }}
              />
            </label>
          )}
        </div>
      )}

      {/* =====================================================================
          MODAL CONFIRMACIÓN POR SEGUNDO SET CONDOLENCIAS EN SALA 1–4
      ===================================================================== */}
      {confirmacionDuplicado && (
        <div
          onClick={() => setConfirmacionDuplicado(null)}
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
            <strong style={{ fontSize: "0.96rem", color: "#92400E" }}>
              ⚠️ Ya existe entrega hoy en {resolverSalaExequialEfectiva(salaSeleccionada)}
            </strong>
            <span style={{ fontSize: "0.84rem", color: "#57524C", lineHeight: 1.45 }}>
              Ya se registró {confirmacionDuplicado.control.existentesMismoDia.length} Set condolencias
              hoy en esta sala. ¿Confirmas reportar uno adicional?
            </span>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setConfirmacionDuplicado(null)}
                title="Cancelar reporte adicional"
                aria-label="Cancelar"
                style={{
                  padding: "9px 14px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  fontSize: "0.83rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() =>
                  void ejecutarGuardadoSala({
                    origDataUrl: confirmacionDuplicado.origDataUrl,
                    gpsDataUrl: confirmacionDuplicado.gpsDataUrl,
                    mapaUrlLocal: confirmacionDuplicado.mapaUrlLocal,
                    coords: confirmacionDuplicado.coords,
                    confirmadoDuplicado: true,
                  })
                }
                title="Confirmar entrega adicional en esta sala"
                aria-label="Confirmar"
                style={{
                  padding: "9px 16px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#8F6A2E",
                  color: "#FFFFFF",
                  fontSize: "0.83rem",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Sí, reportar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
