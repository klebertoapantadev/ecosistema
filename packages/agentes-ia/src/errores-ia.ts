// Clasificación de fallas de la IA (ARIA → LiteLLM → proveedor como OpenRouter).
//
// Los errores llegan como texto técnico, por ejemplo:
//   "litellm.APIError: APIError: OpenAIException - This request's maximum cost exceeds
//    your available credits. Add credits, or lower max_tokens or prompt size."
// Este módulo los traduce a algo que el equipo entienda y pueda resolver rápido:
// qué pasó, qué hacer y dónde hacerlo. No depende de Supabase ni de Next.

export type TipoFallaIa =
  | "SIN_CREDITOS"
  | "CLAVE_INVALIDA"
  | "LIMITE_USO"
  | "MODELO_NO_DISPONIBLE"
  | "TIEMPO_AGOTADO"
  | "SERVICIO_CAIDO"
  | "SIN_CONFIGURACION"
  | "DESCONOCIDO";

export interface FallaIa {
  tipo: TipoFallaIa;
  /** Frase corta para el encabezado de la alerta. */
  titulo: string;
  /** Qué hacer para solucionarlo (para el administrador). */
  queHacer: string;
  /** Qué puede hacer el equipo mientras tanto. */
  mientrasTanto: string;
  /** Página donde se soluciona (ej. recargar créditos). */
  enlace?: string;
  enlaceTexto?: string;
  /** Proveedor detectado en el mensaje (OpenRouter, OpenAI, Gemini, Anthropic…), si se reconoce. */
  proveedor?: string;
  /**
   * La falla afecta a todas las funciones de IA (Carolina, conteo por fotos…) hasta que
   * alguien la resuelva. Estas se registran como incidente y se avisa a los administradores.
   */
  afectaATodos: boolean;
  /** Mensaje técnico original, recortado. */
  detalle: string;
}

const ENLACE_CREDITOS_OPENROUTER = "https://openrouter.ai/settings/credits";
const ENLACE_CLAVES_OPENROUTER = "https://openrouter.ai/settings/keys";

function textoDeError(error: unknown): { texto: string; nombre: string; codigo: string } {
  if (error instanceof Error) {
    const codigo = String((error as { codigo?: unknown }).codigo ?? "");
    return { texto: error.message || String(error), nombre: error.name || "", codigo };
  }
  if (error && typeof error === "object") {
    const o = error as Record<string, unknown>;
    const texto = String(o.error ?? o.message ?? o.detail ?? JSON.stringify(o));
    return { texto, nombre: String(o.name ?? ""), codigo: String(o.codigo ?? o.code ?? "") };
  }
  return { texto: String(error ?? ""), nombre: "", codigo: "" };
}

function detectarProveedor(t: string): string | undefined {
  if (/openrouter/i.test(t)) return "OpenRouter";
  if (/anthropic|claude/i.test(t)) return "Anthropic";
  if (/gemini|generativelanguage|google/i.test(t)) return "Gemini";
  if (/openai|gpt-/i.test(t)) return "OpenAI";
  return undefined;
}

/**
 * Traduce cualquier error de la IA a una falla entendible.
 * Acepta un `Error`, un objeto `{ error }` de una RPC o el texto del mensaje.
 */
