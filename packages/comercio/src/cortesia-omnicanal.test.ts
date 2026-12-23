import { describe, expect, it } from "vitest";
import { esMensajeSoloCortesia } from "./omnicanal";

describe("esMensajeSoloCortesia", () => {
  it("reconoce agradecimientos sin pedido nuevo", () => {
    for (const t of [
      "gracias por todo",
      "Muchas gracias 🙏",
      "Mil gracias, quedaron hermosas las flores ❤️",
      "Bendiciones",
      "igualmente feliz navidad",
      "gracias por todo, hasta pronto",
    ]) {
      expect(esMensajeSoloCortesia(t)).toBe(true);
    }
  });

  it("deja pasar a la IA confirmaciones, preguntas y pedidos", () => {
    for (const t of [
      "ok",
      "listo",
      "perfecto",
      "ok gracias",
      "gracias, si",
      "excelente gracias",
      "gracias, quiero otro ramo",
      "gracias ¿cuánto cuesta?",
      "gracias, el pedido para mañana",
      "Buenos días",
      "",
    ]) {
      expect(esMensajeSoloCortesia(t)).toBe(false);
    }
  });
});
