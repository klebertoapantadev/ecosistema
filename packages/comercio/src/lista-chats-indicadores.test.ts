import { describe, expect, it } from "vitest";
import { abreviarNombreLineaWhatsapp, resolverEstadoIaListaChat } from "./omnicanal";

describe("Lista de chats: línea abreviada y estado de la IA", () => {
  it("abrevia la línea a 3 letras", () => {
    expect(abreviarNombreLineaWhatsapp("Kleber")).toBe("Kle");
    expect(abreviarNombreLineaWhatsapp("Nan")).toBe("Nan");
    expect(abreviarNombreLineaWhatsapp("Ventas Norte")).toBe("Ven");
    expect(abreviarNombreLineaWhatsapp("")).toBe("WA");
  });

  it("indica si la IA está en ejecución o pausada", () => {
    expect(resolverEstadoIaListaChat({ estadoAtencion: "BOT_ACTIVO" })).toBe("ACTIVA");
    expect(resolverEstadoIaListaChat({ estadoAtencion: "EN_ATENCION_ASESORA" })).toBe("PAUSADA");
    expect(resolverEstadoIaListaChat({ estadoAtencion: "ESCALADO_HUMANO" })).toBe("ESCALADA");
    expect(resolverEstadoIaListaChat({ estadoAtencion: "BOT_ACTIVO", iaBloqueadaPermanente: true })).toBe("BLOQUEADA");
    expect(resolverEstadoIaListaChat({ estadoAtencion: "CERRADO" })).toBe("CERRADA");
  });
});
