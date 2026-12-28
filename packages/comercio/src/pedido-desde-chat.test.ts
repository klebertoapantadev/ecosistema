import { describe, expect, it } from "vitest";
import { extraerDatosEntregaYTarjetaEspontaneos } from "./omnicanal";
import { urlPanelPedido } from "./componentes/PedidosClienteChat";

// Chat 27c509f0 / pedido TNK-LNK-0077 (28-dic-2026)
describe("Datos del chat que deben llegar al pedido", () => {
  it("guarda quién recibe cuando Carolina pregunta por la persona que 'recibirá' el arreglo", () => {
    const pregunta =
      "¡Excelente, muchas gracias! Su dedicatoria quedó registrada con éxito. 😊\n\n" +
      "Para coordinar la entrega, ¿me ayuda por favor con el nombre y número de contacto de la persona que recibirá el arreglo?";
    const datos = extraerDatosEntregaYTarjetaEspontaneos("Estefany Jimenez / liceth ortega\n099 519 0886", {
      yaPagado: true,
      ultimoMensajeBot: pregunta,
      tipoVenta: "FLORISTERIA_OCASIONES",
    });
    expect(datos.quienRecibe).toBe("Estefany Jimenez / liceth ortega 099 519 0886");
  });

  it("sigue reconociendo la pregunta clásica 'persona que recibe'", () => {
    const datos = extraerDatosEntregaYTarjetaEspontaneos("Ana Pérez 0991234567", {
      yaPagado: true,
      ultimoMensajeBot: "Para coordinar la entrega, ¿me indica el *nombre y número de contacto de la persona que recibe*?",
    });
    expect(datos.quienRecibe).toBe("Ana Pérez 0991234567");
  });

  it("el enlace del chat abre el detalle del pedido en Pedidos tienda", () => {
    expect(urlPanelPedido("TNK-LNK-0077")).toBe("/panel/pedidos?pedido=TNK-LNK-0077&abrir=1");
  });
});
