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
  const PIDIO =
    "¡Listo! ✅ Miércoles 23 de diciembre, entre 5:00pm y 8:00pm. ¿Me comparte por favor la ubicación de entrega por Google Maps o el pin de WhatsApp 📍 para cotizar el envío exacto?";

  it("reconoce un lugar cuando se pidió la ubicación de Maps", () => {
    expect(esDireccionEscritaPorCliente("Estación metro labrador", PIDIO)).toBe(true);
    expect(esDireccionEscritaPorCliente("La Carolina, junto al parque", PIDIO)).toBe(true);
    expect(esDireccionEscritaPorCliente("Conocoto, barrio La Moya", PIDIO)).toBe(true);
  });

  it("genera el mensaje de insistencia por Maps y detecta cuando el cliente no puede enviarlo", async () => {
    const {
      construirSolicitudUbicacionMapsParaEstarSeguros,
      clienteIndicaNoPuedeEnviarMaps,
    } = await import("./omnicanal");
    expect(construirSolicitudUbicacionMapsParaEstarSeguros()).toContain("Google Maps");
    expect(clienteIndicaNoPuedeEnviarMaps("No tengo maps ni se como enviar la ubicacion")).toBe(true);
    expect(clienteIndicaNoPuedeEnviarMaps("No puedo compartir el pin")).toBe(true);
    expect(clienteIndicaNoPuedeEnviarMaps("https://maps.app.goo.gl/abc123")).toBe(false);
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

describe("hora en la que el cliente puede recibir (chat c6ecd16f)", () => {
  const KEVIN =
    "Bouquet Mix Floral (rosas rosadas) \n\n\nTengo una pregunta \n\nYo salgo del trabajo recién a las 6 y ese tema de rangos de horarios de 5 a 8pm. Y yo recién en la estación estaría alrededor de las 7";

  it("toma la hora en que estará (7 pm) y no la de salida del trabajo ni el rango citado", async () => {
    const { analizarHoraSolicitadaCliente, construirRespuestaHoraExactaCliente, detectarSolicitudHorarioEspecifico } =
      await import("./omnicanal");
    expect(analizarHoraSolicitadaCliente(KEVIN)).toEqual({ minutos: 19 * 60, tipo: "DESDE" });
    expect(detectarSolicitudHorarioEspecifico(KEVIN)).toBe(true);
    const r = construirRespuestaHoraExactaCliente({ texto: KEVIN })!;
    expect(r).toContain("entre las 7:00 y 8:00 pm");
    expect(r).not.toContain("5:30");
  });

  it("'después de las' y 'llego a las' proponen la hora siguiente; 'a las' sigue siendo ±30 min", async () => {
    const { construirRespuestaHoraExactaCliente, detectarSolicitudHorarioEspecifico } = await import("./omnicanal");
    expect(construirRespuestaHoraExactaCliente({ texto: "después de las 7" })).toContain("entre las 7:00 y 8:00 pm");
    expect(construirRespuestaHoraExactaCliente({ texto: "llego a mi casa a las 6" })).toContain("entre las 6:00 y 7:00 pm");
    expect(construirRespuestaHoraExactaCliente({ texto: "a las 10 am" })).toContain("entre las 9:30 y 10:30 am");
    expect(construirRespuestaHoraExactaCliente({ texto: "antes de las 11 am" })).toContain("entre las 10:00 y 11:00 am");
    expect(detectarSolicitudHorarioEspecifico("estaría alrededor de las 7")).toBe(true);
    expect(detectarSolicitudHorarioEspecifico("¿Abren desde las 9?")).toBe(false);
  });
});

describe("temas ajenos a la floristería (pausan la IA)", () => {
  it("detecta empleo, proveedores, número equivocado, bancos y cadenas", async () => {
    const { detectarContenidoSpamONoRelacionadoChat, detectarTemaAjenoAFloristeria } = await import("./omnicanal");
    expect(detectarTemaAjenoAFloristeria("Buenas tardes, estoy buscando trabajo, les envío mi hoja de vida")).toContain("empleo");
    expect(detectarTemaAjenoAFloristeria("Somos distribuidores de rosas de exportación, le ofrecemos precios de finca")).toContain("proveedor");
    expect(detectarTemaAjenoAFloristeria("Perdón, número equivocado")).toContain("equivocado");
    expect(detectarTemaAjenoAFloristeria("Buenos días, le ofrecemos nuestros servicios de transporte")).toContain("proveedor");
    expect(detectarTemaAjenoAFloristeria("Tu código de verificación es 482913")).toContain("bancario");
    // aunque mencione flores o precios, un proveedor no es cliente
    expect(detectarContenidoSpamONoRelacionadoChat("Soy proveedor de flores, le paso mi lista de precios").esNoRelacionado).toBe(true);
  });

  it("no confunde a clientes", async () => {
    const { detectarContenidoSpamONoRelacionadoChat } = await import("./omnicanal");
    for (const t of [
      "Hola, quiero un arreglo para mi mamá",
      "Somos una empresa y necesitamos 10 arreglos para nuestros clientes",
      "¿Tienen precios al por mayor para 50 arreglos?",
      "Trabajo en el hospital Metropolitano, ¿pueden entregar ahí?",
      "Hola Tinkay 🌿, deseo más información sobre *Bouquet Mix Floral* — $23.00 USD.",
      "Estación metro labrador",
      "Le ofrezco $40 por el arreglo, ¿se puede?",
    ]) {
      expect(detectarContenidoSpamONoRelacionadoChat(t).esNoRelacionado).toBe(false);
    }
  });
});
