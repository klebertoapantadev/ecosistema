"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, MessageSquare, Package, Users, X } from "lucide-react";
import { crearClienteNavegador } from "@eco/supabase/cliente";
import { obtenerSalaChatEquipoAction } from "../acciones-omnicanal";
import {
  limpiarVistaPreviaMensajeOmnicanal,
  nombreCanalRealtimeChatEquipo,
  nombreCanalRealtimeOmnicanal,
  resolverUrlDirectaPedidoPorRol,
  type EventoBroadcastChatEquipo,
  type EventoBroadcastChatWeb,
  type EventoBroadcastEstadoPedido,
} from "../omnicanal";

export interface PropsGestorPushChatsOmnicanal {
  negocio: string;
  usuarioId: string;
  rolPrincipal: string;
  puedeVerConversacionesClientes?: boolean;
  modoClientePedidos?: boolean;
}

interface ToastChatEnVivo {
  id: string;
  esEquipo: boolean;
  esPedido?: boolean;
  notId?: string | null;
  titulo: string;
  extracto: string;
  urlDestino: string;
}

function base64UrlAUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

let audioCtxCompartido: AudioContext | null = null;

function obtenerAudioContextDesbloqueado(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtxCompartido || audioCtxCompartido.state === "closed") {
    audioCtxCompartido = new AudioCtx();
  }
  if (audioCtxCompartido.state === "suspended") {
    void audioCtxCompartido.resume().catch(() => {});
  }
  return audioCtxCompartido;
}

function reproducirTonoSuaveMensaje(esEquipo = false): void {
  try {
    if (esEquipo && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([140, 70, 140]);
    }
    const ctx = obtenerAudioContextDesbloqueado();
    if (!ctx) return;
    const ahora = ctx.currentTime;

    const tocarNota = (frecuencia: number, inicio: number, duracion: number, volumen: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = esEquipo ? "triangle" : "sine";
      osc.frequency.setValueAtTime(frecuencia, inicio);
      gain.gain.setValueAtTime(0.0001, inicio);
      gain.gain.exponentialRampToValueAtTime(volumen, inicio + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + duracion + 0.02);
    };

    if (esEquipo) {
      // Timbre distintivo de 3 notas para mensajes del Chat del Equipo (audible en PC y móvil)
      tocarNota(659.25, ahora, 0.12, 0.14);
      tocarNota(880, ahora + 0.11, 0.12, 0.14);
      tocarNota(1046.5, ahora + 0.22, 0.22, 0.16);
    } else {
      tocarNota(587.33, ahora, 0.11, 0.07);
      tocarNota(880, ahora + 0.09, 0.15, 0.07);
    }
  } catch {
    // Silencioso si el navegador aún no tuvo gesto del usuario
  }
}

