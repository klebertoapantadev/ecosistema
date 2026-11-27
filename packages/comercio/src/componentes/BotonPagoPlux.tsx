"use client";

// Botón de pago con PLUX dentro del checkout (TRQ-ADM-004).
//
// El paybox de PLUX está pensado para páginas clásicas: su script espera al
// evento `load` de la ventana para inyectar el botón y lee los globales
// `data` y `onAuthorize`. En una SPA ese `load` ya pasó, así que tras cargar
// los scripts se vuelve a disparar con jQuery. La tarjeta se escribe en un
// iframe de PLUX: nunca pasa por este componente.
import React, { useEffect, useRef, useState } from "react";
import { Lock, RefreshCw } from "lucide-react";
import {
  confirmarPagoPluxAction,
  consultarPagoPluxAction,
  prepararPagoPluxAction,
  prepararPagoPluxProformaAction,
  type ModalidadCobroProforma,
  type PagoPluxConsultado,
} from "../acciones-plux";
import { registrarTrazaClienteAction } from "@eco/auditoria/acciones-trazas";
import { leerAtribucionNavegador } from "../marketing-meta";
import {
  SCRIPT_JQUERY,
  SCRIPT_PAYBOX,
  respuestaExitosa,
  sanitizarRespuestaPluxNoPci,
  type PagadorPlux,
} from "../plux";

export interface DetalleErrorPlux {
  codigo: string;
  mensajeUsuario: string;
  detalleTecnico: string;
}

interface Props {
  negocio: string;
  varianteId?: string;
  proformaId?: string;
  tokenAprobacion?: string;
  respaldoFirmado?: string;
  modalidadCobro?: ModalidadCobroProforma;
  pagador: PagadorPlux;
  ambiente: string;
  alPagoAprobado: (identificador: string, pago: PagoPluxConsultado) => void;
  /**
   * Avisa al checkout de cada fase para que muestre «procesando» o el rechazo.
   * `motivo` viene de PLUX (p. ej. MONTO_DISTINTO: hubo cobro y va a revisión).
   */
  alCambiarFase?: (fase: FasePlux, mensaje: string | null, motivo: string | null) => void;
  /**
   * Avisa de inmediato ante cualquier error de carga, CORS/red en Paybox, apertura fallida o rechazo.
   */
  alErrorPago?: (detalle: DetalleErrorPlux) => void;
  /** Texto del botón principal, p. ej. el importe. */
  etiqueta?: React.ReactNode;
  /** Prepara y despliega de inmediato el botón oficial PLUX sin requerir un clic intermedio. */
  autoIniciar?: boolean;
  /** Tras inyectarse #ButtonPaybox, dispara automáticamente su apertura mostrando spinner. */
  autoAbrirModal?: boolean;
  /** Evita generar factura electrónica SRI automática (usado en links de pago rápidos desde chat). */
  omitirFacturaAutomatica?: boolean;
}

export type FasePlux = "inicio" | "preparando" | "listo" | "esperando" | "sin_confirmar" | "aprobado" | "rechazado" | "error";
type Fase = FasePlux;

const ESPERA_MS = 3000;
const ESPERA_INTENTOS = 40; // 2 minutos: PLUX suele avisar en segundos

function cargarScript(src: string): Promise<void> {
  const existente = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (existente?.dataset.cargado) return Promise.resolve();
  return new Promise((ok, mal) => {
    const s = existente ?? document.createElement("script");
    s.addEventListener("load", () => {
      s.dataset.cargado = "1";
      ok();
    });
    s.addEventListener("error", () => {
      // Sin quitarlo, el reintento encontraría el <script> fallido y esperaría
      // para siempre un load que no llega.
      s.remove();
      mal(new Error(`No se pudo cargar ${src}`));
    });
    if (!existente) {
      s.src = src;
      document.head.appendChild(s);
    }
  });
}

