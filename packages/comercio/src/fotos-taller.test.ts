import { describe, expect, it } from "vitest";
import {
  combinarFotosTaller,
  detectarPedidoFotoCliente,
  normalizarFotosTallerPedido,
  textoEnvioFotoTaller,
} from "./fotos-taller";

describe("detectarPedidoFotoCliente", () => {
  it("reconoce cuando el cliente pide ver su tarjeta o su arreglo (chat 3b173a1f)", () => {
    expect(detectarPedidoFotoCliente("Foto de la tarjeta por favor")).toBe("tarjeta");
    expect(detectarPedidoFotoCliente("Y una foto del arreglo")).toBe("arreglo");
    expect(detectarPedidoFotoCliente("Me envía una foto de mi pedido?")).toBe("arreglo");
    expect(detectarPedidoFotoCliente("Me pasa foto del arreglo y de la tarjeta")).toBe("ambas");
    expect(detectarPedidoFotoCliente("Fotos de la tarjeta y del ramo porfa")).toBe("ambas");
  });

  it("no se activa cuando el cliente envía una foto o pide el catálogo", () => {
    expect(detectarPedidoFotoCliente("Le mando la foto del arreglo que quiero")).toBeNull();
    expect(detectarPedidoFotoCliente("Quiero uno igual a esta foto del ramo")).toBeNull();
    expect(detectarPedidoFotoCliente("Me manda fotos de los arreglos que tiene")).toBeNull();
    expect(detectarPedidoFotoCliente("Me ayudas con la factura por este medio")).toBeNull();
    expect(detectarPedidoFotoCliente("")).toBeNull();
  });
});

describe("fotos del taller", () => {
  it("lee lo guardado y descarta lo que no es un enlace", () => {
    expect(normalizarFotosTallerPedido({ arreglo_url: "https://x/a.jpg", tarjeta_url: "nada" })).toEqual({
      arregloUrl: "https://x/a.jpg",
      tarjetaUrl: null,
      tomadasEn: null,
      tomadasPor: null,
    });
    expect(normalizarFotosTallerPedido({})).toBeNull();
    expect(normalizarFotosTallerPedido(null)).toBeNull();
  });

  it("una foto nueva reemplaza solo la suya y conserva la otra", () => {
    const meta = { tomadasEn: "2026-12-29T10:00:00.000Z", tomadasPor: "Taller" };
    const primera = combinarFotosTaller(null, { arregloUrl: "https://x/a1.jpg" }, meta);
    const segunda = combinarFotosTaller(primera, { tarjetaUrl: "https://x/t1.jpg" }, meta);
    expect(segunda).toMatchObject({ arreglo_url: "https://x/a1.jpg", tarjeta_url: "https://x/t1.jpg" });
    const tercera = combinarFotosTaller(segunda, { arregloUrl: "https://x/a2.jpg" }, meta);
    expect(tercera).toMatchObject({ arreglo_url: "https://x/a2.jpg", tarjeta_url: "https://x/t1.jpg" });
  });

  it("texto para el cliente según la foto", () => {
    expect(textoEnvioFotoTaller("tarjeta")).toContain("tarjeta");
    expect(textoEnvioFotoTaller("arreglo")).toContain("arreglo");
  });
});
