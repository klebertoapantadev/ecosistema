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

describe("Lista de fechas para WhatsApp", () => {
  it("arma la lista con hoy, mañana y los días siguientes, y 'Otra fecha' al final", async () => {
    const { construirListaFechasWhatsapp, parsearIdListaFecha, extraerListaInteractivaMensaje } = await import("./omnicanal");
    const lista = construirListaFechasWhatsapp({ hoyIso: "2026-12-20", incluirHoy: true, cantidadFechas: 4 });
    expect(lista).toBe(
      "[LISTA: Elegir fecha | fecha::2026-12-20=Hoy · dom 20 dic | fecha::2026-12-21=Mañana · lun 21 dic | fecha::2026-12-22=Martes 22 dic | fecha::2026-12-23=Miércoles 23 dic | fecha::otra=Otra fecha~La escribo en el chat]"
    );
    expect(parsearIdListaFecha("fecha::2026-12-22")).toEqual({ tipo: "fecha", fechaIso: "2026-12-22" });
    expect(parsearIdListaFecha("fecha::otra")).toEqual({ tipo: "otra" });
    expect(parsearIdListaFecha("btn_1")).toBeNull();
    const ext = extraerListaInteractivaMensaje(`¿Para qué fecha?\n${lista}`);
    expect(ext.textoLimpio).toBe("¿Para qué fecha?");
    expect(ext.botonLista).toBe("Elegir fecha");
    expect(ext.opciones[0]).toBe("Hoy · dom 20 dic");
  });

  it("omite el 25 de diciembre si no hay 2 días de anticipación", async () => {
    const { construirListaFechasWhatsapp } = await import("./omnicanal");
    const lista = construirListaFechasWhatsapp({ hoyIso: "2026-12-24", incluirHoy: false, cantidadFechas: 3 });
    expect(lista).not.toContain("2026-12-25");
    expect(lista).toContain("fecha::2026-12-26");
    expect(construirListaFechasWhatsapp({ hoyIso: "2026-12-20", incluirHoy: false, cantidadFechas: 9 })).toContain(
      "fecha::2026-12-25=Viernes 25 dic"
    );
  });
});

describe("Chat b9d9b8b8: vendedora única y horario de la tienda", () => {
  it("la frase de coordinar con el equipo depende del horario de la tienda", async () => {
    const { fraseCoordinarConEquipo } = await import("./omnicanal");
    // 04:04 Ecuador = 09:04 UTC
    expect(fraseCoordinarConEquipo(new Date("2026-12-21T09:04:00Z"))).toContain("a partir de las 9:00 am");
    expect(fraseCoordinarConEquipo(new Date("2026-12-21T15:00:00Z"))).toContain("en unos minutos le confirmo");
    expect(fraseCoordinarConEquipo(new Date("2026-12-21T23:30:00Z"))).toContain("mañana a primera hora");
    for (const f of [
      fraseCoordinarConEquipo(new Date("2026-12-21T09:04:00Z")),
      fraseCoordinarConEquipo(new Date("2026-12-21T15:00:00Z")),
    ]) {
      expect(f).not.toMatch(/asesor|IA|bot/i);
    }
  });

  it("las reglas para Carolina prohíben traspasos y antes de las 9:00 no prometen 1 a 2 horas", async () => {
    const { construirReglasHorariosYBotonesParaAria, construirBloquePrioridadEntregaInmediataParaAria } =
      await import("./omnicanal");
    const madrugada = new Date("2026-12-21T09:04:00Z"); // 04:04 Ecuador
    const reglas = construirReglasHorariosYBotonesParaAria(madrugada, "whatsapp");
    expect(reglas).toContain("VENDEDORA ÚNICA DEL CHAT");
    expect(reglas).toContain("[NOTA_INTERNA: ...]");
    expect(reglas).toContain("ANTES DE ABRIR");
    expect(reglas).not.toContain("una asesora revisará");
    const bloque = construirBloquePrioridadEntregaInmediataParaAria({
      itemsCoincidentes: [{ nombre: "Bouquet Coreano (L)", precio: 38, imagenUrl: "https://x/a.jpg" } as any],
      canal: "whatsapp",
      urlCatalogoCompletoPlantilla: "https://www.tinkay.net/?wref=WA-1",
      ahora: madrugada,
    });
    expect(bloque).toContain("hoy desde las 9:00 am");
    expect(bloque).toContain('PROHIBIDO decir "en 1 a 2 horas"');
    const reglasDia = construirReglasHorariosYBotonesParaAria(new Date("2026-12-21T15:00:00Z"), "whatsapp");
    expect(reglasDia).not.toContain("ANTES DE ABRIR");
  });
});

