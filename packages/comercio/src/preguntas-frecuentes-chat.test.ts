import { describe, expect, it } from "vitest";
import {
  buscarPreguntaFrecuenteCliente,
  construirBloquePreguntasFrecuentesParaAria,
  construirRespuestaMetodosPagoDisponibles,
  detectarConsultaMetodoPagoDisponible,
  detectarSeleccionMetodoPagoBoton,
  normalizarPreguntasCliente,
  type PreguntaFrecuenteChat,
} from "./omnicanal";

const faqs: PreguntaFrecuenteChat[] = [
  {
    atajo: "/FormasDePago",
    contenido: "Puede pagar por transferencia bancaria o con tarjeta de crédito o débito (enlace de pago seguro).",
    preguntas: ["¿Puedo pagar con tarjeta?", "¿Aceptan tarjeta de crédito?", "¿Se puede pagar con transferencia?", "¿Cuáles son las formas de pago?"],
  },
  {
    atajo: "/HorarioAtencion",
    contenido: "Nuestro horario de atención es de 9:00 am a 6:00 pm.",
    preguntas: ["¿Cuál es su horario de atención?", "¿A qué hora abren?", "¿Hasta qué hora atienden?"],
  },
];

describe("preguntas frecuentes", () => {
  it("reconoce la pregunta aunque esté escrita distinto", () => {
    for (const t of ["Puedo pagar con tarjeta 💳", "aceptan tarjetas?", "Se puede pagar por transferencia?", "formas de pago", "Buenas tardes, ¿cuáles son las formas de pago?"]) {
      expect(buscarPreguntaFrecuenteCliente(t, faqs)?.faq.atajo, t).toBe("/FormasDePago");
    }
    for (const t of ["a qué hora abren?", "Hasta que hora atienden", "horario de atención"]) {
      expect(buscarPreguntaFrecuenteCliente(t, faqs)?.faq.atajo, t).toBe("/HorarioAtencion");
    }
  });

  it("no responde cuando el mensaje habla de otra cosa", () => {
    for (const t of [
      "a qué hora llega mi pedido?",
      "quiero el ramo de 24 rosas rojas para mañana, puedo pagar con tarjeta?",
      "la tarjeta de dedicatoria dice feliz cumpleaños",
      "hola",
      "gracias",
    ]) {
      expect(buscarPreguntaFrecuenteCliente(t, faqs), t).toBeNull();
    }
  });

  it("limpia las preguntas escritas una por línea", () => {
    expect(normalizarPreguntasCliente("¿Puedo pagar con tarjeta?\n\n  ¿puedo pagar con tarjeta? \nok\n¿Aceptan transferencia?")).toEqual([
      "¿Puedo pagar con tarjeta?",
      "¿Aceptan transferencia?",
    ]);
  });

  it("arma el bloque para Carolina", () => {
    const b = construirBloquePreguntasFrecuentesParaAria(faqs);
    expect(b).toContain("PREGUNTAS FRECUENTES");
    expect(b).toContain("«¿Puedo pagar con tarjeta?»");
    expect(b).toContain("9:00 am a 6:00 pm");
    expect(construirBloquePreguntasFrecuentesParaAria([])).toBe("");
  });
});

describe("¿puedo pagar con tarjeta?", () => {
  it("es una pregunta, no la elección del pago", () => {
    expect(detectarConsultaMetodoPagoDisponible("Puedo pagar con tarjeta 💳")).toBe("TARJETA");
    expect(detectarConsultaMetodoPagoDisponible("aceptan transferencia?")).toBe("TRANSFERENCIA");
    expect(detectarConsultaMetodoPagoDisponible("tienen link de pago?")).toBe("TARJETA");
    expect(detectarConsultaMetodoPagoDisponible("se puede pagar con tarjeta o transferencia")).toBe("GENERAL");
    expect(detectarConsultaMetodoPagoDisponible("con tarjeta")).toBeNull();
    expect(detectarConsultaMetodoPagoDisponible("puedo cambiar el mensaje de la tarjeta de dedicatoria")).toBeNull();
    // La elección por botón sigue igual
    expect(detectarSeleccionMetodoPagoBoton("Tarjeta Crédito")).toBe("TARJETA");
  });

  it("responde la pregunta y en Eventos no habla de arreglos", () => {
    const flor = construirRespuestaMetodosPagoDisponibles({ metodo: "TARJETA", faltaProducto: true });
    expect(flor).toMatch(/^Sí, puede pagar con tarjeta/);
    expect(flor).toContain("qué arreglo eligió");
    const evento = construirRespuestaMetodosPagoDisponibles({ metodo: "TARJETA", tipoVenta: "EVENTOS", faltaProducto: true });
    expect(evento).toContain("proforma de su evento");
    expect(evento).not.toContain("arreglo");
    const condol = construirRespuestaMetodosPagoDisponibles({ metodo: "GENERAL", tipoVenta: "CONDOLENCIAS", faltaProducto: true });
    expect(condol).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
