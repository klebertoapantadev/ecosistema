import { describe, expect, it } from "vitest";
import { clasificarFallaIa } from "./errores-ia";

describe("clasificarFallaIa", () => {
  it("reconoce la falta de créditos (mensaje real de LiteLLM/OpenRouter)", () => {
    const f = clasificarFallaIa(
      new Error(
        "Error interno del servidor: litellm.APIError: APIError: OpenAIException - This request's maximum cost exceeds your available credits. Add credits, or lower max_tokens or prompt size."
      )
    );
    expect(f.tipo).toBe("SIN_CREDITOS");
    expect(f.afectaATodos).toBe(true);
    expect(f.enlace).toContain("openrouter.ai");
    expect(f.titulo).toMatch(/créditos/);
  });

  it("reconoce el 402 clásico de OpenRouter", () => {
    const f = clasificarFallaIa(
      "OpenrouterException - This request requires more credits, or fewer max_tokens. You requested up to 4096 tokens, but can only afford 120."
    );
    expect(f.tipo).toBe("SIN_CREDITOS");
    expect(f.proveedor).toBe("OpenRouter");
  });

  it("reconoce clave inválida, límite, modelo, tiempo y caída", () => {
    expect(clasificarFallaIa("AuthenticationError: Invalid API key provided").tipo).toBe("CLAVE_INVALIDA");
    expect(clasificarFallaIa("429 Too Many Requests").tipo).toBe("LIMITE_USO");
    expect(clasificarFallaIa("No endpoints found for openai/gpt-9").tipo).toBe("MODELO_NO_DISPONIBLE");
    const timeout = new Error("The operation was aborted due to timeout");
    timeout.name = "TimeoutError";
    expect(clasificarFallaIa(timeout).tipo).toBe("TIEMPO_AGOTADO");
    expect(clasificarFallaIa("ARIA respondió HTTP 502").tipo).toBe("SERVICIO_CAIDO");
    expect(clasificarFallaIa("fetch failed").tipo).toBe("SERVICIO_CAIDO");
  });

  it("reconoce la falta de configuración y el objeto de error de una RPC", () => {
    expect(clasificarFallaIa({ ok: false, error: "Faltan credenciales del agente ARIA en Vault (/panel/aria)." }).tipo).toBe(
      "SIN_CONFIGURACION"
    );
    const e = Object.assign(new Error("x"), { codigo: "SIN_CONFIGURACION_ARIA" });
    expect(clasificarFallaIa(e).tipo).toBe("SIN_CONFIGURACION");
  });

  it("deja lo demás como desconocido, sin marcarlo como incidente general", () => {
    const f = clasificarFallaIa("algo raro");
    expect(f.tipo).toBe("DESCONOCIDO");
    expect(f.afectaATodos).toBe(false);
    expect(f.detalle).toBe("algo raro");
  });
});