describe("Chat bf338d62: compra desde la web con emojis dañados y foto de referencia", () => {
  it("lee producto, precio sin extras, detalle, extras y foto aunque los emojis lleguen como �", async () => {
    const { parsearRetornoCompraWebWhatsapp } = await import("./omnicanal");
    const r = parsearRetornoCompraWebWhatsapp(
      "Hola, deseo comprar: *Box Floral (M)* — $41.50 \uFFFD\n" +
        "• Detalle: Mismos colores de la foto\n" +
        "• Extras: Bombones Chocolates (Ferrero x1 en esfera acrílica) ($1.50)\n" +
        "\uFFFD https://www.tinkay.net/producto/box-florales?variante=TIN-BOXFLORA&ref=TNK-U7TGDN"
    );
    expect(r).toEqual({
      producto: "Box Floral (M)",
      precioProducto: 40,
      preferenciasDetalle: "Mismos colores de la foto",
      extras: "Bombones Chocolates (Ferrero x1 en esfera acrílica) ($1.50)",
      precioExtras: 1.5,
    });
    const conFoto = parsearRetornoCompraWebWhatsapp(
      "Hola, deseo comprar: *3× Box Floral (M)* — $120 💐\n" +
        "• Detalle: Mismos colores de la foto\n" +
        "📷 Foto de referencia: https://x.supabase.co/storage/v1/object/public/catalogo/box_m_2.jpg\n" +
        "🔗 https://www.tinkay.net/producto/box-florales?variante=TIN-BOXFLORA"
    );
    expect(conFoto?.producto).toBe("3× Box Floral (M)");
    expect(conFoto?.fotoReferenciaUrl).toBe("https://x.supabase.co/storage/v1/object/public/catalogo/box_m_2.jpg");
  });
});

describe("¿Puedo cambiar mi pedido? → autoservicio en la web", () => {
  it("detecta la pregunta general y no los cambios de fecha, dirección o por un arreglo concreto", async () => {
    const { clientePreguntaCambiarPedidoSinDetalle: f } = await import("./omnicanal");
    for (const t of ["puedo cambiar mi pedido ??", "Quisiera cambiar el arreglo", "se puede cambiar?", "quiero cambiar mi compra", "Puedo cambiarlo?"]) {
      expect(f(t)).toBe(true);
    }
    for (const t of ["puedo cambiar la fecha?", "quiero cambiar la dirección", "cambiarlo por rosas rojas", "puedo cambiar el mensaje de la tarjeta", "hola"]) {
      expect(f(t)).toBe(false);
    }
  });

  it("arma los dos mensajes y la respuesta rápida /Catalogo usa el enlace con el código del chat", async () => {
    const { construirMensajesCambioPedidoAutoservicio, interpolarRespuestaRapida, RESPUESTAS_RAPIDAS_POR_DEFECTO } = await import("./omnicanal");
    const [m1, m2] = construirMensajesCambioPedidoAutoservicio({
      urlCatalogo: "https://www.tinkay.net/categoria/arreglos-florales?wref=WA-ABC123",
    });
    expect(m1).toContain("¡Claro que sí!");
    expect(m1).toContain("https://www.tinkay.net/categoria/arreglos-florales?wref=WA-ABC123");
    expect(m2).toContain("cuénteme qué le gustaría cambiar");
    const [c1] = construirMensajesCambioPedidoAutoservicio({ urlCatalogo: "https://x", esCondolencias: true });
    expect(c1).not.toMatch(/😊|🌸/);
    const plantilla = RESPUESTAS_RAPIDAS_POR_DEFECTO.find((r) => r.atajo === "/Catalogo");
    expect(plantilla).toBeTruthy();
    const txt = interpolarRespuestaRapida(plantilla!.contenido, {
      linkCatalogo: "https://www.tinkay.net/categoria/arreglos-florales?wref=WA-ABC123",
    });
    expect(txt).toContain("?wref=WA-ABC123");
    expect(txt).not.toContain("{{");
  });
});
