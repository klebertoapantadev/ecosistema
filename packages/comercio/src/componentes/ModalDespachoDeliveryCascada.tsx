"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Play,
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

interface EstadoPersistidoCascada {
  activo: boolean;
  vehiculoFiltro: "TODOS" | "DELIVERY_AUTO" | "DELIVERY_MOTO";
  timerMinutos: number;
  horaEntrega: string;
  ubicacion: string;
  mapaUrl: string;
  detallePedido: string;
  intentos: Record<string, RegistroIntentoDelivery>;
  aceptadoClave: string | null;
}

export interface PropsModalDespachoDeliveryCascada {
  abierto: boolean;
  negocio: string;
  esMovil?: boolean;
  conversacionCliente: ConversacionOmnicanal | null;
  todasConversaciones: ConversacionOmnicanal[];
  contactosDirectorio: ContactoUnificadoOmnicanal[];
  onCerrar: () => void;
  onDeliveryAsignado?: (info: {
    deliveryNombre: string;
    deliveryTelefono: string;
    tipoVehiculo: "DELIVERY_AUTO" | "DELIVERY_MOTO";
    canceladosConteo: number;
  }) => void;
  onAbrirChatDelivery?: (conversacionId: string) => void;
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
  conversacionCliente,
  todasConversaciones,
  contactosDirectorio,
  onCerrar,
  onDeliveryAsignado,
  onAbrirChatDelivery,
}: PropsModalDespachoDeliveryCascada) {
  const storageKey = conversacionCliente
    ? `eco_delivery_cascada_${negocio}_${conversacionCliente.id}`
    : "";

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
  const [procesandoAceptar, setProcesandoAceptar] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);
  const [ahoraMs, setAhoraMs] = useState<number>(() => Date.now());

  const autoCascadaLockRef = useRef<boolean>(false);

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
  }, [todasConversaciones, contactosDirectorio]);

  const deliveriesFiltrados = useMemo(() => {
    if (vehiculoFiltro === "TODOS") return deliveriesRegistrados;
    return deliveriesRegistrados.filter((d) => d.tipo === vehiculoFiltro);
  }, [deliveriesRegistrados, vehiculoFiltro]);

  // Hidratar desde localStorage o desde los datosVenta de la conversación activa
  useEffect(() => {
    if (!abierto || !conversacionCliente) return;
    setErrorBanner(null);
    setInfoBanner(null);

    const dv = conversacionCliente.datosVenta;
    const horaDefault = [
      dv?.fechaEntrega,
      dv?.franjaHora === "HORA_EXACTA" && dv?.horaExacta
        ? `Hora exacta: ${dv.horaExacta}`
        : dv?.franjaHora || "",
    ]
      .filter(Boolean)
      .join(" · ");
    const ubicacionDefault = [dv?.sector, dv?.direccionReferencia]
      .filter(Boolean)
      .join(" — ");
    const mapaDefault = dv?.ubicacionUrl || "";
    const detalleDefault = [dv?.producto, dv?.extras ? `+ ${dv.extras}` : ""]
      .filter(Boolean)
      .join(" ");

    if (typeof window !== "undefined" && storageKey) {
      try {
        const guardado = window.localStorage.getItem(storageKey);
        if (guardado) {
          const parsed = JSON.parse(guardado) as Partial<EstadoPersistidoCascada>;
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
        // Ignorar error de lectura localStorage
      }
    }

    setVehiculoFiltro("TODOS");
    setTimerMinutos(5);
    setHoraEntrega(horaDefault || "Lo antes posible");
    setUbicacion(ubicacionDefault);
    setMapaUrl(mapaDefault);
    setDetallePedido(detalleDefault);
    setActivo(false);
    setIntentos({});
    setAceptadoClave(null);
  }, [abierto, conversacionCliente?.id, storageKey]);

  // Guardar estado en localStorage cada vez que cambie
  useEffect(() => {
    if (!abierto || !storageKey || typeof window === "undefined") return;
    try {
      const payload: EstadoPersistidoCascada = {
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
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignorar cuota localStorage
    }
  }, [
    abierto,
    storageKey,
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

  // Reloj en vivo cada segundo mientras el modal está abierto y la búsqueda está activa
  useEffect(() => {
    if (!abierto || !activo || aceptadoClave) return;
    const id = window.setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [abierto, activo, aceptadoClave]);

  const construirMensajeSolicitud = useCallback(
    (delivery: DeliveryCandidatoCascada): string => {
      const tipoTxt = delivery.tipo === "DELIVERY_AUTO" ? "Auto" : "Moto";
      const lineas = [
        `Hola ${delivery.nombre} 👋 Necesitamos tu servicio de delivery (${tipoTxt}) para un pedido.`,
        horaEntrega.trim() ? `🕒 Hora de entrega: ${horaEntrega.trim()}` : null,
        ubicacion.trim() ? `📍 Ubicación: ${ubicacion.trim()}` : null,
        mapaUrl.trim() ? `🗺️ Mapa: ${mapaUrl.trim()}` : null,
        detallePedido.trim() ? `📦 Detalle: ${detallePedido.trim()}` : null,
        `¿Puedes realizar esta entrega? Por favor confírmanos en los próximos ${timerMinutos} min.`,
      ].filter(Boolean);
      return lineas.join("\n");
    },
    [horaEntrega, ubicacion, mapaUrl, detallePedido, timerMinutos]
  );

  const construirMensajeCancelacion = useCallback((delivery: DeliveryCandidatoCascada): string => {
    return `Hola ${delivery.nombre}, muchas gracias por tu tiempo 🙏 Te avisamos que el cliente canceló el pedido y ya no es requerido el servicio de delivery para esta entrega. ¡Quedamos en contacto para la próxima!`;
  }, []);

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
      setInfoBanner(
        `Solicitud enviada a ${delivery.nombre} (P${delivery.prioridad}). Timer de ${timerMinutos} min iniciado.`
      );
      return true;
    },
    [construirMensajeSolicitud, negocio, timerMinutos]
  );

  const contactarSiguienteDisponible = useCallback(async () => {
    const siguiente = deliveriesFiltrados.find((d) => {
      const reg = intentos[d.clave];
      return !reg || reg.estado === "PENDIENTE";
    });
    if (!siguiente) {
      setInfoBanner("Ya se contactó a todos los deliveries registrados en esta lista.");
      return;
    }
    await contactarDelivery(siguiente);
  }, [deliveriesFiltrados, intentos, contactarDelivery]);

  // Auto-cascada: cuando un delivery CONTACTADO vence su timer (00:00), pasa a SIN_RESPUESTA y contacta al siguiente
  useEffect(() => {
    if (!abierto || !activo || aceptadoClave || enviandoClave || autoCascadaLockRef.current) {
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
        `Se agotó el tiempo de espera de ${vencido.nombre} y no quedan más deliveries pendientes en la lista.`
      );
      autoCascadaLockRef.current = false;
    }
  }, [
    abierto,
    activo,
    aceptadoClave,
    enviandoClave,
    ahoraMs,
    deliveriesFiltrados,
    intentos,
    contactarDelivery,
  ]);

  // Polling de respuestas reales por WhatsApp cada 6 segundos para todos los deliveries ya contactados
  useEffect(() => {
    if (!abierto || !activo || aceptadoClave) return;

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
  }, [abierto, activo, aceptadoClave, intentos, negocio]);

  // Aceptar un delivery (ej. el #2 respondió antes que el #1) y avisar cancelación automática a todos los demás contactados
  const handleAceptarDelivery = async (ganador: DeliveryCandidatoCascada) => {
    setProcesandoAceptar(true);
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
    setProcesandoAceptar(false);
    setInfoBanner(
      avisadosOk > 0
        ? `✅ Entrega asignada a ${ganador.nombre}. Se avisó automáticamente a ${avisadosOk} delivery(s) previo(s) que el cliente canceló el pedido.`
        : `✅ Entrega asignada a ${ganador.nombre}.`
    );

    onDeliveryAsignado?.({
      deliveryNombre: ganador.nombre,
      deliveryTelefono: ganador.telefono,
      tipoVehiculo: ganador.tipo,
      canceladosConteo: avisadosOk,
    });
  };

  const handleReiniciarBusqueda = () => {
    setActivo(false);
    setIntentos({});
    setAceptadoClave(null);
    setErrorBanner(null);
    setInfoBanner(null);
    if (typeof window !== "undefined" && storageKey) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignorar
      }
    }
  };

  if (!abierto || !conversacionCliente) return null;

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
        if (!procesandoAceptar && !enviandoClave) onCerrar();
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
          maxWidth: esMovil ? "100%" : "640px",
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
                Buscar Delivery por Prioridad
              </strong>
              <span style={{ fontSize: "0.73rem", color: "#6E6861" }}>
                Contacto automático en cascada con timer de espera y aviso de cancelación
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
                Datos de la entrega para el delivery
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
                    texto: "Asignado",
                  },
                  CANCELADO_AVISADO: {
                    bg: "#FAF5FF",
                    border: "#E9D5FF",
                    badgeBg: "#6B21A8",
                    badgeColor: "#FFFFFF",
                    texto: "Avisado cancelación",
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
                    {!aceptadoClave && (
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        {(estado === "PENDIENTE" || estado === "ERROR") && (
                          <button
                            type="button"
                            disabled={Boolean(enviandoClave) || procesandoAceptar}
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
                            disabled={procesandoAceptar}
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
                              cursor: procesandoAceptar ? "wait" : "pointer",
                            }}
                          >
                            {procesandoAceptar ? <Loader2 size={13} /> : <CheckCircle2 size={13} />}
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
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {tieneContactados && (
              <button
                type="button"
                onClick={handleReiniciarBusqueda}
                disabled={procesandoAceptar || Boolean(enviandoClave)}
                style={{
                  padding: "7px 11px",
                  borderRadius: "9px",
                  border: "1px solid #D5CFC4",
                  background: "#FFFFFF",
                  color: "#57524C",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  cursor: "pointer",
                }}
              >
                <RotateCcw size={13} />
                <span>Reiniciar</span>
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {!aceptadoClave && deliveriesFiltrados.length > 0 && !tieneContactados && (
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

            {!aceptadoClave && tieneContactados && (
              <button
                type="button"
                disabled={Boolean(enviandoClave) || procesandoAceptar}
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