// index.js carga environments.js por su cuenta; si se dispara `load` antes de
// que exista getEnvJson, PLUX inyecta el botón tarde y sin su manejador de clic.
async function esperarEntornoPlux(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (typeof (window as any).getEnvJson === "function") return;
    await new Promise((ok) => setTimeout(ok, 50));
  }
  throw new Error("PLUX no terminó de cargar");
}

// Detecta si PLUX ya pintó visible su ventana/iframe de tarjeta en el DOM.
function existeModalPluxVisible(): boolean {
  if (typeof document === "undefined") return false;
  const modalOficial = document.getElementById("paybox_modal");
  if (modalOficial?.classList.contains("paybox_modal--active")) {
    return true;
  }
  const candidatos = document.querySelectorAll<HTMLElement>(
    'iframe[src*="pagoplux" i], iframe[src*="paybox" i], #modalPaybox, .pbox-modal, [id*="paybox" i]:not(#ButtonPaybox)'
  );
  for (const el of candidatos) {
    const style = window.getComputedStyle(el);
    if (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      el.offsetWidth > 0 &&
      el.offsetHeight > 0
    ) {
      return true;
    }
  }
  return false;
}

// Traza del navegador en comun_auditoria.aud_traza (TRQ-040). Sin await: el
// pago no espera a la traza, y si falla da igual.
function trazaNavegador(
  negocio: string,
  paso: string,
  nivel: "INFO" | "AVISO" | "ERROR",
  correlacion: string | null,
  mensaje?: string | null,
  detalle?: Record<string, unknown>,
  duracionMs?: number,
) {
  void registrarTrazaClienteAction({
    flujo: "PAGO_PLUX",
    paso: `cliente.${paso}`,
    nivel,
    negocio,
    correlacion,
    mensaje: mensaje ?? undefined,
    detalle,
    duracionMs,
  }).catch(() => {});
}