export function GestorPushChatsOmnicanal({
  negocio,
  usuarioId,
  rolPrincipal,
  puedeVerConversacionesClientes = true,
  modoClientePedidos = false,
}: PropsGestorPushChatsOmnicanal) {
  const negNorm = negocio.trim().toLowerCase();
  const [permisoPush, setPermisoPush] = useState<NotificationPermission | "unsupported">("default");
  const [ocultarBannerPermiso, setOcultarBannerPermiso] = useState<boolean>(false);
  const [activandoPush, setActivandoPush] = useState<boolean>(false);
  const [toastActivo, setToastActivo] = useState<ToastChatEnVivo | null>(null);
  const [noLeidosEquipo, setNoLeidosEquipo] = useState<number>(0);
  const [ultimoResumenEquipo, setUltimoResumenEquipo] = useState<{
    autor: string;
    extracto: string;
    urlDestino: string;
  } | null>(null);
  const [pestanaChatEquipoActiva, setPestanaChatEquipoActiva] = useState<boolean>(false);

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const vistosRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pestanaChatEquipoActivaRef = useRef<boolean>(false);

  const claveVistoEquipo = `eco_chat_equipo_visto_en_${negNorm}`;

  const emitirConteoChatEquipo = useCallback(
    (cantidad: number) => {
      if (typeof window === "undefined") return;
      const w = window as unknown as {
        __ecoChatEquipoNoLeidos?: Record<string, number>;
      };
      w.__ecoChatEquipoNoLeidos = {
        ...(w.__ecoChatEquipoNoLeidos || {}),
        [negNorm]: cantidad,
      };
      window.dispatchEvent(
        new CustomEvent("eco:chat-equipo-no-leidos", {
          detail: { negocio: negNorm, cantidad },
        })
      );
    },
    [negNorm]
  );

  const marcarChatEquipoLeido = useCallback(() => {
    setNoLeidosEquipo(0);
    setUltimoResumenEquipo(null);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(claveVistoEquipo, new Date().toISOString());
      } catch {}
    }
    emitirConteoChatEquipo(0);
  }, [claveVistoEquipo, emitirConteoChatEquipo]);

  // Desbloquear AudioContext en el primer toque/clic (imprescindible en iOS/Android móvil)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const desbloquear = () => {
      obtenerAudioContextDesbloqueado();
    };
    window.addEventListener("pointerdown", desbloquear, { passive: true, once: true });
    window.addEventListener("keydown", desbloquear, { passive: true, once: true });
    window.addEventListener("touchstart", desbloquear, { passive: true, once: true });
    return () => {
      window.removeEventListener("pointerdown", desbloquear);
      window.removeEventListener("keydown", desbloquear);
      window.removeEventListener("touchstart", desbloquear);
    };
  }, []);

  // Sincronizar estado leído/activo del Chat del Equipo entre pestañas y componentes
  useEffect(() => {
    if (typeof window === "undefined" || modoClientePedidos) return;

    const alLeido = (ev: Event) => {
      const det = (ev as CustomEvent<{ negocio?: string }>).detail;
      if (det?.negocio && det.negocio !== negNorm) return;
      setNoLeidosEquipo(0);
      setUltimoResumenEquipo(null);
      try {
        window.localStorage.setItem(claveVistoEquipo, new Date().toISOString());
      } catch {}
      emitirConteoChatEquipo(0);
    };

    const alPestanaActiva = (ev: Event) => {
      const det = (ev as CustomEvent<{ negocio?: string; activa?: boolean }>).detail;
      if (det?.negocio && det.negocio !== negNorm) return;
      const activa = Boolean(det?.activa);
      pestanaChatEquipoActivaRef.current = activa;
      setPestanaChatEquipoActiva(activa);
      if (activa) {
        marcarChatEquipoLeido();
      }
    };

    window.addEventListener("eco:chat-equipo-leido", alLeido);
    window.addEventListener("eco:pestana-chat-equipo-activa", alPestanaActiva);
    return () => {
      window.removeEventListener("eco:chat-equipo-leido", alLeido);
      window.removeEventListener("eco:pestana-chat-equipo-activa", alPestanaActiva);
    };
  }, [negNorm, modoClientePedidos, claveVistoEquipo, emitirConteoChatEquipo, marcarChatEquipoLeido]);

  // Revisión inicial y al volver a primer plano en móvil para detectar mensajes del equipo que llegaron mientras la app estaba cerrada
  const sincronizarNoLeidosEquipoDesdeServidor = useCallback(
    async (reproducirSiHayNuevos: boolean) => {
      if (modoClientePedidos || typeof window === "undefined") return;
      const rutaActual = window.location.pathname;
      if (rutaActual.startsWith("/panel/chat-equipo") || pestanaChatEquipoActivaRef.current) {
        marcarChatEquipoLeido();
        return;
      }
      try {
        const res = await obtenerSalaChatEquipoAction(negNorm, "equipo-general");
        if (!res.ok) return;
        const mensajes = res.datos.mensajes || [];
        let vistoIso = "";
        try {
          vistoIso = window.localStorage.getItem(claveVistoEquipo) || "";
        } catch {}
        if (!vistoIso) {
          // Primera vez en este navegador: marcar el último mensaje actual como punto base para no disparar histórico
          const ultimo = mensajes[mensajes.length - 1];
          const baseIso = ultimo?.creadoEn || new Date().toISOString();
          try {
            window.localStorage.setItem(claveVistoEquipo, baseIso);
          } catch {}
          return;
        }
        const vistoMs = Date.parse(vistoIso) || 0;
        const pendientes = mensajes.filter((m) => {
          if (m.autorUsuarioId && m.autorUsuarioId === usuarioId) return false;
          const t = Date.parse(m.creadoEn) || 0;
          return t > vistoMs;
        });
        if (pendientes.length > 0) {
          const ultimo = pendientes[pendientes.length - 1]!;
          const rolUpper = rolPrincipal.toUpperCase();
          const urlDestino = ["TALLER", "DELIVERY", "DELIVERY_EXTERNO"].includes(rolUpper)
            ? `/panel/chat-equipo?msg=${encodeURIComponent(ultimo.id)}`
            : `/panel/conversaciones?pestana=chat_equipo&msg=${encodeURIComponent(ultimo.id)}`;
          setNoLeidosEquipo((prev) => {
            const nuevo = Math.max(prev, pendientes.length);
            if (reproducirSiHayNuevos && nuevo > prev) {
              reproducirTonoSuaveMensaje(true);
            }
            emitirConteoChatEquipo(nuevo);
            return nuevo;
          });
          setUltimoResumenEquipo({
            autor: ultimo.autorNombre || "Equipo",
            extracto: limpiarVistaPreviaMensajeOmnicanal(ultimo.contenido).slice(0, 120),
            urlDestino,
          });
        }
      } catch {
        // Silencioso si no hay conexión
      }
    },
    [modoClientePedidos, negNorm, claveVistoEquipo, usuarioId, rolPrincipal, marcarChatEquipoLeido, emitirConteoChatEquipo]
  );

  useEffect(() => {
    if (modoClientePedidos || typeof window === "undefined") return;
    let ultimoChequeoMs = Date.now();
    const tInit = setTimeout(() => {
      void sincronizarNoLeidosEquipoDesdeServidor(false);
    }, 1800);

    const alVisibilidad = () => {
      if (document.visibilityState === "visible" && Date.now() - ultimoChequeoMs >= 20000) {
        ultimoChequeoMs = Date.now();
        void sincronizarNoLeidosEquipoDesdeServidor(true);
      }
    };
    document.addEventListener("visibilitychange", alVisibilidad);
    return () => {
      clearTimeout(tInit);
      document.removeEventListener("visibilitychange", alVisibilidad);
    };
  }, [modoClientePedidos, sincronizarNoLeidosEquipoDesdeServidor]);

  const marcarNotificacionLeidaClick = useCallback(
    (notId?: string | null, urlDestino?: string) => {
      if (typeof window === "undefined") return;
      let idCandidato = notId?.trim() || "";
      let conversacionId = "";
      if (urlDestino) {
        try {
          const u = new URL(urlDestino, window.location.origin);
          if (!idCandidato) idCandidato = u.searchParams.get("not_id")?.trim() || "";
          if (u.pathname.startsWith("/panel/conversaciones")) {
            conversacionId = u.searchParams.get("chat")?.trim() || "";
          }
        } catch {
          // Ignorar URL inválida
        }
      }

      // Notificación de un chat de cliente: al abrirla se quita de la campana
      // (los avisos de mensajes se borran; las alertas quedan como eliminadas).
      if (conversacionId) {
        window.dispatchEvent(
          new CustomEvent("eco:notificacion-abierta", {
            detail: { notId: idCandidato || null, conversacionId, yaEnviado: true },
          })
        );
        fetch(`/api/notificaciones/usuario?negocio=${encodeURIComponent(negNorm)}`, {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            negocio: negNorm,
            not_id: idCandidato || undefined,
            conversacion_id: conversacionId,
            accion: "abrir",
          }),
        }).catch(() => {});
        return;
      }

      if (!idCandidato) return;

      window.dispatchEvent(
        new CustomEvent("eco:marcar-notificacion-leida", { detail: { notId: idCandidato } })
      );
      fetch(`/api/notificaciones/usuario?negocio=${encodeURIComponent(negNorm)}`, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          negocio: negNorm,
          not_id: idCandidato,
          accion: "aceptar",
        }),
      }).catch(() => {});
    },
    [negNorm]
  );

  const navegarADestinoChat = useCallback(
    (urlDestino: string, notId?: string | null) => {
      setToastActivo(null);
      if (typeof window === "undefined") return;
      marcarNotificacionLeidaClick(notId, urlDestino);
      window.dispatchEvent(
        new CustomEvent("eco:abrir-ruta-push", { detail: { url: urlDestino } })
      );
      const actual = `${window.location.pathname}${window.location.search}`;
      if (actual === urlDestino) return;
      // Ya en la consola de chats: la consola abre el chat con el evento de arriba,
      // sin recargar la página (más rápido). Solo se actualiza la dirección.
      try {
        const destino = new URL(urlDestino, window.location.origin);
        if (
          window.location.pathname.startsWith("/panel/conversaciones") &&
          destino.pathname.startsWith("/panel/conversaciones") &&
          destino.origin === window.location.origin
        ) {
          destino.searchParams.delete("not_id");
          window.history.replaceState(null, "", `${destino.pathname}${destino.search}${destino.hash}`);
          return;
        }
      } catch {
        // URL inválida: navegar normal
      }
      window.location.assign(urlDestino);
    },
    [marcarNotificacionLeidaClick]
  );

  const sincronizarSuscripcionPushServidor = useCallback(
    async (reg: ServiceWorkerRegistration) => {
      try {
        if (!("pushManager" in reg)) return;
        const respKey = await fetch(
          `/api/notificaciones/push?negocio=${encodeURIComponent(negNorm)}`,
          { cache: "no-store" }
        );
        const dataKey = (await respKey.json().catch(() => null)) as {
          ok?: boolean;
          publicKey?: string | null;
        } | null;
        const publicKey = dataKey?.publicKey?.trim();
        if (!publicKey) return;

        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const appServerKey = base64UrlAUint8Array(publicKey);
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: appServerKey.buffer as ArrayBuffer,
          });
        }

        const jsonSub = sub.toJSON();
        if (jsonSub?.endpoint && jsonSub.keys?.p256dh && jsonSub.keys?.auth) {
          await fetch("/api/notificaciones/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              negocio: negNorm,
              endpoint: jsonSub.endpoint,
              keys: {
                p256dh: jsonSub.keys.p256dh,
                auth: jsonSub.keys.auth,
              },
            }),
          });
        }
      } catch {
        // Ignorar en navegadores sin soporte PushManager
      }
    },
    [negNorm]
  );

  // 1. Registrar Service Worker PWA y escuchar clics en notificaciones del sistema
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) {
      setPermisoPush("unsupported");
    } else {
      setPermisoPush(Notification.permission);
      try {
        if (window.sessionStorage.getItem(`eco_push_banner_cerrado_${negNorm}`) === "1") {
          setOcultarBannerPermiso(true);
        }
      } catch {}
    }

    if (!("serviceWorker" in navigator)) return;

    const alMensajeSw = (event: MessageEvent) => {
      const data = event.data as { tipo?: string; url?: string; notId?: string | null } | null;
      if (data?.tipo === "ECO_ABRIR_RUTA_PUSH" && data.url) {
        navegarADestinoChat(data.url, data.notId ?? null);
      }
    };

    navigator.serviceWorker.addEventListener("message", alMensajeSw);

    navigator.serviceWorker
      .register("/sw-operaciones.js", { scope: "/" })
      .then((reg) => {
        swRegRef.current = reg;
        if ("Notification" in window && Notification.permission === "granted") {
          void sincronizarSuscripcionPushServidor(reg);
        }
      })
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener("message", alMensajeSw);
    };
  }, [negNorm, navegarADestinoChat, sincronizarSuscripcionPushServidor]);

  const handleSolicitarPermisoPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setActivandoPush(true);
    try {
      const resultado = await Notification.requestPermission();
      setPermisoPush(resultado);
      if (resultado === "granted") {
        const reg =
          swRegRef.current ||
          ("serviceWorker" in navigator ? await navigator.serviceWorker.ready : null);
        if (reg) {
          swRegRef.current = reg;
          await sincronizarSuscripcionPushServidor(reg);
        }
      } else {
        setOcultarBannerPermiso(true);
      }
    } finally {
      setActivandoPush(false);
    }
  };

  const dispararNotificacionEstiloWhatsapp = useCallback(
    (entrada: {
      huella: string;
      tag: string;
      esEquipo: boolean;
      esPedido?: boolean;
      notId?: string | null;
      titulo: string;
      cuerpo: string;
      urlDestino: string;
    }) => {
      if (typeof window === "undefined") return;
      if (vistosRef.current.has(entrada.huella)) return;
      vistosRef.current.add(entrada.huella);
      if (vistosRef.current.size > 120) {
        const primero = vistosRef.current.values().next().value;
        if (primero) vistosRef.current.delete(primero);
      }

      reproducirTonoSuaveMensaje(entrada.esEquipo);
      window.dispatchEvent(new Event("eco:refrescar-notificaciones"));

      const pestanaOculta = document.visibilityState !== "visible" || !document.hasFocus();
      const rutaActual = window.location.pathname;
      const yaEnConversaciones = rutaActual.startsWith("/panel/conversaciones");
      const yaEnChatEquipoRuta = rutaActual.startsWith("/panel/chat-equipo");

      // Notificación nativa del sistema operativo (Android / iOS PWA / Windows / macOS)
      if ("Notification" in window && Notification.permission === "granted") {
        if (entrada.esPedido || pestanaOculta || (!yaEnConversaciones && !yaEnChatEquipoRuta)) {
          const mostrarViaSw = async () => {
            try {
              const reg =
                swRegRef.current ||
                ("serviceWorker" in navigator ? await navigator.serviceWorker.ready : null);
              if (reg && "showNotification" in reg) {
                await reg.showNotification(entrada.titulo, {
                  body: entrada.cuerpo,
                  icon: "/icons/icon-192.png",
                  badge: "/icons/icon-192.png",
                  tag: entrada.tag,
                  data: {
                    url: entrada.urlDestino,
                    notId: entrada.notId ?? null,
                    negocio: negNorm,
                  },
                });
                return;
              }
            } catch {}

            try {
              const notif = new Notification(entrada.titulo, {
                body: entrada.cuerpo,
                icon: "/icons/icon-192.png",
                tag: entrada.tag,
              });
              notif.onclick = () => {
                window.focus();
                navegarADestinoChat(entrada.urlDestino, entrada.notId ?? null);
                notif.close();
              };
            } catch {}
          };
          void mostrarViaSw();
        }
      }

      // Banner emergente limpio dentro del panel con acceso directo al pedido o chat
      const yaEnChatEquipoActivo = yaEnChatEquipoRuta || pestanaChatEquipoActivaRef.current;
      const mostrarToastInterno =
        Boolean(entrada.esPedido) ||
        (!entrada.esEquipo && !yaEnConversaciones) ||
        (entrada.esEquipo && !yaEnChatEquipoActivo);

      if (mostrarToastInterno) {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToastActivo({
          id: entrada.huella,
          esEquipo: entrada.esEquipo,
          esPedido: Boolean(entrada.esPedido),
          notId: entrada.notId ?? null,
          titulo: entrada.titulo,
          extracto: entrada.cuerpo,
          urlDestino: entrada.urlDestino,
        });
        toastTimerRef.current = setTimeout(() => {
          setToastActivo(null);
        }, entrada.esEquipo ? 11000 : 8500);
      }
    },
    [navegarADestinoChat, negNorm]
  );

  // 2. Suscripción en vivo (<50ms) a cambios de estado de pedidos (todos los roles), mensajes de clientes y Chat Grupal
  useEffect(() => {
    const supabase = crearClienteNavegador();
    const canalesActivos: any[] = [];

    const canalOmnicanalGlobal = supabase
      .channel(`${nombreCanalRealtimeOmnicanal(negNorm)}:push-global-${usuarioId.slice(0, 8)}`, {
        config: { broadcast: { self: true } },
      })
      .on(
        "broadcast",
        { event: "estado_pedido_actualizado" },
        ({ payload }: { payload: EventoBroadcastEstadoPedido }) => {
          if (!payload || !payload.codigoOrden) return;
          const rolUpper = rolPrincipal.toUpperCase();

          // En modo cliente, notificar únicamente si el pedido pertenece al cliente autenticado
          if (modoClientePedidos || rolUpper === "CLIENTE") {
            if (!payload.clienteUsuarioId || payload.clienteUsuarioId !== usuarioId) {
              return;
            }
          }

          // Para Delivery Subcontratado, respetar aislamiento de pedidos asignados
          if (
            rolUpper === "DELIVERY_EXTERNO" &&
            payload.repartidorAsignadoId &&
            payload.repartidorAsignadoId !== usuarioId
          ) {
            return;
          }

          const infoDest = payload.notificacionesPorUsuario?.[usuarioId];
          const notId = infoDest?.notId || null;
          const urlDestino =
            infoDest?.url ||
            resolverUrlDirectaPedidoPorRol(rolUpper, payload.codigoOrden, notId);

          dispararNotificacionEstiloWhatsapp({
            huella: `ped:${payload.eventoId || `${payload.codigoOrden}-${payload.nuevoEstado}-${payload.emitidoEn}`}`,
            tag: `pedido-${payload.codigoOrden}`,
            esEquipo: false,
            esPedido: true,
            notId,
            titulo: payload.titulo || `📦 Pedido ${payload.codigoOrden} · ${payload.etiquetaEstado}`,
            cuerpo: payload.cuerpo || `Estado actualizado a ${payload.etiquetaEstado}.`,
            urlDestino,
          });
        }
      );

    if (puedeVerConversacionesClientes && !modoClientePedidos) {
      canalOmnicanalGlobal.on(
        "broadcast",
        { event: "actividad_chat_web" },
        ({ payload }: { payload: EventoBroadcastChatWeb }) => {
          if (!payload || payload.fase !== "ENTRADA_CLIENTE") return;
          const remitente =
            payload.remitenteNombre || payload.autorNombre || "Nuevo mensaje de cliente";
          const canalTxt =
            payload.canal === "whatsapp" || payload.claveHilo?.startsWith("wa:")
              ? "WhatsApp"
              : "Chat Web";
          const limpio = limpiarVistaPreviaMensajeOmnicanal(payload.contenido).slice(0, 140);
          const params = new URLSearchParams();
          if (payload.conversacionId) params.set("chat", payload.conversacionId);
          if (payload.remitenteTelefono) params.set("tel", payload.remitenteTelefono);
          if (payload.eventoId) params.set("msg", payload.eventoId);
          const qs = params.toString();
          const urlDestino = `/panel/conversaciones${qs ? `?${qs}` : ""}`;

          dispararNotificacionEstiloWhatsapp({
            huella: `cli:${payload.eventoId || `${payload.claveHilo}-${payload.creadoEn}`}`,
            tag: `wa-conv-${payload.conversacionId || payload.claveHilo}`,
            esEquipo: false,
            // Cliente VIP: el aviso sale aunque la asesora esté en Conversaciones.
            esPedido: Boolean(payload.esClienteVip),
            titulo: `${payload.esClienteVip ? "⭐ VIP · " : ""}${remitente} · ${canalTxt}`,
            cuerpo: limpio,
            urlDestino,
          });
        }
      );
    }

    // Recordatorio "⏰ Cliente VIP esperando respuesta" (lo crea la base cada 2 minutos).
    if (puedeVerConversacionesClientes && !modoClientePedidos) {
      const canalRecordatorioVip = supabase
        .channel(`recordatorio-vip-${negNorm}-${usuarioId.slice(0, 8)}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "comun_agentes",
            table: "agc_mensaje",
            filter: "msg_origen=eq.NOTA_INTERNA",
          },
          (cambio: { new?: Record<string, any> }) => {
            const fila = cambio?.new;
            if (!fila || String(fila.msg_negocio || "").toLowerCase() !== negNorm) return;
            if (fila.msg_detalle_mensaje?.tipo_nota !== "RECORDATORIO_CLIENTE_VIP") return;
            const convId = String(fila.msg_conversacion_id || "");
            dispararNotificacionEstiloWhatsapp({
              huella: `vip:${fila.msg_id || `${convId}-${fila.msg_creado_en}`}`,
              tag: `wa-vip-${convId}`,
              esEquipo: false,
              esPedido: true,
              titulo: "⏰ Cliente VIP esperando respuesta",
              cuerpo: limpiarVistaPreviaMensajeOmnicanal(String(fila.msg_contenido || "")).slice(0, 160),
              urlDestino: `/panel/conversaciones?chat=${encodeURIComponent(convId)}`,
            });
          }
        );
      canalRecordatorioVip.subscribe();
      canalesActivos.push(canalRecordatorioVip);
    }

    canalOmnicanalGlobal.subscribe();
    canalesActivos.push(canalOmnicanalGlobal);

    if (!modoClientePedidos) {
      // Suscripción al canal exacto del Chat del Equipo (debe coincidir con nombreCanalRealtimeChatEquipo)
      const canalEquipo = supabase
        .channel(nombreCanalRealtimeChatEquipo(negNorm), {
          config: { broadcast: { self: false } },
        })
        .on(
          "broadcast",
          { event: "mensaje_equipo" },
          ({ payload }: { payload: EventoBroadcastChatEquipo }) => {
            const msg = payload?.mensaje;
            if (!msg) return;
            if (msg.autorUsuarioId && msg.autorUsuarioId === usuarioId) return;

            const limpio = limpiarVistaPreviaMensajeOmnicanal(msg.contenido).slice(0, 140);
            const rolUpper = rolPrincipal.toUpperCase();
            const urlDestino = ["TALLER", "DELIVERY", "DELIVERY_EXTERNO"].includes(rolUpper)
              ? `/panel/chat-equipo?msg=${encodeURIComponent(msg.id)}`
              : `/panel/conversaciones?pestana=chat_equipo&msg=${encodeURIComponent(msg.id)}`;

            const enChatEquipoAhora =
              typeof window !== "undefined" &&
              (window.location.pathname.startsWith("/panel/chat-equipo") ||
                pestanaChatEquipoActivaRef.current);

            if (!enChatEquipoAhora) {
              setNoLeidosEquipo((prev) => {
                const next = prev + 1;
                emitirConteoChatEquipo(next);
                return next;
              });
              setUltimoResumenEquipo({
                autor: msg.autorNombre || "Equipo",
                extracto: limpio,
                urlDestino,
              });
            }

            dispararNotificacionEstiloWhatsapp({
              huella: `eq:${msg.id}`,
              tag: `eq-sala-${payload.sala || "general"}`,
              esEquipo: true,
              titulo: `Equipo Tinkay · ${msg.autorNombre}`,
              cuerpo: limpio,
              urlDestino,
            });
          }
        )
        .subscribe();

      canalesActivos.push(canalEquipo);
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      for (const ch of canalesActivos) {
        void supabase.removeChannel(ch);
      }
    };
  }, [
    negNorm,
    usuarioId,
    rolPrincipal,
    puedeVerConversacionesClientes,
    modoClientePedidos,
    dispararNotificacionEstiloWhatsapp,
    emitirConteoChatEquipo,
  ]);

  const enRutaChatEquipo =
    typeof window !== "undefined" && window.location.pathname.startsWith("/panel/chat-equipo");
  const mostrarBotonFlotanteEquipo =
    !modoClientePedidos &&
    noLeidosEquipo > 0 &&
    !enRutaChatEquipo &&
    !pestanaChatEquipoActiva;

  const urlChatEquipoDefecto = ["TALLER", "DELIVERY", "DELIVERY_EXTERNO"].includes(
    rolPrincipal.toUpperCase()
  )
    ? "/panel/chat-equipo"
    : "/panel/conversaciones?pestana=chat_equipo";

  return (
    <>
      <style>{`@keyframes destelloAlertaEquipo{0%,100%{box-shadow:0 0 0 0 rgba(16,185,129,0.75),0 10px 24px rgba(6,95,70,0.35);transform:scale(1)}50%{box-shadow:0 0 0 10px rgba(16,185,129,0),0 14px 30px rgba(245,158,11,0.45);transform:scale(1.03)}}.btn-alerta-chat-equipo-destello{animation:destelloAlertaEquipo 1.25s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.btn-alerta-chat-equipo-destello{animation:none}}`}</style>
      {/* Aviso discreto de 1 clic para activar notificaciones Push estilo WhatsApp cuando aún no se concedió permiso */}
      {permisoPush === "default" && !ocultarBannerPermiso && (
        <div
          style={{
            margin: "0 0 10px 0",
            padding: "8px 12px",
            borderRadius: "10px",
            background: "var(--cf-ffffff, #FFFFFF)",
            border: "1px solid var(--cb-e4e4e7, #E4E4E7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
            boxShadow: "0 1px 3px rgba(24, 24, 27, 0.04)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.79rem", color: "var(--ct-27272a, #27272A)" }}>
            <Bell size={15} color="#52525B" />
            <span>
              {modoClientePedidos
                ? "Activa las notificaciones Push para recibir actualizaciones del estado de tus pedidos en vivo."
                : "Activa las notificaciones Push para recibir estados de pedidos, mensajes de clientes y Chat Grupal con acceso directo."}
            </span>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <button
              type="button"
              disabled={activandoPush}
              onClick={() => void handleSolicitarPermisoPush()}
              title="Activar notificaciones Push en este dispositivo"
              aria-label="Activar notificaciones"
              style={{
                padding: "5px 12px",
                borderRadius: "8px",
                border: "none",
                background: "#18181B",
                color: "#FFFFFF",
                fontSize: "0.75rem",
                fontWeight: 700,
                cursor: activandoPush ? "wait" : "pointer",
              }}
            >
              {activandoPush ? "Activando…" : "Activar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOcultarBannerPermiso(true);
                try {
                  window.sessionStorage.setItem(`eco_push_banner_cerrado_${negNorm}`, "1");
                } catch {}
              }}
              title="Ocultar aviso por ahora"
              aria-label="Cerrar aviso"
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "7px",
                border: "none",
                background: "transparent",
                color: "var(--ct-71717a, #71717A)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Notificación flotante sobria estilo WhatsApp con acceso directo al pedido o chat correspondiente */}
      {toastActivo && (
        <div
          role="status"
          className={toastActivo.esEquipo ? "btn-alerta-chat-equipo-destello" : undefined}
          onClick={() => {
            if (toastActivo.esEquipo) marcarChatEquipoLeido();
            navegarADestinoChat(toastActivo.urlDestino, toastActivo.notId ?? null);
          }}
          style={{
            position: "fixed",
            top: "14px",
            right: "14px",
            zIndex: 100020,
            width: "calc(100vw - 28px)",
            maxWidth: "360px",
            background: toastActivo.esEquipo ? "#064E3B" : "#18181B",
            color: "#FAFAFA",
            borderRadius: "14px",
            border: toastActivo.esEquipo
              ? "2px solid #34D399"
              : "1px solid var(--cb-27272a, #27272A)",
            boxShadow: "0 16px 36px rgba(0, 0, 0, 0.28)",
            padding: "12px 14px",
            display: "flex",
            alignItems: "flex-start",
            gap: "11px",
            cursor: "pointer",
          }}
        >
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: toastActivo.esEquipo ? "#10B981" : "#27272A",
              color: toastActivo.esEquipo ? "#FFFFFF" : "#E4E4E7",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {toastActivo.esPedido ? (
              <Package size={17} />
            ) : toastActivo.esEquipo ? (
              <Users size={17} />
            ) : (
              <MessageSquare size={17} />
            )}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: "0.81rem",
                fontWeight: 700,
                color: "#FFFFFF",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {toastActivo.titulo}
            </div>
            <div
              style={{
                fontSize: "0.76rem",
                color: toastActivo.esEquipo ? "#D1FAE5" : "var(--ct-a1a1aa, #A1A1AA)",
                marginTop: "2px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {toastActivo.extracto}
            </div>
            <span
              style={{
                display: "inline-block",
                marginTop: "6px",
                fontSize: "0.74rem",
                fontWeight: 800,
                color: toastActivo.esEquipo ? "#FDE68A" : "#E4E4E7",
                textDecoration: "underline",
              }}
            >
              {toastActivo.esPedido
                ? "Abrir pedido →"
                : toastActivo.esEquipo
                  ? "Responder al equipo →"
                  : "Abrir chat →"}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setToastActivo(null);
            }}
            title="Cerrar notificación"
            aria-label="Cerrar notificación"
            style={{
              width: "26px",
              height: "26px",
              borderRadius: "7px",
              border: "none",
              background: "transparent",
              color: toastActivo.esEquipo ? "#A7F3D0" : "var(--ct-a1a1aa, #A1A1AA)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Botón flotante con destellos para responder al Chat del Equipo (visible en PC y móvil desde cualquier vista) */}
      {mostrarBotonFlotanteEquipo && !toastActivo && (
        <button
          type="button"
          className="btn-alerta-chat-equipo-destello"
          onClick={() => {
            const destino = ultimoResumenEquipo?.urlDestino || urlChatEquipoDefecto;
            marcarChatEquipoLeido();
            navegarADestinoChat(destino, null);
          }}
          title={
            ultimoResumenEquipo
              ? `${ultimoResumenEquipo.autor}: ${ultimoResumenEquipo.extracto}`
              : "Tienes mensajes nuevos en el Chat del Equipo"
          }
          aria-label={`Chat equipo: ${noLeidosEquipo} mensajes sin leer. Toca para responder.`}
          style={{
            position: "fixed",
            bottom: "18px",
            right: "16px",
            zIndex: 100015,
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 14px",
            borderRadius: "999px",
            border: "2px solid #FDE68A",
            background: "linear-gradient(135deg, #059669 0%, #047857 100%)",
            color: "#FFFFFF",
            fontSize: "0.82rem",
            fontWeight: 800,
            cursor: "pointer",
            fontFamily: "inherit",
            maxWidth: "calc(100vw - 32px)",
          }}
        >
          <Users size={16} />
          <span
            style={{
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            Chat equipo · Responder
          </span>
          <span
            style={{
              minWidth: "22px",
              height: "22px",
              padding: "0 6px",
              borderRadius: "999px",
              background: "#EF4444",
              color: "#FFFFFF",
              fontSize: "0.73rem",
              fontWeight: 900,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1.5px solid #FFFFFF",
            }}
          >
            {noLeidosEquipo > 99 ? "99+" : noLeidosEquipo}
          </span>
        </button>
      )}
    </>
  );
}
