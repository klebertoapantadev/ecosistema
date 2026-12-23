import { describe, expect, it } from "vitest";
import {
  autoCompletarDatosVentaDesdeMensajes,
  esDireccionEscritaPorCliente,
  parsearConsultaProductoWebWhatsapp,
  productoDesdeMensajesWebCliente,
  type MensajeOmnicanal,
} from "./omnicanal";

const CONSULTA_WEB =
  "Hola Tinkay 🌿, deseo más información sobre *Bouquet Mix Floral* — $23.00 USD.\n🌸 Incluye: Aprox. 25 rosas, follaje natural de temporada, envoltorio/wrapping papel coreano, tarjeta dedicatoria impresa y digital\n🔗 https://www.tinkay.net/producto/bouquet-mix-floral?variante=TIN-BOUQUETM&ref=TNK-G87N6B";

function msg(origen: MensajeOmnicanal["origen"], contenido: string, detalle: Record<string, unknown> = {}): MensajeOmnicanal {
  return {
    id: Math.random().toString(36).slice(2),
    conversacionId: "c",
    origen,
    autorNombre: "",
    tipoContenido: "TEXTO",
    contenido,
    estadoEntrega: "ENTREGADO",
    creadoEn: "2026-12-23T00:24:30Z",
    detalle,
  } as MensajeOmnicanal;
}

describe("producto desde el botón 'Más información' de la web", () => {
  it("lee producto y precio del mensaje real (chat c6ecd16f)", () => {
    expect(parsearConsultaProductoWebWhatsapp(CONSULTA_WEB)).toEqual({
      producto: "Bouquet Mix Floral",
      precioProducto: 23,
    });
  });

  it("incluye la variante cuando viene entre paréntesis", () => {
    expect(
      parsearConsultaProductoWebWhatsapp(
        "Hola Tinkay 🌿, deseo más información sobre *Corona* (XXL) — $150.00 USD.\n🔗 https://www.tinkay.net/producto/corona"
      )
    ).toEqual({ producto: "Corona (XXL)", precioProducto: 150 });
  });

  it("tolera emojis dañados y sin precio", () => {
    expect(
      parsearConsultaProductoWebWhatsapp("Hola Tinkay �, deseo más información sobre *Caja Corazón*.")
    ).toEqual({ producto: "Caja Corazón" });
  });

  it("no confunde otros mensajes", () => {
    expect(parsearConsultaProductoWebWhatsapp("Hola, quiero más información")).toBeNull();
    expect(productoDesdeMensajesWebCliente(["Hola", "Mañana · mié 23 dic"])).toBeNull();
  });

  it("el historial completa el producto para no volver a preguntarlo antes del pago", () => {
    const datos = autoCompletarDatosVentaDesdeMensajes({}, [
      msg("CLIENTE", CONSULTA_WEB),
      msg("BOT_ARIA", "¡Hola, buenas noches! ¿Para qué fecha lo necesita?"),
      msg("CLIENTE", "Mañana · mié 23 dic"),
    ]);
    expect(datos.producto).toBe("Bouquet Mix Floral");
    expect(datos.precioProducto).toBe(23);
  });
});

describe("dirección escrita por el cliente", () => {
  const PIDIO = "¡Listo! ✅ Miércoles 23 de diciembre, entre 5:00pm y 8:00pm. ¿A qué dirección lo enviamos? Puede escribirla o compartir su ubicación 📍";

  it("reconoce un lugar cuando se pidió la dirección", () => {
    expect(esDireccionEscritaPorCliente("Estación metro labrador", PIDIO)).toBe(true);
    expect(esDireccionEscritaPorCliente("La Carolina, junto al parque", PIDIO)).toBe(true);
    expect(esDireccionEscritaPorCliente("Conocoto, barrio La Moya", PIDIO)).toBe(true);
  });

  it("reconoce una calle aunque no se la hayan pedido", () => {
    expect(esDireccionEscritaPorCliente("Av. Amazonas N34-12 y Atahualpa", null)).toBe(true);
  });

  it("no toma como dirección respuestas de botones, preguntas o evasivas", () => {
    expect(esDireccionEscritaPorCliente("5:00pm a 8:00pm", PIDIO)).toBe(false);
    expect(esDireccionEscritaPorCliente("Vía Transferencia", PIDIO)).toBe(false);
    expect(esDireccionEscritaPorCliente("¿Hacen entregas en el metro?", PIDIO)).toBe(false);
    expect(esDireccionEscritaPorCliente("Todavía no sé, le aviso luego", PIDIO)).toBe(false);
    expect(esDireccionEscritaPorCliente("Estación metro labrador", "¿Para qué fecha lo necesita?")).toBe(false);
    expect(esDireccionEscritaPorCliente("Quiero rosas rojas", null)).toBe(false);
  });
});

describe("link simple del mapa", () => {
  it("convierte un link de Street View en el pin exacto (chat c6ecd16f)", async () => {
    const { extraerCoordenadasDeTextoOUrl } = await import("./logistica");
    const { construirEnlaceMapaSimple } = await import("./omnicanal");
    const url =
      "https://www.google.com/maps/@-0.1373654,-78.4794823,2843a,89y,-4.51h,68.07t/data=!3m5!1e1!3m3!1sAbDiNpnU4bakNGe7Xam-sg!2e0!6shttps:%2F%2Fstreetviewpixels-pa.googleapis.com";
    const punto = extraerCoordenadasDeTextoOUrl(url);
    expect(construirEnlaceMapaSimple(punto)).toBe("https://www.google.com/maps?q=-0.1373654,-78.4794823");
  });

  it("no arma links con coordenadas inválidas", async () => {
    const { construirEnlaceMapaSimple } = await import("./omnicanal");
    expect(construirEnlaceMapaSimple({ lat: 0, lng: 0 })).toBeNull();
    expect(construirEnlaceMapaSimple(null)).toBeNull();
  });
});

describe("confirmar el punto de entrega", () => {
  it("pide confirmar con el link simple", async () => {
    const { construirPedidoConfirmarUbicacion } = await import("./omnicanal");
    const txt = construirPedidoConfirmarUbicacion("https://www.google.com/maps?q=-0.1373654,-78.4794823");
    expect(txt).toContain("¿Nos confirma que este es el punto exacto de entrega?");
    expect(txt).toContain("https://www.google.com/maps?q=-0.1373654,-78.4794823");
  });
});
