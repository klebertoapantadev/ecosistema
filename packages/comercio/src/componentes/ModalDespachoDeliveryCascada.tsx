"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Hash,
  Loader2,
  MessageCircle,
  Play,
  Plus,
  RotateCcw,
  Send,
  SkipForward,
  X,
  XCircle,
} from "lucide-react";
import {
  normalizarTelefonoOmnicanal,
  type ContactoUnificadoOmnicanal,
  type ConversacionOmnicanal,
} from "../omnicanal";
import type { PedidoTiendaRegistrado } from "../acciones-logistica";
import {
  enviarMensajeDeliveryCascadaAction,
  verificarRespuestasDeliveryCascadaAction,
} from "../acciones-omnicanal";

export interface DeliveryCandidatoCascada {
  clave: string;
  nombre: string;
  telefono: string;
  tipo: "DELIVERY_AUTO" | "DELIVERY_MOTO";
  prioridad: number;
  conversacionId?: string | null;
}

export type EstadoIntentoDelivery =
  | "PENDIENTE"
  | "CONTACTADO"
  | "RESPONDIO"
  | "SIN_RESPUESTA"
  | "ACEPTADO"
  | "CANCELADO_AVISADO"
  | "ERROR";

export interface RegistroIntentoDelivery {
  clave: string;
  conversacionId?: string | null;
  estado: EstadoIntentoDelivery;
  contactadoEn?: string | null;
  expiraEnMs?: number | null;
  respuestaTexto?: string | null;
  respuestaEn?: string | null;
  avisoCancelacionEn?: string | null;
  errorMsg?: string | null;
}

export type EstadoDespachoPedido = "PENDIENTE" | "EN_BUSQUEDA" | "ASIGNADO" | "CANCELADO";

interface EstadoPersistidoCascada {
  codigoPedido: string;
  estadoPedido: EstadoDespachoPedido;
  activo: boolean;
  vehiculoFiltro: "TODOS" | "DELIVERY_AUTO" | "DELIVERY_MOTO";
  timerMinutos: number;
  horaEntrega: string;
  ubicacion: string;
  mapaUrl: string;
  detallePedido: string;
  intentos: Record<string, RegistroIntentoDelivery>;
  aceptadoClave: string | null;
  canceladoEn?: string | null;
}

interface ResumenPedidoIndex {
  codigoPedido: string;
  estadoPedido: EstadoDespachoPedido;
  deliveryNombre?: string | null;
  actualizadoEn: string;
}

export interface PropsModalDespachoDeliveryCascada {
  abierto: boolean;
  negocio: string;
  esMovil?: boolean;
  conversacionCliente?: ConversacionOmnicanal | null;
  pedidoConfirmado?: PedidoTiendaRegistrado | null;
  deliveriesCatalogo?: DeliveryCandidatoCascada[];
  comprasVinculadas?: Array<{ codigoOrden?: string | null }>;
  todasConversaciones?: ConversacionOmnicanal[];
  contactosDirectorio?: ContactoUnificadoOmnicanal[];
  onCerrar: () => void;
  onDeliveryAsignado?: (info: {
    codigoPedido: string;
    deliveryNombre: string;
    deliveryTelefono: string;
    tipoVehiculo: "DELIVERY_AUTO" | "DELIVERY_MOTO";
    canceladosConteo: number;
  }) => void;
  onEntregaCancelada?: (info: {
    codigoPedido: string;
    avisadosConteo: number;
  }) => void;
  onAbrirChatDelivery?: (conversacionId: string) => void;
}

