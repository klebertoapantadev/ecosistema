// Registro de fallas de la IA y aviso a los administradores (solo servidor).
//
// No es un archivo "use server": lo usan las acciones del panel y el webhook de WhatsApp
// para traducir el error técnico de ARIA (ej. «litellm.APIError … available credits»)
// a una alerta clara, registrarla en `cfg_negocio.estado_ia` y, cuando es una falla
// nueva, mandar push + campana a los administradores para que la resuelvan rápido.

import { clasificarFallaIa, type FallaIa } from "@eco/agentes-ia";

/** Lo que el panel necesita mostrar de una falla (sin datos internos). */
export interface FallaIaResumen {
  tipo: FallaIa["tipo"];
  titulo: string;
  queHacer: string;
  mientrasTanto: string;
  enlace?: string;
  enlaceTexto?: string;
  detalle: string;
  afectaATodos: boolean;
}

export function resumirFallaIa(falla: FallaIa): FallaIaResumen {
  return {
    tipo: falla.tipo,
    titulo: falla.titulo,
    queHacer: falla.queHacer,
    mientrasTanto: falla.mientrasTanto,
    enlace: falla.enlace,
    enlaceTexto: falla.enlaceTexto,
    detalle: falla.detalle,
    afectaATodos: falla.afectaATodos,
  };
}

/** Estado guardado en `cfg_negocio.cfg_detalle_configuracion->'estado_ia'`. */
export interface EstadoIaRegistrado {
  tipo: FallaIa["tipo"];
  titulo: string;
  queHacer: string;
  mientrasTanto?: string;
  enlace?: string | null;
  enlaceTexto?: string | null;
  detalle?: string;
  origen?: string;
  origenes?: string[];
  primeraVez?: string;
  ultimaVez?: string;
  ocurrencias?: number;
  resueltoEn?: string | null;
  resueltoPor?: string | null;
}

/**
 * Clasifica el error y, si es una falla general (sin créditos, clave inválida, servicio caído…),
 * la registra. Si es nueva, avisa a los administradores por push y campana.
 * Nunca lanza: una alerta que falla no debe romper el flujo que la llamó.
 */
export async function registrarFallaIaServidor(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any;
  negocio: string;
  error: unknown;
  /** Dónde ocurrió: "whatsapp", "inventario_fotos", "prueba_conexion"… */
  origen: string;
  tokenWebhook?: string | null;
}): Promise<{ falla: FallaIa; nueva: boolean; registrada: boolean }> {
  const falla = clasificarFallaIa(params.error);
  if (!falla.afectaATodos || !params.supabase) {
    return { falla, nueva: false, registrada: false };
  }
  try {
    const { data, error } = await params.supabase.schema("comun_comercio").rpc("com_fn_registrar_falla_ia", {
      p_negocio: params.negocio,
      p_tipo: falla.tipo,
      p_titulo: falla.titulo,
      p_que_hacer: falla.queHacer,
      p_mientras_tanto: falla.mientrasTanto,
      p_enlace: falla.enlace ?? null,
      p_enlace_texto: falla.enlaceTexto ?? null,
      p_detalle: falla.detalle,
      p_origen: params.origen,
      p_token_webhook: params.tokenWebhook ?? null,
    });
    if (error || !data?.ok) {
      return { falla, nueva: false, registrada: false };
    }
    const nueva = Boolean(data.nueva);
    if (nueva) {
      await avisarAdministradoresFallaIa({
        supabase: params.supabase,
        negocio: params.negocio,
        falla,
        origen: params.origen,
        tokenWebhook: params.tokenWebhook ?? null,
      });
    }
    return { falla, nueva, registrada: true };
  } catch {
    return { falla, nueva: false, registrada: false };
  }
}

/** Marca la IA como funcionando otra vez (no escribe nada si no había falla abierta). */
export async function marcarIaFuncionandoServidor(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any;
  negocio: string;
  motivo?: string;
  tokenWebhook?: string | null;
}): Promise<boolean> {
  try {
    const { data, error } = await params.supabase.schema("comun_comercio").rpc("com_fn_marcar_ia_resuelta", {
      p_negocio: params.negocio,
      p_motivo: params.motivo ?? null,
      p_token_webhook: params.tokenWebhook ?? null,
    });
    return !error && Boolean(data?.resuelta);
  } catch {
    return false;
  }
}

const ORIGENES_LEGIBLES: Record<string, string> = {
  whatsapp: "Carolina en WhatsApp",
  inventario_fotos: "conteo del inventario por fotos",
  prueba_conexion: "prueba de conexión",
};

