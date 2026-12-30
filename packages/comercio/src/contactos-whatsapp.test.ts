import { describe, expect, it } from "vitest";
import {
  detectarPreguntaRepetidaCliente,
  esMensajeMultimediaSinTextoCliente,
  extraerContactosCompartidos,
  extraerDatosEntregaYTarjetaEspontaneos,
  receptorDesdeContactoCompartido,
} from "./omnicanal";

describe("contactos de WhatsApp compartidos por el cliente", () => {
  it("lee nombre y teléfono de cada contacto", () => {
    expect(extraerContactosCompartidos("👤 Contacto: Kelly Rivera · +593 98 479 5897\n👤 Contacto: Emi Paz · +593963412578 / 022345678")).toEqual([
      { nombre: "Kelly Rivera", telefono: "+593 98 479 5897" },
      { nombre: "Emi Paz", telefono: "+593963412578" },
    ]);
    expect(extraerContactosCompartidos("Hola")).toEqual([]);
    expect(receptorDesdeContactoCompartido("👤 Contacto: Kelly Rivera · +593 98 479 5897")).toBe("Kelly Rivera +593 98 479 5897");
  });

  it("el contacto queda como quién recibe del pedido", () => {
    expect(extraerDatosEntregaYTarjetaEspontaneos("👤 Contacto: Kelly Rivera · +593 98 479 5897")).toEqual({
      quienRecibe: "Kelly Rivera +593 98 479 5897",
    });
    expect(
      extraerDatosEntregaYTarjetaEspontaneos("👤 Contacto: Kelly Rivera · +593 98 479 5897", {
        datosExistentes: { quienRecibe: "Kelly Rivera +593 98 479 5897" },
      })
    ).toEqual({});
  });

  it("dos contactos seguidos no son una pregunta repetida", () => {
    const bot = ["Gracias por su paciencia. Estoy revisando su pedido con mis compañeros del taller"];
    for (const t of ["Mensaje (contacts)", "👤 Contacto: Kelly Rivera · +593 98 479 5897", "✏️ Mensaje editado: Que tengas un lindo inicio de semana"]) {
      expect(esMensajeMultimediaSinTextoCliente(t), t).toBe(true);
      expect(detectarPreguntaRepetidaCliente(t, [t], bot).repetida, t).toBe(false);
    }
  });
});