function normalizarCodigoPedidoClave(codigo: string): string {
  return String(codigo || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function formatearCuentaRegresiva(msRestantes: number): string {
  const seg = Math.max(0, Math.ceil(msRestantes / 1000));
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function ModalDespachoDeliveryCascada({
  abierto,
  negocio,
  esMovil = false,
  conversacionCliente = null,
  pedidoConfirmado = null,
  deliveriesCatalogo = [],
  comprasVinculadas = [],
  todasConversaciones = [],
  contactosDirectorio = [],
  onCerrar,
  onDeliveryAsignado,
  onEntregaCancelada,
  onAbrirChatDelivery,
}: PropsModalDespachoDeliveryCascada) {
  const contextoStorageId = pedidoConfirmado
    ? `ord_${pedidoConfirmado.id}`
    : conversacionCliente
      ? conversacionCliente.id
      : "";
  const indexStorageKey = contextoStorageId
    ? `eco_delivery_cascada_idx_${negocio}_${contextoStorageId}`
    : "";

  const [codigoPedido, setCodigoPedido] = useState<string>("");
  const [pedidosRegistradosChat, setPedidosRegistradosChat] = useState<ResumenPedidoIndex[]>([]);
  const [estadoPedido, setEstadoPedido] = useState<EstadoDespachoPedido>("PENDIENTE");
  const [vehiculoFiltro, setVehiculoFiltro] = useState<
    "TODOS" | "DELIVERY_AUTO" | "DELIVERY_MOTO"
  >("TODOS");
  const [timerMinutos, setTimerMinutos] = useState<number>(5);
  const [horaEntrega, setHoraEntrega] = useState<string>("");
  const [ubicacion, setUbicacion] = useState<string>("");
  const [mapaUrl, setMapaUrl] = useState<string>("");
  const [detallePedido, setDetallePedido] = useState<string>("");
  const [activo, setActivo] = useState<boolean>(false);
  const [intentos, setIntentos] = useState<Record<string, RegistroIntentoDelivery>>({});
  const [aceptadoClave, setAceptadoClave] = useState<string | null>(null);
  const [enviandoClave, setEnviandoClave] = useState<string | null>(null);
  const [procesandoAccion, setProcesandoAccion] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [ahoraMs, setAhoraMs] = useState<number>(() => Date.now());

  const autoCascadaLockRef = useRef<boolean>(false);

  const codigoPedidoNorm = useMemo(
    () => normalizarCodigoPedidoClave(codigoPedido) || "PED-1",
    [codigoPedido]
  );

  const storageKeyPedido = contextoStorageId
    ? `eco_delivery_cascada_${negocio}_${contextoStorageId}__${codigoPedidoNorm}`
    : "";

  // Construir catálogo de deliveries registrados ordenados por prioridad (1 = mayor prioridad)
  const deliveriesRegistrados = useMemo<DeliveryCandidatoCascada[]>(() => {
    const porClave = new Map<string, DeliveryCandidatoCascada>();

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

    for (const del of deliveriesCatalogo) {
      registrar({
        nombre: del.nombre,
        telefono: del.telefono,
        clasif: del.tipo,
        prioridad: del.prioridad,
        conversacionId: del.conversacionId ?? null,
      });
    }

    for (const conv of todasConversaciones) {
      const clasif =
        conv.fichaCliente?.clasificacionContacto ?? conv.contactoClasificacion ?? null;
      const prio = conv.fichaCliente?.prioridadDelivery ?? null;
      registrar({
        nombre: conv.fichaCliente?.nombrePersonalizado || conv.remitenteNombre,
        telefono: conv.remitenteTelefono,
        clasif,
        prioridad: prio,
        conversacionId: conv.canal === "whatsapp" ? conv.id : null,
      });
    }

    for (const ct of contactosDirectorio) {
      registrar({
        nombre: ct.nombre,
        telefono: ct.telefono,
        clasif: ct.clasificacionContacto,
        prioridad: ct.prioridadDelivery,
        conversacionId: null,
      });
    }

    return Array.from(porClave.values()).sort((a, b) => {
      if (a.prioridad !== b.prioridad) return a.prioridad - b.prioridad;
      return a.nombre.localeCompare(b.nombre, "es");
    });
  }, [deliveriesCatalogo, todasConversaciones, contactosDirectorio]);

  const deliveriesFiltrados = useMemo(() => {
    if (vehiculoFiltro === "TODOS") return deliveriesRegistrados;
    return deliveriesRegistrados.filter((d) => d.tipo === vehiculoFiltro);
  }, [deliveriesRegistrados, vehiculoFiltro]);

  // Leer índice de pedidos ya gestionados para esta conversación + códigos de compras vinculadas
  const leerIndicePedidos = useCallback((): ResumenPedidoIndex[] => {
    const mapa = new Map<string, ResumenPedidoIndex>();
    const ahora = new Date().toISOString();

    if (typeof window !== "undefined" && indexStorageKey) {
      try {
        const raw = window.localStorage.getItem(indexStorageKey);
        if (raw) {
          const arr = JSON.parse(raw) as ResumenPedidoIndex[];
          if (Array.isArray(arr)) {
            for (const item of arr) {
              const k = normalizarCodigoPedidoClave(item.codigoPedido);
              if (k) mapa.set(k, { ...item, codigoPedido: k });
            }
          }
        }
      } catch {
        // Ignorar
      }
    }

    const codOrden = normalizarCodigoPedidoClave(pedidoConfirmado?.codigoOrden || "");
    if (codOrden && !mapa.has(codOrden)) {
      mapa.set(codOrden, {
        codigoPedido: codOrden,
        estadoPedido: "PENDIENTE",
        actualizadoEn: ahora,
      });
    }

    const codVenta = normalizarCodigoPedidoClave(
      conversacionCliente?.datosVenta?.codigoPedido || ""
    );
    if (codVenta && !mapa.has(codVenta)) {
      mapa.set(codVenta, {
        codigoPedido: codVenta,
        estadoPedido: "PENDIENTE",
        actualizadoEn: ahora,
      });
    }

    for (const c of comprasVinculadas) {
      const cod = normalizarCodigoPedidoClave(c.codigoOrden || "");
      if (cod && !mapa.has(cod)) {
        mapa.set(cod, {
          codigoPedido: cod,
          estadoPedido: "PENDIENTE",
          actualizadoEn: ahora,
        });
      }
    }

    if (mapa.size === 0) {
      mapa.set("PED-1", {
        codigoPedido: "PED-1",
        estadoPedido: "PENDIENTE",
        actualizadoEn: ahora,
      });
    }

    return Array.from(mapa.values());
  }, [
    indexStorageKey,
    pedidoConfirmado?.codigoOrden,
    conversacionCliente?.datosVenta?.codigoPedido,
    comprasVinculadas,
  ]);

  const actualizarIndicePedido = useCallback(
    (cod: string, estado: EstadoDespachoPedido, deliveryNombre?: string | null) => {
      const k = normalizarCodigoPedidoClave(cod);
      if (!k || !indexStorageKey || typeof window === "undefined") return;
      setPedidosRegistradosChat((prev) => {
        const resto = prev.filter((p) => p.codigoPedido !== k);
        const actualizado: ResumenPedidoIndex[] = [
          ...resto,
          {
            codigoPedido: k,
            estadoPedido: estado,
            deliveryNombre: deliveryNombre ?? null,
            actualizadoEn: new Date().toISOString(),
          },
        ];
        try {
          window.localStorage.setItem(indexStorageKey, JSON.stringify(actualizado));
        } catch {
          // Ignorar
        }
        return actualizado;
      });
    },
    [indexStorageKey]
  );

  // Cargar un pedido específico (desde localStorage o valores base del pedido/chat)
  const cargarEstadoDePedido = useCallback(
    (codDestino: string) => {
      if (!conversacionCliente && !pedidoConfirmado) return;
      const k = normalizarCodigoPedidoClave(codDestino) || "PED-1";
      setCodigoPedido(k);
      setErrorBanner(null);
      setInfoBanner(null);

      const dv = conversacionCliente?.datosVenta;
      const compraMatch = comprasVinculadas.find(
        (c) => normalizarCodigoPedidoClave(c.codigoOrden || "") === k
      );
      const pedActivo =
        pedidoConfirmado &&
        (!codDestino ||
          normalizarCodigoPedidoClave(pedidoConfirmado.codigoOrden) === k)
          ? pedidoConfirmado
          : null;

      const horaDefault = pedActivo
        ? [
            pedActivo.logistica.fechaEntrega,
            pedActivo.logistica.horaExacta
              ? `Hora exacta: ${pedActivo.logistica.horaExacta}`
              : pedActivo.logistica.franjaHoraria || "",
          ]
            .filter(Boolean)
            .join(" · ")
        : [
            dv?.fechaEntrega,
            dv?.franjaHora === "HORA_EXACTA" && dv?.horaExacta
              ? `Hora exacta: ${dv.horaExacta}`
              : dv?.franjaHora || "",
          ]
            .filter(Boolean)
            .join(" · ");

      const ubicacionDefault = pedActivo
        ? [
            pedActivo.logistica.zonaDetectada,
            pedActivo.logistica.direccion,
            pedActivo.logistica.referencia,
          ]
            .filter(Boolean)
            .join(" — ")
        : [dv?.sector, dv?.direccionReferencia].filter(Boolean).join(" — ");

      const mapaDefault = pedActivo
        ? pedActivo.logistica.enlaceMapa ||
          (pedActivo.logistica.lat != null && pedActivo.logistica.lng != null
            ? `https://www.google.com/maps?q=${pedActivo.logistica.lat},${pedActivo.logistica.lng}`
            : "")
        : dv?.ubicacionUrl || "";

      const detalleDefault = pedActivo
        ? pedActivo.items
            .map(
              (it) =>
                `${it.cantidad}x ${it.descripcion}${
                  it.varianteNombre ? ` (${it.varianteNombre})` : ""
                }`
            )
            .join(" + ") || `Orden ${pedActivo.codigoOrden}`
        : [dv?.producto, dv?.extras ? `+ ${dv.extras}` : ""].filter(Boolean).join(" ") ||
          (compraMatch ? `Orden ${compraMatch.codigoOrden}` : "");

      const keyDestino = contextoStorageId
        ? `eco_delivery_cascada_${negocio}_${contextoStorageId}__${k}`
        : "";
      if (typeof window !== "undefined" && keyDestino) {
        try {
          const guardado = window.localStorage.getItem(keyDestino);
          if (guardado) {
            const parsed = JSON.parse(guardado) as Partial<EstadoPersistidoCascada>;
            setEstadoPedido(parsed.estadoPedido || "PENDIENTE");
            setVehiculoFiltro(parsed.vehiculoFiltro || "TODOS");
            setTimerMinutos(Math.max(1, Number(parsed.timerMinutos) || 5));
            setHoraEntrega(parsed.horaEntrega ?? horaDefault);
            setUbicacion(parsed.ubicacion ?? ubicacionDefault);
            setMapaUrl(parsed.mapaUrl ?? mapaDefault);
            setDetallePedido(parsed.detallePedido ?? detalleDefault);
            setActivo(Boolean(parsed.activo));
            setIntentos(parsed.intentos ?? {});
            setAceptadoClave(parsed.aceptadoClave ?? null);
            return;
          }
        } catch {
          // Ignorar
        }
      }

      setEstadoPedido("PENDIENTE");
      setVehiculoFiltro("TODOS");
      setTimerMinutos(5);
      setHoraEntrega(horaDefault || "Lo antes posible");
      setUbicacion(ubicacionDefault);
      setMapaUrl(mapaDefault);
      setDetallePedido(detalleDefault);
      setActivo(false);
      setIntentos({});
      setAceptadoClave(null);
    },
    [conversacionCliente, pedidoConfirmado, comprasVinculadas, negocio, contextoStorageId]
  );

  // Al abrir el modal, cargar índice de pedidos y seleccionar el pedido activo
  useEffect(() => {
    if (!abierto || (!conversacionCliente && !pedidoConfirmado)) return;
    const indice = leerIndicePedidos();
    setPedidosRegistradosChat(indice);
    const preferido =
      normalizarCodigoPedidoClave(pedidoConfirmado?.codigoOrden || "") ||
      normalizarCodigoPedidoClave(conversacionCliente?.datosVenta?.codigoPedido || "") ||
      indice[indice.length - 1]?.codigoPedido ||
      "PED-1";
    cargarEstadoDePedido(preferido);
  }, [abierto, conversacionCliente?.id, pedidoConfirmado?.id]);

  // Guardar estado del pedido actual en localStorage
  useEffect(() => {
    if (!abierto || !storageKeyPedido || typeof window === "undefined") return;
    try {
      const payload: EstadoPersistidoCascada = {
        codigoPedido: codigoPedidoNorm,
        estadoPedido,
        activo,
        vehiculoFiltro,
        timerMinutos,
        horaEntrega,
        ubicacion,
        mapaUrl,
        detallePedido,
        intentos,
        aceptadoClave,
      };
      window.localStorage.setItem(storageKeyPedido, JSON.stringify(payload));
    } catch {
      // Ignorar
    }
  }, [
    abierto,
    storageKeyPedido,
    codigoPedidoNorm,
    estadoPedido,
    activo,
    vehiculoFiltro,
    timerMinutos,
    horaEntrega,
    ubicacion,
    mapaUrl,
    detallePedido,
    intentos,
    aceptadoClave,
  ]);

  // Reloj en vivo cada segundo mientras el modal está abierto y la búsqueda del pedido está activa
  useEffect(() => {
    if (!abierto || !activo || aceptadoClave || estadoPedido === "CANCELADO") return;
    const id = window.setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [abierto, activo, aceptadoClave, estadoPedido]);

  const construirMensajeSolicitud = useCallback(
    (delivery: DeliveryCandidatoCascada): string => {
      const tipoTxt = delivery.tipo === "DELIVERY_AUTO" ? "Auto" : "Moto";
      const lineas = [
        `Hola ${delivery.nombre} 👋 Necesitamos tu servicio de delivery (${tipoTxt}) para el *Pedido #${codigoPedidoNorm}*.`,
        horaEntrega.trim() ? `🕒 Hora de entrega: ${horaEntrega.trim()}` : null,
        ubicacion.trim() ? `📍 Ubicación: ${ubicacion.trim()}` : null,
        mapaUrl.trim() ? `🗺️ Mapa: ${mapaUrl.trim()}` : null,
        detallePedido.trim() ? `📦 Detalle: ${detallePedido.trim()}` : null,
        `¿Puedes realizar la entrega del Pedido #${codigoPedidoNorm}? Por favor confírmanos en los próximos ${timerMinutos} min.`,
      ].filter(Boolean);
      return lineas.join("\n");
    },
    [codigoPedidoNorm, horaEntrega, ubicacion, mapaUrl, detallePedido, timerMinutos]
  );

  const construirMensajeCancelacion = useCallback(
    (delivery: DeliveryCandidatoCascada): string => {
      return `Hola ${delivery.nombre}, muchas gracias por tu tiempo 🙏 Te avisamos que el cliente canceló el *Pedido #${codigoPedidoNorm}* y ya no es requerido el servicio de delivery para esa entrega. ¡Quedamos en contacto para la próxima!`;
    },
    [codigoPedidoNorm]
  );

  const contactarDelivery = useCallback(
    async (delivery: DeliveryCandidatoCascada) => {
      setEnviandoClave(delivery.clave);
      setErrorBanner(null);
      const mensaje = construirMensajeSolicitud(delivery);
      const res = await enviarMensajeDeliveryCascadaAction({
        negocio,
        conversacionId: delivery.conversacionId ?? null,
        telefono: delivery.telefono,
        nombre: delivery.nombre,
        mensaje,
      });
      setEnviandoClave(null);

      if (!res.ok) {
        setIntentos((prev) => ({
          ...prev,
          [delivery.clave]: {
            clave: delivery.clave,
            conversacionId: delivery.conversacionId ?? null,
            estado: "ERROR",
            errorMsg: res.error,
          },
        }));
        setErrorBanner(`No se pudo contactar a ${delivery.nombre}: ${res.error}`);
        return false;
      }

      const expiraEnMs = Date.now() + Math.max(1, timerMinutos) * 60_000;
      setIntentos((prev) => ({
        ...prev,
        [delivery.clave]: {
          clave: delivery.clave,
          conversacionId: res.conversacionId,
          estado: "CONTACTADO",
          contactadoEn: res.enviadoEn,
          expiraEnMs,
          errorMsg: null,
        },
      }));
      setActivo(true);
      setEstadoPedido("EN_BUSQUEDA");
      actualizarIndicePedido(codigoPedidoNorm, "EN_BUSQUEDA");
      setInfoBanner(
        `Solicitud del Pedido #${codigoPedidoNorm} enviada a ${delivery.nombre} (P${delivery.prioridad}). Timer de ${timerMinutos} min iniciado.`
      );
      return true;
    },
    [construirMensajeSolicitud, negocio, timerMinutos, codigoPedidoNorm, actualizarIndicePedido]
  );

  const contactarSiguienteDisponible = useCallback(async () => {
    const siguiente = deliveriesFiltrados.find((d) => {
      const reg = intentos[d.clave];
      return !reg || reg.estado === "PENDIENTE";
    });
    if (!siguiente) {
      setInfoBanner(
        `Ya se contactó a todos los deliveries registrados para el Pedido #${codigoPedidoNorm}.`
      );
      return;
    }
    await contactarDelivery(siguiente);
  }, [deliveriesFiltrados, intentos, contactarDelivery, codigoPedidoNorm]);

  // Auto-cascada cuando el timer vence (00:00)
  useEffect(() => {
    if (
      !abierto ||
      !activo ||
      aceptadoClave ||
      estadoPedido === "CANCELADO" ||
      enviandoClave ||
      autoCascadaLockRef.current
    ) {
      return;
    }

    const vencido = deliveriesFiltrados.find((d) => {
      const reg = intentos[d.clave];
      return (
        reg &&
        reg.estado === "CONTACTADO" &&
        typeof reg.expiraEnMs === "number" &&
        ahoraMs >= reg.expiraEnMs
      );
    });

    if (!vencido) return;

    autoCascadaLockRef.current = true;
    setIntentos((prev) => ({
      ...prev,
      [vencido.clave]: {
        ...(prev[vencido.clave] ?? { clave: vencido.clave }),
        estado: "SIN_RESPUESTA",
      },
    }));

    const siguiente = deliveriesFiltrados.find((d) => {
      if (d.clave === vencido.clave) return false;
      const reg = intentos[d.clave];
      return !reg || reg.estado === "PENDIENTE";
    });

    if (siguiente) {
      void contactarDelivery(siguiente).finally(() => {
        autoCascadaLockRef.current = false;
      });
    } else {
      setInfoBanner(
        `Se agotó el tiempo de espera de ${vencido.nombre} para el Pedido #${codigoPedidoNorm} y no quedan más deliveries pendientes.`
      );
      autoCascadaLockRef.current = false;
    }
  }, [
    abierto,
    activo,
    aceptadoClave,
    estadoPedido,
    enviandoClave,
    ahoraMs,
    deliveriesFiltrados,
    intentos,
    contactarDelivery,
    codigoPedidoNorm,
  ]);

  // Polling de respuestas reales por WhatsApp cada 6 segundos
  useEffect(() => {
    if (!abierto || !activo || aceptadoClave || estadoPedido === "CANCELADO") return;

    const consultar = async () => {
      const consultas = Object.values(intentos)
        .filter(
          (reg) =>
            (reg.estado === "CONTACTADO" || reg.estado === "SIN_RESPUESTA") &&
            reg.conversacionId &&
            reg.contactadoEn
        )
        .map((reg) => ({
          clave: reg.clave,
          conversacionId: reg.conversacionId as string,
          desdeIso: reg.contactadoEn as string,
        }));

      if (consultas.length === 0) return;

      const res = await verificarRespuestasDeliveryCascadaAction({
        negocio,
        consultas,
      });
      if (!res.ok) return;

      const respEntries = Object.entries(res.respuestas);
      if (respEntries.length === 0) return;

      setIntentos((prev) => {
        let cambio = false;
        const next = { ...prev };
        for (const [clave, r] of respEntries) {
          const actual = next[clave];
          if (!actual) continue;
          if (actual.estado !== "RESPONDIO" || actual.respuestaTexto !== r.texto) {
            next[clave] = {
              ...actual,
              estado: "RESPONDIO",
              respuestaTexto: r.texto,
              respuestaEn: r.creadoEn,
            };
            cambio = true;
          }
        }
        return cambio ? next : prev;
      });
    };

    void consultar();
    const id = window.setInterval(() => void consultar(), 6000);
    return () => window.clearInterval(id);
  }, [abierto, activo, aceptadoClave, estadoPedido, intentos, negocio]);

  // Aceptar un delivery para ESTE pedido y avisar cancelación de ESTE pedido a los demás contactados
  const handleAceptarDelivery = async (ganador: DeliveryCandidatoCascada) => {
    setProcesandoAccion(true);
    setErrorBanner(null);
    setInfoBanner(null);

    const otrosContactados = deliveriesRegistrados.filter((d) => {
      if (d.clave === ganador.clave) return false;
      const reg = intentos[d.clave];
      return (
        reg &&
        (reg.estado === "CONTACTADO" ||
          reg.estado === "SIN_RESPUESTA" ||
          reg.estado === "RESPONDIO")
      );
    });

    let avisadosOk = 0;
    const actualizaciones: Record<string, RegistroIntentoDelivery> = {
      [ganador.clave]: {
        ...(intentos[ganador.clave] ?? { clave: ganador.clave }),
        conversacionId:
          intentos[ganador.clave]?.conversacionId ?? ganador.conversacionId ?? null,
        estado: "ACEPTADO",
      },
    };

    for (const otro of otrosContactados) {
      const regOtro = intentos[otro.clave];
      const resCancel = await enviarMensajeDeliveryCascadaAction({
        negocio,
        conversacionId: regOtro?.conversacionId ?? otro.conversacionId ?? null,
        telefono: otro.telefono,
        nombre: otro.nombre,
        mensaje: construirMensajeCancelacion(otro),
      });
      if (resCancel.ok) {
        avisadosOk += 1;
        actualizaciones[otro.clave] = {
          ...(regOtro ?? { clave: otro.clave }),
          conversacionId: resCancel.conversacionId,
          estado: "CANCELADO_AVISADO",
          avisoCancelacionEn: resCancel.enviadoEn,
        };
      }
    }

    setIntentos((prev) => ({ ...prev, ...actualizaciones }));
    setAceptadoClave(ganador.clave);
    setActivo(false);
    setEstadoPedido("ASIGNADO");
    actualizarIndicePedido(codigoPedidoNorm, "ASIGNADO", ganador.nombre);
    setProcesandoAccion(false);
    setInfoBanner(
      avisadosOk > 0
        ? `✅ Pedido #${codigoPedidoNorm} asignado a ${ganador.nombre}. Se avisó a ${avisadosOk} delivery(s) previo(s) que el Pedido #${codigoPedidoNorm} fue cancelado.`
        : `✅ Pedido #${codigoPedidoNorm} asignado a ${ganador.nombre}.`
    );

    onDeliveryAsignado?.({
      codigoPedido: codigoPedidoNorm,
      deliveryNombre: ganador.nombre,
      deliveryTelefono: ganador.telefono,
      tipoVehiculo: ganador.tipo,
      canceladosConteo: avisadosOk,
    });
  };

  // Cancelar la entrega de ESTE pedido (avisa al delivery asignado y/o contactados que este pedido se canceló)
  const handleCancelarEntregaPedido = async () => {
    setProcesandoAccion(true);
    setErrorBanner(null);
    setInfoBanner(null);

    const aNotificar = deliveriesRegistrados.filter((d) => {
      const reg = intentos[d.clave];
      return (
        reg &&
        (reg.estado === "ACEPTADO" ||
          reg.estado === "CONTACTADO" ||
          reg.estado === "RESPONDIO" ||
          reg.estado === "SIN_RESPUESTA")
      );
    });

    let avisadosOk = 0;
    const actualizaciones: Record<string, RegistroIntentoDelivery> = {};

    for (const del of aNotificar) {
      const regDel = intentos[del.clave];
      const resCancel = await enviarMensajeDeliveryCascadaAction({
        negocio,
        conversacionId: regDel?.conversacionId ?? del.conversacionId ?? null,
        telefono: del.telefono,
        nombre: del.nombre,
        mensaje: construirMensajeCancelacion(del),
      });
      if (resCancel.ok) {
        avisadosOk += 1;
        actualizaciones[del.clave] = {
          ...(regDel ?? { clave: del.clave }),
          conversacionId: resCancel.conversacionId,
          estado: "CANCELADO_AVISADO",
          avisoCancelacionEn: resCancel.enviadoEn,
        };
      }
    }

    setIntentos((prev) => ({ ...prev, ...actualizaciones }));
    setActivo(false);
    setAceptadoClave(null);
    setEstadoPedido("CANCELADO");
    actualizarIndicePedido(codigoPedidoNorm, "CANCELADO", null);
    setProcesandoAccion(false);
    setInfoBanner(
      avisadosOk > 0
        ? `🚫 Entrega del Pedido #${codigoPedidoNorm} cancelada. Se notificó a ${avisadosOk} delivery(s). Puedes crear un nuevo pedido (#2) cuando lo necesites.`
        : `🚫 Entrega del Pedido #${codigoPedidoNorm} marcada como cancelada.`
    );

    onEntregaCancelada?.({
      codigoPedido: codigoPedidoNorm,
      avisadosConteo: avisadosOk,
    });
  };

  // Crear un nuevo pedido independiente en este mismo chat (ej. PED-2 después de cancelar PED-1)
  const handleCrearNuevoPedido = () => {
    const existentes = new Set(pedidosRegistradosChat.map((p) => p.codigoPedido));
    let n = existentes.size + 1;
    while (existentes.has(`PED-${n}`)) {
      n += 1;
    }
    const nuevoCod = `PED-${n}`;
    actualizarIndicePedido(nuevoCod, "PENDIENTE", null);
    cargarEstadoDePedido(nuevoCod);
  };

  const handleReiniciarPedidoActual = () => {
    setActivo(false);
    setIntentos({});
    setAceptadoClave(null);
    setEstadoPedido("PENDIENTE");
    setErrorBanner(null);
    setInfoBanner(null);
    actualizarIndicePedido(codigoPedidoNorm, "PENDIENTE", null);
    if (typeof window !== "undefined" && storageKeyPedido) {
      try {
        window.localStorage.removeItem(storageKeyPedido);
      } catch {
        // Ignorar
      }
    }
  };

  if (!abierto || (!conversacionCliente && !pedidoConfirmado)) return null;

  const tieneContactados = Object.values(intentos).some(
    (r) =>
      r.estado === "CONTACTADO" ||
      r.estado === "RESPONDIO" ||
      r.estado === "SIN_RESPUESTA" ||
      r.estado === "ACEPTADO"
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Despacho de Delivery por Prioridad"
      onClick={() => {
        if (!procesandoAccion && !enviandoClave) onCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9996,
        background: "rgba(24, 24, 27, 0.56)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: esMovil ? "flex-end" : "center",
        justifyContent: "center",
        padding: esMovil ? 0 : "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: esMovil ? "100%" : "660px",
          maxHeight: esMovil ? "92dvh" : "90vh",
          background: "#FFFFFF",
          borderRadius: esMovil ? "18px 18px 0 0" : "16px",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          boxShadow: "0 24px 60px rgba(24, 24, 27, 0.28)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Cabecera */}
        <div
          style={{
            padding: esMovil ? "13px 15px" : "15px 18px",
            borderBottom: "1px solid var(--cb-ece8e1, #ECE8E1)",
            background: "var(--cf-faf8f5, #FAF8F5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                background: "#0369A1",
                color: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Car size={19} />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong style={{ fontSize: "0.94rem", color: "#1F1C19", display: "block" }}>
                Despacho de Delivery · Pedido #{codigoPedidoNorm}
              </strong>
              <span style={{ fontSize: "0.73rem", color: "#6E6861" }}>
                Solicitud, asignación y cancelación asociadas por número de pedido
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            title="Cerrar ventana"
            aria-label="Cerrar"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "9px",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              background: "#FFFFFF",
              color: "#57524C",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Contenido */}
        <div
          style={{
            padding: esMovil ? "13px 15px" : "16px 18px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          {/* Barra de Pedidos del cliente (permite cancelar Pedido #1 y solicitar Pedido #2 independientemente) */}
          <div
            style={{
              padding: "9px 11px",
              borderRadius: "11px",
              background: "#F8FAFC",
              border: "1px solid #E2E8F0",
              display: "flex",
              flexDirection: "column",
              gap: "7px",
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
              <span
                style={{
                  fontSize: "0.73rem",
                  fontWeight: 700,
                  color: "#0F172A",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Hash size={13} color="#0369A1" />
                <span>Pedido asociado a esta entrega</span>
              </span>

              <button
                type="button"
                disabled={procesandoAccion || Boolean(enviandoClave)}
                onClick={handleCrearNuevoPedido}
                title="Crear una nueva solicitud de delivery para otro pedido de este cliente"
                style={{
                  padding: "3px 9px",
                  borderRadius: "999px",
                  border: "1px solid #0369A1",
                  background: "#FFFFFF",
                  color: "#0369A1",
                  fontSize: "0.71rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  cursor: "pointer",
                }}
              >
                <Plus size={12} />
                <span>Nuevo pedido</span>
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              {pedidosRegistradosChat.map((p) => {
                const esActual = p.codigoPedido === codigoPedidoNorm;
                const badgeEst =
                  p.estadoPedido === "ASIGNADO"
                    ? "✅"
                    : p.estadoPedido === "CANCELADO"
                      ? "🚫"
                      : p.estadoPedido === "EN_BUSQUEDA"
                        ? "⏳"
                        : "•";
                return (
                  <button
                    key={p.codigoPedido}
                    type="button"
                    disabled={procesandoAccion || Boolean(enviandoClave)}
                    onClick={() => cargarEstadoDePedido(p.codigoPedido)}
                    style={{
                      padding: "4px 9px",
                      borderRadius: "999px",
                      border: esActual ? "1.5px solid #0369A1" : "1px solid #CBD5E1",
                      background: esActual ? "#0369A1" : "#FFFFFF",
                      color: esActual ? "#FFFFFF" : "#334155",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {badgeEst} #{p.codigoPedido}
                    {p.deliveryNombre ? ` (${p.deliveryNombre.split(" ")[0]})` : ""}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <label
                htmlFor="delivery-codigo-pedido"
                style={{ fontSize: "0.72rem", fontWeight: 600, color: "#475569" }}
              >
                Código / # Pedido:
              </label>
              <input
                id="delivery-codigo-pedido"
                type="text"
                disabled={activo || Boolean(aceptadoClave)}
                value={codigoPedido}
                onChange={(e) => setCodigoPedido(e.target.value)}
                placeholder="Ej: TNK-ORD-0045 o PED-2"
                style={{
                  flex: 1,
                  minWidth: "150px",
                  padding: "5px 9px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  background: activo || aceptadoClave ? "#F1F5F9" : "#FFFFFF",
                  fontSize: esMovil ? "16px" : "0.78rem",
                  fontWeight: 700,
                  color: "#0F172A",
                }}
              />
            </div>
          </div>

          {errorBanner && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#991B1B",
                fontSize: "0.77rem",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: "7px",
              }}
            >
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>{errorBanner}</span>
            </div>
          )}

          {infoBanner && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "#F0FDF4",
                border: "1px solid #BBF7D0",
                color: "#166534",
                fontSize: "0.77rem",
                fontWeight: 600,
              }}
            >
              {infoBanner}
            </div>
          )}

          {estadoPedido === "CANCELADO" && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#FAF5FF",
                border: "1px solid #DDD6FE",
                color: "#581C87",
                fontSize: "0.78rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <span>
                🚫 La entrega del <strong>Pedido #{codigoPedidoNorm}</strong> fue cancelada.
              </span>
              <button
                type="button"
                onClick={handleCrearNuevoPedido}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#0369A1",
                  color: "#FFFFFF",
                  fontSize: "0.73rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                + Solicitar para nuevo pedido
              </button>
            </div>
          )}

          {/* Datos que se enviarán al delivery */}
          <div
            style={{
              padding: "11px 13px",
              borderRadius: "12px",
              background: "#FAF8F5",
              border: "1px solid #E6E2DA",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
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
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#1F1C19" }}>
                Datos de entrega (Pedido #{codigoPedidoNorm})
              </span>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <Clock size={13} color="#0369A1" />
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#0C4A6E" }}>
                  Espera:
                </span>
                {[2, 3, 5, 10].map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={activo}
                    onClick={() => setTimerMinutos(m)}
                    style={{
                      padding: "2px 7px",
                      borderRadius: "999px",
                      border: timerMinutos === m ? "1.5px solid #0369A1" : "1px solid #CBD5E1",
                      background: timerMinutos === m ? "#0369A1" : "#FFFFFF",
                      color: timerMinutos === m ? "#FFFFFF" : "#475569",
                      fontSize: "0.69rem",
                      fontWeight: 700,
                      cursor: activo ? "not-allowed" : "pointer",
                    }}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: esMovil ? "1fr" : "1fr 1fr",
                gap: "8px",
              }}
            >
              <input
                type="text"
                value={horaEntrega}
                onChange={(e) => setHoraEntrega(e.target.value)}
                placeholder="Hora de entrega (ej: Hoy 15:00)"
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  borderRadius: "8px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  fontSize: esMovil ? "16px" : "0.79rem",
                  boxSizing: "border-box",
                }}
              />
              <input
                type="text"
                value={detallePedido}
                onChange={(e) => setDetallePedido(e.target.value)}
                placeholder="Detalle breve (ej: Bouquet + globos)"
                style={{
                  width: "100%",
                  padding: "7px 10px",
                  borderRadius: "8px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  fontSize: esMovil ? "16px" : "0.79rem",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <input
              type="text"
              value={ubicacion}
              onChange={(e) => setUbicacion(e.target.value)}
              placeholder="Ubicación / Sector y referencia de entrega"
              style={{
                width: "100%",
                padding: "7px 10px",
                borderRadius: "8px",
                border: "1px solid #D5CFC4",
                background: "#FFFFFF",
                fontSize: esMovil ? "16px" : "0.79rem",
                boxSizing: "border-box",
              }}
            />

            <input
              type="text"
              value={mapaUrl}
              onChange={(e) => setMapaUrl(e.target.value)}
              placeholder="Enlace Google Maps / Waze (opcional)"
              style={{
                width: "100%",
                padding: "7px 10px",
                borderRadius: "8px",
                border: "1px solid #D5CFC4",
                background: "#FFFFFF",
                fontSize: esMovil ? "16px" : "0.79rem",
                boxSizing: "border-box",
              }}
            />
          </div>

          {/* Filtro por vehículo */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            {(
              [
                { id: "TODOS" as const, etiqueta: `Todos (${deliveriesRegistrados.length})` },
                {
                  id: "DELIVERY_AUTO" as const,
                  etiqueta: `🚗 Auto (${deliveriesRegistrados.filter((d) => d.tipo === "DELIVERY_AUTO").length})`,
                },
                {
                  id: "DELIVERY_MOTO" as const,
                  etiqueta: `🏍️ Moto (${deliveriesRegistrados.filter((d) => d.tipo === "DELIVERY_MOTO").length})`,
                },
              ] as const
            ).map((f) => {
              const sel = vehiculoFiltro === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setVehiculoFiltro(f.id)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: "999px",
                    border: sel ? "1.5px solid #1F1C19" : "1px solid #E6E2DA",
                    background: sel ? "#1F1C19" : "#FFFFFF",
                    color: sel ? "#FFFFFF" : "#57524C",
                    fontSize: "0.73rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {f.etiqueta}
                </button>
              );
            })}
          </div>

          {/* Lista priorizada de deliveries */}
          {deliveriesFiltrados.length === 0 ? (
            <div
              style={{
                padding: "18px 14px",
                borderRadius: "12px",
                border: "1px dashed #D5CFC4",
                background: "#FAF8F5",
                textAlign: "center",
                color: "#6E6861",
                fontSize: "0.8rem",
                lineHeight: 1.5,
              }}
            >
              No hay contactos clasificados como <strong>Delivery Auto</strong> o{" "}
              <strong>Delivery Moto</strong> todavía.
              <br />
              Abre la ficha de un repartidor (clic en su nombre en el chat) y clasifícalo como{" "}
              <strong>Delivery Auto</strong> o <strong>Delivery Moto</strong> asignándole su{" "}
              <strong>Prioridad (P1, P2, P3…)</strong>.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {deliveriesFiltrados.map((del) => {
                const reg = intentos[del.clave];
                const estado: EstadoIntentoDelivery = reg?.estado ?? "PENDIENTE";
                const msRestantes =
                  estado === "CONTACTADO" && reg?.expiraEnMs
                    ? Math.max(0, reg.expiraEnMs - ahoraMs)
                    : 0;
                const esEnviando = enviandoClave === del.clave;

                const estilosEstado: Record<
                  EstadoIntentoDelivery,
                  { bg: string; border: string; badgeBg: string; badgeColor: string; texto: string }
                > = {
                  PENDIENTE: {
                    bg: "#FFFFFF",
                    border: "#E6E2DA",
                    badgeBg: "#F4F2EE",
                    badgeColor: "#57524C",
                    texto: "En cola",
                  },
                  CONTACTADO: {
                    bg: "#F0F9FF",
                    border: "#7DD3FC",
                    badgeBg: "#0369A1",
                    badgeColor: "#FFFFFF",
                    texto: `Esperando · ${formatearCuentaRegresiva(msRestantes)}`,
                  },
                  RESPONDIO: {
                    bg: "#F0FDF4",
                    border: "#86EFAC",
                    badgeBg: "#15803D",
                    badgeColor: "#FFFFFF",
                    texto: "Respondió",
                  },
                  SIN_RESPUESTA: {
                    bg: "#FFFBEB",
                    border: "#FDE68A",
                    badgeBg: "#B45309",
                    badgeColor: "#FFFFFF",
                    texto: "Sin respuesta",
                  },
                  ACEPTADO: {
                    bg: "#ECFDF5",
                    border: "#10B981",
                    badgeBg: "#047857",
                    badgeColor: "#FFFFFF",
                    texto: `Asignado #${codigoPedidoNorm}`,
                  },
                  CANCELADO_AVISADO: {
                    bg: "#FAF5FF",
                    border: "#E9D5FF",
                    badgeBg: "#6B21A8",
                    badgeColor: "#FFFFFF",
                    texto: `Cancelado #${codigoPedidoNorm}`,
                  },
                  ERROR: {
                    bg: "#FEF2F2",
                    border: "#FECACA",
                    badgeBg: "#B91C1C",
                    badgeColor: "#FFFFFF",
                    texto: "Error envío",
                  },
                };
                const st = estilosEstado[estado];

                return (
                  <div
                    key={del.clave}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "11px",
                      background: st.bg,
                      border: `1.5px solid ${st.border}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: "7px",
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
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: "999px",
                            background: "#1F1C19",
                            color: "#FFFFFF",
                            fontSize: "0.69rem",
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          P{del.prioridad}
                        </span>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            padding: "2px 7px",
                            borderRadius: "999px",
                            background: del.tipo === "DELIVERY_AUTO" ? "#E0F2FE" : "#CCFBF1",
                            color: del.tipo === "DELIVERY_AUTO" ? "#0369A1" : "#0F766E",
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {del.tipo === "DELIVERY_AUTO" ? <Car size={11} /> : <Bike size={11} />}
                          <span>{del.tipo === "DELIVERY_AUTO" ? "Auto" : "Moto"}</span>
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: "0.82rem", color: "#1F1C19", display: "block" }}>
                            {del.nombre}
                          </strong>
                          {del.telefono && (
                            <span style={{ fontSize: "0.7rem", color: "#6E6861" }}>
                              {del.telefono}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        style={{
                          padding: "3px 8px",
                          borderRadius: "999px",
                          background: st.badgeBg,
                          color: st.badgeColor,
                          fontSize: "0.69rem",
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {st.texto}
                      </span>
                    </div>

                    {reg?.respuestaTexto && (
                      <div
                        style={{
                          padding: "7px 10px",
                          borderRadius: "8px",
                          background: "#FFFFFF",
                          border: "1px solid #BBF7D0",
                          fontSize: "0.76rem",
                          color: "#14532D",
                        }}
                      >
                        <strong>Respuesta:</strong> “{reg.respuestaTexto}”
                      </div>
                    )}

                    {reg?.errorMsg && (
                      <div style={{ fontSize: "0.72rem", color: "#991B1B" }}>{reg.errorMsg}</div>
                    )}

                    {/* Acciones por delivery */}
                    {!aceptadoClave && estadoPedido !== "CANCELADO" && (
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        {(estado === "PENDIENTE" || estado === "ERROR") && (
                          <button
                            type="button"
                            disabled={Boolean(enviandoClave) || procesandoAccion}
                            onClick={() => void contactarDelivery(del)}
                            style={{
                              padding: "5px 10px",
                              borderRadius: "8px",
                              border: "1px solid #0369A1",
                              background: "#0369A1",
                              color: "#FFFFFF",
                              fontSize: "0.73rem",
                              fontWeight: 700,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              cursor: enviandoClave ? "wait" : "pointer",
                            }}
                          >
                            {esEnviando ? <Loader2 size={13} /> : <Send size={13} />}
                            <span>{esEnviando ? "Enviando…" : "Contactar"}</span>
                          </button>
                        )}

                        {(estado === "CONTACTADO" ||
                          estado === "RESPONDIO" ||
                          estado === "SIN_RESPUESTA") && (
                          <button
                            type="button"
                            disabled={procesandoAccion}
                            onClick={() => void handleAceptarDelivery(del)}
                            style={{
                              padding: "5px 11px",
                              borderRadius: "8px",
                              border: "1px solid #15803D",
                              background: "#15803D",
                              color: "#FFFFFF",
                              fontSize: "0.73rem",
                              fontWeight: 700,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              cursor: procesandoAccion ? "wait" : "pointer",
                            }}
                          >
                            {procesandoAccion ? <Loader2 size={13} /> : <CheckCircle2 size={13} />}
                            <span>Aceptar entrega</span>
                          </button>
                        )}

                        {(reg?.conversacionId || del.conversacionId) && onAbrirChatDelivery && (
                          <button
                            type="button"
                            onClick={() => {
                              const cid = reg?.conversacionId || del.conversacionId;
                              if (cid) {
                                onCerrar();
                                onAbrirChatDelivery(cid);
                              }
                            }}
                            style={{
                              padding: "5px 9px",
                              borderRadius: "8px",
                              border: "1px solid #D5CFC4",
                              background: "#FFFFFF",
                              color: "#57524C",
                              fontSize: "0.72rem",
                              fontWeight: 600,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              cursor: "pointer",
                            }}
                          >
                            <MessageCircle size={12} />
                            <span>Ver chat</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pie con controles globales */}
        <div
          style={{
            padding: esMovil ? "11px 15px" : "13px 18px",
            borderTop: "1px solid var(--cb-ece8e1, #ECE8E1)",
            background: "var(--cf-faf8f5, #FAF8F5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            {tieneContactados && estadoPedido !== "CANCELADO" && (
              <button
                type="button"
                onClick={() => void handleCancelarEntregaPedido()}
                disabled={procesandoAccion || Boolean(enviandoClave)}
                title={`Cancelar entrega del Pedido #${codigoPedidoNorm} y avisar por WhatsApp a los deliveries contactados/asignados`}
                style={{
                  padding: "7px 11px",
                  borderRadius: "9px",
                  border: "1px solid #FECACA",
                  background: "#FEF2F2",
                  color: "#991B1B",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  cursor: procesandoAccion ? "wait" : "pointer",
                }}
              >
                {procesandoAccion ? <Loader2 size={13} /> : <Ban size={13} />}
                <span>Cancelar entrega #{codigoPedidoNorm}</span>
              </button>
            )}

            {tieneContactados && (
              <button
                type="button"
                onClick={handleReiniciarPedidoActual}
                disabled={procesandoAccion || Boolean(enviandoClave)}
                style={{
                  padding: "7px 10px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#57524C",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  cursor: "pointer",
                }}
              >
                <RotateCcw size={12} />
                <span>Reiniciar</span>
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {!aceptadoClave &&
              estadoPedido !== "CANCELADO" &&
              deliveriesFiltrados.length > 0 &&
              !tieneContactados && (
                <button
                  type="button"
                  disabled={Boolean(enviandoClave)}
                  onClick={() => void contactarSiguienteDisponible()}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#2F4737",
                    color: "#FFFFFF",
                    fontSize: "0.79rem",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    cursor: enviandoClave ? "wait" : "pointer",
                  }}
                >
                  {enviandoClave ? <Loader2 size={14} /> : <Play size={14} fill="currentColor" />}
                  <span>Iniciar (P{deliveriesFiltrados[0]?.prioridad ?? 1})</span>
                </button>
              )}

            {!aceptadoClave && estadoPedido !== "CANCELADO" && tieneContactados && (
              <button
                type="button"
                disabled={Boolean(enviandoClave) || procesandoAccion}
                onClick={() => void contactarSiguienteDisponible()}
                style={{
                  padding: "8px 13px",
                  borderRadius: "9px",
                  border: "1px solid #0369A1",
                  background: "#0369A1",
                  color: "#FFFFFF",
                  fontSize: "0.77rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  cursor: enviandoClave ? "wait" : "pointer",
                }}
              >
                {enviandoClave ? <Loader2 size={14} /> : <SkipForward size={14} />}
                <span>Contactar siguiente</span>
              </button>
            )}

            <button
              type="button"
              onClick={onCerrar}
              style={{
                padding: "8px 13px",
                borderRadius: "9px",
                border: "1px solid #D5CFC4",
                background: "#FFFFFF",
                color: "#57524C",
                fontSize: "0.78rem",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                cursor: "pointer",
              }}
            >
              <XCircle size={14} />
              <span>Cerrar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