export function nombreOrigenFallaIa(origen: string): string {
  return ORIGENES_LEGIBLES[origen] ?? origen;
}

/** Push nativo + campana a los administradores del negocio (una vez por falla nueva). */
async function avisarAdministradoresFallaIa(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any;
  negocio: string;
  falla: FallaIa;
  origen: string;
  tokenWebhook: string | null;
}): Promise<void> {
  try {
    const esquema = params.supabase.schema("comun_comercio");
    const { data: ctx } = await esquema.rpc("com_fn_push_obtener_contexto_envio_staff_v2", {
      p_negocio: params.negocio,
      p_token_webhook: params.tokenWebhook,
      p_excluir_usuario_id: null,
      p_solo_ventas: false,
      p_solo_admins: true,
      p_solo_usuario_id: null,
    });
    if (!ctx?.ok) return;

    const titulo = `⚠️ IA detenida: ${params.falla.titulo}`;
    const cuerpo = `${params.falla.queHacer} (Detectado en: ${nombreOrigenFallaIa(params.origen)}.)`;
    const html =
      `<p><strong>La IA dejó de funcionar:</strong> ${escaparHtml(params.falla.titulo)}.</p>` +
      `<p><strong>Qué hacer:</strong> ${escaparHtml(params.falla.queHacer)}</p>` +
      `<p><strong>Mientras tanto:</strong> ${escaparHtml(params.falla.mientrasTanto)}</p>` +
      (params.falla.enlace && /^https?:\/\//.test(params.falla.enlace)
        ? `<p><a href="${escaparHtml(params.falla.enlace)}" target="_blank" rel="noopener">${escaparHtml(
            params.falla.enlaceTexto || params.falla.enlace
          )}</a></p>`
        : "");
    const marca = Date.now().toString(36);
    const urlPanel = "/panel";

    const suscripciones: Array<{ usuarioId: string; endpoint: string; p256dh: string; auth: string }> =
      Array.isArray(ctx.suscripciones) ? ctx.suscripciones : [];
    const vapidPub = String(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || ctx.vapidPublicKey || ""
    ).trim();
    const vapidPriv = String(process.env.VAPID_PRIVATE_KEY || ctx.vapidPrivateKey || "").trim();

    if (vapidPub && vapidPriv && suscripciones.length > 0) {
      const { enviarNotificacionWebPushNativa } = await import("@eco/notificaciones/web-push-nativo");
      await Promise.allSettled(
        suscripciones.map(async (sub) => {
          const notId = `inapp-falla-ia-${marca}-${String(sub.usuarioId || "").slice(0, 8)}`;
          const res = await enviarNotificacionWebPushNativa(
            { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
            {
              title: titulo,
              body: cuerpo.slice(0, 170),
              url: `${urlPanel}?not_id=${encodeURIComponent(notId)}`,
              notId,
              negocio: params.negocio,
              tag: `falla-ia-${params.negocio}`,
              icon: "/icons/icon-192.png",
              badge: "/icons/icon-192.png",
              renotify: true,
            },
            { publicKey: vapidPub, privateKey: vapidPriv }
          );
          if (res.suscripcionExpirada) {
            await esquema
              .rpc("com_fn_push_desactivar_suscripcion", { p_negocio: params.negocio, p_endpoint: sub.endpoint })
              .then(
                () => undefined,
                () => undefined
              );
          }
        })
      );
    }

    const miembros: Array<{ usuarioId: string }> = Array.isArray(ctx.miembros) ? ctx.miembros : [];
    if (miembros.length > 0) {
      const { persistirNotificacionesInternasResiliente } = await import("@eco/notificaciones/notificar-usuario");
      await persistirNotificacionesInternasResiliente(
        params.negocio,
        miembros.flatMap((m) => {
          const ref = `falla-ia-${marca}-${String(m.usuarioId).slice(0, 8)}`;
          return [
            {
              usuarioId: m.usuarioId,
              negocioCode: params.negocio.toUpperCase(),
              canal: "IN_APP" as const,
              titulo,
              contenidoHtml: html,
              urlAccion: urlPanel,
              claveReferencia: `inapp-${ref}`,
            },
            {
              usuarioId: m.usuarioId,
              negocioCode: params.negocio.toUpperCase(),
              canal: "PUSH" as const,
              titulo,
              contenidoHtml: cuerpo,
              urlAccion: urlPanel,
              claveReferencia: `push-${ref}`,
            },
          ];
        })
      );
    }
  } catch {
    // El aviso es secundario: nunca interrumpir el flujo que detectó la falla.
  }
}

function escaparHtml(t: string): string {
  return String(t || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