export function BotonPagoPlux({
  negocio,
  varianteId,
  proformaId,
  tokenAprobacion,
  respaldoFirmado,
  modalidadCobro = "TOTAL_100",
  pagador,
  ambiente,
  alPagoAprobado,
  alCambiarFase,
  alErrorPago,
  etiqueta,
  autoIniciar = false,
  autoAbrirModal = false,
  omitirFacturaAutomatica = false,
}: Props) {
  const [fase, setFase] = useState<Fase>(autoIniciar ? "preparando" : "inicio");
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [abriendoFormulario, setAbriendoFormulario] = useState<boolean>(false);
  const [iframeListo, setIframeListo] = useState<boolean>(false);
  const identificador = useRef<string | null>(null);
  const resuelto = useRef(false);
  const motivo = useRef<string | null>(null);
  const faseRef = useRef<Fase>(autoIniciar ? "preparando" : "inicio");
  const iframeListoRef = useRef<boolean>(false);
  const ambienteEfectivoRef = useRef<string>(ambiente);
  const autoIniciadoRef = useRef(false);
  const autoAbiertoRef = useRef(false);
  const esperaModalTimerRef = useRef<number | null>(null);
  const inicioRef = useRef<number>(0);
  const traza = (
    paso: string,
    nivel: "INFO" | "AVISO" | "ERROR",
    mensajeTraza?: string | null,
    detalle?: Record<string, unknown>,
  ) =>
    trazaNavegador(
      negocio,
      paso,
      nivel,
      identificador.current,
      mensajeTraza,
      { ambiente, fase: faseRef.current, ...detalle },
      inicioRef.current ? Date.now() - inicioRef.current : undefined,
    );

  faseRef.current = fase;
  iframeListoRef.current = iframeListo;

  const avisarError = useRef(alErrorPago);
  avisarError.current = alErrorPago;

  const reportarErrorPlux = (
    codigo: string,
    mensajeUsuario: string,
    detalleTecnico: string,
    faseDestino: "error" | "rechazado" = "error"
  ) => {
    traza(`error.${codigo.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40)}`, faseDestino === "rechazado" ? "AVISO" : "ERROR", detalleTecnico, {
      codigo,
      mensaje_usuario: mensajeUsuario,
    });
    limpiarEsperaModal();
    setAbriendoFormulario(false);
    setFase(faseDestino);
    setMensaje(mensajeUsuario);
    avisarError.current?.({ codigo, mensajeUsuario, detalleTecnico });
  };

  const limpiarEsperaModal = () => {
    if (esperaModalTimerRef.current !== null && typeof window !== "undefined") {
      window.clearInterval(esperaModalTimerRef.current);
      esperaModalTimerRef.current = null;
    }
  };

  const iniciarEsperaAperturaFormulario = () => {
    if (typeof window === "undefined") return;
    limpiarEsperaModal();
    setAbriendoFormulario(true);
    let ticks = 0;
    // 120 * 150ms = 18 segundos: en Sandbox (apipre.pagoplux.com) y red móvil
    // las dos llamadas secuenciales (session/token + getEstablishmentByEmail)
    // pueden tardar >10s en arranque en frío de AWS Lambda.
    esperaModalTimerRef.current = window.setInterval(() => {
      ticks += 1;
      if (existeModalPluxVisible()) {
        limpiarEsperaModal();
        setAbriendoFormulario(false);
        return;
      }
      if (faseRef.current !== "listo") {
        limpiarEsperaModal();
        setAbriendoFormulario(false);
        return;
      }
      if (ticks >= 120) {
        reportarErrorPlux(
          "PLUX_MODAL_NO_ABRIO",
          "No se pudo abrir la ventana segura de pago con tarjeta (PLUX). Puedes pagar por Transferencia / DeUna o escribirnos por WhatsApp.",
          `La ventana de Paybox PLUX (${ambienteEfectivoRef.current}) no se abrió tras 18s al pulsar Pagar ahora.`,
          "error"
        );
      }
    }, 150);
  };

  const avisar = useRef(alCambiarFase);
  avisar.current = alCambiarFase;
  useEffect(() => {
    avisar.current?.(fase, mensaje, motivo.current);
  }, [fase, mensaje]);

  // Escucha los mensajes postMessage del iframe de PLUX (buttonVisible, modalOpen,
  // modalclose y errores internos) para evitar condiciones de carrera en móvil
  // (donde pulsar #pay antes de que el iframe monte su listener pierde el postMessage).
  useEffect(() => {
    if (fase !== "listo" || typeof window === "undefined") return;

    const manejarMensajePlux = (ev: MessageEvent) => {
      if (!/^https:\/\/([a-z0-9-]+\.)?pagoplux\.com$/i.test(ev.origin)) return;
      const d = ev.data;
      if (!d || typeof d !== "object") return;

      if (d.modal === "buttonVisible") {
        iframeListoRef.current = true;
        setIframeListo(true);
      }
      if (d.modal === "modalOpen") {
        iframeListoRef.current = true;
        setIframeListo(true);
        limpiarEsperaModal();
        setAbriendoFormulario(false);
      }
      if (d.modal === "modalclose") {
        limpiarEsperaModal();
        setAbriendoFormulario(false);
      }
      if (d.error && !resuelto.current && faseRef.current === "listo") {
        const msgPlux = String(d.error?.message || d.error?.description || d.error || "").trim();
        if (msgPlux) {
          reportarErrorPlux(
            "PLUX_IFRAME_ERROR",
            `No se pudo iniciar el pago con tarjeta (${msgPlux}). Puedes pagar por Transferencia / DeUna o escribirnos por WhatsApp.`,
            `Iframe Paybox reportó error: ${msgPlux}`,
            "error"
          );
        }
      }
    };

    window.addEventListener("message", manejarMensajePlux);
    return () => {
      window.removeEventListener("message", manejarMensajePlux);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase]);

  // Intercepta errores XHR/CORS y respuestas JSON con code !== 0 del script oficial
  // de PLUX (que usa jQuery.ajax) para que nunca quede un fallo silencioso.
  useEffect(() => {
    if (fase !== "listo" || typeof window === "undefined") return;
    const jq = (window as any).jQuery;
    if (!jq) return;

    const manejarAjaxError = (
      _evt: unknown,
      jqXHR: { status?: number; statusText?: string; responseText?: string } | undefined,
      settings: { url?: string } | undefined,
      thrownError: string | undefined
    ) => {
      const url = String(settings?.url || "");
      if (!/pagoplux|paybox|getEstablishmentByEmail|session\/token/i.test(url)) return;
      if (resuelto.current || faseRef.current !== "listo") return;

      const status = Number(jqXHR?.status ?? 0);
      const urlSinQuery = url.split("?")[0] ?? url;
      const endpointCorto = urlSinQuery.split("/").slice(-2).join("/") || url;
      const detalle =
        status === 0
          ? `CORS/red bloqueada en ${endpointCorto} (ambiente: ${ambienteEfectivoRef.current})`
          : `HTTP ${status} (${thrownError || jqXHR?.statusText || "error"}) en ${endpointCorto} (ambiente: ${ambienteEfectivoRef.current})`;

      reportarErrorPlux(
        status === 0 ? "PLUX_XHR_CORS" : `PLUX_XHR_${status}`,
        "La pasarela de tarjetas PLUX presentó un error de conexión en este momento. Puedes pagar al instante por Transferencia / DeUna o contactarnos por WhatsApp.",
        detalle,
        "error"
      );
    };

    const manejarAjaxSuccess = (
      _evt: unknown,
      _jqXHR: unknown,
      settings: { url?: string } | undefined,
      dataResp: { code?: number; description?: string; status?: string } | undefined
    ) => {
      const url = String(settings?.url || "");
      if (!/pagoplux|paybox|getEstablishmentByEmail|session\/token/i.test(url)) return;
      if (resuelto.current || faseRef.current !== "listo") return;
      if (dataResp && typeof dataResp.code === "number" && dataResp.code !== 0) {
        const desc = String(dataResp.description || dataResp.status || "Comercio no habilitado").trim();
        const urlSinQuery = url.split("?")[0] ?? url;
        const endpointCorto = urlSinQuery.split("/").slice(-2).join("/") || url;
        reportarErrorPlux(
          `PLUX_API_${dataResp.code}`,
          `La pasarela PLUX no pudo validar el comercio (${desc}). Puedes pagar al instante por Transferencia / DeUna o escribirnos por WhatsApp.`,
          `Respuesta PLUX code=${dataResp.code} (${desc}) en ${endpointCorto} (ambiente: ${ambienteEfectivoRef.current})`,
          "error"
        );
      }
    };

    jq(document).on("ajaxError.ecoPlux", manejarAjaxError);
    jq(document).on("ajaxSuccess.ecoPlux", manejarAjaxSuccess);
    return () => {
      try {
        jq(document).off("ajaxError.ecoPlux", manejarAjaxError);
        jq(document).off("ajaxSuccess.ecoPlux", manejarAjaxSuccess);
      } catch {
        // Ignorar si jQuery ya no está disponible
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, ambiente]);

  // Con #ButtonPaybox ya en el DOM se limpia cualquier residuo previo y se dispara
  // el `load` que espera PLUX para inyectar un único #pay + #paybox_modal/#iframePaybox.
  // También se espera a que #iframePaybox cargue antes de habilitar el clic o auto-abrir.
  useEffect(() => {
    if (fase !== "listo") {
      limpiarEsperaModal();
      setAbriendoFormulario(false);
      setIframeListo(false);
      iframeListoRef.current = false;
      return;
    }

    setIframeListo(false);
    iframeListoRef.current = false;

    const contenedorInicial = document.getElementById("ButtonPaybox");
    const forzarBotonesTipoButton = () => {
      const raiz = document.getElementById("ButtonPaybox");
      if (!raiz) return;
      const botones = raiz.querySelectorAll<HTMLButtonElement>("button");
      for (const btn of botones) {
        if (btn.getAttribute("type") !== "button") {
          btn.setAttribute("type", "button");
        }
      }
    };
    let observerPaybox: MutationObserver | null = null;
    if (contenedorInicial) {
      contenedorInicial.innerHTML = "";
      observerPaybox = new MutationObserver(() => {
        forzarBotonesTipoButton();
      });
      observerPaybox.observe(contenedorInicial, { childList: true, subtree: true });
    }
    (window as any).jQuery?.(window).trigger("load");
    forzarBotonesTipoButton();

    let iframeLoadHandler: (() => void) | null = null;
    let iframeEl: HTMLIFrameElement | null = null;
    let respaldoListoTimer: number | null = null;
    let postLoadTimer: number | null = null;
    let enlazarTimer: number | null = null;

    const marcarIframeListo = () => {
      if (iframeListoRef.current) return;
      iframeListoRef.current = true;
      setIframeListo(true);
    };

    const enlazarIframe = () => {
      const iframe = document.getElementById("iframePaybox") as HTMLIFrameElement | null;
      if (!iframe) return false;
      iframeEl = iframe;
      iframeLoadHandler = () => {
        postLoadTimer = window.setTimeout(marcarIframeListo, 250);
      };
      iframe.addEventListener("load", iframeLoadHandler, { once: true });
      return true;
    };

    if (!enlazarIframe()) {
      enlazarTimer = window.setTimeout(enlazarIframe, 120);
    }
    // Respaldo de seguridad si el navegador no propaga `buttonVisible` ni `load`
    respaldoListoTimer = window.setTimeout(marcarIframeListo, 4500);

    let intervaloAuto: number | null = null;
    if (autoAbrirModal && !autoAbiertoRef.current) {
      setAbriendoFormulario(true);
      let intentos = 0;
      intervaloAuto = window.setInterval(() => {
        intentos += 1;
        const contenedor = document.getElementById("ButtonPaybox");
        const botonInyectado = contenedor?.querySelector<HTMLElement>(
          "#pay, .paybox_modal__trigger"
        );
        if (botonInyectado && (iframeListoRef.current || intentos >= 35)) {
          if (intervaloAuto !== null) window.clearInterval(intervaloAuto);
          autoAbiertoRef.current = true;
          botonInyectado.click();
          iniciarEsperaAperturaFormulario();
          return;
        }
        if (intentos >= 50) {
          if (intervaloAuto !== null) window.clearInterval(intervaloAuto);
          setAbriendoFormulario(false);
        }
      }, 100);
    }

    return () => {
      if (observerPaybox) observerPaybox.disconnect();
      if (intervaloAuto !== null) window.clearInterval(intervaloAuto);
      if (enlazarTimer !== null) window.clearTimeout(enlazarTimer);
      if (respaldoListoTimer !== null) window.clearTimeout(respaldoListoTimer);
      if (postLoadTimer !== null) window.clearTimeout(postLoadTimer);
      if (iframeEl && iframeLoadHandler) {
        iframeEl.removeEventListener("load", iframeLoadHandler);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, autoAbrirModal]);

  // Si cambian los datos de facturación o modalidad con el botón ya preparado,
  // el pago preparado lleva los viejos: se vuelve a empezar.
  const claveDatos = JSON.stringify([varianteId, proformaId, tokenAprobacion, modalidadCobro, pagador]);
  useEffect(() => {
    autoIniciadoRef.current = false;
    autoAbiertoRef.current = false;
    setFase((f) => (f === "listo" ? "inicio" : f));
  }, [claveDatos]);

  useEffect(() => {
    if (!autoIniciar || autoIniciadoRef.current) return;
    if (fase !== "inicio" && fase !== "preparando") return;
    autoIniciadoRef.current = true;
    void preparar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoIniciar, fase, claveDatos]);

  // Al desmontar se quitan los globales (data lleva los datos del pagador):
  // el siguiente checkout empieza limpio.
  useEffect(
    () => () => {
      resuelto.current = true;
      limpiarEsperaModal();
      delete (window as any).onAuthorize;
      delete (window as any).data;
    },
    [],
  );

  async function esperarWebhook(id: string) {
    for (let i = 0; i < ESPERA_INTENTOS && !resuelto.current; i++) {
      await new Promise((ok) => setTimeout(ok, ESPERA_MS));
      const r = await consultarPagoPluxAction(id);
      if (!r.ok || r.data.estado === "PENDIENTE") continue;
      resuelto.current = true;
      traza("webhook_respondio", r.data.estado === "APROBADO" ? "INFO" : "AVISO", null, {
        estado: r.data.estado,
        motivo: r.data.motivo,
        consultas: i + 1,
      });
      if (r.data.estado === "APROBADO") {
        setFase("aprobado");
        alPagoAprobado(id, r.data);
      } else {
        motivo.current = r.data.motivo;
        const msgRechazo =
          r.data.motivo === "MONTO_DISTINTO"
            ? "PLUX informó un monto distinto al del pedido. No se activó nada; el equipo lo revisará."
            : "PLUX no aprobó el pago. No se te cobró; puedes intentarlo de nuevo, pagar por transferencia o escribirnos por WhatsApp.";
        reportarErrorPlux(
          r.data.motivo || "PLUX_RECHAZADO",
          msgRechazo,
          `Webhook PLUX devolvió estado ${r.data.estado} (motivo: ${r.data.motivo || "rechazado"})`,
          "rechazado"
        );
      }
      return;
    }
    if (!resuelto.current) {
      // Sin botón de reintentar: el banco ya aprobó y otro intento cobraría dos veces.
      traza("sin_confirmar", "ERROR", `Ni la acción de confirmar ni el webhook confirmaron el pago en ${(ESPERA_MS * ESPERA_INTENTOS) / 1000} s`);
      setFase("sin_confirmar");
      setMensaje("El banco aprobó el pago, pero PLUX aún no lo confirma. Tu plan se activará en cuanto llegue la confirmación.");
    }
  }

  async function preparar() {
    inicioRef.current = Date.now();
    // Un reintento no debe heredar el identificador del intento anterior en sus trazas.
    identificador.current = null;
    autoAbiertoRef.current = false;
    setFase("preparando");
    setMensaje(null);
    motivo.current = null;
    const r = proformaId && tokenAprobacion
      ? await prepararPagoPluxProformaAction({
          negocio,
          proformaId,
          tokenAprobacion,
          respaldoFirmado,
          modalidadCobro,
          pagador,
        })
      : varianteId
        ? await prepararPagoPluxAction({ negocio, varianteId, pagador })
        : { ok: false as const, error: "Falta el producto o la proforma para iniciar el pago." };
    if (!r.ok) {
      reportarErrorPlux("PLUX_PREPARAR_ERROR", r.error, `Error en prepararPagoPlux: ${r.error}`, "error");
      return;
    }
    identificador.current = r.data.identificador;
    resuelto.current = false;

    const w = window as any;
    // El script de PLUX lee `data` cada vez que se abre el modal.
    w.data = r.data.paybox;
    w.onAuthorize = async (respuesta: unknown) => {
      const resp = (respuesta ?? {}) as Record<string, unknown>;
      // Solo estado y nombres de campos: el resto lo guarda la acción de confirmar.
      const resumenRespuesta = { status: resp.status ?? null, claves: Object.keys(resp).slice(0, 30) };
      // Al cerrar el modal llega un "failed" con "Paybox cerrado" aunque el pago haya salido bien.
      if (!respuestaExitosa(respuesta)) {
        if (resuelto.current) return;
        const desc = String(
          (respuesta as { description?: unknown; message?: unknown } | null)?.description ??
            (respuesta as { message?: unknown } | null)?.message ??
            ""
        ).trim();
        if (!desc || /cerrad|closed|cancel/i.test(desc)) {
          traza("modal_cerrado", "INFO", desc || null, resumenRespuesta);
        }
        if (desc && !/cerrad|closed|cancel/i.test(desc)) {
          reportarErrorPlux(
            "PLUX_AUTORIZACION_FALLIDA",
            `No se pudo completar el pago con tarjeta (${desc}). Puedes pagar por Transferencia / DeUna o contactarnos por WhatsApp.`,
            `onAuthorize PLUX falló: ${desc}`,
            "rechazado"
          );
        }
        return;
      }
      if (!identificador.current || resuelto.current) return;
      const idActual = identificador.current;
      traza("autorizado", "INFO", null, resumenRespuesta);
      setFase("esperando");

      try {
        // Cumplimiento PCI-DSS SAQ-A: limpiamos variables globales del SDK y enviamos
        // al servidor únicamente metadatos no-PCI de trazabilidad (sin cardInfo/PAN/CVV).
        delete (window as any).data;
        const respuestaSanitizada = sanitizarRespuestaPluxNoPci(respuesta);
        const attr = leerAtribucionNavegador(negocio);
        const conf = await confirmarPagoPluxAction({
          negocio,
          identificador: idActual,
          respuestaPaybox: respuestaSanitizada,
          tokenAprobacion,
          pagador,
          modalidadCobro,
          omitirFacturaAutomatica,
          atribucion: {
            fbc: attr.fbc,
            fbp: attr.fbp,
            eventSourceUrl: typeof window !== "undefined" ? window.location.href : undefined,
          },
        });
        if (conf.ok && conf.data.estado === "APROBADO") {
          resuelto.current = true;
          delete (window as any).onAuthorize;
          traza("aprobado", "INFO");
          setFase("aprobado");
          alPagoAprobado(idActual, conf.data);
          return;
        }
        traza("confirmar_sin_aprobar", "AVISO", conf.ok ? `estado ${conf.data.estado}` : conf.error);
      } catch (e) {
        // Si falla la acción inmediata, continúa esperando por polling del webhook
        traza("confirmar_fallo", "AVISO", e instanceof Error ? e.message : String(e));
      }

      esperarWebhook(idActual);
    };

    const ambienteEfectivo = r.data.paybox.PayboxProduction ? "PRODUCCION" : "PRUEBAS";
    ambienteEfectivoRef.current = ambienteEfectivo;

    try {
      await cargarScript(SCRIPT_JQUERY);
      await cargarScript(SCRIPT_PAYBOX[ambienteEfectivo]);
      await esperarEntornoPlux();
      traza("listo", "INFO");
      setFase("listo");
    } catch (e: any) {
      const msg = e?.message || "No se pudo cargar la pasarela PLUX.";
      reportarErrorPlux("PLUX_SCRIPT_ERROR", msg, `Error cargando scripts PLUX (${ambienteEfectivo}): ${msg}`, "error");
    }
  }

  const preparando = fase === "preparando";
  const conBoton = fase === "inicio" || fase === "error" || fase === "rechazado" || preparando;

  // Funciona tanto dentro del checkout modal (.ckt-velo) como en páginas autónomas (/proforma/[token], ModalCheckoutTinkay).
  return (
    <div
      className={`ckt-plux-zona${fase === "listo" && !iframeListo ? " plux-iframe-cargando" : ""}`}
      style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}
    >
      <style>{`
        @keyframes ecoPluxSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .ckt-plux-zona .ckt-girar { animation: ecoPluxSpin 0.9s linear infinite; }
        .ckt-plux-zona #ButtonPaybox { display: flex; justify-content: center; width: 100%; margin-top: 4px; }
        .ckt-plux-zona.plux-iframe-cargando #ButtonPaybox #pay,
        .ckt-plux-zona.plux-iframe-cargando #ButtonPaybox .paybox_modal__trigger {
          pointer-events: none;
          opacity: 0.6;
        }
      `}</style>
      {conBoton && (
        <button
          type="button"
          className="ckt-btn ckt-btn-primario"
          onClick={preparar}
          disabled={preparando}
          style={{
            width: "100%",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            padding: "13px 20px",
            borderRadius: "12px",
            border: "none",
            background: preparando ? "var(--cf-9ca3af, #9CA3AF)" : "linear-gradient(135deg, #2D4A3E 0%, #1F352C 100%)",
            color: "#FFFFFF",
            fontWeight: 700,
            fontSize: "0.95rem",
            cursor: preparando ? "wait" : "pointer",
            boxShadow: "0 4px 14px rgba(31, 53, 44, 0.22)",
          }}
        >
          {preparando ? <RefreshCw size={18} className="ckt-girar" /> : <Lock size={18} />}
          {preparando ? "Conectando con PLUX…" : fase === "inicio" ? etiqueta ?? "Pagar con PLUX" : "Reintentar"}
        </button>
      )}

      {fase === "listo" && abriendoFormulario && (
        <div
          role="status"
          aria-live="polite"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "9px",
            padding: "12px 14px",
            borderRadius: "12px",
            background: "var(--cf-f0fdf4, #F0FDF4)",
            border: "1px solid #86EFAC",
            color: "var(--ct-166534, #166534)",
            fontSize: "0.85rem",
            fontWeight: 700,
          }}
        >
          <RefreshCw size={17} className="ckt-girar" />
          <span>Abriendo formulario seguro de PLUX…</span>
        </div>
      )}

      {fase === "listo" && !abriendoFormulario && (
        <p
          className="ckt-nota"
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: "10px",
            background: "var(--cf-f0fdf4, #F0FDF4)",
            border: "1px solid var(--cb-bbf7d0, #BBF7D0)",
            color: "var(--ct-166534, #166534)",
            fontSize: "0.83rem",
            fontWeight: 600,
            textAlign: "center",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "7px",
          }}
        >
          {!iframeListo && <RefreshCw size={15} className="ckt-girar" />}
          <span>
            {iframeListo
              ? "Pulsa el botón oficial de PLUX abajo para ingresar tu tarjeta."
              : "Inicializando pasarela segura de PLUX…"}
          </span>
        </p>
      )}

      {fase === "esperando" && (
        <p
          className="ckt-nota"
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: "10px",
            background: "var(--cf-eff6ff, #EFF6FF)",
            border: "1px solid var(--cb-bfdbfe, #BFDBFE)",
            color: "var(--ct-1e40af, #1E40AF)",
            fontSize: "0.83rem",
            fontWeight: 600,
            textAlign: "center",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
        >
          <RefreshCw size={16} className="ckt-girar" />
          <span>Verificando autorización bancaria con PLUX…</span>
        </p>
      )}

      {/* PLUX inyecta aquí su botón "Pagar ahora" y, al pulsarlo, su modal. */}
      {(fase === "listo" || fase === "esperando" || fase === "sin_confirmar") && (
        <div
          id="ButtonPaybox"
          onClickCapture={(e) => {
            const objetivo = e.target as HTMLElement | null;
            if (!objetivo?.closest("#pay, .paybox_modal__trigger")) return;
            if (fase === "listo") {
              iniciarEsperaAperturaFormulario();
            }
          }}
        />
      )}

      {mensaje && (fase === "error" || fase === "rechazado" || fase === "sin_confirmar") && (
        <p
          className="ckt-error"
          role="alert"
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: "10px",
            background: "var(--cf-fef2f2, #FEF2F2)",
            border: "1px solid var(--cb-fecaca, #FECACA)",
            color: "var(--ct-b91c1c, #B91C1C)",
            fontSize: "0.82rem",
            fontWeight: 600,
          }}
        >
          {mensaje}
        </p>
      )}
    </div>
  );
}