export function clasificarFallaIa(error: unknown): FallaIa {
  const { texto, nombre, codigo } = textoDeError(error);
  const t = texto.toLowerCase();
  const detalle = texto.replace(/\s+/g, " ").trim().slice(0, 400);
  const proveedor = detectarProveedor(texto);
  const base = { detalle, proveedor };

  // 1. Sin saldo / créditos (OpenRouter 402, LiteLLM budget, OpenAI insufficient_quota).
  if (
    /credit|insufficient[_ ]quota|exceeded your current quota|payment required|\b402\b|billing|budget (?:has been )?exceeded|max budget|maximum cost exceeds|can only afford|saldo insuficiente/.test(
      t
    )
  ) {
    return {
      ...base,
      tipo: "SIN_CREDITOS",
      titulo: "Se acabaron los créditos de la IA",
      queHacer:
        "Recarga saldo en la cuenta del proveedor de IA (OpenRouter → Credits). Si ARIA usa un límite de gasto en LiteLLM, súbelo. Después toca «Probar de nuevo».",
      mientrasTanto:
        "Carolina no responde en WhatsApp y el conteo por fotos no funciona: responde los chats a mano y cuenta el inventario con + y −.",
      enlace: ENLACE_CREDITOS_OPENROUTER,
      enlaceTexto: "Recargar créditos en OpenRouter",
      afectaATodos: true,
    };
  }

  // 2. Configuración faltante (Vault / variables de entorno).
  if (codigo === "SIN_CONFIGURACION_ARIA" || /sin credenciales activas de aria|faltan credenciales del agente aria|falta aplicar en supabase/.test(t)) {
    return {
      ...base,
      tipo: "SIN_CONFIGURACION",
      titulo: "La IA no está configurada",
      queHacer: "Revisa las credenciales del agente en Configuración → ARIA (/panel/aria).",
      mientrasTanto: "Responde los chats a mano y cuenta el inventario con + y −.",
      enlace: "/panel/aria",
      enlaceTexto: "Abrir configuración de ARIA",
      afectaATodos: true,
    };
  }

  // 3. Clave inválida o revocada.
  if (
    /invalid[_ ]api[_ ]key|incorrect api key|no auth credentials|api key (?:not valid|expired|revoked)|authentication(?:error| failed)|\b401\b|unauthorized|user not found|key (?:is )?disabled/.test(
      t
    )
  ) {
    return {
      ...base,
      tipo: "CLAVE_INVALIDA",
      titulo: "La clave de la IA no es válida o fue desactivada",
      queHacer:
        "Revisa la API key del proveedor (OpenRouter → Keys) y actualízala en ARIA. Después toca «Probar de nuevo».",
      mientrasTanto: "Responde los chats a mano y cuenta el inventario con + y −.",
      enlace: ENLACE_CLAVES_OPENROUTER,
      enlaceTexto: "Ver claves en OpenRouter",
      afectaATodos: true,
    };
  }

  // 4. Modelo no disponible / mal escrito.
  if (/no endpoints found|model[_ ]not[_ ]found|model .* (?:does not exist|not found|is not a valid)|not a valid model|unknown model|invalid model/.test(t)) {
    return {
      ...base,
      tipo: "MODELO_NO_DISPONIBLE",
      titulo: "El modelo de IA configurado no está disponible",
      queHacer: "Cambia el modelo del agente en ARIA por uno disponible en el proveedor.",
      mientrasTanto: "Responde los chats a mano y cuenta el inventario con + y −.",
      afectaATodos: true,
    };
  }

  // 5. Límite de solicitudes por minuto.
  if (/rate[_ ]?limit|too many requests|\b429\b|resource[_ ]exhausted/.test(t)) {
    return {
      ...base,
      tipo: "LIMITE_USO",
      titulo: "La IA recibió demasiadas solicitudes seguidas",
      queHacer: "Espera 1 o 2 minutos y vuelve a intentar. Si pasa seguido, sube el límite del plan en el proveedor.",
      mientrasTanto: "Vuelve a intentar en un momento.",
      afectaATodos: false,
    };
  }

  // 6. Tiempo de espera.
  if (nombre === "TimeoutError" || /timeout|timed out|tiempo de espera|aborted|statement timeout|canceling statement/.test(t)) {
    return {
      ...base,
      tipo: "TIEMPO_AGOTADO",
      titulo: "La IA tardó demasiado en responder",
      queHacer: "Vuelve a intentar. Si pasa seguido, revisa que el servidor de ARIA no esté saturado.",
      mientrasTanto: "Vuelve a intentar en un momento.",
      afectaATodos: false,
    };
  }

  // 7. Servicio caído / sin conexión.
  if (
    /\b50[0234]\b|bad gateway|service unavailable|gateway timeout|econnrefused|enotfound|fetch failed|network|overloaded|internal server error|error interno del servidor|connection (?:refused|reset)|could not connect/.test(
      t
    )
  ) {
    return {
      ...base,
      tipo: "SERVICIO_CAIDO",
      titulo: "El servicio de IA (ARIA) no responde",
      queHacer: "Revisa que el servidor de ARIA esté encendido y con internet, y vuelve a intentar en unos minutos.",
      mientrasTanto: "Responde los chats a mano y cuenta el inventario con + y −.",
      afectaATodos: true,
    };
  }

  return {
    ...base,
    tipo: "DESCONOCIDO",
    titulo: "La IA devolvió un error",
    queHacer: "Vuelve a intentar. Si se repite, revisa el detalle técnico con quien administra ARIA.",
    mientrasTanto: "Vuelve a intentar en un momento.",
    afectaATodos: false,
  };
}
