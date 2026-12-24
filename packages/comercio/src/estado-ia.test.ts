import { describe, expect, it, vi } from "vitest";
import { registrarFallaIaServidor, resumirFallaIa } from "./estado-ia";

function supabaseFalso(respuestas: Record<string, { data?: unknown; error?: unknown }>) {
  const llamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    llamadas.push({ fn, args });
    return respuestas[fn] ?? { data: null, error: null };
  });
  return { supabase: { schema: () => ({ rpc }) }, llamadas };
}

const ERROR_CREDITOS =
  "Error interno del servidor: litellm.APIError: APIError: OpenAIException - This request's maximum cost exceeds your available credits. Add credits, or lower max_tokens or prompt size.";

describe("registrarFallaIaServidor", () => {
  it("registra la falta de créditos y avisa a los administradores solo si es nueva", async () => {
    const { supabase, llamadas } = supabaseFalso({
      com_fn_registrar_falla_ia: { data: { ok: true, nueva: true } },
      com_fn_push_obtener_contexto_envio_staff_v2: { data: { ok: true, miembros: [], suscripciones: [] } },
    });
    const r = await registrarFallaIaServidor({
      supabase,
      negocio: "tinkay",
      error: new Error(ERROR_CREDITOS),
      origen: "inventario_fotos",
    });
    expect(r.falla.tipo).toBe("SIN_CREDITOS");
    expect(r.registrada).toBe(true);
    expect(r.nueva).toBe(true);
    const reg = llamadas.find((l) => l.fn === "com_fn_registrar_falla_ia")!;
    expect(reg.args.p_tipo).toBe("SIN_CREDITOS");
    expect(reg.args.p_origen).toBe("inventario_fotos");
    const push = llamadas.find((l) => l.fn === "com_fn_push_obtener_contexto_envio_staff_v2")!;
    expect(push.args.p_solo_admins).toBe(true);
  });

  it("no vuelve a avisar si la falla ya estaba abierta", async () => {
    const { supabase, llamadas } = supabaseFalso({
      com_fn_registrar_falla_ia: { data: { ok: true, nueva: false } },
    });
    const r = await registrarFallaIaServidor({
      supabase,
      negocio: "tinkay",
      error: ERROR_CREDITOS,
      origen: "whatsapp",
      tokenWebhook: "tok",
    });
    expect(r.nueva).toBe(false);
    expect(llamadas.map((l) => l.fn)).toEqual(["com_fn_registrar_falla_ia"]);
    expect(llamadas[0]!.args.p_token_webhook).toBe("tok");
  });

  it("no registra fallas pasajeras ni rompe si la RPC falla", async () => {
    const { supabase, llamadas } = supabaseFalso({});
    const pasajera = await registrarFallaIaServidor({ supabase, negocio: "tinkay", error: "429 Too Many Requests", origen: "whatsapp" });
    expect(pasajera.registrada).toBe(false);
    expect(llamadas).toHaveLength(0);

    const roto = supabaseFalso({ com_fn_registrar_falla_ia: { data: null, error: { message: "function does not exist" } } });
    const r = await registrarFallaIaServidor({ supabase: roto.supabase, negocio: "tinkay", error: ERROR_CREDITOS, origen: "whatsapp" });
    expect(r.registrada).toBe(false);
    expect(resumirFallaIa(r.falla).titulo).toMatch(/créditos/);
  });
});
