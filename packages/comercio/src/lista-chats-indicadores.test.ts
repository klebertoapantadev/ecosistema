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

describe("Reanudar IA sin pendientes: pedir el dato que falta (chat a88e4569)", () => {
  it("propone pedir el arreglo cuando falta el producto", async () => {
    const { construirPreguntaDatoFaltanteChat, obtenerFrasesRetomarConversacionIa } = await import("./omnicanal");
    expect(construirPreguntaDatoFaltanteChat("Producto", "CONDOLENCIAS")?.mensaje).toBe(
      "Para avanzar con su pedido, ¿cuál de los arreglos desea? Puede elegirlo en las fotos que le compartí o escribirme su nombre."
    );
    expect(construirPreguntaDatoFaltanteChat("Ubicación", "CONDOLENCIAS")?.mensaje).toContain("servicios funerarios");
    expect(construirPreguntaDatoFaltanteChat("Horario", "FLORISTERIA_OCASIONES")?.mensaje).toContain("9:00am a 1:00pm");
    expect(construirPreguntaDatoFaltanteChat("Fecha", null)?.mensaje).toBe("¿Para qué fecha necesita la entrega?");
    expect(construirPreguntaDatoFaltanteChat("Otro", null)).toBeNull();
    const frases = obtenerFrasesRetomarConversacionIa("CONDOLENCIAS", ["Producto", "Ubicación"]);
    expect(frases[0]!.id).toBe("pedir_producto");
    // la pregunta del lugar no se repite con la frase "Lugar velación"
    expect(frases.filter((f) => f.mensaje.includes("servicios funerarios"))).toHaveLength(1);
  });
});

describe("Hora exacta manual no se pisa con el rango del chat", () => {
  it("mantiene HORA_EXACTA aunque el cliente haya escrito un rango", async () => {
    const { autoCompletarDatosVentaDesdeMensajes } = await import("./omnicanal");
    const mensajes = [
      { id: "1", origen: "CLIENTE", contenido: "9:00am a 1:00pm", creadoEn: "2026-12-20T15:00:00Z" },
    ] as any;
    const conHora = autoCompletarDatosVentaDesdeMensajes(
      { franjaHora: "HORA_EXACTA", horaExacta: "11:30" },
      mensajes
    );
    expect(conHora.franjaHora).toBe("HORA_EXACTA");
    expect(conHora.horaExacta).toBe("11:30");
    expect(autoCompletarDatosVentaDesdeMensajes({}, mensajes).franjaHora).toBe("A) 09:00 - 13:00");
  });
});

describe("Alerta: cliente sin respuesta con la IA activa (chat f77d1cc1)", () => {
  it("avisa a los 2 minutos si el último mensaje es del cliente", async () => {
    const { evaluarRequiereAtencionHumanaConversacion } = await import("./omnicanal");
    const ahora = Date.parse("2026-12-20T17:04:00Z");
    const base = {
      estadoAtencion: "BOT_ACTIVO" as const,
      motivoEscalamiento: null,
      datosVenta: {},
      ultimoMensajeOrigen: "CLIENTE",
      ultimoMensajeTexto: "No, necesito para un funeral ... Tiene algo listo ?",
    };
    const a = evaluarRequiereAtencionHumanaConversacion(
      { ...base, ultimoMensajeEn: "2026-12-20T17:00:54Z" },
      ahora
    );
    expect(a.requiere).toBe(true);
    expect(a.tipo).toBe("CLIENTE_SIN_RESPUESTA");
    expect(a.etiquetaCorta).toBe("💬 Sin respuesta 3m");
    expect(
      evaluarRequiereAtencionHumanaConversacion({ ...base, ultimoMensajeEn: "2026-12-20T17:03:00Z" }, ahora).requiere
    ).toBe(false);
    expect(
      evaluarRequiereAtencionHumanaConversacion(
        { ...base, ultimoMensajeTexto: "Mensaje (reaction)", ultimoMensajeEn: "2026-12-20T17:00:00Z" },
        ahora
      ).requiere
    ).toBe(false);
    expect(
      evaluarRequiereAtencionHumanaConversacion(
        { ...base, ultimoMensajeOrigen: "BOT_ARIA", ultimoMensajeEn: "2026-12-20T17:00:00Z" },
        ahora
      ).requiere
    ).toBe(false);
  });
});

describe("Cliente con varios pedidos: enlaces sin pagar no son reservas (chat a2477571)", () => {
  it("Carolina solo ve como agendados los pedidos pagados", async () => {
    const { construirBloquePedidosClienteParaAria, esPedidoClienteSinPagar } = await import("./omnicanal");
    const pedidos = [
      { codigo: "PED-261226-9B7F", producto: "Box Florales", fechaEntrega: "2026-12-26", franjaHora: "A) 09:00 - 13:00",
        estadoCliente: "Agendado", estadoPago: "PAGADO", estadoTaller: "PENDIENTE_ENVIO", pendiente: true },
      { codigo: "TNK-LNK-0066", producto: "Corona XXL", fechaEntrega: "2026-12-20", estadoPago: "PENDIENTE_PAGO",
        estadoTaller: "PENDIENTE_ENVIO", pendiente: true },
      { codigo: "TNK-LNK-0067", producto: "Box Florales", fechaEntrega: "2026-12-20", estadoPago: "PENDIENTE_PAGO",
        estadoTaller: "PENDIENTE_ENVIO", pendiente: true },
    ];
    expect(esPedidoClienteSinPagar(pedidos[0]!)).toBe(false);
    expect(esPedidoClienteSinPagar(pedidos[1]!)).toBe(true);
    // Un pedido sin pagar que ya pasó al taller (ej. exequiales por convenio) sí cuenta.
    expect(esPedidoClienteSinPagar({ estadoPago: "PENDIENTE_PAGO", estadoTaller: "ENVIADO_TALLER" })).toBe(false);

    const bloque = construirBloquePedidosClienteParaAria(pedidos, {
      dominioWeb: "https://www.tinkay.net",
      codigoPedidoActual: "TNK-LNK-0067",
    });
    expect(bloque).toContain("PED-261226-9B7F · Box Florales");
    expect(bloque).toContain("TNK-LNK-0067");
    expect(bloque).toContain("Pendiente de pago (aún NO está reservado)");
    expect(bloque).not.toContain("TNK-LNK-0066");
    expect(bloque).toContain("Hay 1 enlace(s) de pago anteriores que el cliente NO pagó");
    expect(bloque).toContain("NO asumas la fecha, la dirección ni la tarjeta de otro pedido");
  });
});
