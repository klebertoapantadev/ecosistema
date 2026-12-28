import { describe, expect, it } from "vitest";
import {
  REGLA_DATOS_PAGO_ARIA,
  buscarRespuestaRapidaDatosPago,
  construirMensajeDatosPagoDesdeRespuestaRapida,
  construirReglasHorariosYBotonesParaAria,
  detectarDatosPagoNoOficiales,
  extraerDatosEntregaYTarjetaEspontaneos,
  extraerProductoConfirmadoPorAria,
  obtenerUsoSistemaRespuestaRapida,
} from "./omnicanal";

// Chat 3b173a1f (28-dic-2026): Carolina inventó cuentas para la transferencia.
const RR_OFICIAL = [
  "Datos para la transferencia:",
  "",
  "Nombre: Kleber Toapanta",
  "Cédula: 1714898226",
  "Correo: tinkay.uio@gmail.com",
  "",
  "🏦 Banco Pichincha: Ahorros 2211739080",
  "",
  "🏦 Produbanco: Ahorros 12054049119",
].join("\n");

describe("Datos de pago desde la respuesta rápida /datospago", () => {
  it("encuentra la respuesta rápida por su atajo, sin importar mayúsculas", () => {
    const lista = [
      { id: "1", atajo: "/transferencia", contenido: "Puedes pagar en línea…" },
      { id: "2", atajo: "/DatosPago", contenido: RR_OFICIAL },
    ];
    expect(buscarRespuestaRapidaDatosPago(lista)?.id).toBe("2");
    expect(buscarRespuestaRapidaDatosPago([{ id: "3", atajo: "/datospago", contenido: "  " }])).toBeNull();
    expect(buscarRespuestaRapidaDatosPago(undefined)).toBeNull();
  });

  it("antepone el valor a pagar y deja las cuentas tal cual", () => {
    const msg = construirMensajeDatosPagoDesdeRespuestaRapida(RR_OFICIAL, {
      montoTotal: 38,
      concepto: "Abanico/Canasta L",
    });
    expect(msg.startsWith("Valor a pagar: *$38.00* (Abanico/Canasta L)")).toBe(true);
    expect(msg).toContain("Banco Pichincha: Ahorros 2211739080");
    expect(msg).toContain("Produbanco: Ahorros 12054049119");
    expect(construirMensajeDatosPagoDesdeRespuestaRapida(RR_OFICIAL)).toBe(RR_OFICIAL);
  });

  it("si la respuesta rápida usa {{total}}, no repite el valor", () => {
    const msg = construirMensajeDatosPagoDesdeRespuestaRapida("Total: ${{total}}\nPichincha 2211739080", {
      montoTotal: 38.5,
    });
    expect(msg).toBe("Total: $38.50\nPichincha 2211739080");
  });

  it("detecta cuentas escritas a mano que no son las oficiales (las del chat)", () => {
    const inventado =
      "Para realizar su pago de $38.00 vía transferencia:\n* Banco Pichincha\n* Cuenta Corriente: 2100224424\n* RUC: 1793100662001";
    expect(detectarDatosPagoNoOficiales(inventado, { contenidoOficial: RR_OFICIAL })).toEqual([
      "2100224424",
      "1793100662001",
    ]);
    // Las oficiales, el RUC que dio el cliente y mensajes sin datos bancarios no avisan.
    expect(detectarDatosPagoNoOficiales(RR_OFICIAL, { contenidoOficial: RR_OFICIAL })).toEqual([]);
    expect(
      detectarDatosPagoNoOficiales("Factura a nombre de Cityfast, RUC 1792001730001", {
        contenidoOficial: RR_OFICIAL,
        textosCliente: ["Datos:\nRuc: 1792001730001\nNombre: Cityfast."],
      })
    ).toEqual([]);
    expect(detectarDatosPagoNoOficiales("Su pedido OT-0296 sale a las 9:00", { contenidoOficial: RR_OFICIAL })).toEqual([]);
    expect(
      detectarDatosPagoNoOficiales("Transferencia recibida, ver https://x.co/1792605252605.jpg", {
        contenidoOficial: RR_OFICIAL,
      })
    ).toEqual([]);
  });

  it("/datospago es una respuesta rápida del sistema (no se puede borrar)", () => {
    expect(obtenerUsoSistemaRespuestaRapida("/DatosPago")).toContain("Datos de pago");
  });

  it("Carolina recibe la regla: nunca escribe cuentas, usa [DATOS_PAGO]", () => {
    const reglas = construirReglasHorariosYBotonesParaAria(new Date("2026-12-28T14:00:00Z"), "whatsapp");
    expect(reglas).toContain(REGLA_DATOS_PAGO_ARIA);
    expect(REGLA_DATOS_PAGO_ARIA).toContain("[DATOS_PAGO]");
    const reglasWeb = construirReglasHorariosYBotonesParaAria(new Date("2026-12-28T14:00:00Z"), "web");
    // El chat web no pasa por la guarda del servidor: ahí el pago es en la caja de la web.
    expect(reglasWeb).not.toContain("[DATOS_PAGO]");
  });
});

describe("Chat 3b173a1f: arreglo y firma que no se guardaron", () => {
  it("guarda el arreglo cuando Carolina lo confirma con su precio entre paréntesis", () => {
    const esperado = { producto: "Abanico/Canasta L", precioProducto: 38 };
    expect(
      extraerProductoConfirmadoPorAria(
        "Perfecto, su pedido del **Abanico/Canasta L** ($38.00) para hoy en el Camposanto Monteolivo (con entrega gratuita) está registrado."
      )
    ).toEqual(esperado);
    expect(
      extraerProductoConfirmadoPorAria(
        "El resumen de su pedido para hoy lunes:\n• Arreglo: Abanico/Canasta L ($38.00)\n• Envío: Gratis\n• Total a pagar: $38.00"
      )
    ).toEqual(esperado);
    expect(
      extraerProductoConfirmadoPorAria(
        'A la dirección indicada "Camposanto Monteolivo", el servicio de entrega de su Abanico/Canasta L ($38.00) es *gratuito*.'
      )
    ).toEqual(esperado);
    // Palabras genéricas no son un arreglo.
    expect(extraerProductoConfirmadoPorAria("El valor de su arreglo ($38.00) incluye la tarjeta.")).toBeNull();
  });

  it("la firma conserva abreviaturas como S.A o Ing.", () => {
    expect(extraerDatosEntregaYTarjetaEspontaneos("La tarjeta de parte de Cityfast S.A").firmaTarjeta).toBe("Cityfast S.A");
    expect(extraerDatosEntregaYTarjetaEspontaneos("Atte. Ing. Pedro Gómez").firmaTarjeta).toBe("Ing. Pedro Gómez");
    expect(
      extraerDatosEntregaYTarjetaEspontaneos("Firma: Familia Pérez. Entregar a las 10").firmaTarjeta
    ).toBe("Familia Pérez");
  });
});
